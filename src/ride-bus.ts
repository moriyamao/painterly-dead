import * as THREE from 'three';
import { boxGeo, mat } from './materials';
import { glowMat } from './vfx';
import { Kit } from './interiors/kit';
import { building, carBody, cyl, light, streetLamp, type Kind } from './areas/build';
import { RIDE } from './floors';
import type { Level } from './level';

/**
 * Nena's bus from the inside, on the way to the harbour, and the street that goes by outside.
 * The plan is docs/design/bus-ride.json: 9.6 by 3.6 m, nose to +x, the door on the +z side.
 * The bus stands still. The street is five pieces of 24 m that slide past it and are used again.
 */
export const CABIN = { w: 9.6, d: 3.6, h: 2.35, sill: 0.92, head: 2.1 };
/** Along the ceiling, where the vent is: x0, x1, z0, z1. */
export const VENT = [3.8, 5.2, 1.2, 2.4] as const;
/** Everybody's seat: x, z and the way it faces. The last two are nobody's, unless Carlo is still alive. */
export const SEATS = { groundskeeper: [1.1, 0.5, 0], nurse: [2.3, 0.5, 0], student: [6.5, 0.5, 0], driver: [8.8, 0.5, Math.PI / 2], cleaner: [1.1, 3.1, Math.PI], conductor: [2.3, 3.1, Math.PI] } as const;
const PIECE = 24, PIECES = 5, STREET_Y = -0.62;
const GREEN = 0x2f5146, DEEP = 0x243f37, CREAM = 0xb9ae8c, WORN = 0x9a9072, DARK = 0x15191c, STEEL = 0x596064, BRIGHT = 0x7f8a8c, RUBBER = 0x24272a, VINYL = 0x35606a, VINYL2 = 0x2a4d56;
/** Lamps that still burn, as the street pieces have them. Their light goes over the ceiling as the bus passes. */
const LAMPS: Record<number, [number, number][]> = { 0: [[6, 1]], 1: [], 2: [[17, -1]], 3: [], 4: [[12, 1]] };

export interface Pane { crack: THREE.Group; teeth: THREE.Group; broken: boolean }
export interface RideParts {
  street: THREE.Group; covers: THREE.InstancedMesh;
  /** Straps on the rails; they all swing together. */
  straps: THREE.Group[];
  /** The rail on the driver's side, in two halves, each hung from its far end. */
  rails: { rear: THREE.Group; front: THREE.Group };
  lid: THREE.Group; handle: THREE.Group; wire: THREE.Group; cord: THREE.Group; bell: THREE.Group; wheel: THREE.Group;
  /** Driver's side, door side, and the back window. */
  panes: [Pane, Pane, Pane];
  /** What it leaves of its sleeve on the two sills. */
  cuffs: THREE.Group[]; dents: THREE.Mesh[]; trims: THREE.Mesh[]; scratch: THREE.Mesh; loop: THREE.Group;
}

/** Draw into a group of its own, which can then be moved. */
function moving(L: Level, x: number, y: number, z: number, draw: (k: Kit, g: THREE.Group) => void) {
  const world = L.group, was = L.kit, g = L.group = new THREE.Group(), k = L.kit = new Kit(L, false);
  draw(k, g); k.finish();
  L.group = world; L.kit = was; g.position.set(x, y, z); world.add(g);
  return g;
}

export function buildRide(L: Level) {
  const { d: D, h: H } = CABIN;
  shell(L);
  const parts = {} as RideParts;
  furniture(L);
  cab(L, parts);
  rails(L, parts);
  overhead(L, parts);
  windows(L, parts);
  // Light from the street goes along the dead covers of the ceiling lamps.
  const covers = parts.covers = new THREE.InstancedMesh(boxGeo(1, 1, 1), glowMat(0xffffff), 16), m = new THREE.Matrix4();
  for (let i = 0; i < 16; i++) { covers.setMatrixAt(i, m.makeScale(1.02, 0.035, 0.17).setPosition(0.72 + (i % 8) * 1.165, H - 0.03, i < 8 ? 0.62 : D - 0.62)); covers.setColorAt(i, new THREE.Color(0x2c2a24)); }
  covers.frustumCulled = false; L.group.add(covers);
  // Along the edge of the ceiling: this lights up over the part of the aisle that is about to be hit.
  parts.trims = [0.135, D - 0.135].map((z) => { const t = new THREE.Mesh(boxGeo(1, 0.045, 0.03), glowMat(0xd8a23c)); t.position.set(4.5, 2.115, z); t.visible = false; L.group.add(t); return t; });
  parts.street = street(L);
  L.lamps[RIDE] = { warm: [], red: [] };
  L.ride = parts;
}

