// Costumes follow the interpolated rig. The larger set pieces are built in
// world space, inside the same instanced batches as the beach props.
import { clamp, V } from '../sim/common'
import { target, type Gate } from '../sim/course'
import type { Pose } from '../sim/flight'
import type { Game } from '../sim/game'
import {
  archHeight,
  bowlingX,
  captainAt,
  crust,
  eggLead,
  owlPosition,
  pinsAt,
  ride,
  slalomX,
  toastCeiling,
  toastWaves,
  watching,
} from '../sim/stunts'
import { type Shapes, colors } from './shape'

const { white, lemon, navy, ink, orange, red, foam, blue } = colors
const pink = 0xf6689a,
  cherry = 0xdb174c,
  teal = 0x08bca9,
  plum = 0x643678,
  mint = 0x6effdb
const point = new V(),
  rim = new V(),
  tail = new V()
const sides = [-1, 1]
const pi = Math.PI
function eyes(b: Shapes, x: number, y: number, z: number, r: number, blink = 0, look = 0) {
  for (const d of sides) {
    const xx = x + d * r * 0.52,
      h = Math.max(0.075, 1 - blink)
    b.add('ball', white, xx, y, z, 0.98 * r, r * h, 0.52 * r)
    b.add(
      'ball',
      ink,
      xx + (look - 0.09 * d) * r,
      y - 0.01 * r,
      z + 0.215 * r,
      0.51 * r,
      0.57 * r * h,
      0.24 * r,
    )
    if (!blink) b.add('ball', white, xx + (look - 0.09 * d - 0.09) * r, y + 0.103 * r, z + 0.32 * r, 0.14 * r)
  }
}
function captainHat(b: Shapes, x: number, y: number, z: number, r: number) {
  b.add('pole', ink, x, y, z, r, 0.27 * r, r)
  b.add('ball', navy, x, y - 0.09 * r, z + 0.24 * r, 1.1 * r, 0.125 * r, 1.14 * r)
  b.add('taper', white, x, y + 0.24 * r, z, 1.33 * r, 0.37 * r, 1.27 * r, pi)
  b.add('ball', white, x, y + 0.39 * r, z, 1.34 * r, 0.31 * r, 1.29 * r)
  for (const d of sides) b.add('ball', lemon, x, y + 0.2 * r, z + d * r * 0.57, r * 0.21, r * 0.27, r * 0.1)
}
function crown(b: Shapes, x: number, y: number, z: number, r: number) {
  b.add('pole', lemon, x, y, z, 2 * r, r * 0.52, 2 * r)
  for (let i = 0; i < 8; i++) {
    const a = (i * pi) / 4,
      xx = x + 0.86 * r * Math.cos(a),
      zz = z + 0.86 * r * Math.sin(a)
    b.add('cone', lemon, xx, y + 0.49 * r, zz, r * 0.72, r * 0.98, r * 0.57)
    b.add('ball', i % 2 ? red : mint, xx, y + 0.98 * r, zz, r * 0.23)
  }
}
export function costume(b: Shapes, p: Pose, t: number, g: Game) {
  const k = g.goal?.kind,
    age = g.time - g.tricks.clearedAt
  if (k === 'veil' || (k === 'skim' && age < 1.4)) {
    // Streamers loose at the cheek, then swept overboard by the turn.
    const released = k === 'skim' ? age : 0
    const length = 1.48 - clamp(g.tricks.progress / 20) * 0.7
    p.place(point.set(0, 0.174, -0.17))
    point.x += 2.6 * released
    point.y += released * (1.8 - 2.6 * released)
    for (let i = -2; i <= 2; i++) {
      b.add('ball', i % 2 ? white : pink, point.x + i * 0.053, point.y + 0.04, point.z, 0.078)
      rim.copy(point)
      rim.x += i * 0.044
      for (let j = 1; j <= 12; j++) {
        const u = j / 12
        tail.set(
          point.x + i * (0.044 + u * 0.081) + u * (0.19 * Math.sin(t * 6 - j * 0.35) - g.bird.v.x * 0.086),
          point.y + u * (0.042 + 0.072 * Math.sin(j * 1.07 + t * 8 + i * 0.2)),
          point.z + u * length,
        )
        b.beam(
          i === 0 || Math.abs(i) === 2 ? white : 0xffbbd9,
          rim.x,
          rim.y,
          rim.z,
          tail.x,
          tail.y,
          tail.z,
          0.023 + u * 0.019,
          'pole',
          0.016,
        )
        rim.copy(tail)
      }
    }
  }
  if (k === 'ski' || k === 'slalom') {
    p.place(point.set(0, 0.197, -0.19))
    captainHat(b, point.x, point.y, point.z, 0.238)
  }
  if (k === 'egg' || (k === 'speed' && age < 1.2)) {
    const spill = k === 'speed' ? age : 0
    const bank = rim.set(1, 0, 0).applyQuaternion(p.q).y
    const angle = Math.asin(clamp(bank, -1, 1))
    p.place(point.set(0, 0.21, -0.165))
    const { x, y, z } = point
    b.add('pole', ink, x, y, z, 0.445, 0.037, 0.445, 0, 0, angle)
    b.beam(ink, x + 0.19, y + 0.19 * bank, z, x + 0.43, y + 0.43 * bank, z, 0.052)
    const slide = -clamp(bank * 1.12, -0.105, 0.105) + spill
    b.add('ball', white, x + slide, y + 0.023 + slide * bank + spill, z, 0.26, 0.044, 0.29, 0, 0, angle)
    b.add('ball', lemon, x + slide, y + 0.068 + slide * bank + spill, z, 0.142, 0.106, 0.142)
  }
}

