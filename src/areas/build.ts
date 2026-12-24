import * as THREE from 'three';
import type { Level } from '../level';
import { Kit, type Finish } from '../interiors/kit';
import { boxGeo, shadeMaterial } from '../materials';
import { dim, local, type Face } from './harbour-parts';

/**
 * How the city is built. A building is an outline on the ground, drawn up in tiers that step back as they rise, with a street front,
 * bands, piers, a proper roof and something standing on it. Everything goes through a Kit, so a finish is one draw call.
 */
export type P2 = [number, number];
export const hash = (a: number, b: number) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };

// ---- outlines, all convex, in order round the middle -----------------------------------------
export const rect = (x: number, z: number, w: number, d: number): P2[] => [[x - w / 2, z - d / 2], [x + w / 2, z - d / 2], [x + w / 2, z + d / 2], [x - w / 2, z + d / 2]];
/** Corners cut off, `c` metres along each side. */
export const cut = (x: number, z: number, w: number, d: number, c: number): P2[] => { const a = w / 2, b = d / 2; return [[x - a + c, z - b], [x + a - c, z - b], [x + a, z - b + c], [x + a, z + b - c], [x + a - c, z + b], [x - a + c, z + b], [x - a, z + b - c], [x - a, z - b + c]]; };
/** Two opposite corners rounded, the other two sharp. */
export const leaf = (x: number, z: number, w: number, d: number): P2[] => { const a = w / 2, b = d / 2, r = Math.min(a, b) * 0.9, o: P2[] = []; for (let i = 0; i <= 5; i++) { const t = Math.PI / 2 * i / 5; o.push([x + a - r + Math.sin(t) * r, z - b + r - Math.cos(t) * r]); } o.push([x + a, z + b]); for (let i = 0; i <= 5; i++) { const t = Math.PI / 2 * i / 5; o.push([x - a + r - Math.sin(t) * r, z + b - r + Math.cos(t) * r]); } o.push([x - a, z - b]); return o; };
export const oval = (x: number, z: number, w: number, d: number, n = 16): P2[] => Array.from({ length: n }, (_, i) => { const t = (i + 0.5) / n * Math.PI * 2, c = Math.cos(t), s = Math.sin(t), p = 0.72; return [x + Math.sign(c) * Math.abs(c) ** p * w / 2, z + Math.sign(s) * Math.abs(s) ** p * d / 2] as P2; });
const mid = (o: P2[]): P2 => [(Math.min(...o.map((p) => p[0])) + Math.max(...o.map((p) => p[0]))) / 2, (Math.min(...o.map((p) => p[1])) + Math.max(...o.map((p) => p[1]))) / 2];
/** The same outline at `k` of its size, moved by dx, dz. */
export const scaled = (o: P2[], k: number, dx = 0, dz = 0, kz = k): P2[] => { const [cx, cz] = mid(o); return o.map(([x, z]) => [cx + (x - cx) * k + dx, cz + (z - cz) * kz + dz]); };
/** Pushed out by `m` metres on every side (in, below nothing). */
export const grown = (o: P2[], m: number): P2[] => { const xs = o.map((p) => p[0]), zs = o.map((p) => p[1]), w = Math.max(...xs) - Math.min(...xs), d = Math.max(...zs) - Math.min(...zs); return scaled(o, 1 + 2 * m / w, 0, 0, 1 + 2 * m / d); };

