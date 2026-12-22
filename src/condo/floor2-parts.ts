import * as THREE from 'three';
import type { Level } from '../level';
import type { Dir, FloorPlan, Piece, Rect } from './plan';
import { P, type Finish, type Kit, type Turn } from '../interiors/kit';
import { Spot } from '../interiors/bedrooms';

/** Drawing helpers for floor 2. Nothing in here adds a hit box: those come from the plan. */
export type Bar = [number, number, number, number];
export type Bands = [number, number, number, number, number][];
const YAW: Record<Dir, number> = { '+z': 0, '-z': Math.PI, '+x': Math.PI / 2, '-x': -Math.PI / 2 };
export const TAU = Math.PI * 2;

const topGeo = (w: number, d: number) => new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2);

/** A furniture frame: u runs to the viewer's right along the back edge, v comes out of it. It carries the size from the plan. */
export class Frame extends Spot {
  constructor(readonly lv: Level, x: number, z: number, readonly face: Dir, readonly w = 0, readonly d = 0, readonly h = 0) { super(lv, x, z, YAW[face]); }
  override solid() { /* the plan already placed the hit box */ }
  /** Paint-thin boxes keep only the face that can be seen: the front of a mark on a wall, the top of one on a table. */
  override box(u: number, y: number, v: number, w: number, h: number, d: number, color: number, finish: Finish = 'flat', t: Turn = {}) {
    if (finish === 'flat' && d <= 0.008 && !t.ry) this.put(new THREE.PlaneGeometry(w, h), u, y + h / 2, v + d / 2, color, 'flat', t.rx, 0, t.rz);
    else if (finish === 'flat' && h <= 0.006 && !t.rx && !t.rz) this.put(topGeo(w, d), u, y + h, v, color, 'flat', 0, t.ry);
    else super.box(u, y, v, w, h, d, color, finish, t);
  }
  put(g: THREE.BufferGeometry, u: number, y: number, v: number, color: number, finish: Finish = 'flat', rx = 0, ry = 0, rz = 0) {
    const [x, z] = this.at(u, v); this.lv.kit.add(g, x, y, z, color, finish, { rx, ry: ry + this.ry, rz });
  }
  /** Cylinder with its middle at u, y, v, lying along the given axis of the frame. */
  cyl(u: number, y: number, v: number, r: number, len: number, axis: 'u' | 'y' | 'v', color: number, finish: Finish = 'flat', seg = 10, top = r) {
    seg = Math.min(seg, r < 0.03 ? 5 : r < 0.07 ? 6 : r < 0.13 ? 8 : r < 0.2 ? 10 : 14);   // small parts are a few brush strokes wide
    this.put(new THREE.CylinderGeometry(top, r, len, seg), u, y, v, color, finish, axis === 'v' ? Math.PI / 2 : 0, 0, axis === 'u' ? Math.PI / 2 : 0);
  }
  ball(u: number, y: number, v: number, w: number, h: number, d: number, color: number, finish: Finish = 'flat', ry = 0) {
    const g = Math.max(w, h, d) < 0.15 ? new THREE.SphereGeometry(0.5, 5, 3) : new THREE.SphereGeometry(0.5, 7, 5); g.scale(w, h, d); g.computeVertexNormals(); this.put(g, u, y, v, color, finish, 0, ry);
  }
  pic(u: number, y: number, w: number, h: number, frame: number, ground: number, bands: Bands = [], tilt = 0, border = 0.05) {
    const [x, z] = this.at(u, 0.014), iw = w - border * 2, ih = h - border * 2, c = Math.cos(tilt), q = Math.sin(tilt);
    this.lv.kit.picture(this.face, x, y, z, w, h, frame, ground, [], tilt, border);
    bands.forEach(([u0, u1, v0, v1, color], i) => {
      const a = (u0 + u1 - 1) / 2 * iw, b = (v0 + v1 - 1) / 2 * ih;
      this.put(new THREE.PlaneGeometry((u1 - u0) * iw, (v1 - v0) * ih), u + a * c - b * q, y + a * q + b * c, 0.059 + i * 0.002, color, 'flat', 0, 0, tilt);
    });
  }
  /** Four legs inside the footprint, set `inset` from its edges. */
  legs(w: number, d: number, h: number, t: number, color: number, inset = 0, finish: Finish = 'planks') {
    for (const s of [-1, 1]) for (const v of [inset + t / 2, d - inset - t / 2]) this.box(s * (w / 2 - inset - t / 2), 0, v, t, h, t, color, finish);
  }
}

