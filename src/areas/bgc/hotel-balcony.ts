import * as THREE from 'three';
import type { Level } from '../../level';
import { mat, boxGeo } from '../../materials';
import { cyl } from '../build';
import { inGroup, puddle } from '../harbour-parts';
import { brass, carton, chair, crate, duffel, helmet } from './clinic-parts';
import { sign } from '../city-parts';
import { CITY, OFFSET } from '../../floors';
import { emergency, stand, BRASS, STONE, WALNUT } from './hotel-parts';

/**
 * A balcony on the west face of the hotel, over 9th Avenue and straight across from the way into the clinic. The rules of the
 * game are flat, so nobody walks here: src/cover.ts holds the camera at `eye` while the player lies behind the long rifle.
 * Coordinates are the city's; `y` is the height of its floor.
 */
export const BALCONY = { x0: 146.2, x1: 149, z0: 45, z1: 50.2, y: 6, eye: { x: 146.44, y: 0.96, z: 47.9 }, door: 45.95 };
/** Private Manalo, on their back beside the rifle: the middle of the chest, in world coordinates and with its height. */
export const MANALO = { x: OFFSET[CITY].x + 147.35, y: BALCONY.y + 0.25, z: 49.4 };
export interface Balcony { group: THREE.Group; door: THREE.Group; figure: THREE.Group; stick: THREE.Mesh }

const RAIL = 0x2f3437, BAG = [0x6d6748, 0x7a7352], OLIVE = 0x454b33;

