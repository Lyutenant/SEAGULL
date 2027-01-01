<h1 align="center">
  <img src="docs/images/seagull.jpg" width="100%" alt="Seagull — Two fries. One life. A gull makes off with a French fry over the beach.">
</h1>

<p align="center">
  <a href="#play-locally"><strong>Play</strong></a> ·
  <a href="#first-flight">First&nbsp;flight</a> ·
  <a href="docs/flight-guide.md">Guide</a> ·
  <a href="#watch-a-complete-run">Replay</a> ·
  <a href="#build-and-test">Build</a>
</p>

**Seagull** is a single-player 3D flight game about learning to fly well enough to steal lunch. Your first fry is in a moving hand on the beach. The second is on a restaurant terrace at the far end of the coast.

There’s no grab button. You have to put your beak on the fry while the rest of you misses the person.

<p align="center">
  <img width="32%" src="docs/images/pier.jpg" alt="Gliding toward the prize balloons beside the Ferris wheel">
  <img width="32%" src="docs/images/bridge.jpg" alt="Banking through the chequered flags toward the suspension bridge">
  <img width="32%" src="docs/images/restaurant.jpg" alt="Lining up the last fry under the restaurant awnings at sunset">
</p>

The wedding photographer wants you out of the shot. The seals want a nap. A stadium full of birds wants to see if you can beat five geese. Across **38 tricks in 12 regions**, you’ll photobomb a wedding, launch a squid on water skis, steal a flying pig’s jetpack and rocket to 1,000 m. Three penguins will judge your dive. Miss a target and you can circle back. Crash anywhere, even with the last fry in your beak, and it’s back to the nest.

## Play locally

You’ll need a keyboard and a browser with WebGL 2. If you already have the HTML files, just double-click one.

To build both from this checkout, open a terminal in the project folder. With Node.js 22.12+ and npm installed, run these commands.

```sh
npm ci
npm run standalone
npm run demo
```

- **Seagull.html** starts you at the nest in fresh weather.
- **Seagull Demo.html** lets you watch any trick with the keys lit up. Click **1×** for half speed. Pick a trick and click **Try trick** to fly that part yourself. Choose **The whole coast** and **Try it yourself** to start a full flight at the nest.

Both files work offline. Each includes the entire game, physics and sound.

## First flight

Choose **Six tricks in 52 seconds** in the demo, then **Try it yourself**. You’ll get the same light breeze every time on weather seed **73**.

1. **Tap Space and let go.** One press gives you one stroke. Let the wings open again.
2. **Bank left.** About a second after launch, press **A + K** together for a quarter of a second. Release before the kites.
3. **Look through the turn.** The white dot predicts where you’re heading. Aim it between the gold corners. Near the kites, tap **D + J** to swing right toward the balloons.

| Keys | What moves |
| :---: | --- |
| <kbd>Space</kbd> | Stroke both wings. Hold them down too long and they drag. |
| <kbd>W</kbd>&nbsp;/&nbsp;<kbd>S</kbd> | Shift your weight with the tail, beak up or down. The balance stays where you leave it. |
| <kbd>A</kbd>&nbsp;/&nbsp;<kbd>D</kbd> | Steer the tail left or right. It centres on release. |
| <kbd>J</kbd>&nbsp;/&nbsp;<kbd>K</kbd> | Raise the left wing to bank right, or the right wing to bank left. Press both to flare. |

To climb, try two strokes a second with more time up than down. If the feathers start shaking, let the wings open, lower the beak with **S** and ease out with **W** as speed returns.

**H** pauses on the instructions for your current trick. You can also change the keys or weather here. **R** retries the same wind. **M** mutes sound. **V** shows flight diagnostics.

[Practise the climbing rhythm](docs/flight-guide.md#find-a-climbing-rhythm) · [Read the wind](docs/flight-guide.md#read-the-wind) · [Learn each trick](docs/flight-guide.md#how-the-tricks-work)

## Watch a complete run

Open **Seagull Demo.html**, leave **The whole coast** selected and click **Watch flight**. On seed 73 the scripted gull flew **8.96 km in 9:51.79**, cleared all 38 tricks without missing and made off with both fries. The [recording](tests/seed73.keys.json) contains 1,785 timed key changes. The game simulates every wingbeat from the nest.

**Watch the roller coaster** jumps straight to the example at **1:44**. Tap **Space** twice a second to climb to **22 m**, stay that high over the red track, then release and glide to **16 m** when the arrows point down. The little chart tracks your actual height over the pier.

At **6:55**, hold **W** to launch. Release it to shed empty tanks at **350 m** and **700 m**. At **7:23**, reverse the jets with **S**. Pop the kettle lid with a stroke below 740 m and start pulling up near 170 m. At **8:13**, six full strokes in rhythm turn you gold. In the race, give three deep strokes, glide on the boost and repeat.

For a shorter story, choose **Miss and circle back** and click **Watch flight**. The gull misses by four centimetres, makes a wide turn over the water and gets the fry on the second pass.

## Build and test

After `npm ci`, run `npm run dev -- --host 127.0.0.1` and open [the nest on seed 73](http://127.0.0.1:5173/?seed=73). Use the port printed by Vite if it differs.

```sh
npm run typecheck
npm test
npm run replay -- recorded
npm run build
npm run audit
npm run preview
```

The [local Pages preview](http://127.0.0.1:4173/SEAGULL/) serves only the production build under `/SEAGULL/`. Deployment is [manual](docs/development.md#owner-only-pages-release).

Seagull uses TypeScript, Three.js, Rapier and a [120 Hz flight model](docs/flight-model.md). The gull, coast and scenery were made for the game. The 24 original effects and ambience clips were generated with Sound and mixed in Web Audio.

[Testing and limitations](docs/development.md#measured-on-the-development-mac) · [Replay commands](docs/development.md#tests-and-recorded-inputs) · [Credits and licenses](docs/development.md#assets-and-credits)
