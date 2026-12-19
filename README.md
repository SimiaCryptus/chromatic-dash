# Chromatic Dash

[![CI](https://github.com/Simiacryptus/chromatic-dash/actions/workflows/ci.yml/badge.svg)](https://github.com/Simiacryptus/chromatic-dash/actions/workflows/ci.yml)
[![Play on GitHub Pages](https://img.shields.io/badge/Play-GitHub%20Pages-brightgreen)](https://simiacryptus.github.io/chromatic-dash/)
[![Cognotik Games](https://img.shields.io/badge/Arcade-Cognotik%20Games-blue)](https://games.cognotik.com/games/chromatic-dash/)
[![License: Apache-2.0](https://img.shields.io/badge/License-Apache%202.0-blue.svg)](LICENSE)

> **Tap or hold one button to leap spikes, fly through tight tunnels, and flip gravity across six rhythm-synced obstacle courses where every portal shifts your vehicle, OKLab colors, and procedural music.**

![Chromatic Dash screenshot](demo/series/01-core-rhythm-platforming/screenshots/02-02-cube-jumps.webp)

## Play Online

- **Play this repo (GitHub Pages):** https://simiacryptus.github.io/chromatic-dash/
- **Play in the arcade:** https://games.cognotik.com/games/chromatic-dash/
- **Player guide & game overview:** See [`COGNOTIK.md`](COGNOTIK.md).

## Quick Start (Local Development)

Requires **Node.js 20+** ([download here](https://nodejs.org/)).

```bash
git clone https://github.com/Simiacryptus/chromatic-dash.git
cd chromatic-dash
./setup
./serve
```

Open **http://localhost:8080** in your browser.
_(On Windows PowerShell/CMD, run `npm run setup` and `npm run serve`.)_

## Fork & Make It Yours

This repo is designed to be forked, customized, and self-hosted for free on GitHub Pages:

1. Click **Fork** at the top right of this repository.
2. In your fork, go to **Settings → Pages** and set **Source** to **GitHub Actions**.
3. Push any change to `main` — your live playable version will automatically deploy to `https://<your-username>.github.io/chromatic-dash/`!

### Easy First Tweaks (5-Minute Experiments)

- **Build or remix an obstacle course:** Edit `buildLevel1`–`buildLevel6` in `src/game/levels.js` using the fluent `LevelBuilder` helpers (`.spike()`, `.block()`, `.pad()`, `.orb()`, `.portal()`, `.coin()`).
- **Tune movement & gravity physics:** Adjust `CUBE_GRAVITY`, `CUBE_JUMP_VEL`, `SHIP_THRUST`, or `COYOTE_TIME` in `src/engine/physics.js`.
- **Change running speed tiers:** Edit `BASE_SPEED` and `SPEED_MULTIPLIERS` in `src/game/entities.js`.
- **Remix colors or music:** Edit `theme.themecad.js` and run `npm run solve:theme`, or tweak `audio/soundtrack.tartlet` and validate with `npm run check:audio`.

## Project Map

```text
├── index.html          # Main entry page & HUD shell
├── style.css           # Layout & theme-aware UI styles
├── src/
│   ├── engine/         # Fixed-timestep physics (Cube/Ship/Ball/Wave) & game loop
│   ├── game/           # Entities, 6 hand-crafted levels, Classic adapter & state
│   ├── color/          # OKLab math, Chromatic Graph interpolation & theme sync
│   ├── audio/          # Tartlet adaptive music & procedural Web Audio SFX
│   ├── render/         # Canvas renderer & trail/shatter effects
│   └── main.js         # Entrypoint wiring input, Practice checkpoints & HUD
├── audio/              # Tartlet procedural soundtrack (.tartlet)
├── tests/              # Fast unit tests (*.test.js) & Playwright specs (*.spec.js)
├── e2e/                # Narrated demo recording suite
├── theme.themecad.js   # ThemeCAD color palette definitions
├── COGNOTIK.md         # Player-facing arcade description
├── setup / serve / build / test / check  # Standard lifecycle scripts
└── .github/workflows/  # CI validation & GitHub Pages auto-deploy
```

## Scripts

| Command   | Windows / npm   | What it does                                            |
| :-------- | :-------------- | :------------------------------------------------------ |
| `./setup` | `npm run setup` | Checks Node version and installs dev dependencies       |
| `./serve` | `npm run serve` | Starts local dev server at `http://localhost:8080`      |
| `./test`  | `npm test`      | Runs fast unit tests (`./test --coverage` for coverage) |
| `./build` | `npm run build` | Builds standalone static bundle in `dist/`              |
| `./check` | `npm run check` | Runs format, lint, theme/audio checks, tests, and build |

## Contributing & License

Ideas, bug reports, custom courses, and pull requests are all welcome! See [`CONTRIBUTING.md`](CONTRIBUTING.md) for a beginner-friendly walkthrough.

Licensed under the [Apache License 2.0](LICENSE).
