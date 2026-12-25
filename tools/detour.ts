// Test flights only. Miss one task deliberately, make a real 360 degree
// seaward circuit, come back through it, and keep flying for another 34 m.
import { clamp } from '../src/sim/common'
import { course } from '../src/sim/course'
import type { Game } from '../src/sim/game'
import { Key } from '../src/sim/input'
import { Pilot } from './pilot'
import { playLesson } from './lesson'

export const loops = ['loop-kite', 'loop-pop', 'loop-cat', 'loop-drone']
export class Detour extends Pilot {
  private turning = false
  private index: number
  constructor(mode: string, seed: number) {
    super(true, seed)
    this.index = course.findIndex((g) => g.kind === mode.slice(5))
    const { x, s, y, kind } = course[this.index]
    const radius = 59
    const wide = x - (kind === 'cat' ? 10 : 18)
    const high = kind === 'kite' ? 26 : kind === 'pop' ? 20 : 11
    // Come back between the towers on the approach to the cat.
    const back = kind === 'cat' ? x - 8 : x
    const turn = s + 104,
      home = Math.max(s - 94, 6)
    this.turn = [[0, 0, 30]]
    this.next = 1
    if (this.index) this.turn.push([s + 17, wide, high])
    for (let j = 0; j <= 24; j++) {
      const a = (Math.PI * j) / 24
      this.turn.push([turn + radius * Math.sin(a), wide - radius * (1 - Math.cos(a)), high])
    }
    for (let j = 0; j <= 24; j++) {
      const a = (Math.PI * j) / 24
      this.turn.push([home - radius * Math.sin(a), back - radius * (1 + Math.cos(a)), high])
    }
    this.turn.push([s + 16, x, y], [s + 67, x, y])
  }
  override aim(game: Game) {
    const { x, y, z } = game.bird.p
    const path = this.turn
    while (this.next < path.length - 1 && Math.hypot(path[this.next][0] + z, path[this.next][1] - x) < 23)
      this.next++
    const [s, tx, ty] = path[this.next]
    return { heading: Math.atan2(tx - x, s + z), height: ty - y, climb: clamp((ty - y) * 0.6, -1.5, 1.4) }
  }
  controls(game: Game) {
    const t = game.tick
    if (this.index === 0 && t < 990) return t < 18 ? Key.Space : 0
    if (game.index < this.index) return playLesson(t)
    if (this.turning && t % 4 !== 0) return game.keys.mask
    this.turning = true
    return this.fly(game)
  }
  cleared(game: Game) {
    return game.index > this.index && -game.bird.p.z > course[this.index].s + 34
  }
}
