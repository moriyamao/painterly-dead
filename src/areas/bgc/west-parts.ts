import * as THREE from 'three';
import type { Kit, Finish } from '../../interiors/kit';
import type { Level } from '../../level';
import { boxGeo } from '../../materials';
import { planeGeo } from '../../interiors/common';
import { GLASS, OLIVE, hash } from '../city-parts';
import { band, cap, carBody, cut, cyl, light, slab, streetTree, type CarKind, type CarState } from '../build';
import { dim, local, puddle } from '../harbour-parts';

/** Things that stand in High Street, on 5th Avenue and at the west end of 28th. Those with a hit box take the Level, flat and small ones the Kit. */
export const IRON = 0x2c3033, SLAT = 0x4a3626, STONE = 0xa79e8b, SOIL = 0x2c2a20, CHAR = 0x17140f, EAST = 0, NORTH = Math.PI / 2, WEST = Math.PI, SOUTH = -Math.PI / 2;

/** Something that has been knocked over: its boxes are placed about its own foot, and the whole of it is then turned. */
export function posed(k: Kit, x: number, y: number, z: number, ry: number, rx = 0, rz = 0) {
  const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')).setPosition(x, y, z);
  const geo = (g: THREE.BufferGeometry, u: number, v: number, w: number, c: number, f: Finish = 'flat') => k.add(g.clone().translate(u, v, w).applyMatrix4(m), 0, 0, 0, c, f);
  return { geo, box: (u: number, v: number, w: number, a: number, h: number, d: number, c: number, f: Finish = 'flat') => geo(boxGeo(a, h, d), u, v + h / 2, w, c, f) };
}
/** The hit box of something `l` long and `w` wide that is turned a little. */
const around = (L: Level, x: number, z: number, l: number, w: number, ry: number, h: number) => { const c = Math.abs(Math.cos(ry)), s = Math.abs(Math.sin(ry)), a = (l * c + w * s) / 2, b = (l * s + w * c) / 2; L.solid(x - a, x + a, h, z - b, z + b); };

// ---- on the ground ------------------------------------------------------------------------
/** A flat mark `len` long towards `ry`. */
export const mark = (k: Kit, x: number, z: number, len: number, w: number, ry: number, c: number, y = 0.018, f: Finish = 'grunge') => k.add(planeGeo(len, w), x, y, z, c, f, { rx: -Math.PI / 2, ry });
/** Two tyre marks. */
export function skid(k: Kit, x: number, z: number, len: number, ry: number, y = 0.016) { const q = local(k, x, z, ry); for (const v of [-0.75, 0.75]) { const [a, b] = q.at(0, v); mark(k, a, b, len, 0.22, ry, 0x131416, y); } }
export function shards(k: Kit, x: number, z: number, w: number, d: number, n: number, c = 0x6f8a96) { for (let i = 0; i < n; i++) k.box(x + (hash(i, x) - 0.5) * w, 0.012, z + (hash(z, i) - 0.5) * d, 0.05 + hash(i, 7) * 0.13, 0.012, 0.04 + hash(i, 9) * 0.09, c, 'flat', { ry: hash(i, 11) * 3 }); }
/** Road that has broken up: a dark hollow with slabs of asphalt tipped round it. */
export function broken(k: Kit, x: number, z: number, rx: number, rz: number) {
  puddle(k, x, z, rx, rz, 0x141618, -0.006);
  for (let i = 0; i < 9; i++) { const a = i / 9 * 6.28 + hash(i, x), r = 0.86 + hash(z, i) * 0.2; k.box(x + Math.cos(a) * rx * r, -0.05, z + Math.sin(a) * rz * r, 0.5 + hash(i, 3) * 0.5, 0.13, 0.35 + hash(i, 5) * 0.35, i % 2 ? 0x3a3d40 : 0x45474a, 'grunge', { ry: a, rz: 0.12 }); }
}
export const drain = (k: Kit, x: number, z: number) => { k.box(x, -0.03, z, 0.7, 0.016, 0.45, 0x1c1f21); for (let i = 0; i < 3; i++) k.box(x - 0.2 + i * 0.2, -0.014, z, 0.08, 0.01, 0.4, 0x4b4f51); };
export const manhole = (k: Kit, x: number, z: number) => cyl(k, x, -0.032, z, 0.36, 0.36, 0.024, 0x3f4345, 'grunge', 12);

