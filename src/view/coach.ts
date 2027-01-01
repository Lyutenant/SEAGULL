// The route panel states what counts. The key prompt gives just the next
// action. Both use the same scores and landmarks as the flight simulation.
import { V } from '../sim/common'
import { type Trick } from '../sim/course'
import type { Game } from '../sim/game'
import { gooseDistance, gooseSprint, progressNeeded } from '../sim/tricks'
import {
  archHeight,
  pigLine,
  sprayLength,
  bankTime,
  boost,
  bowlingX,
  captainAt,
  dive,
  eggLead,
  flockX,
  pinsAt,
  ride,
  safeSlice,
  slalom,
  speedLimit,
  stageHeight,
  toastWaves,
  toastCeiling,
  watching,
  owlPosition,
  windStart,
  wingLevel,
} from '../sim/stunts'

// The flight guide resolves placeholders after every rebind.
const guide: Record<Trick, string> = {
  kite: 'Tap {6} once to launch. Press {0} + {3} together for a quarter second, then release. Fly between the kites. Tap {2} to stop the bank.',
  pop: 'Bank gently right with {1} + {2}. Any part of your bird can pop a balloon. Aim for a bright one near the middle of the bunch.',
  gap: 'Roll out of the turn before the towers. Tap {2} if the left wing is low or {3} if the right is low. Stay level for the last 0.65 seconds.',
  cat: 'Fly over the striped towel about 9 m high. Your gull fires automatically. The poop keeps your sideways speed, so stop turning before the drop.',
  food: 'Aim the white dot at any fry sticking out of the red carton. Release {6} and skim the top with your beak. Stay left of the owner, then flap to clear the hand.',
  drone:
    'Tap {6} twice a second to climb. Lure the drone through the middle of the net. Keep both wings clear of the posts until you leave the far end.',
  photo:
    'Fly into the pink wedding frame. Let go of {6} and level your wings for 0.8 seconds. The photographer will do the rest.',
  veil: 'Bank left with {0} + {3}. Move 20 m out to sea to unravel the veil. Turning back toward the beach loosens it.',
  skim: 'Glide down to the dolphins. Stay between 3 and 10 m over the water for 108 m. Tap {6} if you sink too low.',
  volley: 'Aim at the bouncing beach ball. Hit it with any part of your gull to send it sailing back.',
  bell: 'Aim under the brass bell. Brush one of the red and white ribbons with a wing. The bell itself is out of reach.',
  coaster:
    '1. Tap {6} twice a second to climb to 22 m.\n2. Cross the red track at 22 m or higher. Stay high until you clear the pier.\n3. When the arrows point down, release {6} and glide to 16 m. Tap {5} if you need to dip.',
  sneeze:
    'Fly between the whales at 4–17 m. When the prompt appears, squeeze {2} + {3} briefly to brake. Let go of both and glide out below the spray.',
  quiet:
    'Fly over the sleeping seals. Release {6} before you reach them. Glide for 62 m with both wings open. A stroke wakes them and resets the distance.',
  hat: 'Catch the striped launch from behind. Stay close above its wake for two seconds, 4–17 m high. Overtake the captain to snatch his hat.',
  ski: 'Bank right with {1} + {2} to pull the line tight. After moving 20 m toward shore, give {6} one deep stroke to launch the squid.',
  slalom:
    'Follow the buoys right. When you reach the orange turn, lift your right wing with {3} to bank left. Exit back toward the sea.',
  flock:
    'Follow the gulls as they curve left. Stay inside the V at 8–22 m and keep moving forward. A pair joins every five seconds. Recruit four pairs.',
  toast:
    '1. Pass the first slice on its left.\n2. Duck under the second slice below 18 m.\n3. Fly between the last two slices. Stay 6–26 m above the sea.',
  lift: 'Fly beside the hotel where the arrows rise. The meter adds up the lift from the air, even while you glide. Collect 12 m of lift without hitting the balconies.',
  egg: 'Climb to 32 m. Keep both wings level for five seconds. Tap the opposite wing to straighten the pan. A steep bank or a dip below 32 m spills the egg.',
  speed:
    'Dip your beak with {5} to trade height for speed. Fly past the camera at 13 m/s or faster for a full second. Tap {4} to ease out of the dive.',
  bridge:
    'Point your beak against the crosswind with {0} or {1}. Keep sideways drift below 2 m/s for three seconds in total. Then pass below the road, between the pylons.',
  pelican:
    'Climb out of the pelican’s bill. Make two full strokes a second with {6} and keep rising through the height shown.',
  parade:
    'Make the ducks do the wave. Bank with {3}, then {2}, then {3}, then {2}. Between banks, level out and wait three seconds for the ducks to sit down.',
  bowl: 'Your turns steer the egg ahead of you. Keep it in the lane for at least 32 m, then line it up with the centre pins. Start correcting early.',
  owl: 'Point your beak at the owl’s eyes for six seconds. Tap {0} or {1} to follow it. Looking away drains the meter.',
  pig: 'Turn right to catch the rope trailing the pig. Close in and fly beside it at 37–61 m for four seconds so you can unbuckle its jetpack.',
  charge:
    'Pump up both tanks. Tap {6} twice a second, letting the wings reopen fully between strokes. Holding the key gives you just one stroke.',
  rocket:
    'Hold {4} to climb. At 350 m and 700 m, let go until the empty tank falls away. Hold {4} again to reach 1,000 m.',
  dive: '1. Hold {5} to dive faster than 35 m/s.\n2. Below 740 m, tap {6} once to blow the lid. Keep diving.\n3. Switch to {4} near 170 m. Hold until you start rising below 100 m.',
  judges:
    'Earn one ten for descending, another for two seconds without flapping and the last for a level glide below 42 m for three seconds. Stay above 18 m.',
  crown:
    'Make six deep strokes in a row inside the arena. Tap {6} twice a second and let your wings open after each tap. A long pause breaks the rhythm.',
  bow: 'Glide down in front of the crowned goose. Dip below 21 m and stay low for five seconds. Keep clear of the water.',
  race: 'Start between the purple stands. Three deep strokes give you four seconds of gold speed. Release {6} to glide while the boost lasts. Repeat between the rails at 2–46 m. Watch for their final sprint.',
  order:
    'Bank right toward the fries at 4–28 m. Hold {5} for half a second to dip your beak. When the fries nod, hold {4} to lift it again. The other side serves broccoli.',
  dessert:
    'Glide under the bunting. Leave {6} up for the final second before the hand. Line your beak up with the one short fry and clear the owner’s shoulder.',
  escape:
    'Use {6} to climb 7 m above the hand and fly 100 m past the restaurant. Both conditions must be true together. A crash still ends the run.',
}
export const briefing = (kind: Trick, keys: string[]) => guide[kind].replace(/\{(\d)\}/g, (_, i) => keys[+i])
export function raceLead(g: Game) {
  const lead = g.tricks.progress - gooseDistance(g.time - g.tricks.raceTime)
  return (lead >= 0 ? 'Ahead by ' : 'Behind by ') + Math.abs(lead).toFixed(1) + ' m'
}
const wind = new V(),
  wing = new V()
