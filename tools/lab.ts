import { pathToFileURL } from 'node:url'
import R from '@dimforge/rapier3d-compat'
import { Flight, calm, type Air } from '../src/sim/flight'
import { DT, V, Q, rad } from '../src/sim/common'
import { Weather, shore } from '../src/sim/coast'
import { Key, Keys } from '../src/sim/input'
import { dispatch } from './replay'
import { reportEnergy } from './energy'
export const baseline = 73
// Compare the same 0.30 s wing input with and without steering, 0.30 s
// after release. Measure sideslip in body axes relative to the air.
export function turnTrial(right: boolean, steer: boolean) {
  const f = new Flight(),
    keys = new Keys()
  const wing = right ? Key.J : Key.K
  const yaw = steer ? (right ? Key.D : Key.A) : 0
  for (let i = 0; i < 2400; i++) f.step(0, i * DT)
  const start = f.energy
  let slip = 0
  for (let i = 0; i < 72; i++) {
    dispatch(keys, i < 36 ? wing | yaw : 0)
    f.step(keys.mask, (2400 + i) * DT)
    slip += Math.abs(f.slip) / rad
  }
  const forward = new V(0, 0, -1).applyQuaternion(f.q)
  const result = {
    direction: right ? 'right' : 'left',
    steer,
    bank: -Math.asin(new V(1, 0, 0).applyQuaternion(f.q).y) / rad,
    beak: Math.atan2(forward.x, -forward.z) / rad,
    track: Math.atan2(f.v.x, -f.v.z) / rad,
    slip: f.slip / rad,
    meanSlip: slip / 72,
    work: f.work,
    changeEnergy: f.energy - start,
  }
  f.free()
  return result
}

// Same starting airspeed for each pass. A steady horizontal wind translates
// the trajectory over the ground without changing the air-relative motion.
export function intoWind(headwind: number, forwardTicks: number, down = 18, period = 75) {
  const f = new Flight({ sample: (_p, _t, out) => out.set(0, 0, headwind) })
  const keys = new Keys()
  f.launch(new V(0, 60, 0), new V(0, -0.7, headwind - 11.7))
  for (let t = 0; t < 3600; t++) {
    dispatch(keys, (t % period < down ? Key.Space : 0) | (t < forwardTicks ? Key.S : 0))
    f.step(keys.mask, t * DT)
  }
  const result = {
    headwind,
    forwardTicks,
    down,
    period,
    distance: -f.p.z,
    groundSpeed: -f.p.z / 30,
    height: f.p.y - 60,
    airspeed: f.speed,
    fatigue: f.fatigue,
  }
  f.free()
  return result
}

// Wind tunnel: repeat a 24 s pass at the facade, or sample the same horizontal
// air with the vertical component removed. No ground, scoring or course logic.
export function trial(
  mode: 'glide' | 'cruise' | 'panic' | 'stall' | 'left' | 'soar' | 'flat',
  seed = baseline,
) {
  const weather = new Weather(seed),
    keys = new Keys()
  const wind: Air = {
    sample(p, t, out) {
      weather.sample(p, t, out)
      if (mode === 'flat') out.y = 0
      return out
    },
  }
  const pass = mode === 'soar' || mode === 'flat'
  const f = new Flight(pass ? wind : calm)
  if (pass) {
    const p = new V(shore(4670) - 24, 25, -4670)
    const a = wind.sample(p, 0, new V())
    f.launch(p, new V(-1.7, -0.85, -11.38).add(a), new Q().setFromAxisAngle(new V(0, 1, 0), 0.148))
  }
  const y = f.p.y
  const startEnergy = f.energy
  let maxRoll = 0,
    maxStall = 0,
    strokes = 0,
    peak = 0,
    up = 0,
    meanHeight = 0,
    beat = false
  const duration = pass ? 24 : 30
  for (let i = 0; i < duration / DT; i++) {
    // A whole stroke on the beat or none. Include kinetic energy so a
    // momentarily high but nearly stalled bird doesn't look like it's soaring.
    const phase = i % (mode === 'panic' ? 48 : 75)
    if (!phase) beat = !pass || f.energy < startEnergy
    const pair = phase < 18 && beat
    let mask = 0
    if (pass || mode === 'cruise' || mode === 'panic') mask = pair ? Key.Space : 0
    if (mode === 'left' && i < 60) mask = Key.K
    if (mode === 'stall') mask = i < 235 ? Key.W : i < 408 ? Key.S : 0
    if (mask & Key.Space && !(keys.mask & Key.Space)) strokes++
    dispatch(keys, mask)
    f.step(keys.mask, i * DT)
    maxRoll = Math.max(maxRoll, Math.abs(Math.asin(new V(1, 0, 0).applyQuaternion(f.q).y) / rad))
    maxStall = Math.max(maxStall, f.separation)
    peak = Math.max(peak, f.fatigue)
    meanHeight += ((f.p.y - y) * DT) / duration
    up += (f.field.sample(f.p, i * DT, new V()).y * DT) / duration
  }
  const result = {
    mode,
    seed,
    strokes,
    height: f.p.y - y,
    meanHeight,
    energy: f.energy - startEnergy,
    airspeed: f.speed,
    sink: -f.v.y,
    work: f.work,
    peakFatigue: peak,
    fatigue: f.fatigue,
    maxRoll,
    maxStall,
    stall: f.separation,
    up,
  }
  f.free()
  return result
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await R.init()
  reportEnergy()
  // Keep full precision in each experiment for regression tests.
  function table(rows: Record<string, number | string | boolean>[]) {
    console.table(
      rows.map((r) =>
        Object.fromEntries(
          Object.entries(r).map(([k, v]) => [k, typeof v === 'number' ? Math.round(v * 1000) / 1000 : v]),
        ),
      ),
    )
  }
  console.log('Bank only and coordinated entries, degrees at 0.60 s in calm air')
  table([turnTrial(true, false), turnTrial(true, true), turnTrial(false, false), turnTrial(false, true)])
  console.log('30 seconds against the wind. Times in physics ticks, speed in m/s, distances in metres.')
  table([intoWind(0, 0), intoWind(5, 0, 0), intoWind(5, 0), intoWind(5, 60)])
  const data = [trial('glide'), trial('cruise'), trial('panic'), trial('left'), trial('stall')]
  for (const seed of [73, 98, 851]) for (const m of ['soar', 'flat'] as const) data.push(trial(m, seed))
  table(data)
}
