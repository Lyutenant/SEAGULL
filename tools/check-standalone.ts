// Exercise an isolated copy with a different filename, offline and without an HTTP server.
import assert from 'node:assert/strict'
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmdirSync,
  unlinkSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { attach } from './playback'
import { installMeter } from './endurance'
import { course } from '../src/sim/course'
import { handling } from './handling'
import { recorded } from './lesson'

if (!process.env.PLAYWRIGHT_BROWSERS_PATH && existsSync('.local/browsers'))
  process.env.PLAYWRIGHT_BROWSERS_PATH = '.local/browsers'
const { chromium, webkit } = await import('playwright')
const web = process.argv.includes('webkit')
const browser = await (web ? webkit : chromium).launch(web ? {} : { channel: 'chrome' })
const dir = mkdtempSync(join(tmpdir(), 'Seagull offline '))
const file = join(dir, 'A gull & its lunch.html')
const url = pathToFileURL(file).href
const prefix = '.local/captures/standalone-' + (web ? 'webkit-' : 'chrome-')
try {
  copyFileSync('Seagull.html', file)
  mkdirSync('.local/captures', { recursive: true })
  const context = await browser.newContext({ offline: true, viewport: { width: 1440, height: 900 } })
  const errors: string[] = []
  context.on('request', (r) => {
    if (!r.url().startsWith('data:') && r.url().split('?')[0] !== url) errors.push(r.url().slice(0, 200))
  })
  context.on('requestfailed', (r) => errors.push(r.url().slice(0, 200)))
  context.on('page', (p) => {
    p.on('pageerror', (err) => {
      console.log(err.message)
      errors.push(err.message)
    })
    p.on('console', (m) => {
      if (m.type() === 'error' || m.text().includes('Could not decode')) errors.push(m.text().slice(0, 200))
    })
  })
  const page = await context.newPage()
  await installMeter(page)
  await page.goto(url)
  await page.locator('#loading').waitFor({ state: 'hidden', timeout: 12000 })
  assert.match(await page.locator('#hint').innerText(), /Tap to take flight/)
  await page.screenshot({ path: prefix + 'nest.jpg' })
  await page.keyboard.down('Space')
  await page.waitForTimeout(155)
  await page.keyboard.up('Space')
  await page.locator('#flight').waitFor()
  await page.locator('#mark .course-label').waitFor()
  assert.match(await page.locator('#task').innerText(), /Bank left/)
  await page.waitForFunction(
    () => {
      if (!window.meter) return false
      const a = new Float32Array(2048)
      window.meter.getFloatTimeDomainData(a)
      return a.some((v) => Math.abs(v) > 0.001)
    },
    undefined,
    { timeout: 5000 },
  )
  await page.screenshot({ path: prefix + 'flight.jpg' })
  await page.keyboard.press('r')
  await page.getByText('Tap to take flight').waitFor()
  await page.close()
  assert.deepEqual(errors, [])
  console.log(browser.version(), 'Offline launch, audible output, flight and restart passed.')
  if (process.argv.includes('handling')) {
    const practice = await context.newPage()
    await practice.setViewportSize({ width: 1920, height: 1080 })
    await attach(practice, [])
    await practice.goto(url + '?inspect&seed=73')
    await practice.waitForFunction(() => window.flightStatus?.().ready === 18, undefined, {
      polling: 50,
      timeout: 12000,
    })
    await handling(practice, (name) => practice.screenshot({ path: prefix + name + '.jpg', quality: 90 }))
    await practice.close()
    assert.deepEqual(errors, [])
    console.log('Offline balance, stalls, bank, recovery and weather passed.')
  }
  if (process.argv.includes('full')) {
    const run = await context.newPage()
    await attach(run, JSON.parse(readFileSync('tests/seed73.keys.json', 'utf8')))
    await run.goto(url + '?inspect&seed=73')
    await run.waitForFunction(() => window.flightStatus?.().ready === 18, undefined, {
      polling: 50,
      timeout: 12000,
    })
    await run.mouse.click(12, 12)
    let last = 0
    for (const end of [4700, 90000, recorded.end]) {
      await run.evaluate((n) => window.advanceFlight(n), end - last)
      last = end
      const s = await run.evaluate(() => window.flightStatus())
      console.log('tick', s.tick, s.phase, 'goals', s.goal, 'fries', s.fries, 'audio', s.ready)
      assert.equal(s.tick, end)
      assert.equal(s.fries, end === recorded.end ? 2 : 1)
      assert.equal(s.counts.snatch, s.fries)
      assert.equal(s.audio, 'running')
      await run.screenshot({ path: prefix + end + '.jpg' })
    }
    const won = await run.evaluate(() => window.flightStatus())
    assert.equal(won.phase, 'won')
    assert.equal(won.goal, course.length)
    assert.ok(Math.abs(won.distance - recorded.distance) < 0.01)
    await run.keyboard.press('r')
    await run.evaluate(() => window.pump(1))
    assert.equal((await run.evaluate(() => window.flightStatus())).phase, 'nest')
    assert.deepEqual(errors, [])
    console.log('Offline recorded flight completed from nest to exit. All 18 clips decoded.')
  }
} finally {
  await browser.close()
  if (existsSync(file)) unlinkSync(file)
  rmdirSync(dir)
}
