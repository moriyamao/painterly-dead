import * as THREE from 'three';
import { mat } from '../materials';
import type { Level } from '../level';
import type { ZType } from '../zombies';
import { DEPOT } from '../floors';
import { minibus } from '../interiors/bus';
import { DEPOT_AT } from './spots';
import { furnishHall } from './depot-hall';
import { buildYard } from './depot-yard';
import { buildOffices } from './depot-offices';
import { furnishCanteen, furnishControl, furnishLockers, furnishWorkshop } from './depot-rooms';
import { HAZARD, ORANGE, RUBBER, STEEL, STEEL_DARK, moving, run } from './depot-parts';

/** Height of the bus hall. The four rooms are 3 m like the condo's. */
export const HALL_H = 4.5;
/** Top of the bench under the fuse, of the canteen counter, of the couch with the bandages, and the middle of the axe case. */
export const DEPOT_Y = { fuse: 0.92, bottles: 0.96, bandages: 0.62, axe: 1.55 };

/** Who is in there already. Nobody in the canteen, and nobody near where the bus stops. */
export const DEPOT_ZOMBIES: [ZType, number, number][] = [
  ['walker', 8.8, 30.4], ['listener', 4.2, 26.4],
  ['walker', 24.2, 24.4], ['walker', 28.2, 27.4], ['runner', 25.4, 31.4],
  ['walker', 32, 28.8], ['walker', 35.2, 30.6],
];
/** Out in the yard and in the service run beside it, from the same moment. The offices get theirs when they open: see SENT in chores.ts. */
export const DEPOT_YARD_ZOMBIES: [ZType, number, number][] = [['walker', 10, -18], ['runner', 32, -24], ['listener', 40, -18]];
export const DEPOT_PICKUPS: ['ammo' | 'health' | 'board' | 'shells', number, number, number][] = [
  ['ammo', 9.6, 25.6, 0.5], ['ammo', 28.2, 24.6, 0.5], ['ammo', 36.4, 6.4, 0.5],
  ['health', 24, 30.4, 0.5], ['health', 13.4, 7.6, 0.5],
  ['board', 4, 18.4, 0.45], ['board', 33.2, 17.4, 0.45],
  ['shells', 32, 31.6, 0.5],
];

/** The transit depot. x 2..38, z 4..34 is one tall hall and four rooms on it; the bus yard lies north of that and the offices south, each in a group of its own. */
export function buildDepot(L: Level) {
  const hall = mat(0x7d8078, 'grunge'), room = mat(0x8b897c, 'grunge'), roof = mat(0x40464a, 'grunge'), at = DEPOT_AT;
  L.box(1.9, 38.1, -0.2, 0, 3.9, 20, mat(0x5c5e5c, 'grunge'), false); L.box(1.9, 38.1, -0.2, 0, 20, 34.1, mat(0x4a4d50, 'grunge'), false);
  L.box(1.9, 38.1, HALL_H, HALL_H + 0.2, 3.9, 20.1, roof, false); L.box(1.9, 38.1, 3, 3.2, 20.1, 34.1, mat(0x585b56, 'grunge'), false);
  L.wall('x', 4, 2, 38, [[at.yard[0], 1.6]], hall, HALL_H);
  const doors = Object.values(at.doors); L.wall('x', 20, 2, 38, doors.map((x) => [x, 1.6]), hall, HALL_H);
  for (const { x, z0, z1 } of [at.west, at.east]) {
    for (const [a, b] of [[4, z0], [z1, 20]]) L.box(x - 0.1, x + 0.1, 0, HALL_H, a, b, hall);
    L.box(x - 0.1, x + 0.1, 3.6, HALL_H, z0, z1, hall, false); L.wall('z', x, 20, 34, x === 38 ? [[at.link[1], 2]] : [], room);
  }
  for (const x of [11, 22, 30]) L.wall('z', x, 20, 34, [], room);
  L.wall('x', 34, 2, 38, [], room);
  Object.entries(at.doors).forEach(([name, x]) => L.door(`depot-${name}`, 'x', x, 20, 1.6, name === 'canteen'));
  L.door('depot-yard', 'x', ...at.yard, 1.6, false); L.door('depot-link', 'z', ...at.link, 2, false);
  for (const [name, x] of [['lost', 8], ['pay', 20], ['route', 31]] as const) L.door(`depot-${name}`, 'x', x, 40, 2, false);

  L.gates = { west: gate(L, 'west'), east: gate(L, 'east') };
  // The street outside, for when a gate is up: a strip of wet road and the block across it.
  const road = mat(0x2d3034, 'grunge'), block = mat(0x4a5058, 'facade');
  for (const [a, b, c, d, e] of [[-12, 1.9, -13, -12, 22], [38.1, 44, 44, 45, 19.9]]) { L.box(a, b, -0.2, -0.01, 4.1, e, road, false); L.box(c, d, 0, 9, 4.1, e, block, false); }
  // The ends of the wings that show from there, so they are drawn with the hall.
  run(L, 'x', 4, -7.5, 2, [], [], 0x5f686b, 2.8); run(L, 'x', 4, 38, 43.5, [], [], 0x7d8078); run(L, 'x', 20, 38, 43.5, [], [], 0x7d8078);

  const { x0, x1, z0, z1 } = at.bus; L.gates.east.userData.bus = minibus(L, (x0 + x1) / 2, (z0 + z1) / 2);
  furnishHall(L); furnishWorkshop(L); furnishCanteen(L); furnishLockers(L); furnishControl(L);
  lamps(L);
  L.wings = { yard: wing(L, () => buildYard(L)), offices: wing(L, () => buildOffices(L)) };
}