// ---- surfaces ---------------------------------------------------------------------------------
/** How a wall's texture is laid: metres to a bay and a floor, and how many of each a tile holds. */
const LAY: Partial<Record<Finish, [bay: number, floor: number, cols: number, rows: number]>> = { glass: [1.7, 3.6, 16, 8], limestone: [3, 3.6, 8, 8], ashlar: [1.5, 0.75, 4, 8] };
class Mesh {
  pos: number[] = []; uv: number[] = [];
  quad(a: number[], b: number[], c: number[], d: number[], t: [number, number, number, number]) { this.pos.push(...a, ...b, ...c, ...a, ...c, ...d); const [u0, u1, v0, v1] = t; this.uv.push(u0, v0, u1, v0, u1, v1, u0, v0, u1, v1, u0, v1); }
  tri(a: number[], b: number[], c: number[], k = 0.125) { for (const p of [a, b, c]) { this.pos.push(...p); this.uv.push(p[0] * k, p[2] * k); } }
  geo() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2)); g.computeVertexNormals(); return g; }
}
const inward = (a: P2, b: P2, c: P2) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) > 0;
/** The walls between two outlines with as many corners. `out` false turns them to face the middle. */
export function walls(k: Kit, low: P2[], y0: number, high: P2[], y1: number, color: number, finish: Finish, seed = 0, out = true, skip?: (n: P2) => boolean) {
  const m = new Mesh(), c = mid(low), [bay, floor, cols, rows] = LAY[finish] ?? [1, 1, 2, 2], uo = Math.floor(hash(seed, 3) * cols) / cols, vo = Math.floor(hash(seed, 7) * rows) / rows;
  for (let i = 0; i < low.length; i++) {
    let a = low[i], b = low[(i + 1) % low.length], p = high[i], q = high[(i + 1) % low.length];
    if (inward(a, b, c) === out) [a, b, p, q] = [b, a, q, p];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]); if (len < 0.02) continue;
    if (skip?.([(b[1] - a[1]) / len, (a[0] - b[0]) / len])) continue;
    const n = Math.max(1, Math.round(len / bay)) / cols, h = Math.max(1, Math.round((y1 - y0) / floor)) / rows, u = uo + (finish === 'glass' || finish === 'limestone' ? Math.floor(hash(i, seed) * cols) / cols : 0);
    m.quad([a[0], y0, a[1]], [b[0], y0, b[1]], [q[0], y1, q[1]], [p[0], y1, p[1]], [u, u + n, vo, vo + h]);
  }
  if (m.pos.length) k.add(m.geo(), 0, 0, 0, color, finish);
}
export function cap(k: Kit, o: P2[], y: number, color: number, finish: Finish = 'roofing') {
  const m = new Mesh(), c = mid(o); for (let i = 0; i < o.length; i++) { let a = o[i], b = o[(i + 1) % o.length]; if (inward(a, b, c)) [a, b] = [b, a]; m.tri([c[0], y, c[1]], [a[0], y, a[1]], [b[0], y, b[1]]); }
  k.add(m.geo(), 0, 0, 0, color, finish);
}
/** A band round the outside: `p` metres proud, with a top (and the back of it, for a parapet). */
export function band(k: Kit, o: P2[], y: number, h: number, p: number, color: number, finish: Finish = 'ashlar', thick = 0) {
  const a = grown(o, p), b = grown(o, thick ? p - thick : 0), m = new Mesh();
  walls(k, a, y, a, y + h, color, finish); if (thick) walls(k, b, y, b, y + h, dim(color, 0.8), finish, 0, false);
  for (let i = 0; i < a.length; i++) { const j = (i + 1) % a.length, q: [number[], number[], number[], number[]] = [[a[i][0], y + h, a[i][1]], [a[j][0], y + h, a[j][1]], [b[j][0], y + h, b[j][1]], [b[i][0], y + h, b[i][1]]]; if (inward(a[i], a[j], mid(a))) q.reverse(); m.quad(...q, [0, 0.5, 0, 0.2]); }
  k.add(m.geo(), 0, 0, 0, color, finish);
}
/** Upright ribs along every side, about `every` metres apart, `p` proud and `w` wide. */
export function ribs(k: Kit, o: P2[], y0: number, y1: number, every: number, p: number, w: number, color: number, finish: Finish = 'ashlar', ends = true) {
  const m = new Mesh(), c = mid(o);
  for (let i = 0; i < o.length; i++) {
    let a = o[i], b = o[(i + 1) % o.length]; if (inward(a, b, c)) [a, b] = [b, a];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]), tx = (b[0] - a[0]) / len, tz = (b[1] - a[1]) / len, nx = -tz, nz = tx, n = Math.max(1, Math.round(len / every)); if (len < every * 0.6) continue;
    for (let j = ends ? 0 : 1; j <= (ends ? n : n - 1); j++) {
      const t = Math.min(len - w / 2, Math.max(w / 2, j / n * len)), l = [a[0] + tx * (t - w / 2), a[1] + tz * (t - w / 2)], r = [a[0] + tx * (t + w / 2), a[1] + tz * (t + w / 2)], q = (y1 - y0) / 6;
      const f = (u: number[], v: number[]) => m.quad([u[0], y0, u[1]], [v[0], y0, v[1]], [v[0], y1, v[1]], [u[0], y1, u[1]], [0, 0.15, 0, q]);
      const lo = [l[0] + nx * p, l[1] + nz * p], ro = [r[0] + nx * p, r[1] + nz * p]; f(lo, ro); f(l, lo); f(ro, r); m.quad([lo[0], y1, lo[1]], [ro[0], y1, ro[1]], [r[0], y1, r[1]], [l[0], y1, l[1]], [0, 0.1, 0, 0.1]);
    }
  }
  if (m.pos.length) k.add(m.geo(), 0, 0, 0, color, finish);
}
/** Round or tapered, standing on y. `u` and `v` are how often the texture goes round and up. */
export function cyl(k: Kit, x: number, y: number, z: number, r0: number, r1: number, h: number, color: number, finish: Finish = 'flat', n = 10, u = 1, v = 1, turn?: { rx?: number; ry?: number; rz?: number }) {
  const g = new THREE.CylinderGeometry(r1, r0, h, n, 1), t = g.attributes.uv; for (let i = 0; i < t.count; i++) t.setXY(i, t.getX(i) * u, t.getY(i) * v); k.add(g, x, y + h / 2, z, color, finish, turn);
}

// ---- shade at the foot of things -------------------------------------------------------------------
/** Ambient occlusion, drawn once: a soft dark skirt on the ground round what stands on it, and up the foot of its walls. */
export class Shade {
  private pos: number[] = []; private col: number[] = [];
  private quad(a: number[], b: number[], c: number[], d: number[], ka: number, kc: number) { this.pos.push(...a, ...b, ...c, ...a, ...c, ...d); for (const v of [ka, ka, kc, ka, kc, kc]) this.col.push(v, v, v * 1.02 > 1 ? 1 : v * 1.02); }
  /** `r` metres out on the ground, `up` metres up the walls. `dark` 0 is black. */
  round(o: P2[], r: number, dark = 0.42, up = 0, y = 0.03) {
    const out = grown(o, r), c = mid(o), w = grown(o, 0.02);
    for (let i = 0; i < o.length; i++) {
      let j = (i + 1) % o.length, n = i; if (inward(o[n], o[j], c)) [n, j] = [j, n];
      this.quad([o[j][0], y, o[j][1]], [o[n][0], y, o[n][1]], [out[n][0], y, out[n][1]], [out[j][0], y, out[j][1]], dark, 1);
      if (up) this.quad([w[n][0], 0, w[n][1]], [w[j][0], 0, w[j][1]], [w[j][0], up, w[j][1]], [w[n][0], up, w[n][1]], dark + 0.08, 1);
    }
  }
  /** Under something that stands clear of the ground: dark all through, and fading out round it. */
  under(x: number, z: number, w: number, d: number, r = 0.5, dark = 0.32, ry = 0, y = 0.03) {
    const c = Math.cos(ry), s = Math.sin(ry), at = ([a, b]: P2): P2 => [x + a * c + b * s, z - a * s + b * c], o = cut(0, 0, w, d, Math.min(w, d) * 0.2).map(at), i = cut(0, 0, w * 0.7, d * 0.7, Math.min(w, d) * 0.14).map(at), out = cut(0, 0, w + r * 2, d + r * 2, Math.min(w, d) * 0.3).map(at);
    for (let n = 0; n < 8; n++) { const j = (n + 1) % 8, v = (p: P2) => [p[0], y, p[1]]; this.quad(v(i[j]), v(i[n]), v(o[n]), v(o[j]), dark, dark + 0.1); this.quad(v(o[j]), v(o[n]), v(out[n]), v(out[j]), dark + 0.1, 1); this.pos.push(x, y, z, ...v(i[j]), ...v(i[n])); for (let q = 0; q < 9; q++) this.col.push(dark); }
  }
  finish(parent: THREE.Object3D) {
    if (!this.pos.length) return;
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    const m = new THREE.Mesh(g, shadeMaterial()); (m.material as THREE.Material).side = THREE.DoubleSide; m.name = 'shade'; m.matrixAutoUpdate = false; parent.add(m); this.pos = []; this.col = [];
  }
}

