import type { Level } from '../level';
import type { Finish, Kit } from './kit';
import { P } from './kit';

const PAINT = 0x5f7168, PAINT_DARK = 0x3f4d47, BEIGE = 0xa39675, KRAFT = 0x94774f, RUST = 0x8a4a2a, SHEET = 0xbab199, TAN = 0x8f7a58, GREY_BLUE = 0x6c8078, ENAMEL = 0xaaa692, GLASS = 0x1b272c;

/**
 * Room 4, laundry and housekeeping store. x 2.1..9.9, z 8.1..17.9. Dominant: grey-green steel and dirty beige.
 * Axes: the wet wall, floor drain, airer and folding table are centred on x 6 (window, door and ceiling light);
 * the linen wall is symmetric about the west window at z 12. Signature: the ironing board and the two portholes.
 */
export function furnishRoom4(L: Level) {
  const k = L.kit, X = 6;
  // Tiled floor centred in the room inside an even border, and a wipe-clean wall band that stops at the door.
  k.box(X, 0, 13, 7.8, 0.006, 9.8, PAINT_DARK, 'grunge');
  k.box(X, 0.004, 13, 7.5, 0.008, 9.5, 0x7c8078, 'tiles');
  const band = (axis: 'x' | 'z', c: number, from: number, to: number) => {
    tileRun(k, axis, c, from, to, 0.1, 0.75, 0.02, BEIGE);
    const put = (y: number, h: number, t: number, col: number) => axis === 'x' ? k.box((from + to) / 2, y, c, to - from, h, t * 2, col) : k.box(c, y, (from + to) / 2, t * 2, h, to - from, col);
    put(0, 0.1, 0.035, PAINT_DARK); put(0.85, 0.05, 0.035, PAINT);
  };
  band('x', 8.1, 2.1, 9.9); band('z', 2.1, 8.1, 17.9); band('z', 9.9, 8.1, 17.9); band('x', 17.9, 2.1, 5.2); band('x', 17.9, 6.8, 9.9);

  // West wall: two steel runs either side of the window, joined by a low hamper unit under the sill.
  L.solid(2.1, 2.55, 2.03, 8.1, 11); L.solid(2.1, 2.55, 0.86, 11, 13); L.solid(2.1, 2.55, 2.03, 13, 15.9);
  steelRun(k, 8.1); steelRun(k, 13);
  const sx = 2.34, D1 = 0.1, D2 = 0.56, D3 = 1.06, D4 = 1.56, TOP = 2.03;
  for (const z of [8.5, 9.15]) carton(k, sx, D1, z, 0.36, 0.34, 0.56);
  bucket(k, sx, D1, 9.95, 0.32, P.steel); bucket(k, sx, D1, 10.5, 0.32, RUST);
  for (const [z, c] of [[8.42, RUST], [8.88, PAINT_DARK], [9.34, BEIGE], [9.95, PAINT_DARK], [10.5, RUST]]) bin(k, D2, z, c);
  stack(k, sx, D3, 8.5, 0.36, 0.54, [SHEET, TAN, SHEET], 3, 0.1); stack(k, sx, D3, 9.14, 0.36, 0.54, [GREY_BLUE, SHEET], 2, 0.1);
  stack(k, sx, D3, 9.98, 0.36, 0.56, [SHEET, GREY_BLUE, SHEET, TAN], 4, 0.095); stack(k, sx, D3, 10.6, 0.36, 0.5, [TAN], 1, 0.11);
  stack(k, sx, D4, 8.6, 0.36, 0.6, [GREY_BLUE, GREY_BLUE, SHEET], 3, 0.1); jars(k, sx, D4, 10.2, 4);
  carton(k, sx, TOP, 8.55, 0.38, 0.3, 0.62); k.soft(sx, TOP, 9.96, 0.38, 0.22, 1.2, 0x6b5638, 'fabric', 0.08);

  carton(k, sx, D1, 13.45, 0.36, 0.34, 0.6); carton(k, sx, D1, 14.08, 0.36, 0.24, 0.5);
  carton(k, sx, D1, 14.86, 0.36, 0.34, 0.56); carton(k, sx, D1, 15.5, 0.36, 0.34, 0.56);
  for (const [z, c] of [[13.42, BEIGE], [13.95, RUST], [14.75, BEIGE], [15.21, PAINT_DARK], [15.62, RUST]]) bin(k, D2, z, c);
  stack(k, sx, D3, 13.42, 0.36, 0.56, [SHEET, GREY_BLUE, SHEET, TAN], 4, 0.095); stack(k, sx, D3, 14.05, 0.36, 0.52, [TAN, SHEET], 2, 0.1);
  stack(k, sx, D3, 14.86, 0.36, 0.56, [SHEET, SHEET, GREY_BLUE], 3, 0.1); stack(k, sx, D3, 15.5, 0.36, 0.56, [GREY_BLUE, SHEET, TAN, SHEET], 4, 0.095);
  jars(k, sx, D4, 13.7, 4); stack(k, sx, D4, 15.4, 0.36, 0.6, [TAN, SHEET, GREY_BLUE], 3, 0.1);
  k.curtain(2.55, 0.62, 14.05, 0.44, 0.54, SHEET, 3, { ry: Math.PI / 2 });                                  // one sheet slipping off its pile
  carton(k, sx, TOP, 15.45, 0.38, 0.3, 0.62); k.soft(sx, TOP, 14.04, 0.38, 0.22, 1.2, GREY_BLUE, 'fabric', 0.08);

  k.box(2.325, 0.8, 12, 0.45, 0.06, 2, P.oak, 'planks'); k.box(2.325, 0, 12, 0.41, 0.09, 2, PAINT_DARK);
  for (const z of [11.03, 11.67, 12.33, 12.97]) k.box(2.325, 0.09, z, 0.43, 0.71, 0.06, PAINT, 'grunge');
  k.box(2.13, 0.09, 12, 0.03, 0.71, 1.9, P.soot);
  for (const z of [11.35, 12, 12.65]) { k.rings(2.34, 0.1, z, [[0, 0.32, 0.46], [0.46, 0.38, 0.54], [0.5, 0.4, 0.56]], P.wicker, 'boucle', 0.2); k.soft(2.34, 0.56, z, 0.32, 0.1, 0.46, z === 12 ? GREY_BLUE : SHEET, 'fabric', 0.04); }
  // Somebody's break: a mug and a dying plant on the axis of the window.
  k.rings(2.33, 0.86, 12, [[0, 0.15, 0.15], [0.17, 0.22, 0.22]], P.terracotta, 'flat', 0.5);
  for (const [dz, h, t] of [[-0.06, 0.3, 0.35], [0.05, 0.36, -0.2], [0, 0.26, -0.7], [0.02, 0.24, 0.85]]) k.box(2.33, 1.02, 12 + dz, 0.05, h, 0.09, t > 0 ? P.moss : 0x7c6a3a, 'flat', { rx: t });
  k.rings(2.38, 0.86, 12.5, [[0, 0.09, 0.09], [0.12, 0.11, 0.11]], P.ivory, 'flat', 0.5);

  // North wall: washer, twin sink and dryer in one flush run centred under the window.
  L.solid(4.55, 7.45, 0.9, 8.1, 8.84);
  machine(k, 4.925, true); machine(k, 7.075, false); sink(k, X);
  k.box(7.075, 0.16, 8.86, 0.3, 0.34, 0.035, SHEET, 'fabric'); k.box(7.0, 0.1, 8.86, 0.13, 0.1, 0.03, SHEET, 'fabric');                                                       // a sheet left hanging out of the dryer
  k.box(4.8, 0.9, 8.4, 0.34, 0.24, 0.3, P.ochre); k.box(4.8, 0.96, 8.4, 0.35, 0.09, 0.31, P.ivory);
  stack(k, 7.08, 0.9, 8.42, 0.5, 0.42, [SHEET, GREY_BLUE, SHEET], 3, 0.09);
  // Ironing board and laundry sack hang at equal distances from the window.
  const bx = 3.55, hook = 2 * X - bx;
  for (const t of [-0.3, 0.3]) k.box(bx, 0.98, 8.15, 0.06, 1.3, 0.05, P.steel, 'flat', { rz: t });
  k.box(bx, 0.97, 8.15, 0.52, 0.06, 0.06, P.steel);
  k.rings(bx, 1.21, 8.2, [[0, 0.4, 0.05], [0.72, 0.4, 0.05], [1.0, 0.28, 0.05], [1.19, 0.1, 0.05]], P.slate, 'fabric', 0.2);
  k.rings(bx, 1.17, 8.18, [[0, 0.48, 0.05], [0.76, 0.48, 0.05], [1.06, 0.34, 0.05], [1.27, 0.14, 0.05]], 0x2f3a42, 'flat', 0.2);
  k.box(hook, 2.0, 8.15, 0.62, 0.08, 0.08, P.walnut, 'planks');
  k.rings(hook, 1.12, 8.22, [[0, 0.3, 0.12], [0.12, 0.5, 0.2], [0.5, 0.44, 0.18], [0.74, 0.18, 0.09], [0.86, 0.26, 0.12]], BEIGE, 'fabric', 0.45);

  // Mop sink squared into the north-east corner, with the wringer bucket standing in it.
  const mx = 9.5, mz = 8.5;
  L.solid(9.1, 9.9, 0.8, 8.1, 8.9);
  k.box(mx, 0, mz, 0.8, 0.05, 0.8, 0x3a4340);
  for (const s of [-1, 1]) { k.box(mx, 0, mz + s * 0.36, 0.8, 0.2, 0.08, ENAMEL, 'grunge'); k.box(mx + s * 0.36, 0, mz, 0.08, 0.2, 0.64, ENAMEL, 'grunge'); }
  k.rings(mx, 0.09, mz, [[0, 0.38, 0.36], [0.4, 0.58, 0.52], [0.45, 0.62, 0.56]], P.ochre, 'flat', 0.35);
  k.rings(mx, 0.545, mz, [[0, 0.5, 0.44], [0.002, 0.5, 0.44]], 0x2c3432, 'flat', 0.35);
  k.box(mx - 0.14, 0.5, mz, 0.24, 0.26, 0.46, PAINT, 'grunge');
  k.box(mx + 0.12, 0.42, mz - 0.1, 0.055, 1.25, 0.055, P.oak, 'planks', { rx: -0.14, rz: -0.1 });
  k.box(9.83, 1.1, mz, 0.12, 0.1, 0.1, P.brass); k.box(9.78, 1.04, mz, 0.06, 0.1, 0.06, P.brass);

  // East wall: linen cart under the notice, supply cabinet on the ceiling-light axis, then the broom rail.
  L.solid(9.2, 9.9, 1.02, 9.65, 11.15);
  cart(k, 9.55, 10.4);
  k.picture('-x', 9.9, 1.86, 10.4, 1.0, 1.15, PAINT_DARK, SHEET,
    [[0, 1, 0.8, 1, PAINT], [0.08, 0.28, 0.54, 0.72, RUST], [0.36, 0.9, 0.58, 0.68, 0x77786c], [0.08, 0.28, 0.3, 0.48, P.ochre], [0.36, 0.8, 0.34, 0.44, 0x77786c], [0.08, 0.28, 0.06, 0.24, P.teal], [0.36, 0.86, 0.1, 0.2, 0x77786c]]);
  L.solid(9.4, 9.9, 2.1, 11.9, 14.1);
  cabinet(k, 9.65, 13);
  const wx = 9.8, rail = 15.6;
  k.box(9.86, 1.62, rail, 0.07, 0.1, 1.7, P.oak, 'planks');
  for (const s of [-0.6, 0, 0.6]) { k.box(wx, 0.62, rail + s, 0.05, 1.3, 0.055, 0x9b7a4e, 'planks'); k.box(9.81, 1.6, rail + s, 0.09, 0.13, 0.13, PAINT_DARK); }
  k.box(wx, 0.5, rail - 0.6, 0.09, 0.12, 0.44, P.walnut, 'planks'); k.rings(wx, 0.26, rail - 0.6, [[0, 0.14, 0.52], [0.24, 0.09, 0.42]], P.ochre, 'boucle', 0.2);
  k.rings(wx, 1.78, rail, [[0, 0.17, 0.42], [0.12, 0.18, 0.4], [0.4, 0.09, 0.14]], SHEET, 'fabric', 0.4);
  k.box(wx, 0.5, rail + 0.6, 0.07, 0.12, 0.5, P.soot);

  // South wall, east of the door: changing bench with a wall cupboard centred above it.
  const sc = 8.35;
  L.solid(sc - 0.9, sc + 0.9, 0.46, 17.5, 17.9);
  k.box(sc, 0.39, 17.7, 1.8, 0.07, 0.4, P.oak, 'planks');
  for (const s of [-0.78, 0, 0.78]) k.box(sc + s, 0, 17.7, 0.07, 0.39, 0.34, PAINT_DARK);
  stack(k, sc - 0.5, 0.46, 17.7, 0.5, 0.34, [GREY_BLUE, SHEET], 2, 0.08);
  for (const s of [0.08, 0.24]) k.soft(sc + 0.35 + s, 0.012, 17.66, 0.11, 0.11, 0.28, P.soot, 'flat', 0.03);  // work shoes under the bench
  k.box(sc, 1.2, 17.83, 1.4, 0.8, 0.14, PAINT_DARK, 'grunge');
  for (const s of [-0.35, 0.35]) { k.box(sc + s, 1.23, 17.75, 0.67, 0.74, 0.03, PAINT, 'grunge'); k.box(sc + s * 0.22, 1.5, 17.72, 0.04, 0.2, 0.03, P.soot); }

  // South wall, west of the door: water heater in the corner and a square carton stack beside it.
  L.solid(2.1, 2.9, 1.95, 17.1, 17.9); L.solid(2.95, 4.45, 0.72, 17.2, 17.9);
  k.box(2.5, 0, 17.5, 0.78, 0.1, 0.78, PAINT_DARK);
  k.rings(2.5, 0.1, 17.5, [[0, 0.74, 0.74], [1.7, 0.74, 0.74], [1.84, 0.4, 0.4]], ENAMEL, 'grunge', 0.55);
  for (const y of [0.32, 1.52]) k.rings(2.5, y, 17.5, [[0, 0.765, 0.765], [0.08, 0.765, 0.765]], RUST, 'grunge', 0.55);
  k.box(2.5, 0.62, 17.12, 0.3, 0.36, 0.05, PAINT_DARK);
  k.box(2.5, 1.9, 17.5, 0.16, 1.1, 0.16, P.steel, 'grunge');
  for (const s of [-0.24, 0.24]) k.box(2.5 + s, 1.8, 17.78, 0.08, 0.86, 0.08, s > 0 ? PAINT : RUST, 'grunge');
  k.box(6.05, 2.62, 17.82, 7.6, 0.1, 0.1, PAINT, 'grunge');
  for (const x of [3.8, 8.35]) k.box(x, 2.58, 17.81, 0.1, 0.18, 0.17, RUST, 'grunge');
  carton(k, 3.32, 0, 17.55, 0.74, 0.72, 0.7); carton(k, 4.08, 0, 17.55, 0.74, 0.72, 0.7); carton(k, 3.7, 0.72, 17.57, 0.7, 0.5, 0.62);

  // Folding table under the ceiling light; the last sheet of the shift is still half folded on it.
  L.solid(X - 1.2, X + 1.2, 0.88, 12.45, 13.55);
  k.box(X, 0.8, 13, 2.4, 0.08, 1.1, P.oak, 'planks'); k.box(X, 0.74, 13, 2.2, 0.06, 0.94, PAINT_DARK);
  for (const s of [-1, 1]) for (const t of [-1, 1]) k.box(X + s * 1.08, 0, 13 + t * 0.43, 0.09, 0.76, 0.09, PAINT, 'grunge');
  k.box(X, 0.22, 13, 2.2, 0.05, 0.9, PAINT, 'grunge');
  for (const s of [-0.65, 0.65]) { k.rings(X + s, 0.27, 13, [[0, 0.62, 0.56], [0.28, 0.74, 0.66], [0.33, 0.78, 0.7]], P.wicker, 'boucle', 0.2); k.soft(X + s, 0.54, 13, 0.62, 0.13, 0.54, s > 0 ? SHEET : GREY_BLUE, 'fabric', 0.05); }
  stack(k, X - 0.85, 0.88, 12.75, 0.52, 0.42, [SHEET, SHEET, TAN, SHEET, GREY_BLUE], 5, 0.085); stack(k, X - 0.85, 0.88, 13.25, 0.52, 0.42, [GREY_BLUE, SHEET, SHEET], 3, 0.085);
  stack(k, X - 0.2, 0.88, 12.75, 0.52, 0.42, [TAN, SHEET, GREY_BLUE], 3, 0.085);
  k.drape(X + 0.78, 0.63, 13, 0.86, 0.33, 1.13, SHEET, 'fabric', 0.02);
  k.rings(X - 0.2, 0.88, 13.22, [[0, 0.32, 0.17], [0.07, 0.3, 0.15], [0.12, 0.16, 0.1]], P.steel, 'flat', 0.5); k.box(X - 0.2, 1.05, 13.22, 0.22, 0.05, 0.06, P.soot); k.box(X - 0.28, 0.99, 13.22, 0.05, 0.08, 0.06, P.soot);

  // Floor drain square on the axis between table and sinks, under a ceiling airer with the last wash still on it.
  k.box(X, 0.014, 10.5, 1.0, 0.003, 1.0, 0x5d5a4e, 'grunge'); k.box(X, 0.02, 10.5, 0.5, 0.004, 0.5, PAINT_DARK);
  for (let i = -1; i < 2; i++) k.box(X, 0.03, 10.5 + i * 0.14, 0.4, 0.002, 0.07, P.soot);
  for (const s of [-1.5, 1.5]) { k.box(X + s, 2.6, 10.5, 0.06, 0.06, 1.0, PAINT_DARK); k.box(X + s, 2.66, 10.5, 0.04, 0.34, 0.04, PAINT_DARK); }
  for (const z of [10.1, 10.9]) k.box(X, 2.62, z, 3.1, 0.05, 0.05, P.oak);
  for (const [x, z, w, c] of [[5.15, 10.1, 0.9, SHEET], [6.2, 10.1, 0.7, GREY_BLUE], [6.95, 10.1, 0.5, SHEET], [5.5, 10.9, 0.7, TAN], [6.75, 10.9, 0.9, SHEET]]) k.curtain(x, 2.12, z, w, 0.54, c, 3);
}

