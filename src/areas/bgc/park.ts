import type { Level } from '../../level';
import { mat } from '../../materials';
import { CITY_AT } from '../spots';
import { patch } from '../harbour-parts';
import { lampPost, truck, wreck, type Blaze } from '../city-parts';
import * as THREE from 'three';
import { type Pickup, type Spawns } from './common';

export const ZOMBIES: Spawns = {
  drop: [['walker', 184, 22], ['walker', 184, 52], ['runner', 172, 22], ['brute', 185, 66]],
  card: [['runner', 166, 24], ['walker', 150.6, 22]],
};
export const PICKUPS: Pickup[] = [
];

/** The landing park, 11th Avenue, and 28th and 26th Street as far as they run beside the park. x 146.5 to 190. */
export function buildPark(L: Level, fires: Blaze[]) {
  const k = L.kit;
  // The park: grass, a ring path, and the letters nobody painted straight.
  L.box(147.5, 178.5, -0.02, 0.012, -26.5, 14.5, mat(0x3f4a2e, 'grass'), false);
  const ring = (r0: number, r1: number, c: number, y: number) => k.add(new THREE.RingGeometry(r0, r1, 40), 163, y, -6, c, 'grunge', { rx: -Math.PI / 2 });
  ring(12, 14.2, 0x77746a, 0.02); ring(7.6, 8.1, 0xb9b39c, 0.022);
  for (const s of [-1.5, 1.5]) patch(k, 163 + s - 0.25, 163 + s + 0.25, -8.4, -3.6, 0xb9b39c, 0.022); patch(k, 161.5, 164.5, -6.25, -5.75, 0xb9b39c, 0.022);
  patch(k, 147.5, 151, -7.4, -4.6, 0x77746a, 0.02); patch(k, 161.6, 164.4, 8, 14.5, 0x77746a, 0.02);
  // Hedge round it, open in the middle of the west and south sides.
  const hedge = (x0: number, x1: number, z0: number, z1: number) => { L.box(x0, x1, 0, 0.85, z0, z1, mat(0x2f3a24, 'grass')); L.box(x0 - 0.08, x1 + 0.08, 0.3, 1, z0 - 0.08, z1 + 0.08, mat(0x547c56, 'canopy'), false); };
  hedge(147, 147.8, -27, -9); hedge(147, 147.8, -3, 15); hedge(178.2, 179, -27, 15); hedge(147.8, 178.2, -27, -26.2); hedge(147.8, 159, 14.2, 15); hedge(167, 178.2, 14.2, 15);
  for (const [x, z] of [[150.4, -23.4], [163, -23.6], [175.6, -23.4], [175.6, -6], [175.6, 11], [150.4, 11], [154.6, -23.6], [171.4, -23.6]]) L.tree(x, z, 3.6);
  L.bench(157, 10.4, -1); L.bench(169, 10.4, -1); L.bench(158, -20.2, 1); L.bench(168, -20.2, 1);
  for (const [x, z, X, c, kind] of [[155, 18.6, true, 0x3b3f4a, 'sedan'], [170.6, 23.4, true, 0x8a8478, 'wagon'], [182.6, 38, false, 0xd9981c, 'taxi'], [187.4, -14, false, 0x2f4a3a, 'sedan']] as const) L.car(x, z, X, c, kind, (x + z) % 2 > 1, (kind as string) === 'taxi');
  for (const [x, z, X, on, van] of [[187.4, 30, false, true, false]] as const) wreck(L, fires, x, z, X, on, van);
  truck(L, 183, 9, false, true);
  for (const [a, b] of Object.values(CITY_AT.avenues)) for (const z of [-20, -4, 10, 34, 58]) for (const [x, y, dx] of [[a - 0.9, z + (a === 88 && z > 30 ? 2 : 0), 1.7], [b + 0.9, z + 6 > 60 ? 62 : z + 6 === 40 ? 36 : z + 6 === 16 ? 14 : z + 6, -1.7]]) if (x > 0 && x < 190 && x > 146.5) lampPost(L, x, y, dx, 0);
}
