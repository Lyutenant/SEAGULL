# Flight model and tuning

[Seagull](../README.md) · [Controls](flight-guide.md#controls) · [Flight lab](#measured-in-the-isolated-flight-lab) · [Development](development.md)

The gull flies at 120 physics steps per second. Run `npm run lab` from the repository root after `npm ci` to reproduce the experiments below. Press **V** in the game to inspect each wing, the wind and the energy budget.

## How the bird flies

- [Flight](../src/sim/flight.ts) holds `tune`, the wing joints and the lift/drag curves. SI units, right-handed coordinates, +X right, +Y up, −Z forward. Course distance `s` follows −Z. The measured distance integrates the 3D flight path. Rapier owns rigid-body integration, with a shifted local origin every 32 m. Rendering interpolates poses. A long frame advances at most 12 fixed steps.
- Each of the six wing panels and both projections of the tail see local translational, angular and joint velocity minus the wind sampled there. Forces and moments are accumulated in the body frame and rotated into world space once. The stroke changes geometry, incidence and relative flow. Folding unloads the upstroke. Positive work against the air, wing motion and twist build fatigue, which gradually reduces downstroke rate. The resting glide restores capacity.
- The downstroke starts with a forward reach and sweeps aft. The inner wing still carries load on recovery. J and K twist the individual wing sections by up to about 11°. Extra drag grows with the square of that input. Flow separation begins at 13.5° absolute local AoA and reaches the post-stall curve at 19.5°. With separation, lift drops, drag climbs and the centre of pressure moves back. Each wing’s feathers respond independently. The flutter sound follows the most separated section.
- At the bottom of the stroke, a rigid, steeply lowered wing used to amplify small differences in airflow on each side. Now those feathers give way to local flow over 25 ms, with a small drag penalty while held. Only joint motion can do stroke work. No corrective roll, pitch, speed or altitude target is applied. The held-wing warning waits for both wings to stay at the stop for another 0.2 s.
- W and S move the feet and tail along an arc. A moving rear mass of 10.5% shifts the combined centre of mass by up to 6.6 mm fore or aft. The tail also changes its reach, angle, area and lever arm. The visual rig and swept probes use the same feather positions. A and D swing the tail through up to 12° and cant it up to 32°. The fan presents a lateral surface to the airflow behind the centre of mass. Its force turns the beak. Steering takes 0.28 s to reach full travel and 0.35 s to return. The rigid body's principal inertias are held constant. The small side view exaggerates the tail angle for legibility.
- The mechanical energy readout uses height above sea level, ground velocity and angular velocity. It observes the simulation. Stroke power is the signed work rate of the moving wings against the air. Wind can do work, especially in a ridge updraft. The loss readout includes drag and damping, offset by work from the tail and mass movement. Lifting the beak or cupping the wings in still air trades energy already in the flight. All of the unpowered test traces lose mechanical energy at every measured tick. A finite physics step leaves a small integration residual.
- [Weather and terrain](../src/sim/coast.ts) use repeatable spatial functions for wall lift, lee sink, drift, gusts and turbulence. The artwork samples that field separately. [Course](../src/sim/course.ts) defines the landmarks, manoeuvre areas and moving food. [Props](../src/sim/props.ts) supplies deterministic shared positions and collision proxies, independently of visible chunks.
- [Contacts](../src/sim/game.ts) use swept probes against moving scenery, discrete terrain heights at 120 Hz and a relative swept beak test within 0.215 m of the fry. The beach carton has a fan of exposed sticks sampled along their lengths. The last hand has one short fry. The guidance dot checks the same offsets. Scenery and the owner take priority. The bird must also clear the hand by 1.25 m. The outermost feather can brush scenery. The aftermath uses a local Rapier impact plane.
- [Tricks](../src/sim/tricks.ts) measures bank, wing posture, time in formation, crosswind correction, climb and dive, wing effort, beat timing and the goose race. [Soft contacts](../src/sim/collect.ts) compare 20 moving probes to moving balloons, the bouncing beach ball and the ribbon segments used by the renderer. [Shared stunt geometry](../src/sim/stunts.ts) puts the pier crest, toast edges, bowling pins, owl sightline and rocket stages in the same place for scoring and rendering. Drop height follows gravity. Horizontal velocity relaxes toward the wind sampled at release. The [guidance display](../src/view/navigation.ts) projects the present ground track without steering the bird.
- Simplifications include analytic flow, an initial push-off speed, bounded dynamic pressure at extreme speeds, stylized surface waves and approximate collision volumes. Small decoration, fine rigging and distant background terrain are visual. The head stabilizes independently and tail motion is exaggerated for readability.

## Jetpack and Golden Gull

The two temporary powers use an arcade approximation. A local flow travels with the gull, and the change in that velocity produces an external force at the centre of mass. Rapier integrates the result. The body and the panels see the same extra flow, so they can keep flying while the pack moves quickly. The energy display includes thrust in the wind term.

The pack restricts tail balance to ±1.5°. W and S demand upward or downward flow up to 36 or 46 m/s. The pack can change that flow by 10 m/s per second. Climbing power tapers off above 1,100 m. The first two stages cut out at 350 m and 700 m. Releasing W for at least 0.32 s vents a tank and shakes it loose. Holding W through either cutout leaves the pack idle.

A downstroke deeper than 66% below 740 m at more than 35 m/s downward blows off the lid. Sustain that dive below 350 m and reverse thrust to start climbing below 100 m. The recorded pilot reached 1,058.55 m, descended at up to 48.28 m/s and began climbing again at 53.44 m. Continuing to hold S hit the water.

In the arena, six strokes deeper than 75% with full recovery and 0.36–1.35 s between beats earn the crown. The race starts at the purple flags. The drive integrates downstroke travel, with a boost at 2.65 full strokes of accumulated travel. Holding the wings down drains charge. Gliding preserves up to four seconds of boost at up to 9 m/s of extra flow along the track. Flapping during the boost shortens it. All five geese use the same clock, with an initial burst and a sprint after 21 s. They are visual rivals with no contact damage.

## How the feathers show airflow

The [gull rig](../src/view/gull.ts) reads the air moving past the torso in body coordinates. The head feathers use that same flow rotated into the stabilised head's frame. On the perch they feel the breeze with the bird at rest. A steady headwind at a given airspeed produces the same feather motion as flying at that airspeed in still air.

Each wing panel records normal force divided by its reference area, absolute angle of attack, separation and the change in local wind from a 0.18 s moving average. Measuring wind changes in world coordinates keeps a bank in steady air from triggering a gust. These signals are smoothed over 40–55 ms at 120 Hz, then interpolated with the pose. A gliding outer panel typically carries about 30 Pa. More pressure bends the black tips up. The shorter feathers start lifting about 2° before the stall threshold. Local separation drives faster flutter.

The feather flex is exaggerated for the chase camera. The rig leaves the flight forces, joint paths, tail trim, contact probes and scoring unchanged. [Loose feathers](../src/view/life.ts) follow the same weather field in short steps with an assumed settling speed of 0.32 m/s. The [feather tests](../tests/feathers.test.ts) check the mesh response to steady wind, a one-sided gust and a restart at different render rates.

## Measured in the isolated flight lab

Each of [the energy experiments](../tools/energy.ts) starts after 20 s of gliding in still air, at 11.24 m/s. The last column measures the entire six seconds including any descent. Stall time is the first wing section reaching half separation.

| Input | Highest gain | Airspeed at that height | Stall time | Change in energy |
| --- | ---: | ---: | ---: | ---: |
| Hands off | 0 m | 11.24 m/s | — | −50.70 J |
| Hold W | 2.58 m | 4.81 m/s | 1.98 s | −83.33 J |
| Hold J + K | 2.11 m | 4.67 m/s | 1.03 s | −149.42 J |
| Pulse J + K for 25 ticks every 60 | 0.19 m | 8.96 m/s | — | −42.68 J |
| Space for 0.15 s every 0.6 s | 4.32 m | 10.13 m/s | — | +26.00 J |

One 0.15 s stroke from the same glide raised the beak by 4.47° at release. At 0.5 s the beak was still 1.92° higher, speed was up 0.50 m/s and net energy was up 3.27 J. A 30 s calm glide ended at 11.39 m/s with 0.97 m/s sink. Over 30 s, 48 strokes gained 13.04 m with 21% fatigue. At 75 strokes, fatigue reached 40%.

For the headwind comparison, all flights start with the same velocity relative to the air. A steady 5 m/s headwind takes 150 m off the 30 s ground distance. The powered trials use 0.15 s of Space every 0.625 s.

| Flying into a 5 m/s headwind | Ground distance | Mean ground speed | Height change |
| --- | ---: | ---: | ---: |
| Glide | 189.20 m | 6.31 m/s | −26.77 m |
| Stroke with centred balance | 175.91 m | 5.86 m/s | +13.04 m |
| Stroke and hold S for the first half-second | 258.74 m | 8.62 m/s | +7.50 m |

The neutral stroke spends much of its power climbing. Shifting weight forward puts more of that work into speed along the route. The headwind regression test also varies each press from 100 to 200 ms and the interval between starts from 425 to 575 ms. All eight one-minute trials gained over 25 m without any balance input.

On the 24 s seed 73 hotel pass, the same pilot takes a stroke only when mechanical energy has fallen below its starting value.

| Hotel pass | Height change | Paired strokes | Wing work | End fatigue |
| --- | ---: | ---: | ---: | ---: |
| Windward updraft | +1.63 m | 1 | 10.28 J | 0.5% |
| Vertical wind suppressed in the lab | +1.18 m | 26 | 233.44 J | 8.1% |

The controlled comparison is in [tools/lab.ts](../tools/lab.ts). It is independent of course scoring.
