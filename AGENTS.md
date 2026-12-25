# Seagull

Seagull is an original, single-player 3D browser game about learning to fly one spectacularly unqualified gull. A beginner should be able to crash within seconds and know which wing betrayed them. An expert should be able to soar along a hotel facade, dive for a French fry in a moving hand and climb away in one continuous shot.

The player moves the bird's body. Aerodynamic forces determine the flight path. Preserve the contrast between a beautiful, convincing coast and an absurdly difficult theft. The comedy comes from the consequences of player input.

## Working in this repository

- This is an existing Git project. Check the repository root, status, existing files, instructions, scripts and lockfile before editing. Work in place. Preserve unrelated, uncommitted and staged changes. Never reinitialize, reset, clean or rewrite the repository. Leave changes unstaged and uncommitted unless the user asks otherwise. Do not push, publish or deploy without permission.
- Prefer TypeScript with strict checking, Vite, Three.js, Rapier 3D for rigid bodies and contacts, and a custom aerodynamic model. Respect a compatible existing setup. Use the existing package manager or npm with a lockfile for a new setup. Keep tools project-local. The game must run from a static production build with local assets, no account, API key, backend or live generation service.
- Prefer Node and TypeScript for tooling. **Never use the system or default Python**, including for one-off scripts, servers and environment creation. If Python is necessary, use a repository-root `.venv` backed by a verified non-system interpreter. With uv available, create it with `uv venv --managed-python --python 3.12 .venv` if absent. Verify an existing environment's base interpreter before use. Run Python explicitly as `.venv/bin/python` on macOS or Linux, or `.venv\Scripts\python.exe` on Windows. Target that environment for installs and record dependencies. If no compliant interpreter is available, continue with Node. Keep Blender optional and avoid Python-based asset workflows that bypass this rule.
- Ignore dependencies, local environments, build output, caches, captures and large intermediate renders. Keep the lockfile, source, reproducible asset recipes and optimized game assets. Use original or appropriately licensed art and record provenance and required attribution. Limit disk use by reusing assets and removing your own superseded temporary files.

## Flight controls

Use physical key positions by default. Support rebinding for keyboard rollover limitations. Treat key states as continuous inputs sampled at physics ticks. Ignore OS key repeat. Prevent browser scrolling during play. Clear held inputs and pause on focus loss or a hidden tab. Resume explicitly without advancing the simulation through the interruption.

| Keys | Movement | Behavior |
| --- | --- | --- |
| F / J | Left / right wing stroke | Hold to drive that wing down at a finite rate. At the lower limit it stays there. Release to recover upward with partial folding, then extend into the glide pose. A short press produces a partial stroke. |
| D / K | Left / right wing incidence | Hold to increase that wing's incidence progressively. Release to relax toward its baseline. Allow independent twist throughout the stroke and glide. |
| S / L | Tail trim | S moves tail incidence toward a nose-up tendency and L toward nose-down. Integrate while held, clamp to anatomical limits and retain the angle on release. Simultaneous presses cancel. |
| Space | Tail fan | Hold to spread the tail, release to narrow it. Animate both transitions. Spread changes area, drag and control authority while preserving trim. |

Those are the seven flight keys. Reserve separate controls for restart, pause, mute and optional diagnostics. No direct pitch, roll, yaw, throttle, turn, flap-repeat, aim assist or automatic leveling. The actual pitch response depends on local airflow. Make tail angle visible from behind, even at small deflections.

## What the simulation must do

- Use one authoritative simulation, independent of rendering, with SI units, documented axes and a fixed step targeting 120 Hz. Interpolate for rendering. Bound catch-up after long frames. Keep time, input, weather and objectives reproducible without the DOM. One system owns rigid-body integration.
- Model the body, tail and at least inner, middle and outer sections on each wing. Compute local surface velocity through air as body velocity plus angular velocity crossed with the section's offset, plus motion of the jointed section relative to the body, minus wind sampled at that point. Keep vectors in a common frame. Calculate effective angle of attack from the local flow and chord. Incidence is the player input.
- Use local dynamic pressure, area and continuous lift and drag curves with stall and post-stall behavior. Apply forces at their centers of pressure. Include body drag, gravity and plausible damping. Handle zero flow, reverse flow and high-speed dives without numerical explosions. Avoid double-counting moments. A keypress never injects a fixed upward impulse.
- Make wing shape, twist, feather compliance and recovery folding produce useful thrust and lift on a coordinated cycle. Mistiming should cause inefficient strokes, banking and sometimes asymmetric stalls. Allow banked turns, dives, pull-outs and recoveries using the same controls. An extended, properly trimmed bird should settle into a shallow descending glide in calm air. Stability varies with configuration.
- Model muscular fatigue from actual effort. Frantic strokes lose effectiveness gradually. Efficient strokes cost less and gliding restores capacity. Preserve useful control when tired. No abrupt exhaustion cutoff. Tune for human hands over a long run.
- Keep tunable constants in a discoverable location. Log assumptions and measured behavior. This is a physically informed game with deliberate simplifications. Preserve the mechanical causes of success and failure when tuning it.

