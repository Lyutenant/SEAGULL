# Flight guide

[Seagull](../README.md) · [First 30 seconds](#your-first-30-seconds) · [Controls](#controls) · [Tricks](#how-the-tricks-work) · [Weather](#read-the-wind)

## Play offline

If you already have the HTML files, skip the build. From a fresh checkout, use Node 22 and npm to generate both files in the repository root.

```sh
npm ci
npm run standalone
npm run demo
```

Double-click **Seagull.html** in Finder. Use a physical keyboard and a WebGL 2 browser with hardware acceleration. This single file includes the entire game, physics, 24 sound clips and license notices. You can move or rename it. Once built, both files work offline.

Double-click **Seagull Demo.html** for the same game with a lesson menu and illuminated keys. It always starts in a light breeze on seed 73. Click **Watch flight** to fly the entire route at normal speed, or **Watch the opening lesson** for the first six tricks. **Try it yourself** returns to the same nest and wind with all controls in your hands. **R** returns to the lesson menu. Pause with **H**. The main game has its own randomly chosen weather.

| Demo | Flight |
| --- | --- |
| The whole coast | 9 min 52 s. One uninterrupted flight through all 38 tricks. |
| Watch or try a trick | Choose a numbered trick and click **Watch trick**. Click **1×** to slow to half speed. **Next trick** advances the replay. Choose **Try trick** for a turn at the controls. |
| Six tricks in 52 seconds | Left bank, balloon, towers, cat, fry and drone. The next chord appears before the turn. |
| Climb and build speed | 25 seconds to learn the stroke rhythm and see how shifting your weight affects speed. The drill lets the kites go by. |
| The first three turns | 22.5 seconds to practise the alternating banks before the first low pass. |
| Miss and circle back | 2 min 01 s. Watch the first fry stay active through a complete turn out to sea. |
| Recover a missed bank | 1 min 09 s. See where a Space-only launch goes, then earn the kites on a second approach. |
| Drone, take two | 1 min 59 s. Miss the net, circle the beach with the drone still following and trap it on the return. |

## Your first 30 seconds

1. **Tap Space for about 0.15 seconds and release.** Watch the wings recover. Holding the key leaves them down. One press drives one downstroke.
2. **About a second after launch, tap A + K together for a quarter second.** K lifts the right wing and A steers the beak left. Release before you reach the kites. The first task requires a left bank under wing control. Wind drift or Space alone cannot earn it.
3. **Find the white flight dot.** The gold corners outline the opening in the world. The dot shows where your current direction and speed point at that distance. The dashed line leads to the mark. The label gives a direction and metres remaining. A mint check means the line intersects the target area. Gravity, wind and the target can still move you apart.
4. **Near the kites, tap D + J to turn back right.** Brush a balloon with the bird. Turn left again for the towers. A quick tap on the opposite wing arrests a bank. Avoid holding the wing up through the entire turn.
5. **Line up over the striped towel.** Get low and cross above the cat. The gull lets go automatically. The falling mess carries your momentum and drifts with the wind. Look for the beach camera.

At the first moving hand, the ring centres on the whole carton and the dot follows your beak. Any exposed fry counts. The restaurant has just one short fry. Glide past the seaward side of the owner. Keep your wings clear of the shoulder. Start stroking to climb when the snack is secure. Aim through both ends of the striped net before banking away. Holding the wing keys into a post will end your run.

A miss leaves the target live. A close miss at the hand shows how far the beak was outside grabbing range and on which side. A miss at the cat reports the distance to the towel. The edge arrow points back to the target. Leave room for the turn, even if that means flying away at first. Gain height, make a wide circuit over open water and line up again from a distance. An impact after a theft still ends the entire flight. **R** skips the aftermath and resets to the nest with the same wind.

### A timed opening on seed 73

The [lesson](../tools/lesson.ts) uses 120 physics ticks per second. These are the first five presses in the **Six tricks** flight. Let go between presses. One wing can still be recovering after you let go.

| Start | Hold | Keys | Purpose |
| ---: | ---: | --- | --- |
| 0.00 s | 0.150 s | Space | Push off |
| 1.20 s | 0.267 s | A + K | Bank left |
| 6.50 s | 0.317 s | D + J | Swing back toward the balloons |
| 12.50 s | 0.242 s | A + K | Set up the towers |
| 20.00 s | 0.183 s | D + J | Start turning over the towel |

The six successes in this recording arrive at 6.61, 14.15, 21.31, 28.63, 37.18 and 51.24 seconds. Once you need height, try brief strokes about half a second apart. Leave the wings time to open. Each weather pattern and small change of timing calls for a different correction.

## Find a climbing rhythm

Open **Seagull Demo.html** and choose **Climb and build speed**. Watch the example first, then choose **Try it yourself**. Press Space as the white bar enters the yellow part of the strip and release as it leaves. Your actual keys light up at the top. Each beat takes half a second. Aim for about 0.17 s down and 0.33 s up. Let the wings reopen before the next press. The cue strip follows the clock and never moves the bird.

Try two passes. First leave the tail centred. Then, at the start of the third beat, hold **S** for just that beat and let go. The tail stays about 35% forward. Compare the change in height and airspeed. When a dive has already started, S will steepen it.

**Before you glide, bring the tail back to centre.** If you used half a second of S, use about half a second of **W** and release it as the balance approaches centre. On seed 73, simply leaving the tail forward after the exercise led to a sand impact in under seven seconds. With the same strokes and that single W correction, the bird was still 40 m up after ten more seconds.

| First 25 seconds on seed 73 | Height gained | Airspeed change |
| --- | ---: | ---: |
| 167 ms down, 333 ms up | 18.89 m | −1.32 m/s |
| Same rhythm with S for one beat | 17.00 m | +1.28 m/s |
| 250 ms down, 250 ms up, centred tail | 13.64 m | +0.42 m/s |

These are timed key tests from the same nest. A clean rhythm can add energy while airspeed dips as the bird climbs. Holding Space at the bottom adds drag. Pressing again before the wings can reopen shortens the next stroke. With a 250 ms press and only 150 ms of recovery, the gull lost 18.81 m over the same 25 seconds.

The drill deliberately flies past the kites. The score remains zero, and the course markers return after the drill in manual practice. Press **R** to retry. For the real opening, launch once and bank early. Save the climbing rhythm for the escape past the hand.

## How the tricks work

Press **H** to pause on the current trick. The first box gives the complete instructions using your own key bindings. While flying, read the prompt for the next action and look at the lower left for the distance, time or score that counts. The small camera shows what happened behind you. Keep steering in the main view.

**Practise one trick.** Choose a numbered trick in **Seagull Demo.html** and click **Try trick**. The demo replays the earlier flight from the nest, then pauses with the instructions open. Click **Fly this trick** to take over with the replay keys released. The exercise ends on success or a crash. Press **R** to return to the lesson. A practice success counts only for that drill. A full run starts at the nest.

**Try the roller coaster first in the demo.** Click **Watch the roller coaster**. The little dot shows your height as you cross the pier. You fly **over** the cars.

1. **Climb.** Tap **Space** about twice a second until you reach 22 m above sea level.
2. **Stay high.** Cross the red track at 22 m or higher. Add a stroke if you start to sink. Wait for the up arrows to change to green down arrows.
3. **Dip.** Release **Space** and glide down to 16 m. Tap **S** if you need a steeper descent. The whales mark the start of the next trick.

The start times below are rounded down to the second in **The whole coast** on seed 73. Each trick begins as soon as the previous one succeeds. You can watch any one of them from **Lessons & tricks**. A miss leaves that trick active. Follow the return arrow and make a fresh approach.

### From the nest to the first theft

| # | Start | Trick | What to do |
| ---: | ---: | --- | --- |
| 1 | 0:00 | Bank left between the kites | Tap **Space** once. After about a second tap **A + K** together, release, then aim between the kites. |
| 2 | 0:06 | Pop a party balloon | Bank right with **D + J**. Touch a balloon with any part of the bird. Aim for a cluster. |
| 3 | 0:14 | Level out between the towers | Level your wings before the gap and hold them level for the last 0.65 s. |
| 4 | 0:21 | Poop on the sunbathing cat | Straighten up over the striped towel at about 9 m. The automatic drop keeps your sideways speed and drifts in the wind. |
| 5 | 0:28 | Snatch a jumbo fry | Aim your beak at any exposed stick in the jumbo carton. Skim past the owner and clear the hand. |
| 6 | 0:37 | Lose the drone in the net | Tap **Space** twice per second to climb. Take your pursuer through both ends of the net before you turn. |

### The wedding and the pier

| # | Start | Trick | What to do |
| ---: | ---: | --- | --- |
| 7 | 0:51 | Photobomb the wedding | Stop flapping in the pink frame. Pose for 0.8 s with open wings and less than 22° of bank. |
| 8 | 0:59 | Shake off the veil | Bank left. Move 20 m out to sea to pull the veil off. Turning back loosens it. |
| 9 | 1:08 | Teach dolphins to fly | Stay 3–10 m above the water for 108 m. Tap **Space** if you sink toward the spray. |
| 10 | 1:20 | Return the beach ball | Follow the bouncing ball. Touch the ball with any part of your gull to send it flying. |
| 11 | 1:32 | Ring the ride bell | Brush a red and white ribbon under the bell. |
| 12 | 1:44 | Ride the roller coaster | **Climb to 22 m → stay high over the red track → dip to 16 m.** Follow the changing arrows and the little height chart. |
| 13 | 2:17 | Brake for a whale sneeze | Stay between 4 and 17 m. Briefly squeeze **J + K** together, then release both and clear the spray. |
| 14 | 2:26 | Sneak past the seal nursery | Let go of **Space** before the seals. Glide 62 m with wings open. A stroke wakes them and resets the distance. |

### The marina and the flying bakery

| # | Start | Trick | What to do |
| ---: | ---: | --- | --- |
| 15 | 2:41 | Steal the captain’s hat | Catch the striped boat from behind. Follow its wake at 4–17 m for about two seconds, then overtake the captain. |
| 16 | 2:51 | Launch a squid on skis | Pull right toward shore for 20 m. When the rope is tight, make one deep stroke to send the squid airborne. |
| 17 | 3:02 | Weave through the yacht club | Bank right past the green buoys. Reach the orange bend, lift the right wing with **K** and exit to the left. |
| 18 | 3:36 | Lead the bread strike | Keep up with the V as it curves left at 8–22 m. Fly faster than 8 m/s down the coast. Recruit a pair every five seconds until you have four. |
| 19 | 3:57 | Dodge the flying toast | Pass the first slice on the left. Duck under the second below 18 m. Fly between the last two. Stay in the 6–26 m band. |

### Hotel row and the bridge

| # | Start | Trick | What to do |
| ---: | ---: | --- | --- |
| 20 | 4:17 | Ride the hotel updraft | Fly beside the hotel where the arrows rise. Collect 12 m of lift from the air. Move closer to the wall to fill the meter faster. |
| 21 | 4:32 | Balance the breakfast egg | Stay at least 32 m up. Keep the pan level for five seconds. A steep bank or a dip spills breakfast. |
| 22 | 4:45 | Get a speeding ticket | Tap **S** to trade height for speed. Hold an airspeed of at least 13 m/s for a second near the camera. |
| 23 | 4:55 | Dodge the bridge toll | Steer into the crosswind with **A** or **D**. Accumulate three seconds of sideways drift below 2 m/s. Fly under the road between the pylons. |

### The cliffs and the jetpack

| # | Start | Trick | What to do |
| ---: | ---: | --- | --- |
| 24 | 5:21 | Escape the pelican’s bill | The bill rises to meet you. Tap **Space** twice per second and climb through the height shown while still rising. |
| 25 | 5:38 | Conduct the rubber ducks | Bank left, right, left, right with **K**, **J**, **K**, **J**. Let the ducks finish each three-second wave. |
| 26 | 5:53 | Bowl with a giant egg | Steer the rolling egg. Keep it in the lane for 32 m, then hit the centre of the pins with it. Correct early. |
| 27 | 6:07 | Outstare an owl | Point your beak at the owl for six seconds. Watch for mint eyes. Looking away drains the meter. |
| 28 | 6:16 | Rob a flying pig | Follow the rope to the right. Fly beside the pig for four seconds at 37–61 m to take the pack. |
| 29 | 6:35 | Pump up the jetpack | Use deep strokes to fill the two tanks. Let your wings reopen between taps. The stripes light up as you charge. |
| 30 | 6:55 | Rocket to 1,000 m | Hold **W**. At 350 m and 700 m, release it until the empty tank drops, then hold it again. Finish at 1,000 m. |
| 31 | 7:23 | Dive like a screaming kettle | Hold **S** to dive faster than 35 m/s. Below 740 m, tap **Space** once to blow the lid off. Keep diving. Switch to **W** near 170 m and start rising below 100 m. |

### The arena and the last order

| # | Start | Trick | What to do |
| ---: | ---: | --- | --- |
| 32 | 7:53 | Impress the diving judges | Descend for one ten. Glide without flapping for two seconds for the next. Finish with three seconds of level wings between 18 and 42 m. |
| 33 | 8:13 | Go golden in the arena | Complete six deep strokes in rhythm. Let the wings reopen between beats. A long pause costs the streak. |
| 34 | 8:23 | Bow to the goose king | Descend before the crowned goose. Stay below 21 m for five seconds while clearing the water. |
| 35 | 8:35 | Beat the honk squad | Start between the purple stands. Three deep strokes buy four seconds of boost. Glide on gold, then repeat. Beat five geese over 660 m between the rails at 2–46 m. |
| 36 | 9:14 | Nod to order fries | Bank right toward the fries. Hold **S** to dip your beak. When the fries nod back, hold **W** to raise it. |
| 37 | 9:27 | Glide in for dessert | Glide under the bunting. Leave **Space** up for at least the last second. Touch the single short fry with your beak and clear the hand. |
| 38 | 9:42 | Escape with both fries | Climb 7 m above the hand and fly 100 m beyond it. Both have to be true together. You can still crash. |

## Controls

| Physical keys | Action |
| --- | --- |
| W / S | Shift weight back / forward with the tail to raise / lower the beak. Holding both stops the adjustment. |
| A / D | Steer the tail for left / right yaw. Release or press both to let the tail return to centre. |
| J | Lift the left wing to bank right. Release to relax it. |
| K | Lift the right wing to bank left. Release to relax it. |
| Space | Drive both wings down once. Release to recover. A short press makes a partial stroke. |
| J + K | Flare. Both wings cup, slowing the bird. Release quickly to avoid a stall. |
| H, P or Esc | Open the flight guide and pause, or resume. Select a flight key to rebind it. Esc cancels rebinding. |
| R | Restart immediately at the nest in the same weather, including during an impact. |
| M | Toggle sound. Adjust the volume in the guide. |
| V | Toggle diagnostics including the seed, energy, wing power, angles of attack, sideslip, wind and frame times. |

The tail spreads automatically during steering, a flare or a strong rearward balance adjustment. The feathers stream back at speed. Steering springs back independently of the retained weight balance.

Bindings follow physical key positions. If a keyboard drops a chord, rebind one of its keys in **H**. Choosing an occupied key swaps the two. Bindings and audio preferences persist where local storage is available. Compatible custom balance and banking keys carry over from older versions. **Reset keys** restores the layout above. Losing focus or hiding the tab clears held inputs, silences the mix and pauses the simulation. Resume explicitly.

## Recognize a stall

Angle of attack (AoA) measures how steeply each wing section meets its local airflow. A section can stall even when the gull is moving fast. Lift drops, the long feathers shake and the warning names the affected wing. Release **J**, **K** and **Space**, bring the tail forward with **S** and let airspeed build. Ease out with **W**. A stall near the sand can cost more height than you have.

## Read the wind

Watch the gull while you're lining up a pass. The little white tuft and the feathers on the back lean with the air flowing over the bird. They lie flatter as you pick up speed. If they sweep sideways, you're slipping through the air. Try steering toward the gold dot under Balance to bring them back to centre.

The black wingtips bend up as they take more load and relax as they unload. A gust can ripple across one wing first. A stall looks different. The feathers lift apart and shake rapidly where the air breaks away. Ease the beak down and let the wings open.

Look ahead for loose feathers rising beside the hotels or cliffs. Other gulls hold their wings out in the lift. Over the water, watch for rough patches, streaks of foam and spray blowing off the breakers.

The top right arrow points **where the air is going**. The top of its ring is straight ahead relative to your beak. The arrow's shadow lies in the horizontal plane. The dotted line shows its vertical component. The large number is total speed. Rise and sink give the vertical speed in m/s. Green marks rising air, orange marks sinking air. The left readout shows the bird's speed through the air and height above sea level.

**H → New weather** starts at the nest with a different prevailing pattern and a fresh gust sequence. **R** repeats the current weather, moving hands and boats from time zero. The nest, guide and diagnostics show the seed. For repeatable starts try 73 (light breeze), 1 (following breeze), 98 (headwind) or 851 (onshore gusts).

Try the same launch in two winds. With a single 0.15 s paired stroke and hands off, the recorded gull covered 124.6 m along the coast in 10 s on seed 1 and 100.3 m on seed 98. Its ending airspeed was close to 11 m/s in both cases. The wind changed how quickly it passed over the beach.

### Compare four starts on weather 73

Use **R** between attempts to repeat the same weather. Each starts with a 0.15 s Space press at the nest. To watch a replay in Chrome, run `npm run build`, then `npm run replay -- turn` and then `npm run watch -- turn`. The other names work with both commands.

| Example | After launch | Result |
| --- | --- | --- |
| `glide` | Let the wings extend and leave the controls alone | 22.91 m high at 10 s |
| `pairs` | Seven more strokes, starting 0.6 s apart | 27.04 m high at 10 s |
| `bank` | J for 0.30 s at 4 s | 10.47° of right bank and 8.47° of sideslip at 4.60 s |
| `turn` | D + J for 0.30 s at 4 s | 17.13° of right bank and 0.62° of sideslip in the other direction at 4.60 s |

The two right turns use the same wing input. Adding D points the beak farther into the turn and increases the bank. Start with short taps and give the bird time to respond.

---

[Seagull](../README.md) · [Replays and experiments](development.md#tests-and-recorded-inputs) · [Flight model](flight-model.md)