/** Wall tiles 0.5 m square, centred between `from` and `to` with equal plain margins. */
export function tileRun(k: Kit, axis: 'x' | 'z', c: number, from: number, to: number, y: number, h: number, t: number, col: number) {
  const len = to - from, n = Math.floor((len + 0.001) / 0.5) * 0.5, m = (len - n) / 2;
  const put = (a: number, w: number, f: Finish) => { if (w > 0.01) { if (axis === 'x') k.box(a, y, c, w, h, t * 2, col, f); else k.box(c, y, a, t * 2, h, w, col, f); } };
  put((from + to) / 2, n, 'tiles'); put(from + m / 2, m, 'grunge'); put(to - m / 2, m, 'grunge');
}

/** Folded linen, one plain block per piece: the brushwork softens the edges, and a store holds dozens. */
function stack(k: Kit, x: number, y: number, z: number, w: number, d: number, colors: number[], n: number, each: number) {
  for (let i = 0; i < n; i++) k.box(x, y + i * each, z, w - (i % 2) * 0.03, each - 0.012, d - ((i + 1) % 2) * 0.03, colors[i % colors.length], 'fabric');
}

/** Two bays of open painted-steel shelving, 2.9 m along z from z0, flush to the west wall. */
function steelRun(k: Kit, z0: number) {
  for (const z of [0.035, 1.45, 2.865]) for (const x of [2.135, 2.515]) k.box(x, 0, z0 + z, 0.07, 2.03, 0.07, PAINT, 'grunge');
  for (const y of [0.05, 0.51, 1.01, 1.51, 1.98]) k.box(2.33, y, z0 + 1.45, 0.42, 0.05, 2.8, PAINT, 'grunge');
  for (const z of [0.74, 2.16]) k.box(2.55, 1.49, z0 + z, 0.02, 0.09, 0.3, P.ivory);
}

