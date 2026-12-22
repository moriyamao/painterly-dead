import { CORE, RISE, TOP } from '../floors';
import type { Level } from '../level';

/**
 * The switchback stair, drawn whole in every storey's copy: one turn below the floor and one above.
 * The copies must look the same from the landing, because that is where a climber changes storey.
 */
export function buildStairs(L: Level, floor: number) {
  const k = L.kit, { x0, x1, z0, mid, landing, foot } = CORE, front = CORE.z1;
  const RISER = 0x464b48, TREAD = 0x85816f, OLIVE = 0x3f4631, BONE = 0x79756a, LINE = 0x9a937c, UNDER = 0x26292b;
  const low = floor ? -RISE : 0, high = floor === TOP ? RISE : RISE * 2;
  // Side walls run through the floors. The hit boxes do too, so nobody sees or shoots through them from the landing.
  const wall = (a: number, b: number, c: number, d: number, liner: () => void) => { L.colliders.push({ minX: a, maxX: b, minY: -3, maxY: 6, minZ: c, maxZ: d }); liner(); };
  const skin = (x: number, z: number, w: number, d: number) => {
    for (let y = low; y < high; y += RISE) {
      k.box(x, y, z, w, 1.1, d, OLIVE, 'tiles'); k.box(x, y + 1.1, z, w + 0.02, 0.08, d + 0.02, LINE); k.box(x, y + 1.18, z, w, RISE - 1.18, d, BONE, 'grunge');
    }
  };
  const depth = front - z0;
  wall(34.1, x0, 4, front, () => skin(34.2, (4 + front) / 2, 0.2, front - 4));
  wall(mid - 0.1, mid + 0.1, landing, front, () => skin(mid, (landing + front) / 2, 0.2, front - landing));
  skin((x0 + x1) / 2, z0 + 0.05, x1 - x0, 0.1); skin(x1 + 0.05, z0 + depth / 2, 0.1, depth);
  // The same tile, flat on the outer wall, carries on over the clear landing to where each hall's own finish begins.
  if (floor) { const z = front + 1; k.box(37.895, 0, z, 0.012, 1.1, 2, OLIVE, 'tiles'); k.box(37.893, 1.1, z, 0.02, 0.08, 2, LINE); k.box(37.895, 1.18, z, 0.012, RISE - 1.18, 2, BONE, 'grunge'); }

  const flight = (x: number, w: number, base: number, up: boolean) => {
    const n = 10, run = (foot - landing) / n, rise = RISE / 2 / n;
    for (let i = 0; i < n; i++) {
      const z = up ? foot - run * (i + 0.5) : landing + run * (i + 0.5), y = base + rise * (i + 1);
      k.box(x, y - 0.3, z, w, 0.26, run, RISER, 'grunge'); k.box(x, y - 0.04, z, w, 0.04, run + 0.02, TREAD);
    }
    // handrail on the outer wall, parallel to the steps
    const side = x < mid ? x0 + 0.07 : x1 - 0.07, slope = Math.atan2(RISE / 2, foot - landing) * (up ? 1 : -1);
    k.box(side, base + RISE / 4 + 0.87, (foot + landing) / 2, 0.06, 0.07, Math.hypot(RISE / 2, foot - landing), 0x4a3222, 'planks', { rx: slope });
  };
  const west = [(x0 + mid - 0.1) / 2, mid - 0.1 - x0] as const, east = [(mid + 0.1 + x1) / 2, x1 - mid - 0.1] as const;
  for (let base = low; base <= (floor === TOP ? -RISE : RISE); base += RISE) {
    flight(...west, base, true);
    k.box((x0 + x1) / 2, base + RISE / 2 - 0.25, (z0 + landing) / 2, x1 - x0, 0.21, landing - z0, UNDER, 'grunge'); k.box((x0 + x1) / 2, base + RISE / 2 - 0.04, (z0 + landing) / 2, x1 - x0, 0.04, landing - z0, TREAD);
    if (base < RISE) flight(...east, base + RISE / 2, false);
  }
  // Storey number on the landing wall, one flight up and one flight down.
  const digit = (n: number, y: number) => {
    const on = [0b1110111, 0b0100100, 0b1011101, 0b1101101, 0b0101110][n], h = 0.26, z = z0 + 0.115, x = mid;
    k.box(x, y - 0.42, z - 0.005, 0.62, 0.84, 0.01, 0x2a3f3d);
    const bar = (bit: number, dx: number, dy: number, w: number, t: number) => { if (on >> bit & 1) k.box(x + dx, y + dy - t / 2, z + 0.006, w, t, 0.012, 0xd8ccb0); };
    bar(0, 0, h, 0.3, 0.06); bar(3, 0, 0, 0.3, 0.06); bar(6, 0, -h, 0.3, 0.06);
    bar(1, -0.13, h / 2, 0.06, h); bar(2, 0.13, h / 2, 0.06, h); bar(4, -0.13, -h / 2, 0.06, h); bar(5, 0.13, -h / 2, 0.06, h);
  };
  for (let base = low; base <= (floor === TOP ? -RISE : 0); base += RISE) digit(floor + 2 + base / RISE, base + RISE / 2 + 1.75);
  if (floor === 0) {
    // Below the first flight is a locked cupboard.
    L.box(mid + 0.1, 37.9, 0, 3, front - 0.1, front, L.stairWall); k.box((mid + 0.1 + x1) / 2, 0, front + 0.02, 0.9, 2, 0.04, 0x4a4f45, 'planks'); k.box(36.62, 1, front + 0.05, 0.06, 0.12, 0.04, 0xa88a4a);
  }
  if (floor === TOP) {
    // The way on up is bricked with furniture: wardrobe, table on end, mattress.
    L.solid(x0, mid - 0.1, 2.6, foot - 0.75, foot + 0.05);
    k.box(west[0] - 0.36, 0, foot - 0.36, 0.86, 2.05, 0.6, 0x4a3222, 'planks'); k.box(west[0] + 0.42, 0, foot - 0.4, 0.66, 1.5, 0.1, 0x7a5a38, 'planks', { rx: 0.12 });
    k.soft(west[0] + 0.1, 1.5, foot - 0.36, 1.3, 0.24, 0.7, 0x8d8670, 'fabric', 0.06, { rz: 0.16 });
  }
}
