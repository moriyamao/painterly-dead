import * as THREE from 'three';
import { boxGeo } from '../materials';
import type { Level } from '../level';
import { P, type Finish, type Kit, type Ring, type Turn } from '../interiors/kit';
import { band, doorTrim, patch } from '../interiors/common';
import type { Bounds } from '../interiors/room1';
import type { Dir, FloorPlan, Piece } from './plan';

export const DARK = 0x2c1f17, INK = 0x25282a, CHALK = 0xb9b39c, PAPER = 0xb8ae92;
const YAW: Record<Dir, number> = { '+z': 0, '-z': Math.PI, '+x': Math.PI / 2, '-x': -Math.PI / 2 };
type V3 = [number, number, number];
type Band = [number, number, number, number, number];

/**
 * Local frame of a piece or a stretch of wall. The origin is the middle of its back edge: `u` runs to the right of
 * someone looking at the front, `v` comes out towards them. Parts are given by their centre in u and v and their base in y.
 */
export function frame(k: Kit, face: Dir, x: number, z: number) {
  const ry = YAW[face], c = Math.cos(ry), s = Math.sin(ry);
  const at = (u: number, v: number): [number, number] => [x + u * c + v * s, z - u * s + v * c];
  const turned = (t: Turn = {}): Turn => ({ rx: t.rx, ry: ry + (t.ry ?? 0), rz: t.rz });
  const add = (g: THREE.BufferGeometry, u: number, y: number, v: number, color: number, f: Finish = 'flat', t?: Turn) => { const [a, b] = at(u, v); k.add(g, a, y, b, color, f, turned(t)); };
  const F = {
    k, face, at, add,
    box(u: number, y: number, v: number, w: number, h: number, d: number, color: number, f: Finish = 'flat', t?: Turn) { add(boxGeo(w, h, d), u, y + h / 2, v, color, f, t); },
    soft(u: number, y: number, v: number, w: number, h: number, d: number, color: number, bevel = 0.05, t?: Turn) { const [a, b] = at(u, v); k.soft(a, y, b, w, h, d, color, 'fabric', bevel, turned(t)); },
    drape(u: number, y: number, v: number, w: number, h: number, d: number, color: number, fold = 0.02) { const [a, b] = at(u, v); k.drape(a, y, b, w, h, d, color, 'fabric', fold, turned()); },
    rings(u: number, y: number, v: number, r: Ring[], color: number, f: Finish = 'flat', cut = 0.55, t?: Turn) { const [a, b] = at(u, v); k.rings(a, y, b, r, color, f, cut, turned(t)); },
    /** Round bar. Upright: y is its base. Lying along u or v: y is its axis. */
    cyl(u: number, y: number, v: number, r: number, len: number, color: number, f: Finish = 'flat', along: 'y' | 'u' | 'v' = 'y', seg = 10, top = r) {
      add(new THREE.CylinderGeometry(top, r, len, seg), u, along === 'y' ? y + len / 2 : y, v, color, f, along === 'u' ? { rz: Math.PI / 2 } : along === 'v' ? { rx: Math.PI / 2 } : {});
    },
    /** Rim of a wheel whose axle lies along u or v. */
    wheel(u: number, y: number, v: number, r: number, tube: number, color: number, along: 'u' | 'v' = 'v', seg = 20) {
      add(new THREE.TorusGeometry(r, tube, tube > 0.02 ? 6 : 4, seg), u, y, v, color, 'flat', along === 'u' ? { ry: Math.PI / 2 } : {});
    },
    /** Square bar from one point to another. */
    beam(p: V3, q: V3, t: number, color: number, f: Finish = 'flat', t2 = t) {
      const a = new THREE.Vector3(...p), d = new THREE.Vector3(...q).sub(a), g = boxGeo(t, d.length(), t2);
      g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize()));
      add(g, (p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2, color, f);
    },
    /** Flat paint or paper facing the viewer, y at its middle. */
    patch(u: number, y: number, v: number, w: number, h: number, color: number, f: Finish = 'flat', tilt = 0) { const [a, b] = at(u, v); patch(k, face, a, y, b, w, h, color, f, tilt); },
    picture(u: number, y: number, w: number, h: number, rim: number, ground: number, bands: Band[] = [], tilt = 0, border = 0.05) { const [a, b] = at(u, 0.003); k.picture(face, a, y, b, w, h, rim, ground, bands, tilt, border); },
    /** Pinned sheet with a heading and a few written lines. */
    sheet(u: number, y: number, w: number, h: number, lines: number, tilt = 0, color = PAPER, v = 0.02) {
      F.patch(u, y, v, w, h, color, 'flat', tilt);
      for (let i = 0; i < lines; i++) {
        const up = h * (0.36 - (i * 0.74) / Math.max(1, lines - 1)), wide = w * (i ? 0.72 - ((i * 5) % 4) * 0.09 : 0.5), left = -(w * 0.78 - wide) / 2;
        F.patch(u + left * Math.cos(tilt) - up * Math.sin(tilt), y + up * Math.cos(tilt) + left * Math.sin(tilt), v + 0.004, wide, i ? 0.018 : 0.034, 0x5c5647, 'flat', tilt);
      }
    },
    /** Days counted in fives. (u, y) is the middle of the first stroke. */
    tally(u: number, y: number, days: number, color = CHALK, h = 0.15, v = 0.018, perRow = 6) {
      for (let i = 0; i < days; i++) {
        const set = Math.floor(i / 5), n = i % 5, cu = u + (set % perRow) * h * 1.65, cy = y - Math.floor(set / perRow) * h * 1.6;
        if (n < 4) F.patch(cu + n * h * 0.27, cy + ((i * 7) % 3 - 1) * 0.006, v, h * 0.1, h, color, 'flat', ((i * 5) % 4 - 1.5) * 0.035);
        else F.patch(cu + h * 0.4, cy, v + 0.002, h * 0.1, h * 1.35, color, 'flat', 1.05);
      }
    },
    /** Letters and numbers built from bars. */
    word(text: string, u: number, y: number, v: number, w: number, h: number, color: number, gap = 0.35) {
      [...text].forEach((ch, i) => {
        const mid = u + (i - (text.length - 1) / 2) * w * (1 + gap);
        for (const [a, b, d, e] of GLYPH[ch] ?? []) F.patch(mid + ((a + b) / 2 - 0.5) * w, y + ((d + e) / 2 - 0.5) * h, v, (b - a) * w, (e - d) * h, color);
      });
    },
    bottle(u: number, y: number, v: number, h: number, color: number, r = 0.045) { F.rings(u, y, v, [[0, r * 2, r * 2], [h * 0.6, r * 2, r * 2], [h * 0.76, r * 0.8, r * 0.8], [h, r * 0.8, r * 0.8]], color); },
    mug(u: number, y: number, v: number, color: number) { F.rings(u, y, v, [[0, 0.08, 0.08], [0.1, 0.095, 0.095]], color); F.box(u + 0.055, y + 0.03, v, 0.03, 0.045, 0.014, color); },
    tin(u: number, y: number, v: number, h: number, r: number, color: number, label?: number) { F.cyl(u, y, v, r, h, color, 'flat', 'y', 8); if (label !== undefined) F.cyl(u, y + h * 0.22, v, r * 1.03, h * 0.5, label, 'flat', 'y', 8); },
    /** Hand lamp the residents carried: base, four posts round a pane, cap and handle. */
    lamp(u: number, y: number, v: number, body: number, pane: number | THREE.Material, L?: Level, s = 1) {
      const b = (yy: number, w: number, h: number, c: number) => F.rings(u, y + yy * s, v, [[0, w * s, w * s], [h * s, w * s, w * s]], c, 'flat', 0.3);
      b(0, 0.17, 0.06, body); b(0.21, 0.18, 0.03, body); F.rings(u, y + 0.24 * s, v, [[0, 0.15 * s, 0.15 * s], [0.06 * s, 0.05 * s, 0.05 * s]], body);
      if (typeof pane === 'number') b(0.06, 0.12, 0.15, pane);
      else if (L) { const [a, e] = at(u, v), r = 0.06 * s; L.box(a - r, a + r, y + 0.06 * s, y + 0.21 * s, e - r, e + r, pane, false); }
      for (const a of [-1, 1]) F.box(u + a * 0.07 * s, y + 0.06 * s, v + 0.07 * s, 0.016 * s, 0.15 * s, 0.014 * s, body);
      for (const a of [-1, 1]) F.beam([u + a * 0.08 * s, y + 0.22 * s, v], [u + a * 0.045 * s, y + 0.37 * s, v], 0.012, INK);
      F.box(u, y + 0.365 * s, v, 0.1 * s, 0.014, 0.014, INK);
    },
  };
  return F;
}
export type Frame = ReturnType<typeof frame>;

