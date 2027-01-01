// Soft props are not solid scenery. Test the gull's actual 20 sweeps against
// their moving shapes. These coordinates are also used to instance the art.
import { DT, V, clamp } from './common'
import { target, type Gate } from './course'

export type Probe = { start: V; end: V; r: number }
export const balloons = Array.from({ length: 8 * 5 }, (_, i) => ({
  x: ((i % 8) - 3.5) * 1.68 + (Math.floor(i / 8) % 2 ? 0.26 : -0.26),
  y: (Math.floor(i / 8) - 2) * 2.03,
}))
export const balloonZ = (i: number, t: number) => 0.15 * Math.sin(i * 2 + t)
export const ribbonX = (u: number, t: number) => 0.48 * u * Math.sin(u * 7 + t * 3)
export const ribbonZ = (u: number, t: number) => -u * (0.2 + 0.36 * Math.cos(3 * t + u * 5))
export const ribbonTime = (j: number, t: number) => t + j * 0.15
const last = new V(),
  now = new V(),
  was = new V(),
  at = new V()
const delta = new V(),
  origin = new V(),
  size = new V()
// Relative motion in the item's unit sphere. Expand each axis by the
// probe's own radius before finding closest approach along this tick.
function touches(probes: readonly Probe[], rx: number, ry: number, rz: number) {
  for (const { start, end, r } of probes) {
    origin.subVectors(start, was)
    delta.subVectors(end, at).sub(origin)
    if (
      Math.abs(origin.x) > rx + r + Math.abs(delta.x) ||
      Math.abs(origin.y) > ry + r + Math.abs(delta.y) ||
      Math.abs(origin.z) > rz + r + Math.abs(delta.z)
    )
      continue
    size.set(rx + r, ry + r, rz + r)
    origin.divide(size)
    delta.divide(size)
    const a = clamp(-origin.dot(delta) / (delta.lengthSq() || 1))
    if (origin.addScaledVector(delta, a).lengthSq() <= 1) return true
  }
  return false
}
function touchesPull(g: Gate, probes: readonly Probe[], t: number) {
  // At each probe's height, interpolate along the same ten ribbon segments
  // as the drawn strip. Each segment is 21 cm wide and 6.5 cm deep.
  const l = 2 * g.h
  const top = g.h - 0.25
  for (const probe of probes) {
    const v = (top - (probe.start.y - last.y)) / l
    const u = (top - (probe.end.y - now.y)) / l
    if (Math.min(v, u) > 1 + probe.r / l || Math.max(v, u) < -probe.r / l) continue
    for (let j = -3; j <= 3; j++) {
      const x = j * 1.08
      if (Math.abs(probe.end.x - now.x - x) > 0.98) continue
      const sample = (p: V, f: number, time: number, dst: V) => {
        const seg = Math.min(9, Math.floor(clamp(f) * 10))
        const a = seg / 10,
          b = (seg + 1) / 10,
          k = clamp(f) * 10 - seg
        const s = ribbonTime(j, time)
        dst.copy(p)
        dst.x += x + ribbonX(a, s) * (1 - k) + ribbonX(b, s) * k
        dst.y += top - l * clamp(f)
        dst.z += ribbonZ(a, s) * (1 - k) + ribbonZ(b, s) * k
      }
      sample(last, v, t - DT, was)
      sample(now, u, t, at)
      if (touches([probe], 0.105, 0.01, 0.0325)) return true
    }
  }
  return false
}
export function collected(g: Gate, t: number, probes: readonly Probe[]) {
  target(g, t - DT, last)
  target(g, t, now)
  if (g.kind === 'volley') {
    was.copy(last)
    at.copy(now)
    return touches(probes, 3, 3, 3)
  }
  if (g.kind === 'pop') {
    for (const [i, p] of balloons.entries()) {
      was.set(p.x, p.y, balloonZ(i, t - DT)).add(last)
      at.set(p.x, p.y, balloonZ(i, t)).add(now)
      if (touches(probes, 0.845, 1.05, 0.7)) return true
    }
    return false
  }
  return g.kind === 'bell' && touchesPull(g, probes, t)
}
