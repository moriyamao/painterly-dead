import * as THREE from 'three';
import { boxGeo } from '../../materials';
import type { Kit } from '../../interiors/kit';
import type { Level } from '../../level';
import { hash, sign } from '../city-parts';
import { cyl, light } from '../build';
import { dim, local, type Face } from '../harbour-parts';

/** What stands about in the park and on the pavements round it. Each piece brings its own hit box. */
export const STEEL = 0x7b8386, DARK = 0x33383a, STONE = 0x86837a, LEAF = [0x3b5030, 0x4c6838, 0x56703c, 0x35492c];

/** A flat ring on the ground, its paving laid in metres. */
export function ringPath(k: Kit, x: number, z: number, r0: number, r1: number, color: number, y: number, finish: 'tiles' | 'grunge' | 'flat' = 'tiles', from = 0, len = Math.PI * 2, n = 56) {
  const g = new THREE.RingGeometry(r0, r1, n, 1, from, len), p = g.attributes.position, t = g.attributes.uv;
  for (let i = 0; i < p.count; i++) t.setXY(i, p.getX(i) * 0.5, p.getY(i) * 0.5);
  k.add(g, x, y, z, color, finish, { rx: -Math.PI / 2 });
}
/** A streak on the ground, turned by `ry`: rubber, paint. */
export const streak = (k: Kit, x: number, z: number, len: number, w: number, ry: number, color: number, y: number) => k.add(new THREE.PlaneGeometry(len, w), x, y, z, color, 'flat', { rx: -Math.PI / 2, ry });

