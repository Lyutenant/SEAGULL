import { V, clamp, ease } from '../sim/common'
import { freeFlight, target, servings, type Gate } from '../sim/course'
import { progressNeeded } from '../sim/tricks'
import {
  captainAt,
  flockX,
  slalomX,
  toastWaves,
  pinsAt,
  ride,
  pierPhase,
  boost,
  tankDelay,
} from '../sim/stunts'
import { coach } from './coach'
export { raceLead } from './coach'
import { beak, reach, type Game } from '../sim/game'
import type { View } from './view'

const origin = new V(),
  here = new V(),
  centre = new V(),
  next = new V(),
  projection = new V()
const corners = Array.from({ length: 4 }, () => new V())
const el = (id: string) => document.getElementById(id)!
const show = (id: string, value: string) => {
  const node = el(id)
  if (node.textContent !== value) node.textContent = value
}
// Guidance for a stretch points along it. It never supplies a scoring position.
export function guidePoint(game: Game, out: V) {
  const g = game.goal
  const p = game.bird.p
  target(g, game.time, out)
  if (g.start === undefined || g.kind === 'volley') return out
  const s = -p.z,
    r = game.tricks
  if (r.returnTo !== undefined || (game.missed && (s > g.s || game.bird.v.z > 0))) {
    out.z = -(r.returnTo ?? g.start)
    if (g.kind === 'flock') out.x = flockX(g.start)
    if (g.kind === 'slalom') out.x = slalomX(g.start)
    return out
  }
  const next = clamp(s + 54, g.start, g.s)
  out.z = -next
  if (g.kind === 'race') out.z = r.racing ? -g.s : -g.start
  if (g.kind === 'slalom') out.x = slalomX(Math.min(2580, next))
  if (g.kind === 'flock') out.x += flockX(next) - g.x
  if (g.kind === 'hat') out.z = -captainAt(r.boatAt < 0 ? 0 : game.time - r.boatAt, r.boatStart)
  if (g.kind === 'bowl') out.z = -pinsAt
  if (g.kind === 'toast') {
    const wave = toastWaves[r.progress]
    out.x = wave.x
    if (wave.kind === 'under') out.y = 13
    out.z = -wave.s
  }
  if (g.kind === 'coaster') out.y = r.overPier ? ride.low : ride.crest + 2
  return out
}
export function heading(game: Game) {
  const g = game.goal
  const start = g.food === undefined ? game.bird.p : beak(game.bird, origin)
  return courseLine(g, start, game.bird.v, guidePoint(game, centre))
}
export function instruction(g: Game, prompt = coach(g)[0]) {
  if (!g.goal) return ''
  if (g.tricks.returnTo !== undefined) return prompt
  if (g.missed && !g.pending && !g.tricks.drop.flying && !heading(g).forward)
    return 'Missed it. Circle back for another pass.'
  return prompt
}
// Intersect the current ground track with the actual plane of the task.
// This shows a line, not a trajectory prediction. Gravity, wind and the next
// stroke can move the dot. No heading or attitude correction is applied.
export function courseLine(g: Gate, p: V, v: V, at: V) {
  const dz = at.z - p.z
  const t = Math.abs(v.z) > 0.001 ? dz / v.z : -1
  const dx = at.x - p.x
  const sign = Math.sign(-v.z * dx + v.x * dz) || 1
  const forward = t > 0 && v.x * dx + v.z * dz > 0
  const xError = dx - t * v.x
  const yError = at.y - p.y - v.y * Math.max(0, t)
  // The hand has a circular beak tolerance. Other marks have their own
  // rectangular width and height. A colour change only describes alignment.
  const food = g.food !== undefined
  let outside = Math.hypot(xError, yError) > reach
  if (g.food === 0 && outside) {
    // The static projection aims at the middle of the carton. Test the
    // exact same offset samples as the swept beak collision.
    for (const stick of servings[0]) {
      if (Math.hypot(xError + stick.x + 0.66, yError + stick.y - 0.39) <= reach) {
        outside = false
        break
      }
    }
  }
  const lane = g.kind === 'slalom' || g.kind === 'bowl' || g.kind === 'toast' ? 7 : g.w
  const horizontal = food ? outside && Math.abs(xError) >= Math.abs(yError) : Math.abs(xError) > lane
  const side = forward && !horizontal ? 0 : sign
  const vertical = food ? outside && Math.abs(yError) > Math.abs(xError) : Math.abs(yError) > g.h
  const height = vertical ? Math.sign(yError) : 0
  return { t, side, height, forward }
}

