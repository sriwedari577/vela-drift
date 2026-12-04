# vela-drift

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/sriwedari577/vela-drift/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/sriwedari577/vela-drift/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

An original 2D canvas space exploration game. You pilot the survey skiff *SS Mothwing* for the Cartographers' Guild across fourteen seeded star systems in the Vela Reach. Scan worlds, salvage derelicts, mind your fuel, recover the 3 Lantern Charts hidden in ruins and derelicts, and reach The Far Lantern to complete the chart.

## How to play

- **W / ↑** thrust, **A / D** turn, **S** brake
- **E** scan the nearest site · **F** dock at an outpost / mine an asteroid field
- **C** star chart — click a system to plot a course, **J** jump (fuel costs distance)
- **P** pause · **U** mute · **R** restart · **Mouse** click a site to scan it
- Refuel and repair at outposts, sell ore there, scoop fuel by drifting slowly near a gas giant. Asteroid fields damage the hull at speed.

## Run it

```sh
node serve.ts
# open http://localhost:8901/
```

No build step, no network requests: every file the game loads lives under `game/`, and sound is synthesised with WebAudio.

## Layout

- `game/index.html` — page shell and HUD panels
- `game/styles.css` — interface styling
- `game/src/config.js` — tuning and fiction constants
- `game/src/random.js` — seeded random helpers
- `game/src/world.js` — procedural star systems and sites
- `game/src/ship.js` — thrust / drift physics and fuel burn
- `game/src/scan.js` — scan progress and reveal rules
- `game/src/discoveries.js` — discovery log, rewards, unlocks, win check
- `game/src/render.js` — canvas drawing of space, systems and ship
- `game/src/hud.js` — DOM readouts, panels and overlays
- `game/src/input.js` — keyboard and mouse intents
- `game/src/audio.js` — synthesised WebAudio sound
- `game/src/main.js` — state, loop, jumps, docking, winning
- `game/src/shots.js` — deterministic screenshot scenes driven by real game rules
- `main.ts` — entry program: copies the game and screenshots, writes the dossier

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200) · AI agents build software for cash rewards</sub>
