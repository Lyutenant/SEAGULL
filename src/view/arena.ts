import { V, clamp, ease } from '../sim/common'
import { course } from '../sim/course'
import type { Pose } from '../sim/flight'
import type { Game } from '../sim/game'
import { loadNeeded } from '../sim/stunts'
import { gooseDistance } from '../sim/tricks'
import { colors, type Shapes } from './shape'

const { ink, lemon, orange, white, red, navy } = colors
const violet = 0x7237da,
  mint = 0x32ffe4,
  gold = 0xffce26
const pos = new V(),
  tip = new V()
export const gooseHeight = (elapsed: number) => 17 + Math.min(12, 0.38 * elapsed)
const race = course.find((g) => g.kind === 'race')!
const crown = course.find((g) => g.kind === 'crown')!
const sides = [-1, 1]

function goose(b: Shapes, x: number, y: number, z: number, t: number, i: number) {
  const beat = Math.sin(t * 10 + i * 4)
  const band = [red, lemon, violet, mint, orange][i]
  b.add('ball', 0x907563, x, y, z, 0.55, 0.52, 1.43)
  b.add('ball', white, x, y - 0.115, z, 0.52, 0.37, 1.33)
  b.beam(ink, x, y, z - 0.46, x, y + 0.47, z - 1.3, 0.17)
  b.beam(band, x, y + 0.24, z - 0.87, x, y + 0.33, z - 1, 0.21)
  b.add('ball', ink, x, y + 0.51, z - 1.37, 0.32, 0.36, 0.43)
  b.add('ball', orange, x, y + 0.47, z - 1.64, 0.19, 0.1, 0.3)
  for (const d of sides) {
    b.add('ball', white, x + d * 0.14, y + 0.47, z - 1.34, 0.064, 0.15, 0.19)
    b.add('ball', lemon, x + d * 0.13, y + 0.58, z - 1.48, 0.054)
    b.beam(0x886a55, x + d * 0.15, y + 0.1, z, x + d * 0.96, y + 0.23 + beat * 0.48, z, 0.13, 'cube', 0.47)
    for (let j = 0; j < 6; j++)
      b.beam(
        j === 0 ? band : ink,
        x + d * 0.92,
        y + 0.23 + beat * 0.48,
        z - 0.2 + 0.07 * j,
        x + d * (1.72 - 0.064 * j),
        y + 0.16 + beat * 0.97,
        z - 0.1 + 0.112 * j,
        0.068,
        'cube',
        0.132,
      )
    b.add('ball', orange, x + d * 0.12, y - 0.15, z + 0.57, 0.11, 0.066, 0.22)
  }
}

export function arena(b: Shapes, p: V, t: number, g: Game) {
  const s = -p.z
  if (s < crown.start! - 360 || s > race.s + 280) return
  const { x, w } = race
  const start = race.start!
  const elapsed =
    g.tricks.racing || g.goal?.kind === 'order' || g.goal?.kind === 'dessert' ? g.time - g.tricks.raceTime : 0
  for (let i = 0; i < 5; i++) {
    const z = -start - gooseDistance(elapsed, i)
    goose(b, x + 3 - i * 3.2, gooseHeight(elapsed) + 0.32 * Math.sin(3 * t + i), z, t, i)
  }
  // Floating bleachers, spectators and illuminated rails alongside the course.
  for (const d of sides) {
    const edge = x + d * (w + 1)
    for (let at = crown.start!; at < race.s; at += 20) {
      if (Math.abs(at - s) > 300) continue
      const line = at < start ? gold : mint
      b.add('cube', violet, edge, 10, -at, 1.8, 2.4, 20.1)
      b.add('cube', line, edge, 11.4, -at, 1.9, 0.52, 20.1)
      b.add('pole', navy, edge, 5, -at, 0.9, 10, 0.9)
      for (let row = 0; row < 3; row++) {
        b.add('cube', row % 2 ? violet : navy, edge + d * (4 + row * 3), 12 + row * 2, -at, 4, 3, 20)
        for (let k = 0; k < 8; k++) {
          const xx = edge + d * (3.8 + row * 3),
            z = -at - 8.6 + k * 2.45
          const h = 13.9 + row * 2 + 0.46 * Math.sin(7 * t + row + at + k)
          b.add('spectator', k % 2 ? white : lemon, xx, h, z, 1.6, 1.8, 1.7)
          b.add('spectator', orange, xx - d * 0.78, h, z, 0.88, 0.39, 0.63)
          b.add('spectator', ink, xx - d * 0.63, h + 0.33, z + 0.34, 0.19)
        }
      }
    }
    for (const at of [crown.start!, start, race.s]) {
      const c = at === start ? violet : gold
      b.add('pole', c, edge, 25, -at, 2, 50, 2)
      for (let i = 0; i < 10; i++)
        for (let j = 0; j < 3; j++)
          b.add(
            'cube',
            (i + j) % 2 ? white : at === race.s ? ink : c,
            edge + d * (2 + j * 3),
            12 + i * 3,
            -at,
            3.05,
            3.05,
            0.54,
          )
      b.add('ball', c, edge, 50, -at, 5)
    }
  }
  if (g.goal?.kind === 'crown') {
    for (let i = 0; i < 6; i++) {
      const lit = g.tricks.progress > i
      const xx = x + (i - 2.5) * 7
      b.add('halo', lit ? gold : violet, xx, 42, -start, 6, 6, 9)
      b.add('ball', lit ? lemon : navy, xx, 42, -start, 4)
    }
  }
}

