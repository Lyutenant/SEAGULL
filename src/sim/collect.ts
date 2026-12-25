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
export const ribbonTime = (g: Gate, j: number, t: number) => t + j * (g.kind === 'bell' ? 0.15 : 0.48)
export const rows = (g: Gate) => (g.kind === 'fish' ? 11 : 4)
export const rowHeight = (g: Gate, row: number) =>
  g.kind === 'fish' ? (row - 5) * 0.618 : (row - 1.5) * 1.82
export function item(g: Gate, i: number, row: number, t: number, out: V) {
  const phase = t + row * 9 + i * 7
  if (g.kind === 'fish')
    return out.set(
      i * 1.55 + (row % 2 ? 0.34 : -0.34),
      rowHeight(g, row) + Math.sin(phase) * 0.088,
      (row % 2 ? 0.55 : -0.55) + Math.sin(phase) * 0.23,
    )
  return out.set(i * 1.65, rowHeight(g, row), 0)
}
export const sockTilt = (row: number, i: number, t: number) => 0.28 * Math.sin((t + row * 9 + i * 7) * 1.5)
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
        const s = ribbonTime(g, j, time)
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
  if (g.kind === 'pop') {
    for (const [i, p] of balloons.entries()) {
      was.set(p.x, p.y, balloonZ(i, t - DT)).add(last)
      at.set(p.x, p.y, balloonZ(i, t)).add(now)
      if (touches(probes, 0.845, 1.05, 0.7)) return true
    }
    return false
  }
  if (g.kind === 'duck' || g.kind === 'bell') return touchesPull(g, probes, t)
  for (let row = 0; row < rows(g); row++)
    for (let i = -2; i <= 2; i++) {
      item(g, i, row, t - DT, was).add(last)
      item(g, i, row, t, at).add(now)
      if (g.kind === 'fish') {
        if (touches(probes, 0.643, 0.27, 0.21)) return true
      } else {
        if (touches(probes, 0.32, 0.78, 0.258)) return true
        at.y -= 0.69
        was.y -= 0.69
        was.x += 1.17 * (0.21 + 0.61 * sockTilt(row, i, t - DT))
        at.x += 1.17 * (0.21 + 0.61 * sockTilt(row, i, t))
        if (touches(probes, 0.56, 0.276, 0.276)) return true
      }
    }
  return false
}