/** Floor, walls, ceiling, and the hit boxes of all of them. */
function shell(L: Level) {
  const { w: W, d: D, h: H, sill, head } = CABIN, k = L.kit, mid = D / 2;
  // Floor: ribbed rubber down the aisle, lino under the seats.
  k.box(W / 2, -0.12, mid, W + 0.2, 0.12, D + 0.2, 0x3a3c38, 'grunge');
  k.box(4.4, 0, mid, 8.6, 0.012, 1.5, 0x26292a, 'grunge');
  for (let i = -5; i <= 5; i++) k.box(4.4, 0.012, mid + i * 0.13, 8.6, 0.006, 0.05, 0x303435, 'flat');
  for (const z of [mid - 0.77, mid + 0.77]) k.box(4.4, 0, z, 8.6, 0.018, 0.045, STEEL, 'grunge');
  k.box(7.55, 0.02, mid, 0.09, 0.008, 1.9, 0xb0862a, 'grunge');                               // stand behind the line
  // Wheel arches.
  for (const z of [0.36, D - 0.36]) { k.rings(4.05, 0, z, [[0, 0.98, 0.52], [0.24, 0.98, 0.52], [0.34, 0.72, 0.46]], DEEP, 'grunge', 0.1); }
  L.solid(3.56, 4.54, 0.34, 0.1, 0.62); L.solid(3.56, 4.54, 0.34, D - 0.62, D - 0.1);
  // Side walls. Steel below, cream posts and header round the glass.
  for (const s of [-1, 1]) {
    const z = s < 0 ? 0 : D, into = -s, face = z + into * 0.1;
    const runs: [number, number][] = s < 0 ? [[-0.1, W + 0.1]] : [[-0.1, 7.5], [9.1, W + 0.1]];
    for (const [a, b] of runs) {
      const x = (a + b) / 2, w = b - a;
      k.box(x, -0.12, z, w, sill - 0.06 + 0.12, 0.2, GREEN, 'grunge'); k.box(x, sill - 0.06, z + into * 0.02, w, 0.06, 0.26, CREAM, 'grunge');
      k.box(x, 0, face + into * 0.012, w, 0.13, 0.024, DARK, 'grunge'); k.box(x, 0.5, face + into * 0.008, w, 0.035, 0.016, STEEL);
      L.colliders.push({ minX: a, maxX: b, minY: 0, maxY: sill, minZ: z - 0.1, maxZ: z + 0.1 });
      for (let u = a + 0.45; u < b - 0.2; u += 0.78) for (const y of [0.2, 0.72]) k.box(u, y, face + into * 0.006, 0.026, 0.026, 0.012, BRIGHT);          // rivets
    }
    k.box(W / 2, head, z, W + 0.2, H - head + 0.06, 0.2, CREAM, 'grunge');
    L.colliders.push({ minX: -0.1, maxX: W + 0.1, minY: head, maxY: H, minZ: z - 0.1, maxZ: z + 0.1 });
    // the corner between wall and ceiling is rounded off
    k.add(boxGeo(W, 0.2, 0.03), W / 2, H - 0.07, face + into * 0.06, WORN, 'grunge', { rx: into * -0.85 });
    const posts: [number, number][] = s < 0 ? [[-0.1, 0.65], [2.75, 3.45], [5.55, 5.8], [7.3, 8.1], [9.3, 9.7]] : [[-0.1, 0.65], [2.75, 3.45], [5.55, 5.8], [7.3, 7.5], [9.1, 9.7]];
    for (const [a, b] of posts) {
      k.box((a + b) / 2, sill, z, b - a, head - sill, 0.2, CREAM, 'grunge');
      L.colliders.push({ minX: a, maxX: b, minY: sill, maxY: head, minZ: z - 0.1, maxZ: z + 0.1 });
    }
  }
  // Back and front.
  for (const [x, z0, z1, into] of [[0, 0.5, 3.1, 1], [W, 0.3, 3.3, -1]] as const) {
    k.box(x, -0.12, mid, 0.2, sill + 0.06, D + 0.2, GREEN, 'grunge'); k.box(x + into * 0.02, sill - 0.06, mid, 0.26, 0.06, D, CREAM, 'grunge'); k.box(x + into * 0.112, 0, mid, 0.024, 0.13, D - 0.2, DARK, 'grunge');
    k.box(x, head, mid, 0.2, H - head + 0.06, D + 0.2, CREAM, 'grunge');
    L.colliders.push({ minX: x - 0.1, maxX: x + 0.1, minY: 0, maxY: sill, minZ: 0, maxZ: D }, { minX: x - 0.1, maxX: x + 0.1, minY: head, maxY: H, minZ: 0, maxZ: D });
    for (const [a, b] of [[0, z0], [z1, D]]) { k.box(x, sill, (a + b) / 2, 0.2, head - sill, b - a, CREAM, 'grunge'); L.colliders.push({ minX: x - 0.1, maxX: x + 0.1, minY: sill, maxY: head, minZ: a, maxZ: b }); }
  }
  // Ceiling, in four pieces round the vent.
  const [vx0, vx1, vz0, vz1] = VENT;
  for (const [a, b, c, d] of [[-0.1, vx0, -0.1, D + 0.1], [vx1, W + 0.1, -0.1, D + 0.1], [vx0, vx1, -0.1, vz0], [vx0, vx1, vz1, D + 0.1]]) { k.box((a + b) / 2, H, (c + d) / 2, b - a, 0.09, d - c, CREAM, 'grunge'); L.colliders.push({ minX: a, maxX: b, minY: H, maxY: H + 0.1, minZ: c, maxZ: d }); }
  for (const x of [1.3, 2.47, 3.63, 5.4, 5.97, 7.13, 8.3]) k.box(x, H - 0.022, mid, 0.05, 0.022, D - 0.3, WORN, 'grunge');
  // the frame of the vent, and rust that ran out of it
  for (const z of [vz0, vz1]) k.box((vx0 + vx1) / 2, H - 0.045, z, vx1 - vx0 + 0.12, 0.09, 0.06, STEEL, 'grunge');
  for (const x of [vx0, vx1]) k.box(x, H - 0.045, mid, 0.06, 0.09, vz1 - vz0, STEEL, 'grunge');
  for (const [x, z, w, d] of [[3.6, 1.5, 0.3, 0.12], [5.36, 2.1, 0.26, 0.1], [4.3, 2.56, 0.16, 0.24]]) k.box(x, H - 0.004, z, w, 0.004, d, 0x6d5434, 'grunge');
  // Notices over the windows.
  const ad = (x: number, s: number, ground: number, bands: [number, number, number, number, number][], w = 0.62) => k.picture(s < 0 ? '+z' : '-z', x, 2.225, s < 0 ? 0.1 : D - 0.1, w, 0.17, 0x4a4438, ground, bands, 0, 0.012);
  ad(1.2, -1, 0xc4b797, [[0.05, 0.3, 0.2, 0.8, 0x9a3a28], [0.36, 0.92, 0.55, 0.75, 0x35363a], [0.36, 0.8, 0.25, 0.4, 0x6a665c]]); ad(2.1, -1, 0x3f6b68, [[0.08, 0.6, 0.5, 0.8, 0xd8ccb0], [0.68, 0.94, 0.15, 0.85, 0xa8843c]]); ad(6.6, -1, 0xd8ccb0, [[0.04, 0.96, 0.42, 0.52, 0x2f5146], [0.1, 0.13, 0.3, 0.65, 0x9a3a28], [0.36, 0.39, 0.3, 0.65, 0x9a3a28], [0.6, 0.63, 0.3, 0.65, 0x9a3a28], [0.86, 0.89, 0.3, 0.65, 0x9a3a28]], 1.1);
  ad(1.6, 1, 0xa8843c, [[0.1, 0.9, 0.55, 0.8, 0x26272a], [0.1, 0.6, 0.2, 0.4, 0x26272a]]); ad(4.2, 1, 0xc4b797, [[0.06, 0.24, 0.15, 0.85, 0x33485e], [0.3, 0.9, 0.5, 0.75, 0x33485e]], 0.7); ad(6.5, 1, 0x8a2f24, [[0.1, 0.9, 0.35, 0.65, 0xd8ccb0]]);
}

