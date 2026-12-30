import type { Level } from '../../level';
import * as THREE from 'three';
import type { Kit } from '../../interiors/kit';
import { cyl } from '../build';
import { OLIVE, hash, lampPost, parkedBus, sandbags, sign, wreck, type Blaze } from '../city-parts';
import { dim, local, patch, puddle } from '../harbour-parts';
import { BLOOD, DARK, ambulance, bin, brass, carton, chair, crate, duffel, grate, helmet, jersey, laid, luggage, planter, sacks } from './clinic-parts';

const PAINT = 0x9a978a, ROAD = -0.012;
/** Straight-on arrow in a lane. `s` 1 points south. */
function arrow(k: Kit, x: number, z: number, s: 1 | -1) { patch(k, x - 0.09, x + 0.09, z - 1.1, z + 1.1, PAINT, ROAD); k.add(new THREE.CircleGeometry(0.46, 3), x, ROAD, z + s * 1.25, PAINT, 'grunge', { rx: -Math.PI / 2, ry: s > 0 ? -Math.PI / 2 : Math.PI / 2 }); }

/** 9th Avenue from the south gate to its end at 30th Street. Ambulances wait along the west kerb, the last bus stands at its stop, a van closed the end. */
export function buildAvenue(L: Level, fires: Blaze[]) {
  const k = L.kit;
  for (const [x, z, dx] of [[135.1, 34, 1.7], [135.1, 58, 1.7], [146.9, 14, -1.7], [146.9, 36, -1.7], [146.9, 62, -1.7]]) lampPost(L, x, z, dx, 0);
  cyl(k, 135, 0, 27.4, 0.07, 0.05, 3, 0x4b5154, 'flat', 7); sign(L, '9TH AVENUE', '+x', 135.06, 2.75, 27.4, 2.2, 0.36, 0.55); sign(L, '9TH AVENUE', '-x', 134.94, 2.75, 27.4, 2.2, 0.36, 0.55);
  arrow(k, 139.8, 38, 1); arrow(k, 142.4, 44, -1); arrow(k, 139.8, 60, 1); arrow(k, 142.4, 64, -1);
  for (const [x, z] of [[136.4, 45.4], [136.4, 57], [145.6, 48], [145.6, 65]]) { k.box(x, -0.03, z, 0.5, 0.022, 0.8, 0x23272a); for (let i = -2; i <= 2; i++) k.box(x, -0.01, z + i * 0.14, 0.4, 0.008, 0.05, 0x4b4f50); }

  // The ambulances: one unloading at the entrance, one behind it. Their bay is marked on the road.
  for (const [z0, z1] of [[30.4, 36.6], [37, 44]]) { patch(k, 138.5, 138.62, z0, z1, PAINT, ROAD); for (const z of [z0, z1]) patch(k, 136.2, 138.5, z - 0.06, z + 0.06, PAINT, ROAD); }
  ambulance(L, 137.3, 41, 3, 2, true); ambulance(L, 137.3, 33.4, 3, 5);
  // The wall of faces beside the way in: photographs, notes, and what people left under them.
  k.box(134.13, 0.95, 38.6, 0.05, 1.35, 5, 0x5c4a36, 'planks'); for (const y of [0.92, 2.3]) k.box(134.15, y, 38.6, 0.08, 0.06, 5.1, 0x3a2f25, 'planks');
  for (let i = 0; i < 34; i++) { const u = i % 12, r = Math.floor(i / 12), h = 0.24 + hash(i, 4) * 0.1; if (hash(i, 8) < 0.1) continue; k.box(134.165, 1.04 + r * 0.4 + hash(i, 1) * 0.06, 36.3 + u * 0.41 + hash(i, 2) * 0.08, 0.008 + (i % 3) * 0.004, h, 0.2 + hash(i, 3) * 0.06, [0xb9b39c, 0xc9bf9c, 0x9fa39a][i % 3], 'flat', { rx: (hash(i, 6) - 0.5) * 0.2 }); if (i % 2) k.box(134.18, 1.16 + r * 0.4, 36.32 + u * 0.41 + hash(i, 2) * 0.08, 0.008, 0.12, 0.12, [0x4a4038, 0x5b4a44, 0x3c4650][i % 3]); }
  sign(L, 'HAVE YOU SEEN THEM?', '+x', 134.24, 2.62, 38.6, 3, 0.4, 0.45);
  for (let i = 0; i < 9; i++) { const z = 36.8 + i * 0.42 + hash(i, 5) * 0.1, x = 134.35 + hash(i, 7) * 0.18; if (i % 3 === 1) { cyl(k, x, 0, z, 0.07, 0.09, 0.2, 0x6d7a80, 'flat', 7); for (const a of [-0.05, 0.05]) k.rings(x + a, 0.22, z + a, [[0, 0.03, 0.03], [0.12, 0.1, 0.1], [0.17, 0.04, 0.04]], a > 0 ? 0x8a5848 : 0xa8843c, 'flat', 0.5); } else cyl(k, x, 0, z, 0.045, 0.04, 0.1 + hash(i, 9) * 0.12, 0xc4b797, 'flat', 5); }
  // Trees either side of the entrance, far enough out that the tents can be seen between them from the hotel, then one to each lamp.
  for (const [x, z] of [[135.2, 41.6], [135.2, 52.4], [135.2, 66.6], [146.9, 44]]) grate(L, x, z);
  planter(L, 134.65, 54.4, 0.8, 2.4); bin(L, 134.55, 56.5); bin(L, 146.9, 41.6);
  sign(L, 'FIELD CLINIC', '+x', 134.3, 2.9, 47, 5, 0.8, 0.7);

  // Parked on the west side, and on the east side by the fence.
  L.car(137.05, 54, false, 0x54585e, 'sedan'); L.car(137.05, 59.2, false, 0x3b4a5c, 'wagon'); L.car(137.05, 64, false, 0x6b2a26, 'sedan'); L.car(145, 34.4, false, 0x7a7a70, 'sedan', true); L.car(145, 39.8, false, 0xd9981c, 'taxi', true, true);

  // The last bus. It never got its driver; the queue is still there without the people.
  parkedBus(L, null, 144.6, 57.6, false, 0x4a5f55, false);
  { const q = local(k, 146.9, 52.6, 0), x0 = 0.52; for (const v of [-1.9, 1.9]) { q.box(x0, 0, v, 0.08, 2.4, 0.08, DARK); q.box(-0.5, 0, v, 0.08, 2.4, 0.08, DARK); } q.box(0, 2.4, 0, 1.4, 0.1, 4.2, 0x4d5557, 'grunge'); q.box(x0, 0.35, 0, 0.03, 1.9, 3.7, 0x3d525c); for (const v of [-0.64, 0.64]) q.box(x0, 0.3, v, 0.06, 2, 0.05, DARK); q.box(0.28, 0.42, 0.4, 0.4, 0.05, 2.4, 0x6a5a40, 'planks'); for (const v of [-0.6, 1.4]) q.box(0.28, 0, v, 0.3, 0.42, 0.06, DARK);
    q.box(0, 0.3, -1.95, 0.95, 1.9, 0.12, 0x2b3033, 'grunge'); for (const s of [-1, 1]) { q.box(0, 0.42, -1.95 + s * 0.065, 0.82, 1.66, 0.01, 0x8f9a98); q.box(0, 0.62, -1.95 + s * 0.072, 0.6, 0.7, 0.01, 0x3f5a63); q.box(0, 1.6, -1.95 + s * 0.072, 0.66, 0.16, 0.01, 0x3a4043); }
    L.solid(147.36, 147.5, 2.4, 50.6, 54.6); L.solid(146.4, 147.4, 2.2, 50.55, 50.75); L.solid(147, 147.4, 0.47, 51.8, 54.2); L.city.roofs.push([146.2, 147.6, 50.5, 54.7]); L.shade.under(146.9, 52.6, 1.4, 4, 0.4, 0.55); }
  sign(L, 'LAST BUS  ·  ONE BAG EACH', '-x', 146.16, 2.62, 52.6, 3.8, 0.42, 0.45);
  for (let i = 0; i < 9; i++) { const z = 55.4 + i * 0.62, x = 146.85 + (hash(i, 3) - 0.5) * 0.24; if (i % 4 === 2) duffel(k, x, z, 1.5, [0x4a4438, 0x5d4a44, 0x3d4a48][i % 3]); else luggage(k, x, z, 1.5 + (hash(i, 6) - 0.5) * 0.5, i + 3, i === 5); } k.rings(146.8, 0, 61, [[0, 0.1, 0.12], [0.1, 0.17, 0.14], [0.17, 0.1, 0.1], [0.2, 0.15, 0.14], [0.3, 0.1, 0.1]], 0x8a6a48, 'fabric', 0.5); L.solid(146.65, 147.05, 0.6, 55.2, 60.6);

  // The pharmacy on the corner. Somebody pulled the shutter up with a chain.
  { const q = local(k, 133.55, 63.2, Math.PI / 2); q.box(0, 0.9, 0.02, 3.6, 1.9, 0.07, 0x63696a, 'planks', 0, 0.06); q.box(0, 0, -0.06, 3.6, 1.1, 0.05, 0x121518); for (const u of [-1.9, 1.9]) q.box(u, 0, 0.02, 0.22, 3, 0.2, 0x7c776a, 'stone'); q.box(0, 3, 0.04, 4.1, 0.75, 0.2, 0x3f5a4a, 'grunge'); q.box(0, 2.72, 0.72, 4, 0.06, 1.4, 0x4b6655, 'fabric', 0.2); q.box(0, 2.42, 1.4, 4, 0.18, 0.03, dim(0x4b6655, 0.8), 'fabric'); }
  sign(L, 'PHARMACY', '+x', 133.8, 3.37, 63.2, 3, 0.5, 0.45);
  carton(k, 134, 0, 62.2, 0.5, 0.34, 0.4, 0x8f8a78, 0.3); carton(k, 134.5, 0, 63.6, 0.4, 0.28, 0.34, 0x8f8a78, -0.5); for (let i = 0; i < 12; i++) k.box(134 + hash(i, 2) * 1.3, 0.004, 62 + hash(i, 3) * 2.4, 0.14, 0.05, 0.08, [0xb9b39c, 0x6d8a7a, 0x8a5848][i % 3], 'flat', { ry: i });
  k.rings(132.6, 0.12, 66.65, [[0, 1.5, 0.75], [0.9, 1.7, 0.95], [0.95, 1.76, 1.0]], 0x3d4c42, 'grunge', 0.06); k.box(132.6, 1.07, 66.55, 1.74, 0.07, 0.9, 0x23282a, 'grunge', { rx: -0.12 }); for (const u of [-0.65, 0.65]) k.box(132.6 + u, 0, 66.65, 0.1, 0.14, 0.6, 0x17181a); L.solid(131.7, 133.5, 1.15, 66.1, 67.2); sacks(k, 134.3, 66, 3);

  // 30th Street: the army shut it with barriers. A van tried them, and that was the end of the post behind.
  for (const [x, t] of [[136.5, 0], [138.9, 0.05], [143.5, -0.06], [145.9, 0]]) jersey(L, x, 75.8, true, x < 140 || x > 144, t); k.rings(141.2, 0, 76.9, [[0, 2.3, 0.6], [0.12, 2.3, 0.6], [0.36, 2.3, 0.34], [0.92, 2.3, 0.24]], 0x8d8b81, 'grunge', 0.04, { ry: 0.45 }); L.solid(140.1, 142.3, 0.95, 76.35, 77.45);
  wreck(L, fires, 141.2, 73.7, false, true, true); for (const s of [-0.75, 0.75]) patch(k, 141.2 + s - 0.11, 141.2 + s + 0.11, 66, 71.2, 0x17181a, -0.008);
  sandbags(L, 137.6, 77.3, 3.1, true, 4); crate(k, 137.2, 78.4, 1, 0.55, 0.5); crate(k, 138.3, 78.45, 0.8, 0.5, 0.4, 0, 0x6d6748); L.solid(136.7, 138.7, 0.5, 78.1, 78.72); brass(k, 137.6, 77.8, 2.6, 0.5, 8);
  laid(k, 144.4, 78.3, 0, OLIVE); helmet(k, 143.1, 78.3); puddle(k, 142.8, 78, 0.6, 0.4, BLOOD, 0.018); sign(L, 'ROAD CLOSED', '-z', 144.7, 1.3, 75.72, 2.6, 0.44, 0.45); for (const x of [143.7, 145.7]) k.box(x, 0.9, 75.8, 0.06, 0.62, 0.06, DARK);
  chair(k, 139.6, 78.3, 1.2, 0x4d5742, true);
  // One length of the same barrier in the middle of the avenue, where they began to close that as well.
  jersey(L, 140.4, 53.6, true, true);
}
