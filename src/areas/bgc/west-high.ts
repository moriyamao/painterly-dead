import * as THREE from 'three';
import type { Level } from '../../level';
import { covered, hash, lampPost, shops, sign } from '../city-parts';

import { YAW, dim, local, patch, puddle, type Face } from '../harbour-parts';
import { IRON, bin, board, bollards, bulbs, burntStall, chair, drain, fountain, lantern, paperBag, parasol, plan, planter, rack, rucksack, holdall, seat, shards, shoe, stall, stroller, suitcase, table } from './west-parts';

/** Middle of the street, of the two lines of trees, and of the shop bays between the piers. */
const MID = 47, TREES = [42.4, 51.6] as const, BAY = 37 / 7, bay = (i: number) => 69 + (i - 3) * BAY;

/** What stands in a shop window: a lighter back wall, and goods on the sill in front of it. */
function display(L: Level, face: Face, x: number, z: number, kind: 'books' | 'cafe' | 'tailor' | 'bakery' | 'toys' | 'pharmacy' | 'burnt') {
  const q = local(L.kit, x, z, YAW[face]), W = BAY - 1.05, back = { books: 0x4a3c30, cafe: 0x51453a, tailor: 0x5a5450, bakery: 0x5d4c38, toys: 0x3f4a48, pharmacy: 0x59645f, burnt: 0x0b0a09 }[kind];
  if (kind === 'burnt') { q.box(0, 0.36, 0.09, W, 2.45, 0.02, back); for (const u of [-1.1, 0.2, 1.3]) q.box(u, 0.36, 0.11, 0.3, 0.5 + Math.abs(u) * 0.3, 0.02, 0x2a3236, 'flat', 0, u * 0.4); return; }
  for (const s of [-1, 0, 1]) q.box(s * W / 3, 0.36, 0.09, W / 3 - 0.09, 2.4, 0.02, s ? back : dim(back, 0.86), 'grunge');
  const row = (y: number, n: number, w: number, h: number, colors: number[], from = -W / 2 + 0.25, to = W / 2 - 0.25) => { q.box((from + to) / 2, y - 0.03, 0.14, to - from + 0.1, 0.03, 0.12, 0x6b5436, 'planks'); for (let i = 0; i < n; i++) q.box(from + (i + 0.5) * (to - from) / n, y, 0.15, w, h * (0.8 + hash(i, y) * 0.35), 0.08, colors[(i * 3 + (i >> 2)) % colors.length], 'grunge'); };
  if (kind === 'books') for (const y of [0.5, 1.05, 1.6]) row(y, 16, 0.16, 0.32, [0x6d2f2a, 0x394a63, 0x8a7a50, 0x2f5a58, 0x8d8574]);
  if (kind === 'pharmacy') { for (const y of [0.5, 0.95, 1.4]) row(y, 13, 0.17, 0.24, [0x9aa39c, 0x4f7a72, 0xa9a48c, 0x5f7f8a]); q.box(0, 1.95, 0.13, 0.6, 0.18, 0.04, 0x4f8a70); q.box(0, 1.74, 0.13, 0.18, 0.6, 0.04, 0x4f8a70); }
  if (kind === 'bakery') { row(0.6, 7, 0.42, 0.13, [0x9a6f3c, 0x86592c, 0xa8824c]); row(1.05, 9, 0.3, 0.12, [0x86592c, 0xa8824c, 0x9a6f3c]); row(1.5, 5, 0.5, 0.2, [0x9a6f3c, 0x7a5228]); }
  if (kind === 'cafe') { q.box(0, 0.36, 0.14, W - 0.3, 0.75, 0.1, 0x4a3626, 'planks'); q.box(0, 1.11, 0.15, W - 0.2, 0.05, 0.14, 0x8d8574, 'grunge'); q.box(-0.9, 1.16, 0.15, 0.55, 0.42, 0.1, 0x7f8587, 'grunge'); for (let i = 0; i < 6; i++) q.box(0.1 + i * 0.24, 1.16, 0.15, 0.12, 0.16, 0.08, 0xb9b39c); row(1.95, 9, 0.1, 0.24, [0x3f5a4a, 0x6b4a2c, 0x7a7a60], -0.4, 1.8); }
  if (kind === 'tailor') for (const [u, c] of [[-1.35, 0x6d2f2a], [0.05, 0x3a4152], [1.4, 0x7d745c]]) { q.box(u, 0.36, 0.15, 0.36, 0.05, 0.12, IRON); q.box(u, 0.41, 0.15, 0.05, 0.4, 0.05, IRON); q.box(u, 0.8, 0.15, 0.42, 0.62, 0.1, c, 'fabric'); q.box(u, 1.38, 0.15, 0.5, 0.42, 0.12, c, 'fabric'); q.box(u, 1.8, 0.15, 0.09, 0.09, 0.08, 0xb3a68c); q.box(u, 1.88, 0.15, 0.17, 0.24, 0.12, 0xb3a68c, 'flat'); }
  if (kind === 'toys') { for (let i = 0; i < 4; i++) q.box(-1.2, 0.5 + i * 0.36, 0.15, 0.95 - i * 0.22, 0.4, 0.1, i % 2 ? 0x2f4a30 : 0x37553a, 'grunge'); q.box(-1.2, 1.94, 0.15, 0.13, 0.13, 0.06, 0xb08d4a, 'flat', 0, 0.78); for (const [u, w, h, c] of [[-0.3, 0.45, 0.3, 0x6d2f2a], [0.25, 0.36, 0.42, 0x394a63], [0.85, 0.52, 0.26, 0x8d8574], [1.45, 0.4, 0.36, 0x2f5a58]]) { q.box(u, 0.38, 0.15, w, h, 0.12, c, 'grunge'); q.box(u, 0.38, 0.16, 0.05, h + 0.02, 0.13, 0xb9a878); } row(1.3, 5, 0.22, 0.26, [0x7a5a2c, 0x5f7f8a, 0x7a3a30], -0.1, 1.8); }
}
/** Soot over a window that has burnt out: a stain as wide as the window, up to the cornice, with an uneven edge. */
function soot(L: Level, face: Face, x: number, y: number, z: number, w: number, h: number) {
  const n = 5, side = (s: number) => Array.from({ length: n + 1 }, (_, i) => new THREE.Vector2(s * w * (0.5 - 0.02 * i + (i ? hash(i, x + s) * 0.09 - 0.03 : 0)), h * i / n));
  L.kit.add(new THREE.ShapeGeometry(new THREE.Shape([...side(-1).reverse(), ...side(1)])), x, y, z + (face === '+z' ? 0.03 : -0.03), 0x2b231b, 'grunge', { ry: YAW[face] });
}

