import type * as THREE from 'three';
import type { Level } from '../level';
import { P, type Finish, type Ring, type Turn } from './kit';

/** Inner wall faces of a room: [x0, x1, z0, z1]. */
export type Bounds = [number, number, number, number];

/**
 * Builds furniture against one wall, so nothing can drift off it. `a` is the world coordinate along the wall
 * (x for N/S, z for E/W), `o` the distance of a piece's centre from the wall face, `len` along the wall, `d` away from it.
 */
export function against(L: Level, [x0, x1, z0, z1]: Bounds, wall: 'N' | 'S' | 'E' | 'W') {
  const k = L.kit, alongX = wall === 'N' || wall === 'S';
  const at = (a: number, o: number): [number, number] =>
    wall === 'N' ? [a, z0 + o] : wall === 'S' ? [a, z1 - o] : wall === 'W' ? [x0 + o, a] : [x1 - o, a];
  const size = (len: number, d: number): [number, number] => (alongX ? [len, d] : [d, len]);
  return {
    box(a: number, y: number, o: number, len: number, h: number, d: number, color: number, finish: Finish = 'flat') {
      const [x, z] = at(a, o), [w, e] = size(len, d); k.box(x, y, z, w, h, e, color, finish);
    },
    soft(a: number, y: number, o: number, len: number, h: number, d: number, color: number, finish: Finish = 'fabric', bevel = 0.05, turn?: Turn) {
      const [x, z] = at(a, o), [w, e] = size(len, d); k.soft(x, y, z, w, h, e, color, finish, bevel, turn);
    },
    drape(a: number, y: number, o: number, len: number, h: number, d: number, color: number, fold = 0.025) {
      const [x, z] = at(a, o), [w, e] = size(len, d); k.drape(x, y, z, w, h, e, color, 'fabric', fold);
    },
    rings(a: number, y: number, o: number, rings: Ring[], color: number, finish: Finish = 'flat', cut = 0.5) {
      const [x, z] = at(a, o); k.rings(x, y, z, alongX ? rings : rings.map(([h, w, d]) => [h, d, w] as Ring), color, finish, cut);
    },
    /** Hit box from a0 to a1 along the wall, from o0 to o1 away from it. */
    solid(a0: number, a1: number, h: number, o1: number, o0 = 0) {
      const [xa, za] = at(a0, o0), [xb, zb] = at(a1, o1);
      L.solid(Math.min(xa, xb), Math.max(xa, xb), h, Math.min(za, zb), Math.max(za, zb));
    },
    /** Block of the ceiling fixture's material: dark until the generator runs. */
    glow(a: number, y: number, o: number, len: number, h: number, d: number, m: THREE.Material) {
      const [x, z] = at(a, o), [w, e] = size(len, d); L.box(x - w / 2, x + w / 2, y, y + h, z - e / 2, z + e / 2, m, false);
    },
  };
}

const DARK = 0x2c1f17, DUVET = 0x5d7355, SEAT = 0x9c7a3a;

/**
 * Room 1, main bedroom. x 2.1..10.9, z 22.1..33.9. Dominant: walnut and sage. Signature: the broad headboard.
 * Bed, ceiling light and west window share the axis z = 28; window seat and south window share x = 6.5.
 * Sleeping on the east wall, dressing along the south, reading in the south-west corner, sewing in the north-east.
 */
