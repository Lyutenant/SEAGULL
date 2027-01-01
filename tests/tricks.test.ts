import test from 'node:test'
import assert from 'node:assert/strict'
import R from '@dimforge/rapier3d-compat'
import { V, DT, rad } from '../src/sim/common'
import { course, windows, foodGates, target, landingHeight, type Trick } from '../src/sim/course'
import { collected, type Probe } from '../src/sim/collect'
import { Game, reach } from '../src/sim/game'
import { Key } from '../src/sim/input'
import { Drop, Tricks, gooseDistance, photoLimit, chaseDepth } from '../src/sim/tricks'
import { courseLine, instruction } from '../src/view/navigation'
import { flockX } from '../src/sim/stunts'
import { levels } from '../src/audio'
import { dispatch, run } from '../tools/replay'
import { playLesson } from '../tools/lesson'

await R.init()
const first = (k: Trick) => course.find((g) => g.kind === k)!
test('each ordered objective introduces a distinct challenge', () => {
  assert.equal(new Set(course.map((g) => g.kind)).size, course.length)
  assert.deepEqual(new Set(course.map((g) => g.kind)), new Set(Object.keys(windows)))
  assert.equal(new Set(course.map((g) => g.name)).size, course.length)
  assert.equal(foodGates.length, 2)
  assert.deepEqual(
    course.slice(0, 6).map((g) => g.kind),
    ['kite', 'pop', 'gap', 'cat', 'food', 'drone'],
  )

  for (const [i, g] of course.entries()) {
    if (i > 0) {
      const prev = course[i - 1]
      assert.ok(g.s > prev.s)
      assert.ok(g.chapter === prev.chapter || g.chapter === prev.chapter + 1)
    }
    if (g.start !== undefined) assert.ok(g.start < g.s)
  }
})
test('wing control is required for the kite bank even in a gust', () => {
  for (const seed of [1, 2, 73, 98, 851, 973]) {
    const g = new Game(seed)
    for (const mode of ['tap', 'hold', 'repeat', 'turn']) {
      g.reset()
      for (let t = 0; t < 1500 && g.phase !== 'impact'; t++) {
        dispatch(
          g.keys,
          mode === 'turn'
            ? playLesson(t)
            : mode === 'hold' || t < 18 || (mode === 'repeat' && t % 60 < 18)
              ? Key.Space
              : 0,
        )
        g.step()
      }
      if (seed === 73 && mode === 'tap') assert.equal(g.tricks.failure, 'Bank left first')
      if (mode === 'turn' && seed === 73) assert.equal(g.index, 1)
      else if (mode !== 'turn') {
        assert.equal(g.index, 0)
        assert.ok(!g.tricks.banked)
      }
    }
    g.bird.free()
  }
})
test('three real approaches after the fry can trap the drone, miss the net, or hit a post', () => {
  for (const n of [15, 18, 13]) {
    const g = new Game(73)
    let chase = 0
    for (let t = 0; t < 6240 && g.phase !== 'impact'; t++) {
      const mask = t >= 4500 && t < 4540 ? (t < 4500 + n ? Key.A | Key.K : 0) : playLesson(t)
      dispatch(g.keys, mask)
      g.step()
      if (t === 4400) assert.equal(levels(g).rotors, 0)
      if (t === 4950) chase = levels(g).rotors
      if (t === 5850) assert.ok(levels(g).rotors > chase && chase > 0)
    }
    assert.equal(g.fries, 1)
    if (n === 15) {
      assert.equal(g.index, 6)
      assert.equal(levels(g).rotors, 0)
    } else if (n === 18) {
      assert.equal(g.phase, 'flying')
      assert.equal(g.goal.kind, 'drone')
      assert.ok(g.missed)
      assert.match(g.tricks.failure, /tunnel/)
    } else {
      assert.equal(g.phase, 'impact')
      assert.match(g.cause, /wing .*Post/)
      assert.equal(g.index, 5)
    }
    g.reset()
    assert.equal(g.phase, 'nest')
    assert.equal(g.index + g.fries + g.tick + g.tricks.progress + g.tricks.passage, 0)
    assert.equal(g.tricks.racing, false)
    assert.ok(!g.tricks.drop.flying && !g.missed)
    g.bird.free()
  }
})
test('the aiming line tests horizontal and vertical ranges, beak reach, side and reverse travel', () => {
  const g = first('kite')
  const v = new V(0, 0, -12),
    p = new V(0, 0, 0)
  const line = (x: number, y: number, z = -60, gate = g) => courseLine(gate, p, v, new V(x, y, z))
  assert.deepEqual(line(1, g.h - 0.5), { t: 5, side: 0, height: 0, forward: true })
  assert.equal(line(0, g.h + 0.01).height, 1)
  assert.equal(line(0, -g.h - 0.01).height, -1)
  assert.equal(line(-g.w - 0.02, 0).side, -1)
  assert.equal(line(g.w + 0.02, 0).side, 1)
  assert.equal(line(0, 0, 60).forward, false)
  assert.equal(line(0, reach - 0.01, -18, foodGates[1]).height, 0)
  assert.equal(line(0, reach + 0.01, -18, foodGates[1]).height, 1)
  assert.notEqual(line(0.18, 0.17, -18, foodGates[1]).side, 0)
  assert.equal(line(0.18, 0.17, -18, foodGates[0]).side, 0)
  assert.notEqual(line(1.1, 0.12, -18, foodGates[0]).side, 0)
  v.z = 12
  assert.equal(line(20, 0, 60).side, -1)
})
test('after a miss the go-around instruction retires when the mark is ahead again', () => {
  const g = new Game(73)
  g.missed = true
  g.bird.v.set(0, 0, 12)
  assert.match(instruction(g), /Circle back/)
  g.bird.v.z = -12
  assert.match(instruction(g), /left bank/)
  g.bird.free()
})
test('soft items require a swept touch, even with the centre of the opening in reach', () => {
  const g = first('pop'),
    t = 12.5
  const probe = (x: number, y: number): Probe => ({
    start: target(g, t - DT).add(new V(x, y, 2)),
    end: target(g, t).add(new V(x, y, -2)),
    r: 0.026,
  })
  assert.ok(collected(g, t, [probe(0.58, 0)]))
  assert.ok(!collected(g, t, [probe(-g.w + 0.01, g.h - 0.01)]))
  assert.ok(!collected(g, t, []))
  const m = first('bell')
  const p = target(m, t)
  const pass = (x: number, y: number) =>
    collected(m, t, [{ start: p.clone().add(new V(x, y, 2)), end: p.clone().add(new V(x, y, -2)), r: 0.07 }])
  assert.ok(!pass(0, m.h + 1))
  assert.ok(!pass(m.w + 2, 0))
  assert.ok(Array.from({ length: 21 }, (_, i) => i * 0.1 - 1).some((x) => pass(x, 0)))
})
// The following are isolated scoring fixtures. No state placement is used
// in the nest-to-finish replays or the three drone approaches above.
test('a drop inherits speed and crosswind, and lands at the physical target height', () => {
  const g = new Game(73),
    d = new Drop(),
    m = first('cat')
  const f = g.bird
  f.p.set(m.x, m.y, -m.s + 12)
  f.v.set(0, 0, -12)
  d.forecast(m, f, 0, g.weather)
  assert.ok(d.duration > 1 && d.duration < 1.5)
  assert.ok(Math.abs(d.land.y - landingHeight(m)) < 1e-6)
  assert.ok(d.land.x > f.p.x && d.land.z < f.p.z)
  const firstX = d.land.x
  f.v.x = 4
  d.forecast(m, f, 0, g.weather)
  assert.ok(d.land.x > firstX + 4)
  const landing = d.land.clone()
  f.p.set(30, 10, 10)
  f.v.set(-25, 30, 15)
  assert.deepEqual(d.at(d.duration, new V()), landing)
  g.bird.free()
})
test('the beak miss reports the swept gap and side once, then retires on a successful retry', () => {
  const { changes, summary } = run('circuit')
  const notes: string[] = []
  const g = new Game(73, (event) => {
    if (event === 'miss') notes.push(g.tricks.failure)
  })
  let i = 0,
    clearing = false
  for (let t = 0; t < summary.splits.at(-1)!; t++) {
    if (changes[i]?.[0] === t) dispatch(g.keys, changes[i++][1])
    g.step()
    if (g.pending) {
      assert.equal(g.fries, 0)
      assert.equal(instruction(g), 'Clear the hand!')
      clearing = true
    }
  }
  assert.ok(clearing)
  assert.deepEqual(notes, ['Missed by 4 cm · Too far right'])
  assert.equal(g.fries, 1)
  assert.equal(g.tricks.failure, '')
  g.reset()
  assert.equal(g.tricks.failure, '')
  g.bird.free()
})
test('bank and stroke spoil a photo. Quiet, lane, race, lift and net rules test the approach', () => {
  const g = new Game(73)
  const drive = (
    k: Trick,
    opts: { speed?: number; bank?: number; stroke?: boolean; wide?: boolean; length?: number } = {},
  ) => {
    const r = new Tricks(),
      m = first(k),
      f = g.bird
    const speed = opts.speed ?? 12
    f.q.setFromAxisAngle(new V(0, 0, 1), (opts.bank ?? 0) * rad)
    f.wings[0].stroke = opts.stroke ? 0.6 : 0
    f.p.set(m.x, m.y, -m.s + (opts.length ?? (m.start !== undefined ? m.s - m.start + 2 : 46)))
    f.v.set(0, 0, -speed)
    for (let i = 0; i < 9000; i++) {
      g.prev.p.copy(f.p)
      f.p.z -= speed * DT
      if (k === 'flock') f.p.x = flockX(-f.p.z)
      if (opts.wide) f.p.x = m.x + (f.p.z + m.s > 8 ? m.w + 6 : 0)
      const result = r.step(course.indexOf(m), g.prev, f, i * DT, g.weather, [])
      if (result) return result
    }
    return undefined
  }
  assert.equal(drive('photo'), 'clear')
  assert.equal(drive('photo', { bank: photoLimit + 1 }), 'miss')
  assert.equal(drive('photo', { stroke: true }), 'miss')
  assert.equal(drive('quiet', { stroke: true }), 'miss')
  assert.equal(drive('quiet'), 'clear')
  for (const k of ['flock', 'skim'] as const) {
    assert.equal(drive(k, { wide: true }), 'miss')
    assert.equal(drive(k), 'clear')
  }
  assert.equal(drive('race', { speed: 12 }), 'miss')
  assert.equal(drive('race', { speed: 19 }), 'clear')
  assert.equal(drive('race', { length: 20 }), undefined)
  assert.ok(gooseDistance(8) > gooseDistance(8, 4))
  assert.equal(drive('drone', { length: chaseDepth - 1 }), 'miss')
  assert.equal(drive('drone'), 'clear')
  assert.equal(drive('bridge'), 'miss')
  assert.equal(drive('lift', { length: 0.5 }), 'miss')
  g.bird.free()
})

