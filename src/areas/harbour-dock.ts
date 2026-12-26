import * as THREE from 'three';
import type { Level } from '../level';
import { mat, uniqueMat } from '../materials';
import { Kit, type Finish } from '../interiors/kit';
import { Wall, sign } from './depot-parts';
import { bollard, coil, digits, dim, drum, IRON, pallet, patch, puddle, reel, ROPE, RUST, SOOT, STEEL, tyre, WOOD, YELLOW, CONCRETE } from './harbour-parts';
import { dinghy, nets, pot } from './harbour-quay';

const DECK = 0x6a5b45, BLUE = 0x2f5478, RED = 0x74302a, CREAM = 0xa8a48f, ORANGE = 0xb8562a, BONE = 0x9a927a;

/**
 * East of the yard, through two gaps in the kerb: a dry dock x 40..59.8, z -10..36, with a workboat on blocks down the middle of it,
 * and a fish pier x 44..56, z -32..-10 at its north end. Everything that stands here keeps to the edges, so there is a way round each side of the boat.
 */
export function buildDock(L: Level, alarm: number[][]) {
  const world = L.kit; L.kit = new Kit(L);
  L.box(40, 59.8, -2.2, 0, -10, 36, mat(0x4a4e50, 'grunge'), false);
  edges(L); floor(L); boat(L); dockside(L); pier(L, alarm); signs(L);
  L.kit.finish(); L.kit = world;
}

/** Pipe rail with a kick board, `from` to `to` along `axis`, and its hit box. */
function rail(L: Level, axis: 'x' | 'z', at: number, from: number, to: number, wood = false) {
  const k = L.kit, len = to - from, mid = (from + to) / 2, n = Math.max(1, Math.round(len / 2.6)), f: Finish = wood ? 'planks' : 'grunge', post = wood ? dim(DECK, 0.7) : dim(YELLOW, 0.8), bar = wood ? DECK : STEEL;
  const put = (a: number, y: number, w: number, h: number, d: number, c: number) => axis === 'x' ? k.box(a, y, at, w, h, d, c, f) : k.box(at, y, a, d, h, w, c, f);
  put(mid, 0, len, wood ? 0.26 : 0.16, wood ? 0.2 : 0.1, wood ? dim(DECK, 0.7) : IRON); for (const y of [0.58, 1]) put(mid, y, len, wood ? 0.12 : 0.07, wood ? 0.09 : 0.07, bar);
  for (let i = 0; i <= n; i++) put(from + (len * i) / n, 0, wood ? 0.15 : 0.1, 1.12, wood ? 0.15 : 0.1, post);
  if (axis === 'x') L.solid(from, to, 1.12, at - 0.12, at + 0.12); else L.solid(at - 0.12, at + 0.12, 1.12, from, to);
}

/** Rails along the water, and low boxes over the water itself so that nobody stands on it. Shots pass over them. */
function edges(L: Level) {
  rail(L, 'x', -9.9, 40, 45); rail(L, 'x', -9.9, 55, 59.8); rail(L, 'z', 59.7, -9.8, 35.8);
  rail(L, 'x', -31.9, 44, 56, true); rail(L, 'z', 44.1, -31.8, -10, true); rail(L, 'z', 55.9, -31.8, -10, true);
  L.solid(40, 44, 0.38, -36, -10); L.solid(56, 62, 0.38, -36, -10); L.solid(44, 56, 0.38, -36, -32); L.solid(59.8, 62, 0.38, -10, 36);
  const k = L.kit; for (const x of [41.6, 57.4]) tyre(k, x, -0.35, -10.14, 'z'); for (let z = -7; z < 34; z += 5) tyre(k, 59.94, -0.35, z, 'x');
}

