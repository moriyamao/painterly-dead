import * as THREE from 'three';
import type { Level } from '../../level';
import { CITY_AT } from '../spots';
import { dim, patch, puddle } from '../harbour-parts';
import { hash, sign } from '../city-parts';
import { cyl } from '../build';
import { IN } from './hotel-lobby';
import { staffStairs } from './hotel-balcony';
import { BRASS, CASES, DARKRED, DRIED, SCRUBS, SHEET, STONE, WALNUT, WINE, chair, cot, drag, emergency, lantern, lying, pad, papers, partition, plant, shutDoors, sofa, stand, suitcase, table } from './hotel-parts';

const PAPER = 0x6a5a44, HALL = 0x4a3f33, WARD = 0x565a50, STAFF = 0x6b675a;

/** Behind the reception: a corridor, two rooms for the staff, and the function room where the clinic's doctors slept. z 52.8 to 65.7. */
export function buildBack(L: Level) {
  const k = L.kit, { x0, x1, z1 } = IN, H = 3.2;
  // Walls. The lifts take the east end of the corridor; what is behind the staff rooms cannot be entered.
  partition(L, 'z', 170.5, 52.8, 55.2, H, PAPER); partition(L, 'x', 55.3, x0, x1, H, PAPER, [[151.8, 1.6], [157.5, 1.6], [162.6, 1.8]]); partition(L, 'z', 160.7, 55.4, z1, H, WARD); partition(L, 'z', 154.3, 55.4, 60.6, H, STAFF); partition(L, 'x', 60.7, x0, 160.6, H, STAFF);
  L.solid(170.6, x1, H, 52.8, 55.2); L.solid(x0, 160.6, H, 60.8, z1);
  k.box(163, H, (52.8 + z1) / 2, x1 - x0 + 0.4, 0.25, z1 - 52.7, 0x5f594b, 'grunge');
  corridor(L); staffStairs(L); luggage(L); office(L); ward(L);
}

