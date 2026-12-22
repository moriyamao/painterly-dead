export interface Box { minX: number; maxX: number; minY: number; maxY: number; minZ: number; maxZ: number }
export interface NavDoor { id: number; box: Box }
export interface Pt { x: number; z: number }

const N = 240;
const ORIGIN = -40;            // the grid covers world x,z in [-40, 80]
export const WORLD_MIN = -38.5, WORLD_MAX = 78.5;
const CS = 0.5;
const INFLATE = 0.3;

/** 0.5 m occupancy grid over the 120x120 m world, with A* and door-aware costs. */
export class NavGrid {
  readonly n = N;
  readonly cs = CS;
  blocked = new Uint8Array(N * N);
  doorAt = new Int16Array(N * N).fill(-1);

  private g = new Float32Array(N * N);
  private f = new Float32Array(N * N);
  private came = new Int32Array(N * N);
  private mark = new Uint32Array(N * N); // generation stamps: open/closed bookkeeping
  private closed = new Uint32Array(N * N);
  private gen = 0;
  private heap: number[] = [];

  cell(v: number): number { return Math.max(0, Math.min(N - 1, Math.floor((v - ORIGIN) / CS))); }
  idx(x: number, z: number): number { return this.cell(z) * N + this.cell(x); }
  center(i: number): Pt { return { x: ((i % N) + 0.5) * CS + ORIGIN, z: (Math.floor(i / N) + 0.5) * CS + ORIGIN }; }

  build(colliders: Box[], doors: NavDoor[]) {
    this.blocked.fill(0);
    this.doorAt.fill(-1);
    for (let cz = 0; cz < N; cz++) for (let cx = 0; cx < N; cx++) {
      const x = (cx + 0.5) * CS + ORIGIN, z = (cz + 0.5) * CS + ORIGIN;
      const i = cz * N + cx;
      for (const d of doors) {
        const b = d.box;
        // door cells: the two rows straddling the wall, slightly narrower than the gap
        if (x > b.minX - 0.28 && x < b.maxX + 0.28 && z > b.minZ - 0.28 && z < b.maxZ + 0.28) { this.doorAt[i] = d.id; break; }
      }
      for (const b of colliders) {
        if (b.minY > 1.5 || b.maxY < 0.3) continue;
        if (x > b.minX - INFLATE && x < b.maxX + INFLATE && z > b.minZ - INFLATE && z < b.maxZ + INFLATE) { this.blocked[i] = 1; break; }
      }
      // beyond the perimeter fence
      if (x < WORLD_MIN || x > WORLD_MAX || z < WORLD_MIN || z > WORLD_MAX) this.blocked[i] = 1;
    }
  }

  doorAtPos(x: number, z: number): number { return this.doorAt[this.idx(x, z)]; }
  isBlocked(x: number, z: number): boolean { return this.blocked[this.idx(x, z)] === 1; }

