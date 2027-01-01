// Small, isolated rule tests. These fixtures position a bird at a landmark.
// Evidence of a complete run comes only from the timed controls in course.test.
import assert from 'node:assert/strict'
import test, { type TestContext } from 'node:test'
import R from '@dimforge/rapier3d-compat'
import { DT, rad, V } from '../src/sim/common'
import { course, type Trick } from '../src/sim/course'
import { Game } from '../src/sim/game'
import {
  ride,
  dive,
  tankDelay,
  toastWaves,
  eggLead,
  pinsAt,
  speedLimit,
  sprayLength,
  towLength,
} from '../src/sim/stunts'
import { longestStrokeSequence } from '../tools/pacing'
import { briefing, coach } from '../src/view/coach'
import { guidePoint, instruction } from '../src/view/navigation'

await R.init()

test('pacing includes rests between taps but breaks the sequence on a steering key', () => {
  const sequence = longestStrokeSequence([
    [0, 64],
    [20, 0],
    [60, 64],
    [80, 0],
    [120, 64],
    [140, 1],
    [142, 0],
    [200, 64],
    [220, 0],
  ])
  assert.deepEqual(sequence, { from: 0, seconds: 1, strokes: 3 })
})

function fixture(t: TestContext, kind: Trick) {
  const game = new Game(73)
  t.after(() => game.bird.free())
  game.index = course.findIndex((g) => g.kind === kind)
  const { goal: g, bird: f, tricks: r } = game
  const start = g.start ?? g.s
  f.p.set(g.x, g.y, -start + 0.1)
  f.v.set(0, 0, -12)
  f.q.identity()
  const bank = (degrees: number) => f.q.setFromAxisAngle(new V(0, 0, 1), degrees * rad)
  const step = (s = -f.p.z, y = f.p.y, x = f.p.x) => {
    game.prev.p.copy(f.p)
    f.p.set(x, y, -s)
    game.tick++
    const result = r.step(game.index, game.prev, f, game.time, game.weather, [])
    if (result === 'miss') game.missed = true
    return result
  }
  const repeat = (seconds: number) => {
    for (let i = 0; i < Math.ceil(seconds / DT); i++) {
      const result = step()
      if (result) return result
    }
  }
  return { game, g, f, r, start, step, repeat, bank }
}

test('every stunt explains the next move and the pause guide follows rebound keys', (t) => {
  const keys = ['Q', 'E', 'B', 'N', 'Z', 'X', 'Enter']
  for (const g of course) {
    const { game } = fixture(t, g.kind)
    const [detail, hint] = coach(game)
    assert.ok(detail.length > 4 && !/undefined|NaN/.test(detail), g.name)
    if (hint) assert.match(hint, /^(?:[0-6](?:[+/][0-6])?)?\|.+/)
    const copy = briefing(g.kind, keys)
    assert.ok(copy.length > 45 && !/[{}]|undefined|Space/.test(copy), g.name)
  }
  assert.match(briefing('coaster', keys), /1\. Tap Enter.*22 m.*\n2\..*pier.*\n3\..*16 m/)
  assert.match(briefing('sneeze', keys), /B \+ N/)
  assert.match(briefing('dive', keys), /Hold X.*Enter.*Switch to Z/s)
})

test('coaster needs a high crossing then a real descent, with no arbitrary hidden peak', (t) => {
  const { game, g, r, f, step, start } = fixture(t, 'coaster')
  step(start + 1, 12)
  assert.match(instruction(game), /1 \/ 3.*22 m/)
  step(1320, 37)
  assert.match(instruction(game), /2 \/ 3.*22 m/)
  f.v.y = -1
  assert.equal(step(1350, 15), undefined)
  assert.equal(step(ride.deck, 22), undefined)
  assert.equal(step(ride.clear - 1, 22), undefined)
  assert.ok(!r.overPier)
  assert.equal(step(ride.clear, 22), undefined)
  assert.ok(r.overPier)
  assert.match(instruction(game), /3 \/ 3.*16 m/)
  f.v.y = 1
  assert.equal(step(1510, 15), undefined)
  f.v.y = -1
  assert.equal(step(1520, 16, g.x + g.w + 0.1), undefined)
  assert.equal(step(1525, 16), undefined)
  assert.equal(step(1530, 16, g.x), 'clear')
})

