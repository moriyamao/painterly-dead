import * as THREE from 'three';
import type { Level } from '../level';
import type { Box } from '../nav';
import { boxGeo, mat, signMaterial } from '../materials';
import type { Jet } from '../hydrant';
import { planeGeo } from '../interiors/common';
import { Kit } from '../interiors/kit';
import { YAW, dim, inGroup, local, patch, type Face } from './harbour-parts';
import { band, cap, carBody, coach, cut, cyl, light, ribs, scaled, slab, streetLamp, walls, waterTower, type Built } from './build';

/** A place that burns: `size` is the height of the flames in metres. `lit` ones throw light when the player is near. */
export interface Blaze { x: number; y: number; z: number; w: number; size: number; lit: boolean; smoke: boolean; out: boolean; /** The flames stand along z. */ turn?: boolean }
/** A tower that comes down. Its storeys drop one after another, `lean` metres to the side by the time they land. */
export interface Fall { name: string; group: THREE.Group; parts: THREE.Group[]; rubble: THREE.Group; x: number; z: number; w: number; d: number; h: number; each: number; lean: [number, number]; t: number }
import type { Gate, GateName } from './bgc/fences';
/** A lamp of a place: it shines when the player is near. `power` ones wait for the substation. */
export interface Glow { x: number; y: number; z: number; color: number; reach: number; level: number; power?: boolean }
export interface CityParts {
  /** Ground with a roof over it: x0, x1, z0, z1. */
  roofs: [number, number, number, number][]; lights: Glow[]; gates: Record<GateName, Gate>;
  fires: Blaze[]; falls: Record<string, Fall>;
  gate: THREE.Group; blaze: THREE.Group; water: Jet; lamp: THREE.MeshLambertMaterial; heli: Heli;
  /** Hit boxes that go away once the way is open. */
  bars: Record<'gate' | 'blaze', Box>;
}
export interface Heli { group: THREE.Group; rotor: THREE.Group; tail: THREE.Group; legs: THREE.Group }

export const ASPHALT = 0x2c2f33, PAVING = 0x5f625f, SOOT = 0x141414, GLASS = 0x18232e, CREAM = 0x9b9688, OLIVE = 0x454b33, KHAKI = 0x6d6748;
const hash = (a: number, b: number) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
export { hash };

/** Storeys on fire on one face of a building: glowing openings, soot above them, and the flames themselves. */
export function burning(L: Level, out: Blaze[], face: Face, x: number, z: number, y: number, w: number, storeys = 2, lit = false) {
  const k = L.kit, c = Math.cos(YAW[face]), s = Math.sin(YAW[face]), hot = light(0xff7a24, 2.6), warm = light(0xc8400e, 1.3);
  const n = Math.max(1, Math.round(w / 2.6));
  for (let f = 0; f < storeys; f++) for (let i = 0; i < n; i++) {
    if (hash(i + x, f + y) < 0.22) continue;
    const u = (i + 0.5) / n * w - w / 2, px = x + u * c, pz = z - u * s, wide = Math.abs(c) > 0.5;
    const hw = (wide ? 1.05 : 0.09), hd = (wide ? 0.09 : 1.05), y0 = y + f * 3.6;
    k.box(px, y0, pz, hw * 2, 2.4, hd * 2, hash(i, f + x) < 0.55 ? hot : warm, 'glow');
  }
  k.add(planeGeo(w * 1.12, storeys * 3.6 + 9), x + s * 0.06, y + (storeys * 3.6 + 9) / 2 + 1.6, z + c * 0.06, SOOT, 'grunge', { ry: YAW[face] });
  const m = Math.max(1, Math.round(w / 4));
  for (let i = 0; i < m; i++) { const u = (i + 0.5) / m * w - w / 2; out.push({ x: x + u * c + s * 0.5, y: y + (storeys - 1) * 3.6 + 1.4, z: z - u * s + c * 0.5, w: 2.6, size: 5.5 + hash(i, y) * 4.5, lit, smoke: i === (m >> 1), out: false, turn: Math.abs(s) > 0.5 }); }
}