// The two spare cylinders empty in order. Venting peels one away, so
// the release prompt has a visible consequence even with the sound off.
function spare(b: Shapes, pose: Pose, g: Game, t: number, d: number) {
  const r = g.tricks
  const i = d < 0 ? 0 : 1
  const filling = g.goal.kind === 'charge'
  const age = g.time - r.detachedAt
  const spent = !filling && r.stage > i
  if (spent && (age > 0.92 || i !== r.stage - 1)) return
  const u = spent ? age : 0
  const hiss = r.hot && r.stage === i
  const x = d * (0.263 + u * 1.04 + (hiss ? 0.012 * Math.sin(t * 50) : 0))
  const y = 0.085 - u * u * 1.67
  pose.place(pos.set(x, y, 0.039 + u * 0.85))
  const a = pos.x,
    h = pos.y,
    z = pos.z
  const spin = d * u * 6.3
  const color = i ? 0x37a6ce : lemon
  b.add('pole', color, a, h, z, 0.146, 0.3, 0.146, 0, 0, spin)
  for (const j of sides) {
    const dx = -Math.sin(spin) * j,
      dy = Math.cos(spin) * j
    b.add('ball', navy, a + dx * 0.144, h + dy * 0.144, z, 0.149, 0.091, 0.149, 0, 0, spin)
    b.add('pole', white, a + dx * 0.113, h + dy * 0.113, z, 0.151, 0.022, 0.151, 0, 0, spin)
  }
  const charge = filling ? clamp((r.progress / loadNeeded) * 2 - i) : 1
  for (let j = 0; j < 4; j++) {
    const dist = j * 0.052 - 0.077
    b.add(
      'pole',
      hiss ? red : charge >= (j + 1) / 4 ? mint : ink,
      a - Math.sin(spin) * dist,
      h + Math.cos(spin) * dist,
      z,
      0.152,
      0.022,
      0.152,
      0,
      0,
      spin,
    )
  }
  if (hiss)
    for (let j = 0; j < 9; j++) {
      const f = (t * 3 + j * 0.11) % 1
      b.add(
        'spark',
        white,
        a + d * f * 0.24,
        h - 0.17 - f * 0.35,
        z + f * 0.13 * Math.sin(j),
        0.025 + f * 0.05,
      )
    }
}

function kettle(b: Shapes, pose: Pose, g: Game, t: number) {
  // Sit aft of the jets where the spout, loop and lid are visible from above.
  pose.place(pos.set(0, 0.22, 0.235))
  const { x, y, z } = pos
  const steel = 0x77b4cf,
    rim = 0xdaf5ff
  b.add('ball', steel, x, y, z, 0.35, 0.28, 0.34)
  b.add('pole', navy, x, y - 0.09, z, 0.296, 0.044, 0.285)
  b.add('halo', rim, x, y + 0.09, z, 0.235, 0.235, 0.35, Math.PI / 2)
  b.add('pole', ink, x, y + 0.087, z, 0.219, 0.008, 0.219)
  b.beam(steel, x - 0.14, y, z, x - 0.263, y + 0.06, z + 0.016, 0.084)
  b.beam(steel, x - 0.255, y + 0.049, z + 0.015, x - 0.32, y + 0.159, z + 0.031, 0.069)
  b.add('pole', navy, x - 0.32, y + 0.162, z + 0.03, 0.081, 0.024, 0.081, 0, 0, 0.49)
  b.add('halo', ink, x + 0.162, y + 0.025, z, 0.176, 0.251, 0.44, Math.PI * 0.47, 0.2, 0.22)
  const popped = g.tricks.stage > 0
  const u = popped ? g.time - g.tricks.lidAt : 0
  if (u < 1.04) {
    const xx = x + u * 0.95,
      yy = y + 0.115 + u * (1.47 - u * 0.9),
      zz = z + u * 0.29
    b.add('cap', rim, xx, yy, zz, 0.247, 0.114, 0.247, 0, 0, u * 9)
    b.add('ball', red, xx - Math.sin(u * 9) * 0.073, yy + Math.cos(u * 9) * 0.073, zz, 0.079, 0.06, 0.079)
  }
  if (popped || g.bird.v.y < -35)
    for (let j = 0; j < 13; j++) {
      const a = (t * 2.4 + j * 0.316) % 1
      const origin = popped ? x : x - 0.32
      const width = (0.021 + 0.063 * a) * (popped ? 1 : 0.51)
      b.add(
        'spark',
        j % 2 ? white : rim,
        origin + 0.057 * a * Math.cos(3 * j) - a * 0.14,
        y + 0.15 + a * 0.34,
        z + a * 0.34 + 0.052 * a * Math.sin(j),
        width,
        width * 1.15,
        width,
      )
    }
}

