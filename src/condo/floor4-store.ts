import * as THREE from 'three';
import type { Level } from '../level';
import type { FloorPlan } from './plan';
import { band, damp, doorTrim, stain } from '../interiors/common';
import { BRASS, INK, IVORY, Piece, SOOT, WALNUT, course, drapes, floorQuad, piece, upper, uprights, walls, type Shell } from './floor4-parts';

const SLATE = 0x3f4b57, CHALK = 0x858479, OCHRE = 0x86692f, IRON = 0x596068, RUST = 0x70452f, ENAMEL = 0xa9a593, TIMBER = 0x7d6446, SCARLET = 0x8f2a20, SCARLET_DARK = 0x5f211b, STEEL = 0x7f8a8c;

/**
 * 4C, the salvage store. x 2.1..11.9, z 8.1..17.9. Dominant: slate blue under limewash, ochre lines round everything he kept.
 * Signature: the brass lift bell on its scarlet trolley, polished, in a bay of its own.
 */
export function furnishSalvageStore(L: Level, plan: FloorPlan) {
  const k = L.kit, room: Shell = { x0: 2.1, x1: 11.9, z0: 8.1, z1: 17.9, gaps: { N: [[6.7, 8.3]] } };
  course(L, room, 0, 0.86, 0.014, SLATE); course(L, room, 0, 0.12, 0.03, 0x2b3138); upper(L, room, 0.86, CHALK);
  // The painted line steps up to shoulder height where there is no window.
  for (const [axis, inner, into, a, b, gaps] of walls(room)) { const win: [number, number][] = axis === 'x' && inner < 9 ? [[5, 7]] : axis === 'z' && inner < 3 ? [[11, 13]] : gaps; band(k, axis, inner, into, a, b, win, 0.86, 1.3, 0.016, SLATE); band(k, axis, inner, into, a, b, win, 1.3, 1.35, 0.022, OCHRE); }
  course(L, room, 2.88, 3, 0.05, 0x4b4f4d); doorTrim(k, 'x', 17.9, -1, 7.5, 1.4, 0x2b3138);
  for (const [x, w, h, n] of [[3.6, 1.7, 0.8, 2], [10.4, 1.9, 0.9, 5]]) damp(k, '-z', x, 2.88, 17.88, w, h, 0x6a685a, n); damp(k, '-x', 11.88, 2.88, 9.7, 1.9, 0.9, 0x6a685a, 3);

  // Worn floor with an outlined bay for each thing, and the trolley's bay in the middle.
  floorQuad(L, 7, 13, 9.8, 9.8, 0x4d4a44, 'tiles', 0.006); floorQuad(L, 7.6, 12.5, 2.5, 1.9, 0x3d4650, 'grunge', 0.01);
  const bay = (x0: number, z0: number, x1: number, z1: number) => { const c = OCHRE, t = 0.06; for (const z of [z0, z1]) floorQuad(L, (x0 + x1) / 2, z, x1 - x0, t, c, 'grunge', 0.013); for (const x of [x0, x1]) floorQuad(L, x, (z0 + z1) / 2, t, z1 - z0, c, 'grunge', 0.013); };
  bay(6.35, 11.55, 8.85, 13.45); bay(2.16, 14.05, 3.4, 17.45); bay(2.16, 8.25, 3.2, 10.45); bay(8.05, 8.16, 11.4, 9.3); bay(11, 11.05, 11.84, 13.65); bay(10.8, 15.85, 11.84, 17.65); bay(4.55, 16.7, 5.85, 17.84);
  stain(k, null, 9.7, 0.0155, 10.3, 1.3, 0.8, 0x38362f, 3); stain(k, null, 4.6, 0.0155, 11.4, 1.1, 0.7, 0x453a30, 5);

  bellTrolley(L, plan); radiatorStack(L, plan); pipeRack(L, plan); spareSinks(L, plan); fuseCabinet(L, plan); handTruck(L, plan); valveCrate(L, plan);

  // Rolled canvas blinds, pulled exactly a third of the way.
  for (const s of [new Piece(L, '+z', 6, 8.1), new Piece(L, '+x', 2.1, 12)]) { s.cyl(0, 2.42, 0.1, 0.055, 1.86, 'u', 0x8e8264, 8, 'fabric'); s.box(0, 1.98, 0.11, 1.74, 0.44, 0.012, 0x82775b, 'fabric'); s.box(0, 1.96, 0.112, 1.78, 0.03, 0.025, TIMBER, 'planks'); for (const u of [-0.98, 0.98]) s.box(u, 2.36, 0.02, 0.04, 0.13, 0.12, IRON); }

  // Mirrors taken from bathrooms, hung over the sinks they belonged to.
  const sinks = new Piece(L, '+z', 9.725, 8.1);
  for (const i of [-1, 0, 1]) { sinks.pic(i * 1, 1.85, 0.66, 0.8, i ? 0x6a685a : TIMBER, 0x65767a, [[0.08, 0.3, 0.02, 0.98, 0x708287]]); if (i === 1) for (const [u, y, l, a] of [[1.02, 1.93, 0.36, 0.7], [1.06, 1.76, 0.3, -0.5], [0.92, 1.8, 0.24, 1.5]]) sinks.quad(u, y, 0.07, l, 0.012, 0x2f3a3c, 'flat', a); sinks.quad(i, 1.36, 0.03, 0.2, 0.09, IVORY); sinks.text(i, 1.36, 0.035, 0.06, ['1', '2D', '3A'][i + 1], INK); }
  // Valve wheels by size, over the radiators.
  const rads = new Piece(L, '+x', 2.1, 15.75); rads.box(0, 1.4, 0.03, 2.9, 0.98, 0.025, 0x3b3630, 'planks'); for (const y of [1.37, 2.37]) rads.box(0, y, 0.035, 2.98, 0.05, 0.05, TIMBER, 'planks');
  for (let i = 0; i < 7; i++) { const r = 0.09 + i * 0.012, u = -1.26 + i * 0.42; rads.wheel(u, 2.12, 0.08, r, 0.02, i === 4 ? BRASS : i % 2 ? 0x8a5238 : STEEL, 4, 12, i * 0.4); rads.wheel(u, 1.67, 0.08, 0.18 - i * 0.012, 0.02, i % 3 ? 0x6f7a7c : 0x8a7442, 4, 12, i * 0.3); }
  // The lift's own floor indicator, stopped at the fourth storey, over the door.
  const dial = new Piece(L, '-z', 7.5, 17.9), y0 = 2.38; dial.geo(new THREE.CircleGeometry(0.44, 20, 0, Math.PI), 0, y0, 0.05, WALNUT); dial.geo(new THREE.CircleGeometry(0.37, 20, 0, Math.PI), 0, y0 + 0.02, 0.056, 0xb1a47e); dial.geo(new THREE.TorusGeometry(0.4, 0.02, 5, 20, Math.PI), 0, y0, 0.06, BRASS); dial.box(0, y0 - 0.04, 0.04, 0.92, 0.05, 0.05, BRASS);
  for (let i = 0; i < 4; i++) { const a = Math.PI * (0.86 - i * 0.24); dial.text(Math.cos(a) * 0.27, y0 + 0.02 + Math.sin(a) * 0.27, 0.062, 0.1, `${i + 1}`, INK); } dial.box(0.1, y0 + 0.075, 0.066, 0.24, 0.018, 0.01, SCARLET_DARK, 'flat', { rz: 0.45 }); dial.cyl(0, y0 + 0.03, 0.07, 0.035, 0.03, 'v', BRASS, 10);
  // Fixture board: door handles, plates and bell pulls in rows, their outlines already painted for the ones to come.
  const board = new Piece(L, '-x', 11.9, 9.95); board.box(0, 1.45, 0.03, 1.8, 0.95, 0.03, 0x59533f, 'planks'); for (const y of [1.42, 2.37]) board.box(0, y, 0.035, 1.88, 0.05, 0.05, WALNUT, 'planks');
  for (let r = 0; r < 3; r++) for (let i = 0; i < 6; i++) { const u = (i - 2.5) * 0.28, y = 2.2 - r * 0.3; if (r === 2 && i > 3) { board.quad(u, y, 0.05, 0.08, 0.2, 0x8c8260); board.quad(u, y, 0.054, 0.06, 0.18, 0x59533f); continue; } board.quad(u, y, 0.05, 0.075, 0.2, r === 1 ? STEEL : BRASS); if (r === 1) board.box(u + 0.05, y + 0.02, 0.09, 0.15, 0.028, 0.03, STEEL); else board.cyl(u, y + 0.03, 0.09, r ? 0.03 : 0.042, 0.06, 'v', r ? SOOT : 0xc1a35c, 10); }
  // What was handed in, what is owed: one framed inventory by the hand truck.
  const inv = new Piece(L, '-z', 10.2, 17.9); inv.pic(0, 1.75, 0.8, 1, WALNUT, 0xb1a789); inv.lines(0, 1.72, 0.064, 0.6, 0.76, 11, 0x5d5648); inv.quad(-0.24, 1.72, 0.066, 0.012, 0.8, SCARLET_DARK);
  // Slings over the crate.
  const sl = new Piece(L, '-z', 5.2, 17.9); sl.box(0, 2.05, 0.03, 0.9, 0.12, 0.05, TIMBER, 'planks'); for (const i of [-1, 0, 1]) { sl.box(i * 0.3, 2.07, 0.09, 0.03, 0.03, 0.09, IRON); for (let j = 0; j < 2; j++) sl.geo(new THREE.TorusGeometry(0.13 + j * 0.03, 0.017, 4, 10).scale(0.75, 1.35, 1), i * 0.3, 1.88, 0.07 + j * 0.03, i ? 0x8a7750 : 0x6c6f6a); }
}

