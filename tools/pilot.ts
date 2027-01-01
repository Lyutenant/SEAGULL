// Test equipment. Only reads flight state and emits held key masks.
import { V, clamp, rad } from '../src/sim/common'
import { Game } from '../src/sim/game'
import { course, snack } from '../src/sim/course'
import { Key } from '../src/sim/input'
import { playLesson, stopAt } from './lesson'
export type Node = [s: number, x: number, y: number]
export class Pilot {
  route: Node[] = [
    ...course.slice(0, 7).map((g): Node => [g.s, g.x, g.y]),
    [810, -49, 8],
    [900, -65, 6],
    [1050, -67, 6],
    [1120, -68, 9],
    [1240, -71, 15],
    [1380, -53, 26],
    [1440, -51, 26],
    [1650, -54, 12],
    [1800, -55, 15],
    [2010, -51, 10],
    [2182, -16, 9],
    [2310, 0, 12],
    [2390, 13, 12],
    [2480, 24, 11],
    [2580, 0, 10],
    [2710, -60, 13],
    [2760, -76, 15],
    [2950, -76, 15],
    [3090, -118, 18],
    [3230, -133, 27],
    [3460, -152, 41],
    [3620, -132, 36],
    [3820, -116, 30],
    [4040, -152, 42],
    [4180, -156, 45],
    [4360, -150, 47],
    [4490, -150, 46],
    [4700, -84, 48],
    [4870, -65, 49],
    [5010, -66, 50],
    [5190, -80, 50],
    [5400, -100, 50],
    [5700, -140, 50],
    [5900, -154, 29],
    [6100, -166, 17],
    [6300, -166, 14],
    [6470, -166, 15],
    [6800, -166, 14],
    [6910, -166, 16],
    [7010, -135, 20],
    [7090, -101, 15],
    [7185, -84, 8],
    [7250, -84, 5.1],
    [7355, -84, 15],
  ]
  constructor(
    public circuit = false,
    seed = 73,
  ) {
    // Planned beak lead (metres) for the two different moving hands.
    // These affect key decisions only. The game doesn't import this pilot.
    const leads: Record<number, [number, number, number, number]> = {
      1: [-0.1, -0.64, 0, -1],
      98: [-0.12, -0.36, 0.25, -0.5],
      851: [-0.1, -0.75, 0.24, -0.57],
    }
    if (leads[seed]) [this.offsetX, this.offsetY, this.finalX, this.finalY] = leads[seed]
    this.route.unshift([0, 0, 30])
    for (let i = 0; i <= 24; i++) {
      const a = (i * Math.PI) / 24
      this.turn.push([550 + 62 * Math.sin(a), -68 + 62 * Math.cos(a), 11])
    }
    for (let i = 0; i <= 24; i++) {
      const a = (i * Math.PI) / 24
      this.turn.push([318 - 62 * Math.sin(a), -68 - 62 * Math.cos(a), 10])
    }
  }
  turn: Node[] = []
  next = 0
  stroke = -999
  private bankError = 0
  private balanceError = 0
  private slowHands = false
  offsetX = 0.02
  offsetY = -0.5
  finalX = 0
  finalY = -0.45
  // Look through the next bend on a smooth line. Abrupt reversals of
  // bank in the turbulent span bleed too much energy to climb.
  private line(s: number, k: 1 | 2) {
    const a = this.route
    const i = a.findIndex((n) => n[0] > s)
    const p = a[i - 1],
      q = a[i]
    const u = (s - p[0]) / (q[0] - p[0])
    const left = (q[k] - a[i - 2][k]) * 0.5
    const right = (a[i + 1][k] - p[k]) * 0.5
    return p[k] + u * u * (3 - 2 * u) * (q[k] - p[k]) + u * (1 - u) * ((1 - u) * left - u * right)
  }
  aim(game: Game) {
    const f = game.bird,
      { x, y, z } = f.p,
      s = -z
    if (this.circuit && s >= 226 && game.goal.food === 0) {
      if (!this.next && s < 430)
        return {
          heading: Math.atan2(-10 - x, Math.max(30, 414 - s)),
          climb: clamp((10 - y) * 0.45, -0.56, 1),
          height: 10 - y,
        }
      while (this.next < this.turn.length) {
        const [sz, xx, yy] = this.turn[this.next]
        if (Math.hypot(sz - s, xx - x) > 24)
          return {
            heading: Math.atan2(xx - x, sz - s),
            climb: clamp((yy - y) * 0.55, -1, 1.35),
            height: yy - y,
          }
        this.next++
      }
      this.circuit = false
    }
    // Begin the bend before the marina gate. Look along the aisle between
    // the masts instead of asking for an abrupt reversal over the launch.
    if (s > 2420 && s < 2530) {
      const ahead = 36
      const bend = s + ahead - 2480
      const line = 24 - (bend < 0 ? 0.0016 : 0.0025) * bend ** 2
      return {
        heading: Math.atan2(line - x, ahead),
        height: 11 - y,
        climb: clamp((11 - y) * 0.4, -1.15, 1.15),
      }
    }
    if (game.goal.kind === 'rocket' || game.goal.kind === 'dive') {
      return { heading: Math.atan2(-164 - x, Math.max(90, 6100 - s)), climb: 0, height: 0 }
    }
    if (s > 475 && s < 7090) {
      const height = this.line(s + 11, 2) - y
      return {
        heading: Math.atan2(this.line(s + 25, 1) - x, 25),
        height,
        climb: clamp(height * 0.68, -2, clamp((f.speed - 9.8) * 0.68, -1, 1.32)),
      }
    }
    let ix = this.route.findIndex((n) => n[0] > s)
    if (ix < 0) ix = this.route.length - 1
    const [s0, x0, y0] = this.route[Math.max(ix - 1, 0)]
    let [s1, x1, y1] = this.route[ix]
    if (s1 === 316 && this.next) [s1, x1, y1] = this.route[ix + 1]
    let dx = (x1 - x0) / (s1 - s0 || 1),
      dy = (y1 - y0) / (s1 - s0 || 1)
    if (s1 === 414 && this.next > 0) {
      dx = 0.095
      dy = -0.061
    }
    if (s1 === 414 || s1 === 7250) {
      const id = s1 === 414 ? 0 : 1
      const fruit = snack(id, game.time + Math.max(0, (s1 - s - 0.41) / -f.v.z))
      x1 = fruit.x + (id ? this.finalX : this.offsetX)
      y1 = fruit.y + (id ? this.finalY : this.offsetY)
      s1 = -fruit.z - 0.41
    }
    const xt = x1 - dx * Math.max(0, s1 - s - 29)
    const yt = y1 - dy * Math.max(0, s1 - s - 16)
    return {
      heading: Math.atan2(xt - x, clamp(s1 - s, 10, 29)),
      climb: clamp((yt - y) * 0.72, -2.4, 1.44),
      height: yt - y,
    }
  }
  // The sparse flight starts with the fixed lesson. New decisions are allowed
  // six times per second, eight only for the final hand. Let small errors ride.
  sparse(game: Game) {
    const { tick, index } = game
    if (tick < stopAt.lesson) return playLesson(tick)
    const hand = game.goal.food === 1
    if ((tick - stopAt.lesson) % (hand ? 15 : 20)) return game.keys.mask
    if (tick === stopAt.lesson) {
      this.finalX = -0.2
      this.finalY = 0
    }
    this.slowHands = true
    let mask = this.fly(game)
    if (hand && -game.bird.p.z > game.goal.s - 28) mask &= ~Key.Space
    if (Math.abs(this.bankError) < (index >= course.length - 3 ? 3.5 : 7)) mask &= ~(Key.J | Key.K)
    // Let a raised wing open before asking for more bank. Don't cup a
    // wing into a full power stroke.
    if (game.keys.mask & (Key.J | Key.K) || mask & Key.Space) mask &= ~(Key.J | Key.K)
    if (Math.abs(this.balanceError) < (index >= course.length - 3 ? 1.15 : 2.4)) mask &= ~(Key.W | Key.S)
    return this.stunts(game, mask)
  }
  private stunts(game: Game, mask: number) {
    const { goal: g, bird: f, tricks: r } = game
    const s = -f.p.z
    if (g.kind === 'sneeze' && s > g.start! + 3 && !r.stage) {
      mask = (mask & ~Key.Space) | Key.J | Key.K
    }
    if (g.kind === 'ski' && r.progress >= 20 && f.wings[0].stroke < 0.8) mask |= Key.Space
    if (g.kind === 'order' && r.inZone) {
      mask = (mask & ~(Key.W | Key.S)) | (r.progress < 1 ? Key.S : Key.W)
    }
    if (g.kind === 'speed' && s > g.start! - 10 && f.speed < 13.45) {
      mask = (mask & ~Key.W) | Key.S
      if (f.balance < -4.5) mask &= ~Key.S
    }
    if (g.kind === 'rocket' || g.kind === 'dive') {
      mask &= Key.J | Key.K | Key.A | Key.D
      if (g.kind === 'rocket' || (r.plunged && f.p.y < 165)) mask |= Key.W
      else mask |= Key.S
      if (g.kind === 'dive' && !r.stage && f.p.y < 715 && f.v.y < -35) mask |= Key.Space
      if (g.kind === 'rocket' && r.hot) mask &= ~Key.W
    }
    if (g.kind === 'parade' && s >= g.start! && game.time - r.waveAt > 2.95) {
      const direction = r.progress % 2 ? Key.J : Key.K
      mask = (mask & ~(Key.J | Key.K | Key.Space)) | direction
    }
    if ((g.kind === 'charge' || g.kind === 'crown' || g.kind === 'race') && s >= g.start! - 10) {
      mask &= ~(Key.Space | Key.J | Key.K)
      if (game.tick % 60 < 20 && !f.burst) mask |= Key.Space
      else if (Math.abs(this.bankError) > 5) mask |= this.bankError > 0 ? Key.J : Key.K
    }
    if (g.kind === 'quiet' && s > g.start! - 8 && s < g.s) mask &= ~Key.Space
    if (g.kind === 'photo' && s > g.start! - 9) mask &= ~Key.Space
    return mask
  }
  fly(game: Game) {
    const f = game.bird,
      { heading, climb, height } = this.aim(game)
    const right = new V(1, 0, 0).applyQuaternion(f.q)
    const bank = Math.asin(clamp(-right.y, -1, 1)) / rad
    const track = Math.atan2(f.v.x, -f.v.z)
    const err = Math.atan2(Math.sin(heading - track), Math.cos(heading - track)) / rad
    const limit = this.slowHands ? 16 : this.circuit || (f.p.z < -2420 && f.p.z > -2600) ? 18 : 32
    const target = clamp(1.95 * err, -limit, limit)
    const twist = f.wings[0].twist - f.wings[1].twist
    const roll = target - bank + f.omega.z * 4 - 0.91 * twist
    let mask = roll > 0.95 ? Key.J : roll < -0.95 ? Key.K : 0
    const air = game.weather.sample(f.p, game.time, new V())
    const desired = 12.15
    const need = desired - f.speed + clamp(height * 0.7, -4, 4) - air.y * 0.64
    const elapsed = game.tick - this.stroke
    if (
      !game.tick ||
      (elapsed >= (this.slowHands ? 60 : 62) &&
        need > -0.02 &&
        (f.p.z < -242 || this.next > 0) &&
        (this.circuit || !(Math.abs(-f.p.z - 405) < 9)))
    ) {
      this.stroke = game.tick
    }
    if (game.tick - this.stroke < 19) mask |= Key.Space
    const balance = clamp(
      (11.65 - f.speed) * 0.51 + (climb - f.v.y) * 1.85 + bank * bank * 0.0007 - Math.abs(twist) * 0.23,
      -6.5,
      8,
    )
    if (balance > f.balance + 0.08) mask |= Key.W
    if (balance < f.balance - 0.08) mask |= Key.S
    this.bankError = roll
    this.balanceError = balance - f.balance
    // A human can see the slip dot moving toward the bank. Steer into the
    // slip, releasing early to allow the fan to fold and the beak to settle.
    const drift = (f.slip + 0.13 * f.omega.y) / rad - 4 * f.steer
    if (Math.abs(drift) > (this.slowHands ? 3 : 1.8)) mask |= drift > 0 ? Key.D : Key.A
    if (
      (game.goal.kind === 'quiet' && Math.abs(f.p.z + game.goal.s) < 27) ||
      (game.goal.kind === 'photo' && Math.abs(f.p.z + game.goal.s) < 10)
    )
      mask &= ~Key.Space
    return game.tick === 0 ? Key.Space : this.stunts(game, mask)
  }
}
