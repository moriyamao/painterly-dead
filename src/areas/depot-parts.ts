import * as THREE from 'three';
import { mat, signMaterial } from '../materials';
import type { Level } from '../level';
import { Kit, type Finish } from '../interiors/kit';
import { INK, IVORY, Piece } from '../condo/floor4-parts';
import { band, doorTrim } from '../interiors/common';
import { light } from './build';

/** Shared parts of the depot. A Wall is a frame against one wall: u runs along it, v out into the room. */
export const HAZARD = 0xb08a2c, STEEL = 0x59646a, STEEL_DARK = 0x353d42, RUST = 0x7a4a30, RUBBER = 0x1d1f21, PAPER = 0xc9bea2, SKIRT = 0x2a2d2e, ORANGE = 0xa8582c;

export class Wall extends Piece {
  /** Box by its back: v is the distance of its back from the wall. */
  put(u: number, y: number, v: number, w: number, h: number, d: number, c: number, f: Finish = 'flat') { this.box(u, y, v + d / 2, w, h, d, c, f); }
  /** Yellow and black bands along the front, w wide and h high. */
  hazard(u: number, y: number, v: number, w: number, h: number, n: number) {
    this.quad(u, y + h / 2, v, w, h, HAZARD);
    for (let i = 0; i < n; i += 2) this.quad(u - w / 2 + (i + 0.5) * w / n, y + h / 2, v + 0.004, w / n, h, RUBBER);
  }
  /** Slatted bench with its back to the wall, 0.46 deep. */
  bench(u: number, w: number, c: number, iron = STEEL_DARK, f: Finish = 'planks') {
    for (const s of [-1, 1]) { this.put(u + s * (w / 2 - 0.18), 0, 0.04, 0.08, 0.42, 0.38, iron); this.put(u + s * (w / 2 - 0.18), 0.42, 0.02, 0.08, 0.5, 0.04, iron); }
    for (let i = 0; i < 3; i++) this.put(u, 0.42, 0.03 + i * 0.148, w, 0.05, 0.125, c, f);
    for (const y of [0.6, 0.78]) this.put(u, y, 0.03, w, 0.13, 0.04, c, f);
    this.solid(w, 0.92, 0.46, u);
  }
  /** Run of steel doors: lockers, luggage boxes. `rows` high, back to the wall. */
  lockers(u: number, w: number, h: number, d: number, n: number, rows: number, body: number, door: number, odd = door) {
    this.put(u, 0, 0, w, 0.08, d - 0.04, SKIRT); this.put(u, 0.08, 0, w, h - 0.08, d - 0.025, body, 'grunge');
    const dw = w / n, dh = (h - 0.12) / rows;
    for (let r = 0; r < rows; r++) for (let i = 0; i < n; i++) {
      const x = u - w / 2 + (i + 0.5) * dw, y = 0.1 + r * dh;
      this.put(x, y + 0.015, d - 0.025, dw - 0.035, dh - 0.03, 0.02, (i * 3 + r * 5) % 7 === 3 ? odd : door, 'grunge');
      this.quad(x + dw * 0.3, y + dh * 0.5, d - 0.002, 0.035, 0.13, SKIRT);
      if (dh > 0.7) for (const o of [0.1, 0.17]) this.quad(x - dw * 0.04, y + dh - o, d - 0.002, dw * 0.5, 0.03, SKIRT);
    }
    this.solid(w, h, d, u);
  }
  /** Steel shelving, `bays` wide and four decks high, every deck stocked from the list. */
  shelves(u: number, w: number, d: number, bays: number, tones: number[], frame = STEEL_DARK, h = 1.95) {
    const step = w / bays;
    for (let b = 0; b <= bays; b++) for (const v of [0.01, d - 0.06]) this.put(u - w / 2 + 0.03 + b * (w - 0.06) / bays, 0, v, 0.06, h, 0.05, frame);
    this.put(u, 0.1, 0.005, w - 0.06, h - 0.16, 0.02, SKIRT);
    for (let r = 0; r < 4; r++) {
      const y = 0.1 + r * (h - 0.35) / 3.05; this.put(u, y, 0.03, w - 0.03, 0.05, d - 0.05, frame, 'grunge');
      for (let b = 0; b < bays; b++) {
        const c = u - w / 2 + step * (b + 0.5), n = (r * 2 + b * 3) % 5, t = tones[(r + b * 2) % tones.length], o = tones[(r + b * 2 + 1) % tones.length], Y = y + 0.05;
        if (n === 0) for (const s of [-1, 1]) { this.put(c + s * step * 0.23, Y, 0.05, step * 0.4, 0.32, d - 0.12, s < 0 ? t : o, 'grunge'); this.quad(c + s * step * 0.23, Y + 0.18, d - 0.065, step * 0.16, 0.1, PAPER); }
        else if (n === 1) for (let i = 0; i < 4; i++) this.rings(c + (i - 1.5) * step * 0.22, Y, d * 0.5, [[0, 0.2, 0.2], [0.27, 0.2, 0.2]], i % 2 ? t : o);
        else if (n === 2) { this.put(c, Y, 0.05, step * 0.8, 0.2, d - 0.12, o, 'grunge'); this.put(c, Y + 0.2, 0.1, step * 0.46, 0.14, d - 0.24, t); }
        else if (n === 3) for (let i = 0; i < 3; i++) this.put(c + (i - 1) * step * 0.28, Y, 0.05, step * 0.24, 0.26 - i * 0.05, d - 0.12, [t, o, STEEL][i], 'grunge');
        else for (const s of [-1, 1]) this.rings(c + s * step * 0.22, Y, d * 0.5, [[0, 0.34, 0.34], [0.1, 0.4, 0.4], [0.2, 0.34, 0.34]], RUBBER);
      }
    }
    this.solid(w, h, d, u);
  }
  /** Upright steel drum with two hoops; v is the middle. */
  drum(u: number, v: number, c: number, y = 0, h = 0.88) {
    this.cyl(u, y + h / 2, v, 0.28, h, 'y', c, 12, 'grunge'); for (const a of [0.3, 0.62]) this.cyl(u, y + h * a, v, 0.292, 0.035, 'y', STEEL_DARK, 12); this.cyl(u + 0.12, y + h + 0.01, v, 0.04, 0.03, 'y', SKIRT, 6);
  }
  extinguisher(u: number, y = 0.75) {
    this.put(u, y - 0.08, 0.01, 0.34, 0.86, 0.02, PAPER); this.cyl(u, y + 0.22, 0.1, 0.075, 0.44, 'y', 0x9a2f22, 10); this.cyl(u, y + 0.48, 0.1, 0.035, 0.09, 'y', RUBBER, 6); this.box(u, y + 0.52, 0.12, 0.05, 0.04, 0.16, RUBBER);
  }
}

