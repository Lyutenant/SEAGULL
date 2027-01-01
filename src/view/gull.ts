import * as T from 'three'
import { V, clamp, ease, lerp, rad } from '../sim/common'
import { Pose, Wing, headPose, tune } from '../sim/flight'
import { mesh, colors } from './shape'

const snowy = 0xfffdfa,
  pearl = 0xe0e5e9,
  mantle = 0x93a6ba,
  black = 0x172334,
  ochre = 0xf9ad1d
const p = new V(),
  dir = new V(),
  cross = new V(),
  headFlow = new V(),
  inverse = new T.Quaternion()
const plumage = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.74, side: T.DoubleSide })
// Thin white vanes catch light even with the sun behind them.
const down = plumage.clone()
down.emissive.setHex(0x8c96a2)
const white = new T.Color(snowy)
// Local wind change in m/s. Keep a still silhouette in smooth air,
// reaching full ripple in the gusts on the exposed bridge crossing.
const ruffle = (change: number) => ease(0.018, 0.27, change)
class Skin {
  xyz: number[] = []
  tint: number[] = []
  tri: number[] = []
  geo = new T.BufferGeometry()
  patch(rows: number, cols: number, paint: (u: number, v: number) => T.Color) {
    const base = this.xyz.length / 3
    for (let j = 0; j <= rows; j++)
      for (let k = 0; k <= cols; k++) {
        const i = this.xyz.length / 3
        this.xyz.push(0, 0, 0)
        paint(j / rows, k / cols).toArray(this.tint, i * 3)
        if (i >= base + cols + 1 && k > 0)
          this.tri.push(i - cols - 2, i - 1, i, i - cols - 2, i, i - cols - 1)
      }
  }
  build(root: T.Group, material = plumage) {
    this.geo.setIndex(this.tri)
    this.geo.setAttribute('position', new T.Float32BufferAttribute(this.xyz, 3))
    this.geo.setAttribute('color', new T.Float32BufferAttribute(this.tint, 3))
    const m = new T.Mesh(this.geo, material)
    m.castShadow = m.receiveShadow = true
    m.frustumCulled = false
    root.add(m)
  }
  n = 0
  vertex(x: number, y: number, z: number) {
    this.geo.attributes.position.setXYZ(this.n++, x, y, z)
  }
  done() {
    this.geo.attributes.position.needsUpdate = true
    this.geo.computeVertexNormals()
    this.n = 0
  }
}
function body(root: T.Group) {
  const sections = [
    [-0.256, 0.012, 0.008, 0.079],
    [-0.217, 0.061, 0.052, 0.068],
    [-0.147, 0.09, 0.085, 0.042],
    [-0.046, 0.118, 0.111, 0.009],
    [0.055, 0.122, 0.113, -0.003],
    [0.146, 0.102, 0.09, 0.001],
    [0.238, 0.07, 0.047, 0.014],
    [0.32, 0.002, 0.002, 0.021],
  ]
  const b = new Skin()
  b.patch(sections.length - 1, 28, (u, v) =>
    new T.Color(snowy).lerp(
      new T.Color(mantle),
      clamp((Math.cos(v * 2 * Math.PI) - 0.1) * 3) * Math.sin(Math.PI * clamp((u - 0.17) / 0.83)),
    ),
  )
  b.build(root)
  // Blend the rump into the moving feather roots. The breast and shoulders
  // stay fixed on the rib cage as the rear of the body shifts.
  const centre = new Pose().tailPoint(0.46, 0, new V())
  const offset = new V()
  let previous = NaN,
    lastSteer = NaN
  return (pose: Pose) => {
    if (previous === pose.balance && lastSteer === pose.steer) return
    lastSteer = pose.steer
    previous = pose.balance
    pose.tailPoint(0.46, 0, offset).sub(centre)
    for (const [z, w, h, y] of sections) {
      const blend = clamp((z - 0.07) / 0.25) ** 1.45
      for (let j = 0; j <= 28; j++) {
        const a = (j / 28) * 2 * Math.PI
        b.vertex(
          w * Math.sin(a) + blend * offset.x,
          y + h * Math.cos(a) + blend * offset.y,
          z + blend * offset.z,
        )
      }
    }
    b.done()
  }
}
const lead = [-0.119, -0.145, -0.112, -0.052],
  back = [0.129, 0.112, 0.076, 0.01]