export function frameOf(L: Level, p: Piece): Frame {
  const [x0, z0, x1, z1] = p.rect, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, X = p.faces[1] === 'x';
  const [x, z] = p.faces === '+x' ? [x0, cz] : p.faces === '-x' ? [x1, cz] : p.faces === '+z' ? [cx, z0] : [cx, z1];
  return new Frame(L, x, z, p.faces, X ? z1 - z0 : x1 - x0, X ? x1 - x0 : z1 - z0, p.height);
}

export type Side = 'n' | 's' | 'e' | 'w';
/** The inside of one flat: its four wall faces, and where they are broken by doors and windows. North is z max. */
export class Room {
  x0: number; x1: number; z0: number; z1: number;
  open: { side: Side; a: number; hw: number; y0: number; y1: number; win: boolean }[] = [];
  /** Where a wall's finish starts and stops, if it is not the whole wall. */
  cut: Partial<Record<Side, [number, number]>> = {};
  constructor(readonly L: Level, r: Rect, private pieces: Piece[] = []) { this.x0 = r[0] + 0.1; this.z0 = r[1] + 0.1; this.x1 = r[2] - 0.1; this.z1 = r[3] - 0.1; }
  door(side: Side, a: number, width = 1.4) { this.open.push({ side, a, hw: width / 2, y0: 0, y1: 2.2, win: false }); }
  /** Every piece of one kind, in plan order. */
  all(kind: string): Frame[] { return this.pieces.filter((p) => p.kind === kind).map((p) => frameOf(this.L, p)); }
  one(kind: string): Frame { return this.all(kind)[0]; }
  /** A frame standing on a wall, `a` metres along it in world coordinates. */
  on(side: Side, a: number): Frame {
    return side === 's' ? new Frame(this.L, a, this.z0, '+z') : side === 'n' ? new Frame(this.L, a, this.z1, '-z')
      : side === 'w' ? new Frame(this.L, this.x0, a, '+x') : new Frame(this.L, this.x1, a, '-x');
  }
  strip(side: Side, y0: number, y1: number, t: number, color: number, finish: Finish = 'flat') {
    const long = side === 'n' || side === 's', [from, to] = this.cut[side] ?? (long ? [this.x0, this.x1] : [this.z0, this.z1]);
    const seg = (a: number, b: number, lo: number, hi: number) => {
      if (b - a > 0.01 && hi - lo > 0.005) this.on(side, (a + b) / 2).box(0, lo, t / 2, b - a, hi - lo, t, color, finish);
    };
    let cur = from;
    for (const o of this.open.filter((q) => q.side === side && q.y0 < y1 && q.y1 > y0 && (!q.win || t > 0.025)).sort((p, q) => p.a - q.a)) {
      seg(cur, o.a - o.hw, y0, y1); seg(o.a - o.hw, o.a + o.hw, y0, Math.min(y1, o.y0)); seg(o.a - o.hw, o.a + o.hw, Math.max(y0, o.y1), y1);
      cur = o.a + o.hw;
    }
    seg(cur, to, y0, y1);
  }
  around(y0: number, y1: number, t: number, color: number, finish: Finish = 'flat') { for (const s of ['n', 's', 'e', 'w'] as Side[]) this.strip(s, y0, y1, t, color, finish); }
  /** Paint, panelling, skirting, rails, ceiling edge and the casings of the door and windows. */
  shell(c: { wall: number; low: number; h: number; lowFinish?: Finish; trim: number; rail?: number; edge?: number }) {
    const rail = c.rail ?? c.trim;
    this.around(c.h, 3, 0.012, c.wall, 'grunge');
    this.around(0, c.h, 0.02, c.low, c.lowFinish ?? 'grunge');
    this.around(0, 0.14, 0.036, c.trim, 'planks'); this.around(c.h, c.h + 0.055, 0.045, rail, 'planks');
    this.around(2.9, 3, 0.07, c.edge ?? c.trim, 'planks');
    for (const o of this.open) {
      const f = this.on(o.side, o.a), top = o.win ? 2.3 : 2.2, low = o.win ? 1 : 0, hw = o.win ? 0.82 : o.hw;
      for (const s of [-1, 1]) f.box(s * (hw + 0.05), low, 0.022, 0.1, top - low, 0.044, c.trim, 'planks');
      f.box(0, top, 0.024, hw * 2 + 0.2, 0.1, 0.048, c.trim, 'planks');
      if (!o.win) { for (const s of [-1, 1]) f.box(s * (hw - 0.006), 0, -0.05, 0.012, 2.2, 0.1, c.trim, 'planks'); f.box(0, 2.188, -0.05, hw * 2, 0.012, 0.1, c.trim, 'planks'); }   // this room's half of the reveal
    }
  }
  windows() { return this.open.filter((o) => o.win).map((o) => this.on(o.side, o.a)); }
}

