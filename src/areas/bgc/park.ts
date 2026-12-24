import * as THREE from 'three';
import type { Level } from '../../level';
import { mat, boxGeo } from '../../materials';
import { CITY_AT } from '../spots';
import { dim, local, pallet, patch, puddle } from '../harbour-parts';
import { barriers, covered, hash, lampPost, sandbags, sign, tent, truck, wreck, type Blaze } from '../city-parts';
import { carBody, coach, cyl, light, signals } from '../build';
import { type Pickup, type Spawns } from './common';
import { DARK, STEEL, STONE, bag, bagBox, bed, bikes, bin, bollard, chair, cone, crate, crowd, lightTower, manhole, parkLamp, post, pram, ringPath, streak, table } from './park-parts';

export const ZOMBIES: Spawns = {
  // One by the empty sheet, one behind the aid post, one in the queue of cars; the big one is far down 11th Avenue. Nobody turns up in plain sight within 26 m.
  drop: [['walker', 154.6, -25.3], ['walker', 176.4, -24.9], ['walker', 150.4, 21.4], ['runner', 178.4, 21.4], ['walker', 184.4, 40], ['brute', 185.2, 55]],
  card: [['runner', 174, 20.9], ['walker', 170.6, 9.3], ['walker', 183.8, 24]],
};
export const PICKUPS: Pickup[] = [
  ['ammo', 149.85, 5.9, 0.72], ['bandage', 172.9, -22.3, 0.87], ['rounds', 183.5, -14.9, 0.77],
];

const PAVE = 0x77746a, EDGE = 0x9a968a, PAINT = 0xb9b39c, ARMY = 0xa8682c;

/** The landing park, 11th Avenue, and 28th and 26th Street as far as they run beside the park. x 146.5 to 190. */
export function buildPark(L: Level, fires: Blaze[]) {
  grounds(L); evacuation(L); aid(L); street28(L); avenue11(L, fires); street26(L);
  for (const [a, b] of Object.values(CITY_AT.avenues)) for (const z of [-20, -4, 10, 34, 58]) for (const [x, y, dx] of [[a - 0.9, z + (a === 88 && z > 30 ? 2 : 0), 1.7], [b + 0.9, z + 6 > 60 ? 62 : z + 6 === 40 ? 36 : z + 6 === 16 ? 14 : z + 6, -1.7]]) if (x > 0 && x < 190 && x > 146.5) lampPost(L, x, y, dx, 0);
}

