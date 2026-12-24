import * as THREE from 'three';
import type { Level } from '../../level';
import type { Kit } from '../../interiors/kit';
import { mat } from '../../materials';
import { CITY_AT } from '../spots';
import { dim, digits, local, patch, puddle, reel } from '../harbour-parts';
import { GLASS, hash, sign, type Blaze } from '../city-parts';
import { carBody, cyl, light } from '../build';
import { DARK, IRON, STEEL, bollards, cone, crate, danger, flat, helmet, plate, rod } from './north-bits';

/**
 * Substation 26, x 100..134, z -27..-9. Two transformers, each in a bay of its own between blast walls, three busbars over them from end to end,
 * and the switch room along the south side with the breaker. The one in the east bay blew up on Thursday night and still burns: that is why
 * half the district is dark, and it is the only light in here until the breaker is closed.
 */
const PORCELAIN = 0x6e4030, CONCRETE = 0x77766c, TANK = 0x5d6760, BURNT = 0x2a2320;
const T1 = 110.5, T2 = 128.5, TZ = -19.8, BUS = [-22.2, -20.8, -19.4];

/** Steel palings on posts, and what is behind them stays in sight. */
function palings(L: Level, x0: number, x1: number, z0: number, z1: number) {
  const k = L.kit, X = x1 - x0 > z1 - z0, len = X ? x1 - x0 : z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, n = Math.round(len / 0.36), m = Math.max(1, Math.round(len / 2.75));
  const put = (t: number, y: number, w: number, h: number, d: number, c: number) => k.box(X ? x0 + t : cx, y, X ? cz : z0 + t, X ? w : d, h, X ? d : w, c, 'grunge');
  const q = local(k, X ? x0 : cx, X ? cz : z0, X ? 0 : -Math.PI / 2); for (let i = 0; i < n; i++) for (const b of [false, true]) plate(q, (i + 0.5) * len / n, 0.08, b ? -0.012 : 0.012, 0.11, 2.34, 0x515a56, b, 'grunge'); for (const y of [0.42, 2]) put(len / 2, y, len, 0.07, 0.09, 0x434a47); for (let i = 0; i <= m; i++) put(Math.max(0.06, Math.min(len - 0.06, i * len / m)), 0, 0.12, 2.5, 0.12, 0x3b4240);
  put(len / 2, -0.01, len, 0.13, 0.3, 0x6e6b60); L.solid(x0, x1, 2.4, z0, z1);
}
/** A brown porcelain post with its sheds. */
const post = (k: Kit, x: number, y: number, z: number, h: number, r = 0.12, c = PORCELAIN) => { const n = Math.max(2, Math.round(h / 0.3)), o: [number, number, number][] = [[0, r * 1.5, r * 1.5]]; for (let i = 0; i < n; i++) o.push([(i + 0.35) / n * h, r * 2.5, r * 2.5], [(i + 0.95) / n * h, r * 1.4, r * 1.4]); k.rings(x, y, z, o, c, 'grunge', 0.55); k.box(x, y + h, z, r, 0.09, r, 0x8b9092); };

