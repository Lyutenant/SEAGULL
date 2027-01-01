// Measure the actual gap between a success and the first sign of progress
// on the next task. A single-contact trick has no partial score, so its
// entire approach counts. No distances are inferred from landmark centres.
import { DT } from '../src/sim/common'
import { course } from '../src/sim/course'
import type { Game } from '../src/sim/game'
import { Key } from '../src/sim/input'

export class Approaches {
  readonly gaps: { seconds: number; metres: number; strokes: number }[] = []
  private startTick = 0
  private startDistance = 0
  private strokes = 0
  private held = false
  private waiting = true

  observe(game: Game, prior: number) {
    const pressed = !!(game.keys.mask & Key.Space)
    if (pressed && !this.held) this.strokes++
    this.held = pressed
    const advanced = prior !== game.index
    const r = game.tricks
    if (
      this.waiting &&
      (advanced ||
        game.pending ||
        r.banked ||
        r.progress > 0 ||
        r.stage > 0 ||
        r.passage ||
        r.racing ||
        r.drop.flying)
    ) {
      this.gaps.push({
        seconds: (game.tick - this.startTick) * DT,
        metres: game.distance - this.startDistance,
        strokes: this.strokes,
      })
      this.waiting = false
    }
    if (advanced) {
      this.startTick = game.tick
      this.startDistance = game.distance
      this.strokes = 0
      this.waiting = true
    }
  }
}

// Count from the first to the last Space press before any other flight
// key is used. Include the rests, even across objective boundaries.
export function longestStrokeSequence(changes: readonly [number, number][]) {
  let from = 0,
    count = 0,
    previous = 0
  let longest = { from: 0, seconds: 0, strokes: 0 }
  for (const [tick, mask] of changes) {
    if (mask & ~Key.Space) count = 0
    else if (mask === Key.Space && !(previous & Key.Space)) {
      if (!count) from = tick
      count++
      const seconds = (tick - from) * DT
      if (seconds > longest.seconds || (seconds === longest.seconds && count > longest.strokes))
        longest = { from, seconds, strokes: count }
    }
    previous = mask
  }
  return longest
}

export function approachReport(gaps: Approaches['gaps']) {
  const rows = gaps.map(({ seconds, metres, strokes }, i) => ({
    trick: course[i].name,
    'seconds to first progress': +seconds.toFixed(2),
    'metres flown': Math.round(metres),
    strokes,
  }))
  console.table(rows)
  for (const field of ['seconds', 'metres'] as const) {
    const sorted = gaps.map((gap) => gap[field]).sort((a, b) => a - b)
    const mid = (sorted.length - 1) / 2
    const median = (sorted[Math.floor(mid)] + sorted[Math.ceil(mid)]) / 2
    const unit = field === 'seconds' ? 's' : 'm'
    console.log(
      'First progress',
      median.toFixed(2),
      unit + ' median,',
      Math.max(...sorted).toFixed(2),
      unit + ' longest',
    )
  }
  console.log(
    gaps.filter((g) => g.seconds < 10).length,
    'of',
    gaps.length,
    'tricks register progress in under 10 s.',
  )
}
