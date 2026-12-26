import * as THREE from 'three';
import type { Level } from '../level';
import { P, type Finish } from '../interiors/kit';
import { Spot } from '../interiors/bedrooms';
import { band, planeGeo } from '../interiors/common';
import type { Dir, FloorPlan } from './plan';

/** Shared parts of the Super's floor: wall-aligned pieces with round metalwork, bar lettering, keys and tags. */
const YAW: Record<Dir, number> = { '+z': 0, '-z': Math.PI, '+x': Math.PI / 2, '-x': -Math.PI / 2 };
export const SOOT = 0x26272a, IVORY = 0xc9bea2, INK = 0x2a2826, BRASS = 0xa88a4a, WALNUT = 0x4a3222, OAK = 0x72543a;
export type Axis = 'u' | 'y' | 'v';

export class Piece extends Spot {
  constructor(readonly lv: Level, readonly face: Dir, x: number, z: number) { super(lv, x, z, YAW[face]); }
  /** Flat paint or paper facing the room, centred on y. */
  quad(u: number, y: number, v: number, w: number, h: number, c: number, f: Finish = 'flat', tilt = 0) {
    const [x, z] = this.at(u, v); this.lv.kit.add(planeGeo(w, h), x, y, z, c, f, { ry: this.ry, rz: tilt });
  }
  /** Round bar centred on (u, y, v). */
  cyl(u: number, y: number, v: number, r: number, len: number, axis: Axis, c: number, seg = 8, f: Finish = 'flat', top = r) {
    const [x, z] = this.at(u, v);
    this.lv.kit.add(new THREE.CylinderGeometry(top, r, len, seg), x, y, z, c, f, { ry: this.ry, rx: axis === 'v' ? Math.PI / 2 : 0, rz: axis === 'u' ? Math.PI / 2 : 0 });
  }
  /** Hoop facing the room. */
  hoop(u: number, y: number, v: number, r: number, t: number, c: number, seg = 16) { this.geo(new THREE.TorusGeometry(r, t, 4, seg), u, y, v, c); }
  /** Flat hoop round the local origin at height y. */
  geoFlat(r: number, y: number) { this.lv.kit.add(new THREE.TorusGeometry(r, 0.018, 4, 20), this.x, y, this.z, BRASS, 'flat', { rx: Math.PI / 2 }); }
  /** Hand wheel: hoop, hub and spokes. */
  wheel(u: number, y: number, v: number, r: number, t: number, c: number, spokes = 5, seg = 16, turn = 0) {
    this.hoop(u, y, v, r, t, c, seg); this.cyl(u, y, v, r * 0.2, t * 3, 'v', c, 8);
    for (let i = 0; i < spokes; i++) { const a = turn + i / spokes * Math.PI * 2; this.box(u + Math.cos(a) * r / 2, y + Math.sin(a) * r / 2 - t * 0.6, v, r, t * 1.2, t, c, 'flat', { rz: a }); }
  }
  /** Straight square rod between two points. */
  rod(a: [number, number, number], b: [number, number, number], t: number, c: number) {
    const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], len = Math.hypot(...d);
    this.box((a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - t / 2, (a[2] + b[2]) / 2, t, t, len, c, 'flat', { ry: Math.atan2(d[0], d[2]), rx: -Math.asin(d[1] / len) });
  }
  /** Slack cable. */
  cable(a: [number, number, number], b: [number, number, number], sag: number, t: number, c: number, n = 5) {
    const p = (i: number): [number, number, number] => { const s = i / n; return [a[0] + (b[0] - a[0]) * s, a[1] + (b[1] - a[1]) * s - sag * 4 * s * (1 - s), a[2] + (b[2] - a[2]) * s]; };
    for (let i = 0; i < n; i++) this.rod(p(i), p(i + 1), t, c);
  }
  pic(u: number, y: number, w: number, h: number, frame: number, ground: number, bands: [number, number, number, number, number][] = [], v = 0.014, border = 0.05) {
    const [x, z] = this.at(u, v); this.lv.kit.picture(this.face, x, y, z, w, h, frame, ground, bands, 0, border);
  }
  /** Numerals and A to D built from bars; (u, y) is the middle of the word. */
  text(u: number, y: number, v: number, h: number, word: string, c: number) {
    const w = h * 0.56, step = w * 1.3;
    [...word].forEach((ch, i) => { for (const [a, b, d, e] of GLYPH[ch]) this.quad(u + (i - (word.length - 1) / 2) * step + ((a + b) / 2 - 0.5) * w, y + ((d + e) / 2 - 0.5) * h, v, (b - a) * w, (e - d) * h, c); });
  }
  /** A key on its hook with a paper tag below. */
  key(u: number, y: number, v: number, tag: number, metal = BRASS) {
    this.quad(u, y, v + 0.014, 0.022, 0.026, SOOT); this.quad(u, y - 0.045, v + 0.012, 0.045, 0.045, metal); this.quad(u, y - 0.105, v + 0.012, 0.016, 0.085, metal); this.quad(u + 0.014, y - 0.135, v + 0.012, 0.022, 0.02, metal);
    this.quad(u, y - 0.2, v + 0.016, 0.062, 0.09, tag);
  }
  /** Lines of writing, never legible. */
  lines(u: number, y: number, v: number, w: number, h: number, n: number, c: number) {
    for (let i = 0; i < n; i++) { const l = w * (0.72 + ((i * 5) % 4) * 0.09); this.quad(u - (w - l) / 2, y + h / 2 - (i + 0.5) * h / n, v, l, h / n * 0.3, c); }
  }
}

