// Watch locally in real time. Playwright owns a dedicated, temporary Chrome context.
import { chromium } from 'playwright'
import { once } from 'node:events'
import type { AddressInfo } from 'node:net'
import { existsSync, readFileSync } from 'node:fs'
import { preview, base } from './serve.mjs'
import { attach } from './playback'
const mode = process.argv[2] ?? 'full'
const path = '.local/' + mode + '.json'
if (!existsSync(path)) throw new Error('First run npm run replay -- ' + mode)
const tape = JSON.parse(readFileSync(path, 'utf8'))
const server = preview(0)
await once(server, 'listening')
const browser = await chromium.launch({ channel: 'chrome', headless: false })
try {
  const page = await browser.newPage({ viewport: null })
  await attach(
    page,
    tape.changes,
    false,
    tape.summary.phase === 'flying' ? Math.round(tape.summary.time * 120) : 0,
  )
  await page.goto(
    'http://127.0.0.1:' +
      (server.address() as AddressInfo).port +
      base +
      '?inspect&seed=' +
      tape.summary.seed,
  )
  console.log('Watching ' + mode + '. Leave the window focused. Close it to exit.')
  await page.waitForFunction(() => window.flightStatus?.().ready === 24)
  await page.mouse.click(9, 9)
  await new Promise<void>((r) => page.on('close', () => r()))
} finally {
  server.close()
  await browser.close()
}