function ball(b: Shapes, g: Gate, t: number, age: number, game: Game) {
  const dt = Math.max(0, age)
  const centre = target(g, t - dt, point)
  // A fast return reflects the cross-court component of the contact.
  if (age >= 0) {
    centre.x += dt * (15 + game.tricks.returnX)
    centre.y += dt * (13 - 4.9 * dt)
    centre.z -= dt * 24
  }
  const { x, y, z } = centre
  b.add('beach', 0xffffff, x, y, z, 6, 6, 6, 0.14, t * 0.51 + dt * 5, 0.31)
}

function coaster(b: Shapes, t: number, game: Game) {
  // Four tiny cars full of horrified passengers follow the actual red rails.
  const s = -game.bird.p.z
  for (let i = 0; i < 4; i++) {
    const u = (t * 2.28 + 30 - i * 0.84) % 21
    if (u > 18) continue
    const x = -99 + u * 5,
      y = 13 + 3.8 * Math.sin(u * 0.55) + 1.16,
      z = -ride.deck
    const angle = Math.atan(0.418 * Math.cos(u * 0.55))
    b.add('cube', i % 2 ? red : lemon, x, y, z, 3.88, 1.35, 5.7, 0, 0, angle)
    for (const d of sides) {
      b.add('ball', ink, x + d * 1.22, y - 0.75 + d * 1.22 * angle, z + 2.76, 1, 0.85, 0.7)
      const lift = y + 1.68 + 0.2 * Math.sin(t * 12 + i)
      b.add('ball', white, x, lift, z + d * 1.39, 1.55, 1.55, 1.55)
      b.add('ball', orange, x + 0.72, lift - 0.14, z + d * 1.39, 1.27, 0.43, 0.71)
      b.add('ball', ink, x + 0.27, lift + 0.12, z + d * 1.39 + 0.66, 0.22)
      b.beam(white, x, lift - 0.6, z + d * 1.4, x - 0.4, lift + 1.6, z + d * 2.4, 0.26, 'cube', 0.59)
    }
  }
  // Paired chevrons change direction at the end of the deck. They are a
  // height reference, never a new checkpoint or solid obstacle.
  if (game.goal?.kind !== 'coaster') return
  for (let at = 1240; at <= 1620; at += 50) {
    if (at - s > 170 || at < s + 8) continue
    const rising = at <= ride.clear
    if (!rising && !game.tricks.overPier) continue
    const h = rising ? ride.crest : ride.low
    for (const d of sides) {
      const x = -54 + d * 23
      const color = rising ? lemon : mint,
        k = rising ? 1 : -1
      for (let i = 0; i < 2; i++) {
        const y = h + k * (i * 1.75 + 0.46 * Math.sin(t * 3 + at))
        for (const a of sides) b.beam(color, x, y, -at, x + a * 1.86, y - 1.1 * k, -at, 0.46, 'cube', 0.5)
      }
    }
  }
}

