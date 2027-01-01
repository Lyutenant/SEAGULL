import { PerspectiveCamera, type Scene, type WebGLRenderer } from 'three'
import { V, clamp, ease } from '../sim/common'
import { course, landingHeight, type Gate } from '../sim/course'
import type { Game } from '../sim/game'
import type { Pose } from '../sim/flight'
import { nearLane, chaseDepth, sleeper, gooseDistance } from '../sim/tricks'
import { gooseHeight } from './arena'
import { raceLead } from './coach'
import { squidAt } from './stunts'
import { captainAt, pinsAt } from '../sim/stunts'

const look = new V(),
  dir = new V(),
  side = new V()
const photoName = 'Just married'

// A second lens on the actual playfield. Never moves the chase camera or
// runs another simulation. A scissor keeps the extra pass small on Retina.
export class Cameo {
  private camera = new PerspectiveCamera(37, 1.6, 0.045, 2200)
  private frame = document.getElementById('cameo')!
  private title = this.frame.querySelector('span')!
  private sight = document.getElementById('sight')!
  private active = false
  private album = document.getElementById('album')!
  private cards = new Map<string, HTMLElement>()
  private shot = -1
  reset() {
    this.frame.hidden = true
    this.frame.querySelector('canvas')?.remove()
    this.shot = -1
    this.cards.clear()
    this.album.replaceChildren()
    this.album.hidden = true
  }
  // Keep one souvenir per stunt in memory for this run. Read only the
  // scissored camera image, synchronously before WebGL discards the buffer.
  private snapshot(renderer: WebGLRenderer, g: Game, mark: Gate, x: number, y: number, w: number, h: number) {
    if (this.active || this.shot === g.index || !mark) return
    const age = g.time - g.tricks.clearedAt
    const key = mark.kind
    if (key !== 'photo' && key !== 'cat' && key !== 'drone') return
    if (age < (key === 'cat' ? 0.28 : key === 'drone' ? 0.22 : 0.05)) return
    this.shot = g.index
    const dpr = renderer.getPixelRatio()
    const canvas = document.createElement('canvas')
    canvas.width = 384
    canvas.height = 240
    const ctx = canvas.getContext('2d', { alpha: false })
    if (!ctx) return
    ctx.drawImage(renderer.domElement, x * dpr, y * dpr, w * dpr, h * dpr, 0, 0, canvas.width, canvas.height)
    const card = document.createElement('figure')
    const caption = document.createElement('figcaption')
    caption.textContent = key === 'cat' ? 'Beach incident' : key === 'drone' ? 'Lost signal' : photoName
    card.append(canvas, caption)
    this.cards.set(key, card)
    this.album.replaceChildren(...this.cards.values())
    if (key === 'photo') {
      const print = document.createElement('canvas')
      print.width = canvas.width
      print.height = canvas.height
      print.getContext('2d')?.drawImage(canvas, 0, 0)
      this.frame.prepend(print)
    }
  }
  private aim(g: Game, p: Pose) {
    if (g.phase !== 'flying') return ''
    const r = g.tricks,
      age = g.time - r.clearedAt
    const cam = this.camera
    const goal = g.goal
    const toGo = goal.s + p.p.z
    this.active = r.drop.flying
    if (goal.kind === 'race' && r.racing) {
      this.active = true
      const z = -goal.start! - gooseDistance(g.time - r.raceTime)
      look.set(goal.x - 2, gooseHeight(g.time - r.raceTime), z + 1)
      cam.position.copy(look).add(dir.set(5.8, 2.4, -9.4))
      cam.lookAt(look)
      return raceLead(g)
    }
    if (goal.kind === 'hat' && r.boatAt >= 0 && nearLane(goal, p.p)) {
      this.active = true
      look.set(goal.x, 7, -captainAt(g.time - r.boatAt, r.boatStart))
      cam.position.copy(look).add(dir.set(-4, 3.2, 9.4))
      cam.lookAt(look)
      return 'Captain cam'
    }
    const jump = course[g.index - 1]?.kind === 'ski' && age < 2
    if ((goal.kind === 'ski' && -p.p.z > goal.start! - 22 && nearLane(goal, p.p)) || jump) {
      this.active = !jump
      squidAt(p.p, look)
      look.y += 1 + (jump ? Math.max(0, age * (11 - 4.9 * age)) : 0)
      cam.position.copy(look).add(dir.set(6.1, 2, -11.2))
      cam.lookAt(look)
      return jump ? 'No hands!' : 'Tow cam'
    }
    const strike = course[g.index - 1]?.kind === 'bowl' && age < 2
    if ((goal.kind === 'bowl' && pinsAt + p.p.z < 52 && nearLane(goal, p.p)) || strike) {
      this.active = !strike
      const pins = strike ? course[g.index - 1] : goal
      look.set(pins.x, pins.y - 4 + (strike ? age * 6 : 0), -pinsAt - 6)
      cam.position.copy(look).add(dir.set(16, 10, 28))
      cam.lookAt(look)
      return strike ? 'Strike!' : 'Pin cam'
    }
    const hush =
      goal.kind === 'quiet' &&
      nearLane(goal, p.p) &&
      Math.abs(toGo) < 205 &&
      (p.p.z + goal.s) * g.bird.v.z < 0
    const awake = goal.kind === 'quiet' && g.time - r.disturbedAt < 2.2
    if (hush || awake) {
      this.active = true
      sleeper(goal, -1, look)
      cam.position.copy(look).add(dir.set(1.74, 2.5, 6.38))
      look.y += 2.12
      cam.lookAt(look)
      return awake ? 'Wide awake!' : 'Seal cam'
    }
    const mark = r.drop.flying ? g.goal : course[g.index - 1]
    if (!mark || (!r.drop.flying && age > 2.02)) return ''
    const { kind, x, s, y } = mark
    if (kind === 'cat') {
      const leading = r.drop.flying
      const end = landingHeight(mark)
      const height = leading ? Math.min(5, r.drop.at(r.drop.elapsed, look).y - end) : 0
      const back = 3.5 + 0.65 * height
      cam.position.set(x + back * 0.51, end + back * 0.49 + 0.23 * height, -s + back)
      cam.lookAt(x, end + 0.26 + height * 0.3, -s)
      return leading ? 'Incoming' : 'Beach cam'
    }
    if (kind === 'drone') {
      look.set(
        x + mark.w - 0.75,
        y + Math.max(-mark.h + 0.51, 1.47 - 6 * age * age),
        -s + r.lastSide * chaseDepth,
      )
      cam.position.copy(look).add(dir.set(-1.38, 0.24, r.lastSide * 3.53))
      cam.lookAt(look)
      return 'Drone down'
    }
    if (kind === 'photo') {
      dir.copy(g.bird.v).normalize()
      side.set(-dir.z, 0, dir.x).normalize()
      cam.position.copy(p.p).addScaledVector(dir, 2.14).addScaledVector(side, 0.52)
      cam.position.y += 0.33
      cam.lookAt(p.p)
      return photoName
    }
    return ''
  }
  draw(g: Game, p: Pose, renderer: WebGLRenderer, scene: Scene) {
    const title = this.aim(g, p)
    const frame = this.frame
    const mark = course[g.index - 1]
    if (this.shot !== g.index || !title) frame.querySelector('canvas')?.remove()
    const hide = !title || innerWidth < 660 || innerHeight < 410
    frame.hidden = hide
    if (hide) {
      if (this.sight.style.clipPath) this.sight.style.clipPath = ''
      return
    }
    if (this.title.textContent !== title) this.title.textContent = title
    const w = Math.round(clamp(innerWidth * 0.19, 175, 338)),
      h = Math.round(w / 1.6)
    const margin = Math.round(clamp(innerWidth * 0.032, 20, 64))
    const x = innerWidth - margin - w
    const y = Math.round(clamp(innerHeight * 0.046, 18, 48)) + 82
    const cutout =
      'polygon(evenodd,0 0,100% 0,100% 100%,0 100%,0 0,' +
      x +
      'px ' +
      y +
      'px,' +
      (x + w) +
      'px ' +
      y +
      'px,' +
      (x + w) +
      'px ' +
      (y + h) +
      'px,' +
      x +
      'px ' +
      (y + h) +
      'px,' +
      x +
      'px ' +
      y +
      'px)'
    this.sight.style.clipPath = cutout
    frame.style.left = x + 'px'
    frame.style.top = y + 'px'
    frame.style.width = w + 'px'
    frame.style.height = h + 'px'
    frame.style.opacity = String(this.active ? 1 : ease(2.02, 1.83, g.time - g.tricks.clearedAt))
    if (mark?.kind === 'photo' && this.shot === g.index && frame.querySelector('canvas')) return
    const v = innerHeight - y - h
    renderer.setViewport(x, v, w, h)
    renderer.setScissor(x, v, w, h)
    renderer.setScissorTest(true)
    renderer.shadowMap.autoUpdate = false
    renderer.render(scene, this.camera)
    renderer.shadowMap.autoUpdate = true
    renderer.setScissorTest(false)
    renderer.setViewport(0, 0, innerWidth, innerHeight)
    this.snapshot(renderer, g, mark, x, y, w, h)
  }
}
