import * as THREE from 'three';
import { mat, boxGeo } from '../materials';
import type { Level } from '../level';

/**
 * The transit office's last minibus, at the kerb with its door to the pavement. It stands there dead
 * all night; `L.busLights` switches its lamps and cabin on for the run.
 */
export function bus(L: Level) { L.busLights = minibus(L, 55.5, 52.6); }

/** The same minibus anywhere: 6.2 by 2.2 m about (cx, cz), nose to the east, door on the south side. Returns its lamps and cabin; show the group to switch them on. */
export function minibus(L: Level, cx: number, cz: number, lit = false): THREE.Group {
  coach(L, cx, cz);
  const W = 6.2, D = 2.2, x0 = cx - W / 2, x1 = cx + W / 2;
  // lamps and a lit cabin, off until the end
  const on = new THREE.Group(), warm = mat(0xffe2a0, 'none', 0xffd58a, 1.6), red = mat(0xa02a1c, 'none', 0xc0301c, 1.1), cabin = mat(0xc9b27a, 'none', 0xd8b468, 0.75);
  const lamp = (m: THREE.Material, x: number, y: number, z: number, w: number, h: number, d: number) => { const b = new THREE.Mesh(boxGeo(1, 1, 1), m); b.position.set(x, y, z); b.scale.set(w, h, d); on.add(b); };
  for (const s of [-1, 1]) { lamp(warm, x1 + 0.04, 0.8, cz + s * 0.82, 0.06, 0.22, 0.3); lamp(red, x0 - 0.03, 0.85, cz + s * 0.85, 0.05, 0.26, 0.2); }
  lamp(warm, x1 + 0.055, 2.23, cz, 0.02, 0.12, 1.05);
  for (let i = 0; i < 3; i++) for (const s of [-1, 1]) lamp(cabin, x0 + 0.62 + i * 1.2, 1.62, cz + s * (D / 2 - 0.025), 1.02, 0.72, 0.02);
  on.name = 'bus-lamps'; on.visible = lit; L.group.add(on);
  return on;
}

/** Body and wheels only. A dead one has no front wheel on the door side. */
export function coach(L: Level, cx: number, cz: number, GREEN = 0x2f5146, dead = false) {
  const k = L.kit, W = 6.2, D = 2.2, z0 = cz - D / 2, z1 = cz + D / 2, x0 = cx - W / 2, x1 = cx + W / 2;
  const CREAM = 0xb9ae8c, DARK = 0x15191c, STEEL = 0x596064, GLASS = 0x1c2a33;
  L.solid(x0, x1, 2.6, z0, z1);
  k.box(cx, 0.22, cz, W - 0.1, 0.2, D - 0.2, DARK);
  k.box(cx, 0.4, cz, W, 0.72, D, GREEN, 'grunge'); k.box(cx, 1.12, cz, W + 0.02, 0.07, D + 0.02, CREAM);
  k.box(cx, 1.19, cz, W - 0.04, 0.86, D - 0.06, GLASS);
  k.box(cx, 2.05, cz, W, 0.38, D, CREAM, 'grunge'); k.box(cx - 0.2, 2.43, cz, W - 0.9, 0.1, D - 0.3, 0x8c856c, 'grunge');
  // window posts, front corner posts and the folding door on the pavement side
  for (const x of [x0 + 0.05, x0 + 1.2, x0 + 2.4, x0 + 3.6, x1 - 1.5, x1 - 0.05]) for (const z of [z0 + 0.02, z1 - 0.02]) k.box(x, 1.17, z, 0.1, 0.9, 0.06, CREAM, 'grunge');
  k.box(x1 - 0.95, 0.42, z1 + 0.01, 0.94, 1.6, 0.05, DARK);
  for (const s of [-1, 1]) { k.box(x1 - 0.95 + s * 0.23, 0.48, z1 + 0.035, 0.4, 1.48, 0.04, STEEL, 'grunge'); k.box(x1 - 0.95 + s * 0.23, 0.68, z1 + 0.06, 0.28, 1.14, 0.02, GLASS); }
  k.box(x1 - 0.95, 0.24, z1 + 0.08, 0.96, 0.06, 0.24, STEEL, 'grunge');
  // front and back: bumper, grille, number plate, destination box
  for (const s of [-1, 1]) { const x = cx + s * W / 2; k.box(x + s * 0.06, 0.3, cz, 0.16, 0.2, D + 0.04, STEEL, 'grunge'); k.box(x + s * 0.02, 0.38 + 0.02, cz, 0.05, 0.13, 0.5, CREAM); }
  k.box(x1 + 0.02, 0.62, cz, 0.05, 0.34, 1, DARK); for (let i = 0; i < 4; i++) k.box(x1 + 0.05, 0.66 + i * 0.075, cz, 0.02, 0.03, 0.94, STEEL);
  k.box(x1 + 0.02, 2.1, cz, 0.05, 0.26, 1.3, DARK);
  for (const x of [x0 + 1.15, x1 - 1.75]) for (const s of [-1, 1]) {
    if (dead && s > 0 && x > cx) continue;
    const z = cz + s * (D / 2 - 0.08);
    k.add(new THREE.CylinderGeometry(0.4, 0.4, 0.24, 14).rotateX(Math.PI / 2), x, 0.4, z, DARK, 'grunge');
    k.add(new THREE.CylinderGeometry(0.2, 0.2, 0.03, 10).rotateX(Math.PI / 2), x, 0.4, z + s * 0.13, STEEL, 'grunge');
  }
}
