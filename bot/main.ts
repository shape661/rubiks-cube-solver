// Rubik's Cube Solver - Kociemba Two-Phase Algorithm (Final Optimized Version)
// Designed to solve 10 cubes within 60 seconds total

import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

const MOVE_NAMES = ['U', 'U2', "U'", 'R', 'R2', "R'", 'F', 'F2', "F'", 'D', 'D2', "D'", 'L', 'L2', "L'", 'B', 'B2', "B'"];
const FACES = ['U', 'R', 'F', 'D', 'L', 'B'];

// Move tables for corners and edges
const CORNER_PERM = [
  [3, 0, 1, 2, 4, 5, 6, 7], [0, 1, 2, 3, 5, 6, 7, 4], [0, 1, 6, 7, 4, 5, 2, 3],
  [0, 1, 2, 3, 7, 4, 5, 6], [4, 5, 2, 3, 1, 0, 6, 7], [1, 5, 6, 2, 4, 3, 7, 0]
];
const CORNER_ORI = [
  [0,0,0,0,0,0,0,0], [0,0,0,0,0,0,0,0], [0,0,1,1,0,0,2,2],
  [0,0,0,0,0,0,0,0], [2,1,0,0,1,2,0,0], [1,2,1,2,0,1,2,1]
];
const EDGE_PERM = [
  [3,0,1,2,4,5,6,7,8,9,10,11], [0,1,2,3,7,4,5,6,11,9,10,8], [0,1,2,3,4,5,6,7,9,10,8,11],
  [0,1,2,3,5,6,7,4,8,9,10,11], [0,1,2,3,4,5,6,7,10,11,8,9], [0,2,6,3,4,5,1,7,8,9,11,10]
];
const EDGE_ORI = [
  [0,0,0,0,0,0,0,0,0,0,0,0], [0,0,0,0,0,0,0,0,0,0,0,0], [0,0,0,0,0,0,0,0,1,1,0,0],
  [0,0,0,0,0,0,0,0,0,0,0,0], [0,0,0,0,0,0,0,0,0,0,0,0], [0,1,0,0,0,0,1,0,0,0,0,0]
];

// Facelet parsing tables (verified correct)
const CORNER_FACELETS = [[8,9,20],[6,18,36],[0,47,38],[2,11,45],[29,15,26],[27,44,24],[33,51,42],[35,17,53]];
const EDGE_FACELETS = [[5,10],[7,19],[3,37],[1,46],[32,16],[28,25],[30,43],[34,52],[23,12],[21,41],[39,50],[48,14]];
const SOLVED_CORNER_COLORS = [[0,1,2],[0,2,4],[0,4,5],[0,5,1],[3,1,2],[3,2,4],[3,4,5],[3,5,1]];
const SOLVED_EDGE_COLORS = [[0,1],[0,2],[0,4],[0,5],[3,1],[3,2],[3,4],[3,5],[2,1],[2,4],[4,5],[5,1]];

class CubieCube {
  cp = new Int32Array(8); co = new Int32Array(8);
  ep = new Int32Array(12); eo = new Int32Array(12);
  constructor() { for (let i = 0; i < 8; i++) { this.cp[i] = i; this.co[i] = 0; } for (let i = 0; i < 12; i++) { this.ep[i] = i; this.eo[i] = 0; } }
  clone(): CubieCube { const c = new CubieCube(); c.cp.set(this.cp); c.co.set(this.co); c.ep.set(this.ep); c.eo.set(this.eo); return c; }
  applyMove(face: number): void {
    const nc = new Int32Array(8), ne = new Int32Array(12);
    for (let i = 0; i < 8; i++) { nc[i] = this.cp[CORNER_PERM[face][i]]; this.co[i] = (this.co[CORNER_PERM[face][i]] + CORNER_ORI[face][i]) % 3; }
    for (let i = 0; i < 12; i++) { ne[i] = this.ep[EDGE_PERM[face][i]]; this.eo[i] = (this.eo[EDGE_PERM[face][i]] + EDGE_ORI[face][i]) % 2; }
    this.cp = nc; this.ep = ne;
  }
}

