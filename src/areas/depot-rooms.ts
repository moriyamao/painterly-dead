import * as THREE from 'three';
import { mat, uniqueMat } from '../materials';
import type { Level } from '../level';
import { P } from '../interiors/kit';
import { damp, doorTrim, stain } from '../interiors/common';
import { INK, IVORY, course, floorQuad, upper, uprights, type Shell } from '../condo/floor4-parts';
import { DEPOT_AT } from './spots';
import { HAZARD, ORANGE, PAPER, RUBBER, RUST, SKIRT, STEEL, STEEL_DARK, Wall, chair, clock, sign } from './depot-parts';

const Z0 = 20.1, Z1 = 33.9;
const room = (x0: number, x1: number, door: number): Shell => ({ x0, x1, z0: Z0, z1: Z1, gaps: { S: [[door - 0.8, door + 0.8]] } });
const sides = (L: Level, r: Shell) => ({ n: new Wall(L, '+z', 0, Z0), s: new Wall(L, '-z', 0, Z1), w: new Wall(L, '+x', r.x0, 0), e: new Wall(L, '-x', r.x1, 0) });

/** Workshop. x 2.1..10.9. Oil-dark concrete, navy and bare block; signature: the engine under its hoist and the tools drawn on the wall. */
export function furnishWorkshop(L: Level) {
  const k = L.kit, r = room(2.1, 10.9, DEPOT_AT.doors.workshop), { n, s, w, e } = sides(L, r), NAVY = 0x35475a;
  course(L, r, 0, 1.1, 0.022, NAVY); course(L, r, 0, 0.16, 0.036, RUBBER); course(L, r, 1.1, 1.17, 0.03, HAZARD, 'flat'); upper(L, r, 1.17, 0x8b8676); course(L, r, 2.86, 3, 0.07, STEEL_DARK);
  doorTrim(k, 'x', Z0, 1, 6.5, 1.6, STEEL_DARK);
  floorQuad(L, 6.5, 27, 8.8, 13.8, 0x4f4e4a, 'grunge', 0.004); for (const z of [23.5, 30.5]) floorQuad(L, 6.5, z, 8.8, 0.04, 0x33332f, 'flat', 0.006);
  floorQuad(L, 6.5, 27, 3, 3, HAZARD, 'grunge', 0.008); floorQuad(L, 6.5, 27, 2.76, 2.76, 0x484743, 'grunge', 0.0105);
  for (const [x, z, a, b, i] of [[6.6, 27.3, 2.1, 1.8, 3], [4.2, 30.8, 1.6, 1, 5], [9, 23.6, 1.3, 1.6, 7]] as const) stain(k, null, x, 0.0125, z, a, b, 0x232220, i, 'flat');

  // Bench the length of the south wall. The top is bare round the fuse; everything on it stays east of x 5.7 or in the corner.
  const c = -5.1, len = 6; s.put(c, 0.82, 0, len, 0.1, 1.2, P.ply, 'planks'); s.put(c, 0.81, 1.2, len, 0.11, 0.02, SKIRT); s.put(c, 0.2, 0.06, len - 0.2, 0.05, 1, STEEL_DARK, 'grunge');
  for (const u of [-2.9, -0.95, 0.95, 2.9]) for (const v of [0.05, 1.06]) s.put(c + u, 0, v, 0.1, 0.82, 0.1, NAVY, 'grunge');
  for (const [u, h, q] of [[-2.4, 0.4, RUST], [-1.5, 0.3, 0x5d5a3e], [0.1, 0.42, 0x4a5a62], [2, 0.36, P.ply], [2.6, 0.22, RUST]]) s.put(c + u, 0.25, 0.2, 0.62, h, 0.7, q, 'grunge');
  s.put(c - 2.35, 0.92, 0.62, 0.24, 0.12, 0.3, 0x3f5f6a, 'grunge'); for (const v of [0.6, 0.84]) s.put(c - 2.35, 1.0, v, 0.34, 0.15, 0.08, STEEL, 'grunge'); s.cyl(c - 2.35, 1.03, 1.02, 0.025, 0.24, 'v', STEEL);   // vice
  s.put(c - 1.35, 0.92, 0.2, 0.8, 0.07, 0.5, 0x8a3426); for (let i = 0; i < 5; i++) s.put(c - 1.65 + i * 0.15, 0.99, 0.26, 0.05, 0.03, 0.36 - i * 0.04, STEEL); s.rings(c + 2.6, 0.92, 0.3, [[0, 0.18, 0.18], [0.16, 0.18, 0.18], [0.26, 0.05, 0.05], [0.36, 0.04, 0.04]], HAZARD);
  s.put(c + 2.6, 0.92, 0.55, 0.42, 0.2, 0.3, 0x5d5a3e, 'grunge'); s.solid(len, 0.92, 1.22, c);
  // Tool wall: every tool has its shape painted behind it, and two shapes are empty.
  s.put(c, 1.36, 0.01, 5.6, 1.3, 0.03, 0xa39672, 'grunge'); for (const y of [1.32, 2.64]) s.put(c, y, 0.01, 5.7, 0.06, 0.06, NAVY);
  const tool = (u: number, parts: [number, number, number, number, number][], gone = false) => { for (const [a, y, tw, th, q] of parts) { s.quad(c + u + a, y, 0.044, tw + 0.07, th + 0.07, RUBBER); if (!gone) s.box(c + u + a, y - th / 2, 0.075, tw, th, 0.04, q); } };
  const spanner = (h: number): [number, number, number, number, number][] => [[0, 2, 0.07, h, STEEL], [0, 2 + h / 2, 0.19, 0.13, STEEL], [0, 2 - h / 2, 0.15, 0.1, STEEL]];
  [0.8, 0.7, 0.6, 0.5, 0.42].forEach((h, i) => tool(2.55 - i * 0.28, spanner(h), i === 3)); tool(0.9, [[0, 1.86, 0.07, 0.56, P.oak], [0, 2.2, 0.36, 0.15, STEEL_DARK]]); tool(0.4, [[0, 1.86, 0.06, 0.5, P.oak], [0, 2.16, 0.26, 0.11, STEEL]]);
  tool(-0.35, [[0, 2.05, 0.86, 0.2, STEEL], [0.5, 2.02, 0.22, 0.3, P.oak]]); tool(-0.35, [[0, 1.62, 0.7, 0.1, STEEL_DARK], [0.38, 1.62, 0.16, 0.2, ORANGE]]);
  for (let i = 0; i < 4; i++) tool(-1.25 - i * 0.19, [[0, 2.22, 0.07, 0.2, [ORANGE, 0x3f6a86, ORANGE, 0x5f7a3e][i]], [0, 1.96, 0.035, 0.32, STEEL]]); tool(-2.35, [[-0.09, 1.95, 0.07, 0.7, RUST], [0.09, 1.95, 0.07, 0.7, RUST], [0, 2.36, 0.3, 0.16, STEEL]], true); tool(-1.55, [[0, 1.55, 0.5, 0.1, STEEL]]);
  k.box(5.1, 2.72, Z1 - 0.35, 2.2, 0.06, 0.2, STEEL); // lamp hood over the bench, tube dead
  k.box(5.1, 2.68, Z1 - 0.35, 2, 0.04, 0.1, 0x6d716c); for (const x of [4.3, 5.9]) k.box(x, 2.78, Z1 - 0.35, 0.03, 0.22, 0.03, STEEL_DARK);

  // Drill press, floor standing, then two drums in the corner.
  const d = -8.75; s.put(d, 0, 0.05, 0.56, 0.1, 0.8, STEEL_DARK, 'grunge'); s.cyl(d, 0.95, 0.24, 0.06, 1.75, 'y', STEEL, 10); s.put(d, 0.86, 0.26, 0.46, 0.06, 0.46, STEEL, 'grunge'); s.put(d, 1.5, 0.08, 0.36, 0.42, 0.72, 0x4f6a58, 'grunge'); s.put(d, 1.92, 0.1, 0.3, 0.12, 0.6, SKIRT); s.cyl(d, 1.32, 0.62, 0.05, 0.36, 'y', STEEL, 8); s.cyl(d, 1.08, 0.62, 0.018, 0.2, 'y', STEEL); for (let i = 0; i < 3; i++) s.box(d - 0.22, 1.64, 0.5, 0.03, 0.03, 0.4, STEEL, 'flat', { rx: i * 2.09 }); s.solid(0.6, 2.04, 0.85, d);
  for (const u of [-9.6, -10.36]) s.drum(u, 0.42, u < -10 ? RUST : 0x3f5f6a); s.solid(1.5, 0.88, 0.72, -10.02);

  // West wall: parts in stock. East wall: lathe, roller cabinet, gas bottles, more parts.
  w.shelves(-22.6, 4.4, 0.6, 3, [RUST, 0x4a5a62, 0x8a7a50, 0x5d5a3e]); w.pic(-27.2, 1.95, 1.5, 1, SKIRT, 0xa89d80, [[0.06, 0.94, 0.8, 0.92, NAVY], [0.08, 0.46, 0.12, 0.7, 0x7c8a86], [0.16, 0.38, 0.24, 0.58, 0xa89d80], [0.54, 0.92, 0.44, 0.7, 0x7c8a86], [0.54, 0.86, 0.26, 0.31, INK], [0.54, 0.9, 0.14, 0.19, INK]]);
  for (let i = 0; i < 2; i++) { const u = -26.4 - i * 1.6; w.put(u, 0.1, 0, 1.45, 0.86, 0.56, 0x8a3426, 'grunge'); for (let j = 0; j < 4; j++) { w.put(u, 0.16 + j * 0.2, 0.56, 1.36, 0.17, 0.015, 0x74291f, 'grunge'); w.put(u, 0.25 + j * 0.2, 0.575, 0.9, 0.03, 0.02, STEEL); } w.put(u, 0.96, 0, 1.49, 0.05, 0.6, SKIRT); for (const a of [-0.6, 0.6]) w.cyl(u + a, 0.06, 0.3, 0.06, 0.05, 'u', RUBBER); w.solid(1.49, 1.01, 0.6, u); }
  w.rings(-26.5, 1.01, 0.3, [[0, 0.3, 0.3], [0.22, 0.34, 0.34]], STEEL); w.put(-28, 1.01, 0.12, 0.6, 0.24, 0.34, 0x3f5f6a, 'grunge'); w.put(-28, 1.25, 0.26, 0.4, 0.05, 0.05, SKIRT);
  for (let i = 0; i < 5; i++) { w.put(-29.5 - i * 0.5, 2.2, 0, 0.05, 0.06, 0.16, SKIRT); const h = 0.5 - (i % 3) * 0.09; w.geo(new THREE.TorusGeometry(h * 0.42, 0.025, 4, 14).scale(0.5, 1.3, 1), -29.5 - i * 0.5, 2.2 - h * 0.52, 0.08, RUBBER); }
  e.shelves(22.5, 3.6, 0.56, 2, [0x5d5a3e, RUST, 0x4a5a62]);
  const lz = 26.4; e.put(lz, 0, 0.08, 2.5, 0.12, 0.6, SKIRT); for (const u of [-0.95, 0.85]) e.put(lz + u, 0.12, 0.1, 0.62, 0.62, 0.52, 0x4f6a58, 'grunge'); e.put(lz, 0.74, 0.06, 2.5, 0.16, 0.6, 0x4f6a58, 'grunge'); e.put(lz - 0.9, 0.9, 0.1, 0.66, 0.44, 0.48, 0x4f6a58, 'grunge'); e.cyl(lz - 0.5, 1.12, 0.34, 0.17, 0.12, 'u', STEEL, 12); e.cyl(lz + 0.15, 1.12, 0.34, 0.05, 1.2, 'u', RUST); e.put(lz + 0.92, 0.9, 0.18, 0.36, 0.3, 0.32, STEEL, 'grunge'); e.put(lz + 0.25, 0.9, 0.36, 0.3, 0.14, 0.26, STEEL_DARK); e.cyl(lz - 0.9, 1.2, 0.6, 0.09, 0.05, 'v', PAPER, 10); e.solid(2.56, 1.34, 0.7, lz);
  for (const [u, q] of [[28.7, 0x2f3d34], [29.06, 0x7a2c24]]) { e.cyl(u, 0.75, 0.24, 0.14, 1.3, 'y', q, 12, 'grunge'); e.cyl(u, 1.45, 0.24, 0.05, 0.14, 'y', STEEL); } e.put(28.88, 0.02, 0.04, 0.8, 0.06, 0.44, SKIRT); e.put(28.88, 0.9, 0.36, 0.8, 0.05, 0.03, STEEL); for (const a of [-0.38, 0.38]) e.put(28.88 + a, 0, 0.05, 0.04, 1.2, 0.04, STEEL); e.solid(0.84, 1.52, 0.48, 28.88);
  e.pic(26.4, 2.05, 1.5, 0.8, SKIRT, NAVY, [[0.08, 0.5, 0.2, 0.8, PAPER], [0.58, 0.92, 0.5, 0.8, HAZARD], [0.58, 0.92, 0.2, 0.38, PAPER]]);
  // Batteries on charge beside the door, and a wash basin on the other side.
  n.put(9.4, 0, 0, 2.8, 0.44, 0.5, STEEL_DARK, 'grunge'); for (let i = 0; i < 5; i++) { n.put(8.32 + i * 0.54, 0.44, 0.08, 0.42, 0.28, 0.32, i % 2 ? 0x26313a : RUBBER); for (const a of [-0.12, 0.12]) n.put(8.32 + i * 0.54 + a, 0.72, 0.2, 0.06, 0.05, 0.06, a < 0 ? 0x9a2f22 : STEEL); } n.put(9.4, 1.4, 0, 0.9, 0.6, 0.2, 0x4a5a62, 'grunge'); n.quad(9.4, 1.78, 0.205, 0.6, 0.16, PAPER); n.solid(2.8, 0.77, 0.5, 9.4);
  n.put(3.9, 0.5, 0, 1.5, 0.34, 0.5, STEEL, 'grunge'); n.put(3.9, 0.835, 0.07, 1.3, 0.012, 0.36, SKIRT); for (const a of [-0.65, 0.65]) n.put(3.9 + a, 0, 0.36, 0.07, 0.5, 0.07, STEEL_DARK); for (const a of [-0.3, 0.3]) n.put(3.9 + a, 1.06, 0, 0.05, 0.05, 0.2, P.brass); n.put(3.9, 1.25, 0, 1.2, 0.05, 0.16, STEEL); for (const a of [-0.4, -0.2, 0.3]) n.rings(3.9 + a, 1.3, 0.09, [[0, 0.11, 0.11], [0.18, 0.09, 0.09]], a > 0 ? HAZARD : PAPER); n.solid(1.5, 0.86, 0.5, 3.9);

  // The engine on its stand, hanging by two chains from the hoist beam that runs over the painted square.
  const x = 6.5, z = 27; for (const o of [-0.5, 0.5]) { k.box(x + o, 0.04, z, 0.1, 0.1, 1.5, 0x8a3426, 'grunge'); for (const q of [-0.68, 0.68]) k.add(new THREE.CylinderGeometry(0.06, 0.06, 0.05, 8).rotateZ(Math.PI / 2), x + o, 0.06, z + q, RUBBER); for (const q of [-0.5, 0.5]) k.box(x + o, 0.14, z + q, 0.08, 0.46, 0.08, 0x8a3426, 'grunge'); } for (const q of [-0.5, 0.5]) k.box(x, 0.52, z + q, 1.1, 0.08, 0.1, 0x8a3426, 'grunge');
  k.rings(x, 0.44, z, [[0, 0.4, 0.9], [0.2, 0.62, 1.16], [0.5, 0.62, 1.16], [0.62, 0.42, 1.1]], 0x5a6362, 'grunge', 0.16); for (const o of [-1, 1]) { k.box(x + o * 0.26, 0.98, z, 0.26, 0.16, 1.06, RUST, 'grunge', { rz: o * -0.4 }); for (let i = 0; i < 4; i++) k.add(new THREE.CylinderGeometry(0.05, 0.05, 0.24, 8).rotateZ(Math.PI / 2), x + o * 0.4, 0.86, z - 0.39 + i * 0.26, SKIRT); }
  k.add(new THREE.CylinderGeometry(0.24, 0.24, 0.08, 14).rotateX(Math.PI / 2), x, 0.76, z + 0.63, STEEL); k.add(new THREE.CylinderGeometry(0.13, 0.13, 0.07, 12).rotateX(Math.PI / 2), x + 0.18, 1.02, z - 0.6, STEEL); k.box(x, 1.08, z, 0.3, 0.16, 0.5, 0x3f5f6a, 'grunge');
  for (const q of [-1, 1]) k.box(x, 1.24, z + q * 0.17, 0.035, 0.72, 0.035, STEEL_DARK, 'flat', { rx: q * -0.42 }); k.box(x, 1.92, z, 0.04, 0.54, 0.04, STEEL_DARK); k.box(x, 2.42, z, 0.26, 0.3, 0.24, HAZARD, 'grunge'); k.box(x, 2.72, 26, 0.14, 0.2, 5.2, HAZARD, 'grunge'); for (const q of [-3.2, 1.2]) k.box(x, 2.9, z + q, 0.3, 0.1, 0.2, SKIRT);
  L.solid(x - 0.56, x + 0.56, 1.24, z - 0.76, z + 0.76);
  // A gearbox on a pallet under the spare belts.
  w.put(-30.5, 0, 0.04, 1.5, 0.1, 0.9, P.ply, 'planks'); w.put(-30.5, 0.1, 0.14, 1.2, 0.34, 0.66, 0x4b5552, 'grunge'); w.cyl(-30.05, 0.42, 0.48, 0.3, 0.3, 'u', STEEL, 14, 'grunge'); w.cyl(-30.8, 0.42, 0.48, 0.2, 0.7, 'u', 0x5a6362, 12, 'grunge'); w.cyl(-31.18, 0.42, 0.48, 0.06, 0.12, 'u', RUST); w.solid(1.5, 0.74, 0.94, -30.5);
  damp(k, '+x', 2.117, 2.86, 30.6, 2, 0.9, 0x5f5b4c, 2);
}