function transformer(L: Level, x: number, z: number, burnt: boolean) {
  const k = L.kit, c = burnt ? BURNT : TANK, low = dim(c, 0.72), bush = burnt ? 0x2f211b : PORCELAIN;
  for (const s of [-1, 1]) k.box(x, 0, z + s * 0.5, 4, 0.36, 0.3, CONCRETE, 'grunge');
  k.box(x, 0.36, z, 3.7, 0.12, 1.7, low, 'grunge'); k.box(x, 0.48, z, 3.5, 1.85, 1.5, c, 'grunge'); k.box(x, 2.33, z, 3.74, 0.1, 1.74, low, 'grunge'); for (const y of [1, 1.7]) k.box(x, y, z, 3.58, 0.07, 1.58, low, 'grunge');
  // Cooling fins in two banks on each long side, joined by pipes top and bottom.
  for (const s of [-1, 1]) for (const b of [-0.88, 0.88]) { for (let i = 0; i < 6; i++) k.box(x + b - 0.62 + i * 0.25, 0.6, z + s * 1.25, 0.05, 1.55, 0.62, dim(c, i % 2 ? 0.9 : 1.05), 'grunge'); for (const y of [0.68, 1.98]) k.box(x + b, y, z + s * 0.98, 1.42, 0.12, 0.12, low, 'grunge'); }
  // The oil drum on top, on its legs, with the pipe down to the tank.
  k.add(new THREE.CylinderGeometry(0.34, 0.34, 2.3, 12).rotateZ(Math.PI / 2), x + 0.35, 3.2, z + 0.62, c, 'grunge'); for (const u of [-0.8, 1.5]) k.add(new THREE.CylinderGeometry(0.36, 0.36, 0.06, 12).rotateZ(Math.PI / 2), x + u, 3.2, z + 0.62, low, 'grunge'); for (const u of [-0.4, 1.1]) k.box(x + u, 2.43, z + 0.62, 0.1, 0.5, 0.5, low, 'grunge'); rod(k, [x - 0.3, 2.9, z + 0.62], [x - 0.9, 2.44, z + 0.35], 0.09, low);
  // Three high bushings under the busbars, four small ones behind.
  [-1.15, 0, 1.15].forEach((u, i) => { if (burnt && i === 1) { k.rings(x + 0.2, 2.42, z - 0.2, [[0, 0.3, 0.3], [0.2, 0.36, 0.3], [0.3, 0.14, 0.2]], bush, 'grunge', 0.4, { rz: 0.5 }); return; } k.rings(x + u, 2.43, z - 0.3, [[0, 0.42, 0.42], [0.2, 0.36, 0.36], [0.24, 0.2, 0.2]], low, 'grunge', 0.5); post(k, x + u, 2.66, z - 0.3, 1.05, 0.12, bush); if (!burnt) rod(k, [x + u, 3.8, z - 0.3], [x + u, 5.2, BUS[i]], 0.035, IRON); });
  k.box(x - 2.0, 0.7, z - 0.2, 0.36, 1.1, 0.8, burnt ? 0x231d1a : 0x6b7470, 'grunge'); k.box(x - 2.19, 0.95, z - 0.2, 0.02, 0.3, 0.3, burnt ? 0x191412 : GLASS); k.box(x + 1.77, 1.25, z, 0.03, 0.34, 0.5, burnt ? 0x3a2a22 : 0x8a8f88);
  if (burnt) { for (const [u, y, w, h] of [[-0.5, 1.5, 0.16, 0.9], [-0.42, 0.9, 0.1, 0.7], [0.5, 1.8, 0.7, 0.12]]) k.box(x + u, y, z - 0.76, w, h, 0.03, light(0xff7a24, 2), 'glow'); }
  L.solid(x - 2.2, x + 1.9, 2.6, z - 1.6, z + 1.6); L.shade.under(x, z, 4, 3.2, 0.8, 0.3, 0, 0.06);
}
/** The bay: a kerb that would hold the oil, gravel in it, and a thick wall on each side. */
function bay(L: Level, x: number, burnt: boolean) {
  const k = L.kit, x0 = x - 3.4, x1 = x + 3.4, z0 = -22.6, z1 = -17;
  k.box(x, 0.012, (z0 + z1) / 2, 6.8, 0.03, z1 - z0, burnt ? 0x1c1a18 : 0x6a675c, 'grunge'); for (const z of [z0 + 0.12, z1 - 0.12]) k.box(x, 0, z, 6.8, 0.42, 0.24, burnt ? 0x4a463e : CONCRETE, 'grunge');
  for (let i = 0; i < 9; i++) for (const z of [z0 + 0.12, z1 - 0.12]) if (i % 2) k.box(x0 + (i + 0.5) * 6.8 / 9, 0.421, z, 6.8 / 9, 0.006, 0.24, burnt ? 0x5a4a28 : 0x9a7c2e, 'grunge');
  for (const s of [-1, 1]) { const wx = x + s * 3.56; k.box(wx, 0, (z0 + z1) / 2, 0.32, 3.7, 5.9, CONCRETE, 'ashlar'); k.box(wx, 3.7, (z0 + z1) / 2, 0.42, 0.12, 6, 0x605e55, 'grunge'); L.solid(wx - 0.16, wx + 0.16, 3.7, -22.75, -16.85); L.shade.under(wx, (z0 + z1) / 2, 0.4, 5.9, 0.6, 0.45); }
  if (burnt) for (const s of [-1, 1]) { k.box(x + s * 3.385, 0.42, TZ, 0.03, 3.28, 4.4, 0x171513, 'grunge'); k.box(x + s * 3.38, 0.42, TZ + 0.6, 0.05, 2.1, 2.4, 0x0f0e0d, 'grunge'); }
  L.solid(x0, x1, 0.42, z0, z1);
}
/** Two latticed columns and a beam across the bars, which hang from it on porcelain. */
function gantry(L: Level, x: number) {
  const k = L.kit, H = 6.3, za = -24.2, zb = -16.2;
  for (const z of [za, zb]) {
    k.box(x, 0, z, 0.8, 0.22, 0.8, CONCRETE, 'grunge'); for (const a of [-1, 1]) for (const b of [-1, 1]) k.box(x + a * 0.2, 0.22, z + b * 0.2, 0.07, H, 0.07, STEEL, 'grunge');
    for (let i = 0; i < 5; i++) { const y0 = 0.3 + i * 1.2, s = i % 2 ? 1 : -1; for (const b of [-0.2, 0.2]) { rod(k, [x - s * 0.2, y0, z + b], [x + s * 0.2, y0 + 1.2, z + b], 0.035, STEEL); rod(k, [x + b, y0, z - s * 0.2], [x + b, y0 + 1.2, z + s * 0.2], 0.035, STEEL); } }
    L.solid(x - 0.3, x + 0.3, 6, z - 0.3, z + 0.3); L.shade.under(x, z, 0.8, 0.8, 0.4, 0.5);
  }
  for (const y of [H - 0.1, H + 0.36]) for (const a of [-0.18, 0.18]) k.box(x + a, y, (za + zb) / 2, 0.07, 0.07, zb - za + 0.5, STEEL, 'grunge'); for (let i = 0; i < 8; i++) { const z0 = za + i; rod(k, [x, H - 0.06 + (i % 2 ? 0.42 : 0), z0], [x, H - 0.06 + (i % 2 ? 0 : 0.42), z0 + 1], 0.03, STEEL); }
  for (const z of BUS) post(k, x, 5.36, z, 0.82, 0.1); rod(k, [x, H + 0.4, za], [x, H + 1.9, za], 0.05, STEEL);
}
/** Knife switches on a frame: three poles, their blades thrown open. */
function switches(L: Level, x: number, z: number, open: boolean) {
  const k = L.kit; for (const u of [-2, 2]) { k.box(x + u, 0, z, 0.4, 0.14, 0.7, CONCRETE, 'grunge'); k.box(x + u, 0.14, z, 0.12, 2, 0.12, STEEL, 'grunge'); rod(k, [x + u, 0.4, z], [x + u * 0.6, 2, z], 0.06, STEEL); } for (const s of [-0.32, 0.32]) k.box(x, 2.08, z + s, 4.6, 0.12, 0.1, STEEL, 'grunge');
  for (const u of [-1.6, 0, 1.6]) { post(k, x + u, 2.2, z + 0.32, 0.62, 0.1); k.box(x + u, 2.2, z - 0.32, 0.14, 0.62, 0.14, PORCELAIN, 'grunge'); rod(k, [x + u, 2.92, z + 0.32], open ? [x + u, 3.62, z + 0.05] : [x + u, 2.92, z - 0.32], 0.045, 0x8a6a3a); }
  k.box(x + 2, 0.95, z + 0.12, 0.26, 0.4, 0.16, 0x6b7470, 'grunge'); rod(k, [x + 2.02, 1.15, z + 0.22], [x + 2.02, 1.55, z + 0.34], 0.035, 0x8a2f22);
  for (const u of [-2, 2]) L.solid(x + u - 0.2, x + u + 0.2, 2.2, z - 0.3, z + 0.3);
}
/** The long low building of the switch room, its doors to the yard, and the breaker beside them. */
function switchRoom(L: Level) {
  const k = L.kit, F = -11.4; L.box(104, 124, 0, 3.1, F, -8.5, mat(0xb3a995, 'ashlar'));
  k.box(114, 0, F - 0.03, 20.1, 0.4, 0.1, 0x5a5850, 'grunge'); k.box(114, 3.1, -10.1, 20.7, 0.22, 3.7, 0x4a473f, 'grunge'); k.box(114, 2.98, F - 0.42, 20.7, 0.14, 0.12, 0x343836, 'grunge'); for (const x of [104.35, 123.65]) k.box(x, 0, F - 0.1, 0.1, 3, 0.1, 0x343836, 'grunge');
  L.shade.under(114, F - 0.1, 20, 0.6, 0.8, 0.5);
  for (const x of [112.6, 117, 121.4]) {
    k.box(x, 0, F - 0.05, 1.9, 2.32, 0.1, 0x3b423e, 'grunge'); for (const s of [-1, 1]) { k.box(x + s * 0.44, 0.03, F - 0.11, 0.84, 2.2, 0.05, 0x59645d, 'grunge'); for (let i = 0; i < 5; i++) k.box(x + s * 0.44, 0.25 + i * 0.09, F - 0.145, 0.6, 0.045, 0.03, 0x39413c); k.box(x + s * 0.08, 1.02, F - 0.16, 0.04, 0.24, 0.04, 0x8a8f8c); }
    danger(k, x + 0.44, 1.62, F - 0.15, '-z', 0.32); k.box(x, 2.45, F - 0.1, 0.34, 0.12, 0.2, 0x3a3f41); k.box(x, 0, F - 0.55, 2, 0.05, 0.9, 0x6e6b60, 'grunge');
  }
  for (const x of [114.8, 119.2]) { k.box(x, 2.05, F - 0.03, 0.9, 0.5, 0.06, 0x3b423e, 'grunge'); for (let i = 0; i < 4; i++) k.box(x, 2.1 + i * 0.11, F - 0.07, 0.8, 0.05, 0.03, 0x59645d); }
  // The breaker: a tall cabinet with its door hanging open, the big handle, and the cables that come up to it out of the trench.
  const [x] = CITY_AT.breaker; k.box(x, 0, -11.75, 1.7, 0.12, 0.8, CONCRETE, 'grunge'); k.box(x, 0.12, -11.75, 1.7, 2.18, 0.7, 0x566058, 'grunge'); k.box(x, 2.3, -11.78, 1.82, 0.07, 0.82, 0x3f4842, 'grunge'); k.box(x, 0.3, -12.12, 1.44, 1.86, 0.05, 0x1d2122, 'grunge');
  k.box(x + 1.13, 0.2, -12.42, 0.05, 2, 0.82, 0x566058, 'grunge', { ry: 0.45 }); danger(k, x + 1.22, 1.5, -12.42, '+x', 0.36);
  for (const u of [-0.5, -0.16, 0.18]) { for (const y of [0.55, 0.98]) { k.box(x + u, y, -12.17, 0.26, 0.34, 0.07, 0x3b4246, 'grunge'); k.box(x + u, y + 0.13, -12.22, 0.05, 0.1, 0.05, 0x141617); } cyl(k, x + u, 1.62, -12.14, 0.1, 0.1, 0.03, 0xa9a48c, 'flat', 12, 1, 1, { rx: Math.PI / 2 }); } 
  k.box(x + 0.5, 0.66, -12.17, 0.24, 1, 0.06, 0x8a7a30, 'grunge'); k.box(x + 0.5, 0.8, -12.28, 0.08, 0.72, 0.08, 0xb03a1e, 'flat', { rx: 0.4 }); k.box(x + 0.5, 1.44, -12.46, 0.3, 0.09, 0.09, 0xb03a1e); k.box(x + 0.5, 1.84, -12.16, 0.09, 0.09, 0.04, light(0xff2a18, 1.4), 'glow');
  for (const u of [-0.5, -0.3, -0.1]) rod(k, [x + u, 2.36, -11.6], [x + u, 3, -11.46], 0.07, DARK); L.solid(x - 0.85, x + 0.85, 2.3, -12.15, F); L.shade.under(x, -11.9, 1.8, 0.9, 0.5, 0.4);
  // A bulkhead lamp above it. It comes on with the power.
  k.box(x, 2.72, F - 0.12, 0.44, 0.2, 0.24, 0x3a3f41, 'grunge'); k.box(x, 2.68, F - 0.2, 0.34, 0.06, 0.16, 0xd8d3bd); L.city.lights.push({ x, y: 2.6, z: -12.4, color: 0xf0e2b8, reach: 12, level: 11, power: true });
}
/** The keeper's hut by the south fence: a window on the yard, a desk behind it. */
function hut(L: Level) {
  const k = L.kit, x0 = 129, x1 = 133.2, z0 = -14, z1 = -10, cx = 131.1, cz = -12;
  L.box(x0, x1, 0, 2.7, z0, z1, mat(0xb3a995, 'ashlar')); L.solid(x0, x1, 2.7, z0, z1); k.box(cx, 2.7, cz, 4.8, 0.18, 4.7, 0x4a473f, 'grunge'); k.box(cx, 0, cz, 4.28, 0.35, 4.08, 0x5a5850, 'grunge'); L.shade.under(cx, cz, 4.2, 4, 0.8, 0.45);
  k.box(x0 - 0.04, 0, -11, 0.08, 2.2, 1, 0x3b423e, 'grunge'); k.box(x0 - 0.09, 0.04, -11, 0.04, 2.08, 0.86, 0x59645d, 'grunge'); k.box(x0 - 0.13, 1, -11.32, 0.05, 0.05, 0.14, 0x8a8f8c);
  k.box(cx, 0.95, z0 - 0.03, 2.4, 1.2, 0.08, 0x8b8878, 'grunge'); k.box(cx, 1.02, z0 - 0.06, 2.24, 1.06, 0.06, GLASS); for (const u of [-0.38, 0.38]) k.box(cx + u, 1.02, z0 - 0.1, 0.06, 1.06, 0.04, 0x8b8878); k.box(cx, 0.9, z0 - 0.12, 2.5, 0.06, 0.22, 0x8b8878, 'grunge');
  k.box(x0 - 0.04, 1.15, -13, 0.08, 0.8, 0.9, 0x8b8878, 'grunge'); k.box(x0 - 0.07, 1.21, -13, 0.06, 0.68, 0.78, GLASS); k.box(cx + 1.2, 2.88, cz + 0.8, 0.9, 0.6, 0.7, 0x8b9190, 'grunge');
  // His chair and table outside, where he had a smoke, and the hut's own lamp over them.
  k.box(128.45, 0.7, -12.6, 0.7, 0.05, 1, 0x7a6a4e, 'planks'); for (const a of [-0.28, 0.28]) for (const b of [-0.42, 0.42]) k.box(128.45 + a, 0, -12.6 + b, 0.05, 0.7, 0.05, IRON); L.solid(128.1, 128.8, 0.75, -13.1, -12.1); k.box(128.6, 0.75, -12.28, 0.16, 0.24, 0.3, 0x2c302e); k.box(128.6, 0.99, -12.18, 0.02, 0.34, 0.02, 0x8a8f8c); cyl(k, 128.34, 0.75, -12.25, 0.045, 0.045, 0.1, 0x8a8f88, 'flat', 8);
  k.box(128.5, 0.42, -11.75, 0.44, 0.05, 0.44, 0x4b5866, 'fabric', { ry: 0.3 }); k.box(128.7, 0.47, -11.66, 0.05, 0.42, 0.42, 0x4b5866, 'fabric', { ry: 0.3 }); for (const a of [-0.17, 0.17]) for (const b of [-0.17, 0.17]) k.box(128.5 + a, 0, -11.75 + b, 0.04, 0.42, 0.04, IRON);
  k.box(x0 - 0.1, 2.3, -12.2, 0.2, 0.16, 0.36, 0x3a3f41, 'grunge'); L.city.lights.push({ x: 128.6, y: 2.2, z: -12.8, color: 0xf0e2b8, reach: 9, level: 7, power: true });
}

