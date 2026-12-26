export interface Box { minX: number; maxX: number; minY: number; maxY: number; minZ: number; maxZ: number }
export interface NavDoor { id: number; box: Box }
export interface Pt { x: number; z: number }

import { CORE, DEPOT, GROUNDS, OFFSET, TOP, floorAt } from './floors';
import { DEPOT_ROOMS } from './areas/spots';

/** The depot is not one rectangle: between its wings there is nothing to stand on. */
const ROOMS = Object.values(DEPOT_ROOMS), inside = (x: number, z: number) => ROOMS.some(([a, b, c, d]) => x >= a && x <= c && z >= b && z <= d);

const N = 1060, H = 240;
const ORIGIN = -40;            // the grid covers x in [-40, 490] and z in [-40, 80]; the upper storeys lie beyond x 90, the depot and the harbour beyond 150, the city beyond 290
export const WORLD_MIN = -38.5, WORLD_MAX = 78.5;
const CS = 0.5;
const INFLATE = 0.3;

/** 0.5 m occupancy grid over the 120x120 m world and the upper storeys, with A* and door-aware costs. */
export class NavGrid {
  readonly n = N;
  readonly cs = CS;
  blocked = new Uint8Array(N * H);
  doorAt = new Int16Array(N * H).fill(-1);

  private g = new Float32Array(N * H);
  private f = new Float32Array(N * H);
  private came = new Int32Array(N * H);
  private mark = new Uint32Array(N * H); // generation stamps: open/closed bookkeeping
  private closed = new Uint32Array(N * H);
  private gen = 0;
  private heap: number[] = [];

  /** Which piece of open ground each cell belongs to, doors counted as open. Worked out when first asked for after a build. */
  private piece = new Int32Array(N * H);
  private pieced = false;
  private pieces() {
    const { piece, blocked, stair } = this, todo: number[] = []; piece.fill(0); this.pieced = true;
    for (let s = 0, n = 0; s < N * H; s++) {
      if (blocked[s] || piece[s]) continue;
      piece[s] = ++n; todo.push(s);
      while (todo.length) {
        const c = todo.pop()!, x = c % N, up = stair[c], go = (i: number) => { if (i >= 0 && i < N * H && !blocked[i] && !piece[i]) { piece[i] = n; todo.push(i); } };
        if (x > 0) go(c - 1); if (x < N - 1) go(c + 1); go(c - N); go(c + N);
        if (up) { const a = this.floorOf(c), b = a + up; go(c + up + ((OFFSET[b].z - OFFSET[a].z) * N + OFFSET[b].x - OFFSET[a].x) / CS); }
      }
    }
  }

  /** Cells on a landing beside its middle line, by storey step: +1 west half (up), -1 east half (down). */
  private stair = new Int8Array(N * H);

  private cell(v: number, n: number): number { return Math.max(0, Math.min(n - 1, Math.floor((v - ORIGIN) / CS))); }
  idx(x: number, z: number): number { return this.cell(z, H) * N + this.cell(x, N); }
  center(i: number): Pt { return { x: ((i % N) + 0.5) * CS + ORIGIN, z: (Math.floor(i / N) + 0.5) * CS + ORIGIN }; }

  build(colliders: Box[], doors: NavDoor[]) {
    this.blocked.fill(0); this.pieced = false;
    this.doorAt.fill(-1);
    // Visit the cells whose centre lies strictly inside a box grown by `pad`.
    const paint = (b: Box, pad: number, put: (i: number) => void) => {
      const lo = (v: number) => Math.max(0, Math.floor((v - pad - ORIGIN) / CS - 0.5) + 1), hi = (v: number, n: number) => Math.min(n - 1, Math.ceil((v + pad - ORIGIN) / CS - 0.5) - 1);
      for (let cz = lo(b.minZ); cz <= hi(b.maxZ, H); cz++) for (let cx = lo(b.minX); cx <= hi(b.maxX, N); cx++) put(cz * N + cx);
    };
    for (const d of doors) paint(d.box, 0.28, (i) => { if (this.doorAt[i] < 0) this.doorAt[i] = d.id; });   // the two rows straddling the wall
    for (const b of colliders) if (b.minY <= 1.5 && b.maxY >= 0.3) paint(b, INFLATE, (i) => { this.blocked[i] = 1; });
    // beyond the perimeter fence, and around the upper storeys
    for (let i = 0; i < N * H; i++) {
      const { x, z } = this.center(i), f = floorAt(x, z), o = OFFSET[f], lx = x - o.x, lz = z - o.z, q = GROUNDS[f];
      if (q) { if (lx < q[0] || lx > q[1] || lz < q[2] || lz > q[3] || (f === DEPOT && !inside(lx, lz))) this.blocked[i] = 1; continue; }
      if (o.x ? lx < 2 || lx > 38 || lz < (lx > 26 ? 4 : 8) || lz > 34 : x < WORLD_MIN || x > WORLD_MAX || z < WORLD_MIN || z > WORLD_MAX) this.blocked[i] = 1;
    }
    this.stair.fill(0);
    for (let f = 0; f <= TOP; f++) for (let z = CORE.z0; z < CORE.landing + 0.2; z += CS / 2) {
      const x = OFFSET[f].x + CORE.mid, zz = OFFSET[f].z + z;
      if (f < TOP) this.stair[this.idx(x - CS / 2, zz)] = 1;
      if (f > 0) this.stair[this.idx(x + CS / 2, zz)] = -1;
    }
  }

