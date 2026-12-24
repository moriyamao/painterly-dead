import * as THREE from 'three';
import { boxGeo, uniqueMat, type TexName } from '../materials';
import { glowMat } from '../vfx';
import type { Level } from '../level';

/**
 * Shared furniture kit. Every piece in the world with the same finish is merged into one
 * vertex-coloured mesh, so a new room costs triangles but no draw calls once a finish is in use.
 * Nothing here adds colliders, lights or random numbers: use level.solid() for hit boxes.
 */
export type Finish = 'flat' | 'grunge' | 'planks' | 'boucle' | 'stone' | 'tiles' | 'peeling' | 'fabric'
  /** The city's own: walls of windows, limestone, roofs, wood with grain, and light. `glow` colours may go above 1. */
  | 'glass' | 'limestone' | 'ashlar' | 'roofing' | 'wood' | 'glow';
export interface Turn { rx?: number; ry?: number; rz?: number }
/** [height from the base, width, depth] of one horizontal outline. */
export type Ring = [number, number, number];

// Shared colours for the residential rooms. Muted, one step apart in value.
export const P = {
  walnut: 0x4a3222, oak: 0x7a5a38, greyWood: 0x6a665c, ply: 0xa58a5e,
  cream: 0xd8ccb0, linen: 0xc4b797, ivory: 0xe2dac2, sage: 0x6f8066, sageDark: 0x4d5c4a, olive: 0x5d6142,
  slate: 0x4a5f76, slateDark: 0x33485e, teal: 0x3f6b68, terracotta: 0x9a5a3c, clay: 0x8a5848, ochre: 0xa8843c,
  moss: 0x5c6b3a, charcoal: 0x35363a, soot: 0x26272a, iron: 0x596068, steel: 0x7f8a8c, brass: 0xa88a4a, wicker: 0x9a7848,
};

interface Bin { pos: number[]; nor: number[]; uv: number[]; col: number[] }

type Points = THREE.BufferAttribute | THREE.InterleavedBufferAttribute;
const unitBox = new THREE.BoxGeometry(1, 1, 1).toNonIndexed(), matrix = new THREE.Matrix4(), euler = new THREE.Euler(), shade = new THREE.Color();

export class Kit {
  private bins = new Map<Finish, Bin>();
  /** `casts`: whether what is drawn here throws a moon shadow. `plain`: finishes drawn as another one, for what is only seen from afar. */
  constructor(private level: Level, private casts = true, private plain: Partial<Record<Finish, Finish>> = {}) {}

  /** Merge a geometry (any three.js geometry, centred as built) at a world position. */
  add(geo: THREE.BufferGeometry, x: number, y: number, z: number, color: number, finish: Finish = 'flat', turn: Turn = {}) {
    finish = this.plain[finish] ?? finish;
    let bin = this.bins.get(finish);
    if (!bin) this.bins.set(finish, bin = { pos: [], nor: [], uv: [], col: [] });
    const g = geo.index ? geo.toNonIndexed() : geo;
    if (!g.attributes.normal) g.computeVertexNormals();
    this.merge(bin, g.attributes.position, g.attributes.normal, g.attributes.uv, 1, 1, 1, null, x, y, z, color, turn);
  }
  /** Written out by hand: a whole city goes through here while the page loads. */
  private merge(bin: Bin, p: Points, n: Points, t: Points | undefined, w: number, h: number, d: number, size: readonly number[] | null, x: number, y: number, z: number, color: number, turn: Turn) {
    const e = matrix.makeRotationFromEuler(euler.set(turn.rx ?? 0, turn.ry ?? 0, turn.rz ?? 0, 'YXZ')).elements, c = shade.set(color), { pos, nor, uv, col } = bin;
    const P0 = p.array, N0 = n.array, T0 = t?.array;
    for (let i = 0, k = 0, u = 0; i < p.count; i++, k += 3, u += 2) {
      const a = P0[k] * w, b = P0[k + 1] * h, q = P0[k + 2] * d, i0 = N0[k], i1 = N0[k + 1], i2 = N0[k + 2], f = size ? (Math.floor(i / 12)) * 2 : 0;
      pos.push(e[0] * a + e[4] * b + e[8] * q + x, e[1] * a + e[5] * b + e[9] * q + y, e[2] * a + e[6] * b + e[10] * q + z);
      nor.push(e[0] * i0 + e[4] * i1 + e[8] * i2, e[1] * i0 + e[5] * i1 + e[9] * i2, e[2] * i0 + e[6] * i1 + e[10] * i2);
      uv.push(T0 ? T0[u] * (size ? size[f] * 0.5 : 1) : 0, T0 ? T0[u + 1] * (size ? size[f + 1] * 0.5 : 1) : 0);
      col.push(c.r, c.g, c.b);
    }
  }

