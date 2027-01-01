import { boost as goldBoost } from './stunts'
import R from '@dimforge/rapier3d-compat'
import { V, Q, approach, clamp, ease, lerp, DT, rad } from './common'
import { Key } from './input'

export interface Air {
  sample(at: V, t: number, out: V): V
}
export const calm: Air = { sample: (_p, _t, out) => out.set(0, 0, 0) }
export const tune = {
  mass: 0.94,
  density: 1.225,
  gravity: 9.81,
  inertia: new V(0.032, 0.09, 0.068),
  halfSpan: [0.267, 0.258, 0.25],
  area: [0.049, 0.047, 0.033],
  incidence: [5.7, 5.2, 4.1],
  root: [0.075, 0.048, 0.01],
  sweep: [-0.032, 0.016, 0.056],
  up: [0.32, 0.18, 0.025],
  down: [-0.95, -1.07, -1.18],
  strokeTime: 0.137,
  recoverTime: 0.2,
  twistRate: 25,
  twistMax: 11,
  cupDrag: 0.105,
  strokePitch: [5.9, 5.1, 2.7],
  strokeFlex: 0.84,
  recoveryFlex: 0.78,
  stopSettle: 0.025, // seconds for the unloaded feathers to settle at the lower stop
  stopDrag: 0.03,
  unload: 0.084,
  strokeSweep: [0.026, 0.069, 0.059],
  advance: 0.014,
  balanceRate: 9,
  balanceMax: 13,
  tailLength: 0.316,
  tailReach: 0.055,
  rumpMassFraction: 0.105,
  fanTime: 0.27,
  fanDrag: 0.105,
  steerTime: 0.28,
  returnTime: 0.35,
  tailSweep: 12,
  tailCant: 32,
  tailArea: 0.031,
  tailBaseline: 0.93,
  bodyCdA: 0.00245,
  keelHeight: 0.086,
  keelArea: 0.064,
  keelArm: 0.31,
  damping: new V(0.62, 0.34, 0.31),
  stallStart: 13.5,
  stallEnd: 19.5,
  stallTravel: [0.061, 0.052, 0.034],
  bellyCdA: 0.042,
}
// Read-only inputs to the feather rig. Filter at the physics rate so a gust
// between frames still shows up. None of these values feed back into forces.
class PanelResponse {
  pressure = 0
  angle = 0
  separation = 0
  gust = 0
  private meanWind = new V()
  private initial = true
  observeWind(wind: V) {
    // A bank changes the body axes, even in completely uniform wind.
    // Measure fluctuations in world space, before rotating the sample.
    if (this.initial) this.meanWind.copy(wind)
    this.initial = false
    this.meanWind.lerp(wind, DT / 0.18)
    this.gust = lerp(this.gust, wind.distanceTo(this.meanWind), DT / 0.055)
  }
  observeLoad(panel: Surface, normal: V, area: number) {
    this.pressure = lerp(this.pressure, panel.force.dot(normal) / area, DT / 0.045)
    this.angle = lerp(this.angle, Math.abs(panel.alpha), DT / 0.055)
    this.separation = lerp(this.separation, panel.stall, DT / 0.04)
  }
  blend(a: PanelResponse, b: PanelResponse, t: number) {
    this.pressure = lerp(a.pressure, b.pressure, t)
    this.angle = lerp(a.angle, b.angle, t)
    this.separation = lerp(a.separation, b.separation, t)
    this.gust = lerp(a.gust, b.gust, t)
  }
}
export class Wing {
  stroke = 0
  atStop = 0
  fold = 0
  twist = 0
  rate = 0
  effort = 0
  flutter = 0
  buffet = 0
  readonly response = tune.area.map(() => new PanelResponse())
  incidence = tune.incidence.map((a) => a * rad)
  readonly joints = [new V(), new V(), new V(), new V()]
  constructor(readonly side: number) {
    this.pose()
  }
  move(down: boolean, twist: boolean, fatigue: number) {
    const last = this.stroke
    this.stroke = approach(
      last,
      +down,
      DT * (down ? (1 - 0.32 * fatigue) / tune.strokeTime : 1 / tune.recoverTime),
    )
    this.rate = (this.stroke - last) / DT
    this.atStop = this.stroke === 1 ? this.atStop + 1 : 0
    this.fold = approach(this.fold, down ? 0 : Math.min(1, this.stroke * 3), DT * 10)
    this.twist = approach(this.twist, +twist * tune.twistMax, DT * tune.twistRate * (twist ? 1 : 1.45))
    this.pose()
  }
  pose() {
    const { root, up, down, halfSpan, sweep } = tune
    // Reach forward at the top, sweep aft through the power stroke. The
    // pressure centre follows the skeleton on the way back as the wrist folds.
    const reach = tune.advance * Math.sin(Math.PI * this.stroke ** 0.48)
    this.joints[0].set(root[0] * this.side, root[1], root[2] - reach)
    for (let j = 0; j < 3; j++) {
      const a = lerp(up[j], down[j], this.stroke) + this.fold * [0.21, -0.6, 0.15][j],
        span = halfSpan[j] * (1 - this.fold * [0.04, 0.35, 0.44][j])
      this.joints[j + 1]
        .set(
          this.side * span * Math.cos(a),
          span * Math.sin(a),
          sweep[j] + tune.strokeSweep[j] * this.stroke ** 2 + this.fold * [-0.025, -0.04, -0.015][j],
        )
        .add(this.joints[j])
    }
  }
}
export class Pose {
  p = new V()
  q = new Q()
  // Air streaming past the torso in body axes, +Z toward the tail (m/s).
  flow = new V()
  // p tracks the total centre of mass. cg is its position in the torso rig.
  cg = new V()
  balance = 0
  steer = 0
  fan = 0
  wings = [new Wing(-1), new Wing(1)]
  // Rump, tail feathers and feet shift together. Positive reaches aft and
  // raises the trailing edge. Use the same arc for pressure, drawing and probes.
  tailPoint(u: number, r: number, out: V, width = 0) {
    const a = this.balance / tune.balanceMax
    const spread = r * (0.21 + this.fan * 0.68)
    const reach = (tune.tailLength + a * tune.tailReach) * u * (1 - 0.085 * r * r)
    const length = reach * Math.cos(spread) - width * Math.sin(spread)
    const lateral = 0.051 * r + reach * Math.sin(spread) + width * Math.cos(spread)
    const cant = this.steer * tune.tailCant * rad * ease(0, 0.58, u)
    const sweep = this.steer * tune.tailSweep * rad
    const pitch = (this.balance - tune.tailBaseline) * rad
    const x = lateral * Math.cos(cant)
    return out.set(
      x * Math.cos(sweep) + length * Math.sin(sweep),
      0.016 +
        (0.026 * a + length * Math.sin(pitch)) * (1 + 0.24 * u ** 3) +
        0.008 * (1 - r * r) +
        lateral * Math.sin(cant),
      0.174 + 0.024 * a + length * Math.cos(pitch) * Math.cos(sweep) - x * Math.sin(sweep),
    )
  }
  place(local: V) {
    return local.sub(this.cg).applyQuaternion(this.q).add(this.p)
  }
  blend(a: Pose, b: Pose, t: number) {
    this.p.lerpVectors(a.p, b.p, t)
    this.q.slerpQuaternions(a.q, b.q, t)
    this.flow.lerpVectors(a.flow, b.flow, t)
    this.cg.lerpVectors(a.cg, b.cg, t)
    this.balance = lerp(a.balance, b.balance, t)
    this.steer = lerp(a.steer, b.steer, t)
    this.fan = lerp(a.fan, b.fan, t)
    this.wings.forEach((wing, i) => {
      const l = a.wings[i],
        r = b.wings[i]
      wing.flutter = lerp(l.flutter, r.flutter, t)
      wing.rate = lerp(l.rate, r.rate, t)
      for (let j = 0; j < 3; j++) {
        wing.incidence[j] = lerp(l.incidence[j], r.incidence[j], t)
        wing.response[j].blend(l.response[j], r.response[j], t)
      }
      wing.stroke = lerp(l.stroke, r.stroke, t)
      wing.twist = lerp(l.twist, r.twist, t)
      wing.fold = lerp(l.fold, r.fold, t)
      for (let j = 0; j < 4; j++) wing.joints[j].lerpVectors(l.joints[j], r.joints[j], t)
    })
    return this
  }
}
const neckYaw = new Q(),
  headUp = new V(0, 1, 0)
