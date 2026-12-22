import * as THREE from 'three';
import type { Level } from '../level';
import { mat } from '../materials';
import { C } from '../palette';
import type { Finish, Kit } from './kit';
import { P } from './kit';
import { tileRun } from './storage';

const TILE = 0xb9b4a0, TILE_WARM = 0xa89c80, SHOP_TEAL = 0x3c6764, DULL_RED = 0x673a32, PLASTIC = 0x9a937c, DARK_GLASS = 0x18242a, SHELF = 0x3c4546;

/**
 * Gas station kiosk. x -37.9..-33.1, z 16.1..23.9, open doorway on the east side at z 20.
 * Everything mirrors about z 20 (door, fuel can, till); cabinet, gondolas and wall shelves share the axis x -35.15.
 * Signature: the emptied cold-drink cabinet.
 */
export function furnishKiosk(L: Level) {
  const k = L.kit, AX = -35.15, Z = 20;
  L.box(-38, -33, -0.03, 0, 16, 24, mat(C.floorDark, 'tiles'), false);
  // Off-white tiles centred in the room inside a dark border; replaced tiles sit on the same grid.
  k.box(-35.5, 0, Z, 4.8, 0.006, 7.8, 0x4a4f4c, 'grunge');
  k.box(-35.5, 0.004, Z, 4.5, 0.008, 7.5, 0x8d8b7e, 'tiles');
  for (const [x, z, c] of [[-36.25, 18.75, TILE], [-34.75, 20.75, 0x6d726c], [-36.75, 21.25, 0x6d726c], [-33.75, 18.25, TILE], [-34.25, 22.75, TILE], [-36.25, 23.25, 0x6d726c]]) k.box(x, 0.006, z, 1, 0.01, 1, c, 'tiles');
  k.box(-33.65, 0.006, Z, 0.8, 0.014, 1.4, 0x34363a, 'fabric');
  for (const [x, z, r] of [[-36.4, 19.2, 0.5], [-34.6, 21.0, -0.4], [-36.5, 22.3, 1.1]]) k.box(x, 0.022, z, 0.22, 0.004, 0.32, P.ivory, 'flat', { ry: r });

  // Tiled lower walls and the shop's teal stripe, both stopping at the doorway.
  const tiled = (axis: 'x' | 'z', c: number, from: number, to: number) => {
    tileRun(k, axis, c, from, to, 0, 1, 0.02, TILE);
    if (axis === 'x') k.box((from + to) / 2, 1, c, to - from, 0.2, 0.06, SHOP_TEAL, 'grunge'); else k.box(c, 1, (from + to) / 2, 0.06, 0.2, to - from, SHOP_TEAL, 'grunge');
  };
  tiled('x', 16.1, -37.9, -33.1); tiled('x', 23.9, -37.9, -33.1); tiled('z', -37.9, 16.1, 23.9); tiled('z', -33.1, 16.1, 19.2); tiled('z', -33.1, 20.8, 23.9);

  // Checkout counter flush to the west wall. The middle panel carries the till ledger (level.ts), so its face stays at x -37.21.
  const face = -37.21;
  L.solid(-37.9, -37.2, 1.0, 17, 23);
  k.box(-37.58, 0, Z, 0.62, 0.12, 5.9, P.soot); k.box(-37.57, 0.12, Z, 0.64, 0.8, 5.96, 0x2b3230);
  for (let i = 0; i < 5; i++) k.box(face - 0.05, 0.16, 17.6 + i * 1.2, 0.1, 0.72, 1.14, i % 2 ? 0x456f6b : SHOP_TEAL, 'grunge');
  k.box(-37.55, 0.92, Z, 0.7, 0.08, 6, PLASTIC, 'grunge'); k.box(-37.202, 0.925, Z, 0.012, 0.05, 6, P.steel);
  register(k, -37.52, 1, Z);
  // Stepped display on one side of the till and a carton on the other, both square to the counter.
  for (let i = 0; i < 3; i++) k.box(-37.72 + i * 0.15, 1, 18.6, 0.15, 0.36 - i * 0.12, 1.0, 0x52605c, 'grunge');
  goods(k, 'z', -37.72, 1.36, 18.35, 0.4, 0.2, 0.12, P.ochre, TILE); goods(k, 'z', -37.57, 1.24, 18.85, 0.36, 0.17, 0.11, SHOP_TEAL, TILE); goods(k, 'z', -37.42, 1.12, 18.4, 0.32, 0.12, 0.11, P.olive, TILE);
  k.box(-37.55, 1, 21.4, 0.42, 0.34, 0.6, 0x84694a, 'grunge'); k.box(-37.55, 1.002, 21.4, 0.43, 0.34, 0.1, TILE);
  k.rings(-37.55, 1, 22.4, [[0, 0.2, 0.2], [0.3, 0.26, 0.26]], P.olive, 'flat', 0.5);
  // Drink crates and a bin square off the two corners beside the counter.
  L.solid(-37.9, -37.2, 1.06, 16.1, 17); L.solid(-37.9, -37.2, 0.84, 23, 23.9);
  for (let i = 0; i < 3; i++) { k.box(-37.55, i * 0.35, 16.55, 0.68, 0.32, 0.84, i === 1 ? DULL_RED : SHOP_TEAL, 'flat'); k.box(-37.205, i * 0.35 + 0.13, 16.55, 0.02, 0.09, 0.4, P.soot); }
  for (let i = 0; i < 2; i++) k.box(-37.55, 0.32 + i * 0.35, 16.55, 0.62, 0.035, 0.78, P.soot);
  k.rings(-37.55, 0, 23.45, [[0, 0.52, 0.66], [0.74, 0.68, 0.86], [0.84, 0.6, 0.78]], 0x4a5450, 'flat', 0.25); k.box(-37.24, 0.6, 23.45, 0.06, 0.12, 0.4, P.soot);

  // Shelves behind the counter with the price board centred over them. Blocks, no lettering.
  for (const y of [1.535, 1.975]) k.box(-37.78, y, Z, 0.24, 0.07, 5.4, SHELF, 'grunge');
  for (const z of [17.4, Z, 22.6]) k.box(-37.86, 1.44, z, 0.06, 0.96, 0.07, P.iron);
  const back: [number, number, number, number, number][] = [[1.605, 17.9, 0.7, 0.28, P.olive], [1.605, 18.9, 0.5, 0.22, P.ochre], [1.605, 22.1, 0.7, 0.28, SHOP_TEAL], [2.045, 18.4, 0.9, 0.24, DULL_RED], [2.045, 21.1, 0.4, 0.28, P.slate], [2.045, 21.7, 0.5, 0.2, P.olive]];
  for (const [y, z, w, h, c] of back) goods(k, 'z', -37.78, y, z, w, h, 0.18, c, PLASTIC);
  k.picture('+x', -37.9, 2.62, Z, 2.6, 0.5, P.iron, SHOP_TEAL, [[0, 0.22, 0, 1, DULL_RED], [0.28, 0.58, 0.58, 0.82, TILE], [0.28, 0.5, 0.18, 0.4, TILE_WARM], [0.7, 0.92, 0.2, 0.8, TILE]]);

  // Cold-drink cabinet, 0.6 deep: one door slid back on dark, half-empty shelves. Unpowered.
  const f = 16.7;
  L.solid(AX - 1.3, AX + 1.3, 2.2, 16.1, f);
  k.box(AX, 0, 16.14, 2.6, 2.2, 0.06, DARK_GLASS); k.box(AX, 0, 16.4, 2.6, 0.26, 0.58, P.iron, 'grunge'); k.box(AX, 1.86, 16.4, 2.6, 0.36, 0.6, SHOP_TEAL, 'grunge');
  k.box(AX, 1.98, f, 2.3, 0.12, 0.014, TILE);
  for (const s of [-1.25, 0, 1.25]) k.box(AX + s, 0.26, 16.4, 0.1, 1.6, 0.58, P.steel, 'grunge');
  for (const y of [0.74, 1.28]) k.box(AX - 0.625, y, 16.4, 1.15, 0.04, 0.5, P.steel);
  const drinks: [number, number, number][] = [[-0.42, 0.26, P.teal], [-0.24, 0.26, P.teal], [0.2, 0.26, P.ochre], [-0.4, 0.78, TILE], [0.3, 0.78, DULL_RED], [-0.08, 1.32, P.teal], [0.14, 1.32, P.olive]];
  for (const [s, y, c] of drinks) { k.box(AX - 0.625 + s, y, 16.5, 0.13, 0.26, 0.13, c); k.box(AX - 0.625 + s, y + 0.26, 16.5, 0.07, 0.11, 0.07, c); }
  k.box(AX + 0.625, 0.27, 16.64, 1.15, 1.58, 0.03, 0x2a3d44);
  for (const [s, w] of [[-0.12, 0.16], [0.18, 0.07]]) k.box(AX + 0.625 + s, 0.34, 16.66, w, 1.44, 0.008, 0x4c646b, 'flat', { rz: -0.22 });
  k.box(AX + 0.12, 0.8, 16.68, 0.06, 0.6, 0.05, PLASTIC);
  k.box(AX - 0.6, 0.02, 17.05, 1.0, 0.003, 0.6, 0x4b514d, 'grunge');

  // South wall: shelving of the same width and depth, nearly everything gone.
  const s0 = 23.3, sm = 23.6;
  L.solid(AX - 1.3, AX + 1.3, 2.05, s0, 23.9);
  k.box(AX, 0, 23.87, 2.6, 2.05, 0.05, PLASTIC, 'grunge');
  for (const s of [-1.265, 0, 1.265]) k.box(AX + s, 0, sm, 0.07, 2.05, 0.58, P.iron);
  for (const y of [0.06, 0.55, 1.04, 1.53]) k.box(AX, y, sm, 2.5, 0.07, 0.58, SHELF, 'grunge');
  k.box(AX, 1.98, sm, 2.6, 0.07, 0.6, SHOP_TEAL, 'grunge');
  const left: [number, number, number, number, number][] = [[-0.75, 0.13, 0.8, 0.32, P.olive], [0.7, 0.13, 0.5, 0.26, TILE_WARM], [0.8, 0.62, 0.6, 0.28, SHOP_TEAL], [-0.4, 1.11, 0.4, 0.32, P.ochre], [-0.85, 1.6, 0.6, 0.26, DULL_RED], [0.5, 1.6, 0.36, 0.22, P.slate]];
  for (const [x, y, w, h, c] of left) goods(k, 'x', AX + x, y, sm - 0.06, w, h, 0.36, c, TILE);

  // Two low gondolas, mirrored about the door and leaving a wide aisle to the fuel can.
  gondola(k, AX, 18.25, [[-0.45, 0.42, 0.45, 0.26, P.olive, 1], [0.35, 0.42, 0.5, 0.22, P.ochre, 1], [0.4, 0.8, 0.42, 0.24, SHOP_TEAL, 1], [-0.35, 0.8, 0.6, 0.24, TILE_WARM, -1], [0.45, 0.42, 0.4, 0.28, DULL_RED, -1]]);
  gondola(k, AX, 21.75, [[0.45, 0.42, 0.45, 0.26, SHOP_TEAL, -1], [-0.4, 0.8, 0.5, 0.22, P.ochre, -1], [-0.45, 0.42, 0.36, 0.24, P.slate, -1], [0.35, 0.8, 0.6, 0.24, P.olive, 1]]);
  for (const z of [18.25, 21.75]) L.solid(AX - 0.75, AX + 0.75, 1.2, z - 0.25, z + 0.25);

  // Doorway side: shutter box overhead, matching posters each side of the door.
  k.box(-33.2, 2.24, Z, 0.22, 0.3, 1.9, P.iron, 'grunge');
  k.picture('-x', -33.1, 1.8, 17.65, 0.9, 1.0, P.iron, TILE, [[0, 1, 0, 0.4, P.ochre], [0.45, 0.9, 0.5, 0.9, P.slate]]);
  k.picture('-x', -33.1, 1.8, 22.35, 0.9, 1.0, P.iron, TILE, [[0, 1, 0.55, 1, SHOP_TEAL], [0.1, 0.55, 0.1, 0.42, DULL_RED]]);
}