/** A long carpet, prints on the wall, and a trolley of clean sheets. */
function corridor(L: Level) {
  const k = L.kit, a = IN.x0, b = 170.4, n = 52.8, s = 55.2, m = (a + b) / 2; patch(k, a, b, 52.6, 55.4, HALL, 0.012, 'tiles'); patch(k, a + 0.1, b - 0.1, 53.2, 54.8, 0x4d2a26, 0.018, 'fabric'); for (const z of [53.3, 54.7]) patch(k, a + 0.1, b - 0.1, z - 0.04, z + 0.04, 0x7a6238, 0.022, 'fabric');
  k.dado('x', n, 1, a, b, [[156.98, 159.02], [166.98, 169.02]], WALNUT, dim(WALNUT, 0.7), 0.95); k.dado('x', s, -1, a, b, [[150.88, 152.72], [156.58, 158.42], [161.58, 163.62], [166.7, 169.3]], WALNUT, dim(WALNUT, 0.7), 0.95); k.box(m, 3.02, n + 0.05, b - a, 0.18, 0.1, STONE, 'grunge'); k.box(m, 3.02, s - 0.05, b - a, 0.18, 0.1, STONE, 'grunge');
  for (const [x, tilt] of [[151.6, 0], [154.4, 0.05], [161, 0], [163, -0.24], [165, 0]]) k.picture('+z', x, 1.72, n, 0.9, 0.66, BRASS, 0x5d6a5e, [[0, 1, 0, 0.42, 0x3d4a38], [0.1, 0.42, 0.42, 0.72, 0x8a7a58], [0.6, 0.8, 0.42, 0.9, 0x2f3a30]], tilt);
  for (const x of [154.6, 160]) { k.box(x, 1.75, s - 0.05, 0.12, 0.26, 0.08, BRASS); cyl(k, x, 1.95, s - 0.13, 0.05, 0.09, 0.16, 0x9a8a68, 'fabric', 8); }
  // The double doors on the straight way in are shut, and piled up from inside. The note says which one to use.
  shutDoors(L, '-z', 168, s, 1.8); sign(L, 'OTHER DOOR   →', '-z', 168, 1.5, s - 0.16, 1.3, 0.3, 0.4); sign(L, 'DOCTORS', '-z', 162.6, 2.7, s - 0.08, 1.2, 0.3, 0.42); emergency(L, '-z', 164.4, 2.55, s, 0xff3a22, 7.5, 5);
  // Housekeeping: sheets on the shelves, a sack at each end.
  const q = stand(L, 154.4, 54.86, '-z', 1.5, 1.2, 0.6); q.box(0, 0.12, 0, 1, 1.05, 0.55, 0x5e6a66, 'grunge'); for (const y of [0.2, 0.55, 0.9]) q.box(0, y, 0.26, 0.92, 0.28, 0.06, 0x16191a); for (const y of [0.22, 0.57]) for (const u of [-0.24, 0.22]) q.box(u, y, 0.27, 0.38, 0.2, 0.07, SHEET, 'fabric'); for (const s of [-1, 1]) { pad(k, q, '-z', s * 0.63, 0.14, 0, 0.26, 0.9, 0.5, s < 0 ? 0x7c7a6c : 0x6b2f2c); q.box(s * 0.4, 0, 0, 0.08, 0.13, 0.4, 0x151618); } q.box(0, 1.17, 0, 1.06, 0.04, 0.6, 0x8a8f8c); for (let i = 0; i < 4; i++) q.box(-0.3 + i * 0.13, 1.21, 0, 0.09, 0.05, 0.2, 0xa39e8e, 'fabric'); q.box(0.32, 1.21, 0, 0.1, 0.22, 0.1, SCRUBS);
  // A wheelchair, left facing the wall at the dark end; a dead plant by the lifts.
  const w = stand(L, 150.1, 53.5, '-x', 0.62, 0.95, 0.8); w.box(0, 0.48, 0, 0.44, 0.05, 0.42, 0x1b1d1f, 'fabric'); w.box(0, 0.5, -0.2, 0.44, 0.46, 0.04, 0x1b1d1f, 'fabric'); for (const s of [-1, 1]) { const [px, pz] = w.at(s * 0.27, -0.04); k.add(new THREE.TorusGeometry(0.28, 0.02, 5, 16), px, 0.3, pz, 0x3b4043); w.box(s * 0.25, 0.7, 0, 0.04, 0.04, 0.4, 0x1b1d1f); w.box(s * 0.2, 0.05, 0.42, 0.14, 0.03, 0.2, 0x7a7f7c); w.box(s * 0.22, 0.05, 0.3, 0.03, 0.45, 0.03, 0x7a7f7c); w.box(s * 0.22, 0.95, -0.27, 0.03, 0.03, 0.16, 0x7a7f7c); } plant(L, 170.05, 53.2, true);
  drag(k, [[168, 53.4], [166.9, 54], [164.2, 54.1], [162.7, 54.7], [162.6, 57]]); for (const [x, y, r] of [[165.3, 1.25, 0.2], [164.8, 1.15, 0.5], [163.95, 1.2, 0.3]]) { k.box(x, y, s - 0.012, 0.13, 0.12, 0.012, DARKRED, 'flat', { rz: r }); for (let i = 0; i < 4; i++) k.box(x - 0.05 + i * 0.034, y + 0.1, s - 0.012, 0.018, 0.09, 0.012, DARKRED, 'flat', { rz: r * 0.3 }); }
}

