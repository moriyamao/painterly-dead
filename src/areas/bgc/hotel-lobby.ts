import * as THREE from 'three';
import type { Level } from '../../level';
import { dim, patch, puddle } from '../harbour-parts';
import { hash, sign } from '../city-parts';
import { cyl, light } from '../build';
import { BRASS, CASES, DRIED, GREEN, SHEET, STONE, WALNUT, WINE, chair, drag, emergency, lantern, lift, lying, papers, partition, plant, seated, shine, sofa, stand, suitcase, table, trolley } from './hotel-parts';

/** Inner faces of the ground floor, the wall behind the reception, and how high the lobby is. */
export const IN = { x0: 149.3, x1: 176.7, z0: 40.3, z1: 65.7, back: 52.7, h: 4.8, axis: 163 };

/** The lobby, z 40.3 to 52.6. Everything is the same on both sides of the carpet: columns, ways through to the back, lounges. */
export function buildLobby(L: Level) {
  const k = L.kit, { x0, x1, z0, back, h, axis } = IN, zb = back - 0.1;
  // Stone floor with a darker border and a carpet from the doors to the desk.
  patch(k, x0, x1, 40, zb, 0x857a66, 0.012, 'tiles'); for (const [a, b, c, d] of [[x0 + 0.5, x1 - 0.5, z0 + 0.5, z0 + 0.75], [x0 + 0.5, x1 - 0.5, zb - 0.75, zb - 0.5], [x0 + 0.5, x0 + 0.75, z0 + 0.75, zb - 0.75], [x1 - 0.75, x1 - 0.5, z0 + 0.75, zb - 0.75]]) patch(k, a, b, c, d, 0x3a352c, 0.016, 'grunge');
  patch(k, axis - 1.6, axis + 1.6, 40.5, 49, 0x7a6238, 0.02, 'fabric'); patch(k, axis - 1.42, axis + 1.42, 40.68, 48.82, WINE, 0.024, 'fabric');
  // Ceiling with deep beams between the columns, and a cornice.
  k.box(axis, h, (z0 + back) / 2, x1 - x0 + 0.4, 0.25, back - z0 + 0.5, 0x6d6552, 'grunge'); for (const z of [44, 49]) k.box(axis, h - 0.34, z, x1 - x0, 0.34, 0.6, 0x7d745f, 'grunge'); for (const x of [156, 170]) k.box(x, h - 0.33, (z0 + zb) / 2, 0.6, 0.33, zb - z0, 0x7d745f, 'grunge');
  for (const z of [z0 + 0.14, zb - 0.14]) k.box(axis, h - 0.3, z, x1 - x0, 0.3, 0.28, STONE, 'grunge'); for (const x of [x0 + 0.14, x1 - 0.14]) k.box(x, h - 0.3, (z0 + zb) / 2, 0.28, 0.3, zb - z0, STONE, 'grunge');
  partition(L, 'x', back, x0, x1, h, GREEN, [[158, 1.8], [168, 1.8]]);
  // Walnut to chest height with a rail, and stone piers up the walls.
  k.dado('x', zb, -1, x0, x1, [[156.98, 159.02], [166.98, 169.02], [170.9, 175.9]], WALNUT, dim(WALNUT, 0.7), 1.2); k.dado('z', x0, 1, z0, zb, [], WALNUT, dim(WALNUT, 0.7), 1.2); k.dado('z', x1, -1, z0, zb, [], WALNUT, dim(WALNUT, 0.7), 1.2);
  for (const [x, s, z] of [[x0, 1, 44], [x1, -1, 44], [x1, -1, 49]]) { k.box(x + s * 0.12, 0, z, 0.24, h - 0.3, 0.7, 0x9c8f78, 'stone'); L.solid(Math.min(x, x + s * 0.24), Math.max(x, x + s * 0.24), h, z - 0.35, z + 0.35); }
  for (const x of [156, 170]) for (const z of [44, 49]) { k.box(x, 0, z, 0.96, 0.3, 0.96, 0x4a4238, 'stone'); cyl(k, x, 0.3, z, 0.39, 0.34, h - 1, 0x9c8f78, 'stone', 14, 2, 3); for (const [y, w] of [[0.3, 0.84], [3.9, 0.84], [4.1, 0.94], [4.3, 1.04]]) k.box(x, y, z, w, 0.1, w, y > 4 ? STONE : BRASS, y > 4 ? 'grunge' : 'flat'); L.solid(x - 0.45, x + 0.45, h, z - 0.45, z + 0.45); L.shade.under(x, z, 0.9, 0.9, 0.6, 0.4); }
  // The street side: dark glass between brass bars, most of it with the curtains drawn.
  for (const [a, b] of [[150, 159.4], [166.6, 176]]) {
    const n = 6, w = (b - a) / n; k.box((a + b) / 2, 0.42, z0 + 0.02, b - a, 3.7, 0.04, 0x131c24); for (let i = 0; i <= n; i++) k.box(a + i * w, 0.3, z0 + 0.06, 0.08, 3.9, 0.08, BRASS); for (const y of [0.3, 3.1, 4.1]) k.box((a + b) / 2, y, z0 + 0.06, b - a, 0.09, 0.09, BRASS);
    k.box((a + b) / 2, 4.2, z0 + 0.14, b - a + 0.3, 0.26, 0.2, WINE, 'fabric');
    for (let i = 0; i < n; i++) if ((i + (a > 160 ? 1 : 0)) % 6 !== 2) { const c = a + (i + 0.5) * w, g = (i * 5 + Math.floor(a)) % 3 === 0 ? 0.55 : 0.96; k.curtain(c + (1 - g) * w * 0.5, 0.05, z0 + 0.17, w * g * 1.1, 4.2, i % 2 ? 0x4a1c20 : 0x521f24, 5); }
  }
  // The mat inside the doors, and two palms that nobody watered.
  patch(k, 161, 165, 40.35, 41.5, 0x25231f, 0.028, 'fabric'); for (const s of [-1, 1]) plant(L, axis + s * 3.3, 41, true);
  // In the middle, the round table with the flowers from last week.
  cyl(k, axis, 0, 45, 0.42, 0.3, 0.1, 0x33241a, 'wood', 12); cyl(k, axis, 0.1, 45, 0.12, 0.2, 0.62, WALNUT, 'wood', 10); cyl(k, axis, 0.72, 45, 0.78, 0.78, 0.06, 0x8a7d66, 'stone', 16); L.solid(axis - 0.62, axis + 0.62, 0.78, 44.38, 45.62); L.shade.under(axis, 45, 1.2, 1.2, 0.5, 0.35);
  k.rings(axis, 0.78, 45, [[0, 0.2, 0.2], [0.2, 0.34, 0.34], [0.42, 0.18, 0.18], [0.52, 0.26, 0.26]], 0x2f4a52, 'flat', 0.4); for (let i = 0; i < 15; i++) { const a = i * 2.4, r = 0.35 + hash(i, 2) * 0.75; k.add(new THREE.BoxGeometry(0.014, 0.62, 0.014), axis + Math.sin(a) * r * 0.24, 1.5 - r * 0.1, 45 + Math.cos(a) * r * 0.24, 0x4a4526, 'flat', { ry: a, rx: r * 0.75 }); k.box(axis + Math.sin(a) * r * 0.5, 1.66 - r * 0.24, 45 + Math.cos(a) * r * 0.5, 0.11, 0.09, 0.11, i % 3 ? 0x6b5a3e : 0x4e2a26, 'fabric', { ry: a, rx: 0.6 }); }
  for (let i = 0; i < 12; i++) k.box(axis + (hash(i, 4) - 0.5) * 1.1, 0.782, 45 + (hash(i, 6) - 0.5) * 1, 0.05, 0.006, 0.04, 0x5a3a2c, 'flat', { ry: i });
  chandelier(L, axis, 45);
  reception(L); lounges(L); bar(L); bell(L);
  // Blood from the doors, round the table, and out by the way on the right of the desk as the doctors saw it.
  drag(k, [[163.8, 40.4], [164.5, 42.6], [165.4, 45.4], [166.7, 48.4], [167.9, 50.8], [168, 54]]); puddle(k, 164.4, 42.4, 0.8, 0.55, DRIED, 0.032);
}