## Weather and route planning

- Sample one spatially coherent, time-varying 3D wind field at each surface. Combine coastal wind, terrain and building deflection, windward lift, lee sink, drifting thermals, gust fronts and local turbulence. Share the field with flags, palms, spray, smoke, water texture, loose feathers and soaring NPC gulls. A gust can reach one wing first. Never apply random roll impulses or fake gusts with camera shake.
- Choose a weather seed per session and display it in the results or diagnostics. Restart with the same seed, simulation clock at zero and reset moving targets. Offer a deliberate new-weather action. Separate weather randomness from cosmetic randomness. Identical inputs at identical ticks in the same build should reproduce a run within measured tolerance.
- Make lift useful enough to change routes. Design a hotel or cliff where flying close earns stronger lift and less room for error. Give a wider, slower approach. Show dangerous conditions before commitment. Bound variability so required objectives remain feasible. Compare sustained height, stroke effort and fatigue with and without rising air.

## One course, one life

One continuous coastal journey. Aim for 15–25 km of flown route, a typical cruise of 10–15 m/s and roughly 20–35 minutes for a practiced player. Treat these as tuning targets. Measure actual distances and times. Avoid empty stretches added to hit a number.

| Order | Place | What the player learns or risks |
| --- | --- | --- |
| 1–3 | Cliff nest, open beach, lifeguard towers | Launch from a safe perch, establish a glide, coordinate a bank and level out between towers. |
| 4–6 | Busy beach, amusement pier, marina | Steal a fry from a walking beachgoer, clear the pier structure, weave between masts and moving boats. |
| 7–9 | Seafront hotels, suspension bridge, sea cliffs | Exploit building lift, cross a windy span, then ridge-soar to recover strength. |
| 10–12 | Mountain valley, offshore lighthouse, seaside restaurant | Escape lee sink, plan the open-water crossing and execute a final theft with a clean flyaway. |

- Require ordered objectives. Give each an unmistakable landmark, approach cue and success response. Let players choose their line between objectives. Missing a target leaves it active so they can go around. No checkpoint, skip, mid-course respawn or level loading screen.
- Use a swept beak test against the moving food, distinct from the person and scenery. Automate the grab. Make the carton, hand motion, reach and escape corridor legible from the chase camera. Passing nearby or hitting the person cannot grant success. Require survival through the final exit.
- A crash ends the entire run, even after the last grab. Resolve fast impacts reliably and distinguish a fatal collision from a harmless feather brush. A perched spawn must be safe. Show a brief, skippable physical aftermath, time, distance, last objective, fries and cause of failure. One restart input returns to a ready nest in under one second on a warm build. No reload or forced replay. Clear all run state, camera lag and residual audio.

## Presentation

- Frame the first playable shot from just above and behind the tail. Keep wingtips, fan angle, horizon and intended path readable. Start around 2–3 wingspans back with a 65–75 degree field of view. Follow only a fraction of roll, damp rapid motion and avoid camera clipping. Test steep dives and low passes where the gull could hide the target.
- Use a detailed, recognizable gull with articulated shoulders, elbows, wrists, layered black-tipped primaries, a fanning tail, dangling feet and an unnervingly steady head. Drive the rig from the same poses used for forces and collisions. Optional Blender-to-GLB art or procedural meshes are both fine. Inspect the silhouette in motion.
- Aim for sunlit coastal realism with stylized shapes, translucent shallows, breaking surf, wet sand, contact shadows, atmospheric distance, animated people and moving boats. Give regions distinct colors, silhouettes and sightlines. Stream nearby detail, instance repeated props and control precision over long distances. Keep scenery and collisions in sync.
- Start in the world. Use restrained typography, brief contextual key hints and minimal objective cues. Reserve instruments, force vectors, airflow particles, surface angles, fatigue, seed and frame timings for a toggleable developer view. Make danger readable with sound muted.

