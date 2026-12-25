// Moving props are drawn in the coast's existing instancing batches. The
// projections, contacts and scoring use the same centres as these models.
import { V, clamp, ease, rad } from '../sim/common'
import { course, target, cargoKind, landingHeight, type Gate, type Cargo } from '../sim/course'
import {
  balloons,
  balloonZ,
  ribbonX,
  ribbonZ,
  ribbonTime,
  item,
  rows,
  rowHeight,
  sockTilt,
} from '../sim/collect'
import { tunnelDistance, speedboat, sleeper, chaseDepth } from '../sim/tricks'
import type { Game } from '../sim/game'
import { Shapes, colors } from './shape'

const { white, orange, red, navy, ink, lemon, blue, foam, wood } = colors
const pink = 0xff4688,
  teal = 0x12c6b0,
  purple = 0x754bbb
const party = [red, lemon, teal, pink, 0x698aff, orange, purple]
const centre = new V(),
  point = new V(),
  forward = new V(),
  right = new V()
const sides = [-1, 1]
const ribbon = (b: Shapes, x: number, y: number, z: number, t: number, c: number, length: number) => {
  let xx = x,
    yy = y,
    zz = z
  for (let i = 0; i < 10; i++) {
    const u = (i + 1) / 10
    const nx = x + ribbonX(u, t),
      ny = y - length * u,
      nz = z + ribbonZ(u, t)
    b.beam(i % 2 ? white : c, xx, yy, zz, nx, ny, nz, 0.21, 'cube', 0.065)
    xx = nx
    yy = ny
    zz = nz
  }
}
function kite(b: Shapes, g: Gate, t: number) {
  for (const side of sides) {
    const x = g.x + side * (g.w + 1.65),
      y = g.y + 3.75 + Math.sin(t * 1.5 + side) * 0.8,
      z = -g.s
    const c = side < 0 ? orange : teal
    for (let ix = 0; ix < 2; ix++)
      for (let iy = 0; iy < 2; iy++) {
        b.add(
          'cube',
          ix === iy ? c : ix ? white : lemon,
          x + (ix - iy) * 1.15,
          y + (ix + iy - 1) * 1.15,
          z,
          1.64,
          1.64,
          0.09,
          0,
          0,
          45 * rad,
        )
      }
    b.beam(wood, x - 2.36, y, z + 0.05, x + 2.36, y, z + 0.05, 0.063)
    b.beam(wood, x, y - 2.36, z + 0.05, x, y + 2.36, z + 0.05, 0.063)
    b.beam(white, x, y, z, x + 8, 1.1, z + 5, 0.024)
    ribbon(b, x, y - 2.3, z, t, c, 8)
  }
}

function confetti(b: Shapes, at: V, age: number) {
  for (let i = 0; i < 80; i++) {
    const a = i * 2.4,
      l = (0.35 + (i % 17) * 0.32) * Math.sqrt(age),
      size = 0.12 * (1 - ease(0.7, 1.35, age))
    b.add(
      'cube',
      party[i % 7],
      at.x + Math.sin(a) * l,
      at.y + Math.cos(a) * l + age * (1.4 - 4.9 * age),
      at.z + ((i % 11) * 0.5 - 3.5) * age,
      size,
      size * 2,
      0.018,
      age * 17 + a,
      a,
      age * 13,
    )
  }
}
function partyWall(b: Shapes, g: Gate, t: number, age: number) {
  const { x, y, z } = target(g, t, centre)
  for (let i = 0; i < balloons.length; i++) {
    const p = balloons[i],
      c = party[(i + Math.floor(i / 8) * 2 + g.s) % party.length]
    const xx = x + p.x,
      yy = y + p.y,
      zz = z + balloonZ(i, t)
    if (age >= 0 && age > 0.035 * (i % 8)) continue
    b.add('ball', c, xx, yy, zz, 1.69, 2.1, 1.4)
    b.add('ball', white, xx - 0.29, yy + 0.44, zz + 0.572, 0.19, 0.32, 0.07, 0.1, -0.16, -0.3)
    b.add('cone', c, xx, yy - 1.05, zz, 0.23, 0.23, 0.23)
    if (i < 8) ribbon(b, xx, yy - 1.08, zz, t + i, c, 1.8 + 0.5 * (i % 3))
  }
}

