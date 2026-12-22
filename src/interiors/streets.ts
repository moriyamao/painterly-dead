import * as THREE from 'three';
import type { Level } from '../level';
import { boxGeo, mat, uniqueMat } from '../materials';
import type { Finish, Kit } from './kit';
import { P } from './kit';

/**
 * Street dressing: seven closed shop fronts on the sealed blocks, stonework and window frames on the condo,
 * the station's trim, kerbs, a few outdoor groups, and the worn traces in the grass.
 * All fronts are relief on solid walls: nothing opens. Everything merges into the kit meshes,
 * except the grass traces (one mesh) and hedges (the trees' leaf batch).
 */
type Face = '+x' | '-x' | '+z' | '-z';
const RY = { '+z': 0, '-z': Math.PI, '+x': Math.PI / 2, '-x': -Math.PI / 2 };

const SOOT = 0x24262a, GLASS = 0x1b242c, TEAL_WASH = 0x3d5f5d, TEAL_PAINT = 0x4f8580, BLEACHED = 0x99937f, PORCELAIN = 0x5f7078,
  LIMESTONE = 0x7d7461, BRASS = 0x7c6638, TAXI = 0x84692b, STEEL = 0x545c60, CONCRETE = 0x66665f, KERB = 0x85847a, GUM = 0x2d2f31,
  STONE = 0x6d776d, STONE_DARK = 0x3c453f, OXBLOOD = 0x54302a, MUD = 0x2b2c22;

const dim = (c: number, k: number) => new THREE.Color(c).multiplyScalar(k).getHex();
const quad = (a: number[], b: number[], c: number[], d: number[]) => [...a, ...b, ...c, ...a, ...c, ...d];
// Repeatable variation without random numbers, 0..1.
const hash = (x: number, z: number) => { const v = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return v - Math.floor(v); };

/** A stretch of wall seen from the street: u runs to the viewer's right, v up, out towards the viewer. */
class Front {
  constructor(private k: Kit, private face: Face, private wall: number, private centre: number) {}
  put(geo: THREE.BufferGeometry, u: number, v: number, out: number, color: number, finish: Finish = 'flat', rz = 0) {
    const alongX = this.face[1] === 'z', s = this.face[0] === '+' ? 1 : -1;
    const x = alongX ? this.centre + u * s : this.wall + out * s, z = alongX ? this.wall + out * s : this.centre - u * s;
    this.k.add(geo, x, v, z, color, finish, { ry: RY[this.face], rz });
  }
  /** Block between two edges, from the wall face (or `from`) out to `to`. */
  slab(u0: number, u1: number, v0: number, v1: number, to: number, color: number, finish: Finish = 'flat', from = 0, rz = 0) {
    if (u1 - u0 > 0.01) this.put(reliefGeo(u1 - u0, v1 - v0, to - from, v0 <= 0), (u0 + u1) / 2, (v0 + v1) / 2, (from + to) / 2, color, finish, rz);
  }
  /** Roller shutter: every slat leans back and shades the one below it. The lowest slats are splashed with road dirt. */
  slats(u0: number, u1: number, v0: number, v1: number, color: number, pitch = 0.24, grime = 0.55) {
    const n = Math.max(2, Math.round((v1 - v0) / pitch)), low = Math.max(1, Math.min(n - 1, Math.round(0.5 / pitch))), split = v0 + (v1 - v0) * low / n;
    for (const [a, b, m, c] of [[v0, split, low, dim(color, grime)], [split, v1, n - low, color]]) for (const gap of [false, true])
      this.put(slatGeo(u1 - u0, b - a, m, 0.036, gap), (u0 + u1) / 2, a, 0.022, gap ? dim(c, 0.34) : c, 'grunge');
    this.slab(u0, u1, v0, v0 + 0.09, 0.075, dim(color, 0.6), 'flat', 0.015);
  }
  /** Stencilled figure with worn bridges, `h` high, centred on u. */
  figure(n: number, u: number, v: number, h: number, color: number, out = 0.066) {
    const w = h * 0.56, t = h * 0.17, on = [0x77, 0x24, 0x5d, 0x6d, 0x2e, 0x6b, 0x7b, 0x25, 0x7f, 0x6f][n], g = h * 0.035, m = h / 2;
    const bar = (a: number, b: number, c: number, d: number) => this.slab(u + a, u + b, v + c, v + d, out, color, 'grunge', out - 0.004);
    if (on & 1) bar(-w / 2 + g, w / 2 - g, h - t, h);
    if (on & 2) bar(-w / 2, -w / 2 + t, m + g, h - t - g);
    if (on & 4) { bar(w / 2 - t, w / 2, m + g, m + h * 0.2); bar(w / 2 - t, w / 2, m + h * 0.24, h - t - g); }
    if (on & 8) bar(-w / 2 + t + g, w / 2 - t - g, m - t / 2, m + t / 2);
    if (on & 16) bar(-w / 2, -w / 2 + t, t + g, m - g);
    if (on & 32) bar(w / 2 - t, w / 2, t + g, m - g);
    if (on & 64) { bar(-w / 2 + g, w * 0.08, 0, t); bar(w * 0.08 + g * 1.4, w / 2 - g, 0, t); }
  }
}

/** Block fixed to a wall: the back, and the underside of one standing on the ground, are never seen. */
function reliefGeo(w: number, h: number, d: number, grounded: boolean) {
  const g = boxGeo(w, h, d), i = Array.from(g.index!.array);
  g.setIndex([...i.slice(0, 18), ...(grounded ? [] : i.slice(18, 24)), ...i.slice(24, 30)]);
  return g;
}
function flatGeo(pos: number[]): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry(), uv: number[] = [];
  for (let i = 0; i < pos.length; i += 3) uv.push(pos[i] * 0.5, pos[i + 1] * 0.5);
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  return g;
}
/** `n` leaning slats from y 0 to h, facing +z, or the shadow gaps between them. */
function slatGeo(w: number, h: number, n: number, depth = 0.036, gap = false) {
  const p: number[] = [], l = -w / 2, r = w / 2;
  for (let i = 0; i < n; i++) {
    const a = h * i / n, b = h * (i + 1) / n, m = b - (b - a) * 0.24;
    p.push(...gap ? quad([l, m, 0], [r, m, 0], [r, b, 0], [l, b, 0]) : quad([l, a, depth], [r, a, depth], [r, m, 0.004], [l, m, 0.004]));
  }
  return flatGeo(p);
}
/** Upright corrugated sheet from y 0 to h, facing +z. */
function sheetGeo(w: number, h: number, n: number, depth = 0.04) {
  const p: number[] = [];
  for (let i = 0; i < n; i++) {
    const a = -w / 2 + w * i / n, b = a + w / n * 0.62, c = a + w / n;
    p.push(...quad([a, 0, 0], [b, 0, depth], [b, h, depth], [a, h, 0]), ...quad([b, 0, depth], [c, 0, 0], [c, h, 0], [b, h, depth]));
  }
  return flatGeo(p);
}
const disc = (r: number, inner = 0, n = 14) => inner ? new THREE.RingGeometry(inner, r, n) : new THREE.CircleGeometry(r, n);

// ---- shop fronts -----------------------------------------------------------

/** Clear openings of `n` equal bays between piers across `width`. */
function bays(width: number, n: number, pier: number): [number, number][] {
  const w = (width - pier * (n + 1)) / n;
  return Array.from({ length: n }, (_, i) => { const a = -width / 2 + pier + i * (w + pier); return [a, a + w]; });
}

