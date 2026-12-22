import * as THREE from 'three';
import { mat } from '../materials';
import type { Level } from '../level';
import { P, type Ring } from './kit';
import { against, type Bounds } from './room1';

const OAK = 0x4d3620, VELVET = 0x37716c, HIDE = 0xb96236, LINEN = 0xfff5de, STEEL = 0x596068, BONE = 0xd9cfb4, DARK = 0x2a1d15;
const FRONT = 0x3f6b68, CARCASS = 0x2c4a48;

/**
 * Room 2, living room and open kitchen. x 11.1..19.9, z 22.1..33.9. Signature: teal velvet on the kilim against fluted walnut.
 * Sofa, table, rug, pendants, window, ceiling light and door share the axis x = 15.5; the table and chairs share z = 32.05.
 * Kitchen and dining fill the north-west, piano and display wall the north-east. The middle stays open.
 */
export function furnishRoom2(L: Level) {
  const k = L.kit, room: Bounds = [11.1, 19.9, 22.1, 33.9];
  const N = against(L, room, 'N'), S = against(L, room, 'S'), E = against(L, room, 'E'), W = against(L, room, 'W');
  const power = L.ceiling.find((c) => c.light.position.x === 15.5 && c.light.position.z === 28)!.mat;
  const vase = new THREE.LatheGeometry([[0.09, 0], [0.15, 0.14], [0.06, 0.28], [0.07, 0.36]].map(([r, y]) => new THREE.Vector2(r, y)), 7);
  const pot = (x: number, y: number, z: number, c: number, h = 1) => k.add(vase.clone().scale(1, h, 1), x, y, z, c);
  const bowl: Ring[] = [[0, 0.12, 0.12], [0.03, 0.16, 0.16], [0.11, 0.36, 0.36]];

  // Skirting, broken at the door, and glow strips on the ceiling fixture's circuit, tight into the corners.
  for (const [w, a, b] of [[N, 11.1, 14.75], [N, 16.25, 19.9], [S, 11.1, 19.9], [E, 22.1, 33.9], [W, 22.1, 33.9]] as const) w.box((a + b) / 2, 0, 0.015, b - a, 0.12, 0.03, OAK, 'planks');
  for (const w of [E, W]) w.glow(28, 2.89, 0.035, 11.8, 0.055, 0.07, power);
  for (const w of [N, S]) w.glow(15.5, 2.89, 0.035, 8.66, 0.055, 0.07, power);

  // ---- fluted walnut wall, the same on both sides of the window
  for (const s of [-1, 1]) {
    S.box(15.5 + s * 2.675, 0.12, 0.006, 3.45, 2.76, 0.012, DARK, 'planks');
    for (let i = 0; i < 19; i++) S.box(15.5 + s * (1.02 + i * 0.184), 0.12, 0.045, 0.11, 2.76, 0.07, 0x5c4129, 'planks');
    k.curtain(15.5 + s * 1.62, 0.05, 33.74, 0.6, 2.5, 0xb5a888, 4);
  }
  S.box(15.5, 2.53, 0.16, 4.1, 0.045, 0.05, STEEL);

  // ---- seating group, centred on (15.5, 32.05)
  k.box(15.5, 0.003, 32.05, 5.1, 0.01, 3.6, 0xcfc3a4, 'fabric');
  const kilim = new THREE.Mesh(new THREE.PlaneGeometry(4.5, 3.1), mat(0xffffff, 'kilim'));
  kilim.rotation.x = -Math.PI / 2; kilim.position.set(15.5, 0.019, 32.05); kilim.receiveShadow = true;
  L.group.add(kilim);

  S.solid(14.2, 16.8, 0.86, 1);
  S.box(15.5, 0, 0.54, 2.46, 0.1, 0.84, DARK);
  S.box(15.5, 0.1, 0.54, 2.58, 0.17, 0.9, OAK, 'planks');
  S.soft(15.5, 0.27, 0.21, 2.56, 0.58, 0.24, VELVET, 'fabric', 0.07);
  for (const s of [-1, 1]) S.soft(15.5 + s * 1.19, 0.27, 0.54, 0.22, 0.38, 0.9, VELVET, 'fabric', 0.07);
  const seat = new THREE.BoxGeometry(0.71, 0.22, 0.72, 8, 1, 6), pos = seat.attributes.position;
  for (let i = 0; i < pos.count; i++) {   // sat-in cushions with one soft crease, displaced once
    if (pos.getY(i) < 0.1) continue;
    const x = pos.getX(i), z = pos.getZ(i), fold = x - z * 0.24;
    pos.setY(i, 0.15 - 0.3 * x * x - 0.26 * z * z - 0.05 * Math.exp(-120 * fold * fold));
  }
  seat.computeVertexNormals();
  for (let i = -1; i <= 1; i++) {
    k.add(seat, 15.5 + i * 0.72, 0.36, 33.26, 0x3f7d77, 'fabric');
    k.soft(15.5 + i * 0.72, 0.46, 33.5, 0.7, 0.42, 0.18, 0x3f7d77, 'fabric', 0.07, { rx: 0.14 });
  }
  k.soft(14.62, 0.47, 33.3, 0.44, 0.4, 0.17, LINEN, 'boucle', 0.07, { rx: 0.22 });
  k.soft(16.38, 0.47, 33.3, 0.5, 0.34, 0.16, HIDE, 'fabric', 0.06, { rx: 0.22 });
  k.soft(16.0, 0.44, 33.24, 0.44, 0.13, 0.66, 0xb08a5a, 'fabric', 0.05);            // blanket over one seat

  L.solid(14.8, 16.2, 0.48, 31.65, 32.45);
  k.box(15.5, 0.36, 32.05, 1.4, 0.11, 0.8, 0xffffff, 'stone');
  for (const s of [-1, 1]) k.box(15.5 + s * 0.45, 0.019, 32.05, 0.14, 0.341, 0.6, STEEL);
  k.rings(15.5, 0.47, 32.05, bowl, P.terracotta, 'flat', 0.5);
  k.box(15.05, 0.47, 32.1, 0.3, 0.05, 0.22, P.slateDark); k.box(15.05, 0.52, 32.1, 0.25, 0.04, 0.2, BONE);
  k.rings(15.98, 0.47, 31.9, [[0, 0.07, 0.07], [0.1, 0.11, 0.11]], P.ivory, 'flat', 0.5);

  // Two leather chairs facing each other across the table.
  for (const s of [-1, 1]) {
    const x = 15.5 + s * 1.8, z = 32.05;
    L.solid(x - 0.45, x + 0.45, 0.86, z - 0.44, z + 0.44);
    for (const t of [-1, 1]) {
      for (const u of [-0.38, 0.38]) k.box(x + u, 0.013, z + t * 0.4, 0.07, 0.57, 0.07, OAK, 'planks');
      k.box(x, 0.57, z + t * 0.4, 0.88, 0.06, 0.1, OAK, 'planks');
      k.box(x, 0.2, z + t * 0.4, 0.76, 0.07, 0.05, OAK, 'planks');
    }
    k.soft(x - s * 0.04, 0.25, z, 0.78, 0.2, 0.7, HIDE, 'fabric', 0.06);
    k.soft(x + s * 0.33, 0.38, z, 0.2, 0.48, 0.7, HIDE, 'fabric', 0.07, { rz: -s * 0.12 });
    k.soft(x + s * 0.17, 0.45, z, 0.13, 0.26, 0.46, s < 0 ? VELVET : LINEN, s < 0 ? 'fabric' : 'boucle', 0.05, { rz: -s * 0.2 });
  }
  // Three pendants in a row above the table.
  for (const i of [-1, 0, 1]) {
    const x = 15.5 + i * 0.5, y = i ? 2.24 : 2.1;
    k.box(x, y + 0.24, 32.05, 0.025, 2.76 - y, 0.025, STEEL);
    L.box(x - 0.13, x + 0.13, y, y + 0.22, 31.92, 32.18, power, false);
    k.box(x, y + 0.22, 32.05, 0.29, 0.06, 0.29, OAK, 'planks');
  }

  // Indoor tree on one side of the sofa, reading lamp on the other.
  S.solid(12.95, 13.45, 1.9, 0.5);
  S.rings(13.2, 0, 0.25, [[0, 0.32, 0.32], [0.36, 0.46, 0.46], [0.41, 0.48, 0.48], [0.43, 0.4, 0.4]], HIDE, 'fabric');
  k.box(13.2, 0.4, 33.65, 0.06, 1.3, 0.06, OAK, 'planks');
  for (let i = 0; i < 12; i++) {
    const t = i * 2.4, r = 0.13 + (i % 3) * 0.03;
    k.rings(13.2 + Math.cos(t) * r, 0.95 + i * 0.1, 33.65 + Math.sin(t) * r * 0.8, [[0, 0.03, 0.05], [0.07, 0.24, 0.17], [0.28, 0.02, 0.03]], i % 3 ? 0x2f5a34 : 0x4b7440, 'fabric', 0.5, { ry: -t, rz: -0.7 });
  }
  S.solid(17.58, 17.98, 1.75, 0.4);
  S.rings(17.78, 0, 0.21, [[0, 0.36, 0.36], [0.04, 0.36, 0.36], [0.07, 0.08, 0.08]], DARK);
  S.box(17.78, 0.05, 0.21, 0.05, 1.42, 0.05, STEEL);
  S.glow(17.78, 1.42, 0.21, 0.34, 0.28, 0.34, power);
  S.box(17.78, 1.7, 0.21, 0.36, 0.03, 0.36, OAK, 'planks');

  // Ceramics on open walnut shelves, filling the south-west corner.
  S.solid(11.1, 12.9, 2.24, 0.4);
  for (const x of [11.14, 12, 12.86]) S.box(x, 0, 0.2, 0.08, 2.2, 0.4, OAK, 'planks');
  for (const y of [0.05, 0.6, 1.12, 1.64]) S.box(12, y, 0.2, 1.72, 0.05, 0.38, OAK, 'planks');
  S.box(12, 2.18, 0.2, 1.8, 0.06, 0.4, OAK, 'planks');
  const glaze = [BONE, P.teal, 0x8a4a2a];
  for (const [x, y, i, h] of [[11.36, 0.65, 0, 0.8], [11.76, 0.65, 2, 1.1], [12.43, 0.65, 1, 0.95], [11.76, 1.17, 1, 0.95], [12.24, 1.17, 2, 1.1], [12.62, 1.17, 0, 0.75], [11.36, 1.69, 1, 1.1], [11.76, 1.69, 0, 0.8]]) pot(x, y, 33.69, glaze[i], h);
  k.books(12.3, 0.1, 33.68, 0.5, 0.24, 'x', [P.terracotta, P.slateDark, P.cream, P.olive], 0.36);
  S.box(11.55, 0.1, 0.2, 0.6, 0.3, 0.3, P.wicker, 'fabric');
  k.books(11.4, 1.17, 33.68, 0.36, 0.22, 'x', [P.teal, P.cream, P.ochre], 0.3);
  S.rings(12.43, 1.69, 0.2, bowl, P.terracotta);

  // ---- kitchen along the west wall: fridge in the corner, then four metres of units
  W.solid(22.1, 22.8, 1.84, 0.68);
  W.soft(22.45, 0.05, 0.34, 0.68, 1.74, 0.62, 0xcfc6ac, 'flat', 0.06);
  W.box(22.45, 1.22, 0.655, 0.64, 0.02, 0.012, P.charcoal);
  for (const [y, h] of [[0.8, 0.36], [1.28, 0.24]]) W.box(22.72, y, 0.665, 0.035, h, 0.035, P.steel);
  W.box(22.45, 1.86, 0.26, 0.7, 0.32, 0.52, CARCASS, 'planks'); W.box(22.45, 1.89, 0.525, 0.62, 0.26, 0.02, FRONT, 'planks');

  W.solid(22.8, 26.8, 0.92, 0.62);
  W.box(24.8, 0, 0.26, 4, 0.1, 0.5, DARK);
  W.box(24.8, 0.1, 0.28, 4, 0.76, 0.56, CARCASS, 'planks');
  W.box(24.81, 0.86, 0.31, 4.02, 0.055, 0.62, 0xd8d2c4, 'stone');
  W.box(24.8, 0.915, 0.01, 4, 0.535, 0.02, 0xc9c6b4, 'tiles');
  const bay = 4 / 7, at = (i: number) => 22.8 + bay * (i + 0.5);
  for (let i = 0; i < 7; i++) {
    if (i === 1) {   // oven
      W.box(at(i), 0.13, 0.57, 0.54, 0.7, 0.03, P.charcoal); W.box(at(i), 0.24, 0.588, 0.4, 0.34, 0.01, 0x15171a);
      W.box(at(i), 0.65, 0.605, 0.44, 0.035, 0.03, P.steel);
    } else {
      W.box(at(i), 0.13, 0.57, 0.53, 0.5, 0.025, FRONT, 'planks'); W.box(at(i), 0.655, 0.57, 0.53, 0.17, 0.025, FRONT, 'planks');
      for (const y of [0.55, 0.73]) W.box(at(i), y, 0.592, 0.2, 0.03, 0.02, P.steel);
    }
  }
  W.box(at(1), 0.915, 0.31, 0.54, 0.02, 0.48, P.charcoal);                                     // hob, kettle and pan
  W.rings(at(1) - 0.13, 0.935, 0.2, [[0, 0.24, 0.24], [0.12, 0.2, 0.2], [0.18, 0.08, 0.08]], P.terracotta);
  W.rings(at(1) + 0.12, 0.935, 0.42, [[0, 0.24, 0.24], [0.1, 0.25, 0.25]], P.steel); W.box(at(1) + 0.32, 1.0, 0.42, 0.24, 0.03, 0.04, DARK);
  W.box(at(1), 1.55, 0.22, 0.56, 0.14, 0.44, P.steel); W.box(at(1), 1.69, 0.12, 0.26, 1.2, 0.22, P.steel);   // hood and flue
  W.box(at(4), 0.916, 0.32, 0.52, 0.004, 0.36, 0x3d4347);                                    // sink and tap
  W.box(at(4), 0.915, 0.08, 0.05, 0.3, 0.05, P.steel); W.box(at(4), 1.19, 0.17, 0.04, 0.035, 0.2, P.steel);
  for (let i = 0; i < 4; i++) W.box(at(5) + 0.02 + i * 0.07, 0.93, 0.3, 0.025, 0.24, 0.24, i % 2 ? P.ivory : 0x9db0a8);   // plates left to dry
  W.box(at(5) + 0.12, 0.915, 0.3, 0.4, 0.02, 0.34, P.steel);
  W.box(at(3), 0.915, 0.3, 0.42, 0.025, 0.28, P.oak, 'planks'); W.soft(at(3) - 0.04, 0.94, 0.3, 0.24, 0.1, 0.13, 0xa9743e, 'fabric', 0.04);   // board and loaf
  for (const [i, n] of [[0, 1], [2, 2], [6, 1]]) {   // closed wall cupboards
    const c = at(i) + bay * (n - 1) / 2;
    W.box(c, 1.45, 0.17, bay * n, 0.7, 0.34, CARCASS, 'planks');
    for (let j = 0; j < n; j++) { W.box(at(i + j), 1.48, 0.35, 0.52, 0.64, 0.02, FRONT, 'planks'); W.box(at(i + j) + 0.2, 1.54, 0.368, 0.03, 0.16, 0.02, P.steel); }
  }
  const open = at(4) + bay / 2;   // open shelves with cups and jars over the sink
  for (const y of [1.45, 1.78]) W.box(open, y, 0.16, bay * 2, 0.04, 0.32, OAK, 'planks');
  W.box(open, 1.45, 0.012, bay * 2, 0.7, 0.024, OAK, 'planks');
  for (let i = 0; i < 6; i++) W.rings(open - 0.42 + i * 0.165, i % 2 ? 1.82 : 1.49, 0.17, [[0, 0.09, 0.09], [0.14, 0.12, 0.12], [0.17, 0.12, 0.12]], [P.ivory, P.terracotta, 0x9db0a8][i % 3]);
  k.folded(11.27, 1.49, open + 0.05, 0.22, 0.24, [P.ivory, 0x9db0a8, P.ivory], 3, 0.04);
  W.box(25.38, 2.15, 0.18, 2.84, 0.05, 0.38, OAK, 'planks'); W.box(at(0), 2.15, 0.18, bay, 0.05, 0.38, OAK, 'planks');
  W.glow(25.38, 1.42, 0.16, 2.8, 0.025, 0.06, power);

  // ---- dining table for four under its own pendant
  const tx = 13.55, tz = 25;
  k.rug(tx, tz, 2.6, 2.6, 0x4a5f5a, 0x8a7a55);
  L.solid(tx - 0.45, tx + 0.45, 0.78, tz - 0.8, tz + 0.8);
  k.box(tx, 0.72, tz, 0.9, 0.06, 1.6, P.oak, 'planks');
  k.box(tx, 0.62, tz, 0.74, 0.1, 1.42, OAK, 'planks');
  for (const u of [-1, 1]) for (const v of [-1, 1]) k.box(tx + u * 0.36, 0.019, tz + v * 0.7, 0.09, 0.62, 0.09, OAK, 'planks');
  k.box(tx, 0.783, tz, 0.34, 0.008, 1.6, LINEN, 'fabric');
  k.rings(tx, 0.79, tz, bowl, P.teal, 'flat', 0.5);
  for (const [u, v, c] of [[-0.07, 0.03, 0xc08a3a], [0.07, 0.05, 0x9a5a3c], [0, -0.07, 0xb08c48]]) k.rings(tx + u, 0.84, tz + v, [[0, 0.05, 0.05], [0.05, 0.12, 0.12], [0.1, 0.05, 0.05]], c, 'flat', 0.5);
  for (const u of [-1, 1]) for (const v of [-1, 1]) {
    const x = tx + u * 0.68, z = tz + v * 0.4;
    L.solid(x - 0.23, x + 0.23, 0.92, z - 0.23, z + 0.23);
    for (const t of [-1, 1]) { k.box(x - u * 0.19, 0.019, z + t * 0.19, 0.055, 0.4, 0.055, OAK, 'planks'); k.box(x + u * 0.2, 0.019, z + t * 0.19, 0.055, 0.9, 0.055, OAK, 'planks'); }
    k.box(x, 0.4, z, 0.45, 0.045, 0.45, OAK, 'planks');
    k.soft(x - u * 0.01, 0.445, z, 0.4, 0.06, 0.4, HIDE, 'fabric', 0.025);
    k.box(x + u * 0.2, 0.62, z, 0.035, 0.24, 0.34, P.oak, 'planks');
    k.rings(tx + u * 0.29, 0.78, z, [[0, 0.14, 0.14], [0.02, 0.24, 0.24]], v > 0 ? P.ivory : 0x9db0a8, 'flat', 0.5);
  }
  k.box(tx, 2.2, tz, 0.03, 0.8, 0.03, STEEL);
  k.rings(tx, 1.92, tz, [[0, 0.62, 0.62], [0.1, 0.56, 0.56], [0.26, 0.22, 0.22], [0.3, 0.1, 0.1]], HIDE, 'fabric', 0.5);
  L.box(tx - 0.19, tx + 0.19, 1.895, 1.925, tz - 0.19, tz + 0.19, power, false);
  // Plate shelf and clock over the free stretch of the north wall.
  N.box(13.25, 1.5, 0.1, 1.9, 0.05, 0.2, OAK, 'planks'); N.box(13.25, 1.42, 0.02, 1.8, 0.08, 0.04, OAK, 'planks');
  for (let i = 0; i < 5; i++) k.add(new THREE.CylinderGeometry(0.15, 0.15, 0.025, 10), 12.53 + i * 0.36, 1.7, 22.17, [P.ivory, 0x7d9a94, P.terracotta, P.ivory, 0x7d9a94][i], 'flat', { rx: Math.PI / 2 - 0.12 });
  k.add(new THREE.CylinderGeometry(0.2, 0.2, 0.04, 16), 13.25, 2.3, 22.12, OAK, 'planks', { rx: Math.PI / 2 });
  k.add(new THREE.CylinderGeometry(0.165, 0.165, 0.01, 16), 13.25, 2.3, 22.146, P.ivory, 'flat', { rx: Math.PI / 2 });
  N.box(13.25, 2.3, 0.055, 0.02, 0.12, 0.006, P.charcoal); N.box(13.21, 2.29, 0.055, 0.09, 0.02, 0.006, P.charcoal);

  // ---- display wall opposite the sofa: cupboards below, dead television and ceramics above
  N.solid(17.1, 19.9, 2.4, 0.44);
  N.box(18.5, 0, 0.2, 2.76, 0.08, 0.38, DARK);
  N.box(18.5, 0.08, 0.21, 2.8, 0.52, 0.42, OAK, 'planks');
  N.box(18.5, 0.6, 0.22, 2.8, 0.05, 0.44, P.oak, 'planks');
  for (let i = 0; i < 4; i++) { N.box(17.45 + i * 0.7, 0.12, 0.425, 0.65, 0.44, 0.015, 0x5e4229, 'planks'); N.box(17.45 + i * 0.7 + (i % 2 ? -0.24 : 0.24), 0.28, 0.437, 0.03, 0.14, 0.02, P.brass); }
  N.box(18.5, 0.65, 0.02, 2.8, 1.7, 0.04, DARK, 'planks');
  for (const x of [17.13, 17.85, 19.15, 19.87]) N.box(x, 0.65, 0.18, 0.06, 1.7, 0.36, OAK, 'planks');
  for (const x of [17.49, 19.51]) for (const y of [1.05, 1.45, 1.87]) N.box(x, y, 0.18, 0.68, 0.045, 0.34, OAK, 'planks');
  N.box(18.5, 1.87, 0.18, 1.26, 0.045, 0.34, OAK, 'planks');
  N.box(18.5, 2.34, 0.2, 2.8, 0.06, 0.4, OAK, 'planks');
  N.box(18.5, 0.65, 0.2, 0.4, 0.06, 0.22, P.charcoal); N.box(18.5, 0.76, 0.17, 1.14, 0.7, 0.08, P.charcoal); N.box(18.5, 0.8, 0.214, 1.06, 0.62, 0.008, 0x14191c);
  N.box(18.3, 0.9, 0.219, 0.1, 0.42, 0.003, 0x222c31);
  for (const [x, y, i, h] of [[17.35, 0.65, 0, 0.9], [17.62, 0.65, 1, 0.75], [19.6, 0.65, 2, 0.95], [17.6, 1.095, 2, 0.75], [19.35, 1.095, 0, 0.8], [17.4, 1.915, 1, 0.9], [19.62, 1.915, 0, 1], [18.2, 1.915, 2, 0.85], [18.8, 1.915, 1, 1.05]]) pot(x, y, 22.3, glaze[i], h);
  const spines = [P.terracotta, P.slateDark, P.cream, P.olive, P.ochre, P.teal];
  for (const [x, y, r] of [[19.33, 0.65, 0.3], [17.33, 1.095, 0.3], [19.66, 1.095, 0.3], [17.45, 1.495, 0.5], [19.5, 1.495, 0.56]]) k.books(x, y, 22.29, r, 0.22, 'x', spines, 0.3);

  // ---- upright piano on the east wall, lid open, stool drawn up to it
  E.solid(23.95, 25.55, 1.24, 0.62);
  E.box(24.75, 0, 0.2, 1.6, 1.2, 0.38, 0x3a2519, 'planks');
  E.box(24.75, 1.2, 0.21, 1.64, 0.045, 0.42, 0x5a3b26, 'planks');
  E.box(24.75, 0.6, 0.49, 1.6, 0.12, 0.26, 0x3a2519, 'planks');
  for (const s of [-1, 1]) { E.box(24.75 + s * 0.76, 0, 0.56, 0.08, 0.6, 0.1, 0x3a2519, 'planks'); E.box(24.75 + s * 0.75, 0.72, 0.49, 0.1, 0.1, 0.26, 0x5a3b26, 'planks'); }
  E.box(24.75, 0.72, 0.53, 1.38, 0.025, 0.16, P.ivory);
  for (let i = 0; i < 14; i++) if (i % 7 !== 2 && i % 7 !== 6) E.box(24.12 + i * 0.097, 0.745, 0.49, 0.04, 0.015, 0.09, P.soot);
  E.box(24.75, 0.8, 0.4, 1.38, 0.05, 0.03, 0x5a3b26, 'planks');
  for (const z of [24.6, 24.86]) E.box(z, 0.86, 0.405, 0.24, 0.27, 0.012, P.ivory);
  E.box(24.35, 1.245, 0.2, 0.2, 0.24, 0.04, P.oak, 'planks'); E.box(24.35, 1.27, 0.222, 0.14, 0.18, 0.006, P.slate);
  pot(19.69, 1.245, 25.2, BONE, 0.8);
  k.picture('-x', 19.9, 2.05, 24.75, 1.3, 0.8, OAK, 0xcbbf9f, [[0, 1, 0, 0.35, P.teal], [0.14, 0.44, 0.3, 0.74, P.terracotta], [0.56, 0.84, 0.3, 0.6, OAK]]);
  E.solid(24.4, 25.1, 0.5, 1.2, 0.84);
  for (const z of [24.46, 25.04]) for (const o of [0.89, 1.15]) E.box(z, 0, o, 0.06, 0.4, 0.06, 0x3a2519, 'planks');
  E.box(24.75, 0.36, 1.02, 0.7, 0.06, 0.36, 0x3a2519, 'planks'); E.soft(24.75, 0.42, 1.02, 0.66, 0.08, 0.34, VELVET, 'fabric', 0.03);

  // On the ceiling light's axis: a woven hanging on the east wall, three flat baskets on the west.
  for (const [z, y, r, c] of [[27.62, 1.72, 0.3, P.wicker], [28.32, 1.95, 0.24, 0x8a5a34], [28.28, 1.4, 0.27, 0xc0a06a]]) {
    k.add(new THREE.CylinderGeometry(r, r * 0.8, 0.06, 12), 11.13, y, z, c, 'fabric', { rz: -Math.PI / 2 });
    k.add(new THREE.CylinderGeometry(r * 0.55, r * 0.55, 0.012, 12), 11.166, y, z, 0x6a4527, 'fabric', { rz: -Math.PI / 2 });
  }
  {
    E.box(28, 2.28, 0.05, 1.3, 0.05, 0.05, OAK, 'planks');
    E.box(28, 1.02, 0.03, 1.14, 1.27, 0.02, 0xd3c39c, 'fabric');
    for (const [y, h, c] of [[1.14, 0.12, 0x8a4a2a], [1.36, 0.2, VELVET], [1.7, 0.08, OAK], [1.86, 0.2, HIDE]]) E.box(28, y, 0.043, 1.14, h, 0.008, c, 'fabric');
  }

  // ---- record sideboard on the east wall beside the seating group
  E.solid(29.4, 32, 0.76, 0.44);
  for (const z of [29.56, 31.84]) for (const o of [0.08, 0.38]) E.box(z, 0, o, 0.07, 0.16, 0.07, DARK);
  E.box(30.7, 0.16, 0.21, 2.6, 0.54, 0.42, OAK, 'planks');
  E.box(30.7, 0.7, 0.22, 2.62, 0.05, 0.44, P.oak, 'planks');
  for (const c of [29.85, 31.55]) for (let i = 0; i < 6; i++) E.box(c - 0.32 + i * 0.128, 0.2, 0.43, 0.085, 0.46, 0.02, 0x5e4229, 'planks');
  E.box(30.7, 0.2, 0.425, 0.8, 0.46, 0.01, 0x1c1410);
  k.books(19.55, 0.21, 30.7, 0.74, 0.2, 'z', [P.terracotta, P.slateDark, P.cream, P.teal, P.ochre], 0.4);
  E.box(30.7, 0.75, 0.22, 0.5, 0.12, 0.36, DARK, 'planks');
  k.add(new THREE.CylinderGeometry(0.15, 0.15, 0.02, 14), 19.68, 0.88, 30.65, P.soot); k.add(new THREE.CylinderGeometry(0.05, 0.05, 0.006, 8), 19.68, 0.893, 30.65, P.terracotta);
  E.box(30.89, 0.88, 0.2, 0.025, 0.03, 0.24, P.steel);
  E.rings(29.75, 0.75, 0.22, [[0, 0.16, 0.16], [0.12, 0.26, 0.26], [0.24, 0.1, 0.1], [0.3, 0.06, 0.06]], BONE);
  E.glow(29.75, 1.03, 0.22, 0.32, 0.24, 0.32, power); E.box(29.75, 1.27, 0.22, 0.34, 0.025, 0.34, OAK);
  pot(19.68, 0.75, 31.4, P.teal, 1.1); pot(19.66, 0.75, 31.72, 0x8a4a2a, 0.8);
  k.picture('-x', 19.9, 1.85, 30.7, 1.8, 0.95, OAK, 0xd3c7a6, [[0.05, 0.42, 0.1, 0.72, P.teal], [0.34, 0.66, 0.24, 0.9, 0xb96236], [0.6, 0.94, 0.1, 0.5, 0x33485e], [0.72, 0.84, 0.6, 0.84, OAK]]);
  k.picture('-x', 19.9, 1.65, 33, 0.7, 0.95, OAK, P.cream, [[0.25, 0.75, 0.12, 0.6, 0x8a4a2a], [0.36, 0.64, 0.6, 0.86, 0x2f5a34]]);

  // Low bench and three frames on the west wall, level with the pieces opposite.
  W.solid(29.4, 32, 0.5, 0.4);
  W.box(30.7, 0.36, 0.2, 2.6, 0.06, 0.4, P.oak, 'planks');
  for (const z of [29.45, 30.27, 31.13, 31.95]) W.box(z, 0, 0.2, 0.06, 0.36, 0.38, OAK, 'planks');
  W.box(30.7, 0.03, 0.2, 2.5, 0.04, 0.36, OAK, 'planks');
  W.soft(30.7, 0.42, 0.21, 2.56, 0.08, 0.37, 0x3f7d77, 'fabric', 0.03);
  for (const [z, c] of [[29.86, P.wicker], [31.54, P.wicker]]) W.rings(z, 0.07, 0.21, [[0, 0.54, 0.3], [0.22, 0.6, 0.33], [0.25, 0.6, 0.33]], c, 'fabric', 0.2);
  for (const z of [30.6, 30.76]) W.soft(z, 0.07, 0.24, 0.11, 0.1, 0.27, 0x4a3426, 'fabric', 0.035);
  W.soft(29.72, 0.5, 0.15, 0.44, 0.32, 0.16, LINEN, 'boucle', 0.06);
  for (const [i, b] of ([[-1, [[0.2, 0.8, 0.12, 0.55, P.teal]]], [0, [[0.1, 0.9, 0.1, 0.42, 0x7c8a66], [0.5, 0.78, 0.42, 0.8, HIDE]]], [1, [[0.3, 0.7, 0.12, 0.8, 0x33485e]]]] as [number, [number, number, number, number, number][]][]))
    k.picture('+x', 11.1, 1.65, 30.7 + i * 0.85, 0.72, 0.95, OAK, P.cream, b);
}
