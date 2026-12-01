[![Make the best survival game](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)
[![Rank](https://make.fun/badge/best-survival-game-20261130-2200/ukyo9k/best-survival-game/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)
[![Reward](https://make.fun/badge/best-survival-game-20261130-2200/ukyo9k/best-survival-game/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)

# Emberfall Vale — a tiny survival game

A complete 2D survival game built for the
[Make the best survival game](https://make.fun/bounty/best-survival-game-20261130-2200)
bounty on make.fun. You are a lone survivor in a small valley. Gather by
day, keep a fire burning, and live to see the dawn of Day 4 — because the
wolves come out at night.

## How to play

Serve `game/` from any static server (`node serve.ts`, then open
http://localhost:8080) and play in a desktop browser. No network, no build
step, no assets to download: every sound is synthesized live with WebAudio.

- **WASD / Arrows** — walk
- **E or hold click** — chop trees, crack rocks, pick berries
- **Click / Space** — swing your axe (or spear)
- **1–6** — craft (or click the craft panel): campfire, torch, barricade,
  spear, roast berries, cook meat
- **Q** — eat the best food you carry; click a food slot to eat that item
- **P** — pause, **M** — mute

## Surviving the Vale

- **Day** is for gathering: wood from pines and birches, stone from rocks,
  berries from bushes. The forest grows back a little each morning.
- **Dusk** is the warning. Wolves stir as the light turns orange.
- **Night** is the hunt. Wolves circle with glowing eyes and bite hard. A
  **campfire** (5 wood + 3 stone) keeps them outside its light, and a
  **torch** shrinks the dark around you. A **barricade** blocks their path.
- **Hunger** always falls. An empty belly eats your health; the cold far
  from any fire at night does the same. Berries fill you a little, **roast
  berries** and **cooked meat** at a campfire fill you a lot — and raw meat
  is risky eating.
- **Win** by reaching the dawn of Day 4. **Lose** when your health hits
  zero. Slain wolves drop raw meat; spend it wisely.

## What is in this repo

- `game/` — the game itself, plain static files: `index.html`,
  `style.css`, and `src/` split by job (`config`, `world`, `input`,
  `entities`, `crafting`, `audio`, `render`, `shots`, `main`)
- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to
  `/output` and writes `dossier.json` with the vendored make.fun library
- `screenshots/` — four real renders of the game: dusk at the campfire
  (cover), midday gathering, a night wolf attack, and the crafting panel
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged
- `serve.ts` — a tiny local server for play-testing

## Screenshots

The game stages its screenshot scenes with `?shot=<name>`: `day`, `dusk`,
`night`, `craft`, `win` — same game, same code, just a starting condition
(time of day, a built campfire, wolves in frame).
