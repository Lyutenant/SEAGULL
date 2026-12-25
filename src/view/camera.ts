import { PerspectiveCamera } from 'three'
import { V, rad, clamp, ease } from '../sim/common'
import { ground } from '../sim/coast'
import type { Game } from '../sim/game'
import type { Pose } from '../sim/flight'
import { target } from '../sim/course'
import { block, objects, solids, location } from '../sim/props'
const dir = new V(),
  above = new V(),
  right = new V(),
  up = new V(0, 1, 0),
  point = new V(),
  box = new V()

// View-only inertia. The rig can also project the actual wing meshes in headless tests.
export class ChaseCamera {
  readonly cam = new PerspectiveCamera(49, 1, 0.043, 2200)
  readonly trail = new V()
  private crab = 0
  private roll = 0
  reset() {
    this.trail.setScalar(0)
    this.roll = this.crab = 0
  }
  resize(aspect: number) {
    this.cam.aspect = aspect
    this.cam.fov = (2 * Math.atan(Math.tan(37 * rad) / clamp(aspect, 1, 1.78))) / rad
    this.cam.updateProjectionMatrix()
  }
  follow(g: Game, pose: Pose, dt: number) {
    const { cam, trail } = this
    const { p, q } = pose
    const idle = g.phase === 'nest'
    const crash = g.phase === 'impact' || g.phase === 'lost'
    dir.set(0, 0, -1).applyQuaternion(q)
    const bank = right.set(1, 0, 0).applyQuaternion(q).y
    const v = above.copy(g.bird.v).normalize()
    if (!idle) {
      dir.lerp(v, 0.63).normalize()
      dir.y = clamp(dir.y, -0.955, 0.91)
    }
    if (!trail.lengthSq()) trail.copy(dir)
    const filter = (r: number) => 1 - Math.exp(-dt * r)
    if (!crash) trail.lerp(dir, filter(6.2)).normalize()
    this.roll += ((crash ? 0 : bank) * 0.19 - this.roll) * filter(4)
    // Push in while approaching a hand. Once past it, regain the wider view
    // before the first escape stroke, even if the fry is still the objective.
    let close = 0
    if (g.goal?.food !== undefined) {
      target(g.goal, g.time, point).sub(p)
      close = ease(50, 6, point.length()) * ease(-1.5, 2.5, point.dot(trail))
    }
    this.crab += (close - this.crab) * filter(5)
    const back = idle ? 3.24 : 3.43 - this.crab * 0.6
    right.crossVectors(trail, up).normalize()
    above.crossVectors(right, trail).normalize()
    cam.position
      .copy(p)
      .addScaledVector(trail, -back)
      .addScaledVector(above, (idle ? 0.97 : 0.87) + this.crab * 0.18)
    const id = Math.floor(-p.z / block)
    for (let j = id - 1; j <= id + 1; j++)
      for (const o of objects(j)) {
        if (
          Math.abs(o.x - p.x) > o.w * 0.5 + 22 ||
          Math.abs(o.s + p.z) > o.l * 0.5 + 40 ||
          Math.abs(o.y - p.y) > o.h * 0.5 + 9
        )
          continue
        location(o, g.time, box)
        for (const [dx, dy, dz, w, h, l] of solids(o)) {
          if (Math.abs(p.x - box.x - dx) > w * 0.5 + 5 || Math.abs(p.z - box.z - dz) > l * 0.5 + 5) continue
          for (let k = 1; k <= 13; k++) {
            point.lerpVectors(p, cam.position, k / 13)
            if (
              Math.abs(point.x - box.x - dx) < w * 0.5 + 0.18 &&
              Math.abs(point.z - box.z - dz) < l * 0.5 + 0.18 &&
              Math.abs(point.y - box.y - dy) < h * 0.5 + 0.16
            ) {
              cam.position.lerp(p, 1 - Math.max(0.29, (k - 1) / 13))
              break
            }
          }
        }
      }
    cam.position.y = Math.max(cam.position.y, 0.3, ground(cam.position.x, -cam.position.z) + 0.24)
    cam.up.copy(above).addScaledVector(right, -this.roll).normalize()
    cam.lookAt(
      point
        .copy(p)
        .addScaledVector(trail, 1.78 + this.crab * 0.35)
        .addScaledVector(above, 0.19 - this.crab * 0.06),
    )
    cam.updateMatrixWorld()
  }
}
