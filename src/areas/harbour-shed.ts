import * as THREE from 'three';
import type { Level } from '../level';
import { mat, signMaterial } from '../materials';
import { P } from '../interiors/kit';
import { band, doorTrim } from '../interiors/common';
import { HARBOUR_AT } from './spots';
import { digits, dim, drum, glow, IRON, lamp, pallet, patch, SOOT, STEEL, CONCRETE, WOOD } from './harbour-parts';

const BRICK = 0x6d5a4c, WASH = 0x8a8a74, GREEN = 0x3f544a, TOP = 0x6f5a3c, OAK = 0x5c452c;
/** Bench top where the flares lie. */
export const FLARE_Y = 0.92;

/**
 * Customs shed: one room, x 4..18, z -6..6. Everything mirrors about x 11, the line of the door:
 * the counters, the scales in the middle of the floor, the desk under the chart on the far wall.
 */
export function buildShed(L: Level, warm: [number, number, number][], lit: number[][]) {
  const k = L.kit, { x0, x1, z0, z1, door } = HARBOUR_AT.shed, wall = mat(BRICK, 'grunge');
  L.wall('x', z0, x0, x1, [], wall); L.wall('x', z1, x0, x1, [[door, 1.6]], wall); L.wall('z', x0, z0, z1, [], wall); L.wall('z', x1, z0, z1, [], wall);
  L.door('customs', 'x', door, z1, 1.6, false);
  roof(L); outside(L); counters(L); goods(L);

  // Painted floor, plaster over a green dado, a trim round the door.
  patch(k, x0 + 0.1, x1 - 0.1, z0 + 0.1, z1 - 0.1, 0x57544a, 0.003); patch(k, x0 + 0.8, x1 - 0.8, z0 + 0.8, 2.4, 0x625e51, 0.005, 'tiles');
  const gap: [number, number][] = [[door - 0.9, door + 0.9]];
  for (const [y0, y1, t, c] of [[1.3, 2.98, 0.012, WASH], [0, 1.3, 0.018, GREEN], [1.3, 1.36, 0.035, OAK]]) {
    band(k, 'x', z0 + 0.1, 1, x0 + 0.1, x1 - 0.1, [], y0, y1, t, c); band(k, 'x', z1 - 0.1, -1, x0 + 0.1, x1 - 0.1, gap, y0, y1, t, c);
    band(k, 'z', x0 + 0.1, 1, z0 + 0.1, z1 - 0.1, [], y0, y1, t, c); band(k, 'z', x1 - 0.1, -1, z0 + 0.1, z1 - 0.1, [], y0, y1, t, c);
  }
  k.box(door, 2.3, z1 - 0.106, 1.8, 0.68, 0.012, WASH, 'grunge'); doorTrim(k, 'x', z1 - 0.1, -1, door, 1.6); doorTrim(k, 'x', z1 + 0.1, 1, door, 1.6);
  k.box(door, 0.004, 5.2, 1.6, 0.014, 0.9, 0x34363a, 'fabric');

  // ceiling joists, and a lamp over each half of the floor
  for (let z = -4.5; z < 6; z += 1.5) k.box(11, 2.84, z, 13.8, 0.16, 0.12, OAK, 'planks');
  for (const x of [7.5, 14.5]) { warm.push([x, 2.5, 0]); k.box(x, 2.72, 0, 1.5, 0.1, 0.34, IRON, 'grunge'); lit.push([x, 2.69, 0, 1.36, 0.03, 0.24]); }
  desk(L); flareBench(L);
}

