// Validate the actual single-file lesson UI, offline. The demo supplies its
// own keys. Only RAF timestamps are accelerated, including for the full run.
import { existsSync, mkdirSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import assert from 'node:assert/strict'
import { course, beachCount } from '../src/sim/course'
import { recorded, stopAt } from './lesson'

if (!process.env.PLAYWRIGHT_BROWSERS_PATH && existsSync('.local/browsers'))
  process.env.PLAYWRIGHT_BROWSERS_PATH = '.local/browsers'
const { chromium, webkit } = await import('playwright')
const web = process.argv.includes('webkit')
const browser = await (web ? webkit : chromium).launch(web ? {} : { channel: 'chrome' })
const file = pathToFileURL('Seagull Demo.html').href
const prefix = '.local/captures/demo-' + (web ? 'webkit-' : 'chrome-')
mkdirSync('.local/captures', { recursive: true })
try {
  const context = await browser.newContext({ offline: true, viewport: { width: 1280, height: 720 } })
  const errors: string[] = []
  context.on('request', (req) => {
    if (req.url().split('?')[0] !== file && !req.url().startsWith('data:'))
      errors.push(req.url().slice(0, 200))
  })
  const page = await context.newPage()
  page.on('pageerror', (e) => {
    errors.push(e.message)
    console.error(e.message)
  })
  page.on('console', (m) => {
    if (m.type() === 'error' || m.text().includes('Could not decode')) errors.push(m.text().slice(0, 200))
  })
  await page.addInitScript(() => {
    let queue: FrameRequestCallback[] = [],
      now = 0
    window.requestAnimationFrame = (fn) => queue.push(fn)
    window.advanceFlight = async (n) => {
      if (!now) now = performance.now() + 1
      while (n > 0) {
        const steps = Math.min(12, n)
        now += (steps * 1000) / 120
        const frames = queue
        queue = []
        for (const f of frames) f(now)
        n -= steps
        if (n % 240 === 0) await new Promise((r) => setTimeout(r, 1))
      }
    }
  })
  const tick = (n: number) =>
    page.evaluate(async (t) => {
      await window.advanceFlight(t)
      return window.flightStatus()
    }, n)
  const shot = (name: string) => page.screenshot({ path: prefix + name + '.jpg', quality: 92 })
  const click = async (id: string) => {
    const rect = await page.locator('#' + id).boundingBox()
    assert.ok(rect && rect.width > 0 && rect.height > 0, id + ' is visible')
    await page.mouse.click(rect.x + rect.width / 2, rect.y + rect.height / 2)
  }
  const unit = page.locator('#unit')
  await page.goto(file, { waitUntil: 'commit' })
  await page.waitForURL(/inspect.*seed=73.*lesson=course/)
  await page.waitForFunction(() => window.flightStatus?.().ready === 24, undefined, {
    polling: 20,
    timeout: 12000,
  })
  await tick(2)
  assert.equal(await unit.inputValue(), 'course')
  await shot('start')
  // Direct lesson previews replay every prior key from the nest. Inspect all
  // three phases in the moving HUD, pause mid-flight and then resume the tape.
  const reviews: { id: string; start: number; end: number; target: number }[] = await page.evaluate(
    () => JSON.parse(document.getElementById('practice-data')!.textContent!).reviews,
  )
  assert.deepEqual(
    reviews.map((r) => r.id),
    course.map((m) => m.kind),
  )
  const seek = async (id: string) => {
    const review = reviews.find((r) => r.id === id)!
    let state = await tick(1)
    for (let j = 0; j < 350 && state.tick < review.start; j++) state = await tick(1)
    assert.equal(state.goal, review.target - 1)
    assert.equal(state.tick, review.start)
    assert.equal(state.paused, false)
    assert.equal(await unit.inputValue(), id)
    await tick(2)
    assert.ok(await page.locator('#lead-in').isHidden())
    return review
  }
  await click('shortcut')
  const ride = await seek('coaster')
  const phase = async (at: number, which: string, detail: RegExp) => {
    const state = await tick(ride.start + at - (await tick(0)).tick)
    assert.equal(state.goal, ride.target - 1)
    assert.equal(await page.locator('#ride').getAttribute('data-phase'), which)
    assert.match(await page.locator('#detail').innerText(), detail)
    assert.ok(await page.locator('#hint').isVisible())
    await shot('coaster-' + which)
  }
  await phase(450, 'climb', /Climb to 22/)
  const before = (await tick(0)).tick
  await click('rate')
  const half = await tick(120)
  assert.ok(Math.abs(half.tick - before - 60) <= 1)
  assert.equal(await page.locator('#rate').getAttribute('aria-pressed'), 'true')
  await click('rate')
  assert.ok(Math.abs((await tick(120)).tick - half.tick - 120) <= 1)
  await page.keyboard.press('h')
  assert.ok((await tick(3)).paused)
  assert.match(await page.locator('#briefing').innerText(), /22 m.*pier.*16 m/s)
  await shot('brief')
  await page.keyboard.press('h')
  await tick(1)
  await phase(2100, 'hold', /Stay at 22 m or higher/)
  await phase(3350, 'down', /Dip to 16/)
  const complete = await tick(ride.end + 12 - (await tick(0)).tick)
  assert.equal(complete.goal, ride.target)
  assert.ok(complete.paused)
  assert.equal(await page.locator('#headline').innerText(), course[ride.target - 1].reward)
  await shot('coaster-end')
  // A rehearsal must hand off at the original approach. Check the inherited
  // Space press is cleared, fly without the tape, and repeat from the nest.
  const tryTrick = async (review: (typeof reviews)[number]) => {
    await click('practice')
    let state = await tick(1)
    for (let j = 0; j < 350 && !state.paused; j++) state = await tick(2)
    assert.ok(state.paused)
    assert.equal(state.goal, review.target - 1)
    assert.equal(state.tick, review.start)
    assert.equal(state.mask, 0)
    assert.equal(await page.locator('#title').innerText(), 'Your turn')
    assert.equal(await page.locator('#guide-task').innerText(), course[review.target - 1].name)
    assert.equal((await tick(50)).tick, review.start)
    await shot('practice-' + review.id)
    await click('resume')
    await tick(1)
    assert.ok(await page.locator('#rate').isHidden())
  }
  await tryTrick(ride)
  await page.keyboard.down('d')
  assert.equal((await tick(18)).mask, 2)
  await page.keyboard.up('d')
  assert.equal((await tick(50)).mask, 0)
  await shot('practice-flying')
  await page.keyboard.press('r')
  assert.equal((await tick(1)).phase, 'nest')
  assert.equal(await unit.inputValue(), 'coaster')
  await tryTrick(ride)
  // Drive only the ordinary keyboard path, as a person following the example
  // would. At the end of this one trick the rehearsal must stop.
  const lesson = await page.evaluate(
    () =>
      JSON.parse(document.getElementById('practice-data')!.textContent!).runs[0].tape as [number, number][],
  )
  const keys = ['a', 'd', 'j', 'k', 'w', 's', 'Space']
  const earnTrick = async (review: (typeof reviews)[number]) => {
    let mask = 0,
      time = review.start
    const finish = reviews[review.target]?.start ?? review.end
    const initial = lesson.filter(([t]) => t <= time).at(-1)![1]
    for (const [at, target] of [
      [time, initial],
      ...lesson.filter(([t]) => t > time && t < finish),
      [finish, 0],
    ]) {
      const flying = await tick(at - time)
      assert.equal(flying.tick, at)
      for (const [i, code] of keys.entries()) {
        if ((mask ^ target) & (1 << i)) {
          if (target & (1 << i)) await page.keyboard.down(code)
          else await page.keyboard.up(code)
        }
      }
      mask = target
      time = at
    }
    const earned = await tick(240)
    assert.equal(earned.goal, review.target)
    assert.ok(earned.paused || earned.phase === 'won')
    assert.equal(earned.tick, finish)
    assert.match(await page.locator('#eyebrow').innerText(), /Practice complete/i)
    assert.equal(await page.locator('#headline').innerText(), course[review.target - 1].reward)
    assert.ok(await page.locator('#result').isHidden())
  }
  await earnTrick(ride)
  await shot('practice-success')
  await click('shortcut')
  await seek('sneeze')
  await click('exit')
  await tick(1)
  await unit.selectOption('race', { force: true })
  await click('watch')
  const race = await seek('race')
  const racing = await tick(1390)
  assert.equal(racing.goal, race.target - 1)
  assert.ok(await page.locator('#boost').isVisible())
  await shot('race')
  await click('exit')
  await tick(1)
  await unit.selectOption('course', { force: true })
  await tick(1)
  console.log('Reviewed the coaster, guide, whale and race independently from the nest.')
  // Check the two boundaries as well. A crash in a rehearsal returns to
  // that lesson and a successful final trick counts only as practice.
  await unit.selectOption(reviews[0].id, { force: true })
  await tryTrick(reviews[0])
  await page.keyboard.down('Space')
  assert.equal((await tick(1080)).phase, 'lost')
  await page.keyboard.up('Space')
  assert.match(await page.locator('#result').innerText(), /return to the lesson/)
  await page.keyboard.press('r')
  assert.equal((await tick(1)).phase, 'nest')
  assert.equal(await unit.inputValue(), reviews[0].id)
  const drills = process.argv.includes('drills') ? reviews : [reviews[0], reviews.at(-1)!]
  for (const review of drills) {
    if (review === ride) continue
    await unit.selectOption(review.id, { force: true })
    await tryTrick(review)
    await earnTrick(review)
    console.log('Practice', review.target, review.id)
  }
  await unit.selectOption('course', { force: true })
  await tick(1)
  if (process.argv.includes('tricks')) {
    // Each standalone clip begins on the exact success tick of the preceding
    // objective. Check the live hints and guide for every selectable trick.
    for (const [i, review] of reviews.entries()) {
      const goal = course[i]
      await unit.selectOption(review.id, { force: true })
      assert.equal(await page.locator('#headline').innerText(), goal.name)
      const intro = await page.locator('#description').innerText()
      assert.doesNotMatch(intro, /undefined|NaN|[{}]/)
      await click('watch')
      await seek(review.id)
      const state = await tick(Math.floor((review.end - review.start) / 2))
      assert.equal(state.goal, i, goal.name)
      assert.equal(await page.locator('#task').innerText(), goal.name)
      assert.ok((await page.locator('#detail').innerText()).length > 4)
      await page.keyboard.press('h')
      assert.ok((await tick(5)).paused)
      assert.equal(await page.locator('#guide-task').innerText(), goal.name)
      assert.equal(await page.locator('#briefing').innerText(), intro)
      await page.keyboard.press('h')
      await tick(1)
      const done = await tick(review.end + 12 - state.tick)
      assert.equal(done.goal, i + 1, goal.name)
      if (review.target === course.length) {
        assert.equal(done.phase, 'won')
        assert.ok(await page.locator('#result').isVisible())
        await page.keyboard.press('r')
        await tick(1)
      } else {
        assert.ok(done.paused)
        assert.equal(await page.locator('#headline').innerText(), goal.reward)
      }
      console.log('Trick', i + 1, review.id, done.tick)
    }
    await unit.selectOption('course', { force: true })
    await tick(1)
  }
  const lessons = [
    ['opening', stopAt.lesson, beachCount + 1],
    ['climb', stopAt.climb, 0],
    ['turn', stopAt.save, 3],
    ['retry', 14525, beachCount],
    ['kites', 8328, 1],
    ['chase', 14312, beachCount + 1],
    ['course', recorded.end, course.length],
  ] as const
  for (const [id, end, goal] of lessons) {
    if (id === 'course' && !process.argv.includes('full')) break
    if (id !== 'opening' && id !== 'course') {
      await unit.selectOption(id, { force: true })
      await tick(1)
    }
    await click(id === 'opening' || id === 'course' ? 'long' : 'watch')
    await tick(1)
    assert.equal(await unit.inputValue(), id)
    const start = await tick(8)
    assert.equal(start.tick, 8)
    assert.equal(start.mask & 64, 64)
    if (id === 'opening') {
      await page.keyboard.press('p')
      assert.ok((await tick(25)).paused)
      await page.keyboard.press('p')
      await tick(1)
      const resume = await tick(8)
      assert.equal(resume.tick, 16)
      assert.equal(resume.mask, 64)
      await page.keyboard.down('j')
      await tick(144)
      await page.keyboard.up('j')
      await tick(1)
      assert.deepEqual(await page.locator('#keycaps .pressed').allTextContents(), ['A', 'K'])
      await shot('keys')
      await tick(654)
      assert.deepEqual(await page.locator('#keycaps .pressed').allTextContents(), ['D', 'J'])
      await tick(2670)
      await shot('cat')
    }
    if (id === 'climb') {
      const third = await tick(125)
      assert.equal(third.mask, 64 | 32)
      assert.match(await page.locator('#extra').innerText(), /Hold S/)
      assert.ok(await page.locator('#beat-track').isVisible())
      await shot('climb-third')
      const released = await tick(70)
      assert.equal(released.mask, 0)
      assert.ok(Math.abs(released.balance + 4.5) < 1e-6)
      const mid = await tick(1260)
      assert.equal(mid.goal, 0)
      assert.ok(mid.missed)
      assert.ok(await page.locator('#mark .course-label').isHidden())
      assert.match(await page.locator('#extra').innerText(), /Height .*Airspeed/)
      await shot('climb-mid')
    }
    if (id === 'kites' || id === 'chase') {
      const mid = await tick(id === 'kites' ? 960 : 6780)
      assert.equal(mid.goal, goal - 1)
      assert.ok(mid.missed)
      assert.match((await page.locator('#detail').textContent()) ?? '', /Circle back/)
      await shot(id + '-miss')
    }
    const state = await tick(end + 12 - (await tick(0)).tick)
    await shot(id + '-end')
    assert.equal(state.seed, 73)
    assert.equal(state.goal, goal)
    assert.equal(state.fries, +(goal >= beachCount) + +(goal === course.length))
    assert.equal(state.tick, end)
    assert.equal(state.audio, 'running')
    if (id === 'course') {
      assert.equal(state.phase, 'won')
      assert.ok(Math.abs(state.distance - recorded.distance) < 0.01)
      assert.ok(
        (await page.locator('#result').innerText()).includes(
          course.length + ' / ' + course.length + ' tasks',
        ),
      )
    } else {
      assert.equal(state.phase, 'flying')
      assert.ok(state.paused)
      assert.match(await page.locator('#watchLabel').innerText(), /Watch again/)
      if (id === 'retry') assert.match(await page.locator('#headline').innerText(), /Second pass/)
      if (id === 'climb') {
        assert.match(await page.locator('#description').innerText(), /Height \+17.0 m.*Airspeed \+1.3 m\/s/)
        assert.match(await page.locator('#description').innerText(), /hold W for half a second/)
        assert.ok(state.position[1] > 46.9 && state.speed > 13)
      }
    }
    console.log(browser.version(), id, state.tick, state.phase, state.goal, state.fries, state.distance)
  }
  await page.keyboard.press('r')
  await tick(3)
  await unit.selectOption('climb', { force: true })
  await tick(1)
  await click('practice')
  await tick(1)
  assert.equal((await tick(40)).phase, 'nest')
  await page.keyboard.down('Space')
  await tick(18)
  await page.keyboard.up('Space')
  const practice = await tick(90)
  assert.equal(practice.phase, 'flying')
  assert.equal(practice.mask, 0)
  // The metronome is only a cue. Leaving both hands off misses the
  // exercise's third beat and leaves the tail at its original balance.
  const handsOff = await tick(25)
  assert.equal(handsOff.mask, 0)
  assert.equal(handsOff.balance, 0)
  assert.match(await page.locator('#extra').innerText(), /Hold S/)
  assert.equal(
    await page
      .locator('#pilot')
      .innerText()
      .then((s) => s.toLowerCase()),
    'you',
  )
  await shot('practice')
  await click('exit')
  const rest = await tick(5)
  assert.equal(rest.tick + rest.goal + rest.fries, 0)
  assert.equal(rest.phase, 'nest')
  // Fly the exercise directly via Playwright's keyboard, then confirm
  // that the timed cues leave the pilot in control on the original course.
  await click('practice')
  await tick(1)
  for (let i = 0; i < 50; i++) {
    if (i === 2) await page.keyboard.down('s')
    await page.keyboard.down('Space')
    await tick(20)
    await page.keyboard.up('Space')
    await tick(40)
    if (i === 2) await page.keyboard.up('s')
  }
  const score = await tick(2)
  assert.equal(score.tick, stopAt.climb + 2)
  assert.ok(score.position[1] > 46.9 && score.speed > 13)
  assert.match(await page.locator('#extra').innerText(), /Height \+17.0 m/)
  assert.match(await page.locator('#cue').innerText(), /use W to centre/)
  await shot('climb-practice')
  await tick(42)
  await page.keyboard.down('w')
  const centred = await tick(60)
  await page.keyboard.up('w')
  assert.ok(Math.abs(centred.balance) < 0.01)
  await tick(12)
  assert.match(await page.locator('#cue').innerText(), /Release to glide/)
  // The practice overlay and game have separate animation callbacks.
  // Let both render once beyond the three-second score display.
  await tick(360 - 42 - 60 - 12)
  const flying = await tick(12)
  assert.equal(flying.phase, 'flying')
  assert.ok(flying.position[1] > 43 && flying.speed > 10)
  assert.ok(flying.missed && !flying.paused)
  assert.ok(await page.locator('#prompt').isHidden())
  assert.ok(await page.locator('#mark .course-label').isVisible())
  assert.equal(await page.locator('#steer').innerText(), 'Turn back')
  await shot('climb-resume')
  await click('exit')
  await tick(1)
  await unit.selectOption('opening', { force: true })
  await tick(1)
  await click('practice')
  await tick(1)
  assert.ok(await page.locator('#beat-track').isHidden())
  await page.keyboard.down('Space')
  await tick(18)
  await page.keyboard.up('Space')
  await tick(100)
  assert.ok(await page.locator('#mark .course-label').isVisible())
  assert.match(await page.locator('#cue').innerText(), /bank left/i)
  await click('exit')
  assert.deepEqual(errors, [])
  console.log('Offline controls, pause, practice and restart passed.')
} finally {
  await browser.close()
}
