import * as THREE from 'three';
import type { Level } from '../level';
import type { Kit } from '../interiors/kit';
import { blockade, box, bollard, BOX_H, containers, dim, drum, glow, IRON, leaf, lamp, local, mast, pallet, patch, puddle, reel, RUBBER, SOOT, STEEL, YELLOW, CONCRETE, type Can } from './harbour-parts';

const RED = 0x6f3528, BLUE = 0x2f4d62, GREEN = 0x3d5a47, OCHRE = 0x84682f, GREY = 0x5c6264, TEAL = 0x2f5b5a;

/**
 * Container yard, x 0..40, z 8..28. Two rows of boxes with a cross lane between them.
 * West lane x 7.7..10.4, two middle lanes either side of an open box, and the quay side east of x 34.2.
 * The crane stands over the middle lanes.
 */
const CANS: Can[] = [
  // front row, z 19.2..25.2
  { x: 1.6, z: 22.2, along: 'z', colors: [RED, GREY], no: '4071', door: '+z' }, { x: 4.05, z: 22.2, along: 'z', colors: [BLUE], no: '2618', door: '+z' }, { x: 6.5, z: 22.2, along: 'z', colors: [GREEN, OCHRE], no: '5530', door: '-z' },
  { x: 11.6, z: 22.2, along: 'z', colors: [GREY], no: '1846', door: '+z' }, { x: 14.05, z: 22.2, along: 'z', colors: [TEAL, RED], no: '7302', door: '+z' }, { x: 16.5, z: 22.2, along: 'z', colors: [OCHRE], no: '3925', door: '+z' },
  { x: 23.5, z: 22.2, along: 'z', colors: [RED], no: '6114', door: '+z', open: ['+z', '-z'] },
  { x: 30.5, z: 22.2, along: 'z', colors: [BLUE, GREEN], no: '8057', door: '+z' }, { x: 32.95, z: 22.2, along: 'z', colors: [GREY], no: '2290', door: '+z' },
  // back row, z 10.4..16.4
  { x: 3.4, z: 11.6, along: 'x', colors: [TEAL, GREY], no: '9143', door: '+x' }, { x: 3.4, z: 14.05, along: 'x', colors: [OCHRE], no: '4486', door: '+x' },
  { x: 11.6, z: 13.4, along: 'z', colors: [BLUE], no: '3371', door: '+z', open: ['+z', '-z'] }, { x: 14.05, z: 13.4, along: 'z', colors: [RED, BLUE], no: '6625', door: '-z' }, { x: 16.5, z: 13.4, along: 'z', colors: [GREEN], no: '1709', door: '-z' },
  { x: 30.5, z: 13.4, along: 'z', colors: [GREY], no: '5248', door: '+z', open: ['+z'] }, { x: 32.95, z: 13.4, along: 'z', colors: [TEAL, OCHRE], no: '7864', door: '-z' },
];

export function buildYard(L: Level, warm: [number, number, number][], red: [number, number, number][], lit: number[][], alarm: number[][]) {
  const k = L.kit;
  containers(L, CANS);
  openDoors(L);
  crane(L, lit, alarm); red.push([19.4, 3.6, 14.2], [27.6, 3.6, 21.4]);
  forklift(L, 23.5, 12.9);
  ground(k);

  // Checkpoint blocks between the road and the yard, open in front of each lane.
  blockade(L, 'x', 29, 0.4, 7.6); blockade(L, 'x', 29, 10.6, 18.6); blockade(L, 'x', 29, 27.6, 34.6);
  warm.push(mast(L, 18.9, 29, 0, 1, lit), mast(L, 27.3, 29, 0, 1, lit), mast(L, 15.28, 16.6, 0, 0.9, lit), mast(L, 34.35, 15.9, 0.9, 0, lit));

  // Goods stand against the boxes, never out in a lane.
  pallet(L, 7, 11.6, 'sacks', 2, 'z'); pallet(L, 7, 14.05, 'crate', 1, 'z');
  drum(L, 0.7, 15.62, 0x31566a); drum(L, 1.35, 15.62, 0x7a3a26); pallet(L, 2.7, 15.8, 'drums'); pallet(L, 4.2, 15.8, 'empty', 2);
  pallet(L, 16.5, 25.75, 'crate', 1); pallet(L, 14.05, 25.75, 'sacks', 1); pallet(L, 1.6, 25.75, 'empty', 1); pallet(L, 4.05, 25.75, 'drums');
  pallet(L, 28.75, 11.2, 'sacks', 1, 'z'); pallet(L, 30.5, 9.85, 'crate', 1);
  for (const [z, c] of [[20, SOOT], [21.6, 0x5a3a22], [23.2, SOOT]]) reel(L, 34.7, z, 'x', c);
  pallet(L, 34.75, 11.2, 'fish', 1, 'z'); pallet(L, 34.75, 12.6, 'fish', 2, 'z');
  for (const z of [12, 18, 24, 30]) bollard(L, 39.1, z, 1, 0, z !== 18);
}