// ---- street furniture -----------------------------------------------------------------------
/** A bench whose sitter looks along `ry` (0 is +z). */
export function seat(L: Level, x: number, z: number, ry = 0) {
  const q = local(L.kit, x, z, ry);
  for (const v of [-0.19, 0, 0.19]) q.box(0, 0.42, v, 1.8, 0.05, 0.15, SLAT, 'planks'); for (const y of [0.56, 0.76]) q.box(0, y, -0.25, 1.8, 0.14, 0.05, SLAT, 'planks');
  for (const u of [-0.72, 0.72]) { q.box(u, 0, 0.17, 0.07, 0.42, 0.07, IRON); q.box(u, 0, -0.21, 0.07, 0.92, 0.07, IRON); q.box(u, 0.36, 0, 0.07, 0.06, 0.42, IRON); }
  around(L, x, z, 1.8, 0.54, ry, 0.93); L.shade.under(x, z, 1.8, 0.5, 0.3, 0.5, ry);
}
export function bin(L: Level, x: number, z: number, full = true) {
  const k = L.kit; cyl(k, x, 0, z, 0.25, 0.27, 0.86, 0x394340, 'grunge', 8); cyl(k, x, 0.86, z, 0.29, 0.29, 0.07, IRON, 'flat', 8); k.box(x, 0.931, z, 0.3, 0.004, 0.3, 0x0d0e0f);
  if (full) { k.soft(x + 0.05, 0.9, z, 0.3, 0.16, 0.26, 0x8d8879, 'fabric', 0.06, { ry: x }); k.box(x + 0.42, 0, z + 0.1, 0.2, 0.08, 0.16, 0x8a7a5c, 'grunge', { ry: 0.6 }); }
  L.solid(x - 0.27, x + 0.27, 0.93, z - 0.27, z + 0.27); L.shade.under(x, z, 0.5, 0.5, 0.25, 0.5);
}
export function bollards(L: Level, x: number, z: number, n: number, alongX: boolean, gap = 1.5) {
  for (let i = 0; i < n; i++) { const u = (i - (n - 1) / 2) * gap, a = x + (alongX ? u : 0), b = z + (alongX ? 0 : u); cyl(L.kit, a, 0, b, 0.1, 0.09, 0.86, 0x3a4043, 'flat', 6); cyl(L.kit, a, 0.7, b, 0.108, 0.108, 0.08, 0xa9a48c, 'flat', 6); L.solid(a - 0.1, a + 0.1, 0.86, b - 0.1, b + 0.1); }
}
/** A tree in the pavement, in an iron grate. */
export function grated(L: Level, x: number, z: number, h = 3.4) {
  const k = L.kit; k.box(x, 0.004, z, 1.3, 0.014, 1.3, 0x34393b); for (const u of [-0.55, -0.42, 0.42, 0.55]) k.box(x + u, 0.02, z, 0.05, 0.008, 1.2, 0x1b1e20); L.tree(x, z, h);
}
/** What is left of a tree next to a fire. */
function burntTree(k: Kit, x: number, z: number, h: number) {
  cyl(k, x, 0, z, 0.22, 0.12, h, CHAR, 'wood', 7); for (let i = 0; i < 6; i++) { const a = i * 1.15 + x, l = 1.5 - i * 0.12, y = h * (0.62 + i * 0.075); k.add(new THREE.CylinderGeometry(0.02, 0.07, l, 5), x + Math.sin(a) * l * 0.36, y + l * 0.34, z + Math.cos(a) * l * 0.36, CHAR, 'flat', { ry: a, rx: 0.82 }); }
}
/** Stone box of earth, a tree in the middle, low hedge at both ends. `state` 0 is green, 1 scorched, 2 burnt. */
export function planter(L: Level, x: number, z: number, w: number, d: number, state = 0, tree = true) {
  const k = L.kit; for (const s of [-1, 1]) { k.box(x, 0, z + s * (d / 2 - 0.09), w, 0.52, 0.18, state > 1 ? 0x5d574c : STONE, 'ashlar'); k.box(x + s * (w / 2 - 0.09), 0, z, 0.18, 0.52, d - 0.36, state > 1 ? 0x5d574c : STONE, 'ashlar'); }
  for (const s of [-1, 1]) { k.box(x, 0.52, z + s * (d / 2 - 0.1), w + 0.06, 0.06, 0.26, dim(STONE, state > 1 ? 0.5 : 1.08), 'grunge'); k.box(x + s * (w / 2 - 0.1), 0.52, z, 0.26, 0.06, d - 0.46, dim(STONE, state > 1 ? 0.5 : 1.08), 'grunge'); }
  k.box(x, 0.4, z, w - 0.36, 0.06, d - 0.36, SOIL, 'grunge'); const leaf = [0x35492c, 0x4a4426, CHAR][state];
  if (state < 2) for (const s of [-1, 1]) k.rings(x + s * (w / 2 - 0.42), 0.44, z, [[0, 0.44, d - 0.46], [0.24, 0.46, d - 0.42], [0.36, 0.26, d - 0.7]], leaf, 'grunge', 0.4);
  if (tree) { if (state > 1) burntTree(k, x, z, 3.4); else streetTree(k, x, z, 3.5); }
  L.solid(x - w / 2, x + w / 2, 0.58, z - d / 2, z + d / 2); if (tree) L.solid(x - 0.2, x + 0.2, 3.4, z - 0.2, z + 0.2); L.shade.under(x, z, w, d, 0.55, 0.36);
}
/** Eight-sided basin with a bowl on a stem. No power, so the water is still. */
export function fountain(L: Level, x: number, z: number, r: number) {
  const k = L.kit, o = cut(x, z, r * 2, r * 2, r * 0.586), rim = cut(x, z, r * 2 - 0.3, r * 2 - 0.3, (r - 0.15) * 0.586);
  band(k, rim, 0, 0.46, 0.15, STONE, 'ashlar', 0.42); band(k, rim, 0.46, 0.07, 0.2, 0xb8ae99, 'grunge', 0.5); cap(k, o, 0.33, 0x1a2a34, 'flat');
  cyl(k, x, 0.3, z, 0.34, 0.2, 0.75, STONE, 'ashlar', 8); cyl(k, x, 1.05, z, 0.2, 0.72, 0.2, 0xb8ae99, 'grunge', 12); cyl(k, x, 1.25, z, 0.66, 0.66, 0.012, 0x1a2a34, 'flat', 12); cyl(k, x, 1.25, z, 0.13, 0.08, 0.34, STONE, 'grunge', 8); k.rings(x, 1.59, z, [[0, 0.1, 0.1], [0.1, 0.26, 0.26], [0.2, 0.2, 0.2], [0.28, 0.04, 0.04]], 0xb8ae99, 'grunge', 0.5);
  const s = r * 0.93; L.solid(x - s, x + s, 0.53, z - s, z + s); L.shade.round(o, 0.9, 0.4);
}
/** Board with a plan of the shops, both sides. */
export function plan(L: Level, x: number, z: number, ry: number) {
  const q = local(L.kit, x, z, ry); q.box(0, 0, 0, 0.94, 0.1, 0.3, 0x55524a, 'grunge'); q.box(0, 0.1, 0, 0.86, 2, 0.16, 0x2f3538, 'grunge');
  for (const s of [-1, 1]) { q.box(0, 0.75, s * 0.085, 0.74, 1.05, 0.01, 0xb8b09a); q.box(0, 1.86, s * 0.085, 0.74, 0.12, 0.01, 0x7a5a2c); for (let i = 0; i < 6; i++) q.box((i % 3 - 1) * 0.23, i < 3 ? 1.38 : 0.92, s * 0.092, 0.2, 0.24, 0.006, [0x6d2f2a, 0x2f5a58, 0x7a5a2c, 0x394a63][i % 4]); q.box(0, 1.2, s * 0.092, 0.68, 0.12, 0.006, 0x8f8a78); }
  around(L, x, z, 0.94, 0.3, ry, 2.1); L.shade.under(x, z, 0.94, 0.3, 0.35, 0.45, ry);
}
const hoop = (r: number, t: number) => new THREE.TorusGeometry(r, t, 3, 11);
/** A bicycle, wheels along u. */
function bike(k: Kit, x: number, y: number, z: number, ry: number, rx: number, c: number) {
  const p = posed(k, x, y, z, ry, rx), bar = (a: [number, number], b: [number, number], t = 0.035) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]); p.geo(boxGeo(l, t, t).clone().rotateZ(Math.atan2(b[1] - a[1], b[0] - a[0])), (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 0, c); };
  for (const u of [-0.5, 0.5]) p.geo(hoop(0.31, 0.022), u, 0.33, 0, 0x151618);
  bar([-0.5, 0.33], [-0.1, 0.34]); bar([-0.1, 0.34], [-0.22, 0.86]); bar([-0.1, 0.34], [0.32, 0.8]); bar([-0.2, 0.76], [0.32, 0.8]); bar([-0.5, 0.33], [-0.2, 0.76]); bar([0.5, 0.33], [0.3, 0.96]);
  p.box(-0.23, 0.86, 0, 0.24, 0.05, 0.12, 0x201a16); p.box(0.3, 0.95, 0, 0.04, 0.03, 0.46, 0x3a3f41);
}
/** Hoops for bicycles, some of them still in use. The bicycles stand across the row. */
export function rack(L: Level, x: number, z: number, n: number, alongX: boolean, bikes: number[]) {
  const k = L.kit, len = (n - 1) * 0.8;
  for (let i = 0; i < n; i++) { const u = i * 0.8 - len / 2, a = x + (alongX ? u : 0), b = z + (alongX ? 0 : u); for (const s of [-1, 1]) k.box(a + (alongX ? 0 : s * 0.3), 0, b + (alongX ? s * 0.3 : 0), 0.05, 0.8, 0.05, 0x7c8385); k.box(a, 0.78, b, alongX ? 0.05 : 0.65, 0.05, alongX ? 0.65 : 0.05, 0x7c8385); }
  for (const i of bikes) { const u = i * 0.8 - len / 2 + 0.13; bike(k, x + (alongX ? u : 0), 0, z + (alongX ? 0 : u), alongX ? NORTH : EAST, 0.06, [0x6b2a26, 0x3b4a5c, 0x7a7a70, 0x2f5a58][i % 4]); }
  const [a, b] = alongX ? [len / 2 + 0.2, 0.8] : [0.8, len / 2 + 0.2]; L.solid(x - a, x + a, 0.95, z - b, z + b); L.shade.under(x, z, a * 2, b * 2, 0.2, 0.62);
}

