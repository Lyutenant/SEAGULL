import test from 'node:test'
import assert from 'node:assert/strict'
import R from '@dimforge/rapier3d-compat'
import { DT, V, rad } from '../src/sim/common'
import { Flight } from '../src/sim/flight'
import { Game } from '../src/sim/game'
import { Key, Keys } from '../src/sim/input'
import { exercises, playLesson, stopAt } from '../tools/lesson'
import { dispatch } from '../tools/replay'
import { strokes } from '../tools/strokes'

await R.init()

test('after the climb, a half-second W press trades the forward balance for an open glide', () => {
  for (const centre of [false, true]) {
    const game = new Game(73)
    for (let i = 0; i < stopAt.climb + 1200; i++) {
      const after = i - stopAt.climb
      const mask =
        after < 0 ? playLesson(i, exercises.climb) : centre && after >= 42 && after < 102 ? Key.W : 0
      dispatch(game.keys, mask)
      game.step()
      if (game.tick === stopAt.climb) {
        assert.ok(game.bird.p.y > 46 && game.bird.speed > 13)
        assert.ok(Math.abs(game.bird.balance + 4.5) < 1e-6)
      }
      if (game.phase !== 'flying') break
    }
    if (centre) {
      assert.equal(game.phase, 'flying')
      assert.ok(Math.abs(game.bird.balance) < 1e-6)
      assert.ok(game.bird.p.y > 38 && game.bird.speed > 10)
    } else {
      assert.equal(game.phase, 'impact')
      assert.match(game.cause, /Sand/)
      assert.ok(game.tick < stopAt.climb + 840)
    }
    game.bird.free()
  }
})

test('104 full beats on weather 73 climb without rolling into a dive or earning a free gate', () => {
  const short = strokes(73, { hold: 20 }, 52)
  const long = strokes(73, { hold: 30 }, 52)
  for (const r of [short, long]) {
    assert.equal(r.phase, 'flying')
    assert.deepEqual([r.count, r.full, r.open], [104, 104, 104])
    assert.ok(r.maxBank < 5 && r.maxDrop < 2 && r.height > 25)
    assert.ok(r.speed > 10 && r.energy > 240)
    assert.equal(r.goals, 0)
  }
  assert.ok(short.height > long.height + 4 && short.energy > long.energy && short.fatigue < long.fatigue)
})

test('uneven timing still works across winds, but cutting off recovery costs energy', () => {
  for (const seed of [0, 31, 32, 67, 73, 79, 98, 851]) {
    for (const rhythm of [{ hold: 24, varied: true }, { hold: 30 }, { hold: 20, forward: true }]) {
      const r = strokes(seed, rhythm)
      assert.equal(r.phase, 'flying')
      assert.ok(r.height > 5 && r.energy > 0 && r.maxBank < 12, 'seed ' + seed)
      assert.equal(r.goals, 0)
      if (rhythm.forward) assert.ok(r.gain > 0)
    }
  }
  const rushed = strokes(73, { hold: 30, period: 48 })
  assert.ok(rushed.full >= 60 && rushed.open === 0 && rushed.energy < 0 && rushed.height < -10)
})

test('stationary feathers do no work and a normal pause at full extension draws no warning', () => {
  const f = new Flight()
  const keys = new Keys()
  keys.set('Space', true)
  for (let i = 0; i < 240; i++) {
    const before = f.energy
    f.step(keys.mask, i * DT)
    if (f.wings[0].atStop > 1) {
      assert.equal(f.power.wings, 0)
      assert.ok(f.energy < before)
    }
    if (i < 36) assert.ok(!f.wingsHeldDown)
    if (i >= 48) assert.ok(f.wingsHeldDown)
  }
  keys.set('Space', false)
  f.step(keys.mask, 240 * DT)
  assert.ok(!f.wingsHeldDown)
  f.free()
})

test('a short coordinated bank still steers the gull through repeated power strokes', () => {
  for (const [turn, side] of [
    [Key.A | Key.K, -1],
    [Key.D | Key.J, 1],
  ]) {
    const f = new Flight(),
      keys = new Keys()
    for (let i = 0; i < 480; i++) {
      dispatch(keys, (i % 60 < 30 ? Key.Space : 0) | (i >= 150 && i < 176 ? turn : 0))
      f.step(keys.mask, i * DT)
    }
    const bank = -Math.asin(new V(1, 0, 0).applyQuaternion(f.q).y) / rad
    assert.ok(f.p.x * side > 5 && bank * side > 6)
    f.free()
  }
})
