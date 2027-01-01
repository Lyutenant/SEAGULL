import { V, ease, random } from '../sim/common'
import { Weather, ground, shore, hotels, ridge, river, valley } from '../sim/coast'
import type { Air } from '../sim/flight'
import { Shapes, colors } from './shape'

const pt = new V(),
  air = new V(),
  release = new V()
const tau = Math.PI * 2

// Reconstruct the short flight from its release time. Sampling along the
// path avoids sweeping a feather backwards as a gust passes its birthplace.
export function drift(sky: Air, p: V, birth: number, age: number, velocity: V) {
  for (let s = 0; s < age; s += 0.5) {
    sky.sample(p, birth + s, velocity)
    velocity.y -= 0.32 // slow settling of loose down in still air, m/s
    p.addScaledVector(velocity, Math.min(0.5, age - s))
  }
}

// A few loose feathers at flight height. Fixed cells keep them in the
// world as the camera banks. Fade before reaching the bird or the lens.
function feathers(b: Shapes, eye: V, t: number, sky: Weather) {
  const cell = 12
  const cx = Math.floor(eye.x / cell),
    cy = Math.floor(eye.y / cell),
    cz = Math.floor(eye.z / cell)
  for (let x = cx - 5; x <= cx + 5; x++)
    for (let z = cz - 5; z <= cz + 5; z++)
      for (let y = Math.max(0, cy - 4); y <= cy + 4; y++) {
        const rng = random(Math.imul(x, 73856093) ^ Math.imul(y, 19349663) ^ Math.imul(z, 83492791))
        const age = (t + 3.2 * rng()) % 3.2
        const birth = t - age
        pt.set(cell * (x + rng()), cell * (y + rng()), cell * (z + rng()))
        if (pt.distanceToSquared(eye) > (32 + 8 * age) ** 2 || pt.y < Math.max(0.3, ground(pt.x, -pt.z)))
          continue
        sky.sample(pt, birth, release)
        const moving = Math.max(ease(0.35, 1.25, Math.abs(release.y)), ease(2.6, 5, release.length()))
        const visible = ease(0, 0.22, 0.24 + moving - rng())
        if (!visible) continue
        drift(sky, pt, birth, age, air)
        const d = pt.distanceTo(eye)
        const scale = visible * ease(5, 9, d) * ease(32, 23, d) * ease(0, 0.42, age) * ease(3.2, 2.67, age)
        if (scale < 0.04 || pt.y < Math.max(0.3, ground(pt.x, -pt.z))) continue
        sky.sample(pt, t, air)
        const roll = t * 3.5 + x * 4.2 + z
        const yaw = Math.atan2(air.x, air.z) + 0.47 * Math.cos(roll)
        const pitch = 0.67 * Math.sin(roll) - 0.45 * Math.atan2(air.y, Math.hypot(air.x, air.z))
        const w = 0.12 * scale
        b.add('feather', colors.white, pt.x, pt.y, pt.z, w, w, 2.93 * w, pitch, yaw, roll)
      }
}
// All emitters are indexed by world coordinates and time. Camera range affects only drawing.
export function breeze(b: Shapes, eye: V, t: number, sky: Weather) {
  feathers(b, eye, t, sky)
  const cell = Math.floor(-eye.z / 50)
  for (let j = cell - 7; j <= cell + 7; j++) {
    const s = j * 50,
      x = shore(s),
      y = ground(x, s)
    const wall = hotels(s) + ridge(s)
    const center = x - 27 - 13 * wall - Math.sin(j * 9.39) * 15
    const altitude = Math.max(8 + y, 22 + Math.cos(s * 0.27) * 14 + hotels(s) * 9 + ridge(s) * 25)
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
      const soaring = ease(0.25, 0.65, air.y)
      const tip = 0.135 * soaring + 0.28 * (1 - soaring) * Math.sin(phase * 13)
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
    // Airborne spray stretches downwind from the breaking wave.
    if (Math.abs(j - cell) > 3) continue
    for (let i = 0; i < 24; i++) {
      const ss = s + Math.sin(i * 8.18) * 24
      const bank = valley(ss) > 0.47 ? river(ss) : 0
      const u = (0.91 * t + i * 0.183) % 1
      const birth = t - u / 0.91
      const xx = shore(ss) + bank - (3.6 + 2.7 * Math.sin(i * 5.46 + birth * 1.46))
      pt.set(xx, 0.35, -ss)
      sky.sample(pt, birth, air)
      const h = (0.51 + 0.82 * air.y + 0.17 * air.x) * 4 * u * (1 - u)
      if (h > 0.05 && i % 3 !== 1) {
        const l = 0.063 + 0.082 * Math.sin(u * Math.PI)
        const tail = u * 0.29 * ease(0.8, 3, air.length())
        const px = xx + u * air.x,
          py = 0.074 + h,
          pz = -ss + air.z * u
        b.add('stone', colors.white, px, py, pz, l, l * 0.63, l)
        if (tail > 0.05)
          b.beam(
            colors.foam,
            px,
            py,
            pz,
            px - tail * air.x,
            py - tail * air.y,
            pz - tail * air.z,
            l * 0.47,
            'taper',
          )
      }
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
