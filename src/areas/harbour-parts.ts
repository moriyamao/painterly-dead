import * as THREE from 'three';
import type { Level } from '../level';
import { boxGeo, uniqueMat } from '../materials';
import { Kit, type Finish } from '../interiors/kit';
import { planeGeo } from '../interiors/common';

/** Pieces of the harbour that are used more than once. Everything draws through the Kit, so a finish is one draw call. */
export type Face = '+x' | '-x' | '+z' | '-z';
export const YAW: Record<Face, number> = { '+z': 0, '-z': Math.PI, '+x': Math.PI / 2, '-x': -Math.PI / 2 };
export const STEEL = 0x596064, IRON = 0x2f3437, SOOT = 0x1d2023, CONCRETE = 0x77766c, YELLOW = 0x9a7c2e, RUBBER = 0x17181a, ROPE = 0x8f7f58, WOOD = 0x6b5436, RUST = 0x6e4028;
export const dim = (c: number, k: number) => new THREE.Color(c).multiplyScalar(k).getHex();

/** Something standing about (x, z), drawn with its own right (u) and depth (v), turned by `ry`. */
export function local(k: Kit, x: number, z: number, ry: number) {
  const c = Math.cos(ry), s = Math.sin(ry), at = (u: number, v: number) => [x + u * c + v * s, z - u * s + v * c] as const;
  return {
    at,
    box(u: number, y: number, v: number, w: number, h: number, d: number, color: number, finish: Finish = 'flat', rx = 0, rz = 0) {
      const [px, pz] = at(u, v); k.add(boxGeo(w, h, d), px, y + h / 2, pz, color, finish, { ry, rx, rz });
    },
    geo(g: THREE.BufferGeometry, u: number, y: number, v: number, color: number, finish: Finish = 'flat') { const [px, pz] = at(u, v); k.add(g, px, y, pz, color, finish, { ry }); },
  };
}

/** Lit parts: one draw call per set. Boxes are centre x, base y, centre z, width, height, depth. */
export function glow(parent: THREE.Object3D, m: THREE.Material, boxes: number[][]) {
  const mesh = new THREE.InstancedMesh(boxGeo(1, 1, 1), m, boxes.length), t = new THREE.Matrix4();
  boxes.forEach(([x, y, z, w, h, d], i) => mesh.setMatrixAt(i, t.makeScale(w, h, d).setPosition(x, y + h / 2, z)));
  mesh.matrixAutoUpdate = false; parent.add(mesh);
  return mesh;
}
/** Draw into a group of its own, for things that move or are switched on later. */
export function inGroup(L: Level, x: number, z: number, draw: (k: Kit, g: THREE.Group) => void, casts = true) {
  const world = L.group, g = L.group = new THREE.Group(), k = new Kit(L, casts);
  draw(k, g); k.finish();
  L.group = world; g.position.set(x, 0, z); world.add(g);
  return g;
}

