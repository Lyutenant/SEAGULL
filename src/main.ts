import R from '@dimforge/rapier3d-compat'
import { Game, Event as Cue } from './sim/game'
import { course, chapters } from './sim/course'
import { Key, Keys, movements, savedCodes } from './sim/input'
import { Clock, stamp, V, rad } from './sim/common'
import { Mix, levels } from './audio'
import { View } from './view/view'
import { navigation, heading } from './view/navigation'
import { briefing, coach } from './view/coach'
import { instruments } from './view/instruments'
import { newWeather } from './sim/coast'
import './style.css'

const el = (name: string) => document.getElementById(name)!
const label = (code: string) =>
  code
    .replace(/^Key|^Digit/, '')
    .replace('ArrowUp', '↑')
    .replace('ArrowDown', '↓')
    .replace('ArrowLeft', '←')
    .replace('ArrowRight', '→')
const query = new URLSearchParams(location.search)
const seed = () => crypto.getRandomValues(new Uint32Array(1))[0] % 100000
const inspect = query.has('inspect')
const audio = new Mix()
const clock = new Clock()
await R.init()
const view = new View()
const game = new Game(query.has('seed') ? Number(query.get('seed')) >>> 0 : seed(), signal)
let reviewStart = 0
let replaySpeed = 1
let paused = false,
  rebind = -1,
  note = '',
  until = -1,
  last = 0,
  idleTime = 0,
  fps = 0,
  previousHint = '',
  controlHint = '',
  hintUntil = 0,
  previousLeg = ''
const wind = new V(),
  rightWing = new V()