/** Chair with its back to `face`'s wall side: it looks along `face`. */
export function chair(L: Level, face: '+x' | '-x' | '+z' | '-z', x: number, z: number, c: number, leg = STEEL_DARK) {
  const s = new Wall(L, face, x, z);
  for (const u of [-0.17, 0.17]) for (const v of [-0.17, 0.17]) s.box(u, 0, v, 0.04, 0.42, 0.04, leg);
  s.box(0, 0.42, 0, 0.42, 0.05, 0.42, c); s.box(0, 0.58, -0.19, 0.42, 0.3, 0.04, c); for (const u of [-0.17, 0.17]) s.box(u, 0.45, -0.19, 0.04, 0.3, 0.03, leg);
  s.solid(0.42, 0.88, 0.42, 0, -0.21);
}

/** Lettered plate on a wall. Only the middle `cut` of the 8 to 1 painted strip is shown, so short words fill it. Lit faintly, to read from across the hall. */
export function sign(s: Wall, u: number, y: number, v: number, w: number, words: string, cut = 0.5, glow = 0.4) {
  const h = w / 8 / cut, g = new THREE.PlaneGeometry(w, h), t = g.attributes.uv; for (let i = 0; i < 4; i++) t.setX(i, 0.5 + (t.getX(i) - 0.5) * cut);
  s.put(u, y - h / 2 - 0.04, v, w + 0.08, h + 0.08, 0.05, INK);
  const m = new THREE.Mesh(g, signMaterial(words, glow)), [x, z] = s.at(u, v + 0.056);
  m.position.set(x, y, z); m.rotation.y = s.ry; s.lv.group.add(m);
}

