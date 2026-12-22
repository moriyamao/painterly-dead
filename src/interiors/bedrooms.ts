import * as THREE from 'three';
import type { Level } from '../level';
import { P, type Finish, type Kit, type Ring, type Turn } from './kit';

/**
 * Rooms 3, 5 and 6. Every piece is built in its own frame: the origin is the middle of its back edge,
 * u runs along the wall, v runs out into the room. Backs therefore sit flush on the wall by construction,
 * and solid() takes the same numbers as the visible body.
 */
const NORTH = 0, SOUTH = Math.PI, WEST = Math.PI / 2, EAST = -Math.PI / 2;   // the wall the back stands on

export class Spot {
  private c: number; private s: number;
  constructor(private L: Level, readonly x: number, readonly z: number, readonly ry: number) {
    this.c = Math.round(Math.cos(ry)); this.s = Math.round(Math.sin(ry));
  }
  at(u: number, v: number): [number, number] { return [this.x + u * this.c + v * this.s, this.z - u * this.s + v * this.c]; }
  private turn(t?: Turn): Turn { return { ...t, ry: (t?.ry ?? 0) + this.ry }; }
  box(u: number, y: number, v: number, w: number, h: number, d: number, color: number, finish: Finish = 'flat', t?: Turn) {
    const [x, z] = this.at(u, v); this.L.kit.box(x, y, z, w, h, d, color, finish, this.turn(t));
  }
  soft(u: number, y: number, v: number, w: number, h: number, d: number, color: number, bevel = 0.05, t?: Turn, finish: Finish = 'fabric') {
    const [x, z] = this.at(u, v); this.L.kit.soft(x, y, z, w, h, d, color, finish, bevel, this.turn(t));
  }
  rings(u: number, y: number, v: number, rings: Ring[], color: number, finish: Finish = 'flat', cut = 0.55, t?: Turn) {
    const [x, z] = this.at(u, v); this.L.kit.rings(x, y, z, rings, color, finish, cut, this.turn(t));
  }
  drape(u: number, y: number, v: number, w: number, h: number, d: number, color: number, fold = 0.03) {
    const [x, z] = this.at(u, v); this.L.kit.drape(x, y, z, w, h, d, color, 'fabric', fold, this.turn());
  }
  curtain(u: number, y: number, v: number, w: number, h: number, color: number, pleats = 4) {
    const [x, z] = this.at(u, v); this.L.kit.curtain(x, y, z, w, h, color, pleats, this.turn());
  }
  geo(g: THREE.BufferGeometry, u: number, y: number, v: number, color: number, t?: Turn) {
    const [x, z] = this.at(u, v); this.L.kit.add(g, x, y, z, color, 'flat', this.turn(t));
  }
  /** Round plate standing against the wall, y is its middle: mirrors, clocks. */
  disc(u: number, y: number, v: number, size: number, thick: number, color: number) {
    this.rings(u, y, v, [[0, size, size], [thick, size, size]], color, 'flat', 0.58, { rx: Math.PI / 2 });
  }
  /** Square bar between two points of the u/y plane. */
  bar(u0: number, y0: number, u1: number, y1: number, v: number, t: number, color: number) {
    const len = Math.hypot(u1 - u0, y1 - y0);
    this.box((u0 + u1) / 2, (y0 + y1) / 2 - t / 2, v, len, t, t, color, 'flat', { rz: Math.atan2(y1 - y0, u1 - u0) });
  }
  books(u0: number, y: number, v: number, run: number, depth: number, colors: number[], height = 0.3) {
    for (let t = 0, i = 0; t < run - 0.03; i++) {
      const w = Math.min(run - t, 0.07 + ((i * 7) % 4) * 0.018);
      this.box(u0 + t + w / 2, y, v, w - 0.006, height * (0.78 + ((i * 5) % 6) * 0.044), depth, colors[(i * 3 + (i >> 2)) % colors.length]);
      t += w;
    }
  }
  folded(u: number, y: number, v: number, w: number, d: number, colors: number[], each = 0.085) {
    colors.forEach((c, i) => this.box(u, y + i * each, v, w - (i % 2) * 0.04, each - 0.004, d - ((i + 1) % 2) * 0.03, c, 'fabric'));
  }
  /** Hit box: w wide around u, from v to v + d. */
  solid(w: number, h: number, d: number, u = 0, v = 0) {
    const [ax, az] = this.at(u - w / 2, v), [bx, bz] = this.at(u + w / 2, v + d);
    this.L.solid(Math.min(ax, bx), Math.max(ax, bx), h, Math.min(az, bz), Math.max(az, bz));
  }
  /** A shade on the room's ceiling circuit: dark until the generator runs. Not a light. */
  glow(u: number, y: number, v: number, w: number, h: number, power: THREE.Material) {
    const [x, z] = this.at(u, v); this.L.box(x - w / 2, x + w / 2, y, y + h, z - w / 2, z + w / 2, power, false);
  }
}

interface Wood { body: number; front: number; dark: number; pull: number }

/** Bed, head on the wall. Pillows, turned-down cover and an optional throw over the foot. */
function bed(s: Spot, w: number, len: number, wood: Wood, cloth: { sheet: number; pillow: number; cover: number; fold: number; throw?: number }, pillows = 2, head = 1.12) {
  s.solid(w, 0.6, len);
  s.box(0, 0, len / 2, w - 0.16, 0.14, len - 0.16, wood.dark);
  s.box(0, 0.14, len / 2, w, 0.18, len, wood.body, 'planks');
  s.box(0, 0.14, 0.05, w, head - 0.14, 0.1, wood.body, 'planks');
  s.box(0, head, 0.06, w, 0.05, 0.12, wood.front, 'planks');
  const n = Math.round(w / 0.45);
  for (let i = 0; i < n; i++) s.box((i + 0.5 - n / 2) * (w - 0.1) / n, 0.58, 0.105, (w - 0.1) / n - 0.05, head - 0.64, 0.02, wood.front, 'planks');
  s.soft(0, 0.32, len / 2 + 0.04, w - 0.04, 0.19, len - 0.1, cloth.sheet);
  const pw = (w - 0.1) / pillows;
  for (let i = 0; i < pillows; i++) s.soft((i + 0.5 - pillows / 2) * pw, 0.49, 0.38, pw - 0.07, 0.17, 0.44, cloth.pillow, 0.06, { rx: 0.24 });
  const from = 0.8, to = len + 0.01;
  s.drape(0, 0.2, (from + to) / 2, w + 0.04, 0.38, to - from, cloth.cover);
  s.soft(0, 0.535, from + 0.09, w + 0.01, 0.075, 0.3, cloth.fold, 0.03);
  if (cloth.throw !== undefined) s.soft(0, 0.16, len - 0.36, w + 0.055, 0.455, 0.58, cloth.throw, 0.03);
}

/** Drawer unit of any size: chest, dresser, nightstand. `open` pulls one drawer out a little. */
function drawers(s: Spot, w: number, h: number, d: number, cols: number, rows: number, wood: Wood, open = -1) {
  s.solid(w, h, d);
  s.box(0, 0.05, d / 2 - 0.03, w - 0.06, h - 0.08, d - 0.06, wood.dark);
  for (const u of [-1, 1]) s.box(u * (w / 2 - 0.025), 0, d / 2 - 0.01, 0.05, h - 0.02, d - 0.02, wood.body, 'planks');
  s.box(0, h - 0.045, d / 2, w, 0.045, d, wood.body, 'planks');
  const dw = (w - 0.1) / cols, dh = (h - 0.15) / rows;
  for (let i = 0; i < cols * rows; i++) {
    const u = (i % cols + 0.5 - cols / 2) * dw, y = 0.09 + Math.floor(i / cols) * dh, v = d - 0.04 + (i === open ? 0.028 : 0);
    s.box(u, y + 0.012, v, dw - 0.03, dh - 0.03, 0.03, wood.front, 'planks');
    s.box(u, y + dh * 0.55, v + 0.02, Math.min(0.2, dw * 0.4), 0.035, 0.02, wood.pull);
  }
}