function bellTrolley(L: Level, plan: FloorPlan) {
  const { s, w, d, h } = piece(L, plan, 'lift bell trolley'), m = d / 2, deck = 0.36;
  // Scarlet deck with a brass edge on four iron-tyred wheels.
  s.box(0, deck, m, w, 0.1, d, SCARLET, 'grunge'); s.box(0, deck - 0.07, m, w - 0.14, 0.07, d - 0.14, SCARLET_DARK, 'grunge'); s.box(0, deck + 0.1, m, w - 0.1, 0.012, d - 0.1, 0x3c2a22, 'planks');
  for (const v of [0.004, d - 0.004]) s.box(0, deck + 0.065, v, w, 0.018, 0.012, BRASS);
  for (const u of [-1, 1]) { s.cyl(u * (w / 2 - 0.26), 0.17, m, 0.022, d - 0.1, 'v', SOOT, 8); for (const v of [0.09, d - 0.09]) { s.wheel(u * (w / 2 - 0.26), 0.17, v, 0.142, 0.027, SOOT, 6, 16, 0.2); s.cyl(u * (w / 2 - 0.26), 0.17, v, 0.045, 0.09, 'v', SCARLET, 10); s.box(u * (w / 2 - 0.26), 0.2, v * 0.86 + m * 0.14, 0.06, 0.14, 0.05, SCARLET_DARK); } }
  // Gallows frame: two braced posts and a head beam, with the push bar at one end.
  for (const u of [-1, 1]) {
    s.box(u * 0.5, deck + 0.1, m, 0.09, h - deck - 0.18, 0.09, SCARLET, 'grunge'); s.box(u * 0.5, deck + 0.11, m, 0.16, 0.05, 0.3, SCARLET_DARK, 'grunge'); for (const v of [-1, 1]) s.rod([u * 0.5, deck + 0.52, m], [u * 0.5, deck + 0.12, m + v * 0.38], 0.045, SCARLET_DARK);
    s.rod([u * 0.48, h - 0.3, m], [u * 0.26, h - 0.08, m], 0.05, SCARLET_DARK); s.cyl(u * 0.5, h - 0.035, m, 0.062, 0.04, 'y', BRASS, 10);
  }
  s.box(0, h - 0.13, m, 1.2, 0.09, 0.11, SCARLET, 'grunge'); s.box(0, h - 0.095, m + 0.058, 1.1, 0.02, 0.008, BRASS);
  for (const v of [0.1, d - 0.1]) s.rod([w / 2 - 0.1, deck + 0.08, v], [w / 2 - 0.045, 1.02, v], 0.04, SOOT); s.cyl(w / 2 - 0.045, 1.02, m, 0.026, d - 0.14, 'v', WALNUT, 10);
  // The bell, turned in one profile, polished brighter towards the lip.
  const y = 0.74, prof = [[0.33, 0], [0.315, 0.035], [0.27, 0.1], [0.225, 0.2], [0.2, 0.32], [0.185, 0.41], [0.13, 0.48], [0.05, 0.5]], turn = (from: number, to: number, c: number, o = 0) => s.geo(new THREE.LatheGeometry(prof.slice(from, to).map(([r, q]) => new THREE.Vector2(r + o, q)), 22), 0, y, m, c);
  turn(0, 3, 0xc6a352); turn(2, 5, 0xb08f49); turn(4, 8, 0x9a7d40); s.cyl(0, y + 0.006, m, 0.3, 0.01, 'y', 0x2b2317, 22); for (const [r, q] of [[0.24, 0.17], [0.196, 0.36]]) s.cyl(0, y + q, m, r + 0.004, 0.018, 'y', 0xd0b066, 22);
  s.box(0, y + 0.49, m, 0.06, 0.1, 0.06, SOOT); s.cyl(0, h - 0.17, m, 0.075, 0.06, 'y', BRASS, 12); s.box(0, y - 0.1, m, 0.022, 0.14, 0.022, SOOT); s.cyl(0, y - 0.1, m, 0.052, 0.07, 'y', IRON, 10);
  // Striker rope tied off, and the works plate.
  s.cable([0, y - 0.12, m], [-0.5, deck + 0.42, m + 0.06], 0.09, 0.018, 0x9c8a62, 5); s.hoop(-0.5, deck + 0.4, m + 0.07, 0.055, 0.014, 0x9c8a62, 10);
  s.box(0, deck + 0.02, d + 0.001, 0.44, 0.06, 0.006, BRASS); s.lines(0, deck + 0.05, d + 0.005, 0.34, 0.035, 2, INK);
}

