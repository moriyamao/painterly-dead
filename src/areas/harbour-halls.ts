import * as THREE from 'three';
import type { Level } from '../level';
import { mat } from '../materials';
import { HALLS } from '../floors';
import { Kit, type Finish } from '../interiors/kit';
import { band, damp, stain } from '../interiors/common';
import { Wall, clock, sign } from './depot-parts';
import { truck } from './harbour-dock';
import { coil, digits, dim, drum, IRON, pallet, patch, puddle, reel, RUST, SOOT, STEEL, WOOD, YELLOW } from './harbour-parts';
import { nets } from './harbour-quay';
import { forklift } from './harbour-yard';

const H = HALLS.high, OPEN = 2.7, ICE = 0x9fb0b6, BLUE = 0x3d6072, PAPER = 0xb8b096, INK = 0x25282a, TRIM = 0x33393b, WHITE = 0xb4b0a0;
type Gap = [centre: number, width: number];
/** A room: its inner faces, and the ways through each of its walls. */
interface Room { x0: number; x1: number; z0: number; z1: number; n?: Gap[]; s?: Gap[]; w?: Gap[]; e?: Gap[] }
const TERMINAL: Room = { x0: 2.1, x1: 31.9, z0: 36.1, z1: 59.9, n: [[16, 4]], s: [[10, 4], [25, 4]], e: [[50, 4]] };
const WAITING: Room = { x0: 2.1, x1: 31.9, z0: 60.1, z1: 78.9, n: [[10, 4], [25, 4]], e: [[70, 3]] };
const MARKET: Room = { x0: 32.1, x1: 59.7, z0: 36.1, z1: 59.9, n: [[54, 4]], s: [[39, 4], [54, 4]], w: [[50, 4]] };
const COLD: Room = { x0: 32.1, x1: 59.7, z0: 60.1, z1: 78.9, n: [[39, 4], [54, 4]], w: [[70, 3]] };

/**
 * South of the yard and the dock, under one flat roof: ferry terminal x 2..32 and fish market x 32..59.8, both z 36..60,
 * the waiting room and the ice room behind them, z 60..79. Every way through is a wide opening with its shutter rolled up, so nothing here can be closed.
 */
export function buildHalls(L: Level) {
  const world = L.kit;
  shell(L);
  L.kit = new Kit(L); terminal(L); waiting(L); L.kit.finish();
  L.kit = new Kit(L); market(L); cold(L); L.kit.finish();
  L.kit = world;
}

/** Outer and inner walls, one line each, and the roof. */
function shell(L: Level) {
  const m = mat(0x4f5451, 'grunge'), T = 0.1;
  const wall = (axis: 'x' | 'z', c: number, from: number, to: number, gaps: Gap[]) => {
    const seg = (a: number, b: number, y0: number) => { if (b - a > 0.01) { if (axis === 'x') L.box(a, b, y0, H, c - T, c + T, m); else L.box(c - T, c + T, y0, H, a, b, m); } };
    let cur = from; for (const [g, w] of gaps) { seg(cur, g - w / 2, 0); seg(g - w / 2, g + w / 2, OPEN); cur = g + w / 2; } seg(cur, to, 0);
  };
  wall('x', 36, 1.9, 59.9, [[16, 4], [54, 4]]); wall('x', 60, 2.1, 59.7, [[10, 4], [25, 4], [39, 4], [54, 4]]); wall('x', 79, 1.9, 59.9, []);
  wall('z', 2, 36.1, 78.9, []); wall('z', 59.8, 36.1, 78.9, []); wall('z', 32, 36.1, 59.9, [[50, 4]]); wall('z', 32, 60.1, 78.9, [[70, 3]]);
  L.box(1.8, 60, H, H + 0.3, 35.8, 79.2, mat(0x33383a, 'grunge'), false);
  for (const [x0, x1, z0, z1, c, f] of [[1.9, 32, 36, 60, 0x5d6660, 'tiles'], [32, 59.9, 36, 60, 0x656a66, 'tiles'], [1.9, 32, 60, 79.1, 0x4c4a3e, 'tiles'], [32, 59.9, 60, 79.1, 0x4e5558, 'grunge']] as const) L.box(x0, x1, -0.6, 0, z0, z1, mat(c, f), false);
}

/** Wall finish in two courses, a skirting, pilasters under the roof beams, and frames with rolled shutters over the openings. */
function dress(L: Level, r: Room, low: number, lowF: Finish, dado: number, high: number, trim: number, beams: [z: number, west: 0 | 1, east: 0 | 1][]) {
  const k = L.kit, W: ['x' | 'z', number, 1 | -1, number, number, Gap[]][] = [['x', r.z0, 1, r.x0, r.x1, r.n ?? []], ['x', r.z1, -1, r.x0, r.x1, r.s ?? []], ['z', r.x0, 1, r.z0, r.z1, r.w ?? []], ['z', r.x1, -1, r.z0, r.z1, r.e ?? []]];
  for (const [axis, inner, into, a, b, gaps] of W) {
    const g = gaps.map(([c, w]) => [c - w / 2 - 0.12, c + w / 2 + 0.12] as [number, number]), box = (u: number, y: number, v: number, w: number, h: number, d: number, c: number, f: Finish = 'flat') => axis === 'x' ? k.box(u, y, inner + into * v, w, h, d, c, f) : k.box(inner + into * v, y, u, d, h, w, c, f);
    band(k, axis, inner, into, a, b, g, 0, 0.14, 0.035, trim); band(k, axis, inner, into, a, b, g, 0.14, dado, 0.022, low, lowF); band(k, axis, inner, into, a, b, g, dado, dado + 0.07, 0.034, trim); band(k, axis, inner, into, a, b, g, dado + 0.07, OPEN + 0.12, 0.014, high); band(k, axis, inner, into, a, b, [], OPEN + 0.12, H, 0.014, high);
    for (const [c, w] of gaps) {
      for (const s of [-1, 1]) { box(c + s * (w / 2 + 0.05), 0, 0.02, 0.14, OPEN + 0.1, 0.06, STEEL, 'grunge'); for (let i = 0; i < 4; i++) box(c + s * (w / 2 + 0.05), 0.1 + i * 0.28, 0.052, 0.142, 0.14, 0.006, YELLOW, 'grunge'); }
      // The shutter, rolled up in its box over the way through, with a hand's breadth of it hanging out.
      box(c, OPEN + 0.04, 0.2, w + 0.3, 0.42, 0.4, dim(STEEL, 0.7), 'grunge'); for (const y of [OPEN + 0.12, OPEN + 0.32]) box(c, y, 0.405, w + 0.24, 0.03, 0.012, IRON); box(c, OPEN - 0.1, 0.12, w, 0.16, 0.03, STEEL, 'grunge');
      // A battery lamp beside each way through, weak and green: it shows where the door is and lights nothing.
      const u = c + w / 2 + 0.5, a = [u - 0.17, u + 0.17], b = [inner + into * 0.03, inner + into * 0.1].sort((p, q) => p - q); box(u, 2.3, 0.05, 0.44, 0.24, 0.07, SOOT);
      if (axis === 'x') L.box(a[0], a[1], 2.35, 2.49, b[0], b[1], mat(0x1f4a38, 'none', 0x3f9a70, 0.7), false); else L.box(b[0], b[1], 2.35, 2.49, a[0], a[1], mat(0x1f4a38, 'none', 0x3f9a70, 0.7), false);
    }
  }
  // A beam rests on a post in the wall, or on a bracket where something stands or a window is.
  for (const [z, west, east] of beams) { k.box((r.x0 + r.x1) / 2, H - 0.34, z, r.x1 - r.x0, 0.3, 0.16, dim(STEEL, 0.75), 'grunge'); for (const [x, post] of [[r.x0 + 0.11, west], [r.x1 - 0.11, east]]) k.box(x, post ? 0 : H - 0.66, z, 0.2, post ? H - 0.34 : 0.32, 0.26, dim(STEEL, 0.8), 'grunge'); }
  for (let x = r.x0 + 3; x < r.x1 - 1; x += 6) k.box(x, H - 0.12, (r.z0 + r.z1) / 2, 0.1, 0.1, r.z1 - r.z0, dim(STEEL, 0.6));
}

