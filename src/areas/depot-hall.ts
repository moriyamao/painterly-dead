import * as THREE from 'three';
import { mat } from '../materials';
import type { Level } from '../level';
import { band, damp, doorTrim, ground, stain } from '../interiors/common';
import { coach } from '../interiors/bus';
import { P } from '../interiors/kit';
import { INK, floorText } from '../condo/floor4-parts';
import { DEPOT_AT } from './spots';
import { HAZARD, ORANGE, PAPER, RUBBER, RUST, SKIRT, STEEL, STEEL_DARK, Wall, clock, night, sign } from './depot-parts';

const W = 2.1, E = 37.9, N = 4.1, S = 19.9, GREEN = 0x3b5a50, CREAM = 0x8f8b76, GRIME = 0x5f5e50, LINE = 0xa5a08a, OIL = 0x2a2b2c, CONCRETE = 0x8a8a80;
const doors = Object.values(DEPOT_AT.doors);

/**
 * The bus hall. x 2.1..37.9, z 4.1..19.9, 4.5 m high. Bus green under dirty cream, roof steel overhead.
 * The drive lane z 8..14 runs straight from gate to gate and stays bare; buses and machines stand along the north
 * wall, people wait along the south one, and one row of columns at z 16.2 keeps the two apart.
 */
export function furnishHall(L: Level) { shell(L); floor(L); roof(L); northSide(L); southSide(L); ends(L); middle(L); }

function shell(L: Level) {
  const k = L.kit, yard: [number, number][] = [[DEPOT_AT.yard[0] - 0.8, DEPOT_AT.yard[0] + 0.8]], gaps = doors.map((x) => [x - 0.8, x + 0.8] as [number, number]), gate: [number, number][] = [[7.4, 14.6]];
  for (const [axis, inner, into, a, b, g] of [['x', N, 1, W, E, yard], ['x', S, -1, W, E, gaps], ['z', W, 1, N, S, gate], ['z', E, -1, N, S, gate]] as ['x' | 'z', number, 1 | -1, number, number, [number, number][]][]) {
    const run = (y0: number, y1: number, t: number, c: number, open = g, f: 'grunge' | 'flat' | 'tiles' = 'grunge') => band(k, axis, inner, into, a, b, open, y0, y1, t, c, f);
    run(0, 0.2, 0.04, SKIRT); run(0.2, 1.4, 0.022, GREEN); run(1.4, 1.5, 0.03, ORANGE, g, 'flat');
    run(1.5, 2.3, 0.012, CREAM); run(2.3, 4.5, 0.012, CREAM, axis === 'z' ? g : []); run(4.2, 4.5, 0.08, STEEL_DARK, axis === 'z' ? g : []);
  }
  for (const x of doors) doorTrim(k, 'x', S, -1, x, 1.6, STEEL_DARK);
  doorTrim(k, 'x', N, 1, DEPOT_AT.yard[0], 1.6, STEEL_DARK); sign(new Wall(L, '+z', 0, N), DEPOT_AT.yard[0], 2.52, 0.01, 1.3, 'YARD');
  const s = new Wall(L, '-z', 0, S), names = ['WORKSHOP', 'CANTEEN', 'LOCKERS', 'CONTROL'];
  doors.forEach((x, i) => sign(s, -x, 2.6, 0.01, 1.76, names[i]));
  for (const [face, x, w, n] of [['+z', 5.6, 2.4, 1], ['+z', 19, 2.8, 2], ['+z', 31, 2.6, 5], ['-z', 9.2, 1.8, 3], ['-z', 28.4, 2.4, 4]] as const) damp(k, face, x, 4.2, face === '+z' ? N + 0.017 : S - 0.017, w, 1.5, GRIME, n);
}

