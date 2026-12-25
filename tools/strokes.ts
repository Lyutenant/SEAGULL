// Repeat the same physical Space presses from the nest. No feedback, steering
// or altitude target. Report the worst bank during the run, even if it recovers.
import { pathToFileURL } from 'node:url'
import assert from 'node:assert/strict'
import R from '@dimforge/rapier3d-compat'
import { DT, V, rad, random } from '../src/sim/common'
import { Game } from '../src/sim/game'
import { Key } from '../src/sim/input'
import { dispatch } from './replay'

export interface Rhythm {
  // Durations in 120 Hz ticks. An uneven rhythm varies both halves separately.
  hold: number
  period?: number
  varied?: boolean
  forward?: boolean
}

type Practice = { timingSeed: number }

export function strokes(seed: number, rhythm: Rhythm | Practice, seconds = 25) {
  const g = new Game(seed)
  const f = g.bird
  const right = new V()
  const rng = random('timingSeed' in rhythm ? rhythm.timingSeed : seed + 325)
  const jitter = (n: number) => Math.floor(rng() * (2 * n + 1)) - n
  const height = f.p.y
  const speed = f.v.distanceTo(g.weather.sample(f.p, 0, new V()))
  const energy = f.energy
  let press = 0,
    release = 0,
    tailUntil = 0,
    count = 0,
    full = 0,
    open = 0,
    maxBank = 0,
    maxDrop = 0,
    high = height
  for (let t = 0; t < seconds / DT; t++) {
    if (t === press) {
      count++
      if ('timingSeed' in rhythm) {
        // Practise the climb by feel. The S press follows the third tap,
        // even when the taps drift away from the reference clock.
        press = t + 60 + jitter(6)
        release = t + 20 + jitter(4)
        if (count === 3) tailUntil = t + 60 + jitter(9)
      } else {
        const held = rhythm.hold + (rhythm.varied ? Math.round(16 * rng()) - 8 : 0)
        const gap = (rhythm.period ?? 60) - rhythm.hold + (rhythm.varied ? Math.round(20 * rng()) - 10 : 0)
        release = t + held
        press = release + gap
        if (rhythm.forward && count === 3) tailUntil = t + 60
      }
    }
    dispatch(g.keys, (t < release ? Key.Space : 0) | (t < tailUntil ? Key.S : 0))
    g.step()
    if (g.phase !== 'flying') break
    if (t + 1 === release && f.wings.every((w) => w.stroke === 1)) full++
    if (t + 1 === press && f.wings.every((w) => w.stroke + w.fold < 1e-6)) open++
    maxBank = Math.max(maxBank, Math.abs(Math.asin(right.set(1, 0, 0).applyQuaternion(f.q).y) / rad))
    high = Math.max(high, f.p.y)
    maxDrop = Math.max(maxDrop, high - f.p.y)
  }
  const result = {
    seed,
    count,
    full,
    open,
    maxBank,
    maxDrop,
    height: f.p.y - height,
    speed: f.speed,
    gain: f.speed - speed,
    energy: f.energy - energy,
    fatigue: f.fatigue,
    phase: g.phase,
    goals: g.index,
    cause: g.cause,
  }
  f.free()
  return result
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await R.init()
  const patterns: Record<string, Rhythm> = {
    '150 ms': { hold: 18 },
    '167 ms': { hold: 20 },
    '200 ms': { hold: 24 },
    '250 ms': { hold: 30 },
    '300 ms': { hold: 36 },
    '150 ms at 2.5 Hz': { hold: 18, period: 48 },
    'Uneven taps': { hold: 24, varied: true },
    '167 ms + S at 1 s': { hold: 20, forward: true },
  }
  const round = (v: number) => +v.toFixed(2)
  console.log('First 25 s from the nest, seeds 0–99. Two beats per second unless marked.')
  const report = (name: string, runs: ReturnType<typeof strokes>[]) => {
    const highest = runs.reduce((a, b) => (a.maxBank > b.maxBank ? a : b))
    assert.ok(
      runs.every((r) => r.phase === 'flying' && !r.goals && r.maxBank < 30 && r.height > 0),
      name,
    )
    return {
      name,
      'max bank °': round(highest.maxBank),
      seed: highest.seed,
      'over 30°': runs.filter((r) => r.maxBank > 30).length,
      'min gain m': round(Math.min(...runs.map((r) => r.height))),
      'worst drop m': round(Math.max(...runs.map((r) => r.maxDrop))),
      'gained both': runs.filter((r) => r.gain > 0 && r.height > 0).length,
      crashes: runs.filter((r) => r.phase !== 'flying').length,
      kites: runs.filter((r) => r.goals > 0).length,
    }
  }
  console.table(
    Object.entries(patterns).map(([name, rhythm]) =>
      report(
        name,
        Array.from({ length: 100 }, (_, seed) => strokes(seed, rhythm)),
      ),
    ),
  )
  console.log('Climb drill, 100 timing variations. Interval ±50 ms, Space ±33 ms, S ±75 ms.')
  console.table(
    [false, true].map((varyWeather) => {
      const runs = Array.from({ length: 100 }, (_, i) =>
        strokes(varyWeather ? i : 73, { timingSeed: 7301 + i }),
      )
      const row = report(varyWeather ? 'Winds 0–99' : 'Wind 73', runs)
      assert.ok(row['gained both'] >= 90)
      return row
    }),
  )
  console.log('Seed 73, 52 seconds')
  console.table(
    [20, 30].map((hold) => {
      const r = strokes(73, { hold }, 52)
      return {
        'hold ms': Math.round(hold * DT * 1000),
        beats: r.count,
        full: r.full,
        reopened: r.open,
        'bank °': round(r.maxBank),
        'height gain m': round(r.height),
        'speed m/s': round(r.speed),
        'energy gain J': round(r.energy),
        'fatigue %': round(100 * r.fatigue),
      }
    }),
  )
}