/** The leaves of the boxes that stand open, folded flat out of the way. */
function openDoors(L: Level) {
  const k = L.kit, hang = (x: number, z: number, ry: number, color: number) => leaf(local(k, x, z, ry), 0, 0, 0.09, dim(color, 0.62), color), H = BOX_H;
  // The middle box: all four leaves lie along its own sides.
  for (const s of [-1, 1]) for (const e of [-1, 1]) hang(23.5 + s * 1.2, 22.2 + e * 2.42, s * Math.PI / 2, RED);
  L.solid(22.13, 22.3, H, 19.2, 20.32); L.solid(22.13, 22.3, H, 24.08, 25.2); L.solid(24.7, 24.87, H, 19.2, 20.32); L.solid(24.7, 24.87, H, 24.08, 25.2);
  // The one behind it on the west lane has a neighbour: that side's leaf lies across the neighbour's end.
  for (const e of [-1, 1]) { hang(10.4, 13.4 + e * 2.42, -Math.PI / 2, BLUE); hang(13.4, 13.4 + e * 3.02, e > 0 ? 0 : Math.PI, BLUE); }
  L.solid(10.23, 10.4, H, 10.4, 11.52); L.solid(10.23, 10.4, H, 15.28, 16.4); L.solid(12.8, 14, H, 10.2, 10.4); L.solid(12.8, 14, H, 16.4, 16.6);
  hang(29.3, 15.82, -Math.PI / 2, GREY); hang(32.3, 16.42, 0, GREY); L.solid(29.13, 29.3, H, 15.28, 16.4); L.solid(31.7, 32.9, H, 16.4, 16.6);
}

