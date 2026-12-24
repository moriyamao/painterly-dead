import * as THREE from 'three';
import type { Level } from '../../level';
import type { Finish, Kit } from '../../interiors/kit';
import { YAW, dim, local, puddle, type Face } from '../harbour-parts';
import { hash } from '../city-parts';
import { cyl, light } from '../build';

/** Furniture of the hotel. `face` is the way a thing looks: its own right is u, and v runs out in front of it. */
export const WALNUT = 0x4a3222, BRASS = 0xa88b4a, STONE = 0xb3a58c, GREEN = 0x35433b, WINE = 0x5a2226, SHEET = 0x9a978c, SCRUBS = 0x4f7a78, DRIED = 0x3a0c08, DARKRED = 0x240705;
export type Q = ReturnType<typeof local>;
/** Something standing at (x, z), its hit box square to the walls. `w` along u, `d` along v, both about the middle. */
export function stand(L: Level, x: number, z: number, face: Face, w = 0, h = 0, d = 0): Q {
  if (w) { const [a, b] = face[1] === 'z' ? [w / 2, d / 2] : [d / 2, w / 2]; L.solid(x - a, x + a, h, z - b, z + b); }
  return local(L.kit, x, z, YAW[face]);
}
/** A cushion turned with the thing it belongs to. */
export function pad(k: Kit, q: Q, face: Face, u: number, y: number, v: number, w: number, h: number, d: number, c: number, bevel = 0.05) {
  const [x, z] = q.at(u, v), side = face[1] === 'x'; k.soft(x, y, z, side ? d : w, h, side ? w : d, c, 'fabric', bevel);
}
/** A lamp of the hotel: what gives the light and the thing one sees it come from. */
export const shine = (L: Level, x: number, y: number, z: number, color: number, reach: number, level: number) => L.city.lights.push({ x, y, z, color, reach, level });

