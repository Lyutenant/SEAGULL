import { V, ease, lerp, random } from './common'
import type { Air } from './flight'

// Distance along the coast is -Z. Land lies east, on the right on departure.
const bays = [
  [-200, 12],
  [0, -15],
  [95, -44],
  [200, -48],
  [310, -25],
  [415, -16],
  [610, -45],
  [940, 38],
  [1420, -45],
  [1800, -2],
  [2230, 160],
  [2490, 113],
  [3070, -24],
  [3640, 49],
  [4060, 7],
  [4710, -132],
  [5360, -130],
  [5900, 17],
  [6600, 156],
  [7250, 48],
  [7930, -185],
  [8620, -62],
  [9060, -125],
  [9570, 26],
  [10120, -110],
  [10600, -40],
  [11100, 139],
  [11650, 260],
  [12150, 135],
  [12750, -80],
  [13600, 142],
  [14400, 208],
  [15100, 76],
  [15700, -72],
  [16200, -80],
  [16650, -8],
  [17100, -47],
  [18000, 65],
]
export function shore(s: number) {
  let l = 0,
    r = bays.length - 1
  while (l + 1 < r) {
    const k = (l + r) >> 1
    if (bays[k][0] < s) l = k
    else r = k
  }
  return lerp(bays[l][1], bays[r][1], ease(bays[l][0], bays[r][0], s))
}
const zone = (s: number, from: number, to: number, d: number) => ease(from - d, from, s) * ease(to + d, to, s)
export const ridge = (s: number) => zone(s, 7460, 10200, 440)
export const valley = (s: number) => zone(s, 10500, 12250, 460)
export const hotels = (s: number) => zone(s, 4300, 5500, 145)
export const river = (s: number) => -62 + 24 * Math.sin(s * 0.012) + 9 * Math.sin(s * 0.029)
export const beach = (d: number) => Math.min(1.22, d * 0.14)
export const nestY = 30
export const lightX = -635,
  lightS = 14100
export function ground(x: number, s: number, d = x - shore(s)) {
  let h = beach(d) + Math.max(0, d - 62) * 0.117
  if (s < 70) {
    const r = Math.hypot(x * 0.8, Math.max(s + 9, 0))
    h = Math.max(h, (nestY - 0.32) * ease(19, 9, r))
  }
  if (s > 6900 && s < 12800) {
    h += ridge(s) * ease(-3, 19, d) * (63 + 16 * Math.sin(0.024 * s) + 5 * Math.sin(0.131 * s))
    const v = valley(s)
    if (v > 0) {
      const bed = ease(11, 28, Math.abs(d - river(s)))
      const slopes =
        ease(12, 98, d) * (138 + 42 * Math.sin(0.02 * s)) +
        ease(-113, -207, d) * (120 + 36 * Math.sin(0.012 * s))
      h = Math.max(h, lerp(-9, bed * (11 + 4 * Math.sin(0.009 * s)) - 3.5 + slopes, v))
    }
  }
  if (Math.abs(s - lightS) < 90) h = Math.max(h, 22 * ease(66, 25, Math.hypot(x - lightX, s - lightS)) - 7)
  // Keep the distant foothills in the same height field as the shoreline.
  if (d > 146)
    h +=
      ease(146, 434, d) *
      (77 +
        55 * Math.sin(d * 0.019 + s * 0.006) +
        34 * Math.sin(0.011 * s) +
        11 * Math.sin(x * 0.039 + s * 0.071))
  return Math.max(-9, h)
}
// Distinct prevailing winds. The beach is sheltered, so this first reach
// varies by heading as well as strength. The open coast keeps its ridge lift.
const winds = [
  { name: 'Onshore gusts', beach: 1.59, offshore: 1.16, along: -0.34, gust: 1.17 },
  { name: 'Following breeze', beach: 0.77, offshore: 1.02, along: -1.42, gust: 0.91 },
  { name: 'Light breeze', beach: 0.61, offshore: 1, along: 0, gust: 1 },
  { name: 'Headwind', beach: 0.83, offshore: 0.94, along: 1.22, gust: 0.93 },
]
const regime = (seed: number) => (seed + (seed >>> 6)) % winds.length
export function newWeather(previous: number, candidate: number) {
  while (regime(candidate) === regime(previous)) candidate = (candidate + 1) % 100000
  return candidate
}
export class Weather implements Air {
  readonly pattern
  a: number
  b: number
  c: number
  constructor(public seed: number) {
    this.pattern = winds[regime(seed)]
    const r = random(seed)
    this.a = r() * 6.28
    this.b = r() * 6.28
    this.c = r() * 6.28
  }
  sample(p: V, t: number, out: V) {
    const { x, y } = p,
      s = -p.z,
      d = x - shore(s),
      { a, b, c } = this
    const open = ease(550, 1350, s),
      cliff = ridge(s),
      hotel = hotels(s),
      pass = valley(s)
    const front = Math.sin(s * 0.019 - t * 0.72 + x * 0.17 + a)
    const gust = this.pattern.gust * ease(0.55, 1, front) * Math.sin(x * 0.31 + s * 0.061 - t * 1.14 + b)
    const span = zone(s, 5980, 6900, 300)
    const flow =
      (lerp(this.pattern.beach, 2.36 * this.pattern.offshore, open) + span * 1.6 + 0.7 * cliff) *
      (0.98 + 0.15 * Math.sin(0.006 * s - t * 0.21 + b) + 0.135 * gust)
    const wall = hotel * ease(81, 42, y) * ease(-72, 17, d) + cliff * ease(107, 51, y) * ease(-90, 2, d)
    const lee = ease(15, 52, d) * ease(140, 75, d) * (cliff + hotel)
    const core = Math.sin(s * 0.013 + x * 0.012 - t * 0.074 + c) * Math.cos(0.014 * x - t * 0.041 + a)
    const thermal = ease(0.53, 0.99, core) * ease(0, 14, y) * ease(160, 77, y)
    const turbulent =
      (0.008 + open * 0.063 + 0.095 * span + 0.137 * lee) *
      Math.sin(2.23 * x - t * 3.8 + Math.sin(y * 0.75 + s * 0.33) + a) *
      Math.cos(0.32 * s + x * 0.34 - t * 1.7 + b)
    const slope = ease(-130, -9, d) * ease(50, 0, d)
    const sink = pass * ease(-120, -65, d) * ease(28, -28, d)
    const wz =
      this.pattern.along * (1 - open * 0.52) +
      0.12 * Math.cos(0.015 * s + b) +
      open * (0.48 * Math.sin(x * 0.01 - s * 0.005 + t * 0.11 + c) + 0.6 * gust - 0.64)
    return out.set(
      flow * (1 - 0.48 * wall + 0.21 * gust) + turbulent,
      flow * (0.158 * slope + 0.63 * wall * (1 - ease(14, 37, d)) - 0.46 * lee) +
        open * (0.96 * thermal + 0.19 * gust - 0.49 * sink + 0.65 * pass * ease(-64, -106, d)) +
        0.063 * Math.cos(0.029 * s + t * 0.4 + c) +
        turbulent,
      wz + 0.31 * turbulent,
    )
  }
}
