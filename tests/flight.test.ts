import test from 'node:test'
import assert from 'node:assert/strict'
import R from '@dimforge/rapier3d-compat'
import { Flight, tune, polar } from '../src/sim/flight'
import { Key, Keys } from '../src/sim/input'
import { V, DT } from '../src/sim/common'
import { dispatch } from '../tools/replay'
import { trial, turnTrial, intoWind } from '../tools/lab'
import { Weather, shore } from '../src/sim/coast'
await R.init()

test('press duration, lower stop, recovery, folding and independent twist', () => {
  const f = new Flight(),
    keys = new Keys()
  let tick = 0
  const advance = (n: number) => {
    for (let j = 0; j < n; j++) f.step(keys.mask, tick++ * DT)
  }
  keys.set('Space', true)
  advance(8)
  const w = f.wings[0]
  assert.ok(w.stroke > 0.4 && w.stroke < 0.55)
  assert.equal(f.wings[1].stroke, w.stroke)
  assert.equal(f.fan, 0)
  keys.set('Space', false)
  advance(4)
  assert.ok(w.fold > 0 && w.stroke < 0.4)
  keys.set('KeyJ', true)
  keys.set('Space', true)
  advance(28)
  assert.equal(w.stroke, 1)
  assert.ok(w.twist > 4)
  assert.equal(f.wings[1].twist, 0)
  assert.equal(f.wings[1].stroke, 1)
  advance(2)
  assert.equal(w.rate, 0)
  keys.clear()
  advance(50)
  assert.equal(w.stroke + w.fold + w.twist, 0)
  f.free()
})
test('tail balance persists, simultaneous keys cancel and fan changes drag without clearing balance', () => {
  const keys = new Keys(),
    f = new Flight()
  dispatch(keys, Key.W)
  for (let i = 0; i < 32; i++) f.step(keys.mask, DT * i)
  const retained = f.balance
  assert.ok(retained > 2)
  keys.set('KeyS', true)
  keys.set('KeyA', true)
  for (let i = 32; i < 89; i++) f.step(keys.mask, DT * i)
  assert.equal(f.balance, retained)
  assert.equal(f.fan, 1)
  assert.equal(f.steer, -1)
  assert.ok(f.work < 1e-10) // roundoff from the moving mass and panel positions
  keys.set('KeyD', true)
  for (let i = 89; i < 150; i++) f.step(keys.mask, DT * i)
  assert.equal(f.steer, 0)
  assert.equal(f.fan, 0)
  assert.equal(f.balance, retained)
  dispatch(keys, Key.S)
  for (let i = 150; i < 387; i++) f.step(keys.mask, DT * i)
  assert.equal(f.balance, -tune.balanceMax)
  f.free()
  const a = new Flight(),
    b = new Flight()
  a.fan = 1
  keys.clear()
  a.step(keys.mask, 0)
  b.step(keys.mask, 0)
  assert.ok(a.panels[6].force.length() > 1.5 * b.panels[6].force.length())
  const flow = new V(0, -0.7, -11.7).normalize()
  const extraDrag = b.force.dot(flow) - a.force.dot(flow)
  assert.ok(extraDrag > 0.38 && extraDrag < 0.8)
  assert.ok(a.v.length() < b.v.length())
  a.free()
  b.free()
})
test('glide settles and a measured bilateral cycle performs useful work', () => {
  const glide = trial('glide'),
    stroke = trial('cruise'),
    wing = trial('left')
  assert.ok(glide.sink > 0.62 && glide.sink < 1 && glide.airspeed > 10 && glide.airspeed < 13)
  assert.ok(stroke.height > 6 && stroke.work > glide.work && stroke.maxRoll < 0.01)
  assert.ok(wing.maxRoll > 15 && wing.work === 0 && wing.height < stroke.height)
})
test('steering sweeps, twists and fans the same tail that feels the airflow, then relaxes', () => {
  for (const direction of [-1, 1]) {
    const f = new Flight(),
      keys = new Keys()
    const tip = () => f.tailPoint(1, 0, new V())
    const width = () => f.tailPoint(1, 1, new V()).distanceTo(f.tailPoint(1, -1, new V()))
    const folded = width()
    keys.set(direction > 0 ? 'KeyD' : 'KeyA', true)
    for (let i = 0; i < 48; i++) {
      f.step(keys.mask, i * DT)
      if (i === 10) assert.ok(f.steer * direction > 0 && f.steer * direction < 0.5)
    }
    assert.equal(f.steer, direction)
    assert.ok(tip().x * direction > 0.05 && width() > folded * 2)
    assert.ok((f.tailPoint(1, 1, new V()).y - f.tailPoint(1, -1, new V()).y) * direction > 0.2)
    assert.deepEqual(f.panels[7].center, f.tailPoint(0.58, 0, new V()).sub(f.cg))
    assert.ok(f.panels[7].force.x * direction < 0)
    assert.ok(f.omega.y * direction < 0 && f.work === 0 && f.balance === 0)
    keys.clear()
    for (let i = 48; i < 108; i++) f.step(keys.mask, i * DT)
    assert.equal(f.steer, 0)
    assert.equal(f.fan, 0)
    assert.equal(tip().x, 0)
    f.free()
  }
})
test('steady yaw authority comes from dynamic pressure and vanishes without flow', () => {
  function lateralForce(speed: number) {
    const f = new Flight()
    f.steer = f.fan = 1
    f.launch(new V(0, 60, 0), new V(0, 0, -speed))
    f.step(Key.D, 0)
    const force = -f.panels[7].force.x
    f.free()
    return force
  }
  assert.ok(lateralForce(0) === 0)
  const low = lateralForce(6)
  assert.ok(low > 0 && Math.abs(lateralForce(12) / low - 4) < 1e-6)
})
test('appropriate tail input corrects adverse yaw in a bank on either side', () => {
  for (const right of [false, true]) {
    const wing = turnTrial(right, false),
      turn = turnTrial(right, true)
    const sign = right ? 1 : -1
    assert.ok(wing.beak * sign < 0 && wing.track * sign > 0)
    assert.ok(turn.beak * sign > 0 && turn.track * sign > 0 && turn.bank * sign > 10)
    assert.ok(Math.abs(turn.slip) < 1 && turn.meanSlip < wing.meanSlip / 2)
    assert.equal(turn.work, 0)
    assert.ok(turn.changeEnergy < 0)
  }
})
test('the same strokes make progress in a headwind, balance trades climb for speed', () => {
  const calm = intoWind(0, 0),
    wind = intoWind(5, 0),
    fast = intoWind(5, 60)
  assert.ok(Math.abs(calm.height - wind.height) < 0.001)
  assert.ok(Math.abs(calm.distance - wind.distance - 150) < 0.001)
  assert.ok(wind.height > 10 && wind.groundSpeed > 5)
  assert.ok(fast.groundSpeed > 8 && fast.height > 0 && fast.height < wind.height)
})
test('closely spaced taps still work but interrupting recovery reduces efficiency', () => {
  const rhythm = intoWind(0, 0, 18, 60)
  const short = intoWind(0, 0, 18, 36)
  assert.ok(short.height > 0 && short.airspeed > 8)
  assert.ok(short.fatigue > rhythm.fatigue)
  assert.ok(short.height < rhythm.height)
})
test('a stall can be entered and recovered with balance, post-stall curves remain continuous', () => {
  const s = trial('stall')
  assert.ok(s.maxStall > 0.9 && s.stall < 0.1 && s.airspeed > 8)
  for (const x of [-Math.PI, -0.46, -0.235, 0, 0.235, 0.46, Math.PI]) {
    assert.ok(Math.abs(polar(x - 1e-6).cl - polar(x + 1e-6).cl) < 0.0001)
    assert.ok(polar(x).cd > 0)
  }
})
test('fatigue follows effort and leaves reserve control, then decays in a glide', () => {
  const panic = trial('panic'),
    cruise = trial('cruise')
  assert.ok(panic.fatigue > cruise.fatigue && cruise.fatigue > 0 && panic.work > cruise.work)
  const f = new Flight(),
    keys = new Keys()
  f.fatigue = 1
  dispatch(keys, Key.Space)
  for (let i = 0; i < 14; i++) f.step(keys.mask, i * DT)
  assert.ok(f.wings[0].stroke > 0.4 && f.wings[0].stroke < 0.75)
  keys.clear()
  for (let i = 14; i < 1200; i++) f.step(keys.mask, i * DT)
  assert.ok(f.fatigue < 0.87)
  f.free()
})
test('zero, reverse, crossflow and high-speed entry remain finite', () => {
  for (const v of [new V(), new V(0, 1, 21), new V(21, 1, 0.01), new V(0, -49, -20)]) {
    const f = new Flight(),
      keys = new Keys()
    f.launch(new V(0, 100, 0), v)
    for (let j = 0; j < 600; j++) {
      dispatch(keys, (j % 90 < 21 ? Key.Space : 0) | (j % 120 < 60 ? Key.D : Key.A))
      f.step(keys.mask, DT * j)
      assert.ok(Number.isFinite(f.p.length()) && f.v.length() < 61 && f.omega.length() < 220)
    }
    f.free()
  }
})
test('one field produces cross-wing gust gradients, lee sink, ridge and facade lift', () => {
  for (const seed of [73, 98, 851]) {
    const weather = new Weather(seed)
    const at = (d: number, s: number, t: number) => weather.sample(new V(shore(s) + d, 28, -s), t, new V())
    const face = at(-6, 3260, 17)
    assert.ok(face.y > at(-96, 3260, 17).y)
    assert.ok(at(-8, 4250, 12).y > at(52, 4250, 12).y)
    assert.notEqual(at(-7, 3260, 17).y, face.y)
    assert.ok(at(-6, 3260, 17.00001).distanceTo(face) < 0.001)
    assert.deepEqual(new Weather(seed).sample(new V(shore(3260) - 6, 28, -3260), 17, new V()), face)
    const lift = trial('soar', seed),
      flat = trial('flat', seed)
    assert.ok(lift.height > flat.height && lift.work < flat.work && lift.fatigue < flat.fatigue)
  }
})
