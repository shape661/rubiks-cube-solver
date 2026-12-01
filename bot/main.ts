// Rubik's Cube solver for make.fun's rubiks-cube-solver-01.
//
// Herbert Kociemba's two-phase algorithm, as the competition kit's cubejs-derived core
// implements it (bot/cube.mjs and bot/twophase.mjs are that core, MIT, see bot/NOTICE).
//
// The house baseline answers the first solution it finds at up to 22 moves. This program
// asks for the first solution at up to 20 moves instead: on the practice set that takes a
// couple of seconds for the whole set and finds a 20-move or shorter answer for every
// cube, where the baseline answers 20-22. Points per cube are
// 200 + 800 * min(1, par/moves)^2, so the two moves saved matter a lot.
//
// The work is bounded by the search's own maxLength, never by the clock, so two executions
// write the same bytes and the run cannot be cut off by a slow machine.
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Cube, moveName } from './cube.mjs';
import { initTables, solve } from './twophase.mjs';

const I = process.env.MAKEFUN_INPUT_DIR ?? '/input';
const O = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

initTables();

for (const id of readdirSync(I).sort()) {
  const cube = Cube.fromFacelets(readFileSync(join(I, id, 'cube.txt'), 'utf8').trim());
  if (cube === null) throw new Error(id + '/cube.txt names no cube');

  // First the first solution at most 20 moves long. A cube whose shortest solution the
  // search can find within that bound gets 20 moves or fewer; only if the bound is too
  // tight for the search does the fallback run, at the baseline's ceiling.
  let res = solve(cube, { maxLength: 20, first: true });
  let moves = res.moves;
  if (moves === null) {
    res = solve(cube, { maxLength: 22, first: true });
    moves = res.moves;
  }

  mkdirSync(join(O, id), { recursive: true });
  writeFileSync(join(O, id, 'solution.txt'), (moves === null ? [] : moves).map(moveName).join(' ') + '\n');
}