/** A wall 0.2 thick with ways through it 2.4 high: [middle, width]. */
export function partition(L: Level, axis: 'x' | 'z', c: number, from: number, to: number, high: number, color: number, gaps: [number, number][] = [], finish: Finish = 'grunge') {
  const k = L.kit, X = axis === 'x';
  const put = (a: number, b: number, y0: number) => { if (b - a < 0.02) return; const m = (a + b) / 2, l = b - a; k.box(X ? m : c, y0, X ? c : m, X ? l : 0.2, high - y0, X ? 0.2 : l, color, finish); if (!y0) L.solid(X ? a : c - 0.1, X ? b : c + 0.1, high, X ? c - 0.1 : a, X ? c + 0.1 : b); };
  let cur = from; for (const [g, w] of gaps) {
    put(cur, g - w / 2, 0); put(g - w / 2, g + w / 2, 2.4); cur = g + w / 2;
    // A frame of dark wood in the opening, and a brass strip on the floor.
    for (const s of [-1, 1]) k.box(X ? g + s * (w / 2 - 0.03) : c, 0, X ? c : g + s * (w / 2 - 0.03), X ? 0.06 : 0.3, 2.4, X ? 0.3 : 0.06, WALNUT, 'wood'); k.box(X ? g : c, 2.34, X ? c : g, X ? w + 0.24 : 0.3, 0.16, X ? 0.3 : w + 0.24, WALNUT, 'wood'); k.box(X ? g : c, 0.01, X ? c : g, X ? w : 0.16, 0.018, X ? 0.16 : w, BRASS);
  }
  put(cur, to, 0);
}
/** Two leaves that nobody will open again. */
export function shutDoors(L: Level, face: Face, x: number, z: number, w: number, color = WALNUT) {
  const q = stand(L, x, z, face); q.box(0, 2.3, 0.02, w + 0.3, 0.16, 0.1, dim(color, 0.7), 'wood'); for (const s of [-1, 1]) { q.box(s * (w / 2 + 0.07), 0, 0.02, 0.14, 2.3, 0.1, dim(color, 0.7), 'wood'); q.box(s * w / 4, 0.02, 0.01, w / 2 - 0.02, 2.28, 0.06, color, 'wood'); for (const [y, h] of [[0.25, 0.75], [1.2, 0.9]]) q.box(s * w / 4, y, 0.045, w / 2 - 0.3, h, 0.02, dim(color, 1.25), 'wood'); q.box(s * 0.09, 0.95, 0.07, 0.04, 0.34, 0.05, BRASS); }
}
export function lift(L: Level, x: number, z: number, face: Face) {
  const q = stand(L, x, z, face); q.box(0, 0, 0.03, 1.7, 2.75, 0.06, 0x8a7d66, 'stone'); for (const s of [-1, 1]) { q.box(s * 0.31, 0.02, 0.07, 0.6, 2.2, 0.03, 0x6e675a, 'grunge'); q.box(s * 0.31, 0.3, 0.09, 0.42, 1.6, 0.012, 0x7d7566, 'grunge'); q.box(s * 0.66, 0, 0.08, 0.1, 2.3, 0.08, BRASS); }
  q.box(0, 2.22, 0.08, 1.42, 0.1, 0.08, BRASS); q.box(0, 2.42, 0.07, 0.5, 0.16, 0.05, 0x14120f); q.box(0, 0.02, 0.085, 0.02, 2.2, 0.012, 0x0c0b0a); q.box(1.02, 1, 0.03, 0.16, 0.34, 0.03, BRASS); for (const y of [1.08, 1.2]) q.box(1.02, y, 0.05, 0.06, 0.06, 0.02, 0x2a2620);
}
export function sofa(L: Level, x: number, z: number, face: Face, w: number, color: number, d = 0.9) {
  const k = L.kit, q = stand(L, x, z, face, w, 0.82, d), n = Math.max(1, Math.round((w - 0.4) / 0.7)), c = (w - 0.4) / n;
  q.box(0, 0, 0, w - 0.14, 0.1, d - 0.14, WALNUT, 'wood'); q.box(0, 0.1, 0, w, 0.2, d, dim(color, 0.8), 'fabric'); pad(k, q, face, 0, 0.28, -d / 2 + 0.13, w, 0.54, 0.26, color, 0.07);
  for (const s of [-1, 1]) pad(k, q, face, s * (w / 2 - 0.1), 0.28, 0.02, 0.2, 0.32, d - 0.04, color); for (let i = 0; i < n; i++) { const u = (i + 0.5 - n / 2) * c; pad(k, q, face, u, 0.29, 0.1, c - 0.02, 0.18, d - 0.26, dim(color, 1.12)); pad(k, q, face, u, 0.46, -d / 2 + 0.33, c - 0.04, 0.34, 0.16, dim(color, 1.12)); }
}
/** Low or dining table on four legs. */
export function table(L: Level, x: number, z: number, w: number, h: number, d: number, top = WALNUT, leg = BRASS) {
  const k = L.kit; L.solid(x - w / 2, x + w / 2, h, z - d / 2, z + d / 2); k.box(x, h - 0.06, z, w, 0.06, d, top, 'wood'); for (const a of [-1, 1]) for (const b of [-1, 1]) k.box(x + a * (w / 2 - 0.07), 0, z + b * (d / 2 - 0.07), 0.05, h - 0.06, 0.05, leg);
}
export function chair(L: Level, x: number, z: number, face: Face, color = WINE, solid = true, y = 0) {
  const k = L.kit, q = stand(L, x, z, face, solid ? 0.46 : 0, 0.92, 0.48); for (const s of [-0.2, 0.2]) { q.box(s, y, -0.2, 0.04, 0.95, 0.04, BRASS); q.box(s, y, 0.2, 0.04, 0.44, 0.04, BRASS); } pad(k, q, face, 0, y + 0.43, 0, 0.46, 0.08, 0.46, color, 0.03); pad(k, q, face, 0, y + 0.58, -0.2, 0.42, 0.38, 0.07, color, 0.03);
}
/** A case on its feet, or on its side when `flat`. */
export function suitcase(k: Kit, x: number, y: number, z: number, face: Face, w: number, h: number, d: number, c: number, handle = 0.3) {
  const q = local(k, x, z, YAW[face]); pad(k, q, face, 0, y + 0.04, 0, w, h, d, c, 0.05); q.box(0, y + 0.04 + h * 0.5, 0, w + 0.012, 0.03, d + 0.012, dim(c, 0.55)); for (const s of [-1, 1]) q.box(s * (w / 2 - 0.07), y, 0, 0.05, 0.06, d * 0.8, 0x121314);
  if (handle) { for (const s of [-0.09, 0.09]) q.box(s, y + h, -d / 2 + 0.05, 0.02, handle, 0.02, 0x8a8f8c); q.box(0, y + h + handle, -d / 2 + 0.05, 0.22, 0.035, 0.035, 0x1a1b1c); } else q.box(0, y + h + 0.03, 0, 0.2, 0.04, 0.04, 0x15171a);
}
export const CASES = [0x2f3b46, 0x5b4632, 0x6b2f2c, 0x3b4a3c, 0x44384c, 0x7a6a4a, 0x23272c];
/** The brass trolley of the bell boys, with what was on it. */
export function trolley(L: Level, x: number, z: number, face: Face, seed = 0) {
  const k = L.kit, q = stand(L, x, z, face, 1.5, 1.8, 0.75); q.box(0, 0.16, 0, 1.5, 0.06, 0.75, 0x7a2e2a, 'fabric'); q.box(0, 0.12, 0, 1.54, 0.05, 0.79, BRASS);
  for (const u of [-0.7, 0.7]) { for (const v of [-0.33, 0.33]) { q.box(u, 0.17, v, 0.045, 1.55, 0.045, BRASS); q.box(u, 0, v, 0.07, 0.13, 0.13, 0x151618); } q.box(u, 1.72, 0, 0.045, 0.045, 0.7, BRASS); } q.box(0, 1.76, 0, 1.44, 0.05, 0.05, BRASS);
  const c = (i: number) => CASES[(i + seed) % CASES.length], [ax, az] = q.at(-0.33, 0), [bx, bz] = q.at(0.32, 0); suitcase(k, ax, 0.21, az, face, 0.6, 0.42, 0.52, c(0), 0); suitcase(k, bx, 0.21, bz, face, 0.52, 0.62, 0.42, c(1), 0); suitcase(k, ax, 0.68, az, face, 0.5, 0.3, 0.42, c(2), 0);
  q.box(0.36, 1.05, 0, 0.42, 0.68, 0.06, c(3), 'fabric'); q.box(0.36, 1.7, 0, 0.03, 0.08, 0.03, 0x8a8f8c);   // a suit bag, still on its hanger
}
/** Somebody under a sheet: lying on a surface at `y`, head towards -v. `arm`: which side a hand hangs out. */
export function lying(L: Level, x: number, y: number, z: number, face: Face, color = SHEET, arm = 0, stain = 0) {
  const k = L.kit, q = local(k, x, z, YAW[face]), side = face[1] === 'x';
  const shape = (v: number, w: number, d: number, h: number) => { const [px, pz] = q.at(0, v); k.rings(px, y, pz, [[0, side ? d + 0.1 : w + 0.12, side ? w + 0.12 : d + 0.1], [h * 0.55, side ? d : w, side ? w : d], [h, side ? d * 0.66 : w * 0.56, side ? w * 0.56 : d * 0.66]], color, 'fabric', 0.45); };
  shape(-0.72, 0.25, 0.32, 0.27); shape(0.76, 0.3, 0.26, 0.29); shape(-0.3, 0.46, 0.6, 0.23);
  const [dx, dz] = q.at(0, 0.02); k.drape(dx, y, dz, side ? 1.78 : 0.62, 0.19, side ? 0.62 : 1.78, color, 'fabric', 0.045);   // the cloth hangs over all of it
  if (stain) { const [px, pz] = q.at(0.05, -0.32); puddle(k, px, pz, 0.15 * stain, 0.2 * stain, DARKRED, y + 0.256); }
  if (arm) { q.box(arm * 0.4, y - 0.1, -0.2, 0.3, 0.08, 0.1, 0x7a6b5e, 'flat', 0, -arm * 0.9); q.box(arm * 0.5, y - 0.38, -0.2, 0.075, 0.26, 0.085, 0x7a6b5e); q.box(arm * 0.5, y - 0.5, -0.2, 0.05, 0.14, 0.1, 0x75665a); }
}
/** Somebody who sat down and had a sheet put over them. The seat is at `y`, facing +v. */
export function seated(L: Level, x: number, z: number, face: Face, y = 0.46, color = SHEET) {
  const k = L.kit, q = local(k, x, z, YAW[face]), side = face[1] === 'x', r = (v: number, h: number, rings: [number, number, number][]) => { const [px, pz] = q.at(0, v); k.rings(px, h, pz, rings.map(([a, w, d]) => [a, side ? d : w, side ? w : d]), color, 'fabric', 0.4); };
  r(-0.02, y - 0.05, [[0, 0.62, 0.5], [0.24, 0.5, 0.36], [0.5, 0.52, 0.3], [0.62, 0.3, 0.22], [0.66, 0.2, 0.2]]); r(0.05, y + 0.6, [[0, 0.17, 0.18], [0.08, 0.24, 0.26], [0.2, 0.22, 0.25], [0.29, 0.1, 0.12]]); r(0.32, y - 0.44, [[0, 0.6, 0.34], [0.4, 0.5, 0.42], [0.56, 0.4, 0.34]]);
  const [px, pz] = q.at(0.02, 0.19); k.box(px, y + 0.68, pz, side ? 0.02 : 0.13, 0.1, side ? 0.13 : 0.02, DARKRED);   // it has soaked through over the mouth
}
/** A folding cot of canvas and steel, its head towards -v. */
export function cot(L: Level, x: number, z: number, face: Face, look: 'made' | 'tossed' | 'bare' = 'made', color = 0x5d6648) {
  const k = L.kit, q = stand(L, x, z, face, 0.8, 0.5, 2); q.box(0, 0.38, 0, 0.8, 0.06, 1.98, color, 'fabric'); for (const s of [-0.38, 0.38]) q.box(s, 0.38, 0, 0.045, 0.045, 2, 0x8a8f8c); for (const v of [-0.8, 0, 0.8]) for (const s of [-1, 1]) q.box(s * 0.2, 0.17, v, 0.52, 0.03, 0.03, 0x7a7f7c, 'flat', 0, s * 0.72);
  if (look !== 'bare') pad(k, q, face, 0, 0.44, -0.78, 0.58, 0.12, 0.34, 0xb5ab92); if (look === 'made') { pad(k, q, face, 0, 0.435, 0.22, 0.78, 0.07, 1.4, 0x6d7a78, 0.03); q.box(0, 0.5, -0.38, 0.78, 0.018, 0.22, 0xb0a890, 'fabric'); }
  if (look === 'tossed') { const [px, pz] = q.at(0.1, 0.5); k.drape(px, 0.3, pz, face[1] === 'x' ? 0.9 : 0.86, 0.2, face[1] === 'x' ? 0.86 : 0.9, 0x6d7a78, 'fabric', 0.06); }
}
/** Battery lantern: a base, a bright glass, a lid and a handle. */
export function lantern(L: Level, x: number, y: number, z: number, reach: number, level: number, color = 0xffb060) {
  const k = L.kit; cyl(k, x, y, z, 0.085, 0.085, 0.07, 0x3b4a3c, 'flat', 8); cyl(k, x, y + 0.07, z, 0.058, 0.058, 0.13, light(color, 1.7), 'glow', 8); cyl(k, x, y + 0.2, z, 0.08, 0.05, 0.05, 0x3b4a3c, 'flat', 8); k.box(x, y + 0.33, z, 0.15, 0.012, 0.012, 0x6a7072); for (const s of [-0.07, 0.07]) k.box(x + s, y + 0.21, z, 0.012, 0.13, 0.012, 0x6a7072); shine(L, x, y + 0.42, z, color, reach, level);
}
/** Emergency light on a wall: a grey box with two heads, one of them dead. */
export function emergency(L: Level, face: Face, x: number, y: number, z: number, color: number, reach: number, level: number) {
  const q = local(L.kit, x, z, YAW[face]), [lx, lz] = q.at(0, 0.6); q.box(0, y, 0.05, 0.42, 0.16, 0.1, 0x8f9288, 'grunge'); q.box(-0.12, y + 0.15, 0.1, 0.13, 0.13, 0.12, 0x55595a); q.box(0.12, y + 0.15, 0.1, 0.13, 0.13, 0.12, 0x55595a); q.box(-0.12, y + 0.165, 0.165, 0.1, 0.1, 0.012, light(color, 2.2), 'glow'); q.box(0.12, y + 0.165, 0.165, 0.1, 0.1, 0.012, 0x23262a); shine(L, lx, y - 0.1, lz, color, reach, level);
}
/** A pot with a clipped cone, or with what is left of a palm. */
export function plant(L: Level, x: number, z: number, dead = false, pot = 0x4a463e) {
  const k = L.kit; k.rings(x, 0, z, [[0, 0.42, 0.42], [0.5, 0.56, 0.56], [0.56, 0.6, 0.6], [0.56, 0.5, 0.5]], pot, 'stone', 0.25); k.box(x, 0.5, z, 0.46, 0.03, 0.46, 0x1f1813); L.solid(x - 0.3, x + 0.3, 1.5, z - 0.3, z + 0.3);
  if (!dead) { cyl(k, x, 0.5, z, 0.05, 0.05, 0.3, 0x4a3a2c, 'wood', 5); cyl(k, x, 0.74, z, 0.32, 0.03, 1.35, 0x33452c, 'grunge', 9); return; }
  cyl(k, x, 0.5, z, 0.05, 0.035, 0.9, 0x4a3a2c, 'wood', 5); for (let i = 0; i < 9; i++) { const a = i * 0.7 + x, r = 0.62 + hash(i, x) * 0.5; k.add(new THREE.BoxGeometry(0.09, 0.014, 0.62), x + Math.sin(a) * 0.29, 1.42 - r * 0.12, z + Math.cos(a) * 0.29, i % 3 ? 0x40391f : 0x353719, 'flat', { ry: a, rx: r }); }
}
/** Where something was dragged: two broken lines of dried blood from point to point, and prints of a hand beside them. */
export function drag(k: Kit, way: [number, number][], y = 0.036) {
  for (let i = 1; i < way.length; i++) {
    const [ax, az] = way[i - 1], [bx, bz] = way[i], l = Math.hypot(bx - ax, bz - az), a = Math.atan2(bx - ax, bz - az), n = Math.max(1, Math.round(l / 0.75));
    for (let j = 0; j < n; j++) for (const s of [-1, 1]) { const t = (j + 0.5) / n, r = hash(i * 7 + j, s + 3); if (r < 0.2) continue; k.add(new THREE.PlaneGeometry(0.07 + r * 0.1, l / n * (0.72 + r * 0.42)).rotateX(-Math.PI / 2), ax + (bx - ax) * t + Math.cos(a) * s * (0.13 + r * 0.05), y + (s > 0 ? 0.004 : 0), az + (bz - az) * t - Math.sin(a) * s * (0.13 + r * 0.05), r < 0.6 ? DRIED : 0x4a120c, 'flat', { ry: a + (r - 0.5) * 0.14 }); }
    if (i < way.length - 1) puddle(k, bx, bz, 0.34, 0.26, DRIED, y + 0.008);
  }
}
/** Sheets of paper that slid off something. */
export function papers(k: Kit, x: number, z: number, r: number, n: number, y = 0.042) { for (let i = 0; i < n; i++) k.box(x + (hash(i, x) - 0.5) * 2 * r, y + i * 0.004, z + (hash(z, i) - 0.5) * 2 * r, 0.21, 0.003, 0.29, i % 3 ? 0xa39e8e : 0x87826f, 'flat', { ry: hash(i, z) * 3 }); }