/**
 * Runs `draw` with a filter on the kit that leaves out what nobody in the room can see: undersides below eye level,
 * tops well above it, and backs turned to a wall less than 0.35 m behind them.
 */
export function withoutHiddenFaces(k: Kit, [x0, x1, z0, z1]: Bounds, draw: () => void) {
  const add = k.add, m = new THREE.Matrix4(), e = new THREE.Euler(), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  k.add = (geo, x, y, z, color, finish, turn = {}) => {
    const g = geo.index ? geo.toNonIndexed() : geo, p = g.attributes.position, keep: number[] = [];
    if (!g.attributes.normal) g.computeVertexNormals();
    m.makeRotationFromEuler(e.set(turn.rx ?? 0, turn.ry ?? 0, turn.rz ?? 0, 'YXZ'));
    for (let i = 0; i < p.count; i += 3) {
      a.fromBufferAttribute(p, i).applyMatrix4(m); b.fromBufferAttribute(p, i + 1).applyMatrix4(m); c.fromBufferAttribute(p, i + 2).applyMatrix4(m);
      const h = y + (a.y + b.y + c.y) / 3, cx = x + (a.x + b.x + c.x) / 3, cz = z + (a.z + b.z + c.z) / 3, n = b.sub(a).cross(c.sub(a)).normalize(), up = n.y;
      if ((n.x < -0.97 && cx < x0 + 0.35) || (n.x > 0.97 && cx > x1 - 0.35) || (n.z < -0.97 && cz < z0 + 0.35) || (n.z > 0.97 && cz > z1 - 0.35)) continue;
      if (!(up < -0.97 && h < 1.2) && !(up > 0.97 && h > 2.1)) keep.push(i, i + 1, i + 2);
    }
    const out = new THREE.BufferGeometry();
    for (const name of ['position', 'normal', 'uv']) {
      const t = g.attributes[name]; if (!t) continue;
      const v: number[] = []; for (const i of keep) { v.push(t.getX(i), t.getY(i)); if (t.itemSize > 2) v.push(t.getZ(i)); }
      out.setAttribute(name, new THREE.Float32BufferAttribute(v, t.itemSize));
    }
    add.call(k, out, x, y, z, color, finish, turn);
  };
  try { draw(); } finally { k.add = add; }
}

