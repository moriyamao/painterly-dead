import type { Level } from '../../level';
import * as THREE from 'three';
import type { Kit } from '../../interiors/kit';
import { cyl, light, slab } from '../build';
import { GLASS, KHAKI, OLIVE, hash } from '../city-parts';
import { dim, local, patch } from '../harbour-parts';

/** What the army and the doctors brought with them. Everything stands along x or z, because hit boxes do. */
export const STEEL = 0x8a8f8c, DARK = 0x3a4043, CLOTH = 0xb9b39c, SHEET = 0xa9a698, BLOOD = 0x3a0c08, WHITE = 0xb4b0a2;
const CASES = [0x3b4a52, 0x6b2f2c, 0x4d4a3a, 0x2d3440, 0x5b4632, 0x46553f];

/** One length of concrete barrier, 2.4 m, wide at the foot. `turn` is how far it was knocked round. */
export function jersey(L: Level, x: number, z: number, alongX: boolean, stripe = false, turn = 0) {
  const ry = (alongX ? 0 : Math.PI / 2) + turn, q = local(L.kit, x, z, ry);
  L.kit.rings(x, 0, z, [[0, 2.36, 0.62], [0.12, 2.36, 0.62], [0.36, 2.34, 0.34], [0.92, 2.32, 0.24]], 0x8d8b81, 'grunge', 0.04, { ry });
  if (stripe) for (const u of [-0.75, 0, 0.75]) q.box(u, 0.62, 0, 0.42, 0.2, 0.31, 0xa3622c, 'grunge');
  L.shade.under(x, z, alongX ? 2.4 : 0.6, alongX ? 0.6 : 2.4, 0.4, 0.4);
  L.solid(x - (alongX ? 1.2 : 0.31), x + (alongX ? 1.2 : 0.31), 0.95, z - (alongX ? 0.31 : 1.2), z + (alongX ? 0.31 : 1.2));
}
/** A steel crowd barrier, 2.2 m along x. Trampled ones lie flat. */
export function rail(L: Level, x: number, z: number, flat = false, ry = 0) {
  const q = local(L.kit, x, z, ry), c = 0x7d8486;
  if (flat) { for (const v of [-0.5, 0.45]) q.box(0, 0.04, v, 2.2, 0.045, 0.045, c); for (let i = 0; i < 10; i++) q.box(-1.08 + i * 0.24, 0.045, -0.03, 0.025, 0.025, 0.95, c); return; }
  for (const y of [0.2, 1.02]) q.box(0, y, 0, 2.16, 0.045, 0.045, c); for (const u of [-1.07, 1.07]) { q.box(u, 0.04, 0, 0.05, 1.02, 0.05, c); q.box(u * 0.86, 0, 0, 0.06, 0.04, 0.6, c); }
  for (let i = 1; i < 9; i++) q.box(-1.07 + i * 0.238, 0.22, 0, 0.022, 0.8, 0.022, c);
  L.solid(x - 1.1, x + 1.1, 1.05, z - 0.06, z + 0.06);
}
/** A case on its wheels, or lying down. */
export function luggage(k: Kit, x: number, z: number, ry: number, seed: number, down = false, y = 0) {
  const c = CASES[seed % CASES.length], h = 0.5 + hash(seed, 3) * 0.2, q = local(k, x, z, ry);
  if (down) { k.soft(x, y + 0.01, z, 0.44, 0.24, h + 0.04, c, 'fabric', 0.05, { ry }); q.box(0, y + 0.1, h / 2 + 0.03, 0.18, 0.04, 0.03, 0x17181a); return; }
  k.soft(x, y + 0.05, z, 0.42, h, 0.25, c, 'fabric', 0.05, { ry }); for (const u of [-0.15, 0.15]) { q.box(u, y, 0.06, 0.05, 0.07, 0.07, 0x141517); if (seed % 2) q.box(u * 0.6, y + h + 0.04, -0.08, 0.02, 0.32, 0.02, STEEL); }
  if (seed % 2) q.box(0, y + h + 0.34, -0.08, 0.22, 0.035, 0.035, 0x17181a); else q.box(0, y + h + 0.05, 0, 0.16, 0.04, 0.03, 0x17181a);
}
/** A soft bag with two handles. */
export function duffel(k: Kit, x: number, z: number, ry: number, c: number, y = 0) {
  k.soft(x, y, z, 0.62, 0.3, 0.32, c, 'fabric', 0.1, { ry }); const q = local(k, x, z, ry); for (const v of [-0.06, 0.06]) q.box(0, y + 0.29, v, 0.24, 0.05, 0.025, 0x1c1d1e); for (const u of [-0.2, 0.2]) q.box(u, y + 0.02, 0, 0.04, 0.285, 0.33, dim(c, 0.6), 'fabric');
}
/** Cloth thrown over something: the kit's own drape has five times the faces. */
export function cloth(k: Kit, x: number, y: number, z: number, w: number, h: number, d: number, color: number, fold = 0.045) {
  const g = new THREE.BoxGeometry(w, h, d, 4, 1, 4), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const a = p.getX(i), b = p.getZ(i), up = p.getY(i) > 0, f = Math.sin(a * 11 + b * 5 + x) * 0.6 + Math.sin(b * 9 - a * 4 + z) * 0.4; p.setY(i, p.getY(i) + f * fold * (up ? 1 : 1.8)); if (!up) { p.setX(i, a * (1.03 + f * 0.05)); p.setZ(i, b * (1.03 + f * 0.05)); } }
  g.computeVertexNormals(); k.add(g, x, y + h / 2, z, color, 'fabric');
}
/** Somebody under a sheet, laid straight: head to -u. */
export function laid(k: Kit, x: number, z: number, ry: number, c: number, y = 0, tag = true) {
  const q = local(k, x, z, ry), put = (u: number, w: number, h: number, d: number) => { const [a, b] = q.at(u, 0); k.soft(a, y + 0.01, b, w, h, d, c, 'fabric', 0.09, { ry }); };
  put(-0.76, 0.3, 0.24, 0.27); put(-0.24, 0.86, 0.27, 0.52); put(0.45, 0.76, 0.21, 0.4); q.box(0.8, y + 0.01, 0, 0.14, 0.27, 0.3, c, 'fabric');
  if (tag) q.box(0.9, y + 0.1, 0.05, 0.02, 0.12, 0.08, 0xc9bf9c);
}
export function helmet(k: Kit, x: number, z: number, y = 0) { k.rings(x, y, z, [[0, 0.27, 0.32], [0.1, 0.26, 0.3], [0.18, 0.18, 0.2], [0.21, 0.06, 0.06]], 0x4b5238, 'grunge', 0.5); }
/** A wooden ammunition case with rope handles and painted ends. */
export function crate(k: Kit, x: number, z: number, w: number, d: number, h: number, y = 0, c = OLIVE) {
  k.box(x, y, z, w, h - 0.05, d, c, 'planks'); k.box(x, y + h - 0.05, z, w + 0.03, 0.05, d + 0.03, dim(c, 1.25), 'planks');
  const X = w > d, l = X ? w : d; for (const s of [-1, 1]) { k.box(x + (X ? s * l * 0.32 : 0), y, z + (X ? 0 : s * l * 0.32), X ? 0.07 : w + 0.04, h + 0.012, X ? d + 0.04 : 0.07, dim(c, 0.7), 'planks'); k.box(x + (X ? s * (l / 2 + 0.03) : 0), y + h * 0.55, z + (X ? 0 : s * (l / 2 + 0.03)), X ? 0.04 : 0.2, 0.04, X ? 0.2 : 0.04, 0x8f7f58); }
}
export function carton(k: Kit, x: number, y: number, z: number, w: number, h: number, d: number, c = 0x8f7f63, ry = 0) { const q = local(k, x, z, ry); q.box(0, y, 0, w, h, d, c, 'grunge'); q.box(0, y + h, 0, w * 0.98, 0.006, 0.07, 0xb7a988); q.box(w * 0.2, y + h * 0.45, 0, 0.16, h * 0.3, d + 0.012, 0xb9b39c); }
/** Folding table: a pale top on two crossed frames. */
export function table(L: Level, x: number, z: number, w: number, d: number, top: number, c = 0x9a9c92) {
  const k = L.kit, X = w > d, l = X ? w : d; k.box(x, top - 0.04, z, w, 0.04, d, c, 'grunge'); k.box(x, top - 0.08, z, w - 0.1, 0.04, d - 0.1, DARK);
  for (const s of [-1, 1]) for (const t of [-1, 1]) k.box(x + (X ? s * (l / 2 - 0.12) : t * (w / 2 - 0.07)), 0, z + (X ? t * (d / 2 - 0.07) : s * (l / 2 - 0.12)), 0.045, top - 0.06, 0.045, STEEL);
  for (const s of [-1, 1]) k.box(x + (X ? s * (l / 2 - 0.12) : 0), 0.18, z + (X ? 0 : s * (l / 2 - 0.12)), X ? 0.03 : w - 0.14, 0.03, X ? d - 0.14 : 0.03, STEEL);
  L.shade.under(x, z, w, d, 0.3, 0.5); L.solid(x - w / 2, x + w / 2, top, z - d / 2, z + d / 2);
}
/** A plastic chair on steel legs, its back to -v. */
export function chair(k: Kit, x: number, z: number, ry: number, c: number, down = false) {
  const q = local(k, x, z, ry);
  if (down) { q.box(0, 0.05, -0.05, 0.44, 0.44, 0.05, c, 'grunge'); q.box(0, 0.03, 0.17, 0.42, 0.05, 0.42, c, 'grunge'); for (const u of [-0.18, 0.18]) for (const y of [0.1, 0.44]) q.box(u, y, -0.28, 0.03, 0.03, 0.44, STEEL); return; }
  q.box(0, 0.42, 0, 0.44, 0.04, 0.42, c, 'grunge'); q.box(0, 0.5, -0.21, 0.42, 0.4, 0.04, c, 'grunge', -0.12); for (const u of [-0.19, 0.19]) { q.box(u, 0, 0.17, 0.03, 0.42, 0.03, STEEL); q.box(u, 0, -0.19, 0.03, 0.62, 0.03, STEEL); }
}
export type Bed = 'made' | 'used' | 'covered' | 'left' | 'tipped';
/** Camp bed along z, its head towards `s`. */
export function cot(L: Level, x: number, z: number, s: number, how: Bed, seed: number) {
  const k = L.kit, green = [0x6d745c, 0x656d58, 0x747a64][seed % 3];
  if (how === 'tipped') { k.box(x, 0.36, z, 0.05, 0.72, 1.9, green, 'fabric', { rz: 0.16 }); for (const a of [0.08, 0.66]) k.box(x + 0.05, a, z, 0.045, 0.045, 1.94, STEEL); for (const b of [-0.8, 0, 0.8]) k.box(x + 0.24, 0.36, z + b, 0.42, 0.035, 0.035, STEEL); L.solid(x - 0.12, x + 0.42, 0.74, z - 0.95, z + 0.95); return; }
  k.box(x, 0.37, z, 0.7, 0.07, 1.86, green, 'fabric'); for (const a of [-0.36, 0.36]) k.box(x + a, 0.38, z, 0.045, 0.045, 1.92, STEEL);
  for (const b of [-0.8, 0.8]) for (const a of [-1, 1]) k.box(x, 0.17, z + b, 0.8, 0.035, 0.035, STEEL, 'flat', { rz: a * 0.5 });
  if (how === 'covered') laid(k, x, z, s > 0 ? Math.PI / 2 : -Math.PI / 2, seed % 2 ? 0x8f8d84 : SHEET, 0.42, false);
  else {
    k.soft(x, 0.44, z + s * 0.72, 0.52, 0.12, 0.32, 0xc4b797, 'fabric', 0.05);
    if (how === 'made') { k.box(x, 0.44, z - s * 0.68, 0.56, 0.1, 0.36, 0x7a7352, 'fabric'); k.box(x, 0.54, z - s * 0.68, 0.53, 0.08, 0.33, 0x8f8d84, 'fabric'); }
    else { cloth(k, x + 0.06, 0.3, z - s * 0.32, 0.8, 0.19, 1.05, how === 'left' ? SHEET : 0x7a7352); if (how === 'left') { k.box(x, 0.441, z + s * 0.36, 0.42, 0.006, 0.34, BLOOD); k.box(x + 0.44, 0.012, z - s * 0.5, 0.5, 0.03, 0.8, SHEET, 'fabric', { ry: 0.3 }); } }
  }
  L.solid(x - 0.38, x + 0.38, 0.55, z - 0.95, z + 0.95);
}
/** Drip on a wheeled stand. */
export function drip(k: Kit, x: number, z: number, full = true) {
  for (const a of [0.4, 1.97]) k.box(x, 0.03, z, 0.46, 0.03, 0.04, STEEL, 'flat', { ry: a }); k.box(x, 0.04, z, 0.028, 1.8, 0.028, STEEL); k.box(x, 1.82, z, 0.3, 0.025, 0.025, STEEL);
  k.soft(x + 0.12, 1.5, z, 0.13, 0.27, 0.05, full ? 0xa9b4ae : 0x7d2a22, 'flat', 0.02); k.box(x + 0.12, 1, z, 0.012, 0.5, 0.012, 0xa9b4ae);
}
/** Hospital trolley along x. */
export function gurney(L: Level, x: number, z: number) {
  const k = L.kit; k.box(x, 0.62, z, 1.9, 0.05, 0.62, STEEL); k.soft(x, 0.67, z, 1.86, 0.1, 0.58, 0x4f5a5e, 'fabric', 0.04); k.soft(x + 0.7, 0.77, z, 0.34, 0.1, 0.46, 0xc4b797, 'fabric', 0.04); cloth(k, x - 0.3, 0.5, z + 0.03, 1.1, 0.3, 0.7, SHEET);
  for (const s of [-1, 1]) { for (const u of [-1, 1]) { k.box(x + u * 0.72, 0.1, z + s * 0.26, 0.04, 0.54, 0.04, STEEL); k.box(x + u * 0.72, 0, z + s * 0.26, 0.13, 0.13, 0.05, 0x17181a); } k.box(x, 0.9, z + s * 0.32, 1.1, 0.03, 0.03, STEEL); k.box(x, 0.22, z + s * 0.26, 1.44, 0.03, 0.03, STEEL); }
  L.shade.under(x, z, 1.9, 0.7, 0.3, 0.45); L.solid(x - 0.95, x + 0.95, 0.9, z - 0.34, z + 0.34);
}
/** An ambulance, nose to +u; `ry` a quarter turn. With `open` its back doors stand wide. */
export function ambulance(L: Level, x: number, z: number, turn: 0 | 1 | 2 | 3, no: number, open = false) {
  const k = L.kit, ry = turn * Math.PI / 2, q = local(k, x, z, ry), red = 0x8a2f24;
  q.box(0.1, 0.34, 0, 5.2, 0.28, 1.6, 0x202224, 'grunge');
  q.geo(slab([[-2.8, 0.52], [-2.8, 2.5], [-2.66, 2.66], [0.72, 2.66], [0.84, 2.5], [0.84, 0.52]], (y) => 1.05 - Math.max(0, y - 2.45) * 0.5), 0, 0, 0, WHITE, 'grunge');
  q.geo(slab([[0.84, 0.42], [2.72, 0.42], [2.8, 0.7], [2.72, 1.12], [1.98, 1.3], [1.42, 2.1], [0.84, 2.14]], (y) => 1.0 - Math.max(0, y - 1.15) * 0.14), 0, 0, 0, WHITE, 'grunge');
  q.box(1.76, 1.3, 0, 0.04, 0.82, 1.62, GLASS, 'flat', 0, 0.61); q.box(2.79, 0.5, 0, 0.12, 0.2, 1.95, 0x2b2e30, 'grunge'); q.box(2.77, 0.78, 0, 0.05, 0.2, 0.9, 0x24272a);
  for (const s of [-1, 1]) {
    q.box(1.28, 1.3, s * 0.945, 0.62, 0.56, 0.05, GLASS); q.box(2.74, 0.78, s * 0.76, 0.08, 0.2, 0.3, 0xc4c0b0); q.box(1.72, 1.24, s * 1.14, 0.08, 0.26, 0.18, 0x24272a);
    q.box(-0.98, 1.16, s * 1.045, 3.6, 0.26, 0.03, red, 'grunge'); q.box(1.75, 0.9, s * 0.985, 1.76, 0.14, 0.03, red, 'grunge'); q.box(-1.9, 1.75, s * 1.05, 0.9, 0.44, 0.03, GLASS); q.box(-0.1, 2.32, s * 1.05, 0.5, 0.14, 0.05, 0x6d7a80);
    for (const u of [-1.75, 1.85]) { const [a, b] = q.at(u, s * 0.88); cyl(k, a, 0, b, 0.38, 0.38, 0.26, 0x151618, 'flat', 12, 1, 1, { ry, rx: Math.PI / 2 }); const [c, d] = q.at(u, s * 1.02); cyl(k, c, 0, d, 0.19, 0.19, 0.03, 0x74797b, 'flat', 8, 1, 1, { ry, rx: Math.PI / 2 }); q.box(u, 0.76, s * 1.02, 0.95, 0.09, 0.08, 0x2b2e30); }
    if (open) { q.box(-3.27, 0.62, s * 1.08, 0.94, 1.84, 0.06, WHITE, 'grunge'); q.box(-3.3, 1.5, s * 1.08, 0.5, 0.55, 0.07, GLASS); } else { q.box(-2.815, 0.62, s * 0.5, 0.03, 1.84, 0.95, 0xa19d90, 'grunge'); q.box(-2.84, 1.55, s * 0.5, 0.02, 0.5, 0.56, GLASS); }
    q.box(-2.82, 0.56, s * 0.94, 0.05, 0.16, 0.16, 0x6a1c16);
  }
  if (open) { q.box(-2.81, 0.6, 0, 0.03, 1.8, 1.86, 0x0f1214); q.box(-2.83, 0.6, -0.55, 0.05, 0.5, 0.5, 0x3c464a); q.box(-2.83, 1.75, 0.4, 0.05, 0.35, 0.9, 0x515a58); }
  q.box(1, 2.14, 0, 0.34, 0.16, 1.5, 0x2a2d30); for (const s of [-1, 1]) q.box(1, 2.17, s * 0.5, 0.36, 0.14, 0.42, s > 0 ? 0x24407a : 0x7a1f1a);
  for (let i = 0; i < no; i++) q.box(-2.4 + i * 0.16, 2.0, 1.055, 0.08, 0.26, 0.03, red);
  const a = open ? -3.75 : -2.85, [x0, z0] = q.at(a, -1.12), [x1, z1] = q.at(2.86, 1.12), X = turn % 2 === 0; L.shade.under(x, z, X ? 5.6 : 2.1, X ? 2.1 : 5.6, 0.7, 0.26);
  L.solid(Math.min(x0, x1), Math.max(x0, x1), 2.66, Math.min(z0, z1), Math.max(z0, z1));
}
/** Working light on a mast, two heads looking along `ry`. */
export function flood(L: Level, x: number, z: number, ry: number, on: boolean, h = 3.1) {
  const k = L.kit, q = local(k, x, z, ry); for (const a of [0, 2.1, 4.2]) { const c = local(k, x, z, a); c.box(0.26, 0.04, 0, 0.62, 0.05, 0.05, DARK, 'flat', 0, -0.12); } cyl(k, x, 0, z, 0.05, 0.035, h, 0x6d7373, 'flat', 7); q.box(0, h - 0.08, 0, 0.95, 0.06, 0.06, 0x6d7373);
  for (const u of [-0.32, 0.32]) { q.box(u, h - 0.02, 0.05, 0.46, 0.34, 0.16, 0x2b2f31, 'grunge', 0.35); q.box(u, h, 0.14, 0.4, 0.27, 0.03, on ? light(0xeef4dc, 1.7) : 0x5d676b, on ? 'glow' : 'flat', 0.35); }
  L.solid(x - 0.12, x + 0.12, h, z - 0.12, z + 0.12); L.shade.under(x, z, 0.8, 0.8, 0.2, 0.55);
}
/** Generator in its frame, along x. */
export function generator(L: Level, x: number, z: number) {
  const k = L.kit; k.box(x, 0.12, z, 1.7, 0.62, 0.72, 0x8a6f2e, 'grunge'); k.box(x, 0.74, z, 1.5, 0.12, 0.6, DARK, 'grunge'); cyl(k, x + 0.5, 0.86, z, 0.05, 0.05, 0.34, 0x4a4038, 'grunge', 6); k.box(x - 0.45, 0.3, z + 0.37, 0.5, 0.32, 0.03, 0x23282a); for (let i = 0; i < 4; i++) k.box(x + 0.35, 0.24 + i * 0.1, z + 0.37, 0.6, 0.04, 0.03, 0x4c3f20);
  for (const u of [-0.88, 0.88]) for (const v of [-0.4, 0.4]) k.box(x + u, 0, z + v, 0.05, 1.02, 0.05, DARK); for (const v of [-0.4, 0.4]) for (const y of [0.05, 0.98]) k.box(x, y, z + v, 1.8, 0.05, 0.05, DARK);
  L.shade.under(x, z, 1.8, 0.9, 0.4, 0.35); L.solid(x - 0.92, x + 0.92, 1.05, z - 0.44, z + 0.44);
}
export function jerrycan(k: Kit, x: number, z: number, ry: number, c = OLIVE) { k.soft(x, 0, z, 0.34, 0.42, 0.17, c, 'grunge', 0.04, { ry }); const q = local(k, x, z, ry); q.box(0.02, 0.44, 0, 0.2, 0.03, 0.03, c); q.box(-0.11, 0.42, 0, 0.06, 0.05, 0.06, 0x23282a); }
/** A tree in an iron grate let into the pavement. */
export function grate(L: Level, x: number, z: number, h = 3.3) {
  const k = L.kit; patch(k, x - 0.62, x + 0.62, z - 0.62, z + 0.62, 0x1d1b17, 0.006); for (const s of [-1, 1]) { k.box(x, 0, z + s * 0.62, 1.32, 0.03, 0.08, 0x4b4f50); k.box(x + s * 0.62, 0, z, 0.08, 0.03, 1.32, 0x4b4f50); } for (let i = -2; i <= 2; i++) if (i) for (const s of [-1, 1]) k.box(x + s * 0.4, 0, z + i * 0.2, 0.42, 0.024, 0.06, 0x3a3e40);
  L.tree(x, z, h);
}
/** Bed of clipped shrubs in a concrete trough. */
export function planter(L: Level, x: number, z: number, w: number, d: number) {
  const k = L.kit, X = w > d, l = X ? w : d, n = Math.round(l / 0.6); k.rings(x, 0, z, [[0, w - 0.1, d - 0.1], [0.08, w - 0.1, d - 0.1], [0.1, w, d], [0.48, w, d]], 0x7e7c72, 'grunge', 0.05); k.box(x, 0.482, z, w - 0.14, 0.01, d - 0.14, 0x2a231c);
  for (let i = 0; i < n; i++) { const t = (i + 0.5) / n * (l - 0.2) - (l - 0.2) / 2, r = 0.5 + hash(i, x + z) * 0.14, g = new THREE.IcosahedronGeometry(r * 0.62, 1); k.add(g, x + (X ? t : 0), 0.62, z + (X ? 0 : t), i % 2 ? 0x3b5030 : 0x46592f, 'grunge', { ry: i }); }
  L.shade.under(x, z, w, d, 0.4, 0.4); L.solid(x - w / 2, x + w / 2, 0.95, z - d / 2, z + d / 2);
}
export function bin(L: Level, x: number, z: number) { const k = L.kit; k.rings(x, 0, z, [[0, 0.42, 0.42], [0.8, 0.5, 0.5], [0.82, 0.54, 0.54], [0.9, 0.5, 0.5], [0.94, 0.2, 0.2]], 0x39423d, 'grunge', 0.5); L.shade.under(x, z, 0.5, 0.5, 0.3, 0.45); L.solid(x - 0.27, x + 0.27, 0.94, z - 0.27, z + 0.27); }
export function cone(k: Kit, x: number, z: number, down = false) { if (down) { cyl(k, x, 0.03, z, 0.15, 0.03, 0.5, 0xa3522c, 'grunge', 8, 1, 1, { rx: 1.45, ry: x * 3 }); return; } k.box(x, 0, z, 0.36, 0.03, 0.36, 0x23211f); cyl(k, x, 0.03, z, 0.14, 0.03, 0.52, 0xa3522c, 'grunge', 8); cyl(k, x, 0.24, z, 0.105, 0.08, 0.1, 0xb9b39c, 'flat', 8); }
/** Rubbish bags, tied. */
export function sacks(k: Kit, x: number, z: number, n: number, c = 0x1d2023) { for (let i = 0; i < n; i++) k.rings(x + (hash(i, x) - 0.5) * n * 0.26, 0, z + (hash(z, i) - 0.5) * 0.7, [[0, 0.34, 0.34], [0.16, 0.56, 0.52], [0.36, 0.44, 0.4], [0.5, 0.1, 0.1], [0.57, 0.16, 0.14]], c, 'grunge', 0.5, { ry: i }); }
/** Spent brass over a few square metres. */
export function brass(k: Kit, x: number, z: number, w: number, d: number, n: number) { for (let i = 0; i < n; i++) k.box(x + (hash(i, x) - 0.5) * w, 0.008, z + (hash(z, i) - 0.5) * d, 0.055, 0.018, 0.018, 0xa88a4a, 'flat', { ry: i * 2.4 }); }
/** Cable lying on the ground along a line of corners. */
export function cable(k: Kit, ...p: [number, number][]) { for (let i = 1; i < p.length; i++) { const [a, b] = p[i - 1], [c, d] = p[i]; k.box((a + c) / 2, 0.004, (b + d) / 2, Math.abs(c - a) + 0.05, 0.035, Math.abs(d - b) + 0.05, 0x17181a); } }
export { KHAKI, OLIVE };