/** Racks on three walls with everything the guests meant to come back for. */
function luggage(L: Level) {
  const k = L.kit, x0 = IN.x0, x1 = 154.2, z1 = 60.6; patch(k, x0, x1, 55.2, z1, 0x57534a, 0.012, 'tiles');
  const rack = (ax: number, az: number, X: boolean, len: number, seed: number) => {
    L.solid(ax - (X ? len / 2 : 0.3), ax + (X ? len / 2 : 0.3), 2.1, az - (X ? 0.3 : len / 2), az + (X ? 0.3 : len / 2)); const n = Math.round(len / 1.3);
    for (const y of [0.12, 0.85, 1.55]) k.box(ax, y, az, X ? len : 0.6, 0.05, X ? 0.6 : len, 0x6a7072, 'grunge'); for (let i = 0; i <= n; i++) for (const s of [-0.27, 0.27]) { const u = -len / 2 + 0.03 + i * (len - 0.06) / n; k.box(ax + (X ? u : s), 0, az + (X ? s : u), 0.045, 2.1, 0.045, 0x4d5557); }
    for (const [j, y] of [0.17, 0.9, 1.6].entries()) for (let u = -len / 2 + 0.34, i = 0; u < len / 2 - 0.25; i++) { const r = hash(i + seed, j + 5), w = 0.4 + r * 0.22; if (r > 0.16) suitcase(k, ax + (X ? u : 0), y, az + (X ? 0 : u), X ? '-z' : ax < 152 ? '+x' : '-x', w, 0.34 + hash(j, i + seed) * 0.22, 0.4, CASES[Math.floor(r * 61) % 7], 0); u += w + 0.07; }
  };
  rack(x0 + 0.31, 58, false, 4.6, 1); rack(x1 - 0.31, 58, false, 4.6, 5); rack(151.75, z1 - 0.31, true, 2.6, 9);
  // One was opened on the floor by somebody looking for something warm.
  k.soft(151.6, 0.012, 58.7, 0.72, 0.13, 0.5, CASES[1], 'fabric', 0.03); k.box(151.6, 0.12, 58.42, 0.72, 0.5, 0.1, CASES[1], 'fabric', { rx: 0.35 }); for (let i = 0; i < 9; i++) k.soft(151.6 + (hash(i, 2) - 0.5) * 1.3, 0.03 + (i % 3) * 0.03, 58.9 + (hash(i, 8) - 0.4) * 0.9, 0.34, 0.05, 0.26, [0x7d7f78, 0x4e5f6e, 0x7a4a3c, 0x8a7a58][i % 4], 'fabric', 0.02, { ry: i });
  sign(L, 'LUGGAGE', '-z', 151.8, 2.72, 55.12, 0.9, 0.24, 0.25);
}