/** Build into a group and a kit of their own, so that a wing nobody can see costs nothing. */
function wing(L: Level, build: () => void) { const g = new THREE.Group(), was = L.group; was.add(g); moving(L, g, () => { build(); }); return g; }

/**
 * There are no more lights than before. Out in the yard, or in the offices, the lamps of the rooms that cannot be seen from there hang where these
 * lists say, by their place in the lists below. The ones near the door in between stay where they are, so nobody sees one go out.
 */
const WING_LAMPS: Level['wingLamps'] = {
  yard: { warm: { 3: [35.6, 2.5, -2], 6: [5, 2.5, -26.4], 7: [21.6, 2.6, -36], 8: [21.6, 2.6, -26.2], 9: [40, 2.4, -8], 10: [21.6, 2.6, 2.6] }, red: {} },
  offices: { warm: { 0: [40, 2.6, 36], 1: [8, 2.6, 68], 2: [31, 2.6, 55], 4: [40.8, 2.6, 25], 5: [20, 2.6, 66] }, red: { 0: [8, 2.6, 50.8], 1: [24, 2.6, 37] } },
};

/** Eleven warm lamps and five red ones, each with its fitting. The fittings use the lamps' own materials, so they go on and off together. */
function lamps(L: Level) {
  const y = 3.95, k = L.kit;
  const warm: [number, number, number][] = [[7.5, y, 8], [17.5, y, 8], [27.5, y, 8], [35.8, y, 9], [12.5, y, 15.5], [22.5, y, 15.5], [32.5, y, 15.5], [6.5, 2.6, 29.8], [26, 2.6, 27], [34, 2.6, 27], [16.5, 2.6, 27]];
  const red: [number, number, number][] = [[2.7, 3.9, 11], [37.3, 3.9, 11], [6.5, 2.6, 21], [26, 2.6, 21], [34, 2.6, 21]];
  const strip = (x: number, z: number, high: boolean, m: THREE.Material) => {
    const top = high ? HALL_H : 3, u = high ? 4.08 : 2.9;
    k.box(x, u + 0.04, z, 1.9, 0.06, 0.34, STEEL); L.box(x - 0.88, x + 0.88, u - 0.03, u + 0.04, z - 0.11, z + 0.11, m, false);
    if (high) for (const s of [-0.75, 0.75]) k.box(x + s, u + 0.1, z, 0.03, top - u - 0.1, 0.03, STEEL_DARK);
  };
  warm.forEach(([x, h, z], i) => strip(x, z, h > 3, L.ceiling[i].mat));
  // Tubes that gave up long ago, one hanging by its last chain.
  const dead = mat(0x6d716c); for (const [x, z] of [[12.5, 8], [22.5, 8], [32.5, 8], [7.5, 15.5], [17.5, 15.5]]) strip(x, z, true, dead);
  k.box(27.5, 4.12, 15.5, 1.9, 0.06, 0.34, STEEL, 'flat', { rz: 0.28 }); k.box(27.5, 4.05, 15.5, 1.7, 0.06, 0.2, 0x6d716c, 'flat', { rz: 0.28 }); k.box(28.3, 4.3, 15.5, 0.03, 0.2, 0.03, STEEL_DARK);
  red.forEach(([x, h, z], i) => { const u = h > 3 ? 4.15 : 2.84; L.box(x - 0.12, x + 0.12, u, u + 0.16, z - 0.12, z + 0.12, L.emergency[i].mat, false); });
  L.lamps[DEPOT] = { warm, red };
  L.wingLamps = WING_LAMPS;
}