function floor(L: Level) {
  const k = L.kit;
  for (let x = 6; x < 38; x += 4) ground(k, x - 0.02, x + 0.02, N, S, 0x3c3e3f);
  for (const z of [8.02, 14.02]) ground(k, W, E, z - 0.02, z + 0.02, 0x3c3e3f);
  // Lane edges, worn through where tyres cross them; an arrow each side of the pit.
  for (const z of [7.86, 14.2]) for (let x = 2.9, i = 0; x < 37; i++) { const len = [2.6, 1.5, 3.2, 2][i % 4]; ground(k, x, Math.min(37.1, x + len), z - 0.06, z + 0.06, HAZARD, 'grunge', 0.008); x += len + [0.12, 0.4, 0.2][i % 3]; }
  for (const x of [8.2, 21.6, 34.4]) {
    ground(k, x - 1, x + 0.2, 10.88, 11.12, LINE, 'grunge', 0.008);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -0.45, 0, 0, 0.45, 0.9, 0, 0], 3)); k.add(g, x + 0.2, 0.008, 11, LINE, 'grunge');
  }
  // Two bays along the north wall, numbered at the mouth.
  for (const [a, b, n] of [[5.7, 13.8, '1'], [21.3, 29.1, '2']] as const) { for (const x of [a, b]) ground(k, x - 0.06, x + 0.06, N + 0.05, 7.6, LINE, 'grunge', 0.008); floorText(L, b - 0.7, 7.05, 0.9, n, LINE, 0, 0.01); }
  // Crossing from the canteen door to the bus.
  for (let i = 0; i < 6; i++) ground(k, 15.7, 17.3, 14.55 + i * 0.86, 15 + i * 0.86, LINE, 'grunge', 0.008);
  // The pit is shut: six steel plates in a yellow frame, level with the floor.
  ground(k, 23.8, 31.4, 9.9, 12.1, HAZARD, 'grunge', 0.008); ground(k, 24, 31.2, 10.1, 11.9, RUBBER, 'flat', 0.011);
  for (let i = 0; i < 6; i++) { const x = 24.6 + i * 1.2; ground(k, x - 0.57, x + 0.57, 10.14, 11.86, i % 2 ? 0x4d565b : 0x465056, 'grunge', 0.014); for (const s of [-1, 1]) ground(k, x - 0.12, x + 0.12, 11 + s * 0.66, 11 + s * 0.72, RUBBER, 'flat', 0.017); }
  for (const [x, z, w, d, n] of [[10.6, 11.4, 2.6, 1.7, 1], [12.3, 7.1, 1.6, 0.9, 2], [20.9, 9.4, 1.7, 1.3, 3], [33, 12.6, 2.2, 1.3, 5], [24.7, 5.6, 2.8, 1.6, 6], [5.2, 9.3, 1.5, 1, 7], [26.5, 14.9, 1.4, 0.8, 8]] as const) stain(k, null, x, 0.0105, z, w, d, OIL, n, 'flat');
  ground(k, W, 5.5, N, 7.2, 0x4a5556, 'tiles', 0.008); for (const x of [2.9, 4.4]) ground(k, x - 0.05, x + 0.05, 5.35, 7.1, SKIRT, 'flat', 0.011);   // wet floor and drains by the wash
  stain(k, null, 4.6, 0.0125, 7.5, 2.6, 0.9, 0x353d40, 4, 'flat');
}

function roof(L: Level) {
  const k = L.kit;
  for (const x of [5, 10, 15, 20, 25, 30, 35]) {
    k.box(x, 3.78, 12, 0.14, 0.12, 15.8, STEEL_DARK, 'grunge'); k.box(x, 4.34, 12, 0.14, 0.12, 15.8, STEEL_DARK, 'grunge');
    for (let i = 0; i < 8; i++) k.box(x, 4.1, 5.1 + i * 1.97, 0.06, 0.07, 2.02, STEEL, 'flat', { rx: i % 2 ? 0.25 : -0.25 });
    for (const [z, s] of [[N, 1], [S, -1]]) { k.box(x, 3.1, z + s * 0.1, 0.22, 1.1, 0.2, STEEL_DARK, 'grunge'); k.box(x, 3.45, z + s * 0.42, 0.1, 0.09, 0.85, STEEL_DARK, 'flat', { rx: s * -0.72 }); }
  }
  for (const z of [6.2, 9.8, 13.4, 17]) k.box(20, 4.4, z, 35.6, 0.1, 0.1, STEEL, 'grunge');
  // High windows between the trusses, and a pipe with two hangers under them.
  const pane = night(), w = new Wall(L, '+z', 0, N);
  for (const x of [7.5, 12.5, 17.5, 22.5, 27.5, 32.5]) {
    L.box(x - 1.7, x + 1.7, 3.05, 3.95, N, N + 0.03, pane, false);
    for (const y of [2.98, 3.47, 3.95]) w.put(x, y, 0, 3.5, 0.07, 0.07, STEEL_DARK); for (let i = 0; i < 5; i++) w.put(x - 1.7 + i * 0.85, 3, 0, 0.06, 1, 0.06, STEEL_DARK);
  }
  w.cyl(20, 2.72, 0.16, 0.07, 35.7, 'u', RUST, 8, 'grunge'); for (let x = 5; x < 36; x += 5) w.put(x, 2.62, 0, 0.08, 0.2, 0.26, STEEL_DARK);
}