/** Front-loading washer or dryer, 0.75 wide, back to the north wall. */
function machine(k: Kit, x: number, washer: boolean) {
  k.box(x, 0, 8.44, 0.7, 0.08, 0.64, P.soot); k.box(x, 0.08, 8.45, 0.73, 0.78, 0.7, ENAMEL, 'grunge'); k.box(x, 0.86, 8.45, 0.75, 0.04, 0.72, 0x8c8a7a);
  k.box(x, 0.7, 8.81, 0.69, 0.13, 0.025, PAINT_DARK);
  k.rings(x + 0.2, 0.765, 8.82, [[0, 0.1, 0.1], [0.03, 0.1, 0.1]], P.ivory, 'flat', 0.55, { rx: Math.PI / 2 }); k.box(x - 0.18, 0.72, 8.825, 0.24, 0.08, 0.02, ENAMEL);
  k.rings(x, 0.39, 8.79, [[0, 0.54, 0.54], [0.045, 0.5, 0.5]], P.steel, 'flat', 0.58, { rx: Math.PI / 2 });
  k.rings(x, 0.39, 8.836, [[0, 0.38, 0.38], [0.006, 0.38, 0.38]], GLASS, 'flat', 0.58, { rx: Math.PI / 2 });
  if (washer) k.box(x - 0.06, 0.29, 8.845, 0.06, 0.22, 0.004, 0x5d7077, 'flat', { rz: -0.5 });
}