// ---- the terrace and the market -----------------------------------------------------------------
export function chair(k: Kit, x: number, z: number, ry: number, down: 0 | 1 | 2 = 0, c = 0x5a3a2c) {
  const p = down === 1 ? posed(k, x, 0.22, z, ry, -Math.PI / 2 + 0.06) : down === 2 ? posed(k, x, 0.21, z, ry, 0, Math.PI / 2) : posed(k, x, 0, z, ry);
  p.box(0, 0.43, 0, 0.42, 0.035, 0.42, c, 'planks'); p.box(0, 0.62, -0.2, 0.42, 0.22, 0.03, c, 'planks'); for (const u of [-0.19, 0.19]) { p.box(u, 0, 0.18, 0.03, 0.43, 0.03, IRON); p.box(u, 0, -0.2, 0.03, 0.84, 0.03, IRON); }
}
/** Round cafe table. One that has been knocked over lies towards `ry`. */
export function table(L: Level, x: number, z: number, down = false, ry = 0) {
  const p = down ? posed(L.kit, x, 0.36, z, ry, 0, -Math.PI / 2) : posed(L.kit, x, 0, z, ry), y = down ? -0.36 : 0;
  p.geo(new THREE.CylinderGeometry(0.36, 0.36, 0.035, 12), 0, 0.74 + y, 0, 0x8d8574, 'grunge'); p.box(0, 0.03 + y, 0, 0.06, 0.7, 0.06, IRON); p.geo(new THREE.CylinderGeometry(0.22, 0.24, 0.03, 8), 0, 0.015 + y, 0, IRON);
  if (!down) for (const [u, v] of [[-0.12, 0.08], [0.14, -0.06]]) { cyl(L.kit, x + u, 0.757, z + v, 0.035, 0.045, 0.08, 0xc9c1ab, 'flat', 7); }
  if (down) around(L, x, z, 0.76, 0.72, ry, 0.7); else L.solid(x - 0.3, x + 0.3, 0.76, z - 0.3, z + 0.3); L.shade.under(x, z, 0.6, 0.6, 0.3, 0.55);
}
/** Sunshade, folded or up. */
export function parasol(L: Level, x: number, z: number, c: number, up: boolean) {
  const k = L.kit; k.box(x, 0, z, 0.5, 0.09, 0.5, 0x55524a, 'grunge'); cyl(k, x, 0.09, z, 0.03, 0.025, 2.5, 0x6d5a40, 'flat', 6);
  if (up) { const g = new THREE.ConeGeometry(1.35, 0.5, 8, 1, true), b = new THREE.ConeGeometry(1.34, 0.48, 8, 1, true).toNonIndexed(), p = b.attributes.position; for (let i = 0; i < p.count; i += 3) { const v = [p.getX(i), p.getY(i), p.getZ(i)]; p.setXYZ(i, p.getX(i + 1), p.getY(i + 1), p.getZ(i + 1)); p.setXYZ(i + 1, v[0], v[1], v[2]); } b.computeVertexNormals(); k.add(g, x, 2.5, z, c, 'fabric'); k.add(b, x, 2.49, z, dim(c, 0.5), 'fabric'); }
  else k.rings(x, 1.1, z, [[0, 0.16, 0.16], [0.35, 0.3, 0.3], [1.2, 0.16, 0.16], [1.45, 0.05, 0.05]], c, 'fabric', 0.5);
  L.solid(x - 0.12, x + 0.12, 2.5, z - 0.12, z + 0.12);
}
/** A market stall: a table under a sloping cloth, the seller's side at the back. `ry` 0 has its buyers on +z. */
export function stall(L: Level, x: number, z: number, ry: number, c: number, goods: 'fruit' | 'crafts') {
  const q = local(L.kit, x, z, ry), k = L.kit;
  for (const u of [-1.25, 1.25]) { q.box(u, 0, 0.56, 0.06, 2.3, 0.06, 0x7d8181); q.box(u, 0, -0.56, 0.06, 2.6, 0.06, 0x7d8181); q.box(u, 2.3, 0, 0.05, 0.05, 1.1, 0x7d8181); }
  for (let i = 0; i < 6; i++) q.box(-1.17 + i * 0.468, 2.47, 0.03, 0.468, 0.03, 1.5, i % 2 ? 0x9f977f : c, 'fabric', 0.24); for (let i = 0; i < 6; i++) q.box(-1.17 + i * 0.468, 2.08, 0.77, 0.45, 0.22, 0.03, i % 2 ? 0x9f977f : c, 'fabric');
  q.box(0, 0.74, 0, 2.4, 0.06, 0.95, 0x6b5436, 'planks'); q.box(0, 0.1, 0.46, 2.42, 0.64, 0.03, dim(c, 0.6), 'fabric'); for (const u of [-1.19, 1.19]) q.box(u, 0.1, 0, 0.03, 0.64, 0.92, dim(c, 0.55), 'fabric');
  if (goods === 'fruit') for (let i = 0; i < 4; i++) { const u = -0.88 + i * 0.58; q.box(u, 0.8, 0.12, 0.5, 0.16, 0.5, 0x7a6242, 'planks'); if (i !== 2) for (let j = 0; j < 9; j++) { const [a, b] = q.at(u - 0.15 + (j % 3) * 0.15, -0.02 + Math.floor(j / 3) * 0.15); k.box(a, 0.92, b, 0.12, 0.11, 0.12, [0x8a4a24, 0x7a2a22, 0, 0x7d7a34][i], 'flat', { ry: j * 0.7, rz: 0.4 }); } }
  else { for (let i = 0; i < 5; i++) { const [a, b] = q.at(-0.95 + i * 0.3, 0.1 + (i % 2) * 0.16); cyl(k, a, 0.8, b, 0.05, 0.05, 0.12 + (i % 3) * 0.05, [0xb0a488, 0x7a3a30, 0x8d8a6a][i % 3], 'flat', 8); } q.box(0.75, 0.8, 0, 0.62, 0.22, 0.5, 0x6a5b46, 'planks'); q.box(0.75, 1.02, 0, 0.4, 0.07, 0.3, 0x6d2f2a, 'fabric'); }
  q.box(-0.9, 0, -0.95, 0.5, 0.3, 0.36, 0x7a6242, 'planks'); q.box(-0.88, 0.3, -0.93, 0.5, 0.3, 0.36, 0x6b5436, 'planks');
  around(L, x, z, 2.56, 1.18, ry, 0.95); { const [a, b] = q.at(-0.9, -0.95); around(L, a, b, 0.52, 0.4, ry, 0.6); } L.shade.under(x, z, 2.5, 1.2, 0.5, 0.42, ry);
}
/** A stall that has burnt down: the frame on the ground, a heap of black boards. Low enough to step over at its ends. */
export function burntStall(L: Level, x: number, z: number) {
  const k = L.kit; for (let i = 0; i < 7; i++) k.box(x + (hash(i, 3) - 0.5) * 1.8, 0.02 + i * 0.045, z + (hash(5, i) - 0.5) * 0.7, 1 + hash(i, 1) * 0.9, 0.05, 0.16, i % 3 ? CHAR : 0x2b2018, 'planks', { ry: hash(i, 9) * 1.4 - 0.7, rz: (hash(i, 6) - 0.5) * 0.2 });
  k.box(x - 1.2, 0, z - 0.5, 0.06, 1.3, 0.06, 0x3a2f28, 'flat', { rz: 0.3 }); k.box(x + 1.1, 0, z + 0.4, 0.06, 0.8, 0.06, 0x3a2f28, 'flat', { rz: -0.5 }); k.box(x, 0.35, z + 0.1, 2.3, 0.05, 0.05, 0x3a2f28, 'flat', { ry: 0.3, rz: 0.12 });
  L.solid(x - 1, x + 1, 0.4, z - 0.45, z + 0.45); L.shade.under(x, z, 2.4, 1.2, 0.6, 0.2);
}
/** A pavement board with a menu on it. */
export function board(L: Level, x: number, z: number, ry: number, down = false) {
  const k = L.kit; if (down) { const p = posed(k, x, 0.05, z, ry, -Math.PI / 2 + 0.05); p.box(0, 0, 0, 0.6, 1, 0.05, 0x4a3626, 'planks'); p.box(0, 0.08, 0.03, 0.5, 0.82, 0.01, 0x1d2422); return; }
  const q = local(k, x, z, ry); for (const s of [-1, 1]) { q.box(0, 0, s * 0.17, 0.6, 1, 0.04, 0x4a3626, 'planks', -s * 0.17); q.box(0, 0.1, s * 0.2, 0.5, 0.78, 0.015, 0x1d2422, 'flat', -s * 0.17); for (let i = 0; i < 4; i++) q.box(-0.03 * (i % 2), 0.3 + i * 0.14, s * (0.207 + 0.0 * i), 0.34 - (i % 3) * 0.06, 0.025, 0.02, 0xa9a48c, 'flat', -s * 0.17); }
  L.solid(x - 0.3, x + 0.3, 0.98, z - 0.25, z + 0.25);
}

