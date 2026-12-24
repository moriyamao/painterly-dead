import type { Level } from '../../level';
import { barriers, covered, hash, lampPost, sandbags, sign, wreck, type Blaze } from '../city-parts';
import { band, cap, coach, cyl, light, rect, signals, walls } from '../build';
import { local, patch, puddle } from '../harbour-parts';
import { type Pickup, type Spawns } from './common';
import { buildHigh } from './west-high';
import { EAST, NORTH, SOUTH, WEST, bin, bollards, broken, car, crate, doors, drain, grated, holdall, lantern, manhole, mark, paperBag, patrol, rack, rucksack, seat, shards, shelter, shoe, skid, stroller, suitcase } from './west-parts';

export const ZOMBIES: Spawns = {
  // The screamer stands in the middle of the street with the fire behind it.
  valve: [['walker', 80, 46.4], ['walker', 72.4, 50], ['walker', 70.4, 44.2], ['runner', 79.6, 54], ['screamer', 65.6, 47]],
  court: [['walker', 45.5, 45], ['walker', 44.8, 33], ['walker', 47.6, 10], ['brute', 46.4, 57], ['brute', 36.4, 20.6], ['runner', 45.6, -14], ['walker', 29.6, 21.6], ['walker', 14, 20], ['walker', 38.4, 51], ['walker', 47.4, 66]],
};
export const PICKUPS: Pickup[] = [
  ['bottle', 72.7, 40.1, 0.88],      // on a table outside the cafe
  ['bandage', 73.6, 51.6, 0.59],     // on the bench by the fountain
  ['rounds', 68.6, 51.4, 0.92],      // on the second stall
  ['bandage', 38.2, 44.4, 0.61],     // on the seat at the bus stop
  ['ammo', 47.4, 76.2, 0.54],        // at the post at the south end of 5th
  ['rounds', 46.6, -34.6, 0.54],     // and at the one at its north end
  ['grenade', 29.2, 18.8, 0.54],     // behind the patrol car
];

/** High Street, 5th Avenue, and the west end of 28th Street up to the gate of Marrow Court. x 0 to 88. */
export function buildWest(L: Level, fires: Blaze[]) { buildHigh(L); fifth(L, fires); last(L); gateposts(L); }