/** Twin steel utility sink, 1.4 wide, on legs with a shelf of bottles underneath. */
function sink(k: Kit, x: number) {
  for (const s of [-1, 1]) for (const z of [8.18, 8.76]) k.box(x + s * 0.64, 0, z, 0.08, 0.56, 0.08, P.iron);
  k.box(x, 0.16, 8.46, 1.3, 0.04, 0.6, P.iron); k.box(x, 0.54, 8.46, 1.38, 0.05, 0.68, P.iron);
  k.box(x, 0.56, 8.79, 1.4, 0.33, 0.06, P.steel, 'grunge'); k.box(x, 0.56, 8.17, 1.4, 0.33, 0.14, P.steel, 'grunge');
  for (const s of [-0.66, 0, 0.66]) k.box(x + s, 0.56, 8.5, 0.08, 0.32, 0.56, P.steel, 'grunge');
  for (const s of [-0.33, 0.33]) { k.box(x + s, 0.6, 8.5, 0.58, 0.02, 0.52, 0x2f3937); k.box(x + s, 0.88, 8.18, 0.07, 0.3, 0.07, P.brass); k.box(x + s, 1.14, 8.31, 0.06, 0.06, 0.28, P.brass); }
  k.box(x, 0.2, 8.46, 0.09, 0.36, 0.09, RUST);
  for (const [s, c, h] of [[-0.46, P.teal, 0.3], [-0.24, SHEET, 0.24], [0.26, RUST, 0.26], [0.48, P.olive, 0.32]]) bottle(k, x + s, 0.2, 8.56, h, c);
}