// ---- what people left ------------------------------------------------------------------------------
/** A wheeled case, upright with its handle out or on its side. */
export function suitcase(L: Level, x: number, z: number, ry: number, c: number, down = false, big = true) {
  const h = big ? 0.68 : 0.52, w = big ? 0.46 : 0.36, p = down ? posed(L.kit, x, 0.13, z, ry, -Math.PI / 2) : posed(L.kit, x, 0.04, z, ry);
  p.box(0, 0, 0, w, h, 0.24, c, 'fabric'); for (const y of [0.18, h - 0.2]) p.box(0, y, 0, w + 0.015, 0.03, 0.255, dim(c, 0.6)); for (const u of [-1, 1]) { p.box(u * (w / 2 - 0.06), -0.04, 0, 0.05, 0.05, 0.2, 0x151618); if (!down) p.box(u * 0.1, h, -0.08, 0.02, 0.34, 0.02, 0x7f8587); } if (!down) p.box(0, h + 0.33, -0.08, 0.24, 0.03, 0.03, IRON);
  if (!down) L.solid(x - 0.2, x + 0.2, h, z - 0.2, z + 0.2);
}
/** A soft bag, a rucksack or a paper bag from one of the shops. */
export const holdall = (k: Kit, x: number, z: number, ry: number, c: number) => { k.soft(x, 0, z, 0.6, 0.28, 0.3, c, 'fabric', 0.09, { ry }); k.box(x, 0.27, z, 0.26, 0.05, 0.04, dim(c, 0.5), 'flat', { ry }); };
export const rucksack = (k: Kit, x: number, z: number, ry: number, c: number) => { k.soft(x, 0, z, 0.34, 0.44, 0.24, c, 'fabric', 0.09, { ry }); k.soft(x + Math.sin(ry) * 0.14, 0.05, z + Math.cos(ry) * 0.14, 0.24, 0.2, 0.1, dim(c, 0.75), 'fabric', 0.04, { ry }); };
export const paperBag = (k: Kit, x: number, z: number, ry: number, c: number, down = false) => { const p = down ? posed(k, x, 0.07, z, ry, Math.PI / 2) : posed(k, x, 0, z, ry); p.box(0, 0, 0, 0.3, 0.36, 0.13, c, 'grunge'); p.box(0, 0.12, 0.067, 0.14, 0.09, 0.004, dim(c, 0.55)); if (!down) for (const s of [-1, 1]) p.box(0, 0.36, s * 0.05, 0.12, 0.09, 0.012, dim(c, 0.7)); };
export const shoe = (k: Kit, x: number, z: number, ry: number, c = 0x3a2420) => { k.box(x, 0.01, z, 0.25, 0.06, 0.09, c, 'flat', { ry }); k.box(x - Math.cos(ry) * 0.06, 0.05, z + Math.sin(ry) * 0.06, 0.12, 0.05, 0.085, c, 'flat', { ry }); };
export function stroller(L: Level, x: number, z: number, ry: number, c: number, down = false) {
  const p = down ? posed(L.kit, x, 0.25, z, ry, Math.PI / 2) : posed(L.kit, x, 0, z, ry);
  for (const u of [-0.32, 0.34]) for (const v of [-0.22, 0.22]) p.geo(new THREE.CylinderGeometry(0.12, 0.12, 0.04, 9).rotateX(Math.PI / 2), u, 0.12, v, 0x17181a);
  for (const v of [-0.2, 0.2]) { p.geo(boxGeo(0.95, 0.03, 0.03).clone().rotateZ(0.72), 0.0, 0.5, v, 0x6f7678); p.geo(boxGeo(0.7, 0.03, 0.03).clone().rotateZ(-0.6), 0.05, 0.32, v, 0x6f7678); } p.box(0.38, 0.8, 0, 0.03, 0.03, 0.44, IRON);
  p.box(-0.06, 0.38, 0, 0.5, 0.1, 0.38, c, 'fabric'); p.geo(boxGeo(0.44, 0.06, 0.38).clone().rotateZ(1), 0.24, 0.62, 0, c, 'fabric'); p.geo(boxGeo(0.34, 0.03, 0.42).clone().rotateZ(0.25), 0.16, 0.88, 0, dim(c, 0.75), 'fabric'); p.geo(boxGeo(0.26, 0.03, 0.42).clone().rotateZ(1.1), -0.05, 0.78, 0, dim(c, 0.65), 'fabric');
  if (down) { const s = Math.sin(ry), c = Math.cos(ry); around(L, x + s * 0.45, z + c * 0.45, 0.8, 0.9, ry, 0.48); } else around(L, x, z, 0.8, 0.5, ry, 0.9);
}
/** Olive box of ammunition or stores, top at 0.42. */
export function crate(L: Level, x: number, z: number, alongX = true, open = false, y = 0) {
  const k = L.kit, [w, d] = alongX ? [0.9, 0.5] : [0.5, 0.9]; k.box(x, y, z, w, 0.38, d, OLIVE, 'planks'); if (!open) k.box(x, y + 0.38, z, w + 0.03, 0.04, d + 0.03, dim(OLIVE, 0.8), 'planks'); else k.box(x, y + 0.375, z, w - 0.1, 0.01, d - 0.1, 0x191a14);
  for (const s of [-1, 1]) k.box(x + (alongX ? s * 0.28 : 0), y, z + (alongX ? 0 : s * 0.28), alongX ? 0.06 : d + 0.02, 0.4, alongX ? d + 0.02 : 0.06, dim(OLIVE, 0.65)); k.box(x, y + 0.14, z, alongX ? 0.3 : d + 0.015, 0.1, alongX ? d + 0.015 : 0.3, 0xa9a48c);
  if (!y) { L.solid(x - w / 2, x + w / 2, 0.42, z - d / 2, z + d / 2); L.shade.under(x, z, w, d, 0.3, 0.45); }
}
/** Battery lantern. Its light has to be pushed by whoever puts it down. */
export function lantern(L: Level, x: number, y: number, z: number, color = 0xffc98a, reach = 9, level = 7) {
  const k = L.kit; k.box(x, y, z, 0.16, 0.05, 0.16, IRON); k.box(x, y + 0.05, z, 0.11, 0.17, 0.11, light(color, 2.2), 'glow'); k.box(x, y + 0.22, z, 0.17, 0.04, 0.17, IRON); L.city.lights.push({ x, y: y + 0.5, z, color, reach, level });
}