  /** Plain box standing on y: centre x/z, base y. */
  box(x: number, y: number, z: number, w: number, h: number, d: number, color: number, finish: Finish = 'flat', turn?: Turn) {
    finish = this.plain[finish] ?? finish;
    let bin = this.bins.get(finish); if (!bin) this.bins.set(finish, bin = { pos: [], nor: [], uv: [], col: [] });
    const g = unitBox.attributes;   // the same faces as boxGeo(w, h, d), without making one
    this.merge(bin, g.position as Points, g.normal as Points, g.uv as Points, w, h, d, [d, h, w, d, w, h], x, y + h / 2, z, color, turn ?? {});
  }

  /** Stack of outlines with cut corners: tapered legs, baskets, bins, lampshades, vases. */
  rings(x: number, y: number, z: number, rings: Ring[], color: number, finish: Finish = 'flat', cut = 0.3, turn?: Turn) {
    this.add(ringGeo(rings, cut), x, y, z, color, finish, turn);
  }

  /** Broad-bevelled block for mattresses, cushions, pillows, luggage. bevel is in metres. */
  soft(x: number, y: number, z: number, w: number, h: number, d: number, color: number, finish: Finish = 'fabric', bevel = 0.06, turn?: Turn) {
    const b = Math.min(bevel, h / 2 - 0.001);
    this.rings(x, y, z, [[0, w - 2 * b, d - 2 * b], [b, w, d], [h - b, w, d], [h, w - 2 * b, d - 2 * b]], color, finish, Math.min(0.5, (2 * b) / Math.min(w, d)), turn);
  }

