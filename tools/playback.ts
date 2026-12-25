import type { Page } from 'playwright'
import type { Change } from './replay'
import { defaults } from '../src/sim/input'

declare global {
  interface Window {
    advanceFlight: (ticks: number) => Promise<void>
    resumeBrowserFrames: () => void
    showControls: (rate: number) => void
  }
}

// This driver never receives the simulation, pilot, or a state setter. It can
// supply key events at tick boundaries and control render timestamps for QA.
export async function attach(page: Page, changes: Change[], manual = true, stopAt = 0) {
  await page.addInitScript(
    ({ codes, changes, manual, stopAt }) => {
      const native = window.requestAnimationFrame
      let k = 0,
        mask = 0,
        now = 0
      let armed = manual,
        callback: FrameRequestCallback
      if (!manual) window.addEventListener('pointerdown', () => (armed = true), { once: true })
      if (manual)
        window.requestAnimationFrame = (f) => {
          callback = f
          return 1
        }
      window.addEventListener('flight:tick', (ev) => {
        const tick = (ev as CustomEvent<number>).detail
        if (!armed) return
        if (stopAt > 0 && tick >= stopAt && !manual) {
          armed = false
          window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyP' }))
          return
        }
        if (changes[k]?.[0] !== tick) {
          if (!manual && tick % 30 === 0) window.showControls(1)
          return
        }
        const next = changes[k++][1]
        for (let i = 0; i < 7; i++)
          if ((next ^ mask) & (1 << i))
            window.dispatchEvent(
              new KeyboardEvent(next & (1 << i) ? 'keydown' : 'keyup', { code: codes[i], bubbles: true }),
            )
        mask = next
        if (!manual) window.showControls(1)
      })
      window.advanceFlight = async (n) => {
        if (!now) now = performance.now() + 100
        for (let i = 0; i < n; i += 12) {
          now += (Math.min(n - i, 12) * 1000) / 120
          callback(now)
          if (i % 216 === 204) await new Promise((r) => setTimeout(r, 1))
        }
      }
      window.pump = (n) => window.advanceFlight(n * 12)
      // Return the same frame callback to the browser once, then let the
      // original clock drive the remainder. No frame interpolation or seek.
      window.resumeBrowserFrames = () => {
        if (!manual || window.requestAnimationFrame === native) return
        window.requestAnimationFrame = native
        window.requestAnimationFrame(callback)
      }
      window.showControls = (rate) => {
        const s = window.flightStatus()
        let root = document.getElementById('controls')
        if (!root) {
          root = document.createElement('div')
          root.id = 'controls'
          root.style.cssText =
            'position:fixed;top:4%;left:50%;transform:translateX(-50%);display:flex;align-items:center;gap:6px;background:#09253de0;color:white;padding:10px 15px;border-radius:16px;font:bold 13px Helvetica,Arial,sans-serif;box-shadow:0 3px 16px #13243121'
          for (const name of ['', 'W', 'A', 'S', 'D', 'Space', 'J', 'K']) {
            const span = document.createElement('span')
            span.textContent = name
            span.style.cssText = name
              ? 'border:1px solid #ffffff73; border-radius:5px; padding:5px 8px;'
              : 'min-width:160px;letter-spacing:0.4px;font-variant-numeric:tabular-nums;'
            root.append(span)
          }
          const style = document.createElement('style')
          style.textContent = 'body:has(#sheet:not([hidden])) #controls{display:none!important}'
          document.head.append(style)
          document.body.append(root)
        }
        root.style.visibility = s.phase === 'won' || s.phase === 'lost' ? 'hidden' : 'visible'
        const sec = Math.floor(s.tick / 120)
        root.firstElementChild!.textContent =
          'SEED ' +
          s.seed +
          '   ·   ' +
          Math.floor(sec / 60) +
          ':' +
          String(sec % 60).padStart(2, '0') +
          '   ·   ' +
          rate +
          '×'
        const order = [4, 0, 5, 1, 6, 2, 3]
        for (let i = 0; i < 7; i++) {
          const { style } = root.children[i + 1] as HTMLElement
          const held = mask & (1 << order[i])
          style.background = held ? '#ffdb70' : 'transparent'
          style.color = held ? '#0e293d' : 'white'
        }
      }
    },
    { codes: defaults, changes, manual, stopAt },
  )
}