/** High Street, from the gateway on 7th to the fuel truck: two lines of trees, a wide clear middle that ends in the fire, and a market night that stopped. */
export function buildHigh(L: Level) {
  const k = L.kit, warm = [0x6d2f2a, 0x2f5a58, 0x7a5a2c, 0x394a63, 0x5d3a52];
  shops(L, '+z', 69, 38, 37, 9.4, 8, warm); shops(L, '-z', 69, 56, 37, 9.4, 8, [...warm].reverse());
  // Paving: a pale field, two dark lines under the trees, and a cross line at every pier.
  patch(k, 50.4, 87.6, 38.4, 55.6, 0x6d6a62, 0.006, 'tiles'); for (const z of [43.5, 50.5]) patch(k, 59.6, 87.4, z - 0.16, z + 0.16, 0x4d4b45, 0.0105);
  for (let i = 0; i < 6; i++) { const x = 87.5 - i * BAY; if (x > 60 && x < 87) for (const [a, b] of [[43.66, 50.34], [38.6, 43.34], [50.66, 55.4]]) patch(k, x - 0.13, x + 0.13, a, b, 0x545149, 0.0105); }
  // The gateway onto 7th Avenue, with posts to keep cars out at both ends of the street.
  for (const z of [39.4, 54.6]) { k.box(87, 0, z, 1.1, 6, 1.1, 0x55524a, 'stone'); k.box(87, 0, z, 1.3, 0.5, 1.3, 0x3b3a37, 'grunge'); L.solid(86.35, 87.65, 6, z - 0.65, z + 0.65); L.shade.under(87, z, 1.3, 1.3, 0.6, 0.4); }
  k.box(87, 6, 47, 0.8, 1.2, 16.4, 0x3b4145, 'grunge'); sign(L, 'HIGH STREET', '+x', 87.46, 6.6, 47, 7, 0.95, 0.75); sign(L, 'HIGH STREET', '-x', 86.54, 6.6, 47, 7, 0.95, 0.75);
  bollards(L, 87, 42, 3, false, 1.5); bollards(L, 87, 52, 3, false, 1.5); bollards(L, 51, 47, 9, false, 1.8);

  // ---- the windows ------------------------------------------------------------------------------
  const N = 38, S = 56;
  for (const [i, kind, name] of [[6, 'books', 'BOOKS'], [4, 'cafe', 'CAFE'], [3, 'tailor', 'TAILOR'], [1, 'burnt', ''], [0, 'burnt', '']] as const) { display(L, '+z', bay(i), N, kind); if (name) sign(L, name, '+z', bay(i), 3.33, N + 0.35, 2.4, 0.46, 0.3); }
  for (const [i, kind, name] of [[6, 'bakery', 'BAKERY'], [5, 'toys', 'TOYS'], [3, 'pharmacy', 'PHARMACY'], [2, 'burnt', ''], [0, 'burnt', '']] as const) { display(L, '-z', bay(i), S, kind); if (name) sign(L, name, '-z', bay(i), 3.33, S - 0.35, 2.4, 0.46, 0.3); }
  for (const [i, h] of [[0, 1.43], [1, 1.43], [2, 0.7]]) for (const [f, z, x] of [['+z', N, bay(i)], ['-z', S, bay(i)]] as const) { soot(L, f, x, 6.58, z, BAY - 1.3, h); if (i < 2) { const q = local(k, x, z, YAW[f]); q.box(0, 4.72, 0.1, BAY - 1.6, 1.86, 0.02, 0x0a0908); } }   // the rooms over the shops have burnt out

  // ---- two lines of trees, one at every pier, burnt where they stand near the truck -------------------------
  [82.2, 76.93, 71.64, 66.36].forEach((x, i) => { for (const z of TREES) planter(L, x, z, 2, 1.6, i === 3 ? 2 : i === 2 ? 1 : 0); });
  // Between them, by turns: lamps on the north side and stalls on the south, benches where there is neither.
  for (const i of [5, 3]) { lampPost(L, bay(i), TREES[0], 0, 0.9); } for (const i of [6, 4]) lampPost(L, bay(i) + 1.25, TREES[1] + 0.4, 0, -0.9);
  seat(L, bay(6), TREES[0]); seat(L, bay(4), TREES[0]); seat(L, bay(6) - 0.25, TREES[1], Math.PI); seat(L, bay(4) - 0.25, TREES[1], Math.PI);
  bin(L, bay(6) + 1.3, TREES[0]); bin(L, bay(4) + 1.3, TREES[0]); bin(L, bay(3) - 0.9, TREES[0], false); plan(L, 85.6, 50.1, Math.PI / 2);
  stall(L, bay(5), TREES[1], Math.PI, 0x5e2c28, 'fruit'); stall(L, bay(3), TREES[1], Math.PI, 0x2f5552, 'crafts'); burntStall(L, 64.6, 53.2);
  lantern(L, bay(5) + 1.05, 0.8, TREES[1] - 0.2);
  for (const i of [6, 5, 4, 3]) bulbs(k, bay(i), N + 0.3, S - 0.3, 5.9, 0.9);
  // The last string has come down: it hangs from the north wall and lies across the stones.
  k.box(66.4, 0.3, 38.36, 0.025, 5.6, 0.025, 0x15171a); for (let i = 0; i < 7; i++) { const z = 38.7 + i * 0.42, x = 66.4 + Math.sin(i * 1.3) * 0.25; k.box(x, 0.012, z, 0.03, 0.03, 0.5, 0x15171a, 'flat', { ry: Math.cos(i * 1.3) * 0.6 }); k.box(x + 0.07, 0.02, z, 0.08, 0.08, 0.1, 0x8a8168, 'flat', { ry: i }); }

  // ---- the fountain, in the middle of the middle ---------------------------------------------------------------
  fountain(L, bay(4), MID, 1.7); paperBag(k, 76.5, 47.9, 0.7, 0x8a7a5c); shoe(k, 72.3, 48.6, 0.4); shoe(k, 71.7, 48.2, 1.9);

  // ---- the cafe: a terrace on four tables, left in a hurry ----------------------------------------------------------
  const wood = 0x5a3a2c; table(L, 72.7, 40.1); chair(k, 72.0, 40.1, Math.PI / 2); chair(k, 73.5, 40.35, -1.9); table(L, 74.5, 40.3, true, 0.5); chair(k, 74.3, 41.35, 2.6, 1); chair(k, 73.8, 39.4, 0.2);
  table(L, 76.3, 40.1); chair(k, 76.3, 39.45, 0, 0); chair(k, 77.1, 40.7, 0.9, 2); chair(k, 75.6, 40.95, 0.8, 1); parasol(L, 75.35, 39.7, 0x6d2f2a, false); parasol(L, 71.75, 39.5, 0x6d2f2a, false); board(L, 72.0, 41.3, 0.2);
  for (const [x, z] of [[74.9, 40.9], [75.2, 41.3]]) k.box(x, 0.012, z, 0.12, 0.03, 0.1, 0xb9b39c, 'flat', { ry: x }); puddle(k, 74.9, 41.1, 0.3, 0.2, 0x2a1c12, 0.0185);
  // Other fronts: bicycles at the shuttered shop, bread boxes at the bakery, a smashed window at the tailor's.
  rack(L, bay(5), 39.15, 5, true, [1, 3]); board(L, 83.2, 54.7, Math.PI + 0.1); board(L, 82.6, 39.9, 0.3, true);
  shards(k, bay(3), 38.95, 3.8, 1.3, 18); L.kit.box(bay(3) - 0.2, 0.36, 38.115, 1.9, 1.7, 0.012, 0x07080a); { const q = local(k, bay(3) + 1.2, 39.7, 0.6); q.box(0, 0.02, 0, 1.2, 0.12, 0.42, 0x6d2f2a, 'fabric'); q.box(-0.72, 0.03, 0.02, 0.24, 0.2, 0.18, 0xb3a68c); }
  for (const [x, y, c] of [[85.9, 0, 0x7a6242], [85.35, 0, 0x6b5436], [85.65, 0.3, 0x7a6242]]) k.box(x, y, 55.3, 0.52, 0.3, 0.42, c, 'planks'); L.solid(85.08, 86.18, 0.6, 55.08, 55.52);
  for (const [x, c] of [[70.9, 0x9aa39c], [70.5, 0x5f7f8a], [71.35, 0xa9a48c]]) k.box(x, 0.012, 54.6 + (x % 1) * 0.5, 0.2, 0.12, 0.14, c, 'grunge', { ry: x * 3 }); shards(k, 69.6, 55.1, 2, 0.8, 12);

  // ---- everybody ran east, away from the truck, and this is what they dropped ------------------------------------------
  stroller(L, 80.6, 48.7, 0.3, 0x3b4a5c, true); rucksack(k, 79.4, 49.6, 1.2, 0x5a4a34); paperBag(k, 81.9, 45.3, 0.5, 0x8d8574, true); paperBag(k, 82.4, 45.7, 1.3, 0x6d2f2a); holdall(k, 78.9, 44.3, 0.35, 0x3f4a48); suitcase(L, 70.2, 45.0, 0.8, 0x4a3c50, true); shoe(k, 83.4, 47.6, 0.2); shoe(k, 77.8, 46.1, 2.4); rucksack(k, 68.4, 44.6, 0.2, 0x3a3430); shoe(k, 68.9, 48.9, 0.9, 0x1c1a18);
  covered(L, 69.7, 49.4, 0.35, 0x6f6c62); covered(L, 79.0, 55.0, 0.04);
  // The ground gets blacker towards the truck.
  for (const [x, z, a, b] of [[61.3, 47.6, 2.2, 5.6], [64.4, 50.2, 1.2, 1.5], [64.6, 44.2, 1, 1.1], [66.4, 47.6, 0.8, 0.45]]) puddle(k, x, z, a, b, 0x161514, 0.0185);
  for (let i = 0; i < 22; i++) { const x = 59.6 + hash(i, 2) ** 1.6 * 9, z = 41.5 + hash(i, 4) * 12; k.box(x, 0.02, z, 0.12 + hash(i, 6) * 0.34, 0.05, 0.08 + hash(i, 8) * 0.2, i % 3 ? 0x1a1815 : 0x4a3226, 'grunge', { ry: hash(i, 1) * 3 }); }
  for (const x of [60.4, 68.2, 80.8]) for (const z of [43.5, 50.5]) if (x > 65) drain(k, x, z);
}