function floor(L: Level) {
  const k = L.kit;
  // Slabs, and a drain either side of the boat that has stopped draining.
  for (let i = 0; i < 4; i++) for (let j = 0; j < 9; j++) { const t = (i * 5 + j * 3) % 7; if (t < 5) patch(k, 40.05 + i * 4.95, 44.95 + i * 4.95, -9.7 + j * 5.05, -4.75 + j * 5.05, dim(0x4d5152, 0.8 + t * 0.07), 0.002); }
  for (const x of [45.8, 54.2]) { patch(k, x - 0.16, x + 0.16, -6, 24, 0x1c2023, 0.005, 'flat'); for (let z = -5.8; z < 24; z += 0.6) k.box(x, 0, z, 0.36, 0.012, 0.09, dim(STEEL, 0.7), 'grunge'); for (const s of [-0.18, 0.18]) k.box(x + s, 0, 9, 0.04, 0.014, 30, dim(STEEL, 0.8), 'grunge'); }
  // Yellow box round the boat, worn off where it is walked over, and hatching in the two ways in.
  const line = (x0: number, x1: number, z0: number, z1: number) => patch(k, x0, x1, z0, z1, 0x8a743a, 0.006);
  for (const x of [46.3, 53.6]) for (let z = -4, i = 0; z < 21; i++) { const len = [3.4, 2, 4.1, 2.6][i % 4]; line(x, x + 0.1, z, Math.min(21, z + len)); z += len + [0.3, 0.9, 0.2][i % 3]; }
  line(46.3, 49, 21, 21.1); line(50.2, 53.7, 21, 21.1); line(46.3, 48.2, -4.1, -4); line(51.6, 53.7, -4.1, -4);
  for (const z of [9, 27]) for (let i = 0; i < 6; i++) k.box(40.5, 0.004, z - 1.65 + i * 0.66, 0.9, 0.004, 0.2, 0x8a743a, 'grunge', { ry: 0.6 });
  // Rust and old paint under the boat, scrapings along its sides.
  patch(k, 47.2, 52.8, -2, 20.2, 0x3a3735, 0.004); for (const [x, z, a, b, c] of [[46.9, 4, 0.5, 2.2, 0x4a2c26], [53.1, 12, 0.5, 2.8, 0x4a2c26], [46.8, 14.6, 0.45, 1.7, 0x2f3f50], [53.2, 1.6, 0.5, 1.6, 0x2f3f50], [50.4, 21, 1.4, 0.6, 0x4a2c26]]) puddle(k, x, z, a, b, c, 0.0075);
  for (const [x, z, a, b] of [[43.2, 1.5, 1.2, 1.9], [55.6, 6, 1, 2.2], [44.6, 22.6, 1.9, 1], [50, 26.6, 2.6, 1.1], [56.4, 25.4, 1.1, 1.5], [43.4, 28.2, 1.2, 0.9], [50.8, -7.2, 1.9, 0.8], [56.8, 13.4, 0.9, 1.3], [48.4, 33.2, 1.6, 0.7]]) puddle(k, x, z, a, b);
  for (const [x, z, a, b] of [[42.6, 21, 0.6, 0.4], [55.6, 20, 0.5, 0.7]]) puddle(k, x, z, a, b, 0x1b1c1e, 0.009);
}