function chandelier(L: Level, x: number, z: number) {
  const k = L.kit, y = 3.15; cyl(k, x, 4.72, z, 0.3, 0.2, 0.08, BRASS, 'flat', 10); k.box(x, y + 0.7, z, 0.035, 0.95, 0.035, BRASS);
  cyl(k, x, y - 0.1, z, 0.03, 0.12, 0.3, BRASS, 'flat', 8); cyl(k, x, y + 0.2, z, 0.12, 0.05, 0.55, BRASS, 'flat', 8);
  for (const [n, r, up] of [[10, 1.05, 0], [6, 0.6, 0.42]]) {
    k.add(new THREE.TorusGeometry(r, 0.03, 5, 20).rotateX(Math.PI / 2), x, y + up + 0.06, z, BRASS);
    for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, px = x + Math.sin(a) * r, pz = z + Math.cos(a) * r; k.box(x + Math.sin(a) * r / 2, y + up + 0.05, z + Math.cos(a) * r / 2, 0.022, 0.022, r, BRASS, 'flat', { ry: a }); cyl(k, px, y + up + 0.07, pz, 0.05, 0.04, 0.05, BRASS, 'flat', 6); k.box(px, y + up + 0.12, pz, 0.035, 0.13, 0.035, 0x9a927c); for (const [d, s] of [[0.1, 0.045], [0.2, 0.035], [0.29, 0.025]]) k.box(px, y + up - d, pz, s, s * 1.6, s, 0x8fa3a8, 'flat', { ry: a, rx: 0.6 }); }
  }
}