function northSide(L: Level) {
  const w = new Wall(L, '+z', 0, N), k = L.kit;
  // Bus wash: two standing brushes under a spray bar, in a tray against the wall.
  w.put(3.65, 0, 0, 3.1, 0.1, 1.15, STEEL_DARK, 'grunge'); for (const u of [2.2, 5.1]) w.put(u, 0.1, 0.42, 0.14, 2.45, 0.2, STEEL, 'grunge'); w.put(3.65, 2.5, 0.34, 3.1, 0.18, 0.36, STEEL, 'grunge');
  for (const u of [2.95, 4.35]) for (let i = 0; i < 8; i++) w.rings(u, 0.16 + i * 0.29, 0.58, [[0, 0.78, 0.78], [0.13, 0.92, 0.92], [0.27, 0.76, 0.76]], i % 4 === 3 ? 0x8f5a34 : i % 2 ? 0x2f5568 : 0x3b6577, 'boucle', 0.5);
  w.put(3.65, 0.9, 0, 0.42, 0.8, 0.2, GREEN, 'grunge'); w.quad(3.65, 1.42, 0.205, 0.26, 0.16, PAPER); for (const s of [-0.08, 0.08]) w.cyl(3.65 + s, 1.12, 0.21, 0.04, 0.03, 'v', s < 0 ? 0x9a2f22 : 0x4f6b45);
  w.solid(3.1, 2.68, 1.15, 3.65);

  // Bay 1: a bus that is not going anywhere. Front panel up, one wheel off, its axle on a stand.
  const cx = 9.4, cz = N + 1.14, x1 = cx + 3.1; coach(L, cx, cz, 0x6a5236, true);
  k.box(x1 + 0.05, 0.52, cz, 0.05, 0.66, 1.5, RUBBER); k.box(x1 + 0.1, 0.56, cz - 0.1, 0.16, 0.34, 0.72, STEEL_DARK, 'grunge'); k.box(x1 + 0.13, 0.9, cz - 0.1, 0.1, 0.12, 0.5, RUST, 'grunge'); k.add(new THREE.CylinderGeometry(0.13, 0.13, 0.06, 10).rotateZ(Math.PI / 2), x1 + 0.1, 0.74, cz + 0.45, STEEL);
  k.box(x1 + 0.36, 1.3, cz, 0.72, 0.05, 1.5, 0x6a5236, 'grunge', { rz: 0.3 }); for (const s of [-1, 1]) k.box(x1 + 0.3, 0.9, cz + s * 0.68, 0.03, 0.56, 0.03, STEEL, 'flat', { rz: -0.9 });
  const wx = x1 - 1.75, wz = N + 2.16; k.box(wx, 0, wz - 0.1, 0.34, 0.06, 0.34, HAZARD); k.add(new THREE.CylinderGeometry(0.05, 0.14, 0.34, 6), wx, 0.22, wz - 0.1, HAZARD); k.add(new THREE.CylinderGeometry(0.41, 0.41, 0.03, 14).rotateX(Math.PI / 2), wx, 0.42, wz + 0.052, RUBBER); k.add(new THREE.CylinderGeometry(0.13, 0.13, 0.08, 10).rotateX(Math.PI / 2), wx, 0.42, wz + 0.08, RUST);
  k.add(new THREE.CylinderGeometry(0.4, 0.4, 0.24, 14), wx, 0.12, 6.86, RUBBER, 'grunge'); k.add(new THREE.CylinderGeometry(0.2, 0.2, 0.02, 10), wx, 0.25, 6.86, STEEL, 'grunge'); L.solid(wx - 0.36, wx + 0.36, 0.26, 6.5, 7.22);
  // Trolley jack under the front bumper.
  k.box(x1 + 0.42, 0.08, cz, 0.74, 0.14, 0.36, 0x9a2f22, 'grunge'); k.box(x1 + 0.2, 0.2, cz, 0.24, 0.12, 0.2, STEEL); for (const a of [0.12, 0.72]) for (const s of [-0.2, 0.2]) k.add(new THREE.CylinderGeometry(0.07, 0.07, 0.06, 8).rotateX(Math.PI / 2), x1 + a, 0.07, cz + s, RUBBER);
  k.box(x1 + 0.72, 0.2, cz, 0.04, 0.9, 0.04, STEEL, 'flat', { rz: 0.14 }); L.solid(x1, x1 + 0.84, 1.42, cz - 0.76, cz + 0.76);

  // Tyre rack, two tiers, a gap where the last good ones went.
  const tx = 16.2; for (let i = 0; i < 4; i++) for (const v of [0.03, 0.66]) w.put(tx - 1.86 + i * 1.24, 0, v, 0.08, 2, 0.07, HAZARD, 'grunge');
  for (const y of [0.14, 1.08]) for (const v of [0.14, 0.52]) w.put(tx, y, v, 3.8, 0.08, 0.08, STEEL_DARK);
  for (let r = 0; r < 2; r++) for (let i = 0; i < 12; i++) { if (r && (i === 7 || i === 8)) continue; const u = tx - 1.64 + i * 0.298; w.cyl(u, 0.6 + r * 0.94, 0.39, 0.4, 0.25, 'u', i % 3 ? RUBBER : 0x292b2d, 14, 'grunge'); w.cyl(u, 0.6 + r * 0.94, 0.39, 0.24, 0.27, 'u', SKIRT, 10); }
  w.solid(3.8, 2, 0.8, tx);

  // Fuel pump on its kerb, between two bollards.
  const fx = 19.8; w.put(fx, 0, 0, 1.7, 0.14, 1.05, CONCRETE, 'grunge'); w.put(fx, 0.14, 0.16, 0.8, 1.5, 0.5, 0x8a3426, 'grunge'); w.put(fx, 1.64, 0.13, 0.86, 0.12, 0.56, PAPER, 'grunge');
  w.quad(fx, 1.32, 0.665, 0.6, 0.4, INK); for (const y of [1.4, 1.24]) w.quad(fx, y, 0.67, 0.46, 0.1, PAPER); w.quad(fx, 0.72, 0.665, 0.6, 0.5, 0x6a2a20); w.box(fx + 0.46, 0.95, 0.42, 0.1, 0.26, 0.12, RUBBER);
  w.cable([fx + 0.44, 1.5, 0.42], [fx + 0.5, 0.95, 0.44], -0.02, 0.045, RUBBER, 3); w.cable([fx + 0.44, 1.5, 0.4], [fx + 0.44, 0.45, 0.42], -0.16, 0.045, RUBBER, 6);
  for (const s of [-1, 1]) { w.cyl(fx + s * 0.72, 0.6, 0.86, 0.08, 1, 'y', HAZARD, 10); w.cyl(fx + s * 0.72, 0.85, 0.86, 0.084, 0.14, 'y', RUBBER, 10); }
  w.solid(1.7, 1.76, 1.05, fx); w.pic(fx, 2.25, 0.7, 0.56, 0x9a2f22, PAPER, [[0.15, 0.85, 0.42, 0.58, INK], [0.66, 0.74, 0.58, 0.8, INK]]);

  // Bay 2 is empty: a wheel stop, and the season's posters over it.
  w.put(25.2, 0, 0.5, 5.4, 0.16, 0.24, CONCRETE, 'grunge'); for (let i = 0; i < 9; i += 2) w.quad(22.8 + i * 0.6, 0.09, 0.745, 0.6, 0.12, HAZARD); L.solid(22.5, 27.9, 0.16, N + 0.5, N + 0.74);
  for (const [u, a, b, c] of [[23.2, 0x4a6a72, 0xb08a4a, 0x2f4a42], [25.2, 0x8a4a34, 0xc0a468, 0x3a3f52], [27.2, 0x5a6e4c, 0xa9b49a, 0x6a4a34]]) w.pic(u, 1.9, 1.3, 0.92, SKIRT, a, [[0, 1, 0, 0.36, c], [0.1, 0.62, 0.3, 0.6, PAPER], [0.16, 0.56, 0.44, 0.55, INK], [0.72, 0.9, 0.66, 0.88, b]]);

  // Oil drums on a spill tray under the grease board, bins, and the grit box in the corner.
  w.put(31, 0, 0.04, 2.9, 0.14, 0.76, STEEL_DARK, 'grunge'); for (let i = 0; i < 4; i++) w.drum(30 + i * 0.67, 0.42, [0x3f5f6a, 0x3f5f6a, RUST, 0x6a6a4a][i], 0.14); w.rings(30.67, 1.03, 0.42, [[0, 0.2, 0.2], [0.2, 0.2, 0.2], [0.3, 0.06, 0.06], [0.4, 0.05, 0.05]], HAZARD);
  w.solid(2.9, 1.08, 0.84, 31); w.put(31, 1.55, 0.01, 2.2, 0.8, 0.03, 0x4c4636, 'grunge'); for (let i = 0; i < 6; i++) { w.put(30.1 + i * 0.36, 1.72 + (i % 2) * 0.08, 0.04, 0.1, 0.42 - (i % 3) * 0.08, 0.06, [STEEL, RUST, STEEL][i % 3]); w.put(30.1 + i * 0.36, 2.12, 0.04, 0.2, 0.08, 0.05, SKIRT); }
  for (let i = 0; i < 3; i++) { const u = 33.45 + i * 0.72, c = [0x3f5a44, 0x3f5a44, 0x4a4e52][i]; w.rings(u, 0.1, 0.4, [[0, 0.5, 0.52], [0.86, 0.62, 0.68]], c, 'grunge', 0.12); w.put(u, 0.96, 0.03, 0.66, 0.08, 0.76, SKIRT); w.quad(u, 0.62, 0.735, 0.26, 0.2, PAPER); for (const s of [-0.2, 0.2]) w.cyl(u + s, 0.1, 0.14, 0.1, 0.06, 'u', RUBBER, 8); }
  w.solid(2.12, 1.06, 0.8, 34.17); w.extinguisher(34.17, 1.25);
  w.put(36.8, 0, 0, 2.1, 0.72, 0.86, HAZARD, 'grunge'); w.put(36.8, 0.72, 0, 2.16, 0.1, 0.92, 0x8a6a22, 'grunge'); w.quad(36.8, 0.4, 0.87, 0.9, 0.3, RUBBER); w.solid(2.2, 0.82, 0.92, 36.8);
  w.pic(36.8, 1.9, 1, 0.8, HAZARD, PAPER, [[0.1, 0.9, 0.62, 0.86, INK], [0.1, 0.7, 0.4, 0.48, 0x6a6353], [0.1, 0.8, 0.22, 0.3, 0x6a6353]]);
}

