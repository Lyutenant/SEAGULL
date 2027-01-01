import R from '@dimforge/rapier3d-compat'
import { V, Q, DT, clamp } from './common'
import { Flight, Pose, headPose } from './flight'
import { Key, Keys } from './input'
import { Weather, nestY, ground } from './coast'
import { course, snack, foodGates, freeFlight, servings } from './course'
import { Tricks, missDistance, progressNeeded } from './tricks'
import { objects, location, solids, block, type Prop } from './props'

export type Phase = 'nest' | 'flying' | 'impact' | 'lost' | 'won'
export type Event =
  'stroke' | 'recover' | 'goal' | 'grab' | 'miss' | 'brush' | 'crash' | 'win' | 'sneeze' | 'whistle'
export type Signal = (ev: Event, n?: number) => void
const a = new V(),
  b = new V(),
  p = new V(),
  q = new V(),
  d = new V(),
  e = new V(),
  hit = new V()
const head = new Q(),
  neck = new V(0, 0.055, -0.18)
export const beak = (bird: Pose, out = new V()) =>
  bird.place(out.set(0, 0.012, -0.238).applyQuaternion(headPose(bird, head)).add(neck))
export const reach = 0.215
// Closest approach in relative coordinates between two swept points.
export function sweep(from: V, to: V, was: V, now: V, offset?: V) {
  d.subVectors(from, was)
  e.subVectors(to, now).sub(d)
  d.addScaledVector(e, clamp(-d.dot(e) / (e.lengthSq() || 1)))
  offset?.copy(d)
  return d.length()
}
const stickBefore = new V(),
  stickAfter = new V(),
  miss = new V()