function roof(L: Level) {
  const k = L.kit, A = 0.235, sheet = 0x3f474b;
  L.box(3.9, 18.1, 3, 3.1, -6.1, 6.1, mat(0x5d5a4e, 'planks'), false);
  for (const s of [-1, 1]) {
    k.box(11, 3.8, s * 3.2, 15, 0.1, 6.66, sheet, 'grunge', { rx: s * A });
    for (let i = 0; i < 16; i++) k.box(3.6 + i * 0.987, 3.89, s * 3.2, 0.07, 0.05, 6.66, dim(sheet, 0.8), 'grunge', { rx: s * A });
    k.box(11, 2.96, s * 6.42, 15, 0.14, 0.16, IRON, 'grunge');                                          // gutters
    for (const x of [3.86, 18.14]) k.box(x, 0, s * 6.16, 0.1, 3, 0.1, IRON, 'grunge');
    // gable
    const x = 11 + s * 7.08, g = new THREE.BufferGeometry(), v = s > 0 ? [x, 3, 6.1, x, 3, -6.1, x, 4.55, 0] : [x, 3, -6.1, x, 3, 6.1, x, 4.55, 0];
    g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 6, 0, 3, 0.8], 2)); g.computeVertexNormals(); k.add(g, 0, 0, 0, BRICK, 'grunge');
  }
  k.box(11, 4.56, 0, 15, 0.1, 0.4, IRON, 'grunge');
}

function outside(L: Level) {
  const k = L.kit, stone = dim(CONCRETE, 0.75);
  // plinth and corner piers, broken at the door
  for (const z of [-6.13, 6.13]) for (const [a, b] of z > 0 ? [[3.9, 10.1], [11.9, 18.1]] : [[3.9, 18.1]]) k.box((a + b) / 2, 0, z, b - a, 0.5, 0.06, stone, 'grunge');
  for (const x of [3.87, 18.13]) k.box(x, 0, 0, 0.06, 0.5, 12.2, stone, 'grunge');
  for (const x of [3.95, 18.05]) for (const z of [-6.05, 6.05]) k.box(x, 0, z, 0.24, 3, 0.24, stone, 'grunge');
  // two lit windows each side of the door, barred, with a sill
  const glass: number[][] = [];
  for (const x of [6.5, 15.5]) for (const s of [-1, 1]) {
    const z = 6 + s * 0.11; glass.push([x, 1.2, z, 1.8, 1.1, 0.02]);
    for (const u of [-0.95, 0.95]) k.box(x + u, 1.12, z, 0.1, 1.26, 0.09, OAK, 'planks'); k.box(x, 1.08, z + s * 0.03, 2.1, 0.12, 0.16, OAK, 'planks'); k.box(x, 2.3, z, 2.1, 0.1, 0.1, OAK, 'planks');
    for (let i = 0; i < 5; i++) k.box(x - 0.6 + i * 0.3, 1.2, z + s * 0.03, 0.03, 1.1, 0.03, IRON); k.box(x, 1.74, z + s * 0.02, 1.8, 0.05, 0.04, OAK);
  }
  // the gable to the quay: three high windows boarded from inside, brick piers between them, and the shed's number
  for (const x of [3.9, 18.1]) {
    const s = x > 11 ? 1 : -1, f = x + s * 0.03;
    for (const z of [-2, 2]) k.box(f, 0.5, z, 0.12, 2.6, 0.36, dim(BRICK, 0.8), 'grunge');
    for (const z of [-4, 0, 4]) { k.box(f, 1.5, z, 0.04, 1, 1.5, 0x1b242a); for (const u of [-0.8, 0.8]) k.box(f + s * 0.02, 1.42, z + u, 0.1, 1.16, 0.1, OAK, 'planks'); for (const y of [1.4, 2.5]) k.box(f + s * 0.03, y, z, 0.14, 0.1, 1.8, OAK, 'planks'); for (const [y, r] of [[1.66, 0.05], [2.02, -0.04], [2.3, 0.02]]) k.box(f + s * 0.035, y, z, 0.03, 0.17, 1.46, WOOD, 'planks', { rx: r }); }
    digits(k, s > 0 ? '+x' : '-x', x + s * 0.01, 3.62, 0, 0.72, '4', WASH);
  }
  glow(L.group, lamp(0x5d5134, 0x8a6a34, 0.75), glass);
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(4, 0.5), signMaterial('CUSTOMS', 0.5)); sign.position.set(11, 2.68, 6.17); L.group.add(sign);
  k.box(11, 2.4, 6.13, 4.12, 0.56, 0.06, IRON, 'grunge');
  // along the south wall, clear of the door
  pallet(L, 6.5, 6.75, 'crate', 1); pallet(L, 15.5, 6.75, 'sacks', 1); drum(L, 17.6, 6.5, 0x55603e); drum(L, 16.9, 6.5, 0x7a3a26); drum(L, 4.4, 6.5, 0x31566a); drum(L, 5.1, 6.5, 0x31566a);
  // hand truck leaning by the door
  for (const s of [-0.18, 0.18]) k.box(8.6 + s, 0.08, 6.34, 0.05, 1.35, 0.05, 0x6b2a26, 'grunge', { rx: -0.12 }); for (const y of [0.4, 0.8, 1.2]) k.box(8.6, y, 6.36 - y * 0.03, 0.36, 0.04, 0.04, 0x6b2a26); k.box(8.6, 0.03, 6.52, 0.44, 0.03, 0.26, STEEL); L.solid(8.35, 8.85, 1.4, 6.14, 6.66);
}