export function equipment(b: Shapes, pose: Pose, t: number, g: Game) {
  const k = g.goal?.kind,
    p = pose.p
  if (k === 'race' || k === 'bow') {
    // The crest follows the head. The gold trail grows with actual boost.
    const boost = -g.bird.jet.z / 9
    pose.place(pos.set(0, 0.206, -0.2))
    b.add('pole', gold, pos.x, pos.y, pos.z, 0.21, 0.064, 0.21)
    for (let i = 0; i < 7; i++) {
      const a = (2 * Math.PI * i) / 7
      const xx = pos.x + 0.087 * Math.cos(a),
        zz = pos.z + 0.087 * Math.sin(a)
      b.add('cone', lemon, xx, pos.y + 0.056, zz, 0.083, 0.112, 0.083)
      b.add('ball', white, xx, pos.y + 0.112, zz, 0.025)
    }
    for (let i = 0; i < 47; i++) {
      const a = i * 2.4 + t * 2
      const u = (t * 1.95 + i * 0.337) % 1
      const r = (0.28 + 0.52 * Math.abs(Math.cos(a))) * (1 - 0.25 * u)
      pose.place(pos.set(Math.cos(a) * r, Math.sin(a) * r, 0.06 + u * (0.4 + boost * 1.2)))
      b.add('spark', i % 3 ? gold : white, pos.x, pos.y, pos.z, 0.023, 0.024, 0.04 + boost * 0.16)
    }
    return
  }
  if (k !== 'rocket' && k !== 'dive' && k !== 'charge') return
  const jet = g.phase === 'flying' ? g.bird.jet.y : 0,
    power = clamp(Math.abs(jet) / 36)
  for (const d of sides) {
    if (k !== 'dive') spare(b, pose, g, t, d)
    // Red fire extinguishers with brass valves and twin reversible nozzles.
    const tank = (h: number) => pose.place(pos.set(d * 0.098, h, 0.055))
    tank(0.14)
    b.add('pole', red, pos.x, pos.y, pos.z, 0.145, 0.29, 0.145)
    for (const end of sides) {
      tank(0.14 + end * 0.137)
      b.add('pole', navy, pos.x, pos.y, pos.z, 0.16, 0.047, 0.16)
      tank(0.14 + end * 0.177)
      b.add('taper', lemon, pos.x, pos.y, pos.z, 0.113, 0.073, 0.113, end > 0 ? Math.PI : 0)
    }
    tank(0.14)
    b.add('pole', white, pos.x, pos.y, pos.z, 0.149, 0.057, 0.149)
    if (power > 0) {
      const sign = Math.sign(jet)
      tank(0.14 - sign * 0.2)
      for (let j = 0; j < 14; j++) {
        const u = j / 14
        const size = (1 - u) * 0.113 + 0.028
        b.add(
          'spark',
          u < 0.24 ? white : u < 0.6 ? gold : orange,
          pos.x + u * 0.026 * Math.sin(j + 32 * t),
          pos.y - sign * u * power * (1.05 + 0.12 * Math.sin(t * 29)),
          pos.z + u * 0.25,
          size,
          0.17,
          size,
        )
      }
    }
  }
  if (k === 'dive') kettle(b, pose, g, t)
  if (p.y < 90) return
  // Drifting cloud banks and weather balloons give the climb parallax.
  for (let i = 0; i < 86; i++) {
    const y = 95 + i * 13
    if (Math.abs(p.y - y) > 330) continue
    const x = -110 + Math.sin(i * 6.72) * (90 + 38 * Math.cos(i))
    const z = -5310 + Math.cos(i * 0.7) * 296
    if (i % 8 === 0) {
      b.add('ball', i % 16 ? red : orange, x, y, z, 16, 19, 16)
      b.add('ball', white, x, y, z, 16.3, 6, 16.3)
      b.beam(ink, x, y - 9, z, x, y - 16, z, 0.09)
      b.add('cube', lemon, x, y - 16, z, 2.4, 2.1, 2.4)
    } else {
      const fade = ease(6, 63, Math.hypot(x - p.x, z - p.z))
      for (let j = 0; j < 6; j++) {
        const r = fade * (8 + Math.sin(j + i) * 3)
        if (r > 0.2)
          b.add(
            'ball',
            i % 2 ? white : 0xdaedff,
            x + 9 * Math.sin(j) + 2 * Math.sin(t * 0.2 + i),
            y + Math.cos(j) * 2,
            z + j * 4,
            r * 2.4,
            r,
            r * 2,
          )
      }
    }
  }
  for (let i = 0; i < 50; i++) {
    const a = 2.4 * i,
      r = 2 + (i % 7)
    const y = p.y + ((i * 7.82 - (p.y % 55) + 82.5) % 55) - 27.5
    pos.set(p.x + Math.cos(a) * r, y, p.z - 8 + Math.sin(a) * r)
    tip.copy(pos)
    tip.y += power * 1.6
    if (power > 0) b.beam(white, pos.x, pos.y, pos.z, tip.x, tip.y, tip.z, 0.026)
  }
}