/** Upright corrugated sheet, y 0 to h, facing +z, standing `depth` proud at the ridges. */
export function sheetGeo(w: number, h: number, pitch = 0.4, depth = 0.05) {
  const n = Math.max(2, Math.round(w / pitch)), p: number[] = [], uv: number[] = [];
  const quad = (a: number, za: number, b: number, zb: number) => { p.push(a, 0, za, b, 0, zb, b, h, zb, a, 0, za, b, h, zb, a, h, za); uv.push(a / 2, 0, b / 2, 0, b / 2, h / 2, a / 2, 0, b / 2, h / 2, a / 2, h / 2); };
  for (let i = 0; i < n; i++) { const s = w / n, a = -w / 2 + s * i; quad(a, 0, a + s * 0.36, 0); quad(a + s * 0.36, 0, a + s * 0.5, depth); quad(a + s * 0.5, depth, a + s * 0.86, depth); quad(a + s * 0.86, depth, a + s, 0); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals();
  return g;
}

const SEG = [0x77, 0x24, 0x5d, 0x6d, 0x2e, 0x6b, 0x7b, 0x25, 0x7f, 0x6f];
/** Stencilled number built from bars, centred on (x, y, z). */
export function digits(k: Kit, face: Face, x: number, y: number, z: number, h: number, text: string, color: number) {
  const w = h * 0.55, t = h * 0.17, c = Math.cos(YAW[face]), s = Math.sin(YAW[face]);
  [...text].forEach((ch, i) => {
    const on = SEG[+ch], m = (i - (text.length - 1) / 2) * h * 0.8;
    const bar = (a: number, b: number, d: number, e: number) => { const u = m + (a + b) / 2; k.add(planeGeo(b - a, e - d), x + u * c, y + (d + e) / 2 - h / 2, z - u * s, color, 'grunge', { ry: YAW[face] }); };
    const l = -w / 2, r = w / 2, q = h / 2, g = h * 0.03;
    if (on & 1) bar(l, r, h - t, h); if (on & 8) bar(l, r, q - t / 2, q + t / 2); if (on & 64) bar(l, r, 0, t);
    if (on & 2) bar(l, l + t, q + t / 2 + g, h - t - g); if (on & 4) bar(r - t, r, q + t / 2 + g, h - t - g);
    if (on & 16) bar(l, l + t, t + g, q - t / 2 - g); if (on & 32) bar(r - t, r, t + g, q - t / 2 - g);
  });
}
/** Flat paint, water or oil on the ground. */
export function patch(k: Kit, x0: number, x1: number, z0: number, z1: number, color: number, y = 0.004, finish: Finish = 'grunge') {
  k.add(planeGeo(x1 - x0, z1 - z0), (x0 + x1) / 2, y, (z0 + z1) / 2, color, finish, { rx: -Math.PI / 2 });
}
export function puddle(k: Kit, x: number, z: number, rx: number, rz: number, color = 0x1c252b, y = 0.007) {
  const g = new THREE.CircleGeometry(1, 13), p = g.attributes.position;
  for (let i = 1; i < p.count; i++) { const a = (i - 1) % 13 / 13 * Math.PI * 2, r = 0.86 + 0.16 * Math.sin(a * 3 + x) * Math.cos(a * 2 - z); p.setXY(i, Math.cos(a) * rx * r, Math.sin(a) * rz * r); }
  k.add(g, x, y, z, color, 'flat', { rx: -Math.PI / 2 });
}

// ---- containers ------------------------------------------------------------

export const BOX_L = 6, BOX_W = 2.4, BOX_H = 2.6;
export interface Can {
  /** Middle of the box, the way it lies, and one colour per level. */
  x: number; z: number; along: 'x' | 'z'; colors: number[]; no: string;
  /** The end with the doors. */
  door: Face;
  /** Ends that stand open: the box can be walked into, and its leaves are folded back to the side given for each hinge. */
  open?: Face[];
}
const half = (c: Can) => c.along === 'z' ? [BOX_W / 2, BOX_L / 2] : [BOX_L / 2, BOX_W / 2];
const touches = (a: Can, b: Can, f: Face, level: number) => {
  if (a === b || b.colors.length <= level) return false;
  const [ax, az] = half(a), [bx, bz] = half(b), s = f[0] === '+' ? 1 : -1;
  return f[1] === 'x' ? Math.abs((b.x - a.x) * s - ax - bx) < 0.12 && Math.abs(b.z - a.z) < 0.1 && az === bz : Math.abs((b.z - a.z) * s - az - bz) < 0.12 && Math.abs(b.x - a.x) < 0.1 && ax === bx;
};
/** All the containers of a yard at once, so faces pressed against a neighbour are left out. */
export function containers(L: Level, cans: Can[]) {
  for (const c of cans) {
    c.colors.forEach((color, level) => box(L.kit, c.x, level * BOX_H, c.z, c.along, color, (f) => !cans.some((o) => touches(c, o, f, level)), c.door, level ? String(+c.no + 1307) : c.no, level ? [] : c.open, level === c.colors.length - 1));
    const [hx, hz] = half(c), top = BOX_H * c.colors.length;
    if (!c.open?.length) { L.solid(c.x - hx, c.x + hx, top, c.z - hz, c.z + hz); continue; }
    const T = 0.13;                                                    // walls, and a closed end if there is one
    if (c.along === 'z') { for (const s of [-1, 1]) L.solid(c.x + s * (hx - T / 2) - T / 2, c.x + s * (hx - T / 2) + T / 2, top, c.z - hz, c.z + hz); for (const [f, s] of [['-z', -1], ['+z', 1]] as [Face, number][]) if (!c.open.includes(f)) L.solid(c.x - hx, c.x + hx, top, c.z + s * (hz - T / 2) - T / 2, c.z + s * (hz - T / 2) + T / 2); }
    else { for (const s of [-1, 1]) L.solid(c.x - hx, c.x + hx, top, c.z + s * (hz - T / 2) - T / 2, c.z + s * (hz - T / 2) + T / 2); for (const [f, s] of [['-x', -1], ['+x', 1]] as [Face, number][]) if (!c.open.includes(f)) L.solid(c.x + s * (hx - T / 2) - T / 2, c.x + s * (hx - T / 2) + T / 2, top, c.z - hz, c.z + hz); }
  }
}
/** One container, base at y. Its own depth runs along its length and its doors look out of +v. */
export function box(k: Kit, x: number, y: number, z: number, along: 'x' | 'z', color: number, shown: (f: Face) => boolean, door: Face, no: string, open: Face[] = [], roof = true) {
  const W = BOX_W / 2, D = BOX_L / 2, H = BOX_H, dark = dim(color, 0.62), faces: Face[] = along === 'z' ? ['+x', '-x', '+z', '-z'] : ['+z', '-z', '+x', '-x'];
  const o = local(k, x, z, along === 'z' ? 0 : Math.PI / 2);
  for (const a of [-1, 1]) for (const b of [-1, 1]) o.box(a * (W - 0.08), y, b * (D - 0.08), 0.16, H, 0.16, dark, 'grunge');
  for (const a of [-1, 1]) for (const h of [0, H - 0.14]) o.box(a * (W - 0.05), y + h, 0, 0.1, 0.14, BOX_L - 0.32, dark, 'grunge');
  for (const b of [-1, 1]) for (const h of [0, H - 0.14]) { const e = faces[2 + (b < 0 ? 1 : 0)]; o.box(0, y + (h || (open.includes(e) ? -0.11 : 0)), b * (D - 0.05), BOX_W - 0.32, 0.14, 0.1, dark, 'grunge'); }
  if (roof) k.add(planeGeo(along === 'z' ? BOX_W - 0.1 : BOX_L - 0.1, along === 'z' ? BOX_L - 0.1 : BOX_W - 0.1), x, y + H - 0.03, z, dim(color, 0.8), 'grunge', { rx: -Math.PI / 2 });
  for (const f of faces) {
    const side = f[1] !== along, reach = (side ? W : D) - 0.07, s = f[0] === '+' ? 1 : -1, w = side ? BOX_L - 0.3 : BOX_W - 0.3, isOpen = open.includes(f);
    const put = (g: THREE.BufferGeometry, out: number, h: number, c: number, turn = 0) => k.add(g, x + (f[1] === 'x' ? s * (reach + out) : 0), y + h, z + (f[1] === 'z' ? s * (reach + out) : 0), c, 'grunge', { ry: YAW[f] + turn });
    if (open.length && !isOpen) put(sheetGeo(w, H - 0.2, 0.4, 0.04), -0.05, 0.1, dim(color, 0.55), Math.PI);          // the inside of a box that can be entered
    if (isOpen || !shown(f)) continue;
    if (f !== door) { put(sheetGeo(w, H - 0.26), 0, 0.13, color); if (side) digits(k, f, x + (f[1] === 'x' ? s * (reach + 0.058) : along === 'x' ? 1.9 * s : 0), y + 2.1, z + (f[1] === 'z' ? s * (reach + 0.058) : along === 'z' ? -1.9 * s : 0), 0.34, no, 0xa9a48c); continue; }
    leaves(k, x, y, z, f, D - 0.05, dark, color); digits(k, f, x + (f[1] === 'x' ? s * (D + 0.004) : -0.55), y + 2.05, z + (f[1] === 'z' ? s * (D + 0.004) : -0.55), 0.2, no, 0xa9a48c);
  }
  if (open.length) {
    const w = along === 'z' ? BOX_W - 0.2 : BOX_L, d = along === 'z' ? BOX_L : BOX_W - 0.2;
    k.box(x, y + 0.002, z, w, 0.02, d, 0x4b3c2a, 'planks'); k.add(planeGeo(w, d), x, y + H - 0.06, z, dim(color, 0.4), 'grunge', { rx: Math.PI / 2 });
  }
}
/** A pair of shut doors on one end: two leaves, four locking bars and their handles. */
function leaves(k: Kit, x: number, y: number, z: number, f: Face, reach: number, dark: number, color: number) {
  const [cx, cz] = [x + (f[1] === 'x' ? (f[0] === '+' ? reach : -reach) : 0), z + (f[1] === 'z' ? (f[0] === '+' ? reach : -reach) : 0)], o = local(k, cx, cz, YAW[f]);
  for (const s of [-1, 1]) leaf(o, s * 0.525, y, 0, dark, color);
}
/** One leaf with its bars, 1.03 wide, face out along +v. */
export function leaf(o: ReturnType<typeof local>, u: number, y: number, v: number, dark: number, color: number) {
  o.box(u, y + 0.14, v - 0.03, 1.02, BOX_H - 0.28, 0.06, color, 'grunge');
  for (const b of [-0.26, 0.26]) { o.box(u + b, y + 0.1, v + 0.045, 0.045, BOX_H - 0.2, 0.045, STEEL); o.box(u + b + 0.11, y + 1.02, v + 0.06, 0.26, 0.045, 0.03, STEEL); for (const h of [0.4, 1.35, 2.1]) o.box(u + b, y + h, v + 0.015, 0.13, 0.07, 0.03, dark); }
}

// ---- yard goods --------------------------------------------------------------

/** Pallet with its load. Sits square to the lanes; its hit box is the pallet. */
export function pallet(L: Level, x: number, z: number, load: 'sacks' | 'crate' | 'drums' | 'empty' | 'fish', tall = 1, along: 'x' | 'z' = 'x') {
  const k = L.kit, o = local(k, x, z, along === 'x' ? 0 : Math.PI / 2), W = 1.2, D = 1;
  const deck = (y: number) => { for (const v of [-0.42, 0, 0.42]) o.box(0, y, v, W, 0.09, 0.12, dim(WOOD, 0.7), 'planks'); o.box(0, y + 0.09, 0, W, 0.04, D, WOOD, 'planks'); };
  let top = 0.13;
  if (load === 'empty') { for (let i = 0; i < 3 + tall * 2; i++) deck(i * 0.14); top = (3 + tall * 2) * 0.14; } else deck(0);
  if (load === 'sacks') { for (let i = 0; i < 2 + tall; i++) { for (const a of [-0.3, 0.3]) for (const b of [-0.25, 0.25]) { const [px, pz] = o.at(a, b); k.soft(px, 0.13 + i * 0.2, pz, along === 'x' ? 0.58 : 0.48, 0.2, along === 'x' ? 0.48 : 0.58, dim(0x8c7d5c, 0.84 + ((i * 3 + a * 10 + b * 7) % 3) * 0.08), 'boucle', 0.07); } } top += (2 + tall) * 0.2; }
  if (load === 'crate') { const h = 0.75 * tall; o.box(0, 0.13, 0, 1.08, h, 0.9, 0x6d5738, 'planks'); for (const s of [-1, 1]) { for (const a of [-0.5, 0.5]) o.box(a, 0.13, s * 0.455, 0.1, h, 0.04, 0x4c3a25, 'planks'); for (const y of [0.13, 0.13 + h - 0.1]) o.box(0, y, s * 0.455, 1.08, 0.1, 0.035, 0x4c3a25, 'planks'); } top += h; }
  if (load === 'drums') { for (const a of [-0.29, 0.29]) for (const b of [-0.24, 0.24]) { const [px, pz] = o.at(a, b); drumAt(k, px, 0.13, pz, [0x31566a, 0x7a3a26, 0x31566a, 0x55603e][Math.round(a * 4 + b * 9 + 4) % 4] ?? 0x31566a, 0.235); } top += 0.86; }
  if (load === 'fish') { for (let i = 0; i < 2 + tall; i++) for (const a of [-0.3, 0.3]) for (const b of [-0.25, 0.25]) { const [px, pz] = o.at(a, b), c = [0x4d6a78, 0x9a8f74, 0x7c4a34][(i + (a > 0 ? 1 : 0) + (b > 0 ? 2 : 0)) % 3], sw = along === 'x' ? 0.56 : 0.46, sd = along === 'x' ? 0.46 : 0.56; k.box(px, 0.13 + i * 0.24, pz, sw - 0.04, 0.2, sd - 0.04, c, 'grunge'); k.box(px, 0.31 + i * 0.24, pz, sw, 0.05, sd, dim(c, 0.75), 'grunge'); } top += (2 + tall) * 0.24; }
  const [hx, hz] = along === 'x' ? [W / 2, D / 2] : [D / 2, W / 2];
  L.solid(x - hx, x + hx, top, z - hz, z + hz);
}
function drumAt(k: Kit, x: number, y: number, z: number, color: number, r: number) {
  k.add(new THREE.CylinderGeometry(r, r, 0.84, 12), x, y + 0.42, z, color, 'grunge');
  for (const h of [0.02, 0.28, 0.56, 0.82]) k.add(new THREE.CylinderGeometry(r + 0.014, r + 0.014, 0.03, 12), x, y + h, z, dim(color, 0.7), 'grunge');
}
export function drum(L: Level, x: number, z: number, color: number) { drumAt(L.kit, x, 0, z, color, 0.29); L.solid(x - 0.29, x + 0.29, 0.86, z - 0.29, z + 0.29); }
/** Wooden cable reel standing on its rims, axle along `axis`. */
export function reel(L: Level, x: number, z: number, axis: 'x' | 'z', cable = SOOT) {
  const k = L.kit, R = 0.72, W = 0.86, turn = (g: THREE.BufferGeometry) => axis === 'x' ? g.rotateZ(Math.PI / 2) : g.rotateX(Math.PI / 2);
  for (const s of [-1, 1]) {
    const px = x + (axis === 'x' ? s * (W / 2 - 0.04) : 0), pz = z + (axis === 'z' ? s * (W / 2 - 0.04) : 0);
    k.add(turn(new THREE.CylinderGeometry(R, R, 0.08, 16)), px, R, pz, 0x6f5739, 'planks'); k.add(turn(new THREE.CylinderGeometry(0.16, 0.16, 0.1, 8)), px, R, pz, IRON);
  }
  k.add(turn(new THREE.CylinderGeometry(0.5, 0.5, W - 0.14, 14)), x, R, z, cable, 'grunge');
  for (const a of [-0.24, 0, 0.24]) k.add(turn(new THREE.CylinderGeometry(0.515, 0.515, 0.05, 14)), x + (axis === 'x' ? a : 0), R, z + (axis === 'z' ? a : 0), dim(cable, 1.9), 'grunge');
  const [hx, hz] = axis === 'x' ? [W / 2, R - 0.08] : [R - 0.08, W / 2];
  L.solid(x - hx, x + hx, R * 2, z - hz, z + hz);
}
/** Concrete road barrier, 0.86 high, running along `axis`. */
export function blockade(L: Level, axis: 'x' | 'z', at: number, from: number, to: number) {
  const k = L.kit, n = Math.max(1, Math.round((to - from) / 2)), len = (to - from) / n;
  for (let i = 0; i < n; i++) {
    const c = from + len * (i + 0.5), o = local(k, axis === 'x' ? c : at, axis === 'x' ? at : c, axis === 'x' ? 0 : Math.PI / 2), tone = dim(CONCRETE, 0.92 + (i * 7 % 3) * 0.06);
    const s = (w: number, y: number, h: number) => o.box(0, y, 0, len - 0.05, h, w, tone, 'grunge');
    s(0.56, 0, 0.18); s(0.4, 0.18, 0.2); s(0.24, 0.38, 0.48);
    for (const v of [-0.125, 0.125]) o.box(0, 0.62, v, len * 0.5, 0.12, 0.006, i % 2 ? 0x7d4a2c : 0x8d8a78, 'grunge');
  }
  if (axis === 'x') L.solid(from, to, 0.86, at - 0.28, at + 0.28); else L.solid(at - 0.28, at + 0.28, 0.86, from, to);
}
/** Light mast: a steel post on a concrete foot, and a floodlight on an arm. Returns where the lamp hangs. */
export function mast(L: Level, x: number, z: number, ax: number, az: number, lit: number[][]): [number, number, number] {
  const k = L.kit, H = 5.2, lx = x + ax, lz = z + az;
  k.box(x, 0, z, 0.36, 0.3, 0.36, CONCRETE, 'grunge'); k.box(x, 0.3, z, 0.15, H - 0.3, 0.15, STEEL, 'grunge'); k.box(x, 0.9, z, 0.19, 0.42, 0.19, YELLOW, 'grunge');
  k.box(x + ax / 2, H - 0.12, z + az / 2, Math.abs(ax) + 0.12, 0.1, Math.abs(az) + 0.12, STEEL, 'grunge');
  for (const s of [-0.24, 0.24]) { const dx = az ? s : 0, dz = ax ? s : 0; k.box(lx + dx, H - 0.34, lz + dz, 0.4, 0.2, 0.4, IRON, 'grunge'); lit.push([lx + dx, H - 0.37, lz + dz, 0.32, 0.03, 0.32]); }
  L.solid(x - 0.18, x + 0.18, 5, z - 0.18, z + 0.18);
  return [lx, H - 0.6, lz];
}
export const lamp = (color: number, light: number, power: number, fog = true) => { const m = uniqueMat(color, 'none', light, power); m.fog = fog; return m; };

/** Quay-side bollard with a turn of rope, and a line down to the water on the side given. */
export function bollard(L: Level, x: number, z: number, dx: number, dz: number, rope = true) {
  const k = L.kit;
  k.add(new THREE.CylinderGeometry(0.2, 0.25, 0.5, 10), x, 0.25, z, IRON, 'grunge'); k.add(new THREE.CylinderGeometry(0.31, 0.25, 0.16, 10), x, 0.58, z, dim(IRON, 1.3), 'grunge');
  L.solid(x - 0.27, x + 0.27, 0.66, z - 0.27, z + 0.27);
  if (!rope) return;
  for (const y of [0.32, 0.4]) k.add(new THREE.TorusGeometry(0.25, 0.045, 5, 12).rotateX(Math.PI / 2), x, y, z, ROPE, 'boucle');
  // over the kerb, then down
  const a = 0.9, len = Math.hypot(a, 0.1), ry = Math.atan2(dx, dz);
  k.box(x + dx * (0.2 + a / 2), 0.36, z + dz * (0.2 + a / 2), 0.07, 0.07, len, ROPE, 'boucle', { ry, rx: -0.03 }); k.box(x + dx * (0.22 + a), -1.1, z + dz * (0.22 + a), 0.07, 1.52, 0.07, ROPE, 'boucle');
}
/** Flat coil of mooring rope. Low enough to step over. */
export function coil(k: Kit, x: number, z: number, r = 0.42) { for (let i = 0; i < 3; i++) k.add(new THREE.TorusGeometry(r - i * 0.11, 0.055, 5, 14).rotateX(Math.PI / 2), x, 0.055, z, dim(ROPE, 1 - i * 0.12), 'boucle'); k.add(new THREE.TorusGeometry(r - 0.05, 0.055, 5, 14).rotateX(Math.PI / 2), x, 0.15, z, ROPE, 'boucle'); }
export function tyre(k: Kit, x: number, y: number, z: number, axis: 'x' | 'z') { k.add(new THREE.TorusGeometry(0.34, 0.13, 6, 12).rotateY(axis === 'x' ? Math.PI / 2 : 0), x, y, z, RUBBER, 'grunge'); }

/** Open water: long swell, short chop, and a moon path towards the north-west. */
export function seaMaterial() {
  const m = uniqueMat(0x1c3448, 'none', 0x0d1d2b, 0.6), base = m.onBeforeCompile.bind(m);
  m.onBeforeCompile = (s, r) => {
    base(s, r);
    s.fragmentShader = s.fragmentShader.replace('#include <fog_fragment>', `
      {
        vec2 p = vWorld.xz, e = p - cameraPosition.xz;
        float far = length(e), t = uTime;
        float swell = sin(p.y*.55 + t*.7 + sin(p.x*.21 + t*.3)*1.6);
        float chop = sin(p.y*2.3 - t*1.5 + sin(p.x*1.1 + t)*1.4) + sin(p.x*1.7 + p.y*1.2 + t*1.1);
        float crest = smoothstep(1.35, 2.7, chop + swell) * (1. - smoothstep(20., 70., far)*.7);
        gl_FragColor.rgb *= .8 + .2*swell;
        gl_FragColor.rgb += vec3(.022,.045,.064)*crest;
        float path = smoothstep(.93, 1., dot(e/max(far,.1), normalize(vec2(-.35,-1.))));
        gl_FragColor.rgb += vec3(.13,.17,.23)*path*smoothstep(.9, 2.4, chop)*smoothstep(4., 18., far);
      }
      #include <fog_fragment>`);
  };
  m.customProgramCacheKey = () => 'harbour-sea';
  return m;
}
