import { V, clamp } from '../sim/common'
import { Weather, ground, shore, hotels, ridge, river, valley } from '../sim/coast'
import { Shapes, colors } from './shape'

const pt = new V(),
  air = new V()
const tau = Math.PI * 2
// All emitters are indexed by world coordinates and time. Camera range affects only drawing.
export function breeze(b: Shapes, eye: V, t: number, sky: Weather) {
  const cell = Math.floor(-eye.z / 50)
  for (let j = cell - 7; j <= cell + 7; j++) {
    const s = j * 50,
      x = shore(s),
      y = ground(x, s)
    const wall = hotels(s) + ridge(s)
    const center = x - (wall ? 11 : 27) - Math.sin(j * 9.39) * 15
    const altitude = Math.max(8 + y, 22 + Math.cos(s * 0.27) * 14 + wall * 29)
    const count = wall ? 4 : 2
    for (let i = 0; i < count; i++) {
      const phase = t * 0.37 + j * 2.3 + i * 1.32
      const r = 14 + i * 1.36,
        dx = Math.cos(phase),
        dz = Math.sin(phase)
      pt.set(center + r * dx, altitude + i * 1.7, -s + r * dz)
      sky.sample(pt, t, air)
      pt.addScaledVector(air, 2.21)
      pt.y += air.y * 3 + Math.sin(phase) * 1.13
      const { x: xx, y: yy, z: zz } = pt
      const tip = air.y > 0.45 ? 0.135 : 0.28 * Math.sin(phase * 13)
      b.beam(colors.white, xx + dz * 0.25, yy, zz - dx * 0.25, xx - dz * 0.24, yy, zz + dx * 0.24, 0.175)
      for (const sign of [-1, 1]) {
        const h = yy + tip - sign * 0.28
        b.beam(colors.white, xx, yy, zz, xx + dx * sign * 0.68, h, zz + dz * sign * 0.68, 0.15, 'cube', 0.054)
        b.beam(
          colors.ink,
          xx + dx * sign * 0.68,
          h,
          zz + dz * sign * 0.68,
          xx + dx * sign * 0.91,
          h - 0.018,
          zz + dz * sign * 0.91,
          0.1,
          'cube',
          0.046,
        )
      }
    }
    // White spray and gull feathers rise up the facade or get blown over the dunes.
    if (Math.abs(j - cell) > 3) continue
    for (let i = 0; i < 24; i++) {
      const ss = s + Math.sin(i * 8.18) * 24
      const bank = valley(ss) > 0.47 ? river(ss) : 0
      const xx = shore(ss) + bank - (3.6 + 2.7 * Math.sin(i * 5.46 + t * 1.46))
      pt.set(xx, 0.35, -ss)
      sky.sample(pt, t, air)
      const u = (0.91 * t + i * 0.183) % 1
      const h = (0.51 + 0.82 * air.y + 0.17 * air.x) * 4 * u * (1 - u)
      if (h > 0.05 && i % 3 !== 1) {
        const l = 0.061 + 0.08 * Math.sin(u * Math.PI)
        b.add('stone', colors.white, xx + u * air.x, 0.074 + h, -ss + air.z * u, l, l * 0.63, l * 1.7)
      }
      if ((!wall && i > 2) || i % 2 === 1) continue
      const age = (t + 1.558 * i) % 6.7
      pt.set(shore(ss) - 11 + 0.83 * age, 4 + ((i * 14) % 46), -ss)
      sky.sample(pt, t, air)
      pt.addScaledVector(air, age)
      const w = 0.08 * clamp(air.y + 0.12)
      if (w > 0.015)
        b.add('stone', colors.white, pt.x, pt.y, pt.z, w * 2.7, w * 0.37, w, age * 2 + i, age, age * 0.73)
    }
  }
}
// Spindrift outlines emergent rocks, making their distance easier to judge.
export function foam(b: Shapes, x: number, z: number, w: number, l: number, t: number) {
  for (let j = 0; j < 14; j++) {
    const a = (tau * j) / 14,
      shift = 0.57 + 0.044 * Math.sin(t * 2 + j)
    b.add(
      'stone',
      0xc6f1e9,
      x + w * shift * Math.sin(a),
      0.17 + 0.057 * Math.sin(t + j),
      z + l * shift * Math.cos(a),
      w * 0.326,
      0.105,
      l * 0.077,
      0,
      a,
    )
  }
}