/** One double seat: steel legs, a cushion and a back, faded and mended. It faces +z about (x, z), or -z with `s` -1. */
function bench(k: Kit, x: number, z: number, s: number, seed: number) {
  const at = (v: number) => z + s * v;
  for (const u of [-0.34, 0.34]) { k.box(x + u, 0, at(-0.05), 0.045, 0.32, 0.045, STEEL); k.box(x + u, 0, at(0.02), 0.05, 0.03, 0.5, STEEL); k.box(x + u, 0.3, at(-0.03), 0.045, 0.03, 0.56, STEEL); }
  k.soft(x, 0.32, at(0.01), 0.9, 0.12, 0.56, seed % 2 ? VINYL : VINYL2, 'fabric', 0.04);
  k.soft(x, 0.45, at(-0.31), 0.9, 0.58, 0.11, seed % 2 ? VINYL : VINYL2, 'fabric', 0.04, { rx: s * -0.09 });
  k.box(x, 0.36, at(0.29), 0.86, 0.05, 0.012, 0x1d3338); k.box(x, 1.02, at(-0.35), 0.8, 0.035, 0.05, BRIGHT); for (const u of [-0.4, 0.4]) k.box(x + u, 0.44, at(-0.36), 0.035, 0.6, 0.035, BRIGHT);
  // a split mended with tape, and the foam showing where it was not
  if (seed % 3 === 0) { k.box(x + 0.2, 0.441, at(0.06), 0.24, 0.006, 0.05, 0x8a8f88, 'flat', { ry: 0.5 }); k.box(x + 0.22, 0.443, at(0.05), 0.2, 0.006, 0.045, 0x9aa09a, 'flat', { ry: -0.4 }); }
  if (seed % 3 === 1) { k.box(x - 0.24, 0.436, at(0.12), 0.15, 0.01, 0.06, 0xb09a5c, 'grunge', { ry: 0.7 }); k.box(x + 0.1, 0.7, at(-0.245), 0.02, 0.24, 0.012, 0x15282c, 'flat', { rz: 0.3 }); }
}

function furniture(L: Level) {
  const k = L.kit, D = CABIN.d;
  const seats: [number, number][] = [[1.1, 1], [2.3, 1], [6.5, 1], [1.1, -1], [2.3, -1], [6.5, -1]];
  seats.forEach(([x, s], i) => { bench(k, x, s > 0 ? 0.45 : D - 0.45, s, i); if (s > 0) L.solid(x - 0.45, x + 0.45, 1.08, 0.1, 0.8); else L.solid(x - 0.45, x + 0.45, 1.08, D - 0.8, D - 0.1); L.shade.under(x, s > 0 ? 0.45 : D - 0.45, 0.9, 0.62, 0.22, 0.42); });
  // What people brought, pushed under the seats and into the corners.
  k.soft(0.98, 0, 0.42, 0.42, 0.24, 0.26, 0x5d4a35, 'fabric', 0.06); k.box(0.98, 0.22, 0.42, 0.18, 0.05, 0.03, 0x33281c);
  k.soft(2.35, 0, 3.2, 0.34, 0.26, 0.24, 0x6b3a34, 'fabric', 0.06); k.box(1.05, 0, 3.22, 0.4, 0.22, 0.24, 0x8a7350, 'grunge'); k.box(1.05, 0.221, 3.22, 0.06, 0.004, 0.24, 0xa89468);
  k.soft(6.35, 0, 0.36, 0.3, 0.27, 0.22, 0x3c4a62, 'fabric', 0.06); k.box(6.62, 0, 0.3, 0.09, 0.2, 0.09, 0x6f8f9a); k.box(6.62, 0.2, 0.3, 0.045, 0.03, 0.045, 0x2b5a8a);
  // Nena's box of parts, strapped into the space in front of the rear wheel arch on the door side.
  k.box(3.14, 0, 3.24, 0.52, 0.3, 0.42, 0x5c6b3a, 'grunge'); k.box(3.14, 0.3, 3.24, 0.55, 0.035, 0.45, 0x4d5a31, 'grunge'); k.box(3.14, 0.12, 3.02, 0.12, 0.05, 0.02, STEEL); for (const u of [-0.16, 0.16]) k.box(3.14 + u, 0, 3.24, 0.03, 0.345, 0.465, 0x2b2a26); L.solid(2.88, 3.4, 0.34, 3.0, 3.5);
  // Two water cans on the arch behind the middle window, a crate of tins on the other.
  for (const x of [3.86, 4.16]) { k.box(x, 0.34, 0.33, 0.22, 0.28, 0.16, 0x7d8f98, 'grunge'); k.box(x - 0.05, 0.62, 0.33, 0.05, 0.04, 0.05, 0x2b5a8a); k.box(x + 0.04, 0.62, 0.33, 0.1, 0.03, 0.03, 0x5c6b72); }
  k.box(3.98, 0.34, D - 0.33, 0.5, 0.16, 0.28, 0x7a5a38, 'planks'); for (let i = 0; i < 6; i++) cyl(k, 3.8 + (i % 3) * 0.17, 0.36, D - 0.4 + Math.floor(i / 3) * 0.13, 0.05, 0.05, 0.18, [0x8f3a2a, 0xa8843c, 0x4d6a58][i % 3], 'flat', 8);
  // Paper and dirt on the floor, all of it flat.
  k.box(2.95, 0.02, 2.2, 0.3, 0.004, 0.22, 0xa39c86, 'flat', { ry: 0.6 }); k.box(5.7, 0.02, 1.25, 0.24, 0.004, 0.17, 0x938c78, 'flat', { ry: -0.35 }); k.box(6.9, 0.02, 2.45, 0.09, 0.004, 0.05, 0xc4b797, 'flat', { ry: 1 }); k.box(1.7, 0.02, 1.6, 0.09, 0.004, 0.05, 0xc4b797, 'flat', { ry: 0.2 });
  for (const [x, z, w, r] of [[1.55, 1.12, 0.14, 0.3], [1.72, 1.3, 0.09, 0.9], [1.96, 1.36, 0.06, 0.1]]) k.box(x, 0.02, z, w, 0.004, w * 0.7, 0x3d0f0a, 'grunge', { ry: r });   // from Mr. Okafor's arm
}

