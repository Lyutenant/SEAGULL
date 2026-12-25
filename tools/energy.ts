// Calm-air measurements with the production integrator. No ground or gate
// controller. All controls pass through the same code-to-mask path as play.
import { Flight, tune } from '../src/sim/flight'
import { DT, rad, V } from '../src/sim/common'
import { Keys, Key } from '../src/sim/input'
import { dispatch } from './replay'

export const cases = {
  coast: () => 0,
  'one beat': (tick: number) => (tick < 18 ? Key.Space : 0),
  beat: (tick: number) => (tick % 72 < 18 ? Key.Space : 0),
  'tail back': () => Key.W,
  'both cupped': () => Key.J | Key.K,
  'pulse cups': (tick: number) => (tick % 60 < 25 ? Key.J | Key.K : 0),
  'rock tail': (tick: number) => (tick % 120 < 60 ? Key.W : Key.S),
  mixed: (tick: number) =>
    (tick % 180 < 90 ? Key.W : Key.S) |
    (tick % 80 < 25 ? Key.J : tick % 80 < 50 ? Key.K : 0) |
    (tick % 70 < 30 ? Key.A : Key.D),
  dive: () => Key.S,
}
export function exchange(mode: keyof typeof cases, seconds = 6) {
  const f = new Flight()
  const keys = new Keys()
  const heading = new V()
  const pitch = () => Math.asin(heading.set(0, 0, -1).applyQuaternion(f.q).y) / rad
  const start = 20 * 120
  for (let i = 0; i < start; i++) f.step(keys.mask, i * DT)
  const speed = f.v.length(),
    h = f.p.y,
    energy = f.energy,
    attitude = pitch()
  let peak = 0,
    atPeak = speed,
    minSpeed = speed,
    stallTime = -1,
    maxAoa = 0,
    maxGain = -Infinity
  let last = energy,
    work = 0,
    drag = 0,
    posture = 0,
    endOfStroke = 0,
    afterRecovery = 0,
    lowest = 0,
    maxSink = 0
  const input = cases[mode]
  for (let i = 0; i < seconds * 120; i++) {
    dispatch(keys, input(i))
    f.step(keys.mask, (start + i) * DT)
    if (f.p.y - h > peak) {
      peak = f.p.y - h
      atPeak = f.v.length()
    }
    for (let j = 0; j < 6; j++) maxAoa = Math.max(maxAoa, Math.abs(f.panels[j].alpha) / rad)
    if (stallTime < 0 && f.separation > 0.5) stallTime = (i + 1) * DT
    minSpeed = Math.min(minSpeed, f.v.length())
    maxSink = Math.max(maxSink, -f.v.y)
    maxGain = Math.max(maxGain, f.energy - last)
    const { wings, losses, posture: tail } = f.power
    work += wings * DT
    drag += losses * DT
    posture += tail * DT
    last = f.energy
    if (i < 60) lowest = Math.min(lowest, pitch() - attitude)
    if (i === 17) endOfStroke = pitch() - attitude
    if (i === 59) afterRecovery = pitch() - attitude
  }
  const delta = f.energy - energy
  const result = {
    mode,
    speed,
    peak,
    atPeak,
    minSpeed,
    maxAoa,
    stallTime,
    maxSink,
    changeHeight: f.p.y - h,
    delta,
    work,
    drag,
    posture,
    maxGain,
    error: delta - work + drag - posture,
    endOfStroke,
    afterRecovery,
    lowest,
    flappingWork: f.work,
    speedEnd: f.v.length(),
    gainOverSpeed: peak - (speed ** 2 - atPeak ** 2) / (2 * tune.gravity),
  }
  f.free()
  return result
}
export function reportEnergy() {
  const stroke = exchange('one beat', 0.5)
  console.log(
    'One paired stroke of 150 ms from a settled glide. At half a second, net energy changed by',
    stroke.delta.toFixed(2),
    'J and speed by',
    (stroke.speedEnd - stroke.speed).toFixed(2),
    'm/s. Beak angle rose',
    stroke.endOfStroke.toFixed(2),
    'degrees at release and',
    stroke.afterRecovery.toFixed(2),
    'degrees relative to the starting glide at 0.5 s.',
  )
  console.log(
    'Six seconds from a settled glide in still air. ΔE includes altitude, speed and rotation. “At peak” shows airspeed at the highest point.',
  )
  const rows = (Object.keys(cases) as (keyof typeof cases)[]).map((name) => {
    const r = exchange(name)
    const round = (v: number) => +v.toFixed(3) || 0
    return {
      input: name,
      'start m/s': round(r.speed),
      'rise m': round(r.peak),
      'at peak m/s': round(r.atPeak),
      'min m/s': round(r.minSpeed),
      'stall at s': r.stallTime < 0 ? '—' : round(r.stallTime),
      'ΔE J': round(r.delta),
      'beats J': round(r.work),
      'peak ΔJ/tick': round(r.maxGain),
    }
  })
  console.table(rows)
}
