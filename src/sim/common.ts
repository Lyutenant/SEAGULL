export { Vector3 as V, Quaternion as Q } from 'three'
export const DT = 1 / 120
export const rad = Math.PI / 180
export const clamp = (v: number, min = 0, max = 1) => Math.min(max, Math.max(min, v))
export const ease = (a: number, b: number, x: number) => {
  const f = clamp((x - a) / (b - a))
  return f * f * (3 - 2 * f)
}
export const approach = (value: number, target: number, amount: number) =>
  value + clamp(target - value, -amount, amount)
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t
export function random(seed: number) {
  let n = seed | 0
  return () => {
    n = (Math.imul(n, 1664525) + 1013904223) | 0
    return (n >>> 0) / 4294967296
  }
}
export function stamp(seconds: number) {
  const s = Math.floor(seconds)
  return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0')
}
export class Clock {
  rest = 0
  advance(elapsed: number, step: () => void) {
    this.rest += clamp(elapsed, 0, DT * 12)
    while (this.rest >= DT - 1e-10) {
      this.rest -= DT
      step()
    }
    return clamp(this.rest / DT)
  }
}