function tabby(b: Shapes, g: Gate, t: number, age: number, land: V) {
  const x = g.x,
    z = -g.s,
    floor = landingHeight(g) - 0.81
  const fur = 0xf68b2f,
    stripe = 0xae451d
  const up = age >= 0 ? Math.max(0, Math.sin(Math.min(Math.PI, age * 4.8))) : 0
  const alert = age >= 0 && age < 3
  const y = floor + 0.34 + up * 0.89
  // A beach towel and a very smug orange tabby in sunglasses.
  for (let i = 0; i < 13; i++)
    b.add(
      'cube',
      i % 2 ? white : 0xec345d,
      x + ((i - 6) * 2 * g.w) / 13,
      floor + 0.031,
      z,
      (2 * g.w) / 13,
      0.048,
      5.91,
    )
  b.add('ball', fur, x - 0.22, y, z - 0.1, 1.41, 0.73, 0.88, 0, 0, 0.11 + 0.26 * up)
  for (let i = 0; i < 4; i++)
    b.add('ball', stripe, x - 0.68 + i * 0.19, y + 0.1, z - 0.06, 0.113, 0.59, 0.79, 0, 0, -0.22)
  for (const side of sides) {
    for (const k of [-1, 1]) {
      const xx = x - 0.19 + k * 0.46
      b.beam(fur, xx, y, z, xx + k * up * 0.38, y - 0.21, z + side * (0.48 + 0.37 * up), 0.19)
      b.add('ball', white, xx + k * 0.38 * up, y - 0.2, z + side * (0.48 + 0.37 * up), 0.27, 0.19, 0.29)
    }
  }
  let lastX = x - 0.86,
    lastY = y,
    lastZ = z - 0.1
  for (let j = 1; j <= 10; j++) {
    const a = j * 0.17
    const xx = x - 0.86 - Math.sin(a) * 0.64,
      yy = y + 0.063 * j * (alert ? 1 : 0.23) + Math.sin(4 * t - a) * 0.08 * a,
      zz = z - 0.1 + (1 - Math.cos(a)) * 0.82
    b.beam(j % 2 ? fur : stripe, lastX, lastY, lastZ, xx, yy, zz, 0.17)
    lastX = xx
    lastY = yy
    lastZ = zz
  }
  const hx = x + 0.36,
    hy = y + (alert ? 0.58 : 0.34),
    hz = z + 0.21
  b.add('ball', fur, hx, hy, hz, 0.98, 0.87, 0.84)
  for (const side of sides) {
    b.add('cone', fur, hx + side * 0.345, hy + 0.376, hz, 0.36, 0.5, 0.33, 0, 0, -side * 0.25)
    b.add('cone', 0xff9a93, hx + side * 0.355, hy + 0.402, hz + 0.075, 0.182, 0.25, 0.23, 0, 0, -side * 0.25)
    b.add('ball', white, hx + side * 0.102, hy - 0.09, hz + 0.342, 0.26, 0.2, 0.16)
    const ex = hx + side * 0.201
    b.add('ball', 0xe7fdb2, ex, hy + 0.046, hz + 0.375, 0.256, 0.26, 0.13)
    b.add('ball', ink, ex, hy + 0.074, hz + 0.436, 0.087, 0.17, 0.05)
    const glasses = alert ? up * 0.68 + age * 0.72 : 0
    if (glasses < 1.6) {
      b.add('ball', ink, ex, hy + 0.045 + glasses, hz + 0.426, 0.398, 0.334, 0.1)
      b.add('cube', 0x799eb5, ex - 0.046, hy + 0.086 + glasses, hz + 0.475, 0.042, 0.16, 0.02, 0, 0, -0.58)
      b.add('cube', lemon, hx, hy + 0.07 + glasses, hz + 0.43, 0.12, 0.041, 0.051)
    }
    for (let j = -1; j <= 1; j++)
      b.beam(
        ink,
        hx + side * 0.17,
        hy - 0.1,
        hz + 0.45,
        hx + side * 0.59,
        hy - 0.1 + j * 0.083,
        hz + 0.46,
        0.012,
      )
  }
  b.add('ball', pink, hx, hy - 0.05, hz + 0.445, 0.109, 0.078, 0.058)
  if (alert) {
    b.add('ball', 0x5e243f, hx, hy - 0.206, hz + 0.35, 0.16, 0.14, 0.09)
    const direct = Math.hypot(x - land.x, z - land.z) < 1.75
    if (direct) {
      b.add('ball', white, hx, hy + 0.414, hz, 0.45, 0.14, 0.4)
      b.add('ball', white, hx + 0.06, hy + 0.368, hz + 0.21, 0.13, 0.27, 0.15)
    }
    if (age < 0.56)
      for (let i = 0; i < 15; i++) {
        const r = (1 + (i % 5)) * age,
          lift = age * (2.2 + (i % 3) - 7.3 * age)
        if (lift > 0)
          b.add(
            'ball',
            white,
            land.x + r * Math.sin(i),
            floor + 0.08 + lift,
            land.z + r * Math.cos(i),
            0.095,
            0.15,
            0.095,
          )
      }
    for (let j = 0; j < 19; j++) {
      const r = 0.34 + 0.31 * Math.sin(j * 2.85)
      b.add(
        'ball',
        white,
        land.x + r * Math.sin(j),
        floor + 0.07,
        land.z + r * Math.cos(j),
        0.23,
        0.067,
        0.23,
      )
    }
  }
}
function duck(b: Shapes, x: number, y: number, z: number, s: number) {
  b.add('ball', lemon, x, y, z, 1.2 * s, 0.91 * s, 1.43 * s)
  b.add('ball', lemon, x, y + 0.65 * s, z + 0.24 * s, 0.89 * s, 0.9 * s, 0.93 * s)
  b.add('ball', orange, x, y + 0.56 * s, z + 0.72 * s, 0.54 * s, 0.19 * s, 0.43 * s)
  for (const side of sides) {
    b.add('ball', ink, x + side * 0.24 * s, y + 0.76 * s, z + 0.598 * s, 0.13 * s)
    b.add('ball', 0xffb719, x + side * 0.49 * s, y + 0.06 * s, z, 0.31 * s, 0.46 * s, 0.88 * s, 0.21)
  }
}
function sock(b: Shapes, x: number, y: number, z: number, s: number, c: number, tilt: number) {
  b.add('pole', c, x, y, z, 0.51 * s, 1.23 * s, 0.42 * s, 0, 0, tilt)
  b.add('ball', c, x + s * (0.21 + 0.61 * tilt), y - 0.59 * s, z, 0.96 * s, 0.47 * s, 0.47 * s)
  for (const dy of [0.5, 0.32])
    b.add('pole', white, x - s * dy * tilt, y + s * dy, z, 0.527 * s, 0.088 * s, 0.442 * s, 0, 0, tilt)
  b.add('ball', white, x + s * (0.58 + 0.61 * tilt), y - 0.59 * s, z, 0.3 * s, 0.36 * s, 0.42 * s)
}
function fish(b: Shapes, x: number, y: number, z: number, s: number, t: number) {
  b.add('ball', 0xc8f9f5, x, y, z, 1.5 * s, 0.61 * s, 0.47 * s)
  b.add('ball', blue, x, y + 0.14 * s, z, 1.41 * s, 0.42 * s, 0.36 * s)
  b.add(
    'cone',
    teal,
    x - 0.85 * s,
    y,
    z,
    0.73 * s,
    0.64 * s,
    0.25 * s,
    0,
    Math.sin(t * 5) * 0.4,
    -Math.PI / 2,
  )
  for (const sign of sides) {
    b.add(
      'ball',
      0x90e9ea,
      x + 0.09 * s,
      y + 0.046 * s,
      z + sign * 0.28 * s,
      0.45 * s,
      0.094 * s,
      0.43 * s,
      sign * 0.43 * Math.sin(t * 6),
      0,
      0.16,
    )
  }
  b.add('ball', ink, x + 0.48 * s, y + 0.081 * s, z + 0.18 * s, 0.13 * s)
  b.add('cone', teal, x - 0.13 * s, y + 0.34 * s, z, 0.3 * s, 0.36 * s, 0.13 * s, 0, 0, 0.47)
}
const parcel = (b: Shapes, item: Cargo, p: V, t: number, size: number) => {
  const { x, y, z } = p
  if (item === 'duck') duck(b, x, y, z, size)
  if (item === 'socks') sock(b, x, y, z, size, pink, Math.sin(t * 6) * 0.26)
  if (item === 'fish') fish(b, x, y, z, size, t)
}