  /** Cloth lying over something: broad diagonal folds on top and an uneven hem. y is the hem. */
  drape(x: number, y: number, z: number, w: number, h: number, d: number, color: number, finish: Finish = 'fabric', fold = 0.035, turn?: Turn) {
    const g = new THREE.BoxGeometry(w, h, d, 10, 2, 8), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const px = p.getX(i), py = p.getY(i), pz = p.getZ(i), top = py / h + 0.5;
      const wave = Math.sin((px + pz * 0.6) * 9) * 0.6 + Math.sin(px * 4 - pz * 7) * 0.4;
      const edge = Math.max(Math.abs(px) / (w / 2), Math.abs(pz) / (d / 2));
      p.setY(i, py + top * wave * fold - top * 0.05 * edge ** 4 + (1 - top) * wave * fold * 1.6);
      p.setX(i, px * (1 + (1 - top) * 0.012)); p.setZ(i, pz * (1 + (1 - top) * 0.012));
    }
    g.computeVertexNormals();
    this.add(g, x, y + h / 2, z, color, finish, turn);
  }

  /** Opaque pleated curtain, spanning along x (ry: Math.PI / 2 for z). y is the hem. */
  curtain(x: number, y: number, z: number, w: number, h: number, color: number, pleats = 4, turn?: Turn) {
    const pos: number[] = [], uv: number[] = [], n = pleats * 2;
    for (let i = 0; i < n; i++) {
      const x0 = -w / 2 + (w * i) / n, x1 = x0 + w / n, z0 = i % 2 ? 0.045 : -0.045, z1 = -z0, k = 0.86; // gathered at the top
      const a = [x0, 0, z0 * 1.25], b = [x1, 0, z1 * 1.25], c = [x1 * k, h, z1], e = [x0 * k, h, z0];
      pos.push(...a, ...b, ...c, ...a, ...c, ...e, ...b, ...a, ...c, ...c, ...a, ...e);
      const s = (q: number[]) => [q[0] * 0.5, q[1] * 0.5];
      uv.push(...[a, b, c, a, c, e, b, a, c, c, a, e].flatMap(s));
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    // Lean the fold normals towards the viewer: full facets turn into hard stripes once painted.
    g.computeVertexNormals();
    const nor = g.attributes.normal, v = new THREE.Vector3();
    for (let i = 0; i < nor.count; i++) {
      v.fromBufferAttribute(nor, i); v.z += Math.sign(v.z) * 1.5; v.normalize(); nor.setXYZ(i, v.x, v.y, v.z);
    }
    this.add(g, x, y, z, color, 'fabric', turn);
  }

  /**
   * Framed picture, notice or sign on a wall. `face` is the direction it looks: '+x', '-x', '+z', '-z'.
   * (x, y, z) is the centre of its back. Bands are colour blocks: [u0, u1, v0, v1, colour], 0..1 from bottom left.
   */
  picture(face: '+x' | '-x' | '+z' | '-z', x: number, y: number, z: number, w: number, h: number, frame: number, ground: number,
    bands: [number, number, number, number, number][] = [], tilt = 0, border = 0.05) {
    const ry = { '+z': 0, '-z': Math.PI, '+x': Math.PI / 2, '-x': -Math.PI / 2 }[face];
    const at = (u: number, v: number, out: number) => {
      const cx = u * Math.cos(tilt) - v * Math.sin(tilt), cy = u * Math.sin(tilt) + v * Math.cos(tilt);
      return [x + cx * Math.cos(ry) + out * Math.sin(ry), y + cy, z - cx * Math.sin(ry) + out * Math.cos(ry)] as const;
    };
    const slab = (u: number, v: number, pw: number, ph: number, out: number, thick: number, c: number, f: Finish) => {
      const [px, py, pz] = at(u, v, out + thick / 2);
      this.add(boxGeo(pw, ph, thick), px, py, pz, c, f, { ry, rz: tilt });
    };
    slab(0, 0, w, h, 0, 0.035, frame, 'planks');
    slab(0, 0, w - border * 2, h - border * 2, 0.035, 0.006, ground, 'flat');
    const iw = w - border * 2, ih = h - border * 2;
    bands.forEach(([u0, u1, v0, v1, c], i) => slab((u0 + u1 - 1) / 2 * iw, (v0 + v1 - 1) / 2 * ih, (u1 - u0) * iw, (v1 - v0) * ih, 0.041 + i * 0.003, 0.004, c, 'flat'));
  }

  /** Row of upright books along x or z, filling `run` metres; heights and colours vary without randomness. */
  books(x: number, y: number, z: number, run: number, depth: number, axis: 'x' | 'z', colors: number[], height = 0.27) {
    let t = 0;
    for (let i = 0; t < run - 0.03; i++) {
      const w = Math.min(run - t, 0.05 + ((i * 7) % 4) * 0.014), h = height * (0.78 + ((i * 5) % 6) * 0.044);
      const c = t + w / 2 - run / 2, col = colors[(i * 3 + (i >> 2)) % colors.length];
      if (axis === 'x') this.box(x + c, y, z, w - 0.006, h, depth, col); else this.box(x, y, z + c, depth, h, w - 0.006, col);
      t += w;
    }
  }

  /** Folded towels or blankets, `n` high. */
  folded(x: number, y: number, z: number, w: number, d: number, colors: number[], n = colors.length, each = 0.085) {
    for (let i = 0; i < n; i++) this.soft(x, y + i * each, z, w - (i % 2) * 0.03, each - 0.006, d - ((i + 1) % 2) * 0.02, colors[i % colors.length], 'fabric', 0.022);
  }

  /** Flat rug with one woven border. Lies on the floor and is walkable. */
  rug(x: number, z: number, w: number, d: number, field: number, border: number, y = 0.003) {
    this.box(x, y, z, w, 0.01, d, border, 'fabric');
    this.box(x, y + 0.01, z, w - 0.24, 0.006, d - 0.24, field, 'fabric');
  }

  /** Lower-wall panelling with a cap rail along one wall. gaps are [from, to] along the wall. `inner` is the wall's room-side face. */
  dado(axis: 'x' | 'z', inner: number, into: 1 | -1, from: number, to: number, gaps: [number, number][], color: number, rail: number, h = 0.84) {
    let cur = from;
    const seg = (a: number, b: number) => {
      if (b - a < 0.05) return;
      const c = (a + b) / 2, len = b - a;
      const put = (y: number, ph: number, t: number, col: number, f: Finish) => axis === 'x'
        ? this.box(c, y, inner + into * t / 2, len, ph, t, col, f) : this.box(inner + into * t / 2, y, c, t, ph, len, col, f);
      put(0, h, 0.022, color, 'grunge'); put(0, 0.13, 0.04, rail, 'planks'); put(h, 0.055, 0.045, rail, 'planks');
    };
    for (const [a, b] of [...gaps].sort((p, q) => p[0] - q[0])) { seg(cur, a); cur = b; }
    seg(cur, to);
  }

  /** Called once by Level after all rooms are furnished. */
  finish() {
    for (const [finish, bin] of this.bins) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(bin.pos, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(bin.nor, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(bin.uv, 2));
      g.setAttribute('color', new THREE.Float32BufferAttribute(bin.col, 3));
      const tex = finish === 'flat' ? 'none' : finish === 'fabric' ? 'grunge' : finish;
      const m = finish === 'glow' ? glowMat(0xffffff) : uniqueMat(0xffffff, tex as TexName);
      m.vertexColors = true;
      if (finish === 'fabric') m.defines = { FABRIC: 1 };
      const mesh = new THREE.Mesh(g, m);
      mesh.name = `kit-${finish}`;
      mesh.matrixAutoUpdate = false;
      mesh.castShadow = this.casts; mesh.receiveShadow = true; // static moon shadow map, rendered once
      this.level.group.add(mesh);
    }
    this.bins.clear();
  }
}