/** The same on a building, wherever its wall is at that height. */
export function ablaze(L: Level, out: Blaze[], b: Built, face: Face, y: number, storeys = 2, lit = false) { const p = b.plane(face, y); if (b.cut) burning(L, out, face, p.x, p.z, y, Math.min(18, p.w), Math.min(storeys, Math.floor((p.top - y) / 3.6)), lit); }

/** A burnt-out or burning car, parked straight in its lane or knocked round by `ry`. */
export function wreck(L: Level, out: Blaze[], x: number, z: number, alongX: boolean, on = true, van = false, cab = false) {
  const [w, d] = alongX ? [4.4, 1.9] : [1.9, 4.4], k = L.kit, seed = Math.floor(Math.abs(x + z)), turn = (hash(x, z) - 0.5) * 0.12;
  carBody(k, x, z, (alongX ? 0 : Math.PI / 2) + (seed % 2 ? Math.PI : 0) + turn, cab ? 0xe0a020 : [0x5a3a34, 0x3c4650, 0x565248][seed % 3], van ? 'van' : cab ? 'taxi' : 'sedan', 'burnt', seed);
  patch(k, x - w / 2 - 0.9, x + w / 2 + 0.9, z - d / 2 - 0.9, z + d / 2 + 0.9, 0x111112, 0.012); L.shade.under(x, z, w, d, 0.7, 0.25);
  L.solid(x - w / 2, x + w / 2, van ? 2.2 : 1.6, z - d / 2, z + d / 2);
  if (on) { const u = seed % 2 ? -1.2 : 1.2; out.push({ x: x + (alongX ? u : 0), y: 0.85, z: z - (alongX ? 0 : u), w: 1.4, size: van ? 4 : 2.9, lit: true, smoke: true, out: false, turn: !alongX }, { x: x - (alongX ? u * 0.3 : 0), y: 1.1, z: z + (alongX ? 0 : u * 0.3), w: 1, size: 1.8, lit: false, smoke: false, out: false, turn: !alongX }); }
}
/** A bus across the way, burnt out or not. */
export function parkedBus(L: Level, out: Blaze[] | null, x: number, z: number, alongX: boolean, c: number, on: boolean) {
  const [w, d] = alongX ? [10, 2.5] : [2.5, 10]; coach(L.kit, x, z, alongX ? 0 : Math.PI / 2, c, 9.9, on); L.shade.under(x, z, w, d, 0.8, 0.25); L.solid(x - w / 2, x + w / 2, 2.9, z - d / 2, z + d / 2);
  if (on && out) for (const u of [-3, 0, 3]) out.push({ x: x + (alongX ? u : 0), y: 2, z: z + (alongX ? 0 : u), w: 1.6, size: 3.2, lit: u === 0, smoke: u === 0, out: false, turn: !alongX });
}