// ---- what stands on roofs -----------------------------------------------------------------------------
/** A wooden tank on a steel frame, with hoops, a ladder and a pointed lid. */
export function waterTower(k: Kit, x: number, y: number, z: number, r = 2, seed = 1, near = true) {
  const legs = r * 1.35, h = r * 1.75, iron = 0x34383a, stave = [0x7a5a3c, 0x6a4c34, 0x86684a][seed % 3];
  for (const a of [-1, 1]) for (const b of [-1, 1]) k.add(boxGeo(0.2, legs, 0.2), x + a * r * 0.66, y + legs / 2, z + b * r * 0.66, iron);
  const n = near ? 14 : 8; if (near) for (const a of [-1, 1]) for (const s of [-1, 1]) { const l = Math.hypot(r * 1.32, legs * 0.8), t = Math.atan2(legs * 0.8, r * 1.32) * s; k.add(boxGeo(l, 0.08, 0.08), x, y + legs / 2, z + a * r * 0.66, iron, 'flat', { rz: t }); k.add(boxGeo(0.08, 0.08, l), x + a * r * 0.66, y + legs / 2, z, iron, 'flat', { rx: t }); }
  k.box(x, y + legs, z, r * 1.9, 0.18, r * 1.9, iron); if (near) for (let i = -2; i <= 2; i++) k.box(x + i * r * 0.4, y + legs + 0.18, z, 0.16, 0.12, r * 1.9, 0x5b4632, 'wood');
  const b = y + legs + 0.3; cyl(k, x, b, z, r, r * 0.95, h, stave, 'wood', n, 3, h / 2.4);
  if (near) for (const t of [0.08, 0.3, 0.55, 0.85]) cyl(k, x, b + h * t, z, r * (1.015 - 0.05 * t), r * (1.015 - 0.05 * t), 0.09, 0x23272a, 'flat', 14);
  cyl(k, x, b + h, z, r * 1.1, 0.12, r * 0.72, dim(stave, 0.62), 'wood', n, 4, 1); if (!near) return; cyl(k, x, b + h + r * 0.7, z, 0.12, 0.05, 0.4, iron, 'flat', 6);
  for (const u of [-0.2, 0.2]) k.box(x + u, y, z + r * 1.04, 0.05, legs + h, 0.05, iron); for (let i = 1; i < (legs + h) / 0.5; i++) k.box(x, y + i * 0.5, z + r * 1.04, 0.4, 0.04, 0.04, iron);
  cyl(k, x, y, z, 0.13, 0.13, legs, 0x5a5f60, 'flat', 6);
}
function plant(k: Kit, x: number, y: number, z: number, w: number, d: number, seed: number, near = true) {
  // A stair head, a row of cooling units with round fans, a duct.
  k.box(x - w * 0.24, y, z - d * 0.2, w * 0.26, 3, d * 0.28, 0x7d776a, 'ashlar'); k.box(x - w * 0.24, y + 3, z - d * 0.2, w * 0.3, 0.2, d * 0.32, 0x3d3f40, 'roofing'); if (!near) { k.box(x + w * 0.15, y + 0.3, z + d * 0.22, w * 0.3, 1.4, 1.9, 0x8b9190, 'grunge'); return; }
  const n = Math.max(1, Math.min(4, Math.floor(w / 6))); for (let i = 0; i < n; i++) { const u = x + w * 0.2 - i * 2.7, v = z + d * 0.22; k.box(u, y + 0.3, v, 2.1, 1.3, 1.9, 0x8b9190, 'grunge'); cyl(k, u, y + 1.6, v, 0.75, 0.75, 0.14, 0x2a2e30, 'flat', 10); cyl(k, u, y + 1.74, v, 0.2, 0.2, 0.06, 0x6a7070, 'flat', 6); }
  k.box(x + w * 0.02, y + 0.5, z - d * 0.05, 0.6, 0.6, d * 0.44, 0x6d7373, 'grunge'); if (seed % 2) cyl(k, x + w * 0.3, y, z - d * 0.3, 0.09, 0.05, 7, 0x3a3d3f, 'flat', 6);
}
const RED = 5.2, LAMP = 1.5;
/** A colour that gives off light. */
export const light = (hex: number, k: number) => { const c = new THREE.Color(hex).multiplyScalar(k); return c as unknown as number; };
/** Mast with a red lamp on it. */
function mast(k: Kit, x: number, y: number, z: number, h: number, r = 0.22) { cyl(k, x, y, z, r, r * 0.3, h, 0x4a4f52, 'flat', 6); for (const t of [0.35, 0.62]) k.box(x, y + h * t, z, r * 5, 0.08, 0.08, 0x4a4f52); cyl(k, x, y + h, z, 0.3, 0.2, 0.5, light(0xff2a18, RED), 'glow', 6); }

// ---- buildings --------------------------------------------------------------------------------------------
export type Kind = 'office' | 'deco' | 'flats' | 'block' | 'old';
export interface Plan { x0: number; x1: number; z0: number; z1: number; h: number; kind: Kind; seed: number; color?: number; shape?: 'cut' | 'rect' | 'leaf' | 'oval'; /** Where it starts: the roof of something below. */ base?: number; /** Seen from the pavement: a street front and all the trim. */ near?: boolean; solid?: boolean; shade?: Shade; water?: number }
export interface Built { cut: boolean; tiers: { o: P2[]; y0: number; y1: number }[]; plane(face: Face, y: number): { x: number; z: number; w: number; top: number } }
const GLASS_T = [0xa9c4cf, 0x9fb7b0, 0xb7bcc2, 0x8fb0c4, 0xc2b8a4], STONE_T = [0xd8cdb4, 0xc9bda6, 0xbfb8aa, 0xd2c0a0, 0xb3a995], COPPER = 0x5a8474;

