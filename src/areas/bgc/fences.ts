import type { Level } from '../../level';
import type { Kit } from '../../interiors/kit';
import type { Box } from '../../nav';
import * as THREE from 'three';
import { Kit as Drawn } from '../../interiors/kit';
import { hash, sign } from '../city-parts';
import { inGroup } from '../harbour-parts';

/**
 * The army's cordon. It decides where the player can be at each step of the story, so nothing here is only for show:
 * every line runs from one wall to the next with no gap, and `tests/limits.spec.ts` walks the whole map to prove it.
 */
type Line = [x0: number, z0: number, x1: number, z1: number];
export const FENCES: Line[] = [
  // Round the park and the hotel.
  [147.4, -9.2, 147.4, -2.8],
  [178.4, -26.6, 190, -26.6], [177, 64, 190, 64], [147.4, -41, 147.4, -26.6], [149, 65.6, 149, 81],
  // Behind the checkpoint.
  [126.9, 12.4, 126.9, 28.7],
  // The ends of 9th Avenue, and the cross streets between 9th and 7th.
  [133.6, -39.6, 148.4, -39.6], [133.6, 79.6, 149, 79.6], [103, -41, 103, -27], [131.4, 65.8, 131.4, 81],
  // 7th Avenue.
  [85.6, -39.6, 103, -39.6], [85.6, 79.6, 102, 79.6], [102, 65.8, 102, 81], [81.2, 13.4, 81.2, 28.8], [81.6, -41, 81.6, -25.4], [81.6, 65, 81.6, 81],
  // 5th Avenue, and the last of 28th Street.
  [37.6, -39.6, 52.4, -39.6], [37.6, 79.6, 52.4, 79.6], [52.4, 13.4, 52.4, 28.8], [52.4, -41, 52.4, -25.4], [52.4, 65, 52.4, 81], [38, -41, 38, -25.4], [38, 65.8, 38, 81],
  [0.6, 28.4, 10.6, 28.4], [-0.2, 13.6, 2.6, 13.6],
];
export interface Gate { panel: THREE.Group; wreck?: THREE.Group; bar: Box; /** 0 shut, 1 open. */ open: number; want: number; slide: [number, number]; seconds: number; x: number; z: number }
export type GateName = 'north' | 'south' | 'lobby';
/** The gates in it: across 9th Avenue on either side of the checkpoint. The lines they stand in: x0, x1, z, and the middle of the gate. */
export const GATES = { north: { x0: 124.4, x1: 147.4, z: 13.4, at: 141 }, south: { x0: 133.4, x1: 147.6, z: 29.2, at: 141 } } as const;
export const GATE_W = 4.4;
/** The hotel's front doors: the opening in its wall, x0..x1 at z. */
export const LOBBY = { x0: 160.4, x1: 165.6, z: 40, h: 3 };

