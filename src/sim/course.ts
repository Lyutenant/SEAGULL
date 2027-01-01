import { V } from './common'
import { ground } from './coast'

export const chapters = [
  'Cliff nest',
  'Open beach',
  'Lifeguard towers',
  'Lunch rush',
  'Amusement pier',
  'Marina',
  'Hotel row',
  'Suspension bridge',
  'Sea cliffs',
  'Mountain valley',
  'Goose arena',
  'Last orders',
]

// A landmark guides the approach. Extended challenges score anywhere in their
// stretch of coast, from 'start' to 's'. A few require a fresh approach.
export const windows = {
  kite: [10.5, 8],
  pop: [6.8, 5.1],
  gap: [9.4, 9],
  cat: [3.8, 5.5],
  food: [0, 0],
  drone: [6.8, 4.9],
  photo: [12, 8],
  veil: [35, 14],
  skim: [27, 3.5],
  volley: [3, 3],
  bell: [4, 4],
  coaster: [43, 24],
  sneeze: [16, 6.5],
  quiet: [32, 13],
  hat: [13, 6.5],
  ski: [36, 8],
  slalom: [48, 14],
  flock: [16, 7],
  toast: [34, 10],
  lift: [32, 24],
  egg: [41, 24],
  speed: [42, 18],
  bridge: [103, 25],
  pelican: [56, 32],
  parade: [65, 28],
  bowl: [15, 10],
  owl: [34, 18],
  pig: [15, 12],
  charge: [58, 36],
  rocket: [0, 0],
  dive: [0, 0],
  judges: [45, 22],
  crown: [75, 42],
  bow: [32, 17],
  race: [39, 22],
  order: [18, 12],
  dessert: [0, 0],
  escape: [0, 0],
}
export type Trick = keyof typeof windows
export type Gate = {
  chapter: number
  kind: Trick
  name: string
  reward: string
  x: number
  y: number
  s: number
  w: number
  h: number
  start?: number
  food?: number
}
function task(
  chapter: number,
  kind: Trick,
  s: number,
  x: number,
  y: number,
  name: string,
  reward: string,
  start?: number,
): Gate {
  const [w, h] = windows[kind]
  return {
    chapter,
    kind,
    s,
    x,
    y,
    name,
    reward,
    start,
    w,
    h,
    food: kind === 'food' ? 0 : kind === 'dessert' ? 1 : undefined,
  }
}
export const course = [
  task(1, 'kite', 68, -19, 25, 'Bank left between the kites', 'Out of the nest!'),
  task(2, 'pop', 153, -13, 20, 'Pop a party balloon', 'Party over.'),
  task(3, 'gap', 234, -19, 13, 'Level out between the towers', 'Both wings accounted for.'),
  task(4, 'cat', 316, -10, 9, 'Poop on the sunbathing cat', 'Nine lives. One clean towel.'),
  task(4, 'food', 414, 1, 3.2, 'Snatch a jumbo fry', 'The family size was for you.'),
  task(5, 'drone', 555, -5, 10, 'Lose the drone in the net', 'Influencer down.'),
  task(5, 'photo', 681, -19, 12, 'Photobomb the wedding', 'You caught the veil!', 645),
  task(5, 'veil', 836, -40, 11, 'Shake off the veil', 'Annulled in midair.', 650),
  task(5, 'skim', 986, -58, 6.5, 'Teach dolphins to fly', 'They want a refund.', 775),
  task(5, 'volley', 1030, -67, 7, 'Return the beach ball', 'A point for the bird!', 908),
  task(5, 'bell', 1168, -70, 12, 'Ring the ride bell', 'One adult gull, please.'),
  task(5, 'coaster', 1660, -54, 25, 'Ride the roller coaster', 'Please collect your stomach.', 1170),
  task(5, 'sneeze', 1760, -54, 10.5, 'Brake for a whale sneeze', 'Gesundheit!', 1650),
  task(5, 'quiet', 1980, -51, 12, 'Sneak past the seal nursery', 'Still snoring.', 1820),
  task(6, 'hat', 2110, -51, 10.5, 'Steal the captain’s hat', 'You are the captain now.', 1920),
  task(6, 'ski', 2250, -26, 10, 'Launch a squid on skis', 'He has no idea how to land.', 2040),
  task(6, 'slalom', 2620, 12, 11, 'Weave through the yacht club', 'No refunds on seasickness.', 2160),
  task(6, 'flock', 2840, -76, 15, 'Lead the bread strike', 'No crumbs. No peace.', 2560),
  task(6, 'toast', 3060, -86, 16, 'Dodge the flying toast', 'The bakery surrenders.', 2820),
  task(7, 'lift', 3320, -142, 34, 'Ride the hotel updraft', 'Room service going up!', 3065),
  task(7, 'egg', 3460, -148, 38, 'Balance the breakfast egg', 'Sunny side still up.', 3220),
  task(7, 'speed', 3670, -145, 41, 'Get a speeding ticket', 'Fine payable in fries.', 3490),
  task(8, 'bridge', 3820, -116, 30, 'Dodge the bridge toll', 'Vehicle class unknown.'),
  task(9, 'pelican', 4070, -147, 42, 'Escape the pelican’s bill', 'Lunch cancelled.', 3833),
  task(9, 'parade', 4260, -156, 46, 'Conduct the rubber ducks', 'Standing ovation. No knees.', 4070),
  task(9, 'bowl', 4380, -151, 47, 'Bowl with a giant egg', 'Breakfast wins again.', 4220),
  task(9, 'owl', 4550, -155, 48, 'Outstare an owl', 'The owl blinked!', 4380),
  task(10, 'pig', 4810, -83, 49, 'Rob a flying pig', 'Now you have a jetpack.', 4500),
  task(10, 'charge', 5210, -70, 50, 'Pump up the jetpack', 'Experimental poultry cleared for launch.', 4780),
  task(10, 'rocket', 5350, -100, 1000, 'Rocket to 1,000 m', 'You are now a weather satellite.'),
  task(10, 'dive', 5710, -140, 45, 'Dive like a screaming kettle', 'Kettle safely unplugged.'),
  task(11, 'judges', 5935, -150, 40, 'Impress the diving judges', 'Three perfect tens!', 5670),
  task(11, 'crown', 6060, -166, 20, 'Go golden in the arena', 'The Golden Gull has risen!', 5940),
  task(11, 'bow', 6245, -166, 20, 'Bow to the goose king', 'His Honkness approves.', 6000),
  task(11, 'race', 6910, -166, 24, 'Beat the honk squad', 'Migration is cancelled.', 6250),
  task(12, 'order', 7160, -101, 16, 'Nod to order fries', 'Large fries. Hold the gull.', 6930),
  task(12, 'dessert', 7250, -84, 5.1, 'Glide in for dessert', 'Fry secured!'),
  task(12, 'escape', 7355, -84, 14, 'Escape with both fries', 'The perfect getaway.'),
]
export const foodGates = course.filter((g) => g.food !== undefined)
export const beachCount = course.indexOf(foodGates[0]) + 1
export const isDrop = (g: Gate) => g.kind === 'cat'
export const landingHeight = (g: Gate) => Math.max(0, ground(g.x, g.s)) + 1.35
export const freeFlight = (g: Gate) => g.kind === 'rocket' || g.kind === 'dive' || g.kind === 'escape'
// The novice target is a fan of long fries. Cover each exposed stick
// with a row of beak samples. The restaurant serves a single short fry.
export const jumbo = [0, 0.63, 0.86, 1.04, 0.87, 0.66, 0.77].map((height, i) => ({ x: -i * 0.22, height }))
export const servings = [
  jumbo.flatMap(({ x, height }) => {
    const n = Math.ceil(height / 0.14)
    return Array.from({ length: n + 1 }, (_, i) => new V(x, (height * i) / (n || 1), 0))
  }),
  [new V()],
]
export function snack(id: number, time: number, out = new V()) {
  const g = foodGates[id]
  return out.set(
    g.x + 0.28 * Math.sin(1.64 * time) + 0.052 * Math.sin(5.8 * time),
    g.y + 0.066 * Math.sin(time * 4.3) + 0.08 * Math.cos(time * 1.51),
    -g.s + 3.1 * Math.sin(time * 0.39) + 0.09 * Math.cos(time * 3.7),
  )
}
export function target(g: Gate, t: number, out = new V()) {
  if (g.food !== undefined) {
    snack(g.food, t, out)
    if (g.food === 0) {
      out.x -= 0.66
      out.y += 0.39
    }
    return out
  }
  out.set(g.x, g.y, -g.s)
  if (g.kind === 'volley') {
    out.x += 1.1 * Math.sin(1.38 * t)
    out.y += 1.25 * Math.sin(1.97 * t)
    out.z += 2.3 * Math.cos(0.78 * t)
  }
  if (g.kind === 'bell' || g.kind === 'flock' || g.kind === 'pop') {
    out.x += Math.sin(g.s + t * 0.92) * (g.kind === 'flock' ? 5 : 0.74)
    out.y += Math.cos(g.s * 2 + t * 1.32) * 0.54
  }
  return out
}