function pickup(b: Shapes, g: Gate, t: number) {
  const { x, y, z } = target(g, t, centre)
  if (g.kind === 'duck' || g.kind === 'bell') {
    const bell = g.kind === 'bell'
    const top = y + g.h + 0.6
    if (bell) {
      b.add('taper', 0xf7ad25, x, top + 0.76, z, 2.32, 2.23, 2.32)
      b.add('cap', lemon, x, top + 1.75, z, 1.49, 1.35, 1.49)
      b.add('pole', lemon, x, top - 0.32, z, 2.74, 0.35, 2.74)
      b.add('ball', wood, x, top - 0.55, z, 0.73)
      b.add('halo', orange, x, top + 2.62, z, 1.02, 1.02, 3)
    } else duck(b, x, top + 0.86, z, 2.5)
    for (let j = -3; j <= 3; j++) {
      const xx = x + j * 1.08
      b.beam(orange, x, top, z, xx, top - 0.85, z, 0.084)
      ribbon(b, xx, top - 0.85, z, ribbonTime(g, j, t), bell ? red : orange, g.h * 2)
    }
    return
  }
  for (let row = 0; row < rows(g); row++) {
    const dy = rowHeight(g, row)
    if (g.kind === 'socks') b.beam(ink, x - 4.1, y + dy + 0.8, z, x + 4.1, y + dy + 0.8, z, 0.056)
    for (let i = -2; i <= 2; i++) {
      item(g, i, row, t, point).add(centre)
      if (g.kind === 'fish') fish(b, point.x, point.y, point.z, 0.85, t + row * 9 + i * 7)
      else sock(b, point.x, point.y, point.z, 1.17, party[(i + row * 2 + 4) % 7], sockTilt(row, i, t))
    }
  }
}

