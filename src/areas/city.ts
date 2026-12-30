import * as THREE from 'three';
import { mat, uniqueMat } from '../materials';
import type { Level } from '../level';
import { CITY } from '../floors';
import { CITY_AT } from './spots';
import { inGroup, local, patch, puddle } from './harbour-parts';
import { ASPHALT, PAVING, ablaze, falling, hash, helicopter, tent, truck, wreck, type Blaze, type CityParts } from './city-parts';
import { Kit } from '../interiors/kit';
import { Jet } from '../hydrant';
import { Tall, fronts, type Pickup, type Spawns } from './bgc/common';
import { buildFences } from './bgc/fences';
import * as park from './bgc/park';
import * as hotel from './bgc/hotel';
import * as clinic from './bgc/clinic';
import * as north from './bgc/north';
import * as west from './bgc/west';
import { band, building, cap, carBody, cyl, rect, signals, streetTree, walls, type Built, type Kind, type Plan } from './build';

/** What the city holds, by the step at which it turns up: kind, x, z. And what lies about: kind, x, z and height. Each district brings its own. */
const DISTRICTS = [park, hotel, clinic, north, west];
export const CITY_ZOMBIES: Spawns = {};
for (const d of DISTRICTS) for (const [id, list] of Object.entries(d.ZOMBIES)) (CITY_ZOMBIES[id] ??= []).push(...list);
export const CITY_PICKUPS: Pickup[] = DISTRICTS.flatMap((d) => d.PICKUPS);