export function buildBalcony(L: Level): Balcony {
  const B = BALCONY, xm = (B.x0 + B.x1) / 2, zm = (B.z0 + B.z1) / 2, w = B.x1 - B.x0, d = B.z1 - B.z0;
  // Everything is drawn with the floor of the balcony at 0 and then lifted as a whole.
  let door!: THREE.Group;
  const group = inGroup(L, 0, 0, (k) => {
    // The slab on three stone brackets, tiled, with a moulding round the edge.
    k.box(xm, -0.3, zm, w, 0.29, d, STONE, 'ashlar'); k.box(xm - 0.04, -0.12, zm, w + 0.1, 0.1, d + 0.16, 0xd8cdb4, 'ashlar'); k.box(xm, -0.01, zm, w, 0.012, d, 0x6f6758, 'tiles');
    for (const z of [B.z0 + 0.4, zm, B.z1 - 0.4]) { k.box(B.x1 - 0.55, -0.75, z, 1.1, 0.45, 0.34, STONE, 'ashlar'); k.box(B.x1 - 0.3, -1.2, z, 0.6, 0.46, 0.34, STONE, 'ashlar'); }
    // A low wall of stone with an iron rail on it. From the rifle to the south corner the rail has been taken off, so that it can swing down the avenue.
    const T = 0.28, H = 0.52, gap = 47.12;
    k.box(B.x0 + T / 2, 0, zm, T, H, d, STONE, 'ashlar'); for (const z of [B.z0 + T / 2, B.z1 - T / 2]) k.box(xm, 0, z, w, H, T, STONE, 'ashlar'); k.box(B.x0 + T / 2, H, zm, T + 0.06, 0.05, d + 0.04, 0xd8cdb4, 'grunge'); for (const z of [B.z0 + T / 2, B.z1 - T / 2]) k.box(xm, H, z, w, 0.05, T + 0.06, 0xd8cdb4, 'grunge');
    const bars = (x0: number, z0: number, x1: number, z1: number) => { const X = x1 !== x0, len = X ? x1 - x0 : z1 - z0, n = Math.max(2, Math.round(len / 0.13)); k.box((x0 + x1) / 2, 1.05, (z0 + z1) / 2, X ? len : 0.06, 0.045, X ? 0.06 : len, RAIL); for (let i = 0; i <= n; i++) k.box(x0 + (x1 - x0) * i / n, H + 0.04, z0 + (z1 - z0) * i / n, i % 6 ? 0.018 : 0.04, 0.5, i % 6 ? 0.018 : 0.04, RAIL); };
    const rx = B.x0 + T / 2; bars(rx, B.z0 + 0.14, rx, gap); bars(rx, B.z0 + 0.14, B.x1 - 0.02, B.z0 + 0.14); bars(rx, B.z1 - 0.14, B.x1 - 0.02, B.z1 - 0.14);
    // What came off leans against the wall under the window.
    k.box(B.x1 - 0.08, 0.5, 48.75, 0.05, 0.045, 1.72, RAIL); for (let i = 0; i <= 13; i++) k.box(B.x1 - 0.12, 0.01, 47.92 + i * 0.128, 0.018, 0.5, 0.018, RAIL, 'flat', { rz: -0.12 });
    // Sandbags on either side of the gap, laid square on the wall, and one long one under the barrel.
    const bag = (x: number, y: number, z: number, i: number) => k.soft(x, y, z, 0.36, 0.2, 0.56, BAG[i % 2], 'fabric', 0.07);
    for (const [z, n] of [[46.84, 3], [49.9, 2]] as const) for (let j = 0; j < n; j++) bag(rx + 0.04, H + 0.05 + j * 0.18, z + (j % 2) * 0.05, j);
    k.soft(rx - 0.03, H + 0.045, B.eye.z, 0.2, 0.08, 0.44, BAG[0], 'fabric', 0.035);
    // The place to lie: two pallets' worth of boards, a mattress off one of the hotel beds, a folded blanket for the elbows.
    const z = B.eye.z; for (const s of [-0.3, 0, 0.3]) k.box(147.62, 0, z + s, 1.9, 0.1, 0.12, 0x6b5436, 'planks'); k.box(147.62, 0.1, z, 1.92, 0.03, 0.86, 0x7a6244, 'planks'); k.soft(147.62, 0.13, z, 1.9, 0.17, 0.84, 0xa9a698, 'fabric', 0.05); for (const s of [-0.24, 0, 0.24]) k.box(147.62, 0.297, z + s, 1.8, 0.006, 0.05, 0x5b6c7a, 'fabric'); k.soft(146.95, 0.29, z, 0.42, 0.08, 0.7, OLIVE, 'fabric', 0.03);
    // Within reach of the right hand: the box of rounds, open. Behind it their pack, flush to the wall, and the radio.
    crate(k, 147.0, 47.15, 0.5, 0.3, 0.26, 0, OLIVE); for (let i = 0; i < 6; i++) for (let j = 0; j < 2; j++) k.box(146.83 + i * 0.068, 0.262, 47.09 + j * 0.11, 0.022, 0.075, 0.022, 0xb08d45, 'flat'); 
    k.soft(148.7, 0, 47.15, 0.36, 0.56, 0.5, OLIVE, 'fabric', 0.09); k.soft(148.48, 0.06, 47.15, 0.14, 0.26, 0.36, 0x4e5439, 'fabric', 0.05); k.box(148.62, 0.55, 47.15, 0.3, 0.05, 0.42, 0x3a3e2c, 'fabric'); k.box(148.7, 0.6, 47.15, 0.14, 0.12, 0.56, 0x6d6748, 'fabric');
    brass(k, 146.98, 47.42, 0.8, 0.1, 9); brass(k, 147.5, 46.6, 1.4, 0.9, 16);
    // Against the north rail, side by side: two folding chairs and the box they used for a table.
    chair(k, 146.92, 45.62, 0, 0x4d5742); chair(k, 147.92, 45.62, 0, 0x4d5742); carton(k, 147.42, 0, 45.52, 0.4, 0.36, 0.36, 0x857659); cyl(k, 147.34, 0.366, 45.5, 0.035, 0.035, 0.1, 0x6d4a34, 'flat', 8); cyl(k, 147.5, 0.366, 45.56, 0.04, 0.035, 0.24, 0x3d4a48, 'flat', 8);
    // Manalo's side: the helmet they took off, and what is under them.
    helmet(k, 146.86, 48.86); puddle(k, 147.5, 49.42, 0.85, 0.42, 0x3a0c08, 0.006); puddle(k, 146.95, 49.2, 0.3, 0.22, 0x240705, 0.009); duffel(k, 148.05, 48.74, 0, 0x4a4438);
    // The wall: the way in, a window on the right of it, and a dead lamp between them.
    const X = B.x1 - 0.02, D = B.door; k.box(X, 0, D, 0.05, 2.15, 0.96, 0x07090a); for (const s of [-1, 1]) k.box(X - 0.06, 0, D + s * 0.55, 0.16, 2.2, 0.14, STONE, 'ashlar'); k.box(X - 0.06, 2.15, D, 0.2, 0.18, 1.36, STONE, 'ashlar'); k.box(X - 0.06, 0, D, 0.16, 0.03, 0.96, BRASS);
    k.box(X - 0.02, 0.75, 48.75, 0.05, 1.35, 1.7, 0x10161b); for (const s of [-0.88, 0, 0.88]) k.box(X - 0.05, 0.72, 48.75 + s, 0.08, 1.42, 0.07, WALNUT, 'wood'); for (const y of [0.68, 2.1]) k.box(X - 0.06, y, 48.75, 0.14, 0.08, 1.9, STONE, 'ashlar'); for (const s of [-0.62, 0.55]) k.curtain(X - 0.055, 0.78, 48.75 + s, 0.42, 1.3, 0x4a1c20, 3, { ry: Math.PI / 2 });
    k.box(X - 0.1, 1.75, 47.2, 0.12, 0.3, 0.14, BRASS); k.box(X - 0.1, 1.8, 47.2, 0.14, 0.2, 0.1, 0x6f6758);
  });
  group.position.y = B.y;
  // The leaf of that door is hung on the north side and opens outwards, so whoever lies here and looks round sees into the gap. It is never quite shut.
  const outer = L.group; L.group = group; door = inGroup(L, B.x1 - 0.06, B.door - 0.47, (k) => { k.box(0, 0.03, 0.47, 0.05, 2.1, 0.92, WALNUT, 'wood'); for (const y of [0.2, 1.05]) k.box(-0.03, y, 0.47, 0.012, 0.75, 0.66, 0x5d4230, 'wood'); k.box(-0.05, 1.0, 0.86, 0.05, 0.14, 0.03, BRASS); });
  door.rotation.y = -AJAR;
  // Somebody very big with a shield, for a second or two in front of the fourth tent, against the lamp behind them. No face and no colour: only the shape of it.
  L.group = outer; const figure = new THREE.Group(), black = mat(0x040506); for (const [bw, bh, bd, x, y, z, r] of [[0.7, 0.95, 0.44, 0, 1.42, 0, 0.05], [0.95, 0.24, 0.42, 0, 1.78, 0, 0], [0.34, 0.36, 0.38, 0, 2.03, 0.03, 0], [0.27, 0.95, 0.32, -0.2, 0.48, 0, 0.04], [0.27, 0.95, 0.32, 0.2, 0.48, 0.04, -0.04], [0.24, 0.85, 0.27, 0.53, 1.36, 0.05, 0.12], [0.22, 0.6, 0.26, -0.5, 1.45, 0.14, -0.1], [0.72, 1.35, 0.07, -0.46, 1.02, 0.36, 0]]) { const m = new THREE.Mesh(boxGeo(bw, bh, bd), black); m.position.set(x, y, z); m.rotation.z = r; figure.add(m); }
  figure.position.set(119.8, 0, 50.6); figure.rotation.y = Math.atan2(B.eye.x - 119.8, B.eye.z - 50.6); figure.visible = false; L.group.add(figure);
  // The light stick on Dizon's shoulder.
  const stick = new THREE.Mesh(boxGeo(0.045, 0.15, 0.045), mat(0x3a7a48, 'none', 0x6dff8a, 3.2)); stick.visible = false; L.group.add(stick);
  return { group, door, figure, stick };
}
/** How far that door stands open, and how far it stands open afterwards. */
export const AJAR = 0.3, WIDER = 0.95;