/** Workboat on blocks, bow to the north, 23 m long. Its propeller has been taken off. */
function boat(L: Level) {
  const k = L.kit, X = 50;
  // From bow to stern: z, height of the keel line, height and half width of the turn of the bilge, height and half width of the rail.
  const ST = [[-3, 3.1, 3.3, 0.05, 5, 0.16], [-2.2, 1.75, 2.6, 0.5, 4.86, 1.15], [-0.8, 1.05, 2.05, 1.25, 4.68, 2.1], [1.2, 0.85, 1.75, 2, 4.46, 2.65], [4.4, 0.8, 1.55, 2.5, 4.26, 2.9], [10, 0.8, 1.5, 2.6, 4.16, 2.95], [15, 0.8, 1.55, 2.55, 4.2, 2.92], [17.4, 1.55, 1.85, 2.45, 4.28, 2.82], [19.8, 2.05, 2.15, 2.3, 4.42, 2.66]];
  const part = (quads: number[][][], c: number, f: Finish = 'grunge') => {
    const p: number[] = [], uv: number[] = [];
    for (const [a, b, d, e] of quads) for (const v of [a, b, d, a, d, e]) { p.push(...v); uv.push(v[2] / 2, (v[1] + Math.abs(v[0] - X) * 0.6) / 2); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals(); k.add(g, 0, 0, 0, c, f);
  };
  // A strake: between two heights given as a share of the side, all the way along, drawn for both sides.
  const side = (s: number, t: number, out = 0) => (q: number[]) => [X + s * (q[3] + (q[5] - q[3]) * t + out), q[2] + (q[4] - q[2]) * t, q[0]];
  const strake = (t0: number, t1: number, out = 0) => { const o: number[][][] = []; for (const s of [-1, 1]) { const lo = side(s, t0, out), hi = side(s, t1, out); for (let i = 0; i + 1 < ST.length; i++) { const a = lo(ST[i]), b = lo(ST[i + 1]), c = hi(ST[i + 1]), d = hi(ST[i]); o.push(s > 0 ? [b, a, d, c] : [a, b, c, d]); } } return o; };
  const bottom: number[][][] = []; for (const s of [-1, 1]) for (let i = 0; i + 1 < ST.length; i++) { const [p, q] = [ST[i], ST[i + 1]], a = [X, p[1], p[0]], b = [X, q[1], q[0]], c = [X + s * q[3], q[2], q[0]], d = [X + s * p[3], p[2], p[0]]; bottom.push(s > 0 ? [a, d, c, b] : [b, c, d, a]); }
  part(bottom, RED); part(strake(0, 0.3), RED); part(strake(0.3, 0.36), BONE); part(strake(0.36, 0.86), BLUE); part(strake(0.86, 0.93, 0.05), CREAM); part(strake(0.93, 1), dim(BLUE, 0.7));
  const E = ST[ST.length - 1], w = E[3], W = E[5], y0 = E[2], y1 = E[4], at = (t: number) => [w + (W - w) * t, y0 + (y1 - y0) * t];
  for (const [t0, t1, c] of [[0, 0.3, RED], [0.3, 0.36, BONE], [0.36, 1, BLUE]]) { const [a, p] = at(t0), [b, q] = at(t1); part([[[X - a, p, 19.8], [X + a, p, 19.8], [X + b, q, 19.8], [X - b, q, 19.8]]], c); }
  // Weed and barnacles along the old waterline, patches of bare primer, the number on both bows and the draught marks at the stern.
  for (const s of [-1, 1]) {
    for (let i = 0; i < 9; i++) { const z = 1.6 + i * 1.9, y = 1.75 + (i * 7 % 4) * 0.12; k.box(X + s * (2.62 + (i % 3) * 0.02), y, z, 0.05, 0.16 + (i % 2) * 0.12, 0.7 + (i * 5 % 3) * 0.35, i % 3 ? 0x34402c : 0x6f6a58, 'boucle'); }
    for (const [z, y, h, d] of [[6.2, 2.9, 0.7, 1.3], [12.6, 2.6, 0.5, 1.7], [15.2, 3.2, 0.4, 0.8]]) k.box(X + s * (2.55 + (y + h / 2 - 1.5) * 0.135), y, z, 0.05, h, d, dim(RUST, 0.9), 'grunge', { rz: -s * 0.13 });
    digits(k, s > 0 ? '+x' : '-x', X + s * 2.86, 3.45, 3.4, 0.7, '614', CREAM); for (let i = 0; i < 4; i++) k.box(X + s * (2.4 + i * 0.06), 1.9 + i * 0.36, 18.9, 0.12, 0.1, 0.16, CREAM);
  }
  // Keel, the tube the shaft ran through, the bare end of the shaft, and the rudder behind an opening where the propeller was.
  k.box(X, 0.5, 9.4, 0.34, 0.34, 15.6, dim(RED, 0.8), 'grunge'); k.box(X, 0.5, 1, 0.3, 0.5, 1.6, dim(RED, 0.8), 'grunge', { rx: -0.35 });
  k.add(new THREE.CylinderGeometry(0.2, 0.26, 1.7, 12).rotateX(Math.PI / 2), X, 1.2, 17.1, dim(RED, 0.75), 'grunge'); k.add(new THREE.CylinderGeometry(0.08, 0.08, 0.6, 10).rotateX(Math.PI / 2), X, 1.2, 18.1, STEEL); k.box(X, 0.48, 18.2, 0.16, 0.12, 2.6, IRON, 'grunge');
  k.box(X, 0.58, 19.2, 0.1, 1.5, 0.8, dim(RED, 0.9), 'grunge'); k.box(X, 0.5, 19, 0.12, 1.9, 0.12, IRON);
  // Sleepers under the keel, and a crib each side under the bilge with its wedges.
  const crib = (x: number, z: number, wide: number, h: number) => { const n = Math.floor(h / 0.25), e = h / n; for (let i = 0; i < n; i++) for (const o of [-0.5, 0.5]) { const a = i % 2; k.box(x + (a ? o * wide * 0.7 : 0), i * e, z + (a ? 0 : o * 0.5), a ? 0.24 : wide, e - 0.01, a ? 0.8 : 0.24, dim(WOOD, 0.62 + ((i * 3 + Math.round(z)) % 3) * 0.1), 'planks'); } };
  for (let z = 2.4; z < 17.5; z += 2.4) crib(X, z, 1.5, 0.5);
  for (const s of [-1, 1]) for (const z of [2.6, 6.8, 11, 15.2]) { crib(X + s * 2.05, z, 0.9, 1.25); k.box(X + s * 2.15, 1.25, z, 0.6, 0.14, 0.5, WOOD, 'planks', { rz: s * 0.25 }); }
  k.box(X, 0, -1, 0.5, 0.95, 0.4, dim(WOOD, 0.7), 'planks'); k.box(X, 0.95, -1.05, 0.4, 0.2, 0.36, WOOD, 'planks', { rx: 0.5 });
  // Deck, wheelhouse, gallows at the stern, a mast with nothing lit on it.
  k.box(X, 3.9, 10.6, 5.5, 0.1, 18.2, dim(DECK, 0.7), 'planks'); k.box(X, 3.95, 0.4, 3, 0.1, 3, dim(DECK, 0.7), 'planks');
  k.box(X, 4, 7.4, 3.5, 2.3, 4.4, CREAM, 'grunge'); k.box(X, 6.3, 7.3, 3.9, 0.14, 5, dim(BLUE, 0.8), 'grunge'); k.box(X, 5.2, 7.4, 3.54, 0.72, 4.44, 0x10161b);
  for (const x of [-1.2, 0, 1.2]) for (const z of [5.17, 9.63]) k.box(X + x, 5.15, z, 0.12, 0.82, 0.05, CREAM, 'grunge'); for (const s of [-1, 1]) for (const z of [5.9, 7.4, 8.9]) k.box(X + s * 1.78, 5.15, z, 0.05, 0.82, 0.12, CREAM, 'grunge');
  k.box(X, 6.4, 8.4, 0.14, 2.9, 0.14, STEEL, 'grunge'); k.box(X, 8.4, 8.4, 1.6, 0.07, 0.07, STEEL); k.box(X, 7.1, 8.32, 0.3, 0.26, 0.24, IRON, 'grunge');
  for (const s of [-1, 1]) { k.box(X + s * 2.1, 4, 17.6, 0.18, 2.5, 0.18, RUST, 'grunge'); k.box(X + s * 2.1, 4, 16.6, 0.12, 2.4, 0.12, RUST, 'grunge', { rx: 0.45 }); } k.box(X, 6.4, 17.6, 4.5, 0.2, 0.2, RUST, 'grunge');
  k.add(new THREE.CylinderGeometry(0.5, 0.5, 1.9, 12).rotateZ(Math.PI / 2), X, 4.6, 14, IRON, 'grunge'); for (const s of [-1, 1]) k.box(X + s * 1.05, 4, 14, 0.12, 1.3, 1.1, RUST, 'grunge');
  // A davit at the bow with a chain and a hook hanging against the plates. It is what can be heard from the pier.
  k.box(48.75, 4.5, 0.3, 0.14, 1.2, 0.14, STEEL, 'grunge'); k.box(48.1, 5.6, 0.1, 1.5, 0.12, 0.12, STEEL, 'grunge'); for (let i = 0; i < 22; i++) k.box(47.4, 5.5 - i * 0.125, 0.1, i % 2 ? 0.03 : 0.08, 0.13, i % 2 ? 0.08 : 0.03, IRON); k.add(new THREE.TorusGeometry(0.15, 0.045, 6, 12, 4.4), 47.4, 2.62, 0.1, dim(YELLOW, 0.9), 'grunge');
  // Fenders left hanging.
  for (const [s, z] of [[-1, 9], [1, 5.6], [1, 13.2]]) { tyre(k, X + s * 3.05, 2.7, z, 'x'); k.box(X + s * 3, 3, z, 0.05, 1.2, 0.05, ROPE); }
  // Hit boxes follow the plates at head height, so the bow can be walked close by.
  L.solid(49.3, 50.7, 4.8, -2.9, -1.4); L.solid(48.1, 51.9, 4.6, -1.4, 0.5); L.solid(47.1, 52.9, 4.6, 0.5, 20);
  L.shade.under(X, 9.6, 5.6, 21, 1.2, 0.3);
}

/** What the yard needs, square to the rails: the west side for fittings, the east side for timber and the propeller. */
function dockside(L: Level) {
  const k = L.kit, e = new Wall(L, '-x', 59.6, 0), w = new Wall(L, '+x', 40.1, 0);
  // Two stacks of sleepers, chocked, tarpaulin over the far one.
  for (const [z, n] of [[-4, 6], [0, 5]]) {
    for (let i = 0; i < n; i++) for (let j = 0; j < 9; j++) if (i < n - 1 || j % 4 !== 3) k.box(57.25 + (i % 2 ? 0.06 : 0) + j * 0.285, 0.12 + i * 0.235, z, 0.26, 0.225, 3.6 - ((i * 5 + j * 3) % 4) * 0.06, dim(WOOD, 0.55 + ((i * 7 + j * 5) % 5) * 0.09), 'planks');
    for (const o of [-1.2, 1.2]) k.box(58.4, 0, z + o, 2.6, 0.12, 0.16, dim(WOOD, 0.5), 'planks');
  }
  k.drape(58.4, 1.02, 0.1, 2.75, 0.34, 2.6, 0x3b4a44, 'boucle', 0.05); L.solid(57, 59.7, 1.55, -6, 2); L.shade.under(58.4, -2, 2.6, 8, 0.6, 0.45);
  // Propeller in its cradle: four blades, bronze gone green, leaning against the frame.
  const px = 58.2, pz = 19.5, B = 0x7a6236; k.box(58.4, 0, pz, 2.4, 0.2, 4.4, dim(WOOD, 0.7), 'planks'); for (const s of [-1.5, 1.5]) { k.box(58.6, 0.2, pz + s, 1.8, 0.26, 0.26, WOOD, 'planks'); k.box(59.3, 0.2, pz + s, 0.16, 1.5, 0.2, WOOD, 'planks'); k.box(58.9, 0.2, pz + s, 0.12, 1.5, 0.12, WOOD, 'planks', { rz: -0.5 }); }
  k.add(new THREE.CylinderGeometry(0.24, 0.32, 0.7, 14).rotateZ(Math.PI / 2), px + 0.1, 1.1, pz, B, 'grunge'); k.add(new THREE.CylinderGeometry(0.1, 0.1, 0.74, 10).rotateZ(Math.PI / 2), px + 0.1, 1.1, pz, SOOT);
  for (let i = 0; i < 4; i++) { const a = 0.6 + i * Math.PI / 2, g = new THREE.CircleGeometry(0.5, 12); g.scale(0.78, 1, 1); g.translate(0, 0.62, 0); g.rotateY(0.55); g.rotateZ(a); g.rotateY(-Math.PI / 2); const back = g.clone(), ix = back.index!; for (let n = 0; n < ix.count; n += 3) { const t = ix.getX(n); ix.setX(n, ix.getX(n + 1)); ix.setX(n + 1, t); } back.computeVertexNormals(); back.translate(0.03, 0, 0); k.add(g, px, 1.1, pz, i === 2 ? 0x5f6a50 : B, 'grunge'); k.add(back, px, 1.1, pz, dim(B, 0.7), 'grunge'); }
  L.solid(57, 59.7, 1.8, 17.2, 21.8); L.shade.under(58.4, pz, 2.4, 4.4, 0.5, 0.45);
  // Three cable reels on the west side.
  for (const [z, c] of [[14.75, SOOT], [16.5, 0x5a3a22], [18.25, SOOT]]) reel(L, 40.95, z, 'z', c);
  // Paint: drums and tins on two pallets, a board of colours tried out.
  pallet(L, 40.9, 31.6, 'drums', 1); pallet(L, 40.9, 34.4, 'crate', 1); pallet(L, 42.25, 34.4, 'drums', 1);
  k.box(40.9, 0, 33, 1.2, 0.14, 1, dim(WOOD, 0.8), 'planks'); for (let i = 0; i < 12; i++) { const x = 40.5 + (i % 4) * 0.27, z = 32.68 + Math.floor(i / 4) * 0.3, y = 0.14 + ((i * 5) % 3 ? 0 : 0.24), c = [BLUE, RED, CREAM, BLUE][(i * 3) % 4]; if (y > 0.2) k.add(new THREE.CylinderGeometry(0.11, 0.11, 0.23, 10), x, 0.255, z, STEEL, 'grunge'); k.add(new THREE.CylinderGeometry(0.11, 0.11, 0.23, 10), x, y + 0.115, z, STEEL, 'grunge'); k.add(new THREE.CylinderGeometry(0.113, 0.113, 0.1, 10), x, y + 0.12, z, c, 'grunge'); }
  L.solid(40.3, 41.5, 0.62, 32.5, 33.5);
  // Bench and vice on the east rail, gas bottles in their rack, a sand blaster's hopper.
  e.put(26.5, 0.78, 0.04, 3.6, 0.08, 0.9, WOOD, 'planks'); for (const u of [24.85, 26.5, 28.15]) for (const v of [0.08, 0.82]) e.put(u, 0, v, 0.1, 0.78, 0.1, IRON, 'grunge'); e.put(26.5, 0.22, 0.08, 3.4, 0.05, 0.8, WOOD, 'planks');
  e.put(25.3, 0.86, 0.5, 0.22, 0.22, 0.36, IRON, 'grunge'); e.put(25.3, 0.96, 0.84, 0.06, 0.06, 0.2, STEEL); for (const [u, a, h, c] of [[26.1, 0.5, 0.3, 0x7a2c24], [26.75, 0.4, 0.22, 0x31566a], [27.6, 0.7, 0.16, IRON]]) e.put(u, 0.86, 0.2, a, h, 0.4, c, 'grunge'); for (const [u, c] of [[25.2, 0x5b6a5a], [26.4, 0x6d5738], [27.7, SOOT]]) e.put(u, 0.27, 0.16, 0.8, 0.34, 0.6, c, 'grunge'); e.solid(3.7, 0.9, 0.96, 26.5);
  e.put(8, 0, 0.05, 2, 0.1, 0.6, IRON, 'grunge'); for (const y of [0.55, 1.15]) e.put(8, y, 0.56, 2, 0.05, 0.05, dim(YELLOW, 0.9)); for (let i = 0; i < 5; i++) { const u = 7.24 + i * 0.38, c = i % 3 ? 0x3f5a44 : 0x7a2c24; e.cyl(u, 0.76, 0.34, 0.15, 1.32, 'y', c, 12, 'grunge'); e.rings(u, 1.42, 0.34, [[0, 0.3, 0.3], [0.12, 0.12, 0.12], [0.2, 0.12, 0.12]], c, 'flat', 0.5); } e.solid(2, 1.6, 0.66, 8);
  e.rings(12.5, 0.5, 0.7, [[0, 0.3, 0.3], [0.5, 1.1, 1.1], [1.2, 1.1, 1.1], [1.36, 0.6, 0.6]], 0x6a6a4a, 'grunge', 0.5); for (const s of [-0.42, 0.42]) for (const v of [0.3, 1.1]) e.put(12.5 + s, 0, v, 0.08, 1.1, 0.08, IRON); e.solid(1.1, 1.86, 1.25, 12.5); coil(k, 57.6, 14.3, 0.5);
  // Hose and oilskins on a board at the west kerb, between the two ways in; ladders lie along the rail to the north.
  w.put(-21.6, 0, 0.02, 0.1, 2, 0.1, IRON); w.put(-23.6, 0, 0.02, 0.1, 2, 0.1, IRON); w.put(-22.6, 1.1, 0.04, 2.2, 0.8, 0.05, dim(WOOD, 0.8), 'planks'); for (const [u, c] of [[-22, ORANGE], [-22.5, 0x8f7a2c], [-23.1, ORANGE]]) { w.soft(u, 0.72, 0.17, 0.4, 0.86, 0.14, dim(c, 0.8), 0.05); w.put(u, 1.6, 0.08, 0.06, 0.05, 0.12, IRON); } w.solid(2.2, 1.95, 0.34, -22.6);
  for (const [y, z] of [[0.1, -9.45], [0.26, -9.45]]) { for (const s of [-0.17, 0.17]) k.box(42.4, y, z + s, 3.6, 0.09, 0.05, STEEL); for (let i = 0; i < 11; i++) k.box(40.8 + i * 0.32, y + 0.02, z, 0.04, 0.04, 0.34, STEEL); } L.solid(40.6, 44.2, 0.4, -9.75, -9.2);
  for (const [x, z] of [[40.6, -4], [40.6, 3]]) bollard(L, x, z, 0, 0, false); drum(L, 40.5, 5.4, 0x31566a); drum(L, 40.5, 12.2, 0x7a3a26);
  // By the market wall: barrows of blocks and rope, clear of its door.
  pallet(L, 46.4, 35.3, 'crate', 1); pallet(L, 47.8, 35.3, 'sacks', 1); pallet(L, 49.2, 35.3, 'empty', 1); coil(k, 45, 35, 0.4); drum(L, 58.6, 35.2, 0x55603e); drum(L, 59.2, 34.6, 0x31566a);
  // A rail-mounted flood lamp, dead.
  for (const z of [23.5]) { k.box(59.2, 0, z, 0.4, 0.3, 0.4, CONCRETE, 'grunge'); k.box(59.2, 0.3, z, 0.15, 5, 0.15, STEEL, 'grunge'); k.box(58.7, 5.1, z, 1.1, 0.1, 0.12, STEEL); k.box(58.2, 4.88, z, 0.5, 0.2, 0.6, IRON, 'grunge'); L.solid(59, 59.4, 5, z - 0.2, z + 0.2); }
}

function pier(L: Level, alarm: number[][]) {
  const k = L.kit, x0 = 44, x1 = 56, z0 = -32, z1 = -10, cx = 50, cz = -21;
  k.box(cx, -0.5, cz, 11.7, 0.36, 21.8, 0x2c241b, 'planks');
  for (let i = 0; i < 37; i++) { const w = 22 / 37, z = z1 - w * (i + 0.5); k.box(cx, -0.12, z, x1 - x0, 0.12, w - 0.035, dim(DECK, 0.78 + ((i * 7) % 5) * 0.07), 'planks'); }
  for (const x of [46.5, cx, 53.5]) k.box(x, 0, cz, 0.1, 0.012, 22, dim(DECK, 0.6), 'planks'); k.box(cx, 0, z1, 12, 0.02, 0.36, STEEL, 'grunge');
  for (const [x, s] of [[x0, -1], [x1, 1]]) for (let i = 0; i < 7; i++) { const z = z1 - 1.2 - i * 3.3; k.add(new THREE.CylinderGeometry(0.17, 0.2, 2.6, 9), x + s * 0.16, -1.1, z, 0x3a2f22, 'planks'); if (i % 2) tyre(k, x + s * 0.36, -0.35, z, 'x'); }
  // The boat in the middle, with a clear way down both sides, its oars and a bailer beside it.
  dinghy(L, cx, -27, ORANGE); L.shade.under(cx, -27, 1.4, 3.6, 0.4, 0.4); for (const s of [-0.12, 0.12]) k.box(cx + s, 1.03, -27, 0.07, 0.05, 2.9, 0x9a8a62, 'planks'); k.box(cx - 0.4, 0.16, -26.2, 1.1, 0.03, 0.5, dim(WOOD, 0.8), 'planks'); for (const u of [-0.42, 0.42]) k.box(cx - 0.4 + u, 0, -26.2, 0.08, 0.16, 0.46, dim(WOOD, 0.7), 'planks');
  // Hand winch on the west rail, a line from it gone slack over the side.
  const w = new Wall(L, '+x', 44.22, 0), e = new Wall(L, '-x', 55.78, 0);
  w.put(21.5, 0, 0.02, 2.4, 0.14, 1, IRON, 'grunge'); for (const u of [20.6, 22.4]) { w.put(u, 0.14, 0.1, 0.12, 0.96, 0.8, 0x3f5a44, 'grunge'); w.wheel(u + (u > 21 ? 0.12 : -0.12), 0.72, 0.5, 0.3, 0.04, RUST, 4, 14); } w.cyl(21.5, 0.7, 0.5, 0.22, 1.7, 'u', ROPE, 12, 'boucle'); w.cyl(21.5, 0.7, 0.5, 0.1, 2.1, 'u', IRON, 8); w.box(22.72, 0.9, 0.5, 0.05, 0.05, 0.4, STEEL); w.solid(3, 1.1, 1.08, 21.5);
  // Pots down the east rail; a gutting table with its knives, scales on the boards round it.
  for (let i = 0; i < 5; i++) pot(L, 55.4, -18.55 + i * 0.98, i % 2 ? 2 : 3);
  e.put(-26.5, 0.82, 0.02, 3, 0.07, 0.9, 0x8f9a98, 'grunge'); for (const u of [-27.9, -26.5, -25.1]) for (const v of [0.06, 0.8]) e.put(u, 0, v, 0.08, 0.82, 0.08, STEEL); e.put(-26.5, 0.86, 0.02, 3, 0.2, 0.04, 0x8f9a98, 'grunge'); e.put(-27.3, 0.89, 0.2, 0.7, 0.03, 0.42, WOOD, 'planks'); for (const [u, v] of [[-27.45, 0.36], [-27.15, 0.42]]) { e.box(u, 0.92, v, 0.05, 0.012, 0.26, STEEL); e.box(u, 0.92, v + 0.2, 0.05, 0.03, 0.14, SOOT); }
  for (const [u, c] of [[-26.2, 0x4d6a78], [-25.6, 0x4d6a78]]) { e.put(u, 0.89, 0.2, 0.5, 0.18, 0.5, c, 'grunge'); e.put(u, 1.03, 0.24, 0.42, 0.05, 0.42, 0x8d9698, 'grunge'); } e.solid(3, 1.05, 0.95, -26.5); puddle(k, 54.2, -26.4, 0.6, 1.1, 0x3a1f1c, 0.014); puddle(k, 53.6, -24.8, 0.3, 0.4, 0x3a1f1c, 0.014);
  nets(L, 45.6, -14.8); pallet(L, 44.95, -12.4, 'fish', 1, 'z'); pallet(L, 44.95, -17.2, 'fish', 2, 'z'); drum(L, 55.4, -12.6, 0x31566a); drum(L, 55.4, -11.9, 0x55603e);
  bollard(L, 44.8, -30.8, 0, 0, false); bollard(L, 55.2, -30.8, 0, 0, false); coil(k, 46.2, -30.8); coil(k, 53.6, -30.6, 0.36); coil(k, 45, -25.4);
  puddle(k, 47, -19.4, 0.8, 0.5, undefined, 0.014); puddle(k, 52.6, -21.8, 1.1, 0.6, undefined, 0.014); puddle(k, 48.6, -12.8, 0.9, 0.5, undefined, 0.014);
  // A red lamp on each corner post at the far end: they still have a battery.
  for (const x of [x0 + 0.1, x1 - 0.1]) { k.box(x, 0, -31.9, 0.2, 1.7, 0.2, dim(YELLOW, 0.9), 'grunge'); for (const y of [0.5, 1.1]) k.box(x, y, -31.9, 0.21, 0.22, 0.21, SOOT); alarm.push([x, 1.7, -31.9, 0.16, 0.2, 0.16]); }
}

function signs(L: Level) {
  const k = L.kit;
  // At the way in from the yard: an orange keel, an arrow, and the name of the place.
  const s = new Wall(L, '-x', 39.86, 11.9); for (const u of [-0.95, 0.95]) s.put(u, 0, 0.02, 0.09, 3, 0.09, STEEL, 'grunge'); s.put(0, 1.72, -0.03, 2.1, 1.2, 0.05, 0x2a3338, 'grunge');
  const keel = (w: Wall, u: number, y: number, v: number, m: number, c = ORANGE) => { for (const [a, b, h] of [[0, 1.7, 0.1], [0.1, 1.5, 0.12], [0.22, 1.2, 0.12], [0.34, 0.8, 0.1]]) w.quad(u, y + (a + h / 2) * m, v, b * m, h * m, c, 'grunge'); };
  keel(s, 0, 2.06, 0.024, 1); s.quad(-0.1, 1.88, 0.026, 1.1, 0.07, BONE); for (const t of [-1, 1]) s.quad(-0.62, 1.88 + t * 0.07, 0.027, 0.26, 0.06, BONE, 'flat', t * 0.75);
  sign(s, 0, 2.72, 0, 2, 'FISH PIER', 0.52); L.solid(39.76, 39.96, 3, 10.8, 13);
  // Behind the boat at the end of the pier: who has the key.
  const b = new Wall(L, '+z', 50, -31.72); for (const u of [-1.6, 1.6]) b.put(u, 0, -0.1, 0.12, 2.5, 0.1, WOOD, 'planks'); b.put(0, 1.12, -0.04, 3.5, 1.36, 0.05, 0x2a3338, 'grunge');
  const c = document.createElement('canvas'); c.width = 1024; c.height = 256; const t = c.getContext('2d')!; t.fillStyle = '#1b2530'; t.fillRect(0, 0, 1024, 256); t.strokeStyle = '#c9b46a'; t.lineWidth = 6; t.strokeRect(8, 8, 1008, 240); t.fillStyle = '#e8dcc0'; t.font = 'bold 80px Georgia, serif'; t.textAlign = 'center'; t.textBaseline = 'middle'; t.fillText('The driver of the white', 512, 76, 980); t.fillText('forklift has the gate key.', 512, 180, 980);
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; const m = uniqueMat(0xffffff, 'none', 0xffffff, 0.3) as THREE.MeshLambertMaterial; m.map = m.emissiveMap = map; const q = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 0.8), m); q.position.set(50, 2.06, -31.7); L.group.add(q);
  // The forklift itself, for whoever does not read.
  truck(b, 0, 1.14, 0.02, 0.42);
  for (const u of [-1.6, 1.6]) { b.quad(u, 0.7, 0.01, 0.12, 0.2, 0xc8bea0); b.quad(u, 0.36, 0.01, 0.12, 0.12, ORANGE); }
}

/** A forklift painted flat on a board, white, forks to the right. */
export function truck(w: Wall, u: number, y: number, v: number, m: number, c = 0xc4bda6) {
  const q = (a: number, b: number, h: number, d: number, col = c) => w.quad(u + a * m, y + (b + d / 2) * m, v, h * m, d * m, col);
  q(-0.1, 0.18, 0.9, 0.3); q(-0.4, 0.4, 0.3, 0.25); q(-0.45, 0.5, 0.06, 0.6); q(0.2, 0.4, 0.06, 0.7); q(-0.12, 1.06, 0.72, 0.06); q(0.42, 0.08, 0.08, 1.1); q(0.72, 0.08, 0.56, 0.07);
  for (const a of [-0.35, 0.2]) w.cyl(u + a * m, y + 0.14 * m, v + 0.004, 0.14 * m, 0.006, 'v', c, 12);
}