/** Glass onto the night, barred, with a solid sill. u runs along the wall. */
function pane(w: Wall, u: number, wide: number, trim = IRON) {
  const [a, b] = w.at(u - wide / 2, 0), [c, d] = w.at(u + wide / 2, 0.02), L = w.lv;
  L.box(Math.min(a, c), Math.max(a, c), 1.24, 2.66, Math.min(b, d), Math.max(b, d), mat(0x34445c, 'none', 0x4a6690, 0.38), false);
  w.put(u, 1.12, 0, wide + 0.24, 0.1, 0.17, trim, 'grunge'); w.put(u, 2.66, 0, wide + 0.2, 0.08, 0.08, trim, 'grunge'); for (const s of [-1, 1]) w.put(u + s * (wide / 2 + 0.04), 1.2, 0, 0.1, 1.5, 0.08, trim, 'grunge');
  const n = Math.round(wide / 0.8); for (let i = 1; i < n; i++) w.put(u - wide / 2 + (wide * i) / n, 1.22, 0.02, 0.045, 1.46, 0.035, trim); w.put(u, 1.98, 0.02, wide, 0.045, 0.035, trim);
}

/** Dead tubes in a pair, hung from the roof. */
function tubes(k: Kit, x: number, z: number, along: 'x' | 'z', hang = 0) {
  const b = (o: number, y: number, w: number, h: number, d: number, c: number) => along === 'x' ? k.box(x, y, z + o, w, h, d, c, 'flat', { rz: hang }) : k.box(x + o, y, z, d, h, w, c, 'flat', { rx: hang });
  b(0, H - 0.52, 1.9, 0.07, 0.28, 0x7c8078); for (const o of [-0.07, 0.07]) b(o, H - 0.57, 1.75, 0.045, 0.045, 0x9ba29a); for (const o of [-0.7, 0.7]) k.box(x + (along === 'x' ? o : 0), H - 0.46, z + (along === 'x' ? 0 : o), 0.02, 0.36, 0.02, IRON);
}

function column(L: Level, x: number, z: number, c = 0x5f6a68) {
  const k = L.kit; k.box(x, 0, z, 0.52, 0.12, 0.52, SOOT, 'grunge'); k.box(x, 0.12, z, 0.34, H - 0.4, 0.34, c, 'grunge'); k.box(x, H - 0.46, z, 0.56, 0.14, 0.56, STEEL, 'grunge'); for (let i = 0; i < 4; i++) k.box(x, 0.16 + i * 0.28, z, 0.35, 0.14, 0.35, i % 2 ? SOOT : YELLOW, 'grunge');
  L.solid(x - 0.2, x + 0.2, H, z - 0.2, z + 0.2); L.shade.under(x, z, 0.6, 0.6, 0.4, 0.4);
}

/** Row of moulded seats on one beam, looking along the wall's own direction. */
function seats(w: Wall, u: number, v: number, n: number, c: number, gone = -1) {
  const len = n * 0.62; w.box(u, 0.34, v, len, 0.07, 0.09, IRON); for (const s of [-1, 1]) { w.box(u + s * (len / 2 - 0.4), 0, v, 0.07, 0.36, 0.07, IRON); w.box(u + s * (len / 2 - 0.4), 0, v, 0.08, 0.04, 0.62, IRON); }
  for (let i = 0; i < n; i++) { const x = u + (i - (n - 1) / 2) * 0.62; if (i === gone) continue; const d = dim(c, 0.88 + ((i * 3) % 4) * 0.06); w.soft(x, 0.41, v + 0.02, 0.54, 0.07, 0.5, d, 0.03, undefined, 'grunge'); w.box(x, 0.5, v - 0.24, 0.54, 0.46, 0.05, d, 'grunge', { rx: -0.14 }); }
}

/** A case somebody has put down; dressing only up to knee height, so it gets a low box of its own. */
function bag(L: Level, x: number, z: number, w: number, h: number, d: number, c: number, open = false) {
  const k = L.kit; k.soft(x, 0, z, w, h, d, c, 'fabric', 0.05); k.box(x, h * 0.45, z, w + 0.012, 0.04, d + 0.012, dim(c, 0.5)); k.box(x, h, z, 0.2, 0.05, 0.04, SOOT);
  if (open) { k.box(x, 0.02, z + d * 0.9, w, 0.06, d, dim(c, 0.8), 'fabric'); k.folded(x + 0.05, 0.08, z + d * 0.9, w * 0.6, d * 0.7, [0x7f8a86, 0x8a5a48, 0x5a6a7c]); }
  L.solid(x - w / 2, x + w / 2, Math.max(h, 0.35), z - d / 2, z + d / 2 + (open ? d * 0.9 : 0)); L.shade.under(x, z, w, d, 0.3, 0.4);
}

