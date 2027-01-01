// Geometry shared by the scoring rules, the chase camera and the props.
// s increases down the beach, x increases towards land.
import { clamp, lerp, V, rad } from './common'
import type { Flight } from './flight'

export const ride = { crest: 22, deck: 1416, clear: 1440, low: 16 }
export const archHeight = 17
export const sprayLength = 58
export const towLength = 20
export const bankTime = 3
export const wingLevel = Math.sin(14 * rad)
export const captain = { start: 1965, speed: 6, last: 2075 }
export const captainAt = (time: number, from = captain.start) =>
  Math.min(captain.last, from + Math.max(0, time) * captain.speed)
export const flockX = (s: number) => lerp(5, -76, clamp((s - 2570) / 166))
// Slices and clearances in metres. Keep the same edges in the art and
// the collision checks, with enough room for an outstretched wing.
export const toastWaves = [
  { s: 2870, x: -79, kind: 'left' },
  { s: 2950, x: -80, kind: 'under' },
  { s: 3030, x: -99, kind: 'split' },
] as const
export const crust = 10
export const toastCeiling = 18
export const safeSlice = (x: number, y: number, wave: (typeof toastWaves)[number]) => {
  if (wave.kind === 'under') return y < toastCeiling
  const dx = x - wave.x
  return (wave.kind === 'left' ? dx : Math.abs(dx)) < crust - 0.85
}
export const nod = { down: 0.52, up: 0.34 }
export const slalom = { turn: 18, exit: 13, bank: Math.sin(2.5 * rad) }
export const pigLine = 46
export const stageHeight = (stage: number) => (stage < 2 ? (stage + 1) * 350 : 1000)
export const tankDelay = 0.32
export const dive = { pull: 170, speed: 35, low: 100, lock: 350, lid: 740 }
export const boost = { strokes: 2.65, seconds: 4 }
export const pinsAt = 4360
export const eggLead = 14
export const bowlingX = (f: Flight) => f.p.x + f.v.x * 0.8
export const owlPosition = (s: number, t: number, out: V) =>
  out.set(-161 + 4 * Math.sin(t * 0.66), 48 + 2 * Math.sin(t), -s - 34)
const line = new V(),
  forward = new V()
export function watching(f: Flight, t: number) {
  owlPosition(-f.p.z, t, line).sub(f.p).normalize()
  return forward.set(0, 0, -1).applyQuaternion(f.q).dot(line) > Math.cos(22 * rad)
}
export const speedLimit = 13
export const pierPhase = (height: number, past: boolean) =>
  !past ? (height < ride.crest ? 'climb' : 'hold') : 'down'
export const slalomX = (s: number) =>
  s < 2390 ? 13 + (s - 2390) * 0.15 : 24 - (s < 2480 ? 0.00135 : 0.0025) * (s - 2480) ** 2
export const minBank = Math.sin(5 * rad)
export const windStart = 220
export const loadNeeded = 275
