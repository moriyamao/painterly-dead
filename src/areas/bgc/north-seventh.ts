import type { Level } from '../../level';
import { mat } from '../../materials';
import { dim, local, patch, puddle, YAW, type Face } from '../harbour-parts';
import { GLASS, PAVING, barriers, covered, lampPost, parkedBus, sign, type Blaze } from '../city-parts';
import { carBody, cyl, light, signals } from '../build';
import { BLOOD, IRON, PALE, STEEL, arrow, auto, bays, bench, bikes, bin, boards, bollards, burnt, cabinet, chunks, cone, crate, drain, glassBits, gratedTree, lid, parking, planter, plate, skid, spilt, suitcase } from './north-bits';

/** A shop front on a wall: dark glass between posts, a painted board, an awning. */
function front(L: Level, face: Face, x: number, z: number, w: number, color: number, text = '', shut = false, awning = true) {
  const q = local(L.kit, x, z, YAW[face]), out = face[0] === '+' ? 1 : -1;
  q.box(0, 0, 0.06, w, 0.42, 0.14, 0x3b3a37, 'grunge'); q.box(0, 0.42, 0.04, w - 0.2, 2.2, 0.08, shut ? 0x5c6062 : GLASS, shut ? 'planks' : 'flat'); for (const s of [-1, 1]) q.box(s * (w / 2 - 0.09), 0, 0.09, 0.18, 3.3, 0.18, 0x5c574c, 'grunge');
  if (!shut) { for (let i = 1; i < 4; i++) q.box(-w / 2 + i * w / 4, 0.42, 0.1, 0.07, 2.2, 0.05, 0x8b8878); q.box(w / 4 + w / 8, 0, 0.1, w / 4 - 0.1, 2.35, 0.05, 0x1c2224); q.box(w / 4 + 0.16, 0.95, 0.15, 0.04, 0.4, 0.04, 0xa88b4a); } else for (let i = 1; i < 8; i++) plate(q, 0, 0.42 + i * 0.27, 0.086, w - 0.22, 0.03, 0x3f4446);
  q.box(0, 2.62, 0.1, w, 0.68, 0.2, color, 'grunge'); if (awning) { q.box(0, 2.42, 0.72, w - 0.2, 0.07, 1.2, dim(color, 0.75), 'fabric', 0.24); q.box(0, 2.16, 1.28, w - 0.2, 0.2, 0.03, dim(color, 0.6), 'fabric'); }
  if (text) sign(L, text, face, x + (face[1] === 'x' ? out * 0.27 : 0), 2.96, z + (face[1] === 'z' ? out * 0.27 : 0), Math.min(w - 0.6, 3.6), 0.46, 0.35);
}
/** A round table, two chairs drawn up to it. One of them may be over. */
function table(L: Level, x: number, z: number, down = false) {
  const k = L.kit; cyl(k, x, 0, z, 0.24, 0.2, 0.03, IRON, 'flat', 10); cyl(k, x, 0.03, z, 0.035, 0.035, 0.69, IRON, 'flat', 6); cyl(k, x, 0.72, z, 0.36, 0.36, 0.035, 0x7a7468, 'grunge', 14); cyl(k, x + 0.12, 0.755, z - 0.1, 0.035, 0.028, 0.09, PALE, 'flat', 8);
  for (const s of [-1, 1]) { const fell = down && s > 0, q = local(k, x + (fell ? 0.2 : 0), z + s * (fell ? 0.95 : 0.62), s > 0 ? Math.PI : 0), c = 0x4b3a2a; if (fell) { q.box(0, 0.04, 0, 0.4, 0.4, 0.05, c, 'planks'); q.box(0, 0.02, 0.3, 0.4, 0.05, 0.5, c, 'planks'); for (const u of [-0.17, 0.17]) for (const y of [0.05, 0.38]) q.box(u, y, -0.22, 0.035, 0.035, 0.42, IRON); continue; } q.box(0, 0.43, 0, 0.4, 0.04, 0.4, c, 'planks'); q.box(0, 0.5, -0.19, 0.4, 0.36, 0.03, c, 'planks', -0.12); for (const u of [-0.17, 0.17]) for (const v of [-0.17, 0.17]) q.box(u, 0, v, 0.035, 0.43, 0.035, IRON); }
  L.solid(x - 0.36, x + 0.36, 0.75, z - 0.36, z + 0.36); for (const s of [-1, 1]) if (!(down && s > 0)) L.solid(x - 0.2, x + 0.2, 0.85, z + s * 0.62 - 0.2, z + s * 0.62 + 0.2); L.shade.under(x, z, 0.8, 1.6, 0.4, 0.55);
}
function umbrella(k: Level['kit'], x: number, z: number, color: number) { cyl(k, x, 0, z, 0.26, 0.24, 0.1, 0x5a5850, 'grunge', 10); cyl(k, x, 0.1, z, 0.03, 0.03, 2.4, STEEL, 'flat', 6); cyl(k, x, 2.15, z, 1.25, 0.05, 0.5, color, 'fabric', 8); cyl(k, x, 2.03, z, 1.25, 1.25, 0.12, dim(color, 0.7), 'fabric', 8); }