/** A neighbourhood laundry: tiled piers, bleached lintel, one shutter jammed halfway over the machines. */
function laundry(L: Level) {
  const f = new Front(L.kit, '-z', 32, -30), W = 12, H = 2.62, open = bays(W, 3, 0.56);
  f.slab(-W / 2, W / 2, 0, 4, 0.014, dim(BLEACHED, 0.62), 'grunge');
  for (let i = 0; i <= 3; i++) {
    const u = -W / 2 + i * (W - 0.56) / 3;
    f.slab(u, u + 0.56, 0.3, H, 0.115, TEAL_WASH, 'tiles'); f.slab(u - (i ? 0.03 : 0), u + 0.56 + (i < 3 ? 0.03 : 0), 0, 0.3, 0.13, dim(TEAL_WASH, 0.55), 'grunge');
  }
  f.slab(-W / 2, W / 2, H, 2.98, 0.125, BLEACHED, 'grunge');
  f.slab(-W / 2, W / 2, 2.98, 3.62, 0.09, TEAL_WASH, 'grunge');
  f.slab(-W / 2, W / 2, 3.62, 3.74, 0.16, dim(BLEACHED, 0.8), 'grunge'); f.slab(-W / 2, W / 2, 3.74, 4, 0.07, dim(BLEACHED, 0.7), 'grunge');
  // Drum roundels and the shop's number, painted on the band.
  for (const u of [-1.05, 1.05]) { f.put(disc(0.25), u, 3.3, 0.094, BLEACHED, 'grunge'); f.put(disc(0.16), u, 3.3, 0.098, dim(TEAL_WASH, 0.6)); f.put(disc(0.13, 0.08, 10), u - 0.03, 3.33, 0.102, dim(BLEACHED, 0.75)); }
  f.figure(4, 0, 3.07, 0.46, BLEACHED, 0.096);
  open.forEach(([a, b], i) => {
    f.slab(a, b, 0, 0.1, 0.1, CONCRETE, 'grunge');
    f.slab(a, b, H - 0.24, H, 0.09, 0x4a5554, 'grunge');
    if (i < 2) { f.slats(a, b, 0.1, H - 0.2, i ? 0x4f5a59 : 0x485453, 0.24); return; }
    // Behind the half-lowered shutter: dark glass and three big drum doors.
    f.slab(a, b, 0.1, 1.5, 0.018, GLASS); f.slab(a, b, 0.1, 0.24, 0.07, dim(BLEACHED, 0.6), 'grunge');
    for (let j = 0; j < 3; j++) { const u = a + (b - a) * (j + 0.5) / 3; f.slab(u - 0.49, u + 0.49, 0.24, 1.22, 0.03, 0x525c5d, 'grunge'); f.put(disc(0.35), u, 0.68, 0.036, 0x7f8783); f.put(disc(0.26), u, 0.68, 0.041, 0x141b21); f.slab(u - 0.4, u + 0.12, 1.1, 1.17, 0.038, 0x303a3d); }
    f.slats(a, b, 1.42, H - 0.2, 0x4b5756, 0.24, 0.85);
  });
  // Closing tape, on the middle shutter only. One strip has let go at a corner.
  const [a, b] = open[1], c = (a + b) / 2, len = Math.hypot(b - a - 0.3, 1.7), rz = Math.atan2(1.7, b - a - 0.3);
  f.put(boxGeo(len, 0.12, 0.004), c, 1.28, 0.066, dim(BLEACHED, 0.85), 'grunge', rz); f.put(boxGeo(len * 0.8, 0.12, 0.004), c + len * 0.082, 1.12, 0.07, dim(BLEACHED, 0.72), 'grunge', -rz * 0.98);
  f.put(boxGeo(0.44, 0.12, 0.02), c - (b - a) * 0.33, 1.72, 0.075, dim(BLEACHED, 0.6), 'grunge', -1.25);
  // Two baskets left by the shutter that stuck.
  const k = L.kit, bx = -30 - (open[2][0] + open[2][1]) / 2;
  for (const [x, z, h, w] of [[bx + 0.62, 31.62, 0.46, 0.62], [bx - 0.14, 31.62, 0.34, 0.66]]) {
    L.solid(x - w / 2, x + w / 2, h, z - 0.24, z + 0.24);
    k.rings(x, 0, z, [[0, w - 0.12, 0.38], [h, w, 0.48]], dim(P.wicker, 0.7), 'boucle', 0.25); k.rings(x, h - 0.05, z, [[0, w + 0.02, 0.5], [0.07, w + 0.02, 0.5]], dim(P.wicker, 0.7), 'grunge', 0.25);
    k.soft(x, h - 0.03, z, w - 0.1, 0.13, 0.36, h > 0.4 ? P.linen : P.slate, 'fabric', 0.05);
  }
}

/** Dispensary: porcelain panels, two hatches over a counter ledge, and queue marks out to the kerb. */
function dispensary(L: Level) {
  const f = new Front(L.kit, '-z', 58, -29), W = 6, open = bays(W, 2, 0.4), k = L.kit;
  f.slab(-W / 2, W / 2, 0, 4, 0.014, dim(PORCELAIN, 0.6), 'grunge');
  for (let i = 0; i <= 2; i++) { const u = -W / 2 + i * (W - 0.4) / 2; f.slab(u, u + 0.4, 0, 3, 0.115, PORCELAIN, 'grunge'); f.slab(u + 0.17, u + 0.23, 0.95, 2.6, 0.122, dim(PORCELAIN, 0.6)); }
  f.slab(-W / 2, W / 2, 2.7, 3, 0.125, dim(PORCELAIN, 0.85), 'grunge');
  // Blank lightbox with half of its face gone.
  f.slab(-W / 2, W / 2, 3, 3.72, 0.1, dim(PORCELAIN, 0.5), 'grunge'); f.slab(-W / 2 + 0.2, 0.7, 3.1, 3.62, 0.11, 0x7b8584, 'grunge'); f.slab(0.7, W / 2 - 0.2, 3.1, 3.62, 0.104, SOOT);
  for (const u of [1.25, 2.1]) f.slab(u, u + 0.05, 3.1, 3.62, 0.11, STEEL);
  f.slab(-W / 2, W / 2, 3.72, 3.84, 0.15, PORCELAIN, 'grunge');
  for (const [a, b] of open) {
    f.slab(a, b, 0, 0.92, 0.085, PORCELAIN, 'tiles'); f.slab(a, b, 0, 0.14, 0.1, dim(PORCELAIN, 0.45), 'grunge'); f.slab(a - 0.05, b + 0.05, 0.92, 1.02, 0.2, 0x82898a, 'grunge');
    f.slats(a, b, 1.02, 2.5, 0x596a72, 0.21, 0.8); f.slab(a, b, 2.48, 2.7, 0.09, 0x47545a, 'grunge');
  }
  const n = open[0][0] + 0.7;                                                                     // a notice, too weathered to read
  f.slab(n, n + 0.55, 1.35, 2.05, 0.07, 0x8b8a7a, 'grunge', 0.05, 0.05);
  for (let i = 0; i < 4; i++) f.slab(n + 0.08, n + 0.47 - (i === 3 ? 0.18 : 0), 1.85 - i * 0.12, 1.89 - i * 0.12, 0.074, 0x5c6260, 'flat', 0.07, 0.05);
  // Where people were told to stand, out to the west kerb. Scuffed away towards the street.
  for (let i = 0; i < 7; i++) for (const s of [-1, 1]) if (i !== 3 || s > 0)
    k.box(-27.5 + i * 1.35 + s * 0.17, -0.014, 56.55 - i * 0.05, 0.15, 0.02, 0.44 - i * 0.03, dim(0x71878d, 0.95 - i * 0.06), 'grunge', { ry: s * 0.12 });
}