export function building(k: Kit, p: Plan): Built {
  const { x0, x1, z0, z1, h, seed, kind, near = false } = p, w = x1 - x0, d = z1 - z0, x = (x0 + x1) / 2, z = (z0 + z1) / 2, y0 = p.base ?? 0, S = Math.min(w, d), tall = h - y0;
  const glass = kind === 'office' || (kind === 'block' && seed % 2 === 0), wall: Finish = glass ? 'glass' : 'limestone', color = p.color ?? (glass ? GLASS_T : STONE_T)[seed % 5], trim = glass ? 0x6f7779 : dim(color, 0.92), stone = glass ? 0x9a9486 : color;
  const shape = p.shape ?? (kind === 'office' ? (['cut', 'leaf', 'oval', 'cut'] as const)[Math.floor(hash(seed, 5) * 4)] : kind === 'deco' ? 'cut' : 'rect');
  const full = shape === 'cut' ? cut(x, z, w, d, S * (kind === 'deco' ? 0.09 : 0.16)) : shape === 'leaf' ? leaf(x, z, w, d) : shape === 'oval' ? oval(x, z, w, d) : rect(x, z, w, d), tiers: Built['tiers'] = [];
  // Street level: a tall ground floor of dark glass between piers, a cornice over it, and a canopy at the door.
  let y = y0;
  if (!p.base) {
    const g = Math.min(kind === 'old' ? 3.6 : 6.4, h * 0.34), in1 = grown(full, near ? -0.55 : 0);
    walls(k, in1, 0, in1, g, near ? 0x5a6a72 : 0x4a545a, near ? 'glass' : 'grunge', seed + 2);
    if (near) { ribs(k, in1, 0, g, 5.4, 0.62, 1, stone); band(k, in1, 0, 0.7, 0.2, dim(stone, 0.6)); }
    band(k, full, g - 0.5, 1.1, 0.35, stone); p.shade?.round(full, near ? 3 : 2.2, 0.4, near ? 3.4 : 0); y = g;
    if (near) { k.box(x, g - 1.6, z0 - 0.9, Math.min(8, w * 0.34), 0.22, 2.6, 0x2f3436); k.box(x, g - 1.72, z0 - 0.9, Math.min(7.6, w * 0.32), 0.05, 2.2, light(0xffd9a0, 0.55), 'glow'); k.box(x, g - 1.6, z1 + 0.9, Math.min(8, w * 0.34), 0.22, 2.6, 0x2f3436); }
  } else p.shade?.round(full, 2, 0.5, 2.4, y0 + 0.05);
  // Shoulders: where it steps back, by how much, and to which side.
  const steps: [upto: number, size: number][] = kind === 'office' ? (tall > 62 ? [[0.56, 1], [0.82, 0.84], [1, 0.62]] : tall > 34 ? [[0.72, 1], [1, 0.8]] : [[1, 1]]) : kind === 'deco' ? [[0.46, 1], [0.66, 0.84], [0.82, 0.67], [0.93, 0.5], [1, 0.36]] : kind === 'flats' ? (tall > 30 ? [[0.8, 1], [1, 0.74]] : [[1, 1]]) : [[1, 1]];
  const sx = (hash(seed, 11) - 0.5) * 0.7, sz = (hash(seed, 12) - 0.5) * 0.7, from = y; let o = full;
  steps.forEach(([upto, size], i) => {
    const y1 = from + (h - from) * upto, lean = kind === 'office' || kind === 'flats' ? 1 : 0;
    o = scaled(full, size, w * (1 - size) / 2 * sx * lean, d * (1 - size) / 2 * sz * lean); tiers.push({ o, y0: y, y1 });
    walls(k, o, y, o, y1, color, wall, seed + i * 5);
    if (glass) {
      // Slabs show at every eighth floor or so; fins on the corners and up the middle bays.
      if (near) ribs(k, o, y, y1, shape === 'oval' ? 99 : 6.8, 0.28, 0.22, 0x8b9698, 'flat', shape !== 'oval'); else if (shape !== 'oval') ribs(k, o, y, y1, Math.max(12, w * 0.5), 0.3, 0.4, 0x7a8486, 'flat');
      for (let b = y + 14.4; b < y1 - 6; b += near ? 14.4 : 28.8) band(k, o, b, 0.7, 0.16, trim, 'grunge');
    } else if (kind === 'deco') ribs(k, o, y, y1 + (i < steps.length - 1 ? 1.6 : 0.6), near ? 6 : 9, 0.5, 1, stone);
    else ribs(k, o, y, y1, near ? 9 : Math.max(12, w * 0.6), 0.3, 0.8, stone);
    band(k, o, y1 - 0.3, 1.3, 0.28, stone, glass ? 'grunge' : 'ashlar', 0.6); cap(k, grown(o, 0), y1 + 0.02, [0x8d8878, 0x75736a, 0x86705e][(seed + i) % 3]);
    if (i < steps.length - 1) p.shade?.round(scaled(full, steps[i + 1][1], w * (1 - steps[i + 1][1]) / 2 * sx * lean, d * (1 - steps[i + 1][1]) / 2 * sz * lean), 1.6, 0.5, 2.4, y1 + 0.06);
    if (kind === 'deco' && i) k.box(mid(o)[0], y + 0.2, mid(o)[1], S * size * 0.98 + 1.1, 0.16, S * size * 0.3, light(0xffb45e, 0.6), 'glow');   // light washing up from each ledge
    y = y1;
  });
  const [cx, cz] = mid(o), tw = w * steps.at(-1)![1], td = d * steps.at(-1)![1], T = Math.min(tw, td);
  if (kind === 'flats' && (near || seed % 2)) {
    // Balconies up two bays of each long side.
    const long = w >= d; for (let f = from + 3.6; f < tiers[0].y1 - 3; f += near ? 3.6 : 7.2) for (const s of [-1, 1]) for (const u of w > 14 || d > 14 ? [-0.27, 0.27] : [0]) {
      const bx = x + (long ? u * w : s * (w / 2 + 0.7)), bz = z + (long ? s * (d / 2 + 0.7) : u * d), [bw, bd] = long ? [4.6, 1.4] : [1.4, 4.6]; k.box(bx, f, bz, bw, 0.2, bd, stone, 'grunge'); if (near) k.box(bx + (long ? 0 : s * 0.66), f + 0.2, bz + (long ? s * 0.66 : 0), long ? bw : 0.06, 0.95, long ? 0.06 : bd, 0x53605f, 'grunge');
    }
  }
  if (kind === 'deco') {
    // The crown: a drum of eight sides, a copper roof drawn up to a point in three lifts, and the spire.
    let r = T * 0.44, up = h + 0.4; const drum = cut(cx, cz, r * 2, r * 2, r * 0.58), dh = tall * 0.05 + 2; walls(k, drum, up, drum, up + dh, color, 'limestone', seed); ribs(k, drum, up, up + dh + 0.8, r, 0.3, 0.5, stone); up += dh;
    walls(k, drum, up - 0.9, drum, up - 0.3, light(0xffc070, LAMP), 'glow');
    for (const [s, rise] of [[0.72, 0.05], [0.4, 0.07], [0.12, 0.09]] as const) { const a = cut(cx, cz, r * 2, r * 2, r * 0.58), n = r * s / 0.86, b = cut(cx, cz, n * 2, n * 2, n * 0.58); band(k, a, up - 0.2, 0.5, 0.25, stone); walls(k, a, up, b, up + tall * rise + 1.4, COPPER, 'grunge', seed); up += tall * rise + 1.4; r = n; }
    for (const [ra, rb, hh, c] of [[0.5, 0.42, 1.2, 0xb08d4a], [0.7, 0.2, 0.5, 0xb08d4a], [0.24, 0.04, tall * 0.1 + 4, 0xa9a08c]] as const) { cyl(k, cx, up, cz, ra, rb, hh, c, 'flat', 8); up += hh; }
    cyl(k, cx, up - 0.2, cz, 0.22, 0.12, 0.5, light(0xff2a18, RED), 'glow', 6);
  } else if (kind === 'office' && tall > 34) {
    const top = Math.floor(hash(seed, 21) * 4);
    if (top === 0) { // A lit lantern under a thin roof.
      const a = scaled(o, 0.84), up = h + tall * 0.05 + 2; walls(k, a, h, a, up, light(0xcfe2ff, 0.75), 'glow'); ribs(k, a, h, up, 2.6, 0.2, 0.5, 0x4d5557, 'flat'); band(k, scaled(o, 0.94), up, 0.6, 0.1, trim, 'grunge'); cap(k, scaled(o, 0.94), up + 0.6, 0x75736a); mast(k, cx, up, cz, tall * 0.12 + 4);
    } else if (top === 1) { // A blade: the glass goes on up and leans in on one side.
      const a = scaled(o, 0.98), b = scaled(o, 0.98, 0, 0, 0.98).map(([px, pz]) => [px, cz + (pz - cz) * 0.3 - td * 0.3] as P2), up = h + tall * 0.16; walls(k, a, h, b, up, color, 'glass', seed + 9); cap(k, b, up, 0x5f6668, 'grunge'); mast(k, cx, up, cz - td * 0.3, 6);
    } else if (top === 2) { // Two more small steps, and a mast.
      const a = scaled(o, 0.62), b = scaled(o, 0.36); walls(k, a, h, a, h + 4.4, 0x5b6264, 'grunge'); band(k, a, h + 4, 0.6, 0.2, trim, 'grunge'); cap(k, a, h + 4.5, 0x75736a); walls(k, b, h + 4.4, b, h + 8.4, trim, 'grunge'); cap(k, b, h + 8.4, 0x5a5850); walls(k, a, h + 3.2, a, h + 3.6, light(0xffc88a, 0.9), 'glow'); mast(k, cx, h + 8.4, cz, tall * 0.14 + 4);
    } else { // Open screen round the plant, and a place for a helicopter.
      ribs(k, scaled(o, 0.95), h, h + 6, 1.6, 0.12, 0.3, 0x8b9698, 'flat'); plant(k, cx, h, cz, tw * 0.8, td * 0.8, seed, near); cyl(k, cx, h + 5, cz, T * 0.3, T * 0.3, 0.3, 0x5c605c, 'roofing', 16); mast(k, cx + tw * 0.3, h, cz + td * 0.3, 12);
    }
  } else if (kind === 'old') { // A hipped roof of tiles, its eaves out over the wall.
    const a = grown(o, 0.7), b = scaled(o, w > d ? 0.5 : 0.08, 0, 0, w > d ? 0.08 : 0.5); walls(k, a, h + 0.3, b, h + 0.3 + S * 0.24, [0x9a5238, 0x7f4632, 0x6d5a4a][seed % 3], 'roofing', seed); cap(k, b, h + 0.3 + S * 0.24, 0x5a3a2c); band(k, a, h - 0.1, 0.4, 0.02, 0x4a4238, 'grunge');
  } else { // Flat, with everything a flat roof collects.
    plant(k, cx, h, cz, tw, td, seed, near);
    if (p.water ?? (hash(seed, 31) < 0.62 ? 1 : 0)) { const r = Math.min(2.3, T * 0.13 + 0.7); waterTower(k, cx + tw * 0.24, h, cz - td * 0.24, r, seed, near); if ((p.water ?? 0) > 1) waterTower(k, cx + tw * 0.24 - r * 3, h, cz - td * 0.26, r * 0.85, seed + 1); }
    if (kind === 'flats') mast(k, cx - tw * 0.3, h, cz + td * 0.3, 7, 0.14);
  }
  return { cut: shape === 'cut' || shape === 'rect', tiers, plane(face, at) {
    const t = tiers.find((q) => at < q.y1 - 1) ?? tiers.at(-1)!, xs = t.o.map((q) => q[0]), zs = t.o.map((q) => q[1]), [mx, mz] = mid(t.o), a = Math.min(...xs), b = Math.max(...xs), c = Math.min(...zs), e = Math.max(...zs);
    return { x: face === '+x' ? b + 0.1 : face === '-x' ? a - 0.1 : mx, z: face === '+z' ? e + 0.1 : face === '-z' ? c - 0.1 : mz, w: (face[1] === 'x' ? e - c : b - a) * 0.68, top: t.y1 };
  } };
}