/** A row of shops, u to the right as seen from the street. Dark glass between piers, a painted fascia and an awning; every third one is shuttered. */
export function shops(L: Level, face: Face, x: number, z: number, len: number, depth: number, h: number, colors: number[]) {
  const back = face[0] === '+' ? -1 : 1, alongX = face[1] === 'z', n = Math.round(len / 5), bay = len / n, q = local(L.kit, x, z, YAW[face]);
  if (alongX) L.box(x - len / 2, x + len / 2, 0, h, Math.min(z, z + back * depth), Math.max(z, z + back * depth), mat(CREAM, 'grunge')); else L.box(Math.min(x, x + back * depth), Math.max(x, x + back * depth), 0, h, z - len / 2, z + len / 2, mat(CREAM, 'grunge'));
  for (let i = 0; i < n; i++) {
    const u = (i + 0.5) * bay - len / 2, c = colors[i % colors.length], shut = i % 3 === 2;
    q.box(u, 0.35, 0.04, bay - 0.9, 2.5, 0.08, shut ? 0x56595a : GLASS, shut ? 'planks' : 'flat'); q.box(u, 0, 0.09, bay - 0.7, 0.35, 0.18, 0x3b3a37, 'grunge');
    if (!shut) for (const v of [-0.25, 0.25]) q.box(u + v * (bay - 0.9), 0.35, 0.1, 0.09, 2.5, 0.06, 0x8b8878);
    q.box(u, 2.95, 0.12, bay - 0.7, 0.75, 0.24, c, 'grunge'); q.box(u, 2.72, 0.75, bay - 0.9, 0.09, 1.3, dim(c, 0.7), 'fabric', 0.22);
    q.box(u - bay / 2, 0, 0.14, 0.7, 4.1, 0.28, 0x7c776a, 'stone');
    if (h > 6) { q.box(u, 4.7, 0.05, bay - 1.5, 1.9, 0.1, GLASS); q.box(u, 4.5, 0.16, bay - 1.2, 0.2, 0.32, 0x8b8878, 'grunge'); q.box(u, 5.6, 0.1, 0.08, 1.0, 0.08, 0x8b8878); }
  }
  q.box(len / 2, 0, 0.14, 0.7, 4.1, 0.28, 0x7c776a, 'stone'); q.box(0, h, -0.1, len + 0.4, 0.5, 0.7, 0x5e5a50, 'grunge');
  q.box(0, h + 0.01, -depth / 2 - 0.3, len, 0.06, depth - 0.6, 0x8d8878, 'roofing'); for (let i = 0; i < n; i += 2) { const [tx, tz] = q.at((i + 0.5) * bay - len / 2, -depth * 0.6); if (i % 4 === 0) waterTower(L.kit, tx, h, tz, 1.35, i); else { L.kit.box(tx, h, tz, 1.9, 1.2, 1.7, 0x8b9190, 'grunge'); cyl(L.kit, tx, h + 1.2, tz, 0.65, 0.65, 0.12, 0x2a2e30, 'flat', 10); } }
}

/** Lettering on a board. */
export function sign(L: Level, text: string, face: Face, x: number, y: number, z: number, w: number, h: number, glow = 0.5) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), signMaterial(text, glow)), t = w / h / 8;
  const uv = m.geometry.attributes.uv; if (t < 1) for (let i = 0; i < uv.count; i++) uv.setX(i, 0.5 + (uv.getX(i) - 0.5) * t);
  m.position.set(x, y, z); m.rotation.y = YAW[face]; m.updateMatrix(); m.matrixAutoUpdate = false; L.group.add(m);
  L.kit.box(x - Math.sin(YAW[face]) * 0.06, y - h / 2 - 0.05, z - Math.cos(YAW[face]) * 0.06, w + 0.12, h + 0.1, 0.08, 0x2b3033, 'grunge', { ry: YAW[face] });
}