function bottle(k: Kit, x: number, y: number, z: number, h: number, c: number) {
  k.rings(x, y, z, [[0, 0.16, 0.16], [h * 0.7, 0.16, 0.16], [h, 0.07, 0.07]], c, 'flat', 0.45);
}

/** Canvas linen cart on castors, long side to the east wall. */
function cart(k: Kit, x: number, z: number) {
  for (const s of [-0.27, 0.27]) for (const t of [-0.62, 0.62]) k.box(x + s, 0, z + t, 0.08, 0.14, 0.12, P.soot);
  k.box(x, 0.14, z, 0.68, 0.06, 1.48, P.iron);
  k.rings(x, 0.2, z, [[0, 0.56, 1.32], [0.62, 0.66, 1.44]], TAN, 'fabric', 0.12);
  k.box(x - 0.325, 0.82, z, 0.05, 0.06, 1.5, P.steel); k.box(x + 0.325, 0.82, z, 0.05, 0.06, 1.5, P.steel);
  for (const s of [-0.725, 0.725]) k.box(x, 0.82, z + s, 0.7, 0.06, 0.05, P.steel);
  k.soft(x, 0.78, z - 0.34, 0.56, 0.2, 0.62, SHEET, 'fabric', 0.08); k.soft(x, 0.78, z + 0.32, 0.56, 0.24, 0.64, GREY_BLUE, 'fabric', 0.1); k.soft(x - 0.03, 0.94, z - 0.04, 0.44, 0.12, 0.6, SHEET, 'fabric', 0.05);
}