function wardrobe(s: Spot, w: number, h: number, d: number, doors: number, wood: Wood) {
  s.solid(w, h, d);
  s.box(0, 0, d / 2 - 0.02, w - 0.06, h - 0.02, d - 0.06, wood.dark);
  for (const u of [-1, 1]) s.box(u * (w / 2 - 0.03), 0, d / 2 - 0.01, 0.06, h, d - 0.02, wood.body, 'planks');
  s.box(0, 0, d / 2 - 0.01, w - 0.04, 0.12, d - 0.02, wood.body, 'planks');
  s.box(0, h - 0.1, d / 2, w, 0.1, d, wood.body, 'planks');
  const dw = (w - 0.12) / doors;
  for (let i = 0; i < doors; i++) {
    const u = (i + 0.5 - doors / 2) * dw;
    s.box(u, 0.14, d - 0.045, dw - 0.025, h - 0.27, 0.035, wood.front, 'planks');
    s.box(u, 0.3, d - 0.022, dw - 0.2, h * 0.36, 0.014, wood.body, 'planks');
    s.box(u, 0.4 + h * 0.36, d - 0.022, dw - 0.2, h * 0.36, 0.014, wood.body, 'planks');
    s.box(u + (i % 2 ? -1 : 1) * (dw / 2 - 0.06), h * 0.45, d - 0.018, 0.03, 0.2, 0.03, wood.pull);
  }
}

/** Open shelving. fill(row, y) stocks each shelf; y is its top. */
function shelving(s: Spot, w: number, h: number, d: number, rows: number, wood: Wood, bays: number, fill: (row: number, y: number) => void) {
  s.solid(w, h, d);
  s.box(0, 0, 0.015, w - 0.04, h - 0.02, 0.03, wood.dark, 'planks');
  for (let i = 0; i <= bays; i++) s.box((i / bays - 0.5) * (w - 0.05), 0, d / 2, 0.05, h - 0.045, d, wood.body, 'planks');
  for (let i = 0; i <= rows; i++) {
    const y = i === 0 ? 0.05 : (h - 0.045) * i / rows;
    s.box(0, y, d / 2, w - (i === rows ? 0 : 0.06), 0.045, i === rows ? d : d - 0.02, wood.body, 'planks');
    if (i < rows) fill(i, y + 0.045);
  }
}

/** Armchair, sofa. */
export function sofa(s: Spot, w: number, d: number, seats: number, body: number, seat: number, legs: number, back = 0.8) {
  s.solid(w, back, d);
  s.box(0, 0, d / 2, w - 0.12, 0.1, d - 0.12, legs);
  s.box(0, 0.1, d / 2, w, 0.2, d, body, 'fabric');
  s.soft(0, 0.28, 0.13, w, back - 0.28, 0.26, body, 0.07);
  for (const u of [-1, 1]) s.soft(u * (w / 2 - 0.09), 0.28, d / 2 + 0.02, 0.18, 0.3, d - 0.04, body, 0.05);
  const cw = (w - 0.36) / seats;
  for (let i = 0; i < seats; i++) {
    const u = (i + 0.5 - seats / 2) * cw;
    s.soft(u, 0.29, d / 2 + 0.12, cw - 0.015, 0.18, d - 0.26, seat, 0.05);
    s.soft(u, 0.45, 0.33, cw - 0.03, 0.36, 0.16, seat, 0.05, { rx: -0.16 });
  }
}

/** Wooden chair: the back is at v = 0 and it faces +v. */
function chair(s: Spot, wood: number, pad: number) {
  s.solid(0.46, 0.92, 0.5);
  for (const u of [-0.2, 0.2]) { s.box(u, 0, 0.03, 0.05, 0.92, 0.05, wood, 'planks'); s.box(u, 0, 0.45, 0.05, 0.43, 0.05, wood, 'planks'); }
  s.box(0, 0.42, 0.25, 0.46, 0.045, 0.5, wood, 'planks');
  s.soft(0, 0.462, 0.26, 0.4, 0.05, 0.4, pad, 0.02);
  for (const y of [0.62, 0.79]) s.box(0, y, 0.03, 0.38, 0.1, 0.035, wood, 'planks');
}

/** Legged table, back edge at v = 0. */
function table(s: Spot, w: number, h: number, d: number, top: number, leg: number, thick = 0.05) {
  s.solid(w, h, d);
  s.box(0, h - thick, d / 2, w, thick, d, top, 'planks');
  for (const u of [-1, 1]) for (const v of [0.06, d - 0.06]) s.box(u * (w / 2 - 0.06), 0, v, 0.07, h - thick, 0.07, leg, 'planks');
  for (const v of [0.05, d - 0.05]) s.box(0, h - thick - 0.09, v, w - 0.12, 0.09, 0.03, leg, 'planks');
}

/** Old column radiator, hung on the wall just clear of the skirting. */
function radiator(s: Spot, w: number, h = 0.66) {
  s.solid(w, h + 0.1, 0.13);
  const n = Math.round(w / 0.14);
  for (let i = 0; i < n; i++) s.box((i + 0.5 - n / 2) * w / n, 0.12, 0.075, w / n - 0.045, h - 0.04, 0.1, 0x9a9484);
  for (const y of [0.17, h]) s.box(0, y, 0.07, w, 0.06, 0.07, 0x9a9484);
}

/** Table lamp whose shade follows the generator. */
function lamp(s: Spot, u: number, y: number, v: number, base: number, shade: number, power: THREE.Material) {
  s.rings(u, y, v, [[0, 0.13, 0.13], [0.09, 0.18, 0.18], [0.2, 0.06, 0.06]], base);
  s.glow(u, y + 0.2, v, 0.2, 0.17, power);
  s.rings(u, y + 0.37, v, [[0, 0.25, 0.25], [0.05, 0.17, 0.17]], shade, 'flat', 0.4);
}

/** Folded work shirt, collar towards +v. */
function shirt(s: Spot, u: number, y: number, v: number) {
  s.soft(u, y, v, 0.46, 0.08, 0.54, 0x34363c, 0.025);
  s.box(u, y + 0.08, v - 0.05, 0.05, 0.006, 0.4, 0x1c1d20);
  for (const i of [-1, 1]) s.box(u + i * 0.085, y + 0.076, v + 0.19, 0.17, 0.04, 0.09, 0x70503f, 'fabric', { ry: i * -0.55 });
}

const vase: Ring[] = [[0, 0.1, 0.1], [0.12, 0.19, 0.19], [0.24, 0.07, 0.07], [0.3, 0.1, 0.1]];

type Room = [number, number, number, number];
/** Board or painted band round a room, corner to corner, stopping at the casing of its one door. */
function band(k: Kit, [x0, x1, z0, z1]: Room, door: number, side: 'n' | 's', y: number, h: number, t: number, color: number, finish: Finish = 'planks') {
  const gap = y > 2.3 ? 0 : 0.83;
  const run = (a: number, b: number, z: number) => k.box((a + b) / 2, y, z, b - a, h, t, color, finish);
  for (const [z, here] of [[z0 + t / 2, side === 'n'], [z1 - t / 2, side === 's']] as [number, boolean][]) {
    if (here && gap) { run(x0, door - gap, z); run(door + gap, x1, z); } else run(x0, x1, z);
  }
  for (const x of [x0 + t / 2, x1 - t / 2]) k.box(x, y, (z0 + z1) / 2, t, h, z1 - z0 - 2 * t, color, finish);
}
/** Door casing on the room side. */
function casing(k: Kit, x: number, z: number, into: 1 | -1, color: number) {
  for (const s of [-1, 1]) k.box(x + s * 0.78, 0, z + into * 0.02, 0.1, 2.24, 0.04, color, 'planks');
  k.box(x, 2.24, z + into * 0.025, 1.76, 0.11, 0.05, color, 'planks');
}
const powerOf = (L: Level, x: number, z: number) => L.ceiling.find((c) => c.light.position.x === x && c.light.position.z === z)!.mat;