/** The park as the city made it: a round walk about a lawn, four short paths, beds, benches and a sculpture. */
function grounds(L: Level) {
  const k = L.kit, [cx, cz] = CITY_AT.landing;
  L.box(147.5, 178.5, -0.02, 0.012, -26.5, 13.3, mat(0x3f4a2e, 'grass'), false);
  ringPath(k, cx, cz, 12, 14.2, PAVE, 0.02); ringPath(k, cx, cz, 11.84, 12, EDGE, 0.024, 'grunge'); ringPath(k, cx, cz, 14.2, 14.36, EDGE, 0.024, 'grunge');
  patch(k, 147.9, 149.4, -8.6, -3.4, PAVE, 0.016, 'tiles'); patch(k, 159.4, 166.6, 7.2, 13.3, PAVE, 0.028, 'tiles'); patch(k, 161.2, 164.8, -23.4, -19.8, PAVE, 0.016, 'tiles');
  for (const x of [159.32, 166.68]) patch(k, x - 0.08, x + 0.08, 7.8, 13.3, EDGE, 0.032);
  // Hedge all round, with one opening onto 28th Street and a bay cut out of the corner for the bus stop.
  const hedge = (x0: number, x1: number, z0: number, z1: number) => { L.box(x0, x1, 0, 0.85, z0, z1, mat(0x2f3a24, 'grass')); L.box(x0 - 0.08, x1 + 0.08, 0.3, 1, z0 - 0.08, z1 + 0.08, mat(0x547c56, 'canopy'), false); };
  hedge(147, 147.8, -27, -9); hedge(147, 147.8, -3, 13.6); hedge(147.8, 178.2, -27, -26.2); hedge(178.2, 179, -27, 2.4); hedge(175.2, 178.2, 1.6, 2.4); hedge(174.4, 175.2, 1.6, 13.6); hedge(147.8, 158.4, 12.8, 13.6); hedge(167.6, 174.4, 12.8, 13.6);
  // Stone piers at the opening, with the name of the park.
  for (const x of [158.7, 167.3]) { k.box(x, 0, 13.2, 0.66, 1.75, 0.9, STONE, 'stone'); k.box(x, 1.75, 13.2, 0.82, 0.12, 1.06, EDGE, 'stone'); L.solid(x - 0.33, x + 0.33, 1.87, 12.75, 13.65); L.shade.under(x, 13.2, 0.7, 0.9, 0.5, 0.4); }
  sign(L, '28TH STREET PARK', '+z', 156.2, 1.32, 13.72, 2.6, 0.36, 0.1); for (const x of [155.2, 157.2]) k.box(x, 0, 13.64, 0.06, 1.16, 0.06, DARK);
  westGate(L); sculpture(L, cx, -23.2);
  // Beds under the hedges and either side of the way in.
  bed(L, 153.6, 158.2, 11.9, 12.7, 0x9a5a4c); bed(L, 167.8, 172.4, 11.9, 12.7, 0x9a5a4c); bed(L, 147.9, 148.7, -2.4, 2.4, 0xa8925a); bed(L, 147.9, 148.7, -14.4, -9.4, 0xa8925a); bed(L, 177.3, 178.1, -14.6, -9.2, 0xa8925a); bed(L, 177.3, 178.1, -4.6, 0.2, 0xa8925a);
   for (const [x, z] of [[149.9, 11], [149.9, -18.4], [157.2, -24.2], [168.8, -24.2], [177, -16.4], [172.6, 10.6]]) { L.tree(x, z, 3.6); ringPath(k, x, z, 0.4, 0.95, 0x2c241c, 0.018, 'grunge', 0, 6.284, 16); }
  // Benches look at the lawn, each on its own paving and with its bin.
  for (const [x, z, f] of [[157, 10.4, -1], [169, 10.4, -1], [157.6, -20.6, 1], [168.4, -20.6, 1]] as const) { patch(k, x - 1.2, x + 1.2, Math.min(z - f * 0.5, z + f * 2.2), Math.max(z - f * 0.5, z + f * 2.2), PAVE, 0.016, 'tiles'); L.bench(x, z, f); bin(L, x + (x < cx ? -1.35 : 1.35), z); }
  for (const [x, z] of [[150.4, 1.2], [150.4, -11.6], [156.2, 8.6], [169.8, 8.6], [160, -20.9], [166, -20.9], [176, -11]]) parkLamp(L, x, z);
  // On the bench where somebody waited: a rucksack, a flask, a blanket.
  k.soft(156.35, 0.47, 10.42, 0.34, 0.42, 0.24, 0x3b4a3c, 'fabric', 0.08); cyl(k, 157.62, 0.47, 10.36, 0.04, 0.04, 0.22, 0x8a8f8c, 'flat', 8); k.soft(157.1, 0, 9.85, 0.8, 0.09, 0.5, 0x6d6248, 'fabric', 0.04, { ry: 0.3 });
  // The map of the park, just inside: the round walk, the ways to it, and a dot for where one stands.
  k.picture('-z', 168.2, 1.35, 11.7, 1.3, 0.95, 0x2b3033, 0x8d8a74, [[0.06, 0.94, 0.8, 0.94, 0x33443c], [0.06, 0.62, 0.08, 0.74, 0x55664a], [0.32, 0.37, 0.08, 0.74, PAINT], [0.68, 0.94, 0.62, 0.66, 0x4a4a42], [0.68, 0.9, 0.5, 0.54, 0x4a4a42], [0.68, 0.92, 0.38, 0.42, 0x4a4a42], [0.68, 0.86, 0.26, 0.3, 0x4a4a42]]);
  for (const [a, b, c, d] of [[0.17, 0.215, PAINT, 0.075], [0, 0.17, 0x55664a, 0.078], [0, 0.03, 0x9a3a2a, 0.081]]) k.add(new THREE.RingGeometry(a, b, 20), 168.39, a || b > 0.1 ? 1.33 : 1.07, 11.7 - d, c, 'flat', { ry: Math.PI });
  for (const s of [-0.6, 0.6]) k.box(168.2 + s, 0, 11.73, 0.07, 1.9, 0.07, DARK);
}