/** Mechanical cash register facing +x: sloping keyboard, number window in a hump, cash drawer left open, receipt curling out. */
function register(k: Kit, x: number, y: number, z: number) {
  const side = new THREE.Shape([[-0.26, 0], [0.22, 0], [0.22, 0.08], [-0.02, 0.24], [-0.02, 0.44], [-0.1, 0.5], [-0.26, 0.5]].map(([a, b]) => new THREE.Vector2(a, b)));
  const body = new THREE.ExtrudeGeometry(side, { depth: 0.56, bevelEnabled: false }); body.translate(0, 0, -0.28);
  k.box(x, y, z, 0.52, 0.15, 0.64, 0x3a3f40); k.box(x + 0.265, y + 0.03, z, 0.09, 0.1, 0.56, P.brass); k.box(x + 0.25, y + 0.132, z, 0.1, 0.004, 0.5, P.soot);
  k.add(body, x, y + 0.15, z, 0x6b3f34, 'flat');
  const slope = -Math.atan2(0.16, 0.24);
  for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) k.box(x + 0.045 + r * 0.068, y + 0.36 - r * 0.046, z - 0.18 + c * 0.1, 0.045, 0.035, 0.07, c === 3 ? P.ochre : P.ivory, 'flat', { rz: slope });
  k.box(x - 0.014, y + 0.43, z, 0.02, 0.13, 0.42, DARK_GLASS);
  for (let i = 0; i < 3; i++) k.box(x, y + 0.45, z - 0.12 + i * 0.12, 0.012, 0.09, 0.06, P.ivory);
  k.box(x - 0.15, y + 0.65, z - 0.14, 0.05, 0.16, 0.13, P.ivory, 'flat', { rz: 0.25 });
}