/** The driver's end: seat, wheel, dashboard, the folding door and its step. */
function cab(L: Level, parts: RideParts) {
  const { w: W, d: D } = CABIN, k = L.kit;
  // Her seat, square to the wheel.
  k.rings(8.72, 0, 0.45, [[0, 0.42, 0.4], [0.2, 0.3, 0.3], [0.32, 0.4, 0.4]], DARK, 'grunge', 0.2); k.soft(8.76, 0.32, 0.45, 0.56, 0.12, 0.58, 0x4a3a30, 'fabric', 0.04); k.soft(8.44, 0.44, 0.45, 0.12, 0.66, 0.56, 0x4a3a30, 'fabric', 0.04, { rz: 0.08 }); for (let i = 0; i < 6; i++) for (const z of [0.3, 0.45, 0.6]) k.box(8.5, 0.52 + i * 0.09, z, 0.014, 0.05, 0.09, 0x8a6a3c);   // wooden beads
  L.solid(8.35, 9.25, 1.08, 0.1, 0.8); L.shade.under(8.75, 0.45, 0.6, 0.6, 0.25, 0.4);
  // Dashboard across the whole front, with a cowl over the dials.
  k.box(W - 0.24, 0.5, D / 2 - 0.35, 0.3, 0.38, 2.7, 0x2a2e30, 'grunge'); k.box(W - 0.27, 0.86, D / 2 - 0.35, 0.36, 0.05, 2.74, 0x35393b, 'grunge'); k.box(W - 0.36, 0.86, 0.45, 0.2, 0.12, 0.62, 0x1f2224, 'grunge', { rz: 0.3 }); L.solid(W - 0.46, W, 0.95, 0.1, 2.85);
  for (const [z, r] of [[0.32, 0.06], [0.47, 0.06], [0.6, 0.04]]) { cyl(k, W - 0.462, 0.93, z, r, r, 0.012, 0xb8b096, 'flat', 12, 1, 1, { rz: Math.PI / 2 - 0.3 }); k.box(W - 0.47, 0.925, z, 0.006, r * 0.9, 0.01, 0xa02a1c, 'flat', { rx: 0.7 }); }
  k.box(W - 0.4, 0.78, 0.86, 0.02, 0.028, 0.028, light(0x40ff80, 0.55), 'glow'); k.box(W - 0.4, 0.78, 0.95, 0.02, 0.028, 0.028, light(0xffa030, 0.7), 'glow'); k.box(W - 0.4, 0.78, 1.04, 0.02, 0.028, 0.028, 0x5a1a14);
  for (let i = 0; i < 5; i++) k.box(W - 0.4, 0.68, 0.8 + i * 0.09, 0.03, 0.05, 0.03, i % 2 ? 0x8b9092 : 0x3a3f42);
  // a flask, a cloth, a folded map and something that nods
  cyl(k, W - 0.26, 0.91, 1.3, 0.045, 0.045, 0.2, 0x8a2f24, 'grunge', 8); cyl(k, W - 0.26, 1.11, 1.3, 0.05, 0.04, 0.06, 0xb9b2a0, 'flat', 8); k.drape(W - 0.27, 0.905, 1.75, 0.24, 0.02, 0.3, 0x93857a, 'fabric', 0.02); k.box(W - 0.25, 0.91, 2.3, 0.22, 0.014, 0.34, 0xc4b797, 'flat', { ry: 0.2 }); k.box(W - 0.25, 0.924, 2.3, 0.2, 0.012, 0.3, 0x9aa88a, 'flat', { ry: 0.26 });
  // windscreen: a bar down the middle, wipers, the sun blind and a mirror for looking back down the bus
  k.box(W - 0.02, 0.92, D / 2, 0.08, 1.18, 0.06, CREAM, 'grunge'); for (const z of [1.1, 2.6]) k.box(W + 0.07, 0.93, z, 0.02, 0.02, 0.9, DARK, 'flat', { rx: 0.35 });
  k.box(W - 0.14, 1.94, 0.95, 0.02, 0.18, 1.3, 0x3b4a3a, 'grunge', { rz: 0.15 }); k.box(W - 0.2, 1.98, 1.95, 0.03, 0.15, 0.42, DARK); k.box(W - 0.218, 1.99, 1.95, 0.008, 0.12, 0.38, 0x66757c);
  // The wall beside her: a coat, the extinguisher, the fuse box.
  k.drape(7.72, 0.98, 0.15, 0.36, 0.72, 0.09, 0x2b3350, 'fabric', 0.02); k.box(7.72, 1.72, 0.13, 0.06, 0.04, 0.08, BRIGHT); cyl(k, 7.46, 0.3, 0.2, 0.07, 0.07, 0.38, 0x9a2a1e, 'grunge', 9); cyl(k, 7.46, 0.68, 0.2, 0.03, 0.03, 0.06, DARK, 'flat', 6); k.box(7.46, 0.44, 0.17, 0.17, 0.03, 0.12, STEEL);
  k.box(9.5, 1.3, 0.2, 0.14, 0.4, 0.14, 0x4b5254, 'grunge');
  // The half wall behind the driver, with a rail on it.
  k.box(8.18, 0, 0.44, 0.05, 0.9, 0.66, GREEN, 'grunge'); k.box(8.18, 0.9, 0.44, 0.07, 0.04, 0.7, BRIGHT); cyl(k, 8.18, 0, 0.8, 0.022, 0.022, 2.35, BRIGHT, 'flat', 7); L.solid(8.15, 8.21, 1.0, 0.1, 0.82);
  // Gear stick and hand brake, on her right.
  cyl(k, 9.02, 0, 0.92, 0.018, 0.014, 0.62, BRIGHT, 'flat', 6, 1, 1, { rz: 0.12 }); k.soft(8.95, 0.6, 0.92, 0.06, 0.07, 0.06, 0x1a1b1d, 'flat', 0.02); k.box(8.98, 0, 0.92, 0.2, 0.03, 0.14, 0x1c1e20);
  // The ticket machine on its post, long dead.
  k.box(7.62, 0, 2.86, 0.05, 0.9, 0.05, BRIGHT); k.box(7.62, 0.86, 2.86, 0.18, 0.3, 0.16, 0x4a5a62, 'grunge'); k.box(7.525, 0.98, 2.86, 0.012, 0.09, 0.1, 0x1b2224); L.solid(7.54, 7.72, 1.16, 2.78, 2.96);
  // The folding door, shut, and the step down to it. Two leaves with a rubber edge between them.
  k.box(8.3, 0.0, D - 0.3, 1.6, 0.02, 0.05, 0xb0862a, 'grunge'); k.box(8.3, 0.0, D - 0.16, 1.6, 0.008, 0.26, 0x16181a);
  L.solid(7.5, 9.1, 2.35, D - 0.1, D + 0.1);
  for (const s of [-1, 1]) {
    const x = 8.3 + s * 0.39;
    k.box(x, -0.1, D, 0.72, 0.5, 0.05, STEEL, 'grunge'); k.box(x, 2.0, D, 0.72, 0.1, 0.05, STEEL, 'grunge'); for (const u of [-0.32, 0.32]) k.box(x + u, 0.4, D, 0.08, 1.6, 0.05, STEEL, 'grunge'); k.box(x, 1.12, D, 0.6, 0.05, 0.045, STEEL, 'grunge');
    k.box(x - s * 0.33, 0.7, D - 0.05, 0.03, 0.75, 0.03, BRIGHT);
  }
  k.box(8.3, -0.1, D, 0.07, 2.2, 0.07, RUBBER); for (const u of [7.52, 9.08]) k.box(u, 0, D - 0.05, 0.05, 2.1, 0.1, CREAM, 'grunge');
  k.box(8.3, 2.12, D - 0.14, 0.7, 0.14, 0.08, 0x3b4042, 'grunge');
  // Two bolts Nena has pushed through it, so it stays shut.
  for (const y of [0.62, 1.5]) k.box(8.3, y, D - 0.07, 0.66, 0.05, 0.03, 0x7a3b22, 'grunge');
  parts.wheel = moving(L, 9.17, 0.98, 0.45, (q, g) => {
    q.add(new THREE.TorusGeometry(0.21, 0.018, 6, 20), 0, 0, 0, 0x1b1d20); for (const a of [0.5, 2.6, 4.7]) q.add(boxGeo(0.2, 0.024, 0.02), Math.cos(a) * 0.1, Math.sin(a) * 0.1, 0, 0x2a2d30, 'flat', { rz: a }); q.add(new THREE.CylinderGeometry(0.045, 0.05, 0.05, 8).rotateX(Math.PI / 2), 0, 0, 0.01, 0x3a3e42);
    g.rotation.order = 'YXZ'; g.rotation.set(-0.55, -Math.PI / 2, 0);
  });
  k.add(new THREE.CylinderGeometry(0.03, 0.03, 0.5, 7), 9.32, 0.78, 0.45, 0x24282a, 'flat', { rz: 0.9 });
}

