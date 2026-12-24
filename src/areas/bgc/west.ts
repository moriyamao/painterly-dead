import type { Level } from '../../level';
import { CITY_AT } from '../spots';
import { patch } from '../harbour-parts';
import { lampPost, shops, sign, wreck, type Blaze } from '../city-parts';
import { band, cap, cyl, rect, signals, walls } from '../build';
import { type Pickup, type Spawns } from './common';

export const ZOMBIES: Spawns = {
  valve: [['walker', 80, 47], ['walker', 74, 51], ['walker', 70, 43], ['runner', 84, 21], ['screamer', 78, 53]],
  court: [['walker', 46, 40], ['walker', 43, 28], ['walker', 47.6, 10], ['brute', 45, 58], ['walker', 34, 21], ['walker', 26, 19], ['runner', 45, -14], ['brute', 22, 23], ['walker', 14, 20], ['walker', 48, 66]],
};
export const PICKUPS: Pickup[] = [
  ['bottle', 82.4, 40, 0.5],
  ['bandage', 60.8, 54.6, 0.5],
  ['ammo', 47, 63, 0.5],
  ['rounds', 42, -8, 0.5],
  ['grenade', 47.8, 24.8, 0.5],
  ['bandage', 30, 24.6, 0.5],
];

/** High Street, 5th Avenue, and the west end of 28th Street up to the gate of Marrow Court. x 0 to 86. */
export function buildWest(L: Level, fires: Blaze[]) {
  const k = L.kit;
  const warm = [0x6d2f2a, 0x2f5a58, 0x7a5a2c, 0x394a63, 0x5d3a52];
  shops(L, '+z', 69, 38, 37, 9.4, 8, warm); shops(L, '-z', 69, 56, 37, 9.4, 8, [...warm].reverse());
  patch(k, 50.4, 87.6, 38.4, 55.6, 0x6d6a62, 0.006, 'tiles'); patch(k, 50.4, 87.6, 46.2, 47.8, 0x4d4b45, 0.01);
  // Planters down the middle, trees in them, a bench to each side.
  for (const x of [66, 74, 82]) {
    k.rings(x, 0, 47, [[0, 3.2, 1.8], [0.5, 3.4, 2]], 0xb3a995, 'ashlar', 0.2); L.shade.under(x, 47, 3.4, 2, 0.7, 0.35); patch(k, x - 1.5, x + 1.5, 46.2, 47.8, 0x2c2a20, 0.52); L.solid(x - 1.7, x + 1.7, 0.5, 46, 48); L.tree(x, 47, 3.4);
    L.bench(x, 44.4, -1); L.bench(x, 49.6, 1);
  }
  for (const x of [70, 78, 86]) { lampPost(L, x, 41, 0, 0.9); lampPost(L, x, 53, 0, -0.9); }
  // The gateway onto 7th Avenue.
  for (const z of [39.4, 54.6]) { k.box(87, 0, z, 1.1, 6, 1.1, 0x55524a, 'stone'); L.solid(86.45, 87.55, 6, z - 0.55, z + 0.55); }
  k.box(87, 6, 47, 0.8, 1.2, 16.4, 0x3b4145, 'grunge'); sign(L, 'HIGH STREET', '+x', 87.46, 6.6, 47, 7, 0.95, 0.75); sign(L, 'HIGH STREET', '-x', 86.54, 6.6, 47, 7, 0.95, 0.75);
  for (const s of [-1, 1]) {
    const z = 21 + s * 2.75, o = rect(0.2, z, 1, 1); walls(k, o, 0, o, 3.4, 0xc9bda6, 'ashlar'); band(k, o, 3.2, 0.4, 0.14, 0xd8cdb4); cap(k, o, 3.6, 0xc9bda6, 'grunge'); k.rings(0.2, 3.6, z, [[0, 0.5, 0.5], [0.15, 0.62, 0.62], [0.5, 0.5, 0.5], [0.66, 0.1, 0.1]], 0xc9bda6, 'grunge', 0.5);
    const w = rect(0.2, 21 + s * 4.1, 0.5, 1.7); walls(k, w, 0, w, 2.45, 0xb3a995, 'ashlar'); band(k, w, 2.35, 0.25, 0.1, 0x9a9486); L.solid(-0.3, 0.7, 3.4, 21 + s * 3.6 - 1.4, 21 + s * 3.6 + 1.4); L.shade.under(0.2, z, 1, 1, 0.6, 0.4);
  }
  k.box(0.2, 3.7, 21, 0.14, 0.12, 5.2, 0x24282a); k.box(0.2, 4.5, 21, 0.14, 0.12, 5.2, 0x24282a); sign(L, 'MARROW COURT', '+x', 0.32, 4.13, 21, 4.6, 0.62, 0.8);
  for (const [x, z, X, c, kind] of [[42.6, 4, false, 0x3b4a5c, 'sedan'], [47.4, 34, false, 0x8a8478, 'wagon'], [24, 18.4, true, 0x6b2a26, 'sedan'], [12, 23.6, true, 0xd9981c, 'taxi']] as const) L.car(x, z, X, c, kind, (x + z) % 2 > 1, (kind as string) === 'taxi');
  for (const [x, z, X, on, van] of [[42.6, 24, false, true, true], [47.4, -20, false, true, false], [42.6, 64, false, true, false], [47.4, 50, false, false, false], [32, 23.6, true, true, false]] as const) wreck(L, fires, x, z, X, on, van);
  for (const [a, b] of Object.values(CITY_AT.avenues)) for (const z of [-20, -4, 10, 34, 58]) for (const [x, y, dx] of [[a - 0.9, z + (a === 88 && z > 30 ? 2 : 0), 1.7], [b + 0.9, z + 6 > 60 ? 62 : z + 6 === 40 ? 36 : z + 6 === 16 ? 14 : z + 6, -1.7]]) if (x > 0 && x < 190 && x < 60) lampPost(L, x, y, dx, 0);
  for (const [t, x, z] of [['5TH AVENUE', 50.9, 27.2], ['28TH STREET', 39.2, 27.2]] as const) { cyl(k, x, 0, z, 0.07, 0.05, 3, 0x4b5154, 'flat', 7); sign(L, t, '+x', x + 0.06, 2.75, z, 2.2, 0.36, 0.55); sign(L, t, '-x', x - 0.06, 2.75, z, 2.2, 0.36, 0.55); }
  signals(k, 50.6, 15.4, -5.2, 0);
}