/** Three-bay steel supply cabinet, centre bay left open. */
function cabinet(k: Kit, x: number, z: number) {
  const front = x - 0.25;
  k.box(9.88, 0, z, 0.03, 2.1, 2.2, P.soot); k.box(x, 0, z, 0.46, 0.1, 2.16, P.soot); k.box(x, 2.02, z, 0.5, 0.08, 2.2, PAINT_DARK, 'grunge');
  for (const t of [-1.08, -0.37, 0.37, 1.08]) k.box(x, 0.1, z + t, 0.48, 1.92, 0.04, PAINT_DARK, 'grunge');
  for (const s of [-1, 1]) {
    k.box(front + 0.02, 0.12, z + s * 0.725, 0.04, 1.88, 0.67, PAINT, 'grunge'); k.box(front - 0.005, 0.95, z + s * 0.46, 0.03, 0.26, 0.05, P.soot);
    for (const y of [1.62, 1.72, 1.82]) k.box(front - 0.002, y, z + s * 0.725, 0.012, 0.045, 0.4, PAINT_DARK);
  }
  for (const y of [0.1, 0.58, 1.06, 1.54]) k.box(x + 0.02, y, z, 0.42, 0.04, 0.7, PAINT, 'grunge');
  carton(k, x + 0.02, 0.14, z, 0.36, 0.36, 0.6);
  for (const [t, c, h] of [[-0.22, P.teal, 0.34], [0, SHEET, 0.3], [0.22, RUST, 0.36]]) bottle(k, x - 0.06, 0.62, z + t, h, c);
  stack(k, x, 1.1, z, 0.38, 0.6, [SHEET, TAN, SHEET], 3, 0.1);
  jars(k, x, 1.58, z, 3);
}