export function furnishRoom1(L: Level) {
  const k = L.kit, room: Bounds = [2.1, 10.9, 22.1, 33.9];
  const N = against(L, room, 'N'), S = against(L, room, 'S'), E = against(L, room, 'E'), W = against(L, room, 'W');
  const power = L.ceiling.find((c) => c.light.position.x === 6.5 && c.light.position.z === 28)!.mat;

  // Sage panelling all round, broken only at the door. It stops below both window sills.
  k.dado('x', 33.9, -1, 2.1, 10.9, [], P.sageDark, P.walnut);
  k.dado('x', 22.1, 1, 2.1, 10.9, [[5.7, 7.3]], P.sageDark, P.walnut);
  k.dado('z', 2.1, 1, 22.1, 33.9, [], P.sageDark, P.walnut);
  k.dado('z', 10.9, -1, 22.1, 33.9, [], P.sageDark, P.walnut);

  // ---- sleeping: king bed, head to the east wall, on the axis of the light and the west window
  E.solid(27, 29, 0.62, 2.2);
  k.rug(8.95, 28, 2.7, 3.9, 0x6b6650, 0x46523f);
  for (const z of [26.45, 29.55]) k.box(8.95, 0.02, z, 2.2, 0.004, 0.16, 0x8a7a55, 'fabric');
  E.box(28, 0.1, 0.05, 2.12, 1.5, 0.1, DARK, 'planks');
  for (let i = 0; i < 5; i++) E.box(27.16 + i * 0.42, 0.3, 0.1, 0.38, 1.24, 0.08, i % 2 ? P.walnut : 0x5a3f2a, 'planks');
  E.box(28, 1.6, 0.075, 2.2, 0.06, 0.15, P.oak, 'planks');
  for (const s of [-1, 1]) {   // lower wings behind the nightstands
    E.box(28 + s * 1.45, 0.1, 0.04, 0.78, 1.05, 0.08, DARK, 'planks');
    for (const t of [1.265, 1.635]) E.box(28 + s * t, 0.62, 0.09, 0.34, 0.5, 0.05, P.walnut, 'planks');
    E.box(28 + s * 1.47, 1.15, 0.065, 0.78, 0.05, 0.13, P.oak, 'planks');
  }
  E.box(28, 0, 1.15, 1.7, 0.12, 1.9, DARK);
  E.box(28, 0.12, 1.15, 2, 0.17, 2.1, P.walnut, 'planks');
  E.soft(28, 0.29, 1.16, 1.88, 0.23, 1.98, P.cream, 'fabric', 0.05);
  for (const s of [-1, 1]) {   // pillows lean up against the headboard
    k.soft(10.5, 0.56, 28 + s * 0.47, 0.44, 0.17, 0.82, P.ivory, 'fabric', 0.07, { rz: 0.5 });
    k.soft(10.24, 0.54, 28 + s * 0.44, 0.38, 0.15, 0.7, P.sage, 'fabric', 0.06, { rz: 0.42 });
  }
  E.drape(28, 0.2, 1.52, 2.03, 0.37, 1.36, DUVET, 0.022);
  E.soft(28, 0.5, 0.92, 1.98, 0.11, 0.24, P.linen, 'fabric', 0.04);              // turned-back sheet
  E.soft(28, 0.24, 1.94, 2.06, 0.39, 0.42, 0x8a5136, 'fabric', 0.03);            // throw across the foot
  k.picture('-x', 10.9, 2.12, 28, 1.7, 0.78, P.walnut, 0x7f8d86,
    [[0, 1, 0, 0.42, 0x6d7a58], [0.1, 0.62, 0.3, 0.6, 0x5a6e68], [0.5, 1, 0.3, 0.5, 0x7c7a52], [0.7, 0.8, 0.66, 0.82, P.ivory]]);

  // Matching nightstands and lamps. The lamps share the ceiling circuit, with no light of their own.
  for (const s of [-1, 1]) {
    const z = 28 + s * 1.32;
    E.solid(z - 0.31, z + 0.31, 0.56, 0.48);
    E.box(z, 0, 0.24, 0.52, 0.1, 0.4, DARK);
    E.box(z, 0.1, 0.24, 0.58, 0.41, 0.44, P.walnut, 'planks');
    E.box(z, 0.51, 0.24, 0.62, 0.05, 0.48, P.oak, 'planks');
    for (const y of [0.14, 0.33]) { E.box(z, y, 0.465, 0.52, 0.16, 0.02, P.oak, 'planks'); E.box(z, y + 0.065, 0.48, 0.16, 0.03, 0.02, P.brass); }
    E.rings(z, 0.56, 0.24, [[0, 0.13, 0.13], [0.09, 0.22, 0.22], [0.2, 0.1, 0.1], [0.27, 0.05, 0.05]], s < 0 ? P.ivory : P.sage);
    E.glow(z, 0.81, 0.24, 0.3, 0.22, 0.3, power);
    E.box(z, 1.03, 0.24, 0.32, 0.02, 0.32, P.oak);
  }

  // Bench at the foot of the bed, with a folded blanket.
  E.solid(27.2, 28.8, 0.48, 2.7, 2.2);
  for (const z of [27.32, 28.68]) for (const o of [2.3, 2.62]) E.box(z, 0, o, 0.08, 0.34, 0.08, DARK);
  E.box(28, 0.3, 2.46, 1.58, 0.07, 0.44, P.walnut, 'planks');
  E.soft(28, 0.37, 2.46, 1.56, 0.12, 0.44, P.linen, 'fabric', 0.045);
  k.folded(8.44, 0.49, 28.42, 0.36, 0.5, [P.sage, P.cream], 2, 0.07);

  // ---- dressing: long dresser and mirror on the south wall, hamper squared into the corner beside it
  S.solid(8.15, 10.25, 0.88, 0.52);
  S.box(9.2, 0, 0.25, 2, 0.1, 0.44, DARK);
  S.box(9.2, 0.1, 0.25, 2.1, 0.73, 0.5, P.walnut, 'planks');
  S.box(9.2, 0.83, 0.26, 2.14, 0.05, 0.52, P.oak, 'planks');
  for (let c = 0; c < 3; c++) for (let r = 0; r < 3; r++) {
    const x = 8.515 + c * 0.685, y = 0.13 + r * 0.232, out = c === 2 && r === 2 ? 0.05 : 0;   // one drawer left open
    S.box(x, y, 0.505 + out / 2, 0.63, 0.205, 0.02 + out, P.oak, 'planks');
    S.box(x, y + 0.085, 0.525 + out, 0.2, 0.035, 0.025, P.brass);
  }
  k.picture('-z', 9.2, 1.62, 33.9, 1.5, 1.1, P.oak, 0x55666a, [[0, 1, 0, 0.26, 0x3f4d48], [0.1, 0.3, 0.26, 1, 0x67797c], [0.38, 0.45, 0.26, 1, 0x607276], [0.62, 0.9, 0.26, 0.62, 0x47564f]], 0, 0.08);
  S.rings(8.5, 0.88, 0.26, [[0, 0.14, 0.14], [0.13, 0.25, 0.25], [0.27, 0.1, 0.1], [0.33, 0.14, 0.14]], P.ivory);
  S.box(9.2, 0.88, 0.3, 0.46, 0.03, 0.28, P.brass);
  for (const [x, h, c] of [[9.08, 0.15, P.terracotta], [9.22, 0.1, P.sage], [9.33, 0.19, P.cream]]) S.rings(x, 0.91, 0.3, [[0, 0.09, 0.09], [h * 0.7, 0.09, 0.09], [h, 0.04, 0.04]], c);
  S.box(9.9, 0.88, 0.27, 0.36, 0.12, 0.24, DARK, 'planks');

  S.solid(10.3, 10.9, 0.74, 0.6);
  for (let i = 0; i < 5; i++) S.rings(10.6, i * 0.135, 0.3, [[0, 0.5 + i * 0.015, 0.5 + i * 0.015], [0.07, 0.56 + i * 0.01, 0.56 + i * 0.01], [0.135, 0.53, 0.53]], i % 2 ? P.wicker : 0x7d5f38, 'fabric', 0.3);
  S.rings(10.6, 0.66, 0.3, [[0, 0.6, 0.6], [0.06, 0.6, 0.6], [0.08, 0.52, 0.52]], P.walnut, 'planks', 0.3);
  S.soft(10.52, 0.62, 0.36, 0.4, 0.2, 0.42, P.linen, 'fabric', 0.08);

  // Tallboy on the rest of the east wall, centred under its picture.
  E.solid(30.95, 32.15, 1.24, 0.5);
  E.box(31.55, 0, 0.24, 1.1, 0.1, 0.42, DARK);
  E.box(31.55, 0.1, 0.24, 1.18, 1.09, 0.46, P.walnut, 'planks');
  E.box(31.55, 1.19, 0.25, 1.22, 0.05, 0.5, P.oak, 'planks');
  for (let r = 0; r < 4; r++) {
    E.box(31.55, 0.13 + r * 0.265, 0.48, 1.08, 0.235, 0.02, P.oak, 'planks');
    for (const s of [-1, 1]) E.box(31.55 + s * 0.3, 0.235 + r * 0.265, 0.495, 0.16, 0.035, 0.02, P.brass);
  }
  k.picture('-x', 10.9, 2.0, 31.55, 0.7, 0.8, P.oak, P.cream, [[0.28, 0.72, 0.15, 0.8, P.slate], [0.38, 0.62, 0.55, 0.85, 0xb09878]]);
  k.books(10.62, 1.24, 31.24, 0.34, 0.2, 'z', [P.terracotta, P.slateDark, P.cream, P.olive], 0.3);
  E.rings(31.92, 1.24, 0.25, [[0, 0.1, 0.1], [0.1, 0.2, 0.2], [0.2, 0.08, 0.08], [0.25, 0.11, 0.11]], P.terracotta);

  // ---- south window: seat between heavy curtains, centred on the pane
  S.solid(5.82, 7.18, 0.54, 0.48);
  S.box(6.5, 0, 0.23, 1.28, 0.08, 0.42, DARK);
  S.box(6.5, 0.08, 0.24, 1.36, 0.34, 0.48, P.walnut, 'planks');
  for (const x of [6.17, 6.83]) S.box(x, 0.13, 0.485, 0.58, 0.24, 0.015, P.oak, 'planks');
  S.soft(6.5, 0.42, 0.25, 1.34, 0.11, 0.46, P.sage, 'fabric', 0.045);
  S.soft(6.06, 0.52, 0.17, 0.38, 0.3, 0.16, P.cream, 'fabric', 0.06);
  S.box(6.5, 2.46, 0.2, 2.6, 0.05, 0.05, P.brass);
  for (const s of [-1, 1]) k.curtain(6.5 + s, 0.05, 33.7, 0.62, 2.43, P.linen, 4);

  // ---- reading corner: lamp, table and armchair in one row from the corner, footstool in front of the chair
  k.rug(3.55, 32.55, 2.3, 1.7, 0x94805c, 0x56684c);
  S.solid(2.1, 2.5, 1.75, 0.4);
  S.rings(2.3, 0, 0.2, [[0, 0.38, 0.38], [0.04, 0.38, 0.38], [0.07, 0.08, 0.08]], DARK);
  S.box(2.3, 0.05, 0.2, 0.05, 1.42, 0.05, P.brass);
  S.glow(2.3, 1.42, 0.2, 0.36, 0.28, 0.36, power);
  S.box(2.3, 1.7, 0.2, 0.38, 0.025, 0.38, P.oak);
  S.solid(2.52, 3.04, 0.56, 0.52);
  S.rings(2.78, 0, 0.27, [[0, 0.34, 0.34], [0.05, 0.3, 0.3], [0.1, 0.1, 0.1], [0.5, 0.1, 0.1], [0.51, 0.5, 0.5], [0.56, 0.5, 0.5]], P.walnut, 'planks');
  S.rings(2.86, 0.56, 0.33, [[0, 0.07, 0.07], [0.09, 0.11, 0.11]], P.ivory);
  S.box(2.7, 0.56, 0.2, 0.2, 0.04, 0.16, P.terracotta);
  S.solid(3.06, 4.04, 0.92, 0.95);
  for (const x of [3.14, 3.96]) for (const o of [0.12, 0.86]) S.box(x, 0, o, 0.08, 0.16, 0.08, DARK);
  S.soft(3.55, 0.14, 0.49, 0.98, 0.2, 0.92, SEAT, 'fabric', 0.05);
  S.soft(3.55, 0.3, 0.13, 0.96, 0.64, 0.25, SEAT, 'fabric', 0.09);
  for (const s of [-1, 1]) S.soft(3.55 + s * 0.4, 0.3, 0.52, 0.18, 0.34, 0.86, 0x8a6a30, 'fabric', 0.06);
  S.soft(3.55, 0.33, 0.58, 0.62, 0.17, 0.72, 0xb08c48, 'fabric', 0.06);
  S.soft(3.55, 0.5, 0.31, 0.46, 0.3, 0.15, P.cream, 'fabric', 0.06);
  S.solid(3.25, 3.85, 0.42, 1.55, 1.1);
  for (const x of [3.32, 3.78]) for (const o of [1.17, 1.48]) S.box(x, 0, o, 0.06, 0.16, 0.06, DARK);
  S.soft(3.55, 0.14, 1.325, 0.6, 0.28, 0.45, SEAT, 'fabric', 0.06);
  k.picture('-z', 3.55, 1.78, 33.9, 1.1, 0.8, P.oak, P.cream, [[0.08, 0.92, 0.1, 0.4, 0x7c8a66], [0.3, 0.55, 0.36, 0.78, P.terracotta], [0.6, 0.86, 0.36, 0.62, P.slate]]);

  // Bookcase between the reading corner and the west window.
  W.solid(29.75, 31.65, 2.07, 0.36);
  W.box(30.7, 0, 0.03, 1.9, 2.05, 0.06, P.soot, 'planks');
  for (const z of [29.78, 30.7, 31.62]) W.box(z, 0, 0.18, 0.06, 2.05, 0.36, P.walnut, 'planks');
  for (const y of [0.06, 0.5, 0.9, 1.3, 1.68]) W.box(30.7, y, 0.175, 1.86, 0.045, 0.33, P.oak, 'planks');
  W.box(30.7, 2, 0.19, 1.98, 0.07, 0.38, P.walnut, 'planks');
  for (const z of [30.24, 31.16]) { W.box(z, 0.12, 0.33, 0.84, 0.37, 0.03, P.walnut, 'planks'); W.box(z, 0.29, 0.355, 0.2, 0.035, 0.03, P.brass); }
  const spines = [P.terracotta, P.slateDark, P.cream, P.olive, P.ochre, P.sage];
  for (const [z, y, run] of [[30.12, 0.545, 0.6], [31.24, 0.545, 0.66], [30.3, 0.945, 0.7], [31.02, 0.945, 0.5], [30.1, 1.345, 0.56]]) k.books(2.3, y, z, run, 0.22, 'z', spines, 0.31);
  W.rings(31.42, 0.945, 0.19, [[0, 0.12, 0.12], [0.1, 0.2, 0.2], [0.22, 0.07, 0.07], [0.27, 0.1, 0.1]], P.sage);
  W.rings(31.16, 1.345, 0.19, [[0, 0.16, 0.16], [0.1, 0.26, 0.26], [0.24, 0.2, 0.2]], P.ivory);
  W.box(30.24, 1.725, 0.19, 0.62, 0.2, 0.28, P.wicker, 'fabric');
  W.box(31.16, 1.725, 0.19, 0.5, 0.16, 0.26, P.linen, 'fabric');

  // ---- west window: radiator under the sill, curtains on both sides, opposite the bed
  W.solid(27.3, 28.7, 0.74, 0.16);
  for (let i = 0; i < 10; i++) W.box(27.37 + i * 0.14, 0.1, 0.1, 0.1, 0.62, 0.11, 0xb4ab94);
  for (const y of [0.16, 0.6]) W.box(28, y, 0.1, 1.4, 0.06, 0.07, 0x978f7b);
  W.box(28, 2.46, 0.2, 2.6, 0.05, 0.05, P.brass);
  for (const s of [-1, 1]) k.curtain(2.3, 0.05, 28 + s, 0.62, 2.43, P.linen, 4, { ry: Math.PI / 2 });

  // Dressing mirror between wardrobe and window: matt bands, no reflection.
  k.picture('+x', 2.1, 1.12, 25.7, 0.72, 1.9, P.oak, 0x55666a, [[0, 1, 0, 0.2, 0x4a3b2c], [0.12, 0.4, 0.2, 1, 0x67797c], [0.5, 0.6, 0.2, 1, 0x607276]], 0, 0.07);

  // ---- wardrobe filling the north-west corner: closed, open with clothes, closed
  W.solid(22.1, 24.7, 2.2, 0.64);
  W.box(23.4, 0, 0.31, 2.6, 0.12, 0.56, DARK);
  W.box(23.4, 0.12, 0.03, 2.6, 2, 0.06, P.soot, 'planks');
  for (const z of [22.13, 22.97, 23.83, 24.67]) W.box(z, 0.12, 0.31, 0.06, 2, 0.62, P.walnut, 'planks');
  for (const y of [0.12, 2.06]) W.box(23.4, y, 0.31, 2.56, 0.06, 0.6, P.walnut, 'planks');
  W.box(23.4, 2.12, 0.33, 2.6, 0.08, 0.66, P.oak, 'planks');
  for (const c of [22.55, 24.25]) for (const s of [-1, 1]) {
    W.box(c + s * 0.2, 0.2, 0.6, 0.375, 1.84, 0.04, P.oak, 'planks');
    for (const [y, h] of [[0.28, 0.62], [1.0, 0.94]]) W.box(c + s * 0.2, y, 0.625, 0.24, h, 0.015, P.walnut, 'planks');
    W.box(c + s * 0.05, 1.02, 0.64, 0.03, 0.24, 0.03, P.brass);
  }
  W.box(23.4, 1.94, 0.32, 0.8, 0.035, 0.035, P.brass);
  ([[P.sage, 1.05], [P.cream, 0.9], [P.slate, 1.12], [0x8a5136, 0.8], [P.linen, 1.0], [P.olive, 0.94]] as const).forEach(([c, h], i) =>
    W.soft(23.08 + i * 0.125, 1.92 - h, 0.33, 0.09, h, 0.42, c, 'fabric', 0.035));
  W.box(23.4, 0.52, 0.31, 0.8, 0.04, 0.56, P.oak, 'planks');
  k.folded(2.43, 0.56, 23.4, 0.4, 0.62, [P.linen, P.terracotta], 2, 0.09);
  for (const z of [23.27, 23.47]) W.soft(z, 0.18, 0.42, 0.11, 0.1, 0.28, 0x4a3426, 'fabric', 0.035);
  W.soft(22.75, 2.2, 0.32, 0.9, 0.26, 0.46, 0x7d5a38, 'planks', 0.05);                         // suitcase on top
  W.box(22.75, 2.2, 0.32, 0.08, 0.27, 0.47, DARK);
  W.rings(24.1, 2.2, 0.32, [[0, 0.42, 0.42], [0.2, 0.42, 0.42], [0.21, 0.46, 0.46], [0.27, 0.46, 0.46]], P.sage, 'fabric');

  // Coats on hooks between wardrobe and door.
  N.box(4.3, 1.68, 0.02, 1.7, 0.14, 0.04, P.walnut, 'planks');
  for (let i = 0; i < 5; i++) N.box(3.6 + i * 0.35, 1.7, 0.07, 0.04, 0.05, 0.08, P.brass);
  N.soft(3.95, 0.78, 0.12, 0.44, 0.96, 0.17, 0x56603f, 'fabric', 0.06);
  N.soft(4.65, 0.92, 0.11, 0.36, 0.82, 0.15, P.linen, 'fabric', 0.06);
  N.soft(5.0, 1.2, 0.09, 0.16, 0.54, 0.1, 0x8a5136, 'fabric', 0.04);

  // ---- sewing table on the east wall, a hem still under the needle
  E.solid(23.1, 24.7, 0.8, 0.66);
  E.box(23.9, 0.74, 0.33, 1.6, 0.06, 0.66, P.oak, 'planks');
  E.box(23.9, 0.6, 0.33, 1.5, 0.14, 0.58, P.walnut, 'planks');
  for (const z of [23.17, 24.63]) for (const o of [0.08, 0.59]) E.box(z, 0, o, 0.08, 0.62, 0.08, P.walnut, 'planks');
  E.box(23.8, 0.8, 0.3, 0.52, 0.07, 0.22, P.charcoal);                                        // machine
  E.box(23.99, 0.87, 0.3, 0.12, 0.24, 0.14, P.charcoal);
  E.box(23.8, 1.05, 0.3, 0.5, 0.1, 0.13, P.charcoal);
  E.box(23.59, 0.9, 0.3, 0.07, 0.16, 0.1, P.brass);
  E.rings(24.08, 0.98, 0.3, [[0, 0.05, 0.12], [0.06, 0.05, 0.2], [0.12, 0.05, 0.12]], P.brass);
  E.box(23.38, 0.805, 0.36, 0.4, 0.035, 0.58, P.sage, 'fabric');
  E.soft(23.38, 0.42, 0.675, 0.38, 0.42, 0.05, P.sage, 'fabric', 0.02);
  E.rings(24.42, 0.8, 0.22, [[0, 0.24, 0.24], [0.13, 0.3, 0.3]], P.wicker, 'fabric');
  for (const [z, c] of [[24.36, P.terracotta], [24.47, P.cream]]) E.rings(z, 0.89, 0.22, [[0, 0.1, 0.1], [0.05, 0.13, 0.13], [0.1, 0.08, 0.08]], c);
  k.picture('-x', 10.9, 1.7, 23.9, 1.2, 0.74, P.walnut, 0xa39572, [[0.06, 0.3, 0.12, 0.88, P.cream], [0.36, 0.62, 0.12, 0.88, P.sage], [0.68, 0.94, 0.12, 0.88, P.clay]]);
  E.solid(23.65, 24.15, 0.95, 1.2, 0.72);                                                      // chair, facing the table
  for (const z of [23.69, 24.11]) { E.box(z, 0, 0.77, 0.06, 0.42, 0.06, P.walnut, 'planks'); E.box(z, 0, 1.17, 0.06, 0.95, 0.06, P.walnut, 'planks'); }
  E.box(23.9, 0.4, 0.96, 0.5, 0.05, 0.48, P.oak, 'planks');
  E.soft(23.9, 0.45, 0.95, 0.44, 0.06, 0.42, P.sage, 'fabric', 0.025);
  for (const y of [0.62, 0.8]) E.box(23.9, y, 1.175, 0.4, 0.1, 0.035, P.oak, 'planks');

  // Rubber plant squared into the north-east corner.
  E.solid(22.1, 22.6, 1.6, 0.5);
  E.rings(22.35, 0, 0.25, [[0, 0.3, 0.3], [0.36, 0.44, 0.44], [0.4, 0.46, 0.46], [0.42, 0.38, 0.38]], P.terracotta, 'fabric', 0.5);
  k.box(10.65, 0.38, 22.35, 0.05, 1.05, 0.05, 0x4a3b28);
  for (let i = 0; i < 11; i++) {
    const t = i * 2.4, r = 0.13 + (i % 3) * 0.02;
    k.rings(10.65 + Math.cos(t) * r, 0.72 + i * 0.09, 22.35 + Math.sin(t) * r, [[0, 0.03, 0.05], [0.05, 0.2, 0.15], [0.22, 0.02, 0.03]], i % 3 ? 0x43583a : 0x5c7048, 'fabric', 0.5, { ry: -t, rz: -0.75 });
  }
  k.picture('+z', 8.7, 1.72, 22.1, 1.2, 0.86, P.oak, P.cream, [[0, 1, 0, 0.36, 0x6d7a58], [0.2, 0.5, 0.3, 0.7, P.slate], [0.62, 0.8, 0.55, 0.8, P.ochre]]);

  // Slippers beside the bed.
  for (const [z, r] of [[29.32, 0.1], [29.5, -0.14]]) k.soft(9.35, 0.02, z, 0.27, 0.07, 0.11, P.terracotta, 'fabric', 0.03, { ry: r });
}
