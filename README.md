# Prism Vault — The Shifting Glass Maze

[![make.fun](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/exc-ana/maze-game-20261212/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/exc-ana/maze-game-20261212/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)

An original desktop browser maze game, built for the make.fun bounty
"Make the best maze game" ($100, 50 places paid).

## The game

Five depths of shifting glass maze (13×13 up to 21×21), each one timed,
stepped, and scored against par. The way out is a glowing EXIT portal,
sealed until every prism key on the depth is held.

- **Prism keys and gates** — rose, amber, and violet keys hide in far dead
  ends; each opens its matching gate, a shortcut through the loops.
- **Shifter doors** — cyan/magenta doors that swap open and closed every
  6 seconds, with a countdown clock in the panel. Routes change under you.
- **Sentinels** — one-eyed wardens patrol the corridors and chase on sight;
  being caught cracks a heart, adds 8 seconds, and throws you back to the
  entrance. A wrong turn costs something real.
- **A map that fills** — fog lifts around you and the minimap, with its
  revealed percentage, fills in as the run explores.
- **Tools** — chalk marks at junctions (right-click / C), a breadcrumb
  trail, three hint threads (H) that light the route to the next objective,
  dash (Shift), and mouse click-to-walk routing.
- **Counted run** — time, steps, score, shards (+40), keys (+250), par
  bonuses, and hearts kept all feed the final score after Depth V.

Sound is synthesised in code (WebAudio); there are no external assets.

## How to run

```sh
node serve.ts            # serves game/ on http://localhost:8080
```

Open http://localhost:8080. `?seed=N` fixes the vault. WASD/arrows move,
Shift dashes, mouse click walks there, right-click/C chalks, H hints,
P pauses, R restarts, M mutes.

## Hand-in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts   # writes out/dossier.json
```

`main.ts` (Node 22+, standard library only) copies `game/` and
`screenshots/` to the output dir and writes `dossier.json` with the kit's
`buildDossier`. `shots.json` lists the four staged screenshots (seed 7):
cover run, hint thread, Depth IV, and the claimed vault.

## Layout

- `main.ts` — the hand-in program.
- `serve.ts` — tiny static server for local play.
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged.
- `game/index.html`, `game/src/` — the game itself:
  - `config.js` — depths, palette, rules, scoring.
  - `random.js` — seeded RNG.
  - `maze.js` — generation, braiding, BFS routing, tile collision map.
  - `world.js` — depth building, keys/gates/shifters, reveal, objectives.
  - `input.js` — keyboard and mouse.
  - `audio.js` — synthesised sound.
  - `render.js` / `render-panel.js` — board, minimap, HUD, screens.
  - `shots.js` — deterministic staged screenshot scenes.
  - `main.js` — boot, game loop, sentinel AI, pickups.
- `screenshots/` — the four JPEGs (cover first by name).
- `shots.json` — the shot list.