/** Canteen. x 11.1..21.9. Mustard and brick red over chequered lino; signature: the beds and the drawings of the people who stayed. */
export function furnishCanteen(L: Level) {
  const k = L.kit, r = room(11.1, 21.9, DEPOT_AT.doors.canteen), { n, s, w, e } = sides(L, r), BRICK = 0x7a4434, WALL = 0xb39a62, LINEN = [0x5b6f86, 0x8a5848, 0x6b7a55, 0x9a8250];
  course(L, r, 0, 1, 0.022, BRICK, 'tiles'); course(L, r, 0, 0.14, 0.036, SKIRT); course(L, r, 1, 1.07, 0.035, P.walnut, 'planks'); upper(L, r, 1.07, WALL); course(L, r, 2.88, 3, 0.06, P.cream);
  doorTrim(k, 'x', Z0, 1, 16.5, 1.6, P.walnut);
  floorQuad(L, 16.5, 27, 10.8, 13.8, 0x6f6550, 'grunge', 0.004); for (let i = 0; i < 10; i++) for (let j = 0; j < 13; j++) if ((i + j) % 2) floorQuad(L, 12 + i, 21 + j, 0.98, 0.98, 0x574034, 'grunge', 0.008);

  // Servery in the south-east corner: a deep counter with its cupboards behind it, kettle and cups at the back, bottles in reach.
  const c = 31.6; e.put(c, 0, 0, 4.6, 0.1, 1.24, SKIRT); e.put(c, 0.1, 0, 4.6, 0.78, 1.28, BRICK, 'grunge'); e.put(c, 0.88, 0, 4.6, 0.08, 1.34, P.cream, 'grunge');
  for (let i = 0; i < 5; i++) { e.put(c - 1.84 + i * 0.92, 0.18, 1.28, 0.84, 0.62, 0.02, i % 2 ? 0x8a5240 : 0x6b3a2c, 'grunge'); e.quad(c - 1.84 + i * 0.92, 0.7, 1.305, 0.2, 0.04, P.brass); } e.solid(4.6, 0.96, 1.34, c);
  e.put(c - 1.6, 0.96, 0.12, 0.56, 0.04, 0.44, SKIRT); for (const a of [-0.13, 0.13]) e.cyl(c - 1.6 + a, 1.01, 0.34, 0.1, 0.03, 'y', RUBBER, 10); e.rings(c - 1.47, 1.02, 0.34, [[0, 0.24, 0.24], [0.16, 0.26, 0.26], [0.24, 0.12, 0.12]], STEEL, 'flat', 0.5); e.box(c - 1.3, 1.12, 0.34, 0.12, 0.05, 0.05, STEEL); e.box(c - 1.47, 1.27, 0.34, 0.2, 0.05, 0.05, RUBBER);
  e.rings(c - 0.75, 0.96, 0.34, [[0, 0.32, 0.32], [0.52, 0.32, 0.32], [0.58, 0.2, 0.2]], STEEL, 'grunge', 0.5); e.box(c - 0.75, 1.04, 0.54, 0.05, 0.05, 0.1, SKIRT);
  for (let i = 0; i < 8; i++) e.rings(c - 0.25 + (i % 4) * 0.16, 0.96, 0.22 + (i > 3 ? 0.17 : 0), [[0, 0.09, 0.09], [0.11, 0.11, 0.11]], [P.ivory, 0x5b7a86, P.ivory, BRICK][i % 4]); e.put(c + 0.95, 0.96, 0.1, 0.62, 0.34, 0.42, STEEL, 'grunge'); e.quad(c + 0.88, 1.14, 0.525, 0.38, 0.22, 0x18242a); e.folded(c + 1.7, 0.96, 0.3, 0.5, 0.36, [PAPER, LINEN[0], PAPER], 0.05);
  e.rings(c - 1.6, 0.96, 0.95, [[0, 0.2, 0.2], [0.1, 0.4, 0.4], [0.13, 0.38, 0.38]], P.ivory); e.put(c - 1, 0.96, 0.8, 0.36, 0.03, 0.26, P.oak, 'planks');
  for (const y of [1.56, 2.02]) { e.put(c, y, 0, 4.4, 0.05, 0.3, P.walnut, 'planks'); } for (const u of [-2.1, -0.7, 0.7, 2.1]) e.put(c + u, 1.5, 0, 0.05, 0.9, 0.26, P.walnut, 'planks');
  for (let i = 0; i < 9; i++) if (i !== 4) { const q = [BRICK, 0x5b7a5a, P.ochre, 0x5b7a86][i % 4], h = [0.2, 0.26, 0.16][i % 3]; e.put(c - 1.84 + i * 0.44, 1.61, 0.06, 0.28, h, 0.18, q); e.put(c - 1.84 + i * 0.44, 1.61 + h * 0.3, 0.055, 0.285, h * 0.4, 0.19, PAPER); if (i % 2) e.rings(c - 1.8 + i * 0.44, 2.07, 0.15, [[0, 0.17, 0.17], [0.24, 0.17, 0.17]], [P.ochre, STEEL, BRICK][i % 3]); }
  // Fridge beside it, with the rota under magnets; water barrels for when the taps stop.
  const f = 28.9; e.put(f, 0, 0.02, 0.76, 0.06, 0.6, SKIRT); e.put(f, 0.06, 0, 0.78, 1.78, 0.68, P.cream, 'grunge'); e.quad(f, 1.32, 0.685, 0.78, 0.025, SKIRT); for (const y of [0.9, 1.42]) e.put(f - 0.3, y, 0.68, 0.04, 0.3, 0.05, STEEL); e.quad(f + 0.1, 1.6, 0.69, 0.26, 0.34, PAPER); e.lines(f + 0.1, 1.6, 0.694, 0.2, 0.26, 4, INK); e.quad(f + 0.08, 1.05, 0.69, 0.3, 0.22, 0x8fa3a0); e.solid(0.78, 1.84, 0.7, f);
  for (const u of [27.9, 27.22]) { e.cyl(u, 0.42, 0.36, 0.29, 0.84, 'y', 0x3f6478, 14, 'grunge'); e.cyl(u, 0.86, 0.36, 0.2, 0.04, 'y', PAPER, 10); e.cyl(u, 0.55, 0.36, 0.298, 0.04, 'y', 0x2f4c5c, 14); } e.solid(1.32, 0.88, 0.68, 27.56);

  // Three long tables: supper, a game of cards, and the road map with a lantern under the lamp.
  for (const [x, z, set] of [[13.9, 23.4, 0], [19.2, 22.9, 1], [16.5, 27.6, 2]] as const) {
    const t = new Wall(L, '+z', x, z); t.box(0, 0.72, 0, 2.2, 0.06, 0.86, P.cream, 'grunge'); t.box(0, 0.69, 0, 2.22, 0.04, 0.88, SKIRT); for (const u of [-0.95, 0.95]) { t.box(u, 0, 0, 0.08, 0.7, 0.08, STEEL_DARK); t.box(u, 0, 0, 0.08, 0.05, 0.7, STEEL_DARK); } t.solid(2.22, 0.78, 0.88, 0, -0.44);
    for (const u of [-0.6, 0.6]) { chair(L, '+z', x + u, z - 0.68, set === 1 ? 0x5b7a5a : BRICK); chair(L, '-z', x + u, z + 0.68, set === 1 ? BRICK : 0x5b7a5a); }
    if (set === 2) { t.box(-0.25, 0.78, 0, 1.1, 0.008, 0.66, 0xa9a184); for (const [a, b, bw, bd, q] of [[-0.5, -0.16, 0.36, 0.05, 0x3f6a86], [-0.2, 0.05, 0.05, 0.44, 0x9a2f22], [0.06, 0.18, 0.3, 0.05, 0x3f6a86], [-0.52, 0.18, 0.2, 0.16, 0x7f8f6a]]) t.box(a, 0.788, b, bw, 0.003, bd, q); t.rings(0.62, 0.78, 0, [[0, 0.2, 0.2], [0.05, 0.16, 0.16], [0.24, 0.16, 0.16], [0.3, 0.08, 0.08]], HAZARD, 'flat', 0.5); t.box(0.9, 0.78, -0.16, 0.24, 0.16, 0.1, SKIRT); }
    else if (set) { t.box(0, 0.78, 0, 0.62, 0.012, 0.42, 0x4f6a52); for (let i = 0; i < 6; i++) t.box(-0.2 + (i % 3) * 0.2, 0.792, -0.09 + (i > 2 ? 0.18 : 0), 0.09, 0.004, 0.13, i % 2 ? BRICK : P.ivory); t.rings(0.7, 0.78, -0.1, [[0, 0.09, 0.09], [0.11, 0.11, 0.11]], P.ivory); }
    else { for (const u of [-0.6, 0.6]) { t.rings(u, 0.78, -0.2, [[0, 0.14, 0.14], [0.05, 0.24, 0.24]], P.ivory); t.rings(u + 0.24, 0.78, 0.05, [[0, 0.08, 0.08], [0.1, 0.1, 0.1]], LINEN[0]); } t.rings(0, 0.78, 0, [[0, 0.2, 0.2], [0.2, 0.26, 0.26], [0.24, 0.24, 0.24]], STEEL); t.box(0, 1.0, 0.08, 0.03, 0.03, 0.3, STEEL); }
  }

  // Sleeping corner: four camp beds with their heads to the west wall and a crate between each pair, behind a sheet on a line.
  [26.9, 28.7, 30.5, 32.3].forEach((z, i) => {
    w.put(-z, 0.28, 0.04, 0.82, 0.06, 1.9, STEEL_DARK); for (const a of [-0.36, 0.36]) for (const v of [0.12, 1.0, 1.86]) w.box(-z + a, 0, v, 0.05, 0.28, 0.05, STEEL); w.soft(-z, 0.34, 1, 0.78, 0.12, 1.86, 0x8d8670, 0.04); w.soft(-z, 0.45, 0.28, 0.56, 0.11, 0.34, P.ivory, 0.04);
    k.drape(11.1 + 1.28, 0.3, z, 1.26, 0.2, 0.88, LINEN[i], 'fabric', 0.02); w.solid(0.88, 0.5, 1.96, -z);
    if (i < 3) { const u = -z - 0.9; w.put(u, 0, 0.02, 0.56, 0.46, 0.42, P.ply, 'planks'); w.put(u, 0.2, 0.44, 0.4, 0.07, 0.01, SKIRT); if (i % 2) w.books(u - 0.12, 0.46, 0.2, 0.24, 0.16, [BRICK, LINEN[0], P.ochre], 0.2); else { w.rings(u, 0.46, 0.2, [[0, 0.1, 0.1], [0.12, 0.1, 0.1]], P.ivory); w.rings(u, 0.58, 0.2, [[0, 0.03, 0.03], [0.05, 0.03, 0.03]], HAZARD); } w.solid(0.6, 0.47, 0.46, u); }
  });
  for (let i = 0; i < 3; i++) w.soft(-33.45, i * 0.14, 0.9 - i * 0.05, 0.6, 0.14, 0.5 - i * 0.03, LINEN[(i + 1) % 4], 0.04); w.solid(0.62, 0.42, 0.52, -33.45, 0.62);
  // Drawings taped over the beds: a house, a bus, a sun, four people.
  const draw = (u: number, y: number, bits: [number, number, number, number, number][], tilt: number) => { w.quad(u, y, 0.02, 0.52, 0.4, P.ivory, 'flat', tilt); bits.forEach(([a, b, bw, bh, q], i) => w.quad(u + a, y + b, 0.024 + i * 0.002, bw, bh, q, 'flat', tilt)); };
  draw(-27.1, 1.7, [[0, -0.05, 0.24, 0.16, BRICK], [0, 0.07, 0.18, 0.08, 0x3a4450], [0.02, -0.08, 0.05, 0.1, P.ochre]], 0.05); draw(-28.1, 1.95, [[0, -0.02, 0.34, 0.14, 0x3b6a50], [0, 0.02, 0.28, 0.05, 0x9fb4c0], [-0.1, -0.11, 0.07, 0.05, INK], [0.1, -0.11, 0.07, 0.05, INK]], -0.06); draw(-29.2, 1.66, [[0.1, 0.09, 0.12, 0.12, HAZARD], [0, -0.14, 0.44, 0.07, 0x5f7a3e]], 0.03); draw(-30.3, 1.9, [[-0.15, -0.03, 0.06, 0.2, BRICK], [-0.05, -0.05, 0.06, 0.16, 0x3f6a86], [0.05, -0.03, 0.06, 0.2, 0x5f7a3e], [0.15, -0.07, 0.05, 0.12, P.ochre]], -0.04);
  for (const z of [27.5, 31.7]) k.box(12.9, 2.42, z, 3.6, 0.018, 0.018, SKIRT); for (const [x, z, a, h, q] of [[11.8, 31.7, 0.7, 0.42, PAPER], [12.7, 31.7, 0.5, 0.36, LINEN[0]], [13.6, 31.7, 0.6, 0.4, LINEN[2]], [11.9, 27.5, 0.5, 0.36, LINEN[1]], [12.8, 27.5, 0.7, 0.42, 0x8a8a78], [13.7, 27.5, 0.4, 0.36, LINEN[3]]]) k.curtain(x, 2.43 - h, z, a, h, q, 2);

  // South wall: a back seat out of a bus for a sofa, a low crate table, shelves of tins and the window over it all.
  const u = -16.4; s.put(u, 0, 0.05, 2.6, 0.2, 0.6, SKIRT); s.soft(u, 0.2, 0.42, 2.7, 0.24, 0.72, 0x3f5f6a, 0.06); s.soft(u, 0.4, 0.13, 2.7, 0.52, 0.2, 0x3f5f6a, 0.06); for (let i = 0; i < 3; i++) s.quad(u - 0.9 + i * 0.9, 0.68, 0.236, 0.7, 0.1, ORANGE); s.solid(2.72, 0.92, 0.8, u);
  L.box(15.4, 17.4, 1.3, 2.3, Z1 - 0.03, Z1, mat(0x4a607c, 'none', 0x5f80b0, 0.5), false); for (const y of [1.24, 1.78, 2.3]) s.put(u, y, 0, 2.12, 0.06, 0.07, P.walnut); for (const a of [-1.03, 0, 1.03]) s.put(u + a, 1.24, 0, 0.06, 1.12, 0.07, P.walnut); for (const a of [-1, 1]) s.curtain(u + a * 1.3, 1.1, 0.12, 0.44, 1.34, BRICK, 3); s.put(u, 2.44, 0.08, 3.2, 0.05, 0.05, P.walnut);
  s.put(-19.15, 0, 0, 2.2, 0.86, 0.5, P.oak, 'planks'); for (const a of [-0.72, 0, 0.72]) { s.put(-19.15 + a, 0.08, 0.5, 0.66, 0.7, 0.02, 0x8a6a42, 'planks'); s.quad(-19.15 + a + 0.24, 0.5, 0.525, 0.05, 0.12, INK); } s.put(-19.15, 0.86, 0, 2.26, 0.05, 0.54, P.walnut, 'planks'); s.solid(2.26, 0.91, 0.54, -19.15);
  s.put(-18.7, 0.91, 0.1, 0.56, 0.32, 0.26, 0x4a3a30, 'planks'); s.quad(-18.82, 1.07, 0.365, 0.22, 0.2, 0x8a7a58); s.cyl(-18.52, 1.07, 0.37, 0.05, 0.02, 'v', P.brass); for (let i = 0; i < 5; i++) s.rings(-19.2 - i * 0.17, 0.91, 0.24, [[0, 0.13, 0.13], [0.17, 0.13, 0.13]], [BRICK, STEEL, P.ochre][i % 3]);
  s.pic(-19.15, 1.95, 1.3, 0.86, P.walnut, 0x3f5a52, [[0.1, 0.5, 0.7, 0.78, PAPER], [0.1, 0.7, 0.5, 0.56, PAPER], [0.1, 0.62, 0.32, 0.38, PAPER], [0.1, 0.74, 0.14, 0.2, PAPER]]);

  // Notice board west of the door, a coat rail east of it.
  n.put(13.3, 1.25, 0.01, 2.4, 1.1, 0.03, 0x8a6a42, 'grunge'); for (const y of [1.2, 2.33]) n.put(13.3, y, 0.01, 2.5, 0.06, 0.05, P.walnut, 'planks'); for (const [a, y, bw, bh, q] of [[-0.9, 1.95, 0.4, 0.52, PAPER], [-0.4, 1.7, 0.34, 0.44, 0xb0a070], [0.1, 2, 0.42, 0.3, P.ivory], [0.15, 1.56, 0.36, 0.42, PAPER], [0.72, 1.9, 0.5, 0.62, P.ivory]]) { n.quad(13.3 + a, y, 0.045, bw, bh, q); n.lines(13.3 + a, y - 0.03, 0.049, bw * 0.78, bh * 0.66, 4, 0x6a6353); n.quad(13.3 + a, y + bh / 2 - 0.03, 0.05, 0.04, 0.04, 0x9a2f22); }
  n.put(19.4, 1.7, 0, 2.6, 0.12, 0.05, P.walnut, 'planks'); for (let i = 0; i < 6; i++) n.put(18.3 + i * 0.44, 1.66, 0.05, 0.04, 0.05, 0.1, P.brass); for (const [i, q] of [[0, 0x4a5644], [2, ORANGE], [3, LINEN[0]], [5, 0x4a3a30]]) n.rings(18.3 + i * 0.44, 0.92, 0.14, [[0, 0.4, 0.14], [0.5, 0.38, 0.2], [0.76, 0.12, 0.1]], q, 'fabric', 0.35);
  e.pic(24.7, 1.9, 1.5, 1, P.walnut, 0x7f97a0, [[0, 1, 0, 0.34, 0x5a7050], [0.2, 0.8, 0.24, 0.52, 0x8a4a34], [0.26, 0.74, 0.38, 0.48, 0xb8c4c4]]); e.bench(24.7, 2, P.oak); clock(n, 16.5, 2.6, 0.03, 0.2, P.walnut);
}