/** Concrete barriers end to end, `t` of them, along x or z. */
export function barriers(L: Level, x0: number, x1: number, z0: number, z1: number, h = 0.95) {
  const alongX = x1 - x0 > z1 - z0, len = alongX ? x1 - x0 : z1 - z0, n = Math.max(1, Math.round(len / 2.4)), k = L.kit;
  for (let i = 0; i < n; i++) {
    const c = (i + 0.5) / n * len, x = alongX ? x0 + c : (x0 + x1) / 2, z = alongX ? (z0 + z1) / 2 : z0 + c, l = len / n - 0.08;
    k.box(x, 0, z, alongX ? l : 0.7, 0.3, alongX ? 0.7 : l, 0x7e7c72, 'grunge'); k.box(x, 0.3, z, alongX ? l : 0.34, h - 0.3, alongX ? 0.34 : l, 0x8a887e, 'grunge');
    if (i % 2) k.box(x, 0.55, z, alongX ? l * 0.7 : 0.37, 0.2, alongX ? 0.37 : l * 0.7, 0xa3622c, 'grunge');
  }
  L.solid(x0, x1, h, z0, z1);
}
export function sandbags(L: Level, x: number, z: number, len: number, alongX: boolean, rows = 3) {
  for (let r = 0; r < rows; r++) for (let i = 0, n = Math.floor(len / 0.62) - (r % 2); i < n; i++) {
    const u = (i - (n - 1) / 2) * 0.62; L.kit.soft(x + (alongX ? u : 0), r * 0.23, z + (alongX ? 0 : u), alongX ? 0.6 : 0.4, 0.24, alongX ? 0.4 : 0.6, hash(i, r) < 0.5 ? KHAKI : 0x7a7352, 'fabric', 0.08);
  }
  const a = len / 2; L.solid(x - (alongX ? a : 0.25), x + (alongX ? a : 0.25), rows * 0.23, z - (alongX ? 0.25 : a), z + (alongX ? 0.25 : a));
}
/** An army truck with a canvas back, nose to +u. */
export function truck(L: Level, x: number, z: number, alongX: boolean, flip = false) {
  const q = local(L.kit, x, z, (alongX ? 0 : Math.PI / 2) + (flip ? Math.PI : 0)), [w, d] = alongX ? [6.6, 2.4] : [2.4, 6.6];
  q.box(0, 0.55, 0, 6.2, 0.3, 1.5, 0x23261c, 'grunge');
  // Cab with a sloping bonnet and a split screen, then the bed with its bowed canvas.
  q.geo(slab([[3.3, 0.55], [3.34, 1.15], [3.2, 1.5], [2.5, 1.62], [2.2, 2.28], [1.35, 2.32], [1.3, 0.55]], (y) => 1.08 - Math.max(0, y - 1.5) * 0.14), 0, 0, 0, OLIVE, 'grunge');
  for (const s of [-1, 1]) { q.box(2.42, 1.68, s * 0.46, 0.06, 0.52, 0.8, GLASS, 'flat', 0, 0.42); q.box(1.8, 1.55, s * 1.0, 0.7, 0.55, 0.06, GLASS); q.box(3.3, 0.95, s * 0.75, 0.08, 0.24, 0.26, 0xb9b39c); q.box(2.45, 1.02, s * 1.0, 1.25, 0.09, 0.3, dim(OLIVE, 0.8), 'grunge'); }
  q.box(3.36, 0.62, 0, 0.14, 0.24, 2.2, dim(OLIVE, 0.7), 'grunge'); q.box(-1.1, 0.88, 0, 4.1, 0.62, 2.3, OLIVE, 'grunge');
  for (let i = 0; i < 4; i++) { const u0 = -3.1 + i; for (let j = 0; j < 6; j++) { const a = j / 6 * Math.PI, b = (j + 1) / 6 * Math.PI, p = (t: number) => [Math.cos(t) * 1.14, 1.5 + Math.sin(t) ** 0.6 * 1.12], [v0, y0] = p(a), [v1, y1] = p(b), l = Math.hypot(v1 - v0, y1 - y0); q.box(u0 + 0.5, (y0 + y1) / 2 - 0.03, (v0 + v1) / 2, 0.98, 0.06, l + 0.04, i % 2 ? KHAKI : dim(KHAKI, 0.88), 'fabric', Math.atan2(y1 - y0, v0 - v1), 0); } }
  q.box(0.86, 1.5, 0, 0.06, 1, 2.1, dim(KHAKI, 0.6), 'fabric'); q.box(-3.08, 1.5, 0, 0.04, 0.95, 2, 0x15160f);
  for (const u of [-2.3, -1.15, 2.35]) for (const v of [-0.95, 0.95]) { const [px, pz] = q.at(u, v); cyl(L.kit, px, 0, pz, 0.5, 0.5, 0.36, 0x151618, 'flat', 12, 1, 1, { ry: (alongX ? 0 : Math.PI / 2) + (flip ? Math.PI : 0), rx: Math.PI / 2 }); q.box(u, 0.36, v + Math.sign(v) * 0.19, 0.28, 0.28, 0.03, OLIVE, 'flat', 0, 0.78); }
  L.shade.under(x, z, w, d, 0.7, 0.26);
  L.solid(x - w / 2, x + w / 2, 2.7, z - d / 2, z + d / 2);
}
/** Open-sided ridge tent, long side along u. */
export function tent(L: Level, x: number, z: number, w: number, d: number, color: number) {
  const k = L.kit, pitch = 0.42, half = d / 2 / Math.cos(pitch);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const px = x + sx * (w / 2 - 0.1), pz = z + sz * (d / 2 - 0.1); k.box(px, 0, pz, 0.1, 2.3, 0.1, 0x8a8a80); L.solid(px - 0.08, px + 0.08, 2.3, pz - 0.08, pz + 0.08); }
  const rise = Math.tan(pitch) * d / 2;
  for (const s of [-1, 1]) k.add(boxGeo(w + 0.4, 0.05, half + 0.3), x, 2.3 + rise / 2, z + s * d / 4, color, 'fabric', { rx: s * pitch });
  k.box(x, 2.0, z - d / 2, w, 0.34, 0.04, dim(color, 0.8), 'fabric'); k.box(x, 2.0, z + d / 2, w, 0.34, 0.04, dim(color, 0.8), 'fabric');
}
/** Somebody who did not get out, under a sheet or in a bag. */
export function covered(L: Level, x: number, z: number, ry: number, color = 0x8f8d84) {
  const q = local(L.kit, x, z, ry); q.box(0, 0.01, 0, 1.75, 0.2, 0.5, color, 'fabric'); q.box(-0.72, 0.03, 0, 0.3, 0.25, 0.3, color, 'fabric'); q.box(0.75, 0.03, 0, 0.24, 0.27, 0.34, color, 'fabric');
}
export function lampPost(L: Level, x: number, z: number, dx: number, dz: number) {
  streetLamp(L.kit, x, z, dx, dz); L.shade.under(x, z, 0.5, 0.5, 0.4, 0.45); L.solid(x - 0.17, x + 0.17, 6, z - 0.17, z + 0.17);
}

