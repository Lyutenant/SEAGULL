import { mkdirSync, writeFileSync, readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import assert from 'node:assert/strict'
import R from '@dimforge/rapier3d-compat'
import { Game, beak, snackDistance } from '../src/sim/game'
import { chapters, course, foodGates, snack, beachCount } from '../src/sim/course'
import { DT, V } from '../src/sim/common'
import { Key, Keys, defaults } from '../src/sim/input'
import { playLesson, exercises, stopAt } from './lesson'
import { Approaches, approachReport, longestStrokeSequence } from './pacing'
import { Pilot } from './pilot'
import { Detour, loops } from './detour'
export type Change = [tick: number, mask: number]
export function dispatch(keys: Keys, mask: number) {
  for (let j = 0; j < 7; j++)
    if ((keys.mask ^ mask) & (1 << j)) keys.set(defaults[j], Boolean(mask & (1 << j)))
}
export function run(mode = 'full', inputs?: Change[], verbose = false, seed = 73) {
  // This archived flight contains only tick and held-key mask pairs.
  // Reproduce it without asking a pilot to make any decisions.
  if (mode === 'recorded' && !inputs) {
    assert.equal(seed, 73, 'The recorded weather is 73')
    const file = new URL('../tests/seed73.keys.json', import.meta.url)
    inputs = JSON.parse(readFileSync(file, 'utf8')) as Change[]
    assert.ok(
      inputs.every(
        ([tick, mask], i, tape) =>
          Number.isInteger(tick) &&
          tick > (tape[i - 1]?.[0] ?? -1) &&
          Number.isInteger(mask) &&
          mask >= 0 &&
          mask < 128,
      ),
    )
  }
  const pilot = new Pilot(mode === 'wide', seed)
  if (mode === 'wide') {
    pilot.offsetX = -0.12
    pilot.offsetY = -0.415
  }
  const detour = loops.includes(mode) ? new Detour(mode, seed) : undefined
  const circuit = mode === 'circuit' || mode === 'wide'
  const retry = mode === 'circuit' || mode === 'return' || mode === 'retry-crash'
  if (retry) {
    pilot.offsetX = 0.19
    pilot.offsetY = -0.55
    pilot.finalX = 0.25
    pilot.finalY = -0.05
  }
  const events: string[] = [],
    changes: Change[] = [],
    splits: number[] = [],
    brushes: number[] = []
  const exercise = exercises[mode as keyof typeof exercises]
  const guided = !inputs && !detour && !exercise && mode !== 'lesson' && mode !== 'sparse'
  const limit = stopAt[mode] ?? 190000
  const approaches = new Approaches()
  const closest = [Infinity, Infinity]
  const passes: { food: number; forward: boolean; closest: number; at: number; friesAtEntry: number }[] = []
  let lastPassTick = -1000,
    peak = 0,
    descent = 0,
    pullout = 0
  const oldTip = new V(),
    tip = new V(),
    oldFry = new V(),
    fry = new V()
  let k = 0,
    last = -1,
    grabTick = 0
  const game = new Game(seed, (name) => {
    if (name === 'brush') {
      brushes.push(game.tick)
      return
    }
    if (name === 'stroke' || name === 'recover' || name === 'whistle' || name === 'sneeze') return
    if (name === 'grab') grabTick = game.tick
    events.push(name)
    if (name === 'miss') {
      if (verbose) console.log('miss', game.time, game.goal.name, game.tricks.failure)
      return
    }
    splits.push(game.tick)
    if (verbose)
      console.log(
        game.tick,
        game.time.toFixed(2) + 's',
        Math.round(game.distance) + 'm',
        name,
        name === 'crash' ? game.cause : course[game.index - (name === 'grab' ? 0 : 1)]?.name,
      )
  })
  if (mode === 'strike') {
    pilot.offsetX = 0.14
    pilot.offsetY = -0.9
  }
  for (let i = 0; i < limit; i++) {
    let mask = game.keys.mask
    if (inputs) {
      if (inputs[k]?.[0] === game.tick) mask = inputs[k++][1]
    } else if (detour) mask = detour.controls(game)
    else if (mode === 'lesson') mask = playLesson(i)
    else if (exercise) mask = playLesson(i, exercise)
    else if (mode === 'sparse') mask = pilot.sparse(game)
    else if (i % 4 === 0) {
      // Fly the first attempt wide by a few centimetres. Only after a miss,
      // plan a seaward circuit. Keep both wings up until clear on the way back.
      if (retry && game.missed && game.goal.food === 0 && !pilot.next && -game.bird.p.z >= 450) {
        pilot.circuit = true
        pilot.offsetX = 0.04
        pilot.offsetY = -0.33
      }
      mask = pilot.fly(game)
      if (
        (((mode === 'crash' || mode === 'retry-crash') && game.fries === 1) ||
          (mode === 'final-crash' && game.fries === 2)) &&
        game.tick > grabTick + 12
      )
        mask = Key.Space | Key.S
    }
    if (guided && i % 4 === 0 && !pilot.circuit && mask & Key.Space) {
      // Enter both thefts in a glide to leave room for the wing over the hand.
      const along = -game.bird.p.z
      if ((along >= (pilot.next ? 387 : 393) && along < 419) || (along >= 7223 && along < 7254))
        mask &= ~Key.Space
    }
    if (mask !== last) {
      changes.push([i, mask])
      dispatch(game.keys, mask)
      last = mask
    }
    const diving = game.goal.kind === 'dive'
    const prior = game.index
    game.step()
    approaches.observe(game, prior)
    peak = Math.max(peak, game.bird.p.y)
    if (diving) {
      descent = Math.max(descent, -game.bird.v.y)
      if (game.goal.kind !== 'dive') pullout = game.bird.p.y
    }
    for (let id = 0; id < foodGates.length; id++) {
      if (Math.abs(game.bird.p.z + foodGates[id].s) >= 6) continue
      const dist = snackDistance(
        id,
        beak(game.prev, oldTip),
        beak(game.bird, tip),
        snack(id, game.time - DT, oldFry),
        snack(id, game.time, fry),
      )
      if (game.tick - lastPassTick > 120)
        passes.push({
          food: id,
          forward: game.bird.v.z < 0,
          closest: dist,
          at: game.tick,
          friesAtEntry: game.fries,
        })
      const pass = passes.at(-1)!
      if (dist < pass.closest) {
        pass.closest = dist
        pass.at = game.tick
      }
      lastPassTick = game.tick
      closest[id] = Math.min(closest[id], dist)
    }
    if (
      game.phase !== 'flying' ||
      detour?.cleared(game) ||
      (circuit && game.index >= beachCount && game.bird.p.z < -525)
    )
      break
  }
  if (mode === 'recorded') assert.equal(k, inputs?.length)
  const { phase, cause, distance, time, fries, index } = game
  const summary = {
    seed,
    mode,
    phase,
    cause,
    distance,
    time,
    fries,
    index,
    events,
    splits,
    brushes,
    approaches: approaches.gaps,
    closest,
    passes,
    peak,
    descent,
    pullout,
    position: game.bird.p.toArray(),
    effort: game.bird.work,
  }
  game.bird.free()
  return { summary, changes }
}
// Time each task from the previous success, including launch to the kites.
// A go-around belongs to the task it was needed for.
export function pacing(splits: number[]) {
  const times = splits.map((n, i) => (n - (splits[i - 1] ?? 0)) * DT)
  const sorted = times.slice().sort((a, b) => a - b)
  const middle = (sorted.length - 1) / 2
  return {
    times,
    median: (sorted[Math.floor(middle)] + sorted[Math.ceil(middle)]) / 2,
    longest: Math.max(...times),
    under15: times.filter((t) => t < 15).length,
  }
}
function report({ summary, changes }: ReturnType<typeof run>) {
  const { times, median, longest, under15 } = pacing(summary.splits)
  approachReport(summary.approaches)
  const taps = longestStrokeSequence(changes)
  console.log(
    'Longest sequence with Space alone',
    taps.strokes,
    'strokes over',
    taps.seconds.toFixed(2),
    's from tick',
    taps.from,
  )
  const presses = defaults.map(
    (_, i) => changes.filter(([, mask], j) => mask & ~(changes[j - 1]?.[1] ?? 0) & (1 << i)).length,
  )
  console.table(
    chapters.map((name, i) => {
      const durations = times.filter((_, j) => course[j].chapter === i + 1)
      return {
        region: name,
        tasks: durations.length,
        'total s': +durations.reduce((a, b) => a + b, 0).toFixed(2),
        'longest s': +Math.max(...durations).toFixed(2),
      }
    }),
  )
  console.log(
    'Task times from the nest',
    median.toFixed(2),
    's median,',
    longest.toFixed(2),
    's longest,',
    under15,
    'under 15 s.',
  )
  console.log(
    'Key presses',
    Object.fromEntries(defaults.map((code, i) => [code.replace(/^Key/, ''), presses[i]])),
  )
}
// For each trick, replay the approach with its original keys. Then try two
// simple habits instead of the rest of the tape. This is a design check for
// repetitive challenges, not a prediction of player success.
function compareInputs({ summary, changes }: ReturnType<typeof run>) {
  assert.equal(summary.phase, 'won')
  const game = new Game(summary.seed)
  function attempt(i: number, flap: boolean) {
    game.reset(summary.seed)
    const start = summary.splits[i - 1] ?? 0
    let next = 0
    for (let t = 0; t < start; t++) {
      if (changes[next]?.[0] === t) dispatch(game.keys, changes[next++][1])
      game.step()
    }
    assert.equal(game.index, i)
    assert.equal(game.tick, start)
    const limit = summary.splits[i] + 15 / DT
    while (game.tick < limit && game.index === i && !game.missed) {
      if (game.phase !== 'nest' && game.phase !== 'flying') break
      const stroke = game.tick < 18 || (flap && (game.tick - start) % 60 < 20)
      dispatch(game.keys, stroke ? Key.Space : 0)
      game.step()
    }
    return game.index > i
  }
  const rows = course.map((g, i) => ({ trick: g.name, glide: attempt(i, false), flap: attempt(i, true) }))
  game.bird.free()
  console.table(rows)
  console.log(rows.filter(({ glide, flap }) => !glide && !flap).length, 'tricks resisted both simple inputs.')
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await R.init()
  const mode = process.argv[2] || 'full'
  if (
    ![
      'full',
      'sparse',
      'recorded',
      'lesson',
      'strike',
      'crash',
      'circuit',
      'wide',
      'return',
      'retry-crash',
      'final-crash',
      ...loops,
      ...Object.keys(exercises),
    ].includes(mode)
  )
    throw Error('Unknown replay mode')
  const seed = Number(process.argv.slice(3).find((s) => s !== '--habits') ?? 73) >>> 0
  const path = '.local/' + mode + (seed === 73 ? '' : '-' + seed) + '.json'
  const first = run(mode, undefined, true, seed)
  mkdirSync('.local', { recursive: true })
  writeFileSync(path, JSON.stringify(first))
  const second = run(mode, JSON.parse(readFileSync(path, 'utf8')).changes, false, seed)
  assert.deepEqual(first, second)
  console.log('Independent key playback matched exactly.', first.changes.length, 'changes', first.summary)
  const r = first.summary
  if (stopAt[mode]) assert.ok(r.phase === 'flying' && Math.round(r.time * 120) === stopAt[mode])
  if (mode === 'save') assert.equal(r.index, 3)
  if (loops.includes(mode)) {
    assert.equal(r.phase, 'flying')
    assert.equal(r.events.filter((e) => e === 'miss').length, 1)
    assert.equal(course[r.index - 1].kind, mode.slice(5))
  }
  if (mode === 'lesson')
    assert.ok(r.fries === 1 && r.phase === 'flying' && r.position[2] < -560 && r.index === beachCount + 1)
  if (mode === 'full' || mode === 'sparse' || mode === 'recorded' || mode === 'return')
    assert.equal(r.phase, 'won')
  if (mode === 'circuit' || mode === 'wide')
    assert.ok(r.events.includes('miss') && r.fries === 1 && r.phase === 'flying')
  if (mode.endsWith('crash')) assert.ok(r.phase === 'impact' && r.fries === (mode === 'final-crash' ? 2 : 1))
  if (mode === 'water') assert.match(r.cause, /Water/)
  if (mode === 'bounce') assert.match(r.cause, /Umbrella/)
  if (mode === 'brush') assert.ok(r.brushes.length > 0 && r.brushes[0] + 120 < r.time * 120)
  if (mode === 'strike') assert.ok(!r.fries && r.cause.includes('Lunch owner'))
  if (r.phase === 'won') report(first)
  if (process.argv.includes('--habits')) compareInputs(first)
}
