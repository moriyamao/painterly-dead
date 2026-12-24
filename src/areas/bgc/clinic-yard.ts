import type { Level } from '../../level';
import * as THREE from 'three';
import type { Kit } from '../../interiors/kit';
import { cyl, light } from '../build';
import { KHAKI, OLIVE, sandbags, sign, tent } from '../city-parts';
import { digits, local, patch, puddle } from '../harbour-parts';
import { BLOOD, DARK, SHEET, STEEL, ambulance, cable, cloth, carton, chair, cot, crate, drip, flood, generator, gurney, jersey, jerrycan, laid, sacks, table, type Bed } from './clinic-parts';

const LINE = 0x9a7c2e;
/** Beds in the four tents, from west to east: the row by the wall, then the row by the lane. */
const WARDS: { x: number; z: number; far: Bed[]; near: Bed[] }[] = [
  { x: 111, z: 39, far: ['made', 'used', 'used', 'made'], near: ['used', 'made', 'left', 'used'] },
  { x: 121, z: 39, far: ['used', 'covered', 'used', 'used'], near: ['used', 'left', 'used', 'covered'] },
  // This is where it began.
  { x: 111, z: 55.4, far: ['left', 'tipped', 'left', 'used'], near: ['tipped', 'left', 'tipped', 'left'] },
  // Nobody was treated in this one any more.
  { x: 121, z: 55.4, far: ['covered', 'covered', 'covered', 'covered'], near: ['covered', 'left', 'covered', 'covered'] },
];
function ward(L: Level, i: number) {
  const k = L.kit, { x, z, far, near } = WARDS[i], s = z < 47 ? -1 : 1, bad = i === 2;
  tent(L, x, z, 8, 5.2, 0xb9b39c); L.city.roofs.push([x - 4, x + 4, z - 2.6, z + 2.6]); patch(k, x - 3.95, x + 3.95, z - 2.55, z + 2.55, 0x4a4f42, 0.006, 'fabric');
  // Canvas down at the back and half of the way round the ends.
  k.curtain(x, 0.04, z + s * 2.56, 7.8, 2.1, 0x9a957f, 18); L.solid(x - 3.9, x + 3.9, 2.1, z + s * 2.56 - 0.05, z + s * 2.56 + 0.05);
  digits(k, s < 0 ? '+z' : '-z', x, 2.17, z - s * 2.64, 0.26, String(i + 1), 0x3a4a44);
  far.forEach((b, j) => { const u = [-2.75, -1.45, 1.45, 2.75][j]; cot(L, x + u, z + s * 1.45, s, b, i * 5 + j); });
  near.forEach((b, j) => { const u = [-3.05, -1.85, 1.85, 3.05][j]; cot(L, x + u, z - s * 1.55, -s, b, i * 7 + j + 2); });
  for (const [u, v, full] of [[-2.1, 1.95, 1], [2.1, 1.95, 0], [-2.45, -2.1, 1], [2.45, -2.1, 1]]) if (!bad || full && u < 0) drip(k, x + u, z + s * v, !!full); else if (v > 0) k.box(x + u, 0.03, z + s * 1.2, 1.7, 0.03, 0.03, STEEL, 'flat', { ry: 0.8 });
  // The nurse's table at the head of the way in.
  const tz = z + s * 0.8, c = 0x9a9c92; k.box(x, 0.82, tz, 1.3, 0.04, 0.6, c, 'grunge'); k.box(x, 0.3, tz, 1.2, 0.03, 0.52, c); for (const a of [-0.6, 0.6]) for (const b of [-0.26, 0.26]) k.box(x + a, 0, tz + b, 0.04, 0.82, 0.04, STEEL); L.solid(x - 0.65, x + 0.65, 0.86, tz - 0.3, tz + 0.3); L.shade.under(x, tz, 1.3, 0.6, 0.3, 0.5);
  // The medicine cabinet behind it, one door open.
  { const cz = z + s * 1.86; k.box(x, 0, cz, 1, 1.35, 0.5, 0x8d9690, 'grunge'); k.box(x + 0.25, 0.08, cz - s * 0.26, 0.46, 1.2, 0.03, 0x9ca59e, 'grunge'); k.box(x - 0.25, 0.08, cz - s * 0.255, 0.46, 1.2, 0.01, 0x24292b); for (const y of [0.45, 0.85]) { k.box(x - 0.25, y, cz - s * 0.262, 0.46, 0.03, 0.02, STEEL); k.box(x - 0.32 + (i % 2) * 0.1, y + 0.03, cz - s * 0.262, 0.2, 0.16, 0.02, 0xa9a698); } k.box(x - 0.49, 0.08, cz - s * 0.42, 0.03, 1.2, 0.34, 0x9ca59e, 'grunge'); L.solid(x - 0.51, x + 0.5, 1.35, cz - 0.25, cz + 0.25); }
  cyl(k, x - 0.5, 0.86, tz + s * 0.12, 0.05, 0.05, 0.15, 0x6d4a34, 'flat', 7); cyl(k, x - 0.38, 0.86, tz + s * 0.18, 0.035, 0.035, 0.1, 0xb9b39c, 'flat', 7); k.box(x + 0.5, 0.86, tz + s * 0.14, 0.18, 0.09, 0.22, 0xb4b0a2); k.box(x + 0.3, 0.33, tz, 0.4, 0.2, 0.36, 0x7a8a86); k.folded(x - 0.3, 0.33, tz, 0.44, 0.34, [SHEET, 0x8f8d84, SHEET], 3);
}
/** Arrow on the ground along x, pointing west. */
function west(k: Kit, x: number, z: number) { patch(k, x - 0.5, x + 0.6, z - 0.07, z + 0.07, LINE, 0.01); k.add(new THREE.CircleGeometry(0.34, 3), x - 0.6, 0.01, z, LINE, 'grunge', { rx: -Math.PI / 2, ry: Math.PI }); }