export function roomOf(L: Level, plan: FloorPlan, id: string): Room {
  const r = plan.rooms.find((q) => q.id === id)!.rect, room = new Room(L, r, plan.furniture.filter((p) => p.room === id));
  for (const d of plan.doors) if (d.id === id) room.door(d.z > room.z1 ? 'n' : 's', d.x, d.width);
  for (const w of plan.windows) {
    const side = w.wall[0] as Side;
    if (side === 'w' ? r[0] === 2 && w.at > r[1] && w.at < r[3] : w.at > r[0] && w.at < r[2] && (side === 'n' ? r[3] === 34 : r[1] === 8))
      room.open.push({ side, a: w.at, hw: 0.88, y0: 0.88, y1: 2.32, win: true });
  }
  return room;
}

/** Pole and a pair of drawn-back curtains, clear of the glass. */
export function drapes(f: Frame, color: number, pole: number, hem = 0.06, tie = 0) {
  f.cyl(0, 2.5, 0.12, 0.022, 2.95, 'u', pole, 'flat', 6);
  for (const s of [-1, 1]) {
    f.ball(s * 1.5, 2.5, 0.12, 0.08, 0.08, 0.08, pole); f.box(s * 1.38, 2.46, 0.055, 0.04, 0.06, 0.1, pole);
    f.curtain(s * 1.17, hem, 0.115, 0.5, 2.44 - hem, color, 3);
    if (tie) f.box(s * 1.17, 1.05, 0.12, 0.5, 0.07, 0.15, tie, 'fabric');
  }
}
/** Roller blind, wound up above the glass, with a cord. */
export function blind(f: Frame, color: number, drop = 0.16) {
  f.cyl(0, 2.42, 0.1, 0.055, 1.86, 'u', color, 'fabric', 8); f.box(0, 2.42 - drop, 0.07, 1.76, drop, 0.012, color, 'fabric'); f.box(0, 2.4 - drop, 0.07, 1.78, 0.03, 0.03, P.walnut, 'planks');
  f.box(0.78, 1.9 - drop, 0.08, 0.012, 0.5, 0.012, P.ivory);
}

/** Closed base units with a worktop. `sink` is where the basin sits, or null. */
export function counter(f: Frame, c: { body: number; front: number; top: number; pull: number; kick?: number }, sink: number | null, splash = 0.42) {
  const { w, d, h } = f, n = Math.max(2, Math.round(w / 0.6)), bay = w / n;
  f.box(0, 0, d / 2 - 0.04, w - 0.04, 0.1, d - 0.08, c.kick ?? P.soot);
  f.box(0, 0.1, d / 2 - 0.025, w, h - 0.15, d - 0.05, c.body, 'planks'); f.box(0, h - 0.05, d / 2, w, 0.05, d, c.top, 'stone');
  if (splash) f.box(0, h, 0.03, w, splash, 0.018, 0xb4b2a0, 'tiles');
  for (let i = 0; i < n; i++) {
    const u = (i + 0.5 - n / 2) * bay;
    f.box(u, 0.13, d - 0.04, bay - 0.03, h * 0.55, 0.022, c.front, 'planks'); f.box(u, h * 0.55 + 0.16, d - 0.04, bay - 0.03, h - 0.24 - h * 0.55, 0.022, c.front, 'planks');
    f.box(u + (i % 2 ? -1 : 1) * (bay / 2 - 0.08), h * 0.42, d - 0.02, 0.025, 0.13, 0.022, c.pull); f.box(u, h - 0.16, d - 0.02, 0.14, 0.025, 0.022, c.pull);
  }
  if (sink === null) return;
  f.box(sink, h, d / 2 + 0.03, 0.66, 0.012, d - 0.2, P.steel); f.box(sink, h + 0.012, d / 2 + 0.03, 0.56, 0.004, d - 0.3, 0x2f3638);
  f.box(sink, h, 0.1, 0.05, 0.3, 0.05, P.steel); f.box(sink, h + 0.27, 0.19, 0.04, 0.035, 0.2, P.steel); for (const s of [-1, 1]) f.cyl(sink + s * 0.13, h + 0.05, 0.1, 0.035, 0.08, 'y', P.steel, 'flat', 6);
}

