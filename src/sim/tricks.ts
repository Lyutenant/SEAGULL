import { DT, V, clamp, rad } from './common'
import { course, isDrop, landingHeight, target, type Gate } from './course'
import { tune, type Flight, type Pose } from './flight'
import { ground, type Weather } from './coast'
import { collected, type Probe } from './collect'
import {
  archHeight,
  pigLine,
  sprayLength,
  towLength,
  bankTime,
  bowlingX,
  captain,
  captainAt,
  eggLead,
  nod,
  flockX,
  loadNeeded,
  minBank,
  pinsAt,
  ride,
  speedLimit,
  safeSlice,
  slalom,
  stageHeight,
  tankDelay,
  dive,
  toastWaves,
  watching,
  windStart,
  wingLevel,
} from './stunts'

export const chaseDepth = 4
// Passing the same latitude on a seaward go-around isn't another attempt.
// Start the race, wake sleepers or release a drop only near the actual task.
export const nearLane = (g: Gate, p: V) => Math.abs(p.x - g.x) <= g.w + 20
export const tunnelDistance = (g: Gate, p: V) =>
  Math.hypot(p.z + g.s, Math.max(0, Math.abs(p.x - g.x) - g.w), Math.max(0, Math.abs(p.y - g.y) - g.h))
export function sleeper(g: Gate, side: number, out: V) {
  const x = g.x + side * 9,
    s = g.start! + 45
  return out.set(x, Math.max(0, ground(x, s)), -s)
}
export const photoLimit = 22
export const leftLimit = 4
// Report the remaining gap to the scoring boundary, not to the centre.
export function missDistance(metres: number) {
  if (metres < 0.01) return '<1 cm'
  return metres < 1 ? Math.round(100 * metres) + ' cm' : metres.toFixed(1) + ' m'
}
export const inside = (g: Gate, p: V, centre: V) =>
  Math.abs(p.x - centre.x) <= g.w && Math.abs(p.y - centre.y) <= g.h

