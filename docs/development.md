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

The [archived recording](../tests/seed73.keys.json) contains only pairs of tick and held-key mask. The bits are A 1, D 2, J 4, K 8, W 16, S 32 and Space 64. Each change replaces the previous mask at the start of a 120 Hz step. For example, `[144,9]` starts A + K and `[176,0]` releases them. No poses, velocities, random draws, objective outcomes or checkpoints are stored in the file. Its 4,350 changes include 1,053 strokes, 187 tail steering presses, 959 individual wing lifts and 656 balance presses.

Each replay writes a tape under the ignored `.local/` folder, runs it on another fresh game and checks exact agreement of inputs, events, splits, passes and final state. A win also prints the task count and pace per region, followed by how often each key was pressed. Timing starts at launch and includes any extra passes. The [pilot](../tools/pilot.ts) supplies only legal key changes and lives outside the game. The `recorded` replay reads the archived file directly and asks the pilot for no decisions.

| Replay mode on seed 73 | Measured result |
| --- | --- |
| `recorded` | 169,567 ticks, 17,407.96 m, 23:33.06. Both fries, 140/140 ordered tasks, zero misses. |
| `sparse` | Recreates the recording from the fixed 52 s lesson followed by decisions at 6 Hz and 8 Hz near the last hand. |
| `full` | The pilot decides every four ticks. It finishes in 23:35.42 over 17,364.29 m. |
| `loop-kite`, `loop-pop`, `loop-cat`, `loop-drone` | Each flight misses its named trick once and makes a full seaward circuit. Successful reattempts leave the gull flying at 69.40, 81.68, 95.87 and 119.27 s respectively. |
| `circuit` | First approach 25.89 cm from the fry, 4.39 cm outside reach. The gull circles 130 m out to sea, passes 3.62 cm from the fry and gets credit at 111.04 s. It is still flying at 121.04 s. |
| `return` | Same missed pass and second theft attempt, then the rest of the coast and a clean escape. 18,206.22 m in 24:57.57. |
| `strike` | Hitting the owner ends the flight with zero fries. |
| `crash` and `retry-crash` | A wing hits sand after the grab at 38.43 s on the direct flight or 112.33 s after the circuit. R returns to the nest even during the tumble. |
| `final-crash` | The right wing strikes the restaurant deck after the second theft. The run ends at 139/140. |
| `water`, `bounce`, `brush` | Water impact, umbrella rebound and a harmless feather brush followed by a deeper strike. |
| `balance` and `flare` | A high angle of attack, loss of lift, a dive and recovery with ordinary keys. |

`npm run replay -- full 1`, `npm run replay -- full 98` and `npm run replay -- full 851` also completed the route in 22:25.20, 24:58.44 and 23:25.43 respectively. The pilot adapts its approach lead for each of these winds.

`npm run log` builds an offline **.local/Flight-log.html** with a scrubber, course map, event picker, key display and charts. It re-simulates each recording from the nest. The default view is **All 140 tasks · recorded keys**. Pick any task by region to see its exact tick and key state. Choose **Miss and return** to see the circuit, or **J** and **D + J** to compare turns. Regenerate old tapes after changing physics or the course.

### How hard is the start?

[The opening experiment](../tools/playability.ts) runs the first 52 seconds without rendering. Across seeds 0–99, none of four Space-only patterns cleared the first task. Holding Space crashed between 3.66 and 4.12 s on every seed. A single 150 ms stroke, two strokes per second and a late burst after a long glide all missed the required bank. Repeating the same coordinated lesson cleared the kites on 99 seeds, the balloons on 41 and the towers on 28. One got the fry and through the net.

