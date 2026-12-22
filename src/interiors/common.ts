import * as THREE from 'three';
import type { Level } from '../level';
import { P, type Finish, type Kit, type Ring } from './kit';

type Face = '+x' | '-x' | '+z' | '-z';
type Bar = [number, number, number, number];
const YAW: Record<Face, number> = { '+z': 0, '-z': Math.PI, '+x': Math.PI / 2, '-x': -Math.PI / 2 };
const CREAM = 0x91886f, CREAM_DAMP = 0x716a54, TEAL_GREY = 0x3d5452, TRIM = 0x3b2b1f, INK = 0x25282a;
// Panelling runs to chest height: a walker's pale shirt is then seen against teal-grey, not cream.
const DADO = 1.3;

/** Two-triangle painted patch facing into the room, centred on x/y/z. */
function patch(k: Kit, face: Face, x: number, y: number, z: number, w: number, h: number, color: number, finish: Finish = 'flat', tilt = 0) {
  k.add(planeGeo(w, h), x, y, z, color, finish, { ry: YAW[face], rz: tilt });
}

/** Flat paint on the floor. Two heights only: 0.004 for the ground coat, 0.008 for marks. Blood pools start at 0.012; route paint (floorPaint) sits at 0.014. */
function ground(k: Kit, x0: number, x1: number, z0: number, z1: number, color: number, finish: Finish = 'flat', y = 0.004) {
  k.add(planeGeo(x1 - x0, z1 - z0), (x0 + x1) / 2, y, (z0 + z1) / 2, color, finish, { rx: -Math.PI / 2 });
}

/** Flat dark patch on the ceiling. */
function ceilingPatch(k: Kit, x: number, y: number, z: number, w: number, d: number, color: number) { k.add(planeGeo(w, d), x, y, z, color, 'flat', { rx: Math.PI / 2 }); }

/** Coarse opaque stain. On a wall with `face`, flat on the floor without. `seed` only picks a shape. */
function stain(k: Kit, face: Face | null, x: number, y: number, z: number, w: number, h: number, color: number, seed = 1, finish: Finish = 'grunge') {
  const g = new THREE.CircleGeometry(0.5, 14), p = g.attributes.position, t = g.attributes.uv;
  for (let i = 1; i < p.count; i++) {
    const a = ((i - 1) % 14) / 14 * Math.PI * 2, r = 0.82 + 0.13 * Math.sin(a * 3 + seed * 2.1) + 0.1 * Math.sin(a * 5 - seed * 1.3);
    p.setXY(i, Math.cos(a) * r * w / 2, Math.sin(a) * r * h / 2);
  }
  for (let i = 0; i < p.count; i++) t.setXY(i, p.getX(i) * 0.5 + seed * 0.3, p.getY(i) * 0.5);
  k.add(g, x, y, z, color, finish, face ? { ry: YAW[face] } : { rx: -Math.PI / 2 });
}