/** Two rails under the ceiling with straps on them, and poles to hold. */
function rails(L: Level, parts: RideParts) {
  const { d: D, h: H } = CABIN, k = L.kit, y = 2.06, pipe = (q: Kit, x: number, px: number, len: number, z = 0) => q.add(new THREE.CylinderGeometry(0.02, 0.02, len, 8).rotateZ(Math.PI / 2), x, px, z, BRIGHT);
  const hang = (q: Kit, x: number, yy: number, z: number) => { q.box(x, yy - 0.18, z, 0.03, 0.2, 0.008, 0x3a332a); q.box(x, yy - 0.2, z, 0.045, 0.03, 0.03, 0x74766e); for (const s of [-1, 1]) q.box(x + s * 0.045, yy - 0.31, z, 0.018, 0.13, 0.02, 0x8b8c80, 'flat', { rz: s * -0.35 }); q.box(x, yy - 0.325, z, 0.15, 0.022, 0.022, 0x8b8c80); };
  // Door side: this one holds.
  pipe(k, 4.75, y, 8.9, D - 1.05); for (const x of [0.4, 3.1, 5.9, 9.1]) { k.box(x, y, D - 1.05, 0.035, H - y, 0.035, BRIGHT); k.box(x, H - 0.02, D - 1.05, 0.1, 0.02, 0.1, STEEL); }
  parts.straps = [moving(L, 0, y, D - 1.05, (q) => { for (const x of [0.9, 1.7, 2.6, 3.7, 4.9, 6.4, 7.2]) hang(q, x, 0, 0); })];
  const half = (end: number, s: number, at: number[]) => {
    const g = moving(L, end, y, 1.05, (q) => { const len = 4.05; pipe(q, s * len / 2, 0, len); for (const u of [0.06, len - 0.08]) { q.box(s * u, 0, 0, 0.035, H - y - 0.005, 0.035, BRIGHT); q.box(s * u, H - y - 0.03, 0, 0.1, 0.02, 0.1, STEEL); } });
    const world = L.group; L.group = g; parts.straps.push(moving(L, 0, 0, 0, (q) => { for (const u of at) hang(q, s * u, 0, 0); })); L.group = world;
    return g;
  };
  parts.rails = { rear: half(0.4, 1, [0.6, 1.4, 2.3, 3.3]), front: half(8.7, -1, [0.9, 1.9, 2.8, 3.6]) };
  // Poles from the seat ends to the ceiling.
  for (const [x, z] of [[2.82, 0.76], [2.82, D - 0.76], [5.98, 0.76], [5.98, D - 0.76]]) { cyl(k, x, 0, z, 0.02, 0.02, H, BRIGHT, 'flat', 8); cyl(k, x, 0, z, 0.05, 0.05, 0.02, STEEL, 'flat', 8); k.box(x, 1.1, z, 0.045, 0.2, 0.045, 0xb0862a, 'grunge'); L.solid(x - 0.03, x + 0.03, 2.3, z - 0.03, z + 0.03); }
}

/** The vent, the bell and its wire, and everything that shows what is walking about up there. */
function overhead(L: Level, parts: RideParts) {
  const { d: D, h: H } = CABIN, k = L.kit, [x0, x1, z0, z1] = VENT, w = x1 - x0, d = z1 - z0;
  // The lid is hinged on its rear edge and opens upwards.
  parts.lid = moving(L, x0 + 0.03, H + 0.02, D / 2, (q) => {
    q.box(w / 2 - 0.03, 0, 0, w - 0.08, 0.04, d - 0.08, 0x8c856c, 'grunge'); for (const u of [0.32, 0.66, 1.0]) q.box(u, -0.012, 0, 0.05, 0.014, d - 0.2, WORN, 'grunge'); q.box(w / 2, -0.03, d / 2 - 0.1, 0.5, 0.03, 0.05, STEEL); q.box(w / 2, -0.03, -d / 2 + 0.1, 0.5, 0.03, 0.05, STEEL);
  });
  const world = L.group; L.group = parts.lid;
  parts.handle = moving(L, w - 0.28, -0.035, 0, (q) => { q.box(0, -0.03, 0, 0.07, 0.03, 0.07, STEEL); q.box(0, -0.055, 0, 0.045, 0.03, 0.34, 0x9a2a1e, 'grunge'); });
  L.group = world;
  // The bell sits over the back window. Its wire runs along the ceiling and ends, cut, over the aisle.
  k.box(0.115, 2.16, D / 2, 0.03, 0.15, 0.2, STEEL, 'grunge');
  parts.bell = moving(L, 0.16, 2.2, D / 2, (q) => { q.add(new THREE.SphereGeometry(0.075, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), 0, 0, 0, 0xa88a4a, 'flat', { rz: -Math.PI / 2 }); q.box(0.075, -0.014, 0, 0.02, 0.028, 0.028, 0x6d5a30); });
  k.box(0.6, H - 0.03, D / 2, 0.9, 0.008, 0.008, 0x8a2f24); k.box(1.05, H - 0.034, D / 2, 0.03, 0.02, 0.03, STEEL);
  parts.wire = moving(L, 1.06, H - 0.03, D / 2, (q) => { let y = 0, x = 0; for (let i = 0; i < 6; i++) { const a = [0.5, 0.15, -0.1, 0.12, 0.3, 0.55][i]; q.box(x + Math.sin(a) * 0.03, y - 0.062, 0, 0.009, 0.066, 0.009, 0x8a2f24, 'flat', { rz: a }); y -= 0.06; x += Math.sin(a) * 0.06; } for (const s of [-1, 0, 1]) q.box(x + s * 0.008, y - 0.035, s * 0.006, 0.003, 0.035, 0.003, 0xd09050, 'flat', { rz: s * 0.4 }); });
  // The cord you pull to be let off: along the driver's side, and frayed through beside the middle window.
  for (const [a, b] of [[0.7, 5.62], [6.2, 7.6]]) k.add(new THREE.CylinderGeometry(0.008, 0.008, b - a, 5).rotateZ(Math.PI / 2), (a + b) / 2, 2.085, 0.15, 0xb09a5c); for (const x of [0.7, 2.9, 5.62, 6.2, 7.6]) k.box(x, 2.07, 0.13, 0.03, 0.035, 0.06, STEEL);
  parts.cord = moving(L, 5.67, 2.08, 0.15, (q) => { q.box(0, -0.42, 0, 0.014, 0.42, 0.014, 0xb09a5c); for (const s of [-1, 0, 1]) q.box(s * 0.012, -0.48, 0, 0.006, 0.08, 0.006, 0xb09a5c, 'flat', { rz: s * -0.25 }); });
  k.picture('+z', 5.675, 1.32, 0.1, 0.2, 0.26, 0x3a3f42, 0xd8ccb0, [[0.1, 0.9, 0.72, 0.84, 0x26272a], [0.1, 0.8, 0.54, 0.64, 0x26272a], [0.1, 0.9, 0.36, 0.46, 0x26272a], [0.1, 0.5, 0.18, 0.28, 0x26272a]], 0.03, 0.012);
  // A dent is a shallow cone pushed down out of the ceiling. There are eight, used over and over.
  const lining = mat(0x6b6450, 'grunge'), cone = new THREE.ConeGeometry(0.34, 0.15, 9, 2).rotateX(Math.PI); cone.translate(0, -0.075, 0); cone.rotateY(0.3);
  parts.dents = Array.from({ length: 8 }, () => { const m = new THREE.Mesh(cone, lining); m.position.set(0, H + 0.003, 0); m.visible = false; m.receiveShadow = true; L.group.add(m); return m; });
  parts.scratch = new THREE.Mesh(boxGeo(1, 0.004, 0.014), glowMat(0x1d1b16)); parts.scratch.visible = false; parts.scratch.position.y = H - 0.004; L.group.add(parts.scratch);
}