/** The night manager's office: a desk facing the door, a wall of keys, screens that show nothing. */
function office(L: Level) {
  const k = L.kit, x0 = 154.4, x1 = 160.6, z1 = 60.6, x = 157.5; patch(k, x0, x1, 55.2, z1, 0x4a4438, 0.012, 'grunge'); k.rug(x, 58.4, 3.4, 2.7, 0x3a4640, 0x262c28, 0.017); sign(L, 'STAFF ONLY', '-z', 157.5, 2.72, 55.12, 1, 0.24, 0.25);
  table(L, x, 58.7, 2, 0.78, 0.85, WALNUT, WALNUT); k.box(x, 0.1, 58.38, 1.85, 0.6, 0.04, dim(WALNUT, 0.8), 'wood'); chair(L, x, 59.6, '-z', 0x2b2e30); lantern(L, x - 0.78, 0.78, 58.85, 6, 3.6); k.box(x + 0.62, 0.78, 58.9, 0.34, 0.03, 0.3, 0x191a1c); k.box(x + 0.62, 0.86, 58.95, 0.48, 0.34, 0.05, 0x101214); k.box(x - 0.15, 0.78, 58.6, 0.42, 0.02, 0.3, 0x7f7864, 'flat', { ry: 0.1 }); cyl(k, x - 0.45, 0.78, 58.9, 0.04, 0.045, 0.1, 0x8a4a34, 'flat', 8);
  // South wall: files, with the screens of the cameras over them.
  for (let i = 0; i < 6; i++) { const a = x0 + 0.42 + i * 0.62; k.box(a, 0, z1 - 0.29, 0.58, 1.32, 0.56, i % 3 === 1 ? 0x55605c : 0x626c68, 'grunge'); for (let j = 0; j < 4; j++) { k.box(a, 0.05 + j * 0.32, z1 - 0.58 - (i === 3 && j === 2 ? 0.12 : 0), 0.52, 0.28, i === 3 && j === 2 ? 0.26 : 0.02, 0x6f7a75, 'grunge'); k.box(a, 0.2 + j * 0.32, z1 - 0.6 - (i === 3 && j === 2 ? 0.24 : 0), 0.14, 0.025, 0.02, BRASS); } } L.solid(x0 + 0.1, x0 + 3.85, 1.32, z1 - 0.58, z1);
  k.box(156.3, 1.62, z1 - 0.05, 2.7, 1.3, 0.1, 0x2b2f31, 'grunge'); for (let i = 0; i < 6; i++) { const a = 155.42 + (i % 3) * 0.88, y = 1.68 + (i > 2 ? 0.62 : 0); k.box(a, y, z1 - 0.13, 0.8, 0.54, 0.08, 0x3b4043); k.box(a, y + 0.05, z1 - 0.18, 0.7, 0.43, 0.02, 0x0d1114); } for (let i = 0; i < 4; i++) k.box(155.42 + 1.76 + (i - 1.5) * 0.11, 1.76 + i * 0.09, z1 - 0.196, 0.32 - i * 0.05, 0.014, 0.008, 0x4a5a60, 'flat', { rz: 0.7 + i * 0.8 });
  // A settee for the nights, with a blanket on it, and the safe, which is open and empty.
  sofa(L, x1 - 0.45, 57.4, '-x', 1.9, 0x5a3b28); k.drape(x1 - 0.5, 0.42, 57.7, 0.75, 0.1, 1.05, 0x6d7a78, 'fabric', 0.04); k.box(x1 - 0.32, 0, z1 - 0.36, 0.62, 0.86, 0.66, 0x33383a, 'grunge'); k.box(x1 - 0.64, 0.1, z1 - 0.36, 0.02, 0.66, 0.5, 0x0c0d0e); k.box(x1 - 0.86, 0.06, z1 - 0.74, 0.46, 0.74, 0.07, 0x3d4346, 'grunge', { ry: -0.3 }); L.solid(x1 - 0.64, x1, 0.86, z1 - 0.7, z1); papers(k, 159.4, 59.6, 0.35, 6);
  // West wall: every room has a hook. Most of the hooks are bare.
  k.box(x0 + 0.03, 1.15, 57.6, 0.06, 1.2, 2.4, WALNUT, 'wood'); for (let i = 0; i < 12; i++) for (let j = 0; j < 5; j++) { const z = 56.55 + i * 0.19, y = 1.28 + j * 0.22; k.box(x0 + 0.08, y + 0.06, z, 0.05, 0.015, 0.015, BRASS); if (hash(i, j) < 0.22) k.box(x0 + 0.09, y - 0.05, z, 0.015, 0.11, 0.05, hash(j, i) < 0.5 ? BRASS : 0x6b2f2c); }
  k.box(x0 + 0.24, 0, 57.6, 0.48, 0.74, 2.2, dim(WALNUT, 0.85), 'wood'); L.solid(x0, x0 + 0.48, 0.74, 56.5, 58.7); for (let i = 0; i < 4; i++) k.box(x0 + 0.49, 0.1, 56.78 + i * 0.55, 0.02, 0.56, 0.48, WALNUT, 'wood');
}