/** Lockers and wash room. x 22.1..29.9. Pale mint tile and sea green steel; signature: the red axe case at the end of the aisle. */
export function furnishLockers(L: Level) {
  const k = L.kit, r = room(22.1, 29.9, DEPOT_AT.doors.lockers), { n, s, w, e } = sides(L, r), MINT = 0x9fb0a0, SEA = 0x47726a, WHITE = 0xc2c6b8;
  course(L, r, 0, 2, 0.022, MINT, 'tiles'); course(L, r, 0, 0.14, 0.036, SEA); course(L, r, 1.94, 2.02, 0.034, SEA, 'flat'); upper(L, r, 2.02, 0x7d8a80); course(L, r, 2.9, 3, 0.05, SKIRT);
  doorTrim(k, 'x', Z0, 1, 26, 1.6, SEA);
  floorQuad(L, 26, 27, 7.8, 13.8, SEA, 'tiles', 0.004); floorQuad(L, 26, 27, 7.2, 13.2, 0x9aa198, 'tiles', 0.008); for (const z of [24.4, 29.6]) { floorQuad(L, 26, z, 0.5, 0.5, SKIRT, 'flat', 0.012); }
  stain(k, null, 27.4, 0.0115, 30.8, 2, 1.4, 0x6b7a76, 3, 'flat');
  // Steel lockers down both long walls.
  w.lockers(-23.5, 6.6, 1.95, 0.5, 14, 1, 0x35524c, SEA, 0x5d8a7e); e.lockers(23.9, 7.4, 1.95, 0.5, 16, 1, 0x35524c, SEA, 0x5d8a7e);
  for (const [f, at, a] of [[w, -23.5, 6.6], [e, 23.9, 7.4]] as const) { f.put(at, 1.95, 0, a, 0.07, 0.54, SKIRT); for (const [o, h, q] of [[-a * 0.3, 0.3, 0x8a7a50], [a * 0.05, 0.22, 0x5b6f86], [a * 0.28, 0.36, 0x7a4434]]) f.put(at + o, 2.02, 0.06, 0.6, h, 0.36, q, 'grunge'); }
  // Changing benches down the middle, two back to back.
  for (const z of [24.3, 29.4]) { const len = z < 27 ? 3 : 2.2; for (const o of [-0.24, 0.24]) { k.box(26 + o, 0.42, z, 0.4, 0.06, len, P.oak, 'planks'); for (const q of [-1, 1]) k.box(26 + o, 0, z + q * (len / 2 - 0.2), 0.3, 0.42, 0.06, SEA); } k.box(26, 0.48, z, 0.05, 1.2, 0.05, SEA); for (const q of [-1, 1]) k.box(26, 0.48, z + q * (len / 2 - 0.1), 0.05, 1.2, 0.05, SEA); k.box(26, 1.62, z, 0.08, 0.07, len, SEA); for (let i = 0; i < 5; i++) for (const o of [-0.09, 0.09]) k.box(26 + o, 1.58, z - len / 2 + 0.3 + i * (len - 0.6) / 4, 0.12, 0.04, 0.04, P.brass); L.solid(25.56, 26.44, 1.7, z - len / 2, z + len / 2); }
  k.rings(26.16, 0.94, 23.5, [[0, 0.16, 0.42], [0.4, 0.2, 0.4], [0.62, 0.08, 0.1]], ORANGE, 'fabric', 0.35); k.soft(25.76, 0.48, 25.2, 0.3, 0.2, 0.5, 0x5b6f86, 'fabric', 0.05); k.soft(26.24, 0.48, 29.9, 0.34, 0.1, 0.4, WHITE, 'fabric', 0.03); for (const o of [0, 0.16]) k.soft(25.76, 0, 24.2 + o, 0.3, 0.12, 0.12, RUBBER, 'flat', 0.03);
  // First aid: the cabinet on the west wall with a treatment couch squared under it.
  const a = -28; w.put(a, 1.35, 0, 0.86, 0.72, 0.2, WHITE, 'grunge'); w.quad(a, 1.71, 0.205, 0.42, 0.13, 0x9a2f22); w.quad(a, 1.71, 0.207, 0.13, 0.42, 0x9a2f22); w.put(a, 0.12, 0.02, 0.5, 0.36, 1.7, STEEL, 'grunge'); for (const v of [0.12, 1.6]) for (const o of [-0.3, 0.3]) w.box(a + o, 0, v, 0.05, 0.5, 0.05, STEEL_DARK); w.put(a, 0.46, 0, 0.76, 0.05, 1.84, STEEL_DARK); w.soft(a, 0.5, 0.92, 0.76, 0.12, 1.84, SEA, 0.04); w.soft(a, 0.6, 0.28, 0.6, 0.12, 0.36, WHITE, 0.04); w.solid(0.78, 0.62, 1.86, a);
  w.pic(-29.15, 1.6, 0.6, 0.9, SEA, WHITE, [[0.4, 0.6, 0.2, 0.7, MINT], [0.42, 0.58, 0.7, 0.84, MINT], [0.2, 0.8, 0.54, 0.62, MINT], [0.1, 0.9, 0.06, 0.12, INK]]);
  // Three basins under one long mirror.
  const b = -31.9; w.put(b, 0.72, 0, 3.3, 0.16, 0.54, WHITE, 'grunge'); w.put(b, 0.5, 0.04, 3.2, 0.22, 0.1, STEEL); for (const o of [-1.1, 0, 1.1]) { w.put(b + o, 0.882, 0.12, 0.62, 0.012, 0.34, 0x5f6c6a); w.box(b + o, 0.88, 0.07, 0.05, 0.2, 0.05, P.brass); w.box(b + o, 1.06, 0.14, 0.05, 0.05, 0.18, P.brass); w.box(b + o, 0.2, 0.2, 0.09, 0.52, 0.09, STEEL); } for (const o of [-1.6, 1.6]) w.put(b + o, 0, 0.4, 0.07, 0.72, 0.07, STEEL_DARK);
  w.put(b, 1.22, 0, 3.2, 0.84, 0.05, SEA); w.quad(b, 1.64, 0.055, 3.08, 0.72, 0x6c8488); for (const o of [-0.9, 0.5]) w.quad(b + o, 1.64, 0.058, 0.1, 0.7, 0x8a9fa2, 'flat', -0.3); w.solid(3.34, 0.9, 0.56, b);
  // Two showers on the east wall, one curtain torn half down.
  for (const z of [27.75, 29.55, 31.35]) { e.put(z, 0, 0, 0.1, 2.1, 1.15, MINT, 'tiles'); e.put(z, 2.1, 0, 0.12, 0.05, 1.2, SEA); e.solid(0.1, 2.15, 1.2, z); }
  for (const [z, torn] of [[28.65, 0], [30.45, 1]] as const) { e.put(z, 0, 0, 1.7, 0.1, 1.12, WHITE, 'grunge'); e.put(z, 0.1, 0.4, 0.3, 0.006, 0.3, SKIRT); e.box(z, 2.1, 0.12, 0.05, 0.05, 0.24, P.brass); e.rings(z, 2, 0.26, [[0, 0.22, 0.22], [0.08, 0.1, 0.1]], P.brass); e.box(z, 1.1, 0.05, 0.05, 1, 0.05, P.brass); e.put(z, 2.04, 1.08, 1.7, 0.04, 0.04, STEEL); if (torn) { e.curtain(z + 0.55, 0.2, 1.1, 0.55, 1.84, 0x6f8a8a, 3); e.solid(1.7, 0.2, 1.12, z); } else { e.curtain(z, 0.2, 1.1, 1.64, 1.84, 0x6f8a8a, 6); e.solid(1.7, 2.1, 1.14, z); } }
  // South wall: the axe case over its spot, a laundry basket one side, towels the other.
  const x = -26; s.put(x, 1.18, 0, 1.26, 0.74, 0.1, 0x9a2f22, 'grunge'); s.quad(x, 1.55, 0.104, 1.1, 0.58, 0x3a1c18); s.put(x, 1.08, 0, 1.4, 0.08, 0.14, SKIRT); s.pic(x, 2.32, 0.9, 0.36, 0x9a2f22, WHITE, [[0.12, 0.88, 0.34, 0.66, 0x9a2f22]]); for (const o of [-1, 1]) s.quad(x + o * 0.58, 1.55, 0.107, 0.05, 0.62, STEEL); for (const o of [-0.25, 0.2]) s.put(x + o, 1.44, 0.1, 0.05, 0.05, 0.05, STEEL);
  s.bench(-23.9, 1.6, P.oak, SEA); for (let i = 0; i < 4; i++) s.put(-24.4 + i * 0.36, 1.72, 0, 0.05, 0.06, 0.1, P.brass); for (const i of [0, 2]) s.curtain(-24.4 + i * 0.36, 1.05, 0.08, 0.3, 0.7, i ? WHITE : 0x7a4434, 2);
  s.rings(-28.2, 0, 0.42, [[0, 0.62, 0.62], [0.72, 0.78, 0.78], [0.78, 0.8, 0.8]], P.wicker, 'boucle', 0.2); s.soft(-28.2, 0.7, 0.42, 0.62, 0.2, 0.62, WHITE, 0.08); s.solid(0.8, 0.88, 0.82, -28.2); s.put(-29.2, 0, 0, 1, 1.9, 0.5, 0x35524c, 'grunge'); for (const o of [-0.24, 0.24]) s.put(-29.2 + o, 0.08, 0.5, 0.45, 1.76, 0.02, SEA, 'grunge'); s.solid(1, 1.9, 0.52, -29.2);
  n.pic(23.7, 1.55, 1.2, 0.86, SEA, WHITE, [[0.06, 0.94, 0.78, 0.92, SEA], [0.08, 0.5, 0.12, 0.66, 0x7a8a86], [0.58, 0.9, 0.5, 0.58, INK], [0.58, 0.8, 0.3, 0.38, INK]]); n.extinguisher(28.1);
}