function radiatorStack(L: Level, plan: FloorPlan) {
  const { s, w, d, h } = piece(L, plan, 'radiator stack'), tone = [0x575a56, 0x5f5a4e, 0x4a5152, 0x625d51, 0x545249];
  for (const u of [-1, 0, 1]) s.box(u * (w / 2 - 0.2), 0, d / 2, 0.14, 0.09, d, TIMBER, 'planks');
  // Five column radiators, tallest at the wall, each a little shorter so all their tops show.
  for (let r = 0; r < 5; r++) {
    const v = 0.12 + r * 0.215, top = h - r * 0.11, len = w - 0.04 - (r % 2) * 0.26 - r * 0.08, n = Math.round(len / 0.15);
    for (let i = 0; i < n; i++) { const u = (i - (n - 1) / 2) * len / n; s.box(u, 0.12, v, len / n - 0.045, top - 0.16, 0.13, tone[r], 'grunge'); s.box(u, top - 0.05, v, len / n - 0.03, 0.05, 0.085, tone[r], 'grunge'); }
    for (const y of [0.17, top - 0.12]) s.box(0, y, v, len, 0.06, 0.07, tone[r], 'grunge'); s.cyl(-len / 2 - 0.0, 0.2, v, 0.035, 0.05, 'u', r % 2 ? BRASS : RUST, 6);
    if (r === 4) { s.quad(0, 0.52, v + 0.075, 0.26, 0.15, IVORY); s.lines(0, 0.52, v + 0.08, 0.2, 0.1, 2, INK); }
  }
}

