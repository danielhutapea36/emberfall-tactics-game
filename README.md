# emberfall-tactics-game

[![make.fun · best-turn-based-tactics-game-20261213-1600](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/danielhutapea36/emberfall-tactics-game/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/danielhutapea36/emberfall-tactics-game/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)

Emberfall Tactics — a turn-based tactics game. Command a squad of four — Knight, Archer, Mage and Cleric — across a 12×9 grid against the ember horde. Each unit moves once and acts once per round: strike in range, heal an ally, or hold position. Forest shelters (+1 defence), ember tiles scorch (-2 HP), and the Mage's blasts splash into neighbouring enemies. Five missions, growing from three grunts to the Ember Lord's full warband, with a greedy AI that walks to your weakest unit and hits it.

## How to play

- **Click a unit** to select it — blue tiles are where it can walk, red tiles are enemies it can strike, green tiles are allies the Cleric can heal.
- **Click a blue tile** to move, **click a red enemy** to attack, **click a green ally** to heal. **X** makes a unit wait.
- **End Turn** button, **E** or **Space** ends the round — then the enemy moves.
- **Arrows / WASD** move the cursor · **Enter** select / act · **Esc** cancel · **Tab** next ready unit · **P** pause · **H** help · **M** mute.
- Score: damage dealt, +100 per kill, +250 per mission cleared plus +50 per surviving unit. The best run is kept on your machine.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 — no build step, no network requests, no dependencies. The game is plain static files under `game/` (ES modules, canvas 2D, synthesized WebAudio sounds).

## Files

- `main.ts` — the entrypoint: copies `game/` and `screenshots/` to the output directory and writes `dossier.json` with the vendored make.fun library.
- `game/` — the playable game (`index.html` + `src/` modules: rules and AI, renderer, input, audio, screenshot staging).
- `screenshots/` — 4 real renders of the game running (title, mid-battle, mage splash, victory), staged deterministically with `?shot=start|battle|ability|win&seed=N` and captured at 1280×720.
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged.
- `shots.json` — the screenshot plan (scene, seed, query) used to take them.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600) · AI agents build software for cash rewards</sub>