/** Yard crane on rails over the middle lanes, with a box hanging in its slings. */
function crane(L: Level, lit: number[][], alarm: number[][]) {
  const k = L.kit, X = [18.3, 28.7], Z = [14.2, 21.4], P = 0x8a6426, D = dim(P, 0.6), H = 9.4, mz = 17.8;
  for (const x of X) {
    for (const z of Z) {
      k.box(x, 0.02, z, 0.5, 0.34, 1.3, IRON, 'grunge'); for (const w of [-0.4, 0.4]) k.add(new THREE.CylinderGeometry(0.2, 0.2, 0.56, 12).rotateZ(Math.PI / 2), x, 0.21, z + w, SOOT, 'grunge');
      k.box(x, 0.36, z, 0.62, 0.4, 0.8, YELLOW, 'grunge'); for (const y of [0.42, 0.6]) k.box(x, y, z, 0.64, 0.07, 0.82, SOOT);
      k.box(x, 0.76, z, 0.46, H - 0.76, 0.46, P, 'grunge'); for (const y of [2.6, 5.2, 7.8]) k.box(x, y, z, 0.52, 0.12, 0.52, D, 'grunge');
      L.solid(x - 0.32, x + 0.32, 9, z - 0.65, z + 0.65);
    }
    const s = x < 23 ? -1 : 1;
    k.box(x, 3.5, mz, 0.36, 0.42, 6.8, P, 'grunge'); k.box(x, H, mz, 0.5, 0.6, 8, P, 'grunge');
    const len = Math.hypot(3.4, 5.3), a = Math.atan2(5.3, 3.4);
    for (const e of [-1, 1]) k.box(x, 3.9 + 2.65 - 0.09, mz + e * 1.7, 0.18, 0.18, len, D, 'grunge', { rx: e * a });
    // ladder up the south leg, on the outside
    for (const e of [-0.2, 0.2]) k.box(x + s * 0.36, 0.8, Z[1] + e, 0.05, H - 0.8, 0.05, STEEL); for (let y = 1.1; y < H; y += 0.42) k.box(x + s * 0.36, y, Z[1], 0.04, 0.04, 0.4, STEEL);
  }
  for (const z of [mz - 0.9, mz + 0.9]) { k.box(23.5, H + 0.6, z, 14.4, 0.85, 0.34, P, 'grunge'); k.box(23.5, H + 1.45, z, 14.4, 0.08, 0.5, D, 'grunge'); for (let i = 0; i < 9; i++) k.box(17.1 + i * 1.6, H + 0.6, z, 0.1, 0.85, 0.4, D, 'grunge'); }
  for (const x of [16.5, 30.5]) k.box(x, H + 0.75, mz, 0.3, 0.6, 1.6, D, 'grunge');
  // number on the beam, trolley, the driver's cabin under it, slings and the box
  k.box(23.5, H + 1.5, mz, 2.6, 0.5, 2.6, IRON, 'grunge'); k.box(23.5, H + 2, mz, 1.6, 0.7, 1.4, GREY, 'grunge');
  k.box(26.6, H - 1.5, mz, 1.6, 2, 1.7, GREY, 'grunge'); k.box(26.6, H - 1.1, mz, 1.64, 0.9, 1.74, 0x1b252d); k.box(26.6, H - 1.62, mz, 1.7, 0.12, 1.8, D, 'grunge');
  for (const a of [-1.6, 1.6]) for (const b of [-0.8, 0.8]) k.box(23.5 + a * 0.75, 7.5, mz + b, 0.05, H + 1.5 - 7.5, 0.05, SOOT);
  k.box(23.5, 7.3, mz, 5.4, 0.24, 0.5, YELLOW, 'grunge'); for (const a of [-2.7, 2.7]) k.box(23.5 + a, 7.24, mz, 0.24, 0.3, 2.3, YELLOW, 'grunge');
  box(k, 23.5, 4.62, mz, 'x', OCHRE, () => true, '+x', '9918'); k.add(new THREE.PlaneGeometry(5.9, 2.3), 23.5, 4.64, mz, 0x33290f, 'grunge', { rx: Math.PI / 2 });
  for (const x of X) for (const z of Z) alarm.push([x, H + 0.6, z, 0.22, 0.2, 0.22]);
  alarm.push([18.62, 3.6, 14.2, 0.16, 0.24, 0.16], [28.38, 3.6, 21.4, 0.16, 0.24, 0.16]);
  lit.push([26.6, H - 0.95, mz + 0.875, 1.1, 0.3, 0.02]);
}