try {
  for (const version of [3, 2, 1]) {
    const codes = localStorage.getItem(version === 1 ? 'seagull.keys' : 'seagull.keys.v' + version)
    if (codes) {
      game.keys = new Keys(savedCodes(JSON.parse(codes), version))
      break
    }
  }
  audio.muted = localStorage.getItem('seagull.mute') === '1'
  audio.volumeTo(+(localStorage.getItem('seagull.volume') ?? 0.74))
} catch {
  /* Storage is optional. */
}
function sync() {
  el('mute').classList.toggle('muted', audio.muted)
  el('mute').setAttribute('aria-label', audio.muted ? 'Unmute (M)' : 'Mute (M)')
  ;(el('vol') as HTMLInputElement).value = String(Math.round(audio.volume * 100))
  try {
    localStorage.setItem('seagull.keys.v3', JSON.stringify(game.keys.codes))
    localStorage.setItem('seagull.mute', audio.muted ? '1' : '0')
    localStorage.setItem('seagull.volume', String(audio.volume))
  } catch {
    /* Private browsing. */
  }
}
function signal(name: Cue, n?: number) {
  if (reviewStart) return
  audio.event(game, name)
  if (name === 'crash' || name === 'brush') view.scatter(game.bird.p, name === 'crash' ? 21 : 3)
  if (name === 'goal' || name === 'grab') hintUntil = 0
  if (name === 'grab' || name === 'goal' || name === 'miss' || name === 'brush') {
    note =
      name === 'grab'
        ? game.goal.reward
        : name === 'miss'
          ? game.tricks.failure || 'Missed it · Circle back'
          : name === 'brush'
            ? (n === 2 ? 'Tail' : n ? 'Right' : 'Left') + ' feather brush'
            : course[game.index - 1].reward
    el('note').className = name === 'miss' ? 'miss' : ''
    until = game.time + (name === 'miss' ? 2.65 : 1.88)
  }
}
function reset(next = game.weather.seed) {
  reviewStart = 0
  replaySpeed = 1
  audio.stop()
  view.reset()
  game.reset(next)
  paused = false
  clock.rest = 0
  last = 0
  idleTime = 0
  el('sheet').hidden = true
  rebind = -1
  note = ''
  until = -1
  previousLeg = ''
  previousHint = ''
  hintUntil = 0
}
function bindings() {
  el('guide-task').textContent = game.goal.name
  el('launch-help').hidden = game.phase !== 'nest'
  el('sheet').querySelector('.card')!.scrollTop = 0
  el('briefing').textContent = briefing(game.goal.kind, game.keys.codes.map(label))
  const list = el('bindings')
  list.replaceChildren()
  const chord = (a: number, b: number) => [a, b].map((i) => label(game.keys.codes[i])).join(' + ')
  el('power-key').textContent = label(game.keys.codes[6])
  el('turn-left').textContent = chord(0, 3)
  el('turn-right').textContent = chord(1, 2)
  for (const i of [4, 5, 0, 1, 2, 3, 6]) {
    const key = game.keys.codes[i]
    const btn = document.createElement('button'),
      box = document.createElement('kbd')
    box.textContent = i === rebind ? '…' : label(key)
    btn.append(box, movements[i])
    btn.onclick = () => {
      rebind = i
      bindings()
    }
    list.append(btn)
  }
  // A combination has no separate binding. Show the current pair in the
  // vacant cell next to the stroke so people can find the brake at a glance.
  const flare = document.createElement('div')
  flare.className = 'pair'
  const pair = document.createElement('kbd')
  pair.textContent = chord(2, 3)
  flare.append(pair, 'Flare · slow down')
  list.append(flare)
}
function menu() {
  const won = game.phase === 'won',
    ended = won || game.phase === 'lost'
  el('sheet').hidden = false
  el('kicker').textContent = 'Seagull  /  ' + game.weather.pattern.name + ' · ' + game.weather.seed
  el('title').textContent = won ? 'The perfect getaway.' : ended ? game.cause : 'Flight guide'
  el('guide').hidden = ended
  el('resume').hidden = ended
  el('result').hidden = !ended
  el('album').hidden = !ended || !el('album').childElementCount
  if (ended) {
    const completed = course[game.index - 1]
    el('result').innerHTML =
      '<strong>' +
      stamp(game.time) +
      ' flown &nbsp; · &nbsp; ' +
      (game.distance / 1000).toFixed(2) +
      ' km &nbsp; · &nbsp; ' +
      game.fries +
      ' / 2 fries</strong><br>' +
      game.index +
      ' / ' +
      course.length +
      ' tasks  ·  Last cleared — ' +
      (completed ? completed.name : 'None') +
      '<br>' +
      (won ? 'You escaped with both fries.' : game.lesson)
  } else bindings()
}
function pause() {
  if (game.phase === 'lost' || game.phase === 'won' || paused) return
  game.keys.clear()
  audio.stop()
  paused = true
  last = 0
  menu()
}
function resume() {
  if (!paused) return
  paused = false
  last = 0
  rebind = -1
  el('sheet').hidden = true
  game.keys.clear()
}
function mute() {
  audio.mute()
  sync()
}
function keydown(e: KeyboardEvent) {
  if (e.metaKey || e.altKey || e.ctrlKey) return
  const slider = paused && e.target === el('vol') && rebind === -1
  if (!slider && (e.code === 'Space' || e.code.startsWith('Arrow') || game.keys.codes.includes(e.code)))
    e.preventDefault()
  if (e.repeat) return
  if (document.hidden) return
  if (e.isTrusted) void audio.unlock()
  if (rebind >= 0) {
    if (e.code === 'Escape') {
      rebind = -1
      bindings()
      return
    }
    if (
      !/^(Key[A-Z]|Digit[0-9]|Space|Arrow\w+|Comma|Period|Slash|Semicolon|Quote|ShiftLeft|ShiftRight)$/.test(
        e.code,
      ) ||
      ['KeyM', 'KeyP', 'KeyR', 'KeyV', 'KeyH'].includes(e.code)
    )
      return
    const a = game.keys.codes,
      other = a.indexOf(e.code)
    if (other !== -1) a[other] = a[rebind]
    a[rebind] = e.code
    rebind = -1
    previousHint = ''
    sync()
    bindings()
    return
  }
  switch (e.code) {
    case 'KeyR':
      reset()
      return
    case 'Escape':
    case 'KeyP':
    case 'KeyH':
      paused ? resume() : pause()
      return
    case 'KeyM':
      mute()
      return
    case 'KeyV':
      view.debug = !view.debug
      el('stats').hidden = !view.debug
      return
  }
  if (!paused) game.keys.set(e.code, true)
}
function control(mask: number) {
  const cups = mask & (Key.J | Key.K)
  if (cups === (Key.J | Key.K)) return '2+3|Flare to slow down · release early'
  if (cups === Key.J && mask & Key.D) return '1+2|Bank and steer right'
  if (cups === Key.K && mask & Key.A) return '0+3|Bank and steer left'
  if (cups === Key.J) return '2|Left wing lifts · bank right'
  if (cups === Key.K) return '3|Right wing lifts · bank left'
  if ((mask & (Key.W | Key.S)) === (Key.W | Key.S)) return '4+5|Balance held'
  if (mask & Key.W) return '4|Tail back · trade speed for height'
  if (mask & Key.S) return '5|Tail in · dive for speed'
  if ((mask & (Key.A | Key.D)) === (Key.A | Key.D)) return '0+1|Centre the tail'
  if (mask & Key.A) return '0|Yaw left · release to centre'
  if (mask & Key.D) return '1|Yaw right · release to centre'
  return ''
}
function hint(tips: string) {
  const { index, missed, time, goal, tricks } = game
  if (game.phase === 'nest') return '6|Tap to take flight'
  if (game.phase !== 'flying') return ''
  const { mask } = game.keys
  if (goal.kind === 'rocket' || goal.kind === 'dive' || tricks.racing) return tips
  const [left, right] = game.bird.wings
  const roll = rightWing.set(1, 0, 0).applyQuaternion(game.bird.q).y
  if (Math.max(left.buffet, right.buffet) > 0.15) {
    hintUntil = 0
    if (game.bird.separation < 0.1) return '|Keep wings open · let speed build'
    const cups = mask & (Key.J | Key.K)
    if (cups)
      return cups === (Key.J | Key.K)
        ? '2+3|Release both to restore airflow'
        : (cups === Key.J ? '2' : '3') + '|Release the raised wing'
    if (game.bird.balance > 0.5 || game.bird.v.y > -2.5) return '5|Ease your beak down to recover'
    return '|Open your wings · let speed build'
  }
  if (game.bird.wingsHeldDown && mask & Key.Space) return '6|Wings held down · release to glide'
  if (game.bird.v.y < -5 && game.bird.speed > 11.5 && game.bird.balance < 10)
    return '4|Shift back to pull out'
  // A tap remains readable for a moment. Retire it before the hand so a
  // recent correction can't look like an instruction to bank at the fry.
  if (game.goal?.food !== undefined && view.dist < 15) {
    hintUntil = 0
    return ''
  }
  if (index < 5 && Math.abs(roll) > 0.43) return (roll > 0 ? '2' : '3') + '|Tap to ease the bank'
  // Keep a short tap readable. Never let an old input bury a warning.
  const move = control(mask)
  if (move) {
    controlHint = move
    hintUntil = time + 0.82
  }
  if (game.fries === 1 && game.tick - game.firstFry < 510) return '6|Tap twice a second to climb away'
  if (game.fries === 2) return '6|Stroke to gain 7 m and clear the deck'
  if (missed && view.behind && Math.abs(roll) < 0.17)
    return (heading(game).side < 0 ? '0+3' : '1+2') + '|Turn around for another pass'
  if (tips) return tips
  if (time < hintUntil && index < 6) return controlHint
  if (goal.kind === 'kite' && !tricks.banked && time < 6) return '0+3|Bank left for ¼ second, then release'
  if (index === 0 && tricks.banked && view.dist < 22 && !missed && view.marker.x > -0.12)
    return '1+2|Start your turn back right'
  if (index === 1 && time < 10 && view.marker.x > 0.06) return '1+2|Turn toward the balloons'
  if (index === 2 && view.dist > 50) return '2/3|Tap the opposite wing to level out'
  if (goal.kind === 'cat' && !tricks.drop.flying && view.dist > 38) return '|Fly over the centre of the towel'
  if (goal.kind === 'drone' && !view.behind && view.dist > 14) return '|Stay inside until the far end'
  if (game.goal?.food !== undefined && !view.behind && view.dist < 89 && view.dist > 15)
    return goal.kind !== 'dessert' && game.bird.speed > 13.5
      ? '2+3|Tap to flare and slow down'
      : '|Glide over the hand · aim with your beak'

  return ''
}
function hud(dt: number) {
  instruments(game)
  const { bird: f, goal: g, phase } = game
  const chapter = g?.chapter ?? 12
  const key = [game.index, phase].join()
  if (key !== previousLeg) {
    previousLeg = key
    el('leg').innerHTML =
      '<b>' +
      String(chapter).padStart(2, '0') +
      ' / 12</b><i></i>' +
      chapters[chapter - 1] +
      (g ? '<span>Trick ' + (game.index + 1) + ' / ' + course.length + '</span>' : '')
    el('task').textContent = phase === 'impact' || phase === 'lost' ? game.cause : (g?.name ?? 'Escaped')
  }
  const [detail, keys] = coach(game)
  const text = hint(keys)
  if (text !== previousHint || (!text && !el('hint').hidden)) {
    const box = el('hint')
    const [ids, copy] = text.split('|')
    const reuse = text && previousHint && previousHint.split('|')[0] === ids
    previousHint = text
    box.hidden = !text
    if (!reuse) box.replaceChildren()
    if (reuse) box.lastElementChild!.textContent = copy
    else if (text) {
      ids
        .split(/[+/]/)
        .filter(Boolean)
        .forEach((i, j) => {
          const k = document.createElement('kbd')
          k.textContent = label(game.keys.codes[+i])
          if (j) box.append(ids.includes('/') ? 'or' : '+')
          box.append(k)
        })
      const span = document.createElement('span')
      span.textContent = copy
      box.append(span)
    }
  }
  el('hint').classList.toggle(
    'urgent',
    game.tricks.hot || (g?.kind === 'dive' && game.tricks.plunged && f.p.y < 180),
  )
  navigation(game, view, detail)
  const message = phase === 'flying' && game.time < until ? note : ''
  if (el('note').textContent !== message) el('note').textContent = message
  fps = dt > 0 ? fps * 0.92 + 0.08 / dt : fps
  if (view.debug) {
    game.weather.sample(f.p, game.time, wind)
    const a = (v: number) => v.toFixed(1).padStart(5)
    el('stats').textContent = [
      'SEED ' + game.weather.seed + '    ' + stamp(game.time) + '    ' + Math.round(game.distance) + ' m',
      'AIR ' + a(f.speed) + ' m/s   ALT ' + a(f.p.y) + ' m   VY ' + a(f.v.y),
      'WIND X/Y/Z ' + wind.toArray().map(a).join(' '),
      'ENERGY ' + a(f.energy) + ' J    WINGS ' + a(f.power.wings) + ' W',
      'WIND ' + a(f.power.wind) + ' W    LOSS ' + a(f.power.losses - f.power.posture) + ' W',
      'BALANCE ' +
        a(f.balance) +
        '°   FAN ' +
        Math.round(f.fan * 100) +
        '%   FATIGUE ' +
        Math.round(100 * f.fatigue) +
        '%',
      'STEER ' + a(f.steer * 100) + '%   SLIP ' + a(f.slip / rad) + '°',
      'TWIST ' +
        f.wings.map((w) => a(w.twist)).join(' / ') +
        '   STALL ' +
        Math.round(f.separation * 100) +
        '%',
      'AoA L ' +
        f.panels
          .slice(0, 3)
          .map((s) => a(s.alpha / rad))
          .join(' '),
      'AoA R ' +
        f.panels
          .slice(3, 6)
          .map((s) => a(s.alpha / rad))
          .join(' '),
      Math.round(fps) +
        ' fps  ' +
        (dt * 1000).toFixed(1) +
        ' ms   ' +
        view.renderer.info.render.calls +
        ' draws',
    ].join('\n')
  }
}
function step() {
  if (paused) return
  if (inspect) window.dispatchEvent(new CustomEvent('flight:tick', { detail: game.tick }))
  if (!paused) game.step()
}
function frame(now: number) {
  requestAnimationFrame(frame)
  if (paused || !el('sheet').hidden) return
  // Only the separate read-only lesson player uses this fast lead-in. It
  // must replay every keyboard event, contact and score from the nest.
  if (reviewStart) {
    const until = performance.now() + 26
    while (game.tick < reviewStart && !paused) {
      const tick = game.tick
      step()
      if (game.tick === tick || game.phase !== 'flying') {
        reviewStart = 0
        break
      }
      if (game.tick % 120 === 0 && performance.now() > until) return
    }
    if (paused) return
    reviewStart = last = 0
  }
  const dt = last ? Math.max(0, (now - last) / 1000) : 0
  last = now
  idleTime += Math.min(dt, 0.05)
  const alpha = clock.advance(dt * replaySpeed, step)
  if (paused) return
  view.draw(game, alpha, Math.min(0.1, dt), idleTime)
  hud(dt)
  audio.update(game)
  if (game.phase === 'lost' || game.phase === 'won') {
    game.keys.clear()
    menu()
  }
}
function start() {
  sync()
  window.addEventListener('keydown', keydown)
  window.addEventListener('keyup', (e) => game.keys.set(e.code, false))
  window.addEventListener('blur', pause)
  window.addEventListener('pagehide', pause)
  document.addEventListener('freeze', pause)
  view.renderer.domElement.addEventListener('webglcontextlost', pause)
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) pause()
  })
  window.addEventListener('pointerdown', () => {
    void audio.unlock()
  })
  el('mute').onclick = mute
  el('pause').onclick = el('help').onclick = pause
  el('restart').onclick = () => reset()
  el('weather').onclick = () => {
    reset(newWeather(game.weather.seed, seed()))
  }
  el('resume').onclick = resume
  el('vol').oninput = (e) => {
    audio.volumeTo(Number((e.target as HTMLInputElement).value) / 100)
    sync()
  }
  el('default').onclick = () => {
    game.keys = new Keys()
    previousHint = ''
    bindings()
    sync()
  }
  if (import.meta.env.MODE === 'standalone' && inspect && document.getElementById('practice-data')) {
    // Half speed changes the display clock only. Inputs still arrive on
    // their original 120 Hz ticks and the same physics steps run in order.
    window.addEventListener('flight:pace', (event) => {
      replaySpeed = (event as CustomEvent<number>).detail === 0.5 ? 0.5 : 1
    })
    window.addEventListener('flight:review', (event) => {
      const tick = (event as CustomEvent<number>).detail
      if (game.phase === 'nest' && Number.isSafeInteger(tick) && tick > 0) reviewStart = tick
    })
  }
  if (inspect)
    Object.defineProperty(window, 'flightStatus', {
      value: () => ({
        tick: game.tick,
        seed: game.weather.seed,
        phase: game.phase,
        paused,
        mask: game.keys.mask,
        goal: game.index,
        task: game.goal?.kind,
        missed: game.missed,
        progress: game.tricks.progress,
        racing: game.tricks.racing,
        jet: game.bird.jet.toArray(),
        drop: game.tricks.drop.flying,
        fries: game.fries,
        cause: game.cause,
        distance: game.distance,
        position: game.bird.p.toArray(),
        speed: game.bird.speed,
        balance: game.bird.balance,
        steer: game.bird.steer,
        slip: game.bird.slip / rad,
        fan: game.bird.fan,
        stroke: game.bird.wings[0].stroke,
        wind: game.weather.sample(game.bird.p, game.time, wind).toArray(),
        pattern: game.weather.pattern.name,
        energy: game.bird.energy,
        separation: game.bird.separation,
        attack: game.bird.panels.slice(0, 6).map((s) => s.alpha / rad),
        levels: levels(game),
        audio: audio.ctx?.state,
        ready: audio.ready,
        playing: audio.active.size,
        counts: { ...audio.counts },
        muted: audio.muted,
        calls: view.renderer.info.render.calls,
        triangles: view.renderer.info.render.triangles,
        geometries: view.renderer.info.memory.geometries,
      }),
    })
  frame(performance.now())
  el('loading').hidden = true
  performance.mark('nest-ready')
}
start()
