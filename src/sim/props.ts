import { V, random } from './common'
import { shore, ground, lightS, lightX } from './coast'
import { course, isDrop, landingHeight } from './course'
import { chaseDepth, sleeper } from './tricks'

export type Kind =
  | 'tower'
  | 'palm'
  | 'rock'
  | 'umbrella'
  | 'walker'
  | 'boat'
  | 'mast'
  | 'deck'
  | 'post'
  | 'awning'
  | 'hotel'
  | 'house'
  | 'beacon'
  | 'ferris'
  | 'truss'
  | 'buoy'
  | 'arch'
  | 'flag'
  | 'cable'
  | 'stack'
  | 'table'
  | 'pine'
  | 'ferry'
  | 'rope'
  | 'sail'
  | 'dome'
  | 'net'
  | 'raft'
  | 'cat'
  | 'seal'
  | 'tent'
export type Prop = { k: Kind; x: number; y: number; s: number; w: number; h: number; l: number; n: number }
export const block = 100
const cache = new Map<number, Prop[]>()
export function objects(id: number) {
  const cached = cache.get(id)
  if (cached) return cached
  const rand = random(id * 938233 + 2904),
    list: Prop[] = []
  function add(k: Kind, x: number, base: number, s: number, w: number, h: number, l = w, n = rand()) {
    list.push({ k, x, y: base + h * 0.5, s, w, h, l, n })
  }
  function at(k: Kind, d: number, s: number, w: number, h: number, l = w, n = rand()) {
    const x = shore(s) + d
    add(k, x, ground(x, s, d), s, w, h, l, n)
  }
  const start = id * block
  if (start < 7200 || start >= 12600) {
    const crowded = start < 800 || start > 15400
    for (let i = 0; i < (crowded ? 15 : 6); i++) {
      const s = start + rand() * 100
      if (s < 26 || Math.abs(s - 1410) < 44 || Math.abs(s - 234) < 12) continue
      let d = 9 + rand() * 44
      if (s > 372 && s < 540 && d < 42) d = 44 + rand() * 9
      at('umbrella', d, s, 2.7, 2.23)
      at('walker', d - 2, s + 2, 0.48, 1.77)
    }
    for (let i = 0; i < 9; i++) {
      const s = start + rand() * 100,
        d = 48 + rand() * 18
      if (s > 22 && Math.abs(s - 1410) > 40) at('palm', d, s, 0.59, 5.7 + rand() * 7)
    }
    for (let row = 0; row < 3; row++)
      for (let j = 0; j < 5; j++) {
        const s = start + 10 + row * 4 + j * 20
        if (s < 40) continue
        at('house', 76 + row * 26 + rand() * 4, s, 11 + rand() * 8, 5 + rand() * 13, 10 + rand() * 8)
        if ((row === 0 && (j === 1 || j === 4)) || (row === 1 && j === 3)) list.pop()
      }
    if (start >= 4200 && start < 5550)
      for (let j = 0; j < 2; j++) at('hotel', 34, start + j * 50 + 23, 31, 42 + rand() * 24, 41)
  } else
    for (let i = 0; i < 34; i++) {
      const s = start + rand() * 100
      at('pine', 31 + rand() * 110, s, 0.68, 6 + rand() * 11)
      if (s > 10500 && s < 12200) at('pine', -135 - rand() * 70, s, 0.68, 7 + rand() * 11)
    }
  for (let j = 0; j < 5; j++) {
    const s = start + rand() * 100
    const tall = (s > 7000 && s < 10100) || s < 90
    add(
      'stack',
      shore(s) - (tall ? 108 : 145) - rand() * 218,
      -4,
      s,
      9 + rand() * 39,
      (tall ? 26 : 9) * (0.4 + rand()),
      11 + rand() * 30,
    )
    if ((!tall && (j > 0 || id % 3 === 0)) || (tall && j > 2)) list.pop()
    if (s < 6900 || s > 12700) at('rock', -rand() * 11, s, 1 + rand() * 4, 1 + rand() * 3)
  }
  if (start < 10000 || start > 12700) {
    const s = start + rand() * 100
    if (Math.abs(s - 6420) > 70 && Math.abs(s - 16650) > 200 && Math.abs(s - 414) > 120) {
      add('boat', shore(s) - 96 - rand() * 350, 0, s, 4, 2.1, 12)
    }
  }
  if (id >= 103 && id <= 124) {
    for (let j = 0; j < 32; j++) {
      const s = start + rand() * 100,
        d = (j % 2 === 0 ? -1 : 1) * rand() * 17 + (j % 2 === 0 ? -104 : 2)
      if (ground(shore(s) + d, s) > 3) at('pine', d, s, 0.53, 5 + rand() * 11)
    }
  }
  // Long reaches use visible wayfinding landmarks instead of loading gates.
  if ([7, 9, 18, 33, 35, 39, 54, 71, 129, 133, 137, 142, 147, 151, 155, 160].includes(id)) {
    const s = start + 58
    const x = s < 12000 ? shore(s) - 101 : s < 14100 ? -45 - (s - 12450) * 0.392 : -686 + (s - 14100) * 0.246
    for (const side of [-1, 1]) {
      const xx = x + side * 73
      add('boat', xx, 0, s, 5, 2.2, 14, 0.043)
      add('sail', xx, 1.1, s, 1, 16, 9, 0.043)
    }
    if (id === 35 || id === 133 || id === 147) add('ferry', x - 143, 0, s + 14, 19, 14.2, 68)
  }
  if (id >= 8 && id <= 10) {
    for (let i = 0; i < 10; i++) at('house', 37, start + i * 10, 6, 3.2, 6)
  }
  if (id === 32 || id === 40) {
    const s = start + 62,
      x = shore(s) + 53
    add('post', x, 1.2, s, 16, 32, 16, 0.23)
    add('dome', x, 33, s, 17, 12)
  }
  if (id === 64) {
    for (const x of [-468, 256]) add('stack', x, -4, 6420, 102, 69, 128)
  }
  if ([106, 110, 115, 120].includes(id)) {
    at('flag', -112, start + 46, 0.27, 19)
    at('flag', 7, start + 46, 0.27, 19)
  }
  if (id === 111) {
    const s = 11148,
      x = shore(s) - 48
    add('deck', x, 20, s, 281, 2.8, 9)
    for (let j = -4; j <= 4; j++) add('post', x + 32 * j, -1, s, 5, 21, 8, 0.26)
  }
  if (id === 166) {
    for (let i = 0; i < 4; i++) add('rope', -84, 10.65 - i * 0.61, 16606 + i * 17, 19, 1.14, 0.18, 0.12)
    for (let i = 0; i < 8; i++) add('post', -103, -1, 16572 + i * 18, 1.33, 5.44)
  }
  if (id === 0) {
    add('flag', 4, ground(4, -1), -1, 0.07, 3.3)
    for (let j = 0; j < 19; j++) {
      const x = 8 + rand() * 18,
        s = rand() * 27 - 5
      add('rock', x, Math.max(-1, ground(x, s) - 6), s, 7 + rand() * 7, 9 + rand() * 13)
    }
  }
  if (id === 1) at('flag', 15, 102, 0.12, 6)
  if (id === 2)
    for (const side of [-1, 1]) add('tower', -19 + side * 12, 1.22, 234, 4.65, 10.6, 5, side < 0 ? 0.1 : 0.8)
  if (id === 4) at('flag', 24, 421, 0.12, 4.2)
  if (id === 14) {
    add('deck', -89, 5, 1410, 198, 1.4, 46)
    for (let i = -182; i < 6; i += 11) for (const ds of [-20, 20]) add('post', i, -1, 1410 + ds, 0.66, 6)
    add('ferris', -132, 6, 1410, 48, 50, 6)
    for (let j = 0; j < 19; j++) add('truss', -99 + 5 * j, 6, 1416, 5, 7 + Math.sin(j * 0.55) * 3.8, 8)
    for (let j = 0; j < 6; j++) add('house', -177 + j * 24, 6.4, 1396, 14, 5, 10)
  }
  if (id === 22 || id === 27) {
    for (const side of [-1, 1])
      add(
        'buoy',
        (id === 22 ? -12 : -33) + side * 25,
        0,
        id === 22 ? 2210 : 2710,
        2,
        4,
        2,
        side < 0 ? 0.1 : 0.8,
      )
  }
  // Two motor launches work the buoy line and the fairway between the moorings.
  if (id === 22) add('boat', -4, 0, 2252, 3.5, 1.68, 9, 0.71)
  if (id === 24) add('boat', 20, 0, 2471, 4, 1.89, 11, 0.86)
  if (id >= 23 && id <= 25)
    for (let i = 0; i < 8; i++) {
      const s = start + i * 12
      const aisle = 24 - 0.0025 * (s - 2480) ** 2
      for (const side of [-1, 1]) {
        const x = aisle + side * (15 + rand() * 9)
        add('boat', x, 0, s, 4, 2, 10, 0.04)
        add('mast', x, 1, s, 0.22, 15 + rand() * 9, 0.22, 0.04)
      }
    }
  if (id === 64) {
    add('deck', -100, 61, 6420, 730, 5, 22)
    for (const x of [-248, 16]) {
      for (const side of [-1, 1]) {
        add('post', x, -2, 6420 + side * 10, 9, 125, 6, 0.01)
        add('post', x, -2, 6420 + side * 10, 16, 12, 10, 0.7)
      }
      for (const y of [45, 82, 108]) add('post', x, y, 6420, 7, 5, 24, 0.01)
    }
    for (let j = -37; j <= 37; j++)
      for (const side of [-1, 1]) {
        const x = -116 + j * 9
        const h = 9 + 44 * Math.pow(Math.min(1, Math.abs(132 - Math.abs(Math.abs(x + 116) - 132)) / 132), 2)
        add('cable', x, 66, 6420 + side * 10, 0.32, h, 0.32)
      }
  }
  if (id === 97) {
    const x = shore(9760) - 34
    add('arch', x, 26, 9760, 58, 12, 20)
    for (const side of [-1, 1]) add('stack', x + side * 23, -4, 9760, 18, 36, 25)
  }
  if (id === 141) add('beacon', lightX, 15, lightS, 12, 46, 12)
  if (id === 166) {
    add('deck', -54, 2.25, 16632, 101, 0.85, 142)
    for (const x of [-94, -74]) {
      add('awning', x, 7, 16645, 7, 1.4, 92)
      for (let j = 0; j < 10; j++) {
        const s = 16603 + j * 10
        add('post', x, 3.1, s, 0.24, 4.1)
        add('table', x + (x === -94 ? 2 : -2), 3.1, s + 4, 2.6, 1.1)
        add('walker', x, 3.1, s + 2, 0.5, 1.76)
      }
    }
    for (const x of [-92, -76]) add('flag', x, 3.1, 16585, 0.2, 12)
    add('awning', -84, 12.8, 16585, 16, 1.1, 5)
    add('house', -40, 3.1, 16652, 36, 14, 65)
  }
  if (id === 167) for (const x of [-101, -67]) add('flag', x, 0, 16755, 0.25, 18)
  // Remove incidental deck chairs and bathers under the cat's towel.
  // Leave the cell's random sequence untouched.
  if (id === 3) {
    for (let i = list.length - 1; i >= 0; i--) {
      const o = list[i]
      if ((o.k === 'walker' || o.k === 'umbrella') && Math.hypot(o.x + 10, o.s - 316) < 8) list.splice(i, 1)
    }
  }
  for (const g of course) {
    if (Math.floor(g.s / block) !== id) continue
    const { x, y, s, w, h } = g
    if (g.kind === 'drone') {
      const base = Math.max(0, ground(x, s))
      for (const side of [-1, 1]) {
        const xx = x + side * (w + 0.18)
        add('net', xx, y - h, s, 0.36, 2 * h, 2 * chaseDepth)
        for (const dz of [-chaseDepth, chaseDepth])
          add('post', xx, base, s + dz, 0.35, y + h - base, 0.35, 0.01)
        add('net', x, y + side * (h + 0.18) - 0.18, s, w * 2 + 0.72, 0.36, 2 * chaseDepth)
      }
    } else if (g.kind === 'quiet') {
      for (const side of [-1, 1]) {
        const pos = sleeper(g, side, new V())
        if (g.chapter === 10) add('tent', pos.x, pos.y, -pos.z + 0.6, 2.7, 1.65, 3.1)
        else {
          add('rock', pos.x, pos.y - 0.62, -pos.z, 6.4, 1.65, 6.2, 0.3)
          add('seal', pos.x, pos.y + 1, -pos.z + 0.55, 1.44, 1.13, 2.3)
        }
      }
    } else if (isDrop(g)) {
      const top = landingHeight(g)
      const cat = g.kind === 'cat'
      add('raft', x, top - (cat ? 1.35 : 0.85), s, g.w * 2, cat ? 0.54 : 0.66)
      if (cat) add('cat', x, top - 0.81, s, 1.65, 0.95, 1.3)
    }
  }
  cache.set(id, list)
  return list
}
export function location(o: Prop, t: number, out: V) {
  out.set(o.x, o.y, -o.s)
  if (o.k === 'walker') out.z += Math.sin(o.n * 31 + t * 0.6) * 1.62
  if (o.k === 'boat' || o.k === 'mast' || o.k === 'buoy' || o.k === 'sail' || o.k === 'ferry') {
    out.y += Math.sin(o.s + t * 2) * 0.16
    out.x += Math.sin(o.s + t * 0.61) * 0.23
    if (o.k === 'ferry' || (o.k === 'boat' && o.n > 0.05)) out.z += Math.sin(o.n * 32 + t * 0.084) * 31
  }
  return out
}