/** Dirt and rubber round the glass, and the panes that break. */
function windows(L: Level, parts: RideParts) {
  const { w: W, d: D, sill, head } = CABIN, k = L.kit, h = head - sill;
  const dirt = (q: Kit, axis: 'x' | 'z', c: number, w: number, at: number, seed: number) => {
    // Runs of old rain, and hands: from outside, all of them.
    const bar = (u: number, y: number, bw: number, bh: number, col: number, turn = 0) => axis === 'x' ? q.box(c + u, y, at, bw, bh, 0.006, col, 'flat', { rz: turn }) : q.box(at, y, c + u, 0.006, bh, bw, col, 'flat', { rx: turn });
    for (let i = 0; i < w * 5; i++) { const r = Math.sin((i + 1) * 12.9898 + seed * 7.1) * 43758.5453, a = r - Math.floor(r), s = Math.sin(i * 78.2 + seed) * 9431.7, b = s - Math.floor(s); bar((a - 0.5) * (w - 0.1), sill + b * h * 0.55, 0.008, 0.12 + a * 0.45, 0x2b3336); }
    if (seed % 2) { const u = -w * 0.22, y = 1.36; for (let i = 0; i < 4; i++) bar(u + i * 0.03, y + (i === 1 || i === 2 ? 0.02 : 0), 0.018, 0.09, 0x4a2018, (i - 1.5) * -0.12); bar(u + 0.045, y - 0.05, 0.09, 0.06, 0x4a2018); bar(u + 0.04, y - 0.34, 0.07, 0.3, 0x33170f, 0.05); }
  };
  const frame = (axis: 'x' | 'z', c: number, w: number, at: number, into: number, bar = true) => {
    const put = (u: number, y: number, bw: number, bh: number, t = 0.05, col = RUBBER) => axis === 'x' ? k.box(c + u, y, at + into * 0.07, bw, bh, t, col, 'flat') : k.box(at + into * 0.07, y, c + u, t, bh, bw, col, 'flat');
    for (const s of [-1, 1]) put(s * (w / 2 - 0.018), sill, 0.036, h); put(0, sill, w, 0.03); put(0, head - 0.03, w, 0.03);
    if (bar) { put(0, 1.79, w, 0.025, 0.05, STEEL); put(0.05, 1.79, 0.03, 0.31, 0.05, STEEL); }
  };
  for (const [z, into, list] of [[0, 1, [[1.7, 2.1], [6.55, 1.5], [8.7, 1.2]]], [D, -1, [[1.7, 2.1], [6.55, 1.5]]]] as const) {
    list.forEach(([x, w], i) => { frame('x', x, w, z, into); dirt(k, 'x', x, w, z, i * 3 + (into > 0 ? 1 : 2)); }); frame('x', 4.5, 2.1, z, into, false);
  }
  frame('z', D / 2, 2.6, 0, 1, false); frame('z', D / 2, 3, W, -1, false); dirt(k, 'z', D / 2, 2.6, 0, 6);
  // A pane that is going to break: whole, cracked from one point, and then teeth in the frame.
  const pane = (axis: 'x' | 'z', c: number, w: number, at: number, seed: number): Pane => {
    const lines = (q: Kit, g: THREE.Group) => {
      g.visible = false;
      for (let i = 0; i < 13; i++) { const a = i * 0.483 + Math.sin(i * 5 + seed) * 0.2, len = 0.25 + 0.42 * Math.abs(Math.sin(i * 2.7 + seed)), m = len / 2 + 0.03; const y = 1.5 + Math.sin(a) * m * 0.75, u = Math.cos(a) * m; if (axis === 'x') q.box(u, y - 0.008, 0, len, 0.01, 0.006, 0x2a3438, 'flat', { rz: Math.atan2(Math.sin(a) * 0.75, Math.cos(a)) }); else q.box(0, y - 0.008, u, 0.006, 0.02, len, 0x1c2529, 'flat', { rx: -Math.atan2(Math.sin(a) * 0.75, Math.cos(a)) }); }
      for (const r of [0.13, 0.27]) for (let i = 0; i < 9; i++) { const a = i * 0.698 + r * 9, u = Math.cos(a) * r, y = 1.5 + Math.sin(a) * r * 0.75; if (axis === 'x') q.box(u, y, 0, r * 0.7, 0.012, 0.006, 0x242d31, 'flat', { rz: a + 1.57 }); else q.box(0, y, u, 0.006, 0.012, r * 0.7, 0x242d31, 'flat', { rx: -a - 1.57 }); }
    };
    const teeth = (q: Kit, g: THREE.Group) => {
      g.visible = false; const n = Math.round(w / 0.17), tri = (u: number, y: number, s: number, tall: number, lean: number) => { const t = new THREE.CylinderGeometry(0.0, 0.075, tall, 3).scale(1, 1, 0.12).translate(0, tall / 2, 0); if (axis === 'z') t.rotateY(Math.PI / 2); q.add(t, axis === 'x' ? u : 0, y, axis === 'x' ? 0 : u, 0x35444a, 'flat', axis === 'x' ? { rz: s > 0 ? lean : Math.PI + lean } : { rx: s > 0 ? lean : Math.PI + lean }); };
      for (let i = 0; i < n; i++) { const u = -w / 2 + 0.09 + i * 0.17, r = Math.abs(Math.sin(i * 3.3 + seed)); tri(u, sill + 0.02, 1, 0.08 + 0.2 * r, (r - 0.5) * 0.5); if (i % 2 || Math.abs(u) > w * 0.3) tri(u, head - 0.02, -1, 0.07 + 0.16 * Math.abs(Math.sin(i * 5.1 + seed)), (0.5 - r) * 0.5); }
    };
    const g = [lines, teeth].map((f) => axis === 'x' ? moving(L, c, 0, at, f) : moving(L, at, 0, c, f));
    return { crack: g[0], teeth: g[1], broken: false };
  };
  parts.panes = [pane('x', 4.5, 2.1, 0, 1), pane('x', 4.5, 2.1, D, 2), pane('z', D / 2, 2.6, 0, 3)];
  // Wet white cloth left behind on each sill.
  parts.cuffs = [[4.38, 0.06, 0.2], [4.72, D - 0.06, -0.3]].map(([x, z, a]) => { const s = z < 1 ? 1 : -1, g = moving(L, x, sill, z, (q) => { q.box(0, 0, 0, 0.13, 0.014, 0.2, 0xb8b4a4, 'fabric', { ry: a }); q.box(0.01, -0.2, s * 0.085, 0.1, 0.21, 0.014, 0xc4c0b0, 'fabric', { rz: 0.1 }); q.box(0.05, -0.28, s * 0.088, 0.035, 0.12, 0.012, 0xa8a494, 'fabric', { rz: -0.15 }); q.box(-0.02, -0.12, s * 0.094, 0.06, 0.1, 0.006, 0x5a1510, 'grunge'); q.box(0.02, 0.015, 0, 0.07, 0.004, 0.09, 0x5a1510, 'grunge', { ry: a }); }); g.visible = false; return g; });
  // The loop, once it has come off.
  parts.loop = moving(L, 4.5, 0, 1.8, (q) => { for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; q.box(Math.cos(a) * 0.09, 0, Math.sin(a) * 0.09, 0.028, 0.026, 0.078, 0xe0ac18, 'flat', { ry: -a }); } q.box(0.15, 0, 0.02, 0.1, 0.014, 0.034, 0x3a332a, 'flat', { ry: 0.2 }); }); parts.loop.visible = false;
}