/** Behind the lifts: the stairs the staff use. A plain steel door at the end of the corridor, with a green lamp over it. */
export function staffStairs(L: Level) {
  const x = 170.4, z = 54.35, q = stand(L, x, z, '-x'), grey = 0x434c48; for (const s of [-1, 1]) q.box(s * 0.53, 0, 0.03, 0.1, 2.2, 0.12, 0x3b4043, 'grunge'); q.box(0, 2.12, 0.03, 1.16, 0.1, 0.12, 0x3b4043, 'grunge');
  q.box(0, 0.02, 0.02, 0.96, 2.1, 0.05, grey, 'grunge'); q.box(0, 0.02, 0.05, 0.9, 0.3, 0.012, 0x8a8f8c, 'grunge'); q.box(0.05, 1.45, 0.05, 0.24, 0.42, 0.012, 0x0b0f10); q.box(0, 1.02, 0.09, 0.8, 0.055, 0.05, 0x8a8f8c); for (const s of [-0.36, 0.36]) q.box(s, 1.0, 0.065, 0.05, 0.1, 0.06, 0x3b4043);
  sign(L, 'STAFF STAIRS', '-x', x - 0.1, 2.42, z, 1.05, 0.2, 0.7); emergency(L, '-x', x, 2.68, z, 0x7fe0a0, 6, 4);
}