const STEEL = 0x6a7072, DARK = 0x43494b, FOOT = 0x85827a;
/** Concrete feet, steel mesh on posts, wire on top. */
function run(k: Kit, x0: number, z0: number, x1: number, z1: number) {
  const X = Math.abs(x1 - x0) > Math.abs(z1 - z0), len = X ? x1 - x0 : z1 - z0, n = Math.max(1, Math.round(len / 2.6));
  const box = (t: number, y: number, l: number, h: number, d: number, c: number, f: 'flat' | 'grunge' = 'flat', tilt = 0) => k.box(X ? x0 + t : x0, y, X ? z0 : z0 + t, X ? l : d, h, X ? d : l, c, f, X ? { rz: tilt } : { rx: tilt });
  for (let i = 0; i < n; i++) {
    const c = (i + 0.5) * len / n, l = len / n;
    box(c, 0, l - 0.1, 0.26, 0.62, FOOT, 'grunge'); box(c, 0.26, l - 0.1, 0.5, 0.3, hash(i, x0 + z0) < 0.2 ? 0x9a6a34 : 0x918e84, 'grunge');
    for (const y of [0.82, 1.65, 2.48]) box(c, y, l, 0.05, 0.05, DARK);
    for (let j = 1; j < 9; j++) box(c - l / 2 + j * l / 9, 0.76, 0.028, 1.74, 0.028, STEEL);
    for (let j = 0; j < 4; j++) for (const s of [-1, 1]) box(c - l / 2 + (j + 0.5) * l / 4, 2.4, 0.024, 0.52, 0.024, STEEL, 'flat', s * 0.75);
  }
  for (let i = 0; i <= n; i++) box(Math.min(len - 0.04, Math.max(0.04, i * len / n)), 0.7, 0.09, 1.95, 0.09, DARK);
}
export function buildFences(L: Level): Record<GateName, Gate> {
  const world = L.kit, k = L.kit = new Drawn(L, false);
  const bar = (x0: number, z0: number, x1: number, z1: number) => { L.solid(Math.min(x0, x1) - 0.15, Math.max(x0, x1) + 0.15, 2.6, Math.min(z0, z1) - 0.15, Math.max(z0, z1) + 0.15); return L.colliders[L.colliders.length - 1]; };
  for (const l of FENCES) { run(k, ...l); bar(...l); }
  const out = {} as Record<GateName, Gate>;
  for (const [name, g] of Object.entries(GATES) as [keyof typeof GATES, typeof GATES.north][]) {
    const a = g.at - GATE_W / 2, b = g.at + GATE_W / 2;
    run(k, g.x0, g.z, a, g.z); run(k, b, g.z, g.x1, g.z); bar(g.x0, g.z, a, g.z); bar(b, g.z, g.x1, g.z);
    for (const x of [a, b]) k.box(x, 0, g.z, 0.2, 3, 0.24, DARK, 'grunge');
    const panel = inGroup(L, g.at, g.z + 0.3, (q) => {
      for (const y of [0.12, 1.3, 2.5]) q.box(0, y, 0, GATE_W, 0.09, 0.07, 0x9a7c2e, 'grunge'); for (let i = 0; i <= 18; i++) q.box(-GATE_W / 2 + i * GATE_W / 18, 0.14, 0, i % 6 ? 0.035 : 0.09, 2.42, i % 6 ? 0.035 : 0.09, i % 6 ? STEEL : 0x9a7c2e);
      if (name === 'north') { q.box(-GATE_W / 2 + 0.1, 1.05, 0.1, 0.3, 0.05, 0.12, 0x8a8f8c); q.box(-GATE_W / 2 + 0.1, 0.84, 0.12, 0.16, 0.2, 0.09, 0xb08a34); }
    }, false);
    out[name] = { panel, bar: bar(a, g.z, b, g.z), open: 0, want: 0, slide: [GATE_W - 0.2, 0], seconds: name === 'north' ? 1.6 : 4.5, x: g.at, z: g.z };
  }
  // The south line turns the corner and runs along 9th Avenue to the hotel.
  for (const l of [[147.6, 29.2, 147.6, 40.2], [147.6, 40.2, 149.2, 40.2]] as Line[]) { run(k, ...l); bar(...l); }
  sign(L, 'ARMY  ·  KEEP OUT', '+z', 137.2, 1.9, 13.62, 2.6, 0.5, 0.35); sign(L, 'FIELD CLINIC', '-z', 145.3, 1.9, 28.98, 2.2, 0.5, 0.35);
  k.finish(); L.kit = world;
  // The hotel's doors: four leaves of glass, chained. When the tower falls the glass goes.
  const D = LOBBY, w = (D.x1 - D.x0) / 4, cx = (D.x0 + D.x1) / 2;
  const frames = (q: Kit, y0 = 0) => { for (let i = 0; i <= 4; i++) q.box(-w * 2 + i * w, y0, 0, 0.1, D.h - y0, 0.1, 0xa88b4a); };
  const panel = inGroup(L, cx, D.z, (q) => { frames(q); for (let i = 0; i < 4; i++) { q.box(-w * 1.5 + i * w, 0.1, 0, w - 0.1, D.h - 0.2, 0.05, 0x24343f); q.box(-w * 1.5 + i * w, 0, 0, w, 0.12, 0.08, 0xa88b4a); q.box(-w * 1.5 + i * w + (i % 2 ? -0.4 : 0.4), 0.95, -0.08, 0.05, 0.7, 0.05, 0xc7a758); } q.box(0, 1.2, -0.13, 1, 0.09, 0.07, 0x8a8f8c); q.box(0, 1.02, -0.15, 0.15, 0.2, 0.08, 0xb08a34); }, false);
  const wreck = inGroup(L, cx, D.z, (q) => { for (const s of [-1, 1]) q.box(s * w * 2, 0, 0, 0.1, D.h, 0.1, 0xa88b4a); for (let i = 0; i < 26; i++) q.box((hash(i, 3) - 0.5) * 5, 0.01, (hash(i, 5) - 0.35) * 3.4, 0.1 + hash(i, 7) * 0.2, 0.02, 0.08 + hash(i, 9) * 0.16, 0x7d9aa8, 'flat', { ry: hash(i, 11) * 3 }); q.box(1.5, 0.03, 1.3, 1.2, 0.05, 0.08, 0xa88b4a, 'flat', { ry: 0.4 }); }, false);
  wreck.visible = false;
  out.lobby = { panel, wreck, bar: bar(D.x0, D.z, D.x1, D.z), open: 0, want: 0, slide: [0, 0], seconds: 0.01, x: cx, z: D.z };
  return out;
}
