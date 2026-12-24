import type { Level } from '../../level';
import { mat } from '../../materials';
import { CITY_AT } from '../spots';
import { local } from '../harbour-parts';
import { GLASS, KHAKI, OLIVE, ablaze, barriers, covered, lampPost, sandbags, sign, tent, truck, wreck, type Blaze } from '../city-parts';
import { cyl, rect, signals, walls } from '../build';
import { fronts, type Pickup, type Spawns } from './common';

export const ZOMBIES: Spawns = {
  drop: [['walker', 140, 34], ['walker', 138.6, 48]],
  card: [['walker', 139, 28]],
  ward: [['walker', 130, 38], ['walker', 121, 55.6], ['walker', 112, 38.6], ['walker', 106, 54], ['walker', 126, 47], ['runner', 116, 47], ['walker', 104, 38]],
};
export const PICKUPS: Pickup[] = [
  ['rounds', 130.6, 24.4, 0.75],
  ['ammo', 131, 17.7, 0.5],
  ['bandage', 111, 38.2, 1.05],
  ['bandage', 121, 38.2, 1.05],
  ['grenade', 130.8, 57.6, 0.5],
  ['rounds', 103.4, 57.2, 0.5],
];

/** The army checkpoint, 9th Avenue south of it, and the field clinic. x 98 to 147.5, z 13 to 78. */
export function buildClinic(L: Level, fires: Blaze[]) {
  const k = L.kit;
  for (const x of [111, 121]) for (const z of [40, 54]) L.city.lights.push({ x, y: 2.5, z, color: 0xdfe8d0, reach: 13, level: 13, power: true });
  barriers(L, 127.6, 128.4, 16, 26); truck(L, 125.2, 0, false); sandbags(L, 130.6, 18.4, 3.6, false); sandbags(L, 132.4, 16.6, 3.2, true); sandbags(L, 130.6, 24.2, 2.6, false);
  k.box(134.4, 0, 25.2, 2, 0.8, 0.9, 0x5c5a45, 'planks'); L.solid(133.4, 135.4, 0.8, 24.75, 25.65); covered(L, 134.2, 22.6, 0.1, OLIVE); covered(L, 132.4, 20.6, 1.5, OLIVE);
  sign(L, 'ARMY CHECKPOINT  ·  STOP', '+x', 128.5, 2.1, 21, 5, 0.6, 0.6); for (const z of [18.6, 23.4]) k.box(128.3, 0, z, 0.1, 2.4, 0.1, 0x4b5154);
  truck(L, 140.8, 60.2, false);
  L.solid(100, 133.5, 24, 60.5, 66); L.solid(100, 133.5, 14, 28.6, 33.6);
  const ward = fronts(L, { x0: 100, x1: 133.5, z0: 60.5, z1: 66, h: 26, kind: 'flats', shape: 'rect', seed: 3, water: 1 }); fronts(L, { x0: 100, x1: 133.5, z0: 28.6, z1: 33.6, h: 15, kind: 'block', seed: 1, water: 1 });
  // End walls, with the way in from 9th Avenue and the roller gate onto 7th.
  L.wall('z', 134, 33.6, 60.5, [[47, 6]], mat(0xb3a995, 'ashlar'), 3.6); L.wall('z', 100, 33.6, 60.5, [[47, 6.2]], mat(0xb3a995, 'ashlar'), 4.4);
  k.box(100, 3.55, 47, 0.7, 0.75, 6.6, 0x4c5250, 'grunge'); k.box(100, 3.55, 43.6, 0.5, 0.75, 0.5, 0x4c5250, 'grunge'); for (const z of [43.8, 50.2]) k.box(100, 0, z, 0.36, 3.6, 0.2, 0x5f6664, 'grunge');
  sign(L, 'FIELD CLINIC', '+x', 134.3, 2.9, 47, 5, 0.8, 0.7);
  // Three tents on the centre line of each half, cots under them in rows.
  for (const [x, z] of [[111, 39], [121, 39], [111, 55.4], [121, 55.4]]) {
    tent(L, x, z, 8, 5.2, 0xb9b39c);
    for (const u of [-2.6, 0, 2.6]) { const s = z < 47 ? -1 : 1; k.box(x + u, 0.38, z + s * 0.9, 0.85, 0.08, 2, 0x6d745c, 'fabric'); for (const a of [-0.35, 0.35]) for (const b of [-0.85, 0.85]) k.box(x + u + a, 0, z + s * 0.9 + b, 0.05, 0.4, 0.05, 0x8a8a80); k.soft(x + u, 0.46, z + s * 1.65, 0.6, 0.12, 0.32, 0xc4b797, 'fabric', 0.04); L.solid(x + u - 0.42, x + u + 0.42, 0.55, z + s * 0.9 - 1, z + s * 0.9 + 1); }
    if (z < 47) { k.box(x, 0, 37.2, 0, 0, 0, 0); }
  }
  for (const x of [111, 121]) { k.box(x, 0.8, 38.2, 1.4, 0.06, 0.6, 0x8a8f8c); for (const u of [-0.6, 0.6]) k.box(x + u, 0, 38.2, 0.06, 0.8, 0.5, 0x8a8f8c); }
  // Those they could not help, in two straight lines by the east wall. They were laid out with care.
  for (let i = 0; i < 6; i++) { covered(L, 129.4, 36.2 + i * 1.05, 0, i % 2 ? 0x8f8d84 : 0x7d7f78); covered(L, 129.4, 52.4 + i * 1.05, 0, 0x34373a); }
  // The ambulance, backed up to the tents.
  { const q = local(k, 104.6, 38.4, Math.PI / 2); q.box(0, 0.4, 0, 5.4, 0.5, 2.1, 0xb8b4a6, 'grunge'); q.box(-0.8, 0.9, 0, 3.8, 1.7, 2.1, 0xc4c0b0, 'grunge'); q.box(1.9, 0.9, 0, 1.5, 0.95, 2, 0xc4c0b0, 'grunge'); q.box(2, 1.2, 0, 1.2, 0.62, 2.06, GLASS); q.box(-0.8, 1.3, 0, 3.82, 0.3, 2.14, 0x9a2f22, 'grunge'); q.box(1.5, 2.6, 0, 0.3, 0.2, 1.5, 0x9a2f22); for (const u of [-1.7, 1.8]) for (const v of [-0.95, 0.95]) q.box(u, 0, v, 0.75, 0.75, 0.26, 0x151618); L.solid(103.5, 105.7, 2.6, 35.7, 41.1); }
  for (const z of [36, 58.6]) for (let i = 0; i < 3; i++) { k.box(125.4 + i * 0.9, 0, z, 0.8, 0.6, 0.7, KHAKI, 'grunge'); if (i < 2) k.box(125.8 + i * 0.9, 0.6, z, 0.8, 0.55, 0.7, OLIVE, 'grunge'); } L.solid(125, 127.6, 1.15, 35.6, 36.4); L.solid(125, 127.6, 1.15, 58.2, 59);
  ablaze(L, fires, ward, '-z', 11, 2);
  for (const [x, z, X, c, kind] of [[138.4, 36, false, 0x6b2a26, 'sedan'], [143.6, 66, false, 0xd9981c, 'taxi']] as const) L.car(x, z, X, c, kind, (x + z) % 2 > 1, (kind as string) === 'taxi');
  for (const [x, z, X, on, van] of [[143.6, 26, false, true, false]] as const) wreck(L, fires, x, z, X, on, van);
  for (const [a, b] of Object.values(CITY_AT.avenues)) for (const z of [-20, -4, 10, 34, 58]) for (const [x, y, dx] of [[a - 0.9, z + (a === 88 && z > 30 ? 2 : 0), 1.7], [b + 0.9, z + 6 > 60 ? 62 : z + 6 === 40 ? 36 : z + 6 === 16 ? 14 : z + 6, -1.7]]) if (x > 0 && x < 190 && x > 134 && x < 146.5 && y > 13) lampPost(L, x, y, dx, 0);
  for (const [t, x, z] of [['9TH AVENUE', 135, 27.4]] as const) { cyl(k, x, 0, z, 0.07, 0.05, 3, 0x4b5154, 'flat', 7); sign(L, t, '+x', x + 0.06, 2.75, z, 2.2, 0.36, 0.55); sign(L, t, '-x', x - 0.06, 2.75, z, 2.2, 0.36, 0.55); }
  signals(k, 135.4, 15.4, 5.2, 0); signals(k, 146.6, 26.8, -5.2, 0);
}