On seed 73, varying each start after launch by up to 50 ms and each hold by up to 25 ms gave 100 kite successes, 65 balloons, 50 towers and 17 cats in 100 trials. One variation got the fry and escaped through the net. The two keys of a chord moved together. These scripted flights measure sensitivity to uncorrected timing errors. They cannot estimate a human's odds when steering by eye. The first theft is deliberately demanding.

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
npm run browser -- loop-kite
npm run browser -- loop-cat
npm run browser -- loop-drone
npm run browser -- circuit
npm run browser -- return
npm run browser -- retry-crash
npm run browser -- final-crash
npm run browser -- endurance recorded capture
npm run check:standalone -- full handling
npm run check:demo -- full
npm run watch -- recorded
```

- `smoke` checks cold launch, decoding, sound unlock, keyboard input, visibility, resize, bindings, mute, volume, restart and a crash. `handling` checks the controls, stalls, recovery, missed bank and weather changes. It also presses and releases the lesson keys through the browser keyboard interface at 1280 × 720 and checks the prompts through trick six. It then flies 104 consecutive 250 ms strokes and 104 consecutive 167 ms strokes, checking the height, wing motion, audio onsets and retained balance.
- `recorded`, `circuit` and the crash tests use accelerated display timestamps. Every physics tick runs and every key change goes through the browser event path. They compare the flight against the tape, check MIME types and case, and save inspection frames under `.local/captures/`.
- `live` plays the 52 s lesson on the browser clock. Add `climb` to play the 25 s exercise instead. `endurance recorded capture` takes about 24 minutes, measures requestAnimationFrame intervals, tracks the post-compressor signal and records the game's Web Audio output in `.local/recorded-mix.webm`. Omit `capture` to measure without saving audio. No microphone or system output is recorded.
- `check:standalone` opens a renamed copy of the game in an empty temporary directory with the browser offline. `check:demo` tests the actual lesson buttons, displayed keys, pausing and practice. `full` includes the entire route. Both checks accelerate display timestamps for the long flight.
- `watch` opens a dedicated visible Chrome window and plays the chosen tape in real time. Keep it focused. Close the window to exit. For pause and resume during a replay use **Seagull Demo.html**.

### Optional highlights

The commands below generate **.local/Seagull-highlights.mp4** with all 12 regions and all 17 types of trick. It shows 22 real-time excerpts of the same seed 73 flight with the keys, elapsed time and completed task count visible. The cat starts at 0:13, the drone at 0:22, the hotel at 1:01, the lighthouse at 1:19 and the unbroken final approach at 1:26. The complete recording is in **Seagull Demo.html**.

To make the 1 min 45 s video locally, put FFmpeg and FFprobe on the command path, install Chrome and run the commands below. The browser test captures the game's sound mix at normal speed. The video tool runs the same 169,567 ticks and selects frames between cuts. It aligns sound using the observed audio clock at each task and writes chapter markers. Video, logs and audio captures stay outside the public build.

```sh
npm run build
npm run standalone
npm run replay -- recorded
npm run browser -- endurance recorded capture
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

### Wind and feather update

The [wind cue tests](../tests/feathers.test.ts) run with `npm test`. To inspect the motion on seed 73, run `npm run browser -- handling` for the bank and stall recovery, then `npm run replay -- recorded` and `npm run browser -- recorded` for the hotel and bridge. Both Chrome and Playwright WebKit finished the accelerated replay at tick 169,567 with both fries, all 140 tasks and 17,407.96 m flown. All seven offline demos passed in both engines.

On the M1 Pro MacBook Pro, Chrome 159.0.8154.113 at 1920 × 1080 averaged 60.00 FPS in two 12-second samples near the hotels and the bridge. Each test ran the recorded keys from the nest, then restored native browser timing at tick 52,200 or 58,080. Each sample contained 721 requestAnimationFrame intervals, with a 16.7 ms 95th percentile and a 16.8 ms maximum.

The Chrome cold launch transferred 2,581,865 bytes including response overhead, with 2,574,665 bytes of encoded bodies. The 26 files in `dist/` total 5,790,597 bytes. The separate offline game is 6,039,173 bytes and the demo is 6,165,226 bytes.

### Original release measurements

The MacBook Pro (MacBookPro18,3) uses an Apple M1 Pro running macOS 27.2.1. Chrome 159.0.8154.113 reported ANGLE Metal. Playwright WebKit 27.2 reported Apple GPU. Each browser used a fresh profile at 1920 × 1080 and device scale 1. These figures measure intervals between requestAnimationFrame callbacks on the browser clock during seed 73 replays.

| Flight | Frame intervals | Mean FPS | p95 | Longest | Over 25 ms | Audio peak |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Chrome, complete 140-task flight | 84,779 | 60.00 | 16.7 ms | 16.8 ms | 0 | 0.729 |
| Chrome, climb exercise | 1,492 | 60.00 | 16.8 ms | 16.8 ms | 0 | 0.506 |
| Chrome, first 52 seconds | 3,113 | 60.00 | 16.7 ms | 16.8 ms | 0 | 0.634 |
| Playwright WebKit, first 52 seconds | 3,120 | 60.00 | 17 ms | 27 ms | 1 | 0.651 |