/** Two counters in line, with the way through on the door's axis. A bench stands under each window. */
function counters(L: Level) {
  const k = L.kit;
  for (const s of [-1, 1]) {
    const a = 11 + s * 1.7, b = 11 + s * 6.9, c = (a + b) / 2, w = Math.abs(b - a);
    L.solid(Math.min(a, b), Math.max(a, b), 1.02, 2.6, 3.35);
    k.box(c, 0, 2.98, w, 0.1, 0.63, SOOT); k.box(c, 0.1, 2.98, w - 0.02, 0.84, 0.69, GREEN, 'grunge'); k.box(c, 0.94, 2.975, w, 0.08, 0.75, TOP, 'planks');
    for (let i = 0; i < 4; i++) for (const z of [2.625, 3.335]) k.box(c + (i - 1.5) * w / 4, 0.2, z, w / 4 - 0.16, 0.62, 0.03, dim(GREEN, 1.25), 'grunge');
    k.box(a + s * 0.05, 0, 2.975, 0.1, 0.95, 0.74, OAK, 'planks');
    const x = 11 + s * 4.5; L.solid(x - 1.2, x + 1.2, 0.48, 5.42, 5.88);
    k.box(x, 0.4, 5.65, 2.4, 0.07, 0.44, TOP, 'planks'); for (const u of [-1.05, 0, 1.05]) k.box(x + u, 0, 5.65, 0.08, 0.4, 0.38, OAK, 'planks');
  }
  // West: parcel scales, a ledger. East: stamp rack, forms, a shaded lamp gone dark.
  const y = 1.02;
  k.box(6.5, y, 2.95, 0.5, 0.1, 0.4, IRON, 'grunge'); k.box(6.5, y + 0.1, 3.05, 0.06, 0.34, 0.06, IRON); k.add(new THREE.CylinderGeometry(0.2, 0.2, 0.08, 14).rotateX(Math.PI / 2), 6.5, y + 0.52, 3.05, 0x9a9078, 'grunge'); k.box(6.5, y + 0.44, 3.0, 0.02, 0.16, 0.01, SOOT);
  k.box(6.5, y + 0.1, 2.85, 0.44, 0.03, 0.3, STEEL, 'grunge');
  k.box(8.1, y, 2.95, 0.56, 0.05, 0.4, 0x4a2f2a, 'grunge'); k.box(8.1, y + 0.05, 2.95, 0.5, 0.015, 0.36, P.linen); k.box(8.1, y + 0.05, 2.95, 0.02, 0.02, 0.36, 0x7c725c);
  k.box(13.9, y, 2.95, 0.5, 0.24, 0.24, OAK, 'planks'); for (const u of [-0.16, 0, 0.16]) { k.box(13.9 + u, y + 0.24, 2.95, 0.07, 0.08, 0.07, SOOT); k.box(13.9 + u, y + 0.32, 2.95, 0.045, 0.06, 0.045, 0x7a3a26); }
  for (const [u, r] of [[0, 0], [0.42, 0.06]]) for (let i = 0; i < 2; i++) k.box(15.1 + u, y + i * 0.02, 2.95, 0.3, 0.02, 0.4, i ? P.linen : 0x9a927a, 'flat', { ry: r + i * 0.05 });
  k.rings(16.9, y, 2.95, [[0, 0.26, 0.26], [0.04, 0.26, 0.26], [0.05, 0.06, 0.06], [0.36, 0.06, 0.06]], IRON, 'grunge', 0.4); k.rings(16.9, y + 0.34, 2.95, [[0, 0.4, 0.4], [0.18, 0.2, 0.2]], GREEN, 'grunge', 0.5);
}