function southSide(L: Level) {
  const w = new Wall(L, '-z', 0, S);
  // Corner by the west gate: a mesh cage of spare parts, then the drivers' bench.
  w.bench(-4.25, 2.2, P.oak); w.pic(-4.25, 1.98, 1.5, 0.84, SKIRT, 0x6d5638, [[0.05, 0.28, 0.2, 0.86, PAPER], [0.34, 0.6, 0.36, 0.9, 0xb0a070], [0.66, 0.95, 0.14, 0.8, PAPER]]);

  // Route map over the waiting bench, with the drinks machine and the ticket machine either side of it.
  const mx = -11.5; w.pic(mx, 2, 3.6, 1.36, SKIRT, 0xb5ad92, [[0, 1, 0.86, 1, GREEN]], 0.014, 0.07);
  const line = (pts: [number, number][], c: number, v: number) => { for (let i = 0; i + 1 < pts.length; i++) { const [a, b] = pts[i], [d, e] = pts[i + 1], len = Math.hypot(d - a, e - b); w.quad(mx + (a + d) / 2, (b + e) / 2, v, len + 0.05, 0.055, c, 'flat', Math.atan2(e - b, d - a)); } for (const [a, b] of pts) { w.quad(mx + a, b, v + 0.006, 0.12, 0.12, INK); w.quad(mx + a, b, v + 0.009, 0.065, 0.065, PAPER); } };
  line([[-1.5, 1.7], [-0.8, 1.7], [-0.2, 2.2], [0.7, 2.2], [1.5, 2.2]], 0x9a3a28, 0.07); line([[-1.5, 2.2], [-0.9, 2.2], [-0.2, 1.62], [0.8, 1.62], [1.5, 1.95]], 0x3f6a86, 0.09); line([[-0.5, 1.95], [0.35, 1.95], [1.1, 1.55]], 0x5f7a3e, 0.11); w.quad(mx - 1.45, 2.36, 0.07, 0.4, 0.05, PAPER);
  sign(w, mx, 3.14, 0.01, 2.6, 'TRANSIT DEPOT', 0.66); w.bench(mx, 3.2, ORANGE, STEEL_DARK, 'flat');
  const dx = -14.5; w.put(dx, 0, 0, 0.96, 0.12, 0.72, SKIRT); w.put(dx, 0.12, 0, 1, 1.8, 0.78, 0x7a2c24, 'grunge'); w.quad(dx - 0.14, 1.22, 0.785, 0.62, 1.1, 0x1a2226);
  for (let r = 0; r < 4; r++) for (let i = 0; i < 4; i++) if ((r * 4 + i * 3) % 5) w.quad(dx - 0.36 + i * 0.145, 0.86 + r * 0.26, 0.79, 0.09, 0.17, [0xb08a4a, 0x4f7a80, 0x9a4030, 0x7f8f5a][(i + r) % 4]);
  const [gx, gz] = w.at(dx - 0.14, 0.8); L.box(gx - 0.31, gx + 0.31, 1.79, 1.84, gz - 0.006, gz + 0.006, mat(0xd8d2b8, 'none', 0xc8d8d0, 0.7), false);
  w.quad(dx + 0.34, 1.35, 0.785, 0.16, 0.3, STEEL); w.quad(dx + 0.34, 1.05, 0.785, 0.12, 0.07, INK); w.quad(dx, 0.36, 0.785, 0.7, 0.24, INK); w.solid(1, 1.92, 0.78, dx);
  const bx = -8.45; w.put(bx, 0, 0, 0.76, 1.7, 0.5, 0x4a6470, 'grunge'); w.box(bx, 1.7, 0.25, 0.8, 0.08, 0.54, SKIRT); w.quad(bx, 1.36, 0.505, 0.5, 0.34, 0x18242a); w.quad(bx, 1.36, 0.51, 0.42, 0.05, 0x7f9a8a); w.quad(bx + 0.16, 1.02, 0.505, 0.18, 0.16, STEEL); w.quad(bx - 0.14, 1.02, 0.505, 0.2, 0.05, INK); w.put(bx, 0.62, 0.5, 0.4, 0.05, 0.08, STEEL); w.solid(0.8, 1.78, 0.54, bx);

  // Timetables in three frames under the clock, a bench either side of the bin.
  const c = -21.25; for (const u of [-1.35, 0, 1.35]) { w.pic(c + u, 1.98, 1.1, 1.3, SKIRT, 0xb8b096, [[0, 1, 0.86, 1, u ? ORANGE : 0x3f6a86]], 0.014); for (const s of [-1, 1]) w.lines(c + u + s * 0.23, 1.92, 0.062, 0.36, 0.94, 11, 0x5d5648); w.quad(c + u, 1.92, 0.06, 0.012, 0.98, 0x7c725c); }
  clock(w, c, 3.5, 0.02, 0.5); for (const u of [-1.5, 1.5]) w.bench(c + u, 2.1, P.oak);
  w.rings(c, 0, 0.26, [[0, 0.36, 0.36], [0.78, 0.44, 0.44], [0.78, 0.48, 0.48], [0.86, 0.42, 0.42]], GREEN, 'grunge', 0.4); w.quad(c, 0.56, 0.49, 0.24, 0.08, INK); w.solid(0.48, 0.86, 0.5, c);

  // Luggage boxes, four high.
  w.lockers(-30, 4, 1.9, 0.56, 8, 4, 0x4a4e4c, ORANGE, 0x6b4a34); w.put(-30, 1.9, 0, 4.06, 0.06, 0.6, STEEL_DARK); for (let i = 0; i < 4; i++) w.text(-31.5 + i, 2.24, 0.02, 0.2, String(4 - i), INK);
  // Two phone hoods; one handset is off its hook.
  for (const [u, off] of [[-35.85, 0], [-36.85, 1]] as const) {
    w.put(u, 1.0, 0, 0.7, 1.05, 0.05, 0x3a6472, 'grunge'); for (const s of [-1, 1]) w.put(u + s * 0.33, 1.05, 0, 0.05, 1, 0.4, 0x3a6472, 'grunge'); w.put(u, 2.02, 0, 0.72, 0.08, 0.44, 0x3a6472, 'grunge');
    w.put(u, 1.25, 0.05, 0.34, 0.56, 0.16, STEEL_DARK, 'grunge'); w.quad(u + 0.05, 1.56, 0.215, 0.18, 0.18, PAPER); w.quad(u, 1.36, 0.215, 0.2, 0.05, INK);
    if (off) { w.cable([u - 0.12, 1.34, 0.22], [u - 0.12, 0.66, 0.24], 0.02, 0.022, RUBBER, 4); w.box(u - 0.12, 0.46, 0.24, 0.06, 0.22, 0.07, RUBBER); } else w.box(u - 0.12, 1.42, 0.22, 0.06, 0.26, 0.07, RUBBER);
    w.put(u, 0.96, 0, 0.7, 0.05, 0.3, STEEL); w.solid(0.72, 2.1, 0.44, u);
  }
}

