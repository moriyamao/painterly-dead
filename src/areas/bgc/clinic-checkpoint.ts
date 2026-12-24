import type { Level } from '../../level';
import { cyl, light, signals } from '../build';
import { KHAKI, OLIVE, sandbags, sign, tent, truck, wreck, type Blaze } from '../city-parts';
import { dim, local, puddle } from '../harbour-parts';
import { BLOOD, DARK, brass, cable, cloth, cone, crate, duffel, flood, generator, helmet, jersey, jerrycan, laid, luggage, rail, table } from './clinic-parts';

/**
 * The army checkpoint across 28th Street, x 127 to 147, z 13.6 to 29. People came from the east. On foot: between the rails and through the search tent.
 * Cars: round the barriers, under the sign and up to the boom. A gun in the sandbags covers both. The lane between the two army gates, x 138.8 to 143.2, stays free.
 */
export function buildCheckpoint(L: Level, fires: Blaze[]) {
  const k = L.kit;
  // First barrier: the lane narrows. The car came round it too fast and did not stop for the second one.
  for (const z of [17.6, 20]) jersey(L, 145.9, z, false, z > 18); sign(L, 'STOP  ·  WAIT TO BE CALLED', '+x', 146.02, 1.27, 18.8, 3.6, 0.46, 0.5); for (const z of [17.4, 20.2]) k.box(145.9, 0.9, z, 0.06, 0.6, 0.06, DARK);
  wreck(L, fires, 145.2, 24.2, true, true); for (const [x, z, d] of [[146.6, 21.9, 0], [144.2, 21.6, 1], [143.6, 22.4, 1]] as const) cone(k, x, z, !!d);
  for (const [z, t] of [[22.9, 0], [25.3, 0.07]]) jersey(L, 137.9, z, false, true, t);
  signals(k, 135.4, 15.4, 5.2, 0); signals(k, 146.6, 26.8, -5.2, 0); for (const [x, z] of [[135.4, 15.4], [146.6, 26.8]]) L.solid(x - 0.16, x + 0.16, 5, z - 0.16, z + 0.16);

  // The sign over the car lane, with its lamps out, and the boom behind it, driven through.
  for (const z of [19.3, 23.2]) { k.box(136.5, 0, z, 0.5, 0.06, 0.5, DARK); k.box(136.5, 0, z, 0.14, 3.9, 0.14, DARK, 'grunge'); L.solid(136.4, 136.6, 3.9, z - 0.1, z + 0.1); } k.box(136.5, 3.78, 21.25, 0.14, 0.14, 4.1, DARK, 'grunge');
  sign(L, 'ARMY CHECKPOINT  ·  STOP', '+x', 136.66, 3.42, 21.25, 3.9, 0.5, 0.6); for (const z of [20, 22.5]) { k.box(136.62, 3.92, z, 0.18, 0.3, 0.42, 0x2b2f31, 'grunge', { rz: -0.35 }); k.box(136.72, 3.95, z, 0.03, 0.24, 0.36, 0x5d676b, 'flat', { rz: -0.35 }); }
  k.box(134.7, 0, 22.95, 0.34, 1.12, 0.34, 0xa8862c, 'grunge'); k.box(134.7, 1.12, 22.95, 0.38, 0.05, 0.38, DARK); for (let i = 0; i < 3; i++) k.box(134.7, 0.95, 22.55 - i * 0.45, 0.07, 0.1, 0.45, i % 2 ? 0x8a2f24 : 0xb9b39c, 'grunge');
  for (let i = 0; i < 5; i++) { const q = local(k, 133.4, 20.6, 0.5); q.box(-0.9 + i * 0.45, 0.02, 0, 0.45, 0.1, 0.07, i % 2 ? 0xb9b39c : 0x8a2f24, 'grunge'); } L.solid(134.5, 134.9, 1.12, 21.4, 23.15);

  // The gun position. A log book on two ammunition cases, a lantern still burning.
  sandbags(L, 133.8, 23.6, 3.8, true, 4); sandbags(L, 135.75, 25.4, 3.4, false, 4); sandbags(L, 135.1, 27.05, 1.4, true, 3);
  for (const s of [-1, 1]) { k.soft(135.75, 0.9, 25.1 + s * 1.05, 0.4, 0.2, 0.6, 0x7a7352, 'fabric', 0.08); }
  { const g = local(k, 135.8, 25.1, 0); for (const v of [-0.17, 0.17]) g.box(0.22, 0.9, v, 0.05, 0.2, 0.04, DARK, 'flat', v * 2); g.box(-0.24, 0.9, 0, 0.05, 0.16, 0.05, DARK); g.box(-0.08, 1.04, 0, 0.5, 0.11, 0.08, 0x15181a); g.box(-0.02, 1.15, 0, 0.3, 0.03, 0.06, 0x202326); g.box(0.3, 1.07, 0, 0.3, 0.07, 0.07, 0x202326); g.box(0.68, 1.09, 0, 0.6, 0.032, 0.032, 0x15181a); g.box(-0.44, 1.01, 0, 0.24, 0.13, 0.05, 0x15181a); g.box(-0.05, 0.92, 0.2, 0.24, 0.16, 0.14, OLIVE, 'grunge'); g.box(-0.05, 1.08, 0.12, 0.09, 0.025, 0.14, 0x8a6f3a); }
  for (const x of [133.75, 134.85]) crate(k, x, 25.2, 0.5, 0.7, 0.78, 0, x > 134 ? OLIVE : KHAKI); k.box(134.3, 0.78, 25.2, 1.9, 0.04, 0.86, 0x6b5a40, 'planks'); L.solid(133.35, 135.25, 0.82, 24.77, 25.63); L.shade.under(134.3, 25.2, 1.9, 0.9, 0.3, 0.4);
  k.rings(133.62, 0.82, 25.4, [[0, 0.16, 0.16], [0.04, 0.16, 0.16], [0.05, 0.12, 0.12]], 0x3d4a3a, 'grunge', 0.5); k.box(133.62, 0.87, 25.4, 0.1, 0.13, 0.1, light(0xffc878, 1.9), 'glow'); k.rings(133.62, 1, 25.4, [[0, 0.16, 0.16], [0.05, 0.08, 0.08], [0.09, 0.03, 0.03]], 0x3d4a3a, 'grunge', 0.5);
  L.city.lights.push({ x: 133.62, y: 1.35, z: 25.4, color: 0xffb866, reach: 9, level: 9 });
  k.box(133.75, 0.82, 24.98, 0.34, 0.14, 0.22, 0x39402c, 'grunge'); k.box(133.62, 0.96, 24.92, 0.02, 0.5, 0.02, 0x17181a); cyl(k, 134.55, 0.82, 25.45, 0.04, 0.04, 0.09, 0x6d7a5a, 'flat', 8); helmet(k, 135, 25.42, 0.82);
  crate(k, 135.02, 24.12, 0.9, 0.5, 0.42); crate(k, 135.08, 24.12, 0.8, 0.45, 0.36, 0.42, KHAKI); L.solid(134.55, 135.5, 0.78, 23.86, 24.38);
  brass(k, 133.9, 24.3, 1.2, 0.6, 12); brass(k, 136.8, 25.2, 1, 2.4, 6); brass(k, 134.6, 26.3, 2, 0.8, 6);

  // The truck they would have left in, and what was stacked at its tail.
  truck(L, 128.6, 22.5, false, true); k.box(128.6, 0.86, 18.98, 2.1, 0.06, 0.42, dim(OLIVE, 0.8), 'grunge', { rx: 0.5 });

  // The search tent: one way in from the rails, a table, and nobody to look in the bags.
  tent(L, 131, 16.7, 5, 4, 0x6f7258); L.city.roofs.push([128.4, 133.6, 14.7, 18.7]);
  k.curtain(133.45, 0.05, 15.95, 2.3, 2.05, 0x5f634c, 7, { ry: Math.PI / 2 }); k.curtain(131, 0.05, 18.62, 4.8, 2.05, 0x5f634c, 13); L.solid(133.38, 133.52, 2.1, 14.8, 17.1); L.solid(128.6, 133.4, 2.1, 18.55, 18.69);
  sign(L, 'HAVE YOUR BAGS OPEN', '+x', 133.72, 2.2, 16.7, 3, 0.4, 0.4);
  table(L, 131.2, 16.9, 2.6, 0.75, 0.76); luggage(k, 130.5, 16.9, 1.57, 1, true, 0.76); k.box(131.45, 0.76, 16.9, 0.62, 0.12, 0.44, 0x3b4a52, 'fabric'); k.box(131.45, 0.8, 16.64, 0.62, 0.42, 0.06, 0x33404a, 'fabric', { rx: -0.2 }); cloth(k, 131.4, 0.84, 16.98, 0.5, 0.09, 0.36, 0x8a5848); cloth(k, 131.95, 0.6, 17.06, 0.4, 0.18, 0.5, 0x6f8066); k.box(132.3, 0.76, 16.8, 0.24, 0.05, 0.3, 0xc4b797);
  for (const [x, z, s] of [[127.5, 17.5, 3], [127.55, 17.05, 4]]) luggage(k, x, z, 1.6, s); crate(k, 127.55, 16.2, 0.66, 1.05, 0.5); crate(k, 127.55, 15, 0.66, 1.05, 0.5, 0, KHAKI); crate(k, 127.55, 15.05, 0.6, 0.95, 0.42, 0.5); L.solid(127.05, 127.9, 0.7, 14.45, 17.75);

  // Rails for the queue. They all went back at once, and left what they carried.
  for (const x of [135.2, 137.45]) { rail(L, x, 17.05); rail(L, x, 18.95); } rail(L, 135.2, 15.95); rail(L, 137.5, 15.7, true, 0.35);
  for (const [x, z, r, s, d] of [[134.5, 18.6, 0.1, 0, 0], [136.1, 18.62, -0.1, 3, 0], [137.3, 18.5, 0.9, 5, 1], [136.6, 17.36, 0.05, 2, 0], [134.6, 16.65, 0, 4, 0], [135.5, 16.6, 0.2, 1, 0], [136.7, 16.5, 1.3, 8, 1]]) luggage(k, x, z, r, s, !!d);
  duffel(k, 135.3, 18.62, 0.1, 0x4a4438); duffel(k, 137.9, 17.4, 0.5, 0x5d4a44); cloth(k, 137, 0.01, 18, 0.7, 0.05, 0.5, 0x7a4a3c); L.solid(134.25, 136.4, 0.6, 18.4, 18.9); L.solid(134.3, 135.8, 0.6, 16.45, 16.95);
  generator(L, 134.5, 14.2); jerrycan(k, 133.3, 14, 0.2); jerrycan(k, 133.35, 14.35, -0.2); flood(L, 136.2, 14.4, 1.2, false, 3.4); cable(k, [135.4, 14.45], [136.2, 14.45]);

  // Their own dead, side by side behind the position, each with his helmet.
  for (let i = 0; i < 4; i++) { const x = 128 + i * 1; laid(k, x, 27.35, -Math.PI / 2, i % 2 ? OLIVE : 0x51573d); L.shade.under(x, 27.35, 0.6, 1.8, 0.3, 0.5); helmet(k, x, 26.1); } k.box(132.1, 0, 28.2, 0.5, 0.3, 0.36, KHAKI, 'grunge'); k.folded(132.1, 0.3, 28.2, 0.46, 0.34, [OLIVE, 0x51573d, OLIVE], 3);
  // How it ended: from the barrier back to the gun.
  for (const [x, z, a, b] of [[137, 24.6, 0.5, 0.9], [134.9, 26.35, 0.6, 0.4], [130.6, 26.1, 0.45, 0.3], [139.6, 23.6, 0.9, 0.6]]) puddle(k, x, z, a, b, BLOOD, 0.018);
  for (let i = 0; i < 5; i++) puddle(k, 134 - i * 0.62, 26.5 - (i % 2) * 0.12, 0.2, 0.07, BLOOD, 0.014);
}