function whale(b: Shapes, x: number, z: number, t: number, d: number) {
  const y = 1.05 + 0.42 * Math.sin(t * 2 + d),
    sea = 0x24649c
  b.add('ball', sea, x, y, z, 16, 11, 22, -0.26)
  b.add('ball', foam, x, y - 1.8, z + 3, 14, 8, 17, -0.1)
  b.add('ball', sea, x, y + 0.71, z + 3, 14.4, 6.46, 17)
  eyes(b, x, y + 2.32, z + 10.6, 2.36, 0.83, 0.16 * -d)
  for (const side of sides) {
    b.add('ball', sea, x + side * 8, y, z, 8, 2.5, 5, 0, 0, side * Math.sin(t * 3) * 0.46)
    b.add('ball', sea, x + side * 3, y + 2.8, z - 9, 9, 2.5, 4, 0, 0, side * 0.4)
  }
  b.add('ball', cherry, x, y + 0.51, z + 11.22, 3.25, 1.43, 1.65)
  for (let i = 0; i < 51; i++) {
    const u = (i / 51 + t * 0.89) % 1
    const xx = x - d * (u * u * 22 + 1.36 * Math.sin(i) * u)
    const yy = y + 4 + (archHeight + 2 - 5) * (1 - (1 - u) ** 3) + u * 0.77 * Math.sin(i * 8)
    b.add(
      'spark',
      i % 3 === 0 ? 0x85e5ff : white,
      xx,
      yy,
      z + 4 * u * Math.cos(i * 2.3),
      0.64 + 0.97 * u,
      1.2 + u,
      1.6,
    )
  }
}

function launch(b: Shapes, g: Gate, s: number, t: number, age: number) {
  const x = g.x,
    y = 1.34 + 0.12 * Math.sin(t * 2.5),
    z = -s
  b.add('taper', white, x, y, z, 7.6, 2.52, 12, 0, 0, pi)
  b.add('taper', cherry, x, y - 0.5, z, 6.73, 0.65, 10.96, 0, 0, pi)
  b.add('ball', navy, x, y + 1.26, z, 6.85, 0.33, 10.9)
  b.add('cube', white, x, y + 2.45, z - 1, 5, 2.1, 5)
  b.add('cube', blue, x, y + 2.85, z - 1, 5.07, 1, 5.09)
  b.add('cube', red, x, y + 3.6, z - 1, 5.7, 0.34, 5.7)
  for (let j = 0; j < 5; j++) b.add('cube', white, x + 2 - j, y + 3.62, z - 1, 0.5, 0.36, 5.75)
  for (const d of sides)
    for (let i = 0; i < 11; i++) {
      const u = (i + t * 4) % 11
      b.add('spark', foam, x + d * (3 + u * 0.45), 0.18, z + u * 2.9, 0.86 + 0.17 * u, 0.26, 3)
    }
  const yy = y + 4.65
  b.add('ball', navy, x, yy, z, 1.86, 2, 1.32)
  b.add('ball', 0xffad7a, x, yy + 1.16, z, 1.77, 1.74, 1.66)
  eyes(b, x, yy + 1.35, z + 0.72, 0.53)
  b.add('ball', white, x, yy + 0.69, z + 0.73, 1.78, 0.59, 0.46)
  b.add('ball', 0xc26c46, x, yy + 0.98, z + 0.95, 0.52, 0.4, 0.44)
  if (age < 0) captainHat(b, x, yy + 2, z, 1.8)
  for (const d of sides)
    b.beam(navy, x + d * 0.69, yy + 0.42, z, x + d * 1.68, yy + (age < 0 ? -0.48 : 1.19), z + 0.23, 0.5)
}