function ends(L: Level) {
  // West end, south of the gate: fire point, then the parts cage in the corner.
  const w = new Wall(L, '+x', W, 0), e = new Wall(L, '-x', E, 0);
  w.put(-15.7, 1.12, 0.01, 1.7, 1.06, 0.03, 0x8a3426, 'grunge'); for (let i = 0; i < 4; i++) { w.rings(-16.3 + i * 0.4, 1.26, 0.19, [[0, 0.2, 0.2], [0.26, 0.29, 0.29]], 0x9a2f22, 'flat', 0.5); w.put(-16.3 + i * 0.4, 1.74, 0.04, 0.05, 0.08, 0.1, SKIRT); w.quad(-16.3 + i * 0.4, 1.98, 0.045, 0.2, 0.12, PAPER); }
  w.put(-15.7, 0, 0, 1.6, 0.62, 0.5, 0x7a2c24, 'grunge'); w.put(-15.7, 0.62, 0, 1.66, 0.07, 0.54, SKIRT); w.solid(1.66, 0.69, 0.54, -15.7);
  w.shelves(-18.35, 2.9, 0.62, 2, [RUST, 0x4a5a62, 0x6a6a4a, 0x8a7a50]);
  // Hose reel beside the wash, feeding it.
  w.hoop(-6.4, 1.55, 0.14, 0.32, 0.07, 0x3b4a42, 14); w.hoop(-6.4, 1.55, 0.22, 0.24, 0.06, 0x4a5c50, 14); w.cyl(-6.4, 1.55, 0.14, 0.12, 0.26, 'v', 0x9a2f22, 10); w.solid(0.8, 1.95, 0.3, -6.4); w.put(-6.4, 0, 0.02, 0.5, 1.2, 0.2, STEEL_DARK, 'grunge');

  // East end: compressor by the gate, shelving in the corner, a hose board to the north of it.
  const q = 16; e.cyl(q, 0.44, 0.36, 0.28, 1.5, 'u', 0x3f5f6a, 14, 'grunge'); for (const s of [-0.55, 0.55]) { e.put(q + s, 0, 0.14, 0.08, 0.2, 0.44, SKIRT); e.cyl(q + s, 0.44, 0.36, 0.288, 0.05, 'u', SKIRT, 14); } e.put(q - 0.3, 0.72, 0.16, 0.5, 0.36, 0.4, RUST, 'grunge'); e.put(q + 0.35, 0.72, 0.18, 0.4, 0.26, 0.36, STEEL, 'grunge'); e.cyl(q - 0.3, 0.9, 0.6, 0.17, 0.06, 'v', SKIRT, 12); e.solid(1.6, 1.1, 0.68, q);
  e.shelves(18.35, 2.9, 0.62, 2, [0x4a5a62, 0x8a7a50, RUST, 0x5f6a58]);
  e.extinguisher(6.2); e.pic(5.5, 1.98, 0.6, 0.8, SKIRT, PAPER, [[0, 1, 0.8, 1, 0x9a2f22], [0.1, 0.8, 0.6, 0.66, INK], [0.1, 0.9, 0.44, 0.5, INK], [0.1, 0.7, 0.28, 0.34, INK]]);
}

