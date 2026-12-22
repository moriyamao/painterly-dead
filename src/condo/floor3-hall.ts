import type { Level } from '../level';
import { P } from '../interiors/kit';
import { band, damp, ground, stain, doorTrim } from '../interiors/common';
import { boarded, CHALK, drop, frame, INK, PAPER } from './floor3-parts';

/** Corridor (z 18.1..21.9) and stair hall (x 26.1..34.1, z 4.1..17.9). Everything lies on the floor or flat on a wall. The stair core draws itself. */
export function furnishHalls(L: Level) {
  const k = L.kit, BROWN = 0x54422f, RAIL = 0x2f2620, SAND = 0x7d7862, HIGH = 1.15, SIGN = 0x2f3b33;
  const N = (x: number) => frame(k, '-z', x, 21.9), S = (x: number) => frame(k, '+z', x, 18.1);
  const north: [string, number][] = [['3A', 10], ['3B', 29]], south: [string, number][] = [['3C', 6], ['3D', 14], ['3E', 22]];

  // ---- corridor walls: brown boards, a chalk rail for messages, sand above
  for (const [doors, face, inner, into] of [[north, N, 21.9, -1], [south, S, 18.1, 1]] as const) {
    const gaps = doors.map(([, x]) => [x - 0.8, x + 0.8] as [number, number]); if (into === 1) gaps.push([30.9, 33.1]);
    k.dado('x', inner, into, 2.1, 37.9, gaps, BROWN, RAIL, HIGH); band(k, 'x', inner, into, 2.1, 37.9, gaps, HIGH + 0.05, 3, 0.012, SAND); band(k, 'x', inner, into, 2.1, 37.9, [], 2.88, 3, 0.07, RAIL, 'planks');
    for (const [name, x] of doors) {
      const safe = name === '3B'; band(k, 'x', inner, into, x - 0.8, x + 0.8, [], 2.3, 3, 0.012, SAND); doorTrim(k, 'x', inner, into, x, 1.4, safe ? 0x6b4a2c : RAIL);
      const f = face(x), u = 1.24; f.box(u, 1.5, 0.028, 0.5, 0.44, 0.03, INK); f.box(u, 1.47, 0.03, 0.54, 0.03, 0.04, P.brass); f.box(u, 1.94, 0.03, 0.54, 0.03, 0.04, P.brass); f.word(name, u, 1.72, 0.046, 0.15, 0.27, P.ivory, 0.3);
    }
  }
  doorTrim(k, 'x', 18.1, 1, 32, 2, RAIL, 0.1); band(k, 'x', 18.1, 1, 30.9, 33.1, [], 2.3, 3, 0.012, SAND);
  for (const [x, into] of [[2.1, 1], [37.9, -1]] as const) { k.dado('z', x, into, 18.1, 21.9, [], BROWN, RAIL, HIGH); band(k, 'z', x, into, 18.1, 21.9, [], HIGH + 0.05, 3, 0.012, SAND); band(k, 'z', x, into, 18.1, 21.9, [], 2.88, 3, 0.07, RAIL, 'planks'); }
  for (const x of [5, 12, 17, 24.5, 28, 35.5]) k.box(x, 2.88, 20, 0.22, 0.12, 3.66, RAIL, 'planks');

  // Runner the length of the corridor, worn pale down the middle, with a woven bar at every door.
  k.rug(20, 20, 35.2, 1.7, 0x6a5b3f, 0x3c3a2c, 0.003); k.box(20, 0.019, 20, 34.6, 0.002, 0.55, 0x776848, 'fabric'); for (const x of [6, 10, 14, 22, 29, 32]) for (const e of [-0.8, 0.8]) k.box(x + e, 0.019, 20, 0.07, 0.004, 1.44, 0x3c3a2c, 'fabric');

  // What the survivors wrote for each other: where to go, who is where, how long it has been.
  const arrow = (f: ReturnType<typeof frame>, u: number, y: number, dir: 1 | -1, c: number) => { f.patch(u, y, 0.018, 0.62, 0.075, c); for (const s of [-1, 1]) f.patch(u + dir * 0.25, y + s * 0.075, 0.019, 0.26, 0.07, c, 'flat', -dir * s * 0.7); };
  const refuge = (x: number, face: typeof N, dir: 1 | -1) => { const f = face(x); f.word('3B', -dir * 0.32, 1.78, 0.018, 0.19, 0.32, CHALK, 0.3); arrow(f, dir * 0.42, 1.78, dir, 0x9a7f42); };
  refuge(16.4, N, -1); refuge(17.8, S, 1); refuge(35.6, N, 1);
  const water = S(11.7); drop(water, -0.28, 1.72, 0.018, 0.26, 0x3f6a82); arrow(water, 0.3, 1.74, 1, 0x3f6a82);
  N(4.2).tally(-0.9, 2.05, 74, CHALK, 0.18, 0.018, 6);
  const rota = N(32.6); rota.picture(0, 1.82, 1.9, 0.96, RAIL, SIGN); for (let r = 0; r < 4; r++) { rota.patch(-0.72, 2.1 - r * 0.18, 0.05, 0.24, 0.05, CHALK); for (let c = 0; c < 7; c++) rota.patch(-0.44 + c * 0.2, 2.1 - r * 0.18, 0.05, 0.16, 0.13, (c + r) % 3 === 0 ? 0x8a6a42 : (c + r) % 3 === 1 ? 0x5d6f70 : 0x43524a); }
  const post = S(25.6); post.box(0, 1.42, 0.03, 1.9, 0.9, 0.025, 0x65502f, 'grunge'); for (const y of [1.39, 2.31]) post.box(0, y, 0.035, 1.98, 0.05, 0.05, RAIL, 'planks'); for (const [u, y, w, h, n, t] of [[-0.66, 1.9, 0.38, 0.5, 5, 0.03], [-0.2, 1.98, 0.34, 0.4, 4, -0.04], [0.24, 1.86, 0.38, 0.56, 6, 0.02], [0.68, 1.98, 0.36, 0.4, 4, 0.05], [-0.22, 1.58, 0.36, 0.24, 3, 0.02], [0.68, 1.58, 0.34, 0.24, 2, -0.03]] as const) post.sheet(u, y, w, h, n, t, (n % 2) ? PAPER : 0xa39a7c, 0.046);
  // Holes boarded over, damp, soot from a fire someone beat out.
  boarded(N(20.4), 0, 1.3, 1.8, 1.0, P.ply, 1); boarded(N(25), 0, 1.35, 1.3, 0.85, P.ply, 3); boarded(S(3.4), 0, 1.3, 1.3, 0.95, P.ply, 0); boarded(S(36.2), 0, 1.3, 1.6, 1.0, P.ply, 2);
  for (const [f, x, w, h, s] of [['-z', 13.6, 1.8, 1.0, 2], ['-z', 23, 1.3, 0.8, 5]] as const) damp(k, f, x, 2.88, 21.884, w, h, 0x605c4b, s); damp(k, '+z', 9.4, 2.88, 18.116, 1.7, 1.1, 0x605c4b, 4); damp(k, '+z', 19.6, 2.88, 18.116, 1.4, 0.8, 0x605c4b, 1);
  stain(k, null, 24.3, 0.022, 20.3, 1.2, 0.9, 0x33291f, 3, 'flat'); stain(k, null, 4.1, 0.022, 19.8, 1.0, 0.8, 0x33291f, 6, 'flat');
  // West end: a painted sign for anyone climbing up. East end: the block's own notice of the floor.
  const end = frame(k, '+x', 2.1, 20); end.picture(0, 1.95, 2.1, 1.1, RAIL, SIGN); end.word('3', -0.66, 1.95, 0.05, 0.34, 0.66, P.ivory); for (let i = 0; i < 3; i++) { end.wheel(0.02 + i * 0.34, 2.1, 0.05, 0.075, 0.018, 0x9a7f42, 'v', 12); end.patch(0.02 + i * 0.34, 1.83, 0.05, 0.2, 0.24, 0x9a7f42); } end.patch(0.36, 1.6, 0.05, 0.96, 0.03, CHALK);
  const far = frame(k, '-x', 37.9, 20); far.picture(0, 1.9, 2.2, 1.0, RAIL, 0x77826f, [[0.03, 0.97, 0.05, 0.34, 0x4f5c48], [0.4, 0.6, 0.24, 0.88, 0x8d8468], [0.44, 0.49, 0.62, 0.74, INK], [0.51, 0.56, 0.62, 0.74, 0xb99a56], [0.44, 0.49, 0.42, 0.54, INK], [0.51, 0.56, 0.42, 0.54, INK]]);

  // ---- stair hall, in the olive tile and bone of the stair it leads to. Nothing here crosses x 34.1 or stands on the landing.
  const OLIVE = 0x3f4631, BONE = 0x79756a, LINE = 0x9a937c, W = 26.1, E = 34.1;
  const run = (axis: 'x' | 'z', inner: number, into: 1 | -1, a: number, b: number, gaps: [number, number][] = []) => {
    band(k, axis, inner, into, a, b, gaps, 0, 1.1, 0.02, OLIVE, 'tiles'); band(k, axis, inner, into, a, b, gaps, 0, 0.14, 0.035, INK); band(k, axis, inner, into, a, b, gaps, 1.1, 1.18, 0.03, LINE); band(k, axis, inner, into, a, b, gaps, 1.18, 3, 0.012, BONE); band(k, axis, inner, into, a, b, [], 2.88, 3, 0.07, INK);
  };
  run('z', W, 1, 4.1, 17.9); run('x', 4.1, 1, W, E); run('x', 17.9, -1, W, 37.9, [[30.9, 33.1]]); run('z', 37.9, -1, 13.2, 17.9);
  band(k, 'x', 17.9, -1, 30.9, 33.1, [], 2.3, 2.88, 0.012, BONE); doorTrim(k, 'x', 17.9, -1, 32, 2, RAIL);
  // Tile border and a long rug from the foot of the stairs' lane to the opening, all of it lying flat.
  for (const [a, b, c, d] of [[26.4, 33.8, 4.4, 4.6], [26.4, 26.6, 4.6, 17.6], [26.4, 30.7, 17.4, 17.6], [33.6, 33.8, 4.6, 11]]) ground(k, a, b, c, d, 0x6b6852, 'flat', 0.005);
  k.rug(29.8, 9.2, 4.6, 6.4, 0x4a4f38, 0x33362a); k.rug(29.8, 9.2, 3.2, 5, 0x5e5c46, 0x6e6348, 0.02); k.rug(32, 15.6, 1.7, 4, 0x6a5b3f, 0x3c3a2c);
  const w = (z: number) => frame(k, '+x', W, z), back = (x: number) => frame(k, '+z', x, 4.1), ent = (x: number) => frame(k, '-z', x, 17.9);
  // The roll of the third floor: a line for each neighbour, and what became of them.
  const roll = w(9.2); roll.picture(0, 1.94, 3.4, 1.3, RAIL, SIGN, [], 0, 0.07); roll.word('3', -1.36, 2.34, 0.05, 0.16, 0.26, P.ivory); roll.patch(0.2, 2.34, 0.05, 2.3, 0.03, CHALK);
  for (let c = 0; c < 3; c++) for (let r = 0; r < 6; r++) { const u = -1.02 + c * 1.04, y = 2.16 - r * 0.15, len = 0.52 + ((r * 3 + c) % 4) * 0.07, gone = (r * 5 + c * 7) % 8; roll.patch(u + (len - 0.7) / 2, y, 0.05, len, 0.045, 0x9d997f); if (gone < 5) roll.patch(u, y, 0.053, 0.8, 0.018, 0x8a5136, 'flat', 0.03); else if (gone === 5) roll.wheel(u + 0.42, y, 0.052, 0.035, 0.009, 0x9a7f42, 'v', 8); }
  boarded(w(14.4), 0, 1.3, 1.9, 1.1, P.ply, 1); w(5.4).tally(-0.35, 2.1, 25, CHALK, 0.18, 0.018, 3);
  const plan = back(30); plan.picture(0, 1.94, 2.5, 1.2, RAIL, 0x9a937a, [[0.06, 0.94, 0.1, 0.9, 0x6d7363], [0.08, 0.49, 0.56, 0.87, 0x9a937a], [0.51, 0.92, 0.56, 0.87, 0xb58e50], [0.08, 0.26, 0.13, 0.46, 0x9a937a], [0.28, 0.46, 0.13, 0.46, 0x7f9aa0], [0.48, 0.66, 0.13, 0.46, 0x9a937a], [0.68, 0.92, 0.13, 0.46, 0x868a74], [0.08, 0.92, 0.48, 0.54, 0x9a937a], [0.84, 0.92, 0.13, 0.34, INK]]);
  for (const s of [-1, 1]) back(30 + s * 2.2).picture(0, 1.94, 1.1, 0.86, RAIL, 0x6f7a74, [[0.05, 0.95, 0.06, 0.38, 0x4d5643], [0.05, 0.95, 0.38, 0.46, 0x857c62], [s < 0 ? 0.2 : 0.6, s < 0 ? 0.36 : 0.78, 0.4, 0.74, 0x4a5147]]);
  const g = ent(28.5); g.word('3B', 0.5, 1.8, 0.018, 0.2, 0.34, CHALK, 0.3); arrow(g, -0.4, 1.8, -1, 0x9a7f42); damp(k, '+x', 26.117, 2.88, 12.2, 1.9, 1.1, 0x5f5b4e, 3); damp(k, '+z', 27.2, 2.88, 4.117, 1.4, 0.9, 0x5f5b4e, 2);
  for (const z of [7.6, 14.4]) k.box(30.1, 2.88, z, 7.9, 0.12, 0.22, INK);
}
