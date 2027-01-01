import * as T from 'three'
import { V } from '../sim/common'

export const colors = {
  white: 0xfff8e9,
  foam: 0xd9efed,
  sea: 0x158e9d,
  navy: 0x183e54,
  red: 0xe83d2b,
  orange: 0xfe7427,
  lemon: 0xffc23a,
  ink: 0x192738,
  blue: 0x2e85be,
  wood: 0x996748,
  brass: 0xe6ac4a,
}
// A cambered vane with a dark band so it stays visible against sea or sky.
function feather() {
  const positions: number[] = [],
    tints: number[] = [],
    indices: number[] = []
  for (let j = 0; j <= 10; j++) {
    const u = j / 10
    const half = 0.5 * Math.sin(Math.PI * u) ** 0.58
    const tint = new T.Color(j === 7 || j === 8 ? colors.ink : colors.white)
    for (let k = -1; k <= 1; k++) {
      const i = positions.length / 3
      positions.push(k * half + 0.29 * u * u, 0.45 * u * u - Math.abs(k) * half * 0.36, u - 0.5)
      tint
        .clone()
        .multiplyScalar(k === -1 ? 0.64 : 1)
        .toArray(tints, i * 3)
      if (j && k > -1) indices.push(i - 4, i - 3, i, i - 4, i, i - 1)
    }
  }
  const geo = new T.BufferGeometry()
  geo.setIndex(indices)
  geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  geo.setAttribute('color', new T.Float32BufferAttribute(tints, 3))
  geo.computeVertexNormals()
  return geo
}
// Six stitched panels. Separate vertices at the seams keep the colours
// crisp even when the ball fills the screen on the return.
function beachBall() {
  const g = new T.SphereGeometry(0.5, 48, 24).toNonIndexed()
  const uv = g.getAttribute('uv')
  const panels = [colors.red, colors.white, colors.blue, colors.white, colors.orange, colors.white]
  const tint = new T.Color(),
    tints: number[] = []
  for (let i = 0; i < uv.count; i += 3) {
    const u = (uv.getX(i) + uv.getX(i + 1) + uv.getX(i + 2)) / 3
    const v = (uv.getY(i) + uv.getY(i + 1) + uv.getY(i + 2)) / 3
    tint.set(v < 0.125 || v > 0.875 ? colors.lemon : panels[Math.floor(u * 6)])
    for (let j = 0; j < 3; j++) tint.toArray(tints, (i + j) * 3)
  }
  return g.setAttribute('color', new T.Float32BufferAttribute(tints, 3))
}
const forms = {
  beach: beachBall(),
  feather: feather(),
  cube: new T.BoxGeometry(),
  spectator: new T.IcosahedronGeometry(0.5),
  spark: new T.SphereGeometry(0.5, 8, 5),
  ball: new T.SphereGeometry(0.5, 12, 8),
  stone: new T.DodecahedronGeometry(0.5),
  pebble: new T.IcosahedronGeometry(0.5, 1),
  pole: new T.CylinderGeometry(0.5, 0.5, 1, 9),
  cone: new T.ConeGeometry(0.5, 1, 9),
  taper: new T.CylinderGeometry(0.31, 0.5, 1, 10),
  cap: new T.SphereGeometry(0.5, 12, 5, 0, Math.PI * 2, 0, Math.PI / 2),
  halo: new T.TorusGeometry(0.5, 0.026, 6, 32),
}
export type Shape = keyof typeof forms
const matrix = new T.Matrix4(),
  rot = new T.Quaternion(),
  size = new V(),
  pt = new V(),
  angles = new T.Euler(),
  diff = new V(),
  up = new V(0, 1, 0),
  c = new T.Color()
const painted = new T.MeshLambertMaterial({ vertexColors: true })
const glow = new T.MeshBasicMaterial()
const lit = new T.MeshLambertMaterial({ color: 0xffffff })
const vane = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide, emissive: 0x383d49 })
const mats = new Map<number, T.Material>()
export function mesh(
  parent: T.Object3D,
  k: Shape,
  color: number,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  l: number,
) {
  if (!mats.has(color)) mats.set(color, new T.MeshStandardMaterial({ color, roughness: 0.78 }))
  const o = new T.Mesh(forms[k], mats.get(color))
  o.position.set(x, y, z)
  o.scale.set(w, h, l)
  parent.add(o)
  o.castShadow = true
  o.receiveShadow = true
  return o
}
type Batch = { values: number[]; colors: number[]; model?: T.InstancedMesh }
// One draw per shape, per spatial group. Animations reuse the same GPU buffers.
export class Shapes {
  group = new T.Group()
  batches = new Map<Shape, Batch>()
  constructor(
    parent: T.Object3D,
    readonly dynamic = false,
  ) {
    parent.add(this.group)
  }
  clear() {
    for (const b of this.batches.values()) {
      b.values.length = 0
      b.colors.length = 0
    }
  }
  private put(k: Shape, col: number) {
    let batch = this.batches.get(k)
    if (!batch) {
      batch = { values: [], colors: [] }
      this.batches.set(k, batch)
    }
    matrix.compose(pt, rot, size).toArray(batch.values, batch.values.length)
    c.set(col).toArray(batch.colors, batch.colors.length)
  }
  add(
    k: Shape,
    col: number,
    x: number,
    y: number,
    z: number,
    w: number,
    h = w,
    l = w,
    rx = 0,
    ry = 0,
    rz = 0,
  ) {
    pt.set(x, y, z)
    size.set(w, h, l)
    rot.setFromEuler(angles.set(rx, ry, rz, k === 'feather' ? 'YXZ' : 'XYZ'))
    this.put(k, col)
  }
  beam(
    col: number,
    x: number,
    y: number,
    z: number,
    xx: number,
    yy: number,
    zz: number,
    r: number,
    k: Shape = 'pole',
    depth = r,
  ) {
    diff.set(xx - x, yy - y, zz - z)
    size.set(r, diff.length(), depth)
    pt.set((x + xx) / 2, (y + yy) / 2, (z + zz) / 2)
    rot.setFromUnitVectors(up, diff.normalize())
    this.put(k, col)
  }
  flush() {
    for (const [shape, b] of this.batches) {
      const n = b.values.length / 16
      if (!b.model || b.model.instanceMatrix.count < n) {
        if (b.model) {
          this.group.remove(b.model)
          b.model.dispose()
        }
        const count = this.dynamic ? Math.max(32, Math.ceil(n * 1.35)) : n
        const mesh = new T.InstancedMesh(
          forms[shape],
          shape === 'beach' ? painted : shape === 'spark' ? glow : shape === 'feather' ? vane : lit,
          count,
        )
        mesh.castShadow = mesh.receiveShadow = true
        mesh.frustumCulled = !this.dynamic
        mesh.instanceColor = new T.InstancedBufferAttribute(new Float32Array(count * 3), 3)
        if (this.dynamic) mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
        this.group.add(mesh)
        b.model = mesh
      }
      b.model.count = n
      b.model.instanceMatrix.array.set(b.values)
      b.model.instanceColor!.array.set(b.colors)
      b.model.instanceMatrix.needsUpdate = true
      b.model.instanceColor!.needsUpdate = true
    }
    if (!this.dynamic) this.clear()
  }
  dispose() {
    this.group.removeFromParent()
    for (const b of this.batches.values()) b.model?.dispose()
  }
}