/** Round-shouldered refrigerator with a freezer flap. */
export function fridge(f: Frame, color: number, seam: number) {
  const { w, d, h } = f;
  f.box(0, 0, d / 2, w - 0.14, 0.09, d - 0.14, P.soot);
  f.rings(0, 0.08, d / 2, [[0, w, d - 0.05], [h - 0.26, w, d - 0.05], [h - 0.14, w - 0.07, d - 0.1], [h - 0.08, w - 0.24, d - 0.26]], color, 'flat', 0.16);
  f.box(0, h * 0.68, d - 0.023, w - 0.05, 0.022, 0.012, seam); f.box(0, 0.2, d - 0.022, w - 0.1, 0.02, 0.01, seam);
  f.box(w / 2 - 0.1, h * 0.4, d - 0.012, 0.05, 0.38, 0.024, P.steel); f.box(w / 2 - 0.1, h * 0.72, d - 0.012, 0.05, 0.17, 0.024, P.steel);
  f.box(-w / 2 + 0.22, h * 0.78, d - 0.02, 0.2, 0.05, 0.012, P.brass);
}

/** Flat ribbon through points in the world plane: film, hose, cable. */
export function ribbon(k: Kit, pts: [number, number][], y: number, width: number, color: number, dash = 0) {
  const pos: number[] = [], nor: number[] = [], uv: number[] = [];
  const curve = new THREE.CatmullRomCurve3(pts.map(([x, z]) => new THREE.Vector3(x, 0, z))), n = Math.ceil(curve.getLength() / (dash || 0.12));
  const p = curve.getSpacedPoints(n);
  const side = (i: number) => { const a = p[Math.max(0, i - 1)], b = p[Math.min(n, i + 1)], l = Math.hypot(b.x - a.x, b.z - a.z) || 1; return [-(b.z - a.z) / l * width / 2, (b.x - a.x) / l * width / 2]; };
  for (let i = 0; i < n; i++) {
    if (dash && i % 2) continue;
    const [ax, az] = side(i), [bx, bz] = side(i + 1), q = [[p[i].x - ax, p[i].z - az], [p[i].x + ax, p[i].z + az], [p[i + 1].x + bx, p[i + 1].z + bz], [p[i + 1].x - bx, p[i + 1].z - bz]];
    for (const j of [0, 1, 2, 0, 2, 3]) { pos.push(q[j][0], 0, q[j][1]); nor.push(0, 1, 0); uv.push(q[j][0] * 0.5, q[j][1] * 0.5); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  k.add(g, 0, y, 0, color);
}

/** Paper lying flat: sheets of music, letters. */
export function sheet(k: Kit, x: number, z: number, ry: number, w = 0.21, d = 0.29, color = 0xc9c1a8, y = 0.012, lines = true) {
  k.add(topGeo(w, d), x, y + 0.003, z, color, 'flat', { ry });
  if (lines) for (let i = -1; i <= 1; i++) k.add(topGeo(w * 0.76, 0.022), x + Math.sin(ry) * i * d * 0.27, y + 0.005, z + Math.cos(ry) * i * d * 0.27, 0x6c675a, 'flat', { ry });
}

const T: Bar = [0, 1, 0.84, 1], M: Bar = [0, 1, 0.42, 0.58], B: Bar = [0, 1, 0, 0.16], STEM: Bar = [0, 0.28, 0, 1];
const GLYPH: Record<string, Bar[]> = {
  '2': [T, [0.72, 1, 0.5, 1], M, [0, 0.28, 0, 0.5], B], '3': [T, [0.72, 1, 0, 1], M, B], '1': [[0.36, 0.66, 0, 1], [0.12, 0.36, 0.72, 0.88]],
  A: [T, STEM, [0.72, 1, 0, 1], M], B: [STEM, [0, 0.82, 0.84, 1], [0, 0.82, 0.42, 0.58], [0, 0.82, 0, 0.16], [0.72, 1, 0.55, 0.88], [0.72, 1, 0.12, 0.45]],
  C: [T, STEM, B], D: [STEM, [0, 0.8, 0.84, 1], [0, 0.8, 0, 0.16], [0.72, 1, 0.12, 0.88]], E: [T, STEM, [0, 0.78, 0.42, 0.58], B],
};
/** Letters built from bars, centred on u, y. */
export function letters(f: Frame, text: string, u: number, y: number, v: number, w: number, h: number, color: number) {
  const step = w * 1.4;
  [...text].forEach((ch, i) => { for (const [a, b, c, d] of GLYPH[ch]) f.box(u + (i - (text.length - 1) / 2) * step + ((a + b) / 2 - 0.5) * w, y + (c - 0.5) * h, v, (b - a) * w, (d - c) * h, 0.012, color); });
}
