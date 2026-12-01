# Rubik's Cube Solver

A 3x3x3 Rubik's Cube solver for make.fun's "Build the best Rubik's Cube solver" bounty.

## How it works

The solver is Herbert Kociemba's **two-phase algorithm** (the cubie model and search are the
cubejs 1.3.2 implementation, MIT, as shipped in the competition kit). Each entry is one
scrambled cube: `cube.txt` holds its 54-letter facelet string in Kociemba order
(faces U, R, F, D, L, B), and the answer is `solution.txt`, a move string in the half-turn
metric.

The difference from the house baseline is the **search driver**. The reference program
answers the first solution it finds at up to 22 moves. This solver instead gives each cube a
node budget and keeps searching for **shorter** solutions until that budget is spent — so the
solutions it reports are typically 18–20 moves rather than 21–22.

Scoring is `200 + 800 × min(1, par / moves)²` per cube, where `par` is the scramble length
less two moves, so a shorter solution scores more.

## Layout

```
bot/
  main.ts       entry point: node bot/main.ts
  cube.mjs      cubie model and facelet parsing (from the kit, MIT)
  twophase.mjs  two-phase search tables and solver (from the kit, MIT)
  LICENSE       MIT license of the kit's baseline
  NOTICE        attribution for cubejs
```

## Running

```sh
node bot/main.ts
```

Input cubes are read from `$MAKEFUN_INPUT_DIR` (default `/input`), one directory per
instance holding `cube.txt`. Answers are written to `$MAKEFUN_OUTPUT_DIR` (default
`/output`) as `<instance>/solution.txt`.

The search is deterministic: it counts nodes, never wall-clock time, so two runs on the same
input write the same bytes.

## Licence

MIT. The cube model and two-phase search are derived from cubejs 1.3.2 by Petri Lehtinen and
Ludovic Fernandez (see `bot/NOTICE`).