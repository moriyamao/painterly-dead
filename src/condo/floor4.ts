import type { Level } from '../level';
import type { Dir, FloorPlan } from './plan';
import { band, damp, doorTrim, stain } from '../interiors/common';
import { furnishRadioRoom } from './floor4-radio';
import { furnishSuperFlat } from './floor4-super';
import { furnishAssemblyHall, furnishSalvageStore } from './floor4-store';
import { BRASS, INK, IVORY, Piece, SOOT, course, floorQuad, upper, walls, type Shell } from './floor4-parts';

const OXBLOOD = 0x3f2f30, RAIL = 0x271f1e, PUTTY = 0x857c6b, GRIME = 0x68604f, RUNNER = 0x4d4148, EDGE = 0x2d272b, THREAD = 0x7c6b46;

/** Draws the furniture of floor 4, the Super's own. Hit boxes come from the plan, so nothing here may stick out of its rectangle at walking height. */
export function furnishFloor4(L: Level, plan: FloorPlan) {
  furnishRadioRoom(L, plan);
  furnishSuperFlat(L, plan);
  furnishSalvageStore(L, plan);
  furnishAssemblyHall(L, plan);
  corridor(L);
  stairHall(L);
}

/** x 2.1..37.9, z 18.1..21.9. Swept, squared and numbered: every frame the same size at the same height. */
function corridor(L: Level) {
  const k = L.kit, N = 18.1, S = 21.9, hall: Shell = { x0: 2.1, x1: 37.9, z0: N, z1: S, gaps: { S: [[6.7, 8.3], [18.9, 21.1], [30.9, 33.1]], N: [[10.2, 11.8], [29.2, 30.8]] } };
  for (const [axis, inner, into, a, b, gaps] of walls(hall)) k.dado(axis, inner, into, a, b, gaps, OXBLOOD, RAIL, 1.05);
  upper(L, hall, 1.105, PUTTY); course(L, hall, 2.88, 3, 0.07, RAIL, 'planks');
  for (const [id, x, inner, into, wide] of [['4A', 11, S, -1, 1.4], ['4B', 30, S, -1, 1.4], ['4C', 7.5, N, 1, 1.4], ['4D', 20, N, 1, 2]] as [string, number, number, 1 | -1, number][]) {
    doorTrim(k, 'x', inner, into, x, wide, RAIL);
    const s = new Piece(L, into > 0 ? '+z' : '-z', x, inner), u = wide / 2 + 0.52;
    s.box(u, 1.44, 0.03, 0.56, 0.44, 0.03, SOOT); s.text(u, 1.66, 0.05, 0.27, id, IVORY); for (const y of [1.46, 1.85]) s.box(u, y, 0.046, 0.5, 0.012, 0.004, BRASS);
    s.box(u, 2.36, 0.24, 0.05, 0.36, 0.42, SOOT);
    for (const f of ['+x', '-x'] as Dir[]) { const [bx, bz] = s.at(u, 0.24), b = new Piece(L, f, bx + (f === '+x' ? 0.03 : -0.03), bz); b.text(0, 2.54, 0, 0.2, id, IVORY); }
  }
  doorTrim(k, 'x', N, 1, 32, 2, RAIL);

  // Runner on the centre line, one lozenge every metre and a half, bound at both ends.
  floorQuad(L, 20, 20, 34.4, 1.7, EDGE, 'fabric', 0.007); floorQuad(L, 20, 20, 34.2, 1.44, RUNNER, 'fabric', 0.011); for (const z of [19.37, 20.63]) floorQuad(L, 20, z, 34.2, 0.045, THREAD, 'flat', 0.0135);
  for (let i = 0; i < 23; i++) { floorQuad(L, 3.5 + i * 1.5, 20, 0.56, 0.56, 0x3d3339, 'fabric', 0.0135, Math.PI / 4); floorQuad(L, 3.5 + i * 1.5, 20, 0.24, 0.24, 0x6a5650, 'fabric', 0.016, Math.PI / 4); }

  // His portrait closes the long view west; the key to the building closes it east.
  const him = new Piece(L, '+x', 2.1, 20);
  him.pic(0, 1.86, 1.2, 1.5, 0x33261d, 0x574f42, [[0.06, 0.94, 0.04, 0.96, 0x4a453c], [0.16, 0.84, 0.04, 0.4, 0x24262a], [0.26, 0.74, 0.38, 0.47, 0x24262a], [0.42, 0.58, 0.32, 0.46, 0x8d816a], [0.36, 0.64, 0.45, 0.74, 0xa1937a], [0.33, 0.67, 0.72, 0.82, 0x24262a], [0.29, 0.71, 0.7, 0.73, 0x1a1b1e], [0.47, 0.53, 0.75, 0.79, BRASS], [0.4, 0.6, 0.6, 0.64, 0x5e5445]], 0.014, 0.1);
  him.hoop(0.2, 1.4, 0.09, 0.055, 0.01, BRASS, 12); for (let i = 0; i < 4; i++) him.quad(0.155 + i * 0.03, 1.3, 0.09, 0.014, 0.1, BRASS); him.box(0, 1.13, 0.02, 0.5, 0.06, 0.03, BRASS);
  for (const u of [-1.05, 1.05]) { him.box(u, 1.6, 0.02, 0.1, 0.3, 0.04, BRASS); him.rings(u, 1.86, 0.09, [[0, 0.1, 0.1], [0.16, 0.19, 0.15]], 0x9a8f73, 'flat', 0.4); }
  const key = new Piece(L, '-x', 37.9, 20); key.pic(0, 1.75, 2, 1.1, 0x33261d, 0xa29678, [], 0.014, 0.07); storeyPlan(key, 1.75, 0.0455);

  // Five photographs of five shut doors, and across from them the rules of the house.
  const doors = new Piece(L, '+z', 13.6, N); for (let i = 0; i < 5; i++) { const u = (i - 2) * 0.86; doors.pic(u, 1.78, 0.56, 0.78, 0x33261d, 0x8f866d, [[0.24, 0.76, 0.06, 0.86, [0x4c4335, 0x46504a, 0x434a55, 0x54424a, 0x4c4335][i]], [0.62, 0.68, 0.42, 0.48, BRASS], [0.42, 0.58, 0.66, 0.74, IVORY]]); }
  const rules = new Piece(L, '-z', 20.5, S); rules.pic(0, 1.8, 1.7, 1.1, 0x33261d, 0xa89d80, [[0.3, 0.7, 0.84, 0.92, INK]], 0.014, 0.07); for (const i of [-1, 1]) rules.lines(i * 0.38, 1.72, 0.066, 0.64, 0.74, 10, 0x5d5648); rules.quad(0, 1.72, 0.066, 0.01, 0.76, 0x7c725c);
  for (const i of [-1, 1]) rules.pic(i * 1.5, 1.78, 0.56, 0.78, 0x33261d, 0x8f866d, [[0.14, 0.86, 0.1, 0.4, 0x5b5a48], [0.3, 0.7, 0.36, 0.84, i < 0 ? 0x6b6257 : 0x55615e]]);
  // Notices of vacancy: pasted square, one struck through for each flat below.
  const vac = new Piece(L, '+z', 26, N); for (let r = 0; r < 2; r++) for (let i = 0; i < 6; i++) { const u = (i - 2.5) * 0.42, y = 2.1 - r * 0.52; vac.quad(u, y, 0.018, 0.33, 0.44, (i * 2 + r) % 5 ? 0xa89e82 : 0x978b6f); vac.lines(u, y - 0.03, 0.021, 0.25, 0.24, 4, 0x6a6353); vac.quad(u, y + 0.15, 0.021, 0.25, 0.05, INK); if (r === 0 || i < 4) vac.quad(u, y - 0.02, 0.024, 0.46, 0.022, 0x5a2f29, 'flat', 0.85); }
  // Days counted in fives beside the last door, in chalk, on one ruled line.
  const tally = new Piece(L, '-z', 35.4, S); for (let r = 0; r < 3; r++) for (let g = 0; g < 7 - (r === 2 ? 3 : 0); g++) { const u = -1.05 + g * 0.34, y = 2.05 - r * 0.3; for (let i = 0; i < 4; i++) tally.quad(u + i * 0.055, y, 0.018, 0.016, 0.19, 0x4c4539); tally.quad(u + 0.082, y, 0.021, 0.27, 0.016, 0x4c4539, 'flat', 0.5); }
  const left = new Piece(L, '-z', 5, S); for (const u of [-0.9, 0, 0.9]) left.pic(u, 1.78, 0.56, 0.78, 0x33261d, 0x8f866d, u ? [[0.12, 0.88, 0.1, 0.42, 0x4d5a50], [0.12, 0.88, 0.42, 0.88, 0x77806f]] : [[0.2, 0.8, 0.12, 0.88, 0x6b6257], [0.4, 0.6, 0.4, 0.7, BRASS]]);

  // What the tidiness is covering: hands dragged along the panelling to the hall door, a scrubbed patch, damp above.
  const drag = new Piece(L, '+z', 17.3, N); for (let i = 0; i < 4; i++) { drag.quad(-0.3 + i * 0.05, 1.32 - i * 0.055, 0.019, 1.5 - i * 0.14, 0.022, 0x54392f, 'flat', -0.07); }
  stain(k, '+z', 23, 1.3, N + 0.02, 1.2, 0.36, 0x958b77, 2); stain(k, null, 22.6, 0.0065, 18.7, 1.4, 0.7, 0x2c2524, 4); stain(k, null, 17.6, 0.0065, 18.62, 1.1, 0.5, 0x2f2725, 7);
  for (const [x, w, n] of [[10.4, 1.6, 1], [28.6, 1.8, 3]]) damp(k, '+z', x, 2.88, N + 0.017, w, 0.62, GRIME, n); for (const [x, w, n] of [[14.6, 2, 2], [25.6, 2.2, 5]]) damp(k, '-z', x, 2.88, S - 0.017, w, 0.7, GRIME, n);
}

