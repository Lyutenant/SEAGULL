import { V } from './common'
import { lightX, lightS, shore, ground } from './coast'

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
  'Lighthouse',
  'Last orders',
]

// Default half widths and heights in metres. A mark is the centre of a
// manoeuvre, not permission to award it. See Tricks for the actual tests.
export const windows = {
  kite: [10.5, 8],
  pop: [6.8, 5.1],
  gap: [13, 9],
  cat: [3.8, 5.5],
  food: [0, 0],
  drone: [5.5, 4.1],
  photo: [12, 8],
  quiet: [13, 7],
  skim: [16, 4],
  lift: [24, 18],
  flock: [10, 6],
  sprint: [13, 9],
  bell: [4, 4],
  duck: [3.8, 3.6],
  socks: [4.2, 3.7],
  fish: [3.7, 3.4],
  deliver: [5.2, 6],
}
export type Trick = keyof typeof windows
export type Cargo = 'duck' | 'socks' | 'fish'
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
  food?: number
}
type Mark = [
  s: number,
  x: number,
  y: number,
  kind: Trick,
  title: string,
  response: string,
  w?: number,
  h?: number,
]
function section(chapter: number, marks: Mark[]): Gate[] {
  return marks.map(([s, x, y, kind, name, reward, w = windows[kind][0], h = windows[kind][1]]) => ({
    chapter,
    kind,
    name,
    reward,
    x,
    y,
    s,
    w,
    h,
    food: kind === 'food' ? (chapter === 4 ? 0 : 1) : undefined,
  }))
}
const cliff = (s: number, inset = 41) => shore(s) - inset
const pass = (s: number) => shore(s) - 98
export const course = [
  ...section(1, [[68, -19, 25, 'kite', 'Bank left between the kites', 'Out of the nest!']]),
  ...section(2, [[153, -13, 20, 'pop', 'Pop a party balloon', 'Party over.']]),
  ...section(3, [[234, -19, 13, 'gap', 'Split the towers', 'Both wings accounted for.', 9.4, 9]]),
  ...section(4, [
    [316, -10, 9, 'cat', 'Poop on the sunbathing cat', 'Nine lives. One clean towel.'],
    [414, 1, 3.2, 'food', 'Snatch the fry', 'Fry secured!'],
  ]),
  ...section(5, [
    [555, -5, 10, 'drone', 'Lose the drone in the net', 'Caught a flying camera!', 6.8, 4.9],
    [681, -19, 12, 'photo', 'Photobomb the wedding', 'You made the album.'],
    [805, -37, 8, 'duck', 'Grab the runaway duck', 'Duck on board!'],
    [929, -24, 11, 'deliver', 'Return it to the duck race', 'Family reunited.'],
    [1050, -41, 7, 'skim', 'Skim the dolphins', 'You speak dolphin.'],
    [1170, -65, 13, 'bell', 'Ring the pier bell', 'Last call for the pier!'],
    [1290, -74, 21, 'pop', 'Burst the prize balloons', 'Everybody wins.'],
    [1410, -47, 27, 'gap', 'Clear the roller coaster', 'Hands inside the ride!', 26, 10],
    [1534, -66, 22, 'flock', 'Join the chip patrol', 'You made the squad.'],
    [1660, -80, 15, 'quiet', 'Sneak past the seals', 'Nobody woke up.'],
    [1785, -56, 9, 'sprint', 'Outrun the speedboat', 'Faster than a rental!'],
    [1915, -23, 8, 'fish', 'Catch a flying fish', 'Catch of the day!'],
    [2050, -38, 12, 'deliver', 'Feed the hungry seals', 'Compliments to the chef.'],
  ]),
  ...section(6, [
    [2182, -16, 7, 'skim', 'Skim the breakwater', 'No salt in your eyes.'],
    [2310, 0, 12, 'photo', 'Pose for the yacht club', 'Membership denied.'],
    [2390, 13, 12, 'gap', 'Cut inside the red mast', 'Starboard!', 11, 7],
    [2480, 24, 11, 'gap', 'Thread the masts', 'Mind the rigging!', 11, 8],
    [2580, 0, 10, 'flock', 'Lead the dock gulls out', 'Follow that beak!'],
    [2710, -33, 12, 'gap', 'Leave by the green buoy', 'Open water ahead.', 18, 10],
    [2820, -59, 12, 'drone', 'Shake off the harbour patrol', 'Patrol grounded.'],
    [2940, -79, 9, 'cat', 'Bomb the captain’s cat', 'Man overboard? Just pride.'],
    [3060, -60, 14, 'socks', 'Steal the sailor’s socks', 'One size fits gull.'],
    [3180, -43, 14, 'deliver', 'Drop them in the wash', 'Saltwater cycle complete.'],
    [3305, -77, 8, 'quiet', 'Glide over the seal pups', 'Still snoring.'],
    [3430, -105, 7, 'skim', 'Surf the ferry wake', 'Free shower!'],
    [3555, -76, 10, 'sprint', 'Beat the harbour taxi', 'Keep the change.'],
    [3680, -47, 14, 'duck', 'Rescue the pool toy', 'Inflatable passenger!'],
    [3805, -30, 14, 'deliver', 'Drop it in the paddling pool', 'Splashdown!'],
    [3940, -49, 20, 'bell', 'Ring for room service', 'Table for one.'],
    [4070, -34, 22, 'pop', 'Crash the beach party', 'Confetti in the canapés!'],
  ]),
  ...section(7, [
    [4200, -54, 19, 'flock', 'Join the breakfast queue', 'No cutting in.'],
    [4320, -79, 19, 'photo', 'Spoil the honeymoon shot', 'Three’s a crowd.'],
    [4450, cliff(4450, 25), 22, 'socks', 'Raid the hotel laundry', 'Those are not yours.'],
    [4580, cliff(4580, 19), 30, 'lift', 'Catch the hotel updraft', 'Going up!'],
    [4705, -170, 36, 'deliver', 'Air-mail the socks', 'Special delivery.'],
    [4830, -155, 39, 'drone', 'Duck through the sky net', 'Do not disturb.'],
    [4955, -166, 44, 'bell', 'Ring the dinner gong', 'Buffet is open!'],
    [5075, -146, 48, 'lift', 'Surf the balconies', 'Balcony seats.'],
    [5200, -161, 51, 'pop', 'Pop the rooftop balloons', 'A very short party.'],
    [5320, -149, 55, 'gap', 'Rise past the penthouse', 'Top floor!', 20, 16],
    [5440, -172, 49, 'quiet', 'Sneak by the spa', 'Quiet hours respected.'],
    [5565, -152, 40, 'flock', 'Escort the late checkouts', 'Out by eleven.'],
    [5690, -123, 31, 'photo', 'Get in the skyline shot', 'Wish you were here!'],
  ]),
  ...section(8, [
    [5815, -94, 24, 'sprint', 'Race the water taxi', 'No toll for gulls.'],
    [5940, -122, 20, 'bell', 'Sound the fog bell', 'Clear as a bell.'],
    [6060, -145, 23, 'drone', 'Lose the traffic camera', 'Ticket cancelled.'],
    [6180, -116, 29, 'pop', 'Bust the parade balloons', 'Parade delayed!'],
    [6300, -99, 33, 'flock', 'Shelter in the flock', 'A little less sideways.'],
    [6420, -122, 31, 'gap', 'Cross below the span', 'Under the wire!', 39, 21],
    [6540, -157, 22, 'quiet', 'Coast over the sleeping raft', 'Not a whisker stirred.'],
    [6665, -170, 14, 'socks', 'Snatch the pilot’s socks', 'Smells like low tide.'],
    [6790, -151, 13, 'deliver', 'Find the floating laundry', 'Fresh as the sea.'],
    [6915, -125, 9, 'cat', 'Prank the fishing cat', 'A white spot appeared.'],
    [7040, -78, 8, 'skim', 'Chase the porpoises', 'They let you win.'],
    [7165, -42, 12, 'fish', 'Steal the bait', 'Hook, line and dinner.'],
    [7290, -60, 18, 'deliver', 'Tip the seal band', 'They take fish.'],
  ]),
  ...section(9, [
    [7405, -98, 22, 'sprint', 'Race to the cliffs', 'Rock on!'],
    [7525, -148, 30, 'bell', 'Wake the cliff colony', 'They were awake anyway.', 4, 6.4],
    [7645, -192, 34, 'photo', 'Pose for the birdwatchers', 'A rare menace.'],
    [7760, -212, 39, 'flock', 'Fall in with the locals', 'Practically a native.'],
    [7880, cliff(7880, 30), 43, 'lift', 'Find the windward face', 'Free altitude.'],
    [8000, cliff(8000, 54), 48, 'pop', 'Burst the survey balloons', 'Data lost.'],
    [8125, cliff(8125, 32), 53, 'lift', 'Climb the white cliffs', 'No elevator needed.'],
    [8250, cliff(8250, 49), 55, 'drone', 'Ditch the film crew', 'Cut!'],
    [8370, cliff(8370, 36), 57, 'photo', 'Pose for the nature show', 'Best supporting bird.'],
    [8490, cliff(8490, 58), 54, 'bell', 'Ring the summit bell', 'The hills are awake.'],
    [8610, cliff(8610, 43), 53, 'quiet', 'Glide by the rookery', 'Nap time survives.'],
    [8735, cliff(8735, 31), 55, 'lift', 'Ride the cliff spray', 'Sea legs, air wings.'],
    [8860, cliff(8860, 55), 57, 'duck', 'Catch the lost bath duck', 'Very high tide indeed.'],
    [8985, cliff(8985, 42), 58, 'flock', 'Convince them it’s a gull', 'Nobody noticed.'],
    [9110, cliff(9110, 51), 54, 'deliver', 'Send the duck home', 'Long way down!'],
    [9235, cliff(9235, 35), 56, 'pop', 'Burst the weather balloons', 'Chance of rubber.'],
    [9360, cliff(9360, 44), 59, 'drone', 'Fly through the rescue net', 'The drone needs rescuing.'],
    [9490, cliff(9490, 29), 62, 'lift', 'Climb the last headland', 'Wings on holiday.'],
    [9625, cliff(9625, 53), 65, 'bell', 'Announce your arrival', 'Echo!'],
    [9760, cliff(9760, 34), 68, 'gap', 'Clear the sea arch', 'Through the clouds.', 23, 19],
    [9880, cliff(9880, 61), 65, 'sprint', 'Beat the survey boat', 'Fastest wings in the west.'],
    [10005, cliff(10005, 42), 62, 'socks', 'Catch the windblown socks', 'Another matching pair!'],
    [10130, cliff(10130, 64), 57, 'deliver', 'Drop them in the dinghy', 'No receipt required.'],
    [10250, cliff(10250, 78), 53, 'quiet', 'Glide above the last seals', 'The cove stays quiet.'],
  ]),
  ...section(10, [
    [10370, pass(10370), 52, 'flock', 'Follow the mountain gulls', 'Wrong turn?'],
    [10490, pass(10490), 49, 'photo', 'Photobomb the hikers', 'A very local guide.'],
    [10610, pass(10610), 52, 'pop', 'Burst the trail markers', 'They can use a map.'],
    [10730, pass(10730), 56, 'gap', 'Enter the pass', 'Mind the downdraft.', 28, 21],
    [10845, pass(10845), 51, 'drone', 'Dodge the ranger drone', 'Out of range.'],
    [10960, pass(10960), 50, 'bell', 'Ring the cowbell', 'No cows for miles.'],
    [11075, pass(11075), 48, 'quiet', 'Glide past the sleeping hikers', 'Another snooze button.'],
    [11195, pass(11195), 49, 'gap', 'Clear the viaduct', 'No train today.', 17, 14],
    [11320, pass(11320), 53, 'duck', 'Find the mountain duck', 'A long way from the tub.'],
    [11445, pass(11445), 51, 'flock', 'Smuggle it past the flock', 'Nobody checked.'],
    [11570, pass(11570), 49, 'deliver', 'Deliver it to duck camp', 'A very happy camper.'],
    [11695, pass(11695), 51, 'photo', 'Star in the trail camera', 'Definitely not a bear.'],
    [11820, pass(11820), 56, 'pop', 'Break the summit piñata', 'Snacks for the valley.'],
    [11945, pass(11945), 53, 'drone', 'Trap the mapping drone', 'Map incomplete.'],
    [12070, pass(12070), 50, 'quiet', 'Don’t wake the campers', 'No complaints.'],
    [12195, pass(12195), 46, 'bell', 'Ring for the ferry', 'Ferry not included.'],
    [12320, pass(12320), 42, 'flock', 'Lead the flock seaward', 'Salt in the air!'],
    [12450, pass(12450), 36, 'gap', 'Follow the river out', 'Open sea!', 24, 17],
  ]),
  ...section(11, [
    [12570, -184, 27, 'photo', 'Wave at the coastguard', 'Proof of life.'],
    [12700, -242, 18, 'sprint', 'Race the lifeboat', 'Rescue declined.'],
    [12825, -272, 10, 'fish', 'Catch the silver jumper', 'Still wriggling!'],
    [12950, -328, 13, 'deliver', 'Feed the lighthouse seals', 'Room for seconds.'],
    [13070, -381, 9, 'cat', 'Bomb the ship’s lookout', 'Land ho! Oh no.'],
    [13190, -403, 8, 'skim', 'Surf the bow wave', 'Who needs a board?'],
    [13310, -443, 12, 'drone', 'Escape the news drone', 'Off the air.'],
    [13430, -494, 14, 'duck', 'Retrieve a drifting duck', 'Stowaway!'],
    [13550, -545, 15, 'deliver', 'Aim for the duck flotilla', 'All hands on duck.'],
    [13670, -563, 13, 'quiet', 'Sneak past the seal raft', 'Not a splash.'],
    [13790, -605, 20, 'pop', 'Ruin the regatta start', 'False start!'],
    [13900, -648, 28, 'bell', 'Sound the warning bell', 'The rocks heard you.'],
    [14000, -687, 33, 'flock', 'Fly with the night shift', 'Lights coming on.'],
    [lightS, lightX - 51, 39, 'gap', 'Round the beacon', 'Landmark in the bag.', 24, 18],
    [14215, -638, 33, 'photo', 'Pose in the lighthouse beam', 'A very bright idea.'],
    [14335, -619, 24, 'socks', 'Steal the keeper’s socks', 'Still warm.'],
    [14455, -622, 16, 'deliver', 'Drop them on the ferry', 'Lost property returned.'],
    [14580, -576, 11, 'sprint', 'Beat the night ferry', 'Missed the boat on purpose.'],
    [14705, -535, 8, 'skim', 'Race the sunset dolphins', 'Perfect spray.'],
    [14830, -515, 12, 'cat', 'Mark the fishing boat cat', 'New coat of paint!'],
    [14955, -453, 15, 'drone', 'Evade the last drone', 'Flight mode off.'],
    [15080, -441, 11, 'fish', 'Catch the evening special', 'No cutlery required.'],
    [15205, -426, 13, 'deliver', 'Serve the seal supper', 'Five stars.'],
    [15330, -385, 16, 'bell', 'Ring for last orders', 'Dinner is served.'],
    [15455, -338, 22, 'pop', 'Pop the sunset balloons', 'A colourful mess.'],
    [15580, -326, 21, 'quiet', 'Glide above the last raft', 'Sweet dreams.'],
    [15705, -294, 18, 'photo', 'Spoil a sunset selfie', 'Look behind you!'],
    [15830, -245, 15, 'duck', 'Rescue the last duck', 'Last passenger.'],
    [15955, -223, 14, 'deliver', 'Drop it at the pool party', 'Everybody in!'],
    [16070, -214, 9, 'skim', 'Ride the last wake', 'Dry feet!'],
    [16185, -174, 13, 'flock', 'Join the dinner rush', 'Table for six.'],
    [16300, -134, 15, 'bell', 'Ring the restaurant bell', 'Reservation confirmed.'],
  ]),
  ...section(12, [
    [16410, -123, 16, 'gap', 'Find the red awnings', 'They left a gap.', 26, 12],
    [16505, -101, 11, 'photo', 'Pose for the menu', 'Public enemy number one.'],
    [16585, -84, 8, 'gap', 'Through the terrace', 'Watch the bunting!', 7, 5],
    [16650, -84, 5.1, 'food', 'Steal dessert', 'Fry secured!'],
    [16755, -84, 13, 'gap', 'Climb past the flags', 'The perfect getaway.', 16, 8],
  ]),
]

