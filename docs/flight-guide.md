# Flight guide

[Seagull](../README.md) · [First 30 seconds](#your-first-30-seconds) · [Controls](#controls) · [Tricks](#how-the-tricks-work) · [Weather](#read-the-wind)

## Play offline

If you already have the HTML files, skip the build. From a fresh checkout, use Node 22 and npm to generate both files in the repository root.

```sh
npm ci
npm run standalone
npm run demo
```

Double-click **Seagull.html** in Finder. Use a physical keyboard and a WebGL 2 browser with hardware acceleration. This single file includes the entire game, physics, 18 sound clips and license notices. You can move or rename it. Once built, both files work offline.

Double-click **Seagull Demo.html** for the same game with a lesson menu and illuminated keys. It always starts in a light breeze on seed 73. Click **Watch flight** for a short demonstration or **Watch the whole coast** to see every trick at normal speed. **Try it yourself** returns to the same nest and wind with all controls in your hands. **R** returns to the lesson menu. Pause with **H**. The main game has its own randomly chosen weather.

| Demo | Flight |
| --- | --- |
| Six tricks in 52 seconds | Left bank, balloon, towers, cat, fry and drone. The next chord appears before the turn. |
| The whole coast | 23 min 33 s. A continuous flight from the nest to the final climb, showing all seven inputs. |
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

At the moving hand, the ring centres on the tallest fry and the dot follows your beak. Glide past the seaward side of the owner. Keep your wings clear of the shoulder. Start stroking to climb when the snack is secure. Aim through both ends of the striped net before banking away. Holding the wing keys into a post will end your run.

A miss leaves the target live. A close miss at the hand shows how far the beak was outside grabbing range and on which side. A missed delivery reports how far it landed outside the basket. The edge arrow points back to the target. Leave room for the turn, even if that means flying away at first. Gain height, make a wide circuit over open water and line up again from a distance. An impact after a theft still ends the entire flight. **R** skips the aftermath and resets to the nest with the same wind.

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

Open **Seagull Demo.html** and choose **03 Climb and build speed**. Watch the example first, then choose **Try it yourself**. Press Space as the white bar enters the yellow part of the strip and release as it leaves. Your actual keys light up at the top. Each beat takes half a second. Aim for about 0.17 s down and 0.33 s up. Let the wings reopen before the next press. The cue strip follows the clock and never moves the bird.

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

| Task | What counts |
| --- | --- |
| Kites and gaps | Bank left under wing control at the start. Cross between the landmarks inside the indicated height and width. |
| Balloons and bells | Touch a moving balloon or a striped bell pull. Passing through a gap between objects earns nothing. |
| Duck, socks and fish | Brush a duck ribbon, a hanging sock or a fish. Carry it until the matching delivery, sometimes through a second task. A missed drop keeps your cargo for another pass. |
| Cat and deliveries | Approach within the height band. The release is automatic when the predicted landing crosses the target line. Score at touchdown inside the towel or basket. |
| Drone | Draw the camera to the net. Cross the near opening, remain inside for 8 m and fly out the far end. The posts and mesh can crash the gull. |
| Photobomb | Glide through the frame with wings open and bank under 22°. The picture is taken from the actual flight. A few snapshots stay on the results card until restart. |
| Sleeping seals and campers | Glide the last 16 m with the wings extended. A late stroke wakes the sleepers. |
| Skim and flock | Stay in the low lane or between the moving birds for at least the last 16 m. Watch the fill bar. |
| Boat race | Cross the 40 m start line and beat a boat travelling at 8.6 m/s. The race camera reports the lead in metres. |
| Hotel and ridge lift | Collect at least 1.1 m of upward air displacement along the approach. The nearer line offers more lift with less room. |
| Food | The moving fry needs direct beak contact followed by clearance past the owner. Both thefts and the final flyaway are required. |

A close-up never takes over the steering view. There are no extra action buttons or mid-course respawns. All drops, catches and photographs follow from your flight path.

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
