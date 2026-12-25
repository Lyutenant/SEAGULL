// Key bit order is part of the replay format.
export const defaults = ['KeyA', 'KeyD', 'KeyJ', 'KeyK', 'KeyW', 'KeyS', 'Space']
export const movements = [
  'Steer tail · yaw left',
  'Steer tail · yaw right',
  'Lift left wing · bank right',
  'Lift right wing · bank left',
  'Tail back · beak up',
  'Tail in · beak down',
  'Stroke both wings',
]
export const Key = { A: 1, D: 2, J: 4, K: 8, W: 16, S: 32, Space: 64 } as const
export function savedCodes(codes: unknown, version = 3) {
  if (
    !Array.isArray(codes) ||
    codes.length !== 7 ||
    new Set(codes).size !== 7 ||
    !codes.every((c) => typeof c === 'string' && c.length > 0)
  )
    return [...defaults]
  if (version === 3) return [...codes] as string[]
  // The old independent strokes and manual fan have no counterpart. Keep
  // custom wing and balance bindings when they don't conflict with a new key.
  const keys = [...defaults]
  const old = ['KeyD', 'KeyK', ...(version === 1 ? ['KeyS', 'KeyL'] : ['KeyW', 'KeyS'])]
  for (let i = 2; i <= 5; i++) {
    const code = codes[i]
    if (code === old[i - 2] || [defaults[0], defaults[1], defaults[6]].includes(code)) continue
    const other = keys.indexOf(code)
    if (other >= 0) keys[other] = keys[i]
    keys[i] = code
  }
  return keys
}
export class Keys {
  mask = 0
  constructor(public codes = [...defaults]) {}
  set(code: string, down: boolean) {
    const i = this.codes.indexOf(code)
    if (i < 0) return false
    this.mask = down ? this.mask | (1 << i) : this.mask & ~(1 << i)
    return true
  }
  clear() {
    this.mask = 0
  }
}
