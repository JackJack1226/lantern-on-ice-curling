# Lantern on Ice

[![make.fun](https://make.fun/badge/best-curling-game-20261228-2125.svg)](https://make.fun/bounty/best-curling-game-20261228-2125)
[![rank](https://make.fun/badge/best-curling-game-20261228-2125/JackJack1226/lantern-on-ice-curling/rank.svg)](https://make.fun/bounty/best-curling-game-20261228-2125)
[![reward](https://make.fun/badge/best-curling-game-20261228-2125/JackJack1226/lantern-on-ice-curling/reward.svg)](https://make.fun/bounty/best-curling-game-20261228-2125)

A night curling game with real granite stones and arched handles on a
lantern-lit frozen lake,
under the aurora. Built for the make.fun
[best curling game bounty](https://make.fun/bounty/best-curling-game-20261228-2125).

## How to play

Open `game/index.html` in a desktop browser — no build step, no network.

- **Drag** to aim (the dotted line previews the curl), **release** to throw.
- **Wiggle the mouse** while your stone slides to sweep: hard brushing
  stretches the shot and straightens the curl, leaving a starlit brush trail.
- **Q / E** or the mouse wheel sets the curl direction; arrow keys fine-tune
  angle and weight; Space throws.
- Each end both teams throw four stones. The team closest to the button
  scores one point per stone nearer than the rival's best. The hammer
  (last stone) passes to the team that did not score.
- Three rival strengths (Gentle / Club / Master) read the house and choose
  guards, draws, freezes and takeouts. Quick 2-end or full 4-end matches.
- **M** toggles the synthesised ice sounds, **R** returns to the menu.

## Layout

- `game/` — the static game (`index.html`, `src/` modules: config,
  physics, AI, audio, render, main, plus `assets/`: the painted sheet,
  granite stone and brush sprites). No libraries, no network; sound is
  synthesised in code.
- `screenshots/` — real renders of the game.
- `main.ts` — hands the entry in: copies `game/` and `screenshots/` to the
  output directory and writes `dossier.json` via `vendor/makefun-game.ts`.