function pipeRack(L: Level, plan: FloorPlan) {
  const { s, w, d, h } = piece(L, plan, 'pipe rack');
  for (const u of [-1, 0, 1]) { const x = u * (w / 2 - 0.12); s.box(x, 0, 0.06, 0.08, h, 0.09, 0x3b4650, 'grunge'); s.box(x, 0, d / 2, 0.09, 0.07, d, 0x3b4650, 'grunge'); for (let r = 0; r < 4; r++) { s.box(x, 0.38 + r * 0.43, d / 2 - 0.02, 0.05, 0.05, d - 0.14, 0x4d5963); s.box(x, 0.38 + r * 0.43, d - 0.08, 0.05, 0.12, 0.04, OCHRE); } }
  const tiers: [number, number[]][] = [[0.065, [RUST, IRON, 0x5d5444, IRON, RUST]], [0.05, [IRON, STEEL, IRON, 0x5d5444, STEEL, IRON]], [0.04, [0x86543a, 0x86543a, IRON, 0x86543a, 0x7a4c36, IRON, 0x86543a]], [0.03, [BRASS, STEEL, BRASS, 0x9a7d40, STEEL, BRASS, STEEL, BRASS]]];
  s.box(0, 0.07, d / 2 + 0.04, w - 0.2, 0.12, 0.3, 0x5a4a36, 'planks');
  tiers.forEach(([r, cs], t) => cs.forEach((c, i) => { const v = 0.15 + r + i * r * 2.1, y = 0.43 + t * 0.43 + r, len = w - 0.06 - ((i * 3 + t) % 4) * 0.1; if (v > d - 0.1) return; s.cyl(((i + t) % 2 ? 1 : -1) * (w - 0.04 - len) / 2, y, v, r, len, 'u', c, 8, 'grunge'); }));
}

function spareSinks(L: Level, plan: FloorPlan) {
  const { s, w, d, h } = piece(L, plan, 'spare sinks');
  for (const v of [0.12, d / 2, d - 0.12]) s.box(0, 0, v, w - 0.04, 0.07, 0.1, TIMBER, 'planks'); for (let i = 0; i < 7; i++) s.box((i - 3) * (w - 0.2) / 6.6, 0.07, d / 2, 0.34, 0.03, d, 0x8a7150, 'planks');
  // Three basins on their pedestals: two sound, one with its lip broken away.
  for (const i of [-1, 0, 1]) {
    const u = i * 1, m = d / 2 + 0.04, c = [ENAMEL, 0x9a9b8c, 0xa39a84][i + 1];
    s.rings(u, 0.1, m - 0.06, [[0, 0.34, 0.34], [0.08, 0.26, 0.26], [0.4, 0.2, 0.2], [0.5, 0.3, 0.28]], c, 'grunge', 0.5);
    s.rings(u, 0.56, m, [[0, 0.34, 0.3], [0.1, 0.62, 0.54], [0.2, 0.8, 0.7], [0.25, 0.82, 0.72]], c, 'grunge', 0.35);
    s.rings(u, 0.806, m + 0.03, [[0, 0.62, 0.48], [0.005, 0.6, 0.46]], 0x6e6e64, 'flat', 0.45); s.rings(u, 0.811, m + 0.03, [[0, 0.44, 0.32], [0.004, 0.42, 0.3]], 0x54564f, 'flat', 0.5); s.cyl(u, 0.82, m + 0.03, 0.035, 0.01, 'y', SOOT, 8);
    s.box(u, 0.76, 0.08, 0.76, h - 0.76, 0.13, c, 'grunge'); for (const e of [-0.2, 0.2]) { s.cyl(u + e, h - 0.03, 0.15, 0.025, 0.07, 'y', i ? BRASS : STEEL, 8); s.box(u + e, h - 0.015, 0.15, 0.1, 0.015, 0.02, i ? BRASS : STEEL); }
    if (!i) for (const [a, l, r] of [[0.1, 0.34, 0.9], [0.18, 0.2, -0.4]]) s.quad(u + a, 0.71, m + 0.365, 0.012, l * 0.5, 0x4e4d45, 'flat', r);
    s.box(u, 0.52, m + 0.16, 0.01, 0.14, 0.01, 0x8a7750); s.box(u, 0.42, m + 0.17, 0.13, 0.1, 0.008, IVORY);
  }
}