/** Racks against both side walls, pallets square to the scales in the middle, crates in the far corner. */
function goods(L: Level) {
  const k = L.kit;
  for (const s of [-1, 1]) {
    const x = 11 + s * 6.43, zs = s < 0 ? [-1.5, 0.9] : [-3.9, -1.5, 0.9];
    for (const z of zs) {
      for (const u of [-0.4, 0.4]) for (const v of [-1.15, 1.15]) k.box(x + u, 0, z + v, 0.07, 2.1, 0.07, STEEL, 'grunge');
      [0.12, 0.8, 1.48].forEach((y, r) => {
        k.box(x, y, z, 0.86, 0.06, 2.36, WOOD, 'planks');
        for (let i = 0; i < 3; i++) { const v = z + (i - 1) * 0.76, t = (i * 2 + r + Math.round(z + 4)) % 4;
          if (t === 3) continue;
          if (t === 0) { k.soft(x, y + 0.06, v, 0.66, 0.24, 0.6, 0x7d7054, 'boucle', 0.08); k.soft(x - s * 0.02, y + 0.29, v, 0.6, 0.2, 0.54, 0x8c7d5c, 'boucle', 0.08); }
          else { const h = t === 1 ? 0.46 : 0.36, c = t === 1 ? 0x6d5738 : 0x5b6a5a; k.box(x, y + 0.06, v, 0.66, h, 0.62, c, 'planks'); for (const q of [-0.24, 0.24]) k.box(x - s * 0.335, y + 0.06, v + q, 0.015, h, 0.08, dim(c, 0.65), 'planks'); k.box(x - s * 0.34, y + 0.2, v, 0.012, 0.16, 0.22, 0xa39a80); }
        }
      });
    }
    const a = Math.min(...zs) - 1.19, b = Math.max(...zs) + 1.19; L.solid(x - 0.44, x + 0.47, 2.1, a, b);
  }
  // platform scales: a plate let into the floor and a dial on a post
  k.box(11, 0.004, -0.6, 1.5, 0.05, 1.5, STEEL, 'grunge'); k.box(11, 0.054, -0.6, 1.3, 0.006, 1.3, dim(STEEL, 0.75), 'tiles');
  k.box(11, 0, -1.55, 0.4, 0.12, 0.3, IRON, 'grunge'); k.box(11, 0.12, -1.55, 0.14, 1.15, 0.12, GREEN, 'grunge'); k.add(new THREE.CylinderGeometry(0.34, 0.34, 0.16, 18).rotateX(Math.PI / 2), 11, 1.55, -1.55, GREEN, 'grunge'); k.add(new THREE.CircleGeometry(0.28, 18), 11, 1.55, -1.465, 0xa89f86); k.box(11.05, 1.5, -1.46, 0.02, 0.24, 0.006, SOOT, 'flat', { rz: -0.5 });
  L.solid(10.76, 11.24, 1.85, -1.7, -1.4);
  pallet(L, 8, -1.5, 'sacks', 2); pallet(L, 8, 0.6, 'crate', 1); pallet(L, 14, -1.5, 'crate', 1); pallet(L, 14, 0.6, 'sacks', 1);
  pallet(L, 14.4, -5.38, 'crate', 2); pallet(L, 15.75, -5.38, 'sacks', 2);
}