const a = new V(),
  b = new V(),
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
  racing = false
  raceTime = 0
  lastSide = 1
  disturbedAt = -1000
  overPier = false
  boatAt = -1
  boatStart = captain.start
  returnTo?: number
  climbingBack = false
  stage = 0
  vent = 0
  returnX = 0
  aim = 0
  hot = false
  detachedAt = -1000
  inZone = false
  lidAt = -1000
  plunged = false
  waveAt = -1000
  private beatAt = -1000
  private armed = false
  drop = new Drop()
  failure = ''
  clearedAt = -1000
  clearedPoint = new V()
  private lastProjection = NaN

  advance(f: Flight, time: number) {
    this.lastSide = this.passage || -Math.sign(f.v.z) || 1
    this.clearedAt = time
    this.clearedPoint.copy(f.p)
    this.failure = ''
    this.progress = 0
    this.banked = false
    this.passage = 0
    this.resetStunt()
    this.armed = false
    this.plunged = false
    this.racing = false
    this.lastProjection = NaN
  }
  private resetStunt() {
    this.boatAt = -1
    this.boatStart = captain.start
    this.returnTo = undefined
    this.climbingBack = false
    this.stage = 0
    this.vent = 0
    this.aim = 0
    this.hot = false
    this.overPier = false
    this.inZone = false
  }
  private miss(reason: string, returnTo?: number): Outcome {
    this.failure = reason
    this.progress = 0
    this.racing = false
    this.passage = 0
    this.resetStunt()
    this.returnTo = returnTo
    this.armed = false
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
      return this.miss('Missed the towel by ' + missDistance(error - g.w))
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
    const s = -f.p.z,
      y = f.p.y
    // Once an ordered obstacle is behind the gull, scoring stays off
    // until a fresh approach. Don't fire repeated misses while circling.
    if (this.returnTo !== undefined) {
      if (f.v.z > 0 || (s >= this.returnTo && -prev.p.z >= this.returnTo)) return
      this.returnTo = undefined
    }
    const bank = a.set(1, 0, 0).applyQuaternion(f.q).y
    const open = f.wings.every((w) => w.stroke < 0.04)
    if (kind === 'rocket') {
      this.progress = y
      if (this.stage < 2 && y >= stageHeight(this.stage)) this.hot = true
      if (this.hot) {
        // Cutting the engine briefly lets the spent stage detach.
        this.vent = f.venting ? this.vent + DT : 0
        if (this.vent >= tankDelay) {
          this.stage++
          this.vent = 0
          this.hot = false
          this.detachedAt = time
        }
      }
      if (this.stage === 2 && y >= g.y && f.jet.y > 0) return 'clear'
      return
    }
    if (kind === 'dive') {
      // A real downstroke in the fast part of the dive pops the lid.
      // The pullout still needs a committed descent close to the water.
      if (
        !this.stage &&
        f.v.y < -dive.speed &&
        y < dive.lid &&
        f.wings.every((w) => w.stroke > 0.66 && w.rate > 0)
      ) {
        this.stage = 1
        this.lidAt = time
      }
      if (this.stage && f.v.y < -dive.speed && y < dive.lock) this.plunged = true
      if (this.plunged && y >= dive.low && f.v.y >= 0) this.plunged = false
      if (!this.plunged && (y < dive.pull || (this.stage && y < dive.lock && f.v.y > 0)))
        this.climbingBack = true
      if (y >= 500 || this.plunged) this.climbingBack = false
      this.progress = Math.max(0, 1000 - y)
      if (this.plunged && y < dive.low && f.v.y > 0 && f.jet.y > 0) return 'clear'
      return
    }
    if (kind === 'escape') {
      const gain = y - this.clearedPoint.y
      this.progress = Math.min((s + this.clearedPoint.z) / 100, gain / 7)
      if (this.progress >= 1 && f.v.z < 0) return 'clear'
      return
    }
    if (kind === 'race') {
      const start = g.start!
      const inLane = inside(g, f.p, b.set(g.x, g.y, -s))
      if (!this.racing) {
        if (-prev.p.z < start && s >= start) {
          if (!inLane) return this.miss('Start between the purple stands', start)
          this.racing = true
          this.raceTime = time
        }
        return
      }
      if (s < start || !inLane) return this.miss('Left the track · return to the start', start)
      this.progress = s - start
      if (gooseDistance(time - this.raceTime) >= g.s - start)
        return this.miss('The geese won · return to the start', start)
      if (s >= g.s) return 'clear'
      return
    }
    if (kind === 'volley') {
      if (Math.abs(z) < 7 && collected(g, time, probes)) {
        this.returnX = f.v.x
        return 'clear'
      }
      if (Math.abs(was) <= 7 && Math.abs(z) > 7 && nearLane(g, f.p))
        return this.miss('Head for the striped ball itself')
      return
    }
    if (g.start !== undefined) {
      // No finish-plane bonus. A complete manoeuvre pays out immediately.
      if (s < g.start || s > g.s) {
        if (-prev.p.z >= g.start && -prev.p.z <= g.s)
          return this.miss(
            retry[kind] ?? 'Circle back and try the whole stretch',
            s > g.s &&
              ['hat', 'slalom', 'flock', 'ski', 'pig', 'order', 'coaster', 'toast', 'bowl'].includes(kind)
              ? g.start
              : undefined,
          )
        return
      }
      const centre = target(g, time, b)
      if (kind === 'flock') centre.x += flockX(s) - g.x
      const within = inside(g, f.p, centre)
      this.inZone = within
      const ds = f.p.distanceTo(prev.p)
      switch (kind) {
        case 'photo':
          this.progress =
            within && open && Math.abs(bank) < Math.sin(photoLimit * rad) ? this.progress + DT : 0
          break
        case 'veil':
          // Sideways travel tears the veil loose. Reversing direction loses tension.
          this.progress = within ? Math.max(0, this.progress + prev.p.x - f.p.x) : 0
          break
        case 'skim':
          this.progress = within && ground(f.p.x, s) < 0 ? this.progress + ds : 0
          break
        case 'coaster': {
          // Clear the actual deck before asking for a descent. No upper
          // scoring ceiling and no need to remember a changing peak.
          this.inZone = Math.abs(f.p.x - g.x) <= g.w
          if (!this.overPier && s >= ride.deck) {
            if (!this.inZone || y < ride.crest)
              return this.miss('Cross over the red track at 22 m or higher', ride.deck)
            if (s >= ride.clear) this.overPier = true
          }
          if (!this.inZone) return
          this.progress = this.overPier
            ? 2 + clamp((ride.crest - y) / (ride.crest - ride.low))
            : y < ride.crest
              ? clamp(y / ride.crest)
              : 1 + clamp((s - g.start) / (ride.clear - g.start))
          if (this.overPier && y <= ride.low && f.v.y < 0) return 'clear'
          return
        }
        case 'sneeze':
          if (!within || y >= archHeight) {
            this.stage = 0
            this.progress = 0
            break
          }
          if (!this.stage && f.wings.every((w) => w.twist >= 3)) this.stage = 1
          if (this.stage === 1 && f.wings.every((w) => w.twist < 1)) this.stage = 2
          this.progress = clamp((s - g.start) / sprayLength) * this.stage
          if (s >= g.start + sprayLength && this.stage === 2) return 'clear'
          return
        case 'quiet':
          if (within && !open) this.disturbedAt = time
          this.progress = within && open ? this.progress + ds : 0
          break
        case 'hat': {
          if (this.boatAt < 0) {
            if (f.v.z >= 0) return
            this.boatAt = time
            // A late glide past the seals still leaves a full wake to chase.
            this.boatStart = Math.max(captain.start, s + 44)
          }
          const boat = captainAt(time - this.boatAt, this.boatStart)
          const gap = boat - s
          if (within && gap > 0 && gap < 48 && -f.v.z > 6)
            this.progress = Math.min(progressNeeded(g), this.progress + DT)
          if (gap <= 0 && within && this.progress >= 1.8 && -f.v.z > 6) return 'clear'
          if (gap < -2 && -prev.p.z <= boat + 2) return this.miss('Pass the captain low and close', g.start)
          return
        }
        case 'ski':
          if (within && -f.v.z > 6) {
            if (this.progress < towLength)
              this.progress = clamp(this.progress + f.p.x - prev.p.x, 0, towLength)
            if (this.progress >= towLength && f.wings.every((w) => w.stroke > 0.7 && w.rate > 0))
              return 'clear'
          }
          return
        case 'slalom':
          // Follow the bend of the yacht aisle, then bank back out to sea.
          if (within && bank < -slalom.bank && f.v.x > 0.5) this.progress = Math.max(1, this.progress)
          if (this.progress === 1 && within && f.p.x > slalom.turn && bank > slalom.bank) this.progress = 2
          if (this.progress === 2 && within && f.p.x < slalom.exit && f.v.x < -1) this.progress = 3
          break
        case 'flock':
          this.progress = within && -f.v.z > 8 ? this.progress + DT : Math.max(0, this.progress - DT * 2)
          break
        case 'toast': {
          const wave = toastWaves[this.progress]
          if (!wave || -prev.p.z >= wave.s || s < wave.s) return
          if (!within) return this.miss('Stay in the bakery lane, 6–26 m high', g.start)
          if (!safeSlice(f.p.x, y, wave))
            return this.miss(
              wave.kind === 'under'
                ? 'Buttered! Duck below 18 m'
                : wave.kind === 'left'
                  ? 'Buttered! Pass the first slice on the left'
                  : 'Buttered! Fly between the last two slices',
              g.start,
            )
          this.progress++
          break
        }
        case 'lift':
          if (within) this.progress += Math.max(0, weather.sample(f.p, time, air).y) * DT
          break
        case 'egg':
          this.progress = within && Math.abs(bank) <= wingLevel && y >= 32 ? this.progress + DT : 0
          break
        case 'speed':
          this.progress = within && f.speed >= speedLimit ? this.progress + DT : 0
          break
        case 'pelican':
          // The bill follows the height of a high approach. Passing above the
          // pelican with level wings cannot earn an escape.
          if (!this.stage && within) {
            this.aim = Math.max(41, Math.min(g.y + g.h, y + 5))
            this.stage = 1
          }
          this.progress = within ? clamp((y - 30) / (this.aim - 30)) : 0
          if (this.progress === 1 && f.v.y <= 0) return
          break
        case 'parade': {
          const direction = this.progress % 2 ? -1 : 1
          if (
            time - this.waveAt > bankTime &&
            within &&
            direction * bank > minBank &&
            direction * (f.wings[1].twist - f.wings[0].twist) > 1
          ) {
            this.progress++
            this.waveAt = time
          }
          break
        }
        case 'bowl': {
          const front = s + eggLead
          this.aim = bowlingX(f)
          if (within && Math.abs(this.aim - g.x) < 10) this.progress = Math.min(32, this.progress + ds)
          if (-prev.p.z + eggLead < pinsAt && front >= pinsAt) {
            if (within && this.progress >= 32 && Math.abs(this.aim - g.x) < 7) return 'clear'
            return this.miss('Steer the egg down the middle of the lane', g.start)
          }
          return
        }
        case 'owl':
          this.progress =
            within && watching(f, time) ? this.progress + DT : Math.max(0, this.progress - DT * 2)
          break
        case 'pig': {
          const separation = Math.abs(f.p.x - g.x)
          // Pull the tether tight before unbuckling the pack.
          if (Math.abs(y - g.y) > g.h || -f.v.z < 6) this.progress = 0
          else if (!within) this.progress = clamp((pigLine - separation) / (pigLine - g.w))
          else this.progress = Math.max(1, this.progress) + DT
          break
        }
        case 'charge':
          if (within) this.progress += DT * f.wings.reduce((total, w) => total + w.effort, 0)
          break
        case 'judges':
          if (!within) break
          // The judges score descent, a clean glide and a level finish.
          if (this.stage === 0 && f.v.y < -0.5) this.stage = 1
          if (this.stage === 1) {
            this.progress = open ? this.progress + DT : 0
            if (this.progress >= 2) this.stage = 2
          } else if (this.stage === 2) {
            this.progress = Math.abs(bank) < wingLevel && open && y <= 42 ? this.progress + DT : 2
          }
          break
        case 'bow':
          if (within && y < 21 && f.v.y < 0) this.stage = 1
          if (this.stage) this.progress = within && y < 21 ? this.progress + DT : 0
          break
        case 'order':
          // One distinct beak dip and recovery on the fries side of the menu.
          if (!within || -f.v.z < 6) this.progress = 0
          else if (this.progress < 1)
            this.progress = f.balance <= -1 ? Math.min(1, this.progress + DT / nod.down) : 0
          else this.progress = f.balance >= 0 ? Math.min(2, this.progress + DT / nod.up) : 1
          break
        case 'crown':
          if (!within || time - this.beatAt > 1.35) this.progress = 0
          if (!within) {
            this.armed = false
            break
          }
          if (f.wings.every((w) => w.stroke > 0.75)) this.armed = true
          if (open && this.armed) {
            const gap = time - this.beatAt
            this.progress = gap >= 0.36 && gap <= 1.35 ? this.progress + 1 : 1
            this.armed = false
            this.beatAt = time
          }
          break
      }
      if (this.progress >= progressNeeded(g)) return 'clear'
      return
    }
    if (Math.abs(z) > (kind === 'bridge' ? windStart : 90) || !nearLane(g, f.p)) {
      this.passage = 0
      this.progress = 0
      return
    }
    if (kind === 'pop' || kind === 'bell') {
      if (Math.min(Math.abs(z), Math.abs(was)) < 2 && collected(g, time, probes)) return 'clear'
      if (Math.abs(was) <= 2 && Math.abs(z) > 2)
        return this.miss(kind === 'pop' ? 'Missed the balloons' : 'Missed the ribbons')
      return
    }
    const within = inside(g, f.p, target(g, time, b))
    if (kind === 'drone' || kind === 'bridge') {
      const depth = kind === 'bridge' ? 12 : chaseDepth
      if (kind === 'bridge' && within && this.progress < progressNeeded(g)) {
        // Bank or yaw into the crosswind to cancel drift on the approach.
        const crosswind = weather.sample(f.p, time, air).x
        const heading = a.set(0, 0, -1).applyQuaternion(f.q).x
        if (Math.abs(f.v.x) < 2 && (Math.abs(crosswind) < 0.25 || heading * crosswind < 0))
          this.progress += DT
      }
      if (Math.abs(was) > depth && Math.abs(z) <= depth) this.passage = within ? Math.sign(was) : 0
      if (Math.abs(z) <= depth && !within) this.passage = 0
      if (Math.abs(was) <= depth && Math.abs(z) > depth) {
        if (z * this.passage < 0) {
          if (this.progress < progressNeeded(g)) return this.miss('Face into the wind to stop drifting')
          return 'clear'
        }
        return this.miss(
          kind === 'drone' ? 'Stay inside the net tunnel' : 'Go below the road between the pylons',
        )
      }
      return
    }
    if (kind === 'gap') this.progress = Math.abs(bank) < Math.sin(14 * rad) ? this.progress + DT : 0
    if (z * was > 0 || z === was) return
    if (kind === 'gap' && this.progress < 0.65) return this.miss('Level the wings a little earlier')
    if (kind === 'kite' && !this.banked) return this.miss('Bank left first')
    const crossing = a.lerpVectors(prev.p, f.p, clamp(was / (was - z)))
    if (!inside(g, crossing, b))
      return this.miss(
        Math.abs(crossing.x - b.x) > g.w ? 'Wide of the mark' : crossing.y < b.y ? 'Too low' : 'Too high',
      )
    return 'clear'
  }
}

