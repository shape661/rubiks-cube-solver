// Rubik's Cube solver for make.fun's rubiks-cube-solver-01.
// Kociemba two-phase (the kit's cubejs-derived core) driven for SHORTER solutions:
// instead of taking the first solution at <=22 moves, each cube gets a node budget,
// and the search keeps going for shorter ones. Solutions are independent per cube,
// so the total time is bounded by summing per-cube budgets under the 60 s wall.
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Cube, moveName } from './cube.mjs';
import { initTables, solve } from './twophase.mjs';

const I = process.env.MAKEFUN_INPUT_DIR ?? '/input';
const O = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

initTables();

const ids = readdirSync(I).sort();
const cubes = ids.map((id) => {
  const cube = Cube.fromFacelets(readFileSync(join(I, id, 'cube.txt'), 'utf8').trim());
  if (cube === null) throw new Error(`${id}/cube.txt names no cube`);
  return { id, cube };
});

// Node budgets (deterministic: they bound work, not wall time).
// A longer maxLength lets phase 1 look deeper; `first: false` keeps searching
// for shorter solutions until the node budget runs out.
const MAX_LEN = 20;          // ask for at most 21 moves (house baseline answers up to 22)
const NODES_PER_CUBE = 150_000_000;  // per-cube search budget

for (const { id, cube } of cubes) {
  let moves = null;
  // First pass: the full budget at 21 moves, searching for the shortest it can find.
  let res = solve(cube, { maxLength: MAX_LEN, nodes: NODES_PER_CUBE, first: false });
  moves = res.moves;
  // Safety net: if nothing was found (should not happen at 21), widen to the baseline's 22.
  if (moves === null) {
    res = solve(cube, { maxLength: 22, nodes: 4_000_000, first: true });
    moves = res.moves;
  }
  mkdirSync(join(O, id), { recursive: true });
  writeFileSync(join(O, id, 'solution.txt'), (moves ?? []).map(moveName).join(' ') + '\n');
}