/** The old way in from 9th Avenue: stone piers, an iron gate with a chain on it, and the army's fence right behind. */
function westGate(L: Level) {
  const k = L.kit, x = 148, iron = 0x24282a;
  for (const z of [-9.2, -2.8]) { k.box(x, 0, z, 0.8, 2.7, 0.8, STONE, 'stone'); k.box(x, 2.7, z, 1, 0.14, 1, EDGE, 'stone'); k.rings(x, 2.84, z, [[0, 0.3, 0.3], [0.2, 0.52, 0.52], [0.42, 0.4, 0.4], [0.54, 0.1, 0.1]], EDGE, 'stone', 0.5); L.shade.under(x, z, 0.8, 0.8, 0.6, 0.4); }
  for (const s of [-1, 1]) {
    for (const y of [0.12, 0.95, 1.95]) k.box(x, y, -6 + s * 1.4, 0.06, 0.07, 2.74, iron);
    for (let i = 0; i <= 14; i++) { const h = 2.02 + 0.45 * Math.cos((i / 14 - 0) * 1.5); k.box(x, 0.08, -6 + s * (0.06 + i * 0.192), i % 14 ? 0.028 : 0.07, h, i % 14 ? 0.028 : 0.07, iron); k.box(x, 0.08 + h, -6 + s * (0.06 + i * 0.192), 0.05, 0.1, 0.05, 0x8a7440, 'flat', { rx: 0.78 }); }
  }
  for (let i = 0; i < 6; i++) k.box(x + 0.05, 1.02 + (i % 2) * 0.05, -6.16 + i * 0.065, 0.05, 0.09, 0.05, 0x8a8f8c); k.box(x + 0.08, 0.84, -6, 0.06, 0.17, 0.14, 0xa07c34);
  sign(L, 'GATE CLOSED  ·  USE 28TH STREET', '+x', x + 0.12, 1.55, -7.4, 2.1, 0.3, 0.1);
  L.solid(147.6, 148.4, 2.7, -9.6, -2.4);
  // What was left at it by those who came to the wrong side.
  bag(k, 148.9, -3.7, 3, 0.4); bag(k, 149.2, -4.3, 7, 1.2, true); bagBox(L, 148.95, -3.75);
}
/** Five leaves of rusted steel, standing in a turn. The one thing in the park that can be seen from every side. */
function sculpture(L: Level, x: number, z: number) {
  const k = L.kit; cyl(k, x, 0, z, 1.55, 1.55, 0.4, STONE, 'stone', 20, 5, 0.4); cyl(k, x, 0.4, z, 1.42, 1.42, 0.05, EDGE, 'stone', 20, 4, 0.1);
  for (let i = 0; i < 5; i++) { const a = i / 5 * 6.283 + 0.3, h = 3.6 + i * 0.62; k.rings(x + Math.cos(a) * 0.72, 0.42, z + Math.sin(a) * 0.72, [[0, 0.3, 0.12], [h * 0.35, 0.95, 0.1], [h * 0.7, 0.72, 0.08], [h, 0.05, 0.05]], i % 2 ? 0x6e3a26 : 0x7c4229, 'grunge', 0.2, { ry: -a + 0.9, rz: 0.13, rx: 0.1 }); }
  L.solid(x - 1.5, x + 1.5, 4, z - 1.1, z + 1.1); L.solid(x - 1.1, x + 1.1, 4, z - 1.5, z + 1.5); L.shade.under(x, z, 3.1, 3.1, 0.8, 0.4);
}

