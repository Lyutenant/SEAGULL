// Optional master recipe. The public MP3s are ready to use without the private WAVs.
import { execFileSync } from 'node:child_process'
const cues = {
  kettle: [0.57, 2.84, 5],
  sneeze: [0.17, 1.6, 0],
  strike: [0, 1.71, 0],
  oink: [0, 1.52, 0],
  booster: [0, 5, 7, 0.7],
  honk: [0.21, 1.2, 6],
  stroke: [0.141, 0.66, 2],
  recover: [0.326, 0.75, 29],
  cry: [0.086, 0.92, 5],
  sand: [0.198, 0.93, 1],
  bounce: [0.032, 0.83, 0],
  splash: [0, 1.89, 4],
  snatch: [0.054, 0.6, 0],
  flutter: [0.32, 2.44, 13, 0.19],
  breeze: [0, 8, 19, 0.8],
  rush: [0, 7, 2, 0.7],
  surf: [0, 12, 16, 1.6],
  cat: [0.119, 1.16, 11],
  pop: [0.022, 0.36, 1],
  splat: [0, 0.65, 2],
  shutter: [0.045, 0.66, 0],
  bell: [0.16, 1.5, 16],
  squeak: [0.085, 0.94, 5],
  rotors: [0.69, 4.4, 13, 0.69],
}
for (const [cue, [start, end, gain, overlap]] of Object.entries(cues)) {
  if (process.argv.length > 2 && !process.argv.slice(2).includes(cue)) continue
  const filter = 'atrim=start=' + start + ':end=' + end + ',asetpts=PTS-STARTPTS,volume=' + gain + 'dB,'
  const mix = overlap
    ? 'asplit=2[full][head];[full]atrim=start=' +
      overlap +
      ',asetpts=PTS-STARTPTS[body];[head]atrim=end=' +
      overlap +
      '[tip];[body][tip]acrossfade=d=' +
      overlap +
      ':c1=qsin:c2=qsin'
    : 'afade=t=in:d=0.004,afade=t=out:st=' + (end - start - 0.04) + ':d=.04'
  execFileSync('ffmpeg', [
    '-v',
    'error',
    '-y',
    '-i',
    '.local/takes/' + cue + '.wav',
    '-filter_complex',
    filter + mix.replace('d=.04', 'd=0.04'),
    '-ar',
    '44100',
    '-ac',
    overlap ? '2' : '1',
    '-codec:a',
    'libmp3lame',
    '-b:a',
    overlap ? '160k' : '112k',
    '-map_metadata',
    '-1',
    'public/sound/' + cue + '.mp3',
  ])
}
