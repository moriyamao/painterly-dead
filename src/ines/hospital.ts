import * as THREE from 'three';
import type { Box } from '../nav';
import type { Level } from '../level';
import { Shade, carBody, streetLamp } from '../areas/build';
import { Kit } from '../interiors/kit';
import { boxGeo, mat, signMaterial } from '../materials';
import { glowMat } from '../vfx';
import { DOOR, DOORS, HALLS, HIGH, LAMPS, OX, OZ, PANES, PIECES, ROOMS, WALLS, roomAt, type DoorPlan } from './plan';
import { furnish } from './furniture';

export type Shut = '' | 'key' | 'code' | 'power' | 'bolt' | 'shut' | 'street';
/** Two leaves that slide into the wall. The part `collideCircle` needs has the names of the main game's doors. */
export interface HDoor extends DoorPlan { n: number; open: boolean; openAmt: number; barricaded: boolean; lock: Shut; box: Box; room: string; speed: number }
export interface Lamp { x: number; z: number; room: string; on: number; level: number; flicker: number; red: boolean }

/** Wall colours: below the rail, above it, and the floor. */
const PAINT: Record<string, [number, number, number]> = {
  A: [0x4d6a63, 0x9b957d, 0x6f7468], B: [0x5c4a38, 0xa09374, 0x7a7262], C: [0x3d4a55, 0x868a80, 0x5a5f60], Q: [0x6d5a34, 0xa3987a, 0x77705c],
  D: [0x4a6b6c, 0x9a9882, 0x707a74], E: [0x55694c, 0xa19a80, 0x74745f], F: [0x5d5470, 0x9c9584, 0x757370], G: [0x5a6258, 0x8f8d7c, 0x63665e],
  H: [0x7a5238, 0xa89876, 0x6f604a], M: [0x4a6472, 0x9fa093, 0x767c7a], I: [0x4c4f4b, 0x7d7c72, 0x55564f],
};
const HALL: [number, number, number] = [0x476055, 0x98927a, 0x686c60];
const LINES: Record<string, number> = { N: 0x8a7a34, J: 0x3f6a7a, K: 0x7a4038, S: 0x8a7a34 };
const NAMES: Record<string, string> = { A: 'Receiving', B: 'Admissions', C: 'Security', Q: 'Waiting room', D: 'West ward', E: 'Nurses', F: 'East ward', G: 'Linen room', H: 'Staff room', M: 'Treatment room', I: 'Ambulance bay' };

/** Where the painted city stands round the building. */
const OUT = { x0: OX - 0.2, x1: OX + 40.2, z0: OZ - 14, z1: OZ + 46 };

type Gap = [from: number, to: number, y0: number, y1: number];

