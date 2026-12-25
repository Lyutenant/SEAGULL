// Run from the nest on ordinary key changes. These are open-loop sensitivity
// checks, not an estimate of any player's odds. Durations are 120 Hz ticks.
import R from '@dimforge/rapier3d-compat'
import { random } from '../src/sim/common'
import { Game } from '../src/sim/game'
import { Key } from '../src/sim/input'
import { lesson, playLesson } from './lesson'
import { dispatch } from './replay'

await R.init()
const end = 52 * 120
function attempt(seed: number, presses: number[][]) {
  const g = new Game(seed)
  for (let t = 0; t < end; t++) {
    const mask = playLesson(t, presses)
    if (mask !== g.keys.mask) dispatch(g.keys, mask)
    g.step()
    if (g.phase !== 'flying') break
  }
  const result = {
    seconds: g.time,
    kites: g.index >= 1,
    balloons: g.index >= 2,
    cat: g.index >= 4,
    net: g.index >= 6,
    towers: g.index >= 3,
    airborne: g.phase === 'flying',
    fry: g.fries === 1,
  }
  g.bird.free()
  return result
}
function totals(runs: ReturnType<typeof attempt>[]) {
  return {
    trials: runs.length,
    kites: runs.filter((r) => r.kites).length,
    balloons: runs.filter((r) => r.balloons).length,
    cat: runs.filter((r) => r.cat).length,
    net: runs.filter((r) => r.net).length,
    towers: runs.filter((r) => r.towers).length,
    alive20: runs.filter((r) => r.seconds >= 20).length,
    alive30: runs.filter((r) => r.seconds >= 30).length,
    alive52: runs.filter((r) => r.airborne).length,
    fry: runs.filter((r) => r.fry).length,
    fryAndAlive: runs.filter((r) => r.fry && r.airborne).length,
    earliestEnd: +Math.min(...runs.map((r) => r.seconds)).toFixed(3),
    latestEnd: +Math.max(...runs.map((r) => r.seconds)).toFixed(3),
  }
}
const tap = [0, 18, Key.Space]
const beats = (first: number) =>
  Array.from({ length: (end - first) / 60 }, (_, i) => [first + 60 * i, 18, Key.Space])
const acrossWeather = (inputs: number[][]) =>
  totals(Array.from({ length: 100 }, (_, seed) => attempt(seed, inputs)))
console.log('Identical keys across weather seeds 0–99, up to 52 seconds')
console.table({
  'Coordinated lesson': acrossWeather(lesson),
  'Hold Space': acrossWeather([[0, end, Key.Space]]),
  'One 150 ms tap': acrossWeather([tap]),
  'Two beats per second': acrossWeather(beats(0)),
  'Launch, glide, beat at 22 s': acrossWeather([tap, ...beats(2640)]),
})
const next = random(73)
const jitter = (radius: number) => Math.floor(next() * (2 * radius + 1)) - radius
const tries = Array.from({ length: 100 }, () =>
  attempt(
    73,
    lesson.map(([t, n, k]) => [t + (t ? jitter(6) : 0), n + jitter(3), k]),
  ),
)
const sweep = (seed: number) => Array.from({ length: 23 }, (_, i) => attempt(seed, [[0, i + 8, Key.Space]]))
console.log('Seed 73 uses the 52 s lesson. ±50 ms on each start after launch and ±25 ms on each duration.')
console.log('One-tap trials use each duration from 8–30 ticks, then leave the keys up.')
console.table({
  'Seed 73 exact': totals([attempt(73, lesson)]),
  'Seed 73 varied': totals(tries),
  'Seed 2 one tap': totals(sweep(2)),
  'Seed 973 one tap': totals(sweep(973)),
})
