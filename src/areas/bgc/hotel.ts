import type { Level } from '../../level';
import { Kit } from '../../interiors/kit';
import { ablaze, burning, covered, hash, sign, wreck, type Blaze } from '../city-parts';
import { patch, puddle } from '../harbour-parts';
import { band, cap, cyl, rect, walls } from '../build';
import { fronts, type Pickup, type Spawns } from './common';
import { LOBBY } from './fences';
import { IN, buildLobby } from './hotel-lobby';
import { buildBack } from './hotel-back';
import { buildBalcony } from './hotel-balcony';
import { BRASS, CASES, GREEN, STONE, WALNUT, WINE, papers, plant, stand, suitcase, trolley } from './hotel-parts';

export const ZOMBIES: Spawns = {
  drop: [['walker', 176.4, 36.6], ['walker', 149.6, 32], ['walker', 162.6, 37.2]],
  // Two in the forecourt, then the guests: one at the bar, one by the lifts, one at the dark end of the corridor, two among the beds.
  card: [['walker', 149.2, 37.4], ['walker', 177.6, 36.4], ['walker', 152.8, 51.4], ['walker', 175.6, 43.6], ['walker', 151.4, 54], ['walker', 169.6, 62.2], ['walker', 174.2, 58.6]],
};
export const PICKUPS: Pickup[] = [
  ['ammo', 167.4, 38.95, 1.18],
  ['rounds', 157.75, 58.45, 0.92],
  ['bandage', 168, 60.5, 0.98],
];

const FACE = 0xc9bda6;
/** The hotel: its forecourt off 28th Street and everything on the ground floor. x 147.5 to 179, z 28 to 66. */
export function buildHotel(L: Level, fires: Blaze[]) {
  shell(L);
  const hotel = [fronts(L, { x0: 150.5, x1: 161, z0: 45, z1: 63, h: 118, kind: 'deco', seed: 10, base: 9 }), fronts(L, { x0: 165, x1: 175.5, z0: 45, z1: 63, h: 98, kind: 'office', shape: 'cut', seed: 22, base: 9 })];
  ablaze(L, fires, hotel[0], '-z', 46, 3); ablaze(L, fires, hotel[0], '-x', 40, 2); ablaze(L, fires, hotel[1], '-z', 26, 2); burning(L, fires, '-z', 163, 39.8, 5.4, 6, 1, true);
  forecourt(L);
  for (const [x, z, X, on, van] of [[172, 70.6, true, false, false]] as const) wreck(L, fires, x, z, X, on, van);
  // Indoors has a kit of its own, so none of it is drawn while the hotel is out of view.
  const world = L.kit; L.kit = new Kit(L); L.city.roofs.push([149, 177, 40, 66]); buildLobby(L); buildBack(L); L.kit.finish(); L.kit = world;
  L.city.balcony = buildBalcony(L);
}