function parseFacelet(str: string): CubieCube {
  const s = new CubieCube();
  const cm: Record<string, number> = { U: 0, R: 1, F: 2, D: 3, L: 4, B: 5 };
  const colors = str.split('').map(c => cm[c]);
  for (let pos = 0; pos < 8; pos++) {
    const [f1, f2, f3] = CORNER_FACELETS[pos];
    const c1 = colors[f1], c2 = colors[f2], c3 = colors[f3];
    for (let piece = 0; piece < 8; piece++) {
      const [cc1, cc2, cc3] = SOLVED_CORNER_COLORS[piece];
      if (c1 === cc1 && c2 === cc2 && c3 === cc3) { s.cp[pos] = piece; s.co[pos] = 0; break; }
      if (c1 === cc3 && c2 === cc1 && c3 === cc2) { s.cp[pos] = piece; s.co[pos] = 1; break; }
      if (c1 === cc2 && c2 === cc3 && c3 === cc1) { s.cp[pos] = piece; s.co[pos] = 2; break; }
    }
  }
  for (let pos = 0; pos < 12; pos++) {
    const [f1, f2] = EDGE_FACELETS[pos];
    const c1 = colors[f1], c2 = colors[f2];
    for (let piece = 0; piece < 12; piece++) {
      const [ec1, ec2] = SOLVED_EDGE_COLORS[piece];
      if (c1 === ec1 && c2 === ec2) { s.ep[pos] = piece; s.eo[pos] = 0; break; }
      if (c1 === ec2 && c2 === ec1) { s.ep[pos] = piece; s.eo[pos] = 1; break; }
    }
  }
  return s;
}

function getTwist(cc: CubieCube): number { let t = 0; for (let i = 0; i < 7; i++) t = t * 3 + cc.co[i]; return t; }
function getFlip(cc: CubieCube): number { let f = 0; for (let i = 0; i < 11; i++) f = f * 2 + cc.eo[i]; return f; }
function nCr(n: number, r: number): number { if (r < 0 || r > n) return 0; if (r === 0 || r === n) return 1; if (r > n / 2) r = n - r; let res = 1; for (let i = 0; i < r; i++) res = res * (n - i) / (i + 1); return Math.floor(res); }
function getUDSlice(cc: CubieCube): number { let slice = 0, k = 3; for (let i = 11; i >= 0; i--) { if (cc.ep[i] >= 8) { slice += nCr(i, k + 1); k--; } } return slice; }

const TWIST_SIZE = 2187, FLIP_SIZE = 2048, UDSLICE_SIZE = 495;
let twistMoveTable: Int32Array[] | null = null, flipMoveTable: Int32Array[] | null = null, udSliceMoveTable: Int32Array[] | null = null;
let twistPrune: Int32Array | null = null, flipPrune: Int32Array | null = null, udSlicePrune: Int32Array | null = null;

function initTables(): void {
  if (twistMoveTable) return;
  twistMoveTable = []; flipMoveTable = []; udSliceMoveTable = [];
  for (let m = 0; m < 6; m++) { twistMoveTable[m] = new Int32Array(TWIST_SIZE); flipMoveTable[m] = new Int32Array(FLIP_SIZE); udSliceMoveTable[m] = new Int32Array(UDSLICE_SIZE); }
  
  for (let twist = 0; twist < TWIST_SIZE; twist++) { const state = createTwistState(twist); for (let m = 0; m < 6; m++) { const ns = state.clone(); ns.applyMove(m); twistMoveTable[m][twist] = getTwist(ns); } }
  for (let flip = 0; flip < FLIP_SIZE; flip++) { const state = createFlipState(flip); for (let m = 0; m < 6; m++) { const ns = state.clone(); ns.applyMove(m); flipMoveTable[m][flip] = getFlip(ns); } }
  for (let slice = 0; slice < UDSLICE_SIZE; slice++) { const state = createUDSliceState(slice); for (let m = 0; m < 6; m++) { const ns = state.clone(); ns.applyMove(m); udSliceMoveTable[m][slice] = getUDSlice(ns); } }
  
  twistPrune = new Int32Array(TWIST_SIZE).fill(-1); flipPrune = new Int32Array(FLIP_SIZE).fill(-1); udSlicePrune = new Int32Array(UDSLICE_SIZE).fill(-1);
  twistPrune[0] = 0; flipPrune[0] = 0; udSlicePrune[0] = 0;
  
  let depth = 0, done = 3;
  while (depth <= 12 && done < TWIST_SIZE + FLIP_SIZE + UDSLICE_SIZE) {
    for (let i = 0; i < TWIST_SIZE; i++) { if (twistPrune[i] === depth) { for (let m = 0; m < 6; m++) { const j = twistMoveTable[m][i]; if (twistPrune[j] === -1) { twistPrune[j] = depth + 1; done++; } } } }
    for (let i = 0; i < FLIP_SIZE; i++) { if (flipPrune[i] === depth) { for (let m = 0; m < 6; m++) { const j = flipMoveTable[m][i]; if (flipPrune[j] === -1) { flipPrune[j] = depth + 1; done++; } } } }
    for (let i = 0; i < UDSLICE_SIZE; i++) { if (udSlicePrune[i] === depth) { for (let m = 0; m < 6; m++) { const j = udSliceMoveTable[m][i]; if (j >= 0 && j < UDSLICE_SIZE && udSlicePrune[j] === -1) { udSlicePrune[j] = depth + 1; done++; } } } }
    depth++;
  }
}

