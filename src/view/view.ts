import * as T from 'three'
import { clamp, V, ease, random, DT } from '../sim/common'
import { ground } from '../sim/coast'
import { Game } from '../sim/game'
import { Pose } from '../sim/flight'
import { guidePoint } from './navigation'
import { ChaseCamera } from './camera'
import { Cameo } from './cameo'
import { Sea } from './sea'
import { Scenery } from './world'
import { costume } from './stunts'
import { equipment } from './arena'
import { Gull } from './gull'
import { Shapes } from './shape'

const dir = new V(),
  point = new V(),
  inverse = new T.Quaternion(),
  wind = new V()
export class View {
  renderer = new T.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' })
  scene = new T.Scene()
  private rig = new ChaseCamera()
  private cameo = new Cameo()
  cam = this.rig.cam
  sun = new T.DirectionalLight(0xffedcf, 2.22)
  sea = new Sea(this.scene)
  scenery = new Scenery(this.scene)
  gull = new Gull(this.scene)
  pose = new Pose()
  debug = false
  particles = new Shapes(this.scene, true)
  marker = new V()
  behind = false
  dist = 0
  feathers: { p: V; v: V; age: number }[] = []
  private impactAt = new V()
  constructor() {
    const r = this.renderer
    document.querySelector('main')!.prepend(r.domElement)
    r.info.autoReset = false
    r.shadowMap.enabled = true
    r.shadowMap.type = T.PCFShadowMap
    const sun = this.sun
    sun.castShadow = true
    sun.shadow.mapSize.set(1536, 1536)
    Object.assign(sun.shadow.camera, { left: -25, right: 25, top: 25, bottom: -25, near: 1, far: 171 })
    sun.shadow.normalBias = 0.018
    sun.shadow.bias = -0.00012
    sun.shadow.radius = 1.5
    this.scene.add(sun, sun.target, new T.HemisphereLight(0xe3f3ff, 0xe2c7aa, 1.74))
    this.resize()
    window.addEventListener('resize', () => {
      this.resize()
      // Resizing the WebGL buffer clears the last frame. Restore it even if
      // the guide is open and flight time is frozen.
      this.renderer.render(this.scene, this.cam)
    })
  }
  resize() {
    const aspect = innerWidth / innerHeight
    this.renderer.setPixelRatio(
      Math.min(devicePixelRatio, Math.max(1, Math.sqrt(2650000 / innerWidth / innerHeight))),
    )
    this.renderer.setSize(innerWidth, innerHeight)
    this.rig.resize(aspect)
  }
  reset() {
    this.rig.reset()
    this.cameo.reset()
    this.feathers = []
  }
  scatter(at: V, n: number) {
    const rand = random(n + 446)
    this.impactAt.copy(at)
    for (let i = 0; i < n; i++)
      this.feathers.push({ p: at.clone(), v: new V(rand() * 4 - 2, rand() * 3 + 1, rand() * 3 - 1), age: 0 })
  }
  // Cosmetic debris follows elapsed impact ticks. The bird itself stays in Rapier.
  private debris(g: Game, elapsed: number) {
    const water = g.cause.endsWith('Water')
    if (!water && !g.cause.endsWith('Sand')) return
    const at = this.impactAt,
      fx = this.particles
    g.weather.sample(at, g.time + elapsed, wind)
    const base = water ? 0.14 : ground(at.x, -at.z)
    for (let i = 0; i < 96; i++) {
      const t = elapsed - 0.012 * (i % 8)
      if (t < 0) continue
      const theta = 2.4 * i,
        r = t * (1.07 + (i % 7) * 0.45)
      const x = at.x + r * Math.sin(theta) + wind.x * t * t * 0.29,
        z = at.z + r * Math.cos(theta) + wind.z * t * t * 0.29
      const y = base + t * ((water ? 3.3 : 1.65) + 0.32 * (i % 11) - 5.6 * t)
      const w = (0.034 + 0.016 * (i % 5)) * clamp(1.12 - t)
      if (y > base)
        fx.add(
          'stone',
          water ? (i % 3 ? 0xeeffff : 0x77bcca) : i % 3 ? 0xf6d794 : 0xd7a372,
          x,
          y,
          z,
          w,
          w * (water ? 2.45 : 0.65),
          w,
          t * 3,
          theta,
          i,
        )
      if (water && i < 44) {
        const radius = elapsed * 2.35 + 0.35
        fx.add(
          'stone',
          0xc8fbf9,
          at.x + radius * Math.sin(theta),
          0.24,
          at.z + radius * Math.cos(theta),
          radius * 0.19,
          0.046,
          0.137,
          0,
          theta,
        )
      }
    }
  }
  draw(g: Game, alpha: number, dt: number, idleTime: number) {
    const { pose, cam, particles: fx } = this
    const idle = g.phase === 'nest',
      impact = g.phase === 'impact' || g.phase === 'lost'
    const time = idle ? idleTime : Math.max(0, g.time + (g.impactTicks + alpha - 1) * DT)
    pose.blend(g.prev, g.bird, alpha)
    if (idle || impact) {
      // There are no panel loads on the perch or during the tumble.
      // Ignore the stored launch velocity until the bird pushes off.
      g.weather.sample(pose.p, time, pose.flow)
      if (impact) pose.flow.sub(g.bird.v)
      pose.flow.applyQuaternion(inverse.copy(pose.q).invert())
    }
    if (idle) {
      for (const w of pose.wings) {
        w.stroke = 0.017 + 0.009 * Math.sin(time * 2.1)
        w.pose()
      }
    }
    this.rig.follow(g, pose, dt)
    const p = pose.p
    this.sun.target.position.copy(p)
    const dusk = ease(5200, 7180, -p.z)
    this.sun.position.copy(p).add(point.set(-44 + 16 * dusk, 63 - 30 * dusk, -38))
    this.sun.color.setRGB(1, 0.86 - 0.24 * dusk, 0.623 - 0.228 * dusk)
    this.scene.fog!.color.setRGB(0.68 + 0.17 * dusk, 0.81 - 0.21 * dusk, 0.87 - 0.48 * dusk)
    this.gull.draw(
      pose,
      time,
      idle,
      impact,
      g.fries > 0 && g.tick - (g.fries === 1 ? g.firstFry : g.secondFry) < 650,
      g.goal?.kind === 'race' || g.goal?.kind === 'bow',
    )
    this.sea.draw(cam, time, g.weather)
    this.scenery.draw(p, time, g)
    fx.clear()
    costume(fx, pose, time, g)
    equipment(fx, pose, time, g)
    if (impact) this.debris(g, (g.impactTicks + alpha) * DT)
    if (this.feathers.length) this.feathers = this.feathers.filter((f) => f.age < 2.7)
    for (const feather of this.feathers) {
      feather.age += dt
      g.weather.sample(feather.p, time, wind)
      feather.v.y -= dt * 6
      feather.p.addScaledVector(feather.v, dt).addScaledVector(wind, dt)
      const { x, y, z } = feather.p
      if (y >= ground(x, -z)) fx.add('ball', 0xfff9e2, x, y, z, 0.055, 0.013, 0.164, time * 4, x, time * 3)
    }
    if (this.debug) {
      for (const panel of g.bird.panels) {
        const { x, y, z } = point.copy(panel.center).applyQuaternion(pose.q).add(p)
        dir.copy(panel.force).applyQuaternion(pose.q).multiplyScalar(0.121).add(point)
        fx.beam(panel.stall > 0.25 ? 0xff2419 : 0x01ef8c, x, y, z, dir.x, dir.y, dir.z, 0.014)
      }
      for (let j = 0; j < 120; j++) {
        point.set(
          p.x - 5 + ((j * 23.1 + time) % 10),
          p.y - 3 + ((j * 14.74) % 6),
          p.z - 12 + ((j * 4.74 + time) % 15),
        )
        g.weather.sample(point, time, wind)
        const { x, y, z } = point
        fx.beam(
          wind.y > 0 ? 0x57ffff : 0xf7a724,
          x,
          y,
          z,
          x + wind.x * 0.21,
          y + wind.y * 0.21,
          z + wind.z * 0.21,
          0.018,
        )
      }
    }
    fx.flush()
    const at = g.goal ? guidePoint(g, this.marker) : this.marker.copy(p)
    this.dist = at.distanceTo(p)
    this.behind = point.subVectors(at, cam.position).dot(this.rig.trail) < 0
    at.project(cam)
    this.renderer.info.reset()
    this.renderer.render(this.scene, cam)
    this.cameo.draw(g, pose, this.renderer, this.scene)
  }
}