/** Double-sided shop shelf, 1.5 x 0.5 x 1.2. Goods are [offset, y, width, height, colour, side]. */
function gondola(k: Kit, x: number, z: number, stock: [number, number, number, number, number, number][]) {
  k.box(x, 0, z, 1.46, 0.12, 0.46, P.soot); k.box(x, 0.12, z, 1.44, 1.0, 0.05, PLASTIC, 'grunge');
  for (const s of [-0.725, 0.725]) k.box(x + s, 0, z, 0.05, 1.16, 0.5, SHOP_TEAL, 'grunge');
  for (const y of [0.12, 0.36, 0.74]) k.box(x, y, z, 1.4, 0.05, 0.48, SHELF, 'grunge');
  k.box(x, 1.12, z, 1.5, 0.08, 0.5, P.steel, 'grunge');
  for (const [o, y, w, h, c, s] of stock) goods(k, 'x', x + o, y - 0.01, z + s * 0.13, w, h, 0.18, c, TILE);
}

/** One broad block of packaged goods with a colour band, `run` metres along the wall. */
function goods(k: Kit, axis: 'x' | 'z', x: number, y: number, z: number, run: number, h: number, depth: number, color: number, band: number) {
  const put = (y0: number, r: number, hh: number, d: number, c: number) => axis === 'x' ? k.box(x, y0, z, r, hh, d, c) : k.box(x, y0, z, d, hh, r, c);
  put(y, run, h, depth, color); put(y + h * 0.36, run + 0.008, h * 0.3, depth + 0.012, band);
}

