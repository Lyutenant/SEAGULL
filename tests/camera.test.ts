import test from 'node:test'
import assert from 'node:assert/strict'
import { Group, Matrix4 } from 'three'
import R from '@dimforge/rapier3d-compat'
import { Game } from '../src/sim/game'
import { DT, V } from '../src/sim/common'
import { Gull } from '../src/view/gull'
import { ChaseCamera } from '../src/view/camera'
import { dispatch, run } from '../tools/replay'
await R.init()

test('the primary feathers and tail stay in shot on both passes and the escape strokes', () => {
  const { changes } = run('circuit')
  const game = new Game(73)
  const rig = new ChaseCamera()
  const gull = new Gull(new Group())
  const vertex = new V(),
    transform = new Matrix4()
  const plumage = [...gull.wings.map((w) => w.skin), gull.tail]
  rig.resize(16 / 9)
  rig.follow(game, game.bird, 0)
  const nest = rig.cam.matrixWorld.clone()
  let low = 1,
    high = -1,
    wide = 0,
    i = 0,
    frames = 0
  // No renderer, mocked camera, saved poses or developer spawns. Every joint
  // comes from the game and each feather is projected through the chase lens.
  for (let t = 0; t < changes.at(-1)![0]; t++) {
    if (changes[i]?.[0] === t) dispatch(game.keys, changes[i++][1])
    game.step()
    if (t % 2 === 0) continue
    const pose = game.prev
    rig.follow(game, pose, 2 * DT)
    if (Math.abs(-pose.p.z - 414) > 36 || game.bird.v.z > 0) continue
    gull.draw(pose, game.time - DT, false, false, game.fries > 0)
    gull.root.updateMatrix()
    transform
      .multiplyMatrices(rig.cam.projectionMatrix, rig.cam.matrixWorldInverse)
      .multiply(gull.root.matrix)
    for (const skin of plumage) {
      const position = skin.geo.getAttribute('position')
      for (let j = 0; j < position.count; j++) {
        vertex.fromBufferAttribute(position, j).applyMatrix4(transform)
        low = Math.min(low, vertex.y)
        high = Math.max(high, vertex.y)
        wide = Math.max(wide, Math.abs(vertex.x))
      }
    }
    frames++
  }
  assert.equal(game.fries, 1)
  assert.ok(frames > 500)
  assert.ok(low > -0.94 && high < 0.94 && wide < 0.94, JSON.stringify({ low, high, wide }))
  game.reset()
  rig.reset()
  rig.follow(game, game.bird, 0)
  assert.deepEqual(rig.cam.matrixWorld, nest)
  game.bird.free()
})