The single 27 ms WebKit frame occurred at launch, on tick five. The earlier hitch on first clearing the kites has stayed out of both runs since the success checkmark moved to CSS.

Chrome completed the 17,407.96 m flight in 23:33.06 of simulated time, averaging 12.32 m/s along the actual path. The browser finished at exactly the same tick, distance and three position coordinates as the input-only replay. The first rendered frame reporting each task fell within one physics tick of its recorded completion.

The audio meter sampled the post-compressor signal each frame and found no clipped samples. The 25 s exercise triggered 50 downstroke sounds and 50 recoveries. The opening lesson triggered 26 of each. The drone reached maximum gain at the net. In the full run the surf faded to zero offshore, and 1,053 strokes and both grabs triggered their sounds. FFmpeg measured the recorded mix at −23.4 LUFS integrated and −2.7 dBTP true peak.

The full Chrome run first drew the nest at 230 ms on the local server. The smoke test timed six restarts from the key press to the second animation callback, giving 28–32 ms in Chrome and 24–33 ms in Playwright WebKit. After the gull missed the first fry, circled back, grabbed it and hit the sand, **R** drew the nest in 18 ms. Restarting after hitting the restaurant deck with both fries took 55 ms. The local checks write their input replay and performance report to `.local/recorded.json` and `.local/endurance-recorded-result.json`.

The cold local Pages request in Chrome transferred 2,579,791 bytes including response overhead, with 2,572,591 bytes of encoded bodies. The static directory contains 26 files totalling 5,785,641 bytes including 743,824 bytes of sound and both dependency licenses. The separate offline game is 6,034,175 bytes. The demo is 6,160,228 bytes. Neither HTML export is included in the Pages directory. All 26 decoded responses on port 4173 matched the files in `dist/` byte for byte. Five negative path checks returned 404.

These are scripted checks and measured frame intervals on this hardware. Actual Safari and a human finish remain unverified. Frame rate, browser permission prompts and keyboard rollover can vary.

## Assets and credits

All bird meshes, shorelines, scenery, people, boats, procedural textures, shaders and the gull mark were built for this project. Three.js is distributed under the [MIT license](../public/licenses/three.txt) and Rapier under [Apache 2.0](../public/licenses/rapier.txt). UI type uses local system fonts.

The [README artwork](images) uses the same 3D models and [seed 73 recording](../tests/seed73.keys.json). The cover uses a separate camera just after the first theft at tick 4,464. The three chase views show the pier at tick 13,301, the bridge at 57,752 and the restaurant at 168,368 with the interface hidden. These images stay out of the game build.

The Sound plugin generated 18 original effects and ambience recordings for Seagull. The five crossfaded loops are surf, breeze, fast air, stall flutter and drone rotors. The 13 one-shots cover the wing stroke, feather recovery, gull cry, fry snatch, sand impact, umbrella bounce, splash, bell, cat, balloon pop, camera shutter, splat and rubber duck. [Web Audio](../src/audio.ts) mixes these from the actual stroke phases, effort, airspeed, flow separation, shore distance, drone proximity, trick outcomes and collision type. The optimized MP3s are bundled in [public/sound](../public/sound). The optional [packing recipe](../tools/pack-audio.mjs) uses FFmpeg and private WAV masters, which are unnecessary for building and playing. There is no music or narration.

## Owner-only Pages release

The [Deploy Seagull workflow](../.github/workflows/deploy.yml) runs only on manual request. Pushing a commit or tag leaves the site unchanged. To publish the version on `main` in `Lyutenant/SEAGULL`, choose **Settings → Pages → Build and deployment → Source → GitHub Actions**. Then choose **Actions → Deploy Seagull → Run workflow**, select `main` and run it. After a successful deployment the expected address is [lyutenant.github.io/SEAGULL/](https://lyutenant.github.io/SEAGULL/).

The build job installs from the lockfile, type-checks, tests, builds and audits before uploading only `dist/`. The dependent deployment job uses the `github-pages` environment and the workflow token. See GitHub’s [custom Pages workflow guide](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages). Local testing makes no changes to repository settings.

---

[Seagull](../README.md) · [Flight guide](flight-guide.md) · [Flight model](flight-model.md)
