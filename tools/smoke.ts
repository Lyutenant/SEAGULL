import type { Page } from 'playwright'
import assert from 'node:assert/strict'
export async function smoke(page: Page, shot: (name: string) => Promise<unknown>) {
  const status = () => page.evaluate(() => window.flightStatus())
  const key = page.keyboard
  const wait = (ms: number) => page.waitForTimeout(ms)
  await key.down('d')
  await page.evaluate(() => window.dispatchEvent(new Event('blur')))
  const paused = await status()
  assert.equal(paused.mask, 0)
  assert.ok(paused.paused && paused.playing === 0)
  await key.up('d')
  await wait(250)
  assert.equal((await status()).tick, paused.tick)
  await shot('guide')
  await page.locator('#vol').fill('35')
  assert.equal(await page.locator('#vol').inputValue(), '35')
  await page.locator('#vol').fill('74')
  await page.locator('#bindings button').last().click()
  await key.press('f')
  await page.locator('#resume').click()
  await wait(150)
  const resumed = await status()
  assert.ok(!resumed.paused && resumed.tick > paused.tick && resumed.tick - paused.tick < 38)
  if (page.context().browser()?.browserType().name() === 'chromium') {
    // Turn off focus emulation before switching tabs. Headless Chrome may keep
    // document.visibilityState at visible even while the tab has lost focus.
    const session = await page.context().newCDPSession(page)
    await session.send('Emulation.setFocusEmulationEnabled', { enabled: false })
    await key.down('k')
    const other = await page.context().newPage()
    await other.bringToFront()
    await wait(200)
    const away = await status()
    assert.ok(away.paused && !away.mask && !away.playing)
    await page.bringToFront()
    await other.close()
    await key.up('k')
    await wait(150)
    assert.equal((await status()).tick, away.tick)
    console.log('Background tab kept tick', away.tick)
    await session.detach()
    // Visibility and resumed animation callbacks can lag behind a tab switch.
    // The game ignores a key sent to a hidden tab. Wait for actual foreground.
    await page.waitForFunction(() => document.hasFocus() && !document.hidden, undefined, {
      timeout: 3000,
      polling: 50,
    })
    assert.ok((await status()).paused)
    assert.equal((await status()).tick, away.tick)
    await key.press('p')
    await page.waitForFunction(
      (tick) => {
        const now = window.flightStatus()
        return !now.paused && now.tick > tick
      },
      away.tick,
      { timeout: 2000 },
    )
    console.log('Resumed on explicit input at tick', (await status()).tick)
  }
  // Exercise the hidden handler independently of blur, including the pause latch.
  await key.down('s')
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, value: true })
    document.dispatchEvent(new Event('visibilitychange'))
  })
  const hidden = await status()
  assert.ok(hidden.paused && !hidden.mask && !hidden.playing)
  await key.up('s')
  await wait(180)
  await page.evaluate(() => {
    Reflect.deleteProperty(document, 'hidden')
    document.dispatchEvent(new Event('visibilitychange'))
  })
  await wait(120)
  assert.equal((await status()).tick, hidden.tick)
  console.log('Synthetic visibility change kept tick', hidden.tick)
  await key.press('p')
  await key.press('r')
  await key.down('Space')
  await wait(70)
  await key.up('Space')
  assert.equal((await status()).phase, 'nest')
  assert.ok((await page.locator('#hint').innerText()).includes('F'))
  await key.down('f')
  await wait(80)
  await key.up('f')
  assert.equal((await status()).phase, 'flying')
  await key.press('h')
  await page.locator('#default').click()
  await page.locator('#resume').click()
  await key.press('m')
  assert.ok((await status()).muted)
  await key.press('m')
  assert.ok(!(await status()).muted)
  await page.setViewportSize({ width: 1134, height: 698 })
  await key.press('v')
  await wait(80)
  await shot('diagnostics')
  assert.ok((await page.locator('#stats').innerText()).includes('SEED 73'))
  await key.press('v')
  await page.setViewportSize({ width: 1920, height: 1080 })
  const times: number[] = []
  for (let i = 0; i < 6; i++) {
    const elapsed = await page.evaluate(async () => {
      const start = performance.now()
      window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyR' }))
      await new Promise((r) => requestAnimationFrame(r))
      await new Promise((r) => requestAnimationFrame(r))
      return performance.now() - start
    })
    times.push(elapsed)
    const restored = await status()
    assert.equal(restored.phase, 'nest')
    assert.equal(restored.seed, 73)
    assert.ok(
      !restored.mask &&
        !restored.tick &&
        !restored.fries &&
        !restored.goal &&
        !restored.balance &&
        !restored.steer &&
        !restored.fan &&
        !restored.stroke,
    )
    assert.deepEqual(restored.position, [0, 30, 0])
    if (i !== 5) {
      await key.down('Space')
      await wait(80)
      await key.up('Space')
    }
  }
  console.log('Warm restarts ms', times.map(Math.round))
  assert.ok(Math.max(...times) < 1000)
  await key.press('p')
  await page.locator('#weather').click()
  assert.notEqual((await status()).seed, 73)
  const start = (await status()).counts.stroke
  await key.down('Space')
  await key.down('Space')
  await wait(600)
  await key.up('Space')
  assert.equal((await status()).counts.stroke, start + 1)
  await key.press('r')
  await key.down('s')
  await key.down('Space')
  await wait(155)
  await key.up('Space')
  await wait(1530)
  await key.up('s')
  await shot('dive')
  await page.waitForFunction(() => window.flightStatus().phase === 'impact', undefined, { timeout: 11000 })
  await shot('hit')
  await page.waitForFunction(() => window.flightStatus().phase === 'lost')
  await shot('loss')
  const lost = await status()
  assert.ok(lost.cause && lost.fries === 0 && lost.counts.cry > 0)
  console.log('Crash', lost.cause, lost.tick, lost.counts)
  await key.press('r')
  assert.equal((await status()).phase, 'nest')
}