/** Room 3, guest bedroom and study. x 20.1..28.9, z 22.1..33.9. Muted blue, grey wood, ivory. Signature: the broad sea print. */
export function furnishRoom3(L: Level) {
  const k = L.kit, power = powerOf(L, 24.5, 28), room: Room = [20.1, 28.9, 22.1, 33.9];
  const wood: Wood = { body: P.greyWood, front: 0x7f7a6e, dark: 0x35332f, pull: P.iron }, blue = 0x66747f, hide = 0x6b4a34;

  // The window wall and the bed wall are blue, meeting in the corner. Grey skirting, ivory picture rail.
  for (const x of [21.85, 27.15]) k.box(x, 0, 33.893, 3.5, 3, 0.014, blue, 'grunge');
  k.box(24.5, 0, 33.893, 1.8, 0.88, 0.014, blue, 'grunge');
  k.box(24.5, 2.3, 33.893, 1.8, 0.7, 0.014, blue, 'grunge');
  k.box(28.893, 0, 28, 0.014, 3, 11.8, blue, 'grunge');
  band(k, room, 24.5, 'n', 0, 0.15, 0.03, P.greyWood);
  band(k, room, 24.5, 'n', 2.58, 0.1, 0.04, 0x9a927c, 'flat');
  casing(k, 24.5, 22.1, 1, P.greyWood);

  // Sleeping: double bed on the ceiling light's axis, a nightstand and lamp on either side, one rug under all of it.
  const b = new Spot(L, 28.9, 28, EAST);
  bed(b, 1.8, 2.15, wood, { sheet: P.linen, pillow: P.ivory, cover: P.slate, fold: 0xa9a896, throw: P.linen });
  for (const u of [-1.16, 1.16]) {
    drawers(new Spot(L, 28.9, 28 + u, EAST), 0.5, 0.56, 0.45, 1, 2, wood);
    lamp(b, u, 0.56, 0.24, P.slateDark, P.ivory, power);
  }
  b.box(0, 1.52, 0.1, 1.8, 0.05, 0.2, P.greyWood, 'planks');
  b.books(-0.84, 1.57, 0.1, 0.5, 0.15, [P.slateDark, P.ivory, P.slate, P.ochre], 0.28);
  b.box(0.08, 1.57, 0.06, 0.52, 0.4, 0.03, 0x5a564c, 'planks', { rx: -0.08 });
  b.box(0.08, 1.61, 0.081, 0.42, 0.32, 0.012, P.ivory, 'flat', { rx: -0.08 });
  b.box(0.08, 1.62, 0.09, 0.42, 0.13, 0.012, P.slate, 'flat', { rx: -0.08 });
  b.rings(0.66, 1.57, 0.1, vase, P.ivory);
  k.rug(26.7, 28, 3.6, 3.3, P.slate, 0xa39a82);

  // Trunk at the foot of the bed, with a suitcase left open, half packed.
  const t = new Spot(L, 26.72, 28, EAST);
  t.solid(1.4, 0.72, 0.62);
  t.soft(0, 0.02, 0.31, 1.38, 0.48, 0.6, P.slateDark, 0.035, {}, 'grunge');
  for (const u of [-0.48, 0.48]) t.box(u, 0.01, 0.31, 0.07, 0.505, 0.625, P.greyWood, 'planks');
  t.box(0, 0.32, 0.615, 0.14, 0.12, 0.02, P.brass);
  t.box(0, 0.515, 0.33, 0.78, 0.16, 0.44, hide, 'grunge');
  t.box(0, 0.67, 0.33, 0.72, 0.012, 0.38, P.soot, 'fabric');
  t.soft(-0.18, 0.64, 0.33, 0.3, 0.1, 0.32, P.ivory, 0.025);
  t.soft(0.17, 0.64, 0.33, 0.3, 0.08, 0.32, P.slate, 0.025);
  t.box(0, 0.66, 0.08, 0.78, 0.44, 0.07, hide, 'grunge', { rx: -0.1 });
  t.box(0, 0.7, 0.122, 0.68, 0.35, 0.012, P.linen, 'fabric', { rx: -0.1 });

  // Dressing side, north wall: wardrobe squared into the corner, tallboy against it, dresser and mirror past the door.
  wardrobe(new Spot(L, 27.95, 22.1, NORTH), 1.9, 2.15, 0.62, 3, wood);
  const tall = new Spot(L, 26.51, 22.1, NORTH);
  drawers(tall, 0.94, 1.12, 0.5, 1, 4, wood, 2);
  tall.rings(-0.16, 1.12, 0.25, [[0, 0.4, 0.4], [0.18, 0.4, 0.4], [0.18, 0.43, 0.43], [0.25, 0.43, 0.43]], 0x8b8a80);
  tall.folded(0.24, 1.12, 0.26, 0.34, 0.34, [P.slate, P.linen], 0.07);
  const dress = new Spot(L, 21.95, 22.1, NORTH);
  drawers(dress, 1.8, 0.86, 0.5, 2, 3, wood);
  dress.disc(0, 1.62, 0, 0.92, 0.035, P.brass);
  dress.disc(0, 1.62, 0.035, 0.8, 0.012, 0x7b8f94);
  dress.rings(-0.62, 0.86, 0.24, vase, P.slate);
  dress.box(0.55, 0.86, 0.26, 0.42, 0.025, 0.28, P.walnut, 'planks');
  dress.rings(0.45, 0.885, 0.26, [[0, 0.09, 0.09], [0.13, 0.11, 0.11]], P.ivory);
  dress.box(0.65, 0.885, 0.26, 0.13, 0.05, 0.18, P.linen);

  // Daybed against the west wall, three equal frames centred over it.
  const day = new Spot(L, 20.1, 25, WEST);
  day.solid(2.1, 0.62, 0.92);
  day.box(0, 0, 0.46, 1.94, 0.12, 0.76, wood.dark);
  day.box(0, 0.12, 0.46, 2.1, 0.14, 0.92, P.greyWood, 'planks');
  for (const u of [-1.02, 1.02]) day.box(u, 0.12, 0.46, 0.06, 0.52, 0.92, 0x7f7a6e, 'planks');
  day.soft(0, 0.26, 0.47, 1.96, 0.2, 0.88, P.slateDark);
  for (const u of [-0.64, 0, 0.64]) day.soft(u, 0.45, 0.15, 0.6, 0.4, 0.17, u ? 0x8c9296 : P.linen, 0.06, { rx: -0.14 });
  day.soft(0.68, 0.27, 0.49, 0.5, 0.215, 0.895, P.linen, 0.03);
  const prints: [number, number, number, number, number][][] = [
    [[0.18, 0.82, 0.14, 0.5, P.slate], [0.18, 0.82, 0.5, 0.62, 0x9aa7ab]],
    [[0.3, 0.7, 0.16, 0.84, 0x4b5a66], [0.3, 0.7, 0.16, 0.42, P.ochre]],
    [[0.18, 0.82, 0.14, 0.36, 0x4b5a66], [0.44, 0.56, 0.36, 0.82, P.slate]]];
  prints.forEach((bands, i) => k.picture('+x', 20.1, 1.72, 25.68 - i * 0.68, 0.54, 0.72, 0x5a564c, P.ivory, bands));

  radiator(new Spot(L, 20.1, 27.68, WEST), 1.4);
  k.picture('-x', 28.886, 1.72, 24.4, 1.3, 0.86, P.greyWood, P.ivory, [[0, 1, 0, 0.4, 0x8a949a], [0.1, 0.5, 0.4, 0.74, P.slate], [0.62, 0.86, 0.4, 0.58, P.ochre]], 0, 0.06);

  // Low bookcase further along, a stopped clock over its middle.
  const low = new Spot(L, 20.1, 30.4, WEST);
  shelving(low, 2.2, 0.98, 0.4, 2, wood, 3, (row, y) => {
    if (row) {
      low.books(-1.04, y, 0.2, 0.62, 0.26, [P.slate, P.ivory, P.ochre, P.slateDark]);
      low.folded(0, y, 0.2, 0.5, 0.3, [P.linen, P.slate, P.ivory], 0.1);
      low.books(0.4, y, 0.2, 0.5, 0.26, [P.slateDark, P.linen, P.slate], 0.32);
    } else {
      for (const u of [-0.72, 0.72]) low.box(u, y, 0.21, 0.6, 0.32, 0.34, u < 0 ? P.slateDark : 0x8c8672, 'fabric');
      low.books(-0.34, y, 0.2, 0.68, 0.26, [P.olive, P.ivory, P.slate, P.slateDark], 0.36);
    }
  });
  low.rings(-0.78, 0.98, 0.2, [[0, 0.2, 0.2], [0.2, 0.28, 0.28]], P.ivory);
  for (let i = 0; i < 7; i++) low.box(-0.78 + (i - 3) * 0.05, 1.14, 0.2, 0.06, 0.42 - Math.abs(i - 3) * 0.05, 0.05, i % 2 ? 0x4f6048 : P.sage, 'flat', { rz: (3 - i) * 0.22, rx: (i % 3 - 1) * 0.2 });
  low.box(0.66, 0.98, 0.2, 0.34, 0.05, 0.26, P.slate); low.box(0.67, 1.03, 0.2, 0.3, 0.05, 0.24, P.ochre);
  low.disc(0, 1.72, 0, 0.56, 0.05, 0x4a4740); low.disc(0, 1.72, 0.05, 0.47, 0.01, P.ivory);
  low.box(0, 1.72, 0.064, 0.025, 0.17, 0.008, P.soot); low.bar(0, 1.72, 0.11, 1.77, 0.064, 0.025, P.soot);

  // Study: desk centred on the window, chair in front of it, one mat under both.
  const d = new Spot(L, 24.5, 33.9, SOUTH);
  d.solid(1.8, 0.8, 0.78);
  d.box(0, 0.745, 0.39, 1.8, 0.055, 0.78, 0x7f7a6e, 'planks');
  d.box(0, 0.3, 0.05, 1.7, 0.44, 0.04, P.greyWood, 'planks');
  for (const side of [-1, 1]) {
    d.box(side * 0.68, 0.05, 0.39, 0.4, 0.695, 0.68, 0x3f3d38, 'planks');
    for (let i = 0; i < 3; i++) {
      d.box(side * 0.68, 0.085 + i * 0.222, 0.735, 0.37, 0.195, 0.03, 0x858074, 'planks');
      d.box(side * 0.68, 0.18 + i * 0.222, 0.757, 0.14, 0.035, 0.02, P.iron);
    }
  }
  lamp(d, 0.66, 0.8, 0.3, P.brass, P.ivory, power);
  d.box(0, 0.8, 0.44, 0.7, 0.008, 0.46, P.slateDark, 'fabric');
  d.box(-0.02, 0.808, 0.44, 0.26, 0.045, 0.34, P.ivory, 'flat', { ry: 0.12 });
  d.box(-0.02, 0.853, 0.44, 0.28, 0.012, 0.36, 0x35506a, 'flat', { ry: 0.12 });
  for (let i = 0; i < 3; i++) d.box(-0.66, 0.8 + i * 0.045, 0.36, 0.3, 0.042, 0.4, i === 1 ? P.linen : P.ivory, 'flat', { ry: (i - 1) * 0.06 });
  d.rings(0.4, 0.8, 0.3, [[0, 0.09, 0.09], [0.11, 0.12, 0.12]], P.terracotta);
  chair(new Spot(L, 24.5, 32.32, NORTH), P.oak, P.slate);
  k.rug(24.5, 32.3, 2.6, 1.7, 0x586673, 0xa39a82);

  // Ivory curtains either side of the desk, on one iron rail.
  k.box(24.5, 2.44, 33.79, 3.1, 0.05, 0.05, P.iron);
  for (const u of [-1.21, 1.21]) d.curtain(u, 0.03, 0.12, 0.56, 2.42, P.linen, 4);

  // The broad print: pale sky, low sun, dark headland. Centred on the wall between corner and curtain.
  k.picture('-z', 21.55, 1.72, 33.886, 2.1, 1.16, P.greyWood, P.ivory,
    [[0, 1, 0, 0.34, P.slateDark], [0, 1, 0.34, 0.42, 0x7f94a4], [0.55, 1, 0.34, 0.56, P.slate], [0.76, 1, 0.5, 0.68, P.slate]], 0, 0.07);
  k.rings(21.9, 1.89, 33.845, [[0, 0.3, 0.3], [0.012, 0.3, 0.3]], P.ochre, 'flat', 0.58, { rx: -Math.PI / 2 });

  // Reading corner: full bookcase in the corner, armchair, footstool, side table.
  const shelf = new Spot(L, 28, 33.9, SOUTH);
  shelving(shelf, 1.8, 2.12, 0.4, 5, wood, 2, (row, y) => {
    const cols = [P.slateDark, P.ivory, P.slate, P.ochre, P.olive, P.linen];
    if (row === 0) { for (const u of [-0.44, 0.44]) shelf.box(u, y, 0.2, 0.7, 0.28, 0.32, u < 0 ? 0x8c8672 : P.slateDark, 'fabric'); return; }
    shelf.books(row % 2 ? -0.84 : 0.05, y, 0.2, 0.78, 0.26, cols.slice(row % 3), 0.32);
    if (row === 1) shelf.books(0.05, y, 0.2, 0.5, 0.26, cols, 0.3);
    if (row === 2) shelf.folded(-0.44, y, 0.2, 0.5, 0.3, [P.linen, P.slate, P.ivory], 0.09);
    if (row === 3) shelf.rings(0.42, y, 0.2, vase, P.ivory);
    if (row === 4) shelf.box(-0.44, y, 0.2, 0.46, 0.2, 0.28, 0x8c8672, 'grunge');
  });
  const arm = new Spot(L, 28.9, 31.75, EAST);
  sofa(arm, 0.94, 0.92, 1, 0x6e4c36, 0x7e5a42, wood.dark, 0.86);
  arm.soft(-0.02, 0.5, 0.47, 0.42, 0.34, 0.13, P.linen, 0.05, { rx: -0.3 });
  const stool = new Spot(L, 27.4, 31.75, EAST);
  stool.solid(0.56, 0.42, 0.48);
  stool.box(0, 0, 0.24, 0.44, 0.12, 0.36, wood.dark); stool.soft(0, 0.12, 0.24, 0.56, 0.3, 0.48, 0x7e5a42, 0.06);
  const side = new Spot(L, 28.9, 30.98, EAST);
  table(side, 0.5, 0.56, 0.5, 0x7f7a6e, P.greyWood, 0.04);
  side.box(0.02, 0.56, 0.25, 0.24, 0.05, 0.32, P.ochre, 'flat', { ry: 0.15 });
  side.rings(-0.14, 0.56, 0.16, [[0, 0.09, 0.09], [0.12, 0.11, 0.11]], P.ivory);
}