function frame(view: View, g: Gate, at: V) {
  const { cam } = view
  const w = innerWidth / 2,
    h = innerHeight / 2
  const depth = Math.abs(view.pose.p.z - at.z)
  if (g.food !== undefined || g.start !== undefined || depth < 4) return ''
  let path = ''
  for (let i = 0; i < 4; i++) {
    const a = corners[i].set(at.x + (i === 0 || i === 3 ? -g.w : g.w), at.y + (i < 2 ? g.h : -g.h), at.z)
    a.project(cam)
    if (a.z > 1 || a.z < 0) return ''
    a.set((a.x + 1) * w, (1 - a.y) * h, 0)
  }
  // Four open corners stay registered to the world even when banking.
  for (let i = 0; i < 4; i++) {
    const a = corners[i]
    const b = corners[(i + 1) % 4]
    const c = corners[(i + 3) % 4]
    const x = Math.min(0.26, 46 / Math.max(1, a.distanceTo(b)))
    const y = Math.min(0.26, 46 / Math.max(1, a.distanceTo(c)))
    path +=
      'M' +
      (a.x + (b.x - a.x) * x) +
      ' ' +
      (a.y + (b.y - a.y) * x) +
      'L' +
      a.x +
      ' ' +
      a.y +
      'L' +
      (a.x + (c.x - a.x) * y) +
      ' ' +
      (a.y + (c.y - a.y) * y)
  }
  return path
}