function fuseCabinet(L: Level, plan: FloorPlan) {
  const { s, w, d, h } = piece(L, plan, 'fuse cabinet'), G = 0x56625e, f = d - 0.05;
  s.box(0, 0, d / 2 - 0.02, w - 0.06, 0.1, d - 0.08, SOOT); s.box(0, 0.1, d / 2 - 0.03, w, h - 0.14, d - 0.06, G, 'grunge'); s.box(0, h - 0.05, d / 2, w + 0, 0.05, d, 0x3f4a47, 'grunge');
  // Left: open bays of porcelain fuses. Right: the shut door with its switch and warning plate.
  const u = -0.56; s.box(u, 0.2, f - 0.01, 1.04, h - 0.34, 0.03, 0x1f2322); for (const e of [-0.54, 0.54]) s.box(u + e, 0.18, f + 0.02, 0.05, h - 0.3, 0.05, 0x3f4a47); for (const y of [0.17, h - 0.15]) s.box(u, y, f + 0.02, 1.12, 0.05, 0.05, 0x3f4a47);
  for (let r = 0; r < 5; r++) { const y = 0.36 + r * 0.29; s.box(u, y - 0.05, f + 0.01, 0.98, 0.02, 0.02, BRASS); for (let i = 0; i < 7; i++) { const x = u + (i - 3) * 0.135, out = (r * 7 + i * 3) % 11 === 0; s.quad(x, y - 0.09, f + 0.008, 0.08, 0.03, 0x9d9378); if (out) { for (const e of [-0.04, 0.07]) s.box(x, y + e, f + 0.01, 0.045, 0.025, 0.02, BRASS); continue; } s.box(x, y - 0.03, f + 0.02, 0.085, 0.15, 0.04, (i + r) % 6 ? 0xaaa08a : 0x4b3a30); s.box(x, y + 0.015, f + 0.042, 0.05, 0.05, 0.012, SOOT); } }
  const q = 0.56; s.box(q, 0.18, f + 0.005, 1.06, h - 0.3, 0.035, 0x5f6c67, 'grunge'); s.box(q, 0.28, f + 0.025, 0.86, h - 0.5, 0.012, G, 'grunge'); for (let i = 0; i < 5; i++) s.quad(q, 0.4 + i * 0.06, f + 0.034, 0.56, 0.024, SOOT);
  s.box(q, 0.95, f + 0.03, 0.2, 0.36, 0.02, SOOT); s.rod([q, 1.13, f + 0.044], [q, 1.27, f + 0.034], 0.035, OCHRE); s.quad(q, 1.55, f + 0.036, 0.42, 0.2, OCHRE); s.quad(q, 1.55, f + 0.04, 0.36, 0.14, INK); s.quad(q, 1.55, f + 0.044, 0.03, 0.12, OCHRE, 'flat', -0.4); s.box(q - 0.44, 0.92, f + 0.03, 0.035, 0.16, 0.03, BRASS);
  for (let i = 0; i < 5; i++) s.cyl((i - 2) * 0.32, (h + 2.88) / 2, 0.08, 0.03, 2.88 - h, 'y', i % 2 ? 0x4b4f4d : IRON, 8);
  s.box(0, 2.3, 0.06, 1.6, 0.04, 0.09, 0x4b4f4d);
}

function handTruck(L: Level, plan: FloorPlan) {
  const { s, w, d, h } = piece(L, plan, 'hand truck'), v = 0.12;
  // Upright against the wall, still loaded: two rails, cross straps, a toe plate, and two lift-motor crates.
  for (const u of [-1, 1]) { s.rod([u * 0.3, 0.12, v + 0.04], [u * 0.3, h - 0.09, v - 0.02], 0.05, 0x4f3a30); s.rod([u * 0.3, h - 0.09, v - 0.02], [u * 0.3, h - 0.03, v + 0.14], 0.045, SOOT); s.wheel(u * 0.45, 0.17, v + 0.06, 0.135, 0.034, SOOT, 5, 14); s.cyl(u * 0.45, 0.17, v + 0.06, 0.05, 0.1, 'v', RUST, 8); }
  for (const y of [0.3, 0.62, 0.94, 1.2]) s.box(0, y, v + 0.01, 0.6, 0.05, 0.03, 0x4f3a30); s.cyl(0, 0.17, v + 0.06, 0.02, 0.86, 'u', IRON, 8); s.box(0, 0, 0.45, 0.86, 0.03, d - 0.06, IRON, 'grunge');
  const crate = (y: number, cw: number, ch: number, cd: number, c: number) => { const m = 0.2 + cd / 2; s.box(0, y, m, cw - 0.04, ch, cd - 0.04, 0x4a3b2c, 'planks'); for (let i = 0; i < 3; i++) s.box(0, y + 0.01 + i * ch / 3, m, cw, ch / 3 - 0.025, cd, c, 'planks'); for (const e of [-1, 1]) s.box(e * (cw / 2 - 0.05), y, m + 0.012, 0.09, ch, cd, 0x6a5238, 'planks'); };
  crate(0.03, 1.3, 0.52, 0.68, TIMBER); crate(0.55, 1.04, 0.4, 0.56, 0x8a7150); s.quad(0, 0.76, 0.78, 0.34, 0.16, IVORY); s.lines(0, 0.76, 0.785, 0.26, 0.1, 2, INK); s.text(0, 0.29, 0.886, 0.16, '4C', 0x3b2d20);
  s.box(0, 0.7, 0.775, 1.06, 0.035, 0.01, 0x8a7750); s.box(0, 0.95, 0.46, 0.05, 0.012, 0.58, 0x8a7750);
}