/** The function room. Two rows of camp beds with the aisle between them, and Dr. Lim behind a screen in the far corner. */
function ward(L: Level) {
  const k = L.kit, x0 = 160.8, x1 = IN.x1, z0 = 55.4, z1 = IN.z1, xm = (x0 + x1) / 2;
  patch(k, x0, x1, 55.2, z1, 0x4a2c2a, 0.012, 'fabric'); for (let i = 0; i < 9; i++) for (let j = 0; j < 5; j++) { const x = x0 + 0.95 + i * 1.75, z = z0 + 1.05 + j * 2.05; k.add(new THREE.CircleGeometry(0.42, 4), x, 0.017, z, 0x6a5232, 'fabric', { rx: -Math.PI / 2 }); k.add(new THREE.CircleGeometry(0.26, 4), x, 0.021, z, 0x33201f, 'fabric', { rx: -Math.PI / 2 }); }
  k.dado('x', z0, 1, x0, x1, [[161.58, 163.62], [166.7, 169.3]], WALNUT, dim(WALNUT, 0.7), 0.95); k.dado('x', z1, -1, x0, x1, [], WALNUT, dim(WALNUT, 0.7), 0.95); k.dado('z', x0, 1, z0, z1, [], WALNUT, dim(WALNUT, 0.7), 0.95); k.dado('z', x1, -1, z0, z1, [], WALNUT, dim(WALNUT, 0.7), 0.95);
  for (const z of [58.6, 62.4]) k.box(xm, 2.98, z, x1 - x0, 0.22, 0.4, 0x6d6552, 'grunge'); for (const x of [164.7, 172.7]) { cyl(k, x, 2.95, 60.5, 0.55, 0.75, 0.25, 0x8a7d66, 'grunge', 14); cyl(k, x, 2.9, 60.5, 0.42, 0.5, 0.06, 0x2a2824, 'flat', 14); }
  k.box(xm, 2.72, z1 - 0.06, 9, 0.3, 0.12, WINE, 'fabric'); for (let i = 0; i < 6; i++) k.curtain(xm - 3.75 + i * 1.5, 0.02, z1 - 0.1, 1.55, 2.75, i % 2 ? 0x4a1c20 : 0x521f24, 5);

  // Heads to the wall, the same gap between all of them. What was in the beds is still in some of them.
  shutDoors(L, '+z', 168, z0, 1.8);
  const near: [number, 'made' | 'tossed' | 'bare', number][] = [[165.2, 'tossed', 0], [171, 'made', 0], [172.6, 'bare', 1], [174.2, 'tossed', 0], [175.8, 'bare', 2]];
  const far: [number, 'made' | 'tossed' | 'bare', number][] = [[161.7, 'made', 0], [163.3, 'bare', 1], [164.9, 'tossed', 0], [166.5, 'bare', 1], [168.1, 'made', 0], [169.7, 'bare', 2], [171.3, 'tossed', 0]];
  for (const [x, look, who] of near) { cot(L, x, z0 + 1.02, '+z', look); if (who) lying(L, x, 0.45, z0 + 1.02, '+z', who > 1 ? 0x8a8a82 : SHEET, who > 1 ? -1 : 0, who > 1 ? 1.3 : 0); }
  for (const [x, look, who] of far) { cot(L, x, z1 - 1.14, '-z', look); if (who) lying(L, x, 0.45, z1 - 1.14, '-z', who > 1 ? 0xa09a88 : SHEET, who > 1 ? 1 : 0, who > 1 ? 1.6 : 0); }
  // Shoes under the beds, bags at the feet, and the drip of the one who bled.
  for (const x of [161.7, 164.9, 168.1]) for (const s of [-0.08, 0.08]) k.soft(x + s, 0.012, z1 - 2.3, 0.09, 0.09, 0.26, 0x23252a, 'fabric', 0.03); for (const [x, c] of [[165.2, 0x3b4a5c], [171, 0x6b2f2c], [174.2, 0x3b4a3c]]) { k.soft(x + 0.1, 0.012, z0 + 2.3, 0.42, 0.34, 0.24, c, 'fabric', 0.08); k.box(x + 0.1, 0.35, z0 + 2.3, 0.2, 0.05, 0.03, 0x15171a); }
  drip(L, 170.5, z1 - 1.9, 170.1); drip(L, 175.0, z0 + 1.9, 175.4); puddle(k, 169.95, z1 - 1.35, 0.5, 0.42, DARKRED, 0.036); puddle(k, 175.2, z0 + 1.0, 0.36, 0.5, DARKRED, 0.036);
  // Banquet tables and chairs against the other door, piled up in a hurry.
  k.box(168, 0.02, z0 + 0.42, 2.1, 0.95, 0.07, WALNUT, 'wood', { rx: -0.18 }); k.box(168, 0.02, z0 + 0.85, 1.8, 0.7, 0.75, dim(WALNUT, 0.85), 'wood'); for (const [x, z, y, f] of [[167.45, 0.85, 0.72, '+z'], [168.5, 0.8, 0.72, '-x']] as const) chair(L, x, z0 + z, f, WINE, false, y); k.box(168.05, 1.02, z0 + 0.35, 1.7, 0.75, 0.06, WALNUT, 'wood', { rx: -0.2, rz: 0.09 }); L.solid(166.95, 169.05, 1.6, z0, z0 + 1.24);

  // Down the middle: the urn, cups and what they wrote down. One long table, chairs pushed in on both sides.
  for (const x of [165.4, 167.3]) { table(L, x, 60.4, 1.9, 0.76, 0.8, 0x8a8372, 0x5f6664); k.box(x, 0.5, 60.4 - 0.405, 1.86, 0.26, 0.012, SHEET, 'fabric'); k.box(x, 0.5, 60.4 + 0.405, 1.86, 0.26, 0.012, SHEET, 'fabric'); }
  k.rings(164.85, 0.76, 60.4, [[0, 0.3, 0.3], [0.05, 0.3, 0.3], [0.06, 0.26, 0.26], [0.44, 0.26, 0.26], [0.5, 0.18, 0.18], [0.54, 0.05, 0.05], [0.58, 0.06, 0.06]], 0x8b9092, 'grunge', 0.35); k.box(164.85, 0.86, 60.24, 0.05, 0.05, 0.1, 0x1b1c1e); sign(L, 'COFFEE', '-z', 164.85, 1.45, 60.62, 0.5, 0.14, 0.25); k.box(164.85, 0.76, 60.66, 0.03, 0.66, 0.03, 0x5f6664);
  for (let i = 0; i < 11; i++) cyl(k, 165.25 + (i % 6) * 0.12, 0.76, 60.22 + Math.floor(i / 6) * 0.13, 0.034, 0.042, 0.1, i === 8 ? 0x8a4a34 : 0xb0a890, 'flat', 7); papers(k, 166.9, 60.4, 0.28, 6, 0.762); k.box(167.7, 0.76, 60.4, 0.5, 0.26, 0.36, 0xa8a292, 'grunge'); k.box(167.7, 0.86, 60.21, 0.14, 0.05, 0.012, 0x9a2f22); k.box(167.7, 0.815, 60.21, 0.05, 0.14, 0.012, 0x9a2f22); k.box(168.05, 0.76, 60.25, 0.14, 0.09, 0.1, 0xb0a890);
  for (const [x, z, f] of [[165.1, 59.8, '+z'], [166, 59.8, '+z'], [167.3, 59.8, '+z'], [165.4, 61, '-z'], [167.6, 61, '-z']] as const) chair(L, x, z, f, WINE);
  lying(L, 170.6, 0.02, 60.4, '+x', SHEET, 0, 0); lying(L, 170.6, 0.02, 59.5, '+x', 0x8a8a82, 0, 1.4);   // there were not enough beds
  // West wall: the rota, coats and scrubs on a rail, supplies.
  k.box(x0 + 0.025, 1.15, 60.4, 0.05, 1.15, 1.9, 0x9f9a88, 'grunge'); for (let j = 0; j < 7; j++) k.box(x0 + 0.054, 1.22 + j * 0.13, 60.4, 0.006, 0.008, 1.8, 0x3a3f42); for (let i = 0; i < 8; i++) k.box(x0 + 0.054, 1.22, 59.52 + i * 0.25, 0.006, 0.92, 0.008, 0x3a3f42);
  for (let i = 0; i < 7; i++) for (let j = 0; j < 6; j++) { const r = hash(i, j + 11); if (j < 6 - i * 0.7 && r > 0.18) k.box(x0 + 0.056, 1.265 + j * 0.13, 59.645 + i * 0.25, 0.006, 0.03, 0.12 + r * 0.08, r < 0.55 ? 0x2f4a6a : 0x23272c); else if (r < 0.12) k.box(x0 + 0.056, 1.28 + j * 0.13, 59.645 + i * 0.25, 0.006, 0.014, 0.21, 0x8a2a22, 'flat', { rx: 0.4 }); } sign(L, 'WHO IS ON TONIGHT', '+x', x0 + 0.13, 2.45, 60.4, 1.7, 0.22, 0.35);
  const rail = stand(L, x0 + 0.36, 57.9, '+x', 1.7, 1.6, 0.5); for (const u of [-0.82, 0.82]) { rail.box(u, 0, 0, 0.04, 1.65, 0.04, 0x7a7f7c); rail.box(u, 0.02, 0, 0.05, 0.05, 0.5, 0x7a7f7c); } rail.box(0, 1.63, 0, 1.7, 0.035, 0.035, 0x7a7f7c); for (let i = 0; i < 8; i++) { const u = -0.7 + i * 0.2, c = [SCRUBS, 0xa8a498, SCRUBS, 0x3f6a72, 0xa8a498, SCRUBS, 0x3f6a72, 0xa8a498][i]; if (i === 5) continue; rail.box(u, 1.5, 0, 0.02, 0.13, 0.02, 0x8a8f8c); pad(k, rail, '+x', u, c === 0xa8a498 ? 0.55 : 0.82, 0, 0.09, c === 0xa8a498 ? 0.98 : 0.7, 0.42, c, 0.04); } k.soft(x0 + 0.9, 0.012, 58.5, 0.4, 0.07, 0.36, SCRUBS, 'fabric', 0.03, { ry: 0.6 });
  const sh = stand(L, x0 + 0.26, 62.7, '+x', 1.5, 1.7, 0.5); for (const y of [0.1, 0.65, 1.2, 1.66]) sh.box(0, y, 0, 1.5, 0.04, 0.46, 0x6a7072, 'grunge'); for (const u of [-0.73, 0.73]) for (const v of [-0.2, 0.2]) sh.box(u, 0, v, 0.04, 1.7, 0.04, 0x4d5557); for (const [y, n] of [[0.14, 3], [0.69, 4], [1.24, 5]]) for (let i = 0; i < n; i++) if (hash(i, y) > 0.2) sh.box(-0.6 + (i + 0.5) * 1.2 / n, y, 0, 1.2 / n - 0.06, 0.2 + hash(i, n) * 0.18, 0.34, [0xa8a292, 0x7a6a4a, 0x5f7a78][(i + n) % 3], 'grunge');
  // East wall: oxygen, and boxes from the clinic.
  for (let i = 0; i < 4; i++) { const z = 58.55 + i * 0.3; cyl(k, x1 - 0.18, 0, z, 0.12, 0.12, 1.15, 0x4e6a5c, 'grunge', 10); cyl(k, x1 - 0.18, 1.15, z, 0.12, 0.04, 0.12, 0x8a8f8c, 'flat', 10); k.box(x1 - 0.18, 1.27, z, 0.05, 0.1, 0.09, BRASS); } k.box(x1 - 0.18, 0.8, 59, 0.28, 0.03, 1.24, 0x4d5557); L.solid(x1 - 0.32, x1, 1.3, 58.4, 59.6);
  for (const [z, y, c] of [[60.15, 0.012, 0xa8a292], [60.85, 0.012, 0x5f7a78], [60.45, 0.462, 0xa8a292]]) { k.box(x1 - 0.32, y, z, 0.6, 0.45, 0.66, c, 'grunge'); k.box(x1 - 0.625, y + 0.2, z, 0.012, 0.05, 0.16, 0x9a2f22); k.box(x1 - 0.625, y + 0.145, z, 0.012, 0.16, 0.05, 0x9a2f22); } L.solid(x1 - 0.63, x1, 0.92, 59.8, 61.2);
  emergency(L, '+z', 164.8, 2.4, z0, 0x9fc0a8, 9, 4); drag(k, [[162.6, 57], [163.4, 58.6], [168.8, 58.7], [171.9, 61.6], [173.1, 62.6]]);
  lim(L, z1);
}
/** A drip on its pole, with the line down to the bed at `to`. */
function drip(L: Level, x: number, z: number, to: number) {
  const k = L.kit; for (const a of [0, Math.PI / 2]) k.box(x, 0.03, z, 0.5, 0.03, 0.04, 0x7a7f7c, 'flat', { ry: a + 0.4 }); k.box(x, 0.03, z, 0.026, 1.85, 0.026, 0x8a8f8c); k.box(x, 1.86, z, 0.3, 0.02, 0.02, 0x8a8f8c); k.box(x + 0.12, 1.55, z, 0.13, 0.27, 0.05, 0x7a2018, 'fabric'); const l = Math.hypot(to - x - 0.12, 1.05); k.box((x + 0.12 + to) / 2, 1.03 - l / 2, z, 0.01, l, 0.01, 0x5a1610, 'flat', { rz: Math.atan2(to - x - 0.12, 1.05) }); L.solid(x - 0.12, x + 0.12, 1.9, z - 0.12, z + 0.12);
}
/** Dr. Lim lay down behind the screen and took her badge off first. The crate beside the bed is where she put it. */
function lim(L: Level, z1: number) {
  const k = L.kit, [cx, cz] = CITY_AT.card, bed = 175, z = z1 - 1.14;
  cot(L, bed, z, '-z', 'bare', 0x6d745c); lying(L, bed, 0.47, z, '-z', 0xb0aa98, 1, 0.8); for (const s of [-0.09, 0.09]) k.soft(bed + s, 0.47, z - 0.98, 0.1, 0.24, 0.12, 0x9f9a88, 'fabric', 0.03);
  // Two medicine crates, one on the other, 0.75 high. The green cord of the badge hangs over the edge.
  for (const [y, t] of [[0.012, 0], [0.38, 0.05]]) { k.box(cx, y, cz, 0.6, 0.355, 0.46, 0x6d5738, 'planks', { ry: t }); for (const s of [-1, 1]) for (const u of [-0.26, 0.26]) k.box(cx + u, y, cz + s * 0.232, 0.06, 0.355, 0.02, 0x4c3a25, 'planks', { ry: t }); } k.box(cx, 0.74, cz, 0.62, 0.014, 0.48, SHEET, 'fabric', { ry: 0.05 }); k.box(cx, 0.17, cz - 0.236, 0.16, 0.05, 0.012, 0x9a2f22); k.box(cx, 0.115, cz - 0.236, 0.05, 0.16, 0.012, 0x9a2f22); L.solid(cx - 0.31, cx + 0.31, 0.75, cz - 0.25, cz + 0.25);
  for (let i = 0; i < 5; i++) k.box(cx - 0.1 + i * 0.045, 0.755, cz - 0.05 + Math.sin(i * 1.4) * 0.06, 0.06, 0.007, 0.014, 0x2f6a4a, 'flat', { ry: i * 0.9 }); for (const s of [0, 0.035]) k.box(cx - 0.08 + s, 0.55, cz - 0.252, 0.012, 0.2, 0.006, 0x2f6a4a); cyl(k, cx + 0.2, 0.754, cz + 0.12, 0.035, 0.035, 0.09, 0x9a5a2a, 'flat', 7); k.box(cx - 0.2, 0.754, cz + 0.13, 0.16, 0.01, 0.1, 0x9f9a88);
  // Her white coat on a chair, and the lantern still burning on its seat.
  const w = 176.3; chair(L, w, z + 0.2, '-z', 0x5f7a78); k.box(w, 0.5, z + 0.47, 0.5, 0.56, 0.05, 0xb0aa98, 'fabric'); k.box(w, 0.94, z + 0.36, 0.52, 0.1, 0.2, 0xb0aa98, 'fabric'); k.box(w + 0.13, 0.82, z + 0.44 - 0.02, 0.09, 0.06, 0.01, 0x2f6a4a); lantern(L, w, 0.51, z + 0.05, 8.5, 7.5);
  // The screen: three panels of cloth on a steel frame.
  for (const [x, a, d] of [[172.75, z1 - 1.75, z1 - 0.95], [172.75, z1 - 0.93, z1 - 0.13]]) { const m = (a + d) / 2; k.box(x, 0.25, m, 0.02, 1.5, d - a - 0.06, 0x7f8478, 'fabric'); for (const s of [a, d]) k.box(x, 0, s, 0.035, 1.8, 0.035, 0x8a8f8c); for (const y of [0.22, 1.76]) k.box(x, y, m, 0.03, 0.03, d - a, 0x8a8f8c); L.solid(x - 0.06, x + 0.06, 1.8, a, d); }
  puddle(k, bed - 0.35, z - 0.1, 0.42, 0.6, DRIED, 0.034); puddle(k, bed - 0.42, z - 0.05, 0.22, 0.26, DARKRED, 0.042); papers(k, 174, z1 - 2.3, 0.3, 3);
}