/** Evacuation arcade: five tall fluted bays centred under the Deco spire, two of them still numbered. */
function arcade(L: Level) {
  const f = new Front(L.kit, '-z', 58, 14), W = 16, open = bays(W, 5, 0.46);
  f.slab(-W / 2, W / 2, 0, 4, 0.014, dim(LIMESTONE, 0.6), 'grunge');
  for (let i = 0; i <= 5; i++) {
    const u = -W / 2 + i * (W - 0.46) / 5;
    f.slab(u, u + 0.46, 0, 3.05, 0.09, LIMESTONE, 'grunge'); f.slab(u + 0.09, u + 0.37, 0.42, 3.2, 0.12, dim(LIMESTONE, 1.12), 'grunge'); f.slab(u + 0.2, u + 0.26, 0.5, 3.1, 0.128, dim(LIMESTONE, 0.45));
    f.slab(u - (i ? 0.04 : 0), u + 0.46 + (i < 5 ? 0.04 : 0), 0, 0.42, 0.13, dim(LIMESTONE, 0.55), 'grunge');
    f.slab(u + 0.06, u + 0.4, 3.2, 3.34, 0.14, BRASS, 'grunge');
  }
  f.slab(-W / 2, W / 2, 2.7, 3.05, 0.1, dim(LIMESTONE, 0.9), 'grunge'); f.slab(-W / 2, W / 2, 3.05, 3.72, 0.07, dim(LIMESTONE, 0.75), 'grunge');
  f.slab(-W / 2, W / 2, 3.72, 3.84, 0.16, LIMESTONE, 'grunge');
  // Stepped crest over the middle bay echoes the crown of the tower.
  [[2.2, 3.98], [1.5, 4.14], [0.8, 4.3]].forEach(([w, v], i) => f.slab(-w, w, 3.72, v, 0.17 + i * 0.02, i === 2 ? BRASS : LIMESTONE, 'grunge'));
  open.forEach(([a, b], i) => {
    f.slab(a, b, 0, 0.08, 0.1, CONCRETE, 'grunge');
    f.slats(a, b, 0.08, 2.5, [0x3e4a55, 0x44505a, 0x3a444e, 0x465059, 0x3e4a55][i], 0.27); f.slab(a, b, 2.46, 2.7, 0.085, 0x333d46, 'grunge');
    if (i === 1) f.figure(3, (a + b) / 2, 0.85, 1.15, 0x8a6a48);
    if (i === 3) f.figure(7, (a + b) / 2, 0.85, 1.15, 0x6f5b46);
  });
}

/** Motor pool: four sooty sectional doors on the parking grid, one dim taxi band. */
function motorPool(L: Level) {
  const f = new Front(L.kit, '+z', -29, 12), W = 12;
  f.slab(-W / 2, W / 2, 0, 4, 0.014, 0x3a3834, 'grunge');
  for (let i = 0; i <= 4; i++) {                                                                  // piers stand on the bay lines
    const u = Math.max(-W / 2, Math.min(W / 2 - 0.36, -W / 2 + i * 3 - 0.18));
    f.slab(u, u + 0.36, 0, 2.95, 0.12, 0x55534c, 'grunge'); f.slab(u, u + 0.36, 0, 0.85, 0.128, dim(TAXI, 0.55), 'grunge'); f.slab(u, u + 0.36, 0.3, 0.56, 0.133, SOOT);
  }
  f.slab(-W / 2, W / 2, 2.7, 2.98, 0.125, 0x4a4842, 'grunge');
  f.slab(-W / 2, W / 2, 2.98, 3.62, 0.09, SOOT, 'grunge');
  for (let i = 0; i < 30; i++) for (let r = 0; r < 2; r++) if ((i + r) % 2 && (i * 7 + r * 3) % 11 && (i < 9 - r || i > 13 + r)) f.slab(-W / 2 + i * 0.4, -W / 2 + i * 0.4 + 0.4, 3.04 + r * 0.26, 3.3 + r * 0.26, 0.094, dim(TAXI, 0.4 + ((i * 5) % 4) * 0.07), 'grunge', 0.088);
  f.slab(-W / 2, W / 2, 3.62, 3.76, 0.15, 0x55534c, 'grunge');
  for (let i = 0; i < 4; i++) {
    const a = -W / 2 + i * 3 + (i ? 0.18 : 0.36), b = -W / 2 + i * 3 + 3 - (i < 3 ? 0.18 : 0.36), col = [0x33363a, 0x2b2d30, 0x383938, 0x2f3236][i];
    for (let r = 0; r < 5; r++) {                                                                 // sectional panels with a rolled lip
      const v = 0.04 + r * 0.53;
      f.slab(a, b, v, v + 0.5, 0.045, dim(col, r ? 1 : 0.7), 'grunge'); f.slab(a, b, v + 0.44, v + 0.5, 0.068, dim(col, 1.6));
      if (r === 3 && i !== 1) for (let j = 0; j < 3; j++) { const u = a + (b - a) * (j + 0.5) / 3; f.slab(u - 0.32, u + 0.32, v + 0.1, v + 0.38, 0.05, 0x46525a); }
    }
    f.slab((a + b) / 2 - 0.2, (a + b) / 2 + 0.2, 0.84, 0.92, 0.08, STEEL);
    blot(L.kit, ell(12 + (a + b) / 2, -27.6, 0.55 + i % 2 * 0.25, 0.8, 0.3 * i, 9, 0.2), -0.013, 0x232427);   // oil on the apron
  }
  // Fire has been at the second door: its lintel is blackened and the band above has burnt away.
  f.slab(-2.72, -0.3, 2.7, 2.98, 0.129, 0x232221, 'grunge', 0.12);
}

/** Transit office at the end of the park walk: smoked glass, blinds down at different heights, a dead timetable. */
function transit(L: Level) {
  const f = new Front(L.kit, '-z', 58, 60), W = 12, open = bays(W, 4, 0.24), FRAME = 0x3d474e;
  f.slab(-W / 2, W / 2, 0, 4, 0.014, 0x20282e);
  for (let i = 0; i <= 4; i++) { const u = -W / 2 + i * (W - 0.24) / 4; f.slab(u, u + 0.24, 0.42, 3, 0.12, FRAME, 'grunge'); }
  f.slab(-W / 2, W / 2, 0, 0.42, 0.105, 0x4a4f50, 'grunge'); f.slab(-W / 2, W / 2, 0.42, 0.5, 0.14, FRAME, 'grunge');
  f.slab(-W / 2, W / 2, 2.72, 3, 0.125, FRAME, 'grunge'); f.slab(-W / 2, W / 2, 3.76, 4, 0.14, FRAME, 'grunge');
  // Timetable strip: broad bars, interrupted where services stopped.
  f.slab(-W / 2, W / 2, 3, 3.76, 0.07, 0x23303a, 'grunge');
  const run = [1.5, 0.7, 2.1, 0.5, 1.2, 1.9, 0.6, 1.4];
  for (let r = 0; r < 3; r++) for (let i = 0, u = -W / 2 + 0.3; u < W / 2 - 0.5; i++) {
    const w = Math.min(run[(i + r * 3) % 8], W / 2 - 0.3 - u);
    if ((i * 5 + r * 2) % 7 > (u > 1 ? 3 : 1)) f.slab(u, u + w, 3.12 + r * 0.2, 3.22 + r * 0.2, 0.076, r === 1 ? 0x62707a : 0x4e5b63, 'flat', 0.07);
    u += w + 0.16;
  }
  open.forEach(([a, b], i) => {
    f.slab(a, b, 0.5, 2.72, 0.02, 0x141d26);
    const foot = [1.15, 0.5, 1.75, 0.95][i], tilt = i === 2 ? 0.045 : 0;
    for (const gap of [false, true]) f.put(slatGeo(b - a - 0.14, 2.66 - foot, Math.round((2.66 - foot) / 0.2), 0.03, gap), (a + b) / 2, foot, 0.026, gap ? 0x1c252c : i === 1 ? 0x454d4f : 0x4d5557, 'grunge', tilt);
    f.slab(a + 0.07, b - 0.07, foot - 0.07, foot, 0.066, dim(FRAME, 1.3), 'flat', 0.024, tilt);
    f.slab((a + b) / 2 - 0.035, (a + b) / 2 + 0.035, 0.5, 2.72, 0.085, FRAME, 'flat', 0.07);
  });
}