/** South of the park: a podium with a deep canopy, two towers on it, and one way in. */
function shell(L: Level) {
  const k = L.kit, o = rect(163, 53, 28, 26), front = (x0: number, x1: number, y0: number, y1: number) => walls(k, rect((x0 + x1) / 2, 53, x1 - x0, 26), y0, rect((x0 + x1) / 2, 53, x1 - x0, 26), y1, FACE, 'ashlar', 0, true, (n) => n[1] < 0.5), D = LOBBY;
  walls(k, o, 0, o, 9, FACE, 'ashlar', 0, true, (n) => n[1] > 0.5); front(149, D.x0, 0, 9); front(D.x1, 177, 0, 9); front(D.x0, D.x1, D.h, 9);
  walls(k, rect(163, 53, 26, 26.1), 0.4, rect(163, 53, 26, 26.1), 4.2, 0x8fb0c4, 'glass', 3, true, (n) => n[1] > -0.5);
  for (const [a, b] of [[150, 159.9], [166.1, 176]]) { const g = rect((a + b) / 2, 53, b - a, 26.1); walls(k, g, 0.4, g, 4.2, 0x8fb0c4, 'glass', a > 160 ? 5 : 3, true, (n) => n[1] < 0.5); }
  band(k, o, 8.6, 1.2, 0.3, 0xd8cdb4, 'ashlar', 0.6); cap(k, o, 9.02, 0x8d8878); k.box(163, 4.6, 34.6, 26, 0.6, 10.8, 0x5a5548, 'grunge'); k.box(163, 5.2, 34.6, 26.6, 0.25, 11.4, 0x8a8268, 'grunge');
  // What the walls are made of indoors, and their hit boxes. Over the doors there is wall again.
  const line = (x0: number, x1: number, z0: number, z1: number, y0 = 0) => k.box((x0 + x1) / 2, y0, (z0 + z1) / 2, x1 - x0, 4.95 - y0, z1 - z0, GREEN, 'grunge');
  line(149.04, D.x0, 40.03, IN.z0); line(D.x1, 176.96, 40.03, IN.z0); line(D.x0, D.x1, 40.03, IN.z0, D.h); line(149.04, IN.x0, IN.z0, 65.96); line(IN.x1, 176.96, IN.z0, 65.96); line(IN.x0, IN.x1, IN.z1, 65.96);
  L.solid(149, D.x0, 9, 40, IN.z0); L.solid(D.x1, 177, 9, 40, IN.z0); L.solid(149, IN.x0, 9, IN.z0, 66); L.solid(IN.x1, 177, 9, IN.z0, 66); L.solid(IN.x0, IN.x1, 9, IN.z1, 66); L.colliders.push({ minX: D.x0, maxX: D.x1, minY: D.h, maxY: 9, minZ: 40, maxZ: IN.z0 });
  // Stone round the doors, and a brass edge.
  for (const [x, s] of [[D.x0, -1], [D.x1, 1]]) { k.box(x + s * 0.25, 0, 40.1, 0.5, 3.5, 0.5, STONE, 'ashlar'); k.box(x + s * 0.03, 0, 39.87, 0.06, 3.05, 0.06, BRASS); } k.box(163, D.h, 40.1, 5.2, 0.5, 0.5, STONE, 'ashlar'); k.box(163, D.h, 39.86, 5.2, 0.06, 0.06, BRASS);
  L.shade.round(o, 2, 0.4); for (const [x, z, w, d] of [[154.55, 40.1, 11.1, 0.2], [171.45, 40.1, 11.1, 0.2], [149.1, 53, 0.2, 26], [176.9, 53, 0.2, 26]]) L.shade.round(rect(x, z, w, d), 1.2, 0.5, 3);
  // The east side has only the doors of the kitchen, shut from inside, and its bins.
  k.box(177.05, 0, 58.6, 0.1, 2.5, 2.3, 0x4d5557, 'grunge'); k.box(177.1, 0.05, 58.6, 0.06, 2.35, 0.03, 0x16191a); for (const s of [-0.16, 0.16]) k.box(177.13, 0.95, 58.6 + s, 0.05, 0.3, 0.04, 0x8a8f8c);
  for (const [i, z] of [60.6, 61.5, 62.4].entries()) { k.box(177.5, 0.1, z, 0.75, 0.95, 0.72, i === 1 ? 0x4b5a3c : 0x3c4a4c, 'grunge'); k.box(177.52, 1.05, z, 0.82, 0.08, 0.76, 0x23282a, 'grunge', { rz: i === 2 ? 0.12 : 0 }); L.solid(177.1, 177.9, 1.1, z - 0.38, z + 0.38); }
}