/** What the army made of it: a landing circle, a lane for the people, a desk for their names and a heap for their bags. */
function evacuation(L: Level) {
  const k = L.kit, [cx, cz] = CITY_AT.landing;
  ringPath(k, cx, cz, 7.6, 8, PAINT, 0.018, 'grunge'); for (const s of [-1.5, 1.5]) patch(k, cx + s - 0.25, cx + s + 0.25, cz - 2.4, cz + 2.4, PAINT, 0.018); patch(k, cx - 1.25, cx + 1.25, cz - 0.25, cz + 0.25, PAINT, 0.018);
  // Ruts of the wheels, and grass burnt by the exhaust.
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) streak(k, cx + 1.2 + i * 0.7, cz + s * 1.15, 1.7, 0.26, 0.05 * i, 0x29251a, 0.024);
  // Landing lights, a dozen of them. Two are dead.
  for (let i = 0; i < 12; i++) { const a = (i + 0.5) / 12 * 6.283, x = cx + Math.cos(a) * 9.3, z = cz + Math.sin(a) * 9.3, on = i !== 4 && i !== 9; k.box(x, 0, z, 0.26, 0.06, 0.26, DARK); cyl(k, x, 0.06, z, 0.09, 0.06, 0.1, on ? light(0xffa040, 2.2) : 0x6b5a40, on ? 'glow' : 'flat', 8); }
  // The lane from the street: two files, the left one clear, the bags of the last people still standing in the other.
  for (const z of [9.7, 11.9]) crowd(L, 160.1, z, false); for (const z of [4.9, 9.7, 11.9]) crowd(L, 163.5, z, false); crowd(L, 166.2, 4.9, false); crowd(L, 166.2, 11.9, false); crowd(L, 167.1, 9.3, false, true);
  for (let i = 0; i < 4; i++) streak(k, 164.85, 12.2 - i * 2.5, 0.9, 0.16, Math.PI / 2, ARMY, 0.036); for (const z of [11.55, 9.05, 6.55]) for (const s of [-1, 1]) streak(k, 164.85 + s * 0.16, z + 0.1, 0.5, 0.14, Math.PI / 2 + s * 0.75, ARMY, 0.04);
  const line: [number, number, number, boolean?][] = [[164.3, 11.9, 0.1], [164.45, 10.5, -0.2], [164.2, 9.3, 0.15], [164.55, 7.9, 0.5, true], [164.35, 5.6, -0.1]];
  line.forEach(([x, z, ry, flat], i) => { bag(k, x, z, i * 5 + 1, ry, flat); bagBox(L, x, z, flat ? 0.27 : 0.7); if (i % 2 === 0) { bag(k, x + 0.55, z + 0.1, i + 2, -ry); bagBox(L, x + 0.55, z + 0.1); } });
  pram(L, 165.35, 6.9, 2.9); k.soft(164.5, 0, 6.6, 0.18, 0.2, 0.14, 0x8a6a48, 'boucle', 0.06, { ry: 0.6 });
  post(L, 'CHILDREN FIRST', '+z', 164.85, 3.6, 1.7, 1.65); for (const [x, z] of [[163.5, 3.5], [166.2, 3.5]]) cone(k, x, z); cone(k, 161.2, 4.4, 0.7); cone(k, 160.1, 8.1);
  // The desk, west of the lane: everybody gave a name here.
  tent(L, 151.4, 5.5, 4.8, 4.4, 0x5d6142); L.city.roofs.push([149, 153.8, 3.3, 7.7]); patch(k, 149.1, 153.7, 3.4, 7.6, 0x34382c, 0.028);
  k.box(149.06, 0.05, 5.5, 0.04, 2.1, 4.2, 0x565a3e, 'fabric'); k.box(151.4, 0.05, 3.36, 4.6, 2.1, 0.04, 0x565a3e, 'fabric'); L.solid(148.98, 149.12, 2.1, 3.3, 7.7); L.solid(149, 153.8, 2.1, 3.3, 3.42);
  table(L, 153.2, 5.6, 0.76, 2.5); chair(L, 152.3, 5, Math.PI / 2); chair(L, 151.9, 6.7, 1.2, true); sign(L, 'NAMES HERE', '+x', 153.62, 0.45, 5.6, 1.5, 0.3, 0.12);
  for (const [z, ry] of [[4.8, 0.1], [5.5, -0.14], [6.3, 0.3]]) { k.box(153.2, 0.75, z, 0.24, 0.02, 0.34, 0x5b4a34, 'planks', { ry }); k.box(153.21, 0.772, z, 0.2, 0.006, 0.28, 0xb8b29c, 'flat', { ry }); } k.box(153.05, 0.75, 6.65, 0.3, 0.13, 0.24, 0x6d5738, 'planks'); for (let i = 0; i < 4; i++) k.box(153.0 + i * 0.05, 0.88, 6.65, 0.02, 0.02, 0.2, 0x8a3a2c); cyl(k, 153.35, 0.75, 5.15, 0.04, 0.04, 0.1, 0xa9a48c, 'flat', 8);
  crate(L, 149.85, 5.9, 0.9, 0.6, 0.62); crate(L, 149.85, 5, 0.9, 0.6, 0.62); crate(L, 149.85, 4.6, 0.8, 0.5, 0.55, 0.6, false); k.folded(149.8, 0, 6.95, 0.6, 0.5, [0x5d6142, 0x6d6248, 0x4d5340], 5); L.solid(149.5, 150.1, 0.45, 6.7, 7.2);
  k.box(151.4, 2.7, 5.5, 0.02, 0.5, 0.02, DARK); cyl(k, 151.4, 2.44, 5.5, 0.09, 0.09, 0.2, light(0xffc070, 2), 'glow', 8); cyl(k, 151.4, 2.64, 5.5, 0.13, 0.05, 0.07, DARK, 'flat', 8); L.city.lights.push({ x: 151.4, y: 2.2, z: 5.5, color: 0xffb060, reach: 10, level: 9 });
  pallet(L, 152.2, 9.3, 'crate');
  // The heap: no bag went on the helicopter.
  post(L, 'LEAVE BAGS HERE', '-x', 169.9, 6.6, 1.8, 1.4);
  for (let i = 0; i < 24; i++) bag(k, 172.05 + (i % 3) * 0.72, 4.5 + Math.floor(i / 3) * 0.55, i, (hash(i, 25) - 0.5) * 0.7, true);
  for (let i = 0; i < 14; i++) bag(k, 172.45 + (i % 2) * 0.72 + hash(i, 27) * 0.1, 4.75 + Math.floor(i / 2) * 0.56, i + 3, (hash(i, 29) - 0.5) * 1.3, true, 0.25);
  for (let i = 0; i < 5; i++) bag(k, 172.9 + hash(i, 31) * 0.3, 5.3 + i * 0.62, i + 5, 1.2 + hash(i, 33), true, 0.5);
  for (const [x, z, ry] of [[171.35, 4.9, 1.2], [171.3, 5.7, 1.8], [171.4, 7.4, 1.4], [171.9, 9.1, 0.3]]) bag(k, x, z, Math.floor(z * 7), ry);
  L.solid(171.6, 173.9, 0.8, 4.2, 8.7); L.solid(171.1, 171.6, 0.7, 4.7, 7.6); bagBox(L, 171.9, 9.1); L.shade.under(172.6, 6.5, 3, 4.8, 0.6, 0.4); bag(k, 170.2, 8, 4, 0.5, true); bag(k, 169.7, 5, 9, -0.3); bagBox(L, 169.7, 5);
  // Two light towers, one on each side of the circle.
  lightTower(L, 150.6, -15.2, [cx, cz]); lightTower(L, 176.4, -0.7, [cx, 2]);
}