export function buildYard(L: Level, fires: Blaze[]) {
  const k = L.kit;
  // Gravel over all of it, a concrete drive in from the gate and along the switch room.
  patch(k, 100.2, 133.8, -27, -9.2, 0x5d5a50, 0.01); patch(k, 117.4, 122.8, -28.1, -11.4, 0x72706a, 0.016); patch(k, 103.6, 128, -15, -11.4, 0x72706a, 0.021);
  for (let i = 0; i < 6; i++) patch(k, 103.8 + i * 4, 103.84 + i * 4, -15, -11.4, 0x3d3c37, 0.027); for (const z of [-25, -22, -19]) patch(k, 117.4, 122.8, z, z + 0.05, 0x3d3c37, 0.022);
  palings(L, 100, 118, -27.2, -27); palings(L, 122, 134, -27.2, -27); palings(L, 100, 100.2, -27, -9); palings(L, 133.8, 134, -27, -9); palings(L, 100.2, 103.5, -9.2, -9); palings(L, 124.5, 133.8, -9.2, -9);
  for (let i = 0; i < 44; i++) { const x = 102.6 + hash(i, 21) * 30.8, z = -26.7 + hash(i, 22) * 17; if (z > -15.4 && x < 128.4 || x > 117 && x < 123) continue; k.box(x, 0, z, 0.1 + hash(i, 23) * 0.12, 0.035 + hash(i, 24) * 0.03, 0.09, [0x7d786a, 0x4c4a42, 0x6b675b][i % 3], 'grunge', { ry: i }); }
  // The gate stands rolled back behind the fence, its rail in the drive.
  for (const x of [118, 122]) k.box(x, 0, -27.1, 0.2, 2.8, 0.2, 0x3b4240, 'grunge'); k.box(120, 0.004, -26.8, 4, 0.03, 0.08, IRON);
  for (const y of [0.16, 1.2, 2.25]) k.box(124.3, y, -26.8, 4.1, 0.08, 0.06, 0x434a47, 'grunge'); for (let i = 0; i <= 14; i++) k.box(122.3 + i * 4 / 14, 0.18, -26.8, 0.05, 2.1, 0.05, 0x515a56, 'grunge'); L.solid(122.2, 126.4, 2.3, -26.86, -26.74);
  sign(L, 'SUBSTATION 26', '-z', 125, 2.02, -27.28, 3.4, 0.5); sign(L, 'KEEP OUT  ·  HIGH VOLTAGE', '-z', 114.8, 1.62, -27.28, 2.6, 0.36, 0.35);
  for (const x of [103, 109, 129.6]) danger(k, x, 1.6, -27.26, '-z', 0.5); for (const z of [-23, -13]) { danger(k, 99.94, 1.6, z, '-x', 0.5); danger(k, 134.06, 1.6, z, '+x', 0.5); }
  bay(L, T1, false); bay(L, T2, true); transformer(L, T1, TZ, false); transformer(L, T2, TZ, true); 
  for (const x of [105.2, 115.6, 133.1]) gantry(L, x); for (const z of BUS) k.add(new THREE.CylinderGeometry(0.05, 0.05, 28.6, 7).rotateZ(Math.PI / 2), 119.1, 5.3, z, 0x7f8688);
  switches(L, T1, -24.4, false); switches(L, T2, -24.4, true); [-1.6, 0, 1.6].forEach((u, i) => { rod(k, [T1 + u, 2.95, -24.1], [T1 + u, 5.26, BUS[i]], 0.03, IRON); rod(k, [T2 + u, 2.95, -24.1], [T2 + u, 5.26, BUS[i]], 0.03, IRON); });
  // The number of each on the wall towards the drive.
  digits(k, '+x', 114.24, 2.9, -18, 0.7, '1', 0xa9a48c); digits(k, '-x', 124.76, 2.9, -18, 0.7, '2', 0xa9a48c);
  // T2: what is left of its top, and the oil that ran out of it.
  fires.push({ x: T2 + 0.1, y: 2.3, z: TZ, w: 1.8, size: 3.4, lit: true, smoke: true, out: false }, { x: T2 - 1.2, y: 0.4, z: TZ - 1.9, w: 1.3, size: 1.5, lit: false, smoke: false, out: false });
  puddle(k, T2 - 0.8, -15.9, 2.6, 0.75, 0x0d0d0e, 0.034); puddle(k, T2 - 1.4, -23, 1.5, 0.5, 0x0d0d0e, 0.034); k.box(T2 + 1.6, 0, -16.2, 1.5, 0.06, 0.9, 0x2a2320, 'grunge', { ry: 0.5, rx: 0.06 }); k.rings(T2 - 2.4, 0.09, -15.7, [[0, 0.2, 0.2], [0.3, 0.3, 0.3], [0.5, 0.16, 0.16], [0.8, 0.26, 0.26]], 0x2f211b, 'grunge', 0.5, { rz: 1.5 });
  // Cable trench: concrete covers from one bay to the other and up to the switch room. Somebody had one up.
  const cover = (x: number, z: number, X: boolean, i: number) => flat(k, x, 0.036, z, X ? 0.76 : 0.7, X ? 0.7 : 0.76, i % 5 === 2 ? 0x66645a : 0x7c7a70, 0, 'grunge');
  for (let i = 0; i < 27; i++) { const x = 107.3 + i * 0.8; if (i === 10 || i === 11) continue; cover(x, -16.1, true, i); } for (let i = 0; i < 4; i++) cover(T1 - 2.5, -15.35 + i * 0.8, false, i + 1);
  patch(k, 106.9, 128.7, -16.5, -15.7, 0x3d3c37, 0.026); patch(k, 107.6, 108.4, -15.7, -12.6, 0x3d3c37, 0.03); patch(k, 114.9, 116.5, -16.45, -15.75, 0x090a0a, 0.031); for (const z of [-16.3, -16.1, -15.92]) k.box(115.7, 0.022, z, 1.6, 0.03, 0.07, 0x23201c); for (const [z, y] of [[-15.35, 0], [-15.3, 0.045]]) k.box(115.4, 0.02 + y, z, 0.76, 0.045, 0.7, 0x7c7a70, 'grunge', { ry: 0.15 });
  switchRoom(L); hut(L);
  // Racks of capacitors along the west fence.
  for (const z of [-24.6, -21.4, -18.2]) { for (const s of [-1, 1]) for (const t of [-0.5, 0.5]) k.box(101.5 + t, 0, z + s * 1.1, 0.08, 2.5, 0.08, STEEL, 'grunge'); for (const y of [0.3, 1.35]) { k.box(101.5, y, z, 1.1, 0.08, 2.3, STEEL, 'grunge'); for (let i = 0; i < 4; i++) { k.box(101.5, y + 0.08, z - 0.84 + i * 0.56, 0.7, 0.55, 0.36, 0x8b9190, 'grunge'); k.box(101.5, y + 0.63, z - 0.84 + i * 0.56, 0.1, 0.22, 0.1, PORCELAIN, 'grunge'); } } L.solid(100.95, 102.05, 2.5, z - 1.15, z + 1.15); L.shade.under(101.5, z, 1.1, 2.3, 0.5, 0.45); }
  // The crew's van in the drive, back doors open, the job still laid out behind it. One of them made it as far as the breaker.
  carBody(k, 121.7, -19.6, -Math.PI / 2, 0xa8a698, 'van', 'open', 1); L.solid(120.8, 122.6, 2, -21.7, -17.5); L.shade.under(121.7, -19.6, 1.8, 4.2, 0.6, 0.28);
  for (const s of [-1, 1]) { k.box(121.7 + s * 0.899, 0.72, -20, 0.02, 0.16, 2.6, 0x9a5a22, 'grunge'); k.box(121.7 + s * 1.0, 0.5, -22.05, 0.05, 1.42, 0.78, 0xa8a698, 'grunge', { ry: -s * 0.4 }); } k.box(121.7, 0.5, -21.68, 1.5, 1.36, 0.06, 0x0d0e10); k.box(121.5, 0.55, -21.72, 0.8, 0.35, 0.06, 0x5b4632, 'planks'); k.box(121.7, 2.05, -19.8, 0.1, 0.05, 3, STEEL); for (const s of [-0.2, 0.2]) k.box(121.7 + s, 2.12, -19.9, 0.06, 0.07, 3.6, 0x9a7c2e); for (let i = 0; i < 9; i++) k.box(121.7, 2.13, -21.5 + i * 0.4, 0.4, 0.04, 0.04, 0x9a7c2e);
  crate(L, 120.3, -22.9, 0.7, 0.42, 0.44, 0x7a3a26); k.box(119.6, 0.02, -22.4, 0.5, 0.06, 0.12, 0x8a8f8c, 'flat', { ry: 0.6 }); k.box(121, 0.02, -23.2, 0.36, 0.05, 0.08, 0x9a5a22, 'flat', { ry: -0.5 }); helmet(k, 120.35, 0.42, -22.9, 0xa8842c);
  for (const [x, z, d] of [[119.9, -24.3, undefined], [122.6, -24.4, undefined], [118.7, -21.5, 0.8]] as [number, number, number | undefined][]) cone(k, x, z, d);
  puddle(k, 109.6, -14.2, 0.9, 0.55, 0x3a0c08, 0.034); for (let i = 0; i < 5; i++) puddle(k, 110.9 + i * 0.75, -14.7 - i * 0.14, 0.34 - i * 0.04, 0.13, 0x3a0c08, 0.034); helmet(k, 110.2, 0.03, -13.4, 0xa8842c, 0.5); k.box(109.5, 0.03, -14.3, 0.3, 0.07, 0.13, 0x6e5a3a, 'fabric', { ry: 0.7 }); cyl(k, 109, 0.04, -14.9, 0.035, 0.05, 0.24, DARK, 'flat', 8, 1, 1, { rx: 1.57, ry: 1 });
  // Spares in the corner between the hut and the switch room, and the first-aid crate against the west fence.
  reel(L, 125.7, -10.4, 'x', 0x24221f); k.box(127.6, 0, -10.2, 1.2, 0.13, 1, 0x6b5436, 'planks'); for (const [u, v] of [[-0.3, -0.25], [0.3, -0.25], [0, 0.25]]) post(k, 127.6 + u, 0.13, -10.2 + v, 0.9, 0.12); L.solid(127, 128.2, 1.05, -10.7, -9.7);
  crate(L, 101.4, -13, 1, 0.5, 0.6, 0x55605a); k.box(101.4, 0.36, -13.315, 0.2, 0.06, 0.01, 0xa9a48c); k.box(101.4, 0.29, -13.316, 0.06, 0.2, 0.01, 0xa9a48c); 
  cyl(k, 100.75, 0, -14.6, 0.12, 0.12, 0.6, 0x7a2a20, 'grunge', 9); cyl(k, 100.75, 0, -14.95, 0.12, 0.12, 0.6, 0x7a2a20, 'grunge', 9); k.box(100.5, 0.7, -14.8, 0.06, 1.1, 0.9, 0x7a2a20, 'grunge');
  bollards(L, [[117.2, -26], [122.9, -25.9], [117.2, -15.4], [122.9, -15.4]]);
  // One mast with two floodlights at the corner of the drive.
  { const x = 116.6, z = -24.4; cyl(k, x, 0, z, 0.13, 0.08, 6.4, STEEL, 'grunge', 8); k.box(x, 6.3, z, 1.3, 0.1, 0.1, STEEL); for (const s of [-0.5, 0.5]) { k.box(x + s, 6.05, z + 0.15, 0.4, 0.3, 0.2, IRON, 'grunge', { rx: 0.5 }); k.box(x + s, 6.03, z + 0.25, 0.32, 0.22, 0.04, 0xd8d3bd, 'flat', { rx: 0.5 }); } L.solid(x - 0.13, x + 0.13, 6, z - 0.13, z + 0.13); L.city.lights.push({ x: x + 1.2, y: 5.6, z: z + 2.4, color: 0xdfe4d8, reach: 17, level: 15, power: true }); }
  for (let i = 0; i < 10; i++) k.box(101 + hash(i, 3) * 32, 0.012, -26.5 + hash(i, 5) * 1.6, 0.1, 0.16 + hash(i, 6) * 0.2, 0.1, 0x4a5232, 'grunge', { ry: i, rz: 0.3 });
}
