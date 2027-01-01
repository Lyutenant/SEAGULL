# Development and verification

[Seagull](../README.md) · [Flight guide](flight-guide.md) · [Flight model](flight-model.md) · [Browser results](#measured-on-the-development-mac) · [Pages](#owner-only-pages-release)

## Local development

Use Node 22.23.1 and npm 10.9.8 or compatible versions. If you already have a checkout, start with `npm ci` in the repository root.

```sh
git clone https://github.com/Lyutenant/SEAGULL.git
cd SEAGULL
npm ci
npm run dev -- --host 127.0.0.1
```

Open [the nest on seed 73](http://127.0.0.1:5173/?seed=73) or [the nest in random weather](http://127.0.0.1:5173/). Use the port printed by Vite. Audio unlocks on a keyboard or pointer gesture.

## Tests and recorded inputs

```sh
npm run typecheck
npm test
npm run lab
npm run check:opening
npm run check:strokes
npm run replay -- climb
npm run replay -- recorded
npm run replay -- lesson
npm run replay -- loop-kite
npm run replay -- loop-pop
npm run replay -- loop-cat
npm run replay -- loop-drone
npm run replay -- circuit
npm run replay -- return
npm run replay -- retry-crash
npm run replay -- final-crash
npm run log
```

The [archived recording](../tests/seed73.keys.json) contains only pairs of tick and held-key mask. The bits are A 1, D 2, J 4, K 8, W 16, S 32 and Space 64. Each change replaces the previous mask at the start of a 120 Hz step. For example, `[144,9]` starts A + K and `[176,0]` releases them. No poses, velocities, random draws, objective outcomes or checkpoints are stored in the file. Its 1,785 changes include 439 strokes, 89 tail steering presses, 401 individual wing lifts and 303 balance presses.

Each replay writes a tape under the ignored `.local/` folder, runs it on another fresh game and checks exact agreement of inputs, events, splits, passes and final state. A win also prints the task count and pace per region, followed by how often each key was pressed. Timing starts at launch and includes any extra passes. The [pilot](../tools/pilot.ts) supplies only legal key changes and lives outside the game. The `recorded` replay reads the archived file directly and asks the pilot for no decisions.

| Replay mode on seed 73 | Measured result |
| --- | --- |
| `recorded` | 71,015 ticks, 8,956.28 m, 9:51.79. Both fries, 38/38 ordered tricks, zero misses. |
| `sparse` | Recreates the recording from the fixed 52 s lesson followed by decisions at 6 Hz and 8 Hz near the last hand. |
| `full` | The pilot decides every four ticks. It finishes in 9:52.99 over 8,959.38 m. |
| `loop-kite`, `loop-pop`, `loop-cat`, `loop-drone` | Each flight misses its named trick once and makes a full seaward circuit. Successful reattempts leave the gull flying at 69.40, 81.68, 95.87 and 119.27 s respectively. |
| `circuit` | First approach 25.89 cm from the fry, 4.39 cm outside reach. The gull circles 130 m out to sea, passes 3.62 cm from the fry and gets credit at 111.04 s. It is still flying at 121.04 s. |
| `return` | Same missed pass and second theft attempt, then the rest of the coast and a clean escape. 9,763.92 m in 11:02.03. |
| `strike` | Hitting the owner ends the flight with zero fries. |
| `crash` and `retry-crash` | A wing hits sand after the grab at 38.43 s on the direct flight or 112.33 s after the circuit. R returns to the nest even during the tumble. |
| `final-crash` | The right wing strikes the restaurant deck after the second theft. The run ends at 37/38. |
| `water`, `bounce`, `brush` | Water impact, umbrella rebound and a harmless feather brush followed by a deeper strike. |
| `balance` and `flare` | A high angle of attack, loss of lift, a dive and recovery with ordinary keys. |

`npm run replay -- full 1`, `npm run replay -- full 98` and `npm run replay -- full 851` also completed the route in 9:13.09, 10:25.22 and 9:47.85 respectively. The pilot adapts its approach lead for each of these winds.

`npm run log` builds an offline **.local/Flight-log.html** with a scrubber, course map, event picker, key display and charts. It re-simulates each recording from the nest. The default view is **All tricks · recorded keys**. Pick any task by region to see its exact tick and key state. Choose **Miss and return** to see the circuit, or **J** and **D + J** to compare turns. Regenerate old tapes after changing physics or the course.

### How far apart are the tricks?

The [pacing check](../tools/pacing.ts) measures each gap from the previous success to the next positive progress, bank, stage, tunnel entry, drop, grab or race start. The first gap begins on launch. For a contact such as the beach ball, it counts the full approach until impact. Distances integrate the 3D path flown. The second measurement runs all the way to the next success and includes the trick itself.

| Seed 73 keyboard replay | Median | Longest |
| --- | ---: | ---: |
| Until first progress | 6.51 s | 13.17 s |
| Distance to first progress | 77.71 m | 156.03 m |
| Between completions | 12.71 s | 39.39 s |
| Earlier 23-trick replay, between completions | 26.13 s | 64.78 s |

On the new recording 33 of 38 tricks register progress within ten seconds, and 24 finish in under 15 seconds. The longest approach by time is climbing from the first hand toward the net. The longest complete trick includes the approach to the goose race, then alternating strokes and boosted glides. The longest sequence using only Space was 21 strokes over ten seconds, measured from the first to last press and including the rests. Any other flight key ends the sequence.

To see what happens without guidance, run `npm run replay -- recorded --habits`. For each trick this replays the original keys up to the handoff, then tries gliding hands-off and tapping Space twice a second, separately. The first trial includes a launch stroke at the nest. Each attempt stops at a miss, crash, success or 15 seconds after the recorded completion. Even with the original approach, 29 of 38 tricks resisted both patterns. Four could be glided through, including the level glide between towers. The other five accepted rhythmic flapping, including the climb after the last theft. This tests two input patterns on one approach per trick. A different entry speed or heading can change the outcome.

The [course tests](../tests/course.test.ts) guard both time and distance on the recorded route. The [stunt tests](../tests/stunts.test.ts) exercise successes and failures in isolation, including a low pier crossing, a late dive, a bank that spills the egg and a failed toast dodge. Only flights from the nest on timed keys count toward course results.

### How hard is the start?

[The opening experiment](../tools/playability.ts) runs the first 52 seconds without rendering. Across seeds 0–99, none of four Space-only patterns cleared the first task. Holding Space crashed between 3.66 and 4.12 s on every seed. A single 150 ms stroke, two strokes per second and a late burst after a long glide all missed the required bank. Repeating the same coordinated lesson cleared the kites on 99 seeds, the balloons on 41 and the towers on 28. One got the fry and through the net.

On seed 73, varying each start after launch by up to 50 ms and each hold by up to 25 ms gave 100 kite successes, 65 balloons, 50 towers and 17 cats in 100 trials. Five variations got the fry and escaped through the net. The two keys of a chord moved together. These scripted flights measure sensitivity to uncorrected timing errors. They cannot estimate a human's odds when steering by eye. The first theft is deliberately demanding.

`npm run check:strokes` repeats eight timing patterns for 25 seconds each on seeds 0–99, including uneven taps. All 800 gained height and none cleared the kites. With 250 ms down and 250 ms up, the largest bank was 4.05°. In an earlier development build the same keys took 81 of those 100 flights past 30°. Over 52 seconds on seed 73, the previous flight banked to 77.37° and struck a house at 51.11 s. The revised flight completed 104 strokes and recoveries, gained 29.04 m and banked at most 0.46°. These are straight launches without steering. Wind can still carry a climbing gull into a cliff.

The same check varies the climb exercise. Intervals vary by up to 50 ms, press lengths by 33 ms and the single S hold by 75 ms. All 100 timing sequences gained both airspeed and height on weather 73. Pairing each sequence with a different weather seed, 98 gained both and all 100 climbed at least 14 m. Each test uses only the keys. The exercise's timing guide is exclusive to the demo.

## Test the production files

```sh
npm run build
npm run audit
npm run preview
```

Open [the local Pages preview](http://127.0.0.1:4173/SEAGULL/?seed=73). The strict preview serves a snapshot of `dist/` under the exact prefix `/SEAGULL/` with gzip. The bare root, wrong case and unknown assets return 404. Restart the preview after rebuilding. The audit checks asset names, links, the local sound set, license files and byte counts.

### Browser checks

Install Chrome and run `npm run build`. Each check starts its own loopback server and opens a fresh browser context. Generate the [named replays](#tests-and-recorded-inputs) before running them in Chrome. For example, run `npm run replay -- recorded` before `npm run browser -- recorded`. The offline checks also need the two HTML files.

```sh
npm run standalone
npm run demo
npm run browser -- smoke
npm run browser -- handling
npm run browser -- live climb
npm run browser -- live
npm run browser -- recorded
npm run browser -- landing recorded
npm run browser -- loop-kite
npm run browser -- loop-cat
npm run browser -- loop-drone
npm run browser -- circuit
npm run browser -- return
npm run browser -- retry-crash
npm run browser -- final-crash
npm run browser -- endurance recorded capture
npm run check:standalone -- full handling
npm run check:demo -- full tricks drills
npm run watch -- recorded
```

- `smoke` checks cold launch, decoding, sound unlock, keyboard input, visibility, resize, bindings, mute, volume, restart and a crash. `handling` checks the controls, stalls, recovery, missed bank and weather changes. It also presses and releases the lesson keys through the browser keyboard interface at 1280 × 720 and checks the prompts through trick six. It then flies 104 consecutive 250 ms strokes and 104 consecutive 167 ms strokes, checking the height, wing motion, audio onsets and retained balance.
- `recorded`, `circuit` and the crash tests use accelerated display timestamps. Every physics tick runs and every key change goes through the browser event path. They compare the flight against the tape, check MIME types and case, and save inspection frames under `.local/captures/`.
- `live` plays the 52 s lesson on the browser clock. Add `climb` to play the 25 s exercise instead. `landing recorded` switches from accelerated display to the native clock when the gull earns its crown. `endurance recorded capture` takes about 10 minutes, measures requestAnimationFrame intervals, tracks the post-compressor signal and records the game's Web Audio output in `.local/recorded-mix.webm`. Omit `capture` to measure without saving audio. No microphone or system output is recorded.
- `check:standalone` opens a renamed copy of the game in an empty temporary directory with the browser offline. `check:demo` tests the actual lesson buttons, displayed keys, pausing and practice. `full` includes the entire route. Both checks accelerate display timestamps for the long flight. The optional `tricks` argument also opens every numbered replay, pauses midway, matches the guide to its introduction and verifies its result. The optional `drills` argument also tries each trick through the ordinary keyboard listener. The game pauses at the handoff, clears the earlier keys and waits for input. Each lead-in replays the earlier inputs from the nest. The ½× replay setting changes the rate at which the display clock feeds the fixed-step simulation.
- `watch` opens a dedicated visible Chrome window and plays the chosen tape in real time. Keep it focused. Close the window to exit. For pause and resume during a replay use **Seagull Demo.html**.

### Optional highlights

The commands below generate **.local/Seagull-tricks.mp4** with excerpts of every trick across all 12 regions. Use `npm run highlights -- coaster` for **.local/Seagull-coaster.mp4**, a continuous 35.77 s close look at the ascent, crossing and descent. You can pass any trick kind from [the course](../src/sim/course.ts) in place of `coaster`. The replay overlay shows held keys, elapsed time and completed tasks. Run `npm run highlights -- list` to see cut times. The complete recording is in **Seagull Demo.html**.

To make the 4 min 01 s reel locally, put FFmpeg and FFprobe on the command path, install Chrome and run the commands below. The browser test captures the game's sound mix at normal speed. The full reel runs the same 71,015 ticks and selects frames between cuts. It aligns sound using the observed audio clock at each task and writes chapter markers. Video, logs and audio captures stay outside the public build.

```sh
npm run build
npm run standalone
npm run replay -- recorded
npm run browser -- endurance recorded capture
npm run highlights -- coaster
npm run highlights
```

### WebKit checks

For the optional Playwright WebKit runner on macOS, use the following commands. This is a separate test engine from the Safari app.

```sh
PLAYWRIGHT_BROWSERS_PATH=./.local/browsers node_modules/.bin/playwright install webkit
npm run browser -- smoke webkit
npm run browser -- handling webkit
npm run browser -- live webkit
npm run browser -- recorded webkit
npm run check:standalone -- full handling webkit
npm run check:demo -- full webkit
```

## Measured on the development Mac

The test machine was a 16 GB MacBook Pro with an Apple M1 Pro running macOS 27.2.1. The strict local production preview used Chrome 159.0.8154.113 with ANGLE Metal and Playwright WebKit 27.2 with Apple GPU. Both ran at 1920 × 1080 with device scale 1.

- On seed 73 both engines finished the archived flight on tick 71,015 with both fries, 38/38 tricks and 8,956.28 m flown. These checks accelerated display timestamps while preserving each key and physics step. Simulated flight time was 9:51.79.
- A second Chrome run played the whole flight at normal speed and captured the game audio. Over 35,499 requestAnimationFrame intervals in 591.68 s, the mean was 60.00 FPS. The 95th percentile was 16.7 ms. Two frames exceeded 25 ms, with a maximum interval of 50 ms. The Web Audio meter sampled a peak of 0.724 with zero clipped samples. Each of the whale sneeze, strike, pig squeal and kettle whistle played once.
- The smoke checks exercised launch, focus loss, explicit resume, sound, resize, crash and reset. Six warm restarts took 21–31 ms in Chrome and 26–30 ms in WebKit, measured from keypress to the second animation callback. After the full replay the nest returned in 104 ms in Chrome and 80 ms in WebKit. Hitting the restaurant deck after both thefts ended the flight at 37/38 and reset in 83 ms in Chrome.
- The cold Chrome request transferred 2,796,323 bytes including response overhead, with 2,787,323 bytes of encoded bodies. The 32 production files total 6,033,442 bytes including 946,540 bytes of audio. The offline game is 6,349,957 bytes and the demo is 6,463,172 bytes. Both exports stay outside the Pages directory.
- The offline game passed an isolated launch, handling, audible output, full flight and reset in both engines. All 24 sound clips decoded.
- At 1280 × 720, both engines played all seven offline examples, paused for the coaster briefing and passed control to keyboard input on the exact approach. The practice test released the previously held stroke, accepted a different steering input and completed a separate coaster attempt with normal keyboard events. Chrome opened every individual trick, matched its live briefing and result to the menu, and completed all 38 practice attempts with the keyboard listener.

These checks use timed keys. A human finish and the Safari app remain unverified. The wind and timing tolerances make the two hands particularly demanding. Flight controls and the scripted pilot are documented separately in the [flight guide](flight-guide.md) and [replay tools](../tools/pilot.ts).

## Assets and credits

All bird meshes, shorelines, scenery, people, boats, procedural textures, shaders and the gull mark were built for this project. Three.js is distributed under the [MIT license](../public/licenses/three.txt) and Rapier under [Apache 2.0](../public/licenses/rapier.txt). UI type uses local system fonts.

The [README artwork](images) comes from the earlier coastal route. The cover uses a separate camera just after the first theft. The pier, bridge and restaurant stills show the scenery with the interface hidden. These images stay out of the game build.

The Sound plugin generated 24 original effects and ambience recordings for Seagull. The six crossfaded loops are surf, breeze, fast air, stall flutter, drone rotors and jetpack thrust. The 18 one-shots cover the wing stroke, feather recovery, gull cry, fry snatch, sand impact, umbrella bounce, splash, bell, cat, balloon pop, camera shutter, splat, rubber duck, goose honk, whale sneeze, bowling strike, pig squeal and kettle whistle. [Web Audio](../src/audio.ts) mixes these from the actual stroke phases, effort, airspeed, flow separation, shore distance, drone proximity, vertical boost, race timing, trick outcomes and collision type. The optimized MP3s are bundled in [public/sound](../public/sound). The optional [packing recipe](../tools/pack-audio.mjs) uses FFmpeg and private WAV masters, which are unnecessary for building and playing. There is no music or narration.

## Owner-only Pages release

The [Deploy Seagull workflow](../.github/workflows/deploy.yml) runs only on manual request. Pushing a commit or tag leaves the site unchanged. To publish the version on `main` in `Lyutenant/SEAGULL`, choose **Settings → Pages → Build and deployment → Source → GitHub Actions**. Then choose **Actions → Deploy Seagull → Run workflow**, select `main` and run it. After a successful deployment the expected address is [lyutenant.github.io/SEAGULL/](https://lyutenant.github.io/SEAGULL/).

The build job installs from the lockfile, type-checks, tests, builds and audits before uploading only `dist/`. The dependent deployment job uses the `github-pages` environment and the workflow token. See GitHub’s [custom Pages workflow guide](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages). Local testing makes no changes to repository settings.

---

[Seagull](../README.md) · [Flight guide](flight-guide.md) · [Flight model](flight-model.md)