/** The bandstand in the north-east corner became an aid post, and what the aid post could not help lies beside it. */
function aid(L: Level) {
  const k = L.kit, x = 173.4, z = -20.8, R = 2.8, t = Math.PI / 8;
  cyl(k, x, 0, z, 3.15, 3.1, 0.07, 0x8d887a, 'stone', 8, 6, 0.1, { ry: t }); L.shade.under(x, z, 6, 6, 0.8, 0.5);
  for (let i = 0; i < 8; i++) { const a = t + i * Math.PI / 4, px = x + Math.sin(a) * R, pz = z + Math.cos(a) * R; cyl(k, px, 0.07, pz, 0.12, 0.1, 0.5, 0x5a5f58, 'grunge', 8); cyl(k, px, 0.57, pz, 0.065, 0.06, 2.15, 0x5a5f58, 'grunge', 8); L.solid(px - 0.12, px + 0.12, 2.7, pz - 0.12, pz + 0.12); const b = i * Math.PI / 4, c = Math.cos(t) * R; k.add(boxGeo(R * 0.8, 0.2, 0.09), x + Math.sin(b) * c, 2.64, z + Math.cos(b) * c, 0x5a5f58, 'grunge', { ry: b }); }
  cyl(k, x, 2.74, z, 3.4, 1.1, 1, 0x3c5a50, 'roofing', 8, 6, 1, { ry: t }); cyl(k, x, 3.74, z, 1.1, 0.08, 0.7, 0x35514a, 'roofing', 8, 3, 1, { ry: t }); cyl(k, x, 4.4, z, 0.06, 0.02, 0.6, DARK, 'flat', 6);
  L.city.roofs.push([x - 2.7, x + 2.7, z - 2.7, z + 2.7]);
  // Railings on the two sides against the hedge.
  for (const [dx, dz] of [[0, -1], [1, 0]]) { const px = x + dx * 2.59, pz = z + dz * 2.59; for (const y of [0.3, 0.9]) k.box(px, y, pz, dx ? 0.05 : 2.1, 0.06, dx ? 2.1 : 0.05, 0x5a5f58); for (let i = 1; i < 9; i++) k.box(px + (dx ? 0 : -1.05 + i * 0.233), 0.33, pz + (dx ? -1.05 + i * 0.233 : 0), 0.025, 0.58, 0.025, 0x5a5f58); L.solid(px - (dx ? 0.06 : 1.05), px + (dx ? 0.06 : 1.05), 0.95, pz - (dx ? 1.05 : 0.06), pz + (dx ? 1.05 : 0.06)); }
  table(L, x - 0.2, -22.6, 1.5, 0.66, 0x9a978a); k.box(x + 0.15, 0.75, -22.7, 0.36, 0.2, 0.26, 0x9c998c, 'grunge'); k.box(x + 0.15, 0.85, -22.565, 0.13, 0.04, 0.012, 0x8a2a22); k.box(x + 0.15, 0.805, -22.565, 0.04, 0.13, 0.012, 0x8a2a22); k.box(x - 0.8, 0.75, -22.65, 0.2, 0.09, 0.3, 0xb3ae9c, 'fabric');
  for (const [cx, cz, blood] of [[175.1, -20.7, 1], [171.9, -21, 0]]) { for (const s of [-1, 1]) { k.box(cx + s * 0.32, 0.38, cz, 0.05, 0.05, 1.95, STEEL); for (const v of [-0.8, 0.8]) k.box(cx + s * 0.32, 0.07, cz + v, 0.04, 0.32, 0.04, STEEL); } k.box(cx, 0.41, cz, 0.62, 0.04, 1.86, 0x5d6142, 'fabric'); k.soft(cx, 0.45, cz - 0.7, 0.42, 0.1, 0.3, 0xa39e8c, 'fabric', 0.04); if (blood) puddle(k, cx + 0.02, cz + 0.1, 0.24, 0.42, 0x4a120e, 0.456); else k.soft(cx + 0.05, 0.45, cz + 0.5, 0.6, 0.08, 0.7, 0x6d6248, 'fabric', 0.03, { ry: 0.2 }); L.solid(cx - 0.36, cx + 0.36, 0.55, cz - 0.98, cz + 0.98); }
  k.box(174.5, 0.07, -21.8, 0.03, 1.75, 0.03, STEEL); k.box(174.5, 1.8, -21.8, 0.3, 0.025, 0.025, STEEL); k.box(174.62, 1.5, -21.8, 0.12, 0.26, 0.05, 0xb8b6a4); k.box(174.5, 0.07, -21.8, 0.4, 0.03, 0.4, DARK); puddle(k, 174.4, -20, 0.5, 0.7, 0x3a0c08, 0.078);
  k.box(x, 2.45, z, 0.02, 0.35, 0.02, DARK); cyl(k, x, 2.2, z, 0.09, 0.09, 0.2, light(0xffc070, 2), 'glow', 8); cyl(k, x, 2.4, z, 0.13, 0.05, 0.07, DARK, 'flat', 8); L.city.lights.push({ x, y: 2, z, color: 0xffb060, reach: 11, level: 10 });
  // One row, laid straight, and at the end of it a sheet with nobody under it.
  for (let i = 0; i < 4; i++) { covered(L, 150.9 + i * 1.15, -23.2, Math.PI / 2, [0x8f8d84, 0x7d7f78, 0x8f8d84, 0x4a5038][i]); L.shade.under(150.9 + i * 1.15, -23.2, 0.5, 1.7, 0.3, 0.5); k.box(150.9 + i * 1.15 - 0.1, 0.24, -22.4, 0.1, 0.01, 0.14, 0xb5a468); }
  k.drape(155.7, 0.005, -23.6, 0.9, 0.1, 0.9, 0x8f8d84, 'fabric', 0.07, { ry: 0.5 }); puddle(k, 155.6, -22.85, 0.36, 0.62, 0x3a0c08, 0.018); for (let i = 0; i < 5; i++) streak(k, 155.9 + i * 0.16, -21.6 + i * 0.42, 0.24, 0.1, 1.2, 0x3a0c08, 0.018);
  crate(L, 149, -24.9, 0.9, 0.5, 0.6); k.folded(149, 0.5, -24.9, 0.7, 0.5, [0x8f8d84, 0x7d7f78], 5);
}