function seal(b: Shapes, x: number, y: number, z: number, t: number, awake: boolean) {
  const gray = 0x5d7083,
    fy = y + (awake ? 0.82 : 0.43) + 0.051 * Math.sin(t * 2)
  b.add('ball', gray, x, y, z - 0.73, 1.23, 1.18, 2.68, -0.24)
  b.add('ball', gray, x, fy, z, 1.14, 1.06, 1.04)
  for (const side of sides) {
    b.add('ball', 0xced5c3, x + side * 0.17, fy - 0.08, z + 0.44, 0.44, 0.32, 0.26)
    b.add('ball', ink, x + side * 0.26, fy + 0.112, z + 0.44, 0.107, awake ? 0.13 : 0.027, 0.09)
    b.add(
      'ball',
      gray,
      x + side * 0.58,
      y - 0.08,
      z - 0.4,
      0.94,
      0.25,
      0.42,
      0.1,
      0,
      side * (awake ? Math.sin(t * 9) * 0.8 : 0.15),
    )
  }
  b.add('ball', ink, x, fy + 0.019, z + 0.58, 0.19, 0.14, 0.12)
}
function dropZone(b: Shapes, g: Gate, t: number, item: Cargo | undefined, age: number) {
  const x = g.x,
    y = landingHeight(g),
    z = -g.s
  b.add('halo', orange, x, y, z, 2 * g.w, 2 * g.w, 9, -Math.PI / 2)
  for (let j = 0; j < 16; j++) {
    const a = (j * Math.PI) / 8
    const xx = x + Math.sin(a) * g.w,
      zz = z + Math.cos(a) * g.w
    b.add('ball', j % 2 ? white : lemon, xx, y, zz, 1.16, 0.49, 0.52, 0, a)
  }
  for (let j = -1; j <= 1; j++) {
    if (item === 'duck') duck(b, x + j * 2.1, y + 0.59, z - 1.5 + 0.45 * Math.sin(t + j), 1.16)
    if (item === 'fish') seal(b, x + j * 2.3, y + 0.45, z - 1, t + j, age < 1.4)
    if (item === 'socks') sock(b, x + j * 1.17, y + 0.49, z - 2, 1, party[j + 2], j * 0.42)
  }
  if (age >= 0 && item) parcel(b, item, point.set(x, y + 0.45, z + 1.3), t, 0.84)
}
function quadcopter(b: Shapes, x: number, y: number, z: number, t: number, age: number) {
  const down = age < 0 ? 0 : Math.min(1, age * 2.3)
  const glow = down > 0 ? orange : 0xff253a
  b.add('cube', white, x, y, z, 0.64, 0.33, 0.44, down * 1.48, 0, -down)
  b.add('ball', ink, x, y - 0.096, z + 0.149, 0.46, 0.42, 0.36)
  b.add('ball', 0x147ca6, x, y - 0.081, z + 0.295, 0.27, 0.27, 0.14)
  b.add('ball', 0xdcfbff, x + 0.042, y - 0.036, z + 0.359, 0.081, 0.081, 0.038)
  b.add('ball', glow, x, y + 0.173, z, 0.15)
  for (const dx of sides)
    for (const dz of sides) {
      const xx = x + dx * 0.58,
        zz = z + dz * 0.39,
        yy = y + 0.12 + dx * 0.4 * down
      b.beam(ink, x, y, z, xx, yy, zz, 0.092)
      b.add('pole', orange, xx, yy, zz, 0.16, 0.18, 0.16)
      b.add('cube', ink, xx, yy + 0.11, zz, 0.74, 0.039, 0.08, 0, t * 107 * (1 - down) + dx * dz, 0.05)
      b.add('halo', white, xx, yy + 0.11, zz, 0.76, 0.76, 0.34, Math.PI / 2)
      b.add('ball', dx > 0 ? 0xff263b : teal, xx, yy - 0.096, zz, 0.09)
    }
}
function drone(b: Shapes, g: Gate, t: number, game: Game, age: number) {
  if (age >= 0) {
    const dx = Math.sin(age * 8) * 0.45,
      dy = Math.max(-g.h + 0.51, 1.47 - 6 * age * age)
    quadcopter(b, g.x + g.w - 0.75 - dx, g.y + dy, -g.s + game.tricks.lastSide * chaseDepth, t, age)
    if (age < 0.78)
      confetti(b, point.set(g.x + g.w - 0.7, g.y + 1, -g.s + game.tricks.lastSide * chaseDepth), age)
    return
  }
  const { p, v } = game.bird
  forward.set(v.x, 0, v.z).normalize()
  right.set(-forward.z, 0, forward.x)
  const gap = tunnelDistance(g, p)
  const approach = ease(28, 6, gap)
  const d = 2.1 + 2.3 * ease(46, 140, gap) + 0.26 * Math.sin(3 * t)
  point
    .copy(p)
    .addScaledVector(forward, d)
    .addScaledVector(right, 2.51 + 0.35 * Math.cos(1.7 * t))
  point.y += 0.89 + Math.cos(t * 3.1) * 0.32
  const side = game.tricks.passage || Math.sign(p.z + g.s)
  if (approach > 0 && (game.tricks.passage || (p.z + g.s) * v.z < 0)) {
    point.x += (g.x + g.w - 0.75 - point.x) * approach
    point.y += (g.y + 1.47 - point.y) * approach
    point.z += (-g.s + side * chaseDepth - point.z) * approach
  }
  quadcopter(b, point.x, point.y, point.z, t, -1)
}