// Relative box centers and dimensions. Use multiple shapes for raised decks,
// awnings and crowns so a low pass does not hit an invisible full-height box.
export type Solid = [x: number, y: number, z: number, w: number, h: number, l: number]
const proxyCache = new WeakMap<Prop, Solid[]>()
export function solids(o: Prop): Solid[] {
  const cached = proxyCache.get(o)
  if (cached) return cached
  const { k, w, h, l } = o
  const boxes: Solid[] = []
  const add = (x: number, y: number, z: number, w: number, h: number, l: number) =>
    boxes.push([x, y, z, w, h, l])
  if (k === 'tower') {
    add(0, 0.05, 0, 5.3, 0.58, 5.45)
    add(0, 1.95, -0.43, 4.35, 3.1, 3.74)
    add(0, 3.7, 0, 5.5, 0.5, 5.46)
    add(0, 5.15, 0, 0.09, 3.3, 0.09)
    for (const dx of [-1, 1]) for (const dz of [-1, 1]) add(dx * 1.78, -2.3, dz * 1.88, 0.26, 6, 0.26)
  } else if (k === 'palm' || k === 'pine') {
    add(0, 0, 0, w, h, w)
    if (k === 'palm') add(0, h * 0.5, 0, 3.12, 1.68, 3.12)
    else
      for (let j = 0; j < 3; j++) {
        const diameter = h * (0.38 - j * 0.09)
        add(0, h * (0.19 * j - 0.16), 0, diameter, 0.21 * h, diameter)
      }
  } else if (k === 'umbrella') {
    add(0, 0, 0, 0.07, h, 0.07)
    add(0, h * 0.5 - 0.55, 0, w, 0.36, l)
    add(0, h * 0.5 - 0.22, 0, w * 0.61, 0.34, l * 0.61)
  } else if (k === 'boat') {
    add(0, 0, 0, w, h, l)
    add(0, h * 0.5 + 0.55, 1, w * 0.58, 1.12, l * 0.36)
    if (o.n > 0.05) add(0.65, h * 0.5 + 1.02, -2.6, 0.54, 1.83, 0.53)
  } else if (k === 'sail') {
    add(0, 0, 0, 0.21, h, 0.21)
    for (let i = 0; i < 5; i++) add(0, -3.9 + i * 2.36, 0.96, 0.66, 2.41, 8.7 - i * 1.74)
  } else if (k === 'house' || k === 'hotel') {
    add(0, 0, 0, w, h, l)
    if (k === 'hotel') {
      add(0, h / 2 + 1.91, 0, w * 0.72, 3.82, l * 0.71)
      for (let i = 0; i < h / 3.6; i++) add(-w / 2 - 0.57, h / 2 - i * 3.6, 0, 1.17, 0.72, l + 1.6)
    } else {
      add(0, h / 2 + 0.46, 0, w + 0.41, 0.92, l + 0.41)
      add(0, h / 2 + 1.11, 0, w * 0.62, 1.42, l)
    }
  } else if (k === 'table') {
    add(0, 0, 0, 0.16, h, 0.16)
    add(0, h * 0.5 - 0.19, 0, w, 0.56, l)
    for (const side of [-1, 1]) add(0, 0.12, side * 1.52, 0.75, 1, 0.63)
  } else if (k === 'truss') {
    add(0, h / 2, 0, w, 0.72, 7)
    for (const side of [-1, 1]) add(0, 0, side * 3, 4, h, 0.33)
  } else if (k === 'stack' || k === 'rock' || k === 'dome') {
    add(0, -0.08 * h, 0, w * 0.96, 0.76 * h, l * 0.96)
    add(0, h * 0.34, 0, w * 0.69, h * 0.38, l * 0.69)
  } else if (k === 'beacon') {
    add(0, 0, 0, w * 0.79, h, l * 0.79)
    add(0, h * 0.5 - 8, 0, 13, 1.6, 13)
    add(11, 3.1 - h * 0.5, 11, 14, 6.77, 15)
  } else if (k === 'ferris') {
    for (let j = 0; j < 40; j++) {
      const a = (j * Math.PI) / 20
      add(23 * Math.sin(a), 23 * Math.cos(a) - 0.75, 0, 4.25, 4.26, 4.38)
    }
    add(0, 0, 0, 4, 4, 6)
    for (const side of [-1, 1])
      for (let j = 0; j < 10; j++) add((1 - j / 10) * side * 13, -25 + j * 2.5, 0, 2, 3, 1.7)
  } else add(0, 0, 0, w, h, l)
  proxyCache.set(o, boxes)
  return boxes
}
