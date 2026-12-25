import { DT, V, clamp, rad } from './common'
import { cargoKind, course, isDrop, landingHeight, target, type Cargo, type Gate } from './course'
import { tune, type Flight, type Pose } from './flight'
import { ground, type Weather } from './coast'
import { collected, type Probe } from './collect'
export const chaseDepth = 4
// Passing the same latitude on a seaward go-around isn't another attempt.
// Start the race, wake sleepers or release cargo only near the actual task.
export const nearLane = (g: Gate, p: V) => Math.abs(p.x - g.x) <= g.w + 20
export const tunnelDistance = (g: Gate, p: V) =>
  Math.hypot(p.z + g.s, Math.max(0, Math.abs(p.x - g.x) - g.w), Math.max(0, Math.abs(p.y - g.y) - g.h))
export const raceLength = 40
export const boatSpeed = 8.6
export function speedboat(g: Gate, side: number, elapsed: number, out: V) {
  return out.set(
    g.x + side * (g.w + 5),
    0.78 + 0.14 * Math.sin(5 * elapsed),
    -g.s + side * (raceLength - elapsed * boatSpeed),
  )
}
export function sleeper(g: Gate, side: number, out: V) {
  // The valley tents sit in a clearing between two lines of pines.
  const x = g.x + side * (g.chapter === 10 ? 4 : 9)
  return out.set(x, Math.max(0, ground(x, g.s - 4)), -g.s + 4)
}
export const runUp = 43
export const glideLength = 16
export const liftHeight = 1.1
export const photoLimit = 22
export const leftLimit = 4
// Report the remaining gap to the scoring boundary, not to the centre.
export function missDistance(metres: number) {
  if (metres < 0.01) return '<1 cm'
  return metres < 1 ? Math.round(100 * metres) + ' cm' : metres.toFixed(1) + ' m'
}
export const inside = (g: Gate, p: V, centre: V) =>
  Math.abs(p.x - centre.x) <= g.w && Math.abs(p.y - centre.y) <= g.h

export const progressNeeded = (g: Gate) =>
  g.kind === 'lift'
    ? liftHeight
    : g.kind === 'quiet' || g.kind === 'skim' || g.kind === 'flock'
      ? glideLength
      : 0
const a = new V(),
  b = new V(),
  mid = new V(),
  air = new V()
const drag = 0.13
// Horizontal speed relaxes towards the wind at release. Vertical motion is a
// simple free fall. No positions or speeds are corrected after release.
export class Drop {
  start = new V()
  velocity = new V()
  wind = new V()
  land = new V()
  elapsed = 0
  duration = 0
  flying = false
  forecast(g: Gate, f: Flight, t: number, weather: Weather) {
    this.start.copy(f.p)
    this.start.y -= 0.13
    this.velocity.copy(f.v)
    weather.sample(this.start, t, this.wind)
    this.wind.y = 0
    const fall = Math.max(0, this.start.y - landingHeight(g))
    const vy = f.v.y
    this.duration = (vy + Math.sqrt(vy * vy + 2 * tune.gravity * fall)) / tune.gravity
    this.at(this.duration, this.land)
  }
  at(t: number, out: V) {
    const inertial = -Math.expm1(-drag * t) / drag
    out
      .copy(this.start)
      .addScaledVector(this.velocity, inertial)
      .addScaledVector(this.wind, t - inertial)
    out.y = this.start.y + t * (this.velocity.y - 0.5 * tune.gravity * t)
    return out
  }
}

type Outcome = 'clear' | 'miss' | undefined
export class Tricks {
  progress = 0
  banked = false
  passage = 0
  racing = 0
  raceTime = 0
  lastRaceTime = 0
  lastSide = 1
  disturbedAt = -1000
  cargo?: Cargo
  lastCargo?: Cargo
  drop = new Drop()
  failure = ''
  clearedAt = -1000
  clearedPoint = new V()
  private lastProjection = NaN