test('a premature dip or a wide pass over the track requires another attempt', (t) => {
  for (const wide of [false, true]) {
    const { game, f, g, r, step } = fixture(t, 'coaster')
    step(ride.deck - 1, 23)
    assert.equal(step(ride.deck, wide ? 23 : 21.99, wide ? g.x + g.w + 1 : g.x), 'miss')
    assert.equal(r.returnTo, ride.deck)
    assert.equal(guidePoint(game, new V()).z, -ride.deck)
    step(ride.clear + 1, 24)
    f.v.y = -1
    assert.equal(step(1500, 15), undefined)
    assert.match(instruction(game), /Circle back/)
    step(ride.deck - 20, 25, g.x)
    assert.equal(r.returnTo, undefined)
    step(ride.deck, 23)
    step(ride.clear, 23)
    assert.equal(step(1530, 16), 'clear')
  }
})

test('the whale needs both wings to brake and reopen under the spray', (t) => {
  const { r, f, start, step } = fixture(t, 'sneeze')
  f.wings[0].twist = 4
  step(start + 4)
  assert.equal(r.stage, 0)
  f.wings[1].twist = 4
  step(start + 6)
  assert.equal(r.stage, 1)
  for (const wing of f.wings) wing.twist = 0
  step(start + 8, 17)
  assert.equal(r.stage, 0)
  for (const wing of f.wings) wing.twist = 3
  step(start + 10, 10)
  assert.equal(step(start + sprayLength), undefined)
  for (const wing of f.wings) wing.twist = 0
  assert.equal(step(start + sprayLength + 1), 'clear')
})

test('the launch needs a moving wake, the skis need lateral tension and a fresh stroke', (t) => {
  const hat = fixture(t, 'hat')
  hat.step(hat.start + 40)
  assert.ok(hat.r.boatAt > 0)
  assert.equal(hat.step(hat.start + 92), 'miss')
  assert.equal(hat.r.returnTo, hat.start)
  const { r, f, g, step, start } = fixture(t, 'ski')
  step(start + 1, 11, g.x - 8)
  assert.equal(r.progress, 0)
  step(start + 41, 11, g.x + towLength - 8)
  assert.equal(r.progress, towLength)
  for (const wing of f.wings) wing.stroke = 0.8
  assert.equal(step(), undefined)
  for (const wing of f.wings) wing.rate = 1
  assert.equal(step(), 'clear')
})

test('green buoys require a right bank, the orange bend a reversal, the exit leftward travel', (t) => {
  const { r, f, bank, step, start } = fixture(t, 'slalom')
  f.v.x = 1
  step(start, 11, 0)
  assert.equal(r.progress, 0)
  bank(-6)
  step(start + 5)
  assert.equal(r.progress, 1)
  step(start + 130, 11, 20)
  assert.equal(r.progress, 1)
  bank(7)
  step()
  assert.equal(r.progress, 2)
  f.v.x = -2
  assert.equal(step(start + 310, 11, 10), 'clear')
})

test('toast punishes the wrong side, ignores later slices on the way back and allows a fresh line', (t) => {
  const { r, start, step } = fixture(t, 'toast')
  const [a, b, c] = toastWaves
  assert.equal(step(a.s, 16, a.x + 15), 'miss')
  assert.equal(step(b.s), undefined)
  assert.equal(step(c.s), undefined)
  assert.equal(r.progress, 0)
  step(start - 1)
  assert.equal(step(a.s, 15, a.x), undefined)
  assert.equal(step(b.s, 15, b.x), undefined)
  assert.equal(step(c.s, 15, c.x), 'clear')
})

test('you must get under the second slice and between the last two', (t) => {
  const [a, b, c] = toastWaves
  for (const failHigh of [true, false]) {
    const { step } = fixture(t, 'toast')
    step(a.s, 15, a.x)
    if (failHigh) assert.equal(step(b.s, 18, b.x), 'miss')
    else {
      assert.equal(step(b.s, 16, b.x), undefined)
      assert.equal(step(c.s, 16, c.x - 12), 'miss')
    }
  }
})

test('the pan spills on a bank, and the camera needs a full second above the speed limit', (t) => {
  const egg = fixture(t, 'egg')
  egg.step(egg.start)
  egg.repeat(4)
  egg.bank(19)
  egg.step()
  assert.equal(egg.r.progress, 0)
  egg.bank(0)
  egg.step(egg.start + 10, 31)
  assert.equal(egg.r.progress, 0)
  egg.step(egg.start + 20, 33)
  assert.equal(egg.repeat(5.1), 'clear')
  const { step, f, r, start, repeat } = fixture(t, 'speed')
  f.speed = speedLimit
  step(start)
  assert.equal(repeat(0.8), undefined)
  f.speed -= 0.1
  step()
  assert.equal(r.progress, 0)
  f.speed += 1
  assert.equal(repeat(1.1), 'clear')
})