// ---- things on wheels -------------------------------------------------------------------------------
/** A car with its nose towards `ry`: EAST, NORTH, WEST or SOUTH, or a little off that where it was pushed. */
export function car(L: Level, x: number, z: number, ry: number, color: number, kind: CarKind = 'sedan', state: CarState = 'shut', near = true) {
  carBody(L.kit, x, z, ry, color, kind, state, Math.floor(Math.abs(x * 3 + z)), near); L.shade.under(x, z, 4.2, 1.8, 0.6, 0.28, ry); around(L, x, z, 4.2, 1.8, ry, kind === 'van' ? 2 : 1.55);
}
/** Army patrol car, nose to `ry`, driver's door open. */
export function patrol(L: Level, x: number, z: number, ry: number) {
  const q = local(L.kit, x, z, ry), k = L.kit, dark = dim(OLIVE, 0.65);
  q.geo(slab([[2.3, 0.6], [2.32, 1.02], [2.1, 1.16], [0.95, 1.26], [-2.2, 1.26], [-2.3, 1.15], [-2.3, 0.6]], () => 1.05), 0, 0, 0, OLIVE, 'grunge'); q.box(0, 0.42, 0, 4, 0.2, 1.3, 0x1f221a, 'grunge'); q.box(0, 0.36, 0, 1.86, 0.26, 2.02, dark, 'grunge');
  q.geo(slab([[0.98, 1.24], [0.62, 1.86], [-1.5, 1.9], [-2.24, 1.24]], (y) => 0.98 - Math.max(0, y - 1.24) * 0.12), 0, 0, 0, GLASS); q.geo(slab([[0.7, 1.84], [0.6, 1.95], [-1.5, 1.98], [-1.6, 1.86]], () => 0.94), 0, 0, 0, OLIVE, 'grunge'); q.geo(slab([[-0.7, 1.24], [-0.7, 1.88], [-1.5, 1.92], [-2.27, 1.24]], () => 0.99), 0, 0, 0, OLIVE, 'grunge');
  for (const s of [-1, 1]) {
    for (const u of [0.82, -0.05]) q.box(u, 1.24, s * 0.95, 0.09, 0.64, 0.08, OLIVE, 'grunge', 0, u > 0.5 ? 0.5 : 0);
    for (const u of [-1.45, 1.45]) { const [a, b] = q.at(u, s * 0.92); cyl(k, a, 0, b, 0.44, 0.44, 0.3, 0x141517, 'flat', 12, 1, 1, { ry, rx: Math.PI / 2 }); { const [e, f] = q.at(u, s * 1.075); cyl(k, e, 0.425, f, 0.2, 0.2, 0.03, 0x6d7153, 'flat', 8, 1, 1, { ry, rx: Math.PI / 2 }); } q.box(u, 0.94, s * 1.0, 1.1, 0.08, 0.28, dark, 'grunge'); }
    q.box(2.33, 0.78, s * 0.76, 0.05, 0.2, 0.24, light(0xffe2b0, s > 0 ? 1.8 : 0.12), s > 0 ? 'glow' : 'flat'); q.box(-2.31, 0.82, s * 0.84, 0.04, 0.14, 0.16, 0x7a1a14);
  }
  q.box(2.4, 0.5, 0, 0.14, 0.22, 2, dark, 'grunge'); for (let i = 0; i < 6; i++) q.box(2.325, 0.72, -0.4 + i * 0.16, 0.03, 0.32, 0.06, 0x14160f); q.box(1.5, 1.24, 0, 0.6, 0.02, 0.5, 0xa9a48c, 'grunge', 0, -0.08);
  cyl(k, ...at3(q.at(-0.4, 0), 1.97), 0.42, 0.42, 0.1, dark, 'grunge', 12); q.box(-0.1, 2.12, 0, 1.3, 0.07, 0.08, 0x1c1e1f); q.box(-0.5, 2.05, 0, 0.34, 0.2, 0.14, 0x26292a); { const [a, b] = q.at(-2.0, 0.85); cyl(k, a, 1.26, b, 0.02, 0.008, 2.2, 0x17181a, 'flat', 4); }
  { const [a, b] = q.at(0.75, 1.06), d = local(k, a, b, ry + 1.15); d.box(-0.5, 0.62, 0, 1, 0.6, 0.07, OLIVE, 'grunge'); d.box(-0.5, 1.2, 0, 0.9, 0.05, 0.05, OLIVE); d.box(-0.94, 1.2, 0, 0.05, 0.5, 0.05, OLIVE); q.box(0.2, 0.66, 1.055, 0.9, 0.58, 0.02, 0x0d0e0b); }
  L.shade.under(x, z, 4.5, 2, 0.6, 0.26, ry); around(L, x, z, 4.6, 2.1, ry, 1.95);
}
const at3 = ([a, b]: readonly [number, number], y: number) => [a, y, b] as const;