// ---- outside ------------------------------------------------------------------------------
/** Where the street is, `gone` metres into the ride, and how bright each lamp cover is for it. */
export function slide(parts: RideParts, gone: number, still: boolean) {
  const all = PIECE * PIECES, tint = new THREE.Color(), base = 0x2b2a25;
  parts.street.children.forEach((g, i) => { g.position.x = ((i * PIECE - gone) % all + all) % all - PIECE * 2; });
  for (let i = 0; i < 16; i++) {
    const x = 0.72 + (i % 8) * 1.165; let glow = 0;
    if (still) glow = 0.12;
    else parts.street.children.forEach((g, n) => { for (const [lx, side] of LAMPS[n]) { const far = g.position.x + lx - x; glow += Math.exp(-far * far / 9) * ((side > 0) === (i >= 8) ? 0.55 : 1); } });
    parts.covers.setColorAt(i, tint.setHex(base).lerp(SODIUM, Math.min(1, glow)));
  }
  parts.covers.instanceColor!.needsUpdate = true;
}
const SODIUM = new THREE.Color(0xc77a2a);
/** The lit street lamp nearest to the middle of the bus: how far along, and which side it is on. */
export function lampBy(parts: RideParts): { x: number; side: number } {
  let x = 99, side = -1;
  parts.street.children.forEach((g, n) => { for (const [lx, s] of LAMPS[n]) if (Math.abs(g.position.x + lx - 4.8) < Math.abs(x - 4.8)) { x = g.position.x + lx; side = s; } });
  return { x, side };
}
/** Where the burning car is in its piece of street. */
export const BLAZE = { piece: 2, x: 7, z: -4.6 };
export const streetAt = (parts: RideParts, piece: number, x: number) => parts.street.children[piece].position.x + x;

/** Somebody standing out there, arms hanging, watching the bus come. No two are quite the same. */
function figure(k: Kit, x: number, z: number, ry: number, seed: number) {
  const c = Math.cos(ry), s = Math.sin(ry), coat = [0x3c3a38, 0x4a3630, 0x35404a, 0x55503f][seed % 4], skin = 0x7f8a74, t = (u: number, v: number): [number, number] => [x + u * c + v * s, z - u * s + v * c], put = (u: number, y: number, v: number, w: number, h: number, d: number, col: number, rz = 0, rx = 0) => { const [px, pz] = t(u, v); k.box(px, y, pz, w, h, d, col, 'grunge', { ry, rz, rx }); };
  const lean = (seed % 3 - 1) * 0.09;
  for (const q of [-1, 1]) { put(q * 0.1, 0, 0, 0.15, 0.84, 0.17, 0x26282b, q * 0.03); put(q * 0.27, 0.62, 0.02, 0.1, 0.78, 0.12, coat, q * 0.07 + lean); put(q * 0.3, 0.5, 0.04, 0.07, 0.16, 0.06, skin); }
  put(0, 0.8, 0, 0.42, 0.66, 0.25, coat, lean); put(-lean * 0.7, 1.42, 0.03, 0.12, 0.12, 0.12, skin); put(-lean * 1.1, 1.5, 0.04, 0.19, 0.26, 0.21, skin, lean * 3); put(-lean * 1.1, 1.66, 0.0, 0.21, 0.12, 0.23, 0x1c1714, lean * 3);
  if (seed % 2) put(0.04, 0.96, 0.13, 0.2, 0.3, 0.02, 0x4a1510);
}

