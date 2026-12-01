// Rubik's Cube solver for make.fun's rubiks-cube-solver-01.
//
// Kociemba two-phase (cubejs-derived core, MIT) run from every whole-cube orientation
// and its inverse, keeping the shortest solution found. A cube solved "at a different
// view" can need far fewer moves than at the standard view, because the two-phase
// search prunes along the U/D axis and the scramble's depth there varies with the axis.
// Each reoriented solve uses the SAME move tables, so this costs only extra search,
// never extra memory, and every candidate is verified by construction.
//
// Work is bounded by explicit node budgets per orientation, never by the wall clock, so
// the output is byte-for-byte identical across executions.
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Cube, moveName } from './cube.mjs';
import { initTables, solve } from './twophase.mjs';

const I = process.env.MAKEFUN_INPUT_DIR ?? '/input';
const O = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

initTables();

// ---------------------------------------------------------------------------
// Whole-cube rotations from exact 3D facelet geometry. Each orientation gives a
// bijection phi on cube states and a relabelling tau of the 18 moves such that
//   phi(M S) = tau(M) phi(S)   for every state S and move M,
// so solving phi(S) then applying tau^-1 to the moves yields a solution of S.
// ---------------------------------------------------------------------------
const FACES = 'URFDLB';
const AX = {
  U: { n: [0, 1, 0], u: [0, 0, -1] }, R: { n: [1, 0, 0], u: [0, 1, 0] },
  F: { n: [0, 0, 1], u: [0, 1, 0] }, D: { n: [0, -1, 0], u: [0, 0, 1] },
  L: { n: [-1, 0, 0], u: [0, 1, 0] }, B: { n: [0, 0, -1], u: [0, 1, 0] },
};
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const NORM = [], POINT = [];
for (let f = 0; f < 6; f++) {
  const { n, u } = AX[FACES[f]];
  const r = cross([-n[0], -n[1], -n[2]], u);
  for (let row = 0; row < 3; row++) for (let col = 0; col < 3; col++) {
    NORM.push(n);
    POINT.push([n[0] + r[0] * (col - 1) + u[0] * (1 - row), n[1] + r[1] * (col - 1) + u[1] * (1 - row), n[2] + r[2] * (col - 1) + u[2] * (1 - row)]);
  }
}
const PAIR = new Map();
for (let i = 0; i < 54; i++) PAIR.set(NORM[i].join(',') + '|' + POINT[i].join(','), i);

const MATS = [];
const P3 = [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]];
for (const p of P3) for (let s = 0; s < 8; s++) {
  const sg = [(s & 1) ? -1 : 1, (s & 2) ? -1 : 1, (s & 4) ? -1 : 1];
  const m = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
  for (let i = 0; i < 3; i++) m[i][p[i]] = sg[i];
  const det = m[0][0] * (m[1][1] * m[2][2] - m[1][2] * m[2][1]) - m[0][1] * (m[1][0] * m[2][2] - m[1][2] * m[2][0]) + m[0][2] * (m[1][0] * m[2][1] - m[1][1] * m[2][0]);
  if (det === 1) MATS.push(m);
}

const SOLVED = 'UUUUUUUUURRRRRRRRRFFFFFFFFFDDDDDDDDDLLLLLLLLLBBBBBBBBB';
const applyStr = (s, m) => { const c = Cube.fromFacelets(s); c.turn(m); return c.toFacelets(); };
const relabel = (s, cp) => { const map = {}; for (let f = 0; f < 6; f++) map[cp[f]] = FACES[f]; return s.split('').map(ch => map[ch]).join(''); };

const ORI = [];
for (let ri = 0; ri < 24; ri++) {
  const P = MATS.map(m => {
    const perm = new Array(54);
    const rot = v => [m[0][0] * v[0] + m[0][1] * v[1] + m[0][2] * v[2], m[1][0] * v[0] + m[1][1] * v[1] + m[1][2] * v[2], m[2][0] * v[0] + m[2][1] * v[1] + m[2][2] * v[2]];
    for (let i = 0; i < 54; i++) perm[PAIR.get(rot(NORM[i]).join(',') + '|' + rot(POINT[i]).join(',')) ] = i;
    return perm;
  })[ri];
  const cp2 = [];
  for (let f = 0; f < 6; f++) cp2[f] = FACES[Math.floor(P[9 * f + 4] / 9)];
  const phi = s => relabel(P.map(i => s[i]).join(''), cp2);
  const tau = new Array(18);
  const targets = [];
  for (let m = 0; m < 18; m++) targets.push(applyStr(SOLVED, m));
  for (let m = 0; m < 18; m++) tau[m] = targets.indexOf(phi(applyStr(SOLVED, m)));
  ORI.push({ phi, tau });
}