/** The desk: stone top, walnut front, a wall of pigeonholes behind it. */
function reception(L: Level) {
  const k = L.kit, x = 163, z = 50; L.solid(159.7, 166.3, 1.14, z - 0.42, z + 0.42); L.shade.under(x, z, 6.6, 0.84, 0.5, 0.35);
  k.box(x, 0, z, 6.4, 0.14, 0.7, 0x1f1712); k.box(x, 0.14, z, 6.5, 0.92, 0.76, WALNUT, 'wood'); k.box(x, 1.06, z, 6.7, 0.08, 0.92, 0x6f6758, 'stone'); for (let i = 0; i < 7; i++) k.box(160.35 + i * 0.883, 0.26, z - 0.39, 0.72, 0.68, 0.03, dim(WALNUT, 1.35), 'wood'); k.box(x, 0.98, z - 0.4, 6.5, 0.04, 0.03, BRASS);
  // What is on it: a bell, a book, two dead screens, keys, and a lantern somebody left burning.
  for (const s of [-1.7, 1.7]) { k.box(x + s, 1.14, z + 0.12, 0.22, 0.02, 0.18, 0x1b1c1e); k.box(x + s, 1.16, z + 0.14, 0.04, 0.14, 0.03, 0x1b1c1e); k.box(x + s, 1.26, z + 0.12, 0.52, 0.32, 0.03, 0x101214, 'flat', { rx: -0.1 }); }
  cyl(k, x + 0.55, 1.14, z - 0.2, 0.07, 0.03, 0.05, BRASS, 'flat', 10); k.box(x, 1.14, z - 0.12, 0.52, 0.035, 0.36, 0x7f7864, 'flat', { ry: 0.06 }); k.box(x, 1.175, z - 0.12, 0.012, 0.004, 0.34, 0x3a352c); papers(k, x - 0.9, z, 0.2, 4, 1.142); lantern(L, 160.7, 1.14, z - 0.1, 8, 5);
  for (let i = 0; i < 5; i++) k.box(164.0 + i * 0.09, 1.142, z - 0.2 + hash(i, 1) * 0.2, 0.05, 0.012, 0.13, BRASS, 'flat', { ry: i });
  // Pigeonholes with the keys that were handed in, a clock that stopped, and the name.
  const zb = IN.back - 0.1; k.box(x, 1.2, zb - 0.13, 5.4, 1.5, 0.26, dim(WALNUT, 0.6), 'wood'); L.solid(x - 2.75, x + 2.75, 2.8, zb - 0.45, zb);
  for (let i = 0; i <= 18; i++) k.box(160.3 + i * 0.3, 1.2, zb - 0.28, 0.03, 1.5, 0.06, WALNUT, 'wood'); for (let j = 0; j <= 5; j++) k.box(x, 1.2 + j * 0.294, zb - 0.28, 5.46, 0.03, 0.06, WALNUT, 'wood');
  for (let i = 0; i < 18; i++) for (let j = 0; j < 5; j++) { const r = hash(i, j + 3), px = 160.45 + i * 0.3, y = 1.24 + j * 0.294; if (r < 0.3) k.box(px, y + 0.06, zb - 0.27, 0.04, 0.12, 0.012, BRASS); else if (r > 0.72) k.box(px, y, zb - 0.27, 0.18, 0.13 + r * 0.05, 0.012, 0x9f9a88, 'flat', { rz: r - 0.85 }); }
  k.box(x, 0, zb - 0.22, 5.5, 0.95, 0.44, WALNUT, 'wood'); k.box(x, 0.95, zb - 0.22, 5.56, 0.05, 0.48, 0x6f6758, 'stone'); sign(L, 'BONIFACIO HOTEL', '-z', x, 3.45, zb - 0.08, 3.6, 0.45, 0.3);
  // A keyboard on its lead, a chair pushed over, and the drawer that was turned out.
  chair(L, 164.6, 51.25, '-z', 0x2b2e30); k.box(161.5, 0.03, 51.3, 0.5, 0.42, 0.06, 0x2b2e30, 'fabric', { ry: 0.5, rx: 0.3 }); papers(k, 162.6, 51.3, 0.55, 7);
  // The doctors put up their own signs.
  sign(L, '←   DOCTORS', '-z', 165.1, 0.66, z - 0.46, 1.1, 0.3, 0.42); sign(L, 'DOCTORS', '-z', 168, 2.78, zb - 0.07, 1.3, 0.34, 0.42); emergency(L, '-z', 168, 3.15, zb, 0xcfe8d0, 9, 8);
}