// The black tips are the most visible part of the wing when seen edge-on.
// About 30 Pa supports the outer panel in a glide. Bend the whole web a
// little under load, then let the individual feather ends move freely.
function section(w: Wing, t: number, v: number, bend: number, out: V) {
  const s = clamp(t, 0, 0.99999) * 3,
    i = Math.floor(s),
    u = s - i
  const x = w.joints[i],
    end = w.joints[i + 1]
  const pivot = lerp(lead[i], lead[i + 1], u),
    chord = lerp(back[i], back[i + 1], u) - pivot
  const depth = pivot + v * chord
  dir.subVectors(end, x).multiplyScalar(w.side)
  dir.z = 0
  dir.normalize()
  cross.set(-dir.y, dir.x, 0)
  const pitch = lerp(w.incidence[i], w.incidence[Math.min(i + 1, 2)], u)
  const camber = 0.11 * chord * Math.sin(Math.PI * clamp(v)) - 0.018 * w.fold * v
  const curve = Math.max(0, (t - 0.52) / 0.48)
  out.lerpVectors(x, end, u).addScaledVector(cross, camber - depth * Math.sin(pitch) + bend * curve * curve)
  if (t > 1) out.addScaledVector(dir, w.side * (t - 1) * 0.92)
  out.z += depth * Math.cos(pitch)
  return out
}
class Plumage {
  skin = new Skin()
  constructor(parent: T.Group) {
    this.skin.patch(24, 8, (u, v) => new T.Color(u > 0.88 ? black : mantle).lerp(white, v * 0.37 + 0.06))
    for (let row = 0; row < 2; row++)
      for (let j = 0; j < 21; j++) {
        const primary = j >= 13
        this.skin.patch(10, 4, (u, v) => {
          const dark = primary && u > (20 - j) * 0.047 + 0.129 && row === 0
          const dot = dark && (u >= 0.9 || (j > 18 && u > 0.52 && u < 0.66))
          return new T.Color(dot ? snowy : dark ? black : row ? mantle : pearl)
            .multiplyScalar((0.72 + 0.25 * u + 0.05 * (j % 2)) * (0.9 + v * 0.1))
            .lerp(white, !dark && u > 0.87 && row === 0 ? 0.9 : 0)
        })
      }
    this.skin.build(parent)
  }
  draw(w: Wing, t: number, fast: number, flying: boolean) {
    const skin = this.skin
    const bend = flying ? 0.041 * Math.tanh((w.response[2].pressure - 25) / 22) : 0
    for (let i = 0; i <= 24; i++)
      for (let j = 0; j <= 8; j++) {
        section(w, i / 24, j / 8, bend, p)
        skin.vertex(p.x, p.y, p.z)
      }
    // Each overlapping flight feather roots in the same curved panel as its neighbours.
    for (let row = 0; row < 2; row++)
      for (let j = 0; j < 21; j++) {
        const base = (j + 0.32) / 21,
          outer = clamp((j - 12) / 8)
        // Interpolate between the pressure centres. A sharp gust can arrive
        // at the wrist before the shoulder, or reach only one side.
        const panel = clamp(3 * base - 0.5, 0, 2)
        const a = w.response[Math.floor(panel)],
          b = w.response[Math.ceil(panel)],
          f = panel % 1
        const gust = flying ? ruffle(lerp(a.gust, b.gust, f)) : 0
        const stall = flying ? lerp(a.separation, b.separation, f) : 0
        const peel = flying
          ? ease(tune.stallStart - 2, tune.stallStart + 2, lerp(a.angle, b.angle, f) / rad)
          : 0
        const spread = clamp(0.37 * (1 - fast) + 0.24 * gust + 0.29 * peel + 0.65 * stall)
        const ripple = gust * (0.018 * Math.sin(26 * t - j * 0.97) + 0.008 * Math.sin(49 * t - j * 1.37))
        const shake = stall * (0.03 * Math.sin(79 * t + j * 1.7) + 0.013 * Math.sin(55 * t - j * 2.15))
        const flex =
          (0.55 + 0.45 * outer) * (ripple + shake + peel * (row ? 0.027 : 0.013)) +
          outer *
            (0.004 * Math.sin(12 * t + j) * clamp(Math.abs(w.rate) * 0.35) + spread * 0.009 * ((j % 3) - 1))
        for (let i = 0; i <= 10; i++)
          for (let k = 0; k <= 4; k++) {
            const u = i / 10,
              v = k / 4 - 0.5
            const width =
              (0.081 + 0.017 * outer) *
              (1 - (0.38 + 0.26 * spread) * outer * u) *
              Math.sqrt(1 - u ** 6 * 0.997)
            const shift = (outer * (0.106 + 0.026 * spread) - 0.014) * (row ? 0.52 : 1) * u
            const at = base + shift + v * width
            section(w, at, (row ? 0.17 : 0.51) + u * (row ? 0.64 : 0.83), bend, p)
            // Use the local section normal even on a steep downstroke.
            p.addScaledVector(cross, 0.0035 + row * 0.0075 + 0.002 * (1 - 4 * v * v) + flex * u * u)
            p.z += u * (row ? 0 : 0.055 + fast * 0.026) * outer + (1 - Math.abs(v)) * 0.006
            skin.vertex(p.x, p.y, p.z)
          }
      }
    skin.done()
  }
}
// Short overlapping contour feathers. The crown moves with the steady head,
// while the two rows on the mantle follow the bank of the body.
class Contours {
  skin = new Skin()
  private half: number
  constructor(
    parent: T.Group,
    private crown: boolean,
  ) {
    this.half = crown ? 1 : 2
    for (let row = 0; row < (crown ? 1 : 2); row++)
      for (let j = -this.half; j <= this.half; j++)
        this.skin.patch(8, 4, (u, v) =>
          new T.Color(crown ? pearl : 0x586e86)
            .lerp(white, (crown ? 0.85 : 0.38) * u + (v === 0.5 ? 0.14 : 0))
            .multiplyScalar(1 - 0.39 * Math.abs(v - 0.5)),
        )
    this.skin.build(parent, crown ? down : plumage)
  }
  draw(flow: V, t: number, gust: number) {
    const { skin, crown } = this
    const lean = Math.tanh((6 * flow.x) / (3 + Math.abs(flow.z)))
    const raised = 1 - ease(4, 16, flow.z) + clamp(flow.y * 0.24, -0.2, 0.5)
    for (let row = 0; row < (crown ? 1 : 2); row++)
      for (let j = -this.half; j <= this.half; j++) {
        const edge = Math.abs(j) / this.half
        const length = (crown ? 0.117 : 0.155) - (crown ? 0.017 : 0.036) * edge
        const ripple = gust * (0.012 + 0.014 * Math.sin(38 * t + j - 2 * row))
        for (let i = 0; i <= 8; i++) {
          const u = i / 8,
            tip = u * u
          const width = (crown ? 0.031 : 0.052) * (1 - 0.47 * tip) * Math.sqrt(1 - 0.999 * u ** 4)
          const x = crown
            ? 0.015 * j * (1 + 0.47 * u) + 0.1 * lean * tip
            : 0.031 * j * (1 + 0.21 * u) + 0.056 * lean * tip
          const z = (crown ? -0.069 : -0.061 + 0.072 * row) + length * u * (1 - 0.19 * Math.abs(lean))
          const y = crown
            ? 0.102 + (0.055 + raised * 0.059) * u + (0.007 * j - 0.019 * edge - 0.026 + ripple) * tip
            : 0.113 - 0.012 * row - 0.025 * edge * edge + 0.04 * u + (0.022 * raised - 0.051 + ripple) * tip
          for (let k = 0; k <= 4; k++) {
            const v = k / 4 - 0.5
            skin.vertex(x + width * v, y - width * (0.4 * v * v + v * j * 0.17), z)
          }
        }
      }
    skin.done()
  }
}
export class Gull {
  root = new T.Group()
  head = new T.Group()
  legs: T.Group[] = []
  eyes: T.Group[] = []
  tail = new Skin()
  private shapeBody = body(this.root)
  readonly crown = new Contours(this.head, true)
  readonly mantle = new Contours(this.root, false)
  wings = [new Plumage(this.root), new Plumage(this.root)]
  snack: T.Mesh
  constructor(parent: T.Object3D) {
    const root = this.root,
      head = this.head
    parent.add(root)
    root.add(head)
    mesh(head, 'ball', snowy, 0, 0.025, -0.041, 0.181, 0.181, 0.218)
    mesh(head, 'ball', snowy, 0, -0.016, 0.017, 0.16, 0.157, 0.18)
    mesh(head, 'ball', ochre, 0, 0.011, -0.185, 0.065, 0.048, 0.142)
    mesh(head, 'ball', 0xffc23e, 0, 0.023, -0.16, 0.067, 0.048, 0.11)
    mesh(head, 'ball', ochre, 0, 0.001, -0.235, 0.036, 0.041, 0.04)
    mesh(head, 'ball', 0xe05224, 0, -0.006, -0.212, 0.046, 0.018, 0.03)
    this.snack = mesh(head, 'cube', colors.lemon, 0, -0.008, -0.211, 0.234, 0.026, 0.026)
    this.snack.rotation.z = 0.23
    for (const side of [-1, 1]) {
      mesh(head, 'ball', 0xe9642b, side * 0.079, 0.045, -0.08, 0.021, 0.039, 0.038)
      const eye = new T.Group()
      this.eyes.push(eye)
      head.add(eye)
      eye.position.set(side * 0.081, 0.045, -0.081)
      mesh(eye, 'ball', 0xffdb58, 0, 0, 0, 0.023, 0.032, 0.032)
      mesh(eye, 'ball', black, side * 0.006, 0, -0.002, 0.019, 0.025, 0.025)
      mesh(eye, 'ball', snowy, side * 0.014, 0.005, -0.006, 0.005, 0.008, 0.008)
      const leg = new T.Group()
      this.legs.push(leg)
      root.add(leg)
      leg.position.set(side * 0.051, -0.065, 0.08)
      mesh(leg, 'pole', 0xda7d43, 0, -0.057, 0, 0.017, 0.119, 0.017)
      if (side === 1) {
        mesh(leg, 'pole', colors.sea, 0, -0.089, 0, 0.024, 0.031, 0.024)
        mesh(leg, 'pole', snowy, 0, -0.088, 0, 0.025, 0.006, 0.025)
      }
      mesh(leg, 'ball', 0xe8994a, 0, -0.117, -0.019, 0.048, 0.015, 0.078)
      for (let i = -1; i <= 1; i++) {
        const toe = mesh(leg, 'ball', 0xea9242, i * 0.018, -0.116, -0.046, 0.012, 0.013, 0.07)
        toe.rotation.y = -i * 0.31
      }
    }
    // Dark subterminal bands and white tips give the tail a visible trailing edge.
    for (let i = 0; i < 13; i++)
      this.tail.patch(10, 4, (u, v) =>
        new T.Color(snowy)
          .lerp(new T.Color(0x364e68), u === 0.8 ? 0.95 : u === 0.7 ? 0.47 : 0)
          .multiplyScalar(0.66 + 0.34 * u - 0.15 * Math.abs(v - 0.5) + (i % 2) * 0.055),
      )
    this.tail.build(root)
  }
  draw(b: Pose, t: number, idle: boolean, crash: boolean, food: boolean, golden = false) {
    plumage.color.setHex(golden ? 0xffb510 : 0xffffff)
    plumage.emissive.setHex(golden ? 0xb65c04 : 0)
    down.emissive.setHex(golden ? 0xffad16 : 0x8c96a2)
    b.place(this.root.position.setScalar(0))
    this.root.quaternion.copy(b.q)
    this.shapeBody(b)
    const h = this.head
    h.position.set(0, 0.055 + (idle ? 0.027 : 0) * Math.sin(t * 3), -0.18)
    if (crash) h.quaternion.identity()
    else headPose(b, h.quaternion, idle ? -1.91 * Math.cos(t * 1.18 - 0.85) * Math.cos(t * 0.54 - 0.39) : 0)
    const blink = clamp(1 - Math.abs(((t + 0.34) % 4.16) - 2.1) * 12)
    for (const eye of this.eyes) eye.scale.y = 1 - 0.95 * blink
    this.snack.visible = food
    const gust = crash ? 0 : ruffle(Math.max(b.wings[0].response[0].gust, b.wings[1].response[0].gust))
    this.crown.draw(headFlow.copy(b.flow).applyQuaternion(inverse.copy(h.quaternion).invert()), t, gust)
    this.mantle.draw(b.flow, t, gust)
    const fast = ease(4, 16, b.flow.z)
    this.wings.forEach((w, i) => {
      w.draw(b.wings[i], t, fast, !idle && !crash)
      this.legs[i].position.z = 0.08 + (0.029 * b.balance) / tune.balanceMax
      this.legs[i].rotation.x = idle
        ? -0.08
        : crash
          ? 0.7 * Math.cos(t * 16 + i)
          : -1.86 -
            (0.36 * b.balance) / tune.balanceMax +
            0.116 * Math.cos(t * 5 + i) +
            b.fan * (0.87 - 0.67 * Math.abs(b.steer)) +
            0.27 * b.wings[i].stroke
    })
    for (let j = 0; j < 13; j++)
      for (let i = 0; i <= 10; i++)
        for (let k = 0; k <= 4; k++) {
          const u = i / 10,
            v = k / 4 - 0.5,
            r = (j - 6) / 6
          const width = 0.057 * v * Math.sqrt(1 - u ** 9 * 0.999)
          b.tailPoint(u, r, p, width)
          this.tail.vertex(p.x, p.y + 0.005 * Math.sin(u * 3) - 0.006 * v * v, p.z)
        }
    this.tail.done()
  }
}