export function squidAt(p: V, out: V) {
  return out.set(p.x - 6, 1.38, p.z + 9)
}
function skier(b: Shapes, p: V, t: number, age: number) {
  const jump = age >= 0 ? Math.max(0, age * (11 - 4.9 * age)) : 0
  const { x, y, z } = squidAt(p, point)
  const h = y + 0.2 * Math.cos(6 * t) + jump
  if (age < 0) {
    b.beam(white, p.x, p.y - 0.1, p.z + 0.3, x, h, z - 1.6, 0.063)
    b.beam(ink, x - 0.77, h, z - 1.6, x + 0.77, h, z - 1.6, 0.14)
  }
  b.add('ball', pink, x, h + 1.67, z, 2.74, 3.89, 2.46)
  b.add('cone', pink, x, h + 3.45, z, 2.31, 1.9, 2.1)
  for (const d of sides) {
    b.add('ball', pink, x + 0.98 * d, h + 2.9, z, 1.25, 0.54, 1.54, 0, 0, d * 0.67)
    b.add('cube', lemon, x + 0.8 * d, h - 1.18, z, 0.69, 0.29, 4.96, 0.09)
    b.add('ball', orange, x + 0.8 * d, h - 0.81, z - 2.26, 0.68, 0.36, 1.3, 0.52)
    b.add('ball', cherry, x + d * 0.88, h + 1.57, z - 1, 0.91, 0.79, 0.43)
    if (!jump) b.add('ball', foam, x + 1.26 * d, 0.28, z + 1.6, 0.74, 0.46, 4)
  }
  for (let i = 0; i < 8; i++) {
    const a = (i * pi) / 4,
      dx = Math.cos(a),
      dz = Math.sin(a)
    const reach = dz < -0.2
    const yy = h + (reach ? jump * 0.56 : -0.96)
    b.beam(
      pink,
      x + dx * 0.71,
      h + 0.73,
      z + dz * 0.76,
      x + dx * (reach ? 1 : 1.29),
      yy,
      z + (reach ? -1.6 : dz),
      0.39,
    )
    b.add('ball', cherry, x + dx * (reach ? 1 : 1.29), yy, z + (reach ? -1.6 : dz), 0.48)
  }
  for (const d of sides) {
    b.add('ball', white, x + 0.47 * d, h + 1.52, z - 1.08, 1, 1.09, 0.61)
    b.add('ball', ink, x + 0.47 * d, h + 1.57, z - 1.34, 0.45)
  }
}
function buoys(b: Shapes, s: number, t: number) {
  for (let at = 2220; at < 2580; at += 30) {
    if (at - s > 170 || at < s - 8) continue
    const bend = at >= 2430,
      color = bend ? orange : teal,
      d = bend ? -1 : 1
    const x = slalomX(at) - 9 * d,
      z = -at,
      y = 1.46 + 0.38 * Math.sin(t * 3 + at)
    b.add('ball', color, x, y, z, 3.26, 4.12, 3.26)
    b.add('pole', white, x, y + 1.26, z, 2.9, 0.57, 2.9)
    b.add('pole', navy, x, y + 3.15, z, 0.24, 4.1, 0.24)
    b.add('ball', color, x, y + 5.61, z, 4.53, 4.53, 0.84)
    for (const a of sides)
      b.beam(
        white,
        x + d * 0.86,
        y + 5.6,
        z + 0.47,
        x - d * 0.46,
        y + 5.6 + a * 1.18,
        z + 0.47,
        0.54,
        'cube',
        0.32,
      )
  }
}

function toast(b: Shapes, g: Gate, t: number, s: number) {
  for (const wave of toastWaves) {
    if (wave.s < s - 6 || wave.s > s + 155) continue
    const z = -wave.s,
      bob = 0.63 * Math.sin(t * 4)
    if (wave.kind === 'under') {
      // The lower crust stays just above the 18 m limit. The middle pair
      // of angry eyes look directly down at the gap.
      const bottom = toastCeiling + 11.22 + 0.14 * Math.sin(3 * t)
      for (const d of sides) slice(b, g.x + (d * g.w) / 2, bottom, z, g.w, d)
      for (let i = -2; i <= 2; i++)
        for (const d of sides)
          b.beam(mint, g.x + 11 * i, 15.7, z + 1, g.x + i * 11 + 1.45 * d, 16.8, z + 1, 0.39)
      continue
    }
    for (const d of sides) {
      if (d < 0 && wave.kind === 'left') continue
      const w = g.w + d * (g.x - wave.x) - crust
      const x = wave.x + d * (crust + w * 0.5)
      slice(b, x, g.y + bob, z, w, d)
    }
  }
}
function slice(b: Shapes, x: number, y: number, z: number, w: number, d: number) {
  const size = Math.min(1, w / 19)
  const crustColor = 0xb25422,
    crumb = 0xffd079
  b.add('cube', crustColor, x, y, z, w, 21.8, 2.6)
  b.add('cube', crumb, x, y + 0.38, z + 0.3, w - 2, 20.45, 2.28)
  for (const j of sides) {
    b.add('ball', crustColor, x + j * w * 0.217, y + 9.72, z, w * 0.57, 8.4, 2.54)
    b.add('ball', crumb, x + j * w * 0.217, y + 9.72, z + 0.56, w * 0.51, 6.86, 1.96)
    b.add('cube', 0x543321, x + j * 3.3 * size, y + 4.26, z + 2, 6.64 * size, 1.28, 1, 0, 0, j * 0.42)
  }
  b.add('cube', lemon, x - d * 3.8 * size, y + 8.95, z + 1.95, 4.5 * size, 4.8, 0.8, 0, 0, d * 0.53)
  eyes(b, x, y + 0.45, z + 2, 5.1 * size, 0, -d * 0.14)
  b.add('ball', ink, x, y - 5.13, z + 1.45, 8.51 * size, 4.25, 0.96)
  b.add('ball', cherry, x, y - 6.07, z + 1.69, 5 * size, 1.8, 0.69)
  for (let i = -2; i <= 2; i++)
    b.add('cube', white, x + i * 1.34 * size, y - 3.8, z + 1.84, 1.17 * size, 1.3, 0.65)
}
function ten(b: Shapes, x: number, y: number, z: number, w: number, c: number) {
  b.add('cube', c, x - 1.48 * w, y, z, w * 0.75, 3.61 * w, 0.44 * w)
  b.beam(c, x - 1.51 * w, y + 1.52 * w, z, x - 2.41 * w, y + 0.79 * w, z, 0.63 * w, 'cube', 0.42 * w)
  b.add('halo', c, x + 0.85 * w, y, z, 2.49 * w, 3.28 * w, 12 * w)
}

