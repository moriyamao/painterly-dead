import * as THREE from 'three';
import type { Level } from '../level';
import { cyl } from '../areas/build';
import { local, digits, tyre } from '../areas/harbour-parts';
import { ambulance, cloth, laid } from '../areas/bgc/clinic-parts';
import { plant } from '../areas/bgc/hotel-parts';
import type { Piece } from './plan';

const STEEL = 0x8a908d, DARK = 0x33393b, CREAM = 0xa9a38e, GREEN = 0x5d7a6c, PINE = 0x6f7f74, WOOD = 0x73583a, PAPER = 0xc9bea2, SHEET = 0xaaa898, BLUE = 0x4a6377, RED = 0x8a2f24, BLACK = 0x17181a, GLASS = 0x1b2a30, YELLOW = 0xa8882f;
const YAW = { '+z': 0, '-z': Math.PI, '+x': Math.PI / 2, '-x': -Math.PI / 2 } as const;
const BOOKS = [0x6b2f2c, 0x33485e, 0x5c6b3a, 0x8a7a4a, 0x4a4038, 0x7a5a38];
type Q = ReturnType<typeof local>;

/** The three beds with a ribbon tied to the foot: the code of the treatment room. */
export const RIBBONS = new Set(['D3', 'F5', 'F6']);