/** Loading doors above rubber dock bumpers, facing the main street. */
function delivery(L: Level) {
  const f = new Front(L.kit, '+x', -22, -18), W = 12, open = bays(W, 4, 0.5), BODY = 0x4b5250;
  f.slab(-W / 2, W / 2, 0, 4, 0.014, dim(BODY, 0.65), 'grunge');
  f.slab(-W / 2, W / 2, 0, 0.62, 0.09, CONCRETE, 'grunge'); f.slab(-W / 2, W / 2, 0.56, 0.66, 0.125, STEEL, 'grunge');
  for (let i = 0; i <= 4; i++) { const u = -W / 2 + i * (W - 0.5) / 4; f.slab(u, u + 0.5, 0.62, 3.05, 0.11, BODY, 'grunge'); f.slab(u + 0.08, u + 0.42, 0.12, 0.66, 0.16, GUM); f.slab(u + 0.2, u + 0.3, 0.7, 2.5, 0.118, dim(TAXI, 0.5), 'grunge'); }
  f.slab(-W / 2, W / 2, 2.86, 3.12, 0.12, dim(BODY, 1.2), 'grunge');
  f.slab(-W / 2, W / 2, 3.12, 3.7, 0.24, dim(BODY, 0.8), 'grunge'); f.slab(-W / 2, W / 2, 3.06, 3.14, 0.25, STEEL);            // shallow dock hood
  open.forEach(([a, b], i) => {
    f.slats(a, b, 0.66, 2.66, [0x5e6563, 0x555d5c, 0x5a6060, 0x4f5654][i], 0.3, 0.75); f.slab(a, b, 2.62, 2.86, 0.09, dim(BODY, 0.7), 'grunge');
    if (i === 2) f.figure(4, (a + b) / 2, 1.15, 1.05, TEAL_PAINT);
    if (i === 0) for (const v of [0.9, 1.5]) f.slab(a + 0.15, a + 1.6, v, v + 0.42, 0.072, 0x4b4238, 'planks', 0.05, 0.03);   // boarded where it was forced
  });
}

/** Bus depot: corrugated sliding doors hung from a rail, closing the south end of the park walk. */
function depot(L: Level) {
  const f = new Front(L.kit, '+z', -14, 60), W = 12, FR = 0x4a4138;
  f.slab(-W / 2, W / 2, 0, 4, 0.014, 0x2e3230, 'grunge');
  for (const u of [-W / 2, W / 2 - 0.4]) { f.slab(u, u + 0.4, 0, 3.12, 0.12, CONCRETE, 'grunge'); f.slab(u, u + 0.4, 0, 0.5, 0.135, dim(CONCRETE, 0.6), 'grunge'); }
  f.slab(-W / 2, W / 2, 3.12, 3.7, 0.1, 0x3f4642, 'grunge'); f.slab(-W / 2, W / 2, 3.7, 3.84, 0.16, CONCRETE, 'grunge');
  f.slab(-W / 2 + 0.2, W / 2 - 0.2, 2.96, 3.08, 0.2, STEEL, 'grunge');                                                         // door rail
  f.slab(-W / 2 + 0.4, W / 2 - 0.4, 0, 0.07, 0.11, CONCRETE, 'grunge');
  for (let i = 0; i < 4; i++) {
    const a = -5.6 + i * 2.8, b = a + 2.8, c = (a + b) / 2, col = [0x4c5650, 0x58584c, 0x4c5650, 0x5a4a3c][i], d = i % 2 ? 0.05 : 0.02;
    f.put(sheetGeo(b - a - 0.08, 2.8, 9), c, 0.08, d, col, 'grunge'); f.slab(a + 0.04, b - 0.04, 0.08, 0.5, d + 0.046, dim(col, 0.55), 'grunge', d);
    for (const v of [0.5, 2.7]) f.slab(a + 0.04, b - 0.04, v, v + 0.12, d + 0.06, FR, 'grunge', d);
    for (const u of [a + 0.04, b - 0.16]) f.slab(u, u + 0.12, 0.08, 2.88, d + 0.062, FR, 'grunge', d);
    f.put(boxGeo(Math.hypot(2.5, 2.1), 0.1, 0.05), c, 1.66, d + 0.035, FR, 'grunge', (i % 2 ? -1 : 1) * Math.atan2(2.1, 2.5));
    for (const u of [a + 0.5, b - 0.5]) f.slab(u - 0.07, u + 0.07, 2.86, 3.14, 0.23, SOOT);
  }
  f.slab(-0.34, 0.34, 1.3, 1.4, 0.15, STEEL); f.slab(-0.09, 0.09, 1.16, 1.36, 0.17, BRASS);                                       // hasp and lock
}

/** Stone course where the sealed blocks meet the ground, left out where a shop front already stands. */
function baseCourses(L: Level) {
  const run = (face: Face, wall: number, a: number, b: number, color: number, gap?: [number, number]) => {
    const c = (a + b) / 2, h = (b - a) / 2, f = new Front(L.kit, face, wall, c), s = face === '+z' || face === '-x' ? 1 : -1;
    const parts = gap ? [(gap[0] - c) * s, (gap[1] - c) * s].sort((p, q) => p - q) : [0, 0];
    for (const [p, q] of [[-h - 0.07, parts[0]], [parts[1], h + 0.07]]) { f.slab(p, q, 0, 0.62, 0.07, dim(color, 0.62), 'grunge'); f.slab(p, q, 0.62, 0.74, 0.1, color, 'grunge'); }
  };
  const all = (x0: number, x1: number, z0: number, z1: number, color: number, faces: Partial<Record<Face, [number, number] | null>>) => {
    for (const [face, gap] of Object.entries(faces) as [Face, [number, number] | null][]) {
      if (face[1] === 'z') run(face, face === '+z' ? z1 : z0, x0, x1, color, gap ?? undefined); else run(face, face === '+x' ? x1 : x0, z0, z1, color, gap ?? undefined);
    }
  };
  all(-2, 30, 58, 76, LIMESTONE, { '-z': [6, 22], '-x': null, '+x': null }); all(36, 76, 58, 76, 0x4a555b, { '-z': [54, 66], '-x': null });
  all(-38, -22, 58, 76, LIMESTONE, { '-z': [-32, -26], '+x': null }); all(-38, -22, -36, -6, 0x4a555b, { '+x': [-24, -12], '+z': null });
  all(-38, -22, 32, 42, LIMESTONE, { '-z': [-36, -24], '+x': null, '+z': null }); all(0, 30, -38, -29, LIMESTONE, { '+z': [6, 18], '-x': null, '+x': null });
  all(40, 76, -38, -14, 0x4a555b, { '+z': [54, 66], '-x': null });
}

// ---- condo and station trim ---------------------------------------------------