function street(L: Level): THREE.Group {
  const all = new THREE.Group(), world = L.group; world.add(all); L.group = all; all.position.y = STREET_Y;
  for (let n = 0; n < PIECES; n++) moving(L, n * PIECE, 0, 0, (k) => piece(k, n));
  L.group = world;
  return all;
}
/** 24 m of road with both its sides. The bus keeps to the middle, with z 1.8 as its line. */
function piece(k: Kit, n: number) {
  const M = PIECE / 2, l = PIECE + 0.04, near = -7.4, far = 11;
  k.box(M, -0.1, 1.8, l, 0.1, 15, 0x33373b, 'grunge'); for (const z of [near + 1.4, far - 1.4]) { k.box(M, 0, z, l, 0.14, 3.2, 0x5d5f5a, 'grunge'); k.box(M, 0, z + (z < 0 ? 1.68 : -1.68), l, 0.15, 0.2, 0x7b7b72, 'grunge'); }
  for (let i = 0; i < 6; i++) k.box(2 + i * 4, 0.001, 5.4, 1.8, 0.008, 0.13, 0x8a8878, 'flat'); k.box(M, 0.001, -2.1, l, 0.008, 0.1, 0x7a6a30, 'flat');
  // Houses, shop fronts with their shutters down, and hardly a light.
  const kinds: Kind[] = ['old', 'flats', 'block', 'deco', 'old'], gap = n === 3 ? -1 : n === 1 ? 1 : 0;
  for (const s of [-1, 1]) {
    const face = s < 0 ? near : far, cuts = [[0, 11.2], [11.6, 24]];
    cuts.forEach(([a, b], i) => {
      if (gap === s && i === 1) { // A side street, and something burning at the end of it.
        k.box(18, -0.1, face + s * 14, 12, 0.1, 28, 0x33373b, 'grunge'); k.box(18, 0, face + s * 27, 12, 9, 0.4, 0x211a18, 'grunge'); k.box(17.4, 0, face + s * 26.7, 7, 5.4, 0.1, light(0x8a2c0c, 0.8), 'glow'); k.box(17, 0, face + s * 26.5, 4.2, 2.6, 0.1, light(0xff7a20, 0.9), 'glow'); k.box(16.2, 0, face + s * 26.3, 1.6, 1.1, 0.1, light(0xffc050, 1.1), 'glow'); return;
      }
      const seed = n * 4 + i * 2 + (s > 0 ? 9 : 1), h = 10 + (seed * 37 % 9), z0 = s < 0 ? face - 7 : face, z1 = s < 0 ? face : face + 7;
      building(k, { x0: a, x1: b, z0, z1, h, kind: kinds[(n + i + (s > 0 ? 2 : 0)) % 5], seed, near: false, color: [0x6b6258, 0x5c6266, 0x70584a, 0x666a5c, 0x5a5560][seed % 5] });
      const front = face - s * 0.06;
      for (let u = a + 1.7, j = 0; u < b - 1.4; u += 3.1, j++) {
        const kind = (seed * 3 + j) % 4;
        if (kind === 0) { k.box(u, 0.14, front, 2.3, 2.7, 0.12, 0x4b5052, 'grunge'); for (let y = 0; y < 8; y++) k.box(u, 0.3 + y * 0.32, front - s * 0.07, 2.3, 0.05, 0.03, 0x363b3d); }                      // shutter
        else if (kind === 1) { k.box(u, 0.7, front, 2.3, 1.9, 0.1, 0x101619); for (const r of [-0.35, 0.3]) k.box(u + r, 0.8, front - s * 0.07, 2.4, 0.22, 0.04, 0x7a6244, 'planks', { rz: r * 0.5 }); k.box(u, 1.6, front - s * 0.07, 2.4, 0.2, 0.04, 0x6d573c, 'planks', { rz: -0.06 }); }   // boards
        else if (kind === 2) { k.box(u, 0.14, front, 1.2, 2.2, 0.14, 0x3a2a22, 'planks'); k.box(u, 0.14, front - s * 0.4, 1.5, 0.14, 0.7, 0x6b6a62, 'grunge'); }
        else { k.box(u, 0.6, front, 2.4, 2, 0.1, 0x0e1518); k.box(u, 2.7, front - s * 0.5, 2.6, 0.08, 1, [0x6b2f28, 0x2f4a48, 0x6a5a30][j % 3], 'fabric', { rx: s * 0.35 }); }
        if (kind !== 2) k.box(u, 3.0, front - s * 0.05, 2.4, 0.5, 0.12, [0x3b4a4c, 0x5a3a30, 0x4a4a38][(seed + j) % 3], 'grunge');
      }
    });
    // Lamp posts: one a piece on each side. Most are dead.
    const lit = LAMPS[n].find(([, q]) => q === s), x = lit ? lit[0] : s < 0 ? 5 : 19, z = s < 0 ? near + 2.7 : far - 2.7;
    streetLamp(k, x, z, 0, -s * 1.5, 5.6);
    if (lit) { k.box(x, 5.66, z - s * 1.5, 0.2, 0.05, 0.6, light(0xffa850, 1.7), 'glow'); k.box(x, 0.004, z - s * 2.4, 5.4, 0.008, 3.4, 0x6e4f2c, 'grunge'); k.box(x, 0.008, z - s * 2.4, 3.2, 0.008, 2.0, 0x94683a, 'grunge'); k.box(x, 0.145, z + s * 0.2, 4.6, 0.008, 1.9, 0x8a6238, 'grunge'); }
  }
  // Cars left where they stopped, and people. Some stand very near.
  const cars: [number, number, number, number, Parameters<typeof carBody>[5], Parameters<typeof carBody>[6]][] = [
    [[16, -3.9, 0.06, 0x5a6a70, 'sedan', 'shut'], [5, 7.4, 3.2, 0x7a3a30, 'wagon', 'open']], [[4, -4.1, 0, 0x6a6a5c, 'van', 'shut'], [20, 7.2, 2.75, 0x3f5a52, 'sedan', 'shut']],
    [[BLAZE.x, BLAZE.z, 0.35, 0x6b3a2a, 'sedan', 'burnt'], [14, 7.5, 3.14, 0x84765a, 'taxi', 'open']], [[9, -4.0, -0.1, 0x46566a, 'pickup', 'shut'], [3.4, 7.3, 0.2, 0x55504a, 'sedan', 'burnt']], [[18, -4.2, 0.5, 0x7a7466, 'taxi', 'shut'], [7, 7.0, 2.9, 0x4a5a4a, 'van', 'open']],
  ][n] as [number, number, number, number, Parameters<typeof carBody>[5], Parameters<typeof carBody>[6]][];
  cars.forEach(([x, z, ry, c, kind, state], i) => carBody(k, x, z, ry, c, kind, state, n + i, false));
  const crowd: [number, number, number][][] = [[[9.5, -1.7, 0.1], [21, -5.4, 0.4]], [[13, 7.9, 3], [14, 8.6, 2.8], [17.6, 13, 3.2], [16.6, 15, 3.1]], [[11.5, -5.4, 0.6], [12.4, -6, 0.2], [19, 5.4, 3.3]], [[17, -9.6, 0], [18.4, -11, 0.1], [19.6, -9, -0.1], [5.6, 5.2, 3.0]], [[3, -2.0, 0.25], [12.8, 8.2, 3.1], [21.5, 6.1, 2.7], [22.3, 7.4, 3.4]]];
  crowd[n].forEach(([x, z, ry], i) => figure(k, x, z, ry, n * 2 + i));
  // Rubbish in the gutters.
  for (let i = 0; i < 9; i++) { const x = (i * 5.3 + n * 3.7) % 23 + 0.5, z = i % 2 ? -2.6 - (i % 3) * 0.3 : 6.4 + (i % 3) * 0.2; k.box(x, 0, z, 0.3 + (i % 3) * 0.12, 0.12 + (i % 4) * 0.07, 0.3, [0x3b3a36, 0x6a5b42, 0x4c5450][i % 3], 'grunge', { ry: i }); }
}