/** Row of tins and jars along z. */
function jars(k: Kit, x: number, y: number, z: number, n: number) {
  for (let i = 0; i < n; i++) { const h = [0.24, 0.3, 0.2][i % 3]; k.rings(x, y, z + (i - (n - 1) / 2) * 0.22, [[0, 0.17, 0.17], [h, 0.17, 0.17]], [P.teal, SHEET, RUST, P.ochre][i % 4], 'flat', 0.45); }
}

/** Open-fronted parts bin on the second deck. */
function bin(k: Kit, y: number, z: number, color: number) {
  k.rings(2.34, y, z, [[0, 0.32, 0.34], [0.24, 0.38, 0.4]], color, 'flat', 0.12);
  k.box(2.34, y + 0.24, z, 0.3, 0.006, 0.32, P.soot);
  k.box(2.525, y + 0.07, z, 0.025, 0.09, 0.2, P.ivory);
}

function carton(k: Kit, x: number, y: number, z: number, w: number, h: number, d: number) {
  k.box(x, y, z, w, h, d, KRAFT, 'grunge');
  k.box(x, y + 0.002, z, w + 0.012, h, d * 0.14, SHEET);                         // tape
}

function bucket(k: Kit, x: number, y: number, z: number, h: number, color: number) {
  k.rings(x, y, z, [[0, 0.24, 0.26], [h, 0.35, 0.38], [h + 0.02, 0.37, 0.4]], color, 'flat', 0.45);
  k.rings(x, y + h + 0.024, z, [[0, 0.29, 0.32], [0.002, 0.29, 0.32]], P.soot, 'flat', 0.45);
}