/** A clipped shrub, or a flowering one. */
export function bush(k: Kit, x: number, z: number, r: number, i = 0, flower = 0) {
  const g = new THREE.IcosahedronGeometry(r, 1), p = g.attributes.position;
  for (let j = 0; j < p.count; j++) { const a = p.getX(j), b = p.getY(j), c = p.getZ(j), n = 1 + 0.13 * Math.sin(a * 9 + i) * Math.cos(c * 8 - i); p.setXYZ(j, a * n, b * n * 0.85, c * n); }
  g.computeVertexNormals(); k.add(g, x, r * 0.55, z, LEAF[i % 4], 'grunge');
  if (flower) for (let j = 0; j < 5; j++) { const a = hash(i, j) * 6.28, d = r * 0.6 * hash(j, i + 2); k.box(x + Math.cos(a) * d, r * 1.32 - d * 0.4, z + Math.sin(a) * d, 0.09, 0.07, 0.09, flower); }
}
/** A bed with a stone edge and a row of shrubs in it. */
export function bed(L: Level, x0: number, x1: number, z0: number, z1: number, flower = 0) {
  const k = L.kit, X = x1 - x0 > z1 - z0, len = X ? x1 - x0 : z1 - z0, wide = X ? z1 - z0 : x1 - x0, x = (x0 + x1) / 2, z = (z0 + z1) / 2, n = Math.max(1, Math.round(len / (wide * 0.95)));
  k.box(x, 0, z, x1 - x0, 0.2, z1 - z0, STONE, 'stone'); k.box(x, 0.2, z, x1 - x0 - 0.24, 0.025, z1 - z0 - 0.24, 0x2c241c, 'grunge');
  for (let i = 0; i < n; i++) { const t = (i + 0.5) / n * (len - 0.2) + 0.1, r = wide * (0.43 + 0.08 * hash(i, x0)); bush(k, X ? x0 + t : x, X ? z : z0 + t, r, i + Math.floor(x0), flower && i % 2 ? flower : 0); }
  L.solid(x0, x1, 0.75, z0, z1); L.shade.under(x, z, x1 - x0, z1 - z0, 0.35, 0.45);
}
/** Steel crowd barrier, 2.2 m. `down`: somebody pushed it over, and it can be walked across. */
export function crowd(L: Level, x: number, z: number, alongX: boolean, down = false) {
  const q = local(L.kit, x, z, alongX ? 0 : Math.PI / 2), W = 2.16;
  const rod = (u: number, y: number, w: number, h: number, t = 0.04) => down ? q.box(u, 0.05, y + h / 2 - 0.5, w, t, h, STEEL) : q.box(u, y, 0, w, h, t, STEEL);
  rod(0, 1.04, W, 0.045, 0.045); rod(0, 0.2, W, 0.04); for (const s of [-1, 1]) rod(s * (W / 2 - 0.02), 0.03, 0.045, 1.05, 0.045);
  for (let i = 1; i < 10; i++) rod(-W / 2 + i * W / 10, 0.22, 0.022, 0.83, 0.022);
  if (down) return;
  for (const s of [-0.8, 0.8]) q.box(s, 0, 0, 0.05, 0.035, 0.5, DARK);
  L.solid(x - (alongX ? W / 2 : 0.07), x + (alongX ? W / 2 : 0.07), 1.08, z - (alongX ? 0.07 : W / 2), z + (alongX ? 0.07 : W / 2));
}
/** Traffic cone. Small enough to kick aside. */
export function cone(k: Kit, x: number, z: number, fallen = 0) {
  const c = 0x9c4a22;
  if (fallen) { k.add(new THREE.CylinderGeometry(0.03, 0.14, 0.52, 9), x, 0.14, z, c, 'grunge', { rz: Math.PI / 2 - 0.2, ry: fallen }); k.add(boxGeo(0.03, 0.3, 0.3), x - Math.cos(fallen) * 0.27, 0.15, z + Math.sin(fallen) * 0.27, 0x24211f, 'flat', { ry: fallen, rz: -0.2 }); return; }
  k.box(x, 0, z, 0.32, 0.035, 0.32, 0x24211f); cyl(k, x, 0.035, z, 0.13, 0.025, 0.55, c, 'grunge', 9); cyl(k, x, 0.27, z, 0.092, 0.066, 0.13, 0xb5b0a0, 'flat', 9);
}
const CLOTH = [0x343c33, 0x452a28, 0x282d36, 0x4a3e2e, 0x333d42, 0x3a3a3c];
/** A case on its wheels with the handle up, or lying on its side. No hit box: the caller gives one to the row or the heap. */
export function bag(k: Kit, x: number, z: number, i: number, ry = 0, flat = false, y = 0) {
  const c = CLOTH[i % 6], h = 0.56 + hash(i, 3) * 0.2, w = 0.4 + hash(i, 5) * 0.08, q = local(k, x, z, ry);
  if (flat) { k.soft(x, y + 0.01, z, h, 0.25, w, c, 'fabric', 0.05, { ry }); q.box(0, y + 0.25, 0, h * 0.86, 0.012, 0.03, dim(c, 0.6)); q.box(h / 2 + 0.02, y + 0.12, 0, 0.03, 0.04, 0.18, DARK); return; }
  k.soft(x, y + 0.06, z, w, h, 0.25, c, 'fabric', 0.05, { ry }); for (const s of [-1, 1]) { q.box(s * (w / 2 - 0.06), y, -0.08, 0.05, 0.08, 0.08, 0x17181a); q.box(s * 0.1, y + h, -0.09, 0.018, 0.34, 0.018, STEEL); q.box(s * 0.12, y + 0.14, 0.127, 0.02, h - 0.18, 0.012, dim(c, 0.6)); }
  q.box(0, y + h + 0.33, -0.09, 0.23, 0.035, 0.03, 0x17181a);
}
export const bagBox = (L: Level, x: number, z: number, y = 0.7) => L.solid(x - 0.25, x + 0.25, y, z - 0.18, z + 0.18);
/** A folding pushchair with its hood up, seat towards +v. */
export function pram(L: Level, x: number, z: number, ry: number) {
  const k = L.kit, q = local(k, x, z, ry), c = 0x4a5a68;
  for (const u of [-0.24, 0.24]) { for (const v of [-0.28, 0.3]) { const [a, b] = q.at(u, v); cyl(k, a, 0, b, 0.11, 0.11, 0.05, 0x17181a, 'flat', 9, 1, 1, { ry, rz: Math.PI / 2 }); } q.box(u, 0.42, 0, 0.03, 0.035, 0.86, STEEL, 'flat', 0.7); q.box(u, 0.42, 0, 0.03, 0.035, 0.86, STEEL, 'flat', -0.7); }
  q.box(0, 0.98, -0.42, 0.5, 0.035, 0.035, 0x17181a); q.box(0, 0.42, 0.06, 0.42, 0.07, 0.4, c, 'fabric'); q.box(0, 0.46, -0.16, 0.42, 0.5, 0.06, c, 'fabric', -0.25); q.box(0, 0.92, -0.02, 0.44, 0.05, 0.42, dim(c, 0.7), 'fabric', 0.3); q.box(0.04, 0.49, 0.1, 0.34, 0.05, 0.3, 0x8d8468, 'fabric', 0, 0.12);
  L.solid(x - 0.32, x + 0.32, 1, z - 0.36, z + 0.36); L.shade.under(x, z, 0.6, 0.8, 0.3, 0.5);
}
/** A round steel litter bin with a hood. */
export function bin(L: Level, x: number, z: number) {
  const k = L.kit; cyl(k, x, 0.04, z, 0.23, 0.26, 0.74, 0x3f4a44, 'grunge', 10); cyl(k, x, 0.78, z, 0.28, 0.28, 0.05, DARK, 'flat', 10); cyl(k, x, 0.83, z, 0.2, 0.2, 0.02, 0x101213, 'flat', 10); k.box(x + 0.05, 0.84, z, 0.2, 0.1, 0.16, 0x8f8b7e, 'fabric', { ry: x });
  L.solid(x - 0.26, x + 0.26, 0.85, z - 0.26, z + 0.26); L.shade.under(x, z, 0.5, 0.5, 0.3, 0.45);
}
export function bollard(L: Level, x: number, z: number) { cyl(L.kit, x, 0, z, 0.09, 0.09, 0.86, DARK, 'grunge', 8); cyl(L.kit, x, 0.7, z, 0.095, 0.095, 0.08, 0xaaa58f, 'flat', 8); L.solid(x - 0.09, x + 0.09, 0.88, z - 0.09, z + 0.09); }
/** A low park lamp: a post with a glass drum under a cap. No power. */
export function parkLamp(L: Level, x: number, z: number) {
  const k = L.kit; cyl(k, x, 0, z, 0.13, 0.1, 0.35, DARK, 'grunge', 8); cyl(k, x, 0.35, z, 0.05, 0.045, 2.75, DARK, 'flat', 7); cyl(k, x, 3.1, z, 0.13, 0.17, 0.42, 0x8f9a98, 'flat', 8); cyl(k, x, 3.52, z, 0.27, 0.08, 0.13, DARK, 'flat', 8);
  L.solid(x - 0.1, x + 0.1, 3.4, z - 0.1, z + 0.1); L.shade.under(x, z, 0.3, 0.3, 0.3, 0.5);
}
/** Lettering on two legs, 1.5 m up. */
export function post(L: Level, text: string, face: Face, x: number, z: number, w: number, y = 1.5) {
  const X = face[1] === 'z', a = w / 2 - 0.1, back = (face[0] === '+' ? -1 : 1) * 0.09;
  sign(L, text, face, x, y, z, w, 0.34, 0.12);
  for (const s of [-a, a]) { const px = x + (X ? s : back), pz = z + (X ? back : s); L.kit.box(px, 0, pz, 0.05, y + 0.22, 0.05, DARK); L.kit.box(px, 0, pz, X ? 0.08 : 0.5, 0.05, X ? 0.5 : 0.08, DARK); }
  L.solid(x - (X ? a : 0.1), x + (X ? a : 0.1), y + 0.2, z - (X ? 0.1 : a), z + (X ? 0.1 : a));
}
/** The army's light tower: a trailer with its own engine and four lamps on a mast. They look towards `to`. Its long side lies along z. */
export function lightTower(L: Level, x: number, z: number, to: [number, number], lit = true) {
  const k = L.kit, H = 6.2, ry = Math.atan2(to[0] - x, to[1] - z), olive = 0x4a5136;
  k.box(x, 0.38, z, 1.15, 0.1, 2.1, DARK, 'grunge'); k.box(x, 0.48, z + 0.25, 1, 0.75, 1.3, olive, 'grunge'); k.box(x, 1.23, z + 0.25, 1.06, 0.05, 1.36, dim(olive, 0.75), 'grunge'); for (let i = 0; i < 5; i++) for (const s of [-1, 1]) k.box(x + s * 0.505, 0.66 + i * 0.09, z + 0.35, 0.02, 0.035, 0.7, 0x1c1f16);
  for (const s of [-1, 1]) { cyl(k, x + s * 0.62, 0, z + 0.1, 0.32, 0.32, 0.17, 0x17181a, 'flat', 12, 1, 1, { rz: Math.PI / 2 }); for (const v of [-0.95, 0.95]) { k.box(x + s * 0.68, 0.02, z + v, 0.26, 0.05, 0.26, DARK); k.box(x + s * 0.68, 0.05, z + v, 0.06, 0.42, 0.06, STEEL); } }
  k.box(x, 0.42, z - 1.4, 0.09, 0.08, 0.8, DARK); k.box(x, 0, z - 1.72, 0.07, 0.42, 0.07, STEEL);
  cyl(k, x, 0.48, z - 0.7, 0.1, 0.08, 2.6, 0x8a7a34, 'grunge', 7); cyl(k, x, 3, z - 0.7, 0.065, 0.05, H - 3, STEEL, 'flat', 7);
  const [mx, mz] = [x, z - 0.7], m = local(k, mx, mz, ry); m.box(0, H, 0, 1.7, 0.08, 0.08, STEEL);
  for (const u of [-0.65, 0.65]) for (const y of [H - 0.42, H + 0.12]) { m.box(u, y, 0.06, 0.56, 0.36, 0.16, DARK, 'flat', 0.35); m.box(u, y + 0.02, 0.15, 0.48, 0.3, 0.03, lit ? light(0xe6efff, 2.4) : 0x8d9698, lit ? 'glow' : 'flat', 0.35); }
  L.solid(x - 0.72, x + 0.72, 1.3, z - 1.1, z + 1.1); L.solid(x - 0.12, x + 0.12, H, z - 0.82, z - 0.58); L.shade.under(x, z, 1.3, 2.2, 0.6, 0.35);
  if (lit) L.city.lights.push({ x: x + Math.sin(ry) * 1.2, y: H - 0.5, z: mz + Math.cos(ry) * 1.2, color: 0xcfdcf4, reach: 25, level: 38 });
}
/** Folding table, long along x or z. */
export function table(L: Level, x: number, z: number, w: number, d: number, color = 0x7c7a6e) {
  const k = L.kit; k.box(x, 0.71, z, w, 0.04, d, color, 'grunge'); for (const s of [-1, 1]) for (const t of [-1, 1]) k.box(x + s * (w / 2 - 0.06), 0, z + t * (d / 2 - 0.06), 0.035, 0.71, 0.035, DARK);
  L.solid(x - w / 2, x + w / 2, 0.76, z - d / 2, z + d / 2); L.shade.under(x, z, w, d, 0.4, 0.5);
}
/** Folding chair looking to +v. */
export function chair(L: Level, x: number, z: number, ry: number, fallen = false) {
  const k = L.kit, c = 0x4d5340, q = local(k, x, z, ry);
  if (fallen) { q.box(0, 0.02, 0, 0.42, 0.42, 0.035, c, 'fabric'); q.box(0, 0.05, -0.3, 0.42, 0.035, 0.4, c, 'fabric', 0.1); for (const u of [-0.2, 0.2]) q.box(u, 0.02, 0.1, 0.025, 0.4, 0.025, DARK, 'flat', 0.5); return; }
  q.box(0, 0.44, 0, 0.42, 0.035, 0.4, c, 'fabric'); q.box(0, 0.62, -0.2, 0.42, 0.28, 0.03, c, 'fabric', -0.12); for (const u of [-0.2, 0.2]) { q.box(u, 0, 0.17, 0.025, 0.44, 0.025, DARK); q.box(u, 0, -0.19, 0.025, 0.9, 0.025, DARK); }
  L.solid(x - 0.22, x + 0.22, 0.85, z - 0.22, z + 0.22);
}
/** An army case with two latches. */
export function crate(L: Level, x: number, z: number, w: number, h: number, d: number, y = 0, hit = true) {
  const k = L.kit, c = 0x4a5038; k.box(x, y, z, w, h, d, c, 'planks'); for (const f of [0.02, h - 0.07]) k.box(x, y + f, z, w + 0.03, 0.05, d + 0.03, dim(c, 0.72), 'grunge'); for (const s of [-1, 1]) k.box(x + s * (w / 2 + 0.01), y + h * 0.6, z, 0.03, 0.1, 0.12, STEEL);
  if (hit) { L.solid(x - w / 2, x + w / 2, y + h, z - d / 2, z + d / 2); L.shade.under(x, z, w, d, 0.35, 0.45); }
}
/** Hoops for bicycles, along x, and what is left of two of them. */
export function bikes(L: Level, x: number, z: number, n: number) {
  const k = L.kit;
  for (let i = 0; i < n; i++) { const px = x + (i - (n - 1) / 2) * 0.8; for (const s of [-0.32, 0.32]) k.box(px, 0, z + s, 0.05, 0.8, 0.05, STEEL); k.box(px, 0.78, z, 0.05, 0.05, 0.69, STEEL); L.solid(px - 0.05, px + 0.05, 0.83, z - 0.35, z + 0.35); }
  const px = x + 0.4 * (n % 2 ? 0.2 : 1) - 0.8 * (n % 2 ? 0 : 1) + 0.12, frame = 0x6a3a2c;
  for (const s of [-0.5, 0.5]) k.add(new THREE.TorusGeometry(0.31, 0.022, 5, 16), px, 0.33, z + s, 0x17181a, 'flat', { ry: Math.PI / 2 });
  const rod = (z0: number, y0: number, z1: number, y1: number) => { const l = Math.hypot(z1 - z0, y1 - y0); k.add(boxGeo(0.035, 0.035, l), px, (y0 + y1) / 2, z + (z0 + z1) / 2, frame, 'flat', { rx: -Math.atan2(y1 - y0, z1 - z0) }); };
  rod(-0.5, 0.33, -0.12, 0.36); rod(-0.5, 0.33, -0.2, 0.78); rod(-0.12, 0.36, -0.22, 0.9); rod(-0.2, 0.76, 0.36, 0.8); rod(-0.12, 0.36, 0.38, 0.76); rod(0.5, 0.33, 0.34, 0.98); k.box(px, 0.9, z - 0.23, 0.13, 0.05, 0.25, 0x17181a); k.box(px, 0.98, z + 0.34, 0.5, 0.03, 0.03, STEEL);
}
/** Round iron lid in the road. */
export const manhole = (k: Kit, x: number, z: number, y = -0.02) => { ringPath(k, x, z, 0, 0.36, 0x3b3e40, y, 'grunge', 0, 6.284, 14); ringPath(k, x, z, 0.36, 0.42, 0x1b1d1f, y, 'flat', 0, 6.284, 14); };