function valveCrate(L: Level, plan: FloorPlan) {
  const { s, w, d, h } = piece(L, plan, 'valve crate');
  s.box(0, 0.05, d / 2, w - 0.08, h - 0.2, d - 0.08, 0x453627, 'planks'); for (const u of [-1, 1]) s.box(u * 0.34, 0, d / 2, 0.12, 0.06, d, 0x6a5238, 'planks');
  for (let i = 0; i < 4; i++) { const y = 0.06 + i * 0.165; for (const v of [0.02, d - 0.02]) s.box(0, y, v, w, 0.14, 0.04, i % 2 ? TIMBER : 0x8a7150, 'planks'); for (const u of [-1, 1]) s.box(u * (w / 2 - 0.02), y, d / 2, 0.04, 0.14, d - 0.06, i % 2 ? 0x8a7150 : TIMBER, 'planks'); }
  for (const u of [-1, 1]) for (const v of [-1, 1]) s.box(u * (w / 2 - 0.055), 0.03, d / 2 + v * (d / 2 - 0.055), 0.07, h - 0.05, 0.07, 0x6a5238, 'planks');
  s.box(0, 0.54, d / 2, w - 0.1, 0.06, d - 0.1, 0x8a7a4e, 'fabric');
  for (const [u, v, c, t] of [[-0.22, 0.28, BRASS, 0.3], [0.2, 0.3, RUST, -0.4], [-0.2, 0.7, IRON, 0.2], [0.22, 0.68, 0x9a7d40, -0.2]]) { s.cyl(u, 0.62, v, 0.075, 0.24, 'u', c, 8, 'grunge'); s.cyl(u, 0.67, v, 0.028, 0.12, 'y', IRON, 6); s.geo(new THREE.TorusGeometry(0.095, 0.016, 5, 12), u, 0.73, v, c, { rx: Math.PI / 2 + t * 0.3 }); for (const r of [0, Math.PI / 2]) s.box(u, 0.723, v, 0.18, 0.014, 0.02, c, 'flat', { ry: r }); }
  s.quad(0, 0.38, d + 0.003, 0.32, 0.14, IVORY); s.lines(0, 0.38, d + 0.007, 0.24, 0.09, 2, INK);
}

const PANEL = 0x3d2c22, PANEL_LIGHT = 0x4c382a, GILT = 0x776b48, DAIS = 0x6d2420, DAIS_DARK = 0x4a1b1a;

/**
 * 4D, the cleared assembly hall. x 12.1..25.9, z 8.1..17.9. Dominant: dark panelling, old-gold walls, a parquet field.
 * x 15..25, z 8.5..17.5 is the fight: nothing stands there. The one-metre parquet, framed on exactly that rectangle
 * and centred on the door, gives the eye a scale for how fast something is coming.
 */
