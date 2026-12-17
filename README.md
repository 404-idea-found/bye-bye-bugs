# Bye Bye Bugs!

Choose **ENTER GAME**, create a save, sign in, or choose **Play as a guest**. Select **Camera** or **Mouse**. The arena holds seven bugs on desktop and six on compact screens. Each level lasts 60 seconds. Reach the displayed target to unlock the next level, or retry the same level. Level 1 starts at 2,000 points. Add 1,000 per level through level 10 (11,000). From the level 10 clear onward, the new target depends on how far you beat the current goal. A margin under 500 adds 50, a margin of 500–1,450 adds 150, and 1,500 or more adds 300. Targets stop at 12,500. Retries keep the same target. Adjust the shared score curve in `difficulty.js`. Each successive level multiplies both bugs’ speed by 1.02. Cockroaches earn 100 points and mosquitoes earn 150.

Combo cheers appear at 5, 10, 15, 25, 35 and 50 catches. Every displayed milestone triggers its voice line, including repeats after a combo break. A new call replaces any unfinished line immediately. If one catch crosses several milestones, only the highest appears and plays.

Each power-up recharges at the start of a level. **Wide Net** catches every bug whose centre is inside the highlighted quarter of the arena on the next click, tap or hand grab. **Freeze** stops movement for five seconds. **Swarm** turns all bugs, including new arrivals, into mosquitoes for ten seconds. Only one power-up can be active at a time, including while aiming the net.

Camera access is optional. Aim with an open hand, close your whole hand to catch a bug, and open it again. You can switch the camera on or off during play. Video stays on your device.

The **BGM ON/OFF** button controls the looping soundtrack independently of sound effects. Music starts on entry, pauses with the game and stops on return to the title. See ASSETS.md for credits.

## Saves and languages

Switch between ENG and CN on the title screen or in the guide without reloading. Use the adjacent controls to toggle music and sound effects or adjust volume and effect intensity. Completed rounds save the best score and highest unlocked level in this browser. A new round starts with a fresh timer. Choose a nickname and a private eight-character code containing both ASCII letters and digits. Codes are case-sensitive. Sign in on another device with the code alone. The top 20 rank by the highest level played to the end, then the highest score on that level. Unlocking the next level does not transfer your previous score to it. Never post your code. Scores are client-reported and intended for casual play.

The standalone static build supports local progress. To enable shared records on a server, bind a D1 database initialized with `cloud/players.sql`. Route GET /api/players to `leaderboard(db)` and POST to `playerRequest(request, db)` from `cloud/players.mjs`. Keep `difficulty.js` and `save-code.js` one directory above that module. Existing databases need the attempts table, rank_level and rank_score columns and their indexes, and the nullable players.target column for adaptive saves. Existing high-level saves without a target start at the gentlest curve. Apply only missing migrations. The public playtest includes these routes. Run the database integration test with Node.js 22.13+.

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
- `app.js`, `index.html`, `arcade.css`: the cover, guide, arena, controls and bilingual UI.
- `camera.js`, `camera-worker.js`, `hand-overlay.js`: local camera pinch tracking and hand overlay.
- `audio.js`: synthesized sound effects.
- `tests/`: game logic and simulated hand-tracking replay.

See [CONTRIBUTING.md](CONTRIBUTING.md) for the team workflow and [ASSETS.md](ASSETS.md) for asset attribution.