function radar(b: Shapes, g: Gate, t: number, age: number) {
  const x = g.x + 18,
    z = -g.start! - 17,
    y = g.y
  b.add('pole', navy, x, 18, z, 1.45, 42, 1.45)
  b.add('cube', lemon, x, y, z, 12, 10, 5)
  b.add('cube', ink, x, y, z + 2.6, 10, 7, 0.3)
  b.add('ball', 0x427abb, x, y - 0.3, z + 2.8, 5.8, 5.8, 1.88)
  b.add('ball', ink, x, y - 0.3, z + 3.09, 4.3, 4.3, 2.01)
  b.add('ball', white, x - 0.93, y + 0.49, z + 4, 0.96)
  for (const d of sides) {
    const blink = Math.sin(t * 15) * d > 0
    b.add(blink ? 'spark' : 'ball', d < 0 ? blue : red, x + 2 * d, y + 5.22, z, 3, 2.6, 2.9)
  }
  if (age >= 0) {
    if (age < 0.31) b.add('spark', white, x, y, z + 4.76, 11, 9, 4)
    for (let i = 0; i < 5; i++) {
      const xx = x - (4 + i) * age * 3,
        yy = y + age * (9 + i - age * 6),
        zz = z - 2 * i
      b.add('cube', white, xx, yy, zz, 2.46, 4.1, 0.11, age * 6 + i, 0, age * 7)
    }
  }
}
function pelican(b: Shapes, p: V, t: number, age: number, h: number) {
  const duck = age >= 0 ? age * age * 6 : 0
  const x = p.x + 6.8 + 0.85 * Math.sin(t * 3),
    y = h - 5 - duck,
    z = p.z - 39 + Math.max(0, age) * 20
  const gape = 1.7 + 0.81 * Math.sin(t * 5)
  b.add('ball', white, x + 5, y - 6, z, 13, 10, 9)
  b.beam(white, x + 5, y - 6, z, x, y + 2, z, 4.7)
  b.add('ball', white, x, y + 2, z, 8.6, 8.1, 7.83)
  for (let j = -2; j <= 2; j++)
    b.add('ball', 0xffe69c, x + 2.3 + j * 0.57, y + 5.39, z, 1.7, 4.39, 1.45, 0, 0, -0.89 + 0.16 * j)
  eyes(b, x - 1.08, y + 3, z + 3.11, 2.91, 0, -0.13)
  b.add('ball', cherry, x - 5.3, y - 1 - gape, z + 3.2, 16.6, 5.23, 4.25, 0, 0, 0.18)
  b.add('ball', orange, x - 5.31, y - 2.11 - gape, z + 3.34, 16.97, 6.18, 4.68, 0, 0, 0.12)
  b.add('ball', lemon, x - 6.24, y + 0.66 + gape * 0.38, z + 3.46, 17.35, 1.63, 4.93, 0, 0, -gape * 0.089)
  b.add('ball', orange, x - 14.29, y + 0.47 + gape * 0.95, z + 3.47, 1.42, 2.02, 2.6)
}
function alley(b: Shapes, g: Gate, t: number, game: Game, age: number) {
  const s = -game.bird.p.z,
    y = g.y - 8
  const { x } = g
  b.add('cube', 0xb77540, x, y - 1.04, -4300, 24, 1, 150)
  for (let i = -4; i <= 4; i++)
    b.add('cube', i % 2 ? 0xe8b877 : 0xf5c488, x + 2.31 * i, y - 0.59, -4300, 2.29, 0.28, 149.8)
  for (const d of sides) b.add('cube', navy, x + 11 * d, y - 0.3, -4300, 1.5, 1.38, 150)
  const elapsed = Math.max(0, age)
  if (game.goal === g || age >= 0) {
    const xx = age >= 0 ? game.tricks.clearedPoint.x : bowlingX(game.bird)
    const zz = age >= 0 ? -pinsAt - elapsed * 14 : -s - eggLead
    const spin = t * 5.1
    b.add('ball', white, xx, y + 2.64, zz, 5.65, 6.9, 5.7, spin)
    for (let j = 0; j < 3; j++)
      b.add(
        'ball',
        0xa06135,
        xx + (j - 1) * 0.96,
        y + 2.64 + 2.98 * Math.cos(spin + j * 0.48),
        zz + 2.89 * Math.sin(spin + j * 0.48),
        0.78,
      )
  }
  let i = 0
  for (let row = 0; row < 4; row++)
    for (let col = 0; col <= row; col++) {
      const a = elapsed * 5.1 + i
      const xx = x + (col - row * 0.5) * (4.23 + elapsed * 8) + Math.sin(i) * elapsed * 4,
        yy = y + 1.77 + elapsed * (11 + i * 0.57 - 6 * elapsed),
        zz = -pinsAt - 4.51 * row - elapsed * (5 + (i % 4))
      const lean = elapsed > 0 ? Math.sin(a) * 1.76 : 0
      const dx = -Math.sin(lean),
        dy = Math.cos(lean)
      b.add('ball', white, xx, yy, zz, 3.1, 4.23, 3.1, 0, 0, lean)
      b.add('pole', white, xx + 2.19 * dx, yy + 2.19 * dy, zz, 1.25, 2.3, 1.25, 0, 0, lean)
      b.add('pole', red, xx + 2.32 * dx, yy + 2.32 * dy, zz, 1.37, 0.56, 1.37, 0, 0, lean)
      b.add('ball', white, xx + 3.85 * dx, yy + 3.85 * dy, zz, 2, 2.5, 2, 0, 0, lean)
      i++
    }
}
function owl(b: Shapes, game: Game, t: number, age: number) {
  const { x, y, z } = owlPosition(-game.bird.p.z, t, point)
  const d = age < 0 ? 0 : age,
    yy = y + 1.84 + d * d * 7
  const stare = game.goal?.kind === 'owl' && watching(game.bird, t)
  b.add('ball', 0x854a37, x, yy - 1.82, z, 8.91, 9.2, 6)
  b.add('ball', 0xe5a967, x, yy - 2.72, z + 1.63, 6.38, 6.78, 4.47)
  for (const side of sides) {
    const xx = x + side * 2
    b.add('ball', 0x935738, x + side * 6, yy - 1.7, z, 7, 3.88, 2.43, 0, 0, side * 0.71 * Math.sin(t * 4))
    b.add('cone', 0x7d4836, x + side * 3.24, yy + 2.5, z, 2.91, 4, 3.6, 0, 0, -side * 0.41)
    b.add('ball', 0xffe2ab, xx, yy, z + 2, 5.87, 6.13, 3.75)
    b.add('ball', stare ? mint : lemon, xx, yy, z + 3.6, 4.39, 4.39, 1.24)
    b.add('ball', ink, xx, yy, z + 4.1, 3.45, age >= 0 ? 0.21 : 3.45, 1.34)
    if (age < 0) b.add('ball', white, xx - 0.73, yy + 0.71, z + 4.64, 0.82)
    b.add('cube', 0x723521, xx, yy + 2.19, z + 4.18, 4.62, 0.76, 0.49, 0, 0, side * 0.35)
    b.add('ball', orange, x + side * 1.83, yy - 6.16, z + 1.23, 2.1, 0.9, 2.31)
  }
  b.add('cone', orange, x, yy - 1.96, z + 4.1, 1.63, 2.45, 1.49, pi)
}