/** A car stands in its lane; the ones in a queue have their bumpers a step apart. */
const queue = (L: Level, x: number, z: number, alongX: boolean, flip: boolean, cars: [number, number, 'sedan' | 'wagon' | 'pickup' | 'taxi', boolean?][]) => { for (const [at, c, kind, open] of cars) L.car(alongX ? at : x, alongX ? z : at, alongX, c, kind, flip, open); };
/** Broken glass under a bumper. */
const glass = (L: Level, x: number, z: number, n = 14) => { for (let i = 0; i < n; i++) L.kit.box(x + (hash(i, x) - 0.5) * 1.6, 0, z + (hash(z, i) - 0.5) * 1.8, 0.05 + hash(i, 7) * 0.07, 0.012, 0.05, 0x8fa9b4, 'flat', { ry: i }); };

/** 28th Street: everybody drove west to the checkpoint and stopped. They left the crossing free, from the hotel door to the park. */
function street28(L: Level) {
  const k = L.kit, [z0, z1] = CITY_AT.streets.s28;
  for (let i = 0; i < 8; i++) patch(k, 160.8, 165.2, z0 + 0.6 + i * 1.2, z0 + 1.2 + i * 1.2, 0x9a978a, -0.006); patch(k, 166.2, 166.6, z0 + 0.3, 20.8, 0x9a978a, -0.006); patch(k, 159.4, 159.8, 21.2, z1 - 0.3, 0x9a978a, -0.006);
  queue(L, 0, 18, true, true, [[151, 0x54585e, 'sedan'], [156.2, 0x6b3a32, 'wagon'], [169.4, 0xb8862c, 'taxi', true], [174.6, 0x7a7a70, 'sedan']]);
  // The other way: one pulled in at the kerb, and two that met when one of them turned round.
  L.car(153.4, 24.6, true, 0x3b4a5c, 'pickup'); L.car(171.2, 24.3, true, 0x8a8478, 'wagon'); carBody(k, 175.6, 23.2, -0.42, 0x36423a, 'sedan', 'open', 5); L.solid(173.7, 177.5, 1.55, 22, 24.4); L.shade.under(175.6, 23.2, 4.2, 1.8, 0.6, 0.28, -0.42); glass(L, 173.4, 23.9);
  for (const s of [-0.7, 0.7]) streak(k, 179.6, 21.2 + s, 4.4, 0.2, -0.42 + 0.02 * s, 0x141416, -0.004);
  bag(k, 158.9, 19.8, 2, 0.4); bag(k, 172, 20.1, 11, 1.1, true); bagBox(L, 158.9, 19.8);
  for (const [x, z] of [[158.2, 23.3], [178.2, 18.6]]) manhole(k, x, z); for (const x of [149.4, 159.2, 168.4, 177.6]) for (let i = 0; i < 5; i++) patch(k, x + i * 0.12, x + 0.06 + i * 0.12, z0 + 0.18, z0 + 0.55, 0x0e0f10, -0.016, 'flat');
  // Road flares that showed the way over. One is still burning.
  for (const [x, z, on] of [[160.3, 17.4, 0], [160.3, 21.6, 1], [165.7, 24.6, 0]]) { k.box(x, -0.02, z, 0.24, 0.035, 0.035, 0x7a2a22, 'flat', { ry: 0.4 }); if (on) { k.box(x + 0.13, -0.015, z - 0.05, 0.07, 0.06, 0.06, light(0xff4030, 5), 'glow'); L.city.lights.push({ x: x + 0.15, y: 0.5, z, color: 0xff3a24, reach: 8, level: 4 }); } }
  // The pavement: a tree every six metres in its grate, bollards at the way in, a rack, a letter box.
  for (const x of [150.8, 156.9, 169.1, 175.2]) { L.tree(x, 15.1, 3.8); k.box(x, 0.001, 15.1, 1.2, 0.02, 1.2, 0x3a3d3e, 'grunge'); for (let i = 0; i < 5; i++) k.box(x - 0.44 + i * 0.22, 0.021, 15.1, 0.04, 0.006, 1.06, 0x17191a); }
  for (let i = 0; i < 5; i++) bollard(L, 160 + i * 1.5, 15.55); bikes(L, 172.2, 14.75, 3); bin(L, 158.6, 15.4);
  k.box(153.8, 0, 14.05, 0.9, 1.25, 0.42, 0x56615a, 'grunge'); k.box(153.8, 1.25, 14.05, 0.98, 0.05, 0.5, dim(0x56615a, 0.7), 'grunge'); k.box(153.8, 0.1, 14.265, 0.02, 1.05, 0.01, 0x23282a); L.solid(153.35, 154.25, 1.3, 13.84, 14.26);
}