test('miss a trick, fly a full seaward circuit and take it on the next pass on ordinary keys', () => {
  for (const kind of ['kite', 'pop', 'cat', 'drone'] as const) {
    const mode = 'loop-' + kind
    const { summary, changes } = run(mode)
    const m = first(kind)
    assert.equal(summary.phase, 'flying')
    assert.equal(summary.index, course.indexOf(m) + 1)
    assert.deepEqual(summary.events.slice(-2), ['miss', 'goal'])
    assert.equal(summary.events.filter((e) => e === 'miss').length, 1)
    assert.ok(summary.position[2] < -m.s - 34)
    const g = new Game(73)
    let i = 0,
      offshore = false,
      landings = 0,
      previous = false
    const end = Math.round(summary.time / DT)
    for (let t = 0; t < end; t++) {
      if (changes[i]?.[0] === t) dispatch(g.keys, changes[i++][1])
      g.step()
      if (
        g.goal === m &&
        g.missed &&
        g.bird.v.z > 0 &&
        Math.abs(g.bird.p.z + m.s) < 2 &&
        m.x - g.bird.p.x > 90
      ) {
        offshore = true
        assert.ok(!g.tricks.drop.flying)
      }
      if (g.tricks.drop.flying && !previous) landings++
      previous = g.tricks.drop.flying
    }
    assert.equal(i, changes.length)
    assert.ok(offshore)
    assert.equal(landings, kind === 'cat' ? 2 : kind === 'drone' ? 1 : 0)
    assert.equal(g.index, summary.index)
    assert.equal(g.missed, false)
    assert.equal(g.distance, summary.distance)
    g.bird.free()
  }
})