/** Desk under the harbour chart, on the door's axis, a cabinet either side. */
function desk(L: Level) {
  const k = L.kit, W = -5.88;
  L.solid(10, 12, 0.78, W, -5.08); L.solid(10.72, 11.28, 0.95, -4.98, -4.44);
  k.box(11, 0.72, -5.48, 2, 0.06, 0.8, TOP, 'planks'); for (const s of [-1, 1]) { k.box(11 + s * 0.72, 0, -5.48, 0.5, 0.72, 0.72, OAK, 'planks'); for (const y of [0.1, 0.3, 0.5]) { k.box(11 + s * 0.72, y, -5.11, 0.44, 0.17, 0.02, TOP, 'planks'); k.box(11 + s * 0.72, y + 0.08, -5.095, 0.12, 0.025, 0.02, STEEL); } }
  k.box(11, 0.4, -5.8, 0.94, 0.32, 0.04, OAK, 'planks');
  k.box(11, 0.44, -4.71, 0.5, 0.06, 0.48, 0x4b2f26, 'fabric'); for (const a of [-0.2, 0.2]) for (const b of [-0.18, 0.18]) k.box(11 + a, 0, -4.71 + b, 0.05, 0.44, 0.05, OAK); k.box(11, 0.62, -4.48, 0.48, 0.32, 0.05, OAK, 'planks'); for (const a of [-0.2, 0.2]) k.box(11 + a, 0.5, -4.48, 0.05, 0.44, 0.05, OAK);
  k.box(11, 0.78, -5.4, 0.5, 0.012, 0.36, P.linen); k.box(10.35, 0.78, -5.55, 0.3, 0.16, 0.36, 0x54503f, 'grunge'); k.box(11.7, 0.78, -5.6, 0.34, 0.1, 0.22, SOOT); k.box(11.7, 0.88, -5.6, 0.4, 0.05, 0.08, SOOT);
  for (const s of [-1, 1]) { const x = 11 + s * 1.4; L.solid(x - 0.3, x + 0.3, 1.36, W, -5.36); k.box(x, 0, -5.63, 0.58, 1.34, 0.5, 0x4d5a55, 'grunge'); for (let i = 0; i < 4; i++) { k.box(x, 0.06 + i * 0.32, -5.37, 0.5, 0.28, 0.02, 0x5b6a63, 'grunge'); k.box(x, 0.2 + i * 0.32, -5.355, 0.16, 0.03, 0.02, STEEL); } }
  // chart of the harbour, tide table and two notices
  k.picture('+z', 11, 2.06, W, 2.3, 1.2, OAK, 0x4a6470, [[0, 0.46, 0, 0.34, 0x8f8a6c], [0.34, 1, 0, 0.2, 0x8f8a6c], [0.6, 0.68, 0.2, 0.62, 0x6d5738], [0.2, 0.9, 0.78, 0.8, 0x9aa4a0], [0.74, 0.78, 0.5, 0.56, 0x7a3a26]]);
  k.picture('+z', 13.4, 1.98, W, 0.62, 0.86, OAK, 0x9a927a, [[0.1, 0.9, 0.82, 0.92, 0x35474b], ...[0, 1, 2, 3, 4].map((i) => [0.1, i % 2 ? 0.7 : 0.88, 0.62 - i * 0.13, 0.67 - i * 0.13, 0x6a6452] as [number, number, number, number, number])]);
  k.picture('+z', 8.6, 1.98, W, 0.62, 0.86, OAK, 0x9a927a, [[0, 1, 0.7, 1, 0x7a3a26], [0.15, 0.85, 0.2, 0.55, 0x4a4a40]]);
  k.picture('+x', 4.12, 1.95, 4.4, 1, 0.7, OAK, 0x35474b, [[0.1, 0.9, 0.55, 0.85, 0x9a927a], [0.1, 0.6, 0.2, 0.32, 0x9a927a]]);
  k.picture('-x', 17.88, 1.95, 4.4, 1, 0.7, OAK, 0x9a927a, [[0.08, 0.42, 0.15, 0.85, 0x5a7078], [0.52, 0.92, 0.66, 0.78, 0x6a6452], [0.52, 0.8, 0.44, 0.54, 0x6a6452]]);
}

