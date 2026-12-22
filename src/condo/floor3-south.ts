import type { Level } from '../level';
import { P } from '../interiors/kit';
import { band, damp, doorTrim, ground, stain } from '../interiors/common';
import type { FloorPlan } from './plan';
import { boarded, CHALK, curtains, DARK, drop, frame, INK, PAPER, patchwork, pieces, shell } from './floor3-parts';

const walls = (L: Level, x0: number, x1: number) => ({
  low: (x: number) => frame(L.kit, '+z', x, 8.1), door: (x: number) => frame(L.kit, '-z', x, 17.9),
  west: (z: number) => frame(L.kit, '+x', x0, z), east: (z: number) => frame(L.kit, '-x', x1, z),
});

/**
 * 3C, the night watch. x 2.1..9.9, z 8.1..17.9. Bottle green to shoulder height under drab khaki, blackout cloth at the windows.
 * Signature: the split gun cabinet with one long empty slot in its green felt.
 */
export function furnishWatch(L: Level, plan: FloorPlan) {
  const k = L.kit, get = (kind: string) => pieces(k, plan, '3C', kind), W = walls(L, 2.1, 9.9);
  const GREEN = 0x343d33, KHAKI = 0x6f6a54, STEEL = 0x4a5450, FELT = 0x2c4a35, SACK = 0x7d7356;
  const power = L.ceiling.find((c) => c.light.position.x === 6 && c.light.position.z === 13)!.mat;
  shell(k, [2.1, 9.9, 8.1, 17.9], { dado: GREEN, rail: 0x231f1a, wall: KHAKI, crown: 0x231f1a, doors: [{ wall: '-z', at: 6, width: 1.4 }] });
  for (const z of [10.6, 15.4]) k.box(6, 2.85, z, 7.7, 0.15, 0.18, 0x2e261e, 'planks');

  // Sisal strip from the door to the window, and the paler track a year of pacing left across the boards.
  k.rug(6, 13.1, 1.7, 8.2, 0x6d6246, 0x39402f); for (const z of [10.2, 13.1, 16]) k.box(6, 0.019, z, 1.46, 0.003, 0.12, 0x4b5138, 'fabric');
  ground(k, 3.95, 4.5, 10.9, 17.2, 0x75654c, 'planks', 0.005); stain(k, null, 7.4, 0.006, 14.6, 0.9, 0.7, 0x2c2622, 3, 'flat');

  // ---- split gun cabinet
  {
    const { F, W: w, D, H } = get('split gun cabinet')[0], WOOD = 0x4a3020, EDGE = 0x6b4a30;
    F.box(0, 0, D / 2 - 0.02, w - 0.06, 0.08, D - 0.06, INK); F.box(0, 0.08, 0.02, w, H - 0.12, 0.04, WOOD, 'planks');
    for (const u of [-w / 2 + 0.035, w / 2 - 0.035]) F.box(u, 0.08, D / 2 - 0.02, 0.07, H - 0.14, D - 0.05, WOOD, 'planks');
    F.box(0, H - 0.09, D / 2, w, 0.09, D, EDGE, 'planks'); F.box(0, 0.08, D / 2 - 0.02, w - 0.06, 0.42, D - 0.05, WOOD, 'planks'); F.box(0, 0.5, D / 2 - 0.01, w - 0.04, 0.04, D - 0.04, EDGE, 'planks');
    for (let i = 0; i < 3; i++) { const u = (i - 1) * 0.74, out = i === 2 ? 0.035 : 0; F.box(u, 0.13, D - 0.06 + out, 0.69, 0.32, 0.03 + out, EDGE, 'planks'); for (const s of [-1, 1]) F.box(u + s * 0.17, 0.3, D - 0.035 + out, 0.1, 0.03, 0.02, P.brass); }
    F.box(0, 0.54, 0.05, w - 0.14, H - 0.63, 0.02, FELT, 'fabric'); for (const u of [-0.79, -0.4, 0.4, 0.79]) F.box(u, 0.54, 0.2, 0.012, H - 0.64, 0.28, 0x3b2b1f, 'planks');
    // five berths: carbine shapes pressed into the felt, all bare; the long one in the middle is darkest and has a brass plate
    for (const u of [-0.96, -0.6, 0.6, 0.96]) { F.patch(u, 1.32, 0.074, 0.06, 0.72, 0x162419); F.patch(u, 0.82, 0.074, 0.12, 0.34, 0x162419); F.box(u, 0.54, 0.24, 0.16, 0.05, 0.24, 0x3b2b1f, 'fabric'); F.box(u, 1.3, 0.12, 0.2, 0.05, 0.1, EDGE, 'planks'); F.box(u, 1.3, 0.175, 0.07, 0.052, 0.012, FELT, 'fabric'); }
    F.box(0, 0.54, 0.062, 0.4, H - 0.66, 0.008, 0x46704f, 'fabric'); F.patch(0, 1.3, 0.08, 0.085, 0.98, 0x0c110d); F.patch(0, 0.74, 0.08, 0.17, 0.34, 0x0c110d); F.patch(0.03, 0.98, 0.081, 0.14, 0.16, 0x0c110d); F.box(0, 0.54, 0.24, 0.22, 0.05, 0.26, 0x213827, 'fabric'); F.box(0, 0.6, 0.365, 0.2, 0.07, 0.012, P.brass); F.patch(0, 0.635, 0.373, 0.12, 0.014, INK);
    // the left door is gone but for its hinges; the right one is split top to bottom, one half dropped on its hinge
    for (const y of [0.75, 1.65]) F.box(-w / 2 + 0.035, y, D - 0.03, 0.05, 0.12, 0.03, P.brass);
    F.box(0.27, 0.56, D - 0.05, 0.045, H - 0.68, 0.04, EDGE, 'planks'); F.box(w / 2 - 0.12, 0.56, D - 0.05, 0.12, H - 0.68, 0.035, EDGE, 'planks'); F.box(0.86, 0.56, D - 0.05, 0.4, 0.12, 0.035, EDGE, 'planks'); F.box(0.92, H - 0.24, D - 0.05, 0.3, 0.12, 0.035, EDGE, 'planks');
    for (const [u, y, h, r] of [[0.72, 0.62, 0.62, 0.1], [0.66, 0.9, 0.5, -0.16], [0.78, 1.3, 0.46, 0.13], [0.42, 0.56, 0.44, 0.34]] as const) F.box(u, y, D - 0.045, 0.06, h, 0.028, 0x8a6b45, 'planks', { rz: r });                                   // fresh split edges
    for (let i = 0; i < 5; i++) F.box(0.3 + i * 0.13, 0.545, D - 0.16 + (i % 2) * 0.05, 0.09, 0.008, 0.06, 0x7f9296, 'flat', { ry: i * 0.8 });                    // glass on the shelf
    F.box(-0.75, H, 0.34, 0.5, 0.16, 0.3, 0x5a5a40, 'grunge'); F.box(-0.75, H + 0.06, 0.494, 0.2, 0.05, 0.006, CHALK); F.box(0.3, H, 0.32, 0.7, 0.07, 0.3, 0x3b2b1f, 'fabric');
  }

  // ---- guard desk under the street map
  {
    const { F, W: w, D, H } = get('guard desk')[0];
    F.box(0, H - 0.05, D / 2, w, 0.05, D, P.oak, 'planks'); for (const s of [-1, 1]) { F.box(s * 0.65, 0.06, D / 2 - 0.02, 0.44, H - 0.11, D - 0.08, 0x4a3628, 'planks'); F.box(s * 0.65, 0, D / 2 - 0.02, 0.4, 0.06, D - 0.14, INK); for (let r = 0; r < 3; r++) { F.box(s * 0.65, 0.1 + r * 0.215, D - 0.05, 0.39, 0.19, 0.025, 0x6b4a30, 'planks'); F.box(s * 0.65, 0.19 + r * 0.215, D - 0.032, 0.12, 0.025, 0.02, P.brass); } }
    F.box(0, H - 0.15, D / 2, 0.86, 0.1, D - 0.1, 0x4a3628, 'planks'); F.box(0, H, 0.46, 0.8, 0.008, 0.5, FELT, 'fabric');
    F.box(-0.1, H + 0.008, 0.48, 0.24, 0.025, 0.34, 0x4a3426); F.box(0.14, H + 0.008, 0.48, 0.24, 0.025, 0.34, 0x4a3426); for (const u of [-0.095, 0.135]) F.box(u, H + 0.033, 0.48, 0.215, 0.012, 0.31, PAPER); for (let i = 0; i < 5; i++) F.box(-0.095, H + 0.0455, 0.36 + i * 0.055, 0.15 - (i % 2) * 0.03, 0.002, 0.012, 0x5c5647); F.box(0.2, H + 0.046, 0.5, 0.014, 0.012, 0.16, INK, 'flat', { ry: 0.5 });
    F.cyl(-0.68, H, 0.28, 0.1, 0.03, P.brass, 'flat', 'y', 10); F.cyl(-0.68, H + 0.03, 0.28, 0.018, 0.26, P.brass, 'flat', 'y', 6); const [a, b] = F.at(-0.68, 0.28); L.box(a - 0.07, a + 0.07, H + 0.26, H + 0.36, b - 0.12, b + 0.12, power, false); F.box(-0.68, H + 0.36, 0.28, 0.3, 0.04, 0.18, 0x35513f);
    for (const s of [-1, 1]) { F.cyl(0.6 + s * 0.055, H, 0.36, 0.045, 0.11, INK, 'flat', 'y', 8); F.cyl(0.6 + s * 0.055, H + 0.11, 0.36, 0.032, 0.07, INK, 'flat', 'y', 8); } F.box(0.6, H + 0.07, 0.36, 0.06, 0.04, 0.04, INK);                                      // field glasses
    F.cyl(0.76, H, 0.18, 0.05, 0.24, 0x4d5c4a, 'flat', 'y', 8); F.cyl(0.76, H + 0.24, 0.18, 0.042, 0.06, P.steel, 'flat', 'y', 8); F.mug(0.44, H, 0.24, P.ivory); F.cyl(-0.44, H, 0.2, 0.07, 0.025, P.walnut, 'flat', 'y', 8); F.rings(-0.44, H + 0.025, 0.2, [[0, 0.12, 0.12], [0.05, 0.1, 0.1], [0.08, 0.03, 0.03]], P.brass);   // thermos, mug, desk bell
    const m = W.west(9.3); m.picture(0, 1.7, 1.56, 1.04, DARK, 0x9d9578); const p = (u: number, y: number, ww: number, h: number, c: number, t = 0) => m.patch(u, y, 0.052 + (c === 0x5c5647 ? 0.003 : 0), ww, h, c, 'flat', t);
    p(-0.42, 1.95, 0.5, 0.36, 0x7a8a68); p(0.4, 1.42, 0.5, 0.34, 0x7a8286); p(0.42, 1.96, 0.4, 0.32, 0x8a7358); p(-0.4, 1.42, 0.52, 0.3, 0x8a7358); p(0, 1.7, 1.42, 0.05, 0x5c5647); p(-0.05, 1.7, 0.05, 0.9, 0x5c5647); m.box(0.12, 1.76, 0.056, 0.15, 0.12, 0.012, 0xb08a3c); for (const [u, y] of [[-0.6, 1.72], [0.55, 1.52], [-0.05, 2.05]]) m.wheel(u, y, 0.058, 0.055, 0.009, INK, 'v', 10);
    const { F: C, D: d, W: cw } = get('desk chair')[0]; for (const s of [-1, 1]) { C.box(s * (cw / 2 - 0.04), 0, 0.04, 0.06, 1.0, 0.055, P.walnut, 'planks'); C.box(s * (cw / 2 - 0.04), 0, d - 0.05, 0.055, 0.44, 0.055, P.walnut, 'planks'); } C.box(0, 0.42, d / 2, cw, 0.05, d, P.oak, 'planks'); C.soft(0, 0.46, d / 2 + 0.03, cw - 0.1, 0.05, d - 0.14, 0x4d5c4a, 0.022); for (const y of [0.6, 0.74, 0.88]) C.box(0, y, 0.035, cw - 0.12, 0.08, 0.03, P.oak, 'planks'); C.soft(0.0, 0.62, 0.0325, cw - 0.04, 0.4, 0.06, 0x4b5038, 0.025);                                   // a coat left over the back
  }

  // ---- sandbags, laid like brick, four courses
  {
    const { F, W: w, D, H } = get('sandbag stack')[0];
    for (let r = 0; r < 4; r++) for (const row of [0, 1]) { const n = r === 3 ? 3 : 4, len = r === 3 ? 0.62 : w / 4; for (let i = 0; i < n; i++) F.soft((i - (n - 1) / 2) * len + (r % 2 ? 0.02 : -0.02) * (i % 2 ? 1 : -1), r * 0.196, D * (row ? 0.74 : 0.26), len - 0.03, 0.21, D / 2 - 0.02, [SACK, 0x6f664c, 0x857a5c, 0x655e48][(i * 3 + r + row) % 4], 0.055, { ry: ((i * 7 + r * 3 + row) % 5 - 2) * 0.012 }); }
    for (let i = 0; i < 3; i++) F.box(-0.92 + i * 0.6, 0.07 + i * 0.196, D - 0.012, 0.05, 0.05, 0.02, 0x4b4431); F.lamp(0.0, H - 0.005, D * 0.3, 0x4d5148, 0x8c9285);
    const e = W.east(12.45); e.picture(0, 1.72, 1.5, 0.86, DARK, 0x8f866a); for (let i = 0; i < 5; i++) e.box(0, 1.42, 0.054, 0.012, 0.52, 0.004, INK, 'flat', { rz: (i - 2) * 0.42 }); e.patch(0, 1.44, 0.056, 1.3, 0.02, INK); for (const [u, y] of [[-0.4, 1.92], [0.12, 1.98], [0.46, 1.8]]) e.patch(u, y, 0.056, 0.12, 0.08, 0x7a5138);                                                         // sector card: what can be seen from here
  }

  // ---- camp stool and steel lockers
  {
    const { F, W: w, D, H } = get('camp stool')[0]; for (const s of [-1, 1]) { F.beam([-0.24, 0, D / 2 + s * 0.24], [0.24, H - 0.04, D / 2 + s * 0.24], 0.04, P.oak, 'planks'); F.beam([0.24, 0, D / 2 + s * 0.24], [-0.24, H - 0.04, D / 2 + s * 0.24], 0.04, P.oak, 'planks'); F.cyl(s * 0.24, H - 0.05, D / 2, 0.022, D, P.oak, 'planks', 'v', 6); } F.box(0, H - 0.05, D / 2, w - 0.08, 0.02, D - 0.06, 0x59603f, 'fabric'); for (const s of [-1, 1]) F.box(s * 0.25, H - 0.05, D / 2, 0.08, 0.05, D - 0.06, 0x59603f, 'fabric');
    const l = get('locker')[0]; l.F.box(0, 0, l.D / 2 - 0.02, l.W - 0.04, 0.08, l.D - 0.08, INK); l.F.box(0, 0.08, l.D / 2 - 0.02, l.W, l.H - 0.08, l.D - 0.05, 0x39423e, 'grunge');
    for (let i = 0; i < 3; i++) { const u = (i - 1) * 0.5; l.F.box(u, 0.12, l.D - 0.035, 0.47, l.H - 0.16, 0.03, STEEL, 'grunge'); for (const y of [1.55, 1.62, 1.69, 0.24, 0.31]) l.F.patch(u, y, l.D - 0.018, 0.26, 0.026, INK); l.F.box(u + 0.17, 0.92, l.D - 0.014, 0.035, 0.15, 0.022, P.steel); l.F.patch(u, 1.4, l.D - 0.018, 0.16, 0.09, PAPER); l.F.word(String(i + 1), u, 1.4, l.D - 0.015, 0.035, 0.06, INK); }
    l.F.rings(-0.42, l.H, 0.42, [[0, 0.34, 0.3], [0.03, 0.34, 0.3], [0.04, 0.27, 0.25], [0.13, 0.24, 0.22], [0.18, 0.12, 0.12]], 0x4d5838); l.F.soft(0.3, l.H, 0.4, 0.62, 0.2, 0.4, 0x5a5a40, 0.07);
  }

  // Watch rota by the door, keys on hooks, and every night of the year scratched into the plaster.
  const rota = W.east(16.2); rota.picture(0, 1.7, 1.7, 1.06, DARK, 0x2f3b33); for (let c = 0; c < 7; c++) for (let r = 0; r < 4; r++) rota.patch(-0.44 + c * 0.19, 1.98 - r * 0.2, 0.05, 0.155, 0.15, c * 4 + r < 21 ? [0x7a7a5a, 0x5d6b6c, 0x86694a][(c + r) % 3] : 0x3f4c42); for (let r = 0; r < 4; r++) rota.patch(-0.67, 1.98 - r * 0.2, 0.05, 0.18, 0.05, CHALK);
  const keys = W.door(8.1); keys.box(0, 1.5, 0.03, 0.96, 0.52, 0.03, 0x4a3020, 'planks'); for (let r = 0; r < 2; r++) for (let i = 0; i < 6; i++) { const u = -0.38 + i * 0.152, y = 1.93 - r * 0.24; keys.box(u, y, 0.06, 0.018, 0.018, 0.04, P.brass); if ((i + r * 2) % 5 !== 2) { keys.wheel(u, y - 0.035, 0.062, 0.022, 0.006, P.steel, 'v', 8); keys.box(u, y - 0.15, 0.062, 0.014, 0.1, 0.008, P.steel); } }
  W.door(3.95).tally(-0.95, 2.06, 87, CHALK, 0.17, 0.018, 7); boarded(W.low(3.75), 0, 1.2, 1.1, 0.95, P.ply, 1);
  damp(k, '-x', 9.882, 2.84, 14.3, 1.3, 0.9, 0x58543f, 2); for (const f of [W.low(6), W.west(12)]) curtains(f, 0x2c3134, INK, { pleats: 5 });
}