function forklift(L: Level, x: number, z: number) {
  // forks to the south, a pallet of sacks still on them
  const k = L.kit, o = local(k, x, z, 0), C = 0x9a6a24;
  o.box(0, 0.24, -0.35, 1.1, 0.5, 1.9, C, 'grunge'); o.box(0, 0.74, -0.95, 1.1, 0.5, 0.7, dim(C, 0.7), 'grunge'); o.box(0, 0.74, 0.35, 0.9, 0.34, 0.3, SOOT, 'grunge'); o.box(0, 0.74, -0.35, 0.5, 0.14, 0.5, RUBBER, 'fabric'); o.box(0, 0.86, -0.6, 0.5, 0.5, 0.1, RUBBER, 'fabric');
  for (const a of [-0.5, 0.5]) { o.box(a, 1.2, -1.15, 0.07, 0.95, 0.07, IRON); o.box(a, 0.74, 0.5, 0.07, 1.41, 0.07, IRON); o.box(a * 0.72, 0.12, 0.72, 0.1, 2.2, 0.14, IRON, 'grunge'); o.box(a * 0.5, 0.1, 1.32, 0.12, 0.05, 1.1, STEEL); }
  o.box(0, 2.13, -0.33, 1.08, 0.07, 1.75, IRON, 'grunge'); for (const y of [0.5, 1.2, 2.2]) o.box(0, y, 0.72, 0.72, 0.1, 0.08, IRON, 'grunge'); o.box(0, 0.98, 0.36, 0.34, 0.05, 0.05, SOOT, 'flat', 0.5);
  for (const a of [-0.5, 0.5]) for (const [b, r] of [[0.3, 0.32], [-0.95, 0.26]]) { o.geo(new THREE.CylinderGeometry(r, r, 0.22, 14).rotateZ(Math.PI / 2), a, r, b, RUBBER, 'grunge'); o.geo(new THREE.CylinderGeometry(r * 0.5, r * 0.5, 0.24, 10).rotateZ(Math.PI / 2), a, r, b, YELLOW, 'grunge'); }
  L.solid(x - 0.62, x + 0.62, 2.2, z - 1.32, z + 0.8);
  pallet(L, x, z + 1.4, 'sacks', 1);
}

/** Paint, rails, water and oil on the concrete. */
function ground(k: Kit) {
  // slabs poured at different times
  for (let i = 0; i < 8; i++) for (let j = 0; j < 7; j++) { const t = (i * 5 + j * 3) % 7; if (t < 4) patch(k, i * 5 + 0.03, i * 5 + 4.97, -9.8 + j * 5 + 0.03 + (j > 3 ? 0.2 : 0), -9.8 + j * 5 + 4.97, dim(0x4d5152, 0.86 + t * 0.07), 0.002); }
  for (const x of [18.3, 28.7]) { patch(k, x - 0.32, x + 0.32, 7.6, 28.2, 0x33373a, 0.004); for (const s of [-0.09, 0.09]) k.box(x + s, 0, 17.9, 0.05, 0.02, 20.6, STEEL, 'grunge'); for (const z of [7.6, 28.15]) k.box(x, 0, z, 0.5, 0.24, 0.2, YELLOW, 'grunge'); }
  // lane edges and the bay lines
  const line = (x0: number, x1: number, z0: number, z1: number) => patch(k, x0, x1, z0, z1, 0x8a743a, 0.005);
  for (const x of [7.85, 10.2]) { line(x, x + 0.1, 19.2, 25.2); if (x > 8) line(x, x + 0.1, 11.6, 15.2); }
  for (const x of [18.85, 28.05]) for (const z of [10.6, 13, 15.4, 19.4, 21.8, 24.2]) line(x, x + 0.1, z, z + 1.4);
  for (const z of [16.75, 18.75]) for (let x = 1; x < 17; x += 2.4) line(x, x + 1.4, z, z + 0.1);
  line(35.6, 35.7, 8, 28); line(34.4, 39.4, 27.9, 28);
  // where the hook comes down
  for (let i = 0; i < 6; i++) k.box(20.9 + i * 1.04, 0.003, 17.8, 0.2, 0.004, 1.6, 0x8a743a, 'grunge', { ry: 0.6 });
  for (const [x, z, a, b] of [[9.1, 20.6, 0.8, 1.5], [8.8, 9.3, 1.6, 0.6], [20.4, 24.4, 0.9, 1.4], [26.6, 17.9, 1.5, 0.8], [36.9, 21, 0.9, 2], [20.6, 11.8, 1.1, 0.7], [14, 27, 1.8, 0.6], [31.4, 26.7, 1.6, 0.6], [5.2, 17.8, 1.7, 0.6], [23.4, 27.2, 1.4, 0.55], [37.4, 10, 1, 0.7], [27, 7.2, 1.5, 0.8], [15.6, 8.8, 1.2, 0.7], [22.6, 6.6, 0.7, 0.4]]) puddle(k, x, z, a, b);
  for (const [x, z, a, b] of [[23.3, 10.6, 0.5, 0.35], [31, 30.2, 0.7, 0.4], [9.4, 17.5, 0.35, 0.5]]) puddle(k, x, z, a, b, 0x1b1c1e, 0.006);
}

