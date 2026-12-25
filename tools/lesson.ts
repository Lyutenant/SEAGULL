import { Key } from '../src/sim/input'
// Fixed reference for the archived seed 73 inputs, shared with the offline
// demo and browser checks. These values never drive the flight model.
export const recorded = { end: 169567, distance: 17407.96, changes: 4350 }
// [start tick, held ticks, keys]. A sparse, open-loop first theft on weather 73.
// The last strokes are half a second apart. No access to bird position or course state.
export const lesson = [
  [0, 18, Key.Space],
  [144, 32, Key.A | Key.K],
  [780, 38, Key.D | Key.J],
  [1500, 29, Key.A | Key.K],
  [2400, 22, Key.D | Key.J],
  [2700, 18, Key.Space],
  [2940, 18, Key.Space],
  [3180, 18, Key.Space],
  [3528, 19, Key.A | Key.K],
  [3780, 18, Key.Space],
  [4500, 15, Key.A | Key.K],
  ...Array.from({ length: 21 }, (_, i) => [4560 + i * 60, 18, Key.Space]),
]
// Compare the same glide, powered flight and two different entries into a bank.
export const stopAt: Record<string, number> = {
  lesson: 6240,
  climb: 3000,
  glide: 1200,
  pairs: 1200,
  bank: 960,
  turn: 960,
  save: 2700,
  balance: 1320,
  flare: 1080,
}
export const exercises = {
  // Fly past the kites on purpose. One half-second balance change starts
  // with the third downstroke. The rest of the flight uses Space alone.
  climb: [...Array.from({ length: 50 }, (_, i) => [i * 60, 20, Key.Space]), [120, 60, Key.S]],
  glide: [[0, 18, Key.Space]],
  pairs: Array.from({ length: 8 }, (_, i) => [i * 72, 18, Key.Space]),
  bank: [
    [0, 18, Key.Space],
    [480, 36, Key.J],
  ],
  turn: [
    [0, 18, Key.Space],
    [480, 36, Key.D | Key.J],
  ],
  // Start the same way, hold one posture to separation, then recover.
  balance: [
    [0, 18, Key.Space],
    [480, 300, Key.W],
    [780, 173, Key.S],
    [971, 27, Key.A | Key.K],
    [1020, 44, Key.W],
  ],
  flare: [
    [0, 18, Key.Space],
    [480, 144, Key.J | Key.K],
  ],
  save: lesson.slice(0, 5),
  // Contact checks also used to audition the matching sounds.
  water: [
    [0, 18, Key.Space],
    [60, 36, Key.K],
  ],
  bounce: [
    [0, 18, Key.Space],
    [60, 22, Key.K],
    [900, 150, Key.S],
  ],
  brush: [
    [0, 18, Key.Space],
    [80, 47, Key.J],
  ],
}
export function playLesson(tick: number, sequence = lesson) {
  let m = 0
  for (const [t, n, keys] of sequence) if (tick >= t && tick < t + n) m |= keys
  return m
}
