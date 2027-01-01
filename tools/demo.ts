// The separate, offline demonstration can send key events and read the HUD.
// The underlying game code and its assets stay byte-for-byte the same.
import { readFileSync, writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import R from '@dimforge/rapier3d-compat'
import { Game } from '../src/sim/game'
import { V } from '../src/sim/common'
import { course, beachCount } from '../src/sim/course'
import { briefing } from '../src/view/coach'
import { defaults } from '../src/sim/input'
import { recorded, stopAt } from './lesson'
import { dispatch, run, type Change } from './replay'

await R.init()
const full = JSON.parse(readFileSync('tests/seed73.keys.json', 'utf8')) as Change[]
function secondPass(id: string, name: string, mode: string, target: number) {
  const { summary, changes } = run(mode)
  assert.equal(summary.events.filter((e) => e === 'miss').length, 1)
  return { id, name, end: Math.round(summary.time * 120), target, tape: changes }
}
const examples = [
  { id: 'course', name: 'The whole coast', end: recorded.end, target: course.length },
  { id: 'opening', name: 'Six tricks in 52 seconds', end: stopAt.lesson, target: beachCount + 1 },
  { id: 'climb', name: 'Climb and build speed', end: stopAt.climb, target: 0, tape: run('climb').changes },
  { id: 'turn', name: 'The first three turns', end: stopAt.save, target: 3 },
  secondPass('retry', 'Miss and circle back', 'circuit', beachCount),
  secondPass('kites', 'Recover a missed bank', 'loop-kite', 1),
  secondPass('chase', 'Drone, take two', 'loop-drone', beachCount + 1),
]
const runs = examples.map((example) => ({
  ...example,
  seed: 73,
  tape: 'tape' in example ? example.tape : full.filter(([t]) => t < example.end),
}))
const reviews = course.map((mark, i) => ({
  id: mark.kind,
  name: mark.name,
  target: i + 1,
  guide: briefing(
    mark.kind,
    defaults.map((_, j) => '{' + j + '}'),
  ),
  start: 0,
  end: 0,
  reward: mark.reward,
}))
const launch = { height: 0, speed: 0 }
for (const r of runs) {
  const g = new Game(r.seed)
  if (r.id === 'climb') {
    launch.height = g.bird.p.y
    launch.speed = g.bird.v.distanceTo(g.weather.sample(g.bird.p, 0, new V()))
  }
  let i = 0
  for (let t = 0; t < r.end; t++) {
    if (r.tape[i]?.[0] === t) dispatch(g.keys, r.tape[i++][1])
    const prior = g.index
    g.step()
    if (r.id === 'course' && g.index !== prior) {
      reviews[prior].end = Math.min(recorded.end, g.tick + 156)
      if (reviews[g.index]) reviews[g.index].start = g.tick
    }
    assert.equal(g.tick, t + 1)
  }
  assert.equal(i, r.tape.length)
  assert.equal(g.index, r.target)
  assert.equal(g.phase, r.target === course.length ? 'won' : 'flying')
  assert.equal(g.fries, Number(r.target >= beachCount) + Number(r.target === course.length))
  if (r.id === 'climb') {
    assert.ok(g.missed && g.bird.p.y > launch.height + 15 && g.bird.speed > launch.speed + 1)
  }
  console.log(r.name, r.seed, g.phase, g.index, g.fries, g.distance.toFixed(2) + ' m')
  g.bird.free()
}
const base = readFileSync('Seagull.html', 'utf8')
const lessonPage = readFileSync('tools/demo.html', 'utf8').replace('/* DEMO_DATA */', () =>
  JSON.stringify({ defaults, runs, launch, reviews, total: course.length }).replaceAll('<', '\\u003c'),
)
const html = base.replace('</main>', () => '</main>\n' + lessonPage)
assert.ok(html.includes(lessonPage) && html.replace('\n' + lessonPage, '') === base)
writeFileSync('Seagull Demo.html', html)
console.log('Ready. Double-click Seagull Demo.html.')