export const foodGates = course.filter((g) => g.food !== undefined)
export const beachCount = course.indexOf(foodGates[0]) + 1
export const cargoKind = (k: Trick): k is Cargo => k === 'duck' || k === 'socks' || k === 'fish'
export const isDrop = (g: Gate) => g.kind === 'cat' || g.kind === 'deliver'
export const landingHeight = (g: Gate) => Math.max(0, ground(g.x, g.s)) + (g.kind === 'cat' ? 1.35 : 0.85)
export function snack(id: number, time: number, out = new V()) {
  const g = foodGates[id]
  return out.set(
    g.x + 0.28 * Math.sin(1.64 * time) + 0.052 * Math.sin(5.8 * time),
    g.y + 0.066 * Math.sin(time * 4.3) + 0.08 * Math.cos(time * 1.51),
    -g.s + 3.1 * Math.sin(time * 0.39) + 0.09 * Math.cos(time * 3.7),
  )
}
// Scenery, the aiming display and the authoritative tests share this motion.
export function target(g: Gate, t: number, out = new V()) {
  if (g.food !== undefined) return snack(g.food, t, out)
  out.set(g.x, g.y, -g.s)
  if (cargoKind(g.kind) || g.kind === 'bell' || g.kind === 'flock' || g.kind === 'pop') {
    out.x += Math.sin(g.s + t * 0.92) * (g.kind === 'flock' ? 2.2 : 0.74)
    out.y += Math.cos(g.s * 2 + t * 1.32) * 0.54
  }
  return out
}