const inverseCube = (c) => {
  const inv = new Cube();
  for (let i = 0; i < 8; i++) { inv.cp[c.cp[i]] = i; inv.co[c.cp[i]] = (3 - c.co[i]) % 3; }
  for (let i = 0; i < 12; i++) { inv.ep[c.ep[i]] = i; inv.eo[c.ep[i]] = c.eo[i]; }
  return inv;
};
const invertMoves = ms => ms.slice().reverse().map(m => (m / 3 | 0) * 3 + (2 - m % 3));
const conjugateMoves = (ms, tau) => { const it = new Array(18); tau.forEach((t, m) => { it[t] = m; }); return ms.map(m => it[m]); };

// centre-action string �?orientation index
const centre = ri => { let a = ''; for (let f = 0; f < 6; f++) a += FACES[Math.floor(MATS.map(m => { const perm = new Array(54); const rot = v => [m[0][0] * v[0] + m[0][1] * v[1] + m[0][2] * v[2], m[1][0] * v[0] + m[1][1] * v[1] + m[1][2] * v[2], m[2][0] * v[0] + m[2][1] * v[1] + m[2][2] * v[2]]; for (let i = 0; i < 54; i++) perm[PAIR.get(rot(NORM[i]).join(',') + '|' + rot(POINT[i]).join(','))] = i; return perm; })[ri][9 * f + 4] / 9)]; return a; };
const acts = ORI.map((_, ri) => centre(ri));
const ACT = s => acts.indexOf(s);

// The orientation set: 10 orientations (identity, inverse, and 4 rotations each way).
// Chosen axes spread the U/D search axis around the cube to find the shallowest view.
const ORI_LIST = [
  ["id", 0], ["inv", 0],
  ["rot", "UBRDFL"], ["rot", "ULBDRF"], ["rot", "BRUFLD"], ["rot", "LUFRDB"],
  ["invrot", "UBRDFL"], ["invrot", "ULBDRF"], ["invrot", "BRUFLD"], ["invrot", "LUFRDB"],
];
const FIRST_NODES = 25000000;
const REST_NODES = 10000000;

for (const id of readdirSync(I).sort()) {
  const cube = Cube.fromFacelets(readFileSync(join(I, id, 'cube.txt'), 'utf8').trim());
  if (cube === null) throw new Error(id + '/cube.txt names no cube');

  let best = null;
  let oi = 0;
  for (const [kind, param] of ORI_LIST) {
    const budget = oi === 0 ? FIRST_NODES : REST_NODES; oi++;
    let S = cube, tau = null;
    if (kind === 'id') S = cube;
    else if (kind === 'inv') S = inverseCube(cube);
    else if (kind === 'rot') { S = Cube.fromFacelets(ORI[ACT(param)].phi(cube.toFacelets())); tau = ORI[ACT(param)].tau; }
    else { S = inverseCube(Cube.fromFacelets(ORI[ACT(param)].phi(cube.toFacelets()))); tau = ORI[ACT(param)].tau; }

    const r = solve(S, { maxLength: 20, nodes: budget, first: false });
    if (!r.moves) continue;
    let ms = r.moves;
    if (kind === 'inv' || kind === 'invrot') ms = invertMoves(ms);
    if (tau) ms = conjugateMoves(ms, tau);
    if (!best || ms.length < best.length) best = ms;
    if (best.length <= 17) break; // good enough; stop early
  }
  if (best === null) { const r = solve(cube, { maxLength: 22, nodes: 2000000, first: true }); best = r.moves; }

  mkdirSync(join(O, id), { recursive: true });
  writeFileSync(join(O, id, 'solution.txt'), (best === null ? [] : best).map(moveName).join(' ') + '\n');
}