/** Room 5, student room. x 10.1..17.9, z 8.1..17.9. Moss, ochre, plywood. Signature: the pinboard round the window. */
export function furnishRoom5(L: Level) {
  const k = L.kit, power = powerOf(L, 14, 13), room: Room = [10.1, 17.9, 8.1, 17.9];
  const ply = 0xa0865c, edge = 0xc2ad80, mossDark = 0x4a5636, ochre = 0x94784a;
  const wood: Wood = { body: ply, front: 0xb0966a, dark: 0x4a3a28, pull: P.charcoal };
  band(k, room, 14, 's', 0, 0.12, 0.03, P.oak);
  casing(k, 14, 17.9, -1, P.oak);

  // Work wall: one long plywood desk centred on the window, one cream pinboard framing the window over it.
  const d = new Spot(L, 14, 8.1, NORTH);
  d.solid(3.4, 0.8, 0.8);
  d.box(0, 0.735, 0.4, 3.392, 0.03, 0.792, edge);
  d.box(0, 0.765, 0.4, 3.4, 0.035, 0.8, 0x94784e, 'planks');
  for (const u of [-1.4, 1.4]) {
    d.box(u, 0.65, 0.4, 0.09, 0.085, 0.7, P.oak, 'planks');
    for (const s of [-1, 1]) d.box(u, 0, 0.4 + s * 0.22, 0.06, 0.7, 0.07, P.oak, 'planks', { rx: s * -0.24 });
    d.box(u, 0.24, 0.4, 0.05, 0.06, 0.5, P.oak, 'planks');
  }
  d.box(0.86, 0.05, 0.4, 0.42, 0.68, 0.62, ply, 'planks');
  for (let i = 0; i < 3; i++) {
    d.box(0.86, 0.075 + i * 0.22, 0.72, 0.38, 0.2, 0.025, 0xb0966a, 'planks');
    d.box(0.86, 0.17 + i * 0.22, 0.738, 0.13, 0.035, 0.02, P.charcoal);
  }
  for (const u of [-1.32, 1.32]) { d.box(u, 0.98, 0.012, 0.76, 1.64, 0.024, ply, 'planks'); d.box(u, 1.02, 0.026, 0.68, 1.56, 0.01, P.cream); }
  d.box(0, 2.34, 0.012, 1.9, 0.28, 0.024, ply, 'planks'); d.box(0, 2.38, 0.026, 2.02, 0.2, 0.01, P.cream);
  const pin = (u: number, y: number, w: number, h: number, c: number, low = 0, lc = 0) => {
    d.box(u, y, 0.034, w, h, 0.006, c); if (low) d.box(u, y, 0.039, w, h * low, 0.006, lc);
  };
  pin(-1.32, 1.75, 0.5, 0.68, 0x7c8a58, 0.4, mossDark); pin(-1.45, 1.14, 0.3, 0.46, P.ivory, 0.5, 0x9a9a84); pin(-1.12, 1.2, 0.2, 0.32, P.ochre);
  pin(1.32, 1.12, 0.5, 0.62, P.ochre, 0.34, 0x7d5f38); pin(1.17, 1.9, 0.28, 0.38, P.slate, 0.45, P.slateDark);
  pin(1.5, 1.88, 0.24, 0.34, P.ivory); d.box(1.5, 1.93, 0.041, 0.18, 0.25, 0.006, 0x7a6450); d.box(1.5, 1.93, 0.046, 0.08, 0.16, 0.006, 0xb09878);   // the one photograph
  for (const [u, c] of [[-0.6, P.ivory], [-0.2, 0x7c8a58], [0.2, P.ivory], [0.6, P.ochre]]) pin(u, 2.41, 0.24, 0.15, c);
  d.box(0, 2.0, 0.2, 1.66, 0.3, 0.014, ochre, 'fabric'); d.box(0, 1.98, 0.2, 1.68, 0.045, 0.035, P.oak, 'planks');   // blind, a third down

  d.box(0, 0.8, 0.44, 0.44, 0.045, 0.34, P.ivory, 'flat', { ry: -0.1 });
  d.box(0, 0.845, 0.44, 0.46, 0.014, 0.36, P.charcoal, 'flat', { ry: -0.1 });
  d.box(0.13, 0.859, 0.45, 0.05, 0.006, 0.36, P.ochre, 'flat', { ry: -0.1 });
  [P.moss, P.ivory, P.ochre].forEach((c, i) => d.box(-1.3, 0.8 + i * 0.09, 0.36, 0.34 - i * 0.03, 0.086, 0.26, c, 'flat', { ry: 0.1 - i * 0.12 }));
  d.books(0.98, 0.8, 0.2, 0.62, 0.24, [P.moss, P.ivory, P.ochre, P.terracotta, mossDark], 0.32);
  d.rings(-0.62, 0.8, 0.24, [[0, 0.13, 0.13], [0.16, 0.15, 0.15]], P.terracotta);
  d.box(-0.64, 0.92, 0.24, 0.03, 0.22, 0.03, P.oak, 'flat', { rz: 0.16 }); d.box(-0.59, 0.92, 0.25, 0.03, 0.26, 0.03, edge, 'flat', { rz: -0.12 });
  chair(new Spot(L, 14, 9.72, SOUTH), P.oak, P.moss);

  // Bookcase fills the corner up to the desk; open cubes do the same on the other side.
  const shelf = new Spot(L, 11.19, 8.1, NORTH);
  shelving(shelf, 2.18, 2.05, 0.42, 4, wood, 2, (row, y) => {
    if (row === 0) for (const u of [-0.53, 0.53]) {
      shelf.box(u, y, 0.22, 0.8, 0.36, 0.36, u < 0 ? mossDark : 0x8c8672, 'fabric'); shelf.box(u, y + 0.22, 0.405, 0.2, 0.05, 0.012, P.oak);
    }
    if (row === 1) { shelf.books(-1.02, y, 0.21, 0.86, 0.27, [P.ochre, P.moss, P.ivory, P.terracotta], 0.4); shelf.folded(0.5, y, 0.21, 0.6, 0.32, [P.moss, ochre, P.linen], 0.1); }
    if (row === 2) {
      shelf.books(0.05, y, 0.21, 0.66, 0.27, [mossDark, P.ivory, P.ochre, P.slate], 0.38);
      shelf.box(-0.55, y, 0.21, 0.6, 0.3, 0.32, 0x8a6c48, 'grunge'); shelf.box(-0.55, y + 0.12, 0.375, 0.18, 0.06, 0.01, P.linen);
    }
    if (row === 3) {
      shelf.rings(-0.6, y, 0.21, [[0, 0.17, 0.17], [0.19, 0.25, 0.25]], P.terracotta);
      for (let i = 0; i < 5; i++) shelf.box(-0.6 + (i - 2) * 0.05, y + 0.15, 0.21, 0.055, 0.28 - Math.abs(i - 2) * 0.04, 0.05, i % 2 ? 0x7d7a40 : P.moss, 'flat', { rz: (2 - i) * 0.24 });
      shelf.books(0.4, y, 0.21, 0.5, 0.27, [P.ivory, P.moss, P.ochre], 0.36);
    }
  });
  const cube = new Spot(L, 16.81, 8.1, NORTH);
  shelving(cube, 2.18, 0.84, 0.42, 1, wood, 3, (_, y) => {
    cube.folded(-0.71, y, 0.21, 0.56, 0.34, [ochre, P.linen, mossDark, ochre], 0.12);
    cube.books(-0.3, y, 0.21, 0.58, 0.28, [P.ivory, P.moss, P.terracotta, P.ochre], 0.5);
    cube.box(0.71, y, 0.22, 0.58, 0.46, 0.36, mossDark, 'fabric');
  });
  cube.soft(0.56, 0.84, 0.22, 0.44, 0.48, 0.26, P.slateDark, 0.09); cube.soft(0.56, 0.88, 0.36, 0.32, 0.22, 0.09, P.slate, 0.03);
  cube.box(0.56, 1.14, 0.355, 0.36, 0.05, 0.03, P.linen);
  cube.rings(-0.7, 0.84, 0.21, vase, P.ochre);
  k.picture('+z', 16.81, 1.72, 8.1, 1.5, 0.86, ply, 0xc9b98e, [[0, 1, 0, 0.3, mossDark], [0, 0.55, 0.3, 0.5, 0x76804f], [0.62, 0.84, 0.44, 0.84, P.terracotta]]);

  // Bed squared into the corner, cover turned back, a crate for a nightstand.
  const b = new Spot(L, 10.82, 17.9, SOUTH);
  bed(b, 1.44, 2.1, wood, { sheet: P.linen, pillow: P.ivory, cover: ochre, fold: 0xa88c5c, throw: mossDark }, 1, 0.9);
  b.soft(0.24, 0.6, 0.5, 0.42, 0.36, 0.14, mossDark, 0.05, { rx: -0.34 });
  const crate = new Spot(L, 11.8, 17.9, SOUTH);
  crate.solid(0.5, 0.5, 0.42);
  for (const y of [0, 0.17, 0.34]) crate.box(0, y, 0.21, 0.5, 0.14, 0.42, P.oak, 'planks');
  crate.box(0, 0.02, 0.21, 0.46, 0.45, 0.38, wood.dark); crate.box(0, 0.475, 0.21, 0.5, 0.025, 0.42, ply, 'planks');
  crate.box(-0.04, 0.5, 0.22, 0.2, 0.05, 0.28, P.slate, 'flat', { ry: 0.12 }); crate.rings(0.15, 0.5, 0.14, [[0, 0.09, 0.09], [0.12, 0.11, 0.11]], P.ivory);
  k.picture('+x', 10.1, 1.62, 16.8, 1.1, 0.8, ply, P.cream, [[0.08, 0.46, 0.12, 0.88, 0x7c8a58], [0.54, 0.92, 0.12, 0.5, P.ochre], [0.54, 0.92, 0.58, 0.88, 0x5b6b74]]);

  // Lounge on the light's axis: sofa, low table, dead television opposite. Rug, table and lantern share one centre.
  const cx = 15.8, cz = 13;
  k.box(17.893, 0.12, cz, 0.014, 2.3, 3.0, 0x5a6042, 'grunge');
  const s = new Spot(L, 17.9, cz, EAST);
  sofa(s, 2.1, 0.92, 2, 0x86703f, ochre, 0x3a2c20, 0.74);
  s.soft(-0.68, 0.47, 0.48, 0.42, 0.38, 0.14, mossDark, 0.05, { rx: -0.3 });
  s.soft(0.62, 0.3, 0.54, 0.5, 0.19, 0.77, P.linen, 0.03);
  k.picture('-x', 17.886, 1.66, cz, 1.6, 0.8, ply, 0xc9b98e, [[0, 1, 0, 0.36, 0x6d5636], [0.08, 0.4, 0.36, 0.72, P.moss], [0.5, 0.92, 0.36, 0.56, P.terracotta]]);
  k.rug(cx, cz, 2.3, 4.4, 0x4f523c, 0x857c58);
  const low = new Spot(L, cx, cz + 0.3, SOUTH);
  low.solid(0.6, 0.36, 0.6);
  low.box(0, 0.3, 0.3, 0.6, 0.06, 0.6, ply, 'planks'); low.box(0, 0.06, 0.3, 0.5, 0.04, 0.5, ply, 'planks');
  for (const u of [-0.24, 0.24]) for (const v of [0.06, 0.54]) low.box(u, 0, v, 0.07, 0.3, 0.07, P.oak, 'planks');
  low.box(-0.08, 0.36, 0.34, 0.28, 0.03, 0.36, P.moss, 'flat', { ry: 0.14 }); low.rings(0.18, 0.36, 0.16, [[0, 0.1, 0.1], [0.12, 0.12, 0.12]], P.terracotta);
  k.box(cx, 2.72, cz, 0.02, 0.28, 0.02, P.charcoal);
  k.rings(cx, 2.44, cz, [[0, 0.56, 0.56], [0.14, 0.48, 0.48], [0.27, 0.2, 0.2]], P.ivory, 'flat', 0.55);
  L.box(cx - 0.23, cx + 0.23, 2.38, 2.44, cz - 0.23, cz + 0.23, power, false);
  k.rings(cx, 2.1, cz, [[0, 0.2, 0.2], [0.13, 0.48, 0.48], [0.28, 0.56, 0.56]], P.ivory, 'flat', 0.55);
  for (const z of [cz - 1.75, cz + 1.75]) {
    const c = new Spot(L, cx, z + 0.28, SOUTH);
    c.solid(0.56, 0.33, 0.56); c.soft(0, 0.02, 0.28, 0.56, 0.31, 0.56, z < cz ? P.moss : 0x7d5f38, 0.1);
  }
  const tv = new Spot(L, 10.1, cz, WEST);
  shelving(tv, 1.7, 0.46, 0.42, 1, wood, 2, (_, y) => { tv.books(-0.78, y, 0.2, 0.7, 0.28, [P.ivory, mossDark, P.ochre], 0.28); tv.box(0.42, y, 0.21, 0.56, 0.18, 0.32, P.charcoal); });
  tv.box(0, 0.46, 0.2, 0.42, 0.03, 0.26, P.soot); tv.box(0, 0.49, 0.18, 0.08, 0.08, 0.06, P.soot);
  tv.box(0, 0.55, 0.19, 1.06, 0.64, 0.07, P.charcoal); tv.box(0, 0.59, 0.229, 0.98, 0.55, 0.008, 0x1d2327);
  tv.rings(0.7, 0.46, 0.2, [[0, 0.14, 0.14], [0.14, 0.2, 0.2]], P.terracotta);

  k.picture('+x', 10.1, 1.8, cz, 1.5, 0.76, ply, 0xc9b98e, [[0, 0.32, 0, 1, mossDark], [0.32, 0.66, 0, 1, 0x967a48], [0.12, 0.88, 0.36, 0.62, P.cream]]);

  // Clothes rail between the cubes and the sofa.
  const rail = new Spot(L, 17.9, 10.35, EAST);
  rail.solid(1.6, 1.62, 0.5);
  for (const u of [-0.77, 0.77]) { rail.box(u, 0, 0.25, 0.045, 1.62, 0.045, P.charcoal); rail.box(u, 0, 0.25, 0.05, 0.05, 0.48, P.charcoal); }
  rail.box(0, 1.58, 0.25, 1.58, 0.04, 0.04, P.charcoal); rail.box(0, 0.16, 0.25, 1.54, 0.035, 0.4, ply, 'planks');
  [0x5b6b74, P.linen, P.moss, ochre, P.charcoal, 0x7d5f38, mossDark, P.linen, P.slateDark].forEach((c, i) => {
    const h = 0.78 + ((i * 5) % 4) * 0.08;
    rail.rings(-0.62 + i * 0.15, 1.56 - h, 0.25, [[0, 0.11, 0.42], [h * 0.82, 0.1, 0.4], [h, 0.05, 0.12]], c, 'fabric', 0.3);
  });
  for (const u of [-0.5, -0.34, 0.3, 0.46]) rail.soft(u, 0.195, 0.24, 0.11, 0.1, 0.28, u < 0 ? 0x7a7264 : P.charcoal, 0.03);

  // Bicycle parked flat against the west wall.
  const bike = new Spot(L, 10.1, 10.35, WEST), metal = 0x4f6b68;
  bike.solid(1.72, 0.98, 0.42);
  for (const u of [-0.53, 0.53]) {
    bike.geo(new THREE.TorusGeometry(0.315, 0.026, 4, 14), u, 0.34, 0.2, P.soot);
    bike.box(u, 0.3, 0.2, 0.06, 0.08, 0.1, P.steel);
  }
  for (const [a, e, c, f] of [[-0.53, 0.34, -0.06, 0.3], [-0.06, 0.3, -0.2, 0.8], [-0.53, 0.34, -0.17, 0.7], [-0.06, 0.3, 0.36, 0.72], [-0.17, 0.72, 0.34, 0.78], [0.53, 0.34, 0.34, 0.9]]) bike.bar(a, e, c, f, 0.2, 0.042, metal);
  bike.soft(-0.21, 0.82, 0.2, 0.26, 0.07, 0.15, P.walnut, 0.025); bike.box(0.34, 0.9, 0.2, 0.05, 0.05, 0.4, P.charcoal); bike.box(-0.06, 0.24, 0.24, 0.13, 0.13, 0.03, P.steel);

  k.picture('+x', 10.1, 1.76, 10.35, 1.1, 0.8, ply, P.cream, [[0.08, 0.92, 0.1, 0.46, 0x5b6b74], [0.3, 0.7, 0.46, 0.86, P.moss]]);

  // Drawers and a mirror in the last corner.
  const chest = new Spot(L, 17.13, 17.9, SOUTH);
  drawers(chest, 1.54, 0.88, 0.5, 2, 3, wood, 5);
  chest.box(0, 1.12, 0.018, 0.9, 1.0, 0.035, ply, 'planks'); chest.box(0, 1.17, 0.037, 0.8, 0.9, 0.008, 0x7b8f8a);
  chest.folded(-0.42, 0.88, 0.25, 0.46, 0.36, [P.moss, P.linen], 0.08); chest.rings(0.5, 0.88, 0.24, vase, P.ivory);
  k.picture('-x', 17.9, 1.66, 16.28, 0.7, 0.9, ply, P.cream, [[0.24, 0.76, 0.14, 0.84, mossDark], [0.38, 0.62, 0.3, 0.64, P.ochre]]);
  k.picture('-x', 17.9, 1.66, 15.36, 0.7, 0.9, ply, P.cream, [[0.2, 0.8, 0.14, 0.5, P.ochre], [0.2, 0.8, 0.56, 0.84, 0x7c8a58]]);
}