export function navigation(game: Game, view: View, detail: string) {
  const { goal: g, phase, bird: f, tricks } = game
  const mark = el('mark'),
    sight = el('sight')
  const flying = phase === 'flying'
  const active = g && (flying || phase === 'nest')
  const meter = el('meter')
  const need = active && progressNeeded(g)
  const coaster = active && g.kind === 'coaster'
  el('ride').hidden = !coaster
  if (coaster) {
    const w = clamp((-f.p.z - g.start!) / (g.s - g.start!))
    el('ride').dataset.phase = pierPhase(f.p.y, tricks.overPier)
    el('car').setAttribute(
      'transform',
      'translate(' + (14 + w * 302) + ' ' + clamp(77 - f.p.y * 2.05, 12, 75) + ')',
    )
  }
  const boostBar = el('boost')
  boostBar.hidden = !active || !tricks.racing
  if (!boostBar.hidden) {
    const glide = f.burst > 0
    boostBar.classList.toggle('glide', glide)
    el('boost-fill').style.width = 100 * clamp(glide ? f.burst / boost.seconds : f.gold / boost.strokes) + '%'
    show('boost-mode', glide ? 'Glide' : 'Flap')
  }
  meter.hidden = !need || !!coaster
  if (need) {
    const fraction = tricks.hot ? tricks.vent / tankDelay : tricks.progress / need
    el('fill').style.width = 100 * clamp(fraction) + '%'
  }
  show('detail', active ? instruction(game, detail) : '')
  mark.hidden = sight.hidden =
    !active || freeFlight(g) || tricks.racing || tricks.drop.flying || !!game.pending
  if (mark.hidden) return
  const { marker, dist, behind } = view
  const { side, height, t, forward } = heading(game)
  if (
    g.start !== undefined &&
    -f.p.z >= g.start &&
    -f.p.z <= g.s &&
    g.kind !== 'race' &&
    g.kind !== 'volley' &&
    (tricks.inZone || g.kind === 'order') &&
    tricks.returnTo === undefined &&
    game.bird.v.z < 0
  ) {
    mark.hidden = sight.hidden = true
    return
  }
  const near = (dist < 10 && g.food === undefined) || dist < 1.4
  if ((near && !behind && (!game.missed || forward)) || tricks.passage) {
    mark.hidden = sight.hidden = true
    return
  }
  const x = behind ? side * 2 : marker.x,
    y = behind ? 0 : marker.y
  // Keep the whole arrow label on screen, including the long "Turn back"
  // text and a three-digit range. Avoid measuring DOM layout each frame.
  const gutter = clamp(0.073 * innerWidth, 112, 140)
  const boundX = Math.max(0, 1 - (2 * gutter) / innerWidth)
  const edge = Math.abs(x) > boundX || y > 0.63 || y < -0.57
  const needsBank = g.kind === 'kite' && !tricks.banked && forward && !side && !height
  const aligned = !side && !height && forward && !needsBank
  const retry = behind || (game.missed && !forward)
  const icon = retry || edge ? 'turn' : aligned ? 'true' : 'guide'
  const state = (g.food !== undefined ? 'food ' : '') + icon
  if (mark.className !== state) mark.className = state
  sight.setAttribute('class', icon)
  const mx = innerWidth * (0.5 + 0.5 * clamp(x, -boundX, boundX))
  let my = innerHeight * (0.5 - 0.5 * clamp(y, -0.57, 0.63))
  // A sharp correction during a close-up can put the edge indicator behind
  // the inset. Keep that arrow below the frame until the mark comes back.
  const inset = el('cameo')
  if (edge && !inset.hidden && x > 0.42 && mx + 80 > parseFloat(inset.style.left)) {
    my = Math.max(my, parseFloat(inset.style.top) + parseFloat(inset.style.height) + 67)
    my = Math.min(my, innerHeight - 68)
  }
  const distance = Math.ceil(dist) + ' m'
  const level = height < 0 ? 'Lower' : 'Climb'
  const turn = side < 0 ? 'Left' : 'Right'
  const diagonal = side && height && forward && !edge
  const label = retry
    ? 'Turn back'
    : needsBank
      ? 'Bank left'
      : diagonal
        ? turn + (height < 0 ? ' + down' : ' + up')
        : side
          ? turn
          : height
            ? level
            : 'On line'
  const angle =
    edge && !behind
      ? Math.atan2(-y * innerHeight, x * innerWidth)
      : needsBank
        ? Math.PI
        : Math.atan2(retry ? 0 : -height, side)
  mark.style.setProperty('--angle', angle + 'rad')
  mark.style.left = mx + 'px'
  mark.style.top = my + 'px'
  const raised =
    my > innerHeight * 0.53 && my < innerHeight * 0.76 && Math.abs(mx - innerWidth / 2) < innerWidth * 0.15
  let lift = raised ? Math.min(138, Math.round(my - innerHeight * 0.51)) : 0
  const drawTrack = forward && t > 0.35 && t < 22 && flying && !edge && !behind
  if (drawTrack) {
    projection
      .copy(g.food === undefined ? f.p : origin)
      .addScaledVector(f.v, t)
      .project(view.cam)
    here.set(((1 + projection.x) * innerWidth) / 2, ((1 - projection.y) * innerHeight) / 2, 0)
    // Don't cover the track pip with the direction label during a dive.
    if (Math.abs(mx - here.x) < 88 && Math.abs(my - lift - 39 - here.y) < 33)
      lift = Math.min(my - 67, Math.ceil(my - here.y + 16))
  }
  mark.style.setProperty('--lift', Math.max(0, lift) + 'px')
  show('steer', label)
  show('meters', distance)
  sight.hidden = edge || behind
  if (sight.hidden) return
  const aperture = frame(view, g, centre)
  el('aperture').setAttribute('d', aperture)
  el('aperture').style.opacity = String(ease(4, 15, dist))
  const aim = el('track')
  // Project the current track into the same plane as the corners. The camera
  // trails and crabs with the gull, so centre-screen alone can't tell this.
  aim.style.display = drawTrack ? '' : 'none'
  let link = ''
  if (drawTrack) {
    aim.setAttribute('transform', 'translate(' + here.x + ' ' + here.y + ')')
    const separation = Math.hypot(here.x - mx, here.y - my)
    if (separation > 38 && !aligned) {
      next.set(mx, my, 0)
      const start = here.lerp(next, 15 / separation)
      next.lerp(here, 16 / (separation - 15))
      link = 'M' + start.x + ' ' + start.y + 'L' + next.x + ' ' + next.y
    }
  }
  el('thread').setAttribute('d', link)
}
