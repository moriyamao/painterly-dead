import type { Level } from '../level';
import type { FloorPlan } from './plan';
import { P } from '../interiors/kit';
import { damp, stain } from '../interiors/common';
import { birthdayFlat, fishFlat, pianoFlat } from './floor2-homes';
import { bakeryFlat, cinemaFlat } from './floor2-trades';
import { Frame, letters, Room, sheet, type Bands, type Side } from './floor2-parts';

/** Draws the furniture of floor 2. Hit boxes come from the plan, so nothing here may stick out of its rectangle at walking height. */
export function furnishFloor2(L: Level, plan: FloorPlan) {
  pianoFlat(L, plan); birthdayFlat(L, plan); fishFlat(L, plan); bakeryFlat(L, plan); cinemaFlat(L, plan);
  halls(L, plan);
}

/** Corridor and stair hall: ink-blue panelling, putty walls, one long runner. Everything is flat to the walls or the floor. */
function halls(L: Level, plan: FloorPlan) {
  const k = L.kit, INK = 0x394456, PUTTY = 0x8d8775, TRIM = 0x3b2b1f, RUN = 0x4d4548, EDGE = 0x94804f, coat = { wall: PUTTY, low: INK, h: 1, trim: TRIM };
  const c = new Room(L, [2, 18, 38, 22]), h = new Room(L, [26, 4, 38, 18]);
  for (const d of plan.doors) c.door(d.z === 22 ? 'n' : 's', d.x, d.width);
  c.door('s', 32, 2); h.door('n', 32, 2);
  // The core's own walls belong to buildStairs, and the landing in front of it (z 11.2 to 13.2) stays bare.
  h.cut = { s: [26.1, 34.1], e: [13.25, 17.9] };
  c.shell(coat); h.shell(coat);

  k.rug(16.2, 20, 27, 1.5, RUN, EDGE, 0.004); k.rug(32, 16.6, 1.5, 5.3, RUN, EDGE, 0.004); k.rug(33.6, 20, 7, 1.5, RUN, EDGE, 0.004);
  for (let i = 0; i < 22; i++) k.box(3.6 + i * 1.2, 0.0205, 20, 0.3, 0.002, 0.3, 0x7a6a4c, 'fabric', { ry: Math.PI / 4 });
  for (const x of [4, 12, 16, 24, 28, 36]) k.box(x, 2.9, 20, 0.2, 0.1, 3.66, TRIM, 'planks');

  // Numbers beside each door, clear of barricade boards, and a blade that reads along the hall.
  const mats = [0x5b4a52, 0x7f7748, 0x3f5a58, 0x7a6a44, 0x4a4f60];
  plan.doors.forEach((d, i) => {
    const side: Side = d.z === 22 ? 'n' : 's', f = c.on(side, d.x + 1.24), into = side === 'n' ? -1 : 1;
    f.box(0, 1.42, 0.026, 0.56, 0.42, 0.028, 0x23262a); f.box(0, 1.45, 0.042, 0.5, 0.36, 0.006, INK); letters(f, d.id, 0, 1.63, 0.05, 0.15, 0.25, P.ivory);
    f.box(0, 2.3, 0.2, 0.05, 0.4, 0.38, 0x23262a);
    for (const s of [-1, 1]) letters(new Frame(L, d.x + 1.24 + s * 0.026, c[side === 'n' ? 'z1' : 'z0'] + into * 0.2, s > 0 ? '+x' : '-x'), d.id, 0, 2.5, 0.006, 0.11, 0.24, P.ivory);
    k.box(d.x, 0.006, d.z + into * 0.62, 1.1, 0.014, 0.6, 0x2b2622, 'fabric'); k.box(d.x, 0.02, d.z + into * 0.62, 0.98, 0.004, 0.48, mats[i], 'fabric');
  });

  // Pictures between the doors, each centred on its stretch of panelling.
  const scene: Bands[] = [
    [[0, 1, 0, 0.34, 0x5d6650], [0.1, 0.36, 0.26, 0.66, 0x4b5a4a], [0.56, 0.86, 0.28, 0.5, 0x7a6450], [0.6, 0.82, 0.5, 0.62, 0x5a4034]],
    [[0, 1, 0, 0.42, 0x46606a], [0.2, 0.62, 0.34, 0.44, 0x4a3a2c], [0.38, 0.42, 0.44, 0.84, 0x4a3a2c], [0.42, 0.6, 0.5, 0.78, 0xb5ab90]],
    [[0.3, 0.7, 0.1, 0.4, 0x6b7a80], [0.36, 0.42, 0.4, 0.78, 0x5d6650], [0.5, 0.56, 0.4, 0.84, 0x5d6650], [0.28, 0.5, 0.66, 0.86, 0x9a7a4a], [0.46, 0.7, 0.72, 0.92, 0x86707c]],
    [[0, 1, 0, 0.3, 0x7d6f4c], [0, 1, 0.3, 0.5, 0x5d6650], [0.7, 0.84, 0.66, 0.84, 0xb5a06a]]];
  const pair = (f: Frame, i: number, tilt = 0) => { f.pic(-0.52, 1.72, 0.86, 0.72, TRIM, 0x8f9a94, scene[i % 4], 0, 0.06); f.pic(0.52, 1.72, 0.86, 0.72, TRIM, 0xa39c86, scene[(i + 1) % 4], tilt, 0.06); };
  pair(c.on('n', 12.9), 0); pair(c.on('n', 29.6), 2, -0.13); pair(c.on('s', 14.6), 1); pair(c.on('s', 26.4), 3);
  c.on('s', 4.4).pic(0, 1.74, 1.5, 0.8, TRIM, 0x9aa39a, scene[1]);
  // A picture gone from its nail between 2B and 2C: clean paper where it hung.
  const gone = c.on('n', 24.6); gone.box(0, 1.38, 0.0135, 1.3, 0.8, 0.003, 0xa19a86); gone.box(0, 2.26, 0.03, 0.02, 0.02, 0.04, 0x6b6558);

  // Notice board on the way to the stairs: the search began here.
  const b = c.on('n', 36.2); b.pic(0, 1.68, 1.7, 0.96, TRIM, 0x6d5638); for (const [u, y, w, hh, col, t] of [[-0.56, 1.76, 0.3, 0.42, P.ivory, 0.05], [-0.18, 1.62, 0.28, 0.36, P.linen, -0.06], [0.2, 1.8, 0.3, 0.4, 0xb5a06a, 0.02], [0.57, 1.6, 0.28, 0.42, P.ivory, -0.04]] as const) { b.box(u, y - hh / 2, 0.062, w, hh, 0.004, col, 'flat', { rz: t }); b.box(u, y - hh * 0.02, 0.067, w * 0.6, hh * 0.36, 0.003, 0x6d7472, 'flat', { rz: t }); for (let i = 0; i < 2; i++) b.box(u, y - hh * (0.2 + i * 0.12), 0.067, w * 0.7, 0.014, 0.003, 0x5b5648, 'flat', { rz: t }); }

  // West end: a stopped clock over the runner.
  const w = c.on('w', 20); w.disc(0, 1.95, 0.012, 0.8, 0.06, TRIM); w.disc(0, 1.95, 0.072, 0.66, 0.012, P.cream); for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; w.box(Math.sin(a) * 0.27, 1.95 + Math.cos(a) * 0.27 - 0.02, 0.09, 0.03, 0.04, 0.008, 0x2b2622); } w.bar(0, 1.95, 0.11, 2.08, 0.094, 0.03, 0x2b2622); w.bar(0, 1.95, -0.2, 1.88, 0.094, 0.022, 0x2b2622);
  c.on('e', 20).pic(0, 1.78, 1.7, 0.95, TRIM, 0x8f9a94, scene[0]);

  // Stair hall: the storey's number over the way in, an escape plan, two pictures, a rug square to the core.
  k.rug(29.9, 9.6, 5, 5.4, 0x3f4a5c, EDGE, 0.004); k.box(29.9, 0.0205, 9.6, 3.6, 0.002, 4, 0x7a7052, 'fabric'); k.box(29.9, 0.0225, 9.6, 3.3, 0.002, 3.7, 0x3f4a5c, 'fabric');
  const plate = h.on('w', 14.2); plate.box(0, 1.25, 0.02, 1.3, 1.3, 0.016, INK); plate.box(0, 1.29, 0.029, 1.22, 1.22, 0.006, 0x4b5870); letters(plate, '2', 0, 1.9, 0.038, 0.5, 0.86, P.ivory);
  const map = h.on('w', 9); map.pic(0, 1.7, 1.7, 1.1, TRIM, P.cream, [[0.05, 0.95, 0.42, 0.56, 0xa8a184], [0.05, 0.28, 0.6, 0.92, 0x86707c], [0.3, 0.7, 0.6, 0.92, 0xa39a6c], [0.72, 0.95, 0.6, 0.92, 0x6d8785], [0.05, 0.38, 0.12, 0.38, 0x8f9a94], [0.41, 0.66, 0.12, 0.38, 0x6d7488], [0.7, 0.95, 0.06, 0.38, 0x7f8a72], [0.84, 0.92, 0.1, 0.26, 0x46574f]]);
  pair(h.on('s', 30.1), 1); h.on('e', 15.6).pic(0, 1.72, 1.5, 0.9, TRIM, 0xa39c86, scene[2]); pair(h.on('n', 28.5), 0); h.on('n', 35.7).pic(0, 1.72, 1.3, 0.8, TRIM, 0x8f9a94, scene[3]);

  // What happened here: a dragged stain from 2E to the stairs, hands along the panelling, dropped papers.
  const DRY = 0x2f2422;
  for (let i = 0; i < 9; i++) stain(k, null, 22.4 + i * 1.12, 0.0232 + i * 0.00004, 19.7 + Math.sin(i * 0.9) * 0.16, 1.35, 0.34 + (i % 3) * 0.1, DRY, i, 'flat');
  for (const [i, x] of [22.9, 23.5, 24.2, 25].entries()) { const f = c.on('s', x), y = 1.2 + (i % 2) * 0.1; f.box(0, y, 0.0145, 0.1, 0.11, 0.003, 0x4a2f2a); for (let j = 0; j < 4; j++) f.box(-0.042 + j * 0.028, y + 0.1, 0.0145, 0.018, 0.09, 0.003, 0x4a2f2a); f.box(-0.16, y + 0.03, 0.0142, 0.26, 0.045, 0.002, 0x5b4238); }
  for (const [x, z, a] of [[9.2, 19.1, 0.4], [9.6, 21.1, 1.4], [16.8, 18.8, -0.5], [20.6, 21.2, 0.9], [27.8, 21, 0.2], [30.9, 14.6, 1.1], [28.3, 13.4, -0.4]] as const) sheet(k, x, z, a, 0.21, 0.29, 0xaaa38c, 0.0235);
  for (const [x, wd, hh, s] of [[9.8, 1.8, 0.9, 1], [21.6, 2, 1.1, 2]] as const) damp(k, '-z', x, 2.9, 21.885, wd, hh, 0x746e5c, s);
  for (const [x, wd, hh, s] of [[11.6, 1.7, 1, 3], [18.2, 1.8, 0.9, 4]] as const) damp(k, '+z', x, 2.9, 18.115, wd, hh, 0x746e5c, s);
}