export function furnishAssemblyHall(L: Level, plan: FloorPlan) {
  const k = L.kit, room: Shell = { x0: 12.1, x1: 25.9, z0: 8.1, z1: 17.9, gaps: { N: [[18.9, 21.1]] } };
  for (const [axis, inner, into, a, b, gaps] of walls(room)) k.dado(axis, inner, into, a, b, gaps, PANEL, 0x2a1f19, 0.82);
  uprights(L, room, 0.92, 0.78, 0.2, 0.74, 0.026, PANEL_LIGHT, 'planks'); upper(L, room, 0.875, GILT);
  course(L, room, 2.5, 2.56, 0.03, 0x2a1f19, 'planks'); course(L, room, 2.56, 2.86, 0.016, 0x6b6448); course(L, room, 2.86, 3, 0.1, 0x2a1f19, 'planks');
  doorTrim(k, 'x', 17.9, -1, 20, 2, 0x2a1f19, 0.14);

  // Parquet: plain boards round the edge, a double inlay on the rectangle, then alternating one-metre blocks.
  floorQuad(L, 19, 13, 13.8, 9.8, 0x46342a, 'planks', 0.005); floorQuad(L, 20, 13, 10, 9, 0x241c18, 'grunge', 0.008);
  for (let i = 0; i < 10; i++) for (let j = 0; j < 9; j++) {
    const x = 15.5 + i, z = 9 + j, edge = i === 0 || i === 9 || j === 0 || j === 8, odd = (i + j) % 2;
    floorQuad(L, x, z, 0.975, 0.975, edge ? (odd ? 0x4a372a : 0x55402f) : odd ? 0x5f4833 : 0x74593e, 'planks', 0.011, odd ? Math.PI / 2 : 0);
  }
  for (const [x, z, w, d] of [[20, 9.5, 8, 0.07], [20, 16.5, 8, 0.07], [16, 13, 0.07, 7], [24, 13, 0.07, 7]]) floorQuad(L, x, z, w, d, 0x8a744c, 'flat', 0.014);
  // The scrape left by the furniture on its way to the walls.
  for (const [x, z, w, a] of [[14, 12.2, 1.5, 0.03], [14.1, 12.75, 1.7, 0.03], [14, 15.1, 1.6, -0.04], [14.1, 15.8, 1.3, -0.04]]) floorQuad(L, x, z, w, 0.03, 0x6d5a45, 'flat', 0.015, a);

  foldedDais(L, plan); nestedChairs(L, plan); foldedTables(L, plan);

  // Full-height dull green drapes drawn right back; both hang behind the rectangle.
  for (const x of [14, 22]) { const s = new Piece(L, '+z', x, 8.1); drapes(s, 0x454d3c, BRASS, 0.04, 0.5, 2.48, 4); s.box(0, 2.42, 0.13, 3.1, 0.3, 0.2, 0x3a4233, 'fabric'); s.box(0, 2.4, 0.135, 3.12, 0.035, 0.21, 0x8a744c); for (const i of [-1, 1]) s.box(i * 1.1, 1.05, 0.17, 0.54, 0.05, 0.15, 0x8a744c); }
  // The residents' photograph between the windows. Every face has been neatly papered over.
  const photo = new Piece(L, '+z', 18, 8.1); photo.pic(0, 1.78, 2.1, 1.08, 0x2a1f19, 0x8d8468, [[0.02, 0.98, 0.02, 0.2, 0x5c5746]], 0.014, 0.07);
  for (let r = 2; r >= 0; r--) for (let i = 0; i < 9 - r % 2; i++) { const u = (i - (8 - r % 2) / 2) * 0.2, y = 1.46 + r * 0.2; photo.quad(u, y - 0.03, 0.07 - r * 0.002, 0.17, 0.2, [0x3f403b, 0x4a4439, 0x38403f][(i + r) % 3]); photo.quad(u, y + 0.12, 0.076 - r * 0.002, 0.085, 0.1, r === 1 && i === 4 ? 0x6d5a45 : 0xb5aa8b); }
  photo.box(0, 1.12, 0.03, 0.6, 0.07, 0.02, BRASS);
  // Motions of the last meeting, for and against, and beyond the door the three pale squares of what he took down.
  const vote = new Piece(L, '-z', 15.5, 17.9); vote.pic(0, 1.72, 1.7, 1.1, 0x2a1f19, 0x2f3a35, [], 0.014, 0.06); vote.quad(0, 1.72, 0.065, 0.014, 0.9, 0x8a8672); vote.quad(0, 2.02, 0.066, 1.4, 0.014, 0x8a8672);
  for (let i = 0; i < 2; i++) vote.quad(-0.62 + i * 0.05, 1.8, 0.066, 0.014, 0.16, 0xa8a48c); for (let r = 0; r < 3; r++) for (let g = 0; g < 2; g++) { const u = 0.16 + g * 0.32, y = 1.86 - r * 0.22; for (let i = 0; i < 4; i++) vote.quad(u + i * 0.05, y, 0.066, 0.014, 0.15, 0xa8a48c); vote.quad(u + 0.075, y, 0.068, 0.24, 0.014, 0xa8a48c, 'flat', 0.5); }
  const gone = new Piece(L, '-z', 23.5, 17.9); for (const u of [-1.05, 0, 1.05]) { gone.quad(u, 1.75, 0.018, 0.78, 1, 0x938455, 'grunge'); gone.box(u, 2.28, 0.03, 0.03, 0.03, 0.03, BRASS); }
  // Over the stacked furniture: the notice of clearance. Over the dais: the building's own crest, a key in a ring.
  const w = new Piece(L, '+x', 12.1, 12.3); w.pic(0, 1.95, 1.5, 0.7, 0x2a1f19, 0xa69b7c); w.lines(0, 1.95, 0.064, 1.2, 0.46, 6, 0x5d5648);
  const w2 = new Piece(L, '+x', 12.1, 15.45); for (const u of [-0.5, 0.5]) w2.pic(u, 1.98, 0.66, 0.66, 0x2a1f19, 0x7f7a62, [[0.1, 0.9, 0.08, 0.36, 0x54573f], [0.24, 0.76, 0.3, 0.82, u < 0 ? 0x665947 : 0x5b6661]]);
  const crest = new Piece(L, '-x', 25.9, 13); crest.cyl(0, 2.12, 0.04, 0.32, 0.05, 'v', 0x2a1f19, 20); crest.hoop(0, 2.12, 0.07, 0.29, 0.022, BRASS, 20); crest.hoop(0, 2.22, 0.08, 0.075, 0.02, BRASS, 12); crest.box(0, 1.92, 0.08, 0.035, 0.24, 0.02, BRASS); for (const y of [1.93, 1.99]) crest.box(0.05, y, 0.08, 0.08, 0.03, 0.02, BRASS);
}