// ---- fronts -------------------------------------------------------------------------------------------
/** Way in to a building: `w` of glass doors in a brass frame, one leaf standing open on the dark. `q` faces the street, v 0 is the wall. */
export function doors(q: ReturnType<typeof local>, w: number, h: number, metal: number, open: number) {
  const n = Math.round(w / 1.1), l = w / n; q.box(0, 0, -0.06, w + 0.3, h + 0.35, 0.08, 0x2b2a27, 'grunge'); q.box(0, 0, 0.02, w, h, 0.06, 0x0b0d0f);
  for (let i = 0; i <= n; i++) q.box(-w / 2 + i * l, 0, 0.07, 0.08, h, 0.09, metal); q.box(0, h, 0.07, w + 0.08, 0.1, 0.1, metal); q.box(0, 2.15, 0.07, w, 0.07, 0.09, metal);
  for (let i = 0; i < n; i++) if (i !== open) { q.box(-w / 2 + (i + 0.5) * l, 0.08, 0.06, l - 0.1, 2.05, 0.03, 0x24343f); q.box(-w / 2 + (i + 0.5) * l + (i % 2 ? -1 : 1) * (l / 2 - 0.16), 0.85, 0.12, 0.04, 0.6, 0.04, metal); }
  q.box(0, h - 0.65, 0.06, w - 0.1, 0.6, 0.03, 0x24343f);
}
/** Dead bulbs on a cable from one side of a street to the other. */
export function bulbs(k: Kit, x: number, z0: number, z1: number, y: number, sag: number) {
  const n = 8, at = (t: number) => y - sag * 4 * t * (1 - t);
  for (let i = 0; i < n; i++) { const a = i / n, b = (i + 1) / n, len = (z1 - z0) / n, dy = at(b) - at(a); k.box(x, (at(a) + at(b)) / 2, z0 + (a + b) / 2 * (z1 - z0), 0.025, 0.025, Math.hypot(len, dy), 0x15171a, 'flat', { rx: -Math.atan2(dy, len) }); if (i) { k.box(x, at(a) - 0.09, z0 + a * (z1 - z0), 0.045, 0.08, 0.045, 0x1d2022); k.box(x, at(a) - 0.18, z0 + a * (z1 - z0), 0.08, 0.1, 0.08, 0x8a8168, 'flat', { ry: 0.78 }); } }
}
/** Bus stop, its back to the wall on -x and its open side to the kerb. The panel at the north end still has its battery. */
export function shelter(L: Level, x: number, z: number, len: number) {
  const k = L.kit, h = 2.4, a = len / 2, back = x - 0.72;
  for (const s of [-1, 0, 1]) { k.box(back, 0, z + s * (a - 0.05), 0.09, h, 0.09, 0x4b5154); } for (const s of [-1, 1]) k.box(x + 0.62, 0, z + s * (a - 0.05), 0.08, h, 0.08, 0x4b5154);
  k.box(x + 0.02, h, z, 1.75, 0.1, len + 0.3, 0x3b4145, 'grunge'); k.box(x + 0.02, h + 0.1, z, 1.55, 0.04, len + 0.1, 0x55595a, 'roofing'); k.box(x + 0.9, h - 0.12, z, 0.04, 0.26, len + 0.3, 0x2f5a58, 'grunge');
  for (const s of [-1, 1]) { k.box(back, 0.35, z + s * a / 2, 0.04, 1.75, a - 0.2, 0x26343c); k.box(back, 0.3, z + s * a / 2, 0.07, 0.05, a - 0.1, 0x4b5154); k.box(back, 2.1, z + s * a / 2, 0.07, 0.05, a - 0.1, 0x4b5154); }
  k.box(x - 0.42, 0.44, z + 0.3, 0.36, 0.05, len - 1.4, SLAT, 'planks'); for (const s of [-1, 1]) k.box(x - 0.42, 0, z + 0.3 + s * (len / 2 - 1), 0.3, 0.44, 0.06, IRON);
  k.box(x - 0.05, 0.25, z - a + 0.05, 1.25, 1.95, 0.14, 0x33393c, 'grunge'); for (const s of [-1, 1]) { k.box(x - 0.05, 0.37, z - a + 0.05 + s * 0.075, 1.08, 1.7, 0.01, light(0xa8c4cc, 0.5), 'glow'); k.box(x - 0.05, 0.6, z - a + 0.05 + s * 0.084, 0.8, 0.5, 0.008, 0x394a63); k.box(x - 0.05, 1.25, z - a + 0.05 + s * 0.084, 0.8, 0.12, 0.008, 0x6d2f2a); }
  L.solid(back - 0.06, back + 0.06, h, z - a, z + a); L.solid(x - 0.7, x + 0.6, h, z - a - 0.03, z - a + 0.13); L.solid(x - 0.6, x - 0.24, 0.49, z - a + 1, z + a - 0.4); L.solid(x + 0.57, x + 0.67, h, z + a - 0.1, z + a);
  L.shade.under(x, z, 1.5, len, 0.6, 0.5); L.city.roofs.push([x - 0.85, x + 0.9, z - a - 0.15, z + a + 0.15]); L.city.lights.push({ x: x + 0.3, y: 1.5, z: z - a + 0.6, color: 0xa8c8d4, reach: 8, level: 5 });
}