/** Damp creeping down from the ceiling: flat along the top, an uneven tide line below. */
function damp(k: Kit, face: Face, x: number, top: number, z: number, w: number, h: number, color: number, seed: number) {
  const pos: number[] = [], uv: number[] = [], n = 16;
  const low = (i: number) => { const u = i / n; return -h * Math.sin(Math.PI * u) ** 0.6 * (0.72 + 0.2 * Math.sin(i * 0.8 + seed * 2) + 0.08 * Math.sin(i * 1.7 + seed)) - 0.02; };
  for (let i = 0; i < n; i++) {
    const a = (i / n - 0.5) * w, b = ((i + 1) / n - 0.5) * w, p = low(i), q = low(i + 1);
    for (const [u, v] of [[a, 0], [a, p], [b, q], [a, 0], [b, q], [b, 0]]) { pos.push(u, v, 0); uv.push(u * 0.5 + seed * 0.3, v * 0.5); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  k.add(g, x, top, z, color, 'grunge', { ry: YAW[face] });
}

function planeGeo(w: number, h: number) {
  const g = new THREE.PlaneGeometry(w, h), t = g.attributes.uv;
  for (let i = 0; i < t.count; i++) t.setXY(i, t.getX(i) * w * 0.5, t.getY(i) * h * 0.5);
  return g;
}

/** A band of wall finish along one wall, broken at `gaps`. `inner` is the wall's room-side face, `into` points at the room. */
function band(k: Kit, axis: 'x' | 'z', inner: number, into: 1 | -1, from: number, to: number, gaps: [number, number][],
  y0: number, y1: number, thick: number, color: number, finish: Finish = 'grunge') {
  let cur = from;
  const seg = (a: number, b: number) => {
    if (b - a < 0.03) return;
    if (axis === 'x') k.box((a + b) / 2, y0, inner + into * thick / 2, b - a, y1 - y0, thick, color, finish);
    else k.box(inner + into * thick / 2, y0, (a + b) / 2, thick, y1 - y0, b - a, color, finish);
  };
  for (const [a, b] of [...gaps].sort((p, q) => p[0] - q[0])) { seg(cur, a); cur = b; }
  seg(cur, to);
}

/** Two flat jambs and a head around a door. Thin enough for barricade planks to stay in front. */
function doorTrim(k: Kit, axis: 'x' | 'z', inner: number, into: 1 | -1, at: number, width: number, color = TRIM, wide = 0.1) {
  const h = width / 2, t = 0.04;
  for (const s of [-1, 1]) band(k, axis, inner, into, at + s * (h + wide / 2) - wide / 2, at + s * (h + wide / 2) + wide / 2, [], 0, 2.2, t, color, 'planks');
  band(k, axis, inner, into, at - h - wide, at + h + wide, [], 2.2, 2.2 + wide, t, color, 'planks');
}

// Numerals built from bars: [left, right, bottom, top] in a unit cell.
const TOP: Bar = [0, 1, 0.84, 1], MID: Bar = [0, 1, 0.42, 0.58], LOW: Bar = [0, 1, 0, 0.16];
const UL: Bar = [0, 0.3, 0.5, 1], UR: Bar = [0.7, 1, 0.5, 1], LL: Bar = [0, 0.3, 0, 0.5], LR: Bar = [0.7, 1, 0, 0.5];
const GLYPH: Record<string, Bar[]> = {
  '1': [[0.36, 0.68, 0, 1], [0.1, 0.36, 0.72, 0.88]], '2': [TOP, UR, MID, LL, LOW], '3': [TOP, UR, MID, LR, LOW],
  '4': [UL, MID, UR, LR], '5': [TOP, UL, MID, LR, LOW], '6': [TOP, UL, MID, LL, LR, LOW],
};
function glyph(k: Kit, face: Face, x: number, y: number, z: number, w: number, h: number, name: string, color: number) {
  if (name === 'bolt') {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([0.2, 0.5, 0, -0.55, -0.08, 0, 0.12, -0.08, 0, -0.2, -0.5, 0, 0.55, 0.08, 0, -0.12, 0.08, 0]
      .map((v, i) => i % 3 ? v * h : v * w), 3));
    k.add(g, x, y, z, color, 'flat', { ry: YAW[face] });
    return;
  }
  const c = Math.cos(YAW[face]), s = Math.sin(YAW[face]);
  for (const [a, b, d, e] of GLYPH[name]) {
    const u = ((a + b) / 2 - 0.5) * w;
    patch(k, face, x + u * c, y + ((d + e) / 2 - 0.5) * h, z - u * s, (b - a) * w, (e - d) * h, color);
  }
}

/** Tiled floor whose joints fall on a 0.5 m grid with a tile centred on (cx, cz), so neighbouring patches share one grid. */
function tiledGround(k: Kit, x0: number, x1: number, z0: number, z1: number, cx: number, cz: number, color: number, y = 0.004) {
  const g = planeGeo(x1 - x0, z1 - z0), p = g.attributes.position, t = g.attributes.uv, mx = (x0 + x1) / 2, mz = (z0 + z1) / 2;
  for (let i = 0; i < t.count; i++) t.setXY(i, (mx + p.getX(i) - cx + 0.25) * 0.5, (mz - p.getY(i) - cz + 0.25) * -0.5);
  k.add(g, mx, y, mz, color, 'tiles', { rx: -Math.PI / 2 });
}

/** Furniture frame for one wall: `u` runs along the wall from `at`, `out` is the distance of a piece's back from the wall. */
function against(L: Level, face: Face, inner: number, at: number) {
  const k = L.kit, x = face[1] === 'z', into = face[0] === '+' ? 1 : -1;
  const pos = (u: number, o: number) => x ? [at + u, inner + into * o] as const : [inner + into * o, at + u] as const;
  return {
    pos,
    box(u: number, y: number, out: number, w: number, h: number, d: number, c: number, f: Finish = 'flat') {
      const [px, pz] = pos(u, out + d / 2); k.box(px, y, pz, x ? w : d, h, x ? d : w, c, f);
    },
    soft(u: number, y: number, out: number, w: number, h: number, d: number, c: number, bevel = 0.06) {
      const [px, pz] = pos(u, out + d / 2); k.soft(px, y, pz, x ? w : d, h, x ? d : w, c, 'fabric', bevel);
    },
    /** Upright round or cut-corner thing; `mid` is its centre's distance from the wall. */
    rings(u: number, y: number, mid: number, r: Ring[], c: number, f: Finish = 'flat', cut = 0.55) {
      const [px, pz] = pos(u, mid); k.rings(px, y, pz, x ? r : r.map(([h, w, d]) => [h, d, w] as Ring), c, f, cut);
    },
    patch(u: number, y: number, out: number, w: number, h: number, c: number, f: Finish = 'flat') {
      const [px, pz] = pos(u, out); patch(k, face, px, y, pz, w, h, c, f);
    },
    picture(u: number, y: number, w: number, h: number, frame: number, ground: number, bands: [number, number, number, number, number][] = []) {
      const [px, pz] = pos(u, 0.012); k.picture(face, px, y, pz, w, h, frame, ground, bands);
    },
    /** Hit box flush with the wall. */
    solid(w: number, h: number, d: number, u = 0) {
      const [ax, az] = pos(u - w / 2, 0), [bx, bz] = pos(u + w / 2, d);
      L.solid(Math.min(ax, bx), Math.max(ax, bx), h, Math.min(az, bz), Math.max(az, bz));
    },
  };
}
type Wall = ReturnType<typeof against>;

/** Slatted hall bench. Back edge on the wall. */
function bench(w: Wall, len: number, d: number, wood: number, iron = 0x3a4145, u = 0) {
  for (const s of [-1, 1]) { w.box(u + s * (len / 2 - 0.14), 0, 0.02, 0.08, 0.41, d - 0.04, iron); }
  w.box(u, 0.12, d * 0.45, len - 0.3, 0.05, 0.05, iron);
  for (let i = 0; i < 3; i++) w.box(u, 0.41, 0.02 + i * (d - 0.02) / 3, len, 0.06, (d - 0.02) / 3 - 0.025, wood, 'planks');
  w.box(u, 0.62, 0.012, len, 0.12, 0.05, wood, 'planks'); w.box(u, 0.8, 0.012, len, 0.12, 0.05, wood, 'planks');
  for (const s of [-1, 1]) w.box(u + s * (len / 2 - 0.14), 0.45, 0.012, 0.08, 0.47, 0.035, iron);
  w.solid(len, 0.5, d, u);
}

/** Ribbed wall radiator with a valve pipe, 0.15 deep. */
function radiator(w: Wall, len: number, color: number, u = 0) {
  const n = Math.round(len / 0.16), step = len / n;
  w.box(u, 0.22, 0.03, len, 0.52, 0.04, INK);
  for (let i = 0; i < n; i++) w.box(u - len / 2 + step * (i + 0.5), 0.18, 0.045, step * 0.68, 0.6, 0.1, color);
  for (const s of [-1, 1]) w.box(u + s * (len / 2 - 0.05), 0, 0.07, 0.05, 0.2, 0.05, 0x3a4145);
  w.solid(len, 0.8, 0.15, u);
}

/** Lounge armchair with its back to the wall. */
function armchair(w: Wall, u: number, width: number, d: number, body: number, seat: number) {
  w.box(u, 0, 0.04, width - 0.1, 0.1, d - 0.08, TRIM, 'planks');
  w.soft(u, 0.1, 0.02, width, 0.82, 0.26, body, 0.08); w.soft(u, 0.1, 0.2, width - 0.3, 0.32, d - 0.22, seat);
  for (const s of [-1, 1]) w.soft(u + s * (width / 2 - 0.09), 0.1, 0.12, 0.18, 0.5, d - 0.14, body);
  w.solid(width, 0.9, d, u);
}

/** Square planter with tall dry blades, for a corner. */
function planter(L: Level, x: number, z: number, s: number, pot: number, tall = 1) {
  const k = L.kit;
  k.rings(x, 0, z, [[0, s * 0.8, s * 0.8], [0.44, s, s], [0.5, s, s]], pot, 'flat', 0.12);
  k.rings(x, 0.47, z, [[0, s * 0.86, s * 0.86], [0.035, s * 0.86, s * 0.86]], 0x2c2219, 'flat', 0.12);
  for (let i = 0; i < 6; i++) {
    const a = i * Math.PI / 3, h = tall * (0.75 + ((i * 5) % 7) * 0.09), r = s * 0.17;
    k.rings(x + Math.cos(a) * r, 0.49, z + Math.sin(a) * r, [[0, 0.08, 0.05], [h * 0.45, 0.17, 0.05], [h, 0.02, 0.02]],
      [0x5a5a34, 0x6b5a38, 0x474c2e][i % 3], 'flat', 0.3, { ry: i * 0.7, rz: Math.cos(a) * -0.1, rx: Math.sin(a) * 0.1 });
  }
  L.solid(x - s / 2, x + s / 2, 0.55, z - s / 2, z + s / 2);
}

/** Two layers of steel shelving along a wall, one bay per 1.4 m or so. Every level is packed from the list, in order. */
function shelving(w: Wall, len: number, d: number, bays: number, first: number) {
  const step = len / bays, tones = [0x5b4030, 0x3b4a57, 0x5e5030, 0x6f6a58, 0x44524d];
  for (let b = 0; b <= bays; b++) for (const o of [0.01, d - 0.06]) w.box(-len / 2 + 0.03 + b * (len - 0.06) / bays, 0, o, 0.06, 1.9, 0.05, 0x3a4145);
  w.box(0, 0.08, 0.01, len - 0.08, 1.8, 0.02, 0x2b2a28);
  for (let r = 0; r < 4; r++) {
    const y = 0.1 + r * 0.56;
    w.box(0, y, 0.03, len - 0.02, 0.05, d - 0.05, 0x4a5257, 'grunge');
    for (let b = 0; b < bays; b++) {
      const c = -len / 2 + step * (b + 0.5), top = y + 0.05, n = (first + r * 3 + b * 5) % 5, tone = tones[(n + r) % 5];
      if (n === 0) for (const s of [-1, 1]) { w.box(c + s * step * 0.22, top, 0.06, step * 0.38, 0.3, d - 0.14, s < 0 ? tone : tones[(n + r + 2) % 5], 'grunge'); w.box(c + s * step * 0.22, top + 0.11, d - 0.08, step * 0.16, 0.07, 0.012, 0x8a8672); }
      else if (n === 1) for (let i = 0; i < 4; i++) w.rings(c + (i - 1.5) * step * 0.21, top, d * 0.52, [[0, 0.21, 0.21], [0.26, 0.21, 0.21]], i % 3 ? 0x6f7a7a : tone);
      else if (n === 2) { w.box(c, top, 0.06, step * 0.78, 0.22, d - 0.14, tone, 'grunge'); w.box(c, top + 0.22, d * 0.4, step * 0.4, 0.07, 0.08, 0x2b2a28); }
      else if (n === 3) for (const s of [-1, 1]) for (let i = 0; i < 2; i++) w.rings(c + s * step * 0.22, top + i * 0.11, d * 0.52, [[0, 0.3, 0.3], [0.05, 0.37, 0.37], [0.1, 0.3, 0.3]], i ? 0x3e2a20 : 0x2b2a28);
      else for (let i = 0; i < 3; i++) w.box(c, top + i * 0.075, 0.08 + i * 0.01, step * (0.72 - i * 0.05), 0.07, d - 0.18, [0x6f6a58, 0x5b4030, 0x59645f][i], 'fabric');
    }
  }
  w.solid(len, 1.9, d);
}

// Floor paint above every other flat layer. Shapes are drawn as the walker sees them: u to the right, v away.
type Quad = [number, number, number, number, number, number, number, number];
function floorPaint(k: Kit, x: number, z: number, heading: '+x' | '+z' | '-z', quads: Quad[], color: number, y = 0.01425) {
  const pos: number[] = [], nor: number[] = [], uv: number[] = [];
  for (const q of quads) for (const i of [0, 1, 2, 0, 2, 3]) {
    const u = q[i * 2], v = q[i * 2 + 1];
    const [dx, dz] = heading === '+x' ? [v, u] : heading === '+z' ? [-u, v] : [u, -v];
    pos.push(dx, 0, dz); nor.push(0, 1, 0); uv.push(u * 0.5, v * 0.5);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  k.add(g, x, y, z, color, 'flat');
}
const slab = (u0: number, u1: number, v0: number, v1: number): Quad => [u0, v0, u1, v0, u1, v1, u0, v1];
/** The bolt from the generator room's sign. `w` across, `h` tall. */
const boltMark = (w: number, h: number): Quad[] => [
  [-0.46 * w, -0.07 * h, 0.1 * w, -0.07 * h, 0.4 * w, 0.5 * h, -0.08 * w, 0.5 * h],
  [-0.32 * w, -0.5 * h, -0.26 * w, -0.5 * h, 0.5 * w, 0.09 * h, -0.08 * w, 0.09 * h]];
/** A painted line scuffed through where feet cross it: solid lengths with uneven gaps and chipped ends. */
const wornLine = (half: number, from: number, to: number): Quad[] => {
  const q: Quad[] = [];
  for (let v = from, i = 0; v < to; i++) {
    const len = [0.92, 0.4, 1.25, 0.66][i % 4], gap = [0.05, 0.14, 0.03, 0.2][i % 4], end = Math.min(to, v + len), chip = 0.05 * (i % 3);
    q.push([-half + (i % 2) * 0.02, v, half, v + chip, half - (i % 3) * 0.015, end, -half, Math.max(v, end - chip)]); v = end + gap;
  }
  return q;
};
/** Four climbing steps. */
const stairMark = (w: number, h: number): Quad[] => [0, 1, 2, 3].map((i) => slab(-w / 2 + i * w / 4, -w / 2 + (i + 1) * w / 4, -h / 2, -h / 2 + h * (i + 1) / 4));

/** Generator room. x 29.1..37.9, z 22.1..33.9. Dominant: soot and concrete with an industrial-blue band. Signature: the rust flue. */
export function furnishGeneratorRoom(L: Level) {
  const k = L.kit, W = 29.1, E = 37.9, N = 22.1, S = 33.9;
  const BLUE = 0x35434f, CONCRETE = 0x6c6860, SOOT = 0x2b2a28, RUST = 0x7a4a30, PIPE = 0x565c5c;
  L.buildGenerator();

  // Blue service band under bare concrete, with a soot line between them.
  const door: [number, number][] = [[32.7, 34.3]], sill: [number, number][] = [[32.7, 34.3]];
  for (const [axis, inner, into, from, to, gaps] of [['x', N, 1, W, E, door], ['x', S, -1, W, E, []], ['z', W, 1, N, S, []], ['z', E, -1, N, S, []]] as const) {
    const low = axis === 'x' && into < 0 ? 0.88 : 1.2;   // the window sill sits lower on the south wall
    const wall = (y0: number, y1: number, t: number, c: number, open: [number, number][]) => band(k, axis, inner, into, from, to, open, y0, y1, t, c);
    wall(0, low, 0.02, BLUE, [...gaps]); wall(0, 0.16, 0.035, SOOT, [...gaps]); wall(low, low + 0.06, 0.028, SOOT, into < 0 && axis === 'x' ? sill : [...gaps]);
    wall(low + 0.06, 3, 0.012, CONCRETE, into < 0 && axis === 'x' ? sill : [...gaps]);
  }
  band(k, 'x', N, 1, 32.7, 34.3, [], 2.3, 3, 0.012, CONCRETE); band(k, 'x', S, -1, 32.7, 34.3, [], 2.3, 3, 0.012, CONCRETE);
  doorTrim(k, 'x', N, 1, 33.5, 1.4, P.iron);

  // Aged concrete slab: joints on the door and lamp axes, a keep-clear line centred on the generator, oil and water.
  ground(k, W, E, N, S, 0x4b4843, 'grunge');
  ground(k, W, 33.47, 27.97, 28.03, SOOT, 'flat', 0.008); ground(k, 33.53, E, 27.97, 28.03, SOOT, 'flat', 0.008); ground(k, 33.47, 33.53, N, 30.2, SOOT, 'flat', 0.008);
  const OCHRE = 0x7d6836;
  ground(k, 33.4, 37.8, 30.2, 30.38, OCHRE, 'flat', 0.008); for (const x of [33.4, 37.62]) ground(k, x, x + 0.18, 30.38, 33.85, OCHRE, 'flat', 0.008);
  stain(k, null, 35.6, 0.008, 31.7, 3.3, 1.9, 0x242220, 2, 'flat'); stain(k, null, 30.4, 0.008, 23.5, 1.7, 1.5, 0x353b3f, 3, 'flat');
  floorPaint(k, 35.6, 30.98, '+z', boltMark(0.62, 0.8), 0x74602f);   // the bolt the hall line promises

  // Flue: from the generator's own stack to a sooty collar in the east wall, all above head height.
  const pipe = (r: number, len: number, x: number, y: number, z: number, color: number, along: 'x' | 'y' | 'z', finish: Finish = 'grunge') =>
    k.add(new THREE.CylinderGeometry(r, r, len, 8, 1, false), x, y, z, color, finish, along === 'x' ? { rz: Math.PI / 2 } : along === 'z' ? { rx: Math.PI / 2 } : {});
  pipe(0.17, 0.44, 36.18, 2.38, 32.2, RUST, 'y'); pipe(0.17, 1.72, 37.04, 2.56, 32.2, RUST, 'x');
  pipe(0.21, 0.08, 36.18, 2.2, 32.2, SOOT, 'y', 'flat'); pipe(0.21, 0.08, 36.62, 2.56, 32.2, SOOT, 'x', 'flat'); pipe(0.3, 0.05, 37.86, 2.56, 32.2, SOOT, 'x', 'flat');
  stain(k, '-x', 37.884, 2.35, 32.2, 1.9, 1.25, 0x3f3c38, 4); damp(k, '-z', 36.6, 3, 33.884, 2.6, 1.4, 0x45413c, 2);

  // Breaker panel, centred on the generator. Its conduits run straight back along the ceiling to the door wall.
  const back = against(L, '-z', S, 35.6);
  back.box(0, 1.3, 0, 1.5, 1.14, 0.09, BLUE); back.box(0, 1.36, 0.09, 1.38, 1.02, 0.02, 0x59645f, 'grunge');
  for (let r = 0; r < 2; r++) for (let c = 0; c < 6; c++) back.patch((c - 2.5) * 0.21, 2.08 - r * 0.24, 0.118, 0.14, 0.16, (r * 4 + c) % 5 === 2 ? SOOT : 0x8a8672);
  back.patch(0, 1.55, 0.118, 1.2, 0.12, OCHRE);
  for (let i = 0; i < 3; i++) { const x = 35.3 + i * 0.3; k.box(x, 2.44, 33.86, 0.07, 0.56, 0.07, PIPE); k.box(x, 2.93, 28, 0.07, 0.07, 11.78, PIPE); }
  for (const z of [24.5, 27.2, 29.9, 32.6]) k.box(35.6, 2.91, z, 0.86, 0.09, 0.07, SOOT);

  // Bay in front of the generator: a stripped spare engine on a pallet, hung from a chain hoist on the same axis.
  const ex = 35.6, ez = 26;
  for (const o of [-0.56, 0, 0.56]) k.box(ex + o, 0, ez, 0.12, 0.1, 1.3, P.ply, 'planks');
  for (let i = 0; i < 5; i++) k.box(ex, 0.1, ez - 0.54 + i * 0.27, 1.3, 0.035, 0.18, i === 3 ? P.walnut : P.ply, 'planks');
  k.rings(ex, 0.135, ez, [[0, 0.5, 0.86], [0.16, 0.56, 0.94], [0.2, 0.44, 0.8], [0.52, 0.5, 0.84]], 0x4b5450, 'grunge', 0.16);   // sump and block
  for (const o of [-1, 1]) { k.box(ex + o * 0.2, 0.62, ez, 0.2, 0.17, 0.78, RUST, 'grunge', { rz: -o * 0.42 }); for (let i = 0; i < 3; i++) pipe(0.045, 0.2, ex + o * 0.33, 0.6, ez + (i - 1) * 0.25, SOOT, 'x', 'flat'); }
  pipe(0.2, 0.07, ex, 0.5, ez - 0.47, SOOT, 'z', 'flat'); pipe(0.07, 0.1, ex, 0.5, ez - 0.5, P.steel, 'z', 'flat'); pipe(0.1, 0.05, ex - 0.17, 0.3, ez - 0.46, P.steel, 'z', 'flat');
  k.box(ex, 0.8, ez, 0.06, 0.07, 0.62, 0x3a4145); for (const o of [-1, 1]) k.box(ex, 0.95, ez + o * 0.15, 0.035, 0.44, 0.035, 0x3a4145, 'flat', { rx: -o * 0.72 });
  k.box(ex, 1.1, ez, 0.03, 1.36, 0.03, P.steel); k.box(ex, 2.36, ez, 0.2, 0.26, 0.2, 0x7d6836, 'grunge'); k.box(ex + 0.13, 1.35, ez, 0.018, 1.05, 0.018, P.steel);
  k.box(ex, 2.66, 26, 0.12, 0.2, 5.4, 0x3a4145); for (const z of [23.5, 28.5]) k.box(ex, 2.86, z, 0.24, 0.14, 0.16, SOOT);
  stain(k, null, ex, 0.008, ez + 0.15, 2.1, 2.0, 0x242220, 5, 'flat'); L.solid(34.95, 36.25, 0.95, 25.35, 26.65);

  // Air intake on the east wall, square to the generator and right below its flue.
  const vent = against(L, '-x', E, 32.2);
  vent.box(0, 0.34, 0.02, 1.6, 1.0, 0.03, SOOT); for (const y of [0.3, 1.3]) vent.box(0, y, 0.02, 1.72, 0.07, 0.07, PIPE);
  for (const u of [-0.825, 0.825]) vent.box(u, 0.37, 0.02, 0.07, 0.93, 0.07, PIPE);
  for (let i = 0; i < 6; i++) vent.box(0, 0.42 + i * 0.15, 0.04, 1.56, 0.08, 0.04, 0x4a5257);

  // North-west corner: water heater on its plinth, feeding the twin pipes along the west wall.
  k.box(29.55, 0, 22.55, 0.9, 0.12, 0.9, 0x5b5850, 'grunge');
  const tank = (y: number, h: number, r: number, c: number) => k.add(new THREE.CylinderGeometry(r, r, h, 14), 29.55, y + h / 2, 22.55, c, 'grunge');
  tank(0.12, 1.6, 0.42, 0x6b706a); tank(1.72, 0.1, 0.34, 0x59605c); for (const y of [0.42, 1.36]) tank(y, 0.07, 0.435, SOOT);
  k.box(29.55, 0.62, 22.98, 0.34, 0.4, 0.04, BLUE); pipe(0.05, 0.3, 29.7, 1.95, 22.55, RUST, 'y'); pipe(0.05, 0.6, 29.42, 2.08, 22.55, RUST, 'x');
  L.solid(W, 30, 1.8, N, 23);
  for (const [y, r, c] of [[2.36, 0.1, PIPE], [2.08, 0.07, RUST]] as const) pipe(r, 11.78, W + 0.14, y, 28, c, 'z');
  for (const z of [23.4, 26.3, 29.2, 32.1]) k.box(W + 0.12, 1.98, z, 0.2, 0.52, 0.09, SOOT);
  damp(k, '+x', W + 0.022, 1.2, 23.6, 1.1, 0.85, 0x2c3436, 3);

  // West wall: two bays of steel shelving, the maintenance sheet, then drums on a rack.
  shelving(against(L, '+x', W, 25.8), 2.9, 0.5, 2, 0);
  const rows: [number, number, number, number, number][] = [[0.1, 0.9, 0.85, 0.94, BLUE]];
  for (let i = 0; i < 5; i++) { rows.push([0.12, 0.64, 0.7 - i * 0.145, 0.75 - i * 0.145, 0x6b675c]); if (i < 3) rows.push([0.74, 0.88, 0.67 - i * 0.145, 0.78 - i * 0.145, 0x4d5c4a]); }
  against(L, '+x', W, 28.18).picture(0, 1.46, 0.74, 1.0, 0x4b3a2a, 0xa39a80, rows);
  const rack = against(L, '+x', W, 30.4);
  for (const u of [-1.25, 0, 1.25]) for (const o of [0.02, 0.84]) rack.box(u, 0, o, 0.08, 1.42, 0.08, 0x3a4145);
  for (const y of [0.12, 0.8]) for (const o of [0.03, 0.85]) rack.box(0, y, o, 2.58, 0.07, 0.06, 0x3a4145);
  for (let r = 0; r < 2; r++) for (let c = 0; c < 4; c++) {
    const u = (c - 1.5) * 0.62, z = 30.4 + u, y = 0.47 + r * 0.68, tone = [RUST, BLUE, 0x5e5030, BLUE, 0x4d5148, RUST, BLUE, 0x4d5148][r * 4 + c];
    pipe(0.28, 0.86, W + 0.47, y, z, tone, 'x'); pipe(0.23, 0.02, W + 0.905, y, z, SOOT, 'x', 'flat'); pipe(0.07, 0.02, W + 0.92, y + 0.12, z, P.steel, 'x', 'flat');
  }
  rack.solid(2.6, 1.42, 0.93);

  // South-west corner: two service bins squared into it, then a run of staff lockers up to the window.
  k.rings(29.55, 0, 33.45, [[0, 0.8, 0.8], [0.38, 0.86, 0.86], [0.38, 0.9, 0.9], [0.44, 0.9, 0.9]], BLUE, 'grunge', 0.16);
  k.rings(29.55, 0.44, 33.45, [[0, 0.78, 0.78], [0.36, 0.84, 0.84], [0.36, 0.9, 0.9], [0.45, 0.84, 0.84]], RUST, 'grunge', 0.16);
  L.solid(W, 30, 0.9, 33, S);
  const lock = against(L, '-z', S, 31.1);
  lock.box(0, 0, 0, 2.2, 0.1, 0.48, SOOT); lock.box(0, 0.1, 0, 2.2, 1.8, 0.47, 0x2f3a44, 'grunge');
  for (let i = 0; i < 4; i++) {
    const u = (i - 1.5) * 0.55;
    lock.box(u, 0.14, 0.47, 0.5, 1.72, 0.03, i === 2 ? 0x59645f : 0x465663, 'grunge');
    for (const y of [1.56, 1.66]) lock.patch(u, y, 0.505, 0.28, 0.04, SOOT);
    lock.box(u + 0.18, 0.95, 0.495, 0.04, 0.16, 0.015, P.steel);
  }
  lock.solid(2.2, 1.9, 0.5);

  // North-east corner: a pallet of cement sacks, then shelving, the bench under its tool board, and a compressor.
  k.box(36.9, 0, 22.5, 2, 0.05, 0.8, 0x4d4130, 'planks'); for (const z of [22.16, 22.5, 22.84]) k.box(36.9, 0.05, z, 2, 0.07, 0.1, 0x4d4130, 'planks');
  k.box(36.9, 0.12, 22.5, 2, 0.03, 0.8, 0x5b4d38, 'planks');
  for (let r = 0; r < 3; r++) for (let i = 0; i < 3 - (r > 1 ? 1 : 0); i++) k.soft(37.57 - i * 0.66, 0.15 + r * 0.16, 22.5, 0.64, 0.17, 0.76, (r + i) % 2 ? 0x77725f : 0x6a665a, 'fabric', 0.055);
  L.solid(35.9, E, 0.62, N, 22.9);
  shelving(against(L, '-x', E, 24.3), 2.7, 0.5, 2, 2);
  const job = against(L, '-x', E, 27.2);
  job.box(0, 0.84, 0, 2.9, 0.08, 0.7, P.greyWood, 'planks'); job.box(0, 0.18, 0.03, 2.7, 0.05, 0.6, 0x4a5257, 'grunge');
  for (const u of [-1.37, 1.37]) for (const o of [0.03, 0.6]) job.box(u, 0, o, 0.09, 0.84, 0.07, 0x3a4145);
  job.box(0.98, 0.3, 0.05, 0.72, 0.54, 0.6, BLUE, 'grunge'); for (const y of [0.36, 0.53, 0.7]) job.box(0.98, y, 0.65, 0.64, 0.13, 0.02, 0x59645f, 'grunge');
  job.box(-0.85, 0.23, 0.1, 0.7, 0.34, 0.45, RUST, 'grunge'); job.box(-0.1, 0.23, 0.1, 0.5, 0.24, 0.45, 0x5e5030, 'grunge');
  job.box(-1.05, 0.92, 0.36, 0.26, 0.2, 0.3, 0x4a5257); job.box(-1.05, 1.0, 0.3, 0.14, 0.16, 0.38, PIPE);                      // vice
  job.box(0.5, 0.92, 0.2, 0.62, 0.05, 0.4, 0x8a8672); job.rings(1.1, 0.92, 0.35, [[0, 0.11, 0.11], [0.14, 0.13, 0.13]], P.cream);  // unfinished job, cold mug
  job.solid(2.9, 0.92, 0.7);
  job.box(0, 1.36, 0.02, 2.3, 0.92, 0.03, 0x4d4130, 'grunge'); for (const y of [1.32, 2.24]) job.box(0, y, 0.02, 2.4, 0.06, 0.05, SOOT);
  const tool = (u: number, y: number, w: number, h: number, c: number) => job.box(u, y - h / 2, 0.055, w, h, 0.03, c), gone = (u: number, y: number, w: number, h: number) => job.patch(u, y, 0.056, w, h, 0x25211b);
  tool(-0.92, 1.8, 0.07, 0.42, P.steel); tool(-0.92, 2.06, 0.2, 0.12, P.steel); tool(-0.92, 1.54, 0.15, 0.1, P.steel);          // spanner
  tool(-0.46, 1.75, 0.07, 0.46, 0x8a6b45); tool(-0.46, 2.04, 0.3, 0.12, P.iron);                                             // hammer
  tool(0, 1.98, 0.12, 0.2, 0x8a6b45); tool(0, 1.67, 0.09, 0.42, P.steel);                                                    // chisel
  tool(0.46, 1.98, 0.3, 0.16, 0x8a6b45); tool(0.46, 1.68, 0.13, 0.44, P.steel);                                              // saw
  gone(0.92, 1.8, 0.1, 0.42); gone(0.92, 2.06, 0.22, 0.13); gone(0.92, 1.54, 0.17, 0.11);
  const air = against(L, '-x', E, 29.25);
  for (const u of [-0.34, 0.34]) air.box(u, 0, 0.06, 0.08, 0.22, 0.44, SOOT);
  pipe(0.25, 1.0, E - 0.28, 0.43, 29.25, BLUE, 'z'); for (const u of [-0.36, 0.36]) pipe(0.258, 0.05, E - 0.28, 0.43, 29.25 + u, SOOT, 'z', 'flat');
  air.box(-0.2, 0.66, 0.1, 0.42, 0.3, 0.36, RUST, 'grunge'); air.box(0.26, 0.66, 0.14, 0.3, 0.2, 0.28, PIPE, 'grunge'); air.solid(1.0, 0.96, 0.54);
}

/** Main corridor and entrance. x 2.1..37.9, z 18.1..21.9. Dominant: teal-grey under cream. Signature: the stopped clock at the far end. */
export function furnishCorridor(L: Level) {
  const k = L.kit, N = 18.1, S = 21.9;
  // Weathered walls: teal-grey to chest height, cream above, broken cleanly at every door.
  const south: [string, number][] = [['1', 6.5], ['2', 15.5], ['3', 24.5], ['bolt', 33.5]];
  const north: [string, number][] = [['4', 6], ['5', 14], ['6', 22]];
  for (const [doors, inner, into] of [[south, S, -1], [north, N, 1]] as const) {
    const gaps = doors.map(([, x]) => [x - 0.8, x + 0.8] as [number, number]);
    if (into === 1) gaps.push([30.6, 33.4]);   // the exit keeps its own dark surround
    k.dado('x', inner, into, 2.1, 37.9, gaps, TEAL_GREY, TRIM, DADO);
    // The exit bay stays dark to the ceiling: cream there catches the emergency light and outshines the red door.
    band(k, 'x', inner, into, 2.1, 37.9, into === 1 ? [...gaps, [28, 36]] : gaps, DADO + 0.05, 3, 0.012, CREAM);
    if (into === 1) band(k, 'x', inner, into, 28, 36, [[30.6, 33.4]], DADO + 0.05, 3, 0.012, TEAL_GREY);
    for (const [name, x] of doors) {
      band(k, 'x', inner, into, x - 0.8, x + 0.8, [], 2.3, 3, 0.012, CREAM);
      doorTrim(k, 'x', inner, into, x, 1.4);
      // Number plate on the latch side, and a blade above head height that can be read along the corridor.
      const face: Face = into === 1 ? '+z' : '-z', z = inner + into * 0.012;
      k.box(x + 1.22, 1.44, z + into * 0.015, 0.42, 0.54, 0.03, INK);
      glyph(k, face, x + 1.22, 1.71, z + into * 0.035, 0.22, 0.38, name, P.ivory);
      k.box(x + 1.22, 2.36, inner + into * 0.24, 0.05, 0.42, 0.4, INK);
      for (const side of [-1, 1]) glyph(k, side < 0 ? '-x' : '+x', x + 1.22 + side * 0.03, 2.57, inner + into * 0.25, 0.18, 0.3, name, P.ivory);
    }
    band(k, 'x', inner, into, 2.1, 37.9, [], 2.9, 3, 0.08, TRIM, 'planks');
  }
  k.dado('z', 2.1, 1, N, S, [[18.9, 21.1]], TEAL_GREY, TRIM, DADO);
  band(k, 'z', 2.1, 1, N, S, [[18.9, 21.1]], DADO + 0.05, 3, 0.012, CREAM);
  band(k, 'z', 2.1, 1, 18.9, 21.1, [], 2.3, 3, 0.012, CREAM);
  doorTrim(k, 'z', 2.1, 1, 20, 2);
  k.dado('z', 37.9, -1, N, S, [], TEAL_GREY, TRIM, DADO);
  band(k, 'z', 37.9, -1, N, S, [], DADO + 0.05, 3, 0.012, CREAM);

  // Charcoal surround so the red door and the green sign stay the strongest marks on the wall.
  band(k, 'x', N, 1, 30.6, 33.4, [[30.9, 33.1]], 0, 2.9, 0.02, INK);
  band(k, 'x', N, 1, 30.9, 33.1, [], 2.3, 2.9, 0.02, INK);
  doorTrim(k, 'x', N, 1, 32, 2, P.iron);

  // Ceiling ribs: three equal lit bays, one round each ceiling light.
  for (const x of [4, 12, 16, 24, 28, 36]) k.box(x, 2.87, 20, 0.26, 0.13, 3.64, TRIM, 'planks');

  // Dark tile on one grid with a plain border all round, and one straight worn strip three tiles wide on the centre line.
  ground(k, 2.1, 37.9, N, S, 0x1f2324);
  for (const [z0, z1] of [[18.25, 19.25], [20.75, 21.75]]) tiledGround(k, 2.25, 37.75, z0, z1, 20, 20, 0x3a3d3d, 0.008);
  tiledGround(k, 2.25, 3.75, 19.25, 20.75, 20, 20, 0x3d3829, 0.008); tiledGround(k, 3.75, 37.75, 19.25, 20.75, 20, 20, 0x4b4d4a, 0.008);

  // Route paint, years old: a scuffed line from room 3 that splits to the exit and the generator, with a stair and a bolt beside it.
  const amber = 0x74602f, worn = 0x66562f, tip: Quad = [-0.24, 0.74, 0.24, 0.74, 0.01, 1.08, -0.01, 1.08];
  floorPaint(k, 26, 20, '+x', wornLine(0.1, 0, 7.6), amber);
  floorPaint(k, 32, 20, '-z', [slab(-0.1, 0.1, 0.12, 0.74), tip], amber); floorPaint(k, 33.5, 20, '+z', [slab(-0.1, 0.1, -0.1, 0.74), tip], amber);
  floorPaint(k, 30.3, 19.45, '+x', stairMark(0.52, 0.8), worn); floorPaint(k, 30.3, 20.55, '+x', boltMark(0.5, 0.86), worn);

  // Damp: broad runs from the ceiling, between the pictures.
  for (const [x, w, h, seed] of [[12.3, 1.6, 1.2, 1], [20.2, 1.8, 1.3, 2], [24.8, 2.4, 1.2, 3]] as const) damp(k, '+z', x, 2.9, N + 0.017, w, h, CREAM_DAMP, seed);
  for (const [x, w, h, seed] of [[8.9, 1.5, 1.1, 4], [13.2, 1.8, 1.2, 5], [27, 1.6, 1.3, 6]] as const) damp(k, '-z', x, 2.9, S - 0.017, w, h, CREAM_DAMP, seed);

  // Residents' letterboxes by the front door. Two flaps hang open on post nobody collected.
  k.box(3.95, 1.42, 21.83, 1.94, 0.86, 0.13, TRIM, 'planks');
  for (let r = 0; r < 3; r++) for (let c = 0; c < 5; c++) {
    const x = 3.23 + c * 0.36, y = 1.47 + r * 0.265, open = (r === 1 && c === 3) || (r === 2 && c === 1);
    if (open) {
      patch(k, '-z', x, y + 0.115, 21.76, 0.31, 0.22, 0x14171a);
      k.box(x, y + 0.02, 21.74, 0.24, 0.09, 0.08, P.ivory);
      k.box(x, y - 0.13, 21.735, 0.31, 0.15, 0.02, P.steel);
    } else {
      k.box(x, y, 21.755, 0.31, 0.22, 0.02, (r + c) % 4 === 0 ? 0x66705f : 0x78806c);
      patch(k, '-z', x, y + 0.15, 21.74, 0.18, 0.045, 0x1c2022);
    }
  }
  // One station midway between each pair of doors: something at eye height, centred over something flush below it.
  const paper: [number, number, number, number, number][][] = [
    [[-0.54, 0.1, 0.28, 0.4, P.ivory], [-0.17, 0.08, 0.3, 0.44, P.ochre], [0.2, 0.15, 0.24, 0.3, P.linen], [0.54, 0.1, 0.28, 0.4, P.slate]],
    [[-0.5, 0.08, 0.3, 0.44, P.linen], [0, 0.17, 0.36, 0.26, P.ivory], [0.5, 0.13, 0.26, 0.34, 0x8d8a72]],
  ];
  const board = (w: Wall, n: number) => {
    w.box(0, 1.46, 0.012, 1.7, 0.86, 0.02, 0x6d5638, 'grunge');
    for (const y of [1.42, 2.29]) w.box(0, y, 0.012, 1.84, 0.07, 0.08, TRIM, 'planks');
    for (const s of [-1, 1]) w.box(s * 0.885, 1.49, 0.012, 0.07, 0.8, 0.08, TRIM, 'planks');
    for (const [u, v, pw, ph, c] of paper[n]) w.patch(u, 1.85 + v, 0.036, pw, ph, c);
  };
  const trio = (w: Wall, a: number, b: number, c: number) => {
    w.picture(0, 1.89, 0.86, 0.9, TRIM, 0x8f8a74, [[0.1, 0.9, 0.1, 0.45, a], [0.1, 0.9, 0.45, 0.9, b], [0.55, 0.72, 0.6, 0.78, c]]);
    for (const s of [-1, 1]) w.picture(s * 0.76, 1.89, 0.5, 0.66, TRIM, 0x8f8a74, [[0.2, 0.8, 0.14, 0.62, s < 0 ? c : a], [0.34, 0.66, 0.5, 0.84, b]]);
  };
  const cabinet = (w: Wall, wide: number, c: number) => {
    w.box(0, 0, 0.02, wide - 0.08, 0.08, 0.34, INK); w.box(0, 0.08, 0, wide, 0.72, 0.38, c, 'grunge'); w.box(0, 0.8, 0, wide + 0.02, 0.06, 0.41, P.oak, 'planks');
    for (const s of [-1, 1]) { w.box(s * wide / 4, 0.13, 0.38, wide / 2 - 0.06, 0.62, 0.02, 0x44595c, 'grunge'); w.box(s * 0.07, 0.4, 0.4, 0.035, 0.16, 0.02, P.brass); }
    w.solid(wide + 0.02, 0.86, 0.41);
  };
  const [n4, n10, n18, n27, n35] = [3.7, 10, 18, 26.8, 35.6].map((x) => against(L, '+z', N, x));
  const [s4, s11, s20, s29, s36] = [3.95, 11, 20, 29, 36.1].map((x) => against(L, '-z', S, x));

  // North side: pictures over a radiator, board and bench, radiator again, moving boxes, a plain bench in the exit bay.
  trio(n4, P.slate, 0x8d8a72, 0x7a5138); radiator(n4, 1.6, 0x74766a);
  board(n10, 0); bench(n10, 1.84, 0.42, P.oak);
  trio(n18, 0x4d5c4a, 0x7f8d86, P.ochre); radiator(n18, 1.6, 0x74766a);
  for (const [u, w, h] of [[-0.45, 0.8, 0.52], [0.42, 0.86, 0.42]] as const) {
    n27.box(u, 0, 0.01, w, h, 0.42, 0x66503a); n27.box(u, h * 0.5, 0.005, w + 0.01, 0.07, 0.43, 0x4b3a2a);
  }
  n27.box(0.42, 0.42, 0.03, 0.6, 0.32, 0.36, 0x75603f); n27.box(0.42, 0.56, 0.025, 0.61, 0.05, 0.37, 0x4b3a2a); n27.solid(1.7, 0.74, 0.44);
  n27.picture(0, 1.89, 1.5, 0.86, TRIM, 0x6f7f80, [[0.05, 0.95, 0.08, 0.4, 0x5a6650], [0.3, 0.72, 0.3, 0.66, 0x4b5b60], [0.78, 0.86, 0.68, 0.82, P.cream]]);
  bench(n35, 1.84, 0.42, P.oak);

  // South side: parcel shelf under the letterboxes, shoe cabinet, board and bench with luggage, radiator, linen cabinet.
  s4.box(0, 0.74, 0, 1.94, 0.06, 0.4, P.oak, 'planks'); s4.box(0, 0.2, 0.01, 1.8, 0.05, 0.36, P.walnut, 'planks');
  for (const u of [-0.92, 0.92]) s4.box(u, 0, 0, 0.08, 0.74, 0.38, TRIM, 'planks');
  s4.box(-0.5, 0.25, 0.04, 0.5, 0.3, 0.3, 0x75603f); s4.box(0.32, 0.25, 0.04, 0.62, 0.2, 0.3, 0x66503a); s4.box(0.6, 0.8, 0.06, 0.42, 0.18, 0.26, 0x75603f); s4.box(-0.45, 0.8, 0.08, 0.3, 0.07, 0.22, P.ivory);
  s4.solid(1.94, 0.8, 0.4);
  cabinet(s11, 1.5, 0x33464a); s11.rings(0, 0.86, 0.2, [[0, 0.16, 0.16], [0.1, 0.36, 0.36], [0.14, 0.32, 0.32]], P.ivory, 'flat', 0.5);
  s11.picture(0, 1.89, 1.5, 0.86, TRIM, 0x7f8d86, [[0.05, 0.95, 0.08, 0.38, 0x4d5c4a], [0.05, 0.55, 0.3, 0.56, 0x5a6e68], [0.5, 0.95, 0.3, 0.48, 0x6d6748]]);
  board(s20, 1); bench(s20, 1.84, 0.42, P.oak);
  s20.soft(-0.42, 0.47, 0.07, 0.72, 0.26, 0.32, P.slateDark, 0.05); s20.soft(0.4, 0.47, 0.07, 0.62, 0.42, 0.24, 0x7a5138, 0.06);
  for (const u of [0.24, 0.56]) s20.box(u, 0.47, 0.065, 0.06, 0.425, 0.25, TRIM);
  trio(s29, 0x6d6748, 0x7f8d86, 0x7a5138); radiator(s29, 1.6, 0x74766a);
  cabinet(s36, 1.5, 0x33464a); k.folded(36.1, 0.86, S - 0.2, 0.7, 0.32, [P.linen, 0x5b6d73, P.linen], 3, 0.09);
  s36.picture(0, 1.89, 1.5, 0.86, TRIM, 0x6f7f80, [[0.05, 0.95, 0.08, 0.34, 0x35434f], [0.18, 0.32, 0.3, 0.8, 0x59645f], [0.4, 0.6, 0.3, 0.62, 0x59645f], [0.68, 0.84, 0.3, 0.72, 0x59645f]]);

  // Matching planters square in the two far corners, either side of the clock.
  for (const z of [N + 0.22, S - 0.22]) planter(L, 37.68, z, 0.44, 0x35514f, 0.8);

  // The building clock, stopped, at the end of the long view.
  const dial = (r: number, d: number, color: number, x: number) =>
    k.add(new THREE.CylinderGeometry(r, r, d, 14), x, 2.05, 20, color, 'flat', { rz: Math.PI / 2 });
  dial(0.52, 0.08, TRIM, 37.85); dial(0.43, 0.02, P.cream, 37.8);
  for (const a of [0, 1, 2, 3]) k.box(37.785, 2.05 + (a === 0 ? 0.28 : a === 2 ? -0.38 : -0.035), 20 + (a === 1 ? 0.33 : a === 3 ? -0.33 : 0), 0.01, a % 2 ? 0.07 : 0.1, a % 2 ? 0.1 : 0.07, INK);
  k.box(37.78, 2.03, 20.09, 0.012, 0.07, 0.26, INK, 'flat', { rx: 0.5 });
  k.box(37.775, 2.03, 20, 0.012, 0.3, 0.05, INK);
}

/** Stairwell lobby, The Super's arena. x 26.1..37.9, z 4.1..17.9. Dominant: olive glazed tile under bone. Signature: the blocked stair and its rail. */
export function furnishLobby(L: Level) {
  const k = L.kit, W = 26.1, E = 37.9, N = 4.1, S = 17.9;
  const OLIVE = 0x3f4631, BONE = 0x79756a, SLAB = 0x33363a;
  L.solid(36, 37.9, 2.4, 5.2, 11.2);
  for (const [x, z] of [[29.5, 12.5], [33.5, 7.5]]) L.solid(x - 0.3, x + 0.3, 3, z - 0.3, z + 0.3);
  const power = L.ceiling.find((c) => c.light.position.x === 32 && c.light.position.z === 11)!.mat;

  // Olive glazed tile to chest height, an ivory line, tired bone plaster above.
  const exit: [number, number][] = [[30.5, 33.5]], pane: [number, number][] = [[13.2, 14.8]];
  for (const [axis, inner, into, from, to, gaps] of [['x', N, 1, W, E, []], ['x', S, -1, W, E, exit], ['z', W, 1, N, S, []], ['z', E, -1, N, S, pane]] as const) {
    const wall = (y0: number, y1: number, t: number, c: number, f: Finish) => band(k, axis, inner, into, from, to, [...gaps], y0, y1, t, c, f);
    wall(0, DADO, 0.022, OLIVE, 'tiles'); wall(DADO, DADO + 0.08, 0.034, 0x9a937c, 'flat'); wall(DADO + 0.08, 3, 0.012, BONE, 'grunge');
    band(k, axis, inner, into, from, to, axis === 'x' && into < 0 ? exit : [], 0, 0.16, 0.036, INK);
    band(k, axis, inner, into, from, to, [], 2.84, 3, 0.09, INK);
  }
  band(k, 'z', E, -1, 13.2, 14.8, [], 0.16, 0.88, 0.022, OLIVE, 'tiles'); band(k, 'z', E, -1, 13.2, 14.8, [], 2.3, 3, 0.012, BONE);

  // The way out: a broad charcoal portal, so nothing on that wall competes with the red door and green sign.
  band(k, 'x', S, -1, 30.5, 33.5, [[30.9, 33.1]], 0, 2.84, 0.05, INK); band(k, 'x', S, -1, 30.9, 33.1, [], 2.3, 2.84, 0.02, INK);
  doorTrim(k, 'x', S, -1, 32, 2, P.iron);

  // Broad two-tone floor tiles, 1 m, centred in the room with one equal border. Quiet enough to read a charge across.
  ground(k, W, E, N, S, SLAB, 'grunge');
  for (let i = 0; i < 11; i++) for (let j = 0; j < 13; j++) {
    if ((i + j) % 2) continue;
    const x = W + 0.4 + i, z = N + 0.4 + j;
    ground(k, x + 0.01, x + 0.99, z + 0.01, z + 0.99, (i * 3 + j) % 5 === 1 ? 0x454641 : 0x4b4b45, 'grunge', 0.008);
  }

  // Stairs, blocked from inside: a mattress and a chair wedged between the rail and the wall.
  for (let i = 0; i < 8; i++) {
    k.box(36.95, 0, 5.575 + i * 0.75, 1.9, 0.3 * (i + 1) - 0.05, 0.75, i % 2 ? 0x4b504c : 0x464b48, 'grunge');
    k.box(36.95, 0.3 * (i + 1) - 0.05, 5.575 + i * 0.75, 1.9, 0.05, 0.75, 0x85816f);
  }
  const lift = Math.atan(0.4), railY = (z: number) => 1.2 + (z - 5.2) * 0.4;
  k.box(35.95, 0, 5.28, 0.1, 1.42, 0.14, TRIM, 'planks'); k.box(35.95, 1.42, 5.28, 0.1, 0.09, 0.16, P.brass);
  k.add(new THREE.BoxGeometry(0.1, 0.12, 4.3), 35.95, railY(7.35), 7.35, P.walnut, 'planks', { rx: -lift });
  for (let i = 0; i < 10; i++) {
    const z = 5.7 + i * 0.4, foot = 0.3 * (Math.floor((z - 5.2) / 0.75) + 1);
    if (i !== 6) k.box(35.95, foot, z, 0.05, railY(z) - foot - 0.03, 0.05, 0x3a4145);
  }
  for (let i = 0; i < 8; i++) k.box(35.985, 0, 5.575 + i * 0.75, 0.03, Math.min(DADO, 0.3 * (i + 1) - 0.1), 0.75, OLIVE, 'tiles');
  k.box(35.98, DADO, 9.7, 0.04, 0.08, 3, 0x9a937c); k.box(36.95, 0, 11.21, 1.9, DADO, 0.02, OLIVE, 'tiles'); k.box(36.95, DADO, 11.215, 1.9, 0.08, 0.03, 0x9a937c);
  // Faded warning bands on the tiled flank, behind the balusters.
  patch(k, '-x', 35.966, 0.72, 9.325, 3.65, 0.55, 0x23251f);
  for (let i = 0; i < 6; i++) {
    const z = 7.5 + 3.65 * (i + 0.5) / 6, g = new THREE.BufferGeometry(), a = 0.14, b = 0.27, h = 0.255;
    g.setAttribute('position', new THREE.Float32BufferAttribute([0, -h, z - b, 0, -h, z - b + 2 * a, 0, h, z + b, 0, -h, z - b, 0, h, z + b, 0, h, z + b - 2 * a], 3));
    k.add(g, 35.96, 0.72, 0, i === 4 ? 0x4f4527 : 0x66562f, 'flat');
  }
  ceilingPatch(k, 36.95, 2.985, 9.6, 1.9, 3.2, 0x131518);                                       // the dark flight above
  k.soft(36.9, 1.32, 7.7, 1.5, 0.24, 1.9, 0x8d8670, 'fabric', 0.06, { rx: -0.95, rz: 0.12 });
  k.box(36.7, 0.72, 6.1, 0.5, 0.06, 0.5, P.oak, 'planks', { rx: 0.5, rz: 0.35 });                // chair on its side
  for (const [dx, dz] of [[-0.2, -0.2], [0.2, -0.2], [-0.2, 0.2], [0.2, 0.2]]) k.box(36.62 + dx, 0.72, 6.22 + dz, 0.06, 0.5, 0.06, P.walnut, 'planks', { rx: 0.5, rz: 0.35 });

  // Pillars clad like the walls. Only the capital is wider than the hit box, well above head height.
  for (const [x, z] of [[29.5, 12.5], [33.5, 7.5]]) {
    k.box(x, 0, z, 0.6, 0.18, 0.6, INK); k.box(x, 0.18, z, 0.57, DADO - 0.18, 0.57, OLIVE, 'tiles');
    k.box(x, DADO, z, 0.6, 0.08, 0.6, 0x9a937c); k.box(x, DADO + 0.08, z, 0.57, 1.34, 0.57, 0x88836f, 'grunge');
    k.box(x, 2.72, z, 0.74, 0.12, 0.74, 0x9a937c); k.box(x, 2.84, z, 0.86, 0.16, 0.86, INK);
  }

  // Porter's counter against the west wall, with the building directory centred over it.
  const desk = against(L, '+x', W, 10.6);
  desk.box(0, 0, 0, 2.7, 0.12, 0.62, INK); desk.box(0, 0.12, 0, 2.8, 0.9, 0.66, TRIM, 'planks'); desk.box(0, 1.02, 0, 2.84, 0.07, 0.72, P.walnut, 'planks');
  for (let i = 0; i < 4; i++) desk.box((i - 1.5) * 0.68, 0.2, 0.66, 0.58, 0.74, 0.025, 0x4c4a34, 'grunge');
  desk.box(-0.1, 1.09, 0.2, 0.62, 0.05, 0.4, 0x2f3a33); desk.box(-0.1, 1.14, 0.23, 0.54, 0.025, 0.34, 0xa39a80);                       // open register
  desk.rings(-1.05, 1.09, 0.36, [[0, 0.24, 0.24], [0.04, 0.24, 0.24]], P.brass); desk.box(-1.05, 1.13, 0.34, 0.04, 0.3, 0.04, P.brass); desk.rings(-1.05, 1.4, 0.36, [[0, 0.36, 0.36], [0.18, 0.18, 0.18]], 0x35514f);
  desk.rings(0.95, 1.09, 0.36, [[0, 0.11, 0.11], [0.14, 0.13, 0.13]], P.cream);
  desk.solid(2.84, 1.09, 0.72);
  desk.picture(0, 2.05, 1.9, 1.16, TRIM, INK, [[0.06, 0.94, 0.84, 0.95, P.brass]]);
  for (let c = 0; c < 2; c++) for (let r = 0; r < 5; r++) {
    const u = 0.7 - c * 0.83, y = 2.27 - r * 0.15, w = 0.3 + ((r * 2 + c) % 3) * 0.09;
    desk.patch(u, y, 0.06, 0.14, 0.09, P.brass);
    if ((c * 5 + r * 3) % 7 !== 3) desk.patch(u - 0.13 - w / 2, y, 0.06, w, 0.09, 0xb5ae98);
  }

  // Waiting group on the north wall: two armchairs either side of a low table, under the evacuation plan.
  const wait = against(L, '+z', N, 31);
  for (const u of [-1.2, 1.2]) armchair(wait, u, 0.92, 0.84, 0x565b40, 0x4b4f38);
  wait.box(0, 0, 0.1, 0.9, 0.08, 0.5, INK); wait.box(0, 0.08, 0.06, 1.1, 0.34, 0.56, TRIM, 'planks'); wait.box(0, 0.42, 0.02, 1.2, 0.06, 0.64, P.walnut, 'planks');
  wait.box(-0.28, 0.48, 0.18, 0.4, 0.05, 0.3, 0x8d8670); wait.box(-0.28, 0.53, 0.2, 0.36, 0.03, 0.26, 0x4a5f66); wait.rings(0.3, 0.48, 0.34, [[0, 0.16, 0.16], [0.07, 0.3, 0.3], [0.1, 0.26, 0.26]], P.ivory);
  wait.solid(1.2, 0.48, 0.66);
  wait.picture(0, 2.05, 1.5, 1.04, TRIM, 0xa39a80,
    [[0.08, 0.92, 0.12, 0.86, 0x6f7a74], [0.11, 0.33, 0.56, 0.82, 0xa39a80], [0.37, 0.61, 0.56, 0.82, 0xa39a80], [0.65, 0.89, 0.56, 0.82, 0xa39a80],
      [0.11, 0.33, 0.16, 0.4, 0xa39a80], [0.37, 0.61, 0.16, 0.4, 0xa39a80], [0.14, 0.76, 0.455, 0.505, 0x2f6a45], [0.72, 0.76, 0.24, 0.455, 0x2f6a45]]);

  // Benches: one on the west wall, and a matching pair either side of the portal, each with a dim picture over it.
  const west = against(L, '+x', W, 7), sw = against(L, '-z', S, 28.6), se = against(L, '-z', S, 35.4);
  for (const w of [west, sw, se]) bench(w, 2.4, 0.48, P.walnut);
  west.picture(0, 2.05, 1.9, 1.04, TRIM, 0x5f6b6c, [[0.04, 0.96, 0.06, 0.26, 0x3f4631], [0.3, 0.7, 0.24, 0.84, 0x8a8470], [0.36, 0.64, 0.7, 0.76, 0x4a4a42], [0.36, 0.64, 0.54, 0.6, 0x4a4a42], [0.36, 0.64, 0.38, 0.44, 0x4a4a42]]);
  for (const w of [sw, se]) w.picture(0, 2.05, 1.3, 0.84, TRIM, 0x5f665e, [[0.06, 0.94, 0.08, 0.42, 0x454a36], [0.06, 0.94, 0.42, 0.5, 0x7a7460]]);
  sw.box(0.5, 0.47, 0.12, 0.42, 0.04, 0.3, 0x8d8670); se.soft(-0.6, 0.47, 0.06, 0.6, 0.16, 0.36, 0x4a5f66, 0.05);          // a paper, a folded coat

  // Radiators under the window and between counter and corner; damp where the bone plaster has given up.
  radiator(against(L, '-x', E, 14), 1.6, 0x74756a); radiator(against(L, '+x', W, 14.6), 1.6, 0x74756a);
  damp(k, '+z', 34.3, 2.84, N + 0.017, 2.4, 1.2, 0x5f5b4e, 2); damp(k, '+x', W + 0.017, 2.84, 14.6, 2.6, 1.2, 0x5f5b4e, 5); damp(k, '+z', 27.8, 2.84, N + 0.017, 2.2, 1.0, 0x5f5b4e, 1);

  // Ceiling: a coffer centred on the arena light, with four tube fittings on the same circuit.
  for (const x of [28.6, 35.4]) k.box(x, 2.88, 11, 0.24, 0.12, 13.62, INK);
  for (const z of [6.4, 15.6]) k.box(32, 2.88, z, 6.56, 0.12, 0.24, INK);
  for (const x of [30.2, 33.8]) for (const z of [8.4, 13.6]) {
    k.box(x, 2.955, z, 0.34, 0.045, 1.5, P.iron); L.box(x - 0.09, x + 0.09, 2.91, 2.955, z - 0.68, z + 0.68, power, false);
  }

  // A sofa under a dust sheet, square in the corner between the stair and the east wall.
  const sofa = against(L, '-x', E, 12.06);
  sofa.box(0, 0, 0.03, 1.56, 0.12, 0.84, TRIM, 'planks'); sofa.soft(0, 0.06, 0.02, 1.62, 0.82, 0.3, 0x5f5c50, 0.08);
  for (const u of [-0.7, 0.7]) sofa.soft(u, 0.06, 0.1, 0.24, 0.56, 0.78, 0x5a574b, 0.07);
  k.drape(E - 0.56, 0.06, 12.06, 0.68, 0.42, 1.24, 0x646154, 'fabric', 0.03);
  sofa.solid(1.64, 0.86, 0.92);

  // Planters square in the three free corners.
  for (const [x, z] of [[26.46, 4.46], [26.46, 17.54], [37.54, 17.54]]) planter(L, x, z, 0.72, 0x35514f, 1.1);

  // The caretaker's trolley, parked flush on the east wall: bucket, linen, mop.
  const cart = against(L, '-x', E, 16);
  cart.box(0, 0.12, 0.02, 1.2, 0.06, 0.5, 0x4a5257); for (const u of [-0.57, 0.57]) for (const o of [0.03, 0.46]) cart.box(u, 0, o, 0.05, 0.92, 0.05, 0x3a4145);
  cart.box(0, 0.86, 0.02, 1.2, 0.05, 0.5, 0x4a5257);
  cart.rings(-0.22, 0.18, 0.27, [[0, 0.34, 0.34], [0.4, 0.46, 0.46]], 0x6b5a30, 'grunge', 0.4); cart.box(0.3, 0.18, 0.08, 0.46, 0.5, 0.38, 0x5f5c50, 'fabric');
  for (let i = 0; i < 3; i++) cart.box(0.26, 0.91 + i * 0.08, 0.08, 0.52, 0.075, 0.36, i % 2 ? 0x6f7a74 : 0x8d8670, 'fabric');
  cart.box(-0.5, 0.18, 0.1, 0.05, 1.5, 0.05, P.oak, 'planks'); cart.box(-0.5, 1.6, 0.07, 0.22, 0.2, 0.12, 0x8d8670, 'fabric');
  cart.solid(1.2, 0.95, 0.53);
}