/** Round clock with bars for the hours. */
export function clock(s: Piece, u: number, y: number, v: number, r: number, rim = SKIRT) {
  s.cyl(u, y, v + 0.04, r, 0.08, 'v', rim, 18); s.cyl(u, y, v + 0.085, r * 0.86, 0.012, 'v', IVORY, 18);
  for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; s.quad(u + Math.sin(a) * r * 0.7, y + Math.cos(a) * r * 0.7, v + 0.095, r * (i % 3 ? 0.06 : 0.11), r * 0.18, INK, 'flat', -a); }
  s.quad(u - r * 0.14, y + r * 0.2, v + 0.098, r * 0.09, r * 0.5, INK, 'flat', 0.6); s.quad(u + r * 0.24, y - r * 0.05, v + 0.1, r * 0.07, r * 0.66, INK, 'flat', -1.78);
}

/** Draws into a group of its own, merged per finish, so the whole thing can move. */
export function moving(L: Level, into: THREE.Object3D, draw: () => void) {
  const g = new THREE.Group(), was = L.group, kit = L.kit;
  L.group = g; L.kit = new Kit(L); draw(); L.kit.finish(); L.group = was; L.kit = kit; into.add(g);
  return g;
}

/** Cold light behind dirty glass. */
export const night = () => mat(0x4a607c, 'none', 0x5f80b0, 0.5);

// ---- the wings: the yard side and the offices ------------------------------------------------------
/** An opening along a wall: its middle and its width. */
export type Gap = [at: number, wide: number];
type Axis = 'x' | 'z';
const SILL = 1.2, HEAD = 2.45, DOOR = 2.2;