function lounges(L: Level) {
  const k = L.kit;
  // West: a sofa on the wall, two chairs across from it. Someone slept here and did not wake up.
  k.rug(151.9, 42.75, 4.4, 2.9, 0x5a4a34, 0x33281c, 0.017); sofa(L, 149.99, 42.75, '+x', 2.2, 0x4d5a4a); table(L, 151.7, 42.75, 0.7, 0.42, 1.3); for (const z of [42.1, 43.5]) sofa(L, 153.7, z, '-x', 0.95, 0x6a4a30, 0.85);
  k.box(151.7, 0.42, 42.5, 0.24, 0.03, 0.3, 0x7f7864, 'flat', { ry: 0.3 }); cyl(k, 151.65, 0.42, 43.1, 0.04, 0.04, 0.1, 0xb0a890, 'flat', 8); cyl(k, 151.85, 0.42, 43.2, 0.035, 0.035, 0.24, 0x2f4a3a, 'flat', 8); lying(L, 150.05, 0.45, 42.75, '-z', SHEET, 0, 1);
  floorLamp(L, 149.75, 41.3); floorLamp(L, 174.6, 45.5);
  // East: the piano by the window, with somebody still at it.
  piano(L, 173.4, 42.4); seated(L, 171.35, 42.6, '+x', 0.5); k.box(171.3, 0.4, 42.6, 0.4, 0.08, 0.75, 0x1a1412, 'fabric'); for (const a of [-0.14, 0.14]) for (const b of [-0.3, 0.3]) k.box(171.3 + a, 0, 42.6 + b, 0.05, 0.4, 0.05, 0x14100e); L.solid(171.05, 171.7, 1.3, 42.25, 42.95);
  // Two sofas face each other over a rug. The guests waited here with their cases, and the cases are still waiting.
  k.rug(173.2, 47, 3.4, 3.4, 0x4a2a28, 0x2c1a18, 0.017); sofa(L, 173.2, 45.75, '+z', 2.2, 0x5b3a30); sofa(L, 173.2, 48.25, '-z', 2.2, 0x5b3a30); table(L, 173.2, 47, 1.3, 0.42, 0.6); papers(k, 173.2, 47, 0.24, 3, 0.422); cyl(k, 173.6, 0.42, 47.1, 0.04, 0.04, 0.1, 0xb0a890, 'flat', 8);
  suitcase(k, 171.8, 0, 45.6, '+z', 0.44, 0.62, 0.26, CASES[0]); suitcase(k, 171.8, 0, 48.4, '-z', 0.4, 0.5, 0.24, CASES[2]); L.solid(171.58, 172.02, 0.66, 45.45, 45.75); L.solid(171.58, 172.02, 0.6, 48.25, 48.55); k.soft(173.75, 0.47, 45.85, 0.2, 0.3, 0.14, 0x8a6a48, 'fabric', 0.05); k.soft(173.75, 0.75, 45.87, 0.17, 0.17, 0.15, 0x8a6a48, 'fabric', 0.06);   // a bear on the sofa
  // The lifts. The bodies in front of them were laid out in a row; there is one sheet with nobody under it.
  const zb = IN.back - 0.1; lift(L, 172.1, zb, '-z'); lift(L, 174.7, zb, '-z'); sign(L, 'LIFTS', '-z', 173.4, 3.1, zb - 0.07, 0.9, 0.24, 0.25);
  for (const [i, x] of [171.4, 172.3, 173.2].entries()) lying(L, x, 0.02, 51.1, i % 2 ? '+z' : '-z', [SHEET, 0x8a8a82, 0xa09a88][i], 0, i ? 1.2 : 0); k.drape(174.4, 0.02, 51.2, 0.8, 0.09, 1.5, SHEET, 'fabric', 0.04); drag(k, [[174.5, 50.6], [175.2, 49.4], [174.9, 46.4], [175.4, 44.6]]);
}
function floorLamp(L: Level, x: number, z: number) { const k = L.kit; cyl(k, x, 0, z, 0.16, 0.16, 0.04, BRASS, 'flat', 10); k.box(x, 0.04, z, 0.03, 1.4, 0.03, BRASS); cyl(k, x, 1.4, z, 0.22, 0.14, 0.3, 0x8a7a58, 'fabric', 10); L.solid(x - 0.14, x + 0.14, 1.6, z - 0.14, z + 0.14); }
/** A grand piano, its keys to the west and its lid up. */
function piano(L: Level, x: number, z: number) {
  const k = L.kit, B = 0x14110f, s = new THREE.Shape(); s.moveTo(-1.1, -0.75); s.lineTo(0.3, -0.75); s.bezierCurveTo(0.95, -0.75, 1.1, -0.2, 0.75, 0.05); s.bezierCurveTo(0.35, 0.3, 0.3, 0.75, -0.2, 0.75); s.lineTo(-1.1, 0.75); s.closePath();
  const body = (h: number) => new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: false, curveSegments: 6 }).rotateX(Math.PI / 2); L.solid(x - 1.4, x + 0.95, 1.02, z - 0.76, z + 0.76); L.shade.under(x - 0.2, z, 2.2, 1.4, 0.4, 0.3);
  k.add(body(0.3), x, 0.98, z, B, 'grunge'); k.add(body(0.02), x, 1.0, z, 0x3b2a1a, 'wood'); k.add(body(0.03).translate(0, 0, 0.75).rotateX(-0.62).translate(0, 0, -0.75), x, 1.02, z, B, 'grunge'); k.box(x - 0.1, 1, z + 0.3, 0.03, 0.75, 0.03, B);
  k.box(x - 1.24, 0.66, z, 0.32, 0.1, 1.5, B, 'grunge'); k.box(x - 1.24, 0.76, z, 0.26, 0.025, 1.3, 0xb8b09a); for (let i = 0; i < 25; i++) if (i % 7 !== 2 && i % 7 !== 6) k.box(x - 1.18, 0.785, z - 0.62 + i * 0.052, 0.14, 0.015, 0.024, 0x111010); for (const s of [-0.7, 0.7]) k.box(x - 1.24, 0.66, z + s, 0.34, 0.2, 0.1, B, 'grunge');
  for (const [a, b] of [[-0.95, -0.6], [-0.95, 0.6], [0.55, -0.3]]) k.rings(x + a, 0, z + b, [[0, 0.09, 0.09], [0.3, 0.1, 0.1], [0.68, 0.17, 0.17]], B, 'grunge', 0.3); k.box(x - 0.86, 1.03, z, 0.03, 0.26, 0.6, B, 'grunge', { rz: 0.3 }); k.box(x - 0.89, 1.05, z, 0.01, 0.22, 0.4, 0x9f9a88, 'flat', { rz: 0.3 });
}