export const retry: Partial<Record<Gate['kind'], string>> = {
  photo: 'Glide level with both wings open',
  veil: 'Turn left and keep moving out to sea',
  skim: 'Stay low over water for the full run',
  coaster: 'Get above the pier before diving',
  quiet: 'Release the stroke before the seals',
  sneeze: 'Brake with both wings, then release under the spray',
  hat: 'Pass the captain low and close',
  ski: 'Pull the rope tight, then flap to launch the squid',
  slalom: 'Turn right through the boats, then bank left',
  flock: 'Stay with the gulls and keep up',
  toast: 'Return to the first toast volley',
  lift: 'Follow the rising arrows closer to the wall',
  egg: 'Keep the egg level at 32 m or higher',
  speed: 'Dive for speed near the camera',
  pelican: 'Climb clear of the bill',
  parade: 'Wait for each wave, then bank the other way',
  bowl: 'Keep the egg on the lane until the pins',
  owl: 'Turn your beak towards the eyes',
  pig: 'Get closer to the pig for four seconds',
  charge: 'Let your wings open between strokes',
  judges: 'Glide level below 42 m for the judges',
  crown: 'Let the wings open between all six beats',
  bow: 'Dip below 21 m before the king',
  order: 'Dip and raise your beak beside the fries',
}
const requirements: Partial<Record<Gate['kind'], number>> = {
  bridge: 3,
  dessert: 1,
  photo: 0.8,
  veil: 20,
  skim: 108,
  coaster: 3,
  sneeze: 2,
  hat: 1.8,
  ski: towLength,
  toast: 3,
  egg: 5,
  speed: 1,
  pelican: 1,
  bowl: 32,
  owl: 6,
  pig: 5,
  judges: 5,
  bow: 5,
  order: 2,
  quiet: 62,
  slalom: 3,
  flock: 20,
  lift: 12,
  parade: 4,
  charge: loadNeeded,
  rocket: 1000,
  dive: 1000,
  crown: 6,
  escape: 1,
}
export const progressNeeded = (g: Gate) => (g.kind === 'race' ? g.s - g.start! : (requirements[g.kind] ?? 0))
// All five rivals run their own pace. The lead goose sprints out of the blocks.
export const gooseSprint = 21
export function gooseDistance(seconds: number, rank = 0) {
  const kick = Math.max(0, seconds - gooseSprint)
  return (
    seconds * (17.2 - rank * 0.24) +
    16 * (1 - Math.exp(-seconds * 0.72)) +
    2.9 * (kick - 1 + Math.exp(-kick)) -
    rank * 0.95
  )
}