function terminal(L: Level) {
  const k = L.kit, r = TERMINAL, n = new Wall(L, '+z', 0, r.z0), s = new Wall(L, '-z', 0, r.z1), w = new Wall(L, '+x', r.x0, 0), e = new Wall(L, '-x', r.x1, 0), GREEN = 0x35524c;
  dress(L, r, GREEN, 'tiles', 1.3, 0x7d7861, TRIM, [[42, 0, 0], [48, 0, 0], [54, 0, 0]]);
  for (const [x, z] of [[11, 42], [21, 42], [11, 54], [21, 54]]) column(L, x, z);
  for (const [x, z, q] of [[7, 45, 0], [7, 51, 0.12], [16, 45, 0], [16, 51, 0], [26, 45, 0], [26, 51, -0.1]]) tubes(k, x, z, 'x', q);
  // Outside, over the way in from the yard; inside, back to the ferry.
  sign(new Wall(L, '-z', 16, 35.9), 0, 3.14, 0, 4.4, 'FERRY TERMINAL', 0.76); sign(n, 16, 3.36, 0.4, 2.1, 'TO THE DOCK', 0.62);
  // Ticket counter down the west wall: four windows, the till at the third left open, its roll of tickets unwound across the floor.
  w.put(-48, 0, 0, 16, 0.12, 1.36, SOOT); w.put(-48, 0.12, 0, 16, 0.85, 1.42, 0x4a3524, 'planks'); for (let i = 0; i < 10; i++) w.quad(-40.8 - i * 1.6, 0.54, 1.426, 1.3, 0.62, dim(0x4a3524, 0.75), 'planks'); w.put(-48, 0.97, 0, 16, 0.08, 1.5, 0x6b6654, 'grunge');
  for (let i = 0; i < 4; i++) {
    const u = -42 - i * 4; for (const o of [-1.96, 1.96]) w.put(u + o, 1.05, 0.95, 0.07, 1.5, 0.07, STEEL); w.put(u, 2.5, 0.92, 4, 0.12, 0.12, STEEL, 'grunge'); for (const o of [-1.35, 1.35]) { w.put(u + o, 1.2, 0.965, 1.15, 0.05, 0.04, STEEL); for (let b = 0; b < 6; b++) w.put(u + o - 0.5 + b * 0.2, 1.24, 0.975, 0.025, 1.26, 0.025, STEEL); }
    digits(k, '+x', r.x0 + 1.03, 2.68, -u, 0.24, String(i + 1), WHITE); w.quad(u, 2.8, 1.0, 0.5, 0.36, i === 2 ? RUST : GREEN);
    w.put(u + 0.1, 1.05, 0.3, 0.5, 0.3, 0.42, SOOT, 'grunge'); w.box(u + 0.1, 1.33, 0.42, 0.44, 0.06, 0.26, 0x3a3f40, 'flat', { rx: 0.5 }); w.put(u - 0.75, 1.05, 0.25, 0.4, 0.05, 0.3, PAPER); w.put(u + 0.95, 1.05, 0.2, 0.3, 0.2, 0.3, dim(GREEN, 0.9), 'grunge');
  }
  w.put(-49.9, 1.07, 0.66, 0.46, 0.1, 0.44, dim(STEEL, 0.8), 'grunge'); for (let i = 0; i < 4; i++) w.put(-49.75 - i * 0.1, 1.1, 0.7, 0.02, 0.075, 0.36, IRON); w.solid(16, 1.06, 1.5, -48);
  pane(w, -48, 6);
  for (const i of [0, 3]) w.pic(-42 - i * 4, 1.95, 2.2, 1.05, TRIM, dim(PAPER, 0.85), [[0, 1, 0.84, 1, [GREEN, 0x8a4a34, 0x3f6a86, GREEN][i]], [0.06, 0.46, 0.62, 0.68, INK], [0.06, 0.4, 0.46, 0.5, INK], [0.06, 0.44, 0.3, 0.34, INK], [0.56, 0.94, 0.12, 0.72, dim(BLUE, 1.2)]]);
  const roll: [number, number][] = [[3.62, 50.1], [4.3, 50.5], [4.8, 50.1], [5.4, 49.4], [6.1, 49.5], [6.5, 50.2], [7.3, 50.4], [8, 49.8], [8.6, 49.2], [9.5, 49.3], [10.2, 49.9]];
  k.box(3.615, 0, 50.1, 0.012, 1.06, 0.1, PAPER); for (let i = 0; i + 1 < roll.length; i++) { const [a, b] = roll[i], [c, d] = roll[i + 1]; k.box((a + c) / 2, 0.006 + (i % 2) * 0.003, (b + d) / 2, Math.hypot(c - a, d - b) + 0.05, 0.004, 0.1, PAPER, 'flat', { ry: -Math.atan2(d - b, c - a) }); } k.add(new THREE.CylinderGeometry(0.07, 0.07, 0.1, 12).rotateX(Math.PI / 2), 10.27, 0.075, 49.95, PAPER);
  // Where people queued: two lines of posts to each side of the third window.
  for (const z of [43.6, 46.2, 48.4, 52.4]) { for (const x of [5.4, 7, 8.6]) { k.add(new THREE.CylinderGeometry(0.16, 0.18, 0.04, 12), x, 0.02, z, IRON); k.add(new THREE.CylinderGeometry(0.03, 0.03, 0.94, 8), x, 0.5, z, 0x8a7a4a); k.add(new THREE.SphereGeometry(0.05, 8, 6), x, 0.99, z, 0x8a7a4a); } for (const x of [6.2, 7.8]) k.box(x, 0.84, z, 1.56, 0.06, 0.02, 0x6d2a26, 'fabric'); L.solid(5.3, 8.7, 0.98, z - 0.08, z + 0.08); }
  // Scale for the bags by the door, cages for parcels in the far corner, benches and posters between them.
  n.put(9, 0, 0, 3.9, 0.16, 1.4, IRON, 'grunge'); n.put(9, 0.16, 0.12, 3.7, 0.05, 1.2, STEEL, 'grunge'); for (let i = 0; i < 9; i++) n.put(7.35 + i * 0.41, 0.21, 0.14, 0.05, 0.012, 1.16, IRON); n.put(10.6, 0.16, 0.05, 0.14, 1.5, 0.14, STEEL, 'grunge'); n.cyl(10.6, 1.75, 0.16, 0.3, 0.14, 'v', dim(GREEN, 1.2), 18, 'grunge'); n.cyl(10.6, 1.75, 0.235, 0.25, 0.012, 'v', PAPER, 18); n.quad(10.63, 1.82, 0.245, 0.03, 0.2, INK, 'flat', -0.5); n.solid(4, 1, 1.4, 9);
  k.soft(8.1, 0.21, 36.75, 0.8, 0.55, 0.5, 0x5a3a2c, 'fabric', 0.06); k.soft(9.1, 0.21, 36.8, 0.7, 0.4, 0.5, 0x3f4f66, 'fabric', 0.06); k.soft(8.2, 0.76, 36.75, 0.6, 0.24, 0.4, 0x6a6a4a, 'fabric', 0.06);
  for (const u of [21.6, 24]) n.bench(u, 2.1, WOOD); for (const [u, a, b] of [[20.6, 0x4a6a72, 0xb08a4a], [22.8, 0x8a4a34, 0xc0a468], [25, 0x39505e, 0x9a9278]]) n.pic(u, 2, 1.5, 1.06, TRIM, a, [[0, 1, 0, 0.3, dim(a, 0.55)], [0.12, 0.7, 0.3, 0.46, WHITE], [0.22, 0.56, 0.46, 0.6, WHITE], [0.34, 0.42, 0.6, 0.78, b], [0.72, 0.9, 0.7, 0.88, b]]);
  for (const [a, b] of [[26, 28.45], [28.55, 31]]) { const u = (a + b) / 2, d = 2.4, wd = b - a; n.put(u, 0, 0, wd, 0.12, d, IRON, 'grunge'); n.put(u, 1.92, 0, wd, 0.08, d, STEEL, 'grunge'); for (const o of [-1, 1]) for (const v of [0, d - 0.06]) n.put(u + o * (wd / 2 - 0.03), 0.12, v, 0.06, 1.8, 0.06, STEEL); for (let i = 1; i < 12; i++) n.put(a + (wd * i) / 12, 0.12, d - 0.04, 0.02, 1.8, 0.02, STEEL); for (let i = 1; i < 11; i++) for (const x of [a + 0.02, b - 0.02]) k.box(x, 0.12, 36.1 + (d * i) / 11, 0.02, 1.8, 0.02, STEEL); for (const y of [0.7, 1.3]) n.put(u, y, d - 0.05, wd, 0.04, 0.03, STEEL); n.put(b - 0.2, 0.9, d - 0.02, 0.12, 0.2, 0.05, YELLOW, 'grunge'); }
  for (const [x, y, z, a, h, d, c] of [[26.8, 0.12, 37, 1.1, 0.7, 1, 0x7d6a48], [27.8, 0.12, 36.9, 0.8, 0.5, 1.2, 0x6d5738], [27, 0.82, 36.9, 0.8, 0.45, 0.8, 0x8a7a58], [26.9, 0.12, 38, 0.8, 0.4, 0.6, 0x5a4a34], [29.4, 0.12, 37, 1.2, 0.9, 1.3, 0x6d5738], [30.4, 0.12, 37.1, 0.7, 0.6, 1.4, 0x7d6a48], [29.3, 1.02, 36.9, 0.8, 0.4, 0.9, 0x8a7a58]]) { k.box(x, y, z, a, h, d, c, 'planks'); k.box(x, y + h * 0.5, z, a + 0.01, 0.06, d + 0.01, SOOT); } n.solid(5, 2, 2.4, 28.5);
  // Two belts for luggage, back to back, bags still on them; the frame round the hatch has its rubber strips.
  for (const [z, q] of [[47.45, 0], [48.55, 1]] as const) { k.box(16, 0.12, z, 5.9, 0.5, 0.86, dim(STEEL, 0.75), 'grunge'); k.box(16, 0.62, z, 6, 0.1, 0.9, STEEL, 'grunge'); k.box(16, 0.72, z, 5.8, 0.02, 0.7, SOOT, 'boucle'); for (let i = 0; i < 9; i++) k.box(13.4 + i * 0.65, 0.735, z, 0.03, 0.008, 0.7, IRON); for (const x of [13.04, 18.96]) k.add(new THREE.CylinderGeometry(0.08, 0.08, 0.72, 10).rotateX(Math.PI / 2), x, 0.66, z, SOOT); for (let i = 0; i < 6; i++) k.box(13.6 + i * 0.96, 0, z, 0.1, 0.14, 0.7, IRON); if (q) k.box(16, 0.3, z + 0.44, 5.6, 0.1, 0.012, YELLOW, 'grunge'); else k.box(16, 0.3, z - 0.44, 5.6, 0.1, 0.012, YELLOW, 'grunge'); }
  k.box(16, 0.72, 48, 6, 0.28, 0.12, STEEL, 'grunge'); for (const [x, z, a, h, d, c] of [[13.9, 47.4, 0.8, 0.26, 0.5, 0x5a3230], [15.6, 47.45, 0.6, 0.24, 0.5, 0x46565c], [17.8, 47.4, 0.7, 0.3, 0.46, 0x5a5a3e], [14.6, 48.55, 0.7, 0.28, 0.5, 0x3f4f66], [17.2, 48.55, 0.9, 0.26, 0.5, 0x6a4a30]]) { k.soft(x, 0.74, z, a, h, d, c, 'fabric', 0.05); k.box(x, 0.74 + h * 0.4, z, a + 0.012, 0.035, d + 0.012, SOOT); } L.solid(13, 19, 1, 47, 49); L.shade.under(16, 48, 6, 2, 0.5, 0.45);
  // East wall: seats and drink machines north of the way to the market, lost property south of it.
  for (const u of [41.6, 45]) { seats(e, u, 0.42, 5, 0x9a5a34, u > 44 ? 3 : -1); e.solid(3.1, 0.92, 0.75, u); } e.pic(43.3, 2, 2.6, 1.16, TRIM, dim(PAPER, 0.9), [[0, 1, 0, 1, 0x55707a], [0.08, 0.3, 0.2, 0.86, 0x8b8a6a], [0.62, 0.9, 0.3, 0.74, 0x8b8a6a], [0.3, 0.64, 0.5, 0.52, 0x9a3a28], [0.44, 0.5, 0.44, 0.58, WHITE]]);
  e.shelves(55.4, 5.2, 1.2, 4, [0x5a3a2c, 0x3f4f66, 0x6a6a4a, 0x7c4a34, 0x8a7a50]); sign(e, 55.4, 2.58, 0.02, 2.6, 'LOST PROPERTY', 0.72);
  for (const [u, y, c] of [[53.4, 1.95, 0x6b3a30], [54.5, 1.95, 0x46565c], [56.6, 1.95, 0x5a5a3e]]) e.soft(u, y, 0.6, 0.8, 0.34, 0.6, c, 0.06);
  // South wall: the fares over a kiosk, and the hour the last boat went.
  s.put(-17.5, 0, 0, 7, 0.96, 1.5, 0x4a3524, 'planks'); s.put(-17.5, 0.96, 0, 7, 0.08, 1.6, 0x6b6654, 'grunge'); s.quad(-17.5, 0.5, 1.506, 6.6, 0.5, GREEN, 'grunge'); for (const u of [-14.1, -20.9]) s.put(u, 1.04, 1.4, 0.1, 1.1, 0.1, STEEL); s.put(-17.5, 2.1, 0.05, 7, 0.12, 1.5, dim(GREEN, 0.9), 'grunge'); for (let i = 0; i < 14; i++) s.box(-14.25 - i * 0.5, 2, 1.56, 0.5, 0.2, 0.02, i % 2 ? WHITE : 0x7c352c, 'fabric');
  for (const [u, a, h, c] of [[-15, 0.8, 0.5, 0x7a2c24], [-16.4, 0.5, 0.34, STEEL], [-18, 1.2, 0.3, 0x5b6a5a], [-19.8, 0.7, 0.62, 0x46565c]]) s.put(u, 1.04, 0.3, a, h, 0.5, c, 'grunge'); for (let i = 0; i < 6; i++) s.rings(-17.2 - i * 0.16, 1.04, 1.2, [[0, 0.07, 0.07], [0.12, 0.09, 0.09]], PAPER); s.solid(7, 2.2, 1.6, -17.5);
  s.pic(-16.6, 2.86, 4, 0.94, TRIM, 0x1c2222, [[0.04, 0.4, 0.78, 0.86, WHITE], [0.04, 0.34, 0.54, 0.6, PAPER], [0.04, 0.38, 0.32, 0.38, PAPER], [0.04, 0.3, 0.1, 0.16, PAPER], [0.62, 0.8, 0.54, 0.6, PAPER], [0.62, 0.8, 0.32, 0.38, PAPER], [0.84, 0.96, 0.1, 0.38, 0x8a3426]]); clock(s, -19.8, 2.86, 0.02, 0.4);
  // Left behind on the way to the last boat, all of it out of the walkways.
  bag(L, 13.6, 42.2, 0.7, 0.5, 0.36, 0x5a3230); bag(L, 14.2, 42.5, 0.5, 0.36, 0.32, 0x46565c, true); bag(L, 24, 53.6, 0.62, 0.44, 0.36, 0x6a6a4a); bag(L, 12.2, 54.2, 0.5, 0.62, 0.3, 0x3f4f66); bag(L, 29.6, 45.4, 0.5, 0.36, 0.4, 0x5a3a2c);
  for (const [x, z, a, b, sd] of [[18.5, 40, 1.6, 0.6, 2], [6.6, 55, 0.9, 1.4, 4], [24.4, 48.8, 1.2, 0.5, 7], [20, 56, 0.7, 1.1, 1]]) stain(k, null, x, 0.006, z, a, b, 0x35352f, sd); for (const [x, z, q] of [[17, 38.6, 0.3], [15.1, 40.4, 1.2], [22.6, 46.4, 0.7], [9.6, 45, 2], [27, 49.4, 0.2], [12.6, 51.4, 1.7], [23.4, 57.4, 0.9]]) k.box(x, 0.005, z, 0.21, 0.004, 0.29, dim(PAPER, 0.8), 'flat', { ry: q });
  damp(k, '-x', r.x1 - 0.02, H, 40, 3, 1.2, 0x5b5a48, 2); damp(k, '+z', 12.6, H, r.z0 + 0.02, 1.9, 0.8, 0x5b5a48, 5); damp(k, '-z', 29, H, r.z1 - 0.02, 3, 1.4, 0x5b5a48, 3);
  // Yellow line to follow from the door to the counter and on to the waiting room.
  patch(k, 15.95, 16.05, 36.2, 44, 0x8a743a, 0.004); patch(k, 10, 16.05, 44, 44.1, 0x8a743a, 0.004); patch(k, 9.95, 10.05, 44, 59.8, 0x8a743a, 0.004);
}