/** One thing out of the drawing, standing exactly in its rectangle. +v is its front, -v the wall. */
export function furnish(L: Level, f: Piece) {
  const [x0, z0, x1, z1] = f.rect, x = (x0 + x1) / 2, z = (z0 + z1) / 2, side = f.faces[1] === 'x';
  const w = side ? z1 - z0 : x1 - x0, d = side ? x1 - x0 : z1 - z0, h = f.height, k = L.kit, q = local(k, x, z, YAW[f.faces]), K = f.kind, n = [...K].reduce((s, c) => (s * 31 + c.charCodeAt(0)) >>> 0, 7);
  const back = -d / 2, front = d / 2;
  if (/ambulance facing/.test(K)) { ambulance(L, x, z, side ? 0 : 3, 3); return; }
  L.solid(x0, x1, /under|rack rail/.test(K) ? h : h, z0, z1);
  L.shade.under(x, z, x1 - x0, z1 - z0, 0.25, 0.42);

  // ---- parts used again and again -------------------------------------------------
  const cabinet = (c: number, top: number, rows: number, cols: number, deep = d) => {
    const v = back + deep / 2; q.box(0, 0.06, v, w - 0.02, top - 0.1, deep - 0.04, c, 'grunge'); q.box(0, 0, v - 0.02, w - 0.06, 0.07, deep - 0.1, BLACK); q.box(0, top - 0.04, v, w, 0.04, deep, CREAM, 'grunge');
    const cw = (w - 0.08) / cols, ch = (top - 0.2) / rows;
    for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) { const u = -w / 2 + 0.04 + cw * (i + 0.5), y = 0.1 + ch * j; q.box(u, y + 0.015, back + deep - 0.015, cw - 0.03, ch - 0.03, 0.025, PINE, 'grunge'); q.box(u, y + ch * 0.6, back + deep + 0.005, Math.min(0.14, cw * 0.4), 0.02, 0.03, STEEL); }
  };
  const shelves = (c: number, count: number, fill: (u: number, y: number, i: number, cell: number) => void) => {
    for (const s of [-1, 1]) q.box(s * (w / 2 - 0.02), 0, 0, 0.04, h, d - 0.02, c, 'grunge'); q.box(0, 0, back + 0.015, w - 0.04, h, 0.03, DARK, 'grunge');
    for (let j = 0; j < count; j++) { const y = 0.12 + (h - 0.16) * j / count, high = (h - 0.16) / count; q.box(0, y - 0.03, 0, w - 0.04, 0.03, d - 0.04, c, 'grunge'); const m = Math.max(1, Math.round(w / 0.3)); for (let i = 0; i < m; i++) fill(-w / 2 + (i + 0.5) * w / m, y, j * 7 + i + n % 5, high); } q.box(0, h - 0.04, 0, w, 0.04, d, c, 'grunge');
  };
  const casters = (y = 0) => { for (const u of [-1, 1]) for (const v of [-1, 1]) q.box(u * (w / 2 - 0.08), y, v * (d / 2 - 0.08), 0.05, 0.1, 0.09, BLACK); };
  const legs = (top: number, c = STEEL) => { for (const u of [-1, 1]) for (const v of [-1, 1]) q.box(u * (w / 2 - 0.06), 0, v * (d / 2 - 0.06), 0.045, top, 0.045, c); };
  const tap = (u: number, y: number) => { q.box(u, y, back + 0.1, 0.03, 0.24, 0.03, STEEL); q.box(u, y + 0.22, back + 0.19, 0.03, 0.03, 0.2, STEEL); for (const s of [-1, 1]) q.box(u + s * 0.1, y, back + 0.1, 0.05, 0.05, 0.05, s > 0 ? RED : BLUE); };
  const seat = (u: number, c: number, y = 0.44) => { q.box(u, y, 0.02, 0.46, 0.05, d * 0.72, c, 'grunge'); q.box(u, y + 0.06, back + 0.07, 0.45, Math.max(0.3, h - y - 0.06), 0.05, c, 'grunge', -0.1); };
  const papers = (u: number, y: number, v: number, m = 3) => { for (let i = 0; i < m; i++) { const [a, b] = q.at(u + (i % 2) * 0.03, v); k.box(a, y + i * 0.006, b, 0.22, 0.006, 0.3, PAPER, 'flat', { ry: YAW[f.faces] + i * 0.23 }); } };
  const phone = (u: number, y: number, v = 0) => { q.box(u, y, v, 0.2, 0.07, 0.22, BLACK); q.box(u, y + 0.075, v - 0.02, 0.24, 0.045, 0.06, 0x2a2d30); for (let i = 0; i < 9; i++) q.box(u - 0.045 + (i % 3) * 0.045, y + 0.07, v + 0.02 + Math.floor(i / 3) * 0.03, 0.025, 0.012, 0.02, PAPER); };
  const bottles = (y: number, m: number, v = 0) => { for (let i = 0; i < m; i++) { const u = -w / 2 + 0.12 + i * (w - 0.24) / Math.max(1, m - 1), [a, b] = q.at(u, v + ((i * 7) % 3 - 1) * 0.04), c = [0x6b4a24, 0x8f9a92, 0x3f5a4a, 0xb0a890][(i + n) % 4]; cyl(k, a, y, b, 0.035, 0.03, 0.12 + (i % 3) * 0.03, c, 'flat', 7); } };

  let m: RegExpExecArray | null;
  // ---- beds and what stands by them ------------------------------------------------
  if ((m = /^bed (\d)/.exec(K))) {
    const no = +m[1], id = f.room + no, dy = 0.42;
    q.box(0, 0.28, 0, w - 0.1, 0.06, d - 0.06, STEEL, 'grunge'); q.box(0, dy - 0.06, 0, w - 0.06, 0.06, d - 0.1, CREAM, 'grunge');
    { const [a, b] = q.at(0, 0); k.soft(a, dy, b, side ? d - 0.14 : w - 0.1, 0.17, side ? w - 0.1 : d - 0.14, 0x8d998f, 'fabric', 0.05); }
    q.box(0, 0.2, back + 0.03, w, 0.85, 0.05, CREAM, 'grunge'); q.box(0, 0.2, front - 0.03, w, 0.6, 0.05, CREAM, 'grunge'); q.box(0, 0.86, back + 0.03, w - 0.2, 0.07, 0.07, GREEN); q.box(0, 0.62, front - 0.03, w - 0.2, 0.06, 0.07, GREEN);
    for (const u of [-1, 1]) for (const v of [back + 0.12, front - 0.12]) { q.box(u * (w / 2 - 0.08), 0.06, v, 0.05, 0.36, 0.05, STEEL); q.box(u * (w / 2 - 0.08), 0, v, 0.05, 0.11, 0.11, BLACK); }
    for (const u of [-1, 1]) { q.box(u * (w / 2 - 0.02), 0.8, -0.1, 0.03, 0.03, 1.1, STEEL); for (let i = 0; i < 4; i++) q.box(u * (w / 2 - 0.02), 0.5, -0.6 + i * 0.34, 0.025, 0.32, 0.025, STEEL); }
    { const [a, b] = q.at(0, back + 0.34); k.soft(a, dy + 0.16, b, side ? 0.36 : 0.62, 0.12, side ? 0.62 : 0.36, 0xb9b39c, 'fabric', 0.05); }
    const [a, b] = q.at(0, 0.28); cloth(k, a, dy - 0.03, b, side ? 1.3 : w + 0.03, 0.24, side ? w + 0.03 : 1.3, [0x6f8a86, 0x7d8a72, 0x86796a][(no + (f.room === 'F' ? 1 : 0)) % 3], 0.04);
    { const [a2, b2] = q.at(0, -0.36); k.box(a2, dy + 0.19, b2, side ? 0.24 : w - 0.04, 0.025, side ? w - 0.04 : 0.24, SHEET, 'fabric'); }
    { const [a3, b3] = q.at(0, back + 0.03); k.box(a3, 2.24, b3, side ? 0.03 : 0.42, 0.42, side ? 0.42 : 0.03, 0x35564a, 'glow'); const [a4, b4] = q.at(0, back + 0.052); if (no === 1) q.box(0, 2.31, back + 0.05, 0.06, 0.28, 0.008, 0x0c1512); else digits(k, f.faces, a4, 2.45, b4, 0.3, String(no), 0x0c1512); q.box(0, 1.28, back + 0.03, w - 0.1, 0.12, 0.09, CREAM, 'grunge'); q.box(-0.3, 1.31, back + 0.09, 0.05, 0.05, 0.03, RED); }
    q.box(0.2, 0.42, front + 0.0, 0.24, 0.3, 0.02, WOOD); q.box(0.2, 0.43, front + 0.012, 0.2, 0.25, 0.012, PAPER);
    if (RIBBONS.has(id)) { q.box(-0.32, 0.44, front, 0.09, 0.3, 0.07, 0xc0261c, 'fabric'); for (const s of [-1, 1]) { q.box(-0.32 + s * 0.11, 0.62, front + 0.03, 0.2, 0.13, 0.04, 0xc0261c, 'fabric', 0, s * 0.35); q.box(-0.32 + s * 0.05, 0.24, front + 0.035, 0.06, 0.28, 0.02, 0xa8221a, 'fabric', 0, s * 0.14); } }
    return;
  }
  if (/^locker \d/.test(K)) { cabinet(CREAM, h, 3, 1); if (n % 2) { cyl(k, ...(([a, b]) => [a, h, b] as const)(q.at(-0.15, 0)), 0.04, 0.035, 0.11, 0x9fb0b0, 'flat', 8); papers(0.15, h, 0.05, 1); } else { q.box(0.12, h, 0, 0.16, 0.05, 0.22, BLUE); const [a, b] = q.at(-0.18, 0); k.soft(a, h, b, 0.16, 0.14, 0.12, 0x9a5a3c, 'fabric', 0.03); } return; }
  if (/^curtain \d/.test(K)) {
    // A rail over the side of the bed, and the curtain pushed together at its end.
    const [a, b] = q.at(0, 0); k.curtain(a, 0.34, b, Math.max(x1 - x0, z1 - z0) - 0.04, 1.84, 0x6f8f86, 6); q.box(0, 2.2, -0.42, 0.03, 0.03, 2.4, STEEL); q.box(0, 2.2, 0.74, 0.02, 1.0, 0.02, STEEL); return;
  }
  if (/linked seats|visitor chairs/.test(K)) { const m2 = Math.max(2, Math.round(w / 0.56)); q.box(0, 0.36, 0, w - 0.1, 0.05, 0.05, DARK); for (const u of [-1, 1]) q.box(u * (w / 2 - 0.14), 0, 0, 0.05, 0.38, d - 0.15, DARK); for (let i = 0; i < m2; i++) seat(-w / 2 + (i + 0.5) * w / m2, [0x5a7a76, 0x5a7a76, 0x8a6a3a][(i + n) % 3], 0.42); return; }
  if (/wheelchair rack/.test(K)) { for (let i = 0; i < 3; i++) { const u = -w / 2 + 0.28 + i * (w - 0.56) / 2; for (const v of [-0.12, 0.16]) { const [a, b] = q.at(u, v); cyl(k, a - 0, 0.29, b, 0.28, 0.28, 0.035, BLACK, 'flat', 12, 1, 1, { ry: YAW[f.faces], rz: Math.PI / 2 }); } q.box(u, 0.3, 0, 0.2, 0.5, 0.42, 0x2d4a5a, 'fabric'); q.box(u, 0.98, -0.2, 0.24, 0.05, 0.05, BLACK); } q.box(0, 0.9, back + 0.03, w, 0.05, 0.05, STEEL); return; }
  if (/wheelchair/.test(K)) {
    for (const u of [-1, 1]) { const [a, b] = q.at(u * (Math.min(w, 0.7) / 2 - 0.05), -0.08); cyl(k, a, 0.3, b, 0.3, 0.3, 0.04, BLACK, 'flat', 14, 1, 1, { ry: YAW[f.faces], rz: Math.PI / 2 }); cyl(k, a, 0.3, b, 0.06, 0.06, 0.06, STEEL, 'flat', 8, 1, 1, { ry: YAW[f.faces], rz: Math.PI / 2 }); q.box(u * 0.24, 0, 0.3, 0.04, 0.12, 0.12, BLACK); q.box(u * 0.27, 0.66, 0.02, 0.05, 0.04, 0.36, BLACK); q.box(u * 0.25, 0.92, -0.32, 0.04, 0.04, 0.14, BLACK); q.box(u * 0.14, 0.1, 0.4, 0.14, 0.02, 0.14, STEEL); q.box(u * 0.2, 0.12, 0.34, 0.025, 0.36, 0.025, STEEL); }
    q.box(0, 0.46, 0.02, 0.46, 0.06, 0.42, 0x2d4a5a, 'fabric'); q.box(0, 0.5, -0.22, 0.46, 0.44, 0.04, 0x2d4a5a, 'fabric'); return;
  }
  if (/chair stack/.test(K)) { for (let i = 0; i < 7; i++) q.box(-w / 2 + 0.2 + i * (w - 0.4) / 6, 0.03, 0, 0.09, h - 0.1 - (i % 3) * 0.05, d - 0.08, i % 2 ? 0x7a6a4a : 0x6a5a40, 'grunge', 0, 0.06); q.box(0, 0.72, front - 0.03, w - 0.1, 0.05, 0.02, RED); return; }
  if (/chair/.test(K)) { seat(0, /arm/.test(K) ? 0x6b4a3a : /writing/.test(K) ? BLACK : 0x5a7a76); for (const u of [-1, 1]) for (const v of [-1, 1]) q.box(u * 0.19, 0, v * (d * 0.3), 0.03, 0.45, 0.03, STEEL); if (/arm/.test(K)) for (const u of [-1, 1]) q.box(u * (w / 2 - 0.05), 0.3, 0, 0.1, 0.34, d - 0.1, 0x6b4a3a, 'fabric'); return; }
  if (/stool|^step$/.test(K)) { if (K === 'step') { q.box(0, 0, 0, w - 0.06, h - 0.03, d - 0.06, STEEL, 'grunge'); q.box(0, h - 0.03, 0, w, 0.03, d, BLACK); } else { const [a, b] = q.at(0, 0); cyl(k, a, h - 0.07, b, 0.19, 0.19, 0.07, 0x4a4038, 'fabric', 12); cyl(k, a, 0.05, b, 0.03, 0.03, h - 0.1, STEEL); for (const r of [0.3, 1.87]) k.box(a, 0, b, 0.4, 0.05, 0.05, DARK, 'flat', { ry: r }); } return; }
  // ---- water --------------------------------------------------------------------
  if (/sink|basin/.test(K)) {
    cabinet(CREAM, h, 1, Math.max(1, Math.round(w / 0.55))); const u = w > 1.4 ? -w / 4 : 0; q.box(u, h - 0.02, 0.02, Math.min(0.62, w - 0.2), 0.03, d - 0.24, 0xb9bcb2); q.box(u, h + 0.005, 0.02, Math.min(0.52, w - 0.3), 0.012, d - 0.34, 0x566064); tap(u, h);
    q.box(0, h, back + 0.015, w, 0.5, 0.02, 0x8fa39b, 'tiles'); if (/tray/.test(K)) { for (let i = 0; i < 3; i++) q.box(0.32, h + i * 0.03, 0.03, 0.42, 0.02, 0.32, [0x7a5a38, 0x5d7a6c, 0x7a5a38][i]); }
    if (/wall phone/.test(K)) { q.box(w / 2 - 0.3, 1.25, back + 0.07, 0.2, 0.28, 0.1, 0xb0a890); q.box(w / 2 - 0.37, 1.24, back + 0.15, 0.06, 0.26, 0.07, BLACK); } if (/tea/.test(K)) { bottles(h, 3, 0.1); } return;
  }
  if (/cooler/.test(K)) { q.box(0, 0, 0, w - 0.1, h - 0.36, d - 0.1, CREAM, 'grunge'); const [a, b] = q.at(0, 0); cyl(k, a, h - 0.36, b, 0.15, 0.17, 0.36, 0x7fa6b4, 'flat', 10); q.box(0, 0.66, front - 0.04, 0.24, 0.16, 0.06, DARK); q.box(-0.05, 0.76, front, 0.04, 0.04, 0.05, BLUE); q.box(0.05, 0.76, front, 0.04, 0.04, 0.05, RED); return; }
  if (/drinks machine/.test(K)) { q.box(0, 0, 0, w, h, d - 0.02, 0x6a2a2a, 'grunge'); q.box(-0.12, 0.62, front - 0.01, w - 0.42, 1.05, 0.03, GLASS); for (let j = 0; j < 4; j++) for (let i = 0; i < 5; i++) q.box(-0.12 + (i - 2) * 0.14, 0.68 + j * 0.26, front + 0.005, 0.07, 0.17, 0.015, BOOKS[(i + j * 2) % 6]); q.box(w / 2 - 0.13, 0.9, front, 0.12, 0.36, 0.02, DARK); q.box(-0.12, 0.2, front, 0.6, 0.2, 0.03, BLACK); return; }
  if (/lift/.test(K)) {
    q.box(0, 0, back + 0.05, w, 2.5, 0.06, 0x7d8480, 'grunge'); for (const s of [-1, 1]) { q.box(s * 0.36, 0.02, back + 0.1, 0.7, 2.08, 0.04, STEEL, 'grunge'); q.box(s * 0.78, 0, back + 0.1, 0.1, 2.25, 0.12, 0x5d6664); q.box(s * 0.36, 1.1, back + 0.125, 0.16, 0.6, 0.012, GLASS); } q.box(0, 2.14, back + 0.1, 1.66, 0.12, 0.12, 0x5d6664); q.box(0, 2.28, back + 0.12, 0.42, 0.16, 0.06, BLACK); q.box(0.98, 1.1, back + 0.1, 0.12, 0.24, 0.04, 0xb0a890); q.box(0.98, 1.17, back + 0.125, 0.04, 0.04, 0.02, RED);
    q.box(0, 1.38, back + 0.14, 0.42, 0.3, 0.012, PAPER); for (let i = 0; i < 3; i++) q.box(0, 1.58 - i * 0.07, back + 0.148, 0.32 - i * 0.04, 0.02, 0.006, 0x3a3630);
    q.box(1.18, 0.12, 0.05, 0.5, 0.05, 0.5, STEEL); q.box(1.42, 0.12, 0.05, 0.04, 0.8, 0.5, STEEL); for (const [u, c, y, t] of [[1.14, 0x33485e, 0.17, 0.3], [1.16, 0x6b2f2c, 0.47, 0.22]] as const) { const [a, b] = q.at(u, 0.05); k.soft(a, y, b, 0.42, t, 0.44, c, 'fabric', 0.05); } return;
  }
  // ---- things on wheels -------------------------------------------------------------
  if (/gurney|spare stretcher/.test(K)) { const l = Math.max(w, d), X = w >= d, bx = (u: number, y: number, v: number, a: number, b: number, c: number, col: number, fin: 'flat' | 'grunge' | 'fabric' = 'flat') => X ? q.box(u, y, v, a, b, c, col, fin) : q.box(v, y, u, c, b, a, col, fin); bx(0, 0.6, 0, l - 0.05, 0.05, 0.6, STEEL); bx(0, 0.65, 0, l - 0.12, h - 0.685, 0.56, 0x4f5a5e, 'fabric'); bx(-l / 2 + 0.28, h - 0.035, 0, 0.34, 0.1, 0.44, 0xb9b39c, 'fabric'); bx(0.25, h - 0.035, 0, l * 0.5, 0.035, 0.6, SHEET, 'fabric'); for (const s of [-1, 1]) { bx(0, h + 0.03, s * 0.3, l * 0.6, 0.03, 0.03, STEEL); for (const u of [-1, 1]) { bx(u * (l / 2 - 0.22), 0.1, s * 0.25, 0.04, 0.52, 0.04, STEEL); bx(u * (l / 2 - 0.22), 0, s * 0.25, 0.12, 0.12, 0.05, BLACK); } } return; }
  if (/trolley|cart/.test(K)) {
    casters(); const top = h - 0.02;
    if (/laundry|linen|returns/.test(K)) { q.box(0, 0.12, 0, w - 0.08, 0.05, d - 0.08, STEEL); for (const u of [-1, 1]) for (const v of [-1, 1]) q.box(u * (w / 2 - 0.05), 0.1, v * (d / 2 - 0.05), 0.035, top - 0.1, 0.035, STEEL); const [a, b] = q.at(0, 0); k.soft(a, 0.18, b, side ? d - 0.14 : w - 0.14, top - 0.36, side ? w - 0.14 : d - 0.14, /returns/.test(K) ? 0x6a5a40 : 0x5a6f7a, 'fabric', 0.06); cloth(k, a, top - 0.19, b, side ? d - 0.2 : w - 0.2, 0.2, side ? w - 0.2 : d - 0.2, SHEET, 0.07); q.box(0, top, back + 0.04, w - 0.1, 0.03, 0.03, STEEL); return; }
    for (const y of [0.16, h * 0.55, h - 0.05]) q.box(0, y, 0, w - 0.06, 0.03, d - 0.06, STEEL, 'grunge'); for (const u of [-1, 1]) for (const v of [-1, 1]) q.box(u * (w / 2 - 0.05), 0.1, v * (d / 2 - 0.05), 0.03, h - 0.1, 0.03, STEEL); bottles(h - 0.02, 4); q.box(0, 0.19, 0, w * 0.6, 0.2, d * 0.6, 0x5b7a88, 'grunge'); q.box(w * 0.12, h * 0.55 + 0.03, 0, w * 0.4, 0.14, d * 0.6, 0xb0a890, 'grunge'); q.box(0, h + 0.02, back + 0.02, w - 0.1, 0.03, 0.03, STEEL); return;
  }
  // ---- bins and baskets ----------------------------------------------------------------
  if (/bin$|^bin|hamper|basket/.test(K)) { const c = /blue/.test(K) ? 0x3f5f80 : /red/.test(K) ? 0x86332a : /paper/.test(K) ? 0x4a6377 : /sorting/.test(K) ? 0x8a7348 : 0x4a544e, a = side ? d : w, b = side ? w : d; k.rings(x, 0, z, [[0, a * 0.72, b * 0.72], [h * 0.86, a * 0.92, b * 0.92], [h * 0.88, a * 0.98, b * 0.98], [h * 0.95, a * 0.98, b * 0.98], [h, a * 0.6, b * 0.6]], c, 'grunge', 0.25); if (/hamper|basket|pillow/.test(K)) cloth(k, x, h * 0.86, z, a * 0.76, h * 0.18, b * 0.76, SHEET, 0.07); return; }
  // ---- standing screens and curtains ------------------------------------------------------
  if (/screen rack|folding screen/.test(K)) { const m2 = Math.max(2, Math.round(w / 0.5)); for (let i = 0; i < m2; i++) { const u = -w / 2 + (i + 0.5) * w / m2, r = i % 2 ? 0.22 : -0.22; q.box(u, 0.14, r * 0.4, w / m2 - 0.06, h - 0.22, 0.02, 0x5f8a76, 'fabric'); for (const s of [-1, 1]) q.box(u + s * (w / m2 / 2 - 0.02), 0.04, r * 0.4, 0.03, h - 0.04, 0.03, STEEL); q.box(u, h - 0.05, r * 0.4, w / m2, 0.03, 0.03, STEEL); } return; }
  if (/folded curtain/.test(K)) { k.curtain(x, 0.28, z, Math.max(x1 - x0, z1 - z0) - 0.06, 1.7, 0x6f8f86, 5, { ry: YAW[f.faces] }); q.box(0, 2.0, 0, w + 0.5, 0.03, 0.03, STEEL); return; }
  // ---- on the wall ------------------------------------------------------------------------
  if (/fuse box/.test(K)) { q.box(0, 0.95, back + 0.07, w, 0.8, 0.12, 0x5d6664, 'grunge'); q.box(-w / 2 + 0.02, 0.98, back + 0.32, 0.03, 0.74, 0.44, 0x6f7a76, 'grunge'); q.box(0, 1.0, back + 0.135, w - 0.12, 0.68, 0.01, 0x1d2224); q.box(0, 1.75, back + 0.05, 0.08, 1.45, 0.06, DARK); q.box(0.05, 0.1, back + 0.05, 0.06, 0.86, 0.06, DARK); q.box(0, 1.56, back + 0.145, 0.3, 0.08, 0.01, YELLOW); return; }
  if (/hose cabinet/.test(K)) { q.box(0, 0.7, 0, w, 0.7, d, RED, 'grunge'); q.box(0, 0.78, front, w - 0.14, 0.52, 0.02, 0x2a1614); const [a, b] = q.at(0, front + 0.005); cyl(k, a, 1.04, b, 0.17, 0.17, 0.02, 0xa8a08a, 'flat', 14, 1, 1, { ry: YAW[f.faces], rx: Math.PI / 2 }); return; }
  if (/notice|call board|route board|ticket display|frame$/.test(K) && !/walker/.test(K)) {
    const y = Math.max(0.85, h - 1.0), t = h - y; if (/case|display/.test(K) || /call/.test(K)) { q.box(0, 0, back + (d - 0.1) / 2, w, 0.8, d - 0.1, PINE, 'grunge'); q.box(0, 0.8, back + (d - 0.1) / 2, w, 0.04, d - 0.08, CREAM, 'grunge'); }
    q.box(0, y, back + 0.05, w, t, 0.06, WOOD, 'planks'); q.box(0, y + 0.05, back + 0.085, w - 0.1, t - 0.1, 0.012, /display/.test(K) ? BLACK : 0x7a6444, 'grunge'); const m2 = Math.floor((w - 0.16) / 0.27); for (let i = 0; i < m2; i++) for (let j = 0; j < 2; j++) if ((i * 3 + j + n) % 4) q.box(-w / 2 + 0.2 + i * 0.27, y + 0.1 + j * (t - 0.1) / 2 + ((i * 5 + j) % 3) * 0.02, back + 0.095, 0.19, 0.26 - (i % 2) * 0.05, 0.006, [PAPER, 0xb9b48e, 0xb59a6a, PAPER][(i + j) % 4], 'flat', 0, ((i + j) % 3 - 1) * 0.05); return;
  }
  if (/return slot/.test(K)) { q.box(0, 0.5, 0, w, 0.5, d, STEEL, 'grunge'); q.box(0, 0.62, front, w - 0.2, 0.2, 0.02, BLACK); return; }
  if (/^wall phone|ward phone/.test(K)) { if (/ward/.test(K)) { cabinet(PINE, h, 2, 2); phone(-0.2, h, 0.05); papers(0.25, h, 0.05, 2); } else { q.box(0, 0.95, 0, 0.3, 0.42, d - 0.06, 0xb0a890); q.box(-0.09, 0.98, front - 0.02, 0.07, 0.32, 0.08, BLACK); q.box(0, 0.7, 0, w * 0.6, 0.03, d, WOOD); } return; }
  if (/coat|raincoat/.test(K)) { q.box(0, h, back + 0.06, w, 0.06, 0.06, WOOD); for (const u of [-1, 1]) q.box(u * (w / 2 - 0.03), 0, 0, 0.05, h, 0.05, WOOD); const m2 = Math.round(w / 0.26); for (let i = 0; i < m2; i++) if ((i + n) % 5) { const [a, b] = q.at(-w / 2 + (i + 0.5) * w / m2, 0.02), c = [0x33485e, YELLOW, 0x4a4038, 0x6b2f2c, 0x5c6b3a][(i + n) % 5]; const long = 0.86 + (i % 2) * 0.12, r = (t: number, u: number, v: number): [number, number, number] => [t, side ? v : u, side ? u : v]; k.rings(a, h - 0.04 - long, b, [r(0, 0.25, 0.2), r(long * 0.7, 0.2, 0.16), r(long * 0.88, 0.22, 0.14), r(long, 0.07, 0.07)], c, 'fabric', 0.3); for (const s of [-1, 1]) q.box(-w / 2 + (i + 0.5) * w / m2 + s * 0.105, h - 0.72, 0.03, 0.055, 0.56, 0.08, c, 'fabric', 0, s * 0.06); } q.box(0, 0.12, 0, w - 0.08, 0.04, d - 0.06, WOOD, 'planks'); for (let i = 0; i < 3; i++) q.box(-w / 3 + i * w / 3, 0.16, 0.02, 0.1, 0.09, 0.26, BLACK); return; }
  // ---- tall and shut -------------------------------------------------------------------
  if (/locker/.test(K)) { const m2 = Math.max(2, Math.round(w / 0.45)); q.box(0, 0, 0, w, h, d - 0.04, 0x55686a, 'grunge'); for (let i = 0; i < m2; i++) { const u = -w / 2 + (i + 0.5) * w / m2; q.box(u, 0.08, front - 0.02, w / m2 - 0.03, h - 0.14, 0.03, 0x66797a, 'grunge'); for (let j = 0; j < 4; j++) q.box(u, h - 0.34 + j * 0.05, front, w / m2 - 0.16, 0.018, 0.012, BLACK); q.box(u + w / m2 / 2 - 0.07, h * 0.52, front, 0.03, 0.12, 0.03, STEEL); } return; }
  if (/fridge/.test(K)) { q.box(0, 0.05, 0, w - 0.02, h - 0.05, d - 0.04, 0xa7a898, 'grunge'); q.box(0, 0.62, front, w - 0.02, 0.015, 0.02, BLACK); for (const y of [0.8, 0.36]) q.box(-w / 2 + 0.09, y, front + 0.02, 0.03, 0.24, 0.05, STEEL); q.box(0.1, 1.35, front + 0.005, 0.18, 0.22, 0.01, PAPER); q.box(-0.12, 1.5, front + 0.005, 0.1, 0.1, 0.01, YELLOW); return; }
  if (/medicine cupboard/.test(K)) { cabinet(CREAM, 1, 2, 3); q.box(0, 1, back + 0.2, w, h - 1, 0.36, CREAM, 'grunge'); for (const s of [-1, 1]) { q.box(s * w / 4, 1.05, back + 0.385, w / 2 - 0.05, h - 1.11, 0.02, GLASS); q.box(s * 0.05, 1.35, back + 0.4, 0.02, 0.16, 0.03, STEEL); } for (let j = 0; j < 3; j++) for (let i = 0; i < 9; i++) if ((i * 5 + j) % 4) q.box(-w / 2 + 0.14 + i * (w - 0.28) / 8, 1.07 + j * 0.27, back + 0.397, 0.08, 0.13, 0.006, [0x8f9a92, 0x6b4a24, PAPER, 0x7a8f9a][(i + j) % 4]); q.box(0, h - 0.02, back + 0.2, 0.2, 0.2, 0.02, RED); return; }
  if (/file|record|visitor|drawers|dressing cabinet|sterile|slots|pigeonholes|key cabinet|radio rack/.test(K)) {
    if (/slots|pigeonholes|sterile/.test(K)) { shelves(PINE, 4, (u, y, i, high) => { if (i % 3) q.box(u, y, 0.02, 0.22, 0.04 + (i % 4) * 0.03, d - 0.16, i % 2 ? PAPER : 0xb0a890); }); return; }
    if (/key cabinet/.test(K)) { cabinet(PINE, 0.85, 2, 2); q.box(0, 0.95, back + 0.1, w - 0.1, 0.55, 0.14, STEEL, 'grunge'); q.box(0, 1.0, back + 0.18, w - 0.2, 0.45, 0.012, 0x3a342a); for (let i = 0; i < 12; i++) if (i % 4) { q.box(-w / 2 + 0.2 + (i % 6) * (w - 0.4) / 5, 1.05 + Math.floor(i / 6) * 0.2, back + 0.19, 0.02, 0.1, 0.012, 0xa88a4a); q.box(-w / 2 + 0.2 + (i % 6) * (w - 0.4) / 5, 1.13 + Math.floor(i / 6) * 0.2, back + 0.19, 0.05, 0.05, 0.014, [RED, GREEN, BLUE][i % 3]); } return; }
    if (/radio/.test(K)) { q.box(0, 0, 0, w, h, d - 0.05, DARK, 'grunge'); for (let j = 0; j < 5; j++) { q.box(0, 0.15 + j * 0.3, front - 0.02, w - 0.08, 0.25, 0.03, [0x3b4648, 0x2b3032][j % 2]); for (let i = 0; i < 5; i++) q.box(-w / 2 + 0.16 + i * 0.13, 0.25 + j * 0.3, front, 0.05, 0.05, 0.03, i % 2 ? 0xb0a890 : 0x7a8480); } return; }
    const rows = h > 1.4 ? 4 : 3; cabinet(/record|visitor|file/.test(K) ? 0x66736f : PINE, h, rows, Math.max(1, Math.round(w / 0.6))); if (h < 1.45) { papers(-w * 0.2, h, 0, 4); q.box(w * 0.22, h, 0, 0.22, 0.13, 0.28, 0x7a6a4a, 'grunge'); } else for (let i = 0; i < 2; i++) q.box((i - 0.5) * w * 0.4, h, 0, w * 0.34, 0.22, d * 0.6, 0x8f7f63, 'grunge'); return;
  }
  // ---- open shelves -------------------------------------------------------------------------
  if (/shelf|rack|towels|glove boxes|forms|cups|stand$|packets|charts/.test(K) && !/umbrella|oxygen|cooker/.test(K)) {
    if (/ramp|transfer boards/.test(K)) { for (let i = 0; i < 4; i++) q.box(0, 0.04, back + 0.1 + i * 0.12, w - 0.1 - i * 0.06, h - 0.06 - i * 0.12, 0.05, i % 2 ? 0x8a6f2e : 0x6a706c, 'grunge', -0.1); q.box(0, 0.9, back + 0.04, w, 0.05, 0.06, DARK); return; }
    const kind = /towel|blanket|pillow|linen/.test(K) ? 0 : /chart|book|forms|paper|leaflet/.test(K) ? 1 : 2;
    shelves(kind === 1 ? WOOD : PINE, Math.max(2, Math.round(h / 0.4)), (u, y, i, high) => { const [a, b] = q.at(u, 0.02);
      if (kind === 0) { for (let j = 0; j < Math.max(1, Math.floor((high - 0.05) / 0.09)) - (i % 2); j++) k.soft(a, y + j * 0.085, b, side ? d - 0.16 : 0.27, 0.08, side ? 0.27 : d - 0.16, [SHEET, 0x7d958e, 0x9a8f7a][(i + j) % 3], 'fabric', 0.02); }
      else if (kind === 1) { for (let j = 0; j < 4; j++) q.box(u - 0.1 + j * 0.06, y, 0.02, 0.045, Math.min(high - 0.06, 0.26) - (j % 2) * 0.03, d - 0.16, BOOKS[(i + j * 2) % 6]); }
      else if (i % 4) q.box(u, y, 0.02, 0.2 + (i % 2) * 0.04, Math.min(high - 0.08, 0.12 + (i % 3) * 0.06), d - 0.18, [0xb0a890, 0x5b7a88, 0x8f7f63, 0x7a3a30][i % 4], 'grunge'); });
    return;
  }
  // ---- tables and desks ---------------------------------------------------------------------
  if (/nurses desk/.test(K)) {
    // Two people sat here back to back. The lamp and the screen still face the empty chairs.
    q.box(0, 0.06, 0, w - 0.16, h - 0.14, d - 0.2, PINE, 'grunge'); q.box(0, h - 0.06, 0, w, 0.06, d, CREAM, 'grunge'); q.box(0, h, 0.525, 0.05, 0.28, d - 1.35, WOOD, 'planks'); q.box(0, h + 0.28, 0.525, 0.22, 0.035, d - 1.29, WOOD, 'planks');
    for (const s of [-1, 1]) { for (let i = 0; i < 5; i++) { q.box(s * (w / 2 - 0.085), 0.12, -d / 2 + 0.36 + i * (d - 0.72) / 4, 0.02, 0.66, 0.42, 0x64756a, 'grunge'); q.box(s * (w / 2 - 0.07), 0.6, -d / 2 + 0.36 + i * (d - 0.72) / 4, 0.03, 0.025, 0.14, STEEL); } q.box(s * 0.32, h, -0.2, 0.06, 0.1, 0.12, BLACK); q.box(s * 0.32, h + 0.08, -0.2, 0.05, 0.3, 0.42, 0x24282b); q.box(s * 0.35, h + 0.1, -0.2, 0.01, 0.25, 0.37, 0x2f4448); q.box(s * 0.44, h, -0.2, 0.12, 0.02, 0.34, 0x3a3f42); }
    phone(-0.36, h, 0.55); papers(0.36, h, 0.3, 5); papers(-0.36, h, -0.75, 3); papers(0.34, h, 0.95, 2); { const [a, b] = q.at(0.36, 0.62); cyl(k, a, h, b, 0.045, 0.04, 0.1, 0x9a5a3c, 'flat', 9); } q.box(-0.34, h, 1.0, 0.24, 0.08, 0.3, 0x33485e, 'grunge'); q.box(0, h + 0.315, 0.8, 0.14, 0.16, 0.2, 0x8a7a4a); return;
  }
  if (/ward table/.test(K)) { // The middle of a ward: charts on one side, dressings on the other, a drip stand at each end.
    const X = w > d, l = X ? w : d; legs(h - 0.05); q.box(0, h - 0.05, 0, w, 0.05, d, CREAM, 'grunge'); q.box(0, 0.22, 0, w - 0.08, 0.03, d - 0.08, STEEL, 'grunge'); const put = (t: number, s: number) => (X ? [t, s] : [s, t]) as [number, number];
    for (let i = 0; i < 4; i++) { const [a, b] = put(-l / 2 + 0.3 + i * (l - 0.6) / 3, 0); q.box(a, 0.25, b, 0.3, 0.22 + (i % 2) * 0.1, 0.3, [0xb0a890, 0x5b7a88, 0x8f7f63, 0x5b7a88][i], 'grunge'); }
    { const [a, b] = put(-l * 0.3, 0); papers(a, h, b, 4); } { const [a, b] = put(l * 0.02, 0); q.box(a, h, b, 0.34, 0.03, 0.3, STEEL); q.box(a, h + 0.03, b, 0.2, 0.07, 0.16, PAPER); } { const [a, b] = put(l * 0.3, 0); for (let i = 0; i < 3; i++) { const [c, e] = q.at(a + (i - 1) * 0.12, b + (i % 2) * 0.1); cyl(k, c, h, e, 0.035, 0.03, 0.14, [0x6b4a24, 0x8f9a92, 0x3f5a4a][i], 'flat', 7); } } return;
  }
  if (/exam (couch|table)|sleeping bench|cot$/.test(K)) { legs(h - 0.12); q.box(0, h - 0.16, 0, w - 0.04, 0.06, d - 0.04, STEEL); const [a, b] = q.at(0, 0); k.soft(a, h - 0.11, b, side ? d - 0.06 : w - 0.06, 0.11, side ? w - 0.06 : d - 0.06, /sleeping/.test(K) ? 0x6a5a46 : 0x4a6a6a, 'fabric', 0.04); const [c, e] = q.at(-w / 2 + 0.26, 0); k.soft(c, h, e, side ? 0.5 : 0.32, 0.12, side ? 0.32 : 0.5, 0xb9b39c, 'fabric', 0.05); if (/sleeping|cot/.test(K)) { const [g, i] = q.at(0.3, 0); cloth(k, g, h - 0.08, i, side ? d + 0.02 : 1, 0.13, side ? 1 : d + 0.02, 0x7a5f58, 0.05); } else q.box(0.1, h, 0, w * 0.6, 0.012, d - 0.2, PAPER); return; }
  if (/^bench|folding bench|bag bench|boot bench/.test(K)) { const y = Math.min(h, 0.46); if (h > 0.7 && !/folding/.test(K)) q.box(0, 0.52, back + 0.05, w, h - 0.52, 0.05, WOOD, 'planks', -0.08); for (let i = 0; i < 3; i++) q.box(0, y - 0.04, back + 0.12 + i * (d - 0.2) / 3 + 0.04, w, 0.04, (d - 0.24) / 3, /boot/.test(K) ? 0xa08558 : WOOD, 'planks'); for (const u of [-1, 1]) q.box(u * (w / 2 - 0.12), 0, 0, 0.06, y - 0.03, d - 0.12, DARK); if (/bag/.test(K)) { const [a, b] = q.at(0.15, 0); k.soft(a, y, b, 0.4, 0.3, 0.3, 0x6b2f2c, 'fabric', 0.08); } if (/boot/.test(K)) for (let i = 0; i < 2; i++) for (const s of [-1, 1]) { const u = -0.18 + i * 0.36 + s * 0.06; q.box(u, 0, -0.04, 0.09, 0.28, 0.12, BLACK, 'grunge'); q.box(u, 0, 0.05, 0.09, 0.1, 0.26, BLACK, 'grunge'); } if (/folding/.test(K)) { const [a, b] = q.at(-w / 2 + 0.26, 0); k.folded(a, y, b, side ? 0.5 : 0.46, side ? 0.46 : 0.5, [SHEET, 0x7d958e, SHEET, 0x9a8f7a, SHEET], 5); } return; }
  if (/ironing/.test(K)) { q.box(0, h - 0.05, 0, w, 0.05, d * 0.7, 0x7d958e, 'fabric'); for (const s of [-1, 1]) q.box(0, 0.42, 0, w * 0.8, 0.03, 0.04, STEEL, 'flat', 0, s * 0.62); q.box(w * 0.3, h, 0, 0.24, 0.12, 0.12, BLUE); return; }
  if (/camera console/.test(K)) { cabinet(DARK, 0.78, 2, 3); q.box(0, 0.78, back + 0.25, w - 0.1, h + 0.25 - 0.78, 0.3, 0x2b3032, 'grunge'); for (let j = 0; j < 2; j++) for (let i = 0; i < 3; i++) { q.box((i - 1) * w * 0.3, 0.84 + j * 0.24, back + 0.41, w * 0.27, 0.21, 0.02, BLACK); q.box((i - 1) * w * 0.3, 0.86 + j * 0.24, back + 0.422, w * 0.23, 0.17, 0.006, (i + j) % 3 ? 0x35525a : 0x141a1c); } q.box(0, 0.79, 0.24, w * 0.6, 0.03, 0.18, 0x3a3f42); return; }
  if (/desk|counter|console|printer|switchboard|sign-in|fax|gun drawer|battery|waste cabinet|cooker|kettle|alarm|meal|instrument|returned trays|dispenser|packets/.test(K)) {
    cabinet(/counter|desk/.test(K) ? WOOD : PINE, h, /desk|counter/.test(K) ? 3 : 2, Math.max(1, Math.round(w / 0.7)));
    if (/switchboard/.test(K)) { q.box(-0.3, h, -0.18, 0.9, 0.42, 0.24, 0x3b4648, 'grunge', -0.12); for (let j = 0; j < 4; j++) for (let i = 0; i < 9; i++) q.box(-0.68 + i * 0.095, h + 0.06 + j * 0.085, -0.03 - j * 0.012, 0.035, 0.035, 0.02, (i * j + i) % 5 ? 0x7a8480 : RED); phone(0.42, h, 0.05); papers(-0.35, h, 0.22, 3); q.box(0.78, h, 0, 0.12, 0.1, 0.12, RED); }
    else if (/printer|fax/.test(K)) { q.box(0, h, 0, w * 0.6, 0.26, d * 0.6, 0xb0a890, 'grunge'); q.box(0, h + 0.1, d * 0.31, w * 0.42, 0.05, 0.05, BLACK); q.box(0, h + 0.05, d * 0.36, w * 0.36, 0.012, 0.2, PAPER); }
    else if (/cooker/.test(K)) { const [a, b] = q.at(0, 0); cyl(k, a, h, b, 0.17, 0.19, 0.24, 0xb9b3a0, 'flat', 14); cyl(k, a, h + 0.24, b, 0.1, 0.18, 0.05, DARK, 'flat', 12); }
    else if (/kettle/.test(K)) { const [a, b] = q.at(0, 0); cyl(k, a, h, b, 0.1, 0.07, 0.2, STEEL, 'flat', 12); cyl(k, a, h + 0.2, b, 0.03, 0.02, 0.03, BLACK); bottles(h, 2, 0.18); }
    else if (/alarm/.test(K)) { q.box(0, h, 0, 0.2, 0.12, 0.09, 0x3a4a3a); q.box(0, h + 0.03, 0.05, 0.14, 0.06, 0.01, 0x8fd08a); }
    else if (/meal/.test(K)) { for (const u of [-0.24, 0.2]) { const [a, b] = q.at(u, 0.05); cyl(k, a, h, b, 0.12, 0.09, 0.03, 0xb9b3a0, 'flat', 12); } q.box(0.0, h, -0.14, 0.2, 0.09, 0.14, 0x9a5a3c); }
    else if (/trays/.test(K)) for (let i = 0; i < 6; i++) q.box(-0.4 + (i % 2) * 0.75, h + Math.floor(i / 2) * 0.035, 0, 0.44, 0.02, 0.32, i % 3 ? 0x7a5a38 : GREEN);
    else if (/battery/.test(K)) for (let i = 0; i < 4; i++) q.box(-w / 2 + 0.18 + i * (w - 0.36) / 3, h, 0, 0.16, 0.2, 0.22, i % 2 ? 0x2f4a5a : BLACK);
    else if (/instrument/.test(K)) { q.box(-0.3, h, 0, 0.44, 0.03, 0.3, STEEL); bottles(h, 6, -0.25); q.box(0.45, h, 0.05, 0.3, 0.16, 0.24, 0xb0a890, 'grunge'); }
    else { papers(-w * 0.22, h, 0.02, 4); if (w > 1.2) { phone(w * 0.25, h, 0.02); q.box(0, h, -0.1, 0.12, 0.13, 0.1, DARK); } else q.box(w * 0.2, h, 0, 0.16, 0.12, 0.16, 0x7a5a38); }
    return;
  }
  // ---- the rest ---------------------------------------------------------------------------
  if (/plant/.test(K)) { plant(L, x, z, n % 2 === 0); L.colliders.pop(); return; }
  if (/oxygen/.test(K)) { for (const u of [-0.12, 0.12]) { const [a, b] = q.at(u, 0); cyl(k, a, 0.06, b, 0.1, 0.1, 1.05, u > 0 ? 0x5f6f66 : 0x7d8a86, 'grunge', 10); cyl(k, a, 1.11, b, 0.09, 0.04, 0.12, STEEL, 'flat', 8); cyl(k, a, 1.23, b, 0.03, 0.03, 0.1, 0xa88a4a, 'flat', 6); } q.box(0, 0.04, 0, w - 0.06, 0.04, d - 0.1, DARK); q.box(0, 0.75, 0.12, w - 0.1, 0.04, 0.02, DARK); q.box(0, 0, -0.18, 0.03, h - 0.1, 0.03, STEEL); return; }
  if (/umbrella/.test(K)) { k.rings(x, 0, z, [[0, 0.4, 0.5], [0.55, 0.42, 0.52]], DARK, 'grunge', 0.3); for (let i = 0; i < 4; i++) { const [a, b] = q.at(-0.15 + i * 0.1, ((i * 3) % 4 - 1.5) * 0.06); cyl(k, a, 0.1, b, 0.03, 0.045, 0.7 + (i % 2) * 0.08, BOOKS[i], 'fabric', 7, 1, 1, { rx: (i - 1.5) * 0.06 }); } return; }
  if (/tyres/.test(K)) { for (const [u, y] of [[-0.32, 0.38], [0.34, 0.38], [0, 0.94]] as const) { const [a, b] = q.at(u, 0); tyre(k, a, y, b, side ? 'x' : 'z'); } return; }
  if (/chocks/.test(K)) { for (let i = 0; i < 3; i++) { const u = -0.28 + i * 0.28; q.box(u, 0, 0, 0.22, 0.2 - (i % 2) * 0.03, 0.4, YELLOW, 'grunge', 0.12); q.box(u, 0.2, 0.05, 0.16, 0.12, 0.2, YELLOW, 'grunge', 0.2); } return; }
  if (/hose/.test(K)) { const [a, b] = q.at(0, 0); for (let i = 0; i < 3; i++) k.add(new THREE.TorusGeometry(0.34 - i * 0.09, 0.05, 6, 16), a, 0.58, b, 0x2f4a3a, 'flat', { ry: YAW[f.faces] }); q.box(0, 0, back + 0.05, 0.1, 1.0, 0.1, RED); return; }
  if (/boots/.test(K)) { for (let i = 0; i < 3; i++) for (const s of [-1, 1]) { const u = -0.27 + i * 0.27; q.box(u + s * 0.055, 0, -0.05, 0.09, 0.36, 0.12, BLACK, 'grunge'); q.box(u + s * 0.055, 0, 0.05, 0.09, 0.1, 0.26, BLACK, 'grunge'); } return; }
  if (/fan/.test(K)) { const [a, b] = q.at(0, 0); cyl(k, a, 0, b, 0.2, 0.2, 0.04, DARK, 'flat', 12); cyl(k, a, 0.04, b, 0.02, 0.02, 0.6, STEEL); k.add(new THREE.TorusGeometry(0.22, 0.015, 5, 18), a, 0.78, b, STEEL, 'flat', { ry: YAW[f.faces] }); for (let i = 0; i < 4; i++) q.box(0, 0.7, 0.01, 0.4, 0.12, 0.012, BLUE, 'flat', 0, i * Math.PI / 4); return; }
  if (/walker frame/.test(K)) { for (const u of [-1, 1]) { for (const v of [-1, 1]) q.box(u * 0.27, 0, v * 0.2, 0.03, h - 0.05, 0.03, STEEL); q.box(u * 0.27, h - 0.05, 0, 0.04, 0.04, 0.46, BLACK); } q.box(0, h - 0.25, 0.2, 0.54, 0.03, 0.03, STEEL); return; }
  if (/jack/.test(K)) { q.box(0, 0.1, 0, w - 0.1, 0.1, d - 0.3, RED, 'grunge'); casters(); q.box(w / 2 - 0.15, 0.2, 0, 0.05, 0.9, 0.05, STEEL, 'flat', 0, -0.35); return; }
  if (/charger/.test(K)) { q.box(0, 0, 0, w, h, d - 0.04, 0x4a5a4a, 'grunge'); for (let i = 0; i < 3; i++) { q.box(-w / 3 + i * w / 3, 0.7, front - 0.01, 0.22, 0.22, 0.03, BLACK); q.box(-w / 3 + i * w / 3, 1.0, front, 0.05, 0.05, 0.03, i === 1 ? 0x8fd08a : RED); } q.box(0, 0.2, front - 0.01, w - 0.2, 0.3, 0.03, DARK); return; }
  if (/cartons/.test(K)) { let u = -w / 2, i = 0; while (u < w / 2 - 0.25) { const cw = Math.min(w / 2 - u, 0.44 + (i % 2) * 0.12); let y = 0; for (let j = 0; y < h - 0.3 - (i % 3) * 0.22; j++) { const ch = 0.3 + ((i + j) % 3) * 0.06; q.box(u + cw / 2, y, 0, cw - 0.03 - j * 0.02, ch, d - 0.1 - (j % 2) * 0.06, [0x8f7f63, 0x7f7058, 0x96866a][(i + j) % 3], 'grunge'); q.box(u + cw / 2, y + ch * 0.4, front - 0.05, 0.16, 0.1, 0.012, PAPER); y += ch; } u += cw; i++; } return; }
  if (/folded stretcher/.test(K)) { q.box(0, 0.05, back + 0.12, w - 0.1, h - 0.1, 0.05, 0x5a6f4a, 'fabric'); for (const y of [0.1, h - 0.1]) q.box(0, y, back + 0.17, w, 0.05, 0.05, STEEL); return; }
  if (/shift/.test(K)) { cabinet(WOOD, h, 3, 3); papers(0, h, 0, 5); return; }
  if (/call button/.test(K)) { cabinet(PINE, 0.9, 1, 1); q.box(0, 0.9, back + 0.12, 0.3, 0.2, 0.16, 0xb0a890); q.box(0, 0.96, back + 0.21, 0.08, 0.08, 0.03, RED); return; }
  cabinet(PINE, h, 2, Math.max(1, Math.round(w / 0.6))); papers(0, h, 0, 3);
}
/** Somebody who did not get up again, under a sheet. */
export const under = (L: Level, x: number, z: number, ry: number) => laid(L.kit, x, z, ry, SHEET, 0, true);