  advance(g: Gate, f: Flight, time: number) {
    this.lastSide = this.passage || this.racing || -Math.sign(f.v.z) || 1
    this.lastRaceTime = this.raceTime
    this.lastCargo = this.cargo
    if (cargoKind(g.kind)) this.cargo = g.kind
    if (g.kind === 'deliver') this.cargo = undefined
    this.clearedAt = time
    this.clearedPoint.copy(f.p)
    this.failure = ''
    this.progress = 0
    this.banked = false
    this.passage = this.racing = this.raceTime = 0
    this.lastProjection = NaN
  }
  private miss(reason: string): Outcome {
    this.failure = reason
    this.progress = 0
    this.racing = this.passage = 0
    return 'miss'
  }
  private release(g: Gate, f: Flight, time: number, weather: Weather): Outcome {
    const d = this.drop
    if (d.flying) {
      d.elapsed += DT
      if (d.elapsed < d.duration) return
      d.flying = false
      const error = Math.hypot(d.land.x - g.x, d.land.z + g.s)
      if (error <= g.w) return 'clear'
      const object = g.kind === 'cat' ? 'towel' : 'basket'
      return this.miss('Missed the ' + object + ' by ' + missDistance(error - g.w))
    }
    if (Math.abs(f.p.z + g.s) > 100) {
      this.lastProjection = NaN
      return
    }
    d.forecast(g, f, time, weather)
    const projection = d.land.z + g.s
    const old = this.lastProjection
    this.lastProjection = projection
    if (!Number.isFinite(old) || old * projection > 0 || old * f.v.z >= 0) return
    if (!nearLane(g, d.land)) return
    if (g.kind === 'deliver' && !this.cargo) return this.miss('No cargo')
    if (f.p.y < landingHeight(g) + 1 || Math.abs(f.p.y - g.y) > g.h)
      return this.miss(f.p.y > g.y ? 'Too high to drop' : 'Too low to drop')
    d.elapsed = 0
    d.flying = true
    this.lastProjection = NaN
  }
  step(
    index: number,
    prev: Pose,
    f: Flight,
    time: number,
    weather: Weather,
    probes: readonly Probe[],
  ): Outcome {
    const g = course[index]
    const { kind } = g
    const z = f.p.z + g.s,
      was = prev.p.z + g.s
    if (isDrop(g)) return this.release(g, f, time, weather)
    if (kind === 'kite' && !this.banked) {
      // Earn it with an actual bank during the approach. A wind drift or
      // yaw-only heading change cannot substitute for lifting a wing.
      const [left, right] = f.wings
      this.banked =
        right.twist - left.twist > 1.5 && a.set(1, 0, 0).applyQuaternion(f.q).y > Math.sin(leftLimit * rad)
    }
    if (Math.abs(z) > 90 || !nearLane(g, f.p)) {
      this.progress = this.racing = this.passage = 0
      return
    }
    if (kind === 'pop' || kind === 'bell' || cargoKind(kind)) {
      if (Math.min(Math.abs(z), Math.abs(was)) < 2 && collected(g, time, probes)) return 'clear'
      if (Math.abs(was) <= 2 && Math.abs(z) > 2)
        return this.miss(
          kind === 'pop'
            ? 'Missed the balloons'
            : kind === 'bell' || kind === 'duck'
              ? 'Missed the ribbons'
              : kind === 'fish'
                ? 'Slipped between the fish'
                : 'Missed the laundry',
        )
      return
    }
    const at = target(g, time, b)
    const closing = was * (was - z) > 0
    const within = inside(g, f.p, at)
    const distance = Math.abs(z - was)
    const need = progressNeeded(g)
    if (need) {
      const extent = kind === 'lift' ? 75 : runUp
      if (!closing || Math.abs(z) > extent) this.progress = 0
      else if (kind === 'lift') {
        if (Math.abs(f.p.x - g.x) < g.w + 18)
          this.progress += Math.max(0, weather.sample(f.p, time, air).y) * DT
      } else {
        const tucked = f.wings.some((w) => w.stroke > 0.04)
        if (kind === 'quiet' && tucked && Math.abs(z) < glideLength) this.disturbedAt = time
        const ok = kind === 'quiet' ? !tucked : within
        this.progress = ok ? this.progress + distance : 0
      }
    }
    if (kind === 'sprint') {
      if (Math.abs(was) >= raceLength && Math.abs(z) < raceLength) {
        this.racing = Math.sign(was)
        this.raceTime = time
      }
      if (Math.abs(z) > raceLength) this.racing = 0
    }
    if (kind === 'drone') {
      if (Math.abs(was) > chaseDepth && Math.abs(z) <= chaseDepth) this.passage = within ? Math.sign(was) : 0
      if (Math.abs(z) <= chaseDepth && !within) this.passage = 0
      if (Math.abs(was) <= chaseDepth && Math.abs(z) > chaseDepth) {
        if (z * this.passage < 0) return 'clear'
        return this.miss('Stay inside the net tunnel')
      }
      return
    }
    if (z * was > 0 || z === was) return
    const u = clamp(was / (was - z))
    const crossing = mid.lerpVectors(prev.p, f.p, u)
    const aim = target(g, time + (u - 1) * DT, b)
    if (kind === 'kite' && !this.banked) return this.miss('Bank left first')
    if (!inside(g, crossing, aim)) {
      if (Math.abs(crossing.x - aim.x) > g.w) return this.miss('Wide of the mark')
      return this.miss(crossing.y < aim.y ? 'Too low' : 'Too high')
    }
    if (kind === 'photo') {
      if (Math.abs(a.set(1, 0, 0).applyQuaternion(f.q).y) > Math.sin(photoLimit * rad))
        return this.miss('Level your wings for the photo')
      if (f.wings.some((w) => w.stroke > 0.08)) return this.miss('Glide through the frame')
    }
    if (kind === 'sprint' && (was * this.racing <= 0 || (time - this.raceTime) * boatSpeed > raceLength))
      return this.miss('The boat won')
    if (this.progress < need)
      return this.miss(
        kind === 'quiet'
          ? time - this.disturbedAt < 3
            ? g.chapter === 10
              ? 'You woke the campers'
              : 'You woke the seals'
            : 'Glide the last 16 m'
          : kind === 'lift'
            ? 'Find stronger lift'
            : kind === 'flock'
              ? 'Stay with the flock'
              : 'Hold the low line',
      )
    return 'clear'
  }
}