/** Frame of one piece from the plan, with its width along the front, its depth and its height. */
function pieceFrame(k: Kit, p: Piece) {
  const [x0, z0, x1, z1] = p.rect, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, alongX = p.faces[1] === 'z';
  const F = p.faces === '+x' ? frame(k, '+x', x0, cz) : p.faces === '-x' ? frame(k, '-x', x1, cz) : p.faces === '+z' ? frame(k, '+z', cx, z0) : frame(k, '-z', cx, z1);
  return { F, W: alongX ? x1 - x0 : z1 - z0, D: alongX ? z1 - z0 : x1 - x0, H: p.height };
}
/** All pieces of one kind in a room, in plan order. */
export function pieces(k: Kit, plan: FloorPlan, room: string, kind: string) {
  const found = plan.furniture.filter((p) => p.room === room && p.kind === kind);
  if (!found.length) throw Error(`floor 3 plan has no ${kind} in ${room}`);
  return found.map((p) => pieceFrame(k, p));
}

type Bar = [number, number, number, number];
const T: Bar = [0, 1, 0.85, 1], M: Bar = [0, 1, 0.425, 0.575], B: Bar = [0, 1, 0, 0.15], UL: Bar = [0, 0.27, 0.5, 1], UR: Bar = [0.73, 1, 0.5, 1], LL: Bar = [0, 0.27, 0, 0.5], LR: Bar = [0.73, 1, 0, 0.5], STEM: Bar = [0, 0.27, 0, 1];
const short = ([a, , c, d]: Bar): Bar => [a, 0.78, c, d];
const GLYPH: Record<string, Bar[]> = {
  '1': [[0.36, 0.66, 0, 1]], '2': [T, UR, M, LL, B], '3': [T, UR, M, LR, B], '4': [UL, M, UR, LR], '5': [T, UL, M, LR, B],
  A: [T, STEM, M, UR, LR], B: [short(T), STEM, short(M), short(B), [0.73, 1, 0.56, 0.93], [0.73, 1, 0.07, 0.44]], C: [T, STEM, B],
  D: [short(T), STEM, short(B), [0.73, 1, 0.1, 0.9]], E: [T, STEM, M, B],
};