/** Plinth, string course, pilasters and window frames, all on the lines of the window bays above. */
function condoBase(L: Level) {
  const k = L.kit;
  const side = (face: Face, wall: number, a: number, b: number, piers: number[], windows: number[], gap?: [number, number]) => {
    const c = (a + b) / 2, h = (b - a) / 2, f = new Front(k, face, wall, c), s = face === '+z' || face === '-x' ? 1 : -1;
    const g = gap ? [(gap[0] - c) * s, (gap[1] - c) * s].sort((p, q) => p - q) : [0, 0];
    for (const [p, q] of [[-h, g[0]], [g[1], h]]) { f.slab(p, q, 0, 0.55, 0.07, STONE_DARK, 'grunge'); f.slab(p, q, 0.55, 0.63, 0.09, STONE, 'grunge'); }
    if (!gap) f.slab(-h, h, 2.96, 3.26, 0.1, STONE, 'grunge');                                    // the street side has its balcony slab here
    for (const p of piers) f.slab((p - c) * s - 0.22, (p - c) * s + 0.22, 0.63, 2.96, 0.06, STONE, 'grunge');
    for (const w of windows) {
      const u = (w - c) * s;
      for (const e of [-1, 1]) f.slab(u + e * 0.87 - 0.09, u + e * 0.87 + 0.09, 1, 2.3, 0.1, STONE, 'grunge');
      f.slab(u - 0.96, u + 0.96, 2.3, 2.5, 0.11, STONE, 'grunge'); f.slab(u - 0.14, u + 0.14, 2.28, 2.58, 0.135, STONE_DARK, 'grunge');   // lintel and key
      f.slab(u - 1.05, u + 1.05, 0.86, 1.01, 0.17, STONE, 'grunge');                              // sill
      for (const e of [-0.4, 0.4]) f.slab(u + e - 0.03, u + e + 0.03, 1.01, 2.3, 0.05, 0x2f3732); f.slab(u - 0.04, u + 0.04, 1.01, 2.3, 0.065, 0x2f3732);
      f.slab(u - 0.78, u + 0.78, 1.84, 1.9, 0.06, 0x2f3732);
    }
  };
  side('-x', 1.9, 7.9, 34.1, [8.12, 16, 24, 33.88], [12, 28], [18.86, 21.14]);
  side('+z', 34.1, 1.9, 38.1, [2.12, 11, 20, 29, 37.88], [6.5, 15.5, 24.5, 33.5]);
  side('-z', 7.9, 1.9, 26, [2.12, 10, 18, 25.78], [6, 14, 22]);
  side('-z', 3.9, 26, 38.1, [26.22, 32, 37.88], []);
  new Front(k, '-x', 25.9, 5.9).slab(-2, 2, 0, 2.96, 0.03, 0x5e6b62, 'grunge');                     // the lobby's painted wall ran out to the weather here
  side('-x', 25.87, 3.9, 7.8, [4.12], []);
  side('+x', 38.1, 3.9, 34.1, [4.12, 9, 19, 24, 29, 33.88], [14]);
  // Door surround on the street side, clear of the 2 m opening, over a worn stone threshold.
  for (const s of [-1, 1]) { k.box(1.85, 0, 20 + s * 1.12, 0.16, 2.4, 0.22, OXBLOOD, 'grunge'); k.box(1.84, 0, 20 + s * 1.12, 0.2, 0.3, 0.26, STONE_DARK, 'grunge'); }
  k.box(1.84, 2.2, 20, 0.18, 0.24, 2.46, OXBLOOD, 'grunge'); k.box(1.62, 0, 20, 0.6, 0.03, 2.5, STONE, 'grunge'); k.box(0.7, 0.002, 20, 1.1, 0.014, 1.9, 0x33383a, 'fabric');
  // Canopy: a fascia round the edge, and beams from the posts back to the wall.
  k.box(-1.23, 2.68, 20, 0.08, 0.36, 5.76, OXBLOOD, 'grunge'); k.box(-1.0, 2.55, 20, 0.16, 0.2, 5.0, STONE_DARK, 'grunge');
  for (const s of [-1, 1]) {
    k.box(0.34, 2.68, 20 + s * 2.84, 3.06, 0.36, 0.08, OXBLOOD, 'grunge'); k.box(0.49, 2.55, 20 + s * 2.6, 2.82, 0.2, 0.16, STONE_DARK, 'grunge');
    k.box(-1.0, 0, 20 + s * 2.6, 0.32, 0.24, 0.32, STONE_DARK, 'grunge'); k.box(-1.0, 2.4, 20 + s * 2.6, 0.3, 0.15, 0.3, STONE_DARK, 'grunge');
  }
}

/** Kiosk fascia, blind shop windows and door frame; pump islands and pillar feet, all on the z 20 axis. */
function station(L: Level) {
  const k = L.kit, wall = 0x5c625c, trim = 0x3c6764, east = new Front(k, '+x', -32.9, 20), RAIL = 0x59605e;
  const course = (f: Front, h: number, gap = 0) => {
    f.slab(-h, h, 2.6, 3, 0.09, trim, 'grunge'); f.slab(-h, h, 2.54, 2.6, 0.12, BLEACHED, 'grunge');
    if (gap) { f.slab(-h, -gap, 0, 0.5, 0.06, wall, 'grunge'); f.slab(gap, h, 0, 0.5, 0.06, wall, 'grunge'); } else f.slab(-h, h, 0, 0.5, 0.06, wall, 'grunge');
  };
  course(east, 4.1, 0.95); course(new Front(k, '-z', 15.9, -35.5), 2.6); course(new Front(k, '+z', 24.1, -35.5), 2.6);
  for (const s of [-1, 1]) {
    east.slab(s * 0.87 - 0.08, s * 0.87 + 0.08, 0, 2.3, 0.1, RAIL, 'grunge');
    const u = s * 2.4; east.slab(u - 0.95, u + 0.95, 0.85, 2.35, 0.03, RAIL, 'grunge'); east.slats(u - 0.82, u + 0.82, 0.98, 2.2, 0x59655f, 0.2, 0.8);
    for (const e of [-1, 1]) east.slab(u + e * 0.89 - 0.07, u + e * 0.89 + 0.07, 0.9, 2.3, 0.09, RAIL, 'grunge');
    east.slab(u - 0.96, u + 0.96, 2.2, 2.34, 0.1, RAIL, 'grunge'); east.slab(u - 1.02, u + 1.02, 0.84, 0.96, 0.14, CONCRETE, 'grunge');
  }
  east.slab(-0.95, 0.95, 2.2, 2.34, 0.11, RAIL, 'grunge'); k.box(-32.75, -0.02, 20, 0.5, 0.03, 1.9, CONCRETE, 'grunge');
  for (const z of [17.5, 22.5]) {
    k.rings(-28, -0.02, z, [[0, 1.34, 2.5], [0.12, 1.34, 2.5], [0.15, 1.26, 2.42]], KERB, 'grunge', 0.35); k.rings(-28, 0.13, z, [[0, 1.02, 2.16], [0.03, 1.02, 2.16]], CONCRETE, 'grunge', 0.35);
    k.box(-28, 1.7, z, 0.9, 0.08, 1.1, 0x5a2a24, 'grunge'); k.box(-28, 0.15, z, 0.86, 0.14, 1.06, SOOT);
    for (const s of [-1, 1]) { k.box(-28 + s * 0.415, 0.62, z, 0.03, 0.34, 0.66, 0x74251d, 'grunge'); k.box(-28 + s * 0.44, 0.7, z + 0.38, 0.09, 0.55, 0.1, SOOT); }
  }
  for (const x of [-31.5, -24.5]) for (const z of [13.5, 26.5]) { k.box(x, -0.02, z, 0.62, 0.22, 0.62, CONCRETE, 'grunge'); k.box(x, 0.2, z, 0.46, 0.7, 0.46, dim(TAXI, 0.6), 'grunge'); k.box(x, 4.02, z, 0.6, 0.18, 0.6, CONCRETE, 'grunge'); }
  for (const s of [-1, 1]) { k.box(-28, 4.12, 20 + s * 7.03, 8.12, 0.56, 0.08, 0x5a221c, 'grunge'); k.box(-28 + s * 4.03, 4.12, 20, 0.08, 0.56, 14.14, 0x5a221c, 'grunge'); }
}

// ---- streets and open ground ---------------------------------------------------

/** Kerb stones along the road edges, broken where vehicles cross. */
function kerbs(L: Level) {
  const k = L.kit, W = 0.24;
  const along = (axis: 'x' | 'z', c: number, from: number, to: number) => {
    const n = Math.max(1, Math.round((to - from) / 10));
    for (let i = 0; i < n; i++) {
      const a = from + (to - from) * i / n, b = from + (to - from) * (i + 1) / n - 0.03, col = dim(KERB, 0.85 + (i * 7 % 4) * 0.05);
      if (axis === 'z') k.box(c, -0.05, (a + b) / 2, W, 0.065, b - a, col, 'grunge'); else k.box((a + b) / 2, -0.05, c, b - a, 0.065, W, col, 'grunge');
    }
  };
  for (const [a, b] of [[-39, -13.5], [-7.5, 44], [54, 79]]) along('z', -5.88, a, b);
  for (const [a, b] of [[-39, 12], [16, 24], [28, 44], [54, 79]]) along('z', -18.12, a, b);
  for (const z of [43.88, 54.12]) { along('x', z, -5.76, 79); along('x', z, -39, -18.24); }
  // Wheel stops at the head of every parking bay.
  for (let i = 0; i < 9; i++) for (const z of [-22.9, 1.95]) k.box(1.5 + i * 3, -0.02, z, 1.7, 0.13, 0.16, 0x45463f, 'grunge');
}