test('crossing a landmark cannot replace the manoeuvre, charge, rhythm or pullout', () => {
  const g = new Game(73)
  const f = g.bird
  for (const kind of [
    'photo',
    'skim',
    'coaster',
    'quiet',
    'slalom',
    'flock',
    'lift',
    'parade',
    'charge',
    'rocket',
    'dive',
    'crown',
    'race',
  ] as const) {
    const m = first(kind)
    const r = new Tricks()
    g.prev.p.set(m.x, m.y, -m.s + 0.05)
    f.p.set(m.x, m.y, -m.s - 0.05)
    f.v.set(0, 0, -12)
    assert.notEqual(r.step(course.indexOf(m), g.prev, f, 1, g.weather, []), 'clear', kind)
  }
  g.bird.free()
})

test('a held stroke cannot turn the bird gold, a broken rhythm starts a fresh count', () => {
  const g = new Game(73),
    m = first('crown'),
    r = g.tricks
  const f = g.bird
  f.p.set(m.x, m.y, -m.start! - 10)
  g.prev.p.copy(f.p)
  function cycle(t: number, stroke: number) {
    for (const w of f.wings) w.stroke = stroke
    return r.step(course.indexOf(m), g.prev, f, t, g.weather, [])
  }
  for (let i = 0; i < 900; i++) assert.equal(cycle(i * DT, 1), undefined)
  cycle(8, 0)
  assert.equal(r.progress, 1)
  cycle(9.5, 1)
  assert.equal(r.progress, 0)
  for (let i = 0; i < 6; i++) {
    cycle(10 + i * 0.5, 1)
    assert.equal(cycle(10.22 + i * 0.5, 0), i === 5 ? 'clear' : undefined)
  }
  g.bird.free()
})