function waiting(L: Level) {
  const k = L.kit, r = WAITING, n = new Wall(L, '+z', 0, r.z0), s = new Wall(L, '-z', 0, r.z1), w = new Wall(L, '+x', r.x0, 0), e = new Wall(L, '-x', r.x1, 0), DADO = 0x46301f;
  dress(L, r, DADO, 'planks', 1.02, 0x6c6a55, 0x2f2219, [[65.8, 1, 0], [72.6, 1, 1]]);
  for (const [x, z, q] of [[7, 69, 0], [17, 69, 0.14], [27, 69, 0], [11, 63, 0], [23, 75.5, 0]]) tubes(k, x, z, 'x', q);
  sign(n, 25, 3.36, 0.4, 2.1, 'TICKETS', 0.42);
  pane(s, -17, 8, 0x2f2219); pane(w, -70, 4, 0x2f2219);
  // Under the clock: a long bench, a deckhand's shirt folded on it, and the shoes side by side below.
  s.put(-17, 0.49, 0.04, 10, 0.06, 0.92, WOOD, 'planks'); s.put(-17, 0.12, 0.72, 9.8, 0.37, 0.05, dim(WOOD, 0.6), 'planks'); for (let i = 0; i < 5; i++) s.put(-12.3 - i * 2.35, 0, 0.08, 0.12, 0.5, 0.8, dim(WOOD, 0.7), 'planks'); s.put(-17, 0.55, 0.02, 10, 0.4, 0.05, WOOD, 'planks'); s.solid(10, 0.55, 1, -17); clock(s, -17, 3.14, 0.02, 0.36, 0x2f2219);
  k.folded(17.42, 0.55, 78.35, 0.42, 0.5, [0x2d4258, 0x33495f, 0x8f8a78], 3, 0.07); k.box(17.42, 0.765, 78.26, 0.13, 0.012, 0.09, 0xa8904a); k.soft(17.86, 0.55, 78.42, 0.26, 0.13, 0.26, 0x23303f, 'fabric', 0.05); for (const o of [-0.09, 0.09]) k.soft(17.4 + o, 0, 77.72, 0.1, 0.11, 0.28, SOOT, 'grunge', 0.03);
  // Two rows of seats on striped rugs, looking at the window.
  for (const [x, a, b, c] of [[11, 6, 16, 0x5f4a34], [24, 19, 29, 0x4a5650]]) {
    k.rug(x, 65.75, b - a, 3.5, c, 0x2f2620); for (let i = 0; i < 5; i++) k.box(a + 1 + i * (b - a - 2) / 4, 0.022, 65.75, 0.34, 0.004, 3, i % 2 ? 0x8a7a50 : 0x7c4a34, 'boucle');
    const f = new Wall(L, '+z', x, 65.3), g = new Wall(L, '+z', x, 66.05); seats(f, 0, 0.1, 12, 0x55707a, a < 10 ? 8 : -1); seats(g, 0, 0.1, 12, 0x55707a, a > 10 ? 2 : -1); L.solid(x - 4, x + 4, 0.96, 65, 66.5);
  }
  k.soft(8.1, 0.5, 66.2, 0.46, 0.3, 0.3, 0x7c4a34, 'fabric', 0.05); k.drape(26.4, 0.5, 66.15, 1.2, 0.12, 0.5, 0x6a6a5a, 'fabric', 0.03); k.box(12.6, 0.5, 65.4, 0.22, 0.02, 0.3, PAPER);
  // Water and cups under the west window, a radiator on each side.
  w.put(-68, 0, 0, 0.5, 0.9, 0.5, WHITE, 'grunge'); w.cyl(-68, 1.14, 0.26, 0.15, 0.44, 'y', 0x5a7f8c, 12); w.rings(-68, 0.88, 0.26, [[0, 0.16, 0.16], [0.08, 0.3, 0.3]], 0x5a7f8c); w.quad(-68, 0.72, 0.506, 0.3, 0.2, SOOT); for (const o of [-0.07, 0.07]) w.put(-68 + o, 0.7, 0.5, 0.05, 0.05, 0.06, o < 0 ? BLUE : 0x8a3426); w.rings(-69.2, 0, 0.45, [[0, 0.5, 0.5], [0.7, 0.62, 0.62]], STEEL, 'grunge', 0.4); for (let i = 0; i < 9; i++) w.rings(-69.2 + Math.cos(i * 2.4) * 0.17, 0.66 + (i % 3) * 0.05, 0.45 + Math.sin(i * 2.4) * 0.17, [[0, 0.06, 0.06], [0.1, 0.09, 0.09]], PAPER, 'flat', 0.5, { rx: i * 0.7 }); w.put(-68.6, 0, 0, 2.6, 0.02, 1, dim(BLUE, 0.6), 'boucle'); w.solid(1.9, 1.36, 0.9, -68.6);
  for (const u of [-63.6, -75.6]) { for (let i = 0; i < 12; i++) w.put(u - 0.77 + i * 0.14, 0.14, 0.06, 0.1, 0.7, 0.14, WHITE, 'grunge'); w.put(u, 0.7, 0.09, 1.66, 0.05, 0.07, WHITE); w.solid(1.7, 0.86, 0.24, u); }
  // Lockers, two machines and the map on the east wall.
  e.lockers(75.5, 5, 1.96, 1.4, 6, 3, 0x474d49, 0x6b5a3a, 0x7c352c); for (const [u, c] of [[72.4, 0]] as const) e.quad(u, 2.2, 0.03, 0.3, 0.2, c ? RUST : PAPER);
  for (const [u, c] of [[62.2, 0x7a2c24], [63.4, 0x2f5060]]) { e.put(u, 0, 0, 1.06, 1.86, 0.82, c, 'grunge'); e.quad(u - 0.12, 1.24, 0.826, 0.66, 0.96, 0x141b1f); for (let a = 0; a < 4; a++) for (let b = 0; b < 4; b++) if ((a * 3 + b * 5 + (c & 1)) % 4) e.quad(u - 0.35 + b * 0.155, 0.92 + a * 0.23, 0.832, 0.1, 0.15, [0xa8863e, 0x4f7a80, 0x8a4030, 0x7f8f5a][(a + b) % 4]); e.quad(u + 0.38, 1.3, 0.826, 0.16, 0.5, STEEL); e.quad(u - 0.12, 0.42, 0.826, 0.66, 0.24, SOOT); } e.solid(2.3, 1.86, 0.82, 62.8);
  e.pic(66.3, 1.95, 2.2, 1.3, 0x2f2219, 0x4f6a74, [[0.04, 0.3, 0.1, 0.9, 0x8b8a6a], [0.66, 0.96, 0.24, 0.8, 0x8b8a6a], [0.3, 0.68, 0.52, 0.54, 0x9a3a28], [0.46, 0.5, 0.48, 0.58, WHITE]]);
  // North wall: leaflets, a children's corner, and the notice that everyone read last.
  n.put(17.4, 0, 0, 2.6, 0.1, 0.4, 0x2f2219); n.put(17.4, 0.1, 0, 2.6, 1.5, 0.12, WOOD, 'planks'); for (let a = 0; a < 3; a++) { n.put(17.4, 0.32 + a * 0.42, 0.12, 2.5, 0.12, 0.16, dim(WOOD, 0.8), 'planks'); for (let b = 0; b < 9; b++) if ((a * 5 + b * 3) % 7) n.box(16.35 + b * 0.265, 0.36 + a * 0.42, 0.2, 0.19, 0.27, 0.03, [0x8a4a34, 0x55707a, PAPER, 0x6a7a4a][(a + b) % 4], 'flat', { rx: -0.12 }); } n.solid(2.6, 1.6, 0.4, 17.4); n.pic(17.4, 2.2, 1.5, 0.9, 0x2f2219, PAPER, [[0, 1, 0.8, 1, 0x8a3426], [0.08, 0.9, 0.58, 0.64, INK], [0.08, 0.82, 0.42, 0.48, INK], [0.08, 0.6, 0.26, 0.32, INK]]);
  k.rug(4.5, 62, 3.6, 2.8, 0x6a5a3a, 0x4a3a2a); k.box(4.4, 0.4, 61.9, 1.1, 0.05, 0.7, 0x8a7a50, 'planks'); for (const a of [-0.48, 0.48]) for (const b of [-0.28, 0.28]) k.box(4.4 + a, 0, 61.9 + b, 0.06, 0.4, 0.06, 0x7c4a34); L.solid(3.85, 4.95, 0.46, 61.55, 62.25); for (const [x, y, z, c] of [[4.2, 0.45, 61.8, 0x7c352c], [4.36, 0.45, 61.86, 0x55707a], [4.28, 0.55, 61.83, 0x8a7a3a], [4.75, 0.45, 62.05, 0x6a7a4a], [5.4, 0.02, 62.7, 0x7c352c], [3.3, 0.02, 62.6, 0x55707a]]) k.box(x, y, z, 0.1, 0.1, 0.1, c, 'planks', { ry: x * 3 });
  for (const x of [2.55, 31.4]) { const z = x < 5 ? 78.45 : 72.2; k.rings(x, 0, z, [[0, 0.42, 0.42], [0.45, 0.6, 0.6], [0.5, 0.6, 0.6]], 0x5a4030, 'grunge', 0.4); for (let i = 0; i < 9; i++) { const a = i * 0.7; k.box(x + Math.cos(a) * 0.2 * (x < 5 ? 1 : 0.8), 0.46, z + Math.sin(a) * 0.2, 0.05, 0.9 + (i % 3) * 0.18, 0.02, i % 2 ? 0x4a4a30 : 0x5a5236, 'flat', { rx: Math.sin(a) * 0.32, rz: -Math.cos(a) * 0.32, ry: a }); } L.solid(x - 0.3, x + 0.3, 1, z - 0.3, z + 0.3); }
  bag(L, 19.6, 77.4, 0.6, 0.42, 0.34, 0x3f4f66); bag(L, 23.05, 77.6, 0.7, 0.5, 0.36, 0x5a3230); bag(L, 6, 73.6, 0.6, 0.4, 0.36, 0x6a6a4a, true);
  // A trail that starts at the bench and gives out before the door.
  for (const [x, z, a, b, sd] of [[17.3, 77.3, 0.7, 0.4, 1], [16.4, 76.2, 0.4, 0.5, 3], [15.2, 74.9, 0.35, 0.6, 5], [13.6, 73.2, 0.3, 0.5, 2], [12.2, 71.2, 0.24, 0.36, 7], [11.2, 69, 0.18, 0.26, 4]]) stain(k, null, x, 0.007, z, a, b, 0x3a1614, sd);
  for (const [x, z, a, b, sd] of [[26, 70.5, 1.6, 0.8, 2], [5, 71, 1.1, 0.9, 6], [22, 62, 0.8, 0.5, 4]]) stain(k, null, x, 0.005, z, a, b, 0x34322a, sd); damp(k, '-z', 25.4, H, r.z1 - 0.02, 3.4, 1.7, 0x4f4d3c, 4); damp(k, '+x', r.x0 + 0.02, H, 74.6, 3, 1.2, 0x4f4d3c, 1); damp(k, '+z', 19, H, r.z0 + 0.02, 2.2, 0.7, 0x4f4d3c, 6);
}