function foldedDais(L: Level, plan: FloorPlan) {
  const { s, w, d, h } = piece(L, plan, 'folded dais'), n = 3, c = w / n;
  // Three rostrum sections tipped on edge and folded shut, red cloth outward; the hall sees where the speaker stood.
  s.box(0, 0, d / 2, w, 0.09, d, 0x2a1f19, 'planks'); for (const v of [0.13, 0.3]) s.box(0, 0.09, v, w - 0.06, h - 0.13, 0.11, 0x4a372a, 'planks');
  for (let i = 0; i < n; i++) {
    const u = (i - 1) * c; s.box(u, 0.09, d - 0.16, c - 0.03, h - 0.14, 0.13, 0x3d2c22, 'planks'); s.box(u, 0.15, d - 0.085, c - 0.13, h - 0.26, 0.035, DAIS, 'fabric');
    for (const y of [0.12, h - 0.1]) s.box(u, y, d - 0.075, c - 0.05, 0.035, 0.05, 0x9a8248); for (const e of [-1, 1]) s.box(u + e * (c / 2 - 0.045), 0.12, d - 0.075, 0.035, h - 0.19, 0.05, 0x9a8248);
    for (const y of [0.42, h - 0.42]) if (i < 2) { s.box(u + c / 2, y, d - 0.05, 0.16, 0.09, 0.02, SOOT); s.cyl(u + c / 2, y + 0.045, d - 0.035, 0.018, 0.1, 'y', BRASS, 6); }
    for (const e of [-1, 1]) s.box(u + e * 0.4, h - 0.045, d / 2, 0.07, 0.045, d - 0.04, IRON);
  }
  const [x, z] = s.at(0, d - 0.064); stain(L.kit, '-x', x, 0.78, z, 0.62, 0.86, DAIS_DARK, 2, 'fabric'); for (const e of [-0.12, 0.12]) s.quad(e, 0.76, d - 0.06, 0.13, 0.34, 0x57302a, 'fabric', e);
  // Webbing strap round the lot.
  for (const u of [-c, c]) { s.box(u, 0.1, d - 0.058, 0.07, h - 0.1, 0.012, 0x7a6b48, 'fabric'); s.box(u, h - 0.008, d / 2, 0.07, 0.01, d - 0.1, 0x7a6b48, 'fabric'); s.box(u, 0.95, d - 0.05, 0.11, 0.08, 0.02, IRON); }
}

function nestedChairs(L: Level, plan: FloorPlan) {
  const { s, w, d, h } = piece(L, plan, 'nested chairs'), n = 4, c = w / n, W = 0x6b5038;
  for (let i = 0; i < n; i++) {
    const u = (i - (n - 1) / 2) * c, cw = c - 0.12;
    // Five chairs to a stack: each rides a hand higher and a little further out.
    for (let j = 0; j < 5; j++) {
      const y = j * 0.135, v = 0.05 + j * 0.115, col = j % 2 ? W : 0x5c4531;
      for (const e of [-1, 1]) { s.box(u + e * (cw / 2 - 0.02), y, v + 0.03, 0.04, 0.9, 0.04, col, 'planks'); s.box(u + e * (cw / 2 - 0.02), y, v + 0.5, 0.04, 0.42, 0.04, col, 'planks'); }
      s.box(u, y + 0.4, v + 0.28, cw, 0.035, 0.5, col, 'planks'); s.box(u, y + 0.436, v + 0.29, cw - 0.09, 0.02, 0.4, j === 4 ? 0x5d6048 : 0x4d503d, 'fabric'); s.box(u, y + 0.78, v + 0.02, cw, 0.12, 0.03, col, 'planks'); if (j === 4) s.box(u, y + 0.62, v + 0.02, cw - 0.06, 0.06, 0.025, col, 'planks');
    }
    s.box(u, h - 0.03, 0.51, cw, 0.03, 0.05, W, 'planks');
  }
  s.box(0, 0.68, d - 0.06, w - 0.04, 0.03, 0.02, 0x8a7750);
}

function foldedTables(L: Level, plan: FloorPlan) {
  const { s, w, d, h } = piece(L, plan, 'folded tables');
  for (const u of [-1, 1]) { s.box(u * (w / 2 - 0.3), 0, d / 2, 0.12, 0.09, d, 0x3d2c22, 'planks'); s.box(u * (w / 2 - 0.3), 0.09, d - 0.05, 0.1, 0.3, 0.07, 0x3d2c22, 'planks'); }
  // Six trestle tops on edge. The nearest shows its underside: battens and legs folded flat.
  for (let i = 0; i < 6; i++) { const v = 0.09 + i * 0.115, len = w - 0.02 - (i % 3) * 0.09, t = h - (i * 7 % 4) * 0.035; s.box(0, 0.09, v, len, t - 0.09, 0.05, [0x6b5038, 0x7a5e42, 0x64492f][i % 3], 'planks'); for (const e of [-1, 1]) s.box(e * 0.8, 0.12, v + 0.045, 0.08, t - 0.2, 0.035, 0x3d2c22, 'planks'); }
  const f = 0.09 + 5 * 0.115 + 0.055;
  for (const y of [0.3, 1.2]) s.box(0, y, f, w - 0.36, 0.09, 0.03, 0x4a372a, 'planks'); for (const e of [-1, 1]) { s.rod([e * 1.05, 0.34, f + 0.03], [e * 0.25, 1.24, f + 0.03], 0.045, SOOT); s.rod([e * 0.25, 0.34, f + 0.045], [e * 1.05, 1.24, f + 0.045], 0.045, SOOT); s.cyl(e * 0.65, 0.79, f + 0.055, 0.035, 0.03, 'v', BRASS, 8); }
  s.quad(0, 0.78, f + 0.005, 0.26, 0.18, IVORY); s.text(0, 0.78, f + 0.01, 0.11, '4D', INK);
}