type Bar = [number, number, number, number];
const T: Bar = [0, 1, 0.84, 1], M: Bar = [0, 1, 0.42, 0.58], B: Bar = [0, 1, 0, 0.16], UL: Bar = [0, 0.26, 0.5, 1], UR: Bar = [0.74, 1, 0.5, 1], LL: Bar = [0, 0.26, 0, 0.5], LR: Bar = [0.74, 1, 0, 0.5];
const t: Bar = [0, 0.82, 0.84, 1], m: Bar = [0, 0.82, 0.42, 0.58], b: Bar = [0, 0.82, 0, 0.16];
const GLYPH: Record<string, Bar[]> = {
  '1': [[0.36, 0.64, 0, 1], [0.12, 0.36, 0.72, 0.88]], '2': [T, UR, M, LL, B], '3': [T, UR, M, LR, B], '4': [UL, M, UR, LR], '5': [T, UL, M, LR, B], '6': [T, UL, M, LL, LR, B],
  A: [T, UL, UR, M, LL, LR], B: [t, m, b, UL, LL, [0.74, 1, 0.56, 0.9], [0.74, 1, 0.1, 0.44]], C: [T, B, UL, LL], D: [t, b, UL, LL, [0.74, 1, 0.12, 0.88]], E: [T, m, B, UL, LL],
};

/** The plan's own rectangle as a frame: origin in the middle of the back edge, facing the user. */
export function piece(L: Level, plan: FloorPlan, kind: string) {
  const p = plan.furniture.find((q) => q.kind === kind)!, [x0, z0, x1, z1] = p.rect, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, alongX = p.faces[1] === 'z';
  const s = new Piece(L, p.faces, alongX ? cx : p.faces === '+x' ? x0 : x1, alongX ? (p.faces === '+z' ? z0 : z1) : cz);
  return { s, w: alongX ? x1 - x0 : z1 - z0, d: alongX ? z1 - z0 : x1 - x0, h: p.height };
}

/** Flat paint on the floor. */
export function floorQuad(L: Level, x: number, z: number, w: number, d: number, c: number, f: Finish = 'flat', y = 0.012, turn = 0) {
  L.kit.add(planeGeo(w, d), x, y, z, c, f, { rx: -Math.PI / 2, rz: turn });
}
export function floorRing(L: Level, x: number, z: number, r0: number, r1: number, c: number, y = 0.012, f: Finish = 'flat') {
  L.kit.add(r0 ? new THREE.RingGeometry(r0, r1, 32) : new THREE.CircleGeometry(r1, 32), x, y, z, c, f, { rx: -Math.PI / 2 });
}
/** Bar lettering on the floor, its top pointing along `a` (0 is north seen from the south, -z). */
export function floorText(L: Level, x: number, z: number, h: number, word: string, c: number, a = 0, y = 0.02) {
  const w = h * 0.56, step = w * 1.3, cs = Math.cos(a), sn = Math.sin(a);
  [...word].forEach((ch, i) => { for (const [l, r, d, e] of GLYPH[ch]) {
    const u = (i - (word.length - 1) / 2) * step + ((l + r) / 2 - 0.5) * w, v = ((d + e) / 2 - 0.5) * h;
    L.kit.add(planeGeo((r - l) * w, (e - d) * h), x + u * cs - v * sn, y, z - u * sn - v * cs, c, 'flat', { rx: -Math.PI / 2, ry: a });
  } });
}