/** Open tray of ice and what is left of the fish. */
function tray(k: Kit, x: number, y: number, z: number, w: number, d: number, i: number, along: 'x' | 'z' = 'x') {
  k.box(x, y, z, w, 0.12, d, i % 3 ? 0x7f8b8a : BLUE, 'grunge'); k.soft(x, y + 0.08, z, w - 0.06, 0.1, d - 0.06, dim(ICE, 0.85 + (i % 3) * 0.06), 'grunge', 0.03);
  if (i % 4 !== 3) for (let n = 0; n < 4; n++) { const o = (n - 1.5) * (along === 'x' ? w : d) * 0.22, c = [0x5f6a70, 0x7a5a50, 0x4f5a50][i % 3], u = x + (along === 'x' ? o : 0), v = z + (along === 'x' ? 0 : o), t = along === 'x' ? 0 : Math.PI / 2; k.soft(u, y + 0.15, v, 0.11, 0.07, 0.42, c, 'grunge', 0.03, { ry: t + 0.12 * ((n % 3) - 1) }); k.box(u + (along === 'x' ? 0 : 0.24), y + 0.16, v + (along === 'x' ? 0.24 : 0), along === 'x' ? 0.12 : 0.1, 0.02, along === 'x' ? 0.1 : 0.12, c); }
}

