import * as THREE from 'three';
import type { Level } from '../../level';
import { dim, local, patch, puddle } from '../harbour-parts';
import { GLASS } from '../city-parts';
import { cyl, light, slab } from '../build';
import { BLOOD, DARK, HOSE, STEEL, cone, helmet, hose, plate, roll } from './north-bits';

/**
 * The fire engine, on 7th Avenue with its nose to the north, x 94.2..96.6, z -19.8..-11.8. They were laying a line from its pump to High Street.
 * Its near side is open from end to end, and the hydrant key hangs on the tool board they had slid out at the back.
 */
const RED = 0x86201a, TRIM = 0xb5b09c, SHUT = 0x7b8082;
export function buildEngine(L: Level) {
  const k = L.kit, X = 95.4, Z = -15.6, q = local(k, X, Z, Math.PI / 2), low = dim(RED, 0.7);
  const wheel = (u: number, s: number) => { const [x, z] = q.at(u, s * 1.0); cyl(k, x, 0, z, 0.52, 0.52, 0.42, 0x141517, 'grunge', 14, 1, 1, { rz: Math.PI / 2 }); const [hx, hz] = q.at(u, s * 1.21); cyl(k, hx, 0.5, hz, 0.27, 0.27, 0.04, 0x8b9092, 'grunge', 10, 1, 1, { rz: Math.PI / 2 }); cyl(k, hx, 0.5, hz, 0.1, 0.1, 0.09, 0x4a4e50, 'flat', 8, 1, 1, { rz: Math.PI / 2 }); };
  q.box(0.1, 0.42, 0, 7.8, 0.3, 1.5, 0x1d1f20, 'grunge'); for (const s of [-1, 1]) for (const u of [-1.4, 2.75]) wheel(u, s);
  // The cab, with a second row of seats, raked glass and a deep bumper.
  q.geo(slab([[1.2, 0.62], [4.12, 0.62], [4.2, 1.2], [4.14, 1.7], [3.86, 2.6], [3.6, 2.72], [1.2, 2.72]], (y) => 1.2 - Math.max(0, y - 1.7) * 0.07), 0, 0, 0, RED, 'grunge');
  q.box(4.03, 1.72, 0, 0.05, 0.86, 2.02, GLASS, 'flat', 0, 0.3); q.box(4.05, 1.7, 0, 0.06, 0.88, 0.06, low, 'flat', 0, 0.3); q.box(4.24, 0.44, 0, 0.26, 0.28, 2.4, 0x4a4e50, 'grunge'); q.box(4.38, 0.53, 0, 0.02, 0.1, 2.3, TRIM, 'grunge'); q.box(4.2, 1.0, 0, 0.06, 0.46, 1.2, DARK); for (let i = 0; i < 4; i++) q.box(4.24, 1.05 + i * 0.1, 0, 0.03, 0.035, 1.16, 0x8b9092);
  for (const s of [-1, 1]) {
    for (const [w, y, h] of [[1.2, 0.6, 0.26], [1.04, 0.86, 0.12], [0.72, 0.98, 0.08]]) q.box(2.75, y, s * 1.195, w, h, 0.02, 0x07080a);        // the arch over the front wheel
    q.box(4.2, 1.02, s * 0.88, 0.08, 0.2, 0.36, 0xd9d2bb); q.box(4.2, 1.28, s * 0.88, 0.06, 0.1, 0.36, 0x9a5a22);
    for (const [u, w] of [[3.2, 1], [1.95, 0.9]]) { q.box(u, 1.62, s * 1.165, w, 0.76, 0.05, GLASS); q.box(u - w / 2 - 0.08, 0.72, s * 1.2, 0.02, 1.7, 0.02, low); q.box(u - w / 2 + 0.1, 1.42, s * 1.215, 0.2, 0.05, 0.04, 0x8b9092); }
    q.box(2.7, 1.16, s * 1.2, 2.9, 0.17, 0.02, TRIM); q.box(3.9, 1.7, s * 1.36, 0.1, 0.5, 0.2, DARK); q.box(1.95, 0.4, s * 1.1, 0.9, 0.06, 0.26, SHUT, 'grunge');
  }
  // Lights and the horn on the roof.
  q.box(3.3, 2.72, 0, 0.36, 0.08, 1.9, DARK); for (const s of [-1, 1]) { q.box(3.3, 2.8, s * 0.62, 0.32, 0.17, 0.62, 0x24406a); q.box(3.3, 2.83, s * 0.62, 0.34, 0.1, 0.5, light(0x3a6ad0, 0.5), 'glow'); } q.box(3.3, 2.8, 0, 0.3, 0.14, 0.4, SHUT);
  // The body: a spine down the middle, lockers in both sides, posts and rails round them.
  q.box(-1.35, 0.72, 0, 4.9, 1.75, 1.5, 0x17191a); q.box(-1.35, 2.42, 0, 5.02, 0.3, 2.4, RED, 'grunge'); q.box(-1.35, 2.72, 0, 5.06, 0.05, 2.44, TRIM, 'grunge'); for (const u of [-3.85, 1.12]) q.box(u, 0.62, 0, 0.1, 1.85, 2.4, RED, 'grunge');
  const cells: [number, number, number][] = [[-3.78, -2.98, 0.84], [-2.9, -2.06, 0.84], [-1.98, -0.84, 1.2], [-0.76, 0.3, 0.84]];
  for (const s of [-1, 1]) {
    for (const [a, b] of [[-3.8, -2.02], [-0.8, 1.17]]) q.box((a + b) / 2, 0.6, s * 0.98, b - a, 0.22, 0.44, RED, 'grunge'); q.box(-1.41, 1.06, s * 0.98, 1.24, 0.14, 0.44, RED, 'grunge'); for (const u of [-2.94, -2.02, -0.8, 0.35]) q.box(u, 0.62, s * 0.98, 0.09, 1.82, 0.44, RED, 'grunge');
    cells.forEach(([a, b, y], i) => {
      const u = (a + b) / 2, w = b - a, open = s < 0 && i !== 0 || (s > 0 && i === 3);
      if (!open) { q.box(u, y, s * 1.15, w, 2.42 - y, 0.05, SHUT, 'planks'); for (let j = 1; j < 9; j++) plate(q, u, y + j * (2.42 - y) / 9, s * 1.18, w, 0.02, 0x4d5254, s < 0); q.box(u, y + 0.05, s * 1.2, 0.4, 0.05, 0.03, 0x2b2f31); return; }
      q.box(u, 2.22, s * 1.12, w, 0.2, 0.1, SHUT, 'planks'); q.box(u, y, s * 0.96, w, 0.03, 0.4, 0x8a8f90, 'grunge'); q.box(u, 1.62, s * 0.96, w, 0.03, 0.4, 0x8a8f90, 'grunge'); q.box(u, 2.2, s * 1.0, w * 0.8, 0.02, 0.06, light(0xffe6b8, 0.9), 'glow');
      const [x, z] = q.at(u, s * 0.97);
      if (i === 1) { for (const t of [-0.22, 0.22]) { const [cx, cz] = q.at(u + t, s * 0.94); cyl(k, cx, 0.87, cz, 0.085, 0.085, 0.52, [0x7a2a20, 0x44505a][t > 0 ? 1 : 0], 'grunge', 9); } roll(k, x, 1.65, z, 0.17, true); }
      if (i === 2) { for (const t of [-0.34, 0.1]) { const [cx, cz] = q.at(u + t, s * 0.97); roll(k, cx, 1.65, cz, 0.2, true); roll(k, cx, 1.8, cz, 0.2, true, 0x8a4a34); } q.box(u + 0.38, 1.23, s * 0.96, 0.3, 0.26, 0.3, 0x9a7c2e, 'grunge'); q.box(u - 0.2, 1.23, s * 0.96, 0.6, 0.18, 0.3, 0x3a3f41, 'grunge'); }
      if (i === 3) { // The hose reel, with its red rubber line.
        const [rx, rz] = q.at(u, s * 0.98); cyl(k, rx, 1.05, rz, 0.27, 0.27, 0.34, 0x7a2a20, 'grunge', 14, 1, 1, { rz: Math.PI / 2 }); for (const t of [-0.19, 0.19]) cyl(k, rx + t, 1.205, rz, 0.34, 0.34, 0.03, 0x8b9092, 'grunge', 14, 1, 1, { rz: Math.PI / 2 }); q.box(u - 0.2, 1.65, s * 0.96, 0.4, 0.24, 0.3, 0x6b7470, 'grunge'); q.box(u + 0.28, 1.65, s * 0.96, 0.18, 0.4, 0.18, 0x8a8f88, 'grunge');
      }
    });
    // The pump: gauges in two rows, wheels, and brass outlets below.
    q.box(0.74, 0.82, s * 1.13, 0.7, 1.6, 0.06, 0x8a8f90, 'grunge'); for (let i = 0; i < 5; i++) { const [gx, gz] = q.at(0.54 + (i % 3) * 0.2 + (i > 2 ? 0.1 : 0), s * 1.17); cyl(k, gx, 1.98 - (i > 2 ? 0.24 : 0), gz, 0.075, 0.075, 0.03, 0xb9b8a8, 'flat', 10, 1, 1, { rz: Math.PI / 2 }); }
    for (const [u, y] of [[0.56, 1.02], [0.92, 1.02], [0.56, 1.36]]) { const [gx, gz] = q.at(u, s * 1.22); cyl(k, gx, y - 0.08, gz, 0.085, 0.085, 0.17, 0xa8843c, 'grunge', 9, 1, 1, { rz: Math.PI / 2 }); } { const [gx, gz] = q.at(0.92, s * 1.2); cyl(k, gx, 1.32, gz, 0.1, 0.1, 0.03, 0x7a2a20, 'flat', 8, 1, 1, { rz: Math.PI / 2 }); }
    q.box(-1.4, 0.58, s * 1.08, 1.2, 0.05, 0.2, 0x1d1f20); q.box(-1.35, 2.5, s * 1.21, 4.9, 0.12, 0.015, TRIM);
  }
  // On top: the ladder in its cradle on one side, hose in folds on the other. The back: stripes, a step, a rail to climb by.
  for (const t of [-0.24, 0.24]) for (const y of [2.98, 3.12]) q.box(-1.2, y, -0.68 + t, 5.6, 0.09, 0.05, 0xa3a69c, 'grunge'); for (let i = 0; i < 18; i++) q.box(-3.9 + i * 0.32, 3.05, -0.68, 0.045, 0.045, 0.48, 0xa3a69c); for (const u of [-3.2, 0.9]) q.box(u, 2.77, -0.68, 0.1, 0.22, 0.7, STEEL);
  q.box(-1.9, 2.77, 0.55, 3.7, 0.12, 0.95, DARK); for (let i = 0; i < 7; i++) q.box(-1.9 + (i % 2) * 0.12, 2.88, 0.18 + i * 0.125, 3.4, 0.17, 0.1, i % 3 ? HOSE : dim(HOSE, 0.8), 'fabric'); for (const v of [0.05, 1.04]) q.box(-1.9, 2.77, v, 3.8, 0.34, 0.05, TRIM, 'grunge');
  q.box(-3.93, 0.7, 0, 0.06, 1.7, 2.3, 0x9a7c2e, 'grunge'); for (let i = 0; i < 6; i++) for (const s of [-1, 1]) q.box(-3.965, 0.76 + i * 0.28, s * 0.62, 0.012, 0.13, 1.25, RED, 'grunge', s * 0.45); q.box(-3.97, 1, 0, 0.05, 1.3, 0.9, SHUT, 'planks'); q.box(-4.05, 0.42, 0, 0.36, 0.1, 2.3, 0x4a4e50, 'planks');
  for (const s of [-1, 1]) { q.box(-3.99, 0.8, s * 1.08, 0.05, 0.42, 0.14, 0x7a1c14); q.box(-4.02, 1.4, s * 0.56, 0.05, 1.2, 0.04, 0x8b9092); }
  L.shade.under(X, Z, 2.5, 8.2, 0.9, 0.24); L.solid(94.18, 96.62, 2.9, -19.95, -11.42);
  // The tool board, slid out of the locker behind the rear wheels. The hydrant key hangs on it by its bar, facing whoever comes up from High Street.
  const B = -13.19; for (const y of [0.92, 1.74]) k.box(93.9, y, B - 0.05, 1.5, 0.05, 0.05, 0x8a8f90); k.box(93.42, 0.66, B, 1.12, 1.16, 0.04, 0x565c5e, 'grunge'); for (const y of [0.64, 1.8]) k.box(93.42, y, B, 1.16, 0.04, 0.07, 0x9a7c2e); for (const x of [92.85, 93.99]) k.box(x, 0.64, B, 0.04, 1.2, 0.07, 0x9a7c2e);
  for (const x of [93.1, 93.3]) k.box(x, 1.31, B + 0.09, 0.03, 0.03, 0.16, 0x8b9092); k.box(93.2, 0.72, B + 0.021, 0.5, 0.86, 0.006, 0x3a3f41);        // the place painted for it
  k.box(93.62, 0.86, B + 0.05, 0.04, 0.62, 0.04, 0x8b9092); k.box(93.62, 1.44, B + 0.05, 0.17, 0.1, 0.05, 0x8b9092); k.box(93.8, 0.9, B + 0.05, 0.05, 0.7, 0.05, 0x6b5436, 'planks'); k.box(93.8, 1.5, B + 0.05, 0.2, 0.13, 0.04, 0x7a2a20, 'grunge'); L.solid(92.83, 94.2, 1.85, B - 0.05, B + 0.05);
  // Its work light still runs off the battery and shines down on the board.
  k.box(94.22, 2.86, -12.3, 0.08, 0.7, 0.08, STEEL); k.box(94.08, 3.5, -12.35, 0.34, 0.26, 0.42, DARK, 'grunge', { rz: 0.6 }); k.box(93.95, 3.45, -12.35, 0.03, 0.2, 0.34, light(0xffe6b8, 2.2), 'glow', { rz: 0.6 }); L.city.lights.push({ x: 93.3, y: 3.1, z: -11.9, color: 0xffe0ac, reach: 12, level: 10 });
  // Rolls of hose not yet run out, a rake of gear on a sheet behind the engine, cones round the work.
  patch(k, 94.3, 96.5, -10.8, -9.2, 0x3f4a44, -0.004, 'grunge'); for (const [x, z] of [[94.8, -10.4], [95.4, -10.35]]) roll(k, x, 0, z, 0.27); roll(k, 96, 0, -10.4, 0.27, true, 0x8a4a34); helmet(k, 94.8, 0, -9.6, 0xa8842c); k.box(95.6, 0, -9.65, 0.5, 0.12, 0.34, 0x3a3428, 'fabric', { ry: 0.3 }); k.box(95.62, 0.1, -9.6, 0.52, 0.03, 0.06, 0xa89a4a, 'flat', { ry: 0.3 }); cyl(k, 96.15, 0, -9.7, 0.1, 0.1, 0.55, 0x44505a, 'grunge', 9, 1, 1, { rz: Math.PI / 2 });
  for (const [x, z] of [[93.8, -8.4], [95.4, -8], [97, -8.4]]) cone(k, x, z);

  // The line: down from the pump, along 7th, over 28th Street. It ends in a brass coupling. The next length starts two metres on, and nobody ever joined them.
  k.box(93.98, 0.5, -16.52, 0.3, 0.12, 0.13, HOSE, 'fabric', { rz: 0.7 }); hose(k, [[93.85, -16.5], [93.3, -15.6], [92.35, -13], [92.7, -8.5], [92.2, -3], [92.75, 3], [92.2, 8.6], [90.4, 13.4], [89.4, 17.5], [90.6, 21.6], [92.6, 24.6]], -0.022);
  hose(k, [[91.9, 26.8], [91.3, 29], [92, 32.5], [91.2, 36.5], [91.7, 40], [90.4, 43], [88.9, 45.4], [88.1, 46.3]], -0.022);
  const brass = (x: number, z: number, ry: number) => { const o = local(k, x, z, ry); o.geo(new THREE.CylinderGeometry(0.075, 0.075, 0.2, 10).rotateZ(Math.PI / 2), 0, 0.05, 0, 0xa8843c, 'grunge'); for (const v of [-0.09, 0.09]) o.box(0, 0.03, v, 0.07, 0.04, 0.05, 0xa8843c); };
  brass(92.62, 24.75, -1.5); brass(91.95, 26.65, -1.2); brass(88.05, 46.4, -0.9); { const o = local(k, 87.85, 46.62, -0.9 + Math.PI); o.geo(new THREE.CylinderGeometry(0.03, 0.065, 0.5, 9).rotateZ(Math.PI / 2), 0.1, 0.07, 0, 0x4a4e50, 'grunge'); }
  // Where they were joining it.
  puddle(k, 93.4, 25.9, 1.1, 0.8, BLOOD, 0.004); puddle(k, 94.6, 26.6, 0.5, 0.25, BLOOD, 0.004); helmet(k, 91.7, 0, 25.3, 0xa8842c, 0.25); helmet(k, 94.1, 0, 25, 0x86201a, -0.3); k.box(92.9, 0, 25.7, 0.42, 0.04, 0.06, 0x8b9092, 'flat', { ry: 0.7 });
  { const o = local(k, 93.6, 26.7, 0.4); o.box(0, 0, 0, 0.62, 0.13, 0.5, 0x3a3428, 'fabric'); o.box(0, 0.1, 0.1, 0.64, 0.035, 0.07, 0xa89a4a); o.box(0.45, 0, -0.15, 0.46, 0.1, 0.16, 0x3a3428, 'fabric'); } roll(k, 91.2, 0, 26, 0.27); cyl(k, 94.7, 0, 25.6, 0.1, 0.1, 0.55, 0x44505a, 'grunge', 9, 1, 1, { rz: 1.57, ry: 0.6 });
  cone(k, 94.9, 24); cone(k, 90.6, 24.2); cone(k, 94.8, 28, 1.1); cone(k, 90.4, 27.9);
}
