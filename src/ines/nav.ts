import type { Box, Pt } from '../nav';
import type { HDoor } from './hospital';
import { OX, OZ } from './plan';

const CS = 0.25, X0 = OX + 1, Z0 = OZ - 1, W = 152, H = 152, N = W * H;

/** The floor in quarter metres, with doors that can be paid for or refused. */
export class Grid {
  private wall = new Uint8Array(N); private near = new Uint8Array(N); private door = new Int8Array(N);
  private g = new Float32Array(N); private f = new Float32Array(N); private from = new Int32Array(N); private seen = new Uint32Array(N); private done = new Uint32Array(N); private gen = 0;
  private heap: number[] = [];

  private i(x: number, z: number) { const a = Math.floor((x - X0) / CS), b = Math.floor((z - Z0) / CS); return a < 0 || b < 0 || a >= W || b >= H ? -1 : b * W + a; }
  private c(i: number): Pt { return { x: ((i % W) + 0.5) * CS + X0, z: (Math.floor(i / W) + 0.5) * CS + Z0 }; }

  build(boxes: Box[], doors: HDoor[], r = 0.33) {
    this.wall.fill(0); this.near.fill(0); this.door.fill(-1);
    const paint = (b: Box, pad: number, into: Uint8Array | Int8Array, v: number) => {
      for (let z = Math.max(0, Math.floor((b.minZ - pad - Z0) / CS)); z < H && z * CS + Z0 + CS / 2 < b.maxZ + pad; z++) for (let x = Math.max(0, Math.floor((b.minX - pad - X0) / CS)); x < W && x * CS + X0 + CS / 2 < b.maxX + pad; x++)
        if (x * CS + X0 + CS / 2 > b.minX - pad && z * CS + Z0 + CS / 2 > b.minZ - pad) into[z * W + x] = v;
    };
    for (const b of boxes) if (b.minY < 1.6 && b.maxY > 0.25) { paint(b, r, this.wall, 1); paint(b, r + 0.3, this.near, 1); }
    doors.forEach((d, n) => paint(d.box, 0.14, this.door, n));
  }
  open(x: number, z: number) { const i = this.i(x, z); return i >= 0 && !this.wall[i]; }
  doorAt(x: number, z: number) { const i = this.i(x, z); return i < 0 ? -1 : this.door[i]; }
  /** The nearest free spot. */
  free(x: number, z: number): Pt {
    if (this.open(x, z)) return { x, z };
    for (let r = 1; r < 12; r++) for (let a = 0; a < 16; a++) { const px = x + Math.cos(a * Math.PI / 8) * r * CS, pz = z + Math.sin(a * Math.PI / 8) * r * CS; if (this.open(px, pz)) return { x: px, z: pz }; }
    return { x, z };
  }
  private clear(a: Pt, b: Pt, cost: (d: number) => number) {
    const d = Math.hypot(b.x - a.x, b.z - a.z), n = Math.ceil(d / 0.1);
    for (let k = 1; k < n; k++) { const i = this.i(a.x + (b.x - a.x) * k / n, a.z + (b.z - a.z) * k / n); if (i < 0 || this.wall[i] || (this.door[i] >= 0 && cost(this.door[i]) > 0)) return false; }
    return true;
  }
  private push(i: number) { const h = this.heap, f = this.f; let k = h.length; h.push(i); while (k) { const p = (k - 1) >> 1; if (f[h[p]] <= f[i]) break; h[k] = h[p]; k = p; } h[k] = i; }
  private pop() { const h = this.heap, f = this.f, top = h[0], last = h.pop()!; if (h.length) { let k = 0; for (;;) { let c = k * 2 + 1; if (c >= h.length) break; if (c + 1 < h.length && f[h[c + 1]] < f[h[c]]) c++; if (f[h[c]] >= f[last]) break; h[k] = h[c]; k = c; } h[k] = last; } return top; }

  /** `cost` of passing a door, in metres; Infinity is a wall. */
  path(ax: number, az: number, bx: number, bz: number, cost: (d: number) => number): Pt[] | null {
    const a = this.free(ax, az), b = this.free(bx, bz), s = this.i(a.x, a.z), t = this.i(b.x, b.z); if (s < 0 || t < 0) return null;
    this.gen++; this.heap.length = 0; const h = (i: number) => Math.hypot((i % W) - (t % W), Math.floor(i / W) - Math.floor(t / W));
    this.g[s] = 0; this.f[s] = h(s); this.from[s] = -1; this.seen[s] = this.gen; this.push(s);
    while (this.heap.length) {
      const i = this.pop(); if (this.done[i] === this.gen) continue; this.done[i] = this.gen;
      if (i === t) break;
      const x = i % W;
      for (let dz = -1; dz < 2; dz++) for (let dx = -1; dx < 2; dx++) {
        if (!dx && !dz) continue; const nx = x + dx; if (nx < 0 || nx >= W) continue;
        const j = i + dz * W + dx; if (j < 0 || j >= N || this.wall[j] || this.done[j] === this.gen) continue;
        if (dx && dz && (this.wall[i + dx] || this.wall[i + dz * W])) continue;
        const dn = this.door[j], extra = dn >= 0 && this.door[i] !== dn ? cost(dn) : 0; if (extra === Infinity) continue;
        const g = this.g[i] + (dx && dz ? 1.414 : 1) * (this.near[j] ? 1.6 : 1) + extra / CS;
        if (this.seen[j] !== this.gen || g < this.g[j]) { this.seen[j] = this.gen; this.g[j] = g; this.f[j] = g + h(j); this.from[j] = i; this.push(j); }
      }
    }
    if (this.done[t] !== this.gen) return null;
    const cells: Pt[] = []; for (let i = t; i >= 0; i = this.from[i]) cells.push(this.c(i)); cells.reverse();
    const out: Pt[] = []; let k = 0;
    while (k < cells.length - 1) { let m = Math.min(cells.length - 1, k + 40); while (m > k + 1 && !this.clear(cells[k], cells[m], cost)) m--; out.push(cells[m]); k = m; }
    if (!out.length) out.push(b); return out;
  }
}
