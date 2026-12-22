import * as THREE from 'three';
import type { Level } from '../level';
import type { FloorPlan } from './plan';
import { P } from '../interiors/kit';
import { damp, stain } from '../interiors/common';
import { counter, drapes, fridge, ribbon, roomOf, sheet, TAU, type Bands, type Frame } from './floor2-parts';

const BLACK = 0x1f1f21, GOLD = 0xa88a4a, FLOUR = 0xbdb6a2;

/** 2D, home bakery. Blue-grey plaster over white tile, a worn chequered floor. Signature: the butter-yellow range. */
export function bakeryFlat(L: Level, plan: FloorPlan) {
  const r = roomOf(L, plan, '2D'), k = L.kit, TILE = 0x9d9c8b, TRIM = 0x5a4a38, BUTTER = 0xc9a550, BUTTER2 = 0xb08e3e, WOOD = 0x8a6a42, STEEL = 0x7b8482;
  r.shell({ wall: 0x5f6f75, low: TILE, h: 0.84, lowFinish: 'tiles', trim: TRIM, rail: 0x44555c });
  for (const f of r.windows()) {   // short cafe curtains and a frill, so the bench gets the light
    f.cyl(0, 2.5, 0.12, 0.018, 2.1, 'u', GOLD, 'flat', 6); f.curtain(0, 2.18, 0.12, 2.1, 0.32, 0xa89a78, 9); f.box(0, 2.2, 0.2, 2.02, 0.03, 0.012, 0x7d5f48, 'fabric');
    for (const s of [-1, 1]) f.curtain(s * 1.12, 0.98, 0.115, 0.4, 1.5, 0xa89a78, 3);
  }
  k.box(9, 0, 13, 13.8, 0.005, 9.8, 0x6b675a, 'grunge');
  for (let i = 0; i < 27; i++) for (let j = 0; j < 19; j++) if ((i + j) % 2) {   // chequer, square to the walls
    const g = new THREE.PlaneGeometry(0.5, 0.5); k.add(g, 2.5 + i * 0.5, 0.007, 8.5 + j * 0.5, (i * 7 + j * 3) % 5 ? 0x49524f : 0x515a56, 'grunge', { rx: -Math.PI / 2 });
  }
  // The range: enamel on a black plinth, two ovens, brass rail, flue to the ceiling.
  const g = r.one('enamel range'), { w, d, h } = g;
  g.box(0, 0, d / 2 - 0.04, w - 0.06, 0.1, d - 0.1, BLACK); g.rings(0, 0.1, d / 2 - 0.02, [[0, w, d - 0.08], [h - 0.2, w, d - 0.08], [h - 0.17, w, d - 0.04], [h - 0.12, w, d - 0.04]], BUTTER, 'flat', 0.12);
  g.box(0, h - 0.05, d / 2 - 0.01, w, 0.045, d - 0.02, 0x2a2b2d); g.box(0, h, 0.03, w, 0.36, 0.06, BUTTER); g.box(0, h + 0.36, 0.07, w + 0.0, 0.03, 0.14, 0x2a2b2d);
  for (const s of [-1, 1]) {
    const u = s * 0.375;
    g.box(u, 0.2, d - 0.052, 0.64, 0.46, 0.02, BUTTER2); g.box(u, 0.225, d - 0.04, 0.57, 0.41, 0.03, 0x1c1d1f); g.box(u, 0.31, d - 0.022, 0.36, 0.2, 0.008, 0x33302b); g.box(u, 0.32, d - 0.017, 0.33, 0.045, 0.004, 0x4c4336);
    g.cyl(u, 0.61, d - 0.012, 0.014, 0.46, 'u', P.steel, 'flat', 6);
    for (const v of [0.28, 0.6]) { g.cyl(u, h + 0.001, v, 0.15, 0.014, 'y', 0x17181a, 'flat', 14); g.cyl(u, h + 0.01, v, 0.1, 0.012, 'y', 0x3a3b3d, 'flat', 12); }
  }
  for (let i = 0; i < 6; i++) { g.cyl((i - 2.5) * 0.2, 0.755, d - 0.035, 0.032, 0.04, 'v', BLACK, 'flat', 8); g.box((i - 2.5) * 0.2, 0.755, d - 0.012, 0.008, 0.028, 0.006, P.ivory); }
  g.box(0, 0.68, d - 0.05, 0.012, 0.01, 0.01, BLACK); g.cyl(0, 0.88, d - 0.02, 0.014, w - 0.1, 'u', GOLD, 'flat', 6); g.soft(-0.42, 0.62, d - 0.02, 0.26, 0.27, 0.035, 0x7d8f94, 0.012);
  for (const u of [-0.1, 0.1]) g.box(u, h + 0.18, 0.065, 0.05, 0.05, 0.01, BLACK);
  g.cyl(0, (h + 0.38 + 3) / 2, 0.13, 0.09, 3 - h - 0.38, 'y', 0x3a3d3e, 'grunge', 10); for (const y of [1.6, 2.86]) g.cyl(0, y, 0.13, 0.11, 0.05, 'y', BLACK, 'flat', 10);
  g.rings(0.375, h + 0.015, 0.3, [[0, 0.3, 0.3], [0.22, 0.32, 0.32], [0.23, 0.35, 0.35], [0.25, 0.35, 0.35]], 0x5a7078); g.cyl(0.375, h + 0.28, 0.3, 0.13, 0.03, 'y', 0x4a5d64, 'flat', 10); g.ball(0.375, h + 0.315, 0.3, 0.05, 0.05, 0.05, BLACK);
  g.rings(-0.375, h + 0.015, 0.6, [[0, 0.24, 0.24], [0.1, 0.26, 0.26], [0.17, 0.12, 0.12], [0.2, 0.05, 0.05]], 0x9d6a48); for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI, e = (i + 1) / 5 * Math.PI; g.bar(-0.375 + Math.cos(a) * 0.11, h + 0.17 + Math.sin(a) * 0.12, -0.375 + Math.cos(e) * 0.11, h + 0.17 + Math.sin(e) * 0.12, 0.6, 0.018, BLACK); }
  for (const s of [-1, 1]) { g.box(s * 0.46, 1.76, 0.04, 0.6, 0.05, 0.04, GOLD); for (let i = 0; i < 3; i++) { const u = s * 0.46 + (i - 1) * 0.2; g.box(u, 1.42 + i * 0.02, 0.07, 0.022, 0.34 - i * 0.02, 0.014, STEEL); if (i === 1) g.cyl(u, 1.4, 0.07, 0.07, 0.02, 'v', STEEL, 'flat', 10); else g.rings(u, 1.35, 0.075, [[0, 0.05, 0.03], [0.05, 0.1, 0.05], [0.1, 0.04, 0.02]], STEEL); } }

  // Trays of dough, risen over the edges and set hard.
  const a = r.one('proofing rack');
  for (const s of [-1, 1]) for (const v of [0.03, a.d - 0.03]) { a.box(s * (a.w / 2 - 0.025), 0.08, v, 0.04, a.h - 0.1, 0.04, STEEL); a.cyl(s * (a.w / 2 - 0.05), 0.04, v === 0.03 ? 0.06 : a.d - 0.06, 0.04, 0.04, 'u', BLACK, 'flat', 8); }
  a.box(0, a.h - 0.04, a.d / 2, a.w, 0.035, a.d, STEEL);
  for (let i = 0; i < 6; i++) {
    const y = 0.18 + i * 0.28; for (const s of [-1, 1]) a.box(s * (a.w / 2 - 0.03), y - 0.02, a.d / 2, 0.03, 0.02, a.d - 0.04, STEEL); a.box(0, y, a.d / 2, a.w - 0.08, 0.022, a.d - 0.04, i % 2 ? 0x4a4c4a : 0x565955);
    if (i === 2) { a.box(0, y + 0.022, a.d / 2, a.w - 0.14, 0.05, a.d - 0.1, 0xa89a78, 'fabric'); continue; }
    for (let j = 0; j < 5; j++) for (let q = 0; q < 2; q++) { const s = 0.24 + ((i * 3 + j * 5 + q) % 4) * 0.02; a.rings(-0.7 + j * 0.35, y + 0.022, 0.2 + q * 0.3, i < 3 ? [[0, s, s], [0.06, s + 0.03, s + 0.02], [0.11, s * 0.5, s * 0.5]] : [[0, s, 0.17], [0.05, s + 0.05, 0.2], [0.1, s * 0.6, 0.09]], i < 3 ? 0xb8ab8a : 0x9a6d3e, 'fabric', 0.55); }
  }
  counterBay(r.one('sink counter'));
  function counterBay(s: Frame) {
    counter(s, { body: 0x6c7672, front: 0x7f8a84, top: 0xa39e8e, pull: STEEL }, 0.2, 0.4);
    for (let i = 0; i < 4; i++) s.rings(-0.65, s.h + i * 0.05, 0.36, [[0, 0.24, 0.24], [0.1, 0.38 - i * 0.02, 0.38 - i * 0.02], [0.11, 0.38 - i * 0.02, 0.38 - i * 0.02]], i % 2 ? 0x8fa3a2 : 0xc2baa2); s.cyl(0.75, s.h + 0.1, 0.32, 0.08, 0.2, 'y', 0xc2baa2); for (let i = 0; i < 5; i++) s.bar(0.75, s.h + 0.12, 0.75 + (i - 2) * 0.05, s.h + 0.42 - (i % 2) * 0.05, 0.3 + (i % 2) * 0.04, 0.016, i % 2 ? WOOD : STEEL);
    s.box(0, 1.66, 0.14, 1.8, 0.045, 0.26, WOOD, 'planks'); for (const q of [-0.7, 0.7]) s.box(q, 1.5, 0.08, 0.04, 0.16, 0.14, WOOD, 'planks');
    for (let i = 0; i < 6; i++) { s.cyl(-0.72 + i * 0.29, 1.8, 0.14, 0.09, 0.19, 'y', [0xc2baa2, 0x8a6a42, 0xa8843c][i % 3], 'flat', 10); s.cyl(-0.72 + i * 0.29, 1.905, 0.14, 0.094, 0.03, 'y', TRIM, 'planks', 10); s.box(-0.72 + i * 0.29, 1.76, 0.233, 0.09, 0.06, 0.006, P.cream); }
  }
  const b = r.one('flour bin');
  b.rings(-0.12, 0, b.d / 2, [[0, 0.56, 0.6], [b.h - 0.1, 0.64, b.d - 0.06], [b.h - 0.09, 0.66, b.d - 0.03], [b.h - 0.04, 0.66, b.d - 0.03], [b.h, 0.4, 0.4]], 0x8b938c, 'flat', 0.5); b.box(-0.12, b.h, b.d / 2, 0.16, 0.035, 0.03, BLACK); b.box(-0.12, 0.36, b.d - 0.045, 0.34, 0.17, 0.012, P.cream); b.box(-0.12, 0.42, b.d - 0.036, 0.24, 0.04, 0.006, 0x5a4a38);
  b.soft(0.32, 0, 0.36, 0.25, 0.5, 0.42, FLOUR, 0.07, { rz: -0.05 }); b.box(0.32, 0.46, 0.36, 0.13, 0.12, 0.2, FLOUR, 'fabric', { rz: 0.1 }); b.box(0.32, 0.45, 0.36, 0.16, 0.03, 0.23, 0x7d5f48, 'fabric');

  // The bench: a slab of maple, floured, with the last batch on it.
  const n = r.one('kneading bench');
  k.box(7.9, 0.0085, 12.6, 4, 0.006, 2.5, 0x59503f, 'fabric'); for (const s of [-1, 1]) k.box(7.9 + s * 1.9, 0.0145, 12.6, 0.07, 0.003, 2.5, 0x8d7a56, 'fabric');
  n.legs(n.w, n.d, n.h - 0.09, 0.12, 0x6c7672, 0.05); n.box(0, n.h - 0.09, n.d / 2, n.w, 0.09, n.d, 0xa58a5e, 'planks'); n.box(0, n.h - 0.22, n.d / 2, n.w - 0.3, 0.13, n.d - 0.3, 0x6c7672, 'planks'); n.box(0, 0.24, n.d / 2, n.w - 0.2, 0.04, n.d - 0.2, WOOD, 'planks');
  for (const u of [-0.8, 0, 0.8]) n.box(u, n.h - 0.18, n.d - 0.145, 0.22, 0.03, 0.03, GOLD);
  for (const [u, c, s] of [[-1.0, 0x8fa3a2, 0.5], [-0.5, 0xc2baa2, 0.42], [0.95, 0x9d6a48, 0.46]] as const) n.rings(u, 0.28, n.d / 2, [[0, s * 0.55, s * 0.55], [0.2, s, s], [0.22, s, s]], c); for (let i = 0; i < 3; i++) n.soft(0.3 + (i % 2) * 0.03, 0.28 + i * 0.1, n.d / 2, 0.55, 0.1, 0.4, i === 1 ? 0xa89a78 : FLOUR, 0.03);
  n.box(0.1, n.h + 0.001, n.d / 2 + 0.05, 1.3, 0.004, 0.72, FLOUR, 'grunge', { ry: 0.08 }); n.box(-0.35, n.h + 0.001, n.d / 2 - 0.1, 0.5, 0.005, 0.4, FLOUR, 'grunge', { ry: 0.5 });
  n.rings(0.05, n.h + 0.004, n.d / 2 + 0.05, [[0, 0.44, 0.34], [0.05, 0.5, 0.4], [0.12, 0.36, 0.28], [0.15, 0.14, 0.12]], 0xb8ab8a, 'fabric', 0.55); for (const s of [-1, 1]) n.box(0.05 + s * 0.07, n.h + 0.142, n.d / 2 + 0.05, 0.02, 0.012, 0.18, 0x8d8064, 'flat', { ry: s * 0.3 });
  n.cyl(0.55, n.h + 0.045, n.d / 2 + 0.1, 0.042, 0.42, 'v', 0x9a7848, 'planks', 9); for (const s of [-1, 1]) n.cyl(0.55, n.h + 0.045, n.d / 2 + 0.1 + s * 0.27, 0.018, 0.13, 'v', TRIM, 'planks', 7);
  n.rings(-0.95, n.h, n.d / 2 - 0.12, [[0, 0.3, 0.3], [0.2, 0.52, 0.52], [0.22, 0.52, 0.52]], 0xc2baa2); n.rings(-0.95, n.h + 0.19, n.d / 2 - 0.12, [[0, 0.48, 0.48], [0.06, 0.56, 0.56], [0.15, 0.4, 0.4], [0.19, 0.16, 0.16]], 0xb8ab8a, 'fabric'); n.soft(-0.86, n.h + 0.335, n.d / 2 - 0.08, 0.46, 0.05, 0.36, 0x7d8f94, 0.02, { rz: -0.12 });
  for (let i = 0; i < 3; i++) { const u = 0.92 + (i % 2) * 0.08, v = 0.3 + i * 0.28; n.box(u, n.h, v, 0.5, 0.1, 0.2, 0x3a3b3d); n.soft(u, n.h + 0.06, v, 0.46, 0.13, 0.17, i === 1 ? 0xb8ab8a : 0x94632f, 0.05); for (let j = 0; j < 3; j++) n.box(u + (j - 1) * 0.12, n.h + 0.18, v, 0.025, 0.012, 0.12, 0xb8935c, 'flat', { ry: 0.4 }); }
  n.box(-0.42, n.h, 0.28, 0.24, 0.06, 0.2, 0x44555c); n.box(-0.42, n.h + 0.06, 0.28, 0.05, 0.13, 0.05, 0x44555c); n.box(-0.42, n.h + 0.19, 0.28, 0.44, 0.02, 0.03, GOLD); for (const s of [-1, 1]) n.rings(-0.42 + s * 0.2, n.h + 0.13, 0.28, [[0, 0.1, 0.1], [0.035, 0.19, 0.19], [0.04, 0.19, 0.19]], GOLD);
  // Pan rack over the bench, above head height.
  for (const s of [-1, 1]) { k.box(7.9 + s * 1.05, 2.42, 12.6, 0.03, 0.03, 0.62, BLACK); for (const v of [-0.28, 0.28]) k.box(7.9 + s * 1.05, 2.43, 12.6 + v, 0.016, 0.57, 0.016, BLACK); } for (const v of [-0.28, 0.28]) k.box(7.9, 2.42, 12.6 + v, 2.13, 0.03, 0.03, BLACK);
  for (let i = 0; i < 6; i++) { const u = 7.05 + i * 0.34, v = 12.6 + (i % 2 ? 0.28 : -0.28); k.rings(u, 2.12, v, [[0, 0.2 + (i % 3) * 0.03, 0.03], [0.12, 0.27 + (i % 3) * 0.03, 0.06], [0.24, 0.18, 0.03]], [0x9d6a48, STEEL, 0x3a3b3d][i % 3], 'flat', 0.5); k.box(u, 2.33, v, 0.022, 0.1, 0.016, BLACK); }

  const fr = r.one('fridge'); fridge(fr, 0x9aa8a2, 0x5b6966); fr.box(-0.12, 0.95, fr.d - 0.018, 0.3, 0.24, 0.006, P.cream, 'flat', { rz: 0.05 }); for (let i = 0; i < 4; i++) fr.box(-0.12, 0.99 + i * 0.05, fr.d - 0.013, 0.22, 0.012, 0.004, 0x5b5648, 'flat', { rz: 0.05 }); fr.box(-0.2, 1.2, fr.d - 0.012, 0.04, 0.04, 0.012, 0xb08a3c);
  fr.rings(0, fr.h - 0.005, 0.42, [[0, 0.44, 0.32], [0.18, 0.54, 0.4], [0.2, 0.54, 0.4]], P.wicker, 'fabric', 0.2);

  // High-backed settle for the baker's five minutes.
  const st = r.one('breakfast seat');
  st.box(0, 0, 0.05, st.w, st.h, 0.07, WOOD, 'planks'); st.box(0, st.h - 0.05, 0.05, st.w, 0.05, 0.1, TRIM, 'planks'); for (const s of [-1, 1]) { st.box(s * (st.w / 2 - 0.03), 0, st.d / 2, 0.06, 0.62, st.d, WOOD, 'planks'); st.box(s * (st.w / 2 - 0.045), 0.62, st.d / 2, 0.09, 0.045, st.d, TRIM, 'planks'); }
  st.box(0, 0.06, st.d / 2 + 0.03, st.w - 0.12, 0.36, st.d - 0.1, WOOD, 'planks'); for (const s of [-0.5, 0.5]) { st.box(s, 0.12, st.d - 0.012, 0.84, 0.24, 0.02, 0x75583a, 'planks'); st.soft(s, 0.42, st.d / 2 + 0.06, 0.92, 0.09, st.d - 0.16, 0x6d8288, 0.03); st.soft(s, 0.5, 0.2, 0.62, 0.34, 0.15, s < 0 ? 0xa89a78 : 0x8a6f4a, 0.05, { rx: -0.2 }); }
  st.rings(0, 0.51, 0.55, [[0, 0.3, 0.3], [0.015, 0.36, 0.36]], TRIM, 'planks'); st.rings(-0.05, 0.525, 0.53, [[0, 0.07, 0.07], [0.09, 0.1, 0.1]], 0xc2baa2); st.box(0.09, 0.525, 0.6, 0.09, 0.05, 0.07, 0x94632f, 'fabric');

  // Packed and never picked up.
  const t = r.one('travel case');
  t.soft(0, 0, t.d / 2, t.w, t.h - 0.02, t.d - 0.12, 0x5e4431, 0.05, undefined, 'grunge'); for (const s of [-1, 1]) { t.box(s * 0.27, 0.005, t.d / 2, 0.06, t.h - 0.018, t.d - 0.1, 0x3b2b1f); t.box(s * 0.27, 0.34, t.d - 0.05, 0.07, 0.06, 0.02, GOLD); for (const y of [0, t.h - 0.1]) t.box(s * (t.w / 2 - 0.05), y, t.d / 2, 0.1, 0.09, t.d - 0.11, 0x3b2b1f); }
  t.box(0, 0.5, t.d - 0.05, 0.2, 0.035, 0.035, 0x3b2b1f); t.box(0.02, 0.2, t.d - 0.055, 0.17, 0.1, 0.01, P.cream, 'flat', { rz: 0.1 });
  t.drape(-0.12, t.h - 0.16, t.d / 2, 0.44, 0.19, t.d - 0.03, 0x6d7a5c, 0.015); t.rings(0.22, t.h - 0.02, t.d / 2, [[0, 0.34, 0.34], [0.02, 0.34, 0.34], [0.025, 0.2, 0.2], [0.12, 0.17, 0.17]], 0x8a744c, 'fabric');

  // Wall pieces: the day's bread on a slate, a rack of loaves between the windows, a wheat print and the wall telephone.
  const m = r.on('n', 4.85); m.pic(0, 1.62, 1.3, 0.96, WOOD, 0x2c3436); for (let i = 0; i < 5; i++) { m.box(-0.2, 1.85 - i * 0.14, 0.062, 0.5 - (i % 3) * 0.08, 0.035, 0.004, 0xa9aca0); m.box(0.4, 1.85 - i * 0.14, 0.062, 0.16, 0.035, 0.004, 0xb08e3e); } m.box(-0.2, 1.565, 0.066, 0.56, 0.012, 0.004, 0xc4c4b6);
  const l = r.on('s', 9.2); for (const y of [1.25, 1.7]) { l.box(0, y, 0.15, 1.7, 0.045, 0.28, WOOD, 'planks'); for (let i = 0; i < 5; i++) if ((i + (y > 1.5 ? 1 : 0)) % 4) l.soft(-0.66 + i * 0.33, y + 0.045, 0.15, 0.27, 0.13 + (i % 2) * 0.03, 0.19, i % 2 ? 0x94632f : 0x7d5530, 0.05); } for (const s of [-1, 1]) l.box(s * 0.83, 1.12, 0.15, 0.045, 0.86, 0.28, WOOD, 'planks'); l.box(0, 1.94, 0.02, 1.62, 0.04, 0.04, WOOD, 'planks');
  const e = r.on('e', 13), wheat: Bands = [[0, 1, 0, 0.36, 0xa8843c], [0, 1, 0.36, 0.42, 0x7d6836], [0.12, 0.26, 0.34, 0.5, 0x5e4431], [0.15, 0.23, 0.5, 0.64, 0x6d7a5c]]; for (let i = 0; i < 6; i++) wheat.push([0.42 + i * 0.09, 0.435 + i * 0.09, 0.1, 0.66 + (i % 3) * 0.06, 0xc9a550], [0.405 + i * 0.09, 0.45 + i * 0.09, 0.58 + (i % 3) * 0.06, 0.78 + (i % 3) * 0.05, 0xb08e3e]);
  e.pic(0, 1.72, 2.0, 1.1, WOOD, 0x8fa3a2, wheat); for (const [z, c] of [[-2.2, 0x8a6f4a], [2.2, 0x6d8288]] as const) { e.pic(z, 1.72, 0.62, 0.8, WOOD, P.cream, [[0.22, 0.78, 0.2, 0.5, c], [0.3, 0.7, 0.5, 0.68, c]]); }
  const cal = r.on('n', 11.95); cal.box(0, 1.4, 0.022, 0.5, 0.72, 0.012, P.cream); cal.box(0, 1.82, 0.03, 0.44, 0.26, 0.006, 0x9d6a48); for (let i = 0; i < 28; i++) cal.box(-0.17 + (i % 7) * 0.057, 1.72 - Math.floor(i / 7) * 0.075, 0.03, 0.038, 0.045, 0.004, i < 17 ? 0x5b5648 : 0xa39b84);
  const ph = r.on('n', 13.9); ph.box(0, 1.35, 0.06, 0.24, 0.32, 0.1, 0x3a4346); ph.cyl(0, 1.47, 0.115, 0.075, 0.02, 'v', P.cream, 'flat', 10); ph.soft(0, 1.64, 0.1, 0.3, 0.07, 0.07, BLACK, 0.025, undefined, 'flat'); ph.box(0.4, 1.36, 0.02, 0.24, 0.32, 0.012, P.cream, 'flat', { rz: -0.06 }); for (let i = 0; i < 4; i++) ph.box(0.4, 1.42 + i * 0.055, 0.028, 0.17, 0.014, 0.004, 0x5b5648, 'flat', { rz: -0.06 });
  // Flour footprints, unhurried at the bench and running at the door.
  for (let i = 0; i < 9; i++) { const q = i / 8, x = 8.6 - q * 0.6, z = 13.7 + q * 3.7; for (const v of [0, 0.15]) k.box(x + (i % 2 ? 0.13 : -0.13), 0.0085, z + v, 0.1, 0.002, v ? 0.17 - 0.06 : 0.09, i < 5 ? 0x8f8b7c : 0x6d6d64, 'flat', { ry: -0.15 }); }
  stain(k, null, 8.6, 0.0155, 13.55, 1.7, 0.6, 0x8f8b7c, 3); damp(k, '+z', 11.9, 2.9, 8.12, 1.6, 0.8, 0x4d5b61, 2);
}