function market(L: Level) {
  const k = L.kit, r = MARKET, n = new Wall(L, '+z', 0, r.z0), s = new Wall(L, '-z', 0, r.z1), w = new Wall(L, '+x', r.x0, 0), e = new Wall(L, '-x', r.x1, 0), TILE = 0x7e8782;
  dress(L, r, TILE, 'tiles', 1.9, 0x5f6a68, 0x2f4a55, [[42, 0, 1], [48, 0, 0], [54, 0, 1]]);
  for (const [x, z, q] of [[36.5, 40, 0], [36.5, 51, 0.1], [47, 38.8, 0], [54, 45, 0], [54, 51, 0], [43, 57, 0]]) tubes(k, x, z, 'z', q);
  // Over the way in from the dock, on its outer face: the name, and the white forklift for whoever only looks at pictures.
  const out = new Wall(L, '-z', 54, 35.9); sign(out, 1.05, 3.16, 0, 2.7, 'FISH MARKET', 0.55); out.put(-1.35, 2.74, 0, 1.4, 0.82, 0.05, 0x2a3338, 'grunge'); truck(out, -1.4, 2.8, 0.056, 0.58); sign(n, 54, 3.36, 0.4, 1.9, 'TO THE BOATS', 0.66);
  pane(e, 48, 6);
  // Ice counter with its scale, under a strip of white paint that shows from the door.
  n.put(38.5, 0, 0, 11, 0.14, 1.36, SOOT); n.put(38.5, 0.14, 0, 11, 0.74, 1.42, 0x8a918c, 'tiles'); n.box(38.5, 0.86, 0.75, 11, 0.12, 1.5, STEEL, 'grunge', { rx: 0.09 }); n.put(38.5, 0.86, 0, 11, 0.24, 0.1, STEEL, 'grunge'); for (let i = 0; i < 11; i++) tray(k, 33.55 + i * 0.99, 0.95, r.z0 + 0.85, 0.92, 0.84, i); n.solid(11, 1.1, 1.5, 38.5);
  n.put(39, 2.4, 0.03, 9, 0.16, 0.02, 0xa8a898, 'grunge'); n.put(39, 2.62, 0, 0.1, 0.1, 1, STEEL); n.put(39, 2.12, 0.86, 0.04, 0.5, 0.04, STEEL); n.cyl(39, 1.94, 0.88, 0.2, 0.12, 'v', WHITE, 18, 'grunge'); n.cyl(39, 1.94, 0.945, 0.16, 0.01, 'v', PAPER, 18); n.quad(39.02, 1.99, 0.955, 0.02, 0.14, INK, 'flat', -0.4); for (const o of [-0.14, 0.14]) n.put(39 + o, 1.5, 0.87, 0.012, 0.3, 0.012, STEEL); n.rings(39, 1.42, 0.88, [[0, 0.24, 0.24], [0.1, 0.42, 0.42]], STEEL, 'grunge', 0.4);
  for (const u of [34.4, 36, 41.4, 42.8]) { n.put(u, 1.55, 0.03, 0.5, 0.34, 0.02, INK); n.quad(u, 1.76, 0.054, 0.34, 0.05, WHITE); n.quad(u - 0.04, 1.64, 0.054, 0.26, 0.04, WHITE); }
  // The white forklift: forks down under a pallet of boxes, the key hanging from the bracket of its mirror.
  forklift(L, 39, 43, 0xaaa695, 'fish'); k.box(38.25, 1.16, 42.65, 0.42, 0.04, 0.04, IRON); k.box(38.08, 1.1, 42.65, 0.03, 0.08, 0.03, IRON); k.box(38.06, 1.2, 42.65, 0.03, 0.26, 0.18, SOOT); L.shade.under(39, 43.2, 1.3, 3.4, 0.4, 0.45);
  // Two tiled islands with trays on both sides, a post in the middle of each and an awning over it.
  for (const [z0, z1, c, tag] of [[41, 47.2, 0x7c352c, '7'], [48.8, 55, 0x2f5060, '8']] as const) {
    const zc = (z0 + z1) / 2, d = z1 - z0; k.box(47, 0, zc, 3.84, 0.14, d - 0.16, SOOT); k.box(47, 0.14, zc, 3.92, 0.76, d - 0.08, 0x858d88, 'tiles'); k.box(47, 0.88, zc, 4, 0.08, d, STEEL, 'grunge'); k.box(47, 0.96, zc, 0.9, 0.29, d - 0.3, 0x858d88, 'tiles'); k.box(47, 1.25, zc, 1, 0.04, d - 0.2, STEEL, 'grunge');
    for (const x of [45.6, 48.4]) for (let i = 0; i < 6; i++) tray(k, x, 0.96, z0 + 0.6 + i * (d - 1.2) / 5, 1.1, 0.9, i + (x > 47 ? 2 : 0) + (z0 > 45 ? 1 : 0), 'z');
    for (const z of [z0 + 0.9, z1 - 0.9]) k.box(47, 1.29, z, 0.2, H - 1.6, 0.2, STEEL, 'grunge');
    for (const q of [-1, 1]) for (let i = 0; i < 8; i++) { const z = z0 + (i + 0.5) * d / 8, col = i % 2 ? c : 0x8f8a78; k.box(47 + q * 1.06, 2.6, z, 2.16, 0.03, d / 8, col, 'fabric', { rz: -q * 0.2 }); k.box(47 + q * 2.11, 2.24, z, 0.03, 0.18 + (i % 3) * 0.02, d / 8, col, 'fabric'); }
    // Hooks on a rail under the awning, and a lamp that does not work over each scale.
    for (const q of [-1, 1]) { k.box(47 + q * 0.7, 2.3, zc, 0.05, 0.05, d - 0.4, STEEL); for (let i = 0; i < 7; i++) { const z = z0 + 0.7 + i * (d - 1.4) / 6; k.box(47 + q * 0.7, 2.06, z, 0.02, 0.24, 0.02, STEEL); k.add(new THREE.TorusGeometry(0.05, 0.012, 4, 8, 4.2), 47 + q * 0.7, 2.02, z, STEEL); if ((i * 3 + q) % 5 === 0) k.soft(47 + q * 0.7, 1.52, z, 0.1, 0.5, 0.2, 0x6a5a54, 'grunge', 0.04); } }
    k.box(47, 1.29, zc, 0.4, 0.2, 0.4, WHITE, 'grunge'); k.box(47, 1.5, zc, 0.56, 0.03, 0.56, STEEL, 'grunge'); k.box(47, 1.29, zc + 1.1, 0.3, 0.02, 0.5, WOOD, 'planks'); k.box(47.02, 1.315, zc + 1.12, 0.04, 0.012, 0.34, STEEL);
    k.box(47, 2.62, zc < 48 ? z0 - 0.02 : z1 + 0.02, 0.7, 0.5, 0.04, c, 'grunge'); digits(k, zc < 48 ? '-z' : '+z', 47, 2.88, zc < 48 ? z0 - 0.05 : z1 + 0.05, 0.32, tag, WHITE);
    L.solid(45, 49, 1.28, z0, z1); L.shade.under(47, zc, 4, d, 0.6, 0.45); for (const z of [z0 + 0.9, z1 - 0.9]) L.solid(46.9, 47.1, H, z - 0.1, z + 0.1);
  }
  // Wash trough under the window, taps and a hose above it.
  e.put(48, 0, 0.1, 5.8, 0.12, 1.4, SOOT); e.put(48, 0.12, 0, 6, 0.6, 1.6, 0x858d88, 'tiles'); e.put(48, 0.72, 1.5, 6, 0.22, 0.14, STEEL, 'grunge'); e.put(48, 0.72, 0, 6, 0.22, 0.14, STEEL, 'grunge'); for (const u of [45.07, 48, 50.93]) e.put(u, 0.72, 0.14, 0.12, 0.22, 1.4, STEEL, 'grunge'); e.put(48, 0.73, 0.14, 5.8, 0.03, 1.36, 0x3a1f1e, 'grunge'); for (const u of [46, 47.4, 48.8, 50.2]) { e.put(u, 0.94, 0.04, 0.05, 0.18, 0.05, 0x8a7a4a); e.put(u, 1.08, 0.04, 0.05, 0.05, 0.26, 0x8a7a4a); } e.solid(6, 0.95, 1.7, 48);
  for (const [u, y, a, h, c] of [[46.4, 0.76, 0.7, 0.24, 0x4d6a78], [49.6, 0.76, 0.7, 0.24, 0x7c4a34]]) e.put(u, y, 0.5, a, h, 0.6, c, 'grunge');
  // Blue hand carts against the west wall, tipped back on their handles; aprons and gloves north of the way to the terminal.
  for (let i = 0; i < 4; i++) { const u = -53.7 - i * 1.2; w.put(u, 0.3, 0.55, 0.86, 0.1, 1.3, STEEL, 'grunge'); w.put(u, 0.4, 0.55, 0.9, 0.42, 1.34, BLUE, 'grunge'); w.put(u, 0.8, 0.5, 0.96, 0.05, 1.42, dim(BLUE, 0.7), 'grunge'); w.put(u, 0.82, 0.58, 0.84, 0.02, 1.26, SOOT); for (const o of [-0.4, 0.4]) { w.cyl(u + o, 0.22, 1.55, 0.22, 0.08, 'u', SOOT, 12, 'grunge'); w.put(u + o, 0, 0.7, 0.05, 0.4, 0.05, STEEL); w.box(u + o, 0.78, 0.3, 0.05, 0.05, 0.62, STEEL, 'flat', { rx: 0.45 }); } w.box(u, 1.02, 0.06, 0.86, 0.05, 0.05, SOOT); } w.solid(5, 1.15, 1.9, -55.5);
  w.put(-43.2, 1.62, 0.03, 5, 0.12, 0.05, WOOD, 'planks'); for (let i = 0; i < 7; i++) { const u = -41.1 - i * 0.7; w.put(u, 1.6, 0.08, 0.04, 0.04, 0.12, IRON); if (i % 4 !== 2) w.drape(u, 0.62, 0.17, 0.44, 0.98, 0.1, [0x8f9088, 0x4a5a54, 0x7a5a3a][i % 3], 0.03); } w.put(-43.2, 0, 0.05, 5, 0.42, 0.5, dim(WOOD, 0.8), 'planks'); w.put(-43.2, 0.42, 0.03, 5.06, 0.05, 0.56, WOOD, 'planks'); for (let i = 0; i < 6; i++) for (const o of [-0.09, 0.09]) w.soft(-41.4 - i * 0.75 + o, 0.47, 0.3, 0.12, 0.34 - (i % 3) * 0.06, 0.26, i % 2 ? 0x2f3a34 : 0x5a5236, 0.03, undefined, 'grunge'); w.solid(5.1, 0.82, 0.6, -43.2);
  // Tubs three high by the back wall; crates and a net in the corner by the ice room door.
  for (let a = 0; a < 6; a++) for (let b = 0; b < 2; b++) for (let c = 0; c < (a % 3 === 1 ? 2 : 3); c++) { const x = 42.7 + a * 1.32, z = 58.86 + b * 0.68, col = [0x4d6a78, 0x7f8b8a, 0x7c4a34, 0x4d6a78][(a + b * 2 + c) % 4]; k.rings(x, c * 0.4, z, [[0, 1.02, 0.52], [0.34, 1.18, 0.62], [0.35, 1.24, 0.67], [0.41, 1.24, 0.67]], col, 'grunge', 0.15); if (c === (a % 3 === 1 ? 1 : 2)) k.box(x, c * 0.4 + 0.4, z, 1.08, 0.016, 0.52, c + a & 1 ? SOOT : 0x34282a); } s.solid(8, 1.3, 1.4, -46);
  pallet(L, 58.9, 59.25, 'fish', 3); pallet(L, 58.9, 57.9, 'fish', 1); pallet(L, 59.05, 37, 'crate', 1); nets(L, 50.4, 37); drum(L, 45.4, 36.6, 0x31566a); drum(L, 46.1, 36.55, 0x7a3a26); pallet(L, 33, 38.9, 'empty', 1, 'z'); coil(k, 57.4, 55.6);
  n.put(48, 1.2, 0.02, 2.6, 1.1, 0.04, INK); for (let i = 0; i < 6; i++) { n.quad(47.35 - (i % 2) * 0.08, 2.14 - i * 0.16, 0.066, 0.9 - (i % 2) * 0.16, 0.05, WHITE); n.quad(48.8, 2.14 - i * 0.16, 0.066, 0.3, 0.05, i === 3 ? 0x9a3a28 : WHITE); }
  // Drains down both aisles, and what was washed towards them.
  for (const x of [43.4, 51.4]) { patch(k, x - 0.12, x + 0.12, 38.4, 57.6, SOOT, 0.004, 'flat'); for (let z = 38.5; z < 57.5; z += 0.4) k.box(x, 0, z, 0.26, 0.01, 0.07, dim(STEEL, 0.8), 'grunge'); }
  for (const [x, z, a, b] of [[42.2, 48.6, 1.1, 0.7], [51, 44.6, 0.9, 1.6], [56.6, 47.4, 0.9, 1.6], [36, 47.6, 1.4, 0.7], [54, 57.4, 1.3, 0.7]]) puddle(k, x, z, a, b, 0x232c2f, 0.012); for (const [x, z, a, b, sd] of [[43.6, 45.6, 0.7, 1.2, 1], [41.6, 45.8, 0.9, 0.4, 5], [51.2, 52.6, 0.8, 0.5, 3], [54.6, 40.4, 0.5, 1.2, 2]]) stain(k, null, x, 0.0135, z, a, b, 0x3a1714, sd);
  // Drag marks from the stall to the ice room.
  for (let i = 0; i < 9; i++) stain(k, null, 41.6 - i * 0.28 + (i % 2) * 0.1, 0.0135, 47.4 + i * 1.5, 0.34, 1.5, i % 3 ? 0x331513 : 0x3d1a16, i + 1);
  for (const [f, x, z, a, b, sd] of [['+z', 45.8, r.z0 + 0.02, 2, 0.9, 3], ['-z', 48, r.z1 - 0.02, 3, 1.1, 1]] as const) damp(k, f, x, H, z, a, b, 0x45504e, sd); damp(k, '+x', r.x0 + 0.02, H, 40.4, 2.6, 1.3, 0x45504e, 2);
}

