import test from 'node:test'
import assert from 'node:assert/strict'
import R from '@dimforge/rapier3d-compat'
import { Flight, polar, tune } from '../src/sim/flight'
import { Key, Keys, defaults, savedCodes } from '../src/sim/input'
import { DT, Q, rad, random, V } from '../src/sim/common'
import { Weather, newWeather } from '../src/sim/coast'
import { projectWind } from '../src/view/instruments'
import { exchange } from '../tools/energy'
import { dispatch } from '../tools/replay'
await R.init()

test('tail, twist and fan never pump mechanical energy in still air', () => {
  for (const name of [
    'coast',
    'tail back',
    'dive',
    'both cupped',
    'rock tail',
    'pulse cups',
    'mixed',
  ] as const) {
    const r = exchange(name)
    assert.ok(r.maxGain < 0, name + ' added energy in a single tick')
    assert.ok(r.delta < -20 && Math.abs(r.work) < 1e-8 && r.flappingWork < 1e-8, name)
    assert.ok(r.gainOverSpeed <= 0, name + ' climbed further than the speed it spent')
    if (name === 'dive') assert.ok(r.speedEnd > r.speed && r.changeHeight < -20)
    if (name === 'tail back' || name === 'both cupped') {
      assert.ok(r.peak > 1 && r.peak < 4 && r.atPeak < r.speed * 0.55)
      assert.ok(r.stallTime > 0.5 && r.stallTime < 2.6 && r.maxSink > 4)
    }
  }
})
test('random unpowered combinations remain dissipative through upset and recovery', () => {
  const keys = new Keys()
  for (const seed of [1, 35, 73, 98, 851]) {
    const f = new Flight(),
      next = random(seed)
    let change = 0
    for (let i = 0; i < 3600; i++) {
      if (i === change) {
        dispatch(keys, Math.floor(next() * Key.Space))
        change += 1 + Math.floor(next() * 160)
      }
      const before = f.energy
      f.step(keys.mask, i * DT)
      assert.ok(f.energy < before, 'seed ' + seed + ' at tick ' + i)
    }
    f.free()
  }
})
test('a paired stroke pitches up and does useful work through the recovery', () => {
  const cycle = exchange('one beat', 0.5)
  assert.ok(cycle.endOfStroke > 3 && cycle.afterRecovery > 1 && cycle.lowest > -0.2)
  assert.ok(cycle.speedEnd > cycle.speed && cycle.work > 5 && cycle.delta > 1)
  assert.ok(Math.abs(cycle.error) < 0.25) // Rapier integration residual in joules
  const run = exchange('beat')
  assert.ok(run.delta > 10 && run.changeHeight > 2 && run.work > run.delta)
})
test('a slightly banked gull can sustain a two-beat rhythm without a growing spiral', () => {
  for (const hold of [18, 20, 24, 30]) {
    const f = new Flight(),
      keys = new Keys(),
      right = new V()
    f.launch(new V(0, 60, 0), new V(0, -0.7, -11.7), new Q().setFromAxisAngle(new V(0, 0, 1), 2 * rad))
    for (let i = 0; i < 12000; i++) {
      dispatch(keys, i % 60 < hold ? Key.Space : 0)
      f.step(keys.mask, i * DT)
      const bank = Math.asin(right.set(1, 0, 0).applyQuaternion(f.q).y) / rad
      assert.ok(Math.abs(bank) < 6 && f.speed > 8.5)
    }
    assert.ok(f.p.y > 80 && f.p.x < -100) // the bank still turns the bird
    f.free()
  }
})
test('uneven Space taps keep the bird flying into a 5 m/s headwind without pitch input', () => {
  // Vary both the press and the gap around an imperfect two beats per second.
  // These are timing seeds. All birds start at the same airspeed in the same wind.
  for (const seed of [73, 74, 75, 76, 77, 78, 79, 80]) {
    const next = random(seed)
    const keys = new Keys()
    const f = new Flight({ sample: (_p, _t, out) => out.set(0, 0, 5) })
    f.launch(new V(0, 60, 0), new V(0, -0.7, -6.7))
    let press = 0,
      release = 0
    for (let tick = 0; tick < 60 / DT; tick++) {
      if (tick === press) {
        press += 51 + Math.floor(next() * 19)
        release = tick + 12 + Math.floor(next() * 13)
      }
      dispatch(keys, tick < release ? Key.Space : 0)
      f.step(keys.mask, tick * DT)
      assert.ok(f.speed > 8 && f.p.y > 59, 'timing seed ' + seed + ' tick ' + tick)
    }
    assert.ok(f.p.y > 85 && -f.p.z > 280)
    f.free()
  }
})
test('J lifts the left wing, K lifts the right, and neither is a stroke', () => {
  for (const code of ['KeyJ', 'KeyK']) {
    const f = new Flight(),
      keys = new Keys()
    keys.set(code, true)
    const direction = code === 'KeyJ' ? 1 : -1
    for (let i = 0; i < 50; i++) {
      if (i === 18) keys.set(code, false)
      f.step(keys.mask, i * DT)
    }
    const right = new V(1, 0, 0).applyQuaternion(f.q)
    assert.ok(right.y * direction < -0.04 && f.p.x * direction > 0)
    assert.equal(f.work, 0)
    f.free()
  }
})
test('separation follows panel angle even in a fast pass', () => {
  const clean = polar(13 * rad),
    separated = polar(20 * rad)
  assert.ok(separated.cl < clean.cl * 0.5 && separated.cd > clean.cd * 4)
  for (const pitch of [0, 18]) {
    const f = new Flight()
    f.launch(new V(0, 60, 0), new V(0, 0, -16), new Q().setFromAxisAngle(new V(1, 0, 0), pitch * rad))
    f.step(0, 0)
    assert.ok(Math.abs(f.speed - 16) < 1e-10)
    for (const p of f.panels.slice(0, 6)) assert.equal(p.stall, pitch ? 1 : 0)
    f.free()
  }
})
test('tail reach, tail load and weight shift follow the same held balance', () => {
  const f = new Flight(),
    keys = new Keys(),
    tip = new V()
  const centred = f.tailPoint(1, 0, new V())
  for (let i = 0; i < 550; i++) {
    dispatch(keys, i < 190 ? Key.W : Key.S)
    f.step(keys.mask, i * DT)
    if (i !== 189 && i !== 549) continue
    const sign = i === 189 ? 1 : -1
    f.tailPoint(1, 0, tip)
    assert.equal(f.balance, sign * tune.balanceMax)
    assert.ok((tip.z - centred.z) * sign > 0.065 && (tip.y - centred.y) * sign > 0.09)
    assert.ok(f.cg.z * sign > 0.006 && f.cg.y * sign > 0.005)
    assert.deepEqual(f.panels[6].center, f.tailPoint(0.58, 0, new V()).sub(f.cg))
  }
  f.free()
})
test('an updraft supplies external work without requiring a flap', () => {
  const f = new Flight({ sample: (_p, _t, out) => out.set(0, 1.5, 0) })
  const start = f.energy
  let wind = 0,
    drag = 0
  for (let i = 0; i < 3600; i++) {
    f.step(0, i * DT)
    wind += f.power.wind * DT
    drag += f.power.losses * DT
  }
  assert.ok(f.p.y > 75 && f.work === 0 && wind > drag)
  assert.ok(Math.abs(f.energy - start - wind + drag) < 1)
  f.free()
})
test('New weather changes the wind pattern and restarting reproduces it', () => {
  const patterns = new Set()
  for (const seed of [0, 1, 2, 3, 63, 73, 98, 851, 99999]) {
    const w = new Weather(seed)
    patterns.add(w.pattern.name)
    const next = new Weather(newWeather(seed, seed))
    assert.notEqual(w.pattern.name, next.pattern.name)
    const p = new V(0, 30, 0)
    assert.deepEqual(next.sample(p, 0, new V()), new Weather(next.seed).sample(p, 0, new V()))
    assert.notDeepEqual(next.sample(p, 0, new V()), w.sample(p, 0, new V()))
  }
  assert.equal(patterns.size, 4)
})
test('wind vane shows where air goes relative to heading, including up and down', () => {
  const up = new V(0, 1, 0)
  const a = projectWind(new V(0, 3, -4), new Q())
  assert.equal(a.speed, 5)
  assert.ok(a.y < a.shadow && a.shadow < 0 && a.direction === 'Ahead')
  const b = projectWind(new V(0, -3, -4), new Q().setFromAxisAngle(up, 90 * rad))
  assert.ok(b.y > b.shadow && b.x > 0 && b.direction === 'Right')
  const still = projectWind(new V(), new Q())
  assert.ok(!still.direction && still.speed === 0 && Number.isFinite(still.y))
})
test('legacy bindings migrate to the seven-key layout, preserving compatible custom bindings', () => {
  const old = ['KeyF', 'KeyJ', 'KeyD', 'KeyK', 'KeyS', 'KeyL', 'Space']
  const previous = ['KeyF', 'KeyJ', 'KeyD', 'KeyK', 'KeyW', 'KeyS', 'Space']
  assert.deepEqual(savedCodes(old, 1), defaults)
  assert.deepEqual(savedCodes(previous, 2), defaults)
  const custom = ['KeyF', 'KeyJ', 'KeyU', 'KeyI', 'ArrowUp', 'ArrowDown', 'Space']
  assert.deepEqual(savedCodes(custom, 2), ['KeyA', 'KeyD', 'KeyU', 'KeyI', 'ArrowUp', 'ArrowDown', 'Space'])
  assert.deepEqual(savedCodes(custom), custom)
  assert.deepEqual(savedCodes(['KeyA', 'KeyA', ...defaults.slice(2)]), defaults)
})
