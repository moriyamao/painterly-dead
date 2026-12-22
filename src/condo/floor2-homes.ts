import * as THREE from 'three';
import type { Level } from '../level';
import type { FloorPlan } from './plan';
import { P } from '../interiors/kit';
import { sofa } from '../interiors/bedrooms';
import { damp, stain } from '../interiors/common';
import { blind, counter, drapes, fridge, ribbon, roomOf, sheet, TAU, type Bands, type Frame } from './floor2-parts';

const cone = () => new THREE.CylinderGeometry(0.005, 0.06, 0.18, 8);
const torus = (r: number, t: number) => new THREE.TorusGeometry(r, t, 5, 14);
const BLACK = 0x1f1f21, EBONY = 0x2c201a, GOLD = 0xa88a4a, PAPER = 0xc9c1a8;

/** 2A, piano teacher. Plum panelling under faded striped paper, dark walnut. Signature: the upright piano, open at a duet. */
export function pianoFlat(L: Level, plan: FloorPlan) {
  const r = roomOf(L, plan, '2A'), k = L.kit, PLUM = 0x51474d, TRIM = P.walnut;
  r.shell({ wall: 0x9b8f7c, low: PLUM, h: 0.84, trim: TRIM });
  for (const [side, from, to] of [['n', 2.1, 10.9], ['s', 2.1, 10.9], ['w', 22.1, 33.9], ['e', 22.1, 33.9]] as const) {
    const n = Math.round((to - from) / 0.55);
    for (let i = 0; i < n; i++) {
      const a = from + (i + 0.5) * (to - from) / n;
      if (r.open.some((o) => o.side === side && Math.abs(o.a - a) < o.hw + 0.15)) continue;
      r.on(side, a).box(0, 0.9, 0.0135, 0.15, 2, 0.003, 0x877a6e);
    }
  }
  for (const f of r.windows()) drapes(f, 0x5f5259, GOLD, 0.06, GOLD);
  k.rug(4.35, 24.2, 3.3, 3.2, 0x54464d, 0x9a8662); k.rug(7.35, 29.5, 3.6, 3, 0x4c4a52, 0x8d7a5e);

  // The piano: panelled case, candle brackets, key bed with every white key, music for two on the desk.
  const p = r.one('upright piano'), { w, d, h } = p;
  p.box(0, 0, 0.2, w, h - 0.05, 0.4, EBONY, 'planks'); p.box(0, h - 0.05, 0.22, w, 0.05, 0.44, 0x4a3022, 'planks'); p.box(0, 0, 0.215, w, 0.12, 0.43, 0x4a3022, 'planks');
  for (const s of [-1, 1]) {
    p.box(s * w * 0.25, 0.2, 0.405, w * 0.42, 0.34, 0.015, 0x4a3022, 'planks'); p.box(s * w * 0.33, 0.9, 0.405, w * 0.24, 0.3, 0.015, 0x4a3022, 'planks');
    p.box(s * (w / 2 - 0.05), 0, 0.66, 0.1, 0.09, 0.18, EBONY, 'planks'); p.rings(s * (w / 2 - 0.05), 0.09, 0.68, [[0, 0.06, 0.06], [0.1, 0.11, 0.11], [0.2, 0.06, 0.06], [0.42, 0.09, 0.09], [0.51, 0.1, 0.1]], 0x4a3022, 'planks');
    p.box(s * (w / 2 - 0.045), 0.6, d / 2 + 0.19, 0.09, 0.24, d - 0.38, EBONY, 'planks');
    p.box(s * 0.62, 1.0, 0.46, 0.03, 0.03, 0.12, GOLD); p.cyl(s * 0.62, 1.02, 0.52, 0.05, 0.02, 'y', GOLD, 'flat', 8); p.cyl(s * 0.62, 1.1, 0.52, 0.018, 0.14, 'y', P.ivory, 'flat', 6);
    p.box(s * 0.1, 0.06, 0.47, 0.05, 0.02, 0.12, GOLD);
  }
  p.box(0, 0.6, 0.57, w, 0.1, 0.36, EBONY, 'planks'); p.box(0, 0.7, 0.63, w - 0.18, 0.03, 0.2, 0xd6cdb2);
  const keys = 35, kw = (w - 0.2) / keys;
  for (let i = 1; i < keys; i++) { p.box((i - keys / 2) * kw, 0.7305, 0.63, 0.004, 0.001, 0.2, 0x5d574a); if (![2, 6].includes(i % 7)) p.box((i - keys / 2) * kw, 0.73, 0.575, 0.024, 0.018, 0.11, BLACK); }
  p.box(0, 0.7, 0.505, w - 0.18, 0.05, 0.05, 0x5b3a30); p.box(0, 0.75, 0.47, w - 0.18, 0.15, 0.022, 0x4a3022, 'planks', { rx: -0.18 }); p.box(0, 0.8, 0.462, 0.3, 0.03, 0.03, GOLD, 'flat', { rx: -0.18 });
  p.box(0, 0.9, 0.455, 0.86, 0.025, 0.09, 0x4a3022, 'planks');
  for (const u of [-0.33, -0.11, 0.11, 0.33]) { p.box(u, 0.925, 0.455, 0.2, 0.28, 0.006, PAPER, 'flat', { rx: -0.14 }); for (let i = 0; i < 5; i++) p.box(u, 0.96 + i * 0.045, 0.463 - i * 0.0063, 0.16, 0.016, 0.004, 0x5f5a4f, 'flat', { rx: -0.14 }); }
  p.box(-0.6, h, 0.2, 0.2, 0.24, 0.03, GOLD, 'flat', { rx: -0.12 }); p.box(-0.6, h + 0.03, 0.219, 0.14, 0.17, 0.008, 0x84786a, 'flat', { rx: -0.12 });
  p.rings(0.62, h, 0.2, [[0, 0.1, 0.1], [0.1, 0.18, 0.18], [0.2, 0.07, 0.07], [0.25, 0.1, 0.1]], 0x7d8a86); for (let i = 0; i < 5; i++) p.bar(0.62, h + 0.22, 0.62 + (i - 2) * 0.06, h + 0.44 - (i % 2) * 0.05, 0.2, 0.012, 0x6a5e40);
  p.books(-0.38, h, 0.2, 0.42, 0.24, [0x6a4a44, P.ochre, P.slateDark, 0x8d8468], 0.2);
  for (const [u, c] of [[-0.62, 0x5b5048], [0, 0x4d5358], [0.62, 0x5d5342]] as const) {   // three composers above it
    p.pic(u, 1.98, 0.48, 0.62, EBONY, c, [[0.22, 0.78, 0.02, 0.36, 0x2f2c2e], [0.34, 0.66, 0.36, 0.76, 0xb09a7e], [0.3, 0.7, 0.68, 0.86, u ? 0xa59f90 : 0x51402f], [0.42, 0.58, 0.26, 0.38, 0xb9b2a0]]);
    p.box(u, 1.61, 0.03, 0.2, 0.045, 0.012, GOLD);
  }

  // One long bench for two, one cushion still dented, the lesson's sheets on the rug.
  const b = r.one('duet bench');
  b.legs(b.w, b.d, 0.36, 0.06, EBONY, 0.03); b.box(0, 0.34, b.d / 2, b.w, 0.07, b.d, 0x4a3022, 'planks');
  for (const s of [-1, 1]) { b.soft(s * b.w / 4, 0.41, b.d / 2, b.w / 2 - 0.02, 0.09, b.d - 0.02, s < 0 ? 0x6d5a5f : 0x5e4d53, 0.03); b.cyl(s * b.w / 4, 0.5, b.d / 2, 0.018, 0.008, 'y', GOLD, 'flat', 6); }
  for (const [x, z, a] of [[4.0, 23.2, 0.4], [4.3, 25.3, -0.5], [4.9, 24.4, 1.2], [5.5, 25.1, 0.2], [3.9, 25.7, 2.4]] as const) sheet(k, x, z, a, 0.22, 0.3, PAPER, 0.021);

  const m = r.one('metronome stand');
  for (let i = 0; i < 3; i++) m.box(Math.sin(i * TAU / 3) * 0.1, 0, m.d / 2 + Math.cos(i * TAU / 3) * 0.1, 0.05, 0.04, 0.22, EBONY, 'planks', { ry: i * TAU / 3 });
  m.rings(0, 0.03, m.d / 2, [[0, 0.09, 0.09], [0.2, 0.06, 0.06], [0.34, 0.11, 0.11], [0.46, 0.06, 0.06], [0.64, 0.12, 0.12]], 0x4a3022, 'planks'); m.rings(0, 0.67, m.d / 2, [[0, m.w - 0.06, m.d - 0.06], [0.03, m.w, m.d], [0.05, m.w, m.d]], EBONY, 'planks', 0.5);
  m.rings(0, 0.72, m.d / 2, [[0, 0.2, 0.18], [0.03, 0.2, 0.18], [0.031, 0.17, 0.15], [0.28, 0.07, 0.07], [0.31, 0.03, 0.03]], 0x7a5132, 'planks', 0.1);
  m.box(0, 0.76, m.d / 2 + 0.07, 0.08, 0.2, 0.012, P.cream, 'flat', { rx: -0.16 }); m.bar(0, 0.77, 0.075, 0.99, m.d / 2 + 0.083, 0.01, GOLD); m.box(0.05, 0.91, m.d / 2 + 0.085, 0.035, 0.03, 0.016, GOLD);

  // Sheet music by the yard, and a violin nobody came back for.
  const c = r.one('music cabinet');
  c.box(0, 0, c.d / 2, c.w, 0.1, c.d - 0.03, EBONY, 'planks'); c.box(0, 0.1, 0.02, c.w - 0.06, c.h - 0.15, 0.03, 0x33241c, 'planks'); c.box(0, c.h - 0.06, c.d / 2, c.w, 0.06, c.d, 0x4a3022, 'planks');
  for (let i = 0; i < 4; i++) c.box((i / 3 - 0.5) * (c.w - 0.06), 0.1, c.d / 2 - 0.01, 0.06, c.h - 0.16, c.d - 0.03, 0x4a3022, 'planks');
  for (let row = 0; row < 4; row++) {
    const y = 0.1 + row * 0.4; c.box(0, y, c.d / 2 - 0.01, c.w - 0.06, 0.04, c.d - 0.05, 0x4a3022, 'planks');
    for (let q = 0; q < 3; q++) {
      const u = (q - 1) * (c.w - 0.06) / 3;
      if (row === 0) { c.box(u, y + 0.05, c.d - 0.04, 0.68, 0.33, 0.025, EBONY, 'planks'); c.box(u, y + 0.2, c.d - 0.022, 0.16, 0.03, 0.02, GOLD); }
      else if ((row + q) % 4 === 1) for (let i = 0; i < 6; i++) c.box(u + (i % 2) * 0.02, y + 0.04 + i * 0.03, 0.22, 0.5 - i * 0.02, 0.026, 0.3, [PAPER, 0x8d8468, 0x7a6a60][i % 3]);
      else c.books(u - 0.33, y + 0.04, 0.22, (row + q) % 3 ? 0.66 : 0.48, 0.3, [0x8d8468, 0x6a4a44, PAPER, P.slateDark, 0x6c6452, P.ochre], 0.33);
    }
  }
  c.soft(0.42, c.h, 0.22, 0.95, 0.12, 0.3, 0x3a3034, 0.04, undefined, 'grunge'); for (const s of [-1, 1]) c.box(0.42 + s * 0.26, c.h + 0.05, 0.375, 0.05, 0.04, 0.012, GOLD);
  const v = r.on('w', 30.2);
  v.rings(0, 1.28, 0.05, [[0, 0.16, 0.05], [0.05, 0.27, 0.06], [0.13, 0.27, 0.06], [0.2, 0.16, 0.06], [0.28, 0.22, 0.06], [0.34, 0.2, 0.06], [0.38, 0.08, 0.05]], 0x8a4f2a, 'planks', 0.3);
  v.box(0, 1.44, 0.095, 0.035, 0.46, 0.02, BLACK); v.box(0, 1.36, 0.09, 0.06, 0.06, 0.012, EBONY); v.rings(0, 1.89, 0.08, [[0, 0.04, 0.04], [0.06, 0.07, 0.06], [0.1, 0.03, 0.03]], 0x6a3d22); v.box(0, 1.98, 0.025, 0.12, 0.04, 0.05, EBONY, 'planks');
  v.bar(0.24, 1.25, 0.3, 1.95, 0.03, 0.014, 0x7a5132);

  const day = r.one('daybed');
  day.legs(day.w, day.d, 0.2, 0.08, EBONY, 0.02); day.box(0, 0.16, day.d / 2, day.w, 0.12, day.d, 0x4a3022, 'planks');
  day.soft(0, 0.27, day.d / 2, day.w - 0.1, 0.2, day.d - 0.04, 0x85776a, 0.05); day.drape(-0.25, 0.2, day.d / 2 + 0.03, 1.1, 0.29, day.d - 0.06, 0x6b5662, 0.02);
  for (const s of [-1, 1]) { day.box(s * (day.w / 2 - 0.03), 0.16, day.d / 2, 0.06, 0.44, day.d, 0x4a3022, 'planks'); day.cyl(s * (day.w / 2 - 0.17), 0.56, day.d / 2, 0.11, day.d - 0.12, 'v', s < 0 ? 0x7a5d66 : 0x9a8662, 'fabric', 10); }
  for (const u of [-0.45, 0.12, 0.55]) day.soft(u, 0.42, 0.13, 0.46, 0.28, 0.16, u > 0.4 ? 0x9a8662 : 0x66505a, 0.06, { rx: -0.2 });
  day.pic(0, 1.72, 1.35, 0.86, EBONY, 0x8a8c84, [[0, 1, 0, 0.3, 0x5b5f4d], [0.08, 0.3, 0.24, 0.72, 0x4b4a45], [0.3, 0.46, 0.28, 0.56, 0x6a5d50], [0.62, 0.94, 0.26, 0.42, 0x75714f], [0.7, 0.8, 0.66, 0.82, 0xb8a57c]]);

  const q = r.one('record console');
  q.legs(q.w, q.d, 0.16, 0.05, EBONY, 0.04); q.box(0, 0.16, q.d / 2 - 0.01, q.w, q.h - 0.2, q.d - 0.02, 0x4a3022, 'planks'); q.box(0, q.h - 0.04, q.d / 2, q.w, 0.04, q.d, P.oak, 'planks');
  for (const s of [-1, 1]) { q.box(s * 0.52, 0.24, q.d - 0.015, 0.44, 0.48, 0.02, 0x8d7d5f, 'fabric'); for (let i = 0; i < 5; i++) q.box(s * 0.52 + (i - 2) * 0.09, 0.24, q.d - 0.004, 0.018, 0.48, 0.008, EBONY, 'planks'); }
  q.box(0, 0.24, q.d - 0.015, 0.5, 0.48, 0.015, BLACK); q.books(-0.24, 0.25, q.d - 0.12, 0.48, 0.22, [P.ochre, 0x6a4a44, P.slateDark, PAPER], 0.42);
  q.box(0, q.h, q.d / 2, 0.52, 0.09, 0.4, EBONY, 'planks'); q.cyl(-0.05, q.h + 0.1, q.d / 2, 0.16, 0.02, 'y', BLACK, 'flat', 16); q.cyl(-0.05, q.h + 0.112, q.d / 2, 0.055, 0.006, 'y', P.ochre, 'flat', 8); q.bar(0.2, q.h + 0.12, 0.06, q.h + 0.12, q.d / 2 + 0.05, 0.02, P.steel);
  q.box(0, q.h + 0.09, 0.055, 0.52, 0.38, 0.03, 0x4a3022, 'planks', { rx: -0.08 });
  for (const s of [-1, 1]) { q.rings(s * 0.58, q.h, 0.22, [[0, 0.15, 0.15], [0.06, 0.06, 0.06], [0.24, 0.05, 0.05]], GOLD); q.rings(s * 0.58, q.h + 0.22, 0.22, [[0, 0.3, 0.3], [0.2, 0.2, 0.2]], 0xb3a383, 'fabric', 0.5); }
  q.pic(0, 1.83, 1.1, 0.72, EBONY, 0xb7ac8f, [[0.08, 0.92, 0.3, 0.33, 0x6b6558], [0.08, 0.92, 0.42, 0.45, 0x6b6558], [0.08, 0.92, 0.54, 0.57, 0x6b6558], [0.08, 0.92, 0.66, 0.69, 0x6b6558], [0.22, 0.3, 0.36, 0.48, EBONY], [0.28, 0.3, 0.44, 0.78, EBONY], [0.48, 0.56, 0.48, 0.6, EBONY], [0.54, 0.56, 0.54, 0.86, EBONY], [0.74, 0.82, 0.24, 0.36, 0x7a5d66], [0.8, 0.82, 0.32, 0.64, 0x7a5d66]]);

  const s = r.one('listening chair'); sofa(s, s.w, s.d, 1, 0x65565a, 0x716265, EBONY, s.h);
  s.soft(0.02, 0.46, s.d - 0.3, 0.4, 0.05, 0.3, 0x9a8662, 0.02);

  // Six pupils in a neat grid, and the lesson on the blackboard.
  const e = r.on('e', 29.5);
  for (let i = 0; i < 6; i++) e.pic((i % 3 - 1) * 0.6, i < 3 ? 1.98 : 1.38, 0.42, 0.5, i % 2 ? EBONY : 0x7a5132, 0x8f8874, [[0.2, 0.8, 0, 0.4, [0x5b6a72, 0x7a5d66, 0x6c7152][i % 3]], [0.34, 0.66, 0.38, 0.74, 0xb59d80], [0.3, 0.7, 0.68, 0.84, [0x3b2c22, 0x6d5132, 0x2b2624][(i + 1) % 3]]], i === 4 ? -0.09 : 0);
  const bb = r.on('s', 9.15);
  bb.pic(0, 1.58, 1.9, 1.1, 0x7a5132, 0x2c3633); for (let i = 0; i < 5; i++) bb.box(0, 1.42 + i * 0.09, 0.062, 1.6, 0.011, 0.004, 0x9a9e94);
  for (const [u, n] of [[-0.5, 0], [-0.24, 2], [0.02, 3], [0.28, 4], [0.54, 2]] as const) { bb.box(u, 1.4 + n * 0.09, 0.063, 0.1, 0.06, 0.006, 0xc4c4b6, 'flat', { rz: 0.3 }); bb.box(u + 0.045, 1.44 + n * 0.09, 0.063, 0.014, 0.25, 0.006, 0xc4c4b6); }
  bb.box(0, 1.0, 0.07, 1.6, 0.03, 0.1, 0x7a5132, 'planks'); for (const u of [-0.5, -0.36, 0.4]) bb.box(u, 1.03, 0.08, 0.08, 0.018, 0.02, PAPER); bb.box(0.12, 1.03, 0.08, 0.16, 0.04, 0.06, 0x7a5d66, 'fabric');
  const clock = r.on('s', 4.2); clock.disc(0, 1.9, 0.012, 0.42, 0.05, EBONY); clock.disc(0, 1.9, 0.062, 0.33, 0.01, P.cream); clock.bar(0, 1.9, 0, 2.03, 0.078, 0.016, BLACK); clock.bar(0, 1.9, 0.08, 1.86, 0.078, 0.02, BLACK);
  damp(k, '-z', 3.6, 2.9, 33.88, 1.6, 0.8, 0x83776a, 2);
}