/** Tyre marks: thin broken pairs, only a shade darker than the road. */
function skid(k: Kit, pts: [number, number][], gauge: number, y = -0.02) {
  for (let i = 0; i + 1 < pts.length; i++) {
    const [ax, az] = pts[i], [bx, bz] = pts[i + 1], len = Math.hypot(bx - ax, bz - az), ry = Math.atan2(bx - ax, bz - az);
    for (const s of [-1, 1]) if ((i * 5 + s) % 7) k.box((ax + bx) / 2 + Math.cos(ry) * s * gauge, y, (az + bz) / 2 - Math.sin(ry) * s * gauge, 0.2, 0.007, len * 0.97, i % 2 ? 0x26272a : 0x2b2c30, 'grunge', { ry });
  }
}

/** Flat painted shape on the ground, convex, points in world x/z. */
function blot(k: Kit, pts: [number, number][], y: number, color: number, finish: Finish = 'grunge') {
  const n = pts.length, cx = pts.reduce((s, p) => s + p[0], 0) / n, cz = pts.reduce((s, p) => s + p[1], 0) / n, p: number[] = [], uv: number[] = [];
  for (let i = 0; i < n; i++) {
    const a = pts[i], b = pts[(i + 1) % n], up = (a[0] - cx) * (b[1] - cz) - (a[1] - cz) * (b[0] - cx) < 0, [s, t] = up ? [a, b] : [b, a];
    p.push(cx, 0, cz, s[0], 0, s[1], t[0], 0, t[1]); uv.push(cx / 2, cz / 2, s[0] / 2, s[1] / 2, t[0] / 2, t[1] / 2);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals();
  k.add(g, 0, y, 0, color, finish);
}
function ell(x: number, z: number, rx: number, rz: number, turn = 0, n = 9, rough = 0.12): [number, number][] {
  return Array.from({ length: n }, (_, i) => {
    const a = i / n * Math.PI * 2, r = 1 + Math.sin(i * 2.7 + x * 3 + z) * rough, u = Math.cos(a) * rx * r, v = Math.sin(a) * rz * r;
    return [x + u * Math.cos(turn) - v * Math.sin(turn), z + u * Math.sin(turn) + v * Math.cos(turn)];
  });
}

/** A leaf stencilled on the tiles, its tip turning walkers down the park path (towards -z). Chipped and nearly gone. */
function parkTurn(k: Kit) {
  const x = 60, y = 0.006, pale = 0x787c6d;
  // Two halves either side of a bare rib; the left one is scuffed through, and the stalk trails off.
  const green = 0x46574a;
  blot(k, [[x + 0.03, 41.12], [x + 0.2, 41.5], [x + 0.33, 41.95], [x + 0.29, 42.3], [x + 0.03, 42.68]], y, green);
  blot(k, [[x - 0.03, 41.12], [x - 0.19, 41.5], [x - 0.29, 41.78], [x - 0.03, 41.92]], y, green); blot(k, [[x - 0.03, 42.06], [x - 0.33, 41.98], [x - 0.27, 42.32], [x - 0.12, 42.5]], y, dim(green, 0.85));
  for (const [s, z] of [[1, 41.6], [1, 41.95], [-1, 42.12]]) blot(k, [[x + s * 0.05, z], [x + s * 0.24, z + 0.17], [x + s * 0.22, z + 0.23], [x + s * 0.05, z + 0.07]], y + 0.005, pale);
  k.box(x + 0.02, y - 0.003, 42.86, 0.06, 0.004, 0.26, dim(green, 0.8), 'grunge', { ry: 0.2 });
}

/** Someone left in a hurry: a suitcase's dark print with its handle, and a child's soles walking off. */
function departure(k: Kit) {
  const y = -0.0125, dark = 0x17181a;
  blot(k, [[8.42, -16.34], [8.5, -16.5], [9.4, -16.6], [9.54, -16.48], [9.62, -15.86], [9.5, -15.7], [8.6, -15.62], [8.46, -15.76]], y, dark);
  for (const x of [8.76, 9.26]) k.box(x, y, -16.12, 0.09, 0.005, 0.84, 0x3a3127, 'grunge', { ry: 0.1 });       // its straps
  k.box(9.02, y - 0.003, -15.3, 0.44, 0.006, 0.07, dark, 'flat', { ry: 0.06 }); for (const x of [8.84, 9.21]) k.box(x, y - 0.003, -15.42, 0.07, 0.006, 0.22, dark);
  // The first pair stands together, the second is already turning away.
  for (const [x, z, r, c] of [[10.75, -16.12, 0.1, 0x77756a], [11.02, -16.1, -0.08, 0x77756a], [11.62, -15.72, 0.5, 0x5d5c55], [11.86, -15.95, 0.42, 0x54534d]]) {
    const at = (v: number): [number, number] => [x - v * Math.sin(r), z + v * Math.cos(r)];
    blot(k, ell(...at(0.1), 0.075, 0.115, r, 8, 0.05), y, c); blot(k, ell(...at(-0.12), 0.055, 0.06, r, 7, 0.05), y, c);
  }
}

/** Clipped hedge: a dark core inside the trees' leaf paint, broken into uneven lengths. */
function hedge(L: Level, x0: number, x1: number, z0: number, z1: number, h: number) {
  L.solid(x0, x1, h, z0, z1);
  L.kit.box((x0 + x1) / 2, -0.04, (z0 + z1) / 2, x1 - x0 - 0.16, h - 0.04, z1 - z0 - 0.16, 0x26331f, 'grunge');
  const alongX = x1 - x0 > z1 - z0, len = alongX ? x1 - x0 : z1 - z0, n = Math.max(1, Math.round(len / 2.2));
  for (let i = 0; i < n; i++) {
    const a = len * i / n, b = len * (i + 1) / n, top = h - 0.02 + hash(x0 + i, z0) * 0.16, leaf = mat(i % 2 ? 0x547c56 : 0x79a86a, 'canopy');
    if (alongX) L.box(x0 + a, x0 + b, -0.04, top, z0, z1, leaf, false); else L.box(x0, x1, -0.04, top, z0 + a, z0 + b, leaf, false);
  }
}
/** Wooden road barrier with a faded band, `w` long. */
function barrier(L: Level, x: number, z: number, w: number, axis: 'x' | 'z', color = 0x857c66) {
  const k = L.kit, put = (a: number, y: number, len: number, h: number, t: number, c: number, f: Finish) => axis === 'x' ? k.box(x + a, y, z, len, h, t, c, f) : k.box(x, y, z + a, t, h, len, c, f);
  for (const s of [-1, 1]) { put(s * (w / 2 - 0.25), 0, 0.1, 1.05, 0.12, 0x4a4138, 'planks'); put(s * (w / 2 - 0.25), 0, 0.12, 0.08, 0.6, 0x4a4138, 'planks'); }
  put(0, 0.72, w, 0.24, 0.07, color, 'planks'); put(0, 0.34, w, 0.16, 0.06, dim(color, 0.7), 'planks');
  for (let i = 0; i < Math.round(w / 0.8); i++) put(-w / 2 + 0.4 + i * 0.8, 0.725, 0.34, 0.2, 0.082, 0x4c4a44, 'grunge');
  if (axis === 'x') L.solid(x - w / 2, x + w / 2, 1.05, z - 0.16, z + 0.16); else L.solid(x - 0.16, x + 0.16, 1.05, z - w / 2, z + w / 2);
}
function bin(L: Level, x: number, z: number, color: number, tall = true) {
  const k = L.kit, h = tall ? 1.02 : 0.86;
  k.rings(x, 0, z, [[0, 0.46, 0.46], [h - 0.12, 0.6, 0.58]], color, 'grunge', 0.2); k.rings(x, h - 0.12, z, [[0, 0.66, 0.64], [0.07, 0.66, 0.64], [0.13, 0.5, 0.5]], dim(color, 0.65), 'grunge', 0.2);
  L.solid(x - 0.31, x + 0.31, h, z - 0.3, z + 0.3);
}

/** Large, plain groups that make the dead ends and district edges look deliberate. */
function groups(L: Level) {
  const k = L.kit;
  // Road closures at the four street ends, off centre so each has a way round.
  barrier(L, -14.6, -36.6, 3.2, 'x'); barrier(L, -10.2, -37.4, 3.2, 'x'); barrier(L, -15.2, 77.2, 3.2, 'x'); barrier(L, -10.8, 76.6, 3.2, 'x');
  barrier(L, 76.8, 47, 3, 'z'); barrier(L, 77.4, 51.4, 3, 'z'); barrier(L, -37, 46.8, 3, 'z'); barrier(L, -36.4, 51.2, 3, 'z');
  // The slot between the northern blocks: closed off, with its bins.
  barrier(L, 32.2, 59.2, 2.8, 'x'); bin(L, 30.55, 61, 0x3e4a45); bin(L, 30.55, 61.8, 0x4a4f50); bin(L, 30.55, 62.7, 0x3e4a45, false);
  bin(L, -22.6, 30.3, 0x3f5553); bin(L, -36.6, 24.48, 0x4a4f50, false); bin(L, -35.8, 24.48, 0x3f5553); bin(L, 26.6, 2.6, 0x3e4a45); bin(L, 25.7, 2.6, 0x4a4f50);
  // Bus shelter on the evacuation side, open to the road.
  const sx = 26, sz = 55.9, W = 3.6, FR = 0x46525a;
  for (const s of [-1, 1]) { k.box(sx + s * (W / 2 - 0.05), 0, sz + 0.55, 0.1, 2.42, 0.1, FR, 'grunge'); k.box(sx + s * (W / 2 - 0.05), 0, sz - 0.55, 0.1, 2.42, 0.1, FR, 'grunge'); k.box(sx + s * (W / 2 - 0.05), 0.5, sz, 0.05, 1.5, 1.0, 0x2c3a42, 'grunge'); L.solid(sx + s * (W / 2 - 0.05) - 0.06, sx + s * (W / 2 - 0.05) + 0.06, 2, sz - 0.6, sz + 0.6); }
  k.box(sx, 2.42, sz, W + 0.4, 0.12, 1.7, FR, 'grunge'); k.box(sx, 2.36, sz - 0.86, W + 0.42, 0.24, 0.06, 0x6f6748, 'grunge');
  k.box(sx, 0.4, sz + 0.55, W - 0.2, 0.08, 0.06, FR); k.box(sx, 0.48, sz + 0.55, W - 0.2, 1.5, 0.04, 0x2c3a42, 'grunge'); k.box(sx + 0.75, 0.75, sz + 0.52, 1.1, 1.05, 0.04, 0x69705f, 'grunge'); k.box(sx + 0.75, 1.42, sz + 0.496, 0.9, 0.2, 0.01, 0x3a4648); k.box(sx + 0.6, 1.02, sz + 0.496, 0.6, 0.2, 0.01, 0x4b5550);
  L.solid(sx - W / 2, sx + W / 2, 2, sz + 0.5, sz + 0.6);
  k.box(sx - 0.3, 0.42, sz + 0.25, 2.4, 0.07, 0.42, 0x5c4a34, 'planks'); for (const s of [-1, 1]) k.box(sx - 0.3 + s * 0.95, 0, sz + 0.25, 0.08, 0.42, 0.34, FR); L.solid(sx - 1.5, sx + 0.9, 0.49, sz + 0.04, sz + 0.5);
  k.soft(sx - 1.1, 0.49, sz + 0.25, 0.5, 0.3, 0.26, P.clay, 'fabric', 0.06);                         // a bag nobody came back for
  // Hydrant and the dumpster's lid and pockets.
  k.rings(-5.3, 0, 1.5, [[0, 0.34, 0.34], [0.06, 0.34, 0.34], [0.07, 0.22, 0.22], [0.58, 0.22, 0.22], [0.6, 0.28, 0.28], [0.68, 0.28, 0.28], [0.8, 0.1, 0.1]], 0x7d6a3a, 'grunge', 0.5); k.box(-5.3, 0.4, 1.5, 0.42, 0.13, 0.13, 0x7d6a3a, 'grunge'); L.solid(-5.47, -5.13, 0.8, 1.33, 1.67);
  k.box(28.6, 1.3, 2.5, 2.44, 0.07, 1.44, 0x22302a, 'grunge'); k.box(28.6, 1.12, 2.5, 2.44, 0.08, 1.44, 0x3a5344, 'grunge'); for (const x of [27.9, 28.6, 29.3]) k.box(x, 0.1, 1.79, 0.09, 1.0, 0.04, 0x263a30); for (const s of [-1, 1]) k.box(28.6 + s * 1.215, 0.72, 2.5, 0.05, 0.16, 0.9, SOOT);
  // Hedges: under the two front windows, along the lot, behind the station and down the park boundary.
  hedge(L, 1.05, 1.8, 9.2, 14.8, 0.78); hedge(L, 1.05, 1.8, 25.2, 30.8, 0.78);
  hedge(L, 30.3, 31.1, -23, -13, 0.95); hedge(L, -2.9, -2.1, -23.5, -15, 0.95); hedge(L, 77.9, 78.9, -6, 17, 1.35); hedge(L, 77.9, 78.9, 23, 40, 1.35);
  hedge(L, -38.8, -37.9, -4, 13, 1.35);
  // Chained gate where the park walk meets the fence.
  for (const s of [-1, 1]) { k.box(78.9, 0, 20 + s * 1.15, 0.24, 2.75, 0.24, STONE_DARK, 'grunge'); k.box(78.93, 0.1, 20 + s * 0.52, 0.1, 2.3, 0.94, 0x3b4246, 'grunge'); for (const o of [-0.3, 0, 0.3]) k.box(78.87, 0.2, 20 + s * 0.52 + o, 0.06, 2.1, 0.06, STEEL); }
  k.box(78.84, 1.15, 20, 0.06, 0.09, 0.8, BRASS);
}

// ---- grass and pond ------------------------------------------------------------

function noise(x: number, z: number) {
  const i = Math.floor(x), j = Math.floor(z), u = x - i, v = z - j, s = u * u * (3 - 2 * u), t = v * v * (3 - 2 * v);
  return (hash(i, j) * (1 - s) + hash(i + 1, j) * s) * (1 - t) + (hash(i, j + 1) * (1 - s) + hash(i + 1, j + 1) * s) * t;
}
const ramp = (a: number, b: number, v: number) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const mix = (a: number[], b: number[], t: number) => a.map((v, i) => v + (b[i] - v) * t);

/**
 * Tints in the grass itself: the return trail, the east drain and the pond's bank. Each patch repeats the lawn's texture
 * at the same scale and fades to the untouched lawn colour inside its border, so no edge can show.
 */
function traces(L: Level) {
  const pos: number[] = [], nor: number[] = [], uv: number[] = [], col: number[] = [], CLEAN = [1, 1, 1];
  const patch = (x0: number, x1: number, z0: number, z1: number, step: number, tint: (x: number, z: number) => number[] | null) => {
    const nx = Math.round((x1 - x0) / step), nz = Math.round((z1 - z0) / step), c: (number[] | null)[] = [];
    const X = (i: number) => x0 + (x1 - x0) * i / nx, Z = (j: number) => z0 + (z1 - z0) * j / nz;
    for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) c.push(i && j && i < nx && j < nz ? tint(X(i), Z(j)) : CLEAN);
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      const id = [[i, j], [i, j + 1], [i + 1, j + 1], [i, j], [i + 1, j + 1], [i + 1, j]], q = id.map(([a, b]) => c[b * (nx + 1) + a]);
      if (q.every(v => !v) || q.every(v => v && Math.abs(v[0] - 1) + Math.abs(v[1] - 1) + Math.abs(v[2] - 1) < 0.02)) continue;     // under water or untouched lawn
      id.forEach(([a, b], n) => { pos.push(X(a), -0.033, Z(b)); nor.push(0, 1, 0); uv.push((X(a) + 40) / 2, (80 - Z(b)) / 2); col.push(...(q[n] ?? CLEAN)); });
    }
  };
  // Return trail: two wandering ruts of crushed, darker grass with long gaps where it has sprung back.
  const CRUSH = [0.5, 0.42, 0.42], EARTH = [1.05, 0.5, 0.6];
  patch(-1, 41, 38, 41, 0.43, (x, z) => {
    const wander = 39.5 + Math.sin(x * 0.21) * 0.24 + Math.sin(x * 0.53 + 1) * 0.1; let t = 0;
    for (const s of [-1, 1]) t = Math.max(t, (1 - ramp(0.16, 0.62 + noise(x * 0.9, s * 5) * 0.2, Math.abs(z - wander - s * 0.62))) * ramp(0.26, 0.5, noise(x * 0.37 + s * 3.7, s * 9 + 2)));
    return mix(CLEAN, mix(CRUSH, EARTH, ramp(0.5, 0.85, noise(x * 0.8, z * 0.8 + 7))), t * ramp(-1, 2.5, x) * (1 - ramp(37.5, 41, x)));
  });
  // East drain: a dark wet seep that pools, narrows and disappears, with silt dropped at its bends.
  const WET = [0.24, 0.27, 0.5], SILT = [1.7, 0.95, 1.5];
  patch(38.2, 41.2, 3.4, 34.4, 0.42, (x, z) => {
    const c = 39.35 + Math.sin(z * 0.42) * 0.3 + Math.sin(z * 0.17 + 2) * 0.22, w = 0.22 + noise(z * 0.35, 4) * 0.62, d = Math.abs(x - c);
    const live = ramp(3.6, 5.5, z) * (1 - ramp(31, 34.2, z)), wet = (1 - ramp(w * 0.45, w + 0.3, d)) * ramp(0.16, 0.36, noise(z * 0.3 + 11, 1)) * live;
    return mix(mix(CLEAN, SILT, (1 - ramp(0.1, 0.5, Math.abs(d - w - 0.2))) * ramp(0.55, 0.8, noise(x * 0.9 + 5, z * 0.45)) * live * 0.45), WET, wet);
  });
  // Pond bank: mud that wanders outwards, and pale silt from high water behind the two bank lights only.
  const BANK = [0.75, 0.46, 0.5], BLUE = [1.05, 0.9, 1.7];
  patch(45.6, 58.4, 23.6, 36.8, 0.4, (x, z) => {
    const d = Math.hypot(Math.max(Math.abs(x - 52) - 4, 0), Math.max(Math.abs(z - 30) - 4, 0)); if (d <= 0 && Math.max(Math.abs(x - 52), Math.abs(z - 30)) < 3.7) return null;
    let silt = 0; for (const lx of [48.9, 55.1]) silt = Math.max(silt, 1 - ramp(0.25, 1.1, Math.hypot((x - lx) / 1.6, (z - 34.9 - noise(x * 1.3, 8) * 0.35) / 0.65)));
    return mix(mix(CLEAN, BANK, 1 - ramp(0.15, 0.75 + noise(x * 0.7, z * 0.7) * 1.1, d)), BLUE, silt * (0.3 + 0.6 * noise(x * 2.1, z * 2.6)));
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  const m = uniqueMat(0x3f5c36, 'grass'); m.vertexColors = true; m.defines = { BANK: 1 };
  const mesh = new THREE.Mesh(g, m); mesh.name = 'grass-traces'; mesh.matrixAutoUpdate = false; mesh.receiveShadow = true;
  L.group.add(mesh);
}

/** Tongues of mud over the waterline, half-sunk stones in loose groups, and reeds at the corners. Nothing here blocks. */
function pondBank(L: Level) {
  const k = L.kit, blades: number[] = [];
  const rim = (t: number): [number, number, number, number] => { const s = ((t % 32) + 32) % 32, e = s % 8 - 4; return s < 8 ? [52 + e, 26, 0, -1] : s < 16 ? [56, 30 + e, 1, 0] : s < 24 ? [52 - e, 34, 0, 1] : [48, 30 - e, -1, 0]; };
  for (let i = 0; i < 30; i++) {
    const [x, z, nx, nz] = rim(i * 1.0667 + hash(i, 1) * 0.5), r = 0.5 + hash(i, 2) * 0.55;
    blot(k, ell(x + nx * 0.1, z + nz * 0.1, nx ? 0.28 + hash(i, 3) * 0.34 : r, nx ? r : 0.28 + hash(i, 3) * 0.34, 0, 9, 0.22), -0.004 + (i % 3) * 0.002, i % 4 ? MUD : dim(MUD, 1.25));
  }
  for (const [x, z, r] of [[48.1, 26.1, 1.25], [55.9, 26.2, 0.95], [55.95, 33.9, 1.15], [48.05, 33.85, 1.0]]) blot(k, ell(x, z, r, r * 0.9, x, 11, 0.16), -0.0055, dim(MUD, 1.1));   // silted corners
  for (let i = 0; i < 44; i++) {
    if (hash(i, 9) < 0.16) continue;
    const [x, z, nx, nz] = rim(i * 0.727 + hash(i, 4) * 0.4), o = (hash(i, 5) - 0.35) * 0.42, w = 0.26 + hash(i, 6) * 0.42, h = 0.09 + hash(i, 7) * 0.16;
    if (z > 33 && Math.abs(Math.abs(x - 52) - 3) < 0.5) continue;                                  // keep the bank lights clear
    k.rings(x + nx * o, -0.06, z + nz * o, [[0, w, w * 0.8], [h * 0.7, w * 0.94, w * 0.74], [h, w * 0.6, w * 0.45]], [0x575d58, 0x4a504d, 0x65665b][i % 3], 'grunge', 0.45, { ry: hash(i, 8) * 3 });
  }
  for (const [cx, cz, s, n] of [[47.3, 34.3, -1, 16], [56.7, 34.2, 1, 16], [47.5, 26.2, -1, 10], [56.4, 27.2, 1, 9]]) for (let i = 0; i < n; i++) {
    const x = cx + (hash(i, cx) - 0.5) * 1.1, z = cz + (hash(cz, i) - 0.5) * 1.1, h = 0.45 + hash(i, i + cx) * 0.65, a = hash(i, 5) * 3, dx = Math.cos(a) * 0.05, dz = Math.sin(a) * 0.05, lx = x + s * h * 0.25, lz = z + h * 0.12;
    blades.push(x - dx, -0.04, z - dz, x + dx, -0.04, z + dz, lx, h, lz, x + dx, -0.04, z + dz, x - dx, -0.04, z - dz, lx, h, lz);
  }
  k.add(flatGeo(blades), 0, 0, 0, 0x5c6a3e);
}

/** Called once at the end of Level.buildOutside. */
export function dressStreets(L: Level) {
  const k = L.kit;
  laundry(L); dispensary(L); arcade(L); motorPool(L); transit(L); delivery(L); depot(L); baseCourses(L);
  condoBase(L); station(L); kerbs(L); groups(L); parkTurn(k); departure(k); traces(L); pondBank(L);
  // Why the two crossways cars are where they are.
  skid(k, [[-14.6, 47.5], [-14.4, 50], [-13.7, 52.6], [-12.5, 55], [-11.4, 57]], 0.72);
  skid(k, [[2.2, -8.4], [4.4, -8.7], [6.6, -9.5], [8.9, -10.8]], 0.72);
}