function pig(b: Shapes, g: Gate, p: V, t: number, age: number, n: number) {
  const flight = age < 0 ? 0 : age
  const x = g.x + 6.4 + Math.sin(t),
    y = g.y + 2.42 + 0.56 * Math.sin(4 * t) - 5 * flight ** 2,
    z = p.z - 25 - 1.47 * Math.abs(g.x - p.x)
  if (age < 0) {
    // A loose rope catches on the side of the harness. The sag disappears
    // as the bird closes in on the pack.
    const close = n > 0
    const endX = close ? p.x + 0.13 : x - 22,
      endY = close ? p.y - 0.04 : y - 8,
      endZ = close ? p.z - 0.22 : z + 22
    const bow = close ? 3.5 * (1 - clamp(n)) : 6
    rim.set(x - 3.3, y, z - 1.1)
    for (let i = 1; i <= 14; i++) {
      const u = i / 14
      tail.set(
        x - 3.3 + (endX - x + 3.3) * u,
        y + (endY - y) * u - bow * Math.sin(u * pi),
        z - 1.1 + (endZ - z + 1.1) * u,
      )
      b.beam(i % 2 ? lemon : white, rim.x, rim.y, rim.z, tail.x, tail.y, tail.z, 0.042 + 0.161 * (1 - u))
      rim.copy(tail)
    }
    if (!close) b.add('halo', lemon, endX, endY, endZ, 2.35, 2.35, 4)
  }
  b.add('ball', pink, x, y, z - 1.6, 6.47, 5.24, 7.4)
  b.add('ball', 0xff99af, x, y + 0.27, z, 5.75, 5.14, 4.92)
  b.add('ball', cherry, x, y - 0.4, z + 2.36, 3.29, 1.8, 1.22)
  eyes(b, x, y + 1, z + 2.01, 1.56)
  for (const d of sides) {
    b.add('ball', 0x6d243e, x + d * 0.64, y - 0.4, z + 2.93, 0.53, 0.76, 0.19)
    b.add('cone', pink, x + 1.94 * d, y + 2.58, z + 0.67, 2.12, 2.34, 1.18, 0, 0, -d * 0.42)
    b.add('cone', cherry, x + 1.94 * d, y + 2.63, z + 0.98, 1.72, 1.88, 0.85, 0, 0, -d * 0.42)
    for (const j of sides) {
      const dy = Math.sin(t * 9 + d + j) * 0.31
      b.add('pole', pink, x + d * 1.68, y - 2.3 + dy, z - 1.48 + j * 1.58, 1.12, 1.7, 1.19)
      b.add('ball', plum, x + d * 1.68, y - 3.05 + dy, z - 1.48 + j * 1.58, 1.34, 0.83, 1.34)
    }
    if (age < 0) {
      const xx = x + d * 3.36
      b.add('pole', red, xx, y, z - 1.1, 1.61, 4.56, 1.61)
      for (const j of sides)
        b.add('taper', lemon, xx, y + j * 2.26, z - 1.1, 1.77, 0.74, 1.77, j > 0 ? 0 : pi)
      b.add('pole', white, xx, y, z - 1.1, 1.75, 0.57, 1.75)
      b.add('spark', orange, xx, y - 3.48, z - 1.1, 1.34, 3.12 + 0.54 * Math.sin(29 * t), 1.34)
    }
  }
}