/** Work bench in the corner. The space round HARBOUR_AT.flare is left bare, between two chalked lines. */
function flareBench(L: Level) {
  const k = L.kit, [fx, fz] = HARBOUR_AT.flare, x0 = 4.12, x1 = 8.02, z0 = -5.88, z1 = -4.62, c = (x0 + x1) / 2, d = (z0 + z1) / 2;
  L.solid(x0, x1, FLARE_Y, z0, z1);
  k.box(c, FLARE_Y - 0.08, d, x1 - x0, 0.08, z1 - z0, TOP, 'planks'); k.box(c, FLARE_Y - 0.22, z1 - 0.05, x1 - x0 - 0.1, 0.14, 0.05, OAK, 'planks');
  for (const x of [x0 + 0.1, c, x1 - 0.1]) for (const z of [z0 + 0.1, z1 - 0.1]) k.box(x, 0, z, 0.12, FLARE_Y - 0.08, 0.12, OAK, 'planks');
  k.box(c, 0.2, d, x1 - x0 - 0.3, 0.05, z1 - z0 - 0.2, WOOD, 'planks'); for (const [x, w, col] of [[4.75, 0.7, 0x5b6a5a], [5.6, 0.6, 0x6d5738], [7.3, 0.8, 0x6d5738]]) k.box(x, 0.25, d, w, 0.36, 0.7, col, 'planks');
  k.box(fx, FLARE_Y, fz, 0.66, 0.004, 0.46, 0x7a3a26, 'grunge'); k.box(fx, FLARE_Y + 0.003, fz, 0.58, 0.003, 0.38, dim(TOP, 0.9), 'planks');
  // vice, tins and a coil at the back
  k.box(4.6, FLARE_Y, -5, 0.2, 0.2, 0.34, IRON, 'grunge'); k.box(4.6, FLARE_Y + 0.08, -4.76, 0.05, 0.05, 0.2, STEEL);
  for (const [x, col] of [[7.35, 0x31566a], [7.55, 0x7a3a26], [7.75, 0x9a7c2e]]) k.add(new THREE.CylinderGeometry(0.08, 0.08, 0.2, 10), x, FLARE_Y + 0.1, -5.7, col, 'grunge');
  k.box(6.2, 1.5, z0 + 0.02, 2.4, 0.9, 0.03, 0x4c3a25, 'planks'); for (const [u, h, w, col] of [[-0.95, 0.5, 0.06, STEEL], [-0.75, 0.42, 0.1, IRON], [-0.5, 0.55, 0.05, 0x7a3a26], [0.55, 0.4, 0.12, STEEL], [0.8, 0.52, 0.05, 0x7a3a26], [1, 0.46, 0.07, IRON]]) k.box(6.2 + u, 2.3 - h, z0 + 0.06, w, h, 0.03, col, 'grunge');
  for (const s of [-1, 1]) k.box(6.2, 1.86 + s * 0.17, z0 + 0.042, 0.7, 0.03, 0.01, 0x7a3a26); 
}