/** The bar along the west wall. */
function bar(L: Level) {
  const k = L.kit, x = 151, z0 = 45.6, z1 = 50.9, z = (z0 + z1) / 2, len = z1 - z0; L.solid(x - 0.32, x + 0.32, 1.12, z0, z1); L.solid(149.3, 149.72, 2.6, z0, z1); L.shade.under(x, z, 0.7, len, 0.4, 0.35);
  k.box(x, 0, z, 0.5, 1.04, len, WALNUT, 'wood'); k.box(x, 1.04, z, 0.72, 0.07, len + 0.1, 0x3b3430, 'stone'); for (let i = 0; i < 6; i++) k.box(x + 0.255, 0.2, z0 + 0.44 + i * 0.884, 0.03, 0.7, 0.72, dim(WALNUT, 1.35), 'wood'); k.box(x + 0.42, 0.18, z, 0.035, 0.035, len, BRASS);
  // Shelves in front of a dark mirror. Half of the bottles are gone, some lie on the floor.
  k.box(149.5, 0, z, 0.4, 0.95, len, dim(WALNUT, 0.8), 'wood'); k.box(149.35, 0.95, z, 0.06, 1.7, len, 0x1d2a30); for (const y of [0.95, 1.45, 1.95]) k.box(149.48, y, z, 0.3, 0.04, len, WALNUT, 'wood'); k.box(149.5, 2.6, z, 0.36, 0.2, len + 0.1, WALNUT, 'wood'); for (const s of [z0 + 0.03, z, z1 - 0.03]) k.box(149.5, 0.95, s, 0.34, 1.65, 0.06, WALNUT, 'wood');
  for (const y of [0.99, 1.49, 1.99]) for (let i = 0; i < 26; i++) { const r = hash(i, y * 7); if (r < 0.42) continue; const b = 0.2 + r * 0.12, zz = z0 + 0.16 + i * 0.198, c = [0x2f4a3a, 0x5a3a1c, 0x7a8a88, 0x3a2430, 0x6b5a2c][Math.floor(r * 97) % 5]; cyl(k, 149.52, y, zz, 0.038, 0.038, b * 0.66, c, 'flat', 6); cyl(k, 149.52, y + b * 0.66, zz, 0.034, 0.014, b * 0.3, c, 'flat', 6); }
  for (let i = 0; i < 6; i++) { const s = z0 + 0.44 + i * 0.884; if (i === 3) { k.add(new THREE.CylinderGeometry(0.17, 0.17, 0.07, 10), 152.3, 0.19, s + 0.2, WINE, 'fabric', { rz: 1.3 }); k.box(152.0, 0.1, s + 0.2, 0.6, 0.05, 0.05, BRASS, 'flat', { rz: 0.1 }); continue; } cyl(k, 151.8, 0, s, 0.18, 0.18, 0.03, BRASS, 'flat', 10); k.box(151.8, 0.03, s, 0.04, 0.68, 0.04, BRASS); cyl(k, 151.8, 0.7, s, 0.17, 0.18, 0.08, WINE, 'fabric', 10); L.solid(151.64, 151.96, 0.78, s - 0.16, s + 0.16); }
  // Candles burnt down on the bar, and the last round.
  for (const [i, s] of [[0, 47.1], [1, 47.24], [2, 47.0]]) { const e = 0.05 + i * 0.03; cyl(k, 151 + (i - 1) * 0.1, 1.11, s, 0.03, 0.025, e, 0xb0a890, 'flat', 7); k.box(151 + (i - 1) * 0.1, 1.11 + e, s, 0.014, 0.035, 0.014, light(0xffa040, 2.4), 'glow'); } shine(L, 151.2, 1.55, 47.1, 0xff9a48, 6.5, 3.2);
  for (const s of [46.2, 48.3, 49.6, 49.75]) cyl(k, 151.12, 1.11, s, 0.028, 0.034, 0.1, 0x7a8a88, 'flat', 7); cyl(k, 150.95, 1.11, 49.4, 0.038, 0.038, 0.18, 0x5a3a1c, 'flat', 7); cyl(k, 150.95, 1.29, 49.4, 0.034, 0.014, 0.09, 0x5a3a1c, 'flat', 7); puddle(k, 152.5, 49.4, 0.5, 0.7, 0x2a1210, 0.032);
}

/** Bell desk on the east wall, and the trolleys of the last night. */
function bell(L: Level) {
  const k = L.kit, q = stand(L, 176.3, 50.2, '-x', 1.4, 1.1, 0.7); q.box(0, 0, 0, 1.3, 1.02, 0.6, WALNUT, 'wood'); q.box(0, 1.02, 0, 1.44, 0.06, 0.74, 0x6f6758, 'stone'); q.box(0, 0.2, 0.31, 1.05, 0.65, 0.03, dim(WALNUT, 1.35), 'wood'); q.box(-0.4, 1.08, 0, 0.3, 0.16, 0.2, 0x191a1c); q.box(0.3, 1.08, 0.05, 0.3, 0.03, 0.4, 0x7f7864);
  trolley(L, 176.15, 47.1, '-x', 1); trolley(L, 176.15, 45.4, '-x', 3);
}