test('a high approach raises the pelican bill and the gull has to climb to escape', (t) => {
  const { r, f, start, step } = fixture(t, 'pelican')
  step(start, 55)
  assert.equal(r.aim, 60)
  f.v.y = -0.5
  assert.equal(step(start + 5, 60), undefined)
  f.v.y = 0.5
  assert.equal(step(start + 10, 61), 'clear')
})

test('bowling scores the projected egg at the pins, not the bird crossing the back of the lane', (t) => {
  for (const strike of [true, false]) {
    const { f, step, start } = fixture(t, 'bowl')
    step(start)
    step(start + 40)
    f.v.x = strike ? 0 : 12
    assert.equal(step(pinsAt - eggLead), strike ? 'clear' : 'miss')
  }
})

test('looking away drains the owl meter, leaving the pig loses time on the buckle', (t) => {
  const owl = fixture(t, 'owl')
  owl.step(owl.start, 48, -161)
  owl.repeat(1)
  owl.f.q.setFromAxisAngle(new V(0, 1, 0), rad * 65)
  owl.repeat(1)
  assert.equal(owl.r.progress, 0)
  owl.f.q.identity()
  assert.equal(owl.repeat(6.1), 'clear')
  const { r, g, step, start, repeat } = fixture(t, 'pig')
  step(start + 1, 49, g.x - 34)
  assert.ok(r.progress > 0 && r.progress < 1)
  step(start + 25, 49, g.x)
  assert.equal(repeat(3.5), undefined)
  step(start + 50, 49, g.x - 18)
  assert.ok(r.progress < 1)
  step(start + 60, 49, g.x)
  assert.equal(repeat(4.1), 'clear')
})

test('two vent windows interrupt a held launch. A short release cannot shed a tank', (t) => {
  const { r, f, step, repeat } = fixture(t, 'rocket')
  f.jet.y = 35
  step(5000, 350)
  assert.ok(r.hot)
  assert.equal(step(5050, 1010), undefined)
  assert.equal(r.stage, 0)
  for (let i = 0; i < 2; i++) {
    step(5100, 350 * (i + 1))
    f.venting = true
    repeat(tankDelay / 2)
    f.venting = false
    step()
    assert.equal(r.vent, 0)
    f.venting = true
    repeat(tankDelay + DT)
    assert.equal(r.stage, i + 1)
    assert.ok(!r.hot)
    f.venting = false
  }
  assert.equal(step(5200, 1000), 'clear')
})

test('the dive needs a new downstroke at speed and a low pullout, with clear recovery instructions', (t) => {
  const { r, f, step, game } = fixture(t, 'dive')
  for (const w of f.wings) {
    w.stroke = 0.8
    w.rate = 1
  }
  f.v.y = -40
  step(5300, dive.lid + 1)
  f.v.y = -32
  step(5320, 690)
  f.v.y = -40
  for (const w of f.wings) w.rate = 0
  step(5400, 250)
  assert.equal(r.stage, 0)
  step(5410, 155)
  assert.match(coach(game)[1], /500 m/)
  f.v.y = 4
  step(5450, 300)
  assert.match(coach(game)[1], /500 m/)
  step(5460, 510)
  f.v.y = -40
  for (const w of f.wings) w.rate = 1
  step(5500, 380)
  assert.equal(r.stage, 1)
  step(5530, 270)
  assert.ok(r.plunged)
  f.v.y = 2
  f.jet.y = 6
  assert.equal(step(5550, 109), undefined)
  assert.ok(r.climbingBack)
  f.v.y = -40
  step(5560, 290)
  assert.ok(r.plunged)
  f.v.y = 1
  assert.equal(step(5590, 80), 'clear')
})

test('the three judges, royal bow and menu each look for a different finish', (t) => {
  const judge = fixture(t, 'judges')
  judge.step(judge.start, 45)
  judge.repeat(3)
  assert.equal(judge.r.stage, 0)
  judge.f.v.y = -1
  judge.repeat(2.5)
  assert.equal(judge.r.stage, 2)
  assert.equal(judge.repeat(4), undefined)
  judge.step(judge.start + 60, 39)
  assert.equal(judge.repeat(3.1), 'clear')
  const king = fixture(t, 'bow')
  king.step(king.start, 18)
  assert.equal(king.repeat(6), undefined)
  king.f.v.y = -1
  assert.equal(king.repeat(5.2), 'clear')
  const fix = fixture(t, 'order')
  const { step, f, start } = fix
  step(start)
  f.balance = 2
  assert.equal(step(), undefined)
  f.balance = -1
  assert.equal(step(), undefined)
  assert.equal(fix.repeat(0.6), undefined)
  f.balance = 0
  assert.equal(fix.repeat(0.4), 'clear')
})