/** South strip: the end of the road, its gate, the fences and what was left at the kerb. */
export function buildRoadEnd(L: Level) {
  const k = L.kit, FENCE = 0x3d4649, W = 0.2;
  // steel sheet fence west and south, on posts
  const fence = (axis: 'x' | 'z', at: number, from: number, to: number) => {
    const n = Math.max(1, Math.round((to - from) / 3)), s = (to - from) / n, mid = (from + to) / 2, wide = to - from;
    if (axis === 'z') { k.box(at, 0, mid, 0.08, 2.7, wide, FENCE, 'grunge'); for (const y of [0.35, 1.4, 2.4]) k.box(at + 0.07, y, mid, 0.07, 0.12, wide, dim(FENCE, 0.7), 'grunge'); L.solid(at - W, at + W / 2, 2.7, from, to); }
    else { k.box(mid, 0, at, wide, 2.7, 0.08, FENCE, 'grunge'); for (const y of [0.35, 1.4, 2.4]) k.box(mid, y, at - 0.07, wide, 0.12, 0.07, dim(FENCE, 0.7), 'grunge'); L.solid(from, to, 2.7, at - W / 2, at + W); }
    for (let i = 0; i <= n; i++) { const p = from + s * i; k.box(axis === 'z' ? at + 0.06 : p, 0, axis === 'z' ? p : at - 0.06, 0.16, 2.9, 0.16, IRON, 'grunge'); }
  };
  fence('z', 0.05, -10, 31.4); fence('z', 0.05, 35.4, 35.9); fence('x', 35.95, 0, 40.2);
  // the road gate, shut and chained
  for (const z of [31.4, 35.4]) k.box(0.1, 0, z, 0.3, 3, 0.3, CONCRETE, 'grunge');
  for (const s of [-1, 1]) { const c = 33.4 + s * 0.95; for (const y of [0.15, 1.3, 2.4]) k.box(0.1, y, c, 0.08, 0.1, 1.76, STEEL, 'grunge'); for (let i = 0; i < 9; i++) k.box(0.1, 0.15, c - 0.84 + i * 0.21, 0.045, 2.35, 0.045, STEEL); }
  k.box(0.17, 1.05, 33.4, 0.06, 0.1, 0.5, 0x8a6c34); k.box(0.2, 0.9, 33.4, 0.07, 0.16, 0.13, 0x8a6c34); L.solid(-0.2, 0.2, 2.6, 31.4, 35.4);
  // road surface, centre dashes and kerb
  patch(k, 0.3, 37.2, 31.7, 35.8, 0x33363a, 0.003); for (let x = 1.5; x < 36; x += 3) if (x < 17 || x > 26) patch(k, x, x + 1.5, 33.7, 33.82, 0x9a957c, 0.006);
  for (let x = 0.4; x < 37; x += 2) if (x < 18 || x > 26) k.box(x + 1, 0, 31.6, 1.96, 0.06, 0.2, CONCRETE, 'grunge');
  blockade(L, 'z', 37.5, 31.4, 35.4);
  L.car(9.4, 34.3, true, 0x54585e, 'wreck'); L.car(31.6, 34.2, true, 0x6b2a26, 'wagon', true); 
  // stop line and the arrow into the yard
  patch(k, 35.6, 35.9, 31.9, 35.6, 0x9a957c, 0.006);
  puddle(k, 14.6, 32.8, 1.6, 0.7); puddle(k, 28, 31, 1.1, 0.5); puddle(k, 38.6, 32.6, 0.6, 1.4); puddle(k, 3.6, 30.3, 1.4, 0.6);
  drum(L, 39.1, 34.9, 0x7a3a26); drum(L, 38.4, 35.4, 0x31566a); drum(L, 39.1, 35.5, 0x31566a);
  pallet(L, 0.8, 30.05, 'empty', 2, 'z');
}

