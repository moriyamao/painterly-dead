import type { Box, Pt } from './nav';
import type { Door } from './level';

function pushOut(b: Box, r: number, out: Pt) {
  const cx = Math.max(b.minX, Math.min(out.x, b.maxX));
  const cz = Math.max(b.minZ, Math.min(out.z, b.maxZ));
  let dx = out.x - cx, dz = out.z - cz;
  const d2 = dx * dx + dz * dz;
  if (d2 >= r * r) return;
  if (d2 > 1e-8) {
    const d = Math.sqrt(d2);
    out.x = cx + (dx / d) * r; out.z = cz + (dz / d) * r;
  } else {
    // centre is inside the box: leave through the nearest face
    const l = out.x - b.minX, rr = b.maxX - out.x, n = out.z - b.minZ, f = b.maxZ - out.z;
    const m = Math.min(l, rr, n, f);
    if (m === l) out.x = b.minX - r; else if (m === rr) out.x = b.maxX + r;
    else if (m === n) out.z = b.minZ - r; else out.z = b.maxZ + r;
  }
}

/** Resolve a circle against static boxes and non-open doors. Writes into out. */
export function collideCircle(x: number, z: number, r: number, colliders: Box[], doors: Door[], out: Pt) {
  out.x = x; out.z = z;
  for (let it = 0; it < 2; it++) {
    for (let i = 0; i < colliders.length; i++) {
      const b = colliders[i];
      if (b.minY > 1.6 || b.maxY < 0.25) continue;
      if (out.x < b.minX - r || out.x > b.maxX + r || out.z < b.minZ - r || out.z > b.maxZ + r) continue;
      pushOut(b, r, out);
    }
    for (let i = 0; i < doors.length; i++) {
      const d = doors[i];
      if (d.open && !d.barricaded && d.openAmt > 0.5) continue;
      pushOut(d.box, r, out);
    }
  }
}

/** Ray vs AABB (slab test). Returns distance along the ray or Infinity. */
export function rayBox(ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, b: Box): number {
  let t0 = 0, t1 = Infinity;
  const o = [ox, oy, oz], d = [dx, dy, dz];
  const mn = [b.minX, b.minY, b.minZ], mx = [b.maxX, b.maxY, b.maxZ];
  for (let a = 0; a < 3; a++) {
    if (Math.abs(d[a]) < 1e-9) {
      if (o[a] < mn[a] || o[a] > mx[a]) return Infinity;
    } else {
      let ta = (mn[a] - o[a]) / d[a], tb = (mx[a] - o[a]) / d[a];
      if (ta > tb) { const t = ta; ta = tb; tb = t; }
      if (ta > t0) t0 = ta;
      if (tb < t1) t1 = tb;
      if (t0 > t1) return Infinity;
    }
  }
  return t0;
}

function segBox(x0: number, z0: number, x1: number, z1: number, b: Box): boolean {
  let t0 = 0, t1 = 1;
  const dx = x1 - x0, dz = z1 - z0;
  if (Math.abs(dx) < 1e-9) { if (x0 < b.minX || x0 > b.maxX) return false; }
  else {
    let ta = (b.minX - x0) / dx, tb = (b.maxX - x0) / dx;
    if (ta > tb) { const t = ta; ta = tb; tb = t; }
    t0 = Math.max(t0, ta); t1 = Math.min(t1, tb);
    if (t0 > t1) return false;
  }
  if (Math.abs(dz) < 1e-9) { if (z0 < b.minZ || z0 > b.maxZ) return false; }
  else {
    let ta = (b.minZ - z0) / dz, tb = (b.maxZ - z0) / dz;
    if (ta > tb) { const t = ta; ta = tb; tb = t; }
    t0 = Math.max(t0, ta); t1 = Math.min(t1, tb);
    if (t0 > t1) return false;
  }
  return true;
}

/** True when something tall enough to hide a person lies between two floor points. */
export function sightBlocked(x0: number, z0: number, x1: number, z1: number, colliders: Box[], doors: Door[]): boolean {
  for (let i = 0; i < colliders.length; i++) {
    const b = colliders[i];
    if (b.maxY < 1.5 || b.minY > 1.4) continue;
    if (segBox(x0, z0, x1, z1, b)) return true;
  }
  for (let i = 0; i < doors.length; i++) {
    const d = doors[i];
    if (d.open && !d.barricaded && d.openAmt > 0.5) continue;
    if (segBox(x0, z0, x1, z1, d.box)) return true;
  }
  return false;
}