/** 2B, birthday lunch. Duck-egg paint over cream boards. Signature: one long table, a red runner and a place left bare. */
export function birthdayFlat(L: Level, plan: FloorPlan) {
  const r = roomOf(L, plan, '2B'), k = L.kit, EGG = 0x7f948e, CREAM = 0xa39b80, TRIM = 0x8a8268, WOOD = 0x8a6a42, RED = 0x86302a;
  const HATS = [0xb08a3c, 0x5d7f86, 0x9a6a50, 0x74845a, 0x8a6a7c];
  r.shell({ wall: EGG, low: CREAM, h: 0.84, lowFinish: 'planks', trim: TRIM });
  for (const f of r.windows()) drapes(f, 0xa08a52, P.oak, 0.06, 0xb9ae90);
  const t = r.one('long party table'), cx = 19, cz = 27.65;
  k.rug(cx, cz, 6.2, 4.3, 0x5c6f6c, 0xa39572); for (const s of [-1, 1]) k.box(cx, 0.019, cz + s * 1.75, 5.5, 0.003, 0.09, 0xa39572, 'fabric');

  // Table: cloth to the knee, the runner over it end to end, a cake, and five of six places laid.
  for (const s of [-1, 1]) for (const v of [0.28, t.d - 0.28]) t.box(s * (t.w / 2 - 0.3), 0, v, 0.1, 0.72, 0.1, WOOD, 'planks');
  t.box(0, 0.7, t.d / 2, t.w - 0.06, 0.05, t.d - 0.06, WOOD, 'planks'); t.box(0, 0.752, t.d / 2, t.w, 0.018, t.d, 0xc3baa0, 'fabric');
  const n = 26;
  for (const v of [0.012, t.d - 0.012]) for (let i = 0; i < n; i++) t.box((i + 0.5 - n / 2) * t.w / n, 0.47 + (i % 2) * 0.012, v, t.w / n - 0.004, 0.285, i % 2 ? 0.02 : 0.012, i % 2 ? 0xb9b096 : 0xc3baa0, 'fabric');
  for (const s of [-1, 1]) for (let i = 0; i < 9; i++) t.box(s * (t.w / 2 - 0.01), 0.47 + (i % 2) * 0.012, (i + 0.5) * t.d / 9, i % 2 ? 0.02 : 0.012, 0.285, t.d / 9 - 0.004, i % 2 ? 0xb9b096 : 0xc3baa0, 'fabric');
  t.box(0, 0.771, t.d / 2, t.w, 0.006, 0.38, RED, 'fabric'); for (const s of [-1, 1]) { t.box(s * (t.w / 2 - 0.004), 0.4, t.d / 2, 0.012, 0.375, 0.38, RED, 'fabric'); t.box(s * (t.w / 2 - 0.004), 0.43, t.d / 2, 0.016, 0.03, 0.38, P.ochre, 'fabric'); }
  for (const s of [-1, 1]) t.box(0, 0.777, t.d / 2 + s * 0.16, t.w, 0.002, 0.018, P.ochre, 'fabric');
  const y = 0.772;
  for (const [i, x, side] of [[0, 17.5, 1], [1, 19, 1], [2, 20.5, 1], [3, 17.5, -1], [4, 19, -1]] as const) {
    const u = cx - x, v = side > 0 ? 0.3 : t.d - 0.3;      // the frame faces south: u runs west
    t.cyl(u, y + 0.012, v, 0.15, 0.022, 'y', 0xd4ccb6, 'flat', 14, 0.17); t.cyl(u, y + 0.026, v, 0.1, 0.006, 'y', 0xaeb5ab, 'flat', 12);
    if (i !== 2) { t.box(u + 0.02, y + 0.028, v, 0.1, 0.045, 0.08, 0x8a5c40, 'fabric', { ry: i }); t.box(u + 0.02, y + 0.073, v, 0.1, 0.018, 0.08, P.ivory, 'flat', { ry: i }); }
    for (const [o, h] of [[-0.23, 0.02], [0.23, 0.02], [0.27, 0.016]] as const) t.box(u + o, y, v, h, 0.008, 0.2, P.steel);
    t.rings(u - 0.24, y, v + side * 0.17, [[0, 0.06, 0.06], [0.11, 0.08, 0.08]], [0x9fb0aa, 0xb5a06a, 0x9fb0aa][i % 3]);
    if (i === 1 || i === 3) t.cyl(u + 0.36, y + 0.09, v + side * 0.1, 0.06, 0.18, 'y', HATS[i], 'flat', 8, 0.005); else t.put(cone(), u + 0.36, y + 0.055, v + side * 0.06, HATS[i], 'flat', Math.PI / 2, i * 2);
    t.box(u + 0.23, y, v, 0.11, 0.006, 0.22, HATS[(i + 2) % 5], 'fabric');
  }
  // The bare place: only a name card, turned face down.
  t.box(cx - 20.5, y, t.d - 0.3, 0.13, 0.004, 0.08, P.ivory, 'flat', { ry: 0.2 });
  t.cyl(0, y + 0.06, t.d / 2, 0.07, 0.12, 'y', 0xaeb5ab); t.cyl(0, y + 0.13, t.d / 2, 0.25, 0.02, 'y', 0xaeb5ab, 'flat', 16);
  t.cyl(0, y + 0.21, t.d / 2, 0.21, 0.14, 'y', 0xd8cdb0, 'flat', 16); t.cyl(0, y + 0.283, t.d / 2, 0.215, 0.02, 'y', 0xa77f74, 'flat', 16); t.cyl(0, y + 0.34, t.d / 2, 0.13, 0.11, 'y', 0xd8cdb0, 'flat', 14); t.cyl(0, y + 0.4, t.d / 2, 0.135, 0.018, 'y', 0xa77f74, 'flat', 14);
  t.box(0.14, y + 0.142, t.d / 2 + 0.14, 0.13, 0.13, 0.16, 0x6a4432, 'fabric', { ry: 0.78 });     // the one slice taken
  for (let i = 0; i < 7; i++) { const a = i * TAU / 7; t.box(Math.cos(a) * 0.09, y + 0.408, t.d / 2 + Math.sin(a) * 0.09, 0.014, 0.05 + (i % 3) * 0.02, 0.014, HATS[i % 5]); }
  for (const [u, c] of [[-0.95, 0x9fb0aa], [0.95, 0x9a6a50]] as const) { t.rings(u, y, t.d / 2, [[0, 0.16, 0.16], [0.07, 0.32, 0.32], [0.09, 0.32, 0.32]], c); for (let i = 0; i < 6; i++) t.ball(u + Math.cos(i * 1.1) * 0.09, y + 0.1, t.d / 2 + Math.sin(i * 1.1) * 0.09, 0.09, 0.09, 0.09, [0xb08a3c, 0x8a6a42, 0x74845a][i % 3]); }
  t.rings(-0.5, y, t.d / 2 - 0.02, [[0, 0.12, 0.12], [0.1, 0.17, 0.17], [0.22, 0.09, 0.09], [0.26, 0.12, 0.12]], 0xb5a06a); t.box(-0.61, y + 0.08, t.d / 2 - 0.02, 0.03, 0.13, 0.03, 0xb5a06a);
  for (const u of [-1.55, 1.5]) { t.cyl(u, y + 0.02, t.d / 2, 0.05, 0.03, 'y', GOLD, 'flat', 8); t.cyl(u, y + 0.12, t.d / 2, 0.015, 0.2, 'y', P.ivory, 'flat', 6); }

  r.all('dining chair').forEach((c, i) => {
    const { w, d, h } = c, seat = [0x5d7f86, 0x74845a, 0x9a6a50, 0xa08a52, 0x8a6a7c][i];
    for (const s of [-1, 1]) { c.box(s * (w / 2 - 0.05), 0, 0.035, 0.055, h, 0.055, WOOD, 'planks'); c.box(s * (w / 2 - 0.05), 0, d - 0.05, 0.05, 0.43, 0.05, WOOD, 'planks'); c.box(s * (w / 2 - 0.05), 0.16, d / 2, 0.03, 0.035, d - 0.1, WOOD, 'planks'); }
    c.box(0, 0.42, d / 2, w, 0.045, d, WOOD, 'planks'); c.soft(0, 0.463, d / 2 + 0.02, w - 0.08, 0.05, d - 0.1, seat, 0.02);
    c.box(0, h - 0.13, 0.035, w, 0.13, 0.05, WOOD, 'planks'); for (const s of [-1, 0, 1]) c.box(s * 0.13, 0.46, 0.035, 0.035, h - 0.58, 0.025, WOOD, 'planks');
  });

  k.rug(26.55, 31.35, 2.5, 3.3, 0x7f7a66, 0x5d7f86);

  // Bunting from wall to wall over the table, and three balloons left against the ceiling.
  for (const [x, sag] of [[17.1, 0.3], [20.9, 0.42]] as const) {
    let py = 0, pz = 0;
    for (let i = 0; i <= 20; i++) {
      const s = i / 20, z = 22.18 + s * 11.64, yy = 2.82 - sag * 4 * s * (1 - s);
      if (i) k.box(x, (yy + py) / 2 - 0.006, (z + pz) / 2, 0.012, 0.012, Math.hypot(z - pz, yy - py) + 0.01, 0xb9ae90, 'flat', { rx: -Math.atan2(yy - py, z - pz) });
      if (i > 0 && i < 20) k.rings(x, yy - 0.24, z, [[0, 0.012, 0.012], [0.23, 0.014, 0.24]], HATS[i % 5], 'fabric', 0.05);
      py = yy; pz = z;
    }
  }
  for (const [x, z, c] of [[22.6, 26.6, 0xb08a3c], [22.95, 26.95, 0x5d7f86], [22.5, 27.05, 0x8a6a7c]] as const) { k.rings(x, 2.6, z, [[0, 0.05, 0.05], [0.09, 0.2, 0.2], [0.22, 0.3, 0.3], [0.33, 0.24, 0.24], [0.39, 0.1, 0.1]], c, 'flat', 0.55); k.box(x, 2.15, z, 0.008, 0.46, 0.008, 0xb9ae90); }

  // West wall: buffet with the presents, icebox with a child's drawings, coats by the door.
  const b = r.one('buffet'); counter(b, { body: 0x6f7f74, front: 0x7f9084, top: 0x9a8f78, pull: GOLD }, null, 0);
  for (const [u, w, h, d, c, rib] of [[-1.35, 0.42, 0.26, 0.4, 0x5d7f86, 0xb9ae90], [-0.93, 0.3, 0.38, 0.3, 0xa08a52, 0x9a6a50], [-1.3, 0.28, 0.16, 0.26, 0x8a6a7c, 0xb08a3c]] as const) {
    const yy = b.h + (u === -1.3 ? 0.26 : 0); b.box(u, yy, 0.32, w, h, d, c, 'fabric'); b.box(u, yy, 0.32, 0.045, h + 0.006, d + 0.008, rib); b.box(u, yy, 0.32, w + 0.008, h + 0.006, 0.045, rib);
    for (const s of [-1, 1]) b.soft(u + s * 0.055, yy + h, 0.32, 0.1, 0.05, 0.07, rib, 0.02, { rz: s * 0.4 });
  }
  b.rings(0.1, b.h, 0.34, [[0, 0.2, 0.2], [0.05, 0.12, 0.12], [0.1, 0.36, 0.36], [0.24, 0.46, 0.46], [0.25, 0.42, 0.42]], 0x9fb0aa); b.cyl(0.1, b.h + 0.235, 0.34, 0.19, 0.01, 'y', 0x7a4a38, 'flat', 12);
  for (let i = 0; i < 6; i++) b.cyl(0.62 + (i % 3) * 0.12, b.h + 0.05, 0.26 + (i > 2 ? 0.14 : 0), 0.045, 0.1, 'y', 0xb5a06a, 'flat', 8);
  for (let i = 0; i < 6; i++) b.cyl(1.4, b.h + 0.012 + i * 0.02, 0.33, 0.13, 0.016, 'y', i % 2 ? 0xd4ccb6 : 0xaeb5ab, 'flat', 12);
  for (const [i, c] of [[0, 0x6c7f86], [1, 0x9a8a60], [2, 0x7c7066]] as const) b.pic((i - 1) * 0.98, 1.78, 0.78, 0.6, WOOD, 0xb7b199, [[0.06, 0.94, 0.06, 0.3, 0x6b7259], [0.16, 0.36, 0.2, 0.7, c], [0.2, 0.32, 0.66, 0.84, 0xb59d80], [0.42, 0.6, 0.2, 0.6, 0x8a6a7c], [0.45, 0.57, 0.56, 0.74, 0xb59d80], [0.68, 0.82, 0.2, 0.5, 0xb08a3c], [0.7, 0.8, 0.46, 0.62, 0xb59d80]]);
  const ice = r.one('icebox'); fridge(ice, 0xb7b9a6, 0x6d7268);
  for (const [u, yy, w, h, c, a] of [[-0.15, 1.02, 0.24, 0.3, 0xb5a06a, 0.06], [0.08, 0.84, 0.2, 0.16, 0x9fb0aa, -0.1], [-0.18, 0.62, 0.2, 0.26, P.ivory, -0.04]] as const) { ice.box(u, yy, ice.d - 0.018, w, h, 0.006, c, 'flat', { rz: a }); ice.box(u, yy + h * 0.2, ice.d - 0.014, w * 0.5, h * 0.4, 0.005, 0x74845a, 'flat', { rz: a }); }
  const cs = r.one('coat stand');
  for (let i = 0; i < 4; i++) cs.box(Math.cos(i * TAU / 4 + 0.78) * 0.13, 0, cs.d / 2 + Math.sin(i * TAU / 4 + 0.78) * 0.13, 0.3, 0.05, 0.05, P.walnut, 'planks', { ry: -(i * TAU / 4 + 0.78) });
  cs.cyl(0, 0.84, cs.d / 2, 0.028, 1.64, 'y', P.walnut, 'planks', 8); cs.ball(0, 1.67, cs.d / 2, 0.09, 0.07, 0.09, P.walnut);
  for (const [i, c, len] of [[0, 0x55606a, 0.95], [1, 0x7a6a4a, 0.8], [2, 0x8a6a7c, 0.55]] as const) {
    const a = i * 2.1 - 0.9, u = Math.sin(a) * 0.15, v = cs.d / 2 + Math.cos(a) * 0.15; cs.box(u * 0.6, 1.5, cs.d / 2 + (v - cs.d / 2) * 0.6, 0.02, 0.02, 0.22, GOLD, 'flat', { ry: a });
    cs.rings(u, 1.52 - len, v, [[0, 0.32, 0.15], [len * 0.6, 0.26, 0.13], [len - 0.06, 0.28, 0.12], [len, 0.1, 0.06]], c, 'fabric', 0.4, { ry: a });
  }

  const sink = r.one('sink counter'); counter(sink, { body: 0x6f7f74, front: 0x7f9084, top: 0x9a8f78, pull: GOLD }, 0, 0.4);
  sink.rings(-1.2, sink.h, 0.36, [[0, 0.3, 0.3], [0.2, 0.36, 0.36], [0.22, 0.36, 0.36]], P.steel); sink.box(-1.2, sink.h + 0.22, 0.36, 0.05, 0.03, 0.05, BLACK); for (let i = 0; i < 5; i++) sink.box(0.62 + i * 0.07, sink.h + 0.02, 0.34, 0.02, 0.22, 0.22, i % 2 ? 0xd4ccb6 : 0xaeb5ab); sink.box(0.76, sink.h, 0.34, 0.42, 0.02, 0.32, P.steel);
  sink.box(1.3, sink.h, 0.34, 0.4, 0.03, 0.28, P.oak, 'planks'); sink.soft(1.3, sink.h + 0.03, 0.34, 0.26, 0.1, 0.14, 0x9a6d3e, 0.04); sink.box(1.12, sink.h + 0.03, 0.36, 0.02, 0.02, 0.2, P.steel);
  sink.box(0, 1.72, 0.13, 3.1, 0.045, 0.24, WOOD, 'planks'); for (const s of [-1, 0, 1]) sink.box(s * 1.35, 1.56, 0.08, 0.04, 0.16, 0.14, WOOD, 'planks');
  for (let i = 0; i < 9; i++) sink.rings(-1.3 + i * 0.32, 1.765, 0.13, i % 3 === 2 ? [[0, 0.16, 0.16], [0.2, 0.16, 0.16], [0.21, 0.18, 0.18], [0.25, 0.18, 0.18]] : [[0, 0.09, 0.09], [0.12, 0.13, 0.13]], [0xd4ccb6, 0x5d7f86, 0xa08a52][i % 3]);
  sink.box(0, 2.17, 0.02, 1.9, 0.34, 0.012, 0xc3baa0, 'fabric'); for (let i = 0; i < 9; i++) sink.box(-0.8 + i * 0.2, 2.23, 0.028, 0.12, 0.22 - (i % 3) * 0.03, 0.006, HATS[i % 5]);

  const hc = r.one('high chair');
  for (const s of [-1, 1]) for (const [v, e] of [[0.06, -1], [hc.d - 0.06, 1]] as const) hc.box(s * (hc.w / 2 - 0.09), 0, v, 0.05, 0.62, 0.05, WOOD, 'planks', { rz: s * 0.07, rx: e * -0.02 });
  hc.box(0, 0.22, hc.d - 0.1, hc.w - 0.16, 0.04, 0.12, WOOD, 'planks'); hc.box(0, 0.58, 0.27, 0.5, 0.05, 0.46, WOOD, 'planks'); hc.soft(0, 0.62, 0.27, 0.42, 0.06, 0.38, 0xa08a52, 0.02);
  hc.box(0, 0.62, 0.05, 0.5, hc.h - 0.62, 0.05, 0x8f9a86, 'planks'); for (const s of [-1, 1]) hc.box(s * 0.26, 0.76, 0.28, 0.04, 0.04, 0.46, WOOD, 'planks');
  hc.box(0, 0.79, hc.d - 0.15, hc.w - 0.04, 0.03, 0.29, 0xc3baa0, 'planks'); hc.rings(-0.14, 0.82, hc.d - 0.15, [[0, 0.1, 0.1], [0.06, 0.17, 0.17]], 0x5d7f86); hc.box(0.2, 0.82, hc.d - 0.13, 0.02, 0.01, 0.15, P.steel); hc.ball(0.1, 0.845, hc.d - 0.1, 0.05, 0.05, 0.05, 0x9a6a50);

  const st = r.one('corner settee'); sofa(st, st.w, st.d, 3, 0x5f7678, 0x6f8787, P.walnut, st.h);
  for (const [u, c] of [[-1, 0xa08a52], [0.95, 0x9a6a50]] as const) st.soft(u, 0.47, 0.45, 0.42, 0.36, 0.14, c, 0.06, { rx: -0.25 }); st.soft(0.05, 0.46, 0.66, 0.6, 0.05, 0.5, 0xb9ae90, 0.02);
  st.pic(0, 1.75, 1.8, 0.9, WOOD, 0x9fb0aa, [[0, 1, 0, 0.34, 0x7f8a5e], [0.1, 0.34, 0.3, 0.52, 0x9a6a50], [0.14, 0.3, 0.52, 0.62, 0x6a4a3a], [0.5, 0.56, 0.3, 0.6, 0x5a4634], [0.42, 0.66, 0.54, 0.86, 0x66754d], [0.78, 0.9, 0.7, 0.86, 0xb5a06a]]);
  const sb = r.one('sideboard'); sideboard(sb, WOOD, 0x75583a, 2);
  sb.rings(0.7, sb.h, 0.26, [[0, 0.14, 0.14], [0.14, 0.24, 0.24], [0.26, 0.1, 0.1], [0.32, 0.15, 0.15]], 0x5d7f86); for (let i = 0; i < 7; i++) { const a = i * 0.9; sb.bar(0.7, sb.h + 0.3, 0.7 + Math.cos(a) * 0.14, sb.h + 0.56 + (i % 3) * 0.05, 0.26 + (i % 2) * 0.05, 0.013, 0x5a5a3a); sb.ball(0.7 + Math.cos(a) * 0.15, sb.h + 0.58 + (i % 3) * 0.05, 0.26 + (i % 2) * 0.05, 0.1, 0.07, 0.1, i % 2 ? 0x8a6a5c : 0x9a8a60); }
  for (const [u, w] of [[-0.75, 0.2], [-0.45, 0.26], [-0.1, 0.2]] as const) { sb.box(u, sb.h, 0.22, w, w * 1.25, 0.025, GOLD, 'flat', { rx: -0.12 }); sb.box(u, sb.h + 0.025, 0.237, w - 0.05, w * 1.25 - 0.05, 0.01, 0x8b8a80, 'flat', { rx: -0.12 }); }
  sb.disc(0, 1.88, 0.012, 0.8, 0.035, WOOD); sb.disc(0, 1.88, 0.047, 0.68, 0.012, 0x71868a);
  // Toy chest: the middle of the lid stays clear for the note.
  const tc = r.one('toy chest');
  tc.box(0, 0.03, tc.d / 2, tc.w - 0.04, tc.h - 0.09, tc.d - 0.04, 0x6f8787, 'planks'); tc.box(0, tc.h - 0.06, tc.d / 2, tc.w, 0.06, tc.d, WOOD, 'planks'); for (const s of [-1, 1]) { tc.box(s * (tc.w / 2 - 0.04), 0, tc.d / 2, 0.08, tc.h - 0.06, tc.d, WOOD, 'planks'); tc.box(s * 0.3, 0.16, tc.d - 0.015, 0.22, 0.22, 0.02, s < 0 ? 0xb08a3c : 0x9a6a50, 'planks'); }
  tc.box(0, 0.38, tc.d - 0.012, 0.12, 0.09, 0.024, GOLD);
  const bear = (u: number, c: number) => { tc.ball(u, tc.h + 0.11, 0.25, 0.2, 0.24, 0.18, c, 'fabric'); tc.ball(u, tc.h + 0.29, 0.26, 0.17, 0.16, 0.16, c, 'fabric'); for (const s of [-1, 1]) { tc.ball(u + s * 0.07, tc.h + 0.37, 0.25, 0.06, 0.06, 0.04, c, 'fabric'); tc.ball(u + s * 0.08, tc.h + 0.045, 0.36, 0.08, 0.08, 0.17, c, 'fabric'); tc.box(u + s * 0.035, tc.h + 0.3, 0.342, 0.02, 0.02, 0.01, BLACK); } };
  bear(-0.62, 0x8a6a42); for (let i = 0; i < 3; i++) tc.box(0.6 + (i === 2 ? 0 : (i - 0.5) * 0.17), tc.h + (i === 2 ? 0.15 : 0), 0.3, 0.15, 0.15, 0.15, HATS[i], 'planks', { ry: i * 0.25 });
  const grow = r.on('s', 24.1); grow.box(0, 0.95, 0.022, 0.2, 1.05, 0.012, 0xc3baa0); for (let i = 0; i < 10; i++) grow.box(-0.05 + (i % 2) * 0.02, 1 + i * 0.1, 0.031, 0.1 - (i % 2) * 0.04, 0.012, 0.006, 0x6b6558); for (const [yy, c] of [[1.12, 0x5d7f86], [1.33, 0xb08a3c], [1.58, 0x9a6a50]] as const) grow.box(0.06, yy, 0.032, 0.07, 0.03, 0.006, c);
  const s1 = r.on('s', 14.6); s1.pic(0, 1.75, 1.5, 0.95, WOOD, 0xb7b199, [[0.04, 0.96, 0.05, 0.36, 0x9a8a60], [0.12, 0.44, 0.24, 0.56, 0x5d7f86], [0.36, 0.7, 0.2, 0.7, 0x9a6a50], [0.66, 0.88, 0.22, 0.46, 0x74845a]]);
  // Streamers and confetti trodden flat on their way to the door.
  for (let i = 0; i < 40; i++) k.box(18.4 + Math.sin(i * 2.4) * (1 + i * 0.09), 0.021, 24.6 + Math.cos(i * 1.7) * (0.6 + i * 0.04), 0.05, 0.003, 0.05, HATS[i % 5], 'flat', { ry: i });
  ribbon(k, [[18.2, 25.6], [18.9, 25.1], [18.3, 24.5], [19.1, 23.9], [18.8, 23.2], [19.3, 22.6]], 0.024, 0.045, 0xb08a3c);
  damp(k, '-x', 28.88, 2.9, 28.2, 2.2, 0.9, 0x6b7e78, 4);
}

