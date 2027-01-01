// Browser check with real key down/up events. Only render time is advanced
// manually, using the same public keyboard and 120 Hz clock as a normal run.
import assert from 'node:assert/strict'
import type { Page } from 'playwright'
import { course } from '../src/sim/course'
import { defaults } from '../src/sim/input'
import { lesson, stopAt } from './lesson'

export async function handling(page: Page, shot: (name: string) => Promise<unknown>) {
  const status = () => page.evaluate(() => window.flightStatus())
  const advance = (ticks: number) => page.evaluate((n) => window.advanceFlight(n), ticks)
  const hold = async (codes: string[], n: number) => {
    for (const k of codes) await page.keyboard.down(k)
    await advance(n)
    for (const k of codes) await page.keyboard.up(k)
    return status()
  }
  const launch = async () => {
    await page.keyboard.press('r')
    // The first frame after restart reanchors the clock at the safe perch.
    await advance(1)
    await hold(['Space'], 18)
    await advance(462)
    const glide = await status()
    assert.equal(glide.tick, 480)
    return glide
  }
  const first = await status()
  await page.keyboard.press('h')
  const guide = await page.locator('#bindings').innerText()
  assert.match(guide, /W\s*Tail back/i)
  assert.match(guide, /S\s*Tail in/i)
  assert.match(guide, /J \+ K\s*Flare/i)
  assert.match(guide, /A\s*Steer tail · yaw left/i)
  assert.match(guide, /D\s*Steer tail · yaw right/i)
  assert.match(guide, /Space\s*Stroke both wings/i)
  assert.match(await page.locator('#briefing').innerText(), /A \+ K.*quarter second/)
  const extraHelp = page.locator('#more-help summary')
  await extraHelp.click()
  assert.ok(await page.locator('#turn-left').isVisible())
  assert.equal(await page.locator('#turn-left').innerText(), 'A + K')
  assert.equal(await page.locator('#turn-right').innerText(), 'D + J')
  await shot('guide-turns')
  await extraHelp.click()
  await shot('guide')
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.waitForFunction(() => document.querySelector('canvas')?.width === 1280, undefined, {
    polling: 25,
  })
  await shot('guide-small')
  assert.equal((await status()).tick, first.tick)
  assert.ok(await page.locator('#weather').evaluate((el) => el.getBoundingClientRect().bottom <= innerHeight))
  await page.setViewportSize({ width: 1920, height: 1080 })
  await page.waitForFunction(() => document.querySelector('canvas')?.width === 1920, undefined, {
    polling: 25,
  })
  await page.keyboard.press('h')
  await hold(['a', 'd', 'w', 's', 'j', 'k', 'f'], 24)
  assert.equal((await status()).phase, 'nest')
  const pinned = await hold(['Space'], 48)
  assert.equal(pinned.stroke, 1)
  assert.equal(pinned.fan, 0)
  assert.equal(pinned.counts.stroke, 1)
  assert.match(await page.locator('#hint').innerText(), /Wings held down/i)
  await shot('held')
  await advance(43)
  assert.doesNotMatch(await page.locator('#hint').innerText(), /held down/i)
  const glide = await launch()
  await shot('neutral')
  await hold(['w'], 180)
  assert.match(await page.locator('#tail-position').innerText(), /Back 100%/)
  await shot('back')
  const high = await hold(['w'], 120)
  assert.ok(
    high.speed < glide.speed - 4 && high.position[1] > glide.position[1] && high.energy < glide.energy,
  )
  assert.ok(high.separation > 0.95 && high.levels.flutter > 0.2)
  assert.match(await page.locator('#warning').innerText(), /Stall.*Both wings.*AoA/i)
  await shot('stall')
  await hold(['s'], 173)
  assert.match(await page.locator('#tail-position').innerText(), /Centred/)
  await advance(18)
  const clear = await status()
  assert.ok(clear.speed > 9 && clear.separation < 0.05)
  await shot('recovery')
  await hold(['a', 'k'], 27)
  await advance(22)
  await hold(['w'], 44)
  await advance(256)
  const recovered = await status()
  assert.ok(recovered.phase === 'flying' && recovered.position[1] > 10 && recovered.speed > 12)
  assert.ok(await page.locator('#warning').isHidden())
  await shot('pullout')
  console.log(
    'Glide, pull, separation, dive and recovery',
    [glide, high, clear, recovered].map((s) =>
      [s.tick, s.speed, s.position[1], s.energy, s.separation].map((v) => +v.toFixed(2)),
    ),
  )
  await launch()
  await hold(['s'], 120)
  await shot('forward')
  const spread = await hold(['w', 's', 'd'], 56)
  assert.ok(Math.abs(spread.balance + 9) < 1e-6)
  assert.ok(spread.fan > 0.55 && spread.steer === 1 && spread.stroke === 0)
  await shot('fan')
  await advance(54)
  assert.equal((await status()).steer, 0)
  assert.equal((await status()).fan, 0)
  await launch()
  const flare = await hold(['j', 'k'], 90)
  assert.ok(0 < flare.speed && flare.speed < glide.speed && flare.energy < glide.energy)
  await shot('flare')
  const slow = await hold(['j', 'k'], 54)
  assert.ok(slow.separation > 0.95 && slow.energy < flare.energy)
  assert.match(await page.locator('#hint').innerText(), /Release both/)
  await shot('cupped')
  await advance(210)
  assert.ok((await status()).separation < 0.05)
  for (const key of ['j', 'k']) {
    await launch()
    await hold([key], 24)
    await advance(25)
    assert.match(await page.locator('#hint').innerText(), key === 'j' ? /bank right/ : /bank left/)
    await shot('bank-' + key)
  }
  for (const [yaw, wing, sign] of [
    ['a', 'k', -1],
    ['d', 'j', 1],
  ] as const) {
    await launch()
    const unassisted = await hold([wing], 36)
    assert.equal(unassisted.steer, 0)
    await advance(36)
    const bank = await status()
    await launch()
    const steering = await hold([yaw, wing], 36)
    assert.equal(steering.steer, sign)
    assert.ok(steering.fan > 0.85)
    await shot('turn-' + yaw)
    await advance(36)
    const coordinated = await status()
    assert.ok(Math.abs(coordinated.slip) < Math.abs(bank.slip) * 0.45)
    console.log(yaw, wing, 'sideslip in degrees, wing only / coordinated', bank.slip, coordinated.slip)
    await advance(36)
    const relaxed = await status()
    assert.equal(relaxed.steer, 0)
    assert.equal(relaxed.fan, 0)
    await shot('turn-release-' + yaw)
  }
  await page.keyboard.press('r')
  await advance(1)
  assert.deepEqual((await status()).wind, first.wind)
  // Test the actual keyboard listener, independent of the tape player.
  // One tap flies wide. Repeat it and fly the same six tricks at laptop size.
  await hold(['Space'], 18)
  await advance(960 - 18)
  assert.ok((await status()).missed)
  assert.equal((await status()).goal, 0)
  assert.equal(await page.locator('#steer').innerText(), 'Turn back')
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.keyboard.press('r')
  await advance(1)
  const checks = [
    [192, 'left-down', 'Left + down'],
    [360, 'aligned', 'On line'],
    [820, 'to-balloons', 'Right'],
    [3350, 'release', 'Bombs away!'],
    [4450, 'beak', 'Clear the hand!'],
    [6080, 'inside', 'Keep going. Clear the far end!'],
  ] as const
  let clock = 0,
    checkpoint = 0
  const glideUntil = async (until: number) => {
    while (checks[checkpoint]?.[0] <= until) {
      const [at, name, text] = checks[checkpoint++]
      assert.ok(clock <= at)
      await advance(at - clock)
      clock = at
      const marker = at < 1000
      assert.equal(await page.locator(marker ? '#steer' : '#detail').innerText(), text)
      assert.equal(await page.locator('#mark .course-label').isVisible(), marker)
      assert.equal(await page.locator('#mark #ring').isVisible(), marker)
      assert.equal((await status()).tick, at)
      await shot('lesson-' + name)
    }
    if (until > clock) await advance(until - clock)
    clock = until
  }
  for (const [t, length, mask] of lesson) {
    await glideUntil(t)
    const chord = defaults.filter((_, i) => mask & (1 << i))
    await hold(
      chord.map((key) => (key === 'Space' ? key : key.slice(3).toLowerCase())),
      length,
    )
    clock += length
  }
  await glideUntil(stopAt.lesson)
  const opening = await status()
  assert.deepEqual(
    [opening.goal, opening.tick, opening.fries, opening.missed, opening.mask],
    [6, 6240, 1, false, 0],
  )
  assert.match(await page.locator('#leg').innerText(), new RegExp('Trick 7 / ' + course.length, 'i'))
  assert.match(await page.locator('#task').innerText(), /Photobomb/)
  console.log('Keyboard launch, left bank, 6 tricks and next mark verified at tick', opening.tick)
  // This was the spiral: full strokes, 250 ms down and 250 ms up, no
  // steering. Check actual Space events as well as the separate simulation.
  for (const down of [30, 20]) {
    await page.keyboard.press('r')
    await advance(1)
    const start = await status()
    for (let i = 0; i < 104; i++) {
      const bottom = await hold(['Space'], down)
      assert.equal(bottom.stroke, 1)
      if (!i) assert.doesNotMatch(await page.locator('#hint').innerText(), /held down/i)
      await advance(60 - down)
      const top = await status()
      assert.equal(top.stroke, 0)
      assert.equal(top.phase, 'flying')
      assert.equal(top.mask, 0)
    }
    const end = await status()
    assert.equal(end.tick, 6240)
    assert.equal(end.goal, 0)
    assert.equal(end.counts.stroke - start.counts.stroke, 104)
    assert.equal(end.counts.recover - start.counts.recover, 104)
    assert.ok(end.position[1] > start.position[1] + (down === 30 ? 25 : 32))
    assert.ok(end.speed > 10 && end.energy > start.energy + 240)
    assert.equal(end.balance, 0)
    await shot('beats-' + down)
    console.log(
      '104 beats, held ticks, height gain (m), airspeed (m/s)',
      down,
      end.position[1] - start.position[1],
      end.speed,
    )
  }
  await page.setViewportSize({ width: 1920, height: 1080 })
  await page.keyboard.press('r')
  await advance(1)
  let prior = first
  for (let n = 0; n < 3; n++) {
    await page.keyboard.press('h')
    await page.locator('#weather').click()
    await advance(1)
    const next = await status()
    assert.notEqual(next.seed, prior.seed)
    assert.notEqual(next.pattern, prior.pattern)
    assert.notDeepEqual(next.wind, prior.wind)
    assert.equal(await page.locator('#wind-speed').innerText(), Math.hypot(...next.wind).toFixed(1))
    assert.ok((await page.locator('#forecast').innerText()).includes(next.pattern))
    await shot('weather-' + n)
    await page.keyboard.press('r')
    await advance(1)
    assert.deepEqual((await status()).wind, next.wind)
    console.log(
      'Weather',
      next.seed,
      next.pattern,
      next.wind.map((x) => +x.toFixed(2)),
    )
    prior = next
  }
}