export function snackDistance(id: number, from: V, to: V, was: V, now: V, offset?: V) {
  let nearest = Infinity
  for (const stick of servings[id]) {
    const gap = sweep(from, to, stickBefore.addVectors(was, stick), stickAfter.addVectors(now, stick), miss)
    if (gap < nearest) {
      nearest = gap
      offset?.copy(miss)
    }
  }
  return nearest
}
// Slab cast against a box inflated by a probe radius. Also covers moving props.
function box(start: V, end: V, w: number, h: number, l: number, r: number) {
  let lo = 0,
    hi = 1
  for (let k = 0; k < 3; k++) {
    const size = 0.5 * (k === 0 ? w : k === 1 ? h : l) + r
    const u = start.getComponent(k) - a.getComponent(k),
      v = end.getComponent(k) - b.getComponent(k)
    if (Math.abs(v - u) < 1e-10) {
      if (Math.abs(u) > size) return false
      continue
    }
    const t = (-size - u) / (v - u),
      tt = (size - u) / (v - u)
    lo = Math.max(lo, Math.min(t, tt))
    hi = Math.min(hi, Math.max(t, tt))
    if (lo > hi) return false
  }
  return true
}
export class Game {
  keys = new Keys()
  bird: Flight
  prev = new Pose()
  phase: Phase = 'nest'
  tick = 0
  index = 0
  distance = 0
  fries = 0
  cause = ''
  missed = false
  tricks = new Tricks()
  impactTicks = 0
  brush = 0
  firstFry = 0
  secondFry = 0
  pending = 0
  private closest = Infinity
  private across = 0
  private above = 0
  weather: Weather
  private probes = Array.from({ length: 20 }, () => ({ start: new V(), end: new V(), r: 0.045 }))
  private nearby: Prop[] = []
  private cell = NaN
  constructor(
    seed: number,
    public signal: Signal = () => {},
  ) {
    this.weather = new Weather(seed)
    this.bird = new Flight(this.weather)
    this.perch()
  }
  get time() {
    return this.tick * DT
  }
  get goal() {
    return course[this.index]
  }
  private perch() {
    this.bird.launch(
      new V(0, nestY, 0),
      new V(-1.02, -0.64, -11.65),
      new Q().setFromAxisAngle(new V(0, 1, 0), 0.14),
    )
    this.prev.blend(this.bird, this.bird, 1)
  }
  reset(seed = this.weather.seed) {
    this.bird.free()
    this.weather = new Weather(seed)
    this.bird = new Flight(this.weather)
    this.keys.clear()
    this.perch()
    this.phase = 'nest'
    this.cause = ''
    this.missed = false
    this.closest = Infinity
    this.tricks = new Tricks()
    this.firstFry =
      this.secondFry =
      this.pending =
      this.tick =
      this.index =
      this.distance =
      this.fries =
      this.impactTicks =
      this.brush =
        0
  }
  step() {
    const f = this.bird,
      m = this.keys.mask
    if (this.phase === 'nest') {
      if (!(m & Key.Space)) return
      this.phase = 'flying'
    }
    if (this.phase === 'impact') {
      this.prev.blend(f, f, 1)
      f.world.step()
      f.read()
      if (++this.impactTicks >= 168) this.phase = 'lost'
      return
    }
    if (this.phase !== 'flying') return
    this.prev.blend(f, f, 1)
    const last = this.time
    const task = this.goal.kind
    f.step(
      m,
      last,
      task === 'rocket' || task === 'dive',
      task === 'race' && this.tricks.racing,
      task === 'rocket' && this.tricks.hot,
    )
    this.tick++
    this.distance += f.p.distanceTo(this.prev.p)
    const rate = f.wings[0].rate,
      previous = this.prev.wings[0].rate
    if (previous <= 0 && rate > 0) this.signal('stroke')
    if (rate < 0 && previous >= 0) this.signal('recover')
    if (this.contact(last)) return
    const g = this.goal
    if (g.food !== undefined) {
      if (this.pending) {
        if (f.p.distanceTo(snack(g.food, this.time, b)) > 1.25) {
          this.pending = 0
          this.fries++
          if (this.fries === 1) this.firstFry = this.tick
          else this.secondFry = this.tick
          this.signal('grab')
          this.advance()
        }
        return
      }
      if (g.kind === 'dessert') {
        const gliding = Math.abs(f.p.z + g.s) < 35 && f.wings.every((w) => w.stroke <= 0.08)
        this.tricks.progress = gliding ? Math.min(progressNeeded(g), this.tricks.progress + DT) : 0
      }
      // Use the same swept measurement as the grab for the near-miss
      // message. A wide seaward circuit is not another attempt.
      if (Math.abs(f.p.z + g.s) < 5) {
        const distance = snackDistance(
          g.food,
          beak(this.prev, p),
          beak(f, q),
          snack(g.food, last, a),
          snack(g.food, this.time, b),
          hit,
        )
        if (distance <= reach && this.tricks.progress >= progressNeeded(g)) {
          this.closest = Infinity
          this.pending = this.tick
          return
        }
        if (distance < this.closest) {
          this.closest = distance
          this.above = hit.y
          this.across = (f.v.x * hit.z - f.v.z * hit.x) / (Math.hypot(f.v.x, f.v.z) || 1)
        }
      } else if (this.closest < Infinity) {
        const gap = this.closest - reach
        this.closest = Infinity
        if (gap < 20) {
          const side =
            Math.abs(this.above) > Math.abs(this.across)
              ? this.above > 0
                ? 'Too high'
                : 'Too low'
              : this.across > 0
                ? 'Too far right'
                : 'Too far left'
          this.tricks.failure =
            gap <= 0
              ? 'Glide for one second before the hand'
              : 'Missed by ' + missDistance(gap) + ' · ' + side
          this.missed = true
          this.signal('miss')
          return
        }
      }
    } else {
      const stage = this.tricks.stage
      const outcome = this.tricks.step(this.index, this.prev, f, this.time, this.weather, this.probes)
      if (stage === 0 && this.tricks.stage === 1) {
        if (task === 'dive') this.signal('whistle')
        if (task === 'sneeze') this.signal('sneeze')
      }
      if (outcome === 'clear') {
        this.advance()
        return
      }
      if (outcome === 'miss') {
        this.missed = true
        this.signal('miss')
        return
      }
      if (this.tricks.drop.flying) return
    }
    if (!this.tricks.passage && !freeFlight(g) && -f.p.z > g.s + 5 && !this.missed) {
      this.missed = true
      this.signal('miss')
    }
  }
  private advance() {
    const old = this.goal
    this.tricks.advance(this.bird, this.time)
    this.index++
    this.missed = false
    if (this.index === course.length) {
      this.phase = 'won'
      this.signal('win')
    } else if (old.food === undefined) this.signal('goal')
  }
  private placeProbes(bird: Pose, key: 'start' | 'end') {
    const pr = this.probes
    bird.place(pr[0][key].setScalar(0))
    pr[0].r = 0.115
    bird.place(pr[1][key].set(0, 0.021, -0.074).applyQuaternion(headPose(bird, head)).add(neck))
    pr[1].r = 0.091
    beak(bird, pr[2][key])
    pr[2].r = 0.026
    bird.place(pr[3][key].set(0, 0, 0.24))
    pr[3].r = 0.06
    for (let side = 0; side < 2; side++)
      for (let i = 0; i < 6; i++) {
        const joints = bird.wings[side].joints,
          j = i >> 1
        bird.place(pr[4 + side * 6 + i][key].lerpVectors(joints[j], joints[j + 1], i % 2 ? 1 : 0.5))
      }
    bird.place(bird.tailPoint(0.53, 0, pr[16][key]))
    for (let i = 17; i <= 19; i++) {
      bird.place(bird.tailPoint(0.94, i - 18, pr[i][key]))
      pr[i].r = 0.022
    }
  }
  private contact(last: number) {
    const f = this.bird,
      s = -f.p.z,
      id = Math.floor(s / block)
    if (this.cell !== id) {
      this.cell = id
      this.nearby = []
      for (let k = id - 2; k <= id + 2; k++) this.nearby.push(...objects(k))
    }
    this.placeProbes(this.prev, 'start')
    this.placeProbes(f, 'end')
    const strike = (i: number, what: string, y: number) => {
      if ((i === 9 || i === 15 || i >= 17) && what !== 'Lunch owner') {
        if (this.tick > this.brush + 22) this.signal('brush', i === 9 ? 0 : i === 15 ? 1 : 2)
        this.brush = this.tick
        return false
      }
      const wing = i >= 16 ? 'Tail · ' : i >= 4 ? (i <= 9 ? 'Left wing · ' : 'Right wing · ') : ''
      this.crash(wing + what, y)
      return true
    }
    {
      for (let i = 0; i < this.probes.length; i++) {
        const { end, r } = this.probes[i],
          g = ground(end.x, -end.z)
        if (
          end.y - r < Math.max(g, 0) &&
          strike(i, g <= 0 ? 'Water' : g < 2 ? 'Sand' : 'Cliff', Math.max(g, 0))
        )
          return true
      }
    }
    for (let j = 0; j < 2; j++) {
      if (Math.abs(s - foodGates[j].s) > 6) continue
      snack(j, last, a)
      snack(j, this.time, b)
      for (const [x, y, w, h, l] of [
        [1.04, -1.06, 0.5, 1.81, 0.53],
        [0.59, -0.48, 0.67, 0.15, 0.19],
        [0.02, -0.4, 0.21, 0.26, 0.19],
      ]) {
        a.x += x
        b.x += x
        a.y += y
        b.y += y
        for (let i = 0; i < this.probes.length; i++) {
          const { start, end, r } = this.probes[i]
          if (box(start, end, w, h, l, r) && strike(i, 'Lunch owner', b.y + h / 2)) return true
        }
        a.x -= x
        b.x -= x
        a.y -= y
        b.y -= y
      }
    }
    for (const o of this.nearby) {
      const margin = o.k === 'beacon' ? 21 : o.k === 'pine' ? 7 : 3.8
      const along = o.k === 'boat' || o.k === 'ferry' ? 34 : margin
      if (
        Math.abs(f.p.y - o.y) > o.h * 0.5 + 5 ||
        Math.abs(f.p.x - o.x) > o.w * 0.5 + margin ||
        Math.abs(s - o.s) > o.l * 0.5 + along
      )
        continue
      for (const [x, y, z, w, h, l] of solids(o)) {
        location(o, last, a)
        location(o, this.time, b)
        a.x += x
        a.y += y
        a.z += z
        b.x += x
        b.y += y
        b.z += z
        if (
          Math.abs(f.p.x - b.x) > w / 2 + 1.4 ||
          Math.abs(f.p.z - b.z) > l / 2 + 1.4 ||
          Math.abs(f.p.y - b.y) > h / 2 + 1.4
        )
          continue
        for (let i = 0; i < this.probes.length; i++) {
          const { start, end, r } = this.probes[i]
          if (box(start, end, w, h, l, r) && strike(i, o.k[0].toUpperCase() + o.k.slice(1), b.y + h / 2))
            return true
        }
      }
    }
    return false
  }
  get lesson() {
    const [left, right] = this.bird.wings
    if (this.goal?.kind === 'dive') return 'The jets need time to reverse. Start pulling up near 170 m.'
    if (this.bird.wingsHeldDown) return 'Both wings stayed down. Release between strokes.'
    if (this.cause.includes('Lunch owner'))
      return 'Cross the top of the carton. Keep your wing clear of the shoulder.'
    if (Math.max(left.buffet, right.buffet) > 0.15)
      return 'The wings stalled. Relax both wings and lower your beak to regain speed.'
    if (this.bird.balance < -3) return 'Weight too far forward. Shift back sooner to pull out.'
    if (this.goal.kind === 'kite')
      return this.tricks.banked
        ? 'Release the bank early. Lift the opposite wing to level out.'
        : 'Make a short left bank, then aim for the opening between the kites.'
    if (this.goal.kind === 'drone')
      return 'Level your wings before the near posts. Hold the glide until both wings clear the far end.'
    if (this.goal.food !== undefined)
      return 'Glide toward the top of the carton, then stroke to climb past the hand.'
    return 'One life. Back to the cliff.'
  }
  private crash(reason: string, height: number) {
    this.phase = 'impact'
    this.cause = reason
    this.keys.clear()
    const f = this.bird,
      body = f.rigid
    body.resetForces(true)
    body.resetTorques(true)
    const v = body.linvel()
    body.setLinvel({ x: v.x * 0.32, y: Math.max(-6, v.y), z: v.z * 0.32 }, true)
    body.setAngvel({ x: 8, y: v.x * 0.5, z: reason.startsWith('Left') ? 8 : -6 }, true)
    hit.copy(f.p).sub(f.origin)
    hit.y = Math.min(height, f.p.y - 0.12) - f.origin.y - 0.5
    f.world.createCollider(
      R.ColliderDesc.cuboid(15, 0.5, 15)
        .setTranslation(hit.x, hit.y, hit.z)
        .setRestitution(reason.includes('Umbrella') ? 0.92 : 0.34),
    )
    this.signal('crash')
  }
}