/**
 * The field clinic. In at the east: the guards' two sandbag walls, the waiting room to the north, the dead to the south. Two wards each side of a lane.
 * At the far end the doctors' desk, the card reader, and an ambulance that waited for the gate to go up.
 */
export function buildYard(L: Level) {
  const k = L.kit;
  k.box(100, 3.55, 47, 0.7, 0.75, 6.6, 0x4c5250, 'grunge'); k.box(100, 3.55, 43.6, 0.5, 0.75, 0.5, 0x4c5250, 'grunge'); for (const z of [43.8, 50.2]) k.box(100, 0, z, 0.36, 3.6, 0.2, 0x5f6664, 'grunge');
  for (let i = 0; i < 4; i++) ward(L, i);
  // The way through is painted on the ground; so is the edge nobody may block.
  for (const z of [43.4, 51.4]) for (let x = 110; x < 126; x += 2) patch(k, x, x + 1.2, z - 0.05, z + 0.05, LINE, 0.01); for (const x of [124, 114.4]) west(k, x, 46.4);
  for (const [x, z, r] of [[116, 42.5, Math.PI], [116, 52.1, 0]]) { flood(L, x, z, r, true, 3.2); L.city.lights.push({ x, y: 3, z: z + (r ? -0.5 : 0.5), color: 0xdfe8d0, reach: 14, level: 15, power: true }); }

  // ---- the entrance ------------------------------------------------------------------------
  for (const z of [43.1, 50.9]) sandbags(L, 128.3, z, 2.6, true, 4); crate(k, 128.3, 51.65, 0.95, 0.5, 0.5); L.solid(127.8, 128.8, 0.5, 51.4, 51.9); chair(k, 127.2, 51.9, 2.4, 0x4d5742);
  // Waiting room: three rows facing the desk and the number that was being served.
  for (let r = 0; r < 3; r++) { const x = 129 + r * 1.3; for (let i = 0; i < 8; i++) { if (r === 1 && i === 5) { chair(k, x + 0.1, 35.4 + i * 0.66, 0.4, 0x4f6a70, true); continue; } chair(k, x, 35.4 + i * 0.66, -Math.PI / 2, 0x4f6a70); } L.solid(x - 0.23, x + 0.24, 0.9, 35.15, 40.27); L.shade.under(x, 37.7, 0.5, 5, 0.3, 0.55); }
  { const q = local(k, 129, 35.4, 0); q.box(0, 0.46, 0.66, 0.3, 0.02, 0.22, 0xc4b797); cloth(k, 130.3, 0.3, 37.4, 0.5, 0.2, 0.5, 0x7a4a3c); k.soft(131.6, 0.46, 39.3, 0.3, 0.22, 0.26, 0x5b4632, 'fabric', 0.06); k.box(129.1, 0.01, 36.6, 0.14, 0.05, 0.3, 0x3a3733); }
  table(L, 126.95, 37.8, 0.75, 2.2, 0.76); chair(k, 126.1, 37.4, Math.PI / 2, 0x4d5558); k.box(127, 0.76, 37.2, 0.3, 0.02, 0.22, 0xc9bf9c, 'flat', { ry: 0.2 }); k.box(126.9, 0.76, 38.3, 0.24, 0.1, 0.34, 0x7a8a86); k.box(127.1, 0.76, 37.8, 0.1, 0.12, 0.1, 0x8a2f24);
  for (const z of [36.6, 39]) { k.box(126.4, 0, z, 0.07, 2.9, 0.07, DARK); } L.solid(126.34, 126.46, 2.9, 38.94, 39.06); L.solid(126.34, 126.46, 2.9, 36.54, 36.66); k.box(126.4, 1.78, 37.8, 0.1, 0.62, 1.5, 0x17191b, 'grunge'); digits(k, '+x', 126.47, 2.08, 37.8, 0.42, '148', light(0xff4a2a, 1.1) as number); sign(L, 'TAKE A NUMBER AND WAIT', '+x', 126.5, 2.66, 37.8, 2.7, 0.36, 0.45);
  L.city.lights.push({ x: 127.4, y: 2.6, z: 40.6, color: 0xdfe8d0, reach: 11, level: 11, power: true }); flood(L, 126.5, 41.2, 1.2, true, 2.9);
  // Those they could not help, in two straight lines by the east wall. They were laid out with care.
  for (let i = 0; i < 8; i++) { laid(k, 132.75, 52.6 + i * 0.94, Math.PI, i % 2 ? 0x8f8d84 : 0x7d7f78); if (i < 7 && i !== 4) laid(k, 130.4, 52.6 + i * 0.94, Math.PI, i > 4 ? 0x3d4144 : 0x85867c); }
  k.box(130.4, 0.01, 52.6 + 4 * 0.94, 1.5, 0.05, 0.6, SHEET, 'fabric', { ry: 0.25 }); puddle(k, 129.2, 56.5, 0.5, 0.3, BLOOD, 0.014); for (let i = 0; i < 4; i++) puddle(k, 128.6 - i * 0.8, 56.4 - (i % 2) * 0.2, 0.16, 0.09, BLOOD, 0.014);
  // Washing station against the south wall: a trough, three taps, a tank.
  k.rings(126.3, 0.62, 59.7, [[0, 1.9, 0.4], [0.24, 2.2, 0.58], [0.27, 2.24, 0.62]], STEEL, 'grunge', 0.1); k.box(126.3, 0.882, 59.7, 2, 0.01, 0.46, 0x2b3a40); for (const u of [-0.95, 0.95]) for (const v of [-0.2, 0.2]) k.box(126.3 + u, 0, 59.7 + v, 0.05, 0.64, 0.05, DARK); k.box(126.3, 1.2, 60, 2.3, 0.04, 0.04, STEEL);
  for (const u of [-0.65, 0, 0.65]) { k.box(126.3 + u, 1.12, 59.92, 0.04, 0.04, 0.2, STEEL); k.box(126.3 + u, 1.04, 59.82, 0.035, 0.1, 0.035, STEEL); k.box(126.3 + u, 1.23, 59.95, 0.1, 0.03, 0.03, 0x8a2f24); } cyl(k, 124.5, 0.3, 59.8, 0.36, 0.36, 0.95, 0x3b5a72, 'grunge', 12); k.box(124.5, 0, 59.8, 0.8, 0.3, 0.7, 0x6b5436, 'planks'); L.solid(124.1, 127.45, 1.25, 59.35, 60.3); puddle(k, 126.4, 58.9, 1, 0.45, 0x1c252b, 0.014); L.shade.under(126.3, 59.7, 2.2, 0.6, 0.4, 0.45);

  // ---- the lane -------------------------------------------------------------------------------
  gurney(L, 112.4, 49); puddle(k, 113.6, 51.4, 0.7, 0.35, BLOOD, 0.014); for (let i = 0; i < 6; i++) puddle(k, 112.6 - i * 0.5, 50.6 - i * 0.12, 0.17, 0.08, BLOOD, 0.014);
  for (const [x, z] of [[116, 37.2], [116, 57.2]]) { crate(k, x, z, 0.9, 0.6, 0.55, 0, 0x7a8078); carton(k, x - 0.15, 0.55, z, 0.5, 0.32, 0.4); L.solid(x - 0.45, x + 0.45, 0.87, z - 0.3, z + 0.3); }
  for (const z of [36.2, 58.3]) sacks(k, 105.9, z, 2, 0x8a7a2e);

  // Behind the tents, flush to the wall: what was used up. The lane beside it stays open.
  for (const [x, z, n] of [[109.6, 34.3, 3], [119.2, 34.3, 2], [112, 59.8, 2]]) { for (let i = 0; i < n; i++) carton(k, x + i * 0.62, 0, z, 0.56, 0.38, 0.46, i % 2 ? 0x857659 : 0xa09c8c); carton(k, x + 0.3, 0.386, z, 0.56, 0.36, 0.46); L.solid(x - 0.28, x + n * 0.62 - 0.34, 0.74, z - 0.23, z + 0.23); } sacks(k, 122.2, 34.4, 3, 0x8a7a2e);
  // ---- the west end: the desk, the reader, the gate ------------------------------------------
  table(L, 100.62, 38.4, 0.8, 2.1, 0.76, 0x6b5a40); chair(k, 101.5, 38.3, -Math.PI / 2 + 0.3, 0x4d5558); cloth(k, 101.62, 0.5, 38.3, 0.12, 0.45, 0.42, 0xb9b39c);
  for (const [z, n] of [[37.7, 4], [39.15, 2]]) for (let i = 0; i < n; i++) k.box(100.5, 0.76 + i * 0.035, z, 0.24, 0.033, 0.32, [0xb9b39c, 0x7a8a86, 0xa8987a][i % 3], 'flat', { ry: (i % 3 - 1) * 0.1 }); k.box(100.7, 0.76, 38.5, 0.22, 0.014, 0.3, 0xc9bf9c, 'flat', { ry: 0.15 }); cyl(k, 100.9, 0.76, 39, 0.04, 0.04, 0.09, 0x6d4a34, 'flat', 8);
  k.box(100.13, 1.2, 38.4, 0.05, 1.1, 2, 0xa9aaa0); for (let i = 0; i < 7; i++) k.box(100.16, 1.36 + i * 0.12, 38.1 + hash7(i), 0.006, 0.03, 0.9 - (i * 5 % 4) * 0.15, i === 5 ? 0x8a2f24 : 0x3a4a5a); for (const z of [37.38, 39.42]) k.box(100.14, 1.17, z, 0.06, 1.16, 0.05, DARK);
  k.box(100.42, 0, 36.6, 0.55, 1.3, 0.5, 0x59605a, 'grunge'); for (let i = 0; i < 3; i++) { k.box(100.7, 0.1 + i * 0.4, 36.6, 0.02, 0.34, 0.44, 0x676e67); k.box(100.72, 0.26 + i * 0.4, 36.6, 0.03, 0.03, 0.14, STEEL); } L.solid(100.1, 100.72, 1.3, 36.34, 36.86);
  k.box(100.2, 3.02, 41.6, 0.24, 0.16, 0.5, DARK, 'grunge'); k.box(100.24, 2.98, 41.6, 0.2, 0.05, 0.42, light(0xffe2b0, 1.8), 'glow'); L.city.lights.push({ x: 100.8, y: 2.8, z: 41.6, color: 0xffd9a0, reach: 11, level: 11, power: true });
  generator(L, 103.2, 34.7); jerrycan(k, 104.5, 34.4, 0.1); jerrycan(k, 104.55, 34.75, -0.15); jerrycan(k, 104.9, 34.5, 0.4, 0x7a2e22); cable(k, [104.1, 35.3], [105.2, 35.3], [105.2, 36.1], [116, 36.1], [116, 42.4]);
  jersey(L, 105.3, 42.6, false, true); ambulance(L, 105.8, 49.3, 2, 3, true);
  // Stores in the corner by the south wall: water, dressings, and a case the guards brought in.
  const pallet = (x: number, z: number, h: number) => { for (const v of [-0.45, 0, 0.45]) k.box(x, 0, z + v, 1.2, 0.09, 0.1, 0x6b5436, 'planks'); k.box(x, 0.09, z, 1.2, 0.03, 1.05, 0x7a6244, 'planks'); L.shade.under(x, z, 1.2, 1.05, 0.4, 0.4); L.solid(x - 0.6, x + 0.6, h, z - 0.53, z + 0.53); };
  pallet(101.1, 59.6, 1.3); for (let y = 0; y < 3; y++) for (const a of [-0.29, 0.29]) for (const b of [-0.25, 0.25]) if (y < 2 || a < 0) carton(k, 101.1 + a, 0.12 + y * 0.39, 59.6 + b, 0.56, 0.38, 0.48, y % 2 ? 0x8f7f63 : 0x857659);
  pallet(102.7, 59.6, 0.9); for (let y = 0; y < 2; y++) { k.box(102.7, 0.12 + y * 0.36, 59.6, 1.1, 0.34, 0.95, 0x6d8a96, 'grunge'); for (let i = 0; i < 5; i++) for (let j = 0; j < 4; j++) if (y) k.box(102.28 + i * 0.21, 0.82, 59.27 + j * 0.22, 0.07, 0.07, 0.07, 0x9fb0b4); }
  pallet(101.1, 57.9, 0.95); for (const a of [-0.29, 0.29]) for (const b of [-0.25, 0.25]) for (let y = 0; y < (a > 0 && b > 0 ? 1 : 2); y++) carton(k, 101.1 + a, 0.12 + y * 0.39, 57.9 + b, 0.56, 0.38, 0.48, 0xa09c8c);
  crate(k, 104, 59.7, 0.95, 0.6, 0.5, 0, KHAKI); crate(k, 105.05, 59.7, 0.8, 0.6, 0.42, 0, OLIVE); L.solid(103.5, 105.45, 0.5, 59.4, 60);
}
const hash7 = (i: number) => (i * 7 % 5) * 0.05;