function cold(L: Level) {
  const k = L.kit, r = COLD, n = new Wall(L, '+z', 0, r.z0), s = new Wall(L, '-z', 0, r.z1), w = new Wall(L, '+x', r.x0, 0), e = new Wall(L, '-x', r.x1, 0);
  dress(L, r, 0x7c8a8e, 'peeling', 2.1, 0x66757a, 0x3d4a50, [[65.8, 0, 0], [72.6, 1, 1]]);
  for (const [x, z, q] of [[38, 70, 0], [46, 75.6, 0], [54, 70, 0.1], [38, 63.5, 0]]) tubes(k, x, z, 'x', q);
  pane(e, 70, 4); pane(s, -46, 6);
  // Strips of rubber left hanging in the ways in, and frost where the cold met the wall.
  for (const u of [39, 54]) for (let i = 0; i < 13; i++) n.put(u - 1.86 + i * 0.31, 2.1 + ((i * 7) % 4) * 0.09, 0.16, 0.27, 0.62 - ((i * 7) % 4) * 0.09, 0.012, dim(ICE, 0.6), 'grunge');
  for (const [f, x, y, z, a, b, sd] of [['+z', 46.5, 1.2, r.z0 + 0.025, 5, 2, 3], ['-z', 35, 1.5, r.z1 - 0.025, 3, 2.2, 5], ['-x', r.x1 - 0.025, 1.3, 75.6, 3.4, 2.2, 2], ['+z', 58.2, 1.7, r.z0 + 0.025, 1.8, 2.4, 1]] as const) { stain(k, f, x, y, z, a, b, dim(ICE, 0.92), sd); stain(k, f, x + (f[1] === 'z' ? 0.4 : 0), y - 0.2, z + (f === '+z' ? 0.004 : f === '-z' ? -0.004 : 0.5), a * 0.55, b * 0.5, 0xb4c2c6, sd + 2); }
  // Compressor: two drums on a bed, pipes up the wall to the fans.
  w.put(-64, 0, 0, 6, 0.18, 1.9, IRON, 'grunge'); for (const u of [-62.4, -64.6]) { w.cyl(u, 0.78, 0.9, 0.55, 1.9, 'u', 0x3f5f6a, 16, 'grunge'); for (const o of [-0.7, 0, 0.7]) w.cyl(u + o, 0.78, 0.9, 0.57, 0.06, 'u', IRON, 16); for (const o of [-0.6, 0.6]) w.put(u + o, 0.18, 0.5, 0.14, 0.3, 0.8, IRON); w.put(u, 1.32, 0.6, 0.8, 0.46, 0.6, RUST, 'grunge'); for (let i = 0; i < 5; i++) w.put(u - 0.32 + i * 0.16, 1.34, 0.58, 0.04, 0.42, 0.64, dim(RUST, 0.7)); w.cyl(u + 0.3, 2.4, 0.5, 0.05, 1.7, 'y', 0x7a5a3a, 8); }
  w.put(-66.4, 0.18, 0, 1.1, 1.82, 0.7, 0x4a5a54, 'grunge'); w.quad(-66.4, 1.5, 0.706, 0.8, 0.5, SOOT); for (const o of [-0.22, 0.02, 0.26]) w.cyl(-66.4 + o, 1.58, 0.71, 0.09, 0.02, 'v', PAPER, 12); w.cyl(-66.6, 1.36, 0.71, 0.03, 0.02, 'v', 0x8a3426, 8); w.solid(6, 2, 1.9, -64);
  k.add(new THREE.CylinderGeometry(0.06, 0.06, 26.8, 8).rotateZ(Math.PI / 2), 45.8, 3.1, 60.42, 0x8f9c9e, 'grunge'); for (const x of [44, 49]) { k.box(x, 2.45, 60.55, 2.2, 0.8, 0.8, 0x7f8b8a, 'grunge'); for (const o of [-0.5, 0.5]) { k.add(new THREE.CylinderGeometry(0.33, 0.33, 0.03, 16).rotateX(Math.PI / 2), x + o, 2.86, 60.96, SOOT); k.add(new THREE.TorusGeometry(0.33, 0.03, 4, 16), x + o, 2.86, 60.98, STEEL); for (let i = 0; i < 4; i++) k.box(x + o, 2.84, 60.985, 0.09, 0.05, 0.01, STEEL); k.box(x + o, 2.55, 60.985, 0.03, 0.62, 0.012, STEEL); k.box(x + o, 2.845, 60.985, 0.62, 0.03, 0.012, STEEL); } for (let i = 0; i < 5; i++) k.add(new THREE.ConeGeometry(0.03, 0.2 + (i % 3) * 0.12, 5).rotateX(Math.PI), x - 0.8 + i * 0.4, 2.35 - (i % 3) * 0.06, 60.9, ICE); }
  // The block of insulated boxes: lids on, stacked to well above a head, one pulled half out.
  for (let a = 0; a < 5; a++) for (let b = 0; b < 9; b++) for (let c = 0; c < 3; c++) { if (a > 0 && a < 4 && b > 0 && b < 8 && c < 2) continue; if (c === 2 && (a * 3 + b * 5) % 7 === 0) continue; const x = 43.6 + a * 1.2, z = 64.5 + b, y = c * 0.73, col = [0x8a918c, 0x7f8b8a, 0x8a8a7a, BLUE][(a * 2 + b * 3 + c) % 7 % 4]; k.box(x, y, z, 1.14, 0.6, 0.94, col, 'grunge'); k.box(x, y + 0.6, z, 1.18, 0.12, 0.98, dim(col, 0.82), 'grunge'); if (b === 0 || b === 8) k.box(x, y + 0.28, z + (b ? 0.475 : -0.475), 0.34, 0.07, 0.02, SOOT); else if (a === 0 || a === 4) k.box(x + (a ? 0.575 : -0.575), y + 0.28, z, 0.02, 0.07, 0.34, SOOT); }
  L.solid(43, 49, 2.2, 64, 73); L.shade.under(46, 68.5, 6, 9, 0.6, 0.5);
  // Ice chute in the east wall, the last load still under it.
  e.put(66, 1.7, 0, 2, 0.9, 1.3, STEEL, 'grunge'); e.box(66, 1.05, 0.95, 1.8, 0.1, 1.5, STEEL, 'grunge', { rx: 0.7 }); for (const o of [-0.95, 0.95]) { e.box(66 + o, 1.05, 0.95, 0.06, 0.4, 1.5, dim(STEEL, 0.8), 'grunge', { rx: 0.7 }); e.put(66 + o, 0, 1.2, 0.1, 1.7, 0.1, STEEL, 'grunge'); } e.put(66, 0, 0, 4, 0.12, 1.7, STEEL, 'grunge'); for (const [u, v, a, h, d, c] of [[65.4, 0.8, 1.6, 0.6, 1.2, ICE], [66.7, 0.7, 1.7, 0.44, 1.1, dim(ICE, 0.88)], [66, 1.1, 1.4, 0.34, 0.9, 0xb4c2c6], [64.7, 0.7, 0.9, 0.3, 1, dim(ICE, 0.9)], [67.4, 0.9, 0.8, 0.24, 1, ICE]]) e.soft(u, 0.1, v, a, h, d, c, 0.16, undefined, 'grunge'); e.solid(4, 2.6, 1.7, 66); e.box(64.6, 0.3, 1.5, 0.05, 1.3, 0.05, WOOD, 'planks', { rx: -0.35 });
  // Drain table along the back, tools laid out, something under a sheet at its end.
  s.put(-46, 0.8, 0.02, 10, 0.08, 1.28, STEEL, 'grunge'); s.put(-46, 0.88, 0.02, 10, 0.2, 0.04, STEEL, 'grunge'); s.put(-46, 0.2, 0.1, 9.6, 0.05, 1.1, dim(STEEL, 0.8), 'grunge'); for (let i = 0; i < 6; i++) for (const v of [0.08, 1.18]) s.put(-41.2 - i * 1.92, 0, v, 0.08, 0.8, 0.08, STEEL); s.solid(10, 0.9, 1.3, -46);
  for (let i = 0; i < 4; i++) tray(k, 42 + i * 1.1, 0.88, 78.2, 0.9, 0.8, i + 1); k.soft(48.7, 0.88, 78.25, 1.9, 0.26, 0.6, 0x8a897c, 'fabric', 0.1); k.soft(49.72, 0.88, 78.25, 0.34, 0.24, 0.3, 0x8a897c, 'fabric', 0.1); k.drape(48.8, 0.5, 77.6, 1.9, 0.4, 0.05, 0x85847a, 'fabric', 0.03); stain(k, null, 49.7, 1.13, 78.25, 0.24, 0.2, 0x3a1614, 2); k.box(47.2, 0.885, 78.3, 0.05, 0.02, 0.5, STEEL); for (const u of [-42.2, -44.2]) s.put(u, 0.25, 0.3, 0.8, 0.3, 0.7, u < -43 ? BLUE : 0x7f8b8a, 'grunge');
  // Platform scale and a barrow of ice in the west corner.
  w.put(-74.2, 0, 0.1, 1.8, 0.16, 1.7, IRON, 'grunge'); w.put(-74.2, 0.16, 0.2, 1.6, 0.05, 1.5, STEEL, 'grunge'); w.put(-74.2, 0.1, 0.02, 0.2, 1.5, 0.2, STEEL, 'grunge'); w.cyl(-74.2, 1.7, 0.16, 0.32, 0.14, 'v', WHITE, 18, 'grunge'); w.cyl(-74.2, 1.7, 0.235, 0.27, 0.01, 'v', PAPER, 18); w.quad(-74.1, 1.76, 0.245, 0.03, 0.2, INK, 'flat', -0.7); k.box(33.1, 0.21, 74.2, 0.9, 0.4, 0.6, ICE, 'grunge');
  k.rings(33.5, 0.42, 76.7, [[0, 1, 0.6], [0.4, 1.5, 0.9], [0.43, 1.5, 0.9]], STEEL, 'grunge', 0.1); k.soft(33.5, 0.7, 76.7, 1.3, 0.3, 0.75, ICE, 'grunge', 0.1); k.add(new THREE.CylinderGeometry(0.24, 0.24, 0.1, 14).rotateX(Math.PI / 2), 32.8, 0.24, 76.7, SOOT, 'grunge'); for (const o of [-0.3, 0.3]) { k.box(34, 0.5, 76.7 + o, 1.7, 0.05, 0.05, STEEL, 'grunge'); k.box(34, 0, 76.7 + o, 0.05, 0.5, 0.05, STEEL); } w.solid(5, 1.2, 2.9, -75.5);
  // Blue boxes, dropped one by one on the way to the supplies by the back wall.
  for (const [x, z, q] of [[55.2, 62.4, 1], [53.2, 65.2, 0], [55, 68.2, 1], [53, 71, 0], [54.6, 73.6, 1]]) { const [a, d] = q ? [0.62, 0.42] : [0.42, 0.62]; k.box(x, 0, z, a, 0.04, d, BLUE, 'grunge'); for (const t of [-1, 1]) { k.box(x + t * (a / 2 - 0.015), 0.04, z, 0.03, 0.3, d, BLUE, 'grunge'); k.box(x, 0.04, z + t * (d / 2 - 0.015), a - 0.06, 0.3, 0.03, dim(BLUE, 0.85), 'grunge'); } L.solid(x - a / 2, x + a / 2, 0.36, z - d / 2, z + d / 2); }
  pallet(L, 58.95, 77.9, 'fish', 3); pallet(L, 58.95, 76.4, 'fish', 2); pallet(L, 58.95, 74.2, 'empty', 2); reel(L, 58.9, 62.2, 'z', 0x5a3a22);
  for (const [x, z, a, b] of [[41, 66, 1.2, 2], [51.4, 67, 0.9, 1.8], [38, 74.6, 1.9, 1], [46, 75.4, 2.2, 0.8], [56.6, 66.4, 0.8, 1.4]]) { puddle(k, x, z, a, b, 0x2a3539, 0.007); puddle(k, x + 0.3, z - 0.2, a * 0.5, b * 0.45, 0x4c5c61, 0.0095); }
  for (let i = 0; i < 6; i++) stain(k, null, 39.1 + Math.sin(i) * 0.2 + i * 0.45, 0.012, 60.8 + i * 2.6, 0.3, 1.7, 0x331513, i + 2); stain(k, null, 41.9, 0.0125, 75.6, 0.9, 1.3, 0x3a1614, 4);
}
