import type { Page } from 'playwright'
import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { course } from '../src/sim/course'
import type { run } from './replay'

declare global {
  interface Window {
    meter?: AnalyserNode
  }
}

// Observe the game's own output. The analyser has no output connection.
export async function installMeter(page: Page) {
  await page.addInitScript(() => {
    const create = AudioContext.prototype.createDynamicsCompressor
    AudioContext.prototype.createDynamicsCompressor = function () {
      const bus = create.call(this)
      window.meter = this.createAnalyser()
      window.meter.fftSize = 2048
      bus.connect(window.meter)
      return bus
    }
  })
}

// Timed DOM input, unmodified requestAnimationFrame, fresh browser context.
// Log one sample per rendered frame and a compact checkpoint at each gate.
export async function measure(page: Page, expected: ReturnType<typeof run>['summary'], file: string) {
  await page.mouse.click(10, 10)
  const result = await page.evaluate(
    async ({ chapters, limit }) => {
      const audio = new Float32Array(2048)
      const perChapter = Array.from({ length: 12 }, () => [] as number[])
      const stalls: { tick: number; dt: number; goal: number; calls: number; triangles: number }[] = []
      const timings: number[] = [],
        splits: { tick: number; goal: number; fries: number; seconds: number; audioTime: number }[] = []
      let start = 0,
        last = 0,
        goal = 0,
        report = 0,
        chapter = 0,
        peak = 0,
        clips = 0,
        maxActive = 0,
        maxGeometries = 0
      let surfaceLow = 1,
        surfaceHigh = 0,
        fast = 0,
        rotors = 0,
        flutter = 0
      let s = window.flightStatus()
      do {
        const at = await new Promise<number>((r) => requestAnimationFrame(r))
        s = window.flightStatus()
        if (last) {
          const dt = at - last
          perChapter[chapter].push(dt)
          timings.push(dt)
          if (dt > 25) stalls.push({ tick: s.tick, dt, goal: s.goal, calls: s.calls, triangles: s.triangles })
        } else start = at
        last = at
        if (window.meter) {
          window.meter.getFloatTimeDomainData(audio)
          for (let i = 0; i < audio.length; i++) {
            const v = Math.abs(audio[i])
            if (v > peak) peak = v
            if (v >= 1) clips++
          }
        }
        maxActive = Math.max(maxActive, s.playing)
        maxGeometries = Math.max(maxGeometries, s.geometries)
        const { surf, rush, flutter: shake } = s.levels
        surfaceLow = Math.min(surfaceLow, surf)
        surfaceHigh = Math.max(surfaceHigh, surf)
        fast = Math.max(fast, rush)
        flutter = Math.max(flutter, shake)
        rotors = Math.max(rotors, s.levels.rotors)
        if (s.goal !== goal) {
          goal = s.goal
          splits.push({
            tick: s.tick,
            goal,
            fries: s.fries,
            seconds: (at - start) / 1000,
            audioTime: window.meter?.context.currentTime ?? 0,
          })
          chapter = (chapters[goal] ?? 12) - 1
          console.log('Gate', goal, 'at', s.tick, 'fries', s.fries, 'distance', s.distance.toFixed(2))
        }
        if (at - start > report + 60000) {
          report = at - start
          console.log(
            'Live',
            s.tick,
            'ticks',
            ((1000 * timings.length) / report).toFixed(2),
            'fps',
            s.geometries,
            'geometries',
            s.audio,
          )
        }
        if (at - start > limit) throw Error('Playback exceeded the allotted real time')
      } while (!s.paused && (s.phase === 'nest' || s.phase === 'flying'))
      const [render, ...regions] = [timings, ...perChapter].map((frames) => {
        frames.sort((a, b) => a - b)
        const seconds = frames.reduce((a, b) => a + b, 0) / 1000,
          n = frames.length
        if (!n) return null
        return {
          frames: n,
          seconds,
          fps: n / seconds,
          p50: frames[Math.floor(0.5 * n)],
          p95: frames[Math.floor(0.95 * n)],
          p99: frames[Math.floor(0.99 * n)],
          worst: frames[n - 1],
          over25: frames.filter((d) => d > 25).length,
        }
      })
      return {
        state: s,
        render,
        chapters: regions,
        stalls,
        maxGeometries,
        splits,
        audio: { peak, clips, maxActive, surfaceLow, surfaceHigh, fast, flutter, rotors },
      }
    },
    { chapters: course.map((g) => g.chapter), limit: expected.time * 1200 + 5000 },
  )
  writeFileSync(file, JSON.stringify(result, null, 2))
  console.log('Real time', result.render, result.audio, result.state)
  const s = result.state
  assert.equal(s.tick, Math.round(expected.time * 120))
  assert.equal(s.fries, expected.fries)
  assert.equal(s.counts.snatch ?? 0, expected.fries)
  assert.equal(s.phase, expected.phase)
  assert.equal(s.goal, expected.index)
  assert.ok(Math.abs(s.distance - expected.distance) < 0.001)
  assert.ok(result.audio.peak > 0 && result.audio.clips === 0)
  assert.equal(s.audio, 'running')
  if (expected.phase === 'flying') {
    assert.ok(s.paused)
    assert.equal(s.playing, 0)
  } else {
    await page.waitForTimeout(1050)
    await page.keyboard.press('r')
    const ready = await page.evaluate(() => window.flightStatus())
    assert.equal(ready.phase, 'nest')
    assert.equal(ready.tick, 0)
    assert.equal(ready.fries, 0)
  }
}