function judges(b: Shapes, g: Gate, p: V, t: number, game: Game, age: number) {
  const score = age >= 0 ? 3 : game.tricks.stage
  const retreat = Math.max(0, age - 0.86)
  const z = p.z - 58 - retreat * 19
  const y = p.y - 4 + retreat * 10
  const centre = p.x * 0.72 + g.x * 0.28 + clamp(game.bird.v.x * 2.8, -12, 12) - 1.5
  for (let i = 0; i < 3; i++) {
    const lit = i < score
    const x = centre + (i - 1) * 13,
      xx = x + 3.67
    const high = y + (lit ? 4.5 : -1.98) + 0.17 * Math.sin(t * 3 + i)
    b.add('ball', i === 1 ? plum : navy, x, y - 1.5, z, 6, 6.68, 4.91)
    b.add('ball', white, x, y - 1.87, z + 1.24, 5.1, 5.54, 3.61)
    b.add('ball', ink, x, y + 1.39, z, 5.13, 4.87, 4.49)
    eyes(b, x, y + 1.77, z + 1.96, 1.51)
    b.add('ball', orange, x, y + 0.65, z + 2.13, 2.36, 0.95, 2.49)
    for (const side of sides) {
      b.add('ball', red, x + side * 0.46, y - 0.5, z + 3, 1.13, 0.91, 0.46)
      b.add('ball', orange, x + side * 1.52, y - 4.43, z + 0.32, 1.85, 1.12, 2.65)
    }
    b.beam(ink, x + 1.73, y - 1.34, z, xx, high - 2.8, z + 2, 1.31)
    b.add('pole', ink, xx, high - 2.86, z + 2, 0.34, 3.7, 0.34)
    b.add('cube', lit ? mint : white, xx, high, z + 2, 5.9, 4.91, 0.61)
    if (lit) ten(b, xx, high, z + 2.48, 0.98, navy)
    else b.add('cube', navy, xx, high, z + 2.48, 2.37, 0.62, 0.38)
  }
}
function king(b: Shapes, g: Gate, p: V, t: number, n: number, age: number) {
  const x = g.x + 18,
    z = p.z - 67 - Math.max(0, age) * 24,
    y = 12
  const bend = (age >= 0 ? 1 : clamp(n / 5)) * 0.91
  const hx = x - 3 * bend,
    hy = y + 13 - 9 * bend
  b.add('ball', plum, x, y - 4, z - 1, 13.8, 16, 12.51)
  b.add('ball', white, x, y - 2, z + 0.41, 11.4, 12.81, 10.21)
  b.beam(ink, x, y + 1, z, hx, hy, z + 2, 4.3)
  b.add('ball', ink, hx, hy, z + 2, 8.27, 7.3, 8.1)
  eyes(b, hx, hy + 0.57, z + 5.42, 2.75)
  b.add('ball', orange, hx, hy - 1.48, z + 6.42, 5.37, 2.17, 6.81)
  crown(b, hx, hy + 4.3, z + 2, 3.65)
  for (const d of sides) {
    b.add('ball', ink, x + d * 6.1, y - 2, z, 5.11, 11, 5, 0, 0, d * (0.32 + 0.13 * Math.sin(t * 3)))
    b.add('ball', orange, x + d * 3.3, y - 8.56, z + 1, 4, 2.76, 6)
  }
  for (let i = -5; i <= 5; i++) {
    const a = (i * pi) / 10
    b.add('ball', white, x + 6.43 * Math.sin(a), y + 2 - 3 * Math.cos(a), z + Math.cos(a) * 5.8, 2.3)
  }
  b.add('ball', lemon, x, y - 2, z + 6.4, 2.75, 2.75, 0.58)
}