/** Broken floors in a heap over x0..x1, z0..z1, highest in the middle. */
export function heap(k: Kit, w: number, d: number, h: number, seed: number) {
  const n = Math.round(w * d / 7);
  for (let i = 0; i < n; i++) {
    const a = hash(i, seed) - 0.5, b = hash(seed, i + 3) - 0.5, near = 1 - Math.max(Math.abs(a), Math.abs(b)) * 1.7, y = Math.max(0, near) * h * (0.5 + 0.5 * hash(i, 9));
    const s = 1.6 + hash(i, 5) * 3.4, c = [0x6b675d, 0x565349, 0x7a756a, 0x43423e][i % 4];
    k.add(boxGeo(s, 0.3 + hash(i, 2) * 0.5, s * (0.5 + hash(i, 8) * 0.6)), a * w, y, b * d, c, 'grunge', { rx: (hash(i, 11) - 0.5) * 1.1, ry: hash(i, 12) * 6, rz: (hash(i, 13) - 0.5) * 1.1 });
    if (i % 5 === 0) k.add(boxGeo(0.09, 2.6 + hash(i, 6) * 2, 0.09), a * w, y + 0.8, b * d, 0x5b3a26, 'flat', { rx: (hash(i, 14) - 0.5) * 1.6, rz: (hash(i, 15) - 0.5) * 1.6 });
  }
  k.rings(0, 0, 0, [[0, w * 0.96, d * 0.96], [h * 0.3, w * 0.72, d * 0.72], [h * 0.62, w * 0.36, d * 0.36]], 0x4e4b44, 'grunge', 0.4);
}
/** A tower in storeys that can be dropped, with the heap it leaves. The heap is out of sight until then. */
export function falling(L: Level, name: string, x0: number, x1: number, z0: number, z1: number, h: number, color: number, lean: [number, number], reach: [number, number, number] = [6, 6, 6]): Fall {
  const x = (x0 + x1) / 2, z = (z0 + z1) / 2, w = x1 - x0, d = z1 - z0, n = Math.max(4, Math.round(h / 15)), each = h / n, parts: THREE.Group[] = [];
  const group = inGroup(L, x, z, () => {});
  const world = L.group; L.group = group;
  for (let i = 0; i < n; i++) {
    const top = i >= n - 2 && n > 4, o = scaled(cut(0, 0, w, d, Math.min(w, d) * 0.14), top ? 0.82 : 1), last = i === n - 1;
    const g = inGroup(L, 0, 0, (k) => {
      walls(k, o, 0, o, each, color, 'glass', x0 + i); ribs(k, o, 0, each, 6.8, 0.28, 0.24, 0x8b9698, 'grunge'); band(k, o, 0, 0.8, 0.2, 0x6f7779, 'grunge'); band(k, o, each / 2, 0.4, 0.14, 0x6f7779, 'grunge');
      // Where it breaks there is a floor to be seen, above and below.
      cap(k, o, each, last ? 0x8d8878 : 0x4a463e, 'grunge'); cap(k, o, 0.02, 0x3a3833, 'grunge');
      if (last) { band(k, o, each, 1.3, 0.24, 0x8b8f8a, 'grunge', 0.5); const a = scaled(o, 0.5); walls(k, a, each, a, each + 4, 0x5b6264, 'grunge'); cap(k, a, each + 4, 0x6d6a60); cyl(k, 0, each + 4, 0, 0.3, 0.08, 11, 0x4a4f52, 'grunge', 6); cyl(k, 0, each + 15, 0, 0.3, 0.2, 0.5, light(0xff2a18, 5), 'glow', 6); }
      if (i % 3 === 1) for (let j = 0; j < 5; j++) if (hash(i, j + x0) > 0.3) { const u = (j + 0.5) / 5 - 0.5; k.box(u * w * 0.66, 2, d / 2, 2, 2.4, 0.16, light(0xff7a24, 2.6), 'glow'); k.box(w / 2, 5.6, u * d * 0.66, 0.16, 2.4, 2, light(0xc8400e, 1.3), 'glow'); }
    }, false);
    g.position.y = i * each; parts.push(g);
  }
  L.group = world;
  const rubble = inGroup(L, x + lean[0] * 0.5, z + lean[1] * 0.5, (k) => heap(k, w + reach[0], d + reach[1], reach[2], x0));
  rubble.visible = false;
  return { name, group, parts, rubble, x, z, w, d, h, each, lean, t: -1 };
}

