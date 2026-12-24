import type { Level } from '../../level';
import { mat } from '../../materials';
import { CITY_AT } from '../spots';
import { local, patch } from '../harbour-parts';
import { GLASS, lampPost, sign, wreck, type Blaze } from '../city-parts';
import { cyl, signals } from '../build';
import { type Pickup, type Spawns } from './common';

export const ZOMBIES: Spawns = {
  drop: [['walker', 142.4, 8], ['walker', 141, -20]],
  breaker: [['walker', 124, -33], ['walker', 112, -31], ['walker', 121, -20], ['walker', 112.6, -22.4], ['listener', 126.4, -18], ['walker', 140, -33]],
  valve: [['walker', 92, 30], ['walker', 90.4, 58], ['walker', 95.4, 4], ['walker', 92, -26], ['dog', 93, -30], ['dog', 91, -32], ['walker', 95, 72]],
};
export const PICKUPS: Pickup[] = [
  ['rounds', 128.6, -15.4, 0.5],
  ['bandage', 104.6, -23, 0.5],
  ['ammo', 92, 63.6, 0.5],
  ['rounds', 90.6, -20, 0.5],
];

/** 9th Avenue north of the checkpoint, 26th Street with the substation, and all of 7th Avenue with the fire engine. x 86 to 147.5. */
export function buildNorth(L: Level, fires: Blaze[]) {
  const k = L.kit;
  const fence = (x0: number, x1: number, z0: number, z1: number) => { const X = x1 - x0 > z1 - z0, n = Math.round((X ? x1 - x0 : z1 - z0) / 0.55); for (let i = 0; i <= n; i++) { const t = i / n; k.box(x0 + (X ? t * (x1 - x0) : 0.1), 0, z0 + (X ? 0.1 : t * (z1 - z0)), 0.07, 2.4, 0.07, 0x54595a); } for (const y of [0.3, 2.2]) k.box((x0 + x1) / 2, y, (z0 + z1) / 2, X ? x1 - x0 : 0.1, 0.1, X ? 0.1 : z1 - z0, 0x5f6466); L.solid(x0, x1, 2.4, z0, z1); };
  patch(k, 100, 134, -27, -10, 0x57564f, 0.01);
  fence(100, 118, -27.2, -27); fence(122, 134, -27.2, -27); fence(100, 100.2, -27, -9); fence(133.8, 134, -27, -9); fence(100.2, 103.5, -9.2, -9); fence(124.5, 133.8, -9.2, -9);
  // Two transformers in line, busbars above, and the switch room against the tower.
  for (const x of [109, 129]) { k.box(x, 0, -19, 3.4, 0.3, 2.4, 0x6e6b60, 'grunge'); k.box(x, 0.3, -19, 2.8, 2, 1.8, 0x5c665c, 'grunge'); for (let i = 0; i < 7; i++) for (const s of [-1, 1]) k.box(x - 1.2 + i * 0.4, 0.5, -19 + s * 1.05, 0.1, 1.5, 0.3, 0x4a534a); for (const u of [-0.8, 0, 0.8]) k.rings(x + u, 2.3, -19, [[0, 0.26, 0.26], [0.2, 0.34, 0.34], [0.35, 0.2, 0.2], [0.5, 0.3, 0.3], [0.8, 0.12, 0.12]], 0x7a4a34, 'flat', 0.5); L.solid(x - 1.7, x + 1.7, 2.3, -20.2, -17.8); }
  for (const z of [-19.8, -19, -18.2]) k.box(119, 4.4, z, 26, 0.07, 0.07, 0x2b2f31); for (const x of [105.5, 132.5]) { k.box(x, 0, -19, 0.2, 4.4, 0.2, 0x5b6062); k.box(x, 4.3, -19, 0.2, 0.2, 2.4, 0x5b6062); L.solid(x - 0.1, x + 0.1, 4, -19.1, -18.9); }
  L.box(104, 124, 0, 3.1, -11.4, -8.5, mat(0xb3a995, 'ashlar')); k.box(114, 3.1, -10, 20.5, 0.25, 3.4, 0x4a473f, 'grunge');
  for (const x of [112.4, 116, 120]) { k.box(x, 0, -11.45, 1.2, 2.2, 0.08, 0x4c554f, 'grunge'); k.box(x, 0.5, -11.5, 0.8, 0.7, 0.04, 0x39403b); }
  // The breaker: a tall cabinet with its door hanging open and the big handle.
  const [x] = CITY_AT.breaker; k.box(x, 0, -11.75, 1.7, 2.3, 0.7, 0x566058, 'grunge'); k.box(x, 0.35, -12.12, 1.4, 1.7, 0.05, 0x23282a); k.box(x + 1.15, 0.2, -12.3, 0.08, 2, 0.8, 0x566058, 'grunge', { ry: 0.5 }); for (const u of [-0.45, 0.05]) for (const y of [0.6, 1.1]) k.box(x + u, y, -12.17, 0.32, 0.34, 0.06, 0x3b4246); k.box(x + 0.45, 0.85, -12.25, 0.09, 0.8, 0.09, 0xb03a1e, 'flat', { rx: 0.4 }); k.box(x + 0.45, 1.62, -12.42, 0.3, 0.1, 0.1, 0xb03a1e);
  L.solid(x - 0.85, x + 0.85, 2.3, -12.15, -11.4);
  sign(L, 'SUBSTATION 26', '-z', 126.6, 1.7, -27.26, 4.6, 0.6);
  for (const [x, z, X, c, kind] of [[138.4, 1, false, 0x3b4a5c, 'wagon'], [143.6, -22, false, 0x7a7a70, 'sedan'], [90.6, 26, false, 0x54585e, 'pickup'], [95.6, 62, false, 0x6b2a26, 'sedan'], [90.6, 6, false, 0xd9981c, 'taxi']] as const) L.car(x, z, X, c, kind, (x + z) % 2 > 1, (kind as string) === 'taxi');
  for (const [x, z, X, on, van] of [[138.4, -30, false, true, true], [120, -35.6, true, true, false], [95.6, 34, false, true, false], [90.6, -8, false, false, true], [95.6, 16, false, true, false], [90.6, 74, false, false, false]] as const) wreck(L, fires, x, z, X, on, van);
  // The fire engine, its locker open where the hydrant key hangs.
  { const q = local(k, 95.4, -15.6, Math.PI / 2); q.box(0, 0.5, 0, 7.6, 0.5, 2.3, 0x2b2b2a, 'grunge'); q.box(2.9, 1, 0, 1.8, 1.8, 2.4, 0x8a2a1e, 'grunge'); q.box(3.2, 1.8, 0, 1.24, 0.75, 2.44, GLASS); q.box(-0.95, 1, 0, 5.6, 1.7, 2.4, 0x8a2a1e, 'grunge'); q.box(-0.95, 1.6, 0, 5.62, 0.18, 2.44, 0xb9b39c); for (const u of [-2.8, -1.2, 0.5]) q.box(u, 1.1, 0, 1.3, 1.1, 2.46, 0x5b5f60, 'planks'); q.box(-0.8, 2.75, 0.5, 6.4, 0.14, 0.7, 0x8f938e); q.box(-0.8, 2.75, -0.5, 6.4, 0.14, 0.7, 0x8f938e); q.box(2.9, 2.8, 0, 0.35, 0.2, 1.8, 0x31507a); for (const u of [-2.4, 2.6]) for (const v of [-1.05, 1.05]) q.box(u, 0, v, 1, 1, 0.3, 0x151618); L.solid(94.2, 96.6, 2.9, -19.4, -11.8); }
  for (const x of [91, 92.4]) k.rings(x, 0, -11, [[0, 0.55, 0.55], [0.7, 0.05, 0.05]], 0xa8521e, 'flat', 0.4);
  for (const [a, b] of Object.values(CITY_AT.avenues)) for (const z of [-20, -4, 10, 34, 58]) for (const [x, y, dx] of [[a - 0.9, z + (a === 88 && z > 30 ? 2 : 0), 1.7], [b + 0.9, z + 6 > 60 ? 62 : z + 6 === 40 ? 36 : z + 6 === 16 ? 14 : z + 6, -1.7]]) if (x > 0 && x < 190 && (x > 134 && x < 146.5 && y < 13 || x > 86.5 && x < 100)) lampPost(L, x, y, dx, 0);
  for (const [t, x, z] of [['7TH AVENUE', 98.9, 27.4], ['28TH STREET', 87.2, 27.2]] as const) { cyl(k, x, 0, z, 0.07, 0.05, 3, 0x4b5154, 'flat', 7); sign(L, t, '+x', x + 0.06, 2.75, z, 2.2, 0.36, 0.55); sign(L, t, '-x', x - 0.06, 2.75, z, 2.2, 0.36, 0.55); }
  signals(k, 87.4, 15.4, 5.2, 0); signals(k, 98.6, 26.8, -5.2, 0);
}