export interface Shell { x0: number; x1: number; z0: number; z1: number; gaps?: { N?: [number, number][]; S?: [number, number][]; W?: [number, number][]; E?: [number, number][] } }
/** Every wall of a room as [axis, inner face, direction into the room, from, to, door gaps]. S is z0, N is z1. */
export function walls(r: Shell) {
  return [['x', r.z0, 1, r.x0, r.x1, r.gaps?.S ?? []], ['x', r.z1, -1, r.x0, r.x1, r.gaps?.N ?? []], ['z', r.x0, 1, r.z0, r.z1, r.gaps?.W ?? []], ['z', r.x1, -1, r.z0, r.z1, r.gaps?.E ?? []]] as ['x' | 'z', number, 1 | -1, number, number, [number, number][]][];
}
/** One horizontal course round a room. Above door height it closes over the doors. */
export function course(L: Level, r: Shell, y0: number, y1: number, thick: number, c: number, f: Finish = 'grunge') {
  for (const [axis, inner, into, a, e, gaps] of walls(r)) band(L.kit, axis, inner, into, a, e, y0 >= 2.29 ? [] : gaps, y0, y1, thick, c, f);
}
/** Wall colour above the panelling, joined up over the doors. */
export function upper(L: Level, r: Shell, y0: number, c: number, f: Finish = 'grunge', thick = 0.012) { course(L, r, y0, 2.3, thick, c, f); course(L, r, 2.3, 3, thick, c, f); }
/** Even vertical marks round a room, clear of the doors. */
export function uprights(L: Level, r: Shell, step: number, w: number, y0: number, y1: number, v: number, c: number, f: Finish = 'flat') {
  for (const [axis, inner, into, a, e, gaps] of walls(r)) {
    const s = new Piece(L, (into > 0 ? '+' : '-') + (axis === 'x' ? 'z' : 'x') as Dir, axis === 'x' ? 0 : inner, axis === 'x' ? inner : 0), sign = Math.round(s.at(1, 0)[axis === 'x' ? 0 : 1]);
    const n = Math.floor((e - a) / step), mid = (a + e) / 2;
    for (let i = 0; i <= n; i++) { const p = mid + (i - n / 2) * step; if (p < a + w / 2 || p > e - w / 2 || gaps.some(([g, h]) => p > g - w / 2 - 0.02 && p < h + w / 2 + 0.02 && y0 < 2.3)) continue; s.quad(p * sign, (y0 + y1) / 2, v, w, y1 - y0, c, f); }
  }
}
export function power(L: Level, x: number, z: number) { return L.ceiling.find((c) => c.light.position.x === x && c.light.position.z === z)!.mat; }

/** Pair of curtains beside a window, on a rod. */
export function drapes(s: Piece, c: number, rod: number, hem = 0.05, w = 0.42, top = 2.5, pleats = 3) {
  for (const i of [-1, 1]) s.curtain(i * (0.86 + w / 2), hem, 0.16, w, top - hem, c, pleats);
  s.box(0, top, 0.17, 1.72 + w * 2 + 0.16, 0.05, 0.05, rod); for (const i of [-1, 1]) s.box(i * (0.92 + w), top - 0.03, 0.1, 0.05, 0.11, 0.18, rod);
}
/** Lamp on the ceiling circuit, bankers' kind. */
export function deskLamp(s: Piece, u: number, y: number, v: number, base: number, m: THREE.Material) {
  s.box(u, y, v, 0.2, 0.03, 0.14, base); s.box(u, y + 0.03, v - 0.03, 0.03, 0.28, 0.03, base);
  s.glow(u, y + 0.24, v + 0.02, 0.12, 0.05, m); s.rings(u, y + 0.27, v + 0.02, [[0, 0.36, 0.2], [0.09, 0.28, 0.1]], base, 'flat', 0.2);
}
export { P };