## Original sound effects

Use the Sound plugin in Codex to generate separate original effects and ambience during development. Check access early. Prioritize a clean single wing downstroke, light feather recovery, stall flutter, low and fast air rush, shoreline surf, a dry gull squawk, a fry snatch, sand impact, umbrella bounce and water splash. Generate short dry one-shots and seamless ambience separately. Leave out music and narration.

Audition the clips where supported. Package optimized local playback files. Keep raw takes and private generation metadata out of the shipped build. Use Web Audio for playback and mixing. Trigger wing sounds from actual stroke phase and effort, wind from airspeed, buffet from local flow separation and surf from distance to shore. Vary repeated takes, prevent clipping and avoid double-triggering on held keys. Unlock audio after a gesture, support mute and volume, and clean up on pause and restart.

If Sound is unavailable, continue the playable build with silent, safe audio hooks and a cue manifest. Report missing clips and the need to enable Sound. Do not synthesize substitute effects in code or fetch unrelated recordings.

## GitHub Pages and public files

- Develop and test locally on the MacBook Pro. The existing public repository is `Lyutenant/SEAGULL`. Preserve the configured SSH remote `origin`, branch and credentials. A new checkout may have no commits yet. Keep working locally without requiring a push or access to GitHub.
- Keep private logs, credentials, local environment files, raw sound takes and large source renders out of Git and the published site. Keep `.venv/`, `node_modules/`, `dist/` and machine-specific files ignored. Include all optimized runtime assets or deterministic build inputs needed by a fresh checkout.
- Support local development at `/` and a Pages production build at `/SEAGULL/` with exact capitalization. Set Vite’s `base` for that build. Prefer imported asset URLs and use `import.meta.env.BASE_URL` for paths assembled at runtime. Check models, external textures, audio, deferred chunks, workers and Rapier WASM. Avoid hardcoded domain-root asset paths.
- Prepare `.github/workflows/deploy.yml` named `Deploy Seagull` with `workflow_dispatch` as its only trigger. Use the project lockfile for a clean install, type-check, run tests, build and upload only `dist/`. Use official GitHub Pages actions with a separate deployment job that depends on the successful build, the `github-pages` environment and the minimum permissions needed. Use the workflow token. Never copy local SSH keys or tokens into the project.
- Test locally by serving the actual production files under `/SEAGULL/` with no root fallback. Verify cold launch, a flight, a restart and later asset loads in a browser. Check for 404s, wrong MIME types and filename case mismatches. Report the initial transfer and total build size separately. Aim for 20–50 MB total where practical. Prioritize a fast first flight and preload nearby detail before it becomes visible. Loading speed must never change collisions or the weather sequence.
- Document how the owner can later put the workflow on `main`, select GitHub Actions in Settings → Pages and launch Actions → Deploy Seagull → Run workflow. Include the expected URL `https://lyutenant.github.io/SEAGULL/`. Preparing or testing these files locally does not authorize repository settings changes, a push or a live deployment.

## Evidence of quality

- Keep reproducible commands for local play, type checking, tests, production build and preview in the README. Include controls, how to launch, trim and recover, the weather seed, diagnostics, known limitations and asset credits.
- Exercise actual inputs through the public control path. Test symmetric and asymmetric strokes, trim retention, fan independence, glide sink, stalls and recovery, fatigue, ridge lift, restart determinism and frame-rate independence. Verify a miss, successful grab, post-grab crash, final escape and restart. Test several weather seeds.
- Keep a small input replay or test pilot outside normal gameplay. It may issue only legal timed key changes when demonstrating flight. A developer spawn can speed up local iteration. Never count a teleport, forced pose, disabled collider, altered force or skipped objective as a completed run.
- Play the production build in a real browser. Inspect moving footage or frames of launch, glide, theft, crash and late-course flight. Check console errors, assets, audio, focus loss, resize, repeated resets and performance. Target 60 rendered FPS at 1080p on the development MacBook Pro. Check Chromium and Safari or WebKit where available. Distinguish actual Safari from a WebKit test runner. State the actual device, browser, resolution and measurement method. Separate measured results from targets and scripted runs from human play.