/** Army helicopter, nose to +x, its cabin floor at y 0. The cabin is open on both sides: the player rides in it. */
export function helicopter(L: Level): Heli {
  const skin = 0x353b30, dark = 0x1d211c, metal = 0x4a4f4a;
  const rotor = new THREE.Group(), tail = new THREE.Group(), legs = new THREE.Group();
  const group = inGroup(L, 0, 0, (k) => {
    // Floor, roof and the frame of the doors.
    k.box(0.2, -0.14, 0, 5.4, 0.14, 2.3, metal, 'grunge'); k.box(0.2, -0.5, 0, 5.2, 0.38, 1.9, skin, 'grunge'); k.box(0.1, 1.62, 0, 5.2, 0.16, 2.3, dark, 'grunge'); k.box(-0.1, 1.78, 0, 4.4, 0.5, 1.7, skin, 'grunge');
    for (const s of [-1, 1]) for (const x of [-1.5, 1.5]) k.box(x, 0, s * 1.1, 0.16, 1.62, 0.1, skin, 'grunge');
    for (const s of [-1, 1]) { k.box(0, 1.5, s * 1.08, 3, 0.12, 0.1, skin, 'grunge'); k.box(0.02, 1.36, s * 0.98, 2.9, 0.05, 0.05, 0x8d8a62); }
    // Behind the cabin, the boom and the fin.
    k.box(-2.1, 0, 0, 1.2, 1.62, 2.3, skin, 'grunge'); k.box(-1.48, 0.35, 0, 0.1, 0.5, 2, 0x5b5a3f, 'fabric'); k.box(-1.44, 0.85, 0, 0.08, 0.6, 2, 0x4f4e38, 'fabric');
    k.box(-3.8, 0.75, 0, 2.4, 0.95, 1.1, skin, 'grunge'); k.box(-6.4, 0.95, 0, 3.4, 0.6, 0.6, skin, 'grunge'); k.box(-8.2, 0.95, 0, 0.9, 2.3, 0.2, skin, 'grunge'); k.box(-7.9, 1.1, 0, 0.8, 0.1, 2.6, skin, 'grunge');
    // The two seats in front, the windscreen and the nose.
    for (const s of [-1, 1]) {
      k.box(1.95, 0.15, s * 0.5, 0.5, 0.4, 0.55, 0x2a2c26, 'fabric'); k.box(1.72, 0.45, s * 0.5, 0.13, 0.85, 0.55, 0x2a2c26, 'fabric');
      k.rings(1.98, 0.55, s * 0.5, [[0, 0.34, 0.46], [0.5, 0.32, 0.5], [0.62, 0.2, 0.26]], 0x4a4f38, 'fabric', 0.4); k.rings(2, 1.2, s * 0.5, [[0, 0.2, 0.2], [0.09, 0.3, 0.29], [0.24, 0.28, 0.27], [0.32, 0.14, 0.14]], 0x3a4030, 'flat', 0.5);
      k.box(3.05, 0.9, s * 0.98, 0.9, 0.06, 0.06, skin); k.box(2.62, 0, s * 1.05, 0.1, 1.62, 0.1, skin);
    }
    k.box(2.8, -0.1, 0, 1, 0.75, 2.2, skin, 'grunge'); k.box(3.5, -0.2, 0, 0.7, 0.6, 1.7, skin, 'grunge'); k.box(3.05, 0.65, 0, 0.35, 0.22, 1.9, 0x1a1c1a); k.add(boxGeo(1.2, 0.06, 2), 2.95, 1.42, 0, dark, 'flat', { rz: -0.5 });
    // Wheels, mast and exhausts.
    for (const s of [-1, 1]) { k.box(1.6, -1.05, s * 1.15, 0.5, 0.5, 0.2, 0x151618); k.box(1.6, -0.7, s * 1.05, 0.12, 0.5, 0.12, metal); k.box(-0.4, 1.85, s * 0.95, 1.8, 0.45, 0.42, dark, 'grunge'); }
    k.box(-6.8, -0.35, 0, 0.35, 0.4, 0.16, 0x151618); k.box(-6.8, 0, 0, 0.1, 1, 0.1, metal); k.box(0, 2.2, 0, 0.3, 0.6, 0.3, metal);
  });
  const world = L.group; L.group = rotor;
  { const k = new Kit(L); for (let i = 0; i < 4; i++) k.box(Math.cos(i * Math.PI / 2) * 3.7, 0, -Math.sin(i * Math.PI / 2) * 3.7, 7, 0.05, 0.42, 0x202320, 'flat', { ry: i * Math.PI / 2 }); k.box(0, -0.06, 0, 0.8, 0.2, 0.8, metal); k.finish(); }
  L.group = tail; { const k = new Kit(L); for (let i = 0; i < 2; i++) k.box(0, -1, 0, 0.16, 2, 0.05, 0x202320, 'flat', { rz: i * Math.PI / 2 }); k.finish(); }
  // The player's own legs and rifle, seen only from the seat.
  L.group = legs;
  {
    const k = new Kit(L);
    for (const s of [-1, 1]) { k.box(s * 0.17, 0.32, -0.32, 0.2, 0.2, 0.68, 0x4b5238, 'fabric'); k.box(s * 0.17, -0.22, -0.66, 0.17, 0.56, 0.19, 0x4b5238, 'fabric'); k.box(s * 0.17, -0.34, -0.74, 0.17, 0.14, 0.36, 0x1b1c1a); }
    k.box(0.02, 0.55, -0.42, 0.62, 0.08, 0.06, 0x202326); k.box(0.46, 0.58, -0.42, 0.34, 0.03, 0.03, 0x202326); k.box(-0.4, 0.51, -0.42, 0.24, 0.12, 0.05, 0x26292a); k.box(0.05, 0.42, -0.42, 0.06, 0.16, 0.05, 0x202326);
    for (const [x, z] of [[-0.2, -0.38], [0.24, -0.44]]) { k.box(x, 0.5, z, 0.12, 0.12, 0.13, 0x23261f, 'fabric'); k.box(x * 1.25, 0.46, z + 0.27, 0.12, 0.13, 0.4, 0x4b5238, 'fabric'); }
    k.finish();
  }
  L.group = world; group.add(rotor, tail, legs); rotor.position.y = 2.75; tail.position.set(-8.25, 2.6, 0.2);
  group.visible = legs.visible = false;
  return { group, rotor, tail, legs };
}