// ---- things on wheels --------------------------------------------------------------------------------------
/** A side view, u along and y up, given a width that changes with height. */
export function slab(profile: P2[], half: (y: number) => number): THREE.BufferGeometry {
  const m = new Mesh(), v = profile.map(([u, y]) => new THREE.Vector2(u, y)), flip = THREE.ShapeUtils.area(v) < 0; if (flip) { v.reverse(); }
  const n = v.length, L = (i: number, s: number) => [v[i].x, v[i].y, s * half(v[i].y)], f = 0.5;
  for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(v, [])) for (const s of [1, -1]) for (const i of s > 0 ? [a, b, c] : [a, c, b]) { m.pos.push(...L(i, s)); m.uv.push(v[i].x * f, v[i].y * f); }
  let run = 0; for (let i = 0; i < n; i++) { const j = (i + 1) % n, l = v[i].distanceTo(v[j]); m.quad(L(i, 1), L(i, -1), L(j, -1), L(j, 1), [0, 0.9, run * f, (run + l) * f]); run += l; }
  return m.geo();
}
const arch = (u: number, r: number, y: number): P2[] => [[u + r * 1.05, y], [u + r * 0.78, y + r * 0.72], [u, y + r * 1.02], [u - r * 0.78, y + r * 0.72], [u - r * 1.05, y]];
export type CarKind = 'sedan' | 'wagon' | 'pickup' | 'taxi' | 'van';
export type CarState = 'shut' | 'open' | 'burnt';
/** A car about its own middle, nose along +x before it is turned by `ry`. */
export function carBody(k: Kit, x: number, z: number, ry: number, color: number, kind: CarKind, state: CarState = 'shut', seed = 0, near = true) {
  const q = local(k, x, z, ry), burnt = state === 'burnt', paint = burnt ? 0x2b2320 : color, glassC = 0x16212c, tyre = 0x141517, cab = kind === 'taxi', van = kind === 'van', side = seed % 2 ? 1 : -1;
  const tail = van ? 1.05 : kind === 'wagon' ? 1.02 : 0.98, nose = van ? 1.0 : 0.88;
  // Body: bumpers, a bonnet that slopes, and wheel arches cut out of the side.
  q.geo(slab([[2.08, 0.34], [2.14, 0.52], [2.08, nose - 0.16], [1.9, nose], [0.98, 1], [-1.2, tail], [-1.98, tail - 0.06], [-2.12, 0.74], [-2.12, 0.4], [-1.98, 0.3], ...arch(-1.3, 0.37, 0.28).reverse(), ...arch(1.3, 0.37, 0.28).reverse()].slice() as P2[], (y) => 0.9 - Math.max(0, y - 0.62) * 0.16), 0, 0, 0, paint, 'grunge');
  // Cabin: raked front and back, narrower at the top.
  const rear = kind === 'wagon' || van ? -2.0 : kind === 'pickup' ? -0.32 : -1.42, top = van ? 1.95 : 1.47, rt = kind === 'wagon' || van ? -1.86 : kind === 'pickup' ? -0.2 : -0.86, fr = van ? 1.4 : 1.02, ft = van ? 0.95 : 0.34, sideAt = (y: number) => 0.8 - (y - 0.96) * (van ? 0.1 : 0.26);
  q.geo(slab([[fr, 0.96], [ft, top], [rt, top], [rear, 0.96]], (y) => sideAt(y) - (burnt ? 0.12 : 0)), 0, 0, 0, burnt ? 0x0b0a0a : glassC);
  q.geo(slab([[ft + 0.06, top - 0.02], [ft - 0.08, top + 0.08], [rt + 0.1, top + 0.08], [rt - 0.05, top - 0.02]], () => sideAt(top) + 0.03), 0, burnt ? -0.05 : 0, 0, burnt ? 0x3f2c22 : color, 'grunge');
  if (van) q.geo(slab([[0.35, 0.96], [0.35, top - 0.04], [rt, top - 0.04], [rear, 0.96]], (y) => sideAt(y) + 0.015), 0, 0, 0, paint, 'grunge');
  for (const s of [-1, 1]) {
    const post = (u0: number, u1: number) => { const dx = u1 - u0, dy = top - 0.96, l = Math.hypot(dx, dy); q.box((u0 + u1) / 2, (0.96 + top) / 2 - l / 2, s * (sideAt(1.2) - 0.0), 0.09, l, 0.06, paint, 'grunge', 0, -Math.atan2(dx, dy)); };
    post(fr, ft); post(rear, rt); if (!van && kind !== 'pickup') post(-0.32, -0.3);
    for (const u of [-1.3, 1.3]) { const [px, pz] = q.at(u, s * 0.78); const flat = burnt ? 0.3 : 0.35; cyl(k, px, burnt ? 0.02 : 0, pz, flat, flat, 0.22, tyre, 'flat', near ? 12 : 6, 1, 1, { ry, rx: Math.PI / 2 }); }
    if (near) for (const u of [-1.3, 1.3]) { const [px, pz] = q.at(u, s * 0.9); cyl(k, px, burnt ? 0.305 : 0.335, pz, 0.17, 0.17, 0.03, burnt ? 0x5a3a28 : 0x8b9092, 'flat', 8, 1, 1, { ry, rx: Math.PI / 2 }); }
    if (!burnt) { q.box(2.06, 0.6, s * 0.62, 0.1, 0.16, 0.36, 0xd9d2bb); q.box(-2.1, 0.68, s * 0.64, 0.06, 0.16, 0.3, 0x8a2018); q.box(0.8, 1.02, s * 0.92, 0.16, 0.13, 0.12, paint, 'grunge'); }
    if (near) q.box(0.1, 0.32, s * 0.88, 1.7, 0.09, 0.06, dim(paint, 0.5));
    if (near) for (const u of [-0.32, 0.62]) if (!van || u > 0) q.box(u, 0.42, s * 0.885, 0.025, 0.55, 0.03, dim(paint, 0.4)); if (!burnt && near) q.box(0.05, 0.84, s * 0.885, 0.18, 0.04, 0.05, 0x9aa0a0);
  }
  q.box(2.12, 0.4, 0, 0.07, 0.13, 1.6, burnt ? 0x3a3532 : 0x7d8484); q.box(-2.13, 0.4, 0, 0.07, 0.13, 1.6, burnt ? 0x3a3532 : 0x7d8484); q.box(2.1, 0.56, 0, 0.05, 0.16, 0.8, 0x1b1d1f);
  if (kind === 'pickup') { q.box(-1.2, 0.99, 0, 1.6, 0.03, 1.36, 0x1a1c1e); for (const s of [-1, 1]) q.box(-1.2, 0.96, s * 0.78, 1.78, 0.3, 0.08, paint, 'grunge'); q.box(-2.05, 0.96, 0, 0.08, 0.3, 1.6, paint, 'grunge'); }
  if (cab) {
    // The lamp on the roof, and squares down the side.
    if (!burnt) { q.box(-0.25, top + 0.08, 0, 0.32, 0.2, 0.8, 0xd8cba0); q.box(-0.25, top + 0.11, 0, 0.34, 0.12, 0.7, light(0xffc04a, state === 'open' ? 1.3 : 0.5), 'glow'); }
    if (near) for (const s of [-1, 1]) for (let i = 0; i < 14; i++) if (!(state === 'open' && s === side && i > 3 && i < 9)) q.box(-1.0 + i * 0.145, i % 2 ? 0.66 : 0.76, s * 0.892, 0.145, 0.1, 0.02, 0x15171a);
  }
  if (state === 'open') {
    // Front door flung wide, a dark hole behind it with the seat in it, and the boot up.
    q.box(0.15, 0.4, side * 0.885, 0.9, 0.98, 0.05, 0x0c0d0f); q.box(0.0, 0.44, side * 0.62, 0.5, 0.3, 0.5, 0x3a2f28, 'fabric'); q.box(-0.22, 0.7, side * 0.62, 0.14, 0.6, 0.48, 0x3a2f28, 'fabric');
    const [hx, hz] = q.at(0.62, side * 0.9), t = ry + side * 1.05, dq = local(k, hx, hz, t); dq.box(-0.47, 0.4, 0, 0.94, 0.56, 0.07, color, 'grunge'); dq.box(-0.47, 0.96, 0, 0.9, 0.05, 0.05, color); dq.box(-0.9, 0.96, 0, 0.05, 0.46, 0.05, color); dq.box(-0.45, 1.4, 0, 0.85, 0.05, 0.05, color); dq.box(-0.47, 0.5, side * -0.05, 0.7, 0.3, 0.03, 0x2b2724, 'fabric');
    if (kind !== 'pickup' && kind !== 'wagon' && !van) { q.box(-1.72, 1.0, 0, 0.7, 0.02, 1.4, 0x0d0e10); q.box(-1.5, 1.28, 0, 0.72, 0.06, 1.5, color, 'grunge', 0, -1.0); q.box(-1.78, 0.98, 0.25, 0.4, 0.3, 0.5, 0x4a3428, 'fabric'); }
  }
  if (burnt) {
    // The bonnet has sprung, a door hangs, the paint is left in patches.
    q.box(1.3, 1.12, 0, 1.05, 0.05, 1.5, 0x3a2a22, 'grunge', 0.08, 0.42); q.box(1.4, 0.72, 0, 0.7, 0.24, 0.9, 0x141212, 'grunge'); const [hx, hz] = q.at(0.62, side * 0.9), dq = local(k, hx, hz, ry + side * 0.7); dq.box(-0.45, 0.3, 0, 0.9, 0.56, 0.06, 0x241c1a, 'grunge');
    for (const [u, y, s, w, h] of [[-1.6, 0.62, 1, 0.6, 0.26], [0.2, 0.5, -1, 0.9, 0.2], [-0.7, 0.7, -1, 0.5, 0.2]]) q.box(u, y, s * 0.9, w, h, 0.02, dim(color, 0.62), 'grunge');
    for (let i = 0; i < 6; i++) q.box((hash(i, seed) - 0.5) * 5.4, 0, (hash(seed, i) - 0.5) * 3.2, 0.28, 0.04, 0.2, i % 2 ? 0x1b1816 : 0x4a3226, 'grunge');
  }
}
/** A city bus or, short, an army lorry's cab: rounded nose and tail, a band of windows. */
export function coach(k: Kit, x: number, z: number, ry: number, color: number, len = 9.9, burnt = false) {
  const q = local(k, x, z, ry), a = len / 2, c = burnt ? 0x3a2c26 : color, half = (y: number) => 1.2 - Math.max(0, y - 1.3) * 0.07;
  q.geo(slab([[a - 0.1, 0.36], [a, 0.6], [a - 0.02, 1.45], [a - 0.14, 2.5], [a - 0.42, 2.82], [-a + 0.35, 2.86], [-a + 0.06, 2.6], [-a, 1.4], [-a + 0.04, 0.5], [-a + 0.2, 0.34], ...arch(-a * 0.6, 0.5, 0.32).reverse(), ...arch(a * 0.62, 0.5, 0.32).reverse()] as P2[], half), 0, 0, 0, c, 'grunge');
  for (const s of [-1, 1]) {
    for (let i = 0, n = Math.round(len / 1.25); i < n; i++) q.box(-a + 0.62 + (i + 0.4) * (len - 1.1) / n, 1.5, s * 1.17, (len - 1.1) / n - 0.16, 0.85, 0.06, burnt && i % 3 ? 0x090909 : 0x121a22); q.box(0, 1.2, s * 1.2, len - 0.5, 0.12, 0.03, burnt ? 0x2a201c : 0xc9c0a4, 'grunge');
    for (const u of [-a * 0.6, a * 0.62]) { const [px, pz] = q.at(u, s * 1.04); cyl(k, px, 0, pz, 0.47, 0.47, 0.28, 0x141517, 'flat', 12, 1, 1, { ry, rx: Math.PI / 2 }); q.box(u, 0.3, s * 1.19, 0.34, 0.34, 0.03, 0x6f7476, 'flat', 0, 0.78); }
  }
  for (const s of [-1, 1]) q.box(s * (a - 0.06), 1.45, 0, 0.12, 1.0, 1.9, 0x121a22); q.box(a - 0.02, 2.52, 0, 0.1, 0.24, 1.3, 0x14181a); for (const v of [-0.8, 0.8]) q.box(a, 0.7, v, 0.06, 0.2, 0.3, 0xcfc8b0); q.box(-0.6, 2.86, 0, 2.2, 0.22, 1.5, dim(c, 0.7), 'grunge');
}