/** Draw with a kit of its own. A part of the city that is out of view is then not drawn at all, and what is tall throws no shadow. */
const NEARBY = { flat: 'grunge', wood: 'grunge' } as const, AFAR = { ...NEARBY, ashlar: 'grunge', roofing: 'grunge' } as const;
function part(L: Level, draw: (k: Kit) => void, plain: typeof NEARBY | typeof AFAR | undefined = undefined) { const old = L.kit; L.kit = new Kit(L, false, plain); draw(L.kit); L.kit.finish(); L.kit = old; }
/** The financial district on Thursday night: no power, half of it burning. */
export function buildCity(L: Level) {
  const k = L.kit, fires: Blaze[] = [];
  // The buildings along the way, in three stretches from east to west.
  Tall.kit = new Kit(L, false);
  L.city = { fires, roofs: [], lights: [] } as unknown as CityParts;
  ground(L);
  // ---- the blocks one can walk round --------------------------------------------------
  park.buildPark(L, fires); hotel.buildHotel(L, fires);
  Tall.kit.finish();
  // North of 28th: the tower behind the checkpoint, which does not stand for long, and the substation yard at its back.
  const main = falling(L, 'main', 104, 124, -8, 12, 96, 0xa9c4cf, [1, 14], [6, 14, 8]);
  L.solid(103.5, 124.5, 12, -8.5, 12.5); L.solid(104, 126.4, 7, 13, 28.4);
  north.buildNorth(L, fires);
  // The clinic: buildings on two sides of a court, a gate at the far end.
  clinic.buildClinic(L, fires);
  // West of 7th Avenue: a glass tower, and High Street behind its two rows of shops.
  L.solid(53, 85.5, 60, -25.5, 13.5); const icon = fronts(L, { x0: 53, x1: 85.5, z0: -25.5, z1: 13.5, h: 132, kind: 'office', shape: 'cut', seed: 3 });
  ablaze(L, fires, icon, '+x', 30, 3); ablaze(L, fires, icon, '-z', 58, 2); ablaze(L, fires, icon, '+z', 84, 3); ablaze(L, fires, icon, '-x', 44, 2);
  west.buildWest(L, fires);
  Tall.kit.finish();
  // 5th Avenue: a mall on one side, flats on the other.
  L.solid(2.5, 37.5, 26, -25.5, 13.5); L.solid(10.5, 37.5, 20, 28.5, 66);
  const mall = fronts(L, { x0: 2.5, x1: 37.5, z0: -25.5, z1: 13.5, h: 24, kind: 'block', seed: 4, water: 0 }), over = fronts(L, { x0: 6, x1: 20, z0: -21, z1: 1, h: 76, kind: 'deco', seed: 13, base: 24 });
  const flats = fronts(L, { x0: 10.5, x1: 37.5, z0: 28.5, z1: 66, h: 20, kind: 'block', seed: 5, water: 2 }), high = fronts(L, { x0: 13, x1: 29, z0: 36, z1: 56, h: 64, kind: 'flats', seed: 7, base: 20, water: 1 });
  ablaze(L, fires, mall, '+x', 10, 2, true); ablaze(L, fires, over, '+x', 48, 2); ablaze(L, fires, high, '+z', 38, 2); ablaze(L, fires, flats, '+x', 8, 1, true);
  Tall.kit.finish();
  litter(L);
  const gates = buildFences(L);
  // ---- the rest of the city, out of reach --------------------------------------------------
  const falls = [main, falling(L, 'west', 14, 32, -78, -58, 104, 0x9fb7c5, [6, 4]), falling(L, 'north', 112, 130, -72, -54, 96, 0xb7c2c8, [-6, 5]), falling(L, 'south', 58, 78, 116, 134, 92, 0x9ab0ba, [5, -5])];
  skyline(L, fires, falls);

  // ---- what moves ---------------------------------------------------------------------------
  const g = CITY_AT.gate, B = CITY_AT.blaze;
  const gate = inGroup(L, g[0], g[1], (q) => { for (let i = 0; i < 13; i++) q.box(0, i * 0.28, 0, i % 2 ? 0.1 : 0.16, 0.27, 6.2, i % 2 ? 0x59605f : 0x6c7371, 'grunge'); q.box(0, 0, 0, 0.24, 0.16, 6.2, 0x9a7c2e, 'grunge'); });
  L.solid(99.8, 100.2, 3.6, 43.9, 50.1); const gateBar = L.colliders[L.colliders.length - 1];
  // A fuel truck on its side across High Street, burning from end to end.
  const zc = (B.z0 + B.z1) / 2, blaze = inGroup(L, 0, 0, () => {});
  { const q = local(k, (B.x0 + B.x1) / 2, zc, Math.PI / 2 + 0.06); for (let i = 0; i < 4; i++) q.box(-3.4 + i * 2.2, 0.25, 0, 2.1, 1.9, 2.1, i % 2 ? 0x3d2a20 : 0x4a2f20, 'grunge'); q.box(5.1, 0.2, 0, 1.8, 1.7, 2.1, 0x2a2320, 'grunge'); q.box(-0.1, 0.1, 1.15, 9, 0.24, 0.16, 0x161616); for (const u of [-3.6, -2.4, 4.6]) for (const y of [0.4, 1.5]) q.box(u, y, 1.2, 0.8, 0.8, 0.3, 0x111112); }
  patch(k, B.x0 - 1, B.x1 + 1.5, B.z0, B.z1, 0x111112, 0.013); puddle(k, 58.6, 44, 2.6, 2, 0x0d0d0e, 0.016);
  L.solid(B.x0 + 1.2, B.x1 - 1.2, 2.2, zc - 4.6, zc + 6.4);
  for (let z = B.z0 + 1; z < B.z1; z += 1.9) for (const x of [54.4, 56.8]) fires.push({ x: x + hash(x, z) * 0.8, y: 0.05, z, w: 1.5, size: 2.6 + hash(z, x) * 1.6, lit: z > zc - 3 && z < zc + 3, smoke: x < 55 && z % 3 < 2, out: false });
  L.solid(B.x0, B.x1, 2, B.z0, B.z1); const blazeBar = L.colliders[L.colliders.length - 1];
  const H = CITY_AT.hydrant; k.rings(H[0], 0, H[1] - 1, [[0, 0.5, 0.5], [0.1, 0.5, 0.5], [0.12, 0.3, 0.3], [0.7, 0.3, 0.3], [0.86, 0.12, 0.12]], 0xa8842c, 'grunge', 0.4); k.box(H[0], 0.45, H[1] - 1, 0.52, 0.16, 0.16, 0x8a8f8c); L.solid(H[0] - 0.25, H[0] + 0.25, 0.9, H[1] - 1.25, H[1] - 0.75);
  // It is turned towards the truck, which is ten metres off.
  const water = new Jet(-7.4, 6.4); water.group.position.set(H[0], 0, H[1] - 1); L.group.add(water.group);
  // Beside the gate: the reader, with its lamp.
  const P = CITY_AT.panel; k.box(P[0] - 1.02, 1, P[1], 0.14, 0.62, 0.44, 0x3b4145, 'grunge'); const lamp = uniqueMat(0x401010, 'none', 0xff2010, 0); L.box(P[0] - 0.96, P[0] - 0.92, 1.42, 1.52, P[1] - 0.12, P[1] + 0.12, lamp, false);
  L.city = { ...L.city, gates, falls: Object.fromEntries(falls.map((f) => [f.name, f])), gate, blaze, water, lamp, heli: helicopter(L), bars: { gate: gateBar, blaze: blazeBar } };
  L.lamps[CITY] = { warm: [], red: [] };

  const sky = new THREE.Mesh(new THREE.SphereGeometry(280, 24, 12), L.sky);
  sky.frustumCulled = false; sky.renderOrder = 1;
  sky.onBeforeRender = (_r, _s, camera) => { sky.position.set(camera.position.x - L.storeys[CITY].position.x, camera.position.y, camera.position.z); sky.scale.setScalar((camera as THREE.PerspectiveCamera).far * 0.98 / 280); sky.updateMatrixWorld(); };
  L.group.add(sky); L.cityDome = sky;
  // The edge of what can be walked, where no building already stands in the way.
  for (const [x0, x1, z0, z1] of [[-3, 0, -40, 18.8], [-3, 0, 23.2, 80], [-3, -2, 18, 24], [190, 191, -42, 82], [-1, 191, -42, -41], [-1, 191, 81, 82]]) L.solid(x0, x1, 4, z0, z1);
}