function menu(b: Shapes, g: Gate, p: V, t: number, age: number, n: number) {
  // Leave the lane itself unobstructed. The two mascots float alongside.
  const z = p.z - 85 - Math.max(0, age) * 23
  for (const d of sides) {
    const nod = d > 0 && n >= 1 ? 4 * Math.max(0, 2 - n) : 0
    const x = g.x + (d > 0 ? 4 : -36),
      y = g.y + 1 + 0.63 * Math.sin(3 * t + d) - nod
    if (d > 0) {
      for (let i = -4; i <= 4; i++)
        b.add(
          'cube',
          lemon,
          x + i * 1.49,
          y + 6,
          z + Math.sin(i) * 2,
          1.45,
          11 + 2 * Math.sin(i * 4),
          1.61,
          0,
          0,
          -0.073 * i,
        )
      b.add('taper', red, x, y, z, 16, 10, 9, pi)
      b.add('ball', lemon, x, y - 2.33, z + 4, 5.97, 2.07, 0.39)
    } else {
      b.add('pole', 0x76b547, x, y, z, 5.86, 14, 5.74)
      for (let i = 0; i < 9; i++)
        b.add(
          'stone',
          i % 2 ? 0x2b7f34 : 0x379640,
          x + 5 * Math.sin(i),
          y + 5.29 + 1.55 * Math.cos(i * 4),
          z + 3.41 * Math.cos(i),
          7.62,
        )
    }
    eyes(b, x, y + 0.81, z + 4.32, 3.48, nod * 0.17, -0.12 * d)
    if (d === 1) b.add('ball', ink, x, y - 1.79, z + 4.31, 2.19, 1.16, 0.27)
    else b.add('cube', ink, x, y - 1.79, z + 3.21, 2.83, 0.47, 1.51)
  }
}

export function stunts(b: Shapes, g: Gate, t: number, game: Game, active: boolean, age: number) {
  const { p } = game.bird
  const s = -p.z,
    r = game.tricks
  switch (g.kind) {
    case 'volley':
      ball(b, g, t, age, game)
      break
    case 'coaster':
      if (age < 0) coaster(b, t, game)
      break
    case 'sneeze':
      for (const d of sides) whale(b, g.x + d * 22, -g.start! - 31, t, d)
      break
    case 'hat': {
      const near =
        age < 0
          ? captainAt(active && r.boatAt >= 0 ? game.time - r.boatAt : 0, r.boatStart)
          : -r.clearedPoint.z + age * 6
      launch(b, g, near, t, age)
      break
    }
    case 'ski':
      if ((active && s >= g.start! - 23) || age >= 0) skier(b, p, t, age)
      break
    case 'slalom':
      buoys(b, s, t)
      break
    case 'toast':
      toast(b, g, t, s)
      break
    case 'speed':
      radar(b, g, t, age)
      break
    case 'pelican':
      if (active || age >= 0) pelican(b, p, t, age, r.aim || 41)
      break
    case 'bowl':
      alley(b, g, t, game, age)
      break
    case 'owl':
      if (active || age >= 0) owl(b, game, t, age)
      break
    case 'pig':
      if (active || age >= 0) pig(b, g, p, t, age, r.progress)
      break
    case 'judges':
      if (active || age >= 0) judges(b, g, p, t, game, age)
      break
    case 'bow':
      if (active || age >= 0) king(b, g, p, t, r.progress, age)
      break
    case 'order':
      if (active || age >= 0) menu(b, g, p, t, age, active ? r.progress : 0)
      break
  }
}
