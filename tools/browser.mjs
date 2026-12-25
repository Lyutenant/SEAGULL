import { existsSync } from 'node:fs'
if (!process.env.PLAYWRIGHT_BROWSERS_PATH && existsSync('.local/browsers'))
  process.env.PLAYWRIGHT_BROWSERS_PATH = '.local/browsers'
await import('./browser.ts')