/** The drop-off under the canopy: a lane for cars, a raised walk with bollards along it, and the queue that was still waiting when the last helicopter left. */
function forecourt(L: Level) {
  const k = L.kit, z0 = 30.9, z1 = 34.5;
  // The lane, its kerb, and two arrows. Traffic comes in from the west.
  patch(k, 147.8, 179, z0, z1, 0x35373a, 0.01); k.box(163.4, 0, z1 + 0.09, 31.2, 0.05, 0.18, 0x8d8a80, 'grunge'); k.box(163.4, 0, z0 - 0.09, 31.2, 0.05, 0.18, 0x8d8a80, 'grunge'); for (const x of [150.2, 163]) { patch(k, x - 0.8, x + 0.4, 32.62, 32.78, 0x9a978a, 0.016); for (const s of [-1, 1]) k.box(x + 0.42, 0.012, 32.7 + s * 0.2, 0.62, 0.005, 0.15, 0x9a978a, 'flat', { ry: s * 0.75 }); }
  patch(k, 148, 178.6, z1 + 0.18, 40, 0x7a7262, 0.008, 'tiles'); for (const x of [153, 158, 168, 173]) patch(k, x - 0.06, x + 0.06, z1 + 0.18, 40, 0x4c473d, 0.014);
  patch(k, 161.5, 164.5, z1 + 0.3, 39.7, 0x7a6238, 0.014, 'fabric'); patch(k, 161.66, 164.34, z1 + 0.46, 39.7, WINE, 0.019, 'fabric');
  // Canopy: stone legs with a lamp on each, dead lights in its ceiling, the name over the street.
  for (const x of [151.2, 159, 167, 174.8]) { k.box(x, 0, 30.2, 0.9, 4.6, 0.9, 0x7c776a, 'stone'); k.box(x, 0, 30.2, 1.02, 0.4, 1.02, 0x4f4b42, 'stone'); k.box(x, 4.25, 30.2, 1.06, 0.35, 1.06, 0x5f5a4e, 'grunge'); for (const s of [-1, 1]) { k.box(x, 2.3, 30.2 + s * 0.52, 0.16, 0.5, 0.12, 0x7f8478, 'flat'); k.box(x, 2.24, 30.2 + s * 0.52, 0.2, 0.06, 0.16, BRASS); k.box(x, 2.8, 30.2 + s * 0.52, 0.2, 0.06, 0.16, BRASS); } L.solid(x - 0.45, x + 0.45, 4.6, 29.75, 30.65); L.shade.under(x, 30.2, 1, 1, 0.8, 0.35); }
  for (const x of [153, 158, 163, 168, 173]) { k.box(x, 4.55, 34.6, 0.3, 0.06, 9.6, 0x45413a, 'grunge'); for (const z of [32.6, 37]) k.box(x, 4.52, z, 1.3, 0.05, 1.3, 0x8f8a78, 'grunge'); } sign(L, 'BONIFACIO HOTEL', '-z', 163, 4.9, 29.12, 5.4, 0.56, 0.5);
  // Planting between the legs, with the middle left open for whoever walks in from the park.
  for (const [a, b] of [[152.1, 158.1], [167.9, 173.9]]) { const x = (a + b) / 2, w = b - a; k.box(x, 0, 29.9, w, 0.5, 0.9, 0x6f6b60, 'stone'); k.box(x, 0.5, 29.9, w + 0.08, 0.07, 0.98, 0x8a8576, 'stone'); k.box(x, 0.52, 29.9, w - 0.2, 0.06, 0.7, 0x1f1813); for (let i = 0; i < 10; i++) { const h = 0.42 + hash(i, a) * 0.12; k.soft(a + 0.4 + i * (w - 0.8) / 9, 0.55, 29.9, 0.66, h, 0.62, i % 3 ? 0x33452c : 0x3f5234, 'grunge', 0.14); } L.solid(a, b, 1, 29.42, 30.38); L.shade.under(x, 29.9, w, 0.9, 0.5, 0.4); }
  for (const x of [161, 162.3, 163.7, 165]) bollard(L, x, 29.6); for (const x of [150.4, 152, 153.6, 155.2, 156.8, 158.4, 160, 166, 167.6, 169.2, 170.8, 172.4, 174, 175.6]) bollard(L, x, z1 + 0.5);
  // The taxi rank: three in the lane, the first with its door and boot open. The hotel's own car waits past the doors.
  for (const [x, c, kind, open] of [[158, 0xd9981c, 'taxi', true], [153.3, 0xd9981c, 'taxi', false], [170.2, 0x23272e, 'sedan', false], [175.1, 0x8a8478, 'wagon', false]] as const) L.car(x, 32.6, true, c, kind, false, open);
  cyl(k, 160.8, 0, 35.5, 0.05, 0.05, 2.9, 0x4b5154, 'flat', 7); L.solid(160.7, 160.9, 2.9, 35.4, 35.6); sign(L, 'TAXI', '-z', 160.8, 2.65, 35.4, 0.9, 0.34, 0.45); sign(L, 'TAXI', '+z', 160.8, 2.65, 35.6, 0.9, 0.34, 0.45);
  // The queue for the helicopter: ropes on brass posts, and a line of cases that kept the places of the people.
  const posts = [150.6, 152.5, 154.4, 156.3, 158.2]; for (const z of [36.1, 38]) posts.forEach((x, i) => { const down = z > 37 && i === 3; if (down) k.box(x, 0.03, z + 0.4, 0.05, 0.05, 0.95, BRASS, 'flat', { ry: 0.5 }); else { cyl(k, x, 0, z, 0.15, 0.12, 0.04, BRASS, 'flat', 10); k.box(x, 0.04, z, 0.045, 0.9, 0.045, BRASS); cyl(k, x, 0.94, z, 0.05, 0.03, 0.06, BRASS, 'flat', 8); } if (i && !(z > 37 && i > 2)) for (let j = 0; j < 6; j++) { const t = (j + 0.5) / 6, y = 0.84 - Math.sin(t * Math.PI) * 0.22, s = Math.cos(t * Math.PI) * 0.36; k.box(x - 1.9 + t * 1.9, y, z, 0.35, 0.04, 0.04, 0x6b2430, 'fabric', { rz: -s }); } });
  L.solid(150.5, 158.3, 0.9, 36.04, 36.16); L.solid(150.5, 154.5, 0.9, 37.94, 38.06); L.solid(158.12, 158.28, 0.9, 37.92, 38.08);
  for (let i = 0; i < 9; i++) { const x = 151.1 + i * 0.78, r = hash(i, 6); if (i === 5) continue; suitcase(k, x, 0, 37.05 + (r - 0.5) * 0.12, '+x', 0.4 + r * 0.1, 0.5 + r * 0.24, 0.26, CASES[(i * 3) % 7], i % 3 ? 0.32 : 0); if (i < 5) L.solid(x - 0.15, x + 0.15, 0.7, 36.82, 37.3); else L.solid(x - 0.15, x + 0.15, 0.7, 36.84, 37.28); }
  k.soft(155.05, 0.01, 37.1, 0.3, 0.12, 0.5, 0x7a4a3c, 'fabric', 0.04); k.soft(153.05, 0.72, 37.05, 0.16, 0.24, 0.13, 0x8a6a48, 'fabric', 0.05); papers(k, 156.4, 37.6, 0.7, 6, 0.03);
  cyl(k, 159.4, 0, 36.6, 0.18, 0.18, 0.04, 0x2b3033, 'flat', 10); k.box(159.4, 0.04, 36.6, 0.05, 1.3, 0.05, 0x4b5154); sign(L, 'HELICOPTER  ·  WAIT HERE', '-z', 159.4, 1.5, 36.52, 1.8, 0.24, 0.4); L.solid(159.25, 159.55, 1.6, 36.48, 36.72);
  // Along the glass: clipped trees in a rhythm on both sides, the trolleys between them, the valet's stand by the doors.
  for (const x of [150.8, 154.6, 158.4, 169.4, 172.4, 175.4]) plant(L, x, 39.4, x > 175); trolley(L, 156.5, 39.35, '-z', 0); trolley(L, 170.9, 39.35, '-z', 2);
  const q = stand(L, 167.4, 39.1, '-z', 1.1, 1.06, 0.6); q.box(0, 0, 0, 1, 1, 0.5, WALNUT, 'wood'); q.box(0, 1, 0, 1.12, 0.06, 0.62, 0x8a7a5a, 'stone'); q.box(0, 0.12, 0.26, 0.8, 0.7, 0.02, 0x6a4c34, 'wood'); q.box(-0.36, 1.06, -0.18, 0.42, 0.5, 0.05, WALNUT, 'wood'); for (let i = 0; i < 6; i++) q.box(-0.5 + (i % 3) * 0.13, 1.18 + (i > 2 ? 0.2 : 0), -0.145, 0.035, 0.1, 0.015, BRASS); sign(L, 'VALET', '-z', 167.4, 0.5, 38.78, 0.62, 0.17, 0.35);
  // Two who waited too long, by the wall, with their coats over them.
  covered(L, 152.7, 39.3, 0, 0x4a5a66); covered(L, 172.0 + 1.9, 38.4, 0, 0x6b5f4c); puddle(k, 151.9, 39, 0.5, 0.4, 0x3a0c08, 0.026);
}
function bollard(L: Level, x: number, z: number) { const k = L.kit; cyl(k, x, 0, z, 0.09, 0.085, 0.86, 0x34393b, 'grunge', 8); cyl(k, x, 0.86, z, 0.1, 0.05, 0.07, 0x5a6062, 'flat', 8); cyl(k, x, 0.68, z, 0.094, 0.094, 0.07, 0x9a978a, 'flat', 8); L.solid(x - 0.09, x + 0.09, 0.93, z - 0.09, z + 0.09); }
