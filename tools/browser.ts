// A temporary static server, a fresh browser context, and ordinary key events.
// -- full / circuit / crash use recorded input against the production build.
// Synthetic RAF timestamps speed up inspection, never used for performance measurements.
import { chromium, webkit } from 'playwright'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { preview, base } from './serve.mjs'
import type { AddressInfo } from 'node:net'
import { once } from 'node:events'
import assert from 'node:assert/strict'
import { course, type Trick } from '../src/sim/course'
import { Key } from '../src/sim/input'
import { attach } from './playback'
import { smoke } from './smoke'
import { handling } from './handling'
import { measure, installMeter } from './endurance'

declare global {
  interface Window {
    flightStatus(): {
      tick: number
      seed: number
      phase: string
      paused: boolean
      mask: number
      missed: boolean
      goal: number
      fries: number
      cause: string
      distance: number
      position: number[]
      speed: number
      balance: number
      steer: number
      slip: number
      fan: number
      stroke: number
      wind: number[]
      pattern: string
      energy: number
      separation: number
      attack: number[]
      ready: number
      levels: { surf: number; breeze: number; rush: number; flutter: number; rotors: number }
      audio: string
      playing: number
      counts: Record<string, number>
      muted: boolean
      calls: number
      triangles: number
      geometries: number
    }
    pump: (n: number) => Promise<void>
    finishCapture: () => Promise<string>
  }
}
const web = process.argv.includes('webkit')
const mode = process.argv.slice(2).find((s) => s !== 'webkit') || 'smoke'
const host = preview(0)
await once(host, 'listening')
const root = 'http://127.0.0.1:' + (host.address() as AddressInfo).port
const url = root + base + '?inspect&seed=73'
const browser = await (web ? webkit : chromium).launch(web ? {} : { channel: 'chrome' })
const out = '.local/captures/'
try {
  const context = await browser.newContext({ viewport: { width: 1920, height: 1080 } })
  const page = await context.newPage()
  const errors: string[] = []
  const prefix = web ? 'webkit-' : ''
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
    if (m.type() !== 'info') console.log(m.type(), m.text().slice(0, 650))
  })
  page.on('pageerror', (e) => {
    errors.push(e.message)
    console.error(e)
  })
  page.on('response', (r) => {
    const path = new URL(r.url()).pathname
    const mime = path.endsWith('.mp3')
      ? 'audio/mpeg'
      : path.endsWith('.svg')
        ? 'image/svg+xml'
        : path.endsWith('.js')
          ? 'text/javascript'
          : path.endsWith('.css')
            ? 'text/css'
            : 'text/html'
    if (!r.ok() || !r.url().startsWith(root + base) || !r.headers()['content-type']?.startsWith(mime))
      errors.push(r.url())
  })
  page.on('requestfailed', (r) => errors.push(r.url()))
  const status = () => page.evaluate(() => window.flightStatus())
  mkdirSync(out, { recursive: true })
  const shot = (name: string) => page.screenshot({ path: out + prefix + name + '.jpg', quality: 94 })
  const landing = mode === 'landing'
  const live = mode === 'live' || mode === 'endurance' || landing
  const replay = !live && !['smoke', 'bench', 'look', 'handling'].includes(mode)
  const captureMix = !web && (mode === 'live' || (mode === 'endurance' && process.argv.includes('capture')))
  if (captureMix || (!web && mode === 'smoke'))
    await page.addInitScript(() => {
      // Tap a read-only copy of the post-compressor game bus. No microphone or system audio.
      const create = AudioContext.prototype.createDynamicsCompressor
      AudioContext.prototype.createDynamicsCompressor = function () {
        const comp = create.call(this),
          destination = this.createMediaStreamDestination()
        comp.connect(destination)
        const recorder = new MediaRecorder(destination.stream)
        const chunks: Blob[] = []
        recorder.ondataavailable = (e) => chunks.push(e.data)
        recorder.start(1000)
        window.finishCapture = async () => {
          const done = new Promise((r) => (recorder.onstop = r))
          recorder.stop()
          await done
          const reader = new FileReader()
          return await new Promise<string>((resolve, reject) => {
            reader.onload = () => resolve(String(reader.result).split(',')[1])
            reader.onerror = () => reject(reader.error)
            reader.readAsDataURL(new Blob(chunks))
          })
        }
        return comp
      }
    })
  const detour = (mode === 'endurance' || landing) && process.argv.includes('return')
  const practice = process.argv.find((s) =>
    ['balance', 'flare', 'glide', 'pairs', 'save', 'bank', 'turn', 'climb'].includes(s),
  )
  const tapeName = detour
    ? 'return'
    : landing || mode === 'endurance'
      ? process.argv.includes('recorded')
        ? 'recorded'
        : 'full'
      : live
        ? (practice ?? 'lesson')
        : mode
  const tape = replay || live ? JSON.parse(readFileSync('.local/' + tapeName + '.json', 'utf8')) : null
  if (live) {
    await installMeter(page)
    await attach(page, tape.changes, landing, mode === 'live' ? Math.round(tape.summary.time * 120) : 0)
  }
  if (replay) await attach(page, tape.changes)
  if (mode === 'handling') await attach(page, [])
  assert.equal((await fetch(root + '/')).status, 404)
  assert.equal((await fetch(root + '/seagull/')).status, 404)
  await page.goto(replay ? url.replace('seed=73', 'seed=' + tape.summary.seed) : url)
  assert.equal((await fetch(root + base + 'sound/Stroke.mp3')).status, 404)
  await page.waitForFunction(
    () => typeof window.flightStatus === 'function' && window.flightStatus().ready === 24,
    undefined,
    { polling: 100, timeout: 16000 },
  )
  await page.waitForTimeout(425)
  console.log(
    browser.version(),
    mode,
    await page.evaluate(() => {
      const gl = document.querySelector('canvas')!.getContext('webgl2')!
      const entries = [
        ...performance.getEntriesByType('navigation'),
        ...performance.getEntriesByType('resource'),
      ] as PerformanceResourceTiming[]
      return {
        firstRender: performance.getEntriesByName('nest-ready')[0]?.startTime,
        renderer: gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info')!.UNMASKED_RENDERER_WEBGL),
        encoded: entries.reduce((n, e) => n + e.encodedBodySize, 0),
        transfer: entries.reduce((n, e) => n + e.transferSize, 0),
        resources: entries.length,
      }
    }),
  )
  await shot('nest')
  if (mode === 'handling') await handling(page, shot)
  else if (live) {
    if (landing) {
      // Run all the inputs through the transformation, then time the race and getaway.
      await page.mouse.click(10, 10)
      const crown = course.findIndex((g) => g.kind === 'crown')
      const from = tape.summary.splits[crown]
      const state = await page.evaluate(async (tick: number) => {
        await window.advanceFlight(tick)
        const s = window.flightStatus()
        window.resumeBrowserFrames()
        return s
      }, from)
      assert.equal(state.tick, from)
      assert.equal(state.goal, crown + 1)
      assert.equal(state.fries, 1)
      console.log('Timing from the crown', state.tick, state.distance)
    }
    const report =
      prefix +
      mode +
      (detour ? '-return' : tapeName === 'recorded' ? '-recorded' : practice ? '-' + practice : '')
    await measure(page, tape.summary, '.local/' + report + '-result.json')
    if (captureMix) {
      await page.waitForTimeout(150)
      writeFileSync(
        '.local/' + tapeName + '-mix.webm',
        Buffer.from(await page.evaluate(() => window.finishCapture()), 'base64'),
      )
    }
  } else if (replay) {
    await page.mouse.click(10, 10)
    // Pick frames relative to this tape's actual gate and closest beak ticks.
    // The circuit and other weather seeds need different timestamps.
    const { splits, passes } = tape.summary
    const first = passes[0]?.at
    const second = passes[2]?.at
    const last = passes.find((p: { food: number }) => p.food === 1)?.at
    const cleared = (kind: Trick) => splits[course.findIndex((g) => g.kind === kind)]
    const afterKey = (kind: Trick, mask: number, press: boolean) =>
      tape.changes.find(
        ([t, m]: [number, number]) => t > cleared(kind) + 120 && Boolean(m & mask) === press,
      )?.[0] ?? NaN
    const vent = afterKey('charge', Key.W, false),
      lid = afterKey('rocket', Key.Space, true)
    const framesAt: [number, string][] = [
      [12, 'launch'],
      [36, 'fold'],
      [190, 'bank-left'],
      [600, 'beach'],
      [mode === 'loop-kite' ? 960 : NaN, 'missed-kite'],
      [mode === 'loop-drone' ? 6790 : NaN, 'missed-net'],
      [mode === 'loop-cat' ? 7440 : NaN, 'seaward'],
      [mode === 'loop-drone' ? 10200 : NaN, 'pursuit'],
      [mode === 'loop-drone' ? 13100 : NaN, 'retry-net'],
      [cleared('pop') - 250, 'party'],
      [cleared('pop') + 32, 'confetti'],
      [cleared('cat') - 230, 'towel'],
      [cleared('cat') - 60, 'dropping'],
      [cleared('cat') + 45, 'cat'],
      [splits[2] - 170, 'towers'],
      [first - 600, 'crowd'],
      [first - 310, 'approach'],
      [first - 136, 'fry'],
      [first - 48, 'close'],
      [first - 8, 'snatch'],
      [first + 36, 'escape'],
      [first + 110, 'low'],
      [first + 1700, 'bank'],
      [second - 410, 'retry'],
      [second - 95, 'return'],
      [second - 16, 'almost'],
      [second + 90, 'gotit'],
      [cleared('drone') - 740, 'drone'],
      [cleared('drone') - 220, 'tunnel'],
      [cleared('drone') + 52, 'trapped'],
      [cleared('photo') - 281, 'wedding'],
      [cleared('photo') + 34, 'photo'],
      [cleared('skim') - 220, 'dolphins'],
      [cleared('bell') - 232, 'bell'],
      [cleared('bell') + 430, 'coaster-climb'],
      [cleared('coaster') - 1960, 'pier'],
      [cleared('coaster') - 600, 'coaster-dip'],
      [cleared('coaster') + 56, 'over-pier'],
      [cleared('quiet') - 340, 'quiet'],
      [cleared('slalom') - 590, 'marina'],
      [cleared('flock') - 330, 'flock'],
      [cleared('lift') - 440, 'hotels'],
      [cleared('bridge') - 1240, 'bridge'],
      [cleared('parade') - 630, 'ducks'],
      [cleared('charge') - 520, 'charge'],
      [cleared('rocket') - 2160, 'boost'],
      [cleared('rocket') + 360, 'apex'],
      [cleared('dive') - 1640, 'dive'],
      [cleared('dive') - 535, 'pullout'],
      [cleared('crown') - 230, 'arena'],
      [cleared('race') - 3630, 'start'],
      [cleared('race') - 2490, 'race'],
      [cleared('race') - 240, 'finish'],
      [cleared('veil') - 510, 'veil'],
      [cleared('volley') - 254, 'volley'],
      [cleared('sneeze') - 360, 'sneeze'],
      [cleared('hat') - 380, 'hat'],
      [cleared('ski') - 260, 'ski'],
      [cleared('toast') - 204, 'toast'],
      [cleared('lift') - 930, 'lift'],
      [cleared('egg') - 330, 'egg'],
      [cleared('speed') - 245, 'speed'],
      [cleared('pelican') - 390, 'pelican'],
      [cleared('bowl') - 197, 'bowl'],
      [cleared('owl') - 260, 'owl'],
      [cleared('pig') - 390, 'pig'],
      [cleared('judges') - 244, 'judges'],
      [cleared('bow') - 230, 'bow'],
      [cleared('order') - 260, 'order'],
      [cleared('volley') + 95, 'serve'],
      [cleared('hat') + 75, 'captain'],
      [cleared('toast') - 1760, 'toast-one'],
      [cleared('toast') - 890, 'toast-two'],
      [cleared('bowl') + 66, 'strike'],
      [vent + 9, 'tank'],
      [vent + 80, 'ejected'],
      [lid - 57, 'kettle'],
      [lid + 39, 'whistle'],
      [cleared('judges') + 52, 'tens'],
      [cleared('order') - 58, 'nod'],
      [cleared('slalom') - 2940, 'buoys'],
      [cleared('race') - 2740, 'boosting'],
      [last - 660, 'entrance'],
      [last - 134, 'diner'],
      [last - 52, 'dessert'],
      [last - 14, 'catch'],
      [last + 135, 'exit'],
    ]
    const checkpoints = framesAt.filter(([t]) => Number.isFinite(t) && t > 0).sort((a, b) => a[0] - b[0])
    let count = 0
    for (const [tick, name] of checkpoints) {
      if (Math.round(tick / 12) * 12 >= tape.summary.time * 120) break
      const frames = Math.round(tick / 12)
      await page.evaluate((n) => window.pump(n), frames - count)
      count = frames
      const s = await status()
      console.log(
        name,
        s.tick,
        s.goal,
        s.fries,
        s.phase,
        s.cause,
        Math.round(s.position[1]),
        s.calls,
        s.triangles,
      )
      if (['missed-kite', 'missed-net'].includes(name)) {
        assert.equal(s.missed, true)
        assert.equal(await page.locator('#steer').innerText(), 'Turn back')
        const label = await page.locator('#mark .course-label').boundingBox()
        assert.ok(label && label.width > 60 && label.x >= 8 && label.x + label.width <= 1912)
        assert.ok(await page.locator('#mark #ring').isVisible())
      }
      if (name === 'seaward') assert.ok(!(await page.locator('#cameo').isVisible()))
      if (name === 'race' && s.goal === course.findIndex((m) => m.kind === 'race')) {
        assert.ok(await page.locator('#cameo').isVisible())
        const lead = (await page.locator('#cameo span').textContent()) ?? ''
        assert.match(lead, /^(Ahead|Behind) by/)
        assert.ok((await page.locator('#detail').textContent())?.startsWith(lead))
        assert.ok(s.counts.honk > 0 && s.counts.booster > 0)
      }
      if (name === 'retry-net') {
        assert.equal(s.missed, true)
        assert.doesNotMatch(await page.locator('#detail').innerText(), /Circle back/)
      }
      if (name === 'low' && ['circuit', 'return', 'retry-crash'].includes(mode)) {
        assert.equal(s.fries, 0)
        assert.match(await page.locator('#note').innerText(), /Missed by 4 cm · Too far right/)
        assert.match((await page.locator('#detail').textContent()) ?? '', /Circle back/)
        assert.doesNotMatch((await page.locator('#hint').textContent()) ?? '', /brake/i)
      }
      await shot(mode + '-' + name)
      if (s.phase !== 'flying') break
    }
    await page.evaluate((n) => window.advanceFlight(n), Math.round(tape.summary.time * 120) - count * 12)
    const s = await status()
    console.log(s)
    if (s.phase === 'impact') {
      await page.evaluate(() => window.pump(5))
      await shot(mode + '-impact')
      if (mode === 'retry-crash') assert.equal((await status()).phase, 'impact')
      else {
        await page.evaluate(() => window.pump(11))
        assert.equal((await status()).phase, 'lost')
      }
    }
    await shot(mode + '-end')
    if (s.phase === 'won') {
      assert.equal(await page.locator('#album figure').count(), 3)
      assert.ok(await page.locator('#album').isVisible())
      const liveImages = await page.locator('#album canvas').evaluateAll((nodes) =>
        nodes.every((node) => {
          const canvas = node as HTMLCanvasElement
          const pixels = canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height).data
          let lo = 255,
            hi = 0
          for (let i = 0; i < pixels.length; i += 112) {
            lo = Math.min(lo, pixels[i])
            hi = Math.max(hi, pixels[i])
          }
          return hi - lo > 48
        }),
      )
      assert.ok(liveImages)
    }
    assert.equal(s.phase, tape.summary.phase)
    assert.equal(s.fries, tape.summary.fries)
    assert.equal(s.goal, tape.summary.index)
    assert.equal(s.cause, tape.summary.cause)
    assert.equal(s.tick, Math.round(tape.summary.time * 120))
    assert.ok(Math.abs(s.distance - tape.summary.distance) < 0.001)
    assert.equal(s.counts.snatch ?? 0, s.fries)
    if (s.phase === 'won') {
      for (const cue of ['sneeze', 'oink', 'kettle', 'strike']) assert.equal(s.counts[cue], 1, cue)
    }
    if (s.phase === 'impact') {
      const cue = s.cause.endsWith('Water') ? 'splash' : s.cause.endsWith('Umbrella') ? 'bounce' : 'sand'
      assert.ok(s.counts[cue] >= 1)
      assert.ok(s.counts.cry >= 1)
    }
    await page.evaluate(() => performance.mark('restart-key'))
    await page.keyboard.press('r')
    const warm = await page.evaluate(async () => {
      const start = performance.getEntriesByName('restart-key')[0].startTime
      await window.pump(1)
      const gl = document.querySelector('canvas')!.getContext('webgl2')!
      gl.finish()
      return performance.now() - start
    })
    const nest = await status()
    assert.equal(nest.phase, 'nest')
    assert.equal(await page.locator('#album figure').count(), 0)
    assert.equal(nest.seed, tape.summary.seed)
    assert.equal(nest.tick + nest.fries + nest.distance + nest.goal + nest.mask, 0)
    assert.equal(nest.balance, 0)
    assert.equal(nest.cause, '')
    assert.deepEqual(nest.position, [0, 30, 0])
    if (mode === 'retry-crash') await shot('retry-crash-reset')
    console.log('Nest render after replay, ms', warm)
    assert.ok(warm < 1000)
  } else {
    const press = async () => {
      await page.keyboard.down('Space')
    }
    const release = async () => {
      await page.keyboard.up('Space')
    }
    await press()
    await page.waitForTimeout(160)
    await release()
    await page.waitForTimeout(1300)
    await shot('glide')
    const s = await status()
    console.log(s)
    assert.equal(s.phase, 'flying')
    assert.equal(s.audio, 'running')
    assert.equal(s.ready, 24)
    assert.ok(s.counts.stroke >= 1 && s.counts.recover >= 1)
    if (mode === 'smoke') {
      await smoke(page, shot)
      if (!web)
        writeFileSync(
          '.local/mix.webm',
          Buffer.from(await page.evaluate(() => window.finishCapture()), 'base64'),
        )
    }
    if (mode === 'bench') {
      const results = await page.evaluate(async () => {
        const d: number[] = []
        let start = 0,
          last = 0
        do {
          const at = await new Promise<number>((resolve) => requestAnimationFrame(resolve))
          if (last) d.push(at - last)
          else start = at
          last = at
        } while (last - start < 12000)
        d.sort((a, b) => a - b)
        return {
          frames: d.length,
          seconds: (last - start) / 1000,
          fps: (1000 * d.length) / (last - start),
          p50: d[Math.floor(d.length * 0.5)],
          p95: d[Math.floor(d.length * 0.95)],
          p99: d[Math.floor(d.length * 0.99)],
          long: d.filter((t) => t > 25).length,
        }
      })
      console.log('RAF', results, await status())
      writeFileSync('.local/' + prefix + 'bench.json', JSON.stringify(results))
    }
  }
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
  host.close()
}