/** Closed shell through horizontal outlines, flat shaded, with corners cut by `cut` (0..1 of the half size). */
export function ringGeo(rings: Ring[], cut: number): THREE.BufferGeometry {
  const at = (r: number, i: number) => {
    const [y, w, d] = rings[r], hw = w / 2, hd = d / 2, c = cut * Math.min(hw, hd);
    const o = [[hw, hd - c], [hw - c, hd], [c - hw, hd], [-hw, hd - c], [-hw, c - hd], [c - hw, -hd], [hw - c, -hd], [hw, c - hd]][i % 8];
    return [o[0], y, o[1]];
  };
  const pos: number[] = [], last = rings.length - 1;
  for (let i = 0; i < 8; i++) {
    for (let r = 0; r < last; r++) {
      const a = at(r, i), b = at(r, i + 1), c = at(r + 1, i + 1), d = at(r + 1, i);
      pos.push(...a, ...d, ...c, ...a, ...c, ...b);
    }
    if (i > 0 && i < 7) pos.push(...at(0, 0), ...at(0, i), ...at(0, i + 1), ...at(last, 0), ...at(last, i + 1), ...at(last, i));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  const n = g.attributes.normal, uv: number[] = [];
  for (let i = 0; i < n.count; i++) {
    const nx = Math.abs(n.getX(i)), ny = Math.abs(n.getY(i)), nz = Math.abs(n.getZ(i)), x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2];
    if (ny > nx && ny > nz) uv.push(x * 0.5, z * 0.5); else if (nx > nz) uv.push(z * 0.5, y * 0.5); else uv.push(x * 0.5, y * 0.5);
  }
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  return g;
}