/** 5th Avenue: traffic south on the west half, north on the east half. The jam stands in the south lanes, the north lanes were cleared by the army. */
function fifth(L: Level, fires: Blaze[]) {
  const k = L.kit, near = 41.4, far = 43.9;
  // ---- the crossing with 28th: a van went through the red light ----------------------------------------------
  wreck(L, fires, 47.6, 23.4, true, true, true); car(L, 48.3, 26.8, NORTH - 0.1, 0x54585e, 'sedan'); shards(k, 47.6, 25.2, 3.4, 1.2, 14); skid(k, 39.6, 23.4, 9, EAST); skid(k, 48.3, 31.6, 5.4, NORTH);
  signals(k, 50.6, 15.4, -5.2, 0); signals(k, 39.4, 26.6, 5.2, 0);
  for (const [t, x, z] of [['5TH AVENUE', 50.9, 27.6], ['28TH STREET', 39.2, 27.6]] as const) { cyl(k, x, 0, z, 0.07, 0.05, 3, 0x4b5154, 'flat', 7); sign(L, t, '+x', x + 0.06, 2.75, z, 2.2, 0.36, 0.55); sign(L, t, '-x', x - 0.06, 2.75, z, 2.2, 0.36, 0.55); }
  for (const [x, z] of [[39.6, 13.6], [50.4, 13.6]]) bollards(L, x, z, 2, false, 1.6);
  for (const [x0, x1, z0, z1] of [[40.2, 44.8, 12.7, 13.1], [45.2, 49.8, 28.9, 29.3], [36.7, 37.1, 21.2, 25.8]]) patch(k, x0, x1, z0, z1, 0x9a978a, -0.012);

  // ---- where High Street comes out: the bus that did not leave, and the people who waited for it ---------------------------
  coach(k, near, 35.6, SOUTH, 0x4d6a62, 9.9); L.shade.under(near, 35.6, 2.5, 10, 0.8, 0.25); L.solid(near - 1.25, near + 1.25, 2.9, 30.6, 40.6);
  for (const [z, w] of [[39, 1.1], [35, 1.2]]) { k.box(near - 1.21, 0.4, z, 0.06, 2.05, w, 0x0b0c0d); for (const s of [-1, 1]) k.box(near - 1.3, 0.45, z + s * w / 2, 0.2, 1.95, 0.05, 0x2b3a37); }
  for (const s of [-1, 1]) k.box(near + s * 0.95, 0.95, 30.63, 0.2, 0.14, 0.06, light(0xff8a20, 1.6), 'glow'); L.city.lights.push({ x: near + 0.6, y: 1.2, z: 29.9, color: 0xff8a20, reach: 8, level: 5 });
  shelter(L, 38.6, 44.6, 4);
  // The queue: cases in a line along the kerb, a gap where somebody lies.
  [[47.4, 0x3b4a5c, 0], [48.2, 0x5a3a34, 1], [49.05, 0x54585e, 0], [51.6, 0x4a5240, 0], [53.2, 0x6d5a40, 0]].forEach(([z, c, small], i) => suitcase(L, 39.3, z, NORTH + (hash(i, 3) - 0.5) * 0.5, c, false, !small));
  suitcase(L, 39.1, 52.4, 0.5, 0x6d2f2a, true); rucksack(k, 38.75, 47.7, 1.4, 0x3a4152); holdall(k, 39.2, 50.0, NORTH, 0x4a4438); paperBag(k, 38.7, 48.9, 1.7, 0x8a7a5c); paperBag(k, 38.8, 51.7, 0.4, 0x8d8574, true); stroller(L, 38.5, 54, 0.2, 0x5a3a52); covered(L, 38.35, 50.0, NORTH, 0x6f6c62); shoe(k, 40.7, 49.4, 0.7); shoe(k, 41.6, 48.2, 1.1);
  bin(L, 39.4, 41.9);

  // ---- south: the jam, bumper to bumper to the closed end of the road ------------------------------------------
  for (const [x, z, t, c, kind] of [[near, 57.8, 0, 0x7a7a70, 'wagon'], [near, 62.7, 0.03, 0x3b4a5c, 'sedan'], [near, 67.5, 0, 0xd9981c, 'taxi'], [near - 0.05, 72.3, -0.04, 0x54585e, 'pickup'], [far, 60, -0.1, 0x6b2a26, 'sedan']] as const) car(L, x, z, SOUTH + t, c, kind, kind === 'taxi' ? 'open' : 'shut');
  wreck(L, fires, far, 64.9, false, true, false);
  // The lane the army pushed clear: cars shoved to the east kerb, a van that was unloading, and the post at the end.
  car(L, 49.0, 35, NORTH + 0.12, 0x8a8478, 'wagon'); skid(k, 47.8, 38.6, 3.6, NORTH + 0.5); car(L, 49.05, 61.4, NORTH, 0x6f6c60, 'van');
  for (const [x, z, y, c] of [[49.6, 64.4, 0, 0x7a6242], [49.0, 64.5, 0, 0x6b5436], [49.5, 64.42, 0.4, 0x7a6242]]) k.box(x, y, z, 0.5, 0.4, 0.45, c, 'grunge', { ry: y * 0.4 }); L.solid(48.74, 49.86, 0.7, 64.15, 64.75); k.box(48.2, 0, 65.3, 0.5, 0.36, 0.42, 0x7a6242, 'grunge', { ry: 0.7 });
  barriers(L, 45.4, 47.8, 70.2, 70.9); sandbags(L, 47.6, 74.6, 3.8, true); crate(L, 47.4, 76.2, true, true); crate(L, 48.5, 76.2); crate(L, 48.5, 76.2, true, false, 0.42); lantern(L, 48.6, 0.84, 76.2); covered(L, 46.0, 77.6, 0.05, 0x4f543c);
  // The blank side walls of the shops: poster frames in a row, pipes, and bins underneath.
  for (const [z0, z1] of [[28.6, 38], [56, 65.4]]) { for (let i = 0; i < 4; i++) { const z = z0 + 1.4 + i * 2.2; k.picture('-x', 50.48, 1.75, z, 1.5, 2.1, 0x2c3033, [0x8d8574, 0x4a5a62, 0x6d4a3a, 0x7a7a60][i], [[0.1, 0.9, 0.62, 0.9, 0x2c2f33], [0.1, 0.6, 0.1, 0.5, [0x6d2f2a, 0x9a8f74, 0x2f3a44, 0x394a63][i]]]); } for (const z of [z0 + 0.2, z1 - 0.3]) cyl(k, 50.4, 0, z, 0.07, 0.07, 7.8, 0x4b5154, 'flat', 7); k.box(50.35, 4.6, (z0 + z1) / 2, 0.3, 0.9, 1.4, 0x8b9190, 'grunge'); }

  // ---- north: the queue at the lights ----------------------------------------------------------------------
  for (const [x, z, t, c, kind] of [[near, 10, 0, 0xd9981c, 'taxi'], [near, 5.1, 0, 0x4a5240, 'sedan'], [near, 0.2, 0.03, 0x8a8478, 'pickup'], [far, 9.7, 0, 0x6b2a26, 'sedan'], [far, 4.7, -0.04, 0x54585e, 'wagon'], [far, -9.6, 0.16, 0x3b4a5c, 'sedan']] as const) car(L, x, z, SOUTH + t, c, kind, kind === 'taxi' ? 'open' : 'shut');
  skid(k, 43.4, -14.6, 5, SOUTH + 0.1); wreck(L, fires, 48.4, -20.4, false, true, false);
  // The mall: its doors on the avenue, and what came out of them.
  { const q = local(k, 37.32, -6, Math.PI / 2); doors(q, 4.4, 2.9, 0x8b8878, 2); q.box(0, 3.9, 1.1, 5.4, 0.22, 2.4, 0x2f3436); q.box(0, 3.86, 1.1, 5, 0.03, 2, light(0xffd9a0, 0.4), 'glow'); sign(L, 'MALL', '+x', 39.72, 4.42, -6, 3.2, 0.62, 0.5); L.solid(37.2, 37.5, 3, -8.3, -3.7); shards(k, 38.4, -5.6, 1.6, 2.4, 9); }
  paperBag(k, 38.6, -7.4, 0.3, 0x6d2f2a); paperBag(k, 38.9, -7.9, 1.4, 0x8d8574, true); paperBag(k, 39.5, -4.4, 0.8, 0x3f6b68, true); suitcase(L, 38.0, -8.6, 0.2, 0x4a3c50); shoe(k, 40.4, -5.2, 0.4);
  // Pavements: lamps and trees by turns, benches with their backs to the wall, bins beside them.
  for (const z of [12, 0.6, -12]) { lampPost(L, 39.4, z, 1.7, 0); lampPost(L, 50.7, z, -1.7, 0); } for (const z of [54.9]) lampPost(L, 39.4, z, 1.7, 0); lampPost(L, 39.4, 29.6, 1.7, 0);
  grated(L, 39.3, 6.3); for (const z of [6.3, -5.7]) grated(L, 51.1, z); for (const z of [60.7]) grated(L, 39.3, z);
  for (const z of [2.4, -9.6]) { seat(L, 52.4, z, -Math.PI / 2); bin(L, 52.5, z + 1.4, z > 0); } seat(L, 38, 58, Math.PI / 2); bin(L, 38, 59.4); rack(L, 52.05, -14.6, 5, false, [2]); seat(L, 38, -15, Math.PI / 2); bin(L, 38, -16.4, false);
  // The north end: some tried the fence, and the army held the road behind sandbags.
  sandbags(L, 46.8, -33, 4.4, true); crate(L, 46.6, -34.6, true, true); crate(L, 47.8, -34.6); lantern(L, 47.8, 0.42, -34.6, 0xffc98a); barriers(L, 40.6, 43, -31.2, -30.5);
  for (const x of [41, 42.1, 43.2]) covered(L, x, -37.2, NORTH, x > 42 ? 0x8f8d84 : 0x4f543c); [[45.4, 0x5a3a34], [46.1, 0x54585e], [48.9, 0x3b4a5c]].forEach(([x, c], i) => suitcase(L, x, -38.7, i * 0.3, c)); holdall(k, 47.2, -38.7, 0.1, 0x4a4438); rucksack(k, 48.1, -38.8, 0.3, 0x3a4152);
  // The road itself: broken where the main burst, patched where it was mended before.
  broken(k, 47.6, 49.6, 1.5, 1.1); broken(k, 46.8, -3.6, 1.3, 1.6); puddle(k, 46.4, 52.2, 2.2, 1.3, 0x1c252b, -0.004); for (const [x, z, a, b] of [[47.4, 42.6, 2.2, 3], [42.6, 53.8, 3, 1.6], [47.6, 5, 1.8, 4], [42.4, -21, 2.2, 3.4]]) patch(k, x - a / 2, x + a / 2, z - b / 2, z + b / 2, 0x232528, -0.018);
  for (const [x, z] of [[43.6, 46.6], [46.4, 31.4], [46.3, 13], [43.8, -25]]) manhole(k, x, z); for (const z of [48, 56, -10]) drain(k, 40.5, z); for (const z of [40.2, 8]) drain(k, 49.5, z);
  for (const x of [near, far]) for (const z of [-22, 25.6]) if (z < 0) { mark(k, x, z, 1.8, 0.16, NORTH, 0x9a978a, -0.012); for (const s of [-1, 1]) mark(k, x + s * 0.17, z + 0.75, 0.7, 0.14, NORTH + s * 0.6, 0x9a978a, -0.007); }
}