export function headPose(b: Pose, out: Q, look = 0) {
  const { x, y, z, w } = b.q
  const yaw = Math.atan2(2 * (w * y + x * z), 1 - 2 * (x * x + y * y))
  neckYaw.setFromAxisAngle(headUp, yaw + look)
  return out.copy(b.q).invert().multiply(neckYaw).slerp(identity, 0.13)
}
export class Surface {
  center = new V()
  joint = new V()
  force = new V()
  alpha = 0
  stall = 0
  incidence = 0
}
export function polar(a: number) {
  // Periodic through fully reversed flow. Smooth separation to a flat-plate approximation.
  const stall = ease(tune.stallStart * rad, tune.stallEnd * rad, Math.abs(a)),
    sn = Math.sin(a)
  return {
    cl: lerp(4.78 * a, 0.76 * Math.sin(2 * a), stall),
    cd: lerp(0.016 + 0.042 * (4.78 * a) ** 2, 0.14 + 1.58 * sn * sn, stall),
    stall,
  }
}
const zero = new V(),
  identity = new Q()
const cross = new V(),
  motion = new V(),
  shift = new V(),
  air = new V(),
  wind = new V(),
  offset = new V(),
  normal = new V(),
  lift = new V(),
  worldPos = new V(),
  span = new V(),
  inv = new Q()
