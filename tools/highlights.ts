// Optional offline reel of one verified flight. The camera runs the whole
// tape in order. Cuts discard rendered frames, never simulation steps.
// Audio comes from the same key sequence captured at normal browser speed.
import assert from 'node:assert/strict'
import { spawn, execFileSync } from 'node:child_process'
import { once } from 'node:events'
import { existsSync, readFileSync, writeFileSync, unlinkSync, renameSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { chromium } from 'playwright'
import { course } from '../src/sim/course'
import { attach } from './playback'
import type { run } from './replay'

const replay = JSON.parse(readFileSync('.local/recorded.json', 'utf8')) as ReturnType<typeof run>
const { summary, changes } = replay
assert.equal(summary.phase, 'won')
assert.equal(summary.seed, 73)
assert.deepEqual(changes, JSON.parse(readFileSync('tests/seed73.keys.json', 'utf8')))
const fps = 30,
  step = 120 / fps,
  end = Math.round(summary.time * 120)
const raw = '.local/highlights-picture.mp4',
  audio = '.local/recorded-mix.webm'
const output = '.local/Seagull-highlights.mp4',
  metadata = '.local/highlights.chapters'
const pending = '.local/highlights-mixed.mp4'
const report = '.local/endurance-recorded-result.json'
const seconds = (n: number) => Math.round(n * fps)
const clip = (s: number, before: number, after: number, title?: string) => {
  const i = course.findIndex((mark) => mark.s === s)
  assert.ok(i >= 0)
  const start = Math.max(0, summary.splits[i] - seconds(before) * step)
  const frames = Math.ceil((summary.splits[i] - start) / step) + seconds(after)
  return { title: title ?? course[i].name, start, frames, goal: i + 1 }
}
const shots = [
  clip(68, 7, 0.6),
  clip(153, 2.17, 1.21),
  clip(234, 2, 0.52),
  clip(316, 2.9, 1.8),
  clip(414, 2.7, 1.59),
  clip(555, 4.2, 1.85),
  clip(681, 2.55, 1.33),
  clip(805, 1.94, 1.21),
  clip(929, 2.05, 1.3),
  clip(1290, 3.3, 0.77, 'Prize balloons at the Ferris wheel'),
  // Shoot the approach while the roller coaster is still in frame.
  clip(1410, 6.56, -2.32, 'Over the roller coaster'),
  clip(1785, 3.1, 0.52),
  clip(1915, 2.33, 1.3),
  clip(2390, 1.94, 1.27, 'Between the masts'),
  clip(3060, 2.25, 1.52),
  clip(4580, 4.05, 0.36),
  // The flock and bell runs frame the landmarks before they pass overhead,
  // under the gull or out of sight to the side of the chase camera.
  clip(6300, 4.89, 0.58, 'In formation at the bridge'),
  clip(9625, 3.08, 1, 'Summit bell over the sea arch'),
  clip(11075, 3.13, 0.48),
  clip(13900, 3.74, 0.96, 'Lighthouse warning bell'),
  clip(14705, 2.52, 0.27),
  clip(16755, 16.64, 2.17, 'The terrace, the theft and the escape'),
]
assert.equal(new Set(shots.map((s) => course[s.goal - 1].kind)).size, new Set(course.map((g) => g.kind)).size)
assert.equal(new Set(shots.map((s) => course[s.goal - 1].chapter)).size, 12)
let total = 0,
  prior = -1
const tags = [
  ';FFMETADATA1',
  'title=Seagull | Flight 73',
  'comment=Excerpts in real time from one uninterrupted keyboard replay.',
]
for (const shot of shots) {
  assert.ok(shot.start > prior)
  console.log((total / fps).toFixed(2) + ' s', shot.goal, shot.title)
  tags.push(
    '[CHAPTER]',
    'TIMEBASE=1/' + fps,
    'START=' + total,
    'END=' + (total + shot.frames),
    'title=' + shot.title,
  )
  prior = shot.start + (shot.frames - 1) * step
  total += shot.frames
}
console.log(total, 'frames', total / fps, 'seconds')
if (process.argv.includes('list')) process.exit(0)
assert.ok(existsSync(audio) && existsSync(report), 'First run npm run browser -- endurance recorded capture')
const meter = JSON.parse(readFileSync(report, 'utf8'))
assert.equal(meter.state.tick, end)
assert.equal(meter.state.phase, 'won')
assert.equal(meter.splits.length, course.length)

async function capture() {
  const browser = await chromium.launch({ channel: 'chrome' })
  const encoder = spawn(
    'ffmpeg',
    [
      '-v',
      'error',
      '-y',
      '-f',
      'image2pipe',
      '-framerate',
      String(fps),
      '-vcodec',
      'mjpeg',
      '-i',
      '-',
      '-c:v',
      'libx264',
      '-threads',
      '4',
      '-preset',
      'fast',
      '-pix_fmt',
      'yuv420p',
      '-crf',
      '21',
      '-movflags',
      '+faststart',
      raw,
    ],
    { stdio: ['pipe', 'ignore', 'inherit'] },
  )
  const finished = once(encoder, 'exit')
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 810 }, offline: true })
    const errors: string[] = []
    page.on('pageerror', (e) => errors.push(e.message))
    await attach(page, changes)
    await page.goto(pathToFileURL('Seagull.html').href + '?inspect&seed=73')
    await page.waitForFunction(() => window.flightStatus?.().ready === 18, undefined, { polling: 50 })
    await page.mouse.click(10, 10)
    // Discard the real loading interval at the nest. The first frame after
    // a normal restart anchors the display clock without advancing a tick.
    await page.keyboard.press('r')
    await page.evaluate(() => window.advanceFlight(1))
    let tick = 0,
      prev = -1,
      seen = 0
    let picture = Buffer.alloc(0) as Buffer
    for (const shot of shots) {
      for (let frame = 0; frame < shot.frames; frame++) {
        const to = Math.min(shot.start + frame * step, end)
        if (prev !== to) {
          const state = await page.evaluate(
            async ({ delta }) => {
              await window.advanceFlight(delta)
              window.showControls(1)
              const s = window.flightStatus()
              const bar = document.getElementById('controls')!
              const secs = Math.floor(s.tick / 120)
              bar.firstElementChild!.textContent =
                'REPLAY   ·   ' +
                Math.floor(secs / 60) +
                ':' +
                String(secs % 60).padStart(2, '0') +
                '   ·   ' +
                s.goal +
                ' DONE'
              return {
                tick: s.tick,
                phase: s.phase,
                fries: s.fries,
                goal: s.goal,
                mask: s.mask,
                distance: s.distance,
              }
            },
            { delta: to - tick },
          )
          tick = prev = state.tick
          assert.equal(tick, to)
          assert.equal(state.phase, tick === 0 ? 'nest' : tick === end ? 'won' : 'flying')
          if (tick === end) {
            assert.equal(state.goal, course.length)
            assert.equal(state.fries, 2)
            assert.ok(Math.abs(state.distance - summary.distance) < 0.001)
          }
          seen |= state.mask
          picture = await page.screenshot({ type: 'jpeg', quality: 93 })
        }
        if (!encoder.stdin.write(picture)) await once(encoder.stdin, 'drain')
      }
      console.log('Rendered through tick', tick, shot.title)
    }
    assert.equal(tick, end)
    assert.equal(seen, 127)
    assert.deepEqual(errors, [])
  } finally {
    encoder.stdin.end()
    await browser.close()
    assert.equal((await finished)[0], 0)
  }
}
if (!process.argv.includes('mux')) await capture()
writeFileSync(metadata, tags.join('\n') + '\n')
// Use the audio clock observed at each trick. Include the victory squawk,
// then pad the freeze on the actual result card with silence.
const cut = shots.map(({ goal, start, frames }, i) => {
  const at = meter.splits[goal - 1]
  assert.equal(at.goal, goal)
  const seek = Math.max(0, at.audioTime - (at.tick - start) / 120)
  const duration = frames / fps
  // The endurance check taps R about one second after the win. Exclude
  // the newly restarted nest and let the victory cry fade naturally.
  const audible = goal === course.length ? at.audioTime + 1 - seek : duration
  return (
    '[s' +
    i +
    ']atrim=start=' +
    seek +
    ':duration=' +
    audible +
    ',asetpts=PTS-STARTPTS,apad,atrim=duration=' +
    duration +
    ',afade=t=in:d=0.02,afade=t=out:st=' +
    (audible - 0.046) +
    ':d=0.045[a' +
    i +
    ']'
  )
})
const streams = (ch: string) => shots.map((_, i) => '[' + ch + i + ']').join('')
const filters = [
  '[1:a]asplit=' + shots.length + streams('s'),
  ...cut,
  streams('a') + 'concat=n=' + shots.length + ':v=0:a=1[out]',
].join(';')
execFileSync('ffmpeg', [
  '-v',
  'error',
  '-y',
  '-i',
  raw,
  '-i',
  audio,
  '-f',
  'ffmetadata',
  '-i',
  metadata,
  '-filter_complex',
  filters,
  '-map',
  '0:v',
  '-map',
  '[out]',
  '-map_metadata',
  '2',
  '-map_chapters',
  '2',
  '-c:v',
  'copy',
  '-c:a',
  'aac',
  '-b:a',
  '160k',
  '-movflags',
  '+faststart',
  pending,
])
// Preserve the playable video while rendering. Only replace it once all
// frames, audio and chapter markers have been encoded and checked.
const check = JSON.parse(
  execFileSync(
    'ffprobe',
    [
      '-v',
      'error',
      '-show_entries',
      'stream=codec_type,duration,nb_frames:chapter=start_time',
      '-of',
      'json',
      pending,
    ],
    { encoding: 'utf8' },
  ),
)
const video = check.streams.find((s: { codec_type: string }) => s.codec_type === 'video')
const soundtrack = check.streams.find((s: { codec_type: string }) => s.codec_type === 'audio')
assert.equal(Number(video.nb_frames), total)
assert.equal(check.chapters.length, shots.length)
for (const stream of [video, soundtrack]) assert.ok(Math.abs(Number(stream.duration) - total / fps) < 0.06)
renameSync(pending, output)
unlinkSync(raw)
unlinkSync(metadata)
console.log('Ready', output, total / fps)