function ground(L: Level) {
  const k = L.kit, A = CITY_AT.avenues, S = CITY_AT.streets;
  // All round the street in front of the condo, which brings its own ground.
  for (const [x0, x1, z0, z1] of [[-210, 330, -190, -40], [-210, 330, 80, 230], [0, 330, -40, 80], [-210, -119, -40, 80]]) L.box(x0, x1, -0.8, -0.03, z0, z1, mat(ASPHALT, 'grunge'), false);
  // Kerbed blocks between the streets. The rules are flat, so a kerb is only a pale edge.
  const xs = [[0, 40], [50, 88], [98, 136], [146, 180]], zs = [[-28, 16], [26, 68]];
  for (const [x0, x1] of xs) for (const [z0, z1] of zs) { L.box(x0, x1, -0.3, 0, z0, z1, mat(PAVING, 'tiles'), false); for (const z of [z0, z1]) k.box((x0 + x1) / 2, -0.02, z, x1 - x0, 0.045, 0.3, 0x8d8a80, 'grunge'); for (const x of [x0, x1]) k.box(x, -0.02, (z0 + z1) / 2, 0.3, 0.045, z1 - z0, 0x8d8a80, 'grunge'); }
  // Lane lines and crossings.
  for (const [a, b] of Object.values(A)) for (let z = -36; z < 78; z += 5) if (!Object.values(S).some(([p, q]) => z > p - 3 && z < q + 1)) patch(k, (a + b) / 2 - 0.08, (a + b) / 2 + 0.08, z, z + 2.4, 0x8f8c7c, -0.012);
  for (const [a, b] of Object.values(S)) for (let x = 2; x < 188; x += 5) if (!Object.values(A).some(([p, q]) => x > p - 3 && x < q + 1)) patch(k, x, x + 2.4, (a + b) / 2 - 0.08, (a + b) / 2 + 0.08, 0x8f8c7c, -0.012);
  for (const [a, b] of Object.values(A)) for (const [p, q] of Object.values(S)) for (let i = 0; i < 8; i++) { patch(k, a + 0.5 + i * 1.2, a + 1.1 + i * 1.2, p - 2.6, p - 0.6, 0x9a978a, -0.012); patch(k, a + 0.5 + i * 1.2, a + 1.1 + i * 1.2, q + 0.6, q + 2.6, 0x9a978a, -0.012); void b; }
}




