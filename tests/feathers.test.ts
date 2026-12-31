import test from 'node:test'
import assert from 'node:assert/strict'
import { Group } from 'three'
import R from '@dimforge/rapier3d-compat'
import { Flight, Pose } from '../src/sim/flight'
import { DT, V } from '../src/sim/common'
import { Game } from '../src/sim/game'
import { Gull } from '../src/view/gull'
import { drift } from '../src/view/life'
import { dispatch } from '../tools/replay'
import { exercises, playLesson } from '../tools/lesson'
await R.init()

function render(gull: Gull, pose: Pose, time: number) {
  gull.draw(pose, time, false, false, false)
  return [...gull.wings, gull.crown, gull.mantle].map(({ skin }) =>
    skin.geo.getAttribute('position').array.slice(),
  )
}

test('matching airspeeds in calm air and a steady headwind give the same plumage, even in a bank', () => {
  const gull = new Gull(new Group())
  function fly(wind: number) {
    const f = new Flight({ sample: (_, _t, out) => out.set(0, 0, wind) })
    f.launch(new V(0, 60, 0), new V(0, -0.7, wind - 11.7))
    for (let i = 0; i < 550; i++) f.step(playLesson(i, exercises.bank), i * DT)
    for (const w of f.wings) for (const panel of w.response) assert.equal(panel.gust, 0)
    const meshes = render(gull, f, 550 * DT)
    f.free()
    return meshes
  }
  const a = fly(0),
    b = fly(5)
  for (const [i, vertices] of a.entries()) assert.ok(vertices.every((v, j) => Math.abs(v - b[i][j]) < 0.0002))
})

test('a gust touching only the left wing changes its load and ripples only its feathers', () => {
  const gull = new Gull(new Group())
  function pass(rise: number) {
    const f = new Flight({
      sample: (p, t, out) => out.set(0, p.x < -0.45 && t >= 2 ? rise : 0, 0),
    })
    for (let i = 0; i < 251; i++) f.step(0, i * DT)
    const [left, right] = render(gull, f, 2.09)
    const [later, still] = render(gull, f, 2.115)
    assert.deepEqual(still, right)
    if (rise) assert.notDeepEqual(left, later)
    else assert.deepEqual(left, later)
    assert.equal(f.wings[0].response[0].gust, 0)
    assert.equal(f.wings[1].response[2].gust, 0)
    const outer = f.wings[0].response[2]
    let high = -Infinity
    for (let i = 0; i < left.length; i += 3) if (left[i] < -0.78) high = Math.max(high, left[i + 1])
    f.free()
    return { high, outer }
  }
  const sink = pass(-1.2),
    calm = pass(0),
    lift = pass(1.2),
    stall = pass(5)
  assert.ok(sink.high < calm.high - 0.01 && lift.high > calm.high + 0.01)
  assert.ok(lift.outer.pressure > calm.outer.pressure && calm.outer.pressure > sink.outer.pressure)
  assert.equal(lift.outer.separation, 0)
  assert.ok(stall.outer.separation > 0.8)
})

test('feathers lean with relative side flow and flatten at speed, leaving tail trim untouched', () => {
  const gull = new Gull(new Group())
  const pose = new Pose()
  function wind(x: number, z: number) {
    pose.flow.set(x, 0, z)
    return render(gull, pose, 0).slice(2)
  }
  const right = wind(1, 9)
  const tail = gull.tail.geo.getAttribute('position').array.slice()
  const left = wind(-1, 9)
  const fast = wind(0, 18)
  for (const [i, v] of right.entries()) {
    // End of the first vane in each mesh.
    const tip = 3 * (8 * 5 + 2)
    assert.ok(v[tip] > left[i][tip] + 0.03)
    assert.ok(v[tip + 1] > fast[i][tip + 1] + 0.01)
  }
  assert.deepEqual(gull.tail.geo.getAttribute('position').array, tail)
})

test('the glide stays smooth, then flutter starts and stops with the stall and recovery', () => {
  const game = new Game(73)
  const gull = new Gull(new Group())
  function movementAt(tick: number) {
    while (game.tick < tick) {
      dispatch(game.keys, playLesson(game.tick, exercises.balance))
      game.step()
      assert.equal(game.phase, 'flying')
    }
    // Hold the pose still to measure only feather motion on each wing.
    const first = render(gull, game.bird, game.time)
    const second = render(gull, game.bird, game.time + 0.025)
    return first.slice(0, 2).map((wing, side) => {
      let peak = 0
      for (let i = 1; i < wing.length; i += 3) peak = Math.max(peak, Math.abs(wing[i] - second[side][i]))
      return peak
    })
  }
  assert.ok(movementAt(480).every((n) => n < 0.001))
  assert.ok(movementAt(840).every((n) => n > 0.03))
  assert.ok(movementAt(1080).every((n) => n < 0.001))
  game.bird.free()
})

test('a restarted flight reproduces the interpolated rig regardless of draw frequency', () => {
  const game = new Game(851),
    gull = new Gull(new Group()),
    pose = new Pose()
  function run(every: number) {
    for (let i = 0; i < 780; i++) {
      dispatch(game.keys, playLesson(i, exercises.balance))
      game.step()
      if (i % every === 0) gull.draw(pose.blend(game.prev, game.bird, 0.5), game.time, false, false, false)
    }
    assert.equal(game.phase, 'flying')
    return {
      distance: game.distance,
      meshes: render(gull, pose.blend(game.prev, game.bird, 0.25), game.time),
    }
  }
  const first = run(2)
  game.reset()
  assert.equal(game.bird.flow.length(), 0)
  for (const w of game.bird.wings)
    for (const p of w.response) assert.equal(p.pressure + p.gust + p.separation, 0)
  assert.deepEqual(run(5), first)
  game.bird.free()
})

test('loose down crosses an updraft boundary and continues to sample wind along its path', () => {
  const p = new V(-1, 10, 0)
  drift({ sample: (v, t, out) => out.set(2, v.x < 0 ? 0 : 2, t - 5) }, p, 5, 1.25, new V())
  assert.ok(p.distanceTo(new V(1.5, 11.1, 0.5)) < 1e-8)
})