const m = (n: number) => Math.max(0, Math.ceil(n)) + ' m'
const tapUp = '6|Tap twice a second to climb'
const glide = '6|Release to glide'
const right = '1+2|Bank right'
const left = '0+3|Bank left'
const turn = (dx: number) => (dx < 0 ? left : right)
type Prompt = [detail: string, key: string]
export function coach(game: Game): Prompt {
  const { goal: g, bird: f, tricks: r, time } = game
  if (!g) return ['', '']
  const { kind } = g
  const s = -f.p.z,
    y = f.p.y,
    x = f.p.x
  const n = r.progress,
    needed = progressNeeded(g)
  const count = Math.floor(n) + ' / ' + needed + ' m'
  const seconds = (Math.floor(n * 10) / 10).toFixed(1) + ' / ' + needed + ' s'
  const high = y.toFixed(1) + ' m'
  const toStart = (g.start ?? g.s) - s
  const start = toStart > 0 ? '  ·  In ' + m(toStart) : ''
  const bank = wing.set(1, 0, 0).applyQuaternion(f.q).y
  const level = Math.abs(bank) < wingLevel
  const straighten = bank > 0 ? '2|Lift the low wing' : '3|Lift the low wing'
  const dx = g.x - x
  const diveKey = '5|Tap to lower your beak'
  const aim = Math.abs(dx) > g.w ? turn(dx) : y < g.y - g.h ? tapUp : y > g.y + g.h ? diveKey : ''
  const missed = game.missed && s > g.s && f.v.z <= 0
  if (game.pending) return ['Clear the hand!', tapUp]
  if (r.drop.flying) return ['Bombs away!', '']
  if (r.returnTo !== undefined && s < r.returnTo) return ['Start reached. Turn around for another pass.', '']
  if (r.returnTo !== undefined)
    return [
      (kind === 'coaster' ? 'Circle back past the track' : 'Circle back past the start') +
        '  ·  ' +
        m(s - r.returnTo),
      f.v.z > 0 ? '|Pass the marker, then turn around' : '',
    ]
  if (missed && !['rocket', 'dive', 'escape'].includes(kind)) return ['Circle back for another pass.', '']
  switch (kind) {
    case 'kite':
      return [
        r.banked ? 'Left bank done. Aim between the kites.' : 'Make a left bank, then split the kites.',
        '',
      ]
    case 'pop':
      return ['Touch any balloon with a wing.', '']
    case 'gap':
      return [
        n >= 0.65 ? 'Wings level. Stay between the towers.' : 'Wings level for the last 0.65 s.',
        !level ? straighten : '',
      ]
    case 'cat':
      return ['Fly over the striped towel at 9 m. Auto-drop.', '']
    case 'food':
      return ['Touch any fry with your beak.', '']
    case 'drone':
      return [
        r.passage ? 'Keep going. Clear the far end!' : 'Lead the drone through both ends of the net.',
        '',
      ]
    case 'photo':
      return [
        toStart > 0 ? 'Pose with wings open for 0.8 s' + start : 'Glide level  ·  ' + seconds,
        Math.abs(bank) > 0.36 ? straighten : toStart < 16 ? glide : aim || '|Aim for the pink frame',
      ]
    case 'veil':
      return [
        'Pull left toward the sea  ·  ' + count,
        aim || (f.v.x < -1 ? '|Keep pulling out to sea' : left),
      ]
    case 'skim':
      return ['Stay 3–10 m over water  ·  ' + count, aim || (y < 4.5 ? tapUp : '|Follow the dolphins')]
    case 'volley':
      return ['Hit the striped ball with a wing.', '|Aim at the ball as it bounces']
    case 'bell':
      return ['Brush any ribbon below the bell.', y < g.y - 1 ? tapUp : '|Aim for the stripes']
    case 'coaster': {
      if (Math.abs(dx) > g.w) return ['Move back over the pier  ·  ' + high, turn(dx)]
      if (r.overPier)
        return [
          '3 / 3   Dip to ' + ride.low + ' m  ·  Now ' + high,
          f.v.y >= -0.3 && f.wings[0].stroke < 0.04
            ? '5|Tap to dip to 16 m'
            : f.wings[0].stroke > 0.04
              ? '6|Release · glide down to 16 m'
              : '|Glide down with the green arrows',
        ]
      if (y < ride.crest)
        return ['1 / 3   Climb to ' + ride.crest + ' m  ·  Now ' + high, '6|Tap twice a second to reach 22 m']
      return [
        '2 / 3   Stay at ' + ride.crest + ' m or higher  ·  ' + m(ride.clear - s) + ' left',
        y < 24 && f.v.y < 0
          ? '6|One more stroke · keep above 22 m'
          : '|Cross the red track at 22 m or higher',
      ]
    }
    case 'sneeze':
      if (toStart > 0)
        return [
          'Brake below ' + archHeight + ' m' + start,
          aim || (toStart < 32 ? '2+3|Get ready to squeeze both wings' : '|Line up between the whales'),
        ]
      if (!r.stage)
        return ['1 / 2   Brake under the spray  ·  4–17 m', aim || '2+3|Squeeze both briefly to brake']
      return [
        '2 / 2   Glide clear  ·  ' + m(sprayLength + toStart),
        aim || (r.stage === 1 ? '2+3|Release both now' : '|Keep gliding under the spray'),
      ]
    case 'quiet':
      return [
        toStart > 0 ? 'Glide for 62 m' + start : 'No flapping  ·  ' + count,
        aim || (toStart > 14 ? '|Get ready to glide' : glide),
      ]
    case 'hat': {
      if (toStart > 0) return ['Catch the striped boat from behind' + start, aim || '|Line up over the wake']
      const gap = captainAt(r.boatAt < 0 ? 0 : time - r.boatAt, r.boatStart) - s
      return [
        n < needed
          ? 'Follow the wake at 4–17 m  ·  ' + seconds
          : 'Overtake the captain  ·  ' + m(gap) + ' behind',
        aim || (n >= needed ? '6|Tap to overtake' : '|Stay behind the captain'),
      ]
    }
    case 'ski':
      if (toStart > 0) return ['Pull the squid toward shore' + start, aim || '|Get ready to bank right']
      if (n >= needed) return ['Rope tight! Launch the squid', aim || '6|One deep stroke now']
      return [
        'Tow right toward shore  ·  ' + count,
        aim || (f.v.x <= 1 ? right : needed - n < 7 ? '6|Get ready to flap at 20 m' : '|Keep moving right'),
      ]
    case 'slalom': {
      if (!n) return ['1 / 3   Bank right by the green buoys' + start, aim || right]
      if (n === 1 && x <= slalom.turn)
        return [
          '2 / 3   Go ' + m(slalom.turn - x) + ' farther right',
          f.v.x > 1 ? '|Aim for the orange turn' : right,
        ]
      if (n === 1) return ['2 / 3   Bank left at the bend', '3|Lift the right wing now']
      return [
        '3 / 3   Exit left  ·  ' + m(x - slalom.exit) + ' sideways',
        f.v.x < -1 ? '|Follow the buoys out to sea' : left,
      ]
    }
    case 'flock': {
      const offset = flockX(s) + 5 * Math.sin(g.s + time * 0.92) - x
      return [
        Math.min(4, Math.floor(n / 5)) + ' / 4 pairs recruited  ·  ' + seconds,
        Math.abs(offset) > 10
          ? turn(offset)
          : y < 9 || -f.v.z < 8
            ? tapUp
            : y > 21
              ? diveKey
              : '|Stay in the V at 8–22 m',
      ]
    }
    case 'toast': {
      const wave = toastWaves[n]
      const gap = '  ·  ' + m(wave.s - s)
      if (wave.kind === 'left')
        return [
          '1 / 3   Pass on the left' + gap,
          aim || (safeSlice(x, y, wave) ? '|Stay left of the bread' : left),
        ]
      if (wave.kind === 'under')
        return [
          '2 / 3   Duck below ' + toastCeiling + ' m' + gap,
          aim || (y >= 17 ? diveKey : y < 9 ? tapUp : '|Stay below the toast'),
        ]
      return [
        '3 / 3   Split the sandwich' + gap,
        aim || (Math.abs(x - wave.x) > 6 ? turn(wave.x - x) : '|Fly between the two slices'),
      ]
    }
    case 'lift': {
      const lift = game.weather.sample(f.p, time, wind).y
      return [
        'Collect rising air  ·  ' + n.toFixed(1) + ' / 12 m',
        aim || (lift > 0.35 ? '|Stay with the rising arrows' : '|Move closer to the hotel wall'),
      ]
    }
    case 'egg':
      return [
        'Wings level above 32 m  ·  ' + seconds,
        aim || (!level ? straighten : y < 32 ? tapUp : '|Keep the pan flat'),
      ]
    case 'speed':
      return [
        toStart > 0
          ? 'Reach ' + speedLimit + ' m/s by the camera' + start
          : 'Hold ' + speedLimit + ' m/s or more  ·  ' + seconds,
        aim || (f.speed < speedLimit ? diveKey : '|Stay above the speed limit'),
      ]
    case 'bridge': {
      const distance = g.s - s - windStart
      if (distance > 0)
        return ['Stop drifting for 3 s' + '  ·  In ' + m(distance), '|Line up under the bridge']
      if (n >= needed)
        return [
          'Drift steady  ·  ' + m(g.s - s + 12) + ' to clear the bridge',
          aim || '|Go below the road between the pylons',
        ]
      const air = game.weather.sample(f.p, time, wind).x
      const heading = wing.set(0, 0, -1).applyQuaternion(f.q).x
      const drift = f.v.x,
        sliding = Math.abs(drift) >= 2
      const oppose = Math.abs(air) >= 0.25 && air * heading >= 0
      return [
        'Drift ' + Math.abs(drift).toFixed(1) + ' m/s  ·  ' + seconds + ' steady',
        aim ||
          (sliding
            ? drift > 0
              ? '0|Steer left to slow the drift'
              : '1|Steer right to slow the drift'
            : oppose
              ? (air > 0 ? '0' : '1') + '|Point into the wind'
              : '|Keep drift below 2 m/s'),
      ]
    }
    case 'pelican':
      return ['Climb past ' + m(r.aim || Math.max(41, y + 5)) + '  ·  Now ' + high, aim || tapUp]
    case 'parade': {
      const wait = bankTime - (time - r.waveAt)
      if (toStart > 0) return ['Four banks  ·  Left first' + start, aim || '3|Get ready to bank left']
      if (wait > 0) {
        const side = n % 2 ? 'right' : 'left'
        return [
          n + ' / 4 waves  ·  Bank ' + side + ' in ' + wait.toFixed(1) + ' s',
          !level
            ? straighten
            : wait < 1.6
              ? (n % 2 ? '2' : '3') + '|Get ready to bank ' + side
              : '|Let the ducks sit down',
        ]
      }
      return [
        n + ' / 4 waves  ·  ' + (n % 2 ? 'Right' : 'Left') + ' bank next',
        aim || (n % 2 ? '2|Bank right now' : '3|Bank left now'),
      ]
    }
    case 'bowl': {
      const error = g.x - bowlingX(f)
      return [
        n < needed
          ? 'Keep the egg in the lane  ·  ' + count
          : 'Centre on the pins  ·  ' + m(pinsAt - s - eggLead),
        aim || (Math.abs(error) > 5 ? turn(error) : '|Aim the egg down the middle'),
      ]
    }
    case 'owl': {
      const eyes = owlPosition(s, time, wind).sub(f.p).normalize()
      const beak = wing.set(0, 0, -1).applyQuaternion(f.q)
      const steer = eyes.z * beak.x - eyes.x * beak.z < 0 ? '0|Turn your beak left' : '1|Turn your beak right'
      const adjust = Math.abs(eyes.y - beak.y) > 0.27 ? (eyes.y < beak.y ? diveKey : tapUp) : steer
      return [
        toStart > 0 ? 'Look at the owl for 6 s' + start : 'Face the owl  ·  ' + seconds,
        aim || (watching(f, time) ? '|Keep looking at its eyes' : adjust),
      ]
    }
    case 'pig': {
      if (y < g.y - g.h || y > g.y + g.h)
        return ['Catch the rope at 37–61 m  ·  Now ' + high, y < g.y ? tapUp : diveKey]
      if (Math.abs(dx) > pigLine)
        return ['Turn toward the pig  ·  ' + m(Math.abs(dx) - pigLine) + ' to its rope', turn(dx)]
      if (Math.abs(dx) > g.w) return ['Rope caught!  ·  Move ' + m(Math.abs(dx) - g.w) + ' closer', turn(dx)]
      return [
        'Stay at 37–61 m  ·  ' + Math.max(0, n - 1).toFixed(1) + ' / 4 s',
        aim || '|Keep pace to take the pack',
      ]
    }
    case 'charge':
      return [
        toStart > 0 ? 'Start pumping' + start : 'Jetpack ' + Math.floor((n / needed) * 100) + '% full',
        aim || (toStart > 8 ? '|Open your wings for the first stroke' : '6|Full strokes · two per second'),
      ]
    case 'rocket': {
      const next = stageHeight(r.stage)
      if (r.hot) return ['Tank ' + (r.stage + 1) + ' empty  ·  ' + high, '4|Release now to drop the tank']
      if (r.stage < 2 && next - y < 95)
        return [
          'Tank ' + (r.stage + 1) + '  ·  ' + Math.floor(y) + ' / ' + next + ' m',
          '4|Get ready to release at ' + next + ' m',
        ]
      return [
        (r.stage === 2 ? 'Final push' : 'Tank ' + (r.stage + 1)) +
          '  ·  ' +
          Math.floor(y) +
          ' / ' +
          (next === 1000 ? '1,000' : next) +
          ' m',
        r.stage && time - r.detachedAt < 1.4 ? '4|Tank clear! Hold to relaunch' : '4|Hold to climb',
      ]
    }
    case 'dive': {
      if (r.plunged && y < dive.pull + 10)
        return ['Pull out below ' + dive.low + ' m  ·  Now ' + high, '4|Pull up now · hold until climbing!']
      if (r.climbingBack) return ['Climb for another attempt', '4|Hold to climb to 500 m']
      if (!r.stage && y < dive.lid && f.v.y < -dive.speed)
        return ['2 / 3   Pop the kettle lid  ·  ' + high, '6|One deep tap while diving']
      if (!r.stage && y > dive.lid && y < dive.lid + 135 && f.v.y < -dive.speed)
        return ['Keep diving  ·  ' + high, '6|Get ready to flap below 740 m']
      if (!r.stage)
        return [
          y >= dive.lid
            ? '1 / 3   Dive to ' + dive.lid + ' m  ·  ' + high
            : 'Build speed  ·  ' + Math.max(0, -f.v.y).toFixed(1) + ' / 35 m/s down',
          '5|Hold to pick up speed',
        ]
      if (time - r.lidAt < 1.6) return ['Lid off!  ·  ' + high, '5|Keep diving to 170 m']
      if (f.v.y > 0) return ['Reverse the jets  ·  Now ' + high, '5|Hold to dive']
      return [
        '3 / 3   ' + Math.max(0, -f.v.y).toFixed(1) + ' m/s down  ·  ' + high,
        '5|Hold down · pull up at ' + dive.pull + ' m',
      ]
    }
    case 'judges': {
      if (!r.stage) return ['First ten  ·  Start descending' + start, aim || glide]
      if (r.stage === 1) return ['Second ten  ·  Glide ' + n.toFixed(1) + ' / 2 s', aim || glide]
      return [
        'Last ten  ·  Glide level below 42 m  ·  ' + (n - 2).toFixed(1) + ' / 3 s',
        aim || (!level ? straighten : y > 42 ? diveKey : glide),
      ]
    }
    case 'crown':
      return [
        toStart > 0 ? 'Six deep strokes in rhythm' + start : n + ' / 6 beats  ·  Open fully each time',
        aim || (toStart > 8 ? '|Get ready for the gold lights' : '6|Tap twice a second'),
      ]
    case 'bow':
      return [
        'Stay below 21 m  ·  ' + seconds,
        aim || (y >= 21 ? glide : y < 8 ? tapUp : '|Stay low before the king'),
      ]
    case 'race': {
      if (!r.racing)
        return ['Start between the purple stands' + start, aim || '|Three strokes, then glide on gold']
      if (Math.abs(dx) > g.w - 9) return ['Track edge  ·  ' + raceLead(game), turn(dx)]
      if (y > g.y + g.h - 6) return ['Descend below ' + (g.y + g.h) + ' m  ·  ' + raceLead(game), diveKey]
      if (y < g.y - g.h + 6) return ['Climb above ' + (g.y - g.h) + ' m  ·  ' + raceLead(game), tapUp]
      const sprint = time - r.raceTime - gooseSprint
      return [
        raceLead(game) + '  ·  ' + (sprint >= 0 && sprint < 2 ? 'Geese sprinting!' : m(g.s - s) + ' to go'),
        f.burst > 0
          ? '6|Release to glide  ·  ' + f.burst.toFixed(1) + ' s of boost'
          : '6|' +
            Math.ceil(boost.strokes - f.gold) +
            ' more deep stroke' +
            (boost.strokes - f.gold <= 1 ? '' : 's') +
            ' for boost',
      ]
    }
    case 'order':
      if (toStart > 0) return ['Steer toward the fries' + start, aim || '|Get ready to nod']
      if (!r.inZone)
        return [
          Math.abs(dx) > g.w
            ? 'Steer toward the fries  ·  ' + m(Math.abs(dx) - g.w)
            : 'Choose the fries  ·  4–28 m',
          f.v.x > 2 && dx > g.w && dx < g.w + 12 ? '5|Get ready to nod at the fries' : aim || right,
        ]
      return n < 1
        ? ['1 / 2   Nod for fries', '5|Hold to dip your beak']
        : ['2 / 2   Finish the nod', '4|Hold to lift your beak again']
    case 'dessert':
      return [
        n >= needed
          ? 'Glide ready  ·  Beak to the single fry'
          : 'Glide for 1 s before the hand  ·  ' + seconds,
        s > g.s - 48 ? glide : '|Aim below the bunting',
      ]
    case 'escape':
      return [
        m(Math.floor(s + r.clearedPoint.z)) +
          ' / 100 m clear  ·  ' +
          (y - r.clearedPoint.y).toFixed(1) +
          ' / 7 m up',
        tapUp,
      ]
  }
}
