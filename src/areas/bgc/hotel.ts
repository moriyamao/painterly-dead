import type { Level } from '../../level';
import { ablaze, burning, hash, wreck, type Blaze } from '../city-parts';
import { band, cap, rect, walls } from '../build';
import { fronts, type Pickup, type Spawns } from './common';

export const ZOMBIES: Spawns = {
  drop: [['walker', 176, 30], ['walker', 150, 31], ['walker', 157.4, 36.4], ['walker', 169.6, 31.6], ['walker', 164, 72]],
  card: [['walker', 158, 30.4], ['walker', 172.6, 36]],
};
export const PICKUPS: Pickup[] = [
  ['bandage', 153.4, 38.4, 0.5],
  ['ammo', 172.4, 38.4, 0.5],
];

/** The hotel: its forecourt off 28th Street and everything on the ground floor. x 147.5 to 179, z 28 to 66. */
export function buildHotel(L: Level, fires: Blaze[]) {
  const k = L.kit;
  // The hotel south of the park: a podium with a deep canopy, and two towers.
  L.solid(149, 177, 9, 40, 66); { const o = rect(163, 53, 28, 26); walls(k, o, 0, o, 9, 0xc9bda6, 'ashlar'); L.shade.round(o, 2, 0.4, 3); const g = rect(163, 53, 26, 26.1); walls(k, g, 0.4, g, 4.2, 0x8fb0c4, 'glass', 3, true, (n) => Math.abs(n[0]) > 0.5); band(k, o, 8.6, 1.2, 0.3, 0xd8cdb4, 'ashlar', 0.6); }
  cap(k, rect(163, 53, 28, 26), 9.02, 0x8d8878); k.box(163, 4.6, 34.6, 26, 0.6, 10.8, 0x5a5548, 'grunge'); k.box(163, 5.2, 34.6, 26.6, 0.25, 11.4, 0x8a8268, 'grunge');
  for (const x of [151.2, 159, 167, 174.8]) { k.box(x, 0, 30.2, 0.9, 4.6, 0.9, 0x7c776a, 'stone'); L.solid(x - 0.45, x + 0.45, 4.6, 29.75, 30.65); }
  // The doorman's desk, a trolley of luggage on each side of it, and cases that nobody came back for.
  k.box(163, 0, 37.7, 1.7, 1, 0.6, 0x5a3b28, 'planks'); k.box(163, 1, 37.7, 1.9, 0.06, 0.76, 0x8a7a5a, 'stone'); L.solid(162.05, 163.95, 1.06, 37.3, 38.1);
  for (const s of [-1, 1]) {
    const x = 163 + s * 5.2; k.box(x, 0.16, 38.9, 1.5, 0.06, 0.75, 0x7a2e2a, 'fabric'); L.solid(x - 0.78, x + 0.78, 1.2, 38.5, 39.3);
    for (const u of [-0.68, 0.68]) k.box(x + u, 0.05, 38.9, 0.05, 1.75, 0.05, 0xa88b4a); k.box(x, 1.78, 38.9, 1.42, 0.05, 0.05, 0xa88b4a);
    k.box(x - 0.3, 0.22, 38.9, 0.55, 0.42, 0.5, 0x2f3b46, 'fabric'); k.box(x + 0.32, 0.22, 38.9, 0.5, 0.6, 0.46, 0x5b4632, 'fabric'); k.box(x - 0.28, 0.64, 38.9, 0.46, 0.3, 0.42, 0x6b2f2c, 'fabric');
    for (let i = 0; i < 3; i++) { const cx = 163 + s * (8.2 + i * 0.75), h = 0.55 + hash(i, s + 4) * 0.25; k.box(cx, 0.04, 39.45, 0.48, h, 0.28, [0x3b4a3c, 0x58323a, 0x2d3440][(i + s + 1) % 3], 'fabric'); k.box(cx, 0.04 + h, 39.45, 0.22, 0.05, 0.04, 0x15171a); }
    L.solid(163 + s * 8.95 - 1.05, 163 + s * 8.95 + 1.05, 0.7, 39.25, 39.65);
  }
  const hotel = [fronts(L, { x0: 150.5, x1: 161, z0: 45, z1: 63, h: 118, kind: 'deco', seed: 10, base: 9 }), fronts(L, { x0: 165, x1: 175.5, z0: 45, z1: 63, h: 98, kind: 'office', shape: 'cut', seed: 22, base: 9 })];
  ablaze(L, fires, hotel[0], '-z', 46, 3); ablaze(L, fires, hotel[0], '-x', 40, 2); ablaze(L, fires, hotel[1], '-z', 26, 2); burning(L, fires, '-z', 163, 39.8, 5.4, 6, 1, true);
  for (const [x, z, X, c, kind] of [[156, 33.6, true, 0x3b3f4a, 'sedan'], [170, 33.6, true, 0x7a7a70, 'sedan']] as const) L.car(x, z, X, c, kind, (x + z) % 2 > 1, (kind as string) === 'taxi');
  for (const [x, z, X, on, van] of [[148.4, 73, true, true, false], [172, 70.6, true, false, false]] as const) wreck(L, fires, x, z, X, on, van);
}