const forward = new V(0, 0, -1),
  right = new V(1, 0, 0)
// Body axes: right +X, up +Y, beak -Z. All panel arithmetic in body coordinates.
// Rapier alone integrates linear and angular momentum. Shift its origin in 32 m cells.
export class Flight extends Pose {
  world = new R.World({ x: 0, y: -tune.gravity, z: 0 })
  rigid: R.RigidBody
  origin = new V()
  v = new V()
  omega = new V()
  force = new V()
  moment = new V()
  // Panels 6 and 7 are the horizontal and lateral projections of the same fan.
  panels = Array.from({ length: 8 }, () => new Surface())
  fatigue = 0
  work = 0
  // The experimental pack entrains air around the bird. Its exhaust gives
  // the body the same acceleration as the change in slipstream velocity.
  // All panels still see the full differential weather and joint velocity.
  readonly jet = new V()
  venting = false
  gold = 0
  burst = 0
  private previousJet = new V()
  speed = 0
  slip = 0
  private chestFlow = 0
  separation = 0
  // Instantaneous power terms in watts. The ledger observes the loads. Only
  // Rapier advances the body. Lift by itself does no work in local airflow.
  power = { wings: 0, posture: 0, wind: 0, losses: 0 }
  // A complete beat normally reaches the stop. Reserve coaching for a
  // further fifth of a second spent with both wings motionless.
  get wingsHeldDown() {
    return this.wings.every((w) => (w.atStop - 1) * DT >= 0.2)
  }
  get energy() {
    const { omega, p, v } = this
    return (
      tune.mass * (tune.gravity * p.y + 0.5 * v.lengthSq()) +
      0.5 * cross.copy(omega).multiply(tune.inertia).dot(omega)
    )
  }
  constructor(public field: Air = calm) {
    super()
    this.world.timestep = DT
    this.rigid = this.world.createRigidBody(
      R.RigidBodyDesc.dynamic()
        .setCanSleep(false)
        .setAdditionalMassProperties(tune.mass, zero, tune.inertia, identity),
    )
    this.world.createCollider(
      R.ColliderDesc.ball(0.115).setDensity(0).setRestitution(0.31).setFriction(0.72),
      this.rigid,
    )
    this.launch(new V(0, 60, 0), new V(0, -0.7, -11.7))
  }
  launch(p: V, v: V, q = identity) {
    this.p.copy(p)
    this.v.copy(v)
    this.q.copy(q)
    this.origin.set(0, 0, 0)
    this.rigid.setTranslation(p, true)
    this.rigid.setRotation(q, true)
    this.rigid.setLinvel(v, true)
    this.rigid.setAngvel(zero, true)
    this.omega.setScalar(0)
    this.wings.forEach((w, i) => {
      for (let j = 0; j < 3; j++) {
        const panel = this.panels[i * 3 + j]
        panel.joint.lerpVectors(w.joints[j], w.joints[j + 1], 0.5).sub(this.cg)
        panel.center.copy(panel.joint)
      }
    })
    this.tailPoint(0.58, 0, this.panels[6].center).sub(this.cg)
    this.panels[7].center.copy(this.panels[6].center)
  }
  private local(s: Surface, t: number) {
    worldPos.copy(s.center).applyQuaternion(this.q).add(this.p)
    this.field.sample(worldPos, t, wind).add(this.jet)
    air
      .subVectors(this.v, wind)
      .applyQuaternion(inv)
      .add(cross.crossVectors(this.omega, s.center))
      .add(motion)
  }
  private load(s: Surface, area: number, incidence: number, compliance: number, extraDrag = 0) {
    normal.crossVectors(span, forward).normalize()
    const ahead = -air.z,
      up = air.dot(normal),
      planar = Math.hypot(ahead, up)
    const inflow = Math.atan2(-up, ahead)
    // A beating wing yields to inflow. Faster sections also wash out a
    // little more than the shoulder under load (e.g. the outside of a turn).
    // Compare the ambient chordwise speeds, excluding the joint's own sweep.
    const excess = ahead + motion.z - this.chestFlow
    const flex = clamp(inflow, -0.8, 0.8) + clamp(excess * tune.unload, -0.05, 0.13)
    s.incidence = incidence - flex * compliance
    const angle = inflow + s.incidence
    s.alpha = Math.atan2(Math.sin(angle), Math.cos(angle))
    const { cl, cd, stall } = polar(s.alpha)
    s.stall = stall
    const q = 0.5 * tune.density * area * Math.min(planar, 48) ** 2
    lift.crossVectors(span, air).normalize()
    s.force
      .copy(lift)
      .multiplyScalar(q * cl)
      .addScaledVector(air, (-q * (cd + extraDrag)) / Math.max(0.01, air.length()))
    this.force.add(s.force)
    this.moment.add(cross.crossVectors(s.center, s.force))
    this.power.wind += s.force.dot(wind.applyQuaternion(inv))
    this.power.losses += q * (cd + extraDrag) * air.length()
  }
  step(mask: number, t: number, pack = false, golden = false, hot = false) {
    this.previousJet.copy(this.jet)
    const trim = Number(Boolean(mask & Key.W)) - Number(Boolean(mask & Key.S))
    // Twin reversible jets. Both need time to spool and to brake.
    this.venting = hot && !(mask & Key.W)
    const vertical = hot ? 0 : trim > 0 ? 36 * (1 - ease(1100, 1200, this.p.y)) : trim < 0 ? -46 : 0
    this.jet.y = approach(this.jet.y, pack ? vertical : golden ? -this.jet.z * 0.08 : 0, DT * 10)
    // Three deep strokes store enough energy for a glide.
    // Repeated strokes against an open valve spill the stored boost.
    const strokeRate = Math.max(0, this.wings[0].rate)
    if (!golden) {
      this.gold = this.burst = 0
    } else if (this.burst > 0) {
      this.burst = Math.max(0, this.burst - DT * (1 + strokeRate * 0.6))
    } else {
      this.gold = this.wingsHeldDown ? Math.max(0, this.gold - 2 * DT) : this.gold + DT * strokeRate
      if (this.gold >= goldBoost.strokes) {
        this.burst = goldBoost.seconds
        this.gold = 0
      }
    }
    const boost = this.burst > 0 ? 9 : this.gold * 1.6
    this.jet.z = approach(this.jet.z, -boost, DT * 9)

    const { rigid, world } = this
    inv.copy(this.q).invert()
    this.field.sample(this.p, t, wind).add(this.jet)
    air.subVectors(this.v, wind).applyQuaternion(inv)
    this.flow.copy(air).negate()
    this.chestFlow = -air.z
    this.speed = air.length()
    this.slip = Math.atan2(air.x, Math.hypot(air.y, air.z))
    this.separation = 0
    const pressure = 0.5 * tune.density * Math.min(48, this.speed)
    this.force.copy(air).multiplyScalar(-tune.bodyCdA * pressure)
    // Lateral fuselage & vertical tail drag align the beak with the relative wind.
    const sideways = air.x + tune.keelArm * this.omega.y - tune.keelHeight * this.omega.z
    const side = -pressure * tune.keelArea * sideways
    const bellyFlow = air.y - 0.067 * this.omega.x
    const belly = -0.5 * tune.density * tune.bellyCdA * Math.abs(bellyFlow) * bellyFlow
    const { power } = this
    power.wings = power.posture = 0
    power.losses = -this.force.dot(air) - side * sideways - belly * bellyFlow
    this.force.x += side
    this.force.y += belly
    power.wind = this.force.dot(wind.applyQuaternion(inv))
    this.moment
      .copy(this.omega)
      .multiply(tune.damping)
      .multiplyScalar(-(0.28 + this.speed * 0.069))
    power.losses -= this.moment.dot(this.omega)
    this.moment.y += tune.keelArm * side
    this.moment.z -= tune.keelHeight * side
    this.moment.x -= 0.067 * belly
    // The harness limits tail travel without snapping the rig on pickup.
    const stop = pack ? 1.5 : tune.balanceMax
    const demandTrim = clamp(this.balance + trim * DT * tune.balanceRate, -stop, stop)
    this.balance = approach(this.balance, demandTrim, DT * tune.balanceRate)
    shift.copy(this.cg)
    const aft = this.balance / tune.balanceMax
    this.cg.set(0, 0.054 * aft, 0.063 * aft).multiplyScalar(tune.rumpMassFraction)
    shift.subVectors(this.cg, shift).multiplyScalar(1 / DT)
    const steering = Number(Boolean(mask & Key.D)) - Number(Boolean(mask & Key.A))
    this.steer = approach(this.steer, steering, DT / (steering ? tune.steerTime : tune.returnTime))
    const stroke = Boolean(mask & Key.Space)
    let demand = 0
    for (let i = 0; i < 2; i++) {
      const w = this.wings[i]
      w.move(stroke, Boolean(mask & (i ? Key.K : Key.J)), this.fatigue)
      w.effort = 0
      w.flutter = 0
      // The first tick at the stop still contains the end of the sweep.
      // Once stationary, the steeply lowered feathers yield to local flow.
      // Rigid blades here would magnify a small sideslip with every beat.
      const settled = ease(0, tune.stopSettle, (w.atStop - 1) * DT)
      const drive = clamp(w.rate * tune.strokeTime),
        recovery = clamp(-w.rate * tune.recoverTime)
      // A tired bird still flexes its feathers. A lingering low wing adds
      // profile drag, but only motion drives a power stroke.
      const compliance =
        tune.strokeFlex * (ease(0, 0.62, drive) + settled) + tune.recoveryFlex * ease(0, 0.72, recovery)
      const extraDrag = tune.cupDrag * (w.twist / tune.twistMax) ** 2 + tune.stopDrag * settled
      for (let j = 0; j < 3; j++) {
        const s = this.panels[i * 3 + j]
        motion.copy(s.joint)
        s.joint.lerpVectors(w.joints[j], w.joints[j + 1], 0.5).sub(this.cg)
        motion.subVectors(s.joint, motion).multiplyScalar(1 / DT)
        // Separation moves pressure aft from the quarter chord. A shift in
        // pressure is not wing motion and must never be counted as a stroke.
        s.center.copy(s.joint)
        s.center.z += tune.stallTravel[j] * s.stall
        span.subVectors(w.joints[j + 1], w.joints[j]).multiplyScalar(w.side)
        span.z = 0
        span.normalize()
        this.local(s, t)
        w.response[j].observeWind(wind)
        const incidence = (tune.incidence[j] + w.twist * (0.76 + j * 0.16)) * rad
        this.load(
          s,
          tune.area[j] * (1 - w.fold * (0.14 + 0.26 * j)) * (1 - 0.15 * recovery),
          incidence + tune.strokePitch[j] * rad * drive - recovery * j * 0.019,
          compliance,
          extraDrag,
        )
        w.response[j].observeLoad(s, normal, tune.area[j])
        w.incidence[j] = s.incidence
        w.flutter = Math.max(w.flutter, s.stall)
        const movingMass = s.force.dot(shift)
        const strokePower = -s.force.dot(motion) - movingMass
        power.wings += strokePower
        power.posture += movingMass
        w.effort += Math.max(0, strokePower)
      }
      // Per-wing warning envelope. A one-tick high angle while unfolding a
      // wrist shouldn't flash an alert. Deep separation still shows at low speed.
      w.buffet += (w.flutter - w.buffet) * (w.flutter > w.buffet ? 0.105 : 0.065)
      this.separation = Math.max(this.separation, w.flutter)
      this.work += w.effort * DT
      demand += w.effort + 0.28 * w.rate * w.rate + 0.1 * w.twist
    }
    // Spread feathers in response to the actual pose. At speed the trailing
    // feathers stream back. The same fan changes area, drag and tip clearances.
    const flare = Math.min(this.wings[0].twist, this.wings[1].twist) / tune.twistMax
    const opening = Math.max(ease(0.1, 1, Math.abs(this.steer)), ease(0.32, 1, aft), ease(0.35, 1, flare))
    this.fan = approach(this.fan, opening * (1 - 0.42 * ease(13, 24, this.speed)), DT / tune.fanTime)
    const tail = this.panels[6],
      lateral = this.panels[7]
    motion.copy(tail.center)
    this.tailPoint(0.58, 0, tail.center).sub(this.cg)
    motion.subVectors(tail.center, motion).multiplyScalar(1 / DT)
    span.copy(right)
    this.local(tail, t)
    const area = tune.tailArea * (1 + this.fan * 0.87) * (1 + 0.13 * aft)
    const cant = this.steer * tune.tailCant * rad
    this.load(
      tail,
      area * Math.cos(cant),
      (tune.tailBaseline - this.balance) * rad,
      0,
      tune.fanDrag * this.fan,
    )
    power.posture -= tail.force.dot(motion)
    // A canted, swept fan presents area to side flow. D sweeps the trailing
    // edge right. Its leftward reaction acts aft of the centre of mass.
    // As with pitch, local airflow supplies all of the turning moment.
    lateral.center.copy(tail.center)
    span.set(0, 1, 0)
    this.local(lateral, t)
    this.load(lateral, area * Math.abs(Math.sin(cant)), this.steer * tune.tailSweep * rad, 0)
    power.posture -= lateral.force.dot(motion)
    this.fatigue = clamp(
      this.fatigue +
        DT * (demand * 0.00056 * (1 - this.fatigue) - (0.008 + 0.014 * this.fatigue) / (1 + demand * 0.18)),
    )
    rigid.resetForces(false)
    rigid.resetTorques(false)
    this.force.applyQuaternion(this.q)
    if (!this.previousJet.equals(this.jet)) {
      const thrust = this.previousJet.subVectors(this.jet, this.previousJet).multiplyScalar(tune.mass / DT)
      this.force.add(thrust)
      power.wind += thrust.dot(this.v)
    }
    rigid.addForce(this.force, true)
    rigid.addTorque(this.moment.applyQuaternion(this.q), true)
    world.step()
    this.read()
  }
  read() {
    const b = this.rigid
    this.p.copy(b.translation())
    if (Math.abs(this.p.z) > 32 || Math.abs(this.p.x) > 32 || Math.abs(this.p.y) > 32) {
      const delta = offset.copy(this.p).divideScalar(32).round().multiplyScalar(32)
      this.origin.add(delta)
      this.p.sub(delta)
      b.setTranslation(this.p, true)
    }
    this.p.add(this.origin)
    this.v.copy(b.linvel())
    this.q.copy(b.rotation()).normalize()
    this.omega.copy(b.angvel()).applyQuaternion(inv.copy(this.q).invert())
  }
  free() {
    this.world.free()
  }
}