/** What is seen out of the windows: the towers of BGC over a rear road, by night or on a grey day. */
function street(day: boolean): THREE.CanvasTexture {
  const c = document.createElement('canvas'), W = c.width = 1024, H = c.height = 320, g = c.getContext('2d')!; let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const sky = g.createLinearGradient(0, 0, 0, H); (day ? [[0, '#6d7775'], [1, '#9a9a8c']] : [[0, '#070b16'], [0.7, '#141b2c'], [1, '#2b2a30']]).forEach(([a, b]) => sky.addColorStop(a as number, b as string)); g.fillStyle = sky; g.fillRect(0, 0, W, H);
  for (const [n, top, tone] of [[13, 30, day ? '#7c8582' : '#101725'], [10, 90, day ? '#646e6c' : '#0c121d']] as const) for (let i = 0; i < n; i++) {
    const w = 60 + r() * 90, x = r() * W - 30, y = top + r() * 90; g.fillStyle = tone; g.fillRect(x, y, w, H);
    for (let a = x + 6; a < x + w - 8; a += 11) for (let b = y + 8; b < H - 40; b += 13) { const lit = r(); if (day) { g.fillStyle = lit < 0.5 ? '#54605f' : '#8b9490'; g.fillRect(a, b, 6, 8); } else if (lit < 0.3) { g.fillStyle = ['#c99a4a', '#8fb0c0', '#d8b878'][Math.floor(r() * 3)]; g.fillRect(a, b, 6, 7); } }
  }
  g.fillStyle = day ? '#4d5250' : '#12151a'; g.fillRect(0, H - 40, W, 40);
  for (let i = 0; i < 9; i++) { const x = r() * W, k = ['#2f3b46', '#6b5a2c', '#5a2a26', '#8a8a80'][i % 4]; g.fillStyle = k; g.fillRect(x, H - 34, 60, 16); g.fillRect(x + 12, H - 44, 34, 12); g.fillStyle = day ? '#1d2224' : '#d8b060'; g.fillRect(x + 1, H - 28, 5, 5); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; return t;
}

export class Hospital {
  group = new THREE.Group(); colliders: Box[] = []; doors: HDoor[] = []; lamps: Lamp[] = [];
  /** Five lights stand in for every lamp in the building: always the nearest ones that are on. */
  private pool: { light: THREE.PointLight; lamp: Lamp | null }[] = []; private tubes: THREE.InstancedMesh; private leds: THREE.InstancedMesh; private leaves: THREE.InstancedMesh[] = []; private leafDirty = true;
  private views: [THREE.CanvasTexture, THREE.CanvasTexture] = [street(false), street(true)]; private outside: THREE.MeshBasicMaterial;
  sky = new THREE.HemisphereLight(0x4a5566, 0x1a1712, 0.5);
  /** The light that comes from nowhere, indoors. In the yard and the street there is more of it. */
  private dusk = 0.5;
  private col = new THREE.Color(); private m4 = new THREE.Matrix4(); private time = 0;

  constructor(scene: THREE.Scene) {
    const g = this.group, L = this.stand(g), k = L.kit; g.matrixAutoUpdate = false;
    // The torch and the room are read by the eye at the same time, so the walls stay a step darker than the things in front of them.
    const box = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, c: number, f: Parameters<Kit['box']>[7] = 'peeling') => k.box((x0 + x1) / 2, y0, (z0 + z1) / 2, x1 - x0, y1 - y0, z1 - z0, c, f);
    const solid = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number) => { this.colliders.push({ minX: x0, maxX: x1, minY: y0, maxY: y1, minZ: z0, maxZ: z1 }); };
    const gaps = (axis: 'x' | 'z', c: number, a: number, b: number): Gap[] => [
      ...DOORS.filter((d) => d.axis === axis && Math.abs((axis === 'x' ? d.z : d.x) - c) < 0.05).map((d) => { const u = axis === 'x' ? d.x : d.z; return [u - d.width / 2, u + d.width / 2, 0, DOOR] as Gap; }),
      ...PANES.filter((d) => d.axis === axis && Math.abs((axis === 'x' ? d.z : d.x) - c) < 0.05).map((d) => { const u = axis === 'x' ? d.x : d.z; return [u - d.width / 2, u + d.width / 2, 0.95, 2.15] as Gap; }),
    ].filter((q) => q[1] > a && q[0] < b).sort((p, q) => p[0] - q[0]);
    /** The parts of a wall between its openings: along, and from the floor to the ceiling. */
    const parts = (list: Gap[], a: number, b: number, y0: number, y1: number, put: (u0: number, u1: number, y0: number, y1: number) => void) => {
      let u = a; for (const [p, q, lo, hi] of list) { if (p > u) put(u, p, y0, y1); if (lo > y0) put(p, q, y0, Math.min(lo, y1)); if (hi < y1) put(p, q, Math.max(hi, y0), y1); u = q; } if (u < b) put(u, b, y0, y1);
    };
    for (const w of WALLS) {
      const list = gaps(w.axis, w.at, w.from, w.to), t = 0.1;
      parts(list, w.from - (w.axis === 'x' ? 0 : t), w.to + (w.axis === 'x' ? 0 : t), 0, HIGH, (u0, u1, y0, y1) => { if (w.axis === 'x') { box(u0, u1, y0, y1, w.at - t, w.at + t, 0x8c8770); solid(u0, u1, y0, y1, w.at - t, w.at + t); } else { box(w.at - t, w.at + t, y0, y1, u0, u1, 0x8c8770); solid(w.at - t, w.at + t, y0, y1, u0, u1); } });
    }
    for (const r of ROOMS) {
      const [x0, z0, x1, z1] = r.rect, [low, high, floor] = PAINT[r.id] ?? HALL, hall = HALLS.has(r.id);
      box(x0, x1, -0.04, 0, z0, z1, floor, 'tiles'); box(x0, x1, HIGH, HIGH + 0.04, z0, z1, 0x7d7c6e, 'tiles');
      for (const [axis, c, a, b, into] of [['x', z0, x0, x1, 1], ['x', z1, x0, x1, -1], ['z', x0, z0, z1, 1], ['z', x1, z0, z1, -1]] as const) {
        // Halls run into one another: nothing to paint where there is no wall.
        this.skin(axis, c, a, b, into, low, high, gaps, parts, box, hall);
      }
      const line = LINES[r.id]; if (line) { box(x0, x1, 0.001, 0.006, z0 + 0.62, z0 + 0.7, line, 'grunge'); }
    }
    for (const p of PIECES) furnish(L, p);
    this.frames(k); this.posts(g); this.outside = this.view(g); this.yards(L, g);
    L.shade.finish(g); k.finish();
    scene.add(g, this.sky);

    for (const l of LAMPS) this.lamps.push({ x: l.x, z: l.z, room: l.room, on: 1, level: 1, flicker: 0, red: false });
    this.tubes = new THREE.InstancedMesh(boxGeo(1.3, 0.05, 0.26), glowMat(0xffffff), this.lamps.length); this.lamps.forEach((l, i) => { this.tubes.setMatrixAt(i, this.m4.makeTranslation(l.x, HIGH - 0.05, l.z)); this.tubes.setColorAt(i, this.col.set(0x222222)); });
    this.leds = new THREE.InstancedMesh(boxGeo(0.34, 0.08, 0.26), glowMat(0xffffff), DOORS.length);
    this.tubes.frustumCulled = this.leds.frustumCulled = false; g.add(this.tubes, this.leds);
    for (let i = 0; i < 5; i++) { const light = new THREE.PointLight(0xffe2b8, 0, 11, 1.35); light.position.set(OX + 20, 2.7, OZ + 12); this.pool.push({ light, lamp: null }); scene.add(light); }
    this.makeDoors(scene);
    g.traverse((o) => { o.updateMatrix(); }); g.updateMatrixWorld(true);
  }

  /** The furniture helpers of the campaign think they are drawing into a level. */
  stand(group: THREE.Group): Level {
    const L = { group, colliders: this.colliders, doors: [], shade: new Shade(), city: { lights: [] }, solid: (x0: number, x1: number, h: number, z0: number, z1: number) => { this.colliders.push({ minX: x0, maxX: x1, minY: 0, maxY: h, minZ: z0, maxZ: z1 }); } } as unknown as Level;
    (L as { kit: Kit }).kit = new Kit(L, false); return L;
  }

  private skin(axis: 'x' | 'z', c: number, a: number, b: number, into: number, low: number, high: number, gaps: (axis: 'x' | 'z', c: number, a: number, b: number) => Gap[], parts: (l: Gap[], a: number, b: number, y0: number, y1: number, put: (u0: number, u1: number, y0: number, y1: number) => void) => void, box: (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, c: number, f?: Parameters<Kit['box']>[7]) => void, crossing: boolean) {
    // A hall beside a hall has walls only where a room's wall stands on that line.
    const spans: [number, number][] = crossing ? WALLS.filter((w) => w.axis === axis && Math.abs(w.at - c) < 0.05 && w.to > a && w.from < b).map((w) => [Math.max(a, w.from), Math.min(b, w.to)]) : [[a, b]];
    for (const [u0, u1] of spans) for (const [y0, y1, col, thick, fin] of [[0, 1.2, low, 0.02, 'tiles'], [1.2, 1.29, 0x3c3a30, 0.045, 'flat'], [1.29, HIGH, high, 0.015, low === HALL[0] ? 'peeling' : 'grunge'], [0, 0.12, 0x2a2d2a, 0.035, 'flat'], [HIGH - 0.08, HIGH, 0x55564c, 0.05, 'flat']] as const)
      parts(gaps(axis, c, u0, u1), u0, u1, y0, y1, (p, q, lo, hi) => { if (hi - lo < 0.01) return; const s = c + into * 0.1, e = s + into * thick, m = Math.min(s, e), n = Math.max(s, e); if (axis === 'x') box(p, q, lo, hi, m, n, col, fin); else box(m, n, lo, hi, p, q, col, fin); });
  }

  /** Steel round every door and window, and bars across the panes that people look through. */
  private frames(k: Kit) {
    const bar = (axis: 'x' | 'z', c: number, u: number, y: number, w: number, h: number, d: number, col: number) => axis === 'x' ? k.box(u, y, c, w, h, d, col, 'grunge') : k.box(c, y, u, d, h, w, col, 'grunge');
    for (const d of DOORS) { const c = d.axis === 'x' ? d.z : d.x, u = d.axis === 'x' ? d.x : d.z; for (const s of [-1, 1]) bar(d.axis, c, u + s * (d.width / 2 + 0.03), 0, 0.1, DOOR + 0.06, 0.3, 0x4c5552); bar(d.axis, c, u, DOOR, d.width + 0.16, 0.09, 0.3, 0x4c5552); bar(d.axis, c, u, 0, d.width, 0.012, 0.26, 0x3a3f3d); }
    for (const p of PANES) {
      const c = p.axis === 'x' ? p.z : p.x, u = p.axis === 'x' ? p.x : p.z, w = p.width, n = Math.max(1, Math.round(w / 1.3)), out = p.view !== 'internal';
      bar(p.axis, c, u, 0.92, w + 0.14, 0.05, 0.32, 0x5a625e); bar(p.axis, c, u, 2.13, w + 0.14, 0.05, 0.26, 0x4c5552); for (const s of [-1, 1]) bar(p.axis, c, u + s * (w / 2), 0.95, 0.06, 1.2, 0.26, 0x4c5552);
      for (let i = 1; i < n; i++) bar(p.axis, c, u - w / 2 + i * w / n, 0.95, 0.045, 1.2, 0.07, 0x3d4643);
      if (out) bar(p.axis, c, u, 1.72, w, 0.035, 0.05, 0x3d4643);
      else for (let i = 0; i < 3; i++) k.box(...(p.axis === 'x' ? [u - w / 2 + 0.1 + i * 0.05, 0.97 + i * 0.02, c] : [c, 0.97, u]) as [number, number, number], 0.012, 1.1 - i * 0.2, 0.012, 0x6f7a7c, 'flat', { rz: 0.5 - i * 0.1 });
    }
  }
  private posts(g: THREE.Group) {
    const plate = new THREE.PlaneGeometry(1.5, 0.27), signs = new Map<string, THREE.Material>();
    for (const d of DOORS) {
      const n = NAMES[d.id[0]]; if (!n || d.id === 'front' || d.id === 'out') continue; let m = signs.get(n); if (!m) signs.set(n, m = signMaterial(n, 0.3, 1.5 / 0.27));
      const north = d.id[1] === 'N', q = new THREE.Mesh(plate, m); q.position.set(d.x, 2.74, d.z + (north ? -0.125 : 0.125)); if (north) q.rotation.y = Math.PI; g.add(q);
    }
  }
  /** Four painted walls round the whole block. The side ones stand close to their windows, so they are painted at half the size. */
  private view(g: THREE.Group) {
    const m = glowMat(0xffffff, { map: this.views[0], side: THREE.DoubleSide }), H = 11;
    for (const [axis, c, a, b, tile] of [['x', OUT.z0, OUT.x0, OUT.x1, 28], ['x', OUT.z1, OUT.x0, OUT.x1, 28], ['z', OUT.x0, OUT.z0, OUT.z1, 14], ['z', OUT.x1, OUT.z0, OUT.z1, 14]] as const) {
      const geo = new THREE.PlaneGeometry(b - a, H), uv = geo.attributes.uv; for (let i = 0; i < 4; i++) uv.setXY(i, uv.getX(i) * (b - a) / tile, uv.getY(i) * H / (tile * 0.3125));
      const q = new THREE.Mesh(geo, m), u = (a + b) / 2; q.position.set(axis === 'x' ? u : c, H / 2 - 0.1, axis === 'x' ? c : u); if (axis === 'z') q.rotation.y = Math.PI / 2; g.add(q);
    }
    return m;
  }
  /** 26th Street before the front door and the loading yard behind the back one. Nobody plays there, but two scenes look out, or back in. */
  private yards(L: Level, g: THREE.Group) {
    const k = L.kit, X = (x: number) => x + OX, Z = (z: number) => z + OZ, { x0, x1, z0, z1 } = OUT, mx = (x0 + x1) / 2, w = x1 - x0;
    const strip = (za: number, zb: number, y: number, c: number, f: 'tiles' | 'grunge' = 'grunge') => k.box(mx, y - 0.1, Z((za + zb) / 2), w, 0.1, zb - za, c, f);
    const wall = (za: number, zb: number, h: number) => this.colliders.push({ minX: x0, maxX: x1, minY: 0, maxY: h, minZ: Z(za), maxZ: Z(zb) });
    const sign = (text: string, x: number, y: number, z: number, wide: number, north: boolean) => { const q = new THREE.Mesh(new THREE.PlaneGeometry(wide, wide / 5.55), signMaterial(text, 0.3, 5.55)); q.position.set(X(x), y, Z(z)); if (north) q.rotation.y = Math.PI; g.add(q); };
    // The narrow ground beside the building, under the side windows.
    for (const s of [0, 1]) k.box(s ? (X(38.1) + x1) / 2 : (x0 + X(1.9)) / 2, -0.1, Z(18), 2.2, 0.1, 36.4, 0x3c3f3e, 'grunge');

    // ---- the street: pavement, kerb, two lanes, the far pavement and a low planted wall
    strip(-3.2, -0.1, 0, 0x6a6d68, 'tiles'); strip(-3.4, -3.2, 0.01, 0x7a7b72); strip(-10.4, -3.4, -0.1, 0x2b2e31); strip(-10.6, -10.4, 0.01, 0x7a7b72); strip(-14.2, -10.6, 0, 0x5c5f58, 'tiles');
    for (let i = 0; i < 9; i++) k.box(X(1.6 + i * 4.6), -0.1, Z(-6.9), 2.4, 0.012, 0.14, 0x9c9880, 'grunge'); for (let i = 0; i < 6; i++) k.box(X(18.1 + i * 0.76), -0.1, Z(-6.9), 0.42, 0.014, 5.6, 0x9c9880, 'grunge');
    k.box(mx, 0, Z(-12.9), w, 1.3, 0.3, 0x5a584e, 'stone'); k.box(mx, 1.3, Z(-12.9), w, 0.08, 0.42, 0x77756a, 'grunge'); for (let i = 0; i < 20; i++) k.soft(X(0.9 + i * 2.01), 1.36, Z(-12.95), 2.06, 0.62 + (i * 7 % 4) * 0.05, 0.5, [0x3d5440, 0x465a3e, 0x384e40][i % 3], 'fabric', 0.05);
    carBody(k, X(13.4), Z(-9.2), 0, 0xb8b2a0, 'taxi', 'shut', 3); carBody(k, X(26.6), Z(-9.2), 0, 0x3c4650, 'sedan', 'shut', 2); carBody(k, X(7.4), Z(-4.6), Math.PI, 0x5c3a34, 'sedan', 'shut', 4); carBody(k, X(31.8), Z(-4.6), Math.PI, 0x8d8f88, 'van', 'shut', 5);
    for (const [x, z] of [[13.4, -9.2], [26.6, -9.2], [7.4, -4.6], [31.8, -4.6]]) L.shade.under(X(x), Z(z), 4.5, 1.9, 0.6, 0.3, 0, -0.07);
    for (const x of [11, 29]) { streetLamp(k, X(x), Z(-11.4), 0, 1.4, 5.6); k.box(X(x), 5.68, Z(-10), 0.2, 0.05, 0.56, 0xffd9a0, 'glow'); }
    for (const x of [18.2, 21.8]) { k.box(X(x), 0, Z(-2.7), 0.16, 0.95, 0.16, 0x4a4f4d, 'grunge'); k.box(X(x), 0.74, Z(-2.7), 0.175, 0.1, 0.175, 0xa8882f, 'grunge'); }
    sign('26th Street, Bonifacio Global City', 20, 0.8, -12.735, 3.4, false); wall(-13.1, -12.7, 3);

    // ---- the yard: concrete, a gate shut across it, bins along the wall, a van that got no closer
    strip(36.1, 46.2, 0, 0x5d6063); k.box(mx, 0, Z(44.6), w, 1.25, 0.24, 0x5f5c50, 'peeling'); k.box(mx, 1.25, Z(44.6), w, 0.07, 0.34, 0x77756a, 'grunge');
    for (let i = 0; i < 27; i++) if (Math.abs(i - 18.5) > 2) k.box(X(0.4 + i * 1.5), 1.3, Z(44.6), 0.05, 1.2, 0.05, 0x3a3f3e); for (const y of [1.7, 2.4]) k.box(mx, y, Z(44.6), w, 0.035, 0.035, 0x3a3f3e);
    for (const x of [25.4, 30.9]) k.box(X(x), 0, Z(44.5), 0.44, 2.7, 0.44, 0x6b685a, 'stone'); k.box(X(28.15), 0.08, Z(44.42), 5.06, 2.2, 0.08, 0x46504c, 'planks'); for (const y of [0.3, 1.9]) k.box(X(28.15), y, Z(44.35), 5.06, 0.12, 0.06, 0x343b39, 'grunge');
    for (let i = 0; i < 7; i++) k.box(X(26.5 + i * 0.5), 0, Z(37.5), 0.16, 0.012, 2.2, 0x96803a, 'grunge', { ry: 0.6 }); for (const x of [26, 30]) { k.box(X(x), 0, Z(38.9), 0.18, 0.95, 0.18, 0x8a7430, 'grunge'); k.box(X(x), 0.6, Z(38.9), 0.19, 0.14, 0.19, 0x1d1f20); }
    carBody(k, X(19.6), Z(41.6), 0, 0x9a978a, 'van', 'shut', 1); L.shade.under(X(19.6), Z(41.6), 4.6, 2, 0.6, 0.3);
    for (const [x, c] of [[16.9, 0x3f5a48], [18.7, 0x4a4f55], [20.5, 0x3f5a48]]) { k.box(X(x), 0.14, Z(36.75), 1.6, 0.96, 0.95, c, 'grunge'); k.box(X(x), 1.1, Z(36.72), 1.68, 0.08, 1.05, 0x23272a, 'grunge'); for (const u of [-0.65, 0.65]) k.box(X(x + u), 0, Z(36.75), 0.1, 0.14, 0.8, 0x141516); L.shade.under(X(x), Z(36.75), 1.6, 0.95, 0.3, 0.4); }
    // The outside of the building, as high as anybody looking back can see.
    const lamp = new THREE.Color(0xffd9a0), face = (a: number, b: number, lo: number, hi: number) => { for (const [p, q, c] of [[lo, Math.min(hi, 0.9), 0x7d8078], [Math.max(lo, 0.9), hi, 0xb9b39e]] as const) if (q > p) { const n = Math.max(1, Math.round((b - a) / 0.8)), w = (b - a) / n; for (let i = 0; i < n; i++) { const x = a + (i + 0.5) * w; k.box(X(x), p, Z(36.115), w, q - p, 0.03, this.col.set(c).lerp(lamp, 0.75 * Math.exp(-(((x - 28) / 3.2) ** 2))).getHex(), 'grunge'); } } };
    for (const [a, b] of [[1.9, 5], [11, 26.3], [29.7, 30.5], [35.5, 38.1]]) face(a, b, 0, HIGH); for (const [a, b] of [[5, 11], [30.5, 35.5]]) { face(a, b, 0, 0.92); face(a, b, 2.18, HIGH); } face(26.3, 29.7, DOOR + 0.02, HIGH);
    k.box(X(20), HIGH, Z(36), 36.2, 4.2, 0.2, 0xa39d8a, 'grunge'); k.box(X(20), HIGH + 0.02, Z(36.12), 36.2, 0.26, 0.1, 0x5f5c50, 'grunge'); for (let i = 0; i < 8; i++) { k.box(X(4.4 + i * 4.5), 4.5, Z(36.11), 1.9, 1.5, 0.04, i === 5 ? 0x6d6040 : 0x141b20); k.box(X(4.4 + i * 4.5), 4.4, Z(36.14), 2.1, 0.1, 0.12, 0x5f5c50, 'grunge'); k.box(X(4.4 + i * 4.5), 4.5, Z(36.14), 0.06, 1.5, 0.04, 0x3d4643); }
    k.box(X(28), 2.98, Z(36.9), 4.6, 0.12, 1.6, 0x4c5552, 'grunge'); for (const x of [25.9, 30.1]) k.box(X(x), 2.78, Z(36.85), 0.08, 0.2, 1.4, 0x3d4643, 'grunge'); k.box(X(28), 2.92, Z(37.2), 1.2, 0.06, 0.2, 0xd8b078, 'glow');
    sign('Loading only. Keep the door clear', 28, 2.6, 36.145, 1.9, false); sign('Ambulances, 26th Street', 28.15, 1.2, 44.3, 2.6, true); wall(44.4, 44.8, 3);
    for (const x of [x0, x1 - 0.2]) this.colliders.push({ minX: x, maxX: x + 0.2, minY: 0, maxY: 3, minZ: z0, maxZ: z1 });
  }
  setDay(k: 0 | 1 | 2) { this.outside.map = this.views[k ? 1 : 0]; this.outside.color.setScalar(k === 1 ? 0.62 : k === 2 ? 0.45 : 0.6); }

  // ---- doors ---------------------------------------------------------------------------
  private makeDoors(scene: THREE.Scene) {
    const g = new THREE.Group(), L = this.stand(g), k = L.kit;
    // One leaf a metre wide, standing on its left edge.
    k.box(0.5, 0.02, 0, 1, DOOR - 0.04, 0.07, 0x66776f, 'grunge'); for (const s of [-1, 1]) { k.box(0.5, 0.02, s * 0.038, 0.98, 0.3, 0.012, 0x4a5552, 'grunge'); k.box(0.62, 1.2, s * 0.038, 0.3, 0.7, 0.01, 0x1d2a2e, 'flat'); k.box(0.62, 1.16, s * 0.042, 0.36, 0.04, 0.012, 0x3e4a46, 'flat'); k.box(0.62, 1.9, s * 0.042, 0.36, 0.04, 0.012, 0x3e4a46, 'flat'); k.box(0.92, 0.95, s * 0.06, 0.035, 0.42, 0.05, 0xa0a49c, 'flat'); k.box(0.5, 0.62, s * 0.04, 0.96, 0.1, 0.01, 0x8a7a34, 'grunge'); }
    k.finish();
    for (const o of [...g.children] as THREE.Mesh[]) { const q = new THREE.InstancedMesh(o.geometry, o.material as THREE.Material, DOORS.length * 2); q.frustumCulled = false; q.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.leaves.push(q); scene.add(q); }
    DOORS.forEach((d, n) => { const w = d.width / 2; this.doors.push({ ...d, n, open: false, openAmt: 0, barricaded: false, lock: '', room: d.id[0], speed: 2.2, box: d.axis === 'x' ? { minX: d.x - w, maxX: d.x + w, minY: 0, maxY: DOOR, minZ: d.z - 0.06, maxZ: d.z + 0.06 } : { minX: d.x - 0.06, maxX: d.x + 0.06, minY: 0, maxY: DOOR, minZ: d.z - w, maxZ: d.z + w } }); this.leds.setMatrixAt(n, this.m4.makeTranslation(d.x, DOOR + 0.13, d.z)); });
  }
  door(id: string) { return this.doors.find((d) => d.id === id)!; }
  /** 0: a leaf to each side. 1 or -1: both to that side, one behind the other, because there is glass in the wall on the other. */
  private way = DOORS.map((d) => { const side = (s: number) => PANES.some((p) => p.axis === d.axis && Math.abs(p.z - d.z) < 0.05 && (p.x - d.x) * s > 0 && Math.abs(p.x - d.x) - p.width / 2 < d.width); return side(-1) ? 1 : side(1) ? -1 : 0; });
  private settle() {
    const p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3(), half = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI), one = new THREE.Quaternion();
    this.doors.forEach((d, n) => {
      const w = d.width / 2, off = d.openAmt * (w - 0.1), way = this.way[n], far = d.openAmt * (d.width - 0.1), go = way > 0 ? [far, off] : way < 0 ? [-off, -far] : [-off, off];
      for (const side of [0, 1]) { p.set(d.x + (side ? w : -w) + go[side], 0, d.z + (way && d.openAmt > 0.02 ? (side ? 0.024 : -0.024) : 0)); q.copy(side ? half : one); s.set(w, 1, 1); this.m4.compose(p, q, s); for (const o of this.leaves) o.setMatrixAt(n * 2 + side, this.m4); }
      this.leds.setColorAt(n, this.col.set(d.lock === '' ? 0x1c3a28 : d.lock === 'bolt' ? 0x7a5a12 : 0x8a1810).multiplyScalar(d.lock === '' ? 1 : 1.6));
    });
    for (const o of this.leaves) o.instanceMatrix.needsUpdate = true; this.leds.instanceColor!.needsUpdate = true; this.leafDirty = false;
  }
  touch() { this.leafDirty = true; }

  // ---- light -----------------------------------------------------------------------------
  /** Which lamps burn: every one, or only some, dim, with the red ones by the doors. */
  setLights(how: 'all' | 'night' | 'day' | 'low') {
    this.lamps.forEach((l, i) => {
      const hall = HALLS.has(l.room), keep = how === 'all' ? 1 : how === 'night' ? (l.room === 'E' || l.room === 'H' ? 0.8 : hall ? (i % 3 === 0 ? 0.55 : 0) : l.room === 'F' || l.room === 'B' ? 0.45 : 0) : how === 'day' ? (l.room === 'E' || l.room === 'H' || l.room === 'B' ? 0.7 : hall ? (i % 2 ? 0.5 : 0) : l.room === 'F' ? 0.55 : i % 4 === 0 ? 0.4 : 0) : l.room === 'H' ? 0.7 : i % 5 === 0 ? 0.4 : 0;
      l.on = keep; l.red = how !== 'all' && hall && keep > 0 && i % 2 === 0; l.flicker = keep > 0 && how !== 'all' && (i * 7) % 5 === 0 ? 1 : 0;
    });
    this.dusk = how === 'all' ? 0.62 : how === 'night' ? 0.24 : how === 'day' ? 0.4 : 0.26; this.sky.color.set(how === 'day' ? 0x6a7276 : how === 'all' ? 0x5b5f62 : 0x3d4a60);
  }

  update(dt: number, px: number, pz: number, calm = false) {
    this.time += dt; this.sky.intensity = px > OUT.x0 && px < OUT.x1 && (pz > OZ + 36.1 && pz < OUT.z1 || pz < OZ - 0.1 && pz > OUT.z0) ? Math.max(2.4, this.dusk) : this.dusk;
    for (const d of this.doors) { const to = d.open ? 1 : 0; if (d.openAmt !== to) { d.openAmt = to > d.openAmt ? Math.min(1, d.openAmt + dt * d.speed) : Math.max(0, d.openAmt - dt * d.speed); this.leafDirty = true; } }
    if (this.leafDirty) this.settle();
    this.lamps.forEach((l, i) => {
      const beat = l.flicker && !calm ? (Math.sin(this.time * 2.3 + i) + Math.sin(this.time * 5.1 + i * 2) > 1.35 ? 0.25 : 1) : 1; l.level += (l.on * beat - l.level) * Math.min(1, dt * 14);
      this.tubes.setColorAt(i, l.red ? this.col.setRGB(0.05 + 1.5 * l.level, 0.03 + 0.16 * l.level, 0.03 + 0.1 * l.level) : this.col.setRGB(0.07 + 1.5 * l.level, 0.07 + 1.35 * l.level, 0.07 + 1.05 * l.level));
    });
    this.tubes.instanceColor!.needsUpdate = true;
    // Lamps in the same room count as nearer than those behind a wall.
    const here = roomAt(px, pz)?.id, far = (l: Lamp) => Math.hypot(l.x - px, l.z - pz) + (l.room === here ? -3 : HALLS.has(l.room) ? 0 : 3), want = this.lamps.filter((l) => l.on > 0).sort((a, b) => far(a) - far(b)).slice(0, this.pool.length), kept = new Set(this.pool.map((p) => p.lamp));
    for (const p of this.pool) {
      if (p.lamp && !want.includes(p.lamp)) { p.light.intensity = Math.max(0, p.light.intensity - dt * 60); if (p.light.intensity > 0) continue; p.lamp = null; }
      if (!p.lamp) { const l = want.find((w) => !kept.has(w)); if (!l) { p.light.intensity = 0; continue; } kept.add(l); p.lamp = l; p.light.position.set(l.x, HIGH - 0.45, l.z); p.light.color.set(l.red ? 0xff3a22 : 0xffe0b4); p.light.intensity = 0; }
      const l = p.lamp, to = (l.red ? 9 : 15) * l.level; p.light.color.set(l.red ? 0xff3a22 : 0xffe0b4); p.light.intensity += (to - p.light.intensity) * Math.min(1, dt * 8);
    }
  }
}
/** Something on a wall or a table that is drawn on its own because it comes and goes. */
export function loose(draw: (k: Kit, g: THREE.Group) => void): THREE.Group { const g = new THREE.Group(), L = { group: g } as unknown as Level, k = new Kit(L, false); draw(k, g); k.finish(); return g; }
export const paper = () => mat(0xc9bea2);