function middle(L: Level) {
  const k = L.kit, Z = 16.2;
  // One row of columns between the lane and the waiting side.
  for (const x of [10, 20, 30]) {
    k.box(x, 0, Z, 0.42, 0.05, 0.42, SKIRT); for (const s of [-1, 1]) k.box(x + s * 0.14, 0.05, Z, 0.05, 3.75, 0.32, STEEL, 'grunge'); k.box(x, 0.05, Z, 0.26, 3.75, 0.05, STEEL_DARK, 'grunge'); k.box(x, 3.62, Z, 0.5, 0.18, 0.5, STEEL_DARK, 'grunge');
    for (let i = 0; i < 5; i++) for (const s of [-1, 1]) k.box(x + s * 0.14, 0.2 + i * 0.25, Z, 0.058, 0.13, 0.328, i % 2 ? RUBBER : HAZARD);
    L.solid(x - 0.21, x + 0.21, 3.9, Z - 0.21, Z + 0.21);
  }
  // Cover, all of it chest high: two concrete barriers at the west column, pallets of stores at the east one, a luggage trolley across the empty bay.
  for (const s of [-1, 1]) { const x = 10 + s * 0.84; k.rings(x, 0, Z, [[0, 1.2, 0.6], [0.2, 1.2, 0.56], [0.4, 1.2, 0.3], [0.92, 1.2, 0.2]], CONCRETE, 'grunge', 0.02); for (const f of [-1, 1]) { k.box(x, 0.66, Z + f * 0.13, 0.9, 0.12, 0.02, ORANGE, 'grunge'); } }
  L.solid(8.56, 9.79, 0.92, Z - 0.3, Z + 0.3); L.solid(10.21, 11.44, 0.92, Z - 0.3, Z + 0.3);
  for (const s of [-1, 1]) {
    const x = 30 + s * 0.86; for (const o of [-0.34, 0, 0.34]) k.box(x, 0, Z + o, 1.24, 0.09, 0.1, P.ply, 'planks'); k.box(x, 0.09, Z, 1.24, 0.03, 0.84, P.ply, 'planks');
    if (s < 0) { k.box(x - 0.3, 0.12, Z, 0.58, 0.44, 0.76, P.ply, 'planks'); k.box(x + 0.3, 0.12, Z, 0.58, 0.44, 0.76, 0x8f7a52, 'planks'); k.box(x, 0.56, Z, 0.96, 0.38, 0.7, 0x8f7a52, 'planks'); k.box(x, 0.7, Z, 0.98, 0.08, 0.72, SKIRT); }
    else for (let r = 0; r < 5; r++) for (let i = 0; i < 2; i++) k.soft(x - 0.3 + i * 0.6, 0.12 + r * 0.165, Z, 0.58, 0.16, 0.78, (r + i) % 2 ? 0x8a8268 : 0x776f58, 'fabric', 0.05);
  }
  L.solid(28.5, 29.79, 0.94, Z - 0.42, Z + 0.42); L.solid(30.21, 31.5, 0.94, Z - 0.42, Z + 0.42);
  const tx = 25.2, tz = 7; k.box(tx, 0.24, tz, 2.4, 0.08, 0.84, STEEL_DARK, 'grunge'); for (const a of [-0.9, 0.9]) for (const s of [-0.34, 0.34]) k.add(new THREE.CylinderGeometry(0.14, 0.14, 0.08, 10).rotateX(Math.PI / 2), tx + a, 0.14, tz + s, RUBBER);
  for (const a of [-1.17, 1.17]) { k.box(tx + a, 0.32, tz, 0.05, 0.76, 0.06, STEEL); for (const s of [-0.38, 0.38]) k.box(tx + a, 0.32, tz + s, 0.05, 0.76, 0.05, STEEL); k.box(tx + a, 1.02, tz, 0.05, 0.06, 0.82, STEEL); }
  for (const [x, y, w, h, d, c] of [[-0.74, 0.32, 0.74, 0.46, 0.72, 0x3f4f66], [0.02, 0.32, 0.72, 0.38, 0.7, 0x6b3a30], [0.76, 0.32, 0.7, 0.54, 0.7, 0x5a5a3e], [-0.42, 0.78, 0.8, 0.22, 0.6, 0x7a5a3a], [0.34, 0.7, 0.62, 0.24, 0.56, 0x46565c]]) { k.soft(tx + x, y, tz, w, h, d, c, 'fabric', 0.05); k.box(tx + x, y + h * 0.4, tz, w + 0.012, 0.05, d + 0.012, SKIRT); }
  L.solid(tx - 1.2, tx + 1.2, 1.06, tz - 0.42, tz + 0.42);
}