function seaLife(b: Shapes, g: Gate, t: number) {
  for (let i = -2; i <= 2; i++) {
    const z = -g.s + 10 + i * 8,
      x = g.x + 5 * i
    const u = (t * 0.38 + i * 1.75 + 10) % 1
    const y = 3.4 * Math.sin(u * Math.PI) - 0.85
    const pitch = Math.cos(u * Math.PI) * 0.66
    const xx = x + u * 14 - 7
    b.add('ball', 0x5183a0, xx, y, z, 3.28, 0.81, 0.84, 0, 0, pitch)
    b.add('ball', foam, xx, y - 0.15, z, 2.97, 0.57, 0.81, 0, 0, pitch)
    b.add('cone', navy, xx - 0.31, y + 0.42, z, 0.52, 0.74, 0.18, 0, 0, pitch + 0.35)
    b.add(
      'ball',
      0x5183a0,
      xx + Math.cos(pitch) * 1.53,
      y + Math.sin(pitch) * 1.53,
      z,
      0.82,
      0.21,
      0.34,
      0,
      0,
      pitch,
    )
    b.add(
      'ball',
      navy,
      xx - Math.cos(pitch) * 1.55,
      y - Math.sin(pitch) * 1.55,
      z,
      0.57,
      0.12,
      1.17,
      0,
      0,
      pitch,
    )
    for (let k = 0; k < 8; k++)
      b.add(
        'ball',
        white,
        xx + Math.sin(i + k),
        0.14 + Math.abs(Math.sin(k * 16 + t)) * ease(1.2, 0, y) * 1.7,
        z + Math.sin(k * 3) * 0.6,
        0.19,
      )
  }
}
function company(b: Shapes, g: Gate, t: number, z: number) {
  const { x, y } = target(g, t, centre)
  for (const sign of sides)
    for (let i = 0; i < 3; i++) {
      const dx = x + (6 + 2.3 * i) * sign,
        dy = y - 1 + i * 0.2 + Math.sin(t + i) * 0.23,
        dz = z + i * 2.7
      const tip = Math.cos(t * 6 + sign * 7 + i) * 0.41
      b.add('ball', white, dx, dy, dz, 0.25, 0.24, 0.76)
      b.add('ball', white, dx, dy + 0.11, dz - 0.26, 0.23)
      b.add('ball', orange, dx, dy + 0.099, dz - 0.44, 0.065, 0.052, 0.22)
      for (const j of sides) {
        b.beam(foam, dx, dy, dz, dx + j * 0.65, dy + 0.1 + tip * 0.68, dz, 0.082, 'cube', 0.22)
        b.beam(
          ink,
          dx + j * 0.65,
          dy + 0.1 + tip * 0.68,
          dz,
          dx + j * 0.97,
          dy + tip,
          dz + 0.051,
          0.064,
          'cube',
          0.14,
        )
      }
    }
}
function boat(b: Shapes, g: Gate, t: number, game: Game, age: number) {
  const r = game.tricks
  const side = age >= 0 ? r.lastSide : r.racing || Math.sign(game.bird.p.z + g.s) || 1
  const elapsed = age >= 0 ? game.time - r.lastRaceTime : r.racing ? game.time - r.raceTime : 0
  const { x, y, z } = speedboat(g, side, elapsed, point)
  b.add('ball', red, x, y - 0.4, z, 3.36, 2.02, 9.5)
  b.add('ball', white, x, y + 0.04, z, 3.42, 1.47, 9.48)
  b.add('ball', navy, x, y + 0.7, z, 2.41, 1.52, 4.58)
  b.add('ball', 0x7fe2f2, x, y + 0.79, z - 0.45 * side, 2.36, 1.34, 3.6)
  b.add('ball', white, x, y + 1.32, z, 2.21, 0.35, 3.5)
  b.add('pole', ink, x, y + 1.73, z + 1.1 * side, 0.08, 1.06, 0.08)
  b.add('cube', orange, x, y + 2, z + 1.62 * side, 0.08, 0.47, 1.02, 0, Math.sin(t * 6) * 0.13)
  for (const dx of sides) {
    for (let j = 0; j < 13; j++) {
      const u = j + ((t * 4) % 1)
      b.add('ball', foam, x + dx * (1.4 + 0.31 * u), 0.14, z + side * u, 0.78, 0.23, 2.1, 0, dx * side * 0.38)
    }
    b.add('pole', navy, g.x + dx * g.w, g.y, -g.s, 0.19, 2 * g.h, 0.19)
    for (let j = 0; j < 10; j++)
      for (let i = 0; i < 2; i++)
        b.add(
          'cube',
          (i + j) % 2 ? ink : white,
          g.x + dx * (g.w + 0.46 + i * 0.9),
          g.y + (j - 4.5) * 1.2,
          -g.s,
          0.92,
          1.21,
          0.155,
        )
  }
}
function picture(b: Shapes, g: Gate, t: number) {
  const { x, y, s, w, h } = g
  const wedding = s === 681 || s === 4320
  const accent = wedding
    ? pink
    : g.chapter === 12
      ? red
      : g.chapter === 10
        ? teal
        : g.chapter === 11
          ? orange
          : blue
  // The wedding has floral posts and heart balloons, the last portrait
  // gets two red cartons. The centre of the physical shot stays clear.
  if (wedding) {
    for (const dx of sides) {
      const xx = x + dx * (w + 0.38),
        yy = y + h + 0.66
      for (const j of sides)
        b.add('ball', pink, xx + j * 0.65, yy + 1.26, -s, 1.72, 3.07, 1.23, 0, 0, -j * 0.57)
      for (let j = 0; j < 11; j++) {
        const cy = y + ((j - 5) * h) / 5,
          cx = xx + 0.46 * Math.sin(j * 1.7)
        b.add('ball', 0x347248, cx, cy, -s + 0.31, 0.68, 1.94, 0.53, 0, 0, -0.52 * Math.cos(j * 1.7))
        for (let i = 0; i < 5; i++) {
          const a = i * 1.257 + j
          b.add(
            'ball',
            j % 2 ? white : 0xffb2d9,
            cx + 0.34 * Math.sin(a),
            cy + 0.34 * Math.cos(a),
            -s + 0.59,
            0.49,
          )
        }
        b.add('ball', lemon, cx, cy, -s + 0.69, 0.39)
      }
      b.add('halo', lemon, x + dx * 2.94, y + h + 0.61, -s + 0.25, 2.17, 2.17, 2, 0, dx * 0.2)
    }
  }
  if (g.chapter === 12)
    for (const dx of sides) {
      const xx = x + dx * (w + 0.41),
        yy = y + h + 0.88
      b.add('cube', red, xx, yy, -s, 2.37, 2.26, 1.44)
      b.add('cube', lemon, xx, yy, -s + 0.72, 1.8, 0.43, 0.09)
      for (let j = -2; j <= 2; j++)
        b.add(
          'cube',
          lemon,
          xx + j * 0.48,
          yy + 1.24,
          -s,
          0.37,
          1.93 + Math.sin(j + 1) * 0.57,
          0.43,
          0,
          0,
          -j * 0.17,
        )
    }
  // Suspended studio lights on the border of a striped picture frame.
  for (const side of sides) {
    const xx = x + side * (w + 0.34)
    b.add('cube', white, xx, y, -s, 0.66, h * 2 + 1.2, 0.26)
    b.add('cube', white, x, y + side * (h + 0.31), -s, w * 2, 0.63, 0.26)
    for (let j = 0; j < 12; j++) {
      b.add('cube', j % 2 ? accent : lemon, xx, y + ((j - 5.5) * h) / 6, -s + 0.146, 0.54, h / 6 - 0.03, 0.06)
      b.add('ball', lemon, x + (w * (j - 5.5)) / 6, y + side * (h + 0.31), -s + 0.17, 0.32)
    }
    if (!wedding && g.chapter !== 12) b.add('ball', accent, xx, y + h + 1.57, -s, 1.8, 2.14, 1.83)
    ribbon(b, xx, y - h - 0.5, -s, t, accent, 4)
  }
  b.add('cube', ink, x, y + h + 0.55, -s, 4.2, 2.39, 1.63)
  b.add('cube', white, x, y + h + 1.92, -s, 1.7, 0.4, 1.17)
  b.add('ball', teal, x, y + h + 0.59, -s + 0.79, 1.85, 1.85, 0.68)
  b.add('ball', navy, x, y + h + 0.59, -s + 1, 1.46, 1.46, 0.58)
  b.add('ball', white, x - 0.24, y + h + 0.91, -s + 1.24, 0.38)
  b.add('ball', red, x + 1.48, y + h + 1.18, -s + 0.81, 0.36)
}
function slipstream(b: Shapes, g: Gate, t: number) {
  for (let i = 0; i < 14; i++) {
    const x = g.x + Math.sin(i * 2.47) * g.w * 0.78,
      y = g.y - 20 + ((i * 3 + t * 4) % 45),
      z = -g.s + (i % 7) * 9
    for (const side of sides) b.beam(0x5cffe5, x, y, z, x + side * 1.58, y - 1.44, z, 0.2, 'cube')
  }
}

