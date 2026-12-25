import { V, type Q, rad, clamp } from '../sim/common'
import { tune } from '../sim/flight'
import type { Game } from '../sim/game'

const look = new V()
const bearings = ['Ahead', 'Ahead right', 'Right', 'Back right', 'Behind', 'Back left', 'Left', 'Ahead left']

// Orthographic projection onto a ring tilted toward the player. The vector
// starts at the centre. A dashed plumb line connects it to its horizontal shadow.
export function projectWind(w: V, attitude: Q) {
  look.set(0, 0, -1).applyQuaternion(attitude)
  const heading = Math.atan2(look.x, -look.z)
  const ahead = w.x * Math.sin(heading) - w.z * Math.cos(heading)
  const side = w.x * Math.cos(heading) + w.z * Math.sin(heading)
  const speed = w.length()
  const scale = 31 / Math.max(0.03, speed)
  const x = scale * side
  const shadow = -scale * ahead * (16 / 31)
  const y = shadow - scale * w.y * Math.sqrt(1 - (16 / 31) ** 2)
  const direction =
    Math.hypot(side, ahead) < 0.03 ? '' : bearings[(Math.round(Math.atan2(side, ahead) / (45 * rad)) + 8) % 8]
  return { x, y, shadow, speed, direction }
}
const el = (id: string) => document.getElementById(id)!
function print(id: string, value: string) {
  const e = el(id)
  if (e.textContent !== value) e.textContent = value
}
const sample = new V()
export function instruments(game: Game) {
  const f = game.bird
  game.weather.sample(f.p, game.time, sample)
  const { x, y, shadow, speed, direction } = projectWind(sample, f.q)
  const tipX = 39 + x,
    tipY = 37 + y
  const vertical =
    Math.abs(sample.y) < 0.05 ? 'Level' : (sample.y > 0 ? 'Rise ' : 'Sink ') + Math.abs(sample.y).toFixed(1)
  const vane = el('weather-vane')
  const trend = sample.y > 0.45 ? 'lift' : sample.y < -0.35 ? 'sink' : ''
  if (vane.dataset.air !== trend) vane.dataset.air = trend
  print('wind-speed', speed.toFixed(1))
  print('wind-heading', [direction, vertical].filter(Boolean).join(' · '))
  el('wind-shadow').setAttribute('d', 'M39 37l' + x + ' ' + shadow)
  el('wind-rise').setAttribute('d', 'M' + tipX + ' ' + (37 + shadow) + 'V' + tipY)
  el('wind-shaft').setAttribute('d', 'M39 37l' + x + ' ' + y)
  const theta = Math.atan2(y, x) / rad
  el('wind-tip').setAttribute('transform', 'translate(' + tipX + ' ' + tipY + ') rotate(' + theta + ')')
  el('wind-tip').setAttribute(
    'd',
    Math.hypot(x, y) > 7 ? 'M3 0L-8 -5L-6 0L-8 5Z' : 'M-4 0a4 4 0 1 1 8 0a4 4 0 1 1-8 0',
  )
  const flying = game.phase === 'flying'
  el('forecast').hidden = game.phase !== 'nest'
  if (game.phase === 'nest') print('forecast', game.weather.pattern.name + '  ·  ' + game.weather.seed)
  el('flight').hidden = !flying
  el('balance').hidden = !flying
  if (!flying) {
    el('warning').hidden = true
    return
  }
  print('airspeed', f.speed.toFixed(1))
  print('height', f.p.y.toFixed(1))
  const portion = f.balance / tune.balanceMax
  el('tail-feather').setAttribute(
    'transform',
    'translate(40,22) rotate(' +
      -portion * 24 +
      ') scale(' +
      (0.86 + 0.14 * portion) +
      ' ' +
      (1 + 0.64 * f.fan) +
      ') translate(-40,-22)',
  )
  const n = Math.round(Math.abs(portion) * 100)
  print('tail-position', n ? (portion > 0 ? 'Back ' : 'Forward ') + n + '%' : 'Centred')
  // Relative airflow at the body, distinct from the ground-referenced wind.
  // The dot moves to the side the beak needs to turn toward.
  const slip = clamp(f.slip / (14 * rad), -1, 1)
  const dot = el('slip-dot')
  dot.setAttribute('cx', String(43 + 36 * slip))
  dot.setAttribute('cy', String(52.5 - 4.5 * slip * slip))
  const left = f.wings[0].buffet,
    right = f.wings[1].buffet
  const high = Math.max(left, right)
  const alert = el('warning')
  alert.hidden = high < 0.15
  if (!alert.hidden) {
    // The warning decays over several ticks, while the angle is instantaneous.
    // Don't label the wing as stalled once the airflow has reattached.
    const returning = f.separation < 0.1
    const stalled = high > 0.48 && f.separation > 0.48
    const [l, r] = f.wings
    const which =
      l.flutter > 0.15 && r.flutter > 0.15 ? 'Both wings' : l.flutter > r.flutter ? 'Left wing' : 'Right wing'
    let angle = 0
    for (let j = 0; j < 6; j++) angle = Math.max(angle, Math.abs(f.panels[j].alpha))
    const degrees = Math.round(clamp(angle / rad, 0, 180))
    print(
      'warning',
      returning
        ? 'Airflow returning'
        : (stalled ? 'Stall' : 'High angle') + ' · ' + which + ' · ' + degrees + '° AoA',
    )
    alert.classList.toggle('stall', stalled)
    alert.classList.toggle('returning', returning)
  }
}