/** Roller gate in an end wall, 6 m wide. Raise it with position.y, 0 shut to 3.6 open: it slides up inside the wall. */
function gate(L: Level, side: 'west' | 'east') {
  const { x, z0, z1 } = DEPOT_AT[side], into = side === 'west' ? 1 : -1, k = L.kit, mid = (z0 + z1) / 2, in0 = x + into * 0.1, g = new THREE.Group();
  const tone = [0x68777c, 0x5b696e], ROWS = 18, step = 0.2;
  const slat = (z: number, y: number, len: number, i: number, out = 0, t = {}) => L.kit.add(new THREE.BoxGeometry(0.07, step - 0.015, len), x + into * (out + (i % 2) * 0.018), y + step / 2, z, tone[i % 2], 'grunge', t);
  const foot = () => { L.kit.box(x + into * 0.01, 0, mid, 0.13, 0.13, z1 - z0 - 0.04, RUBBER); for (let i = 0; i < 12; i += 2) L.kit.box(x + into * 0.012, 0.015, z0 + 0.27 + i * 0.5, 0.135, 0.1, 0.46, HAZARD); };
  g.userData.shut = moving(L, g, () => {
    L.kit.box(x - into * 0.045, 0, mid, 0.02, 3.6, z1 - z0, 0x3f494d);
    for (let i = 0; i < ROWS; i++) slat(mid, i * step, z1 - z0, i);
    foot();
  });
  if (side === 'west') {
    const torn = moving(L, g, () => {
      // Whole at the top, ripped open below: stubs folded inwards from both rails and two slats hanging by one end.
      for (let i = 13; i < ROWS; i++) slat(mid, i * step, z1 - z0, i);
      for (let i = 0; i < 13; i++) for (const s of [-1, 1]) {
        const len = 0.75 + ((i * 7 + (s > 0 ? 3 : 0)) % 6) * 0.17, a = 0.13 + ((i * 5 + (s > 0 ? 2 : 0)) % 4) * 0.05, end = s > 0 ? z1 : z0;
        slat(end - s * Math.cos(a) * len / 2, i * step, len, i, Math.sin(a) * len / 2, { ry: -s * into * a });
      }
      for (const [z, y, len, a, i] of [[9.75, 2, 2, 0.5, 1], [12.4, 2.05, 1.7, -0.42, 2], [11.2, 2.42, 3.4, -0.07, 3]]) slat(z, y, len, i, 0.14, { rx: a });
      for (const [px, z, len, a] of [[2.75, 9.4, 2.1, 0.3], [3.1, 11.9, 1.8, -0.5], [2.7, 12.9, 1.4, 0.12]]) L.kit.box(px, 0.012, z, 0.18, 0.04, len, tone[0], 'grunge', { ry: a });
    });
    torn.visible = false; g.userData.burst = torn;
  }
  L.group.add(g);

  // Guide rails, housing with its motor, and hazard stripes round the opening.
  for (const [z, s] of [[z0, -1], [z1, 1]]) {
    k.box(in0 + into * 0.07, 0, z + s * 0.1, 0.14, 3.62, 0.2, STEEL_DARK, 'grunge'); L.solid(Math.min(in0, in0 + into * 0.14), Math.max(in0, in0 + into * 0.14), 3.6, Math.min(z, z + s * 0.2), Math.max(z, z + s * 0.2));
    k.box(in0 + into * 0.012, 0, z + s * 0.36, 0.024, 3.62, 0.32, HAZARD); for (let i = 0; i < 9; i++) k.box(in0 + into * 0.016, i * 0.4, z + s * 0.36, 0.028, 0.2, 0.32, RUBBER);
    // Bollard in front of each jamb.
    const bz = z + s * 0.36, bx = in0 + into * 0.4; k.add(new THREE.CylinderGeometry(0.1, 0.1, 1, 10), bx, 0.5, bz, HAZARD, 'grunge'); for (const y of [0.35, 0.75]) k.add(new THREE.CylinderGeometry(0.104, 0.104, 0.14, 10), bx, y, bz, RUBBER); L.solid(bx - 0.1, bx + 0.1, 1, bz - 0.1, bz + 0.1);
  }
  k.box(in0 + into * 0.21, 3.62, mid, 0.42, 0.44, z1 - z0 + 0.7, STEEL, 'grunge'); k.box(in0 + into * 0.43, 3.7, mid, 0.02, 0.09, z1 - z0 + 0.5, ORANGE);
  k.box(in0 + into * 0.24, 3.55, z1 + 0.55, 0.36, 0.5, 0.4, STEEL_DARK, 'grunge'); k.box(in0 + into * 0.12, 1.4, z1 + 0.6, 0.03, 2.16, 0.03, 0x8a8672);   // motor, and the hand chain nobody can lift it with
  // One hit box for good: shut, burst or raised, nobody walks out this way.
  L.solid(Math.min(x - 0.1 * into, x + into * (side === 'west' ? 0.45 : 0.12)), Math.max(x - 0.1 * into, x + into * (side === 'west' ? 0.45 : 0.12)), 3.6, z0, z1);
  return g;
}