/** This storey as he drew it: four rooms, the stair, and one of them filled in. */
function storeyPlan(s: Piece, y: number, v: number) {
  const sx = 1.6 / 36, sz = 0.78 / 30, r = (x0: number, z0: number, x1: number, z1: number, c: number, o: number) => s.quad(((x0 + x1) / 2 - 20) * -sx, y + ((z0 + z1) / 2 - 19) * sz, v + o, (x1 - x0) * sx, (z1 - z0) * sz, c);
  r(2, 8, 38, 34, 0x3b362f, 0.004); r(26, 4, 38, 8, 0x3b362f, 0.004); for (const [a, b, c, d, col] of [[2.6, 22.6, 19.6, 33.4, 0x7a725c], [20.4, 22.6, 37.4, 33.4, 0x5a2f29], [2.6, 8.6, 11.6, 17.4, 0x7a725c], [12.4, 8.6, 25.6, 17.4, 0x7a725c], [2.6, 18.6, 37.4, 21.4, 0x978b6f], [26.6, 4.8, 33.6, 17.4, 0x978b6f], [34.4, 4.8, 37.4, 11, 0x54513f]]) r(a, b, c, d, col, 0.008);
}

/**
 * The stair hall. x 26.1..37.9, z 4.1..17.9 less the stair core, whose walls and threshold belong to buildStairs.
 * Nothing is drawn in x 34.1..38, z 11.2..13.2, so the landing and the way down stay open.
 */