  private floorOf(i: number): number { return floorAt((i % N) * CS + ORIGIN, Math.floor(i / N) * CS + ORIGIN); }
  doorAtPos(x: number, z: number): number { return this.doorAt[this.idx(x, z)]; }
  isBlocked(x: number, z: number): boolean { return this.blocked[this.idx(x, z)] === 1; }

  nearestFree(x: number, z: number): number {
    const cx = this.cell(x, N), cz = this.cell(z, H);
    if (!this.blocked[cz * N + cx]) return cz * N + cx;
    let best = -1, bd = 1e9;
    for (let r = 1; r <= 6 && best < 0; r++) {
      for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue;
        const nx = cx + dx, nz = cz + dz;
        if (nx < 0 || nz < 0 || nx >= N || nz >= H) continue;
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
    if (!this.pieced) this.pieces();
    if (this.piece[start] !== this.piece[goal]) return null;   // nothing joins them, so there is no need to search every cell to find that out
    const gen = ++this.gen;
    const { g, f, came, mark, closed, blocked, doorAt, stair } = this;
    this.heap.length = 0;
    const gx = goal % N, gz = Math.floor(goal / N);
    const goalFloor = this.floorOf(goal), from = this.floorOf(start);
    if (from !== goalFloor && (from > TOP || goalFloor > TOP)) return null;   // no way on foot
    const hfn = (i: number) => {
      const f = this.floorOf(i), cx = i % N, cz = Math.floor(i / N);
      let tx = gx, tz = gz, rest = 0;
      // On another storey, head for the landing that leads the right way.
      if (f !== goalFloor) {
        tx = (OFFSET[f].x + CORE.mid - ORIGIN) / CS; tz = (OFFSET[f].z + 4.5 - ORIGIN) / CS;
        rest = Math.max(0, Math.abs(f - goalFloor) - 1) * 18;
      }
      const dx = Math.abs(cx - tx), dz = Math.abs(cz - tz);
      return Math.max(0, Math.max(dx, dz) + 0.4142 * Math.min(dx, dz) + rest - (f !== goalFloor ? 3 : 0));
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
        if (nx < 0 || nz < 0 || nx >= N || nz >= H) continue;
        let ni = nz * N + nx;
        const up = stair[cur];
        if (up && dx === up) {
          // over the middle of a landing: straight across only, and the far side is another storey
          if (dz) continue;
          const f = this.floorOf(cur);
          ni += ((OFFSET[f + up].z - OFFSET[f].z) * N + OFFSET[f + up].x - OFFSET[f].x) / CS;
        }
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
      // Changing storey: first a step over the line on this side, then the same spot on the other.
      const a = this.floorOf(i), b = this.floorOf(came[i]);
      if (a !== b) {
        const q = pool[out.length] ??= { x: 0, z: 0 };
        q.x = pt.x + OFFSET[b].x - OFFSET[a].x; q.z = pt.z + OFFSET[b].z - OFFSET[a].z;
        out.push(q);
      }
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
      if (floorAt(px, pz) !== floorAt(x, z)) continue;
      const i = this.idx(px, pz);
      if (!this.blocked[i] && this.doorAt[i] < 0) return { x: px, z: pz };
    }
    return null;
  }
}