  nearestFree(x: number, z: number): number {
    const cx = this.cell(x), cz = this.cell(z);
    if (!this.blocked[cz * N + cx]) return cz * N + cx;
    let best = -1, bd = 1e9;
    for (let r = 1; r <= 6 && best < 0; r++) {
      for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue;
        const nx = cx + dx, nz = cz + dz;
        if (nx < 0 || nz < 0 || nx >= N || nz >= N) continue;
        const i = nz * N + nx;
        if (this.blocked[i]) continue;
        const px = (nx + 0.5) * CS + ORIGIN - x, pz = (nz + 0.5) * CS + ORIGIN - z;
        const d = px * px + pz * pz;
        if (d < bd) { bd = d; best = i; }
      }
    }
    return best;
  }

  private push(i: number) {
    const h = this.heap, f = this.f;
    h.push(i);
    let c = h.length - 1;
    while (c > 0) {
      const p = (c - 1) >> 1;
      if (f[h[p]] <= f[h[c]]) break;
      const t = h[p]; h[p] = h[c]; h[c] = t; c = p;
    }
  }
  private pop(): number {
    const h = this.heap, f = this.f;
    const top = h[0];
    const last = h.pop()!;
    if (h.length) {
      h[0] = last;
      let p = 0;
      for (;;) {
        const l = p * 2 + 1, r = l + 1;
        let m = p;
        if (l < h.length && f[h[l]] < f[h[m]]) m = l;
        if (r < h.length && f[h[r]] < f[h[m]]) m = r;
        if (m === p) break;
        const t = h[p]; h[p] = h[m]; h[m] = t; p = m;
      }
    }
    return top;
  }

  /**
   * A* from (sx,sz) to (tx,tz). doorCost(id) is the extra cost of stepping onto
   * a door cell: 0 for open doors, a small value for closed ones, a large one
   * for barricades (so agents detour when they can) and Infinity for locked.
   */
  findPath(sx: number, sz: number, tx: number, tz: number, doorCost: (id: number) => number, out: Pt[] = [], pool: Pt[] = []): Pt[] | null {
    const start = this.nearestFree(sx, sz), goal = this.nearestFree(tx, tz);
    if (start < 0 || goal < 0) return null;
    const gen = ++this.gen;
    const { g, f, came, mark, closed, blocked, doorAt } = this;
    this.heap.length = 0;
    const gx = goal % N, gz = Math.floor(goal / N);
    const hfn = (i: number) => {
      const dx = Math.abs((i % N) - gx), dz = Math.abs(Math.floor(i / N) - gz);
      return Math.max(dx, dz) + 0.4142 * Math.min(dx, dz);
    };
    g[start] = 0; f[start] = hfn(start); came[start] = -1; mark[start] = gen;
    this.push(start);
    let found = false;
    while (this.heap.length) {
      const cur = this.pop();
      if (closed[cur] === gen) continue;
      closed[cur] = gen;
      if (cur === goal) { found = true; break; }
      const cx = cur % N, cz = Math.floor(cur / N);
      for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dz) continue;
        const nx = cx + dx, nz = cz + dz;
        if (nx < 0 || nz < 0 || nx >= N || nz >= N) continue;
        const ni = nz * N + nx;
        if (blocked[ni] || closed[ni] === gen) continue;
        if (dx && dz && (blocked[cz * N + nx] || blocked[nz * N + cx])) continue; // no corner cutting
        let step = dx && dz ? 1.4142 : 1;
        const d = doorAt[ni];
        if (d >= 0) {
          const c = doorCost(d);
          if (!isFinite(c)) continue;
          step += c;
        }
        const ng = g[cur] + step;
        if (mark[ni] !== gen || ng < g[ni]) {
          mark[ni] = gen; g[ni] = ng; f[ni] = ng + hfn(ni); came[ni] = cur;
          this.push(ni);
        }
      }
    }
    if (!found) return null;
    out.length = 0;
    for (let i = goal; i !== start && i >= 0; i = came[i]) {
      const pt = pool[out.length] ??= { x: 0, z: 0 };
      pt.x = ((i % N) + 0.5) * CS + ORIGIN;
      pt.z = (Math.floor(i / N) + 0.5) * CS + ORIGIN;
      out.push(pt);
    }
    out.reverse();
    if (!out.length) out.push(pool[0] ??= this.center(goal));
    const end = out[out.length - 1];
    end.x = (gx + 0.5) * CS + ORIGIN;
    end.z = (gz + 0.5) * CS + ORIGIN;
    if (!this.isBlocked(tx, tz)) { end.x = tx; end.z = tz; }
    return out;
  }

  /** Walkable straight line on the (inflated) grid; used for path smoothing. */
  los(x0: number, z0: number, x1: number, z1: number, doorSolid: (id: number) => boolean): boolean {
    const dx = x1 - x0, dz = z1 - z0;
    const len = Math.hypot(dx, dz);
    const steps = Math.ceil(len / 0.2);
    for (let s = 1; s <= steps; s++) {
      const t = s / steps;
      const i = this.idx(x0 + dx * t, z0 + dz * t);
      if (this.blocked[i]) return false;
      const d = this.doorAt[i];
      if (d >= 0 && doorSolid(d)) return false;
    }
    return true;
  }

  randomNear(x: number, z: number, r: number, rnd: () => number): Pt | null {
    for (let k = 0; k < 12; k++) {
      const px = x + (rnd() * 2 - 1) * r, pz = z + (rnd() * 2 - 1) * r;
      if (px < WORLD_MIN + 1 || px > WORLD_MAX - 1 || pz < WORLD_MIN + 1 || pz > WORLD_MAX - 1) continue;
      const i = this.idx(px, pz);
      if (!this.blocked[i] && this.doorAt[i] < 0) return { x: px, z: pz };
    }
    return null;
  }
}