/** The last of 28th Street. Quiet: a few cars, a family's taxi, and the patrol car that was sent to Marrow Court and stopped here. */
function last(L: Level) {
  const k = L.kit;
  car(L, 19.2, 18.6, WEST + 0.1, 0x8a8478, 'wagon'); patrol(L, 25.2, 18.9, WEST - 0.1); shards(k, 22.2, 18.8, 1.4, 2, 16); skid(k, 32.4, 18.2, 8, WEST - 0.09); L.city.lights.push({ x: 22.4, y: 1, z: 18.2, color: 0xffe2b0, reach: 11, level: 7 });
  crate(L, 29.2, 18.8, false, true); covered(L, 27.4, 21.3, 0.25, 0x4f543c); covered(L, 24.6, 16.7, 0.02, 0x4f543c); puddle(k, 27.2, 21.3, 0.9, 0.6, 0x2c0a07, 0.0125);
  car(L, 35.2, 23.6, EAST, 0x3b4a5c); car(L, 30.2, 23.5, EAST + 0.03, 0x6b2a26);
  // The flats: a taxi at the door with its boot up, the cases on the pavement.
  car(L, 23.6, 24.9, EAST, 0xd9981c, 'taxi', 'open'); suitcase(L, 21.2, 26.6, 0.2, 0x3b4a5c); suitcase(L, 21.9, 26.7, -0.2, 0x5a3a34, false, false); holdall(k, 22.7, 26.6, 0.1, 0x4a5240); rucksack(k, 23.6, 27.6, 0.4, 0x6d2f2a);
  { const q = local(k, 24, 28.62, Math.PI); doors(q, 4.2, 2.9, 0xa88b4a, 1); for (const u of [-2.7, 2.7]) { const [x, z] = q.at(u, 0.55); k.rings(x, 0, z, [[0, 0.44, 0.44], [0.5, 0.6, 0.6]], 0x4b4f50, 'grunge', 0.4); k.soft(x, 0.46, z, 0.62, 0.6, 0.62, 0x35492c, 'grunge', 0.2); L.solid(x - 0.3, x + 0.3, 1, z - 0.3, z + 0.3); } }
  for (const x of [17.2, 22.8]) doors(local(k, x, 13.32, 0), 3.3, 2.9, 0x8b8878, x > 20 ? 0 : 9);
  // Trees and lamps by turns along both kerbs, clear of the canopies.
  for (const x of [12, 28, 36]) grated(L, x, 15.1); for (const x of [16, 32]) grated(L, x, 26.9); for (const x of [14.6, 32]) lampPost(L, x, 15.4, 0, 1.7); for (const x of [11.6, 19, 36.2]) lampPost(L, x, 26.6, 0, -1.7);
  seat(L, 30, 14.2); bin(L, 31.3, 14.2); seat(L, 34, 28.05, Math.PI); bin(L, 35.3, 28.1, false); seat(L, 13.6, 28.05, Math.PI); rack(L, 25.6, 14.3, 4, true, [2]);
  for (const x of [13, 27, 38]) { drain(k, x, 16.45); drain(k, x + 3, 25.55); } manhole(k, 17, 21.8); manhole(k, 33, 19.6); patch(k, 11.4, 14, 22, 24.6, 0x232528, -0.018);
}

