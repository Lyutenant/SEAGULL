import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import assert from 'node:assert/strict'
import R from '@dimforge/rapier3d-compat'
import { Game } from '../src/sim/game'
import { chapters, course } from '../src/sim/course'
import { shore, lightS, lightX, river, valley } from '../src/sim/coast'
import { V, DT, rad } from '../src/sim/common'
import { Key } from '../src/sim/input'
import { tune } from '../src/sim/flight'
import { dispatch, run } from './replay'

// Build a local, offline instrument for reading the tapes. Re-simulate from the
// nest on keys alone. Do not sample by changing dt or by restoring snapshots.
await R.init()
const wind = new V()
const tenth = (n: number) => Math.round(n * 10) / 10
const hundredth = (n: number) => Math.round(n * 100) / 100
function trace(mode: string, step: number) {
  const path = '.local/' + mode + '.json'
  let tape: ReturnType<typeof run>
  try {
    tape = JSON.parse(readFileSync(path, 'utf8'))
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code !== 'ENOENT') throw e
    tape = run(mode)
  }
  const { summary: m, changes } = tape
  assert.equal(m.seed, 73)
  assert.equal(m.mode, mode)
  const events: [number, string, number?][] = [[0, 'Push off']]
  const samples: (number | null)[][] = []
  const segments = [
    { name: 'Hotels', lo: 4300, hi: 5500 },
    { name: 'Ridge', lo: 7460, hi: 10200 },
    { name: 'Crossing', lo: 12600, hi: 14000 },
  ].map((x) => ({ ...x, from: 0, until: 0, rise: 0, energy: 0 }))
  const g = new Game(m.seed, (name) => {
    if (name === 'goal' || name === 'win') events.push([g.tick, course[g.index - 1].name, g.index])
    if (name === 'miss')
      events.push([g.tick, g.goal.food !== undefined ? 'Missed the fry' : 'Missed · ' + g.goal.name])
    if (name === 'grab')
      events.push([g.tick, g.fries === 1 ? 'First fry secured' : 'Second fry secured', g.index + 1])
    if (name === 'crash') events.push([g.tick, g.cause])
  })
  const end = Math.round(m.time / DT)
  const handling = end <= 1320
  const turning = mode === 'bank' || mode === 'turn'
  const right = new V()
  let stalled = false
  let i = 0,
    strokes = 0,
    work = 0,
    prior = 0,
    air = 0
  function record() {
    const { bird: f, tick } = g
    const n = tick - prior
    // Mean vertical air and positive mechanical power over the same interval.
    samples.push([
      tick,
      tenth(-f.p.z),
      tenth(f.p.x),
      hundredth(f.p.y),
      hundredth(tick ? f.speed : f.v.distanceTo(g.weather.sample(f.p, 0, wind))),
      n ? hundredth(air / n) : null,
      tenth(f.fatigue * 100),
      n ? tenth((f.work - work) / (n * DT)) : null,
      tenth(g.distance),
      strokes,
      // Keep short exercises at full tick resolution. Long replays retain
      // their original compact samples so the log stays portable.
      ...(handling
        ? [
            hundredth(f.energy),
            tenth(Math.max(...f.panels.slice(0, 6).map((p) => Math.abs(p.alpha / rad)))),
            Math.round((100 * f.balance) / tune.balanceMax),
            Math.round(100 * f.separation),
          ]
        : []),
      ...(turning
        ? [
            hundredth(-Math.asin(right.set(1, 0, 0).applyQuaternion(f.q).y) / rad),
            hundredth(f.slip / rad),
            Math.round(100 * f.steer),
            Math.round(100 * f.fan),
          ]
        : []),
    ])
    prior = tick
    work = f.work
    air = 0
  }
  record()
  for (let tick = 0; tick < end; tick++) {
    if (turning && tick === 552) events.push([tick, 'Compare sideslip'])
    if (changes[i]?.[0] === tick) {
      const mask = changes[i++][1]
      if (turning && tick >= 480)
        events.push([tick, !mask ? 'Release' : mode === 'turn' ? 'Bank and steer right' : 'Bank right'])
      if (handling && tick >= 480 && ['balance', 'flare'].includes(mode)) {
        const label =
          mask === Key.W
            ? tick === 480
              ? 'Tail back'
              : 'Pull out'
            : mask === Key.S
              ? 'Tail forward'
              : mask === (Key.J | Key.K)
                ? 'Cup both wings'
                : mask === (Key.A | Key.K)
                  ? 'Bank and steer left'
                  : 'Release'
        events.push([tick, label])
      }
      if (mask & Key.Space && !(g.keys.mask & Key.Space)) strokes++
      dispatch(g.keys, mask)
    }
    g.weather.sample(g.bird.p, g.time, wind)
    air += wind.y
    const { p, work: before } = g.bird
    const along = -p.z
    g.step()
    if (handling) {
      const high = Math.max(...g.bird.wings.map((w) => w.buffet))
      if (high > 0.48 && !stalled) {
        events.push([g.tick, 'Stall'])
        stalled = true
      } else if (high < 0.15 && stalled) {
        events.push([g.tick, 'Airflow restored'])
        stalled = false
      }
    }
    for (const segment of segments)
      if (along >= segment.lo && along < segment.hi) {
        if (!segment.from) segment.from = tick
        segment.until = tick + 1
        segment.rise += wind.y * DT
        segment.energy += g.bird.work - before
      }
    assert.equal(g.tick, tick + 1)
    if (g.tick % step === 0 || g.tick === end) record()
  }
  assert.equal(i, changes.length)
  assert.equal(g.phase, m.phase)
  assert.equal(g.fries, m.fries)
  assert.deepEqual(g.bird.p.toArray(), m.position)
  assert.equal(g.distance, m.distance)
  assert.equal(g.bird.work, m.effort)
  assert.equal(g.index, m.index)
  g.bird.free()
  console.log(mode, m.phase, end, 'ticks', samples.length, 'samples', strokes, 'stroke onsets')
  return {
    mode,
    handling,
    turning,
    zones: segments
      .filter((z) => z.until > z.from)
      .map((z) => {
        const dt = (z.until - z.from) * DT
        return {
          name: z.name,
          from: z.from,
          until: z.until,
          meanWind: hundredth(z.rise / dt),
          watts: hundredth(z.energy / dt),
        }
      }),
    events,
    samples,
    changes,
    step,
    end,
    fries: m.fries,
    phase: m.phase,
    work: Math.round(m.effort),
    strokes,
  }
}
const runs = [
  trace('full', 120),
  trace('circuit', 10),
  trace('lesson', 6),
  trace('crash', 6),
  trace('recorded', 120),
  trace('balance', 1),
  trace('flare', 1),
  trace('glide', 1),
  trace('pairs', 1),
  trace('bank', 1),
  trace('turn', 1),
]
const coast = Array.from({ length: 1851 }, (_, i) => {
  const s = i < 300 ? i * 2 : 600 + (i - 300) * 11
  return [s, tenth(shore(s)), valley(s) > 0.48 ? tenth(shore(s) + river(s)) : null]
})
const model = {
  runs,
  coast,
  chapters,
  sections: course.map((g) => g.chapter),
  lightS,
  lightX,
  stallStart: tune.stallStart,
  stallEnd: tune.stallEnd,
}
const file = readFileSync(new URL('./flight-log.html', import.meta.url), 'utf8').replace(
  '/* FLIGHT_DATA */',
  () => JSON.stringify(model).replaceAll('<', '\\u003c'),
)
mkdirSync('.local', { recursive: true })
writeFileSync('.local/Flight-log.html', file)
console.log('Open .local/Flight-log.html —', Buffer.byteLength(file), 'bytes')