const TAN = 0x82694a, TAN_PALE = 0x9c8560, DEEP_GREEN = 0x34493a, GREEN_DARK = 0x26352c, AGED_IRON = 0x41474a, OLD_RUST = 0x7a4830, PATCH = 0x6d7472;

/**
 * Park tool shed. x 66.1..69.9, z 30.1..33.9, open doorway on the west side at z 32.
 * Bench, pegboard, fuel can and door share the axis z 32; the east wall is filled corner to corner.
 * Signature: the pegboard saw over a chunky bench, with the outline of a tool nobody put back (blueprint M11).
 */
export function furnishShed(L: Level) {
  const k = L.kit, Z = 32;
  // Damp concrete in four square bays, with standing wet along the walls. All flat.
  k.box(68, -0.03, Z, 3.8, 0.034, 3.8, 0x3a3b32, 'grunge');
  for (const x of [67.04, 68.96]) for (const z of [31.04, 32.96]) k.box(x, 0, z, 1.88, 0.01, 1.88, 0x5c594b, 'grunge');
  k.box(66, -0.03, Z, 0.24, 0.046, 1.38, TAN, 'planks');
  k.box(67.1, 0.012, 30.95, 1.6, 0.003, 0.9, 0x34392f, 'grunge'); k.box(68.95, 0.012, 33.0, 1.2, 0.003, 0.7, 0x3d4035, 'grunge');

  // Deep green boarding to waist height under a pine rail; the bare pine above is the shed wall itself.
  const board = (axis: 'x' | 'z', c: number, from: number, to: number) => {
    const m = (from + to) / 2, len = to - from;
    if (axis === 'x') { k.box(m, 0, c, len, 0.95, 0.05, DEEP_GREEN, 'planks'); k.box(m, 0.95, c, len, 0.09, 0.09, TAN, 'planks'); }
    else { k.box(c, 0, m, 0.05, 0.95, len, DEEP_GREEN, 'planks'); k.box(c, 0.95, m, 0.09, 0.09, len, TAN, 'planks'); }
  };
  board('x', 30.1, 66.1, 69.9); board('x', 33.9, 66.1, 69.9); board('z', 69.9, 30.1, 33.9); board('z', 66.1, 30.1, 31.3); board('z', 66.1, 32.7, 33.9);
  for (const x of [66.16, 69.84]) for (const z of [30.16, 33.84]) k.box(x, 0, z, 0.13, 3, 0.13, GREEN_DARK, 'planks');
  for (const x of [67.1, 68.9]) k.box(x, 2.72, Z, 0.16, 0.2, 3.8, TAN, 'planks');                      // tie beams

  // Workbench flush to the east wall, centred on the door: slab top, square legs, drawers, tool box and bucket below.
  const bx = 69.62;
  L.solid(69.34, 69.9, 0.98, 31.1, 32.9);
  k.box(bx, 0.84, Z, 0.56, 0.14, 1.8, TAN_PALE, 'planks');
  for (const x of [69.42, 69.82]) for (const z of [31.18, 32.82]) k.box(x, 0, z, 0.14, 0.84, 0.14, TAN, 'planks');
  k.box(bx + 0.04, 0.58, Z, 0.44, 0.26, 1.5, GREEN_DARK, 'grunge'); k.box(bx, 0.16, Z, 0.48, 0.07, 1.6, TAN, 'planks');
  for (const s of [-0.5, 0, 0.5]) { k.box(69.4, 0.61, Z + s, 0.06, 0.2, 0.46, DEEP_GREEN, 'planks'); k.box(69.36, 0.68, Z + s, 0.03, 0.05, 0.16, AGED_IRON); }
  k.box(bx, 0.23, 31.5, 0.34, 0.26, 0.5, OLD_RUST, 'grunge'); k.box(bx, 0.49, 31.5, 0.07, 0.06, 0.3, AGED_IRON);
  k.rings(bx, 0.23, 32.5, [[0, 0.24, 0.24], [0.3, 0.34, 0.34]], AGED_IRON, 'flat', 0.45);
  // Vice at one end, an oil can at the other, and a board still half sawn between them.
  k.box(69.52, 0.98, 31.35, 0.2, 0.09, 0.2, AGED_IRON); k.box(69.42, 1.05, 31.35, 0.09, 0.15, 0.26, AGED_IRON); k.box(69.6, 1.05, 31.35, 0.12, 0.15, 0.26, AGED_IRON);
  k.box(69.56, 0.98, 32.05, 0.2, 0.05, 0.8, TAN_PALE, 'planks'); k.box(69.56, 1.03, 32.2, 0.07, 0.02, 0.4, AGED_IRON);
  k.rings(69.68, 0.98, 32.68, [[0, 0.17, 0.17], [0.16, 0.17, 0.17], [0.24, 0.05, 0.05], [0.36, 0.04, 0.04]], OLD_RUST, 'flat', 0.5);

  // Pegboard the width of the bench: saw, wrench, and the painted ghost of the bolt cutters.
  k.box(69.88, 1.38, Z, 0.04, 1.15, 1.8, 0x8f8160, 'grunge');
  for (const y of [1.34, 2.5]) k.box(69.86, y, Z, 0.08, 0.07, 1.84, GREEN_DARK);
  const pz = 31.45;
  k.rings(69.82, 1.46, pz, [[0, 0.03, 0.12], [0.62, 0.03, 0.34]], AGED_IRON, 'flat', 0.05);
  k.box(69.82, 2.08, pz, 0.06, 0.1, 0.36, TAN, 'planks'); k.box(69.82, 2.28, pz, 0.06, 0.08, 0.3, TAN, 'planks');
  for (const s of [-0.12, 0.13]) k.box(69.82, 2.16, pz + s, 0.06, 0.14, 0.08, TAN, 'planks');
  k.box(69.82, 1.51, 31.98, 0.05, 0.62, 0.11, AGED_IRON); k.box(69.82, 2.08, 32.03, 0.06, 0.12, 0.34, AGED_IRON); k.box(69.82, 2.26, 31.96, 0.06, 0.1, 0.22, AGED_IRON); k.box(69.82, 2.16, 31.9, 0.06, 0.12, 0.09, AGED_IRON);
  for (const s of [-1, 1]) { k.box(69.862, 1.48, 32.55 + s * 0.1, 0.006, 0.6, 0.07, 0xb9ac86, 'flat', { rx: -s * 0.17 }); k.box(69.862, 2.12, 32.55 + s * 0.055, 0.006, 0.24, 0.085, 0xb9ac86, 'flat', { rx: s * 0.2 }); }
  k.box(69.862, 2.03, 32.55, 0.006, 0.13, 0.2, 0xb9ac86);

  // Tool cabinet fills the north-east corner; an oil drum closes the gap between bench and timber.
  L.solid(69.34, 69.9, 1.9, 30.1, 31.1); L.solid(69.34, 69.9, 0.86, 32.9, 33.45);
  k.box(bx, 0, 30.6, 0.52, 0.08, 0.96, P.soot); k.box(bx + 0.02, 0.08, 30.6, 0.52, 1.8, 0.98, GREEN_DARK, 'grunge'); k.box(bx, 1.84, 30.6, 0.56, 0.06, 1.0, AGED_IRON);
  for (const s of [-0.245, 0.245]) { k.box(69.35, 0.12, 30.6 + s, 0.03, 1.68, 0.46, DEEP_GREEN, 'grunge'); k.box(69.33, 0.95, 30.6 + s * 0.3, 0.03, 0.24, 0.045, AGED_IRON); }
  k.box(69.332, 0.2, 30.84, 0.006, 0.4, 0.34, OLD_RUST, 'grunge');
  k.rings(bx, 0, 33.175, [[0, 0.54, 0.54], [0.84, 0.54, 0.54]], 0x49584f, 'grunge', 0.56);
  for (const y of [0.26, 0.56]) k.rings(bx, y, 33.175, [[0, 0.56, 0.56], [0.05, 0.56, 0.56]], AGED_IRON, 'flat', 0.56);

  // South wall: timber rack three tiers high, with the tarp rolled along the top above head height.
  const sz = 33.68, rx = 68.45;
  L.solid(67, 69.9, 1.72, 33.46, 33.9);
  for (const x of [67.04, rx, 69.3]) { k.box(x, 0, 33.52, 0.08, 1.72, 0.08, AGED_IRON); k.box(x, 0, 33.86, 0.08, 2.3, 0.08, AGED_IRON); }
  const tiers: [number, number[]][] = [[0.12, [TAN, 0x6b5a42, TAN]], [0.68, [TAN_PALE, TAN]], [1.24, [0x6b5a42, TAN_PALE, TAN]]];
  tiers.forEach(([y, cols], t) => {
    for (const x of [67.04, rx, 69.3]) k.box(x, y - 0.06, sz, 0.08, 0.06, 0.4, AGED_IRON);
    cols.forEach((c, i) => { const w = 2.8 - ((i + t) % 3) * 0.22; k.box(69.86 - w / 2, y + i * 0.1, sz, w, 0.085, 0.36, c, 'planks'); });
  });
  k.rings(69.65, 2.24, 33.7, [[0, 0.24, 0.24], [0.06, 0.32, 0.32], [2.4, 0.34, 0.34], [2.46, 0.26, 0.26]], 0x4f6048, 'fabric', 0.58, { rz: Math.PI / 2 });
  for (const x of [67.7, 69.15]) { k.box(x, 2.05, 33.7, 0.07, 0.38, 0.37, TAN_PALE); k.box(x, 2.02, 33.72, 0.07, 0.06, 0.36, AGED_IRON); }

  // North wall: mower parked under two shelves of tins, all centred between the corner post and the cabinet.
  const nx = 67.7, nz = 30.22;
  L.solid(nx - 0.65, nx + 0.65, 0.62, 30.1, 30.72);
  mower(k, nx, 30.42);
  for (const y of [1.44, 1.96]) k.box(nx, y, nz, 2.5, 0.07, 0.24, TAN, 'planks');
  for (const s of [-1, 1]) k.box(nx + s, 1.2, 30.16, 0.09, 1.1, 0.08, GREEN_DARK, 'planks');
  for (const [s, w, h, c] of [[-1.05, 0.21, 0.24, AGED_IRON], [-0.79, 0.21, 0.24, OLD_RUST], [-0.1, 0.2, 0.3, 0x55674a], [0.14, 0.2, 0.22, AGED_IRON]]) k.rings(nx + s, 1.51, nz, [[0, w, w], [h, w, w]], c, 'flat', 0.5);
  k.box(nx + 0.8, 1.51, nz, 0.5, 0.22, 0.2, TAN_PALE, 'planks');
  k.box(nx - 0.8, 2.03, nz, 0.5, 0.26, 0.2, OLD_RUST, 'grunge'); k.rings(nx + 0.3, 2.03, nz, [[0, 0.2, 0.2], [0.27, 0.2, 0.2]], AGED_IRON, 'flat', 0.5); k.box(nx + 0.85, 2.03, nz, 0.36, 0.2, 0.2, DEEP_GREEN);

  // Doorway side: hose coil and spade, each centred on its strip of wall, over square tin patches.
  k.add(new THREE.TorusGeometry(0.29, 0.06, 4, 11), 66.21, 1.5, 30.7, 0x2c3a2b, 'flat', { ry: Math.PI / 2 });
  k.add(new THREE.TorusGeometry(0.2, 0.06, 4, 10), 66.28, 1.56, 30.7, 0x3a4a34, 'flat', { ry: Math.PI / 2 });
  k.box(66.17, 1.72, 30.7, 0.14, 0.08, 0.1, AGED_IRON); k.box(66.12, 1.2, 30.7, 0.03, 0.72, 0.8, PATCH, 'grunge');
  k.box(66.16, 0.95, 33.3, 0.06, 1.1, 0.07, TAN_PALE, 'planks'); k.box(66.16, 2.02, 33.3, 0.06, 0.07, 0.24, TAN_PALE);
  k.rings(66.17, 0.5, 33.3, [[0, 0.04, 0.12], [0.12, 0.04, 0.32], [0.46, 0.04, 0.34], [0.5, 0.04, 0.2]], AGED_IRON, 'flat', 0.1);
  // Broad knots in the pine.
  const knot = (x: number, y: number, z: number, turn: { rx?: number; rz?: number }) => k.rings(x, y, z, [[0, 0.15, 0.24], [0.008, 0.15, 0.24]], 0x33251a, 'flat', 0.58, turn);
  knot(66.55, 1.7, 33.892, { rx: -Math.PI / 2 }); knot(69.892, 1.9, 33.3, { rz: Math.PI / 2 });
}

/** Push mower side-on, 1.3 long, handle folded over the deck. */
function mower(k: Kit, x: number, z: number) {
  k.rings(x + 0.15, 0.12, z, [[0, 0.84, 0.5], [0.12, 0.84, 0.5], [0.2, 0.6, 0.38]], 0x4f6a48, 'grunge', 0.35);
  for (const s of [-0.22, 0.52]) for (const t of [-0.24, 0.24]) k.rings(x + s, 0.14, z + t - 0.04, [[0, 0.28, 0.28], [0.08, 0.28, 0.28]], P.soot, 'flat', 0.56, { rx: Math.PI / 2 });
  k.box(x + 0.18, 0.32, z, 0.34, 0.2, 0.3, AGED_IRON, 'grunge'); k.rings(x + 0.18, 0.52, z, [[0, 0.26, 0.26], [0.1, 0.2, 0.2]], P.soot, 'flat', 0.5);
  for (const t of [-0.2, 0.2]) k.box(x - 0.4, 0.16, z + t, 0.05, 0.86, 0.05, AGED_IRON, 'flat', { rz: 0.42 });
  k.box(x - 0.58, 0.95, z, 0.07, 0.07, 0.5, P.soot);
}
