import { clamp, ease } from './sim/common'
import { Game, Event } from './sim/game'
import { shore } from './sim/coast'
import { course } from './sim/course'
import { tunnelDistance } from './sim/tricks'
const loops = ['surf', 'breeze', 'rush', 'flutter', 'rotors', 'booster'] as const
export const cues = [
  ...loops,
  'honk',
  'kettle',
  'sneeze',
  'strike',
  'oink',
  'stroke',
  'recover',
  'cry',
  'snatch',
  'sand',
  'bounce',
  'splash',
  'bell',
  'cat',
  'pop',
  'shutter',
  'splat',
  'squeak',
] as const
export type Cue = (typeof cues)[number]
// Only the single-file build supplies this table. The web build fetches each MP3.
declare const __SEAGULL_MP3__: Record<Cue, string>
export function levels(g: Game) {
  const { p, speed, separation } = g.bird,
    coast = Math.hypot(p.x - shore(-p.z), p.y)
  const fly = g.phase === 'flying' ? 1 : 0
  return {
    surf: 0.39 * (1 - ease(0, 180, coast)),
    breeze: 0.19 * fly * (1 - ease(12, 24, speed)),
    rush: 0.27 * fly * ease(9, 26, speed),
    flutter: 0.23 * fly * separation,
    booster: fly * 0.53 * ease(2, 30, Math.abs(g.bird.jet.y)),
    rotors: g.goal?.kind === 'drone' ? fly * (0.17 + 0.32 * ease(140, 9, tunnelDistance(g.goal, p))) : 0,
  }
}
export class Mix {
  ctx?: AudioContext
  private main?: GainNode
  volume = 0.74
  muted = false
  ready = 0
  active = new Map<AudioBufferSourceNode, GainNode>()
  tracks = new Map<Cue, GainNode>()
  buffers = new Map<Cue, AudioBuffer>()
  counts: Partial<Record<Cue, number>> = {}
  private last = [-1, -1]
  private turn = 0
  constructor() {
    // Decode without unlocking playback. A first keypress can be a stroke.
    if (typeof OfflineAudioContext === 'undefined') return
    const ctx = new OfflineAudioContext(2, 1, 44100)
    for (const cue of cues) this.load(ctx, cue).catch(() => console.warn('Could not decode ' + cue))
  }
  private async load(ctx: BaseAudioContext, cue: Cue) {
    let data: ArrayBuffer
    if (import.meta.env.MODE === 'standalone') {
      data = Uint8Array.from(atob(__SEAGULL_MP3__[cue]), (c) => c.charCodeAt(0)).buffer
    } else {
      const r = await fetch(import.meta.env.BASE_URL + 'sound/' + cue + '.mp3')
      if (!r.ok) throw new Error('Missing ' + cue)
      data = await r.arrayBuffer()
    }
    const buffer = await ctx.decodeAudioData(data)
    this.buffers.set(cue, buffer)
    this.ready++
  }
  async unlock() {
    if (typeof AudioContext === 'undefined') return
    if (!this.ctx) {
      const ctx = (this.ctx = new AudioContext())
      this.main = ctx.createGain()
      const compressor = ctx.createDynamicsCompressor()
      compressor.threshold.value = -11
      compressor.knee.value = 6
      compressor.ratio.value = 9
      this.main.connect(compressor).connect(ctx.destination)
      this.volumeTo(this.volume)
      await ctx.resume()
    } else if (this.ctx.state === 'suspended') await this.ctx.resume()
  }
  volumeTo(n: number) {
    this.volume = Number.isFinite(n) ? clamp(n) : 0.74
    if (this.main) this.main.gain.setTargetAtTime(this.muted ? 0 : this.volume, this.ctx!.currentTime, 0.016)
  }
  mute() {
    this.muted = !this.muted
    this.volumeTo(this.volume)
  }
  stop() {
    if (this.ctx)
      for (const [source, gain] of this.active) {
        const now = this.ctx.currentTime
        gain.gain.cancelScheduledValues(now)
        gain.gain.setTargetAtTime(0, now, 0.003)
        source.stop(now + 0.018)
      }
    this.active.clear()
    this.tracks.clear()
    this.last = [-1, -1]
  }
  play(cue: Cue, volume: number, pan = 0, loop = false, delay = 0) {
    const ctx = this.ctx,
      buf = this.buffers.get(cue)
    if (!ctx || !buf) return
    const src = ctx.createBufferSource(),
      gain = ctx.createGain(),
      st = ctx.createStereoPanner()
    src.buffer = buf
    src.loop = loop
    gain.gain.value = volume
    st.pan.value = pan
    if (!loop) src.playbackRate.value = 0.96 + 0.023 * (this.turn++ % 5)
    src.connect(gain).connect(st).connect(this.main!)
    this.active.set(src, gain)
    src.onended = () => {
      this.active.delete(src)
      src.disconnect()
      gain.disconnect()
      st.disconnect()
    }
    this.counts[cue] = (this.counts[cue] ?? 0) + 1
    src.start(ctx.currentTime + delay)
    return gain
  }
  event(game: Game, name: Event) {
    if (name === 'stroke' || name === 'recover') {
      const i = name === 'stroke' ? 0 : 1
      const simultaneous = this.last[i] >= 0 && game.tick - this.last[i] < 5
      this.last[i] = game.tick
      if (simultaneous) return
      const [left, right] = game.bird.wings
      const strength = clamp((left.effort + right.effort) / 66, 0.39, 1)
      this.play(name, i ? 0.24 : 0.56 * strength)
    }
    if (name === 'whistle') this.play('kettle', 0.38)
    if (name === 'sneeze') this.play('sneeze', 0.61)
    if (name === 'crash') {
      this.stop()
      const why = game.cause
      this.play(why.includes('Water') ? 'splash' : why.includes('Umbrella') ? 'bounce' : 'sand', 0.75)
      this.play('cry', 0.36, 0, false, 0.185)
    }
    if (name === 'miss') this.play('cry', 0.33)
    if (name === 'grab') this.play('snatch', 0.86)
    if (name === 'goal') {
      const k = course[game.index - 1].kind
      if (k === 'pop') {
        for (let i = 0; i < 4; i++) this.play('pop', 0.64 - i * 0.1, i % 2 ? 0.45 : -0.45, false, i * 0.061)
      } else if (k === 'cat') {
        this.play('splat', 0.82)
        this.play('cat', 0.8, 0.18, false, 0.145)
      } else if (k === 'photo' || k === 'speed') this.play('shutter', 0.78)
      else if (k === 'bell') this.play('bell', 0.82)
      else if (k === 'bowl') this.play('strike', 0.63)
      else if (k === 'pig') this.play('oink', 0.52, 0.32)
      else if (k === 'drone' || k === 'volley') this.play('bounce', 0.65)
      else if (k === 'parade') this.play('squeak', 0.55)
      else if (k === 'crown' || k === 'race' || k === 'bow') this.play('honk', 0.74)
      else if (k === 'skim' || k === 'ski' || k === 'sneeze') this.play('splash', 0.38)
      else if (k === 'flock' || k === 'dive' || k === 'pelican' || k === 'owl') this.play('cry', 0.43)
      else if (k !== 'quiet') this.play('bell', 0.41)
    }
    if (name === 'win') {
      this.stop()
      this.play('cry', 0.53)
    }
  }
  private honked = -1
  update(game: Game) {
    if (!this.ctx || (game.phase !== 'flying' && game.phase !== 'nest')) return
    const lap = game.tricks.racing ? Math.floor((game.time - game.tricks.raceTime) / 5) : -1
    if (lap >= 0 && lap !== this.honked) this.play('honk', 0.48, lap % 2 ? -0.55 : 0.55)
    this.honked = lap
    const values = levels(game)
    for (const key of loops) {
      if (!this.tracks.has(key)) {
        if ((key === 'rotors' || key === 'booster') && !values[key]) continue
        const track = this.play(key, 0, 0, true)
        if (track) this.tracks.set(key, track)
      }
      this.tracks
        .get(key)
        ?.gain.setTargetAtTime(values[key], this.ctx.currentTime, key === 'flutter' ? 0.041 : 0.15)
    }
  }
}