/**
 * 7th Avenue from 26th to 30th Street. One comes out of the clinic at (100, 47), opposite the mouth of High Street, and follows the hose north,
 * over 28th Street to the fire engine. Whoever was driving pulled in to the kerb to let it past, and there they still stand.
 */
export function buildSeventh(L: Level, fires: Blaze[]) {
  const k = L.kit;
  const pave = (z0: number, z1: number) => { L.box(87.8, 90.1, -0.3, 0.004, z0, z1, mat(PAVING, 'tiles'), false); for (const z of [z0, z1]) k.box(88.95, -0.02, z, 2.4, 0.05, 0.3, 0x8d8a80, 'grunge'); k.box(90.1, -0.02, (z0 + z1) / 2, 0.3, 0.05, z1 - z0, 0x8d8a80, 'grunge'); };
  // Paint: parking bays along both kerbs, arrows, a wide crossing between the clinic and High Street.
  bays(k, 88, 1, -26.2, 7); bays(k, 98, -1, -10.6, 4); bays(k, 98, -1, 28.8, 2); bays(k, 98, -1, 63.4, 0);
  for (const [z, s] of [[-23, 1], [9.4, 1], [34, 1], [62, 1]] as const) arrow(k, 91.6, z, s); for (const [z, s] of [[-24, -1], [11, -1], [41.4, -1], [66, -1]] as const) arrow(k, 94.5, z, s);
  for (let i = 0; i < 9; i++) patch(k, 88.4 + i * 1.08, 88.98 + i * 1.08, 44.6, 48.8, 0x9a978a, -0.007); for (const z of [-24.6, 12, 31, 52]) { drain(k, 88.25, z); drain(k, 97.75, z); } lid(k, 93.6, 21); lid(k, 91.2, -20); lid(k, 94.4, 52);
  // Lamps on both kerbs, trees between them, all in one line.
  for (const z of [-20, -4, 10]) lampPost(L, 87.1, z, 1.7, 0); for (const z of [-14, 2, 14, 36, 62]) lampPost(L, 98.9, z, -1.7, 0);
  for (const z of [-14.7, -9.3, 1]) gratedTree(L, 87.05, z, 3.4); for (const z of [-20.6, -7.6]) gratedTree(L, 98.9, z, 3.3); for (const z of [41]) gratedTree(L, 98.9, z, 3.3);

  // ---- north of 28th, west side: the glass tower -----------------------------------------------------
  // Its way in, across from the engine: a canopy on two posts, revolving doors, a clipped bush on each side. The lamp under the canopy waits for the power.
  k.box(86.1, 3.2, -12, 2.1, 0.26, 5, 0x2f3436, 'grunge'); k.box(87.17, 3.23, -12, 0.03, 0.2, 5, 0xa88b4a); for (const s of [-1, 1]) { k.box(85.45, 0, -12 + s * 2.4, 0.5, 3.2, 0.36, 0x6f7779, 'stone'); L.solid(85.4, 85.75, 3.2, -12 + s * 2.4 - 0.18, -12 + s * 2.4 + 0.18); }
  k.box(85.3, 0, -12, 0.3, 3.2, 4.5, 0x151b1f); cyl(k, 85.35, 0, -12, 0.95, 0.95, 2.5, 0x202c34, 'flat', 16); cyl(k, 85.35, 2.5, -12, 1, 1, 0.22, 0xa88b4a, 'grunge', 16); for (const s of [-0.75, 0, 0.75]) k.box(85.35 + Math.cos(s) * 0.96, 0, -12 + Math.sin(s) * 0.96, 0.05, 2.5, 0.05, 0xa88b4a); L.solid(85.4, 86.3, 2.7, -12.75, -11.25); for (const s of [-1, 1]) k.box(85.48, 0.05, -12 + s * 1.6, 0.05, 2.3, 0.06, 0xa88b4a);
  sign(L, 'SEVENTH AVENUE TOWER', '+x', 85.75, 3.75, -12, 4.6, 0.5, 0.35); k.box(86.2, 3.14, -12, 0.9, 0.06, 1.8, 0xd8d3bd); L.city.lights.push({ x: 86.6, y: 2.8, z: -12, color: 0xffdfae, reach: 9, level: 6, power: true }); patch(k, 85.9, 87.6, -13.2, -10.8, 0x4a2a28, 0.012, 'fabric');
  for (const z of [-17.3, -6.7]) { planter(L, 86, z, 0.8, 1.7, 0.6); } bench(L, 86.05, -1.7, 1); bin(L, 86.05, -0.3); bench(L, 86.05, -22.7, 1); bin(L, 86.05, -21.3);
  front(L, '+x', 85.5, 2.9, 4.4, 0x2f5a58, 'PHARMACY'); front(L, '+x', 85.5, 7.4, 4, 0x394a63, 'BANK', true, false); glassBits(k, 86.4, 2.6, 0.9, 16); spilt(k, 86.5, 4.4, 1.4, 0x6b6f68); k.box(85.68, 0.9, 9.0, 0.2, 1.1, 0.7, 0x5b6468, 'grunge'); k.box(85.8, 1.45, 9.0, 0.02, 0.32, 0.46, 0x15202a);
  parking(k, 87.55, -7); cabinet(L, 87.4, 13.1, 1, 0.9);
  auto(L, 89.1, -22.9, '+z', 0x3b4a5c, 'sedan'); auto(L, 89, -6.9, '+z', 0x7a7a70, 'wagon'); auto(L, 89.1, 4, '+z', 0x4a2a28, 'sedan'); auto(L, 89.9, 9.6, '+z', 0xc08a22, 'taxi', 'open', 0.05);
  // ---- east side: the back of the substation, then what the tower left ---------------------------------
  bikes(L, 99.2, -16.6, 4, [0, 2]); parking(k, 98.5, 7.4); burnt(L, fires, 96.9, -4.9, '-z', false, true); chunks(k, 96, 100, -6, 14, 24, 11); chunks(k, 95.4, 101, 12, 26, 18, 17); 
  for (const [x, z, a, r] of [[99.4, 8.6, 0.5, 0.3], [100, 18.4, -0.4, 0.26], [98.8, 23.2, 1.2, 0.2]]) { k.box(x, -0.1, z, 2.3, 0.34, 1.6, 0x66625a, 'grunge', { ry: a, rz: r }); k.box(x + 0.5, 0.2, z + 0.2, 0.05, 1.3, 0.05, 0x5b3a26, 'flat', { rz: 0.8, ry: a }); } L.solid(98.6, 100.6, 0.6, 7.9, 9.3); L.solid(99, 101.2, 0.6, 17.7, 19.2); L.solid(100.6, 103.5, 1.2, -5, 25);

  // ---- 28th Street ----------------------------------------------------------------------------------------------
  signals(k, 87.4, 15.4, 5.2, 0); signals(k, 98.6, 27.6, -5.2, 0);
  for (const [t, x, z] of [['7TH AVENUE', 99.2, 27.2], ['28TH STREET', 87.2, 27.2]] as const) { cyl(k, x, 0, z, 0.07, 0.05, 3, 0x4b5154, 'flat', 7); sign(L, t, '+x', x + 0.06, 2.75, z, 2.2, 0.36, 0.55); sign(L, t, '-x', x - 0.06, 2.75, z, 2.2, 0.36, 0.55); }
  // Two that met on the crossing, one of them still burning; a third that braked behind them.
  burnt(L, fires, 95.6, 16.4, '-z', true); auto(L, 92.6, 17.6, '+x', 0x54585e, 'wagon'); skid(k, [83.6, 17.9], [90, 17.6], -0.006); glassBits(k, 94.5, 18.8, 1.2, 18); auto(L, 85.2, 23.4, '+x', 0x3f4a3a, 'pickup', 'open'); 
  boards(L, 81.9, 17.2, 81.9, 21.6); cone(k, 82.6, 16.6); cone(k, 82.7, 22, 0.4); planter(L, 84.6, 14.7, 3, 0.8, 0.6); bollards(L, [[86.9, 15.2], [85.2, 26.7], [83.6, 26.7], [82, 26.7]]);

  // ---- between 28th and High Street ---------------------------------------------------------------------------
  // The corner cafe has the wide bit of pavement to itself: a trough at each end, a line of them to the road, tables in two rows, the awning over the first.
  pave(28.2, 37.9); front(L, '+x', 87.5, 31, 4.6, 0x6d2f2a, 'CORNER CAFE'); front(L, '+x', 87.5, 35.6, 4.2, 0x6d2f2a, '', false); 
  for (const z of [29.9, 36.2]) planter(L, 89.75, z, 0.55, 2.4, 0.4); planter(L, 88.9, 28.55, 1.1, 0.5, 0.4); table(L, 88.5, 31.3); table(L, 88.5, 34.1, true); table(L, 89.45, 32.9); umbrella(k, 89.45, 32.9, 0x8d8672); k.box(89.7, 0, 34.55, 0.06, 0.95, 0.55, 0x4b3a2a, 'planks', { rz: 0.12 }); k.box(89.75, 0.2, 34.55, 0.03, 0.62, 0.44, 0x1c2224, 'flat', { rz: 0.12 }); L.solid(89.6, 89.85, 0.95, 34.25, 34.85);
  // A wall lamp over the board, bollards across the mouth of High Street.
  bollards(L, [41.2, 43.6, 50.4, 52.8].map((z) => [88.3, z] as [number, number])); auto(L, 96.95, 36.6, '-z', 0x3b3f4a, 'wagon'); burnt(L, fires, 96.9, 31.4, '-z', true);
  // The clinic gate: hatched ground where the ambulances turned in, a stretcher left on its wheels.
  for (let i = 0; i < 5; i++) patch(k, 95.2, 97.8, 42.6 + i * 0.36, 42.72 + i * 0.36, 0x9a8a4a, -0.004); cone(k, 97.6, 43); cone(k, 97.6, 51.2); cone(k, 95.6, 51.1, 0.6);
  { const x = 99.1, z = 52.6; k.box(x, 0.62, z, 0.62, 0.05, 1.9, 0x8a8f8c); k.box(x, 0.67, z, 0.58, 0.09, 1.84, 0x6d745c, 'fabric'); k.box(x, 0.75, z - 0.72, 0.42, 0.08, 0.3, 0xa9a48c, 'fabric'); patch(k, x - 0.2, x + 0.2, z - 0.2, z + 0.6, BLOOD, 0.765); for (const a of [-0.26, 0.26]) for (const b of [-0.75, 0.75]) { k.box(x + a, 0.1, z + b, 0.04, 0.54, 0.04, 0x8a8f8c); cyl(k, x + a, 0, z + b, 0.07, 0.07, 0.04, 0x15171a, 'flat', 8, 1, 1, { rz: 1.57 }); } L.solid(x - 0.31, x + 0.31, 0.8, z - 0.95, z + 0.95); L.shade.under(x, z, 0.6, 1.9, 0.3, 0.5); }

  // ---- south of High Street -------------------------------------------------------------------------------------
  // The bus out of town: a shelter against the clinic's wall, the people's cases still in line, and a bus that never left.
  { const x = 99.3, z = 58.4; for (const t of [-2.3, 0, 2.3]) k.box(x + 0.5, 0, z + t, 0.08, 2.4, 0.08, STEEL); for (const t of [-2.3, 2.3]) { k.box(x - 0.5, 0, z + t, 0.08, 2.4, 0.08, STEEL); k.box(x, 0.35, z + t, 0.9, 1.7, 0.03, 0x24343f); } k.box(x + 0.5, 0.35, z, 0.03, 1.8, 4.5, 0x24343f); k.box(x - 0.1, 2.4, z, 1.6, 0.1, 5.1, 0x3a3f42, 'grunge'); k.box(x - 0.9, 2.36, z, 0.03, 0.2, 5.1, 0x2f5a58, 'grunge'); k.box(x + 0.25, 0.44, z + 0.2, 0.36, 0.05, 3.2, 0x5a4430, 'planks'); for (const t of [-1.2, 1.6]) k.box(x + 0.25, 0, z + t, 0.3, 0.44, 0.06, IRON); k.box(x + 0.46, 0.7, z - 1.75, 0.04, 1.3, 0.8, 0x8b8878, 'grunge'); L.solid(x + 0.05, x + 0.55, 2.4, z - 2.35, z + 2.35); for (const t of [-2.3, 2.3]) L.solid(x - 0.55, x + 0.55, 2.4, z + t - 0.05, z + t + 0.05); L.shade.under(x, z, 1.1, 4.8, 0.5, 0.5); sign(L, 'BUS STOP', '-x', 98.33, 2.62, z, 1.8, 0.34, 0.4); }
  parkedBus(L, null, 96.55, 60.6, false, 0x7a8078, false); k.box(97.79, 0.4, 57, 0.06, 2, 0.95, 0x0b0d0e);
  for (const [z, a, c, h] of [[61.6, 0.1, 0x2f3b46, 0.6], [62.9, -0.2, 0x58323a, 0.7], [63.6, 0.05, 0x3b4a3c, 0.52], [64.4, 0.15, 0x2a2d33, 0.64]]) suitcase(k, 99.6, z, 1.57 + a, c, h); suitcase(k, 98.8, 64.6, 0.5, 0x5b4632, 0.6, true); spilt(k, 98.9, 66.2, 1.2, 0x44505a); crate(L, 99.5, 65.5, 0.7, 0.45, 0.6);
  // Opposite, a shop shut up for the night, on a wide pavement of its own.
  pave(56, 65.6); front(L, '+x', 87.5, 58.6, 4.4, 0x5d3a52, 'BOOKS', true); front(L, '+x', 87.5, 63.1, 4.2, 0x7a5a2c, 'NOODLES'); for (const z of [57.2, 64.4]) gratedTree(L, 89.1, z, 3.3); bench(L, 89.2, 60.8, 1); bin(L, 89.2, 62.2);
  // 30th Street: closed off on Thursday with what was to hand.
  burnt(L, fires, 90.4, 73.6, '+z', false); auto(L, 92.7, 75.6, '-x', 0x3b4a5c, 'sedan', 'open'); skid(k, [92, 66.6], [90.6, 71], -0.006); barriers(L, 89.6, 97.4, 78.1, 78.7); cabinet(L, 87.3, 67.2, 1, 0.9); covered(L, 95.6, 70.4, 0.9, 0x34373a); covered(L, 96.7, 70.9, 0.9, 0x7d7f78); 
  // ---- the north end: where the police stopped people ----------------------------------------------------------------
  boards(L, 89, -38.2, 97, -38.2); carBody(k, 93.6, -36.2, 0, 0xa8a698, 'sedan', 'shut', 2); L.solid(91.5, 95.7, 1.55, -37.1, -35.3); L.shade.under(93.6, -36.2, 4.2, 1.8, 0.6, 0.28); for (const s of [-1, 1]) k.box(93.5, 0.62, -36.2 + s * 0.905, 3, 0.2, 0.02, 0x24406a, 'grunge'); k.box(93.35, 1.56, -36.2, 0.3, 0.06, 1.2, IRON); for (const s of [-1, 1]) k.box(93.35, 1.61, -36.2 + s * 0.38, 0.26, 0.13, 0.42, s > 0 ? light(0x3a6ad0, 0.45) : light(0xd03a2a, 0.45), 'glow');
  crate(L, 96.6, -36.3, 0.8, 0.5, 0.6, 0x4a5866); for (const x of [90.4, 97.4]) cone(k, x, -35); cone(k, 91, -34.2, 0.5); covered(L, 91.2, -31.6, 0.4, 0x5b4a44); puddle(k, 91.4, -31.4, 1.2, 0.8, BLOOD, -0.004); puddle(k, 92.7, -30.4, 0.7, 0.3, BLOOD, -0.004); covered(L, 93.9, -31.2, -0.8, 0x3a4654); 
  cabinet(L, 87.3, -26.6, 1, 0.9);
}