/** 2C, fish keeper. Sea-dark tiles and grey plaster. Signature: the bow-front tank, its water gone green. */
export function fishFlat(L: Level, plan: FloorPlan) {
  const r = roomOf(L, plan, '2C'), k = L.kit, DEEP = 0x2f4a4a, GREY = 0x75827f, TRIM = 0x3a4546, STEEL = 0x66716f;
  r.shell({ wall: GREY, low: DEEP, h: 0.84, lowFinish: 'tiles', trim: TRIM, rail: 0x5d7a76 });
  for (const f of r.windows()) blind(f, 0x7d8a72, 0.2);
  k.box(33.5, 0, 28, 8.8, 0.007, 11.8, 0x465352, 'tiles');
  // Rubber matting in front of the tank, and the water that came out of it.
  k.box(35.85, 0.004, 28.5, 1.9, 0.008, 4.4, 0x2e3434, 'grunge'); for (const s of [-1, 1]) k.box(35.85 + s * 0.92, 0.012, 28.5, 0.05, 0.003, 4.4, 0x59625c);
  stain(k, null, 36.1, 0.0135, 27.4, 1.5, 2.4, 0x3f5554, 2, 'flat'); stain(k, null, 35.0, 0.009, 25.2, 1.9, 1.1, 0x3a4643, 5, 'flat'); stain(k, null, 34.2, 0.009, 23.9, 0.7, 1, 0x3a4643, 3, 'flat');

  // The tank. Open to the front so the depth is real: gravel, weed and stones behind curved bars and streaks of shine.
  const t = r.one('bow-front aquarium'), { w, d, h } = t, side = d * 0.6, front = (u: number) => side + (d - 0.03 - side) * Math.cos(Math.PI * u / w), base = 0.56, lid = h - 0.14, n = 14;
  const bow = (y: number, hh: number, inset: number, color: number, back = 0.02) => {   // solid slab with the bowed front edge
    for (let i = 0; i < n; i++) { const u = (i + 0.5 - n / 2) * (w - inset * 2) / n, v = front(u) - inset; t.box(u, y, (back + v) / 2, (w - inset * 2) / n + 0.001, hh, v - back, color); }
  };
  const rim = (y: number, hh: number, color: number, thick = 0.03, out = 0) => {
    for (let i = 0; i < n; i++) { const a = (i - n / 2) * w / n, b = a + w / n, va = front(a) + out, vb = front(b) + out; t.box((a + b) / 2, y, (va + vb) / 2, Math.hypot(b - a, vb - va) + 0.01, hh, thick, color, 'flat', { ry: -Math.atan2(vb - va, b - a) }); }
  };
  bow(0, base, 0.02, 0x232627); rim(0, 0.1, 0x151718); rim(base - 0.05, 0.07, 0x151718, 0.045); rim(0.13, 0.36, 0x2b3031, 0.012);
  for (const u of [-0.75, 0, 0.75]) { t.box(u, 0.13, front(u) + 0.004, 0.014, 0.36, 0.022, 0x151718); t.box(u + 0.08, 0.3, front(u) + 0.004, 0.025, 0.12, 0.03, GOLD); }
  bow(base, 0.1, 0.03, 0x6d6a54); for (let i = 0; i < 18; i++) { const u = Math.sin(i * 12.9) * 1.35; t.ball(u, base + 0.105, 0.12 + (i * 37 % 100) / 100 * (front(u) - 0.22), 0.09, 0.05, 0.08, [0x7f7a60, 0x55574a, 0x8d8768][i % 3]); }
  t.box(0, base, 0.03, w - 0.04, lid - base, 0.03, 0x1d3b31); for (const [y0, y1, c] of [[0.1, 0.34, 0x162b24], [0.34, 0.58, 0x1c3b2e], [0.58, 0.76, 0x284d39]] as const) t.box(0, base + y0, 0.05, w - 0.06, y1 - y0, 0.012, c, 'grunge');
  for (const s of [-1, 1]) { t.box(s * (w / 2 - 0.02), base, side / 2, 0.02, lid - base, side, 0x1c382d); t.box(s * (w / 2 - 0.02), base, side, 0.04, lid - base, 0.04, 0x151718); }
  bow(base + 0.72, 0.012, 0.05, 0x3d644a, 0.05);                                            // scum on the water line, a hand below the lid
  rim(base + 0.7, 0.035, 0x4a7052, 0.006, -0.02);
  for (let i = 0; i < 15; i++) {                                                             // weed, each a leaning tapered blade
    const u = -1.3 + i * 0.186, v = 0.14 + (i * 7 % 5) * 0.06, hh = 0.3 + (i * 5 % 7) * 0.055; t.rings(u, base + 0.1, v, [[0, 0.05, 0.03], [hh * 0.5, 0.1, 0.04], [hh, 0.015, 0.015]], [0x4a7a48, 0x35603c, 0x647a3e][i % 3], 'fabric', 0.4, { rz: Math.sin(i * 2) * 0.14 });
  }
  for (const [u, v, a, b, c] of [[-0.75, 0.42, 0.42, 0.3, 0x59625c], [-0.5, 0.5, 0.26, 0.17, 0x6b7268], [0.86, 0.4, 0.5, 0.24, 0x4d5650]] as const) t.rings(u, base + 0.09, v, [[0, a, a * 0.7], [b * 0.5, a * 0.86, a * 0.66], [b, a * 0.4, a * 0.3]], c, 'grunge', 0.4);
  // A sunken arch, the keeper's joke.
  for (const s of [-1, 1]) t.box(0.2 + s * 0.16, base + 0.08, 0.42, 0.1, 0.26, 0.12, 0x8a8468, 'grunge'); t.box(0.2, base + 0.33, 0.42, 0.46, 0.08, 0.14, 0x8a8468, 'grunge'); t.rings(0.36, base + 0.41, 0.42, [[0, 0.13, 0.13], [0.13, 0.13, 0.13], [0.2, 0.02, 0.02]], 0x9a6a50);
  const fish = (f: Frame, u: number, y: number, v: number, s: number, c: number, belly: number, ry: number) => {
    const cs = Math.cos(ry), sn = Math.sin(ry); f.ball(u, y, v, 0.2 * s, 0.045 * s, 0.09 * s, c, 'flat', ry); f.ball(u, y + 0.012 * s, v, 0.14 * s, 0.045 * s, 0.05 * s, belly, 'flat', ry); f.box(u - cs * 0.12 * s, y - 0.008, v + sn * 0.12 * s, 0.07 * s, 0.014, 0.1 * s, c, 'flat', { ry: ry + 0.3 });
  };
  for (const [u, v, a, c] of [[-1.05, 0.5, 0.4, 0xb27a3c], [-0.35, 0.68, 2.6, 0x9aa28c], [0.3, 0.58, -0.7, 0xb27a3c], [0.75, 0.66, 0.2, 0x8a6a7c], [1.1, 0.4, 1.9, 0xb27a3c]] as const) fish(t, u, base + 0.745, v, 1, c, 0xc4bb9c, a);
  // Hood, with one flap lifted by whoever tried to net them.
  bow(lid + 0.05, h - lid - 0.05, 0.01, 0x232627); rim(lid, 0.05, 0x151718, 0.05);
  for (const u of [-0.75, 0.75]) t.box(u, h - 0.005, 0.35, 0.9, 0.012, 0.42, 0x343a3a); t.box(0, h - 0.004, 0.32, 0.4, 0.03, 0.24, STEEL);
  for (const [u, hh, tilt] of [[-1.0, 0.62, 0.42], [-0.9, 0.5, 0.42], [1.02, 0.4, 0.42]] as const) t.box(u, base + 0.13, front(u) - 0.006, 0.014, hh, 0.006, 0x55786a, 'flat', { rz: -tilt, ry: 0.12 * Math.sign(u) });

  // The rescue: two buckets with the last of the catch, a net across them, a wet towel.
  for (const [i, b] of r.all('bucket').entries()) {
    b.rings(0, 0, b.d / 2, [[0, 0.3, 0.3], [b.h - 0.03, b.w - 0.03, b.d - 0.03], [b.h - 0.03, b.w, b.d], [b.h, b.w, b.d]], i ? 0x5f7f86 : 0x8d8768, 'flat', 0.58);
    b.cyl(0, b.h + 0.002, b.d / 2, 0.19, 0.006, 'y', 0x3c5f56, 'flat', 12); fish(b, -0.03, b.h + 0.016, b.d / 2 + 0.03, 0.9, 0xb27a3c, 0xc4bb9c, 0.6 + i * 1.7); if (i) fish(b, 0.05, b.h + 0.016, b.d / 2 - 0.08, 0.7, 0x9aa28c, 0xc4bb9c, 2.3);
    for (let j = 0; j < 6; j++) { const a = j / 6 * Math.PI, e = (j + 1) / 6 * Math.PI; b.bar(Math.cos(a) * 0.22, b.h * 0.86 - Math.sin(a) * 0.2, Math.cos(e) * 0.22, b.h * 0.86 - Math.sin(e) * 0.2, b.d - 0.012, 0.012, P.steel); }
  }

  // Air pump on the stool: the hose runs to the tank, the power cable has been cut short of the wall.
  const s = r.one('low stool'), sx = 35.525, sz = 28.275;
  s.legs(s.w, s.d, s.h - 0.05, 0.05, 0x5a4a34, 0.03); s.box(0, 0.2, s.d / 2, s.w - 0.1, 0.035, 0.035, 0x5a4a34, 'planks'); s.rings(0, s.h - 0.05, s.d / 2, [[0, s.w, s.d], [0.05, s.w, s.d]], 0x7a6646, 'planks', 0.2);
  s.soft(0, s.h, s.d / 2, 0.36, 0.16, 0.26, 0x4f6f78, 0.04, undefined, 'flat'); s.box(0, s.h + 0.155, s.d / 2, 0.24, 0.02, 0.15, 0x2b3031); for (let i = 0; i < 4; i++) s.box(-0.09 + i * 0.06, s.h + 0.173, s.d / 2, 0.02, 0.006, 0.13, 0x6f8a90);
  s.cyl(0.1, s.h + 0.07, s.d / 2 + 0.15, 0.02, 0.05, 'v', GOLD, 'flat', 6); s.box(-0.1, s.h + 0.05, s.d / 2 + 0.133, 0.07, 0.05, 0.01, 0xa8843c); s.box(0, s.h, s.d / 2, 0.38, 0.012, 0.28, BLACK);
  k.box(sx + 0.235, 0.016, sz - 0.1, 0.02, 0.53, 0.02, 0x8aa39c); ribbon(k, [[sx + 0.24, sz - 0.1], [36.05, 28.5], [36.3, 27.9], [36.6, 28.3], [36.92, 28.2]], 0.017, 0.035, 0x8aa39c);
  k.box(sx - 0.255, 0.016, sz + 0.08, 0.022, 0.52, 0.022, 0x17181a); ribbon(k, [[sx - 0.26, sz + 0.08], [35.05, 28.62], [34.85, 28.2], [34.62, 28.45]], 0.0165, 0.04, 0x17181a);
  for (const o of [-0.03, 0.03]) k.box(34.57, 0.014, 28.48 + o, 0.09, 0.012, 0.014, 0xb27a3c, 'flat', { ry: 0.5 + o * 8 });   // bright copper at the cut
  ribbon(k, [[31.2, 22.14], [31.4, 23.2], [31.1, 24.6], [31.9, 25.9], [32.6, 26.4]], 0.0105, 0.04, 0x17181a); for (const o of [-0.03, 0.03]) k.box(32.65, 0.012, 26.44 + o, 0.09, 0.012, 0.014, 0xb27a3c, 'flat', { ry: -0.6 + o * 8 });
  const plug = r.on('s', 31.2); plug.box(0, 0.24, 0.03, 0.16, 0.11, 0.02, P.ivory); plug.box(0, 0.255, 0.055, 0.07, 0.07, 0.045, BLACK); plug.box(0, 0, 0.06, 0.02, 0.26, 0.02, BLACK);

  const f = r.one('filter rack');
  for (const u of [-1, 0, 1]) for (const v of [0.03, f.d - 0.03]) f.box(u * (f.w / 2 - 0.025), 0, v, 0.05, f.h - 0.02, 0.05, STEEL);
  for (let i = 0; i < 4; i++) f.box(0, 0.12 + i * 0.55 - (i === 3 ? 0.02 : 0), f.d / 2, f.w, 0.045, f.d, 0x4c5857, 'grunge');
  for (let i = 0; i < 6; i++) { const u = -1 + i * 0.4, c = i % 3 ? 0x3c4a4c : 0x4f6f78; if (i !== 4) { f.cyl(u, 0.38, 0.3, 0.14, 0.42, 'y', c, 'flat', 10); f.cyl(u, 0.6, 0.3, 0.15, 0.05, 'y', BLACK, 'flat', 10); f.cyl(u, 0.655, 0.3, 0.03, 0.05, 'y', P.steel, 'flat', 6); } else for (let j = 0; j < 3; j++) f.box(u, 0.165 + j * 0.1, 0.3, 0.32, 0.09, 0.4, j % 2 ? 0x8d8768 : 0x6f7f74, 'grunge'); }
  for (let i = 0; i < 8; i++) { const u = -1.03 + i * 0.29; f.cyl(u, 0.84, 0.3, 0.09, 0.24, 'y', [0x7f9084, 0x8d8768, 0x4f6f78, 0x9a7a4a][i % 4], 'flat', 9); f.cyl(u, 0.975, 0.3, 0.092, 0.035, 'y', 0x2b3031, 'flat', 9); f.box(u, 0.79, 0.393, 0.1, 0.09, 0.006, P.cream); }
  for (const u of [-0.75, 0.05]) { f.box(u, 1.265, 0.3, 0.62, 0.3, 0.38, 0x3c5f56, 'grunge'); f.box(u, 1.265, 0.495, 0.56, 0.24, 0.006, 0x2b4a42); for (const y of [1.265, 1.55]) f.box(u, y, 0.3, 0.65, 0.025, 0.41, BLACK); }
  for (let i = 0; i < 3; i++) f.put(torus(0.17 - i * 0.012, 0.022), 0.78, 1.29 + i * 0.045, 0.3, 0x8aa39c, 'flat', Math.PI / 2);
  f.box(-0.5, f.h, 0.28, 0.7, 0.18, 0.4, 0x7a6646, 'grunge'); f.box(-0.5, f.h + 0.08, 0.485, 0.3, 0.05, 0.006, P.cream); f.soft(0.5, f.h, 0.28, 0.7, 0.14, 0.36, 0x7d8a72, 0.04);

  // Where he slept, to hear it running. A chart of the collection over it.
  const c = r.one('folding cot');
  for (const u of [-0.8, 0.8]) for (const s of [-1, 1]) c.box(u, 0.02, c.d / 2, 0.045, 0.045, c.d - 0.06, STEEL, 'flat', { rx: s * 0.36 });
  for (const v of [0.04, c.d - 0.04]) c.box(0, 0.35, v, c.w, 0.05, 0.05, 0x5a4a34, 'planks'); c.box(0, 0.375, c.d / 2, c.w - 0.06, 0.03, c.d - 0.06, 0x5d6b52, 'fabric');
  c.soft(-0.78, 0.4, c.d / 2, 0.42, 0.13, c.d - 0.2, 0xaaa88e, 0.05); c.soft(0.28, 0.4, c.d / 2, 1.44, 0.12, c.d - 0.08, 0x4f6f78, 0.05); c.soft(-0.3, 0.5, c.d / 2 + 0.04, 0.3, 0.045, c.d - 0.12, 0x9a7a4a, 0.02, { rz: -0.1 });
  const chart: Bands = []; for (let i = 0; i < 12; i++) { const a = 0.06 + (i % 4) * 0.235, y = 0.68 - Math.floor(i / 4) * 0.28; chart.push([a, a + 0.15, y + 0.06, y + 0.17, [0xb27a3c, 0x4f6f78, 0x74845a, 0x8a6a7c, 0x59625c][i % 5]], [a + 0.15, a + 0.19, y + 0.03, y + 0.2, [0xb27a3c, 0x4f6f78, 0x74845a, 0x8a6a7c, 0x59625c][i % 5]]); }
  c.pic(0, 1.68, 1.5, 1.05, 0x3a4546, 0xb5b096, chart);
  const wc = r.one('water cans');
  for (let i = 0; i < 3; i++) { const u = -0.55 + i * 0.42, col = [0x55694f, 0x4f6f78, 0x55694f][i]; wc.soft(u, 0, 0.36, 0.34, 0.54, 0.5, col, 0.05, undefined, 'grunge'); wc.box(u, 0.12, 0.612, 0.2, 0.26, 0.008, 0x3c4a4c); wc.bar(u - 0.1, 0.59, u + 0.1, 0.59, 0.36, 0.03, col); for (const s of [-1, 1]) wc.box(u + s * 0.1, 0.52, 0.36, 0.03, 0.07, 0.03, col); wc.cyl(u, 0.56, 0.53, 0.035, 0.07, 'y', BLACK, 'flat', 7); }
  wc.cyl(0.62, 0.26, 0.36, 0.19, 0.5, 'y', 0x8fa8a4, 'flat', 12); for (const y of [0.12, 0.28, 0.42]) wc.cyl(0.62, y, 0.36, 0.198, 0.025, 'y', 0x71908c, 'flat', 12); wc.cyl(0.62, 0.56, 0.36, 0.06, 0.12, 'y', 0x8fa8a4, 'flat', 8); wc.cyl(0.62, 0.63, 0.36, 0.05, 0.03, 'y', 0x4f6f78, 'flat', 8);
  wc.pic(0, 1.65, 1.1, 0.9, 0x3a4546, 0x8fa39c, [[0, 1, 0, 0.62, 0x4f7274], [0, 1, 0, 0.36, 0x3a5a5e], [0.1, 0.34, 0.2, 0.46, 0x8d8768], [0.42, 0.56, 0.5, 0.74, P.ivory], [0.4, 0.66, 0.44, 0.52, 0x5a4a34]]);
  // His prize, on a board above the buckets.
  const pz = r.on('e', 25.92); pz.rings(0, 1.52, 0.03, [[0, 0.9, 0.04], [0.12, 1.12, 0.04], [0.38, 1.12, 0.04], [0.5, 0.9, 0.04]], 0x5a4a34, 'planks', 0.1);
  pz.ball(-0.02, 1.77, 0.1, 0.74, 0.28, 0.12, 0x5f7a72); pz.ball(0, 1.71, 0.105, 0.6, 0.15, 0.11, 0xa8a684); for (const s of [-1, 1]) pz.box(0.39, 1.75 + s * 0.055, 0.09, 0.17, 0.09, 0.03, 0x4a625c, 'flat', { rz: s * 0.6 }); pz.box(-0.02, 1.89, 0.08, 0.3, 0.08, 0.025, 0x4a625c, 'flat', { rz: -0.1 }); pz.box(-0.27, 1.79, 0.15, 0.04, 0.04, 0.02, BLACK); pz.box(0, 1.55, 0.055, 0.26, 0.05, 0.01, GOLD);
  const n1 = r.on('s', 36.2); n1.box(0, 1.5, 0.13, 1.7, 0.045, 0.24, 0x5a4a34, 'planks'); n1.box(0, 1.92, 0.13, 1.7, 0.045, 0.24, 0x5a4a34, 'planks'); for (const s of [-1, 1]) n1.box(s * 0.83, 1.4, 0.13, 0.04, 0.7, 0.24, 0x5a4a34, 'planks');
  for (let i = 0; i < 7; i++) { n1.cyl(-0.68 + i * 0.22, 1.63, 0.13, 0.075, 0.17, 'y', [0xb08a3c, 0x7f9084, 0x9a6a50][i % 3], 'flat', 9); n1.cyl(-0.68 + i * 0.22, 1.73, 0.13, 0.077, 0.03, 'y', 0x2b3031, 'flat', 9); } n1.books(-0.76, 1.965, 0.13, 0.8, 0.17, [0x4f6f78, 0x8d8768, 0x3c5f56, 0x7a6646], 0.27); n1.rings(0.45, 1.965, 0.13, [[0, 0.13, 0.13], [0.09, 0.23, 0.23], [0.17, 0.16, 0.16], [0.19, 0.18, 0.18]], 0x7fa39a);
  const clock = r.on('n', 30.9); clock.disc(0, 1.8, 0.012, 0.44, 0.05, STEEL); clock.disc(0, 1.8, 0.062, 0.36, 0.01, P.cream); clock.bar(0, 1.8, 0.1, 1.9, 0.078, 0.016, BLACK); clock.bar(0, 1.8, -0.07, 1.84, 0.078, 0.02, BLACK);
  damp(k, '-z', 36.6, 2.9, 33.88, 2, 1, 0x5f6d6a, 1); damp(k, '-x', 37.88, 2.9, 28.6, 2.6, 0.9, 0x5f6d6a, 3);
}

/** Low cupboard with pairs of doors. */
export function sideboard(f: Frame, body: number, front: number, pairs: number) {
  const { w, d, h } = f, n = pairs * 2, bay = (w - 0.1) / n;
  f.legs(w, d, 0.12, 0.06, body, 0.03); f.box(0, 0.12, d / 2 - 0.015, w - 0.02, h - 0.17, d - 0.03, body, 'planks'); f.box(0, h - 0.05, d / 2, w, 0.05, d, body, 'planks');
  for (let i = 0; i < n; i++) { const u = (i + 0.5 - n / 2) * bay; f.box(u, 0.16, d - 0.022, bay - 0.03, h * 0.54, 0.02, front, 'planks'); f.box(u, h * 0.54 + 0.2, d - 0.022, bay - 0.03, h - 0.3 - h * 0.54, 0.02, front, 'planks'); f.box(u + (i % 2 ? -1 : 1) * (bay / 2 - 0.07), h * 0.42, d - 0.006, 0.025, 0.12, 0.012, GOLD); f.box(u, h - 0.14, d - 0.006, 0.12, 0.025, 0.012, GOLD); }
}
