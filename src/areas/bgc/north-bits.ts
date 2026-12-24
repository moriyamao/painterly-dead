import * as THREE from 'three';
import type { Level } from '../../level';
import type { Kit, Finish } from '../../interiors/kit';
import { boxGeo } from '../../materials';
import { dim, local, patch } from '../harbour-parts';
import { hash, type Blaze } from '../city-parts';
import { carBody, cyl, type CarKind, type CarState } from '../build';

/** Small things of the northern streets that stand in more than one place. Those with a hit box take the Level, the rest only the Kit. */
export type Way = '+x' | '-x' | '+z' | '-z';
export const HEAD: Record<Way, number> = { '+x': 0, '-x': Math.PI, '+z': -Math.PI / 2, '-z': Math.PI / 2 };
export const STONE = 0x8a867a, IRON = 0x2f3437, DARK = 0x1b1e20, STEEL = 0x5b6062, PALE = 0x9a978a, HOSE = 0x9c9070, BLOOD = 0x3a0c08;

/** A flat plate w by h standing on y and looking along +v of something drawn with `local`; `back` turns it round. For what would never be seen from the side. */
export const plate = (q: ReturnType<typeof local>, u: number, y: number, v: number, w: number, h: number, color: number, back = false, finish: Finish = 'flat', roll = 0) => q.geo(new THREE.PlaneGeometry(w, h).rotateZ(roll).rotateY(back ? Math.PI : 0), u, y + h / 2, v, color, finish);
/** Something flat on the ground, turned by `ry`. */
export const flat = (k: Kit, x: number, y: number, z: number, w: number, d: number, color: number, ry = 0, finish: Finish = 'flat') => k.add(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), x, y, z, color, finish, { ry });
/** A straight bar between two points. */
export function rod(k: Kit, a: number[], b: number[], w: number, color: number, finish: Finish = 'flat', h = w) {
  const [dx, dy, dz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(dx, dy, dz);
  k.add(boxGeo(w, h, l + w * 0.5), (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, color, finish, { ry: Math.atan2(dx, dz), rx: -Math.asin(dy / l) });
}
/** A car with its nose to `way`. An open one stands as its driver left it, his door on the left. */
export function auto(L: Level, x: number, z: number, way: Way, color: number, kind: CarKind = 'sedan', state: CarState = 'shut', turn = 0) {
  const X = way[1] === 'x', w = X ? 4.2 : 1.8, d = X ? 1.8 : 4.2;
  // Drawn plain, with the few lines that show from the pavement put back: there are many of them.
  carBody(L.kit, x, z, HEAD[way] + turn, color, kind, state, 2 * Math.floor(Math.abs(x + z)), false);
  const q = local(L.kit, x, z, HEAD[way] + turn); for (const s of [-1, 1]) { for (const u of [-1.3, 1.3]) plate(q, u, 0.22, s * 0.912, 0.25, 0.25, 0x7f8688, s < 0, 'flat', 0.78); if (state === 'shut') { plate(q, -0.32, 0.42, s * 0.907, 0.03, 0.55, dim(color, 0.4), s < 0); plate(q, 0.62, 0.42, s * 0.907, 0.03, 0.55, dim(color, 0.4), s < 0); plate(q, 0.05, 0.84, s * 0.907, 0.18, 0.045, 0x9aa0a0, s < 0); } }
  L.shade.under(x, z, w, d, 0.6, 0.28); L.solid(x - w / 2, x + w / 2, kind === 'van' ? 2 : 1.55, z - d / 2, z + d / 2);
}
/** The same burnt out, and burning still if `on`. `van` is the tall kind. */
export function burnt(L: Level, fires: Blaze[], x: number, z: number, way: Way, on: boolean, van = false, turn = 0.04) {
  const X = way[1] === 'x', w = X ? 4.4 : 1.9, d = X ? 1.9 : 4.4, s = way[0] === '+' ? 1.2 : -1.2;
  carBody(L.kit, x, z, HEAD[way] + turn, 0x565248, van ? 'van' : 'sedan', 'burnt', Math.floor(Math.abs(x + z)), false); patch(L.kit, x - w / 2 - 0.9, x + w / 2 + 0.9, z - d / 2 - 0.9, z + d / 2 + 0.9, 0x111112, 0.012); L.shade.under(x, z, w, d, 0.7, 0.25); L.solid(x - w / 2, x + w / 2, van ? 2.2 : 1.6, z - d / 2, z + d / 2);
  if (on) fires.push({ x: x + (X ? s : 0), y: 0.85, z: z + (X ? 0 : s), w: 1.4, size: van ? 4 : 2.9, lit: true, smoke: true, out: false, turn: !X }, { x: x - (X ? s * 0.3 : 0), y: 1.1, z: z - (X ? 0 : s * 0.3), w: 1, size: 1.8, lit: false, smoke: false, out: false, turn: !X });
}
/** Tyre marks: two dark lines from a to b. */
export function skid(k: Kit, a: [number, number], b: [number, number], y = 0.008) {
  const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz), q = local(k, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, -Math.atan2(dz, dx));
  for (const v of [-0.72, 0.72]) q.geo(new THREE.PlaneGeometry(l, 0.2).rotateX(-Math.PI / 2), 0, y, v, 0x131415, 'grunge');
}
export function glassBits(k: Kit, x: number, z: number, r: number, n = 12) { for (let i = 0; i < n; i++) flat(k, x + (hash(i, x) - 0.5) * r * 2, 0.018, z + (hash(z, i) - 0.5) * r * 2, 0.06 + hash(i, 4) * 0.1, 0.06 + hash(i, 6) * 0.07, 0x8fa9b4, i); }

/** A tree in the pavement with an iron grate round its foot. */
export function gratedTree(L: Level, x: number, z: number, h = 3.4) {
  const k = L.kit; patch(k, x - 0.75, x + 0.75, z - 0.75, z + 0.75, 0x77746a, 0.01); patch(k, x - 0.68, x + 0.68, z - 0.68, z + 0.68, 0x25282a, 0.015);
  for (const s of [-0.5, -0.25, 0.25, 0.5]) patch(k, x + s - 0.04, x + s + 0.04, z - 0.6, z + 0.6, 0x4a4f50, 0.021);
  const s = Math.floor(x * 3 + z * 7), bark = 0x4a3a2c, big = 1.02 + hash(s, 1) * 0.3; cyl(k, x, 0, z, 0.22, 0.13, h + 0.3, bark, 'wood', 6, 1, 1.6); for (let i = 0; i < 2; i++) { const a = hash(s, i + 4) * 2 + i * 2.8; rod(k, [x, h * 0.72, z], [x + Math.sin(a) * 0.9, h + 0.7, z + Math.cos(a) * 0.9], 0.09, bark); }
  // A crown of four masses, darker below.
  [[0, 1.15, 0, 1.4], [0.95, 0.55, 0.35, 1.05], [-0.8, 0.6, 0.6, 1.05], [0.05, 0.6, -1.0, 1.1]].forEach(([a, b, c, r], i) => { const g = new THREE.IcosahedronGeometry(r * big, 1), p = g.attributes.position; for (let j = 0; j < p.count; j++) { const [u, v, w] = [p.getX(j), p.getY(j), p.getZ(j)], n = 1 + 0.16 * Math.sin(u * 5 + s + i) * Math.cos(w * 4.4 - i) + 0.1 * Math.sin(v * 7 + s); p.setXYZ(j, u * n, v * n * 0.82, w * n); } g.computeVertexNormals(); k.add(g, x + a * big, h + b * big, z + c * big, i ? [0x35492c, 0x3b5030][i % 2] : [0x56703c, 0x64803f, 0x4c6838][Math.abs(s) % 3], 'grunge'); });
  L.solid(x - 0.22, x + 0.22, h, z - 0.22, z + 0.22); L.shade.under(x, z, 1, 1, 1.5, 0.45);
}
/** A stone trough with clipped shrubs. */
export function planter(L: Level, x: number, z: number, w: number, d: number, tall = 0.55) {
  const k = L.kit, X = w > d, len = Math.max(w, d), n = Math.max(2, Math.round(len / 1.1));
  k.box(x, 0, z, w - 0.08, 0.08, d - 0.08, 0x4b4943, 'grunge'); k.box(x, 0.08, z, w, 0.44, d, STONE, 'ashlar'); k.box(x, 0.52, z, w + 0.06, 0.06, d + 0.06, 0x9c978a, 'grunge'); k.box(x, 0.56, z, w - 0.24, 0.035, d - 0.24, 0x2c2a20, 'grunge');
  for (let i = 0; i < n; i++) { const t = (i + 0.5) / n * (len - 0.3) - (len - 0.3) / 2, h = tall * (0.82 + hash(i, x + z) * 0.36); k.rings(x + (X ? t : 0), 0.55, z + (X ? 0 : t), [[0, 0.62, 0.5], [h * 0.35, (X ? len / n : w) * 1.02, (X ? d : len / n) * 1.02], [h * 0.8, (X ? len / n : w) * 0.86, (X ? d : len / n) * 0.86], [h, 0.3, 0.26]], [0x35492c, 0x3f5531, 0x4a603a][Math.floor(hash(i, z) * 3)], 'grunge', 0.5, { ry: (hash(z, i) - 0.5) * 0.3 }); }
  L.solid(x - w / 2, x + w / 2, 0.55 + tall * 0.8, z - d / 2, z + d / 2); L.shade.under(x, z, w, d, 0.5, 0.4);
}
/** A park bench for a pavement that runs north and south. `face`: which way along x a sitter looks. */
export function bench(L: Level, x: number, z: number, face: 1 | -1, len = 1.8) {
  const q = local(L.kit, x, z, face * Math.PI / 2), wood = 0x5a4430;
  for (const v of [-0.19, 0, 0.19]) q.box(0, 0.42, v, len, 0.05, 0.15, wood, 'planks'); for (const y of [0.56, 0.76]) q.box(0, y, -0.24, len, 0.14, 0.05, wood, 'planks');
  for (const u of [-len / 2 + 0.2, len / 2 - 0.2]) { q.box(u, 0, 0.18, 0.07, 0.42, 0.07, IRON); q.box(u, 0, -0.18, 0.07, 0.92, 0.07, IRON); q.box(u, 0.36, 0, 0.07, 0.06, 0.42, IRON); }
  L.solid(x - 0.28, x + 0.28, 0.93, z - len / 2, z + len / 2); L.shade.under(x, z, 0.6, len, 0.3, 0.5);
}
export function bin(L: Level, x: number, z: number) {
  const k = L.kit; k.rings(x, 0, z, [[0, 0.42, 0.42], [0.06, 0.48, 0.48], [0.78, 0.52, 0.52], [0.86, 0.56, 0.56], [0.92, 0.5, 0.5]], 0x34393b, 'grunge', 0.4); k.box(x, 0.93, z, 0.3, 0.01, 0.3, 0x0c0d0e); k.box(x, 0.6, z, 0.535, 0.07, 0.535, 0x7a7a70);
  L.solid(x - 0.27, x + 0.27, 0.92, z - 0.27, z + 0.27); L.shade.under(x, z, 0.5, 0.5, 0.3, 0.5);
}
export function bollards(L: Level, at: [number, number][]) { for (const [x, z] of at) { cyl(L.kit, x, 0, z, 0.11, 0.1, 0.92, 0x3a3f42, 'grunge', 7); cyl(L.kit, x, 0.66, z, 0.115, 0.115, 0.08, PALE, 'flat', 7); L.solid(x - 0.11, x + 0.11, 0.94, z - 0.11, z + 0.11); } }
/** A road cone, standing or knocked over the way `ry` points. */
export function cone(k: Kit, x: number, z: number, down?: number) {
  const c = 0x9a4a1e;
  if (down === undefined) { k.box(x, 0, z, 0.4, 0.04, 0.4, 0x25221e); cyl(k, x, 0.04, z, 0.15, 0.03, 0.66, c, 'grunge', 7); cyl(k, x, 0.32, z, 0.1, 0.075, 0.13, PALE, 'flat', 7); return; }
  const q = local(k, x, z, down); q.box(-0.34, 0, 0, 0.04, 0.4, 0.4, 0x25221e); q.geo(new THREE.CylinderGeometry(0.03, 0.15, 0.66, 7).rotateZ(-Math.PI / 2 - 0.18), 0, 0.12, 0, c, 'grunge'); q.geo(new THREE.CylinderGeometry(0.075, 0.1, 0.13, 7).rotateZ(-Math.PI / 2 - 0.18), 0, 0.12, 0, PALE);
}
/** A suitcase: upright on its wheels, or flat on its side. */
export function suitcase(k: Kit, x: number, z: number, ry: number, color: number, h = 0.62, flat = false) {
  const q = local(k, x, z, ry);
  if (flat) { q.box(0, 0.02, 0, h, 0.24, 0.44, color, 'fabric'); q.box(0, 0.06, 0.225, h * 0.96, 0.02, 0.02, DARK); q.box(h / 2 + 0.03, 0.12, 0, 0.05, 0.04, 0.2, DARK); return; }
  q.box(0, 0.05, 0, 0.44, h, 0.25, color, 'fabric'); for (const y of [0.25, 0.7]) q.box(0, 0.05 + h * y, 0, 0.45, 0.025, 0.262, dim(color, 0.6)); for (const u of [-0.16, 0.16]) { q.box(u, 0, 0, 0.05, 0.06, 0.2, DARK); q.box(u * 0.7, 0.05 + h, 0, 0.02, 0.3, 0.02, 0x8a8f8c); } q.box(0, 0.35 + h, 0, 0.26, 0.03, 0.03, DARK);
}
/** An open case with clothes pulled out of it. */
export function spilt(k: Kit, x: number, z: number, ry: number, color: number) {
  const q = local(k, x, z, ry); q.box(0, 0.012, 0, 0.66, 0.13, 0.46, color, 'fabric'); q.box(0, 0.142, 0, 0.58, 0.01, 0.38, 0x24201d); q.box(0, 0.14, -0.33, 0.66, 0.44, 0.1, color, 'fabric', -0.35);
  [[0.1, 0.12, 0.3, 0.26, 0x8f8a78], [-0.14, 0.03, 0.28, 0.3, 0x4a5866], [0.32, 0.5, 0.5, 0.3, 0x6b4a40], [-0.45, 0.42, 0.4, 0.34, 0x7d7f78]].forEach(([u, v, w, d, c], i) => q.geo(boxGeo(w, 0.04, d).rotateY(i * 0.8), u, i < 2 ? 0.17 : 0.03, v, c, 'fabric'));
}
export function crate(L: Level, x: number, z: number, w = 0.8, h = 0.5, d = 0.6, color = 0x565a40) {
  const k = L.kit; k.box(x, 0, z, w, h, d, color, 'planks'); for (const s of [-1, 1]) { k.box(x + s * (w / 2 - 0.09), 0, z, 0.07, h + 0.015, d + 0.03, dim(color, 0.65), 'grunge'); } k.box(x, h * 0.62, z, w + 0.02, 0.03, d + 0.02, dim(color, 0.6)); L.solid(x - w / 2, x + w / 2, h, z - d / 2, z + d / 2); L.shade.under(x, z, w, d, 0.3, 0.5);
}
/** Rails to lock bikes to, a few still there. The row runs along z. */
export function bikes(L: Level, x: number, z: number, n: number, left: number[]) {
  const k = L.kit;
  for (let i = 0; i < n; i++) {
    const t = z + (i - (n - 1) / 2) * 0.9; for (const s of [-0.36, 0.36]) k.box(x + s, 0, t, 0.05, 0.78, 0.05, 0x7f8688); k.box(x, 0.76, t, 0.77, 0.05, 0.05, 0x7f8688);
    if (!left.includes(i)) continue;
    const c = [0x3f5a63, 0x6a3a34, 0x30343a][i % 3], v = t + 0.13; for (const s of [-0.5, 0.5]) k.add(new THREE.TorusGeometry(0.31, 0.024, 3, 11), x + s, 0.33, v, 0x17181a);
    for (const [a, b] of [[[-0.5, 0.33], [-0.16, 0.68]], [[-0.16, 0.68], [0.36, 0.72]], [[-0.1, 0.3], [0.38, 0.7]], [[-0.5, 0.33], [-0.1, 0.3]], [[-0.2, 0.84], [-0.1, 0.3]], [[0.5, 0.33], [0.34, 0.96]]]) rod(k, [x + a[0], a[1], v], [x + b[0], b[1], v], 0.035, c);
    k.box(x - 0.21, 0.84, v, 0.24, 0.05, 0.12, 0x1a1a1a); k.box(x + 0.34, 0.95, v, 0.04, 0.03, 0.5, 0x7f8688);
  }
  L.solid(x - 0.45, x + 0.45, 0.8, z - (n - 1) * 0.45 - 0.05, z + (n - 1) * 0.45 + 0.05);
}
/** Marked parking: a line at each end of a bay and a tick along the kerb. `out` is the side of the road the bays reach to. */
export function bays(k: Kit, kerb: number, out: 1 | -1, z0: number, n: number, len = 5.4) { for (let i = 0; i <= n; i++) { const z = z0 + i * len; patch(k, Math.min(kerb, kerb + out * 2.1), Math.max(kerb, kerb + out * 2.1), z - 0.05, z + 0.05, 0x8f8c7c, -0.008); patch(k, kerb + out * 2.1 - 0.05, kerb + out * 2.1 + 0.05, z - 0.45, z + 0.45, 0x8f8c7c, -0.004); } }
/** A white arrow in a lane, its head to +z or -z. */
export function arrow(k: Kit, x: number, z: number, s: 1 | -1) { patch(k, x - 0.09, x + 0.09, z - 1.1, z + 0.9, 0x8f8c7c, -0.008); const g = new THREE.BufferGeometry(), t = z + s * 1.7, f = z + s * 0.6; g.setAttribute('position', new THREE.Float32BufferAttribute(s > 0 ? [x - 0.38, 0, f, x, 0, t, x + 0.38, 0, f] : [x + 0.38, 0, f, x, 0, t, x - 0.38, 0, f], 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 0.5, 1, 1, 0], 2)); g.computeVertexNormals(); k.add(g, 0, -0.004, 0, 0x8f8c7c, 'grunge'); }
/** Drains against the kerb, and a lid in the road. */
export function drain(k: Kit, x: number, z: number) { k.box(x, -0.03, z, 0.42, 0.034, 0.75, 0x1a1c1d); for (let i = 0; i < 3; i++) patch(k, x - 0.18, x + 0.18, z - 0.26 + i * 0.22, z - 0.18 + i * 0.22, 0x4a4e4e, 0.01); }
export function lid(k: Kit, x: number, z: number) { cyl(k, x, -0.03, z, 0.38, 0.38, 0.032, 0x3a3d3e, 'grunge', 14); cyl(k, x, -0.02, z, 0.3, 0.3, 0.03, 0x2b2e2f, 'planks', 14); }
/** Steel cabinet by the kerb for the traffic lights or the telephones, its doors to the street. */
export function cabinet(L: Level, x: number, z: number, face: 1 | -1, w = 1.1) {
  const k = L.kit; k.box(x, 0, z, 0.5, 0.1, w + 0.08, 0x77746a, 'grunge'); k.box(x, 0.1, z, 0.42, 1.15, w, 0x56605a, 'grunge'); k.box(x, 1.25, z, 0.5, 0.06, w + 0.08, 0x465049, 'grunge'); k.box(x + face * 0.215, 0.16, z, 0.01, 1.02, 0.02, DARK); for (const s of [-1, 1]) for (let i = 0; i < 3; i++) k.box(x + face * 0.215, 0.95 + i * 0.07, z + s * w * 0.24, 0.012, 0.025, w * 0.3, 0x2c322e);
  L.solid(x - 0.25, x + 0.25, 1.3, z - w / 2 - 0.04, z + w / 2 + 0.04); L.shade.under(x, z, 0.5, w, 0.3, 0.5);
}
/** A blue P on a post. */
export function parking(k: Kit, x: number, z: number) { cyl(k, x, 0, z, 0.035, 0.035, 2.5, STEEL, 'flat', 6); for (const s of [-1, 1]) { k.box(x, 2, z + s * 0.022, 0.44, 0.5, 0.03, 0x2c4a6e, 'grunge'); k.box(x - s * 0.08, 2.08, z + s * 0.04, 0.06, 0.34, 0.01, 0xb9b8a8); k.box(x + s * 0.02, 2.36, z + s * 0.04, 0.2, 0.06, 0.01, 0xb9b8a8); k.box(x + s * 0.02, 2.21, z + s * 0.04, 0.2, 0.06, 0.01, 0xb9b8a8); k.box(x + s * 0.11, 2.24, z + s * 0.04, 0.05, 0.16, 0.01, 0xb9b8a8); } }
/** Yellow triangle with a black bolt: live parts. `face` is the way it looks. */
export function danger(k: Kit, x: number, y: number, z: number, face: Way, s = 0.36) {
  const ry = { '+z': 0, '-z': Math.PI, '+x': Math.PI / 2, '-x': -Math.PI / 2 }[face], q = local(k, x, z, ry);
  q.geo(new THREE.CylinderGeometry(s * 0.6, s * 0.6, 0.02, 3).rotateX(Math.PI / 2).rotateZ(Math.PI), 0, y, 0, 0x141414); q.geo(new THREE.CylinderGeometry(s * 0.48, s * 0.48, 0.024, 3).rotateX(Math.PI / 2).rotateZ(Math.PI), 0, y, 0.004, 0xb08a22);
  q.box(0.015, y + 0.01, 0.018, 0.045, s * 0.32, 0.01, 0x141414, 'flat', 0, -0.35); q.box(-0.015, y - s * 0.2, 0.018, 0.045, s * 0.32, 0.01, 0x141414, 'flat', 0, -0.35);
}
/** Lengths of hose lying slack along the way given. Flat, for there is no water in it. */
export function hose(k: Kit, pts: [number, number][], y = 0.01, w = 0.13, color = HOSE) {
  const c = new THREE.CatmullRomCurve3(pts.map(([x, z]) => new THREE.Vector3(x, 0, z))), n = Math.round(c.getLength() / 1.05), p = c.getSpacedPoints(n);
  for (let i = 0; i < n; i++) flat(k, (p[i].x + p[i + 1].x) / 2, y + 0.03 + (i % 2) * 0.004, (p[i].z + p[i + 1].z) / 2, w, p[i].distanceTo(p[i + 1]) + 0.05, i % 9 === 4 ? dim(color, 0.8) : color, Math.atan2(p[i + 1].x - p[i].x, p[i + 1].z - p[i].z), 'fabric');
}
/** Hose rolled up, on its side or on edge. */
export function roll(k: Kit, x: number, y: number, z: number, r = 0.24, flat = true, color = HOSE) { for (const [a, b] of [[r, 0.13], [r * 0.5, 0.145]]) { const g = new THREE.CylinderGeometry(a, a, b, a === r ? 11 : 7); if (!flat) g.rotateZ(Math.PI / 2); k.add(g, x, y + (flat ? 0.07 : r), z, a === r ? color : dim(color, 0.6), 'fabric'); } }
export function helmet(k: Kit, x: number, y: number, z: number, color: number, tilt = 0) { k.rings(x, y, z, [[0, 0.36, 0.44], [0.03, 0.34, 0.42], [0.035, 0.24, 0.3], [0.13, 0.22, 0.27], [0.19, 0.1, 0.13]], color, 'grunge', 0.5, { rx: tilt }); k.box(x, y + 0.13, z, 0.03, 0.08, 0.2, dim(color, 0.6), 'flat', { rx: tilt }); }
/** Barrier boards, red and white, on two feet each. Along x or z. */
export function boards(L: Level, x0: number, z0: number, x1: number, z1: number) {
  const k = L.kit, X = Math.abs(x1 - x0) > Math.abs(z1 - z0), len = X ? x1 - x0 : z1 - z0, n = Math.max(1, Math.round(len / 2)), l = len / n;
  for (let i = 0; i < n; i++) { const q = local(k, X ? x0 + (i + 0.5) * l : x0, X ? z0 : z0 + (i + 0.5) * l, X ? 0 : Math.PI / 2); for (const u of [-l / 2 + 0.2, l / 2 - 0.2]) { q.box(u, 0, 0, 0.12, 0.09, 0.62, 0x25282a); q.box(u, 0.09, 0, 0.05, 0.95, 0.05, 0x8a8a80); } for (const y of [0.35, 0.78]) { q.box(0, y, 0.03, l - 0.12, 0.2, 0.03, 0xa39f92, 'grunge'); for (let j = 0; j < 3; j++) { plate(q, -l / 2 + 0.35 + j * (l - 0.35) / 3, y, 0.051, 0.26, 0.2, 0x8a2f22, false, 'grunge'); plate(q, -l / 2 + 0.35 + j * (l - 0.35) / 3, y, 0.009, 0.26, 0.2, 0x8a2f22, true, 'grunge'); }; } }
  L.solid(Math.min(x0, x1) - (X ? 0 : 0.1), Math.max(x0, x1) + (X ? 0 : 0.1), 1, Math.min(z0, z1) - (X ? 0.1 : 0), Math.max(z0, z1) + (X ? 0.1 : 0));
}
/** Chunks of a fallen floor, small enough to step over. */
export function chunks(k: Kit, x0: number, x1: number, z0: number, z1: number, n: number, seed: number) { for (let i = 0; i < n; i++) { const s = 0.18 + hash(i, seed) ** 2 * 0.6; k.box(x0 + hash(i, seed + 1) * (x1 - x0), -0.04, z0 + hash(i, seed + 2) * (z1 - z0), s, 0.08 + s * 0.28, s * 0.7, [0x6b675d, 0x565349, 0x7a756a][i % 3], 'grunge', { ry: hash(seed, i) * 3, rx: (hash(i, 8) - 0.5) * 0.5 }); } }