/** A wall 0.2 thick drawn into the kit, with doorways 2.2 m high and windows from 1.2 to 2.45. Same shape and hit boxes as Level.wall. */
export function run(L: Level, axis: Axis, at: number, from: number, to: number, doors: Gap[], windows: Gap[], c: number, high = 3, f: Finish = 'grunge') {
  const put = (a: number, b: number, y0: number, y1: number) => {
    if (b - a < 0.01) return; const m = (a + b) / 2, x = axis === 'x';
    L.kit.box(x ? m : at, y0, x ? at : m, x ? b - a : 0.2, y1 - y0, x ? 0.2 : b - a, c, f);
    L.colliders.push(x ? { minX: a, maxX: b, minY: y0, maxY: y1, minZ: at - 0.1, maxZ: at + 0.1 } : { minX: at - 0.1, maxX: at + 0.1, minY: y0, maxY: y1, minZ: a, maxZ: b });
  };
  let cur = from;
  for (const [m, w, pane] of [...doors.map(([m, w]) => [m, w, 0]), ...windows.map(([m, w]) => [m, w, 1])].sort((p, q) => p[0] - q[0])) {
    put(cur, m - w / 2, 0, high); if (pane) { put(m - w / 2, m + w / 2, 0, SILL); put(m - w / 2, m + w / 2, HEAD, high); } else put(m - w / 2, m + w / 2, DOOR, high); cur = m + w / 2;
  }
  put(cur, to, 0, high);
}
/** Frames for the windows of a wall. Nobody gets through the bars. `shut` puts black glass with a little night in it behind them. */
export function frames(L: Level, axis: Axis, at: number, windows: Gap[], c: number, shut = false) {
  const x = axis === 'x', b = (u: number, y: number, w: number, h: number, d: number, q: number, f: Finish = 'grunge') => L.kit.box(x ? u : at, y, x ? at : u, x ? w : d, h, x ? d : w, q, f);
  for (const [m, w] of windows) {
    b(m, SILL - 0.05, w + 0.16, 0.07, 0.32, c); b(m, HEAD - 0.05, w + 0.1, 0.08, 0.26, c); for (const s of [-1, 1]) b(m + s * (w / 2 - 0.02), SILL, 0.08, HEAD - SILL, 0.26, c);
    const n = Math.round(w / 0.5); for (let i = 1; i < n; i++) b(m - w / 2 + i * w / n, SILL, i % 2 ? 0.03 : 0.06, HEAD - SILL, i % 2 ? 0.03 : 0.07, STEEL_DARK); b(m, 1.86, w, 0.05, 0.06, STEEL_DARK);
    if (shut) b(m, SILL, w, HEAD - SILL, 0.02, light(0x5f80b0, 0.13), 'glow');
  }
}
/** A side of a room: doorways, windows, and where there is no wall at all. */
export interface Side { d?: Gap[]; w?: Gap[]; o?: Gap[] }
/** A room by its walls' middle lines. N is the low z side. */
export interface Room { x0: number; x1: number; z0: number; z1: number; N?: Side; S?: Side; W?: Side; E?: Side }
/** Courses round a room, each cut away at the openings it would cross. [from, to, thickness, colour, finish]. `only` some of its walls, by letter. */
export function dress(L: Level, r: Room, courses: [number, number, number, number, Finish?][], trim?: number, only = 'NSWE') {
  for (const [i, [side, axis, inner, into, a, b]] of ([[r.N, 'x', r.z0 + 0.1, 1, r.x0 + 0.1, r.x1 - 0.1], [r.S, 'x', r.z1 - 0.1, -1, r.x0 + 0.1, r.x1 - 0.1], [r.W, 'z', r.x0 + 0.1, 1, r.z0 + 0.1, r.z1 - 0.1], [r.E, 'z', r.x1 - 0.1, -1, r.z0 + 0.1, r.z1 - 0.1]] as [Side | undefined, Axis, number, 1 | -1, number, number][]).entries()) {
    if (!only.includes('NSWE'[i])) continue;
    const ends = (g?: Gap[]) => (g ?? []).map(([m, w]) => [Math.max(a, m - w / 2), Math.min(b, m + w / 2)] as [number, number]);
    for (const [y0, y1, t, c, f = 'grunge'] of courses) {
      const cuts = [y0, ...[SILL, 2.3, HEAD].filter((y) => y > y0 && y < y1), y1];
      for (let i = 0; i + 1 < cuts.length; i++) { const p = cuts[i], q = cuts[i + 1]; band(L.kit, axis, inner, into, a, b, [...ends(side?.o), ...(p < 2.29 ? ends(side?.d) : []), ...(q > SILL + 0.01 && p < HEAD - 0.01 ? ends(side?.w) : [])], p, q, t, c, f); }
    }
    if (trim !== undefined) for (const [m, w] of side?.d ?? []) doorTrim(L.kit, axis, inner, into, m, w, trim);
  }
}
/** Lamp tray under the ceiling at (x, z), the tube along `along`. With a lamp's own material it goes with that lamp, else it is dead. */
export function tray(L: Level, x: number, z: number, along: Axis = 'x', m: THREE.Material | null = null, top = 3, drop = 0) {
  const k = L.kit, w = along === 'x' ? 1.9 : 0.34, d = along === 'x' ? 0.34 : 1.9, y = top - 0.12 - drop, tw = along === 'x' ? 1.7 : 0.2, td = along === 'x' ? 0.2 : 1.7;
  k.box(x, y + 0.02, z, w, 0.06, d, STEEL); if (drop) for (const s of [-0.7, 0.7]) k.box(x + (along === 'x' ? s : 0), y + 0.08, z + (along === 'x' ? 0 : s), 0.03, drop, 0.03, STEEL_DARK);
  if (m) L.box(x - tw / 2, x + tw / 2, y - 0.05, y + 0.02, z - td / 2, z + td / 2, m, false); else k.box(x, y - 0.05, z, tw, 0.07, td, 0x5a5e5a);
}
/** A suitcase standing on its long edge. */
export function suitcase(s: Wall, u: number, y: number, v: number, w: number, h: number, d: number, c: number) {
  s.soft(u, y, v, w, h, d, c, 0.03); for (const a of [-0.28, 0.28]) s.box(u + a * w, y, v, 0.04, h + 0.006, d + 0.012, SKIRT); s.box(u, y + h, v, 0.16, 0.035, 0.04, SKIRT);
}