/** The end of 28th Street: two stone piers, a gate that stands open, and the park of Marrow Court behind it. */


function litter(L: Level) {
  const k = L.kit;
  // Loose paper, bags and stains.
  for (let i = 0; i < 90; i++) { const x = hash(i, 1) * 186 + 2, z = hash(i, 2) * 112 - 36; patch(k, x, x + 0.25 + hash(i, 3) * 0.3, z, z + 0.3, i % 3 ? 0x9b978a : 0x3a3733, 0.024); }
  for (const [x, z, a, b] of [[141, 14, 1.4, 0.9], [152, 35.6, 1, 1.6], [131.6, 21.6, 1.3, 1.1], [120, 47, 1.7, 1], [92.6, 46, 1.2, 1.5], [70, 51.6, 1.4, 0.9], [44, 44, 1.6, 1.2]]) stain(k, x, z, a, b);
}
/** Old blood: a dark middle with ragged lobes round it, and drops that went further. */
function stain(k: Kit, x: number, z: number, a: number, b: number) {
  const old = 0x210504, turn = (i: number) => hash(i, x + z) * Math.PI * 2; puddle(k, x, z, a * 0.52, b * 0.5, old, 0.022);
  for (let i = 0; i < 6; i++) { const t = i / 6 * Math.PI * 2 + turn(i) * 0.12, r = 0.3 + hash(i, z) * 0.3; puddle(k, x + Math.cos(t) * a * r, z + Math.sin(t) * b * r, a * (0.16 + hash(x, i) * 0.17), b * (0.14 + hash(z, i) * 0.17), old, 0.0222 + i * 0.0002); }
  for (let i = 0; i < 9; i++) { const t = turn(i + 9), r = 0.8 + hash(i, a) * 0.5, s = 0.03 + hash(i, b) * 0.06; puddle(k, x + Math.cos(t) * a * r, z + Math.sin(t) * b * r, s, s * 0.8, old, 0.0236); }
}

