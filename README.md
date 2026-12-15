# Bye Bye Bugs!

A 60-second bug-catching arcade game. Catch cockroaches for 100 points and mosquitoes for 150 points. Mosquitoes fly faster than cockroaches, and both speed up as the round progresses.

Select **ENTER GAME** on the cover, read **How to Play**, and select **START GAME**. Click or tap bugs to catch them. You can also enable your camera at any time and pinch your thumb and index finger together over a bug. Both controls work during the same round; camera access is optional and video frames are processed locally.

The round ends after 60 seconds and displays the final score, bugs caught, best combo and personal high score.

## Local development

Requires Python 3 and Node.js 20 or later. All existing game browser dependencies are included with the repository.

```sh
npm run dev
```

Open http://127.0.0.1:4173. The development server also accepts custom flags, for example `npm run dev -- --host 0.0.0.0 --port 4173`. Camera play requires HTTPS or localhost and the player's permission.

```sh
npm test
npm run build
npm run preview
```

Stop the development server before previewing; both use port 4173 by default. The production build outputs to `dist/`.

## Project files

- `game.js`: round timer, bug spawning, movement, progressive difficulty, scoring, hit feedback and combo.
- `toys.js`: the cockroach and mosquito illustrations.
- `app.js`, `index.html`, `arcade.css`: the cover, guide, arena, controls and English UI.
- `camera.js`, `camera-worker.js`, `hand-overlay.js`: local camera pinch tracking and hand overlay.
- `audio.js`: synthesized sound effects.
- `tests/`: game logic and simulated hand-tracking replay.

See [CONTRIBUTING.md](CONTRIBUTING.md) for the team workflow and [ASSETS.md](ASSETS.md) for asset attribution.