/** 11th Avenue: the buses left from the corner of the park. North and south the army closed it, and the cars filled up behind. */
function avenue11(L: Level, fires: Blaze[]) {
  const k = L.kit;
  patch(k, 175.2, 178.6, 2.4, 13.6, 0x5f625f, 0.016, 'tiles');
  // The stop: a shelter in the bay of the hedge, and the last bus, which never went.
  { const x0 = 175.7, z0 = 4, z1 = 8.6, zc = (z0 + z1) / 2;
    k.box(176.5, 2.42, zc, 1.9, 0.1, z1 - z0 + 0.3, 0x3a4144, 'grunge'); for (const z of [z0, zc, z1]) k.box(x0 + 0.06, 0, z, 0.08, 2.42, 0.08, DARK); for (const z of [z0 + 1.18, z1 - 1.12]) k.box(x0 + 0.06, 0.35, z, 0.03, 1.85, 2.1, 0x2c3c42); k.box(176.5, 0.12, z1, 1.2, 1.95, 0.14, DARK, 'grunge'); k.box(176.5, 0.24, z1 - 0.08, 1.04, 1.7, 0.02, 0x6d7466, 'grunge'); k.box(176.5, 0.5, z1 - 0.094, 0.8, 0.55, 0.01, 0x9a8f6e); k.box(176.5, 1.3, z1 - 0.094, 0.8, 0.3, 0.01, 0x43504a);
    k.box(176.15, 0.42, 6, 0.42, 0.05, 2.9, 0x6b5436, 'planks'); for (const z of [4.9, 7.1]) k.box(176.15, 0, z, 0.06, 0.42, 0.34, DARK); L.solid(175.66, 175.84, 2.4, z0, z1); L.solid(175.9, 176.36, 0.5, 4.5, 7.5); L.solid(175.9, 177.1, 2.1, z1 - 0.1, z1 + 0.1); L.shade.under(176.5, zc, 1.8, 4.6, 0.6, 0.4); L.city.roofs.push([175.6, 177.45, z0, z1]);
    cyl(k, 179.4, 0, 3.4, 0.05, 0.05, 2.9, DARK, 'flat', 7); L.solid(179.3, 179.5, 2.9, 3.3, 3.5); sign(L, 'BUS', '-z', 179.0, 2.6, 3.4, 0.7, 0.42, 0.12); bin(L, 178.9, 11.9); bag(k, 176.2, 7.9, 8); bag(k, 176.95, 5, 1, 1.4, true); }
  coach(k, 181.6, 7, -Math.PI / 2, 0x66727a); L.solid(180.35, 182.85, 2.9, 2, 12); L.shade.under(181.6, 7, 2.5, 10, 0.8, 0.25); for (const [x, z] of [[179.4, 8.4], [179.3, 9.3]]) bag(k, x, z, Math.floor(z * 3), z, z > 9); bagBox(L, 179.4, 8.4);
  // North: the truck that shut the road, with a post behind bags, and the cars it turned away.
  truck(L, 182.1, -21.6, false, true); barriers(L, 183.9, 189.6, -25.7, -25); sandbags(L, 185, -16.9, 3.1, true, 4); crate(L, 183.5, -14.9, 0.62, 0.62, 0.9); crate(L, 183.5, -13.9, 0.62, 0.45, 0.8); for (const [x, z] of [[184.8, -13.2], [186.2, -13.1], [187.7, -13.2]]) cone(k, x, z, x > 187 ? 1 : 0);
  for (let i = 0; i < 12; i++) k.box(185.4 + hash(i, 4) * 1.6, 0, -16.2 + hash(i, 6) * 1.2, 0.07, 0.018, 0.018, 0xa88b4a, 'flat', { ry: i });
  queue(L, 187.5, 0, false, true, [[-9.4, 0x2f4a3a, 'sedan'], [-4.2, 0x84807a, 'wagon'], [1.2, 0x5a2e2a, 'sedan']]); sign(L, 'ROAD CLOSED', '+z', 186.7, 1.5, -24.9, 2.4, 0.42, 0.14);
  // The corner: a van that came down too fast took the lights, a cab and itself.
  signals(k, 179.4, 26.8, 5.2, 0); L.solid(179.24, 179.56, 5.4, 26.64, 26.96); wreck(L, fires, 187.4, 30, false, true, false); carBody(k, 184.9, 28.1, 0.5, 0xb8862c, 'taxi', 'open', 4); L.solid(183.2, 186.4, 1.55, 26.9, 29.3); L.shade.under(184.9, 28.1, 4.2, 1.8, 0.6, 0.28, 0.5); glass(L, 186.2, 27.6, 20);
  for (const s of [-0.75, 0.75]) streak(k, 187.6 + s, 36.6, 8, 0.2, Math.PI / 2 + 0.04, 0x141416, -0.004);
  // South: nose to tail to the fence. Somebody left the doors open and walked.
  queue(L, 182.5, 0, false, false, [[60.6, 0x7a7a70, 'wagon'], [55.4, 0xb8862c, 'taxi', true], [50.1, 0x3b4a5c, 'sedan'], [44.9, 0x5b3a34, 'pickup']]); queue(L, 187.5, 0, false, true, [[47.6, 0x4c5148, 'sedan']]);
  sign(L, 'ROAD CLOSED', '-z', 185.6, 1.6, 63.5, 2.4, 0.42, 0.14); for (const x of [184.8, 186.2, 187.6]) cone(k, x, 61.9, x > 187 ? 2 : 0); bag(k, 184.4, 57.8, 6, 0.8, true); bag(k, 184.9, 52, 13, 0.2); bagBox(L, 184.9, 52);
  // A works lamp on the fence that has not run down yet.
  k.box(188.9, 0, 62.6, 0.5, 0.06, 0.5, DARK); k.box(188.9, 0.06, 62.6, 0.06, 0.95, 0.06, STEEL); cyl(k, 188.9, 1, 62.6, 0.12, 0.12, 0.2, light(0xffa030, 3), 'glow', 8); L.solid(188.65, 189.15, 1.2, 62.35, 62.85); L.city.lights.push({ x: 188.7, y: 1.4, z: 62.2, color: 0xff9a30, reach: 12, level: 9 });
  for (const z of [22, 40, 53]) manhole(k, 185.3, z);
}

/** 26th Street is behind the hedge and out of reach: a queue that never moved. */
function street26(L: Level) {
  queue(L, 0, -30.6, true, false, [[176, 0x54585e, 'sedan'], [170.6, 0xb8862c, 'taxi'], [165.2, 0x6b3a32, 'wagon'], [155, 0x7a7a70, 'sedan']]); queue(L, 0, -35.4, true, true, [[152, 0x3b4a5c, 'wagon']]);
}