/** Control room. x 30.1..37.9. Slate and black under a low grey light; signature: three gate lamps as big as plates, seen from the door. */
export function furnishControl(L: Level) {
  const k = L.kit, r = room(30.1, 37.9, DEPOT_AT.doors.control), side = DEPOT_AT.link[1], { n, s, w, e } = sides(L, r), SLATE = 0x46525e, PANEL = 0x59656e, CARPET = 0x4a3a42;
  r.gaps!.E = [[side - 1, side + 1]];
  course(L, r, 0, 0.9, 0.022, 0x2f3840, 'planks'); course(L, r, 0, 0.12, 0.036, RUBBER); course(L, r, 0.9, 0.95, 0.03, STEEL, 'flat'); upper(L, r, 0.95, SLATE, 'fabric'); uprights(L, r, 1.2, 0.03, 0.96, 2.84, 0.016, 0x333c45); course(L, r, 2.84, 3, 0.05, RUBBER);
  doorTrim(k, 'x', Z0, 1, 34, 1.6, STEEL); doorTrim(k, 'z', 37.9, -1, side, 2, STEEL); sign(e, side, 2.52, 0.01, 1.3, 'OFFICES');
  floorQuad(L, 34, 27, 7.8, 13.8, 0x33292f, 'fabric', 0.004); for (let i = 0; i < 7; i++) for (let j = 0; j < 13; j++) floorQuad(L, 31 + i, 21 + j, 0.98, 0.98, (i + j) % 2 ? CARPET : 0x41343b, 'fabric', 0.008);
  floorQuad(L, 34, 33.1, 2.6, 1.5, HAZARD, 'grunge', 0.0105); floorQuad(L, 34, 33.1, 2.4, 1.3, 0x2f3134, 'grunge', 0.0125);

  // Gate panel on the south wall: a lamp for each step, the lever under the middle one, and the bus lane drawn below them.
  const c = -34, lit = ([[0x7a2a1c, 0xd0341c, 1.1], [0x7a5a1c, 0xe09a28, 0.35], [0x2c4a30, 0x3fae58, 0.15]] as const).map(([q, e, i]) => { const m = uniqueMat(q, 'none'); m.emissive.set(e); m.emissiveIntensity = i; return m; }); // their own materials: the game brightens them one by one
  s.put(c, 0.85, 0, 2.5, 1.55, 0.2, PANEL, 'grunge'); s.put(c, 0, 0, 2.3, 0.85, 0.14, 0x2f3840, 'grunge'); for (const y of [0.83, 2.36]) s.put(c, y, 0, 2.58, 0.07, 0.24, RUBBER);
  [0.72, 0, -0.72].forEach((u, i) => { s.cyl(c + u, 2.02, 0.21, 0.27, 0.06, 'v', RUBBER, 18); const m = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.05, 18), lit[i]), [x, z] = s.at(c + u, 0.25); m.position.set(x, 2.02, z); m.rotation.x = Math.PI / 2; m.name = `gate-lamp-${i}`; L.group.add(m); s.quad(c + u, 1.67, 0.206, 0.34, 0.09, PAPER); });
  s.put(c, 0.98, 0.2, 0.34, 0.6, 0.04, HAZARD); s.put(c, 1.02, 0.24, 0.24, 0.52, 0.006, RUBBER); s.rod([c, 1.2, 0.24], [c, 1.42, 0.42], 0.07, STEEL); s.box(c, 1.38, 0.43, 0.3, 0.1, 0.1, 0x9a2f22); s.hazard(c, 0.89, 0.206, 2.4, 0.08, 14);
  for (const o of [-1, 1]) for (let i = 0; i < 6; i++) { const x = c + o * (0.42 + (i % 3) * 0.26), y = 1.42 - (i > 2 ? 0.24 : 0); s.cyl(x, y, 0.21, 0.055, 0.04, 'v', [SKIRT, HAZARD, 0x9a2f22, SKIRT, 0x4f6b45, SKIRT][i], 10); } s.solid(2.58, 2.43, 0.26, c);
  for (const o of [-0.9, 0.9]) s.put(c + o, 2.43, 0.04, 0.12, 0.45, 0.1, STEEL);

  // Desk along the east wall under twelve screens. Four are still getting a picture.
  const d = 26; e.put(d, 0.72, 0, 5.4, 0.06, 0.9, 0x4b4f52, 'grunge'); e.put(d, 0.7, 0.9, 5.4, 0.09, 0.02, RUBBER); for (const u of [-2.62, -0.9, 0.9, 2.62]) e.put(d + u, 0, 0.06, 0.08, 0.72, 0.78, SKIRT); e.put(d, 0.2, 0.04, 5.3, 0.5, 0.04, 0x2f3840); e.solid(5.4, 0.78, 0.92, d);
  for (const u of [-1.8, 0, 1.8]) { e.put(d + u, 0.78, 0.2, 0.3, 0.04, 0.24, SKIRT); e.put(d + u, 0.82, 0.28, 0.08, 0.1, 0.06, SKIRT); e.put(d + u, 0.9, 0.2, 0.66, 0.44, 0.22, 0x3a4046); e.put(d + u, 0.79, 0.56, 0.5, 0.025, 0.18, 0x6a7074); }
  const glow = [mat(0x24443c, 'none', 0x4f9a80, 0.55), mat(0x26343f, 'none', 0x5f86a6, 0.5)];
  const tube = (u: number, y: number, v: number, tw: number, th: number, m: THREE.Material | null) => { if (!m) { e.quad(u, y, v, tw, th, 0x14191c); return; } const [x, z] = e.at(u, v); L.box(x - 0.004, x + 0.004, y - th / 2, y + th / 2, z - tw / 2, z + tw / 2, m, false); };
  tube(d - 1.8, 1.13, 0.426, 0.54, 0.33, glow[0]); tube(d, 1.13, 0.426, 0.54, 0.33, glow[0]); tube(d + 1.8, 1.13, 0.426, 0.54, 0.33, null); for (const u of [-1.8, 0]) for (let i = 0; i < 4; i++) e.quad(d + u - 0.08 + (i % 2) * 0.05, 1.23 - i * 0.065, 0.434, 0.34 - (i % 3) * 0.06, 0.02, 0x9fd0b8);
  e.put(d, 1.5, 0, 5, 1.26, 0.06, RUBBER); for (let i = 0; i < 6; i++) for (let j = 0; j < 2; j++) {
    const u = d - 2.05 + i * 0.82, y = 1.82 + j * 0.6, on = [1, 4, 6, 9].includes(i + j * 6); e.put(u, y - 0.27, 0.06, 0.76, 0.54, 0.16, 0x3a4046); tube(u, y, 0.226, 0.64, 0.42, on ? glow[1] : null);
    if (on) { e.quad(u, y - 0.12, 0.233, 0.6, 0.14, 0x2f3d48); e.quad(u + (i - 2) * 0.07, y + 0.02, 0.236, 0.16, 0.24, 0x1c262e); e.quad(u - 0.2, y + 0.17, 0.236, 0.14, 0.03, PAPER); } else if ((i + j) % 3 === 0) e.quad(u + 0.08, y + 0.03, 0.23, 0.05, 0.4, 0x2b353a, 'flat', -0.5);
  }
  for (const u of [-1.8, 0]) chair(L, '+x', 37 - 0.42, d + u, 0x3f4a52); e.rings(d + 0.9, 0.78, 0.55, [[0, 0.09, 0.09], [0.11, 0.11, 0.11]], PAPER); e.put(d + 1, 0.78, 0.2, 0.3, 0.05, 0.22, 0x8a7a50); e.box(d - 0.9, 0.78, 0.4, 0.16, 0.05, 0.14, SKIRT); e.box(d - 0.9, 0.83, 0.42, 0.03, 0.22, 0.03, STEEL, 'flat', { rx: 0.4 });

  // Switch cabinets the length of the west wall: grey doors, meters, a row of pilot lamps.
  const q = -26.6; w.put(q, 0, 0, 5.6, 0.1, 0.6, RUBBER); for (let i = 0; i < 6; i++) { const u = q - 2.33 + i * 0.932; w.put(u, 0.1, 0, 0.925, 2, 0.64, PANEL, 'grunge'); w.put(u, 0.16, 0.64, 0.84, 1.86, 0.02, i === 4 ? 0x3f494f : 0x66727a, 'grunge'); w.put(u + 0.34, 0.95, 0.66, 0.05, 0.26, 0.03, RUBBER); if (i === 4) continue; for (const o of [-0.2, 0.12]) { w.quad(u + o, 1.76, 0.665, 0.26, 0.2, PAPER); w.quad(u + o + 0.02, 1.74, 0.668, 0.015, 0.13, INK, 'flat', 0.5 - i * 0.3); } for (let j = 0; j < 4; j++) w.quad(u - 0.24 + j * 0.13, 1.5, 0.665, 0.06, 0.06, [0x8a3426, 0x4f6b45, HAZARD, SKIRT][(i + j) % 4]); w.quad(u - 0.1, 0.5, 0.665, 0.4, 0.3, 0x39434a); for (let j = 0; j < 4; j++) w.quad(u - 0.1, 0.4 + j * 0.065, 0.668, 0.36, 0.02, RUBBER); }
  // The fifth has its door open on a scorched frame.
  { const u = q - 2.33 + 4 * 0.932; w.quad(u, 1.1, 0.664, 0.74, 1.7, 0x1a1c1e); for (let j = 0; j < 5; j++) { w.quad(u, 0.5 + j * 0.3, 0.668, 0.64, 0.12, j % 2 ? 0x5a4634 : 0x4a5258); for (let i = 0; i < 4; i++) w.quad(u - 0.24 + i * 0.16, 0.5 + j * 0.3, 0.671, 0.05, 0.08, [RUST, 0x8a8672][i % 2]); } w.quad(u + 0.2, 0.72, 0.674, 0.2, 0.18, HAZARD); }
  w.solid(5.62, 2.1, 0.68, q); w.put(q, 2.62, 0.1, 13, 0.06, 0.4, STEEL_DARK, 'grunge'); for (const v of [0.16, 0.26, 0.38]) w.put(q, 2.68, v, 13, 0.05, 0.05, RUBBER); for (let i = 0; i < 6; i++) w.put(q - 2.33 + i * 0.932, 2.1, 0.24, 0.14, 0.54, 0.14, STEEL_DARK);
  w.shelves(-31.7, 3, 0.5, 2, [0x4a5a62, 0x7a4434, 0x8a7a50], RUBBER); w.extinguisher(-22.6); w.pic(-21.2, 1.7, 1.3, 1, RUBBER, PAPER, [[0, 1, 0.86, 1, 0x9a2f22], [0.1, 0.8, 0.66, 0.72, INK], [0.1, 0.9, 0.5, 0.56, INK], [0.1, 0.7, 0.34, 0.4, INK], [0.1, 0.84, 0.18, 0.24, INK]]);

  // Table in the middle with the yard laid out in blocks, square to the door and the panel.
  k.box(34, 0.78, 26.4, 1.6, 0.08, 2.4, 0x4b4f52, 'grunge'); k.box(34, 0.1, 26.4, 1.2, 0.68, 2, 0x2f3840, 'planks'); k.box(34, 0, 26.4, 1.3, 0.1, 2.1, RUBBER); k.box(34, 0.86, 26.4, 1.4, 0.012, 2.2, 0x59655c); for (const o of [-0.3, 0.3]) k.box(34 + o, 0.872, 26.4, 0.03, 0.004, 2.1, HAZARD); for (const [x, z, a, b, h, q2] of [[-0.02, -0.7, 0.24, 0.56, 0.18, 0x3b6a50], [0.02, 0.1, 0.24, 0.56, 0.18, ORANGE], [-0.5, 0.4, 0.24, 0.9, 0.12, PAPER], [0.52, -0.3, 0.22, 1.3, 0.1, PAPER], [0.5, 0.8, 0.26, 0.3, 0.2, RUST]]) k.box(34 + x, 0.872, 26.4 + z, a, h, b, q2, 'grunge'); L.solid(33.2, 34.8, 0.88, 25.2, 27.6);
  // Keys by the door: a hook for each bus, most of them bare. Filing cabinets the other side, a rack in the corner.
  n.put(31.7, 1.2, 0.01, 2, 1.1, 0.05, P.walnut, 'planks'); n.put(31.7, 1.26, 0.06, 1.88, 0.98, 0.012, 0x7d6b4a, 'grunge'); for (let i = 0; i < 18; i++) { const u = 30.96 + (i % 6) * 0.3, y = 2.12 - Math.floor(i / 6) * 0.3; if ([1, 4, 9, 11, 14].includes(i)) n.key(u, y, 0.075, i % 2 ? 0x9a2f22 : 0x3f6a86); else { n.quad(u, y, 0.09, 0.03, 0.035, SKIRT); n.quad(u, y - 0.12, 0.076, 0.1, 0.05, PAPER); } }
  n.put(31.7, 0, 0, 2, 0.76, 0.46, 0x4b4f52, 'grunge'); for (const o of [-0.5, 0.5]) { n.put(31.7 + o, 0.06, 0.46, 0.94, 0.66, 0.02, PANEL, 'grunge'); n.quad(31.7 + o, 0.56, 0.485, 0.3, 0.04, RUBBER); } n.put(31.2, 0.76, 0.08, 0.5, 0.12, 0.3, 0x8a7a50); n.rings(32.2, 0.76, 0.22, [[0, 0.24, 0.24], [0.2, 0.24, 0.24]], SKIRT); n.solid(2, 0.78, 0.48, 31.7);
  for (let i = 0; i < 4; i++) { const u = 35.62 + i * 0.56; n.put(u, 0, 0, 0.54, 1.34, 0.6, i % 2 ? 0x5d6a5a : 0x54605a, 'grunge'); for (let j = 0; j < 4; j++) { n.put(u, 0.06 + j * 0.32, 0.6, 0.48, 0.29, 0.015, 0x6a766a, 'grunge'); n.quad(u, 0.24 + j * 0.32, 0.618, 0.16, 0.05, PAPER); } } n.solid(2.26, 1.34, 0.62, 36.47); n.pic(36.47, 2.05, 1.8, 0.9, RUBBER, 0x8f9a8a, [[0.05, 0.95, 0.44, 0.52, ORANGE], [0.3, 0.36, 0.1, 0.9, 0x3f6a86], [0.62, 0.68, 0.2, 0.8, 0x5f7a3e]]); for (const o of [-0.5, 0.4]) n.put(36.47 + o, 1.34, 0.1, 0.5, 0.2, 0.36, 0x8a7a50, 'grunge');
  for (const o of [0, 0.86]) { const u = -36.6 - o; s.put(u, 0, 0, 0.82, 1.98, 0.7, RUBBER, 'grunge'); for (let j = 0; j < 7; j++) { s.put(u, 0.14 + j * 0.25, 0.7, 0.7, 0.2, 0.015, j % 3 === 1 ? 0x3f4a52 : 0x2f3840); for (let i = 0; i < 3; i++) s.quad(u - 0.24 + i * 0.09, 0.25 + j * 0.25, 0.72, 0.035, 0.035, [(j + i) % 2 ? 0x5fa07c : HAZARD, SKIRT][i % 2]); } } s.solid(1.7, 1.98, 0.72, -37.03);
  s.bench(-31.4, 1.8, 0x3f4a52, SKIRT, 'fabric'); s.pic(-31.4, 1.85, 1.2, 0.8, RUBBER, PAPER, [[0.08, 0.92, 0.76, 0.9, 0x3f6a86], [0.08, 0.3, 0.12, 0.66, 0x8f9a8a], [0.38, 0.6, 0.12, 0.66, 0x8f9a8a], [0.68, 0.92, 0.12, 0.66, 0x8f9a8a]]);
  clock(e, 31, 2, 0.02, 0.3); e.put(31, 0, 0.02, 1.4, 0.72, 0.46, 0x4b4f52, 'grunge'); e.put(31, 0.72, 0, 1.46, 0.05, 0.5, SKIRT); e.rings(30.7, 0.77, 0.26, [[0, 0.2, 0.2], [0.24, 0.22, 0.22], [0.3, 0.12, 0.12]], STEEL); for (let i = 0; i < 3; i++) e.rings(31.1 + i * 0.16, 0.77, 0.26, [[0, 0.09, 0.09], [0.11, 0.11, 0.11]], IVORY); e.solid(1.46, 0.77, 0.5, 31);
}