function stairHall(L: Level) {
  const k = L.kit, TILE = 0x54474a, LINE = 0x827248, UP = 0x7a7362, W = 26.1, S = 4.1, N = 17.9, E = 37.9, door: [number, number][] = [[30.9, 33.1]];
  const runs: ['x' | 'z', number, 1 | -1, number, number, [number, number][]][] = [['z', W, 1, S, N, []], ['x', S, 1, W, 34.08, []], ['x', N, -1, W, E, door], ['z', E, -1, 13.25, N, []]];
  for (const [axis, inner, into, a, b, gaps] of runs) {
    band(k, axis, inner, into, a, b, gaps, 0, 1.3, 0.02, TILE, 'tiles'); band(k, axis, inner, into, a, b, gaps, 0, 0.12, 0.035, RAIL); band(k, axis, inner, into, a, b, gaps, 1.3, 1.36, 0.03, LINE);
    band(k, axis, inner, into, a, b, gaps, 1.36, 2.3, 0.012, UP); band(k, axis, inner, into, a, b, [], 2.3, 3, 0.012, UP); band(k, axis, inner, into, a, b, [], 2.86, 3, 0.07, RAIL, 'planks');
  }
  doorTrim(k, 'x', N, -1, 32, 2, RAIL);
  k.box(E - 0.025, 0, 13.3, 0.05, 2.86, 0.1, RAIL, 'planks');   // the finish ends on a post, short of the landing
  // One dark border and a rug beside the way through; the landing itself stays bare.
  floorQuad(L, 30.1, 11, 7.6, 13.4, 0x3a3738, 'tiles', 0.004); floorQuad(L, 29, 10.6, 3.4, 9, EDGE, 'fabric', 0.008); floorQuad(L, 29, 10.6, 3.1, 8.7, RUNNER, 'fabric', 0.011); floorQuad(L, 29, 10.6, 2.5, 8.1, THREAD, 'flat', 0.013); floorQuad(L, 29, 10.6, 2.4, 8, 0x43383e, 'fabric', 0.0155);
  for (let i = 0; i < 5; i++) { floorQuad(L, 29, 7.4 + i * 1.6, 1, 1, 0x57494e, 'fabric', 0.018, Math.PI / 4); floorQuad(L, 29, 7.4 + i * 1.6, 0.5, 0.5, 0x3a3035, 'fabric', 0.0205, Math.PI / 4); }

  // The whole house in section on the long wall: four storeys, a card in every window he has emptied.
  const sec = new Piece(L, '+x', W, 10.6); sec.pic(0, 1.78, 3.2, 1.5, 0x33261d, 0x9b9073, [], 0.014, 0.09); sec.quad(0, 1.7, 0.062, 2.5, 1.18, 0x4b463b);
  for (let r = 0; r < 4; r++) for (let i = 0; i < 9; i++) { const u = (i - 4) * 0.265, y = 1.26 + r * 0.29, him = r === 3 && i === 6; sec.quad(u, y, 0.067, 0.19, 0.2, him ? 0xb49a5a : (r * 4 + i) % 9 === 4 ? 0x8d846b : 0x2b2c2c); if (!him) sec.quad(u, y, 0.071, 0.2, 0.014, 0x7a5a44, 'flat', 0.8); } sec.quad(0, 2.36, 0.067, 2.6, 0.05, 0x33261d);
  // South wall: three framed notices in one row. North wall: the board for keys handed in, all but one hook full.
  const st = new Piece(L, '+z', 30.1, S); for (const u of [-1.2, 0, 1.2]) { st.pic(u, 1.85, 0.8, 0.84, 0x33261d, 0xa59a7d); st.lines(u, 1.83, 0.064, 0.6, 0.56, 7, 0x5d5648); }
  const kb = new Piece(L, '-z', 28.5, N); kb.box(0, 1.5, 0.03, 2.5, 0.8, 0.03, 0x4a3a30, 'planks'); for (const y of [1.46, 2.3]) kb.box(0, y, 0.035, 2.6, 0.05, 0.05, RAIL, 'planks'); for (let r = 0; r < 2; r++) for (let i = 0; i < 12; i++) if (r + i !== 9 || !r) kb.key((i - 5.5) * 0.195, 2.2 - r * 0.36, 0.055, [0x7a6238, 0x54685f, 0x4d5b70][(i + r * 2) % 3]);
  // East wall, clear of the landing: he has written the storey number and ruled the rest of the house off.
  const no = new Piece(L, '-x', E, 15.6); no.box(0, 1.5, 0.02, 1.1, 1.2, 0.02, SOOT); no.text(0, 2.1, 0.035, 0.8, '4', IVORY); no.box(0, 1.56, 0.032, 0.9, 0.03, 0.006, BRASS);
  for (const [f, x, z, w, n] of [['+x', W + 0.018, 6.4, 2, 2], ['+z', 27.6, S + 0.018, 1.8, 4], ['-z', 35.6, N - 0.018, 2.2, 6]] as [Dir, number, number, number, number][]) damp(k, f, x, 2.86, z, w, 0.55, GRIME, n);
}
