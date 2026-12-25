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
  await page.waitForURL(/inspect.*seed=73.*lesson=opening/)
  await page.waitForFunction(() => window.flightStatus?.().ready === 18, undefined, {
    polling: 20,
    timeout: 12000,
  })
  await tick(2)
  assert.equal(await unit.inputValue(), 'opening')
  await shot('start')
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
    await click(id === 'course' ? 'long' : 'watch')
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
      assert.match(await page.locator('#result').innerText(), /140 \/ 140 tasks/)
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