export interface Shell { dado: number; rail: number; wall: number; crown: number; high?: number; doors?: { wall: Dir; at: number; width: number; trim?: number }[] }
/** Panelling, wall colour, ceiling edge and door trim of one room. A wall is named by the direction it faces. */
export function shell(k: Kit, [x0, x1, z0, z1]: Bounds, s: Shell) {
  const h = s.high ?? 0.83;
  for (const [face, axis, inner, into, from, to] of [['+z', 'x', z0, 1, x0, x1], ['-z', 'x', z1, -1, x0, x1], ['+x', 'z', x0, 1, z0, z1], ['-x', 'z', x1, -1, z0, z1]] as const) {
    const doors = (s.doors ?? []).filter((d) => d.wall === face), gaps = doors.map((d) => [d.at - d.width / 2 - 0.1, d.at + d.width / 2 + 0.1] as [number, number]);
    k.dado(axis, inner, into, from, to, gaps, s.dado, s.rail, h);
    band(k, axis, inner, into, from, to, gaps, h + 0.05, 3, 0.012, s.wall);
    for (const d of doors) { const a = d.width / 2 + 0.1; band(k, axis, inner, into, d.at - a, d.at + a, [], 2.3, 3, 0.012, s.wall); doorTrim(k, axis, inner, into, d.at, d.width, d.trim ?? s.rail); }
    band(k, axis, inner, into, from, to, [], 2.9, 3, 0.07, s.crown, 'planks'); band(k, axis, inner, into, from, to, [], 2.84, 2.9, 0.035, s.crown, 'planks');
  }
}

/** Pole and a pair of full curtains beside a 1.6 m window. */
export function curtains(F: Frame, color: number, pole: number, o: { hem?: number; band?: number; pleats?: number } = {}) {
  const hem = o.hem ?? 0.05, v = 0.17;
  F.cyl(0, 2.52, v, 0.022, 2.7, pole, 'flat', 'u', 6);
  for (const s of [-1, 1]) {
    F.rings(s * 1.37, 2.48, v, [[0, 0.03, 0.03], [0.04, 0.09, 0.09], [0.08, 0.03, 0.03]], pole); F.box(s * 1.28, 2.49, 0.09, 0.04, 0.06, 0.16, pole);
    const [x, z] = F.at(s * 1.06, v); F.k.curtain(x, hem, z, 0.52, 2.5 - hem, color, o.pleats ?? 4, { ry: YAW[F.face] });
    if (o.band !== undefined) F.box(s * 1.06, 1.12, v, 0.5, 0.07, 0.13, o.band, 'fabric');
  }
}

/** Planks nailed flat over a hole in the wall. */
export function boarded(F: Frame, u: number, y: number, w: number, h: number, wood: number, seed = 0) {
  const n = Math.max(2, Math.round(h / 0.21));
  F.patch(u, y + h / 2, 0.016, w * 0.82, h * 0.94, 0x17140f);
  for (let i = 0; i < n; i++) {
    const tilt = [0.03, -0.045, 0.015, -0.02][(i + seed) % 4], len = w * [1, 0.93, 1.05, 0.97][(i + seed) % 4], by = y + (h * i) / n, c = [wood, P.greyWood, 0x5e4a33][(i + seed) % 3];
    F.box(u, by, 0.035, len, h / n - 0.035, 0.03, c, 'planks', { rz: tilt });
    for (const s of [-1, 1]) F.box(u + s * (len / 2 - 0.08), by + (h / n - 0.035) / 2 - 0.012 + s * tilt * (len / 2 - 0.08), 0.053, 0.022, 0.022, 0.008, INK);
  }
}

/** Sewn squares lying flat on something: thin, with a border. y is the underside. */
export function patchwork(k: Kit, x: number, y: number, z: number, w: number, d: number, nx: number, nz: number, colors: number[], border: number, thick = 0.012, seed = 0) {
  k.box(x, y, z, w, thick, d, border, 'fabric');
  const m = Math.min(w, d) * 0.05, cw = (w - 2 * m) / nx, cd = (d - 2 * m) / nz;
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++)
    k.box(x - w / 2 + m + cw * (i + 0.5), y + thick, z - d / 2 + m + cd * (j + 0.5), cw - 0.012, 0.004, cd - 0.012, colors[(i * 3 + j * 5 + ((i * j) % 3) + seed) % colors.length], 'fabric');
}

/** Small flat triangle on a wall, point down: bunting. */
export function pennant(F: Frame, u: number, y: number, w: number, h: number, color: number) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-w / 2, 0, 0, 0, -h, 0, w / 2, 0, 0], 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute([0, h / 2, w / 4, 0, w / 2, h / 2], 2));
  F.add(g, u, y, 0.03, color, 'fabric');
}
/** Drop of water painted on a wall. */
export function drop(F: Frame, u: number, y: number, v: number, s: number, color: number) {
  const g = new THREE.CircleGeometry(s / 2, 12), p = g.attributes.position;
  for (let i = 1; i < p.count; i++) { const t = p.getY(i) / (s / 2); if (t > 0) { p.setY(i, p.getY(i) * (1 + t * 0.9)); p.setX(i, p.getX(i) * (1 - t * 0.35)); } }
  F.add(g, u, y, v, color);
}