/** 2E, home cinema. Midnight walls, brass, moss velvet. Signature: the twin-reel projector, its last film all over the room. */
export function cinemaFlat(L: Level, plan: FloorPlan) {
  const r = roomOf(L, plan, '2E'), k = L.kit, NIGHT = 0x3a4254, LOW = 0x2b3140, TRIM = 0x33261d, VELVET = 0x4f6650, SEAT = 0x5d7a60, CURTAIN = 0x8a6d38, FILM = 0x17171a, FRAME = 0x8a6f45, SILVER = 0x9aa1a0;
  r.shell({ wall: NIGHT, low: LOW, h: 0.84, trim: TRIM, rail: GOLD, edge: TRIM });
  r.around(2.72, 2.745, 0.02, GOLD);
  for (const f of r.windows()) { drapes(f, 0x5d4a34, GOLD, 0.06, GOLD); }
  // Midnight carpet with an aisle to the screen.
  k.rug(20.6, 12.45, 7.6, 5.2, 0x343c4a, 0x7d6838); for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) k.box(17.5 + i * 1.24, 0.0195, 10.5 + j * 1.3, 0.16, 0.002, 0.16, 0x6b5c3a, 'fabric', { ry: 0.785 });

  // Reel in the plane of the film: rim, hub, five windows cut through the silver.
  const reel = (f: Frame, u: number, y: number, v: number, rad: number, film: number, axis: 'u' | 'y') => {
    const plate = (o: number) => {
      const [uu, yy] = axis === 'u' ? [u + o, y] : [u, y + o]; f.cyl(uu, yy, v, rad, 0.01, axis, SILVER, 'flat', 20);
      const out = Math.sign(o) * 0.008; for (let i = 0; i < 5; i++) { const a = i * TAU / 5 + 0.3, c = Math.cos(a) * rad * 0.58, s = Math.sin(a) * rad * 0.58; if (axis === 'u') f.cyl(uu + out, y + s, v + c, rad * 0.2, 0.006, 'u', film ? 0x2a2622 : 0x4a5254, 'flat', 8); else f.cyl(u + c, yy + out, v + s, rad * 0.2, 0.006, 'y', film ? 0x2a2622 : 0x4a5254, 'flat', 8); }
    };
    plate(-0.035); plate(0.035); if (film) f.cyl(u, y, v, film, 0.05, axis, FILM, 'flat', 16); if (axis === 'u') f.cyl(u, y, v, 0.045, 0.12, 'u', GOLD, 'flat', 8); else f.cyl(u, y + 0.02, v, 0.045, 0.1, 'y', GOLD, 'flat', 8);
  };
  const p = r.one('twin-reel projector'), side = p.w / 2 - 0.13;   // faces the screen: v runs towards it
  for (const s of [-1, 1]) for (const v of [0.14, p.d - 0.14]) { p.box(s * (p.w / 2 - 0.09), 0.1, v, 0.045, 0.5, 0.045, 0x4a5254); p.cyl(s * (p.w / 2 - 0.09), 0.05, v, 0.05, 0.035, 'u', BLACK, 'flat', 10); }
  p.box(0, 0.18, p.d / 2, p.w - 0.14, 0.03, p.d - 0.24, 0x4a5254, 'grunge'); p.box(0, 0.58, p.d / 2, p.w - 0.04, 0.045, p.d - 0.12, 0x4a5254, 'grunge');
  for (let i = 0; i < 3; i++) p.cyl(-0.14 + (i % 2) * 0.05, 0.225 + i * 0.045, 0.4, 0.17, 0.04, 'y', i % 2 ? 0x6d7472 : SILVER, 'flat', 14); p.box(0.2, 0.21, 0.72, 0.24, 0.22, 0.3, 0x3a3430, 'grunge');
  p.soft(-0.06, 0.625, 0.55, 0.4, 0.34, 0.62, 0x46574f, 0.04, undefined, 'grunge'); p.box(-0.06, 0.965, 0.32, 0.26, 0.09, 0.2, BLACK); for (let i = 0; i < 4; i++) { p.box(-0.265, 0.7 + i * 0.05, 0.42, 0.012, 0.018, 0.26, BLACK); p.box(-0.06, 1.055, 0.25 + i * 0.045, 0.2, 0.008, 0.02, 0x4a5254); }
  p.cyl(-0.06, 0.8, 0.9, 0.08, 0.12, 'v', BLACK, 'flat', 12); p.cyl(-0.06, 0.8, 0.98, 0.065, 0.12, 'v', SILVER, 'flat', 12); p.cyl(-0.06, 0.8, 1.05, 0.075, 0.05, 'v', GOLD, 'flat', 12); p.cyl(-0.06, 0.8, 1.077, 0.055, 0.006, 'v', 0x30505c, 'flat', 12);
  p.box(0.2, 0.66, 0.66, 0.09, 0.24, 0.22, 0x5d6d66); for (const [y, v] of [[0.72, 0.6], [0.84, 0.72], [0.72, 0.74]] as const) p.cyl(0.26, y, v, 0.032, 0.05, 'u', SILVER, 'flat', 8); for (const [y, c] of [[0.7, 0xa8843c], [0.76, 0x74845a]] as const) p.cyl(0.152, y, 0.34, 0.018, 0.012, 'u', c, 'flat', 6);
  for (const [v, a] of [[0.29, -0.2], [0.81, 0.2]] as const) p.box(0.2, 0.84, v + (v < 0.5 ? 0.06 : -0.06), 0.035, 0.3, 0.06, 0x5d6d66, 'flat', { rx: a });
  reel(p, side, 1.105, 0.28, 0.27, 0.2, 'u'); reel(p, side, 1.105, 0.83, 0.27, 0, 'u');
  // Film path: down off the full reel, through the gate, then out over the edge and across the floor.
  p.box(side, 0.86, 0.5, 0.045, 0.28, 0.01, FILM, 'flat', { rx: -0.25 }); p.box(side, 0.62, 0.62, 0.045, 0.24, 0.01, FILM, 'flat', { rx: 0.3 }); p.box(p.w / 2 - 0.01, 0.02, 0.6, 0.006, 0.62, 0.05, FILM);
  const film = (pts: [number, number][], y: number) => { ribbon(k, pts, y, 0.07, FILM); ribbon(k, pts, y + 0.0015, 0.04, FRAME, 0.045); };
  film([[22.5, 12.88], [22.2, 13.5], [22.9, 14.1], [22.3, 14.7], [21.4, 14.2], [21.5, 13.4], [21.3, 12.4], [21.6, 11.4], [21.1, 10.7], [20.2, 10.3], [19.4, 10.5], [18.9, 9.9], [18.4, 9.5], [18.2, 8.95]], 0.0225);
  film([[21.9, 13.6], [21.6, 14.6], [22.5, 15.1], [23.1, 14.5], [22.6, 13.8], [22.1, 14.3], [22.5, 14.9]], 0.026); film([[20.3, 10.6], [19.7, 9.8], [20.5, 9.5], [21.0, 10.1], [20.3, 10.35], [19.9, 9.9]], 0.026);

  const sc = r.one('projection screen');
  for (const s of [-1, 1]) { sc.box(s * (sc.w / 2 - 0.05), 0, sc.d / 2, 0.08, sc.h, 0.08, 0x3a4042); sc.box(s * (sc.w / 2 - 0.05), 0, sc.d / 2, 0.1, 0.05, sc.d, 0x3a4042); }
  sc.box(0, 0.42, sc.d / 2, sc.w - 0.08, sc.h - 0.42, 0.03, FILM, 'fabric'); sc.box(0, 0.54, sc.d / 2 + 0.018, sc.w - 0.34, sc.h - 0.68, 0.012, 0xb7b5a4, 'grunge'); sc.cyl(0, sc.h - 0.05, sc.d / 2, 0.05, sc.w, 'u', 0x3a4042, 'flat', 8); sc.box(0, 0.38, sc.d / 2, sc.w - 0.06, 0.05, 0.06, 0x3a4042);
  sc.box(0.7, 0.9, sc.d / 2 + 0.0265, 0.045, 0.62, 0.005, 0x4b4d4c, 'flat', { rz: 0.35 }); sc.box(0.79, 0.94, sc.d / 2 + 0.029, 0.1, 0.4, 0.008, 0x9c9a89, 'flat', { rz: 0.35 });          // torn, one flap hanging
  const pel = r.on('w', 12.65); pel.box(0, 2.34, 0.12, 4.9, 0.38, 0.2, CURTAIN, 'fabric'); for (let i = 0; i < 16; i++) pel.rings((i - 7.5) * 0.305, 2.24, 0.18, [[0, 0.04, 0.05], [0.12, 0.26, 0.1], [0.42, 0.29, 0.1]], i % 2 ? CURTAIN : 0x7d6231, 'fabric', 0.3); pel.box(0, 2.67, 0.13, 4.96, 0.05, 0.26, GOLD);
  for (const s of [-1, 1]) { pel.curtain(s * 2.17, 0.05, 0.09, 0.52, 2.35, CURTAIN, 4); pel.box(s * 2.17, 1.12, 0.1, 0.5, 0.08, 0.15, GOLD, 'fabric'); }

  // Three seats from a real picture house; the far one is folded up.
  r.all('cinema seat').forEach((s, i) => {
    const { w, d, h } = s;
    for (const q of [-1, 1]) { s.box(q * (w / 2 - 0.05), 0, d / 2 - 0.02, 0.07, 0.58, 0.42, 0x2b2622, 'grunge'); s.box(q * (w / 2 - 0.05), 0, d / 2 - 0.02, 0.1, 0.03, 0.6, GOLD); s.soft(q * (w / 2 - 0.055), 0.58, d / 2 + 0.02, 0.11, 0.07, 0.6, TRIM, 0.025, undefined, 'planks'); s.box(q * (w / 2 - 0.05), 0.2, d / 2 + 0.195, 0.05, 0.25, 0.008, GOLD); }
    s.soft(0, 0.34, 0.17, w - 0.2, h - 0.34, 0.17, VELVET, 0.07, { rx: -0.12 }); for (const u of [-0.23, 0, 0.23]) s.soft(u, 0.5, 0.265, 0.215, h - 0.6, 0.07, SEAT, 0.03, { rx: -0.12 }); s.box(0, 0.32, 0.075, w - 0.26, h - 0.5, 0.03, 0x2b2622, 'planks', { rx: -0.12 });
    if (i === 2) s.soft(0, 0.4, 0.42, w - 0.22, 0.52, 0.14, SEAT, 0.05, { rx: -0.1 }); else { s.soft(0, 0.32, 0.56, w - 0.22, 0.15, 0.58, SEAT, 0.05); s.box(0, 0.28, 0.54, w - 0.28, 0.05, 0.5, 0x2b2622); }
    s.box(0, h - 0.17, 0.02, 0.12, 0.08, 0.01, GOLD); 
    if (i === 0) { s.rings(0.05, 0.47, 0.55, [[0, 0.13, 0.13], [0.2, 0.2, 0.2], [0.21, 0.2, 0.2]], P.cream, 'flat', 0.12); s.rings(0.05, 0.66, 0.55, [[0, 0.18, 0.18], [0.05, 0.15, 0.15], [0.08, 0.06, 0.06]], 0xb5a06a, 'fabric'); }
  });
  for (let i = 0; i < 18; i++) k.box(19 + Math.sin(i * 2.3) * 0.28, 0.021, 11.4 + Math.cos(i * 3.1) * 0.42, 0.035, 0.014, 0.03, 0xb5a06a, 'flat', { ry: i });

  const can = (f: Frame, u: number, y: number, v: number, rad: number, c: number) => { f.cyl(u, y + 0.022, v, rad, 0.044, 'y', c, 'flat', 16); f.cyl(u, y + 0.034, v, rad + 0.006, 0.016, 'y', 0x5d6462, 'flat', 16); f.cyl(u, y + 0.0455, v, rad * 0.55, 0.003, 'y', P.cream, 'flat', 12); };
  const fc = r.one('film chest');
  fc.box(0, 0.04, fc.d / 2, fc.w - 0.03, fc.h - 0.1, fc.d - 0.03, 0x46574f, 'planks'); fc.box(0, fc.h - 0.06, fc.d / 2, fc.w, 0.06, fc.d, TRIM, 'planks'); fc.box(0, 0, fc.d / 2, fc.w, 0.08, fc.d, TRIM, 'planks'); for (const s of [-1, 0, 1]) { fc.box(s * 0.68, 0.14, fc.d - 0.012, 0.6, 0.42, 0.02, 0x55685f, 'planks'); fc.box(s * 0.68, 0.42, fc.d - 0.003, 0.18, 0.06, 0.006, P.cream); fc.box(s * 0.68, 0.32, fc.d - 0.005, 0.14, 0.03, 0.01, GOLD); }
  for (let i = 0; i < 6; i++) can(fc, -0.7 + (i % 2) * 0.03, fc.h + i * 0.046, 0.3, 0.19, i % 3 ? SILVER : 0x7d6838); for (let i = 0; i < 3; i++) can(fc, -0.22, fc.h + i * 0.046, 0.32, 0.17, i === 1 ? 0x55685f : SILVER); reel(fc, 0.3, fc.h + 0.045, 0.31, 0.22, 0.16, 'y'); for (let i = 0; i < 4; i++) can(fc, 0.78, fc.h + i * 0.046, 0.3, 0.19, i % 2 ? SILVER : 0x55685f);
  const poster = (f: Frame, u: number, n: number) => { const A: Bands[] = [
    [[0, 1, 0, 1, 0x4a5a6a], [0, 1, 0, 0.36, 0x2b3140], [0.58, 0.86, 0.56, 0.8, 0xc9b98a], [0.2, 0.34, 0.2, 0.62, 0x1d2028], [0.22, 0.32, 0.6, 0.7, 0xa58a6a], [0.12, 0.88, 0.06, 0.13, 0xb08e3e]],
    [[0, 1, 0, 1, 0x7d6838], [0.1, 0.5, 0.2, 0.8, 0x46574f], [0.5, 0.9, 0.2, 0.7, 0x5e4431], [0.22, 0.4, 0.56, 0.76, 0xb59d80], [0.6, 0.78, 0.5, 0.66, 0xb59d80], [0.1, 0.9, 0.84, 0.93, P.cream]],
    [[0, 1, 0, 1, 0x46605c], [0, 1, 0, 0.3, 0x2b403e], [0.14, 0.7, 0.3, 0.4, 0x5e4431], [0.34, 0.38, 0.4, 0.84, 0x2b2622], [0.38, 0.66, 0.46, 0.8, 0xbdb294], [0.14, 0.86, 0.08, 0.16, P.cream]]];
    f.pic(u, 1.72, 0.86, 1.22, GOLD, P.cream, A[n], 0, 0.06); f.box(u, 2.38, 0.08, 0.62, 0.05, 0.14, GOLD); };
  const ew = r.on('e', 11.6); for (const [i, u] of [-1.25, 0, 1.25].entries()) poster(ew, u, i);
  const fw = r.on('e', 16.05); fw.box(0, 1.5, 0.15, 1.7, 0.045, 0.28, TRIM, 'planks'); fw.box(0, 1.95, 0.15, 1.7, 0.045, 0.28, TRIM, 'planks'); for (const s of [-1, 1]) fw.box(s * 0.83, 1.4, 0.15, 0.045, 0.72, 0.28, TRIM, 'planks'); for (let i = 0; i < 9; i++) fw.cyl(-0.68 + i * 0.075, 1.715, 0.15, 0.13, 0.045, 'u', i % 3 ? SILVER : 0x7d6838, 'flat', 12); fw.books(0.05, 1.545, 0.15, 0.7, 0.2, [0x55685f, 0x7d6838, 0x4a5a6a, P.cream], 0.3); fw.box(-0.4, 1.995, 0.15, 0.3, 0.18, 0.2, 0x3a3430, 'grunge'); fw.cyl(-0.4, 2.08, 0.27, 0.05, 0.08, 'v', SILVER, 'flat', 10);

  // Rewind table: the last reel, split across it.
  const t = r.one('rewind table');
  t.legs(t.w, t.d, t.h - 0.05, 0.07, TRIM, 0.03); t.box(0, t.h - 0.05, t.d / 2, t.w, 0.05, t.d, 0x5a4330, 'planks'); t.box(0, t.h - 0.17, t.d / 2, t.w - 0.12, 0.12, t.d - 0.1, TRIM, 'planks'); t.box(0, 0.2, t.d / 2, t.w - 0.14, 0.035, t.d - 0.12, 0x5a4330, 'planks'); for (const s of [-0.5, 0.5]) t.cyl(s, t.h - 0.11, t.d - 0.04, 0.022, 0.03, 'v', GOLD, 'flat', 6);
  for (let i = 0; i < 4; i++) can(t, -0.6, 0.235 + i * 0.046, 0.36, 0.2, i % 2 ? 0x7d6838 : SILVER); t.box(0.45, 0.235, 0.36, 0.6, 0.26, 0.4, 0x4a3b2e, 'grunge');
  for (const s of [-1, 1]) { t.box(s * 0.78, t.h, 0.36, 0.2, 0.03, 0.24, BLACK); t.box(s * 0.78, t.h + 0.03, 0.4, 0.05, 0.26, 0.05, 0x5d6d66); t.cyl(s * 0.78, t.h + 0.25, 0.33, 0.03, 0.14, 'v', GOLD, 'flat', 8); t.cyl(s * 0.78, t.h + 0.25, 0.3, 0.19, 0.01, 'v', SILVER, 'flat', 18); t.cyl(s * 0.78, t.h + 0.25, 0.25, 0.19, 0.01, 'v', SILVER, 'flat', 18); if (s < 0) t.cyl(s * 0.78, t.h + 0.25, 0.275, 0.14, 0.04, 'v', FILM, 'flat', 14); for (let i = 0; i < 5; i++) { const a = i * TAU / 5; t.cyl(s * 0.78 + Math.cos(a) * 0.11, t.h + 0.25 + Math.sin(a) * 0.11, 0.306, 0.038, 0.006, 'v', 0x3a3f40, 'flat', 7); } }
  t.box(0, t.h, 0.36, 0.34, 0.05, 0.22, 0x5d6d66); t.box(0, t.h + 0.05, 0.36, 0.22, 0.004, 0.12, P.cream); t.box(0, t.h + 0.055, 0.36, 0.42, 0.003, 0.05, FILM);
  const z0 = 8.1; film([[17.2, z0 + 0.45], [17.5, z0 + 0.62], [17.75, z0 + 0.5], [17.9, z0 + 0.62], [18.1, z0 + 0.5], [18.0, z0 + 0.64], [18.4, z0 + 0.58], [18.3, z0 + 0.48], [18.2, z0 + 0.74]], t.h + 0.006); t.box(-0.3, 0.02, t.d + 0.004, 0.06, t.h - 0.016, 0.006, FILM); for (let i = 0; i < 9; i++) t.box(-0.3, 0.06 + i * 0.085, t.d + 0.0075, 0.036, 0.04, 0.003, FRAME);
  poster(r.on('s', 17.9), 0, 2);

  const c = r.one('curtain trunk');
  c.box(0, 0, c.d / 2, c.w, c.h - 0.22, c.d, 0x4a3b2e, 'planks'); c.box(0, c.h - 0.22, 0.05, c.w, 0.22, 0.08, 0x4a3b2e, 'planks'); for (const s of [-1, 1]) { c.box(s * (c.w / 2 - 0.03), 0, c.d / 2, 0.062, c.h - 0.2, c.d + 0.004, 0x2b2622); c.box(s * 0.3, 0, c.d / 2, 0.06, c.h - 0.21, c.d + 0.004, GOLD); }
  for (let i = 0; i < 4; i++) c.soft(-0.42 + i * 0.28, c.h - 0.26 + (i % 2) * 0.03, 0.42, 0.36, 0.2, 0.58, i % 2 ? CURTAIN : 0x7d6231, 0.07, { rz: (i - 1.5) * 0.08 }); c.drape(0.1, 0.24, c.d - 0.03, 0.5, 0.36, 0.055, CURTAIN, 0.012); c.box(0, 0.3, c.d - 0.004, 0.1, 0.1, 0.012, GOLD);
  // Lobby cards on the back wall, and brass uplights that wake with the generator.
  const bw = r.on('n', 23.6); for (let i = 0; i < 4; i++) bw.pic((i - 1.5) * 0.78, 1.7, 0.64, 0.5, i % 2 ? GOLD : TRIM, P.cream, [[0.04, 0.96, 0.06, 0.94, [0x4a5a6a, 0x7d6838, 0x55685f, 0x5e4431][i]], [0.2, 0.45, 0.06, 0.6, 0x2b2622], [0.26, 0.4, 0.55, 0.76, 0xb59d80], [0.58, 0.84, 0.3, 0.66, 0xbdb294]], i === 2 ? 0.1 : 0);
  const bk = r.on('n', 18.2); bk.pic(0, 1.75, 1.9, 0.72, GOLD, 0x232833); for (let i = 0; i < 14; i++) bk.ball(-0.86 + i * 0.132, 1.75 + (i % 2 ? 0.27 : -0.27), 0.06, 0.05, 0.05, 0.04, 0xc9b98a); for (const [u, w] of [[-0.5, 0.34], [-0.08, 0.3], [0.4, 0.48]] as const) { bk.box(u, 1.8, 0.062, w, 0.06, 0.004, 0xc9b98a); bk.box(u, 1.67, 0.062, w * 0.8, 0.05, 0.004, 0x8a6d38); }
  const power = L.ceiling.find((q) => q.light.position.x === 22 && q.light.position.z === 13)!.mat;
  for (const f of [r.on('e', 10.97), r.on('e', 12.23)]) { f.box(0, 1.62, 0.03, 0.1, 0.26, 0.03, GOLD); f.rings(0, 1.84, 0.09, [[0, 0.06, 0.06], [0.14, 0.18, 0.12]], GOLD); f.glow(0, 1.975, 0.09, 0.09, 0.02, power); }
  for (const [x, z, a] of [[23.6, 16.6, 0.5], [24.1, 15.9, -0.6]] as const) sheet(k, x, z, a, 0.2, 0.28, 0xaaa38c);
  damp(k, '+z', 24.4, 2.72, 8.12, 1.4, 0.7, 0x2d3443, 5);
}