const AVENUES = [[-97, -85], [-50, -40], [-10, 0], [40, 50], [88, 98], [136, 146], [180, 190], [228, 238], [276, 286]];
const inside = (v: number, list: readonly (readonly [number, number])[], m = 0) => list.some(([a, b]) => v > a - m && v < b + m);
/** The grid goes on past what can be walked: the same avenues, a street every block, and every block cut into lots. */
function skyline(L: Level, fires: Blaze[], falls: { x: number; z: number; w: number; d: number }[]) {
  const cols: [number, number][] = [[-160, -121], [-119, -97], [-85, -50], [-40, -10], [0, 40], [50, 88], [98, 136], [146, 180], [190, 228], [238, 276]];
  const north: [number, number][] = [[-78, -40], [-126, -88], [-172, -136]], south: [number, number][] = [[80, 104], [114, 152], [162, 198]], mid: [number, number][] = [[-28, 16], [26, 68]];
  const paving = mat(PAVING, 'tiles');
  const block = (k: Kit, x0: number, x1: number, z0: number, z1: number, far: number, face: '+z' | '-z' | '-x' | '+x') => {
    L.box(x0, x1, -0.3, 0, z0, z1, paving, false);
    const nx = Math.max(1, Math.round((x1 - x0) / 19)), nz = z1 - z0 > 30 ? 2 : 1, old = z0 > 100 && far > 1;
    const lots = (nx1: number, nz1: number) => {
      for (let i = 0; i < nx1; i++) for (let j = 0; j < nz1; j++) {
        const w = (x1 - x0 - 3) / nx1, d = (z1 - z0 - 3) / nz1, ax = x0 + 1.5 + i * w, az = z0 + 1.5 + j * d, seed = Math.floor(hash(ax, az) * 997), gap = 0.4 + hash(seed, 2) * 1.6;
        const p = { x0: ax + gap * 0.5, x1: ax + w - gap * 0.5, z0: az + gap * 0.5, z1: az + d - gap * 0.5 }, cx = ax + w / 2, cz = az + d / 2;
        if (falls.some((f) => Math.abs(cx - f.x) < (w + f.w) / 2 + 3 && Math.abs(cz - f.z) < (d + f.d) / 2 + 3)) continue;
        // Tall in the middle of the district and along the avenues, lower towards the old town; a gap in the row here and there.
        const t = hash(seed, 9), core = Math.max(0, 1 - Math.hypot(cx - 90, (cz + 30) * 1.1) / 260); let h = old ? 7 + t * 9 : 16 + t * t * 118 * (0.35 + core) + core * 14;
        if (cx > 132 && cz > 84 && cz < 130) h = Math.min(h, 34);                 // the way in for a helicopter
        const kind: Kind = old ? 'old' : h > 62 ? (seed % 5 < 2 ? 'deco' : 'office') : h > 28 ? (['flats', 'office', 'flats', 'block'] as const)[seed % 4] : 'block', burns = !old && hash(seed, 41) < (far > 1 ? 0.12 : 0.24);
        const b = building(k, { ...p, h, kind, seed, shape: burns ? 'cut' : undefined, near: far === 0 && h < 60 });
        if (burns) ablaze(L, fires, b, face, 9 + Math.floor(hash(seed, 42) * h * 0.6), 2 + seed % 2);
      }
    };
    if (old) lots(nx + 1, 3); else lots(nx, nz);
  };
  // Drawn in stretches: the first row two or three blocks at a time, what is behind it by the quarter.
  for (const [rows, face] of [[north, '+z'], [south, '-z']] as const) {
    for (const [a, b] of [[0, 5], [5, 10]]) part(L, (k) => { for (const [x0, x1] of cols.slice(a, b)) block(k, x0, x1, ...rows[0], 0, face); }, NEARBY);
    for (const [a, b] of [[0, 5], [5, 10]]) part(L, (k) => { for (const [x0, x1] of cols.slice(a, b)) { block(k, x0, x1, ...rows[1], 1, face); block(k, x0, x1, ...rows[2], 2, face); } }, AFAR);
  }
  part(L, (k) => { for (const z of mid) { block(k, 190, 228, ...z, 0, '-x'); block(k, 238, 276, ...z, 2, '-x'); } }, NEARBY);
  part(L, (k) => { block(k, -160, -121, -38, 2, 1, '+x'); block(k, -160, -121, 4, 42, 1, '+x'); block(k, -160, -121, 56, 78, 1, '+x'); }, NEARBY);
  // Lane marks out there, and cabs that got no further.
  part(L, (k) => {
    for (const [a, b] of AVENUES) for (const [z0, z1] of [[-186, -42], [82, 210]]) for (let z = z0; z < z1; z += 7) patch(k, (a + b) / 2 - 0.09, (a + b) / 2 + 0.09, z, z + 3, 0x8f8c7c, -0.014);
    for (const z of [-83, -131, 109, 157]) for (let x = -150; x < 280; x += 7) if (!inside(x, AVENUES as [number, number][], 4)) patch(k, x, x + 3, z - 0.09, z + 0.09, 0x8f8c7c, -0.014);
    AVENUES.forEach(([a], i) => { for (let j = 0; j < 5; j++) { const z = j < 3 ? -48 - j * 13 - hash(i, j) * 6 : 88 + (j - 3) * 14 + hash(i, j) * 6, cab = hash(j, i) < 0.5; carBody(k, a + (j % 2 ? 2.6 : 7.4), z, (j % 2 ? 1 : -1) * Math.PI / 2, cab ? 0xd9981c : [0x54585e, 0x6b2a26, 0x7a7a70, 0x3b4a5c][(i + j) % 4], cab ? 'taxi' : 'sedan', cab && j === 0 ? 'open' : 'shut', i + j, false); } });
    for (const [x, z] of [[-14, -41.8], [36, -41.8], [103, -41.8], [152, -41.8], [176, -41.8], [6, 82], [60, 82], [104, 82], [152, 82]]) streetTree(k, x, z, 3.6);
  }, AFAR);
  for (let i = 0; i < 7; i++) fires.push({ x: -20 + i * 34 + hash(i, 7) * 10, y: 8, z: 122 + hash(i, 8) * 60, w: 3.4, size: 6 + hash(i, 9) * 4, lit: false, smoke: i % 2 === 0, out: false });
}