/**
 * 3D, water rationing. x 10.1..17.9, z 8.1..17.9. White glazed tile with one blue line, wet floor, no cloth but towels.
 * Signature: the blue cistern in the corner, its white marks running down to nothing.
 */
export function furnishWater(L: Level, plan: FloorPlan) {
  const k = L.kit, get = (kind: string) => pieces(k, plan, '3D', kind), W = walls(L, 10.1, 17.9);
  const TILE = 0xa3a99f, BLUE = 0x2f5f84, DEEP = 0x24475f, LINE = 0x3f7088, PIPE = 0x6a7676, WHITE = 0xc9cdc0;
  // Tile to 1.45 m, broken at door and window, a blue line on top of it, sea-grey above.
  for (const [axis, inner, into, from, to, gaps, sill] of [['x', 8.1, 1, 10.1, 17.9, [], [[13.1, 14.9]]], ['x', 17.9, -1, 10.1, 17.9, [[13.2, 14.8]], []], ['z', 10.1, 1, 8.1, 17.9, [], []], ['z', 17.9, -1, 8.1, 17.9, [], []]] as [('x' | 'z'), number, (1 | -1), number, number, [number, number][], [number, number][]][]) {
    band(k, axis, inner, into, from, to, [...gaps, ...sill], 0, 1.45, 0.02, TILE, 'tiles'); for (const [a, b] of sill) band(k, axis, inner, into, a, b, [], 0, 0.88, 0.02, TILE, 'tiles');
    band(k, axis, inner, into, from, to, gaps, 0, 0.12, 0.035, DEEP); band(k, axis, inner, into, from, to, [...gaps, ...sill], 1.45, 1.53, 0.03, LINE);
    band(k, axis, inner, into, from, to, [...gaps, ...sill], 1.53, 3, 0.012, 0x7d8d8c); for (const [a, b] of [...gaps, ...sill]) band(k, axis, inner, into, a, b, [], 2.3, 3, 0.012, 0x7d8d8c);
    band(k, axis, inner, into, from, to, [], 2.88, 3, 0.05, DEEP);
  }
  doorTrim(k, 'x', 17.9, -1, 14, 1.4, DEEP);

  // Floor: blue border, a drain in the middle of the wet end, and painted lines where people queued.
  ground(k, 10.1, 17.9, 8.1, 17.9, 0x59676a, 'tiles', 0.005);
  for (const [a, b, c, d] of [[10.35, 17.65, 8.35, 8.5], [10.35, 17.65, 17.5, 17.65], [10.35, 10.5, 8.5, 17.5], [17.5, 17.65, 8.5, 17.5]]) ground(k, a, b, c, d, 0x3a5666, 'flat', 0.008);
  for (const s of [-0.75, 0.75]) ground(k, 14 + s - 0.04, 14 + s + 0.04, 13.4, 17.3, 0x7f9aa0, 'flat', 0.011); for (let i = 0; i < 4; i++) ground(k, 13.6, 14.4, 13.8 + i * 0.95, 13.86 + i * 0.95, 0x7f9aa0, 'flat', 0.011);
  stain(k, null, 12.3, 0.01, 9.6, 2.2, 1.9, 0x34404a, 2, 'flat'); stain(k, null, 16.2, 0.01, 10.4, 1.4, 1.8, 0x34404a, 5, 'flat');
  k.box(13.7, 0.005, 10.4, 0.5, 0.012, 0.5, INK); for (let i = 0; i < 5; i++) k.box(13.52 + i * 0.09, 0.017, 10.4, 0.035, 0.006, 0.42, PIPE); k.rug(16.5, 10.15, 0.8, 2, 0x6e8284, DEEP, 0.009);

  // ---- blue cistern on timber bearers, fed by a pipe from the window gutter
  {
    const { F, D, H } = get('blue cistern')[0], v = D / 2, R = 0.755, y0 = 0.16;
    for (const u of [-0.5, 0, 0.5]) F.box(u, 0, v, 0.2, 0.1, D - 0.06, P.oak, 'planks'); F.box(0, 0.1, v, 1.5, 0.06, 1.5, P.walnut, 'planks');
    F.cyl(0, y0, v, R - 0.03, 0.08, DEEP, 'flat', 'y', 24, R); F.cyl(0, y0 + 0.08, v, R, H - 0.38, BLUE, 'grunge', 'y', 24); F.cyl(0, H - 0.14, v, R, 0.08, BLUE, 'grunge', 'y', 24, R - 0.12);
    for (const y of [0.42, 0.98, 1.5]) F.cyl(0, y, v, R + 0.022, 0.05, DEEP, 'flat', 'y', 24); F.cyl(0, H - 0.07, v, 0.36, 0.05, DEEP, 'flat', 'y', 16); F.box(0, H - 0.02, v, 0.3, 0.02, 0.04, PIPE);
    // level marks: long every fourth, each laid on the curve, with a number beside the long ones
    for (let i = 0; i < 13; i++) { const long = i % 4 === 0, y = 0.5 + i * 0.095, a = 0.1, r = R + 0.026; F.box(Math.sin(a) * r, y, v + Math.cos(a) * r - 0.012, long ? 0.3 : 0.17, long ? 0.032 : 0.02, 0.014, WHITE, 'flat', { ry: a }); }
    for (let i = 0; i < 3; i++) F.word(String(i + 1), -0.2, 0.9 + i * 0.38 - 0.02, v + 0.748, 0.085, 0.14, WHITE);
    F.box(0.31, 0.5, v + Math.cos(0.42) * R + 0.016, 0.018, 1.17, 0.018, 0x8fa9ad); F.box(0.31, 0.5, v + Math.cos(0.42) * R + 0.02, 0.026, 0.07, 0.022, 0x3f7088);                    // sight glass, a finger of water left
    F.cyl(-0.02, 0.3, v + R + 0.005, 0.03, 0.08, P.brass, 'flat', 'v', 8); F.box(-0.02, 0.25, v + R + 0.022, 0.035, 0.07, 0.035, P.brass); F.box(-0.02, 0.335, v + R + 0.012, 0.13, 0.02, 0.025, P.brass);
    const g = W.low(12.1); g.cyl(0.9, 2.56, 0.12, 0.05, 3.4, PIPE, 'flat', 'u', 8); g.cyl(-0.8, 2.56, 0.12, 0.066, 0.06, DEEP, 'flat', 'u', 8);                      // gutter pipe over the window, out to the tank
    k.box(10.9, 2.51, 8.52, 0.09, 0.09, 0.8, PIPE); k.box(10.9, 1.83, 8.9, 0.09, 0.74, 0.09, PIPE); for (const x of [12.7, 14.6]) k.box(x, 2.6, 8.16, 0.05, 0.24, 0.1, DEEP);
  }

  // ---- jug rack: a numbered place for every household, most of them handed back empty
  {
    const { F, W: w, D, H } = get('jug rack')[0], tones = [0x4f7488, 0xa39a80, 0x5b7068, 0x7f8f92, 0x86694a];
    for (const u of [-w / 2 + 0.04, -w / 6, w / 6, w / 2 - 0.04]) for (const v of [0.04, D - 0.04]) F.box(u, 0, v, 0.07, H, 0.07, P.greyWood, 'planks');
    for (let r = 0; r < 3; r++) {
      const y = [0.1, 0.56, 1.02][r]; for (let i = 0; i < 4; i++) F.box(0, y, 0.1 + i * 0.165, w - 0.04, 0.035, 0.12, P.ply, 'planks'); F.box(0, y - 0.03, D - 0.012, w - 0.02, 0.07, 0.022, P.greyWood, 'planks');
      for (let i = 0; i < 10; i++) {
        const u = -1.53 + i * 0.34, c = tones[(i * 3 + r) % 5]; F.patch(u, y + 0.005, D + 0.001, 0.12, 0.05, WHITE); if ((i * 7 + r * 5) % 11 === 3) continue;
        if ((i + r) % 3) { F.rings(u, y + 0.035, 0.36, [[0, 0.2, 0.22], [0.2, 0.22, 0.24], [0.27, 0.1, 0.12], [0.33, 0.09, 0.1]], c, 'flat', 0.4); F.box(u, y + 0.3, 0.27, 0.04, 0.03, 0.13, c); F.box(u, y + 0.2, 0.22, 0.04, 0.12, 0.03, c); F.box(u, y + 0.365, 0.36, 0.07, 0.03, 0.07, INK); }
        else { F.rings(u, y + 0.035, 0.36, [[0, 0.17, 0.17], [0.16, 0.22, 0.22], [0.22, 0.19, 0.19], [0.27, 0.23, 0.23]], c); F.box(u + 0.13, y + 0.11, 0.36, 0.03, 0.13, 0.04, c); F.box(u + 0.115, y + 0.22, 0.36, 0.06, 0.03, 0.04, c); }
      }
    }
    F.box(0, H - 0.035, D / 2, w, 0.035, D, P.greyWood, 'planks'); for (const [u, c] of [[-1.1, 0x4f7488], [-0.55, 0x7f8f92], [1.15, 0x4f7488]] as const) F.rings(u, H, 0.35, [[0, 0.28, 0.28], [0.2, 0.36, 0.36], [0.22, 0.38, 0.38]], c); k.folded(F.at(0.4, 0.35)[0], H, F.at(0.4, 0.35)[1], 0.44, 0.6, [WHITE, 0x6e8c98, WHITE], 3, 0.06);
    const b = W.west(13.75); b.picture(0, 2.22, 2.5, 0.72, DEEP, 0x8f9a94); for (let c = 0; c < 9; c++) { b.patch(-1.04 + c * 0.26, 2.44, 0.05, 0.13, 0.035, DEEP); const n = [4, 4, 3, 3, 3, 2, 2, 1, 0][c]; for (let i = 0; i < 4; i++) drop(b, -1.04 + c * 0.26, 2.33 - i * 0.115, 0.05, 0.062, i < n ? BLUE : 0x7d8883); }     // litres a head, week by week
  }

  // ---- washstand with two basins under a tarnished mirror
  {
    const { F, W: w, D, H } = get('washstand')[0]; F.box(0, 0, D / 2 - 0.04, w - 0.1, 0.09, D - 0.14, INK); F.box(0, 0.09, D / 2 - 0.02, w - 0.04, H - 0.16, D - 0.06, 0x4c6470, 'planks');
    for (let i = 0; i < 4; i++) { const u = (i - 1.5) * 0.55; F.box(u, 0.14, D - 0.045, 0.51, 0.6, 0.025, 0x5d7682, 'planks'); F.box(u + (i % 2 ? -0.2 : 0.2), 0.44, D - 0.028, 0.03, 0.1, 0.02, P.steel); }
    for (const [u, ww] of [[-1.05, 0.2], [0, 0.4], [1.05, 0.2]] as const) F.box(u, H - 0.07, D / 2, ww, 0.07, D, 0xb4b8ac, 'stone'); for (const v of [0.12, D - 0.07]) F.box(0, H - 0.07, v, w, 0.07, v < 0.2 ? 0.24 : 0.14, 0xb4b8ac, 'stone');
    for (const s of [-1, 1]) { const u = s * 0.575; F.box(u, H - 0.17, 0.45, 0.75, 0.02, 0.44, 0x8d968f); for (const e of [-1, 1]) F.box(u + e * 0.365, H - 0.16, 0.45, 0.03, 0.15, 0.44, WHITE); F.cyl(u, H - 0.15, 0.45, 0.035, 0.006, INK, 'flat', 'y', 8); F.cyl(u, H, 0.12, 0.022, 0.2, P.steel, 'flat', 'y', 7); F.box(u, H + 0.18, 0.2, 0.035, 0.03, 0.2, P.steel); for (const e of [-1, 1]) { F.cyl(u + e * 0.12, H, 0.12, 0.018, 0.06, P.steel, 'flat', 'y', 6); F.box(u + e * 0.12, H + 0.06, 0.12, 0.08, 0.018, 0.02, P.steel); } }
    F.box(0, H, 0.4, 0.16, 0.025, 0.1, WHITE); F.box(0, H + 0.025, 0.4, 0.1, 0.03, 0.06, 0x7d8a66); F.bottle(0.02, H, 0.16, 0.2, 0x4d6a54); F.soft(1.02, H, 0.42, 0.2, 0.08, 0.44, 0x6e8c98, 0.03);
    const m = W.east(10.15); m.picture(0, 1.82, 2.0, 0.92, DEEP, 0x66787c, [[0, 1, 0, 0.3, 0x53646a], [0.1, 0.18, 0.3, 1, 0x74868a], [0.24, 0.27, 0.3, 1, 0x74868a], [0.58, 0.72, 0.3, 1, 0x70838a], [0, 0.1, 0, 0.14, 0x47514d], [0.9, 1, 0.8, 1, 0x47514d]]); m.box(1.24, 1.3, 0.05, 0.06, 0.06, 0.1, P.steel);
  }

  // ---- empty drums, dry to the bottom
  get('empty drum').forEach(({ F, D, H }, i) => {
    const v = D / 2, c = i ? 0x6b4a34 : 0x3f6b72; F.cyl(0, 0, v, 0.42, H - 0.03, c, 'grunge', 'y', 18); for (const y of [0, 0.34, 0.68, H - 0.06]) F.cyl(0, y, v, 0.442, 0.045, i ? 0x54382a : 0x31545a, 'flat', 'y', 18);
    F.cyl(0, H - 0.026, v, 0.4, 0.012, INK, 'flat', 'y', 16); if (i) { F.beam([-0.3, H - 0.005, v - 0.2], [0.3, H - 0.005, v + 0.16], 0.07, P.ply, 'planks', 0.02); } else { F.cyl(0.02, H - 0.014, v, 0.36, 0.02, 0x4b7a80, 'grunge', 'y', 16); F.cyl(0.18, H + 0.004, v - 0.12, 0.04, 0.02, P.steel, 'flat', 'y', 8); }
    F.patch(0, 0.53, v + 0.424, 0.2, 0.2, WHITE); for (const s of [-1, 1]) F.patch(0, 0.53, v + 0.427, 0.03, 0.2, 0x7a3f30, 'flat', s * 0.78);                          // crossed off
  });
  const n = W.east(15); n.picture(0, 1.86, 1.4, 0.86, DEEP, 0x8f9a94); drop(n, -0.4, 1.86, 0.05, 0.26, BLUE); n.sheet(0.22, 1.87, 0.7, 0.6, 5, 0, 0xa9ada0, 0.05);

  // ---- ration desk facing the queue: measure, ledger, stamp
  {
    const { F, W: w, D, H } = get('ration desk')[0]; F.box(0, H - 0.05, D / 2, w, 0.05, D, P.greyWood, 'planks'); F.box(0, 0.12, D - 0.05, w - 0.12, H - 0.17, 0.03, 0x4c6470, 'planks'); for (const s of [-1, 1]) { F.box(s * (w / 2 - 0.05), 0, D / 2, 0.07, H - 0.05, D - 0.08, 0x43565f, 'planks'); }
    for (const s of [-1, 1]) F.box(s * 0.38, 0.17, D - 0.03, 0.66, 0.5, 0.012, 0x5d7682, 'planks'); drop(F, 0, 0.4, D - 0.018, 0.2, 0x8fb0bc);
    F.box(-0.36, H, 0.32, 0.42, 0.03, 0.3, DEEP); F.box(-0.36, H + 0.03, 0.32, 0.38, 0.014, 0.27, PAPER); for (let i = 0; i < 6; i++) F.box(-0.36, H + 0.0445, 0.22 + i * 0.04, 0.3, 0.002, 0.01, 0x5c5647);
    F.rings(0.14, H, 0.42, [[0, 0.13, 0.13], [0.2, 0.16, 0.16]], 0x8fa9ad); for (let i = 0; i < 4; i++) F.box(0.14, H + 0.04 + i * 0.04, 0.503, 0.05, 0.006, 0.006, DEEP); F.box(0.235, H + 0.07, 0.42, 0.04, 0.1, 0.025, 0x8fa9ad);
    for (let i = 0; i < 6; i++) F.rings(0.42 + (i % 3) * 0.12, H, 0.24 + Math.floor(i / 3) * 0.13, [[0, 0.07, 0.07], [0.09, 0.09, 0.09]], i % 4 ? P.steel : 0x4f7488); F.box(0.6, H, 0.6, 0.12, 0.02, 0.08, INK); F.box(-0.02, H, 0.62, 0.05, 0.08, 0.05, P.walnut);
  }

  // Rules beside the door, a count of dry days, and towels on the rail over the skirting.
  const r1 = W.door(11.7); r1.picture(0, 1.8, 1.6, 1.0, DEEP, 0x8f9a94); for (let i = 0; i < 4; i++) { drop(r1, -0.6, 2.1 - i * 0.2, 0.05, 0.075, i === 3 ? 0x7a4a38 : BLUE); r1.patch(0.08, 2.09 - i * 0.2, 0.05, [1.05, 0.86, 0.98, 0.7][i], 0.045, 0x4f5a56); }
  W.door(16.4).tally(-0.75, 2.1, 43, 0x2f4452, 0.17, 0.02, 5); const t = W.door(16.3); t.cyl(0, 1.3, 0.08, 0.015, 1.7, P.steel, 'flat', 'u', 6); for (const [u, c] of [[-0.5, WHITE], [0, 0x6e8c98], [0.5, WHITE]] as const) { t.box(u, 0.72, 0.08, 0.36, 0.6, 0.035, c, 'fabric'); t.box(u, 0.82, 0.08, 0.365, 0.05, 0.038, DEEP, 'fabric'); }
  boarded(W.low(16.4), 0, 1.6, 1.3, 0.75, P.greyWood, 2); damp(k, '+x', 10.116, 2.86, 10.6, 2.6, 1.0, 0x5c6c6c, 3); damp(k, '+z', 11.8, 2.86, 8.116, 1.8, 0.9, 0x5c6c6c, 6);
  // Oilcloth blind, rolled up tight above the glass.
  const blind = W.low(14); blind.cyl(0, 2.42, 0.09, 0.055, 1.86, 0x8fa3a0, 'fabric', 'u', 10); for (const s of [-1, 1]) blind.box(s * 0.95, 2.36, 0.06, 0.04, 0.12, 0.12, DEEP); blind.box(0.6, 2.08, 0.09, 0.012, 0.3, 0.012, WHITE); for (const s of [-1, 1]) { blind.box(s * 0.86, 1.0, 0.075, 0.09, 1.34, 0.03, DEEP, 'planks'); }
}