test('the fastest goose can win, and a fresh start resets the race clock', () => {
  const g = new Game(73),
    m = first('race'),
    r = g.tricks
  const step = (s: number, t: number) => {
    g.prev.p.copy(g.bird.p)
    g.bird.p.set(m.x, m.y, -s)
    return r.step(course.indexOf(m), g.prev, g.bird, t, g.weather, [])
  }
  const start = m.start!
  step(start - 1, 10)
  step(start, 11)
  assert.ok(r.racing)
  assert.equal(step(m.s - 2, 58), 'miss')
  assert.ok(!r.racing)
  assert.equal(step(m.s, 59), undefined)
  step(start - 1, 130)
  step(start, 131)
  assert.equal(r.raceTime, 131)
  assert.equal(step(m.s, 166), 'clear')
  g.bird.free()
})

test('the duck chorus needs alternating wing inputs with time for each wave', () => {
  const game = new Game(73)
  const f = game.bird,
    m = first('parade')
  f.p.set(m.x, m.y, -m.start! - 10)
  game.prev.p.copy(f.p)
  function bank(t: number, sign: number, twist = true) {
    f.q.setFromAxisAngle(new V(0, 0, 1), sign * 8 * rad)
    f.wings[0].twist = twist && sign < 0 ? 4 : 0
    f.wings[1].twist = twist && sign > 0 ? 4 : 0
    return game.tricks.step(course.indexOf(m), game.prev, f, t, game.weather, [])
  }
  bank(1, 1, false)
  assert.equal(game.tricks.progress, 0)
  bank(2, 1)
  bank(3, -1)
  bank(6, 1)
  assert.equal(game.tricks.progress, 1)
  bank(7, -1)
  bank(11, 1)
  assert.equal(bank(15, -1), 'clear')
  game.bird.free()
})

test('reversing the pack takes time and a held stroke cannot sustain the racing boost', () => {
  const g = new Game(73)
  const f = g.bird
  let tick = 0
  function hold(mask: number, seconds: number, pack: boolean) {
    dispatch(g.keys, mask)
    for (let i = 0; i < Math.round(seconds / DT); i++) f.step(g.keys.mask, tick++ * DT, pack, !pack)
  }
  hold(Key.W, 1, true)
  assert.ok(Math.abs(f.jet.y - 10) < 0.01)
  hold(Key.S, 0.5, true)
  assert.ok(f.jet.y > 4.9)
  hold(Key.S, 1, true)
  assert.ok(f.jet.y < -4.9)
  hold(Key.Space, 0.15, false)
  assert.ok(f.jet.z < -0.5)
  hold(Key.Space, 1.5, false)
  assert.equal(f.jet.length(), 0)
  g.reset()
  assert.equal(g.bird.jet.length(), 0)
  g.bird.free()
})