function snooze(b: Shapes, g: Gate, t: number, awake: boolean) {
  const hikers = g.chapter === 10
  for (const side of sides) {
    const { x, y, z } = sleeper(g, side, point)
    if (hikers) {
      // Two canvas tents, with a traveller poking out of the door.
      for (const n of sides)
        b.add(
          'cube',
          n > 0 ? orange : lemon,
          x + n * 0.78,
          y + 0.85,
          z - 0.66,
          2.4,
          0.112,
          3.35,
          0,
          0,
          -n * 0.84,
        )
      b.add('cone', navy, x, y + 0.78, z + 0.49, 3.06, 1.83, 1.03)
      b.add('ball', teal, x, y + 0.33, z + 0.91, 1.51, 0.77, 1.64)
      b.add('ball', white, x, y + 0.51, z + 1.54, 0.96, 0.54, 0.58)
      const head = y + (awake ? 1.39 : 0.85)
      b.add('ball', 0xc87746, x, head, z + 1.37, 0.74, 0.73, 0.75)
      b.add('ball', red, x, head + 0.24, z + 1.34, 0.87, 0.58, 0.86)
      b.add('ball', white, x + 0.16, head + 0.55, z + 1.3, 0.28)
      for (const n of sides)
        b.add('ball', ink, x + 0.143 * n, head, z + 1.72, 0.09, awake ? 0.138 : 0.021, 0.07)
    } else seal(b, x, y + 1.27, z, t, awake)
    if (awake) {
      b.add('ball', red, x, y + 2.51, z, 0.26)
      b.add('cube', red, x, y + 3.24, z, 0.26, 0.94, 0.22, 0, 0, -0.14)
    } else
      for (let j = 0; j < 3; j++) {
        const u = (t * 0.45 + 0.33 * j) % 1,
          dx = x + 1.53 * u,
          dy = y + (hikers ? 1.78 : 2.5) + 2.05 * u,
          d = 0.195 + 0.15 * u
        b.beam(white, dx - d, dy + d, z, dx + d, dy + d, z, 0.087)
        b.beam(white, dx - d, dy - d, z, dx + d, dy + d, z, 0.087)
        b.beam(white, dx - d, dy - d, z, dx + d, dy - d, z, 0.087)
      }
  }
}
const permanent = course.filter((g) => g.kind === 'cat' || g.kind === 'quiet')
export function tricks(b: Shapes, p: V, t: number, game: Game) {
  const { index, tricks: r } = game
  const since = game.time - r.clearedAt
  for (const g of permanent) {
    if (Math.abs(-p.z - g.s) > 260) continue
    if (g.kind === 'cat') tabby(b, g, t, course[index - 1] === g ? since : -1, r.drop.land)
    else snooze(b, g, t, game.time - r.disturbedAt < 2.3)
  }
  for (let i = Math.max(0, index - 1); i < Math.min(course.length, index + 3); i++) {
    const g = course[i]
    const { kind: k, s, x, y } = g
    const active = index === i
    if (Math.abs(-p.z - s) > 260 && !(active && k === 'drone')) continue
    const age = i === index - 1 ? since : -1
    if (age > 3) continue
    if (k === 'kite') kite(b, g, t)
    if (k === 'pop') {
      partyWall(b, g, t, age)
      if (age >= 0 && age < 1.31) confetti(b, r.clearedPoint, age)
    }

    if (k === 'deliver') dropZone(b, g, t, age >= 0 ? r.lastCargo : r.cargo, age)
    if (k === 'drone' && i <= index && game.phase === 'flying') drone(b, g, t, game, age)
    if (k === 'photo') picture(b, g, t)
    if ((cargoKind(k) || k === 'bell') && age < 0) pickup(b, g, t)
    if (k === 'skim') seaLife(b, g, t)
    if (k === 'flock') company(b, g, t, -s + clamp(s + p.z - 9, -6, 41))
    if (k === 'sprint' && i <= index) boat(b, g, t, game, age)
    if (k === 'lift') slipstream(b, g, t)
    if ((k === 'skim' || k === 'quiet' || k === 'flock') && active) {
      for (let j = 0; j < 6; j++)
        for (const sign of sides) {
          const z = -s + j * 7 * (game.bird.v.z < 0 ? 1 : -1)
          const xx = x + sign * g.w
          b.beam(lemon, xx, y - 1.7, z, xx, y + 1.7, z, 0.23)
          b.add('ball', white, xx, y + 1.7, z, 0.43)
        }
    }
  }
  if (r.drop.flying) {
    r.drop.at(r.drop.elapsed, point)
    if (r.cargo) parcel(b, r.cargo, point, t, 0.42)
    else {
      for (let i = 0; i < 4; i++)
        b.add('ball', white, point.x + 0.046 * Math.sin(i), point.y + 0.114 * i, point.z, 0.24 - i * 0.042)
    }
  } else if (r.cargo) {
    game.bird.place(point.set(0, -0.16, 0.23))
    parcel(b, r.cargo, point, t, 0.18)
  }
}