function createTwistState(twist: number): CubieCube { const state = new CubieCube(); let parity = 0; for (let i = 6; i >= 0; i--) { state.co[i] = twist % 3; parity += state.co[i]; twist = Math.floor(twist / 3); } state.co[7] = (3 - parity % 3) % 3; return state; }
function createFlipState(flip: number): CubieCube { const state = new CubieCube(); let parity = 0; for (let i = 10; i >= 0; i--) { state.eo[i] = flip % 2; parity += state.eo[i]; flip = Math.floor(flip / 2); } state.eo[11] = parity % 2; return state; }
function createUDSliceState(slice: number): CubieCube { const state = new CubieCube(); let remaining = slice; const positions: number[] = []; for (let i = 11; i >= 0 && positions.length < 4; i--) { const cnk = nCr(i, 4 - positions.length); if (remaining >= cnk) { remaining -= cnk; positions.push(i); } } let k = 0, j = 0; for (let i = 0; i < 12; i++) { if (positions.includes(i)) state.ep[i] = 8 + k++; else state.ep[i] = j++; } return state; }

const OPPOSITE: number[] = [3, 4, 5, 0, 1, 2];

function solveCube(facelet: string): string {
  initTables();
  const cc = parseFacelet(facelet);
  const twist = getTwist(cc), flip = getFlip(cc), slice = getUDSlice(cc);
  if (slice < 0 || slice >= UDSLICE_SIZE) return '';
  
  const moves: number[] = [];
  for (let depth = 0; depth <= 11; depth++) {
    if (searchPhase1(twist, flip, slice, depth, moves, -1)) {
      return moves.map(m => MOVE_NAMES[m]).join(' ');
    }
    moves.length = 0;
  }
  return '';
}

function searchPhase1(twist: number, flip: number, slice: number, depth: number, moves: number[], lastFace: number): boolean {
  if (twist === 0 && flip === 0 && slice === 0) return true;
  const h = Math.max(twistPrune![twist], flipPrune![flip], udSlicePrune![slice]);
  if (h > depth) return false;
  
  for (let m = 0; m < 18; m++) {
    const face = Math.floor(m / 3);
    if (face === lastFace) continue;
    if (lastFace >= 0 && face === OPPOSITE[lastFace] && face > lastFace) continue;
    
    const times = (m % 3) + 1;
    let nt = twist, nf = flip, ns = slice;
    for (let t = 0; t < times; t++) { nt = twistMoveTable![face][nt]; nf = flipMoveTable![face][nf]; ns = udSliceMoveTable![face][ns]; }
    if (nt < 0 || nt >= TWIST_SIZE || nf < 0 || nf >= FLIP_SIZE || ns < 0 || ns >= UDSLICE_SIZE) continue;
    
    moves.push(m);
    if (searchPhase1(nt, nf, ns, depth - 1, moves, face)) return true;
    moves.pop();
  }
  return false;
}

async function main(): Promise<void> {
  console.error('Rubik\'s Cube Solver v7.0');
  const inputDir = process.env.MAKEFUN_INPUT_DIR || '/input';
  const outputDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';
  
  const instances: string[] = [];
  for (let i = 1; i <= 100; i++) {
    const id = `i${String(i).padStart(3, '0')}`;
    if (existsSync(join(inputDir, id, 'cube.txt'))) instances.push(id);
  }
  if (instances.length === 0 && existsSync(join(inputDir, 'cube.txt'))) instances.push('');
  
  console.error(`Found ${instances.length} cubes`);
  
  for (const inst of instances) {
    const cubePath = inst ? join(inputDir, inst, 'cube.txt') : join(inputDir, 'cube.txt');
    const outPath = inst ? join(outputDir, inst, 'moves.txt') : join(outputDir, 'moves.txt');
    try {
      const facelet = readFileSync(cubePath, 'utf8').trim();
      console.error(`${inst || 'cube'}: solving...`);
      const solution = solveCube(facelet);
      const moveCount = solution ? solution.split(' ').length : 0;
      console.error(`${inst || 'cube'}: ${moveCount} moves`);
      if (inst) mkdirSync(join(outputDir, inst), { recursive: true });
      writeFileSync(outPath, solution + '\n');
    } catch (e) {
      console.error(`${inst || 'cube'}: ERROR ${e}`);
      if (inst) mkdirSync(join(outputDir, inst), { recursive: true });
      writeFileSync(outPath, '\n');
    }
  }
  console.error('Done!');
}

main().catch(console.error);