/**
 * 3E, the sewing circle. x 18.1..25.9, z 8.1..17.9. Dusty plum panelling under striped cream paper.
 * Signature: the treadle machine with its black wheel, a strip of red cloth still under the needle.
 */
export function furnishSewing(L: Level, plan: FloorPlan) {
  const k = L.kit, get = (kind: string) => pieces(k, plan, '3E', kind), W = walls(L, 18.1, 25.9);
  const PLUM = 0x55404a, RAIL = 0x38282c, PAPERED = 0x9c8d7c, STRIPE = 0x8c7a70, IRON = 0x222427, RED = 0x9a3028, LINEN = 0xb9ac90;
  const BOLT = [0x6b5668, 0x8f7a4a, 0x5d6b6c, 0x9a7a6c, 0x6f7a5a, 0xa39678, 0x4a4f62];
  shell(k, [18.1, 25.9, 8.1, 17.9], { dado: PLUM, rail: RAIL, wall: PAPERED, crown: RAIL, doors: [{ wall: '-z', at: 22, width: 1.4 }] });
  for (let i = 0; i < 20; i++) { const x = 18.3 + i * 0.389; if (Math.abs(x - 22) > 0.95) { W.door(x).patch(0, 1.86, 0.0135, 0.13, 1.94, STRIPE, 'grunge'); W.low(x).patch(0, 1.86, 0.0135, 0.13, 1.94, STRIPE, 'grunge'); } }
  for (let i = 0; i < 25; i++) { const z = 8.33 + i * 0.389; W.west(z).patch(0, 1.86, 0.0135, 0.13, 1.94, STRIPE, 'grunge'); W.east(z).patch(0, 1.86, 0.0135, 0.13, 1.94, STRIPE, 'grunge'); }

  // A braided oval rug in the middle, a mat at the machine, threads and scraps where they fell.
  for (const [i, c] of [PLUM, 0x8a7a62, 0x6a565c, 0x8f8468, 0x5e4a52, 0x85765f].entries()) { const s = 1 - i * 0.15; k.rings(22, 0.003 + i * 0.003, 11.3, [[0, 3.4 * s, 2.7 * s], [0.006, 3.4 * s, 2.7 * s]], c, 'fabric', 0.58); }
  k.rug(19.75, 12.3, 1.5, 2.1, 0x7d6c5c, PLUM); patchwork(k, 23.65, 0.003, 13.9, 3, 2, 6, 4, [0x7a666c, 0x85765f, 0x5f6668, 0x8a7a62], RAIL);
  for (let i = 0; i < 14; i++) k.box(20.2 + ((i * 37) % 29) * 0.17, 0.024, 11 + ((i * 23) % 19) * 0.17, 0.05 + (i % 3) * 0.05, 0.004, 0.035, [LINEN, 0x9a7a6c, LINEN, 0x5d6b6c][i % 4], 'fabric', { ry: i * 1.3 });

  // ---- treadle machine
  {
    const { F, W: w, D, H } = get('treadle machine')[0], T = 0.79, v = 0.4;
    F.box(0, T - 0.045, D / 2, w, 0.045, D - 0.02, P.oak, 'planks'); F.box(0, T - 0.14, D / 2, 0.95, 0.095, D - 0.16, P.walnut, 'planks');
    for (const s of [-1, 1]) for (let r = 0; r < 2; r++) { F.box(s * 0.69, T - 0.19 - r * 0.15 + 0.005, D / 2, 0.38, 0.14, D - 0.1, P.walnut, 'planks'); F.box(s * 0.69, T - 0.17 - r * 0.15, D - 0.045, 0.33, 0.1, 0.02, P.oak, 'planks'); F.cyl(s * 0.69, T - 0.12 - r * 0.15, D - 0.028, 0.016, 0.03, P.brass, 'flat', 'v', 6); }
    for (const s of [-1, 1]) { const u = s * 0.44;                                                                                                               // cast iron ends, crossed and curled
      F.box(u, 0.0, D / 2, 0.055, 0.045, D - 0.1, IRON); F.box(u, T - 0.18, D / 2, 0.045, 0.04, D - 0.14, IRON); F.beam([u, 0.03, 0.08], [u, T - 0.14, D - 0.12], 0.04, IRON); F.beam([u, 0.03, D - 0.08], [u, T - 0.14, 0.12], 0.04, IRON); F.wheel(u, 0.36, D / 2, 0.11, 0.014, IRON, 'u', 12); F.wheel(u, 0.14, D / 2, 0.07, 0.012, IRON, 'u', 10); F.wheel(u, 0.54, D / 2, 0.06, 0.012, IRON, 'u', 10); for (const e of [0.1, D - 0.1]) F.cyl(u, 0.0, e, 0.045, 0.03, IRON, 'flat', 'y', 8); }
    F.box(0, 0.1, D / 2, 0.86, 0.03, 0.03, IRON); F.box(-0.04, 0.13, D / 2 + 0.04, 0.56, 0.025, 0.36, IRON, 'flat', { rx: 0.16 }); for (let i = 0; i < 5; i++) F.box(-0.26 + i * 0.11, 0.152, D / 2 + 0.04, 0.035, 0.014, 0.33, 0x3b4043, 'flat', { rx: 0.16 });
    F.wheel(0.34, 0.42, D / 2, 0.27, 0.026, IRON, 'u', 22); for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; F.beam([0.34, 0.42, D / 2], [0.34, 0.42 + Math.sin(a) * 0.26, D / 2 + Math.cos(a) * 0.26], 0.022, IRON); } F.cyl(0.38, 0.42, D / 2, 0.045, 0.12, IRON, 'flat', 'u', 8); F.beam([0.31, 0.32, D / 2 + 0.1], [0.24, 0.15, D / 2 + 0.16], 0.022, P.steel);
    for (const e of [-1, 1]) F.beam([0.34, 0.42, D / 2 + e * 0.27], [0.36, T + 0.27, v + e * 0.085], 0.012, 0x5a3f2a);                                              // drive belt
    // head: bed, pillar, arm, needle bar, hand wheel, a little gilt
    F.box(0.02, T, v, 0.62, 0.055, 0.24, IRON); F.box(0.02, T + 0.055, v, 0.58, 0.004, 0.012, P.brass); F.rings(0.24, T + 0.05, v, [[0, 0.17, 0.17], [0.08, 0.12, 0.12], [0.24, 0.13, 0.14]], IRON); F.soft(0.02, T + 0.26, v, 0.6, 0.12, 0.14, IRON, 0.035); F.rings(-0.23, T + 0.14, v, [[0, 0.075, 0.09], [0.2, 0.1, 0.12]], IRON, 'flat', 0.3); F.cyl(-0.23, T + 0.055, v, 0.011, 0.1, P.steel, 'flat', 'y', 6); F.box(-0.23, T + 0.06, v, 0.05, 0.012, 0.05, P.steel);
    F.box(0.04, T + 0.3, v + 0.072, 0.34, 0.035, 0.004, P.brass); F.cyl(-0.23, T + 0.24, v + 0.062, 0.035, 0.012, P.brass, 'flat', 'v', 10); F.wheel(0.36, T + 0.27, v, 0.085, 0.018, IRON, 'u', 14); F.cyl(0.36, T + 0.27, v, 0.045, 0.03, P.brass, 'flat', 'u', 8); F.cyl(0.1, T + 0.38, v, 0.03, 0.09, RED, 'flat', 'y', 8); F.cyl(0.1, T + 0.375, v, 0.038, 0.012, P.oak, 'flat', 'y', 8);
    // the strip of red cloth, from the back of the bed through the needle and over the front edge
    F.box(-0.23, T + 0.057, 0.44, 0.15, 0.008, 0.76, RED, 'fabric'); F.box(-0.23, 0.36, D - 0.006, 0.15, T - 0.3, 0.012, RED, 'fabric'); F.box(-0.23, 0.35, D - 0.005, 0.15, 0.02, 0.014, 0x6e1f1b, 'fabric'); F.box(-0.5, T, 0.45, 0.3, 0.05, 0.34, LINEN, 'fabric'); F.box(-0.5, T + 0.05, 0.45, 0.28, 0.03, 0.32, 0x9a7a6c, 'fabric'); F.box(0.62, T, 0.5, 0.05, 0.012, 0.2, P.steel, 'flat', { ry: 0.6 }); F.tin(0.7, T, 0.24, 0.1, 0.07, P.brass);
    // thread rack over it
    const t = W.west(12.3); t.box(0, 1.42, 0.03, 1.7, 0.86, 0.03, P.walnut, 'planks'); for (let r = 0; r < 4; r++) { const y = 1.46 + r * 0.205; t.box(0, y, 0.075, 1.66, 0.02, 0.08, P.oak, 'planks'); for (let i = 0; i < 13; i++) { if ((i * 5 + r * 3) % 9 === 4) continue; const u = -0.76 + i * 0.127; t.cyl(u, y + 0.03, 0.08, 0.03, 0.095, [...BOLT, LINEN][(i * 3 + r * 2) % 8], 'flat', 'y', 6); for (const e of [0.02, 0.122]) t.box(u, y + e, 0.08, 0.066, 0.012, 0.066, P.ply); } } for (const y of [1.38, 2.28]) t.box(0, y, 0.05, 1.78, 0.045, 0.09, RAIL, 'planks');
    const S = get('sewing stool')[0], c = S.D / 2; for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + Math.PI / 4; S.F.beam([Math.cos(a) * 0.26, 0, c + Math.sin(a) * 0.26], [Math.cos(a) * 0.15, 0.4, c + Math.sin(a) * 0.15], 0.045, P.walnut, 'planks'); } S.F.cyl(0, 0.38, c, 0.27, 0.05, P.walnut, 'planks', 'y', 14); S.F.cyl(0, 0.43, c, 0.28, 0.05, 0x7f5a64, 'fabric', 'y', 14); S.F.cyl(0, 0.48, c, 0.28, 0.025, 0x8a6670, 'fabric', 'y', 14, 0.2);
  }

  // ---- bolts of cloth on pegs: the lower rows still full, the upper ones down to their cores
  {
    const { F, W: w, D, H } = get('cloth bolt rack')[0]; for (const u of [-w / 2 + 0.04, 0, w / 2 - 0.04]) { for (const v of [0.05, D - 0.05]) F.box(u, 0, v, 0.075, H, 0.075, P.walnut, 'planks'); for (const y of [0.04, H - 0.07]) F.box(u, y, D / 2, 0.06, 0.06, D - 0.1, P.walnut, 'planks'); } F.box(0, H - 0.05, D / 2, w, 0.05, D, P.oak, 'planks');
    for (let r = 0; r < 4; r++) for (const s of [-1, 1]) for (const q of [0, 1]) { const y = 0.24 + r * 0.37, v = 0.18 + q * 0.29, u = s * 0.73, i = r * 4 + (s + 1) + q, rad = [0.135, 0.13, 0.11, 0.05][r] - (i % 3) * 0.012, bare = r === 3 && q === 1 && s > 0; F.cyl(u, y, v, 0.03, 1.38, P.ply, 'flat', 'u', 6); if (bare) continue; F.cyl(u, y, v, rad, 1.24, BOLT[(i * 3 + r) % 7], 'fabric', 'u', 12); if (q) F.box(u, y - rad - 0.1, v + rad - 0.01, 1.2, rad + 0.1, 0.014, BOLT[(i * 3 + r) % 7], 'fabric'); }
    for (let r = 0; r < 4; r++) for (const u of [-w / 2 + 0.04, 0, w / 2 - 0.04]) F.box(u, 0.2 + r * 0.37, D - 0.06, 0.08, 0.05, 0.1, P.oak, 'planks');
    for (let i = 0; i < 4; i++) F.box(-1.0 + i * 0.5, H, 0.32, 0.42, 0.07 + (i % 3) * 0.04, 0.42, BOLT[(i * 2 + 1) % 7], 'fabric');
    const s = W.east(10.5); s.box(0, 1.98, 0.03, 2.7, 0.6, 0.02, RAIL, 'fabric'); for (let i = 0; i < 12; i++) for (const r of [0, 1]) s.box((i - 5.5) * 0.22, 2.0 + r * 0.285, 0.045, 0.205, 0.27, 0.012, [...BOLT, LINEN][(i * 3 + r * 4) % 8], 'fabric');
  }

  // ---- cutting table: a curtain half turned into bandages
  {
    const { F, W: w, D, H } = get('cutting table')[0]; F.box(0, H - 0.05, D / 2, w, 0.05, D, P.ply, 'planks'); F.box(0, H - 0.14, D / 2, w - 0.12, 0.09, D - 0.12, P.oak, 'planks'); F.box(0, 0.2, D / 2, w - 0.12, 0.04, D - 0.16, P.oak, 'planks'); for (const s of [-1, 1]) for (const v of [0.07, D - 0.07]) F.box(s * (w / 2 - 0.07), 0, v, 0.09, H - 0.05, 0.09, P.oak, 'planks');
    F.box(-0.42, H, D / 2, 0.92, 0.012, D - 0.08, 0x8f7a4a, 'fabric'); for (let i = 0; i < 5; i++) F.box(0.12 + i * 0.105, H, D / 2 + (i % 2 ? 0.03 : -0.02), 0.085, 0.01, D - 0.16 - i * 0.05, i > 2 ? LINEN : 0x8f7a4a, 'fabric'); F.box(-0.42, H - 0.36, D - 0.004, 0.9, 0.37, 0.008, 0x8f7a4a, 'fabric');
    for (const s of [-1, 1]) { F.box(-0.02 + s * 0.03, H + 0.014, 0.62, 0.022, 0.01, 0.3, P.steel, 'flat', { ry: s * 0.16 }); F.wheel(-0.02 - s * 0.045, H + 0.02, 0.8, 0.032, 0.008, INK, 'v', 8); } F.box(-0.4, H + 0.012, 0.2, 0.8, 0.008, 0.05, P.brass);
    for (let r = 0; r < 2; r++) for (let i = 0; i < 4 - r; i++) F.cyl(0.79, H + 0.05 + r * 0.085, 0.24 + i * 0.12 + r * 0.06, 0.05, 0.13, i % 2 ? LINEN : P.ivory, 'fabric', 'u', 9); k.folded(F.at(-0.35, 0.5)[0], 0.24, F.at(-0.35, 0.5)[1], 0.7, 0.6, [0x6b5668, LINEN, 0x5d6b6c, LINEN], 4, 0.07); F.rings(0.5, 0.24, 0.5, [[0, 0.36, 0.36], [0.22, 0.46, 0.46]], P.wicker, 'fabric');
  }

  // ---- bandage chest, packed and counted for the refuge
  {
    const { F, W: w, D, H } = get('bandage chest')[0]; F.box(0, 0, D / 2, w, 0.05, D, INK); F.box(0, 0.05, D / 2, w - 0.02, H - 0.11, D - 0.03, 0x6a5548, 'planks'); F.box(0, H - 0.06, D / 2, w, 0.06, D, P.walnut, 'planks'); for (const u of [-0.8, 0, 0.8]) F.box(u, 0.05, D - 0.012, 0.08, H - 0.1, 0.02, P.walnut, 'planks'); for (const u of [-0.4, 0.4]) { F.box(u, 0.42, D - 0.012, 0.12, 0.09, 0.02, P.brass); F.patch(u, 0.25, D - 0.012, 0.3, 0.14, LINEN); F.box(u, 0.225, D - 0.01, 0.1, 0.05, 0.008, 0x3f6a4c); }
    for (let r = 0; r < 3; r++) for (let i = 0; i < 7 - r; i++) for (const v of [0.2, 0.44]) if (r < 2 || v < 0.3) F.cyl(-0.86 + i * 0.125 + r * 0.0625, H + 0.055 + r * 0.095, v, 0.056, 0.2, (i + r) % 3 ? P.ivory : LINEN, 'fabric', 'v', 7); k.folded(F.at(0.55, 0.34)[0], H, F.at(0.55, 0.34)[1], 0.46, 0.7, [P.ivory, LINEN, P.ivory, LINEN], 4, 0.06);
    const c = W.west(16.4); c.picture(0, 1.68, 1.4, 0.84, RAIL, 0x3a3438); c.tally(-0.52, 1.88, 45, CHALK, 0.13, 0.05, 5); c.box(0.48, 1.42, 0.056, 0.16, 0.05, 0.006, 0x6f8a70); c.box(0.48, 1.365, 0.056, 0.05, 0.16, 0.006, 0x6f8a70);
  }

  // ---- scrap basket
  {
    const { F, D } = get('basket')[0], v = D / 2; for (let i = 0; i < 6; i++) F.rings(0, i * 0.075, v, [[0, 0.5 + i * 0.03, 0.5 + i * 0.03], [0.04, 0.54 + i * 0.03, 0.54 + i * 0.03], [0.078, 0.51 + i * 0.03, 0.51 + i * 0.03]], i % 2 ? P.wicker : 0x7d5f38, 'fabric', 0.5); F.rings(0, 0.45, v, [[0, 0.68, 0.68], [0.04, 0.68, 0.68], [0.05, 0.6, 0.6]], 0x6b5030, 'fabric', 0.5);
    for (let i = 0; i < 6; i++) F.soft(Math.cos(i * 1.1) * 0.15, 0.43 + (i % 3) * 0.025, v + Math.sin(i * 1.1) * 0.15, 0.26, 0.09, 0.2, [...BOLT, LINEN][(i * 3) % 8], 0.035, { ry: i, rz: 0.15 });
  }

  // Walls: pattern pieces on brown paper, washed bandages on a line, a sampler, a sketch of a coat.
  const e = W.east(14.9); e.box(0, 1.22, 0.022, 2.5, 1.08, 0.012, 0x8a7352, 'grunge'); for (const y of [1.2, 2.28]) e.box(0, y, 0.03, 2.56, 0.04, 0.035, RAIL, 'planks'); const cut = (u: number, y: number, ww: number, h: number, t = 0) => { e.patch(u, y, 0.032, ww, h, 0xb5a888, 'flat', t); e.patch(u, y, 0.034, ww - 0.05, h - 0.05, 0xa7997a, 'flat', t); }; cut(-0.86, 1.75, 0.5, 0.8); cut(-0.2, 1.86, 0.44, 0.62, 0.06); cut(-0.2, 1.4, 0.6, 0.2, -0.03); cut(0.42, 1.74, 0.3, 0.84, -0.05); cut(0.94, 1.9, 0.42, 0.5, 0.04); cut(0.94, 1.46, 0.36, 0.26);
  const line = W.door(24.35); line.box(0, 2.2, 0.06, 2.5, 0.014, 0.014, CHALK); for (const s of [-1, 1]) line.box(s * 1.25, 2.17, 0.035, 0.05, 0.07, 0.06, P.brass); for (let i = 0; i < 11; i++) { const h = 0.72 + ((i * 5) % 4) * 0.07; line.box(-1.1 + i * 0.22, 2.2 - h, 0.06, 0.13, h, 0.012, i % 4 === 2 ? 0x9a7a6c : i % 3 ? P.ivory : LINEN, 'fabric'); line.box(-1.1 + i * 0.22, 2.17, 0.06, 0.03, 0.07, 0.03, P.ply); }
  const coat = W.door(19.65); coat.picture(0, 1.7, 0.96, 1.14, P.oak, 0xb0a282, [[0.32, 0.68, 0.2, 0.78, PLUM], [0.2, 0.32, 0.36, 0.76, PLUM], [0.68, 0.8, 0.36, 0.76, PLUM], [0.42, 0.58, 0.78, 0.9, 0x9a7a6c], [0.49, 0.51, 0.2, 0.74, LINEN]]);
  const q = W.low(19.75); q.box(0, 1.2, 0.03, 1.1, 1.1, 0.025, RAIL, 'fabric'); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) q.box((i - 1.5) * 0.255, 1.25 + j * 0.25, 0.048, 0.24, 0.235, 0.01, (i + j) % 2 ? LINEN : BOLT[(i * 2 + j) % 7], 'fabric'); q.box(0, 1.66, 0.056, 0.2, 0.2, 0.006, 0x8f7a4a, 'fabric', { rz: Math.PI / 4 });
  boarded(W.low(24.6), 0, 1.2, 1.3, 0.95, P.ply, 3); damp(k, '-x', 25.882, 2.84, 12.9, 1.1, 0.8, 0x7f7364, 4);
  // Curtains: one still whole, the other cut up from the hem as far as the scissors reached.
  const cw = W.low(22); cw.cyl(0, 2.52, 0.17, 0.022, 2.7, P.brass, 'flat', 'u', 6); for (const s of [-1, 1]) cw.box(s * 1.28, 2.49, 0.09, 0.04, 0.06, 0.16, P.brass);
  k.curtain(cw.at(1.06, 0.17)[0], 0.05, cw.at(1.06, 0.17)[1], 0.52, 2.45, 0x8f7a4a, 4); k.curtain(cw.at(-1.06, 0.17)[0], 1.5, cw.at(-1.06, 0.17)[1], 0.52, 1.0, 0x8f7a4a, 4); for (let i = 0; i < 4; i++) { const h = [0.7, 0.3, 0.95, 0.16][i]; cw.box(-1.24 + i * 0.12, 1.52 - h, 0.17, 0.075, h, 0.02, 0x8f7a4a, 'fabric', { rz: (i % 2 ? 1 : -1) * 0.02 }); }
}
