// Rubik's Cube solver for make.fun's rubiks-cube-solver-01.
//
// Herbert Kociemba's two-phase algorithm, as the competition kit's cubejs-derived core
// implements it. The house baseline answers the first solution it finds at up to 22 moves;
// this driver instead gives each cube a node budget and keeps searching for SHORTER ones,
// which scores higher (200 + 800 * (par/moves)^2 per cube).
//
// The budget is counted in search nodes, never wall-clock time, so the output is the same
// on every execution. It is sized so the whole set finishes in well under a third of the
// 60 s wall, leaving room for a slower grader and a harder final set.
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
  if (cube === null) throw new Error(id + '/cube.txt names no cube');
  return { id: id, cube: cube };
});

// Per-cube node budget, counted in search nodes (never the clock).
const MAX_LEN = 20;
const NODES_PER_CUBE = 60000000;

for (const entry of cubes) {
  let moves = null;
  let res = solve(entry.cube, { maxLength: MAX_LEN, nodes: NODES_PER_CUBE, first: false });
  moves = res.moves;
  // Safety net: if nothing fits 20 moves, widen to the baseline's ceiling.
  if (moves === null) {
    res = solve(entry.cube, { maxLength: 22, nodes: 2000000, first: true });
    moves = res.moves;
  }
  mkdirSync(join(O, entry.id), { recursive: true });
  const text = (moves === null ? [] : moves).map(moveName).join(' ');
  writeFileSync(join(O, entry.id, 'solution.txt'), text + '\n');
}