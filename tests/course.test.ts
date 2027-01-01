import test from 'node:test'
import assert from 'node:assert/strict'
import R from '@dimforge/rapier3d-compat'
import { Game, sweep, reach } from '../src/sim/game'
import { Key, defaults } from '../src/sim/input'
import { course, snack, beachCount } from '../src/sim/course'
import { Clock, V, DT } from '../src/sim/common'
import { levels } from '../src/audio'
import { dispatch, pacing, run } from '../tools/replay'
import { longestStrokeSequence } from '../tools/pacing'
import { recorded, stopAt } from '../tools/lesson'
await R.init()
test('safe perch, held stroke has one onset, a fatal impact can be skipped and reset', () => {
  const log: string[] = []
  const g = new Game(73, (n) => log.push(n))
  assert.deepEqual(defaults, ['KeyA', 'KeyD', 'KeyJ', 'KeyK', 'KeyW', 'KeyS', 'Space'])
  assert.equal(g.keys.set('KeyF', true), false)
  for (const key of defaults.slice(0, 6)) {
    g.keys.set(key, true)
    g.step()
    g.keys.set(key, false)
  }
  for (let i = 0; i < 1000; i++) g.step()
  assert.equal(g.time, 0)
  const p = g.bird.p.clone(),
    food = snack(0, g.time)
  g.keys.set('Space', true)
  for (let i = 0; i < 1440 && g.phase !== 'impact'; i++) g.step()
  assert.equal(log.filter((e) => e === 'stroke').length, 1)
  assert.equal(g.phase, 'impact')
  assert.match(g.lesson, /Both wings/)
  const cause = g.cause,
    t = g.tick
  g.reset()
  assert.deepEqual(g.bird.p, p)
  assert.equal(g.distance + g.tick + g.fries + g.keys.mask, 0)
  assert.deepEqual(snack(0, g.time), food)
  g.keys.set('Space', true)
  for (let i = 0; i < t; i++) g.step()
  assert.equal(g.cause, cause)
  for (let i = 0; i < 169; i++) g.step()
  assert.equal(g.phase as string, 'lost')
  g.reset(804)
  assert.equal(g.weather.seed, 804)
  g.bird.free()
})
test('same input ticks at 30, 60 and 144 Hz give equal state, long frames capped', () => {
  const drive = (rate: number) => {
    const g = new Game(378),
      clock = new Clock()
    for (let j = 0; j < rate * 12; j++)
      clock.advance(1 / rate, () => {
        const t = g.tick
        dispatch(g.keys, t < 18 ? Key.Space : t >= 590 && t < 610 ? Key.A | Key.K : 0)
        g.step()
      })
    const result = [g.tick, ...g.bird.q.toArray(), ...g.bird.p.toArray(), g.distance]
    g.bird.free()
    return result
  }
  const a = drive(30)
  assert.equal(a[0], 1440)
  assert.deepEqual(drive(60), a)
  assert.deepEqual(drive(144), a)
  const clock = new Clock()
  let steps = 0
  clock.advance(50, () => steps++)
  assert.equal(steps, 12)
  assert.ok(clock.rest < DT)
})
test('swept beak requires actual proximity in moving coordinates', () => {
  const a = new V(0, 3, 1),
    b = new V(0, 3, -1)
  assert.ok(sweep(a, b, new V(-1, 3, 0), new V(1, 3, 0)) < reach)
  assert.ok(sweep(a, b, new V(0.226, 3, 0), new V(0.3, 3, 0)) > reach)
  assert.ok(sweep(a, b, new V(0.22, 3, 1), new V(0.22, 3, -1)) > reach)
})
test('dynamic mix tracks altitude, airspeed and separation', () => {
  const g = new Game(73)
  const beach = levels(g)
  dispatch(g.keys, Key.Space)
  g.step()
  const flying = levels(g)
  assert.equal(beach.breeze, 0)
  assert.ok(flying.breeze > 0 && flying.surf > 0)
  g.bird.p.x = -480
  g.bird.speed = 30
  g.bird.separation = 1
  const dive = levels(g)
  assert.equal(dive.surf, 0)
  assert.ok(dive.rush > flying.rush && dive.flutter > 0)
  g.bird.free()
})
test('a miss preserves the target through a full circuit and clean escape', () => {
  const { summary: s } = run('circuit')
  assert.deepEqual(s.events, [...Array(beachCount - 1).fill('goal'), 'miss', 'grab'])
  assert.deepEqual(
    s.passes.map((p) => p.forward),
    [true, false, true],
  )
  assert.deepEqual(
    s.passes.map((p) => p.friesAtEntry),
    [0, 0, 0],
  )
  const [first, seaward, second] = s.passes
  assert.ok(first.closest > reach && first.closest < reach + 0.05)
  assert.ok(seaward.closest > 100)
  assert.ok(second.closest < 0.05)
  assert.ok(second.at < s.splits.at(-1)!)
  assert.equal(s.index, beachCount)
  assert.equal(s.phase, 'flying')
  assert.ok(s.position[2] < -525 && s.position[1] > 4)
})
test('the same return from a near miss continues to the restaurant and final escape', () => {
  const short = run('circuit')
  const excursion = run('return')
  const s = excursion.summary
  assert.deepEqual(
    excursion.changes.filter(([t]) => t < Math.round(short.summary.time * 120)),
    short.changes,
  )
  assert.deepEqual(s.passes.slice(0, 3), short.summary.passes)
  assert.equal(s.events.filter((e) => e === 'miss').length, 1)
  assert.equal(s.splits.length, course.length)
  assert.equal(s.index, course.length)
  assert.equal(s.fries, 2)
  assert.equal(s.phase, 'won')
})
test('an impact after the second pass is fatal, even if restart skips the aftermath', () => {
  const clean = run('circuit')
  const crash = run('retry-crash')
  const grip = clean.summary.splits.at(-1)!
  assert.deepEqual(
    crash.changes.filter(([t]) => t <= grip),
    clean.changes.filter(([t]) => t <= grip),
  )
  assert.deepEqual(crash.summary.events, [...clean.summary.events, 'crash'])
  assert.equal(crash.summary.fries, 1)
  assert.equal(crash.summary.phase, 'impact')
  assert.match(crash.summary.cause, /Left wing .*Sand/)
  const g = new Game(73)
  let i = 0
  for (let t = 0; t < crash.summary.splits.at(-1)!; t++) {
    if (crash.changes[i]?.[0] === t) dispatch(g.keys, crash.changes[i++][1])
    g.step()
  }
  assert.equal(g.phase, 'impact')
  assert.equal(g.firstFry, grip)
  g.reset()
  assert.equal(g.phase, 'nest')
  assert.equal(
    g.tick + g.index + g.firstFry + g.fries + g.pending + g.distance + g.keys.mask + g.bird.fatigue,
    0,
  )
  assert.equal(g.weather.seed, 73)
  assert.deepEqual(g.bird.p.toArray(), [0, 30, 0])
  g.bird.free()
})
test('a contact with the owner cancels a pending fry and a later crash ends the run', () => {
  const bad = run('strike').summary
  assert.equal(bad.fries, 0)
  assert.match(bad.cause, /Lunch owner/)
  const clean = run('crash').summary
  assert.equal(clean.fries, 1)
  assert.equal(clean.phase, 'impact')
})
test('seed 73 from nest to exit, including a second branch that crashes after dessert', () => {
  const { changes, summary: s } = run('full')
  assert.equal(s.phase, 'won')
  assert.equal(s.fries, 2)
  assert.equal(s.index, course.length)
  assert.equal(s.splits.length, course.length)
  assert.equal(new Set(course.map((c) => c.chapter)).size, 12)
  assert.ok(s.distance > 8200 && s.distance < 9500 && s.time > 570 && s.time < 630)
  assert.ok(changes.every(([tick, m], i) => tick > (changes[i - 1]?.[0] ?? -1) && m >= 0 && m < 128))
  const after = s.splits.at(-2)! + 16
  const branch = changes.filter(([tick]) => tick < after)
  branch.push([after, Key.Space | Key.S])
  const crash = run('final-crash', branch).summary
  assert.equal(crash.fries, 2)
  assert.equal(crash.phase, 'impact')
  assert.equal(crash.index, course.length - 1)
  assert.deepEqual(crash.splits.slice(0, -1), s.splits.slice(0, -1))
})
test('Space climbs, tail steering tightens a bank and alternating banks clear the towers', () => {
  const glide = run('glide').summary
  const paired = run('pairs').summary
  const bank = run('bank').summary
  const turn = run('turn').summary
  const save = run('save')
  assert.ok(paired.position[1] > glide.position[1] + 3 && paired.effort > glide.effort)
  assert.ok(turn.position[0] > bank.position[0] + 5)
  assert.equal(turn.effort, bank.effort)
  assert.deepEqual(save.changes, [
    [0, Key.Space],
    [18, 0],
    [144, Key.A | Key.K],
    [176, 0],
    [780, Key.D | Key.J],
    [818, 0],
    [1500, Key.A | Key.K],
    [1529, 0],
    [2400, Key.D | Key.J],
    [2422, 0],
  ])
  assert.equal(save.summary.index, 3)
  assert.equal(save.summary.phase, 'flying')
  assert.ok(Math.abs(save.summary.position[0] + 19) < 3)
})
test('identical launch and glide cover more coast with a following breeze than a headwind', () => {
  const flight = run('glide', undefined, false, 73)
  const along = [73, 1, 98, 851].map((seed) => {
    const next = run('glide', flight.changes, false, seed)
    assert.deepEqual(next.changes, flight.changes)
    assert.equal(next.summary.phase, 'flying')
    assert.equal(next.summary.time, 10)
    return -next.summary.position[2]
  })
  const [light, following, head, gusts] = along
  assert.ok(following - head > 20)
  assert.ok(head < light && light < following && head < gusts && gusts < following)
})
test('short open-loop lesson flies out of the theft on key transitions alone', () => {
  const lesson = run('lesson')
  assert.equal(lesson.changes.length, 64)
  assert.equal(lesson.summary.phase, 'flying')
  assert.equal(lesson.summary.fries, 1)
  assert.ok(lesson.summary.position[2] < -560)
  assert.equal(lesson.summary.index, 6)
  assert.equal(lesson.summary.time, 52)
  assert.ok(!lesson.summary.events.includes('miss'))
  assert.deepEqual(run('lesson', lesson.changes), lesson)
})
test('both practice stalls lose speed, drive flutter and restore flight on legal keys', () => {
  for (const name of ['balance', 'flare'] as const) {
    const tape = run(name)
    const g = new Game(73)
    let change = 0,
      initial = 0,
      flutter = 0,
      slow = Infinity
    for (let tick = 0; tick < stopAt[name]; tick++) {
      if (tape.changes[change]?.[0] === tick) dispatch(g.keys, tape.changes[change++][1])
      g.step()
      if (g.tick === 480) initial = g.bird.speed
      if (g.tick > 480) {
        assert.equal(g.keys.mask & Key.Space, 0)
        slow = Math.min(slow, g.bird.speed)
        flutter = Math.max(flutter, levels(g).flutter)
      }
    }
    assert.ok(slow < initial * 0.65 && flutter > 0.2)
    assert.equal(g.phase, 'flying')
    assert.ok(g.bird.speed > 12 && g.bird.separation < 0.05 && levels(g).flutter === 0)
    assert.deepEqual(g.bird.p.toArray(), tape.summary.position)
    g.bird.free()
  }
})
test('the opening lesson leads to a win with limited decisions per second', () => {
  const { summary: s, changes } = run('sparse')
  assert.equal(s.phase, 'won')
  assert.equal(s.fries, 2)
  assert.equal(s.index, course.length)
  assert.deepEqual(
    changes.filter(([t]) => t < stopAt.lesson),
    run('lesson').changes,
  )
  assert.ok(changes.length < 5000)
  assert.ok(changes.filter(([t]) => t >= stopAt.lesson).every(([t]) => t % 20 === 0 || t % 15 === 0))
})
test('the archived input file finishes from the nest without pilot decisions', () => {
  const flight = run('recorded')
  assert.equal(flight.summary.phase, 'won')
  assert.equal(flight.summary.splits.length, course.length)
  assert.equal(flight.summary.fries, 2)
  assert.equal(Math.round(flight.summary.time * 120), recorded.end)
  assert.ok(Math.abs(flight.summary.distance - recorded.distance) < 0.01)
  assert.equal(flight.changes.length, recorded.changes)
  assert.equal(
    flight.changes.reduce((mask, change) => mask | change[1], 0),
    127,
  )
  assert.ok(!flight.summary.events.includes('miss'))
  const { splits, peak, descent, pullout } = flight.summary
  assert.ok(peak >= 1000 && peak < 1100)
  assert.ok(descent > 35 && descent < 55)
  assert.ok(pullout > 0 && pullout < 100)
  const dive = course.findIndex((m) => m.kind === 'dive')
  const reverse = splits[dive - 1] + 1
  const branch = flight.changes.filter(([tick]) => tick < reverse)
  branch.push([reverse, Key.S])
  const crash = run('miss-pullout', branch).summary
  assert.equal(crash.phase, 'impact')
  assert.equal(crash.fries, 1)
  assert.equal(crash.index, dive)
  assert.match(crash.cause, /Water/)
  const { times, longest, median, under15 } = pacing(splits)
  assert.equal(times[0], splits[0] * DT)
  // Include even the approach to single moving contacts. The pilot should
  // be doing the next trick within seconds, including getting into position.
  const approach = flight.summary.approaches
  assert.equal(approach.length, course.length)
  for (const [i, gap] of approach.entries()) {
    assert.ok(gap.seconds < 14, course[i].name)
    assert.ok(gap.metres < 165, course[i].name)
    assert.ok(gap.strokes < 23, course[i].name)
  }
  assert.ok(approach.filter((a) => a.seconds < 10).length >= course.length * 0.8)
  assert.ok(approach[course.findIndex((m) => m.kind === 'charge')].seconds < 8)
  const sequence = longestStrokeSequence(flight.changes)
  assert.ok(sequence.seconds <= 10 && sequence.strokes <= 21)
  assert.ok(longest < 43)
  assert.ok(median > 8 && median < 15)
  assert.ok(under15 >= splits.length * 0.6)
  assert.ok(flight.summary.time > 585 && flight.summary.time < 615)
})
test('a tip brush leaves the gull flying, a deeper strike ends the run, and the material is identified', () => {
  const b = run('brush').summary
  assert.ok(b.brushes.length > 0)
  assert.ok(b.brushes[0] + 480 < b.time * 120)
  assert.equal(b.phase, 'impact')
  assert.match(b.cause, /Right wing/)
  assert.match(run('water').summary.cause, /Water/)
  assert.match(run('bounce').summary.cause, /Umbrella/)
})