// ---- things on pavements --------------------------------------------------------------------------------------
/** A street tree: a trunk that forks and a crown of round masses, darker underneath. */
export function streetTree(k: Kit, x: number, z: number, h = 3.4, seed = 0) {
  const s = Math.floor(x * 3 + z * 7) + seed, bark = 0x4a3a2c, big = 0.86 + hash(s, 1) * 0.35;
  cyl(k, x, 0, z, 0.24, 0.14, h, bark, 'wood', 7, 1, 1.6); cyl(k, x, 0, z, 0.38, 0.22, 0.4, bark, 'wood', 7);
  for (let i = 0; i < 3; i++) { const a = hash(s, i + 4) * 2 + i * 2.1; k.add(new THREE.CylinderGeometry(0.05, 0.11, 1.7, 5), x + Math.sin(a) * 0.5, h * 0.9 + 0.5, z + Math.cos(a) * 0.5, bark, 'flat', { ry: a, rx: 0.72 }); }
  const lobes = [[0, 1.15, 0, 1.35], [1, 0.55, 0.3, 1], [-0.85, 0.65, 0.65, 0.98], [0.1, 0.5, -1.05, 1.02], [-0.65, 1.35, -0.5, 0.86], [0.7, 1.45, -0.35, 0.8], [0.35, 0.75, 1.0, 0.9]];
  lobes.forEach(([a, b, c, r], i) => {
    const g = new THREE.IcosahedronGeometry(r * big, 1), p = g.attributes.position; for (let j = 0; j < p.count; j++) { const px = p.getX(j), py = p.getY(j), pz = p.getZ(j), n = 1 + 0.16 * Math.sin(px * 5 + s + i) * Math.cos(pz * 4.4 - i) + 0.1 * Math.sin(py * 7 + s); p.setXYZ(j, px * n, py * n * 0.82, pz * n); } g.computeVertexNormals();
    k.add(g, x + a * big, h + b * big, z + c * big, b < 0.7 ? [0x35492c, 0x3b5030][i % 2] : [0x56703c, 0x64803f, 0x4c6838][(i + s) % 3 < 0 ? 0 : (i + s) % 3], 'grunge');
  });
}
/** Tapered pole, an arm that curves over, and the lamp. */
export function streetLamp(k: Kit, x: number, z: number, dx: number, dz: number, h = 6.6) {
  const l = Math.hypot(dx, dz), a = Math.atan2(dx, dz); cyl(k, x, 0, z, 0.2, 0.16, 0.6, 0x33383a, 'grunge', 8); cyl(k, x, 0.6, z, 0.1, 0.06, h - 0.9, 0x474d50, 'flat', 7);
  for (let i = 0; i < 4; i++) { const t0 = i / 4, t1 = (i + 1) / 4, y0 = h - 0.35 + Math.sin(t0 * 1.57) * 0.55, y1 = h - 0.35 + Math.sin(t1 * 1.57) * 0.55, m = (t0 + t1) / 2, len = Math.hypot(l / 4, y1 - y0) + 0.05; k.add(boxGeo(0.08, 0.08, len), x + dx * m, (y0 + y1) / 2, z + dz * m, 0x474d50, 'flat', { ry: a, rx: -Math.atan2(y1 - y0, l / 4) }); }
  k.add(boxGeo(0.26, 0.12, 0.7), x + dx, h + 0.17, z + dz, 0x6f767a, 'flat', { ry: a });
}
/** Traffic lights on a mast arm over the road. They have no power. */
export function signals(k: Kit, x: number, z: number, dx: number, dz: number) {
  cyl(k, x, 0, z, 0.16, 0.09, 5.6, 0x3b4043, 'flat', 8); const l = Math.hypot(dx, dz), a = Math.atan2(dx, dz); k.add(boxGeo(0.1, 0.1, l), x + dx / 2, 5.4, z + dz / 2, 0x3b4043, 'flat', { ry: a });
  for (const t of [0.55, 0.96]) { k.add(boxGeo(0.32, 0.95, 0.26), x + dx * t, 4.95, z + dz * t, 0xa8862c, 'grunge', { ry: a }); [0x5a1a14, 0x5a4412, 0x143c22].forEach((c, i) => { for (const s of [-1, 1]) cyl(k, x + dx * t + Math.cos(a) * 0.17 * s, 5.18 - i * 0.29, z + dz * t - Math.sin(a) * 0.17 * s, 0.1, 0.1, 0.05, c, 'flat', 8, 1, 1, { ry: a, rz: Math.PI / 2 }); }); }
}