/** Room 6, spare and box room. x 18.1..25.9, z 8.1..17.9. Clay, charcoal, dark timber. Signature: the stripped bed with its tied bedroll. */
export function furnishRoom6(L: Level) {
  const k = L.kit, power = powerOf(L, 22, 13), room: Room = [18.1, 25.9, 8.1, 17.9];
  const timber = 0x46342a, worn = 0x6a5038, clay = 0x78503c, card = 0x8a6c48, strap = 0x2c241f;
  const wood: Wood = { body: timber, front: worn, dark: 0x241a15, pull: P.soot };
  band(k, room, 22, 's', 0.13, 0.75, 0.018, 0x60493c, 'grunge');
  band(k, room, 22, 's', 0, 0.14, 0.03, timber);
  casing(k, 22, 17.9, -1, timber);

  // Single bed squared into the corner, stripped to its ticking, bedding rolled and tied at the head.
  const b = new Spot(L, 25.3, 8.1, NORTH);
  b.solid(1.2, 0.6, 2.1);
  b.box(0, 0, 1.05, 1.04, 0.12, 1.94, wood.dark); b.box(0, 0.12, 1.05, 1.2, 0.2, 2.1, timber, 'planks');
  b.box(0, 0.12, 0.05, 1.2, 0.9, 0.1, timber, 'planks'); b.box(0, 1.02, 0.06, 1.2, 0.05, 0.12, worn, 'planks'); b.box(0, 0.12, 2.05, 1.2, 0.52, 0.1, timber, 'planks');
  b.soft(0, 0.32, 1.05, 1.14, 0.17, 1.88, P.linen, 0.04);
  for (const u of [-0.42, -0.14, 0.14, 0.42]) b.box(u, 0.484, 1.05, 0.11, 0.012, 1.78, P.charcoal, 'fabric');
  b.rings(-0.55, 0.68, 0.34, [[0, 0.3, 0.3], [0.05, 0.4, 0.4], [1.05, 0.4, 0.4], [1.1, 0.3, 0.3]], clay, 'fabric', 0.58, { rz: -Math.PI / 2 });
  for (const u of [-0.32, 0.26]) b.rings(u, 0.68, 0.34, [[0, 0.42, 0.42], [0.06, 0.42, 0.42]], P.charcoal, 'flat', 0.58, { rz: -Math.PI / 2 });
  b.folded(0, 0.496, 1.62, 0.8, 0.5, [P.charcoal, clay], 0.08);

  // Along the north wall, edge to edge: wardrobe, suitcases, sewing table on the window's axis, drawers, bed.
  wardrobe(new Spot(L, 19.05, 8.1, NORTH), 1.9, 2.12, 0.62, 2, wood);
  const bags = new Spot(L, 20.58, 8.1, NORTH);
  bags.solid(0.96, 0.78, 0.6);
  let top = 0.01;
  for (const [w, h, d, c] of [[0.94, 0.3, 0.57, 0x4b4038], [0.84, 0.26, 0.52, 0x6b4636], [0.68, 0.2, 0.44, 0x3f454a]]) {
    bags.soft(0, top, d / 2 + 0.01, w, h - 0.01, d, c, 0.035, {}, 'grunge');
    for (const u of [-0.3, 0.3]) bags.box(u * w, top - 0.002, d / 2 + 0.01, 0.055, h - 0.004, d + 0.012, strap);
    bags.box(0, top + h * 0.42, d + 0.02, 0.2, 0.045, 0.03, strap);
    top += h;
  }
  const sew = new Spot(L, 22, 8.1, NORTH);
  table(sew, 1.7, 0.78, 0.7, worn, timber);
  sew.box(-0.1, 0.78, 0.36, 0.52, 0.05, 0.24, 0x57412f, 'planks'); sew.box(-0.1, 0.83, 0.36, 0.46, 0.05, 0.18, P.soot);   // sewing machine
  sew.box(0.08, 0.86, 0.36, 0.11, 0.25, 0.13, P.soot); sew.box(-0.08, 1.05, 0.36, 0.38, 0.1, 0.12, P.soot); sew.box(-0.26, 0.92, 0.36, 0.09, 0.16, 0.11, P.soot);
  sew.rings(0.15, 1.0, 0.36, [[0, 0.17, 0.17], [0.035, 0.17, 0.17]], P.steel, 'flat', 0.58, { rz: -Math.PI / 2 });
  sew.folded(0.58, 0.78, 0.34, 0.38, 0.4, [clay, P.linen, P.charcoal], 0.07);
  lamp(sew, -0.66, 0.78, 0.28, P.iron, P.linen, power);
  chair(new Spot(L, 22, 9.42, SOUTH), timber, clay);
  const chest = new Spot(L, 23.79, 8.1, NORTH);
  drawers(chest, 1.8, 0.92, 0.5, 2, 4, wood, 5);
  chest.box(-0.4, 0.92, 0.26, 0.62, 0.3, 0.38, card, 'grunge'); chest.box(-0.4, 0.923, 0.26, 0.1, 0.302, 0.386, 0xa88f68);
  chest.folded(0.45, 0.92, 0.26, 0.5, 0.36, [P.linen, P.charcoal, clay], 0.085);
  k.picture('+z', 23.79, 1.78, 8.1, 0.95, 0.66, timber, 0x9a8c74, [[0, 1, 0, 0.4, 0x5d4a3c], [0.55, 0.85, 0.4, 0.72, clay]]);
  k.box(22, 2.44, 8.22, 2.5, 0.045, 0.045, P.iron);
  for (const u of [-1.0, 1.0]) sew.curtain(u, 0.94, 0.12, 0.46, 1.5, 0x7a5444, 3);

  // Work table under the ceiling light, on a mat with the same centre: ironing half done.
  const t = new Spot(L, 22, 12.55, NORTH);
  table(t, 1.9, 0.8, 0.9, timber, timber, 0.06);
  t.box(0, 0.2, 0.45, 1.7, 0.04, 0.7, timber, 'planks');
  for (const u of [-0.45, 0.45]) { t.box(u, 0.57, 0.875, 0.7, 0.15, 0.025, worn, 'planks'); t.box(u, 0.63, 0.89, 0.2, 0.04, 0.012, P.soot); }
  t.box(-0.32, 0.8, 0.45, 1.0, 0.03, 0.62, 0x8c8068, 'fabric');
  shirt(t, -0.4, 0.83, 0.44);
  t.soft(0.04, 0.83, 0.42, 0.13, 0.07, 0.26, P.iron, 0.03); t.box(0.04, 0.93, 0.4, 0.045, 0.035, 0.2, P.soot);
  for (const v of [0.32, 0.48]) t.box(0.04, 0.89, v, 0.04, 0.05, 0.03, P.soot);
  t.folded(0.6, 0.8, 0.42, 0.42, 0.46, [P.linen, clay, 0x565248, P.linen], 0.075);
  t.rings(0.34, 0.8, 0.72, [[0, 0.11, 0.11], [0.12, 0.12, 0.12]], P.iron);
  k.box(22, 0.003, 13, 3.5, 0.01, 2.5, 0x3f3b38, 'fabric');
  for (const x of [20.72, 23.28]) k.box(x, 0.013, 13, 0.42, 0.005, 2.5, 0x6e4e3e, 'fabric');

  // Moving boxes against the west wall, stepping down in one straight row.
  const row = new Spot(L, 18.1, 11.6, WEST);
  [3, 3, 2, 1].forEach((n, i) => {
    const u = 0.96 - i * 0.64;
    row.solid(0.64, n * 0.5, 0.66, u);
    for (let j = 0; j < n; j++) {
      row.box(u, j * 0.5, 0.33, 0.625, 0.49, 0.65, (i + j) % 2 ? card : 0x7b5f3e, 'grunge');
      row.box(u, j * 0.5 + 0.003, 0.33, 0.1, 0.492, 0.656, 0xa88f68);                                // tape
      if ((i + j) % 3 === 0) row.box(u - 0.17, j * 0.5 + 0.16, 0.657, 0.16, 0.12, 0.008, P.linen);   // blank label
    }
  });
  row.folded(-0.96, 0.5, 0.33, 0.46, 0.46, [P.linen, P.charcoal], 0.08);

  // Three folding chairs stacked flat together, then the shelves in the corner by the door.
  const fold = new Spot(L, 18.1, 14.6, WEST);
  fold.solid(0.5, 0.96, 0.36);
  for (let i = 0; i < 3; i++) {
    const v = 0.06 + i * 0.12, c = i % 2 ? worn : card;
    for (const u of [-0.21, 0.21]) fold.box(u, 0, v, 0.045, 0.96, 0.04, c, 'planks');
    fold.box(0, 0.74, v, 0.38, 0.17, 0.03, c, 'planks'); fold.box(0, 0.24, v + 0.02, 0.38, 0.38, 0.03, c, 'planks');
  }
  k.box(18.104, 1.36, 14.6, 0.008, 0.68, 0.95, 0x5e8580, 'grunge');   // clean patch where a picture hung
  const store = new Spot(L, 19.2, 17.9, SOUTH);
  shelving(store, 2.2, 2.0, 0.45, 4, wood, 2, (r, y) => {
    if (r === 0) for (const u of [-0.76, -0.3, 0.52]) store.box(u, y, 0.23, u > 0 ? 0.78 : 0.4, 0.34, 0.36, u > 0 ? card : 0x7b5f3e, 'grunge');
    if (r === 1) {
      [P.steel, clay, P.linen].forEach((c, i) => store.rings(-0.86 + i * 0.26, y, 0.24, [[0, 0.22, 0.22], [0.22, 0.22, 0.22], [0.22, 0.235, 0.235], [0.25, 0.235, 0.235]], c));
      store.folded(0.52, y, 0.23, 0.66, 0.36, [P.charcoal, clay, P.linen], 0.1);
    }
    if (r === 2) {
      store.box(-0.54, y, 0.23, 0.8, 0.32, 0.36, card, 'grunge'); store.box(-0.54, y + 0.003, 0.23, 0.1, 0.322, 0.366, 0xa88f68);
      store.books(0.08, y, 0.22, 0.7, 0.28, [clay, P.linen, P.charcoal, worn], 0.36);
    }
    if (r === 3) {
      store.folded(-0.54, y, 0.23, 0.7, 0.36, [P.linen, 0x565248], 0.12);
      store.soft(0.52, y, 0.23, 0.7, 0.28, 0.36, 0x4b4038, 0.03, {}, 'grunge'); store.box(0.52, y + 0.1, 0.415, 0.18, 0.04, 0.02, strap);
    }
  });

  // Spare mattress stood on edge against the east wall; one iron hook and a drying towel past the bed.
  const spare = new Spot(L, 25.9, 13.2, EAST);
  spare.solid(2.0, 1.36, 0.26);
  spare.soft(0, 0.01, 0.13, 2.0, 1.34, 0.24, P.linen, 0.05);
  for (let i = 0; i < 6; i++) spare.box((i - 2.5) * 0.33, 0.07, 0.252, 0.12, 1.22, 0.008, P.charcoal, 'fabric');
  for (const y of [0.4, 0.94]) spare.box(0, y, 0.13, 2.012, 0.05, 0.262, 0x6b5138);
  const hook = new Spot(L, 25.9, 11.2, EAST);
  hook.box(0, 1.74, 0.02, 0.56, 0.13, 0.04, timber, 'planks'); hook.box(0, 1.77, 0.09, 0.04, 0.05, 0.12, P.iron); hook.box(0, 1.8, 0.14, 0.04, 0.07, 0.03, P.iron);
  hook.curtain(0, 0.98, 0.1, 0.38, 0.82, P.linen, 2);

  // Past the mattress a flat trunk with a print over it; by the door a radiator and the ironing board on its peg.
  const trunk = new Spot(L, 25.9, 15.1, EAST);
  trunk.solid(1.2, 0.5, 0.58);
  trunk.soft(0, 0.01, 0.29, 1.18, 0.48, 0.56, 0x3f454a, 0.03, {}, 'grunge');
  for (const u of [-0.4, 0.4]) trunk.box(u, 0.005, 0.29, 0.07, 0.492, 0.578, worn, 'planks');
  trunk.box(0, 0.32, 0.575, 0.14, 0.11, 0.015, P.brass);
  trunk.folded(0, 0.49, 0.29, 0.6, 0.42, [clay, P.linen], 0.08);
  k.picture('-x', 25.9, 1.7, 15.1, 0.9, 0.7, timber, 0x9a8c74, [[0, 1, 0, 0.34, 0x5d4a3c], [0.16, 0.44, 0.34, 0.7, 0x565248]]);
  radiator(new Spot(L, 23.7, 17.9, SOUTH), 1.2);
  const iron = new Spot(L, 25.1, 17.9, SOUTH);
  iron.box(0, 1.93, 0.03, 0.3, 0.09, 0.06, timber, 'planks');
  iron.rings(0, 0.5, 0.075, [[0, 0.38, 0.05], [1.0, 0.38, 0.05], [1.3, 0.24, 0.05], [1.42, 0.12, 0.05]], 0x8c8068, 'fabric', 0.2);
  iron.box(0, 0.5, 0.075, 0.39, 0.09, 0.06, P.iron);
}