/** The gate of Marrow Court. The next place draws the same one, so this does not change. */
function gateposts(L: Level) {
  const k = L.kit;
  for (const s of [-1, 1]) {
    const z = 21 + s * 2.75, o = rect(0.2, z, 1, 1); walls(k, o, 0, o, 3.4, 0xc9bda6, 'ashlar'); band(k, o, 3.2, 0.4, 0.14, 0xd8cdb4); cap(k, o, 3.6, 0xc9bda6, 'grunge'); k.rings(0.2, 3.6, z, [[0, 0.5, 0.5], [0.15, 0.62, 0.62], [0.5, 0.5, 0.5], [0.66, 0.1, 0.1]], 0xc9bda6, 'grunge', 0.5);
    const w = rect(0.2, 21 + s * 4.1, 0.5, 1.7); walls(k, w, 0, w, 2.45, 0xb3a995, 'ashlar'); band(k, w, 2.35, 0.25, 0.1, 0x9a9486); L.solid(-0.3, 0.7, 3.4, 21 + s * 3.6 - 1.4, 21 + s * 3.6 + 1.4); L.shade.under(0.2, z, 1, 1, 0.6, 0.4);
  }
  k.box(0.2, 3.7, 21, 0.14, 0.12, 5.2, 0x24282a); k.box(0.2, 4.5, 21, 0.14, 0.12, 5.2, 0x24282a); sign(L, 'MARROW COURT', '+x', 0.32, 4.13, 21, 4.6, 0.62, 0.8);
}