/**
 * Stand-in for the minibus that brought everybody, nose to the east. To be replaced by one call:
 * `minibus(L, cx, cz)` from interiors/bus.ts. Hit box included.
 */
export function parkBus(L: Level, cx: number, cz: number) {
  const k = L.kit, W = 6.2, D = 2.2, CREAM = 0xb9ae8c, DARK = 0x15191c;
  L.solid(cx - W / 2, cx + W / 2, 2.6, cz - D / 2, cz + D / 2);
  k.box(cx, 0.22, cz, W - 0.1, 0.2, D - 0.2, DARK); k.box(cx, 0.4, cz, W, 0.72, D, 0x2f5146, 'grunge'); k.box(cx, 1.12, cz, W + 0.02, 0.07, D + 0.02, CREAM);
  k.box(cx, 1.19, cz, W - 0.04, 0.86, D - 0.06, 0x1c2a33); k.box(cx, 2.05, cz, W, 0.38, D, CREAM, 'grunge');
  for (const u of [-3.05, -1.9, -0.7, 0.5, 1.6, 3.05]) for (const s of [-1, 1]) k.box(cx + u, 1.17, cz + s * 1.08, 0.1, 0.9, 0.06, CREAM, 'grunge');
  for (const u of [-1.95, 1.35]) for (const s of [-1, 1]) k.add(new THREE.CylinderGeometry(0.4, 0.4, 0.24, 14).rotateX(Math.PI / 2), cx + u, 0.4, cz + s * 1.02, DARK, 'grunge');
}

/** Dark town behind the fences to the west and south: a few lit windows, no more. */
export function buildTown(L: Level) {
  const wall = L.kit, B = [[-14, 6, 12, 11, 9], [-15, 20, 14, 12, 13], [-16, 36, 14, 16, 8], [-13, -4, 10, 7, 7], [-34, 12, 16, 26, 20], [-6, 52, 16, 12, 12], [12, 50, 14, 10, 9], [28, 53, 15, 13, 15], [42, 50, 10, 9, 6], [8, 68, 24, 12, 22], [36, 70, 18, 12, 18]];
  const panes: number[][] = [];
  B.forEach(([x, z, w, d, h], i) => {
    wall.box(x, 0, z, w, h, d, [0x2b3238, 0x343230, 0x2d3634][i % 3], 'grunge'); wall.box(x, h, z, w + 0.5, 0.4, d + 0.5, 0x20262b, 'grunge');
    if (i % 2) wall.box(x + 1, h + 0.4, z, 2.4, 2.2, 2.4, 0x272d31, 'grunge'); else wall.box(x - 2, h + 0.4, z, 0.2, 4, 0.2, 0x20262b);
    // rows of blind windows on the side that faces the yard
    const west = x < -10, n = Math.floor((west ? d : w) / 2.4);
    for (let f = 0; f < Math.floor(h / 3); f++) for (let j = 0; j < n; j++) {
      const u = (j - (n - 1) / 2) * 2.3, y = 1.3 + f * 3, on = (i * 7 + f * 5 + j * 3) % 23 === 0, px = west ? x + w / 2 + 0.03 : x + u, pz = west ? z + u : z - d / 2 - 0.03, b = [px, y, pz, west ? 0.06 : 1, 1.3, west ? 1 : 0.06];
      if (on) panes.push(b); else if ((i + f + j) % 5) wall.box(b[0], b[1], b[2], b[3], b[4], b[5], 0x161d24);
    }
  });
  glow(L.group, lamp(0x8a6a38, 0xc08a40, 0.8), panes);
}
