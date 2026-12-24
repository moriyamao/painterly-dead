import * as THREE from 'three';
import { mat, uniqueMat } from '../materials';
import type { Level } from '../level';
import type { ZType } from '../zombies';
import { CITY } from '../floors';
import { CITY_AT } from './spots';
import { inGroup, local, patch, puddle } from './harbour-parts';
import { ASPHALT, GLASS, KHAKI, OLIVE, PAVING, ablaze, barriers, burning, covered, falling, hash, helicopter, lampPost, parkedBus, sandbags, shops, sign, tent, truck, wreck, type Blaze } from './city-parts';
import { Kit } from '../interiors/kit';
import { band, building, cap, carBody, cyl, rect, signals, streetTree, walls, type Built, type Kind, type Plan } from './build';

/** What the city holds, by the step at which it turns up: kind, x, z. */
export const CITY_ZOMBIES: Record<string, [ZType, number, number][]> = {
  drop: [['walker', 140, 34], ['walker', 142.4, 8], ['walker', 138.6, 48], ['walker', 184, 22], ['walker', 176, 30], ['walker', 150, 31], ['walker', 157.4, 36.4], ['walker', 169.6, 31.6], ['walker', 184, 52], ['runner', 172, 22], ['walker', 141, -20], ['walker', 164, 72], ['brute', 185, 66]],
  card: [['walker', 139, 28], ['walker', 158, 30.4], ['runner', 166, 24], ['walker', 172.6, 36], ['walker', 150.6, 22]],
  breaker: [['walker', 124, -33], ['walker', 112, -31], ['walker', 121, -20], ['walker', 112.6, -22.4], ['listener', 126.4, -18], ['walker', 140, -33]],
  ward: [['walker', 130, 38], ['walker', 121, 55.6], ['walker', 112, 38.6], ['walker', 106, 54], ['walker', 126, 47], ['runner', 116, 47], ['walker', 104, 38]],
  valve: [['walker', 92, 30], ['walker', 90.4, 58], ['walker', 95.4, 4], ['walker', 92, -26], ['walker', 80, 47], ['walker', 74, 51], ['walker', 70, 43], ['dog', 93, -30], ['dog', 91, -32], ['runner', 84, 21], ['walker', 95, 72], ['screamer', 78, 53]],
  court: [['walker', 46, 40], ['walker', 43, 28], ['walker', 47.6, 10], ['brute', 45, 58], ['walker', 34, 21], ['walker', 26, 19], ['runner', 45, -14], ['brute', 22, 23], ['walker', 14, 20], ['walker', 48, 66]],
};
/** Kind, x, z and height. */
export const CITY_PICKUPS: [type: 'ammo' | 'rounds' | 'health' | 'bandage' | 'grenade' | 'bottle', x: number, z: number, y: number][] = [
  ['rounds', 130.6, 24.4, 0.75], ['ammo', 131, 17.7, 0.5], ['bandage', 153.4, 38.4, 0.5], ['ammo', 172.4, 38.4, 0.5], ['rounds', 128.6, -15.4, 0.5], ['bandage', 104.6, -23, 0.5],
  ['bandage', 111, 38.2, 1.05], ['bandage', 121, 38.2, 1.05], ['grenade', 130.8, 57.6, 0.5], ['rounds', 103.4, 57.2, 0.5], ['ammo', 92, 63.6, 0.5], ['rounds', 90.6, -20, 0.5], ['bottle', 82.4, 40, 0.5],
  ['bandage', 60.8, 54.6, 0.5], ['ammo', 47, 63, 0.5], ['rounds', 42, -8, 0.5], ['grenade', 47.8, 24.8, 0.5], ['bandage', 30, 24.6, 0.5],
];

/** Draw with a kit of its own. A part of the city that is out of view is then not drawn at all, and what is tall throws no shadow. */
const NEARBY = { flat: 'grunge', wood: 'grunge' } as const, AFAR = { ...NEARBY, ashlar: 'grunge', roofing: 'grunge' } as const;
function part(L: Level, draw: (k: Kit) => void, plain: typeof NEARBY | typeof AFAR | undefined = undefined) { const old = L.kit; L.kit = new Kit(L, false, plain); draw(L.kit); L.kit.finish(); L.kit = old; }
const fronts = (L: Level, p: Omit<Plan, 'near' | 'shade'>): Built => { return building(tall, { ...p, near: true, shade: L.shade }); };
let tall: Kit;

/** The financial district on Thursday night: no power, half of it burning. */
export function buildCity(L: Level) {
  const k = L.kit, fires: Blaze[] = [];
  // The buildings along the way, in three stretches from east to west.
  tall = new Kit(L, false);
  ground(L);
  // ---- the blocks one can walk round --------------------------------------------------
  // The hotel south of the park: a podium with a deep canopy, and two towers.
  L.solid(149, 177, 9, 40, 66); { const o = rect(163, 53, 28, 26); walls(k, o, 0, o, 9, 0xc9bda6, 'ashlar'); L.shade.round(o, 2, 0.4, 3); const g = rect(163, 53, 26, 26.1); walls(k, g, 0.4, g, 4.2, 0x8fb0c4, 'glass', 3, true, (n) => Math.abs(n[0]) > 0.5); band(k, o, 8.6, 1.2, 0.3, 0xd8cdb4, 'ashlar', 0.6); }
  cap(k, rect(163, 53, 28, 26), 9.02, 0x8d8878); k.box(163, 4.6, 34.6, 26, 0.6, 10.8, 0x5a5548, 'grunge'); k.box(163, 5.2, 34.6, 26.6, 0.25, 11.4, 0x8a8268, 'grunge');
  for (const x of [151.2, 159, 167, 174.8]) { k.box(x, 0, 30.2, 0.9, 4.6, 0.9, 0x7c776a, 'stone'); L.solid(x - 0.45, x + 0.45, 4.6, 29.75, 30.65); }
  // The doorman's desk, a trolley of luggage on each side of it, and cases that nobody came back for.
  k.box(163, 0, 37.7, 1.7, 1, 0.6, 0x5a3b28, 'planks'); k.box(163, 1, 37.7, 1.9, 0.06, 0.76, 0x8a7a5a, 'stone'); L.solid(162.05, 163.95, 1.06, 37.3, 38.1);
  for (const s of [-1, 1]) {
    const x = 163 + s * 5.2; k.box(x, 0.16, 38.9, 1.5, 0.06, 0.75, 0x7a2e2a, 'fabric'); L.solid(x - 0.78, x + 0.78, 1.2, 38.5, 39.3);
    for (const u of [-0.68, 0.68]) k.box(x + u, 0.05, 38.9, 0.05, 1.75, 0.05, 0xa88b4a); k.box(x, 1.78, 38.9, 1.42, 0.05, 0.05, 0xa88b4a);
    k.box(x - 0.3, 0.22, 38.9, 0.55, 0.42, 0.5, 0x2f3b46, 'fabric'); k.box(x + 0.32, 0.22, 38.9, 0.5, 0.6, 0.46, 0x5b4632, 'fabric'); k.box(x - 0.28, 0.64, 38.9, 0.46, 0.3, 0.42, 0x6b2f2c, 'fabric');
    for (let i = 0; i < 3; i++) { const cx = 163 + s * (8.2 + i * 0.75), h = 0.55 + hash(i, s + 4) * 0.25; k.box(cx, 0.04, 39.45, 0.48, h, 0.28, [0x3b4a3c, 0x58323a, 0x2d3440][(i + s + 1) % 3], 'fabric'); k.box(cx, 0.04 + h, 39.45, 0.22, 0.05, 0.04, 0x15171a); }
    L.solid(163 + s * 8.95 - 1.05, 163 + s * 8.95 + 1.05, 0.7, 39.25, 39.65);
  }
  const hotel = [fronts(L, { x0: 150.5, x1: 161, z0: 45, z1: 63, h: 118, kind: 'deco', seed: 10, base: 9 }), fronts(L, { x0: 165, x1: 175.5, z0: 45, z1: 63, h: 98, kind: 'office', shape: 'cut', seed: 22, base: 9 })];
  ablaze(L, fires, hotel[0], '-z', 46, 3); ablaze(L, fires, hotel[0], '-x', 40, 2); ablaze(L, fires, hotel[1], '-z', 26, 2); burning(L, fires, '-z', 163, 39.8, 5.4, 6, 1, true);
  tall.finish();
  // North of 28th: the tower behind the checkpoint, which does not stand for long, and the substation yard at its back.
  const main = falling(L, 'main', 104, 124, -8, 12, 96, 0xa9c4cf, [1, 14], [6, 14, 8]);
  L.solid(103.5, 124.5, 12, -8.5, 12.5); L.solid(104, 126.4, 7, 13, 28.4);
  yard(L);
  // The clinic: buildings on two sides of a court, a gate at the far end.
  clinic(L, fires);
  // West of 7th Avenue: a glass tower, and High Street behind its two rows of shops.
  L.solid(53, 85.5, 60, -25.5, 13.5); const icon = fronts(L, { x0: 53, x1: 85.5, z0: -25.5, z1: 13.5, h: 132, kind: 'office', shape: 'cut', seed: 3 });
  ablaze(L, fires, icon, '+x', 30, 3); ablaze(L, fires, icon, '-z', 58, 2); ablaze(L, fires, icon, '+z', 84, 3); ablaze(L, fires, icon, '-x', 44, 2);
  highStreet(L);
  tall.finish();
  // 5th Avenue: a mall on one side, flats on the other.
  L.solid(2.5, 37.5, 26, -25.5, 13.5); L.solid(10.5, 37.5, 20, 28.5, 66);
  const mall = fronts(L, { x0: 2.5, x1: 37.5, z0: -25.5, z1: 13.5, h: 24, kind: 'block', seed: 4, water: 0 }), over = fronts(L, { x0: 6, x1: 20, z0: -21, z1: 1, h: 76, kind: 'deco', seed: 13, base: 24 });
  const flats = fronts(L, { x0: 10.5, x1: 37.5, z0: 28.5, z1: 66, h: 20, kind: 'block', seed: 5, water: 2 }), high = fronts(L, { x0: 13, x1: 29, z0: 36, z1: 56, h: 64, kind: 'flats', seed: 7, base: 20, water: 1 });
  ablaze(L, fires, mall, '+x', 10, 2, true); ablaze(L, fires, over, '+x', 48, 2); ablaze(L, fires, high, '+z', 38, 2); ablaze(L, fires, flats, '+x', 8, 1, true);
  tall.finish();
  marrow(L);
  streets(L, fires);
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
  const water = inGroup(L, H[0], H[1] - 1, (q) => { for (let i = 0; i < 7; i++) q.box(-0.6 - i * 0.95, 0.5 + 2.4 * Math.sin((i + 0.5) / 7 * Math.PI), 0.3 + i * 0.9, 1.4, 0.26 + i * 0.05, 0.26 + i * 0.05, i % 2 ? 0x9fb8c6 : 0x7f9bab, 'flat', { ry: 0.76, rz: -0.95 + i * 0.32 }); puddle(q, -3.4, 5, 5.4, 7, 0x2a3a44, 0.02); });
  water.visible = false;
  // Beside the gate: the reader, with its lamp.
  const P = CITY_AT.panel; k.box(P[0] - 1.02, 1, P[1], 0.14, 0.62, 0.44, 0x3b4145, 'grunge'); const lamp = uniqueMat(0x401010, 'none', 0xff2010, 0); L.box(P[0] - 0.96, P[0] - 0.92, 1.42, 1.52, P[1] - 0.12, P[1] + 0.12, lamp, false);
  L.city = { fires, falls: Object.fromEntries(falls.map((f) => [f.name, f])), gate, blaze, water, lamp, heli: helicopter(L), bars: { gate: gateBar, blaze: blazeBar } };
  L.lamps[CITY] = { warm: [], red: [] };

  const sky = new THREE.Mesh(new THREE.SphereGeometry(280, 24, 12), L.sky);
  sky.frustumCulled = false; sky.renderOrder = 1;
  sky.onBeforeRender = (_r, _s, camera) => { sky.position.set(camera.position.x - L.storeys[CITY].position.x, camera.position.y, camera.position.z); sky.scale.setScalar((camera as THREE.PerspectiveCamera).far * 0.98 / 280); sky.updateMatrixWorld(); };
  L.group.add(sky); L.cityDome = sky;
  // The edge of what can be walked, where no building already stands in the way.
  for (const [x0, x1, z0, z1] of [[-3, 0, -40, 18.8], [-3, 0, 23.2, 80], [-3, -2, 18, 24], [190, 191, -40, 80], [-1, 191, -39, -38], [-1, 191, 78, 79]]) L.solid(x0, x1, 4, z0, z1);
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
  // The park: grass, a ring path, and the letters nobody painted straight.
  L.box(147.5, 178.5, -0.02, 0.012, -26.5, 14.5, mat(0x3f4a2e, 'grass'), false);
  const ring = (r0: number, r1: number, c: number, y: number) => k.add(new THREE.RingGeometry(r0, r1, 40), 163, y, -6, c, 'grunge', { rx: -Math.PI / 2 });
  ring(12, 14.2, 0x77746a, 0.02); ring(7.6, 8.1, 0xb9b39c, 0.022);
  for (const s of [-1.5, 1.5]) patch(k, 163 + s - 0.25, 163 + s + 0.25, -8.4, -3.6, 0xb9b39c, 0.022); patch(k, 161.5, 164.5, -6.25, -5.75, 0xb9b39c, 0.022);
  patch(k, 147.5, 151, -7.4, -4.6, 0x77746a, 0.02); patch(k, 161.6, 164.4, 8, 14.5, 0x77746a, 0.02);
  // Hedge round it, open in the middle of the west and south sides.
  const hedge = (x0: number, x1: number, z0: number, z1: number) => { L.box(x0, x1, 0, 0.85, z0, z1, mat(0x2f3a24, 'grass')); L.box(x0 - 0.08, x1 + 0.08, 0.3, 1, z0 - 0.08, z1 + 0.08, mat(0x547c56, 'canopy'), false); };
  hedge(147, 147.8, -27, -9); hedge(147, 147.8, -3, 15); hedge(178.2, 179, -27, 15); hedge(147.8, 178.2, -27, -26.2); hedge(147.8, 159, 14.2, 15); hedge(167, 178.2, 14.2, 15);
  for (const [x, z] of [[150.4, -23.4], [163, -23.6], [175.6, -23.4], [175.6, -6], [175.6, 11], [150.4, 11], [154.6, -23.6], [171.4, -23.6]]) L.tree(x, z, 3.6);
  L.bench(157, 10.4, -1); L.bench(169, 10.4, -1); L.bench(158, -20.2, 1); L.bench(168, -20.2, 1);
}

function yard(L: Level) {
  const k = L.kit, fence = (x0: number, x1: number, z0: number, z1: number) => { const X = x1 - x0 > z1 - z0, n = Math.round((X ? x1 - x0 : z1 - z0) / 0.55); for (let i = 0; i <= n; i++) { const t = i / n; k.box(x0 + (X ? t * (x1 - x0) : 0.1), 0, z0 + (X ? 0.1 : t * (z1 - z0)), 0.07, 2.4, 0.07, 0x54595a); } for (const y of [0.3, 2.2]) k.box((x0 + x1) / 2, y, (z0 + z1) / 2, X ? x1 - x0 : 0.1, 0.1, X ? 0.1 : z1 - z0, 0x5f6466); L.solid(x0, x1, 2.4, z0, z1); };
  patch(k, 100, 134, -27, -10, 0x57564f, 0.01);
  fence(100, 118, -27.2, -27); fence(122, 134, -27.2, -27); fence(100, 100.2, -27, -9); fence(133.8, 134, -27, -9); fence(100.2, 103.5, -9.2, -9); fence(124.5, 133.8, -9.2, -9);
  // Two transformers in line, busbars above, and the switch room against the tower.
  for (const x of [109, 129]) { k.box(x, 0, -19, 3.4, 0.3, 2.4, 0x6e6b60, 'grunge'); k.box(x, 0.3, -19, 2.8, 2, 1.8, 0x5c665c, 'grunge'); for (let i = 0; i < 7; i++) for (const s of [-1, 1]) k.box(x - 1.2 + i * 0.4, 0.5, -19 + s * 1.05, 0.1, 1.5, 0.3, 0x4a534a); for (const u of [-0.8, 0, 0.8]) k.rings(x + u, 2.3, -19, [[0, 0.26, 0.26], [0.2, 0.34, 0.34], [0.35, 0.2, 0.2], [0.5, 0.3, 0.3], [0.8, 0.12, 0.12]], 0x7a4a34, 'flat', 0.5); L.solid(x - 1.7, x + 1.7, 2.3, -20.2, -17.8); }
  for (const z of [-19.8, -19, -18.2]) k.box(119, 4.4, z, 26, 0.07, 0.07, 0x2b2f31); for (const x of [105.5, 132.5]) { k.box(x, 0, -19, 0.2, 4.4, 0.2, 0x5b6062); k.box(x, 4.3, -19, 0.2, 0.2, 2.4, 0x5b6062); L.solid(x - 0.1, x + 0.1, 4, -19.1, -18.9); }
  L.box(104, 124, 0, 3.1, -11.4, -8.5, mat(0xb3a995, 'ashlar')); k.box(114, 3.1, -10, 20.5, 0.25, 3.4, 0x4a473f, 'grunge');
  for (const x of [112.4, 116, 120]) { k.box(x, 0, -11.45, 1.2, 2.2, 0.08, 0x4c554f, 'grunge'); k.box(x, 0.5, -11.5, 0.8, 0.7, 0.04, 0x39403b); }
  // The breaker: a tall cabinet with its door hanging open and the big handle.
  const [x] = CITY_AT.breaker; k.box(x, 0, -11.75, 1.7, 2.3, 0.7, 0x566058, 'grunge'); k.box(x, 0.35, -12.12, 1.4, 1.7, 0.05, 0x23282a); k.box(x + 1.15, 0.2, -12.3, 0.08, 2, 0.8, 0x566058, 'grunge', { ry: 0.5 }); for (const u of [-0.45, 0.05]) for (const y of [0.6, 1.1]) k.box(x + u, y, -12.17, 0.32, 0.34, 0.06, 0x3b4246); k.box(x + 0.45, 0.85, -12.25, 0.09, 0.8, 0.09, 0xb03a1e, 'flat', { rx: 0.4 }); k.box(x + 0.45, 1.62, -12.42, 0.3, 0.1, 0.1, 0xb03a1e);
  L.solid(x - 0.85, x + 0.85, 2.3, -12.15, -11.4);
  sign(L, 'SUBSTATION 26', '-z', 126.6, 1.7, -27.26, 4.6, 0.6);
}

function clinic(L: Level, fires: Blaze[]) {
  const k = L.kit;
  L.solid(100, 133.5, 24, 60.5, 66); L.solid(100, 133.5, 14, 28.6, 33.6);
  const ward = fronts(L, { x0: 100, x1: 133.5, z0: 60.5, z1: 66, h: 26, kind: 'flats', shape: 'rect', seed: 3, water: 1 }); fronts(L, { x0: 100, x1: 133.5, z0: 28.6, z1: 33.6, h: 15, kind: 'block', seed: 1, water: 1 });
  // End walls, with the way in from 9th Avenue and the roller gate onto 7th.
  L.wall('z', 134, 33.6, 60.5, [[47, 6]], mat(0xb3a995, 'ashlar'), 3.6); L.wall('z', 100, 33.6, 60.5, [[47, 6.2]], mat(0xb3a995, 'ashlar'), 4.4);
  k.box(100, 3.55, 47, 0.7, 0.75, 6.6, 0x4c5250, 'grunge'); k.box(100, 3.55, 43.6, 0.5, 0.75, 0.5, 0x4c5250, 'grunge'); for (const z of [43.8, 50.2]) k.box(100, 0, z, 0.36, 3.6, 0.2, 0x5f6664, 'grunge');
  sign(L, 'FIELD CLINIC', '+x', 134.3, 2.9, 47, 5, 0.8, 0.7);
  // Three tents on the centre line of each half, cots under them in rows.
  for (const [x, z] of [[111, 39], [121, 39], [111, 55.4], [121, 55.4]]) {
    tent(L, x, z, 8, 5.2, 0xb9b39c);
    for (const u of [-2.6, 0, 2.6]) { const s = z < 47 ? -1 : 1; k.box(x + u, 0.38, z + s * 0.9, 0.85, 0.08, 2, 0x6d745c, 'fabric'); for (const a of [-0.35, 0.35]) for (const b of [-0.85, 0.85]) k.box(x + u + a, 0, z + s * 0.9 + b, 0.05, 0.4, 0.05, 0x8a8a80); k.soft(x + u, 0.46, z + s * 1.65, 0.6, 0.12, 0.32, 0xc4b797, 'fabric', 0.04); L.solid(x + u - 0.42, x + u + 0.42, 0.55, z + s * 0.9 - 1, z + s * 0.9 + 1); }
    if (z < 47) { k.box(x, 0, 37.2, 0, 0, 0, 0); }
  }
  for (const x of [111, 121]) { k.box(x, 0.8, 38.2, 1.4, 0.06, 0.6, 0x8a8f8c); for (const u of [-0.6, 0.6]) k.box(x + u, 0, 38.2, 0.06, 0.8, 0.5, 0x8a8f8c); }
  // Those they could not help, in two straight lines by the east wall. They were laid out with care.
  for (let i = 0; i < 6; i++) { covered(L, 129.4, 36.2 + i * 1.05, 0, i % 2 ? 0x8f8d84 : 0x7d7f78); covered(L, 129.4, 52.4 + i * 1.05, 0, 0x34373a); }
  // The ambulance, backed up to the tents.
  { const q = local(k, 104.6, 38.4, Math.PI / 2); q.box(0, 0.4, 0, 5.4, 0.5, 2.1, 0xb8b4a6, 'grunge'); q.box(-0.8, 0.9, 0, 3.8, 1.7, 2.1, 0xc4c0b0, 'grunge'); q.box(1.9, 0.9, 0, 1.5, 0.95, 2, 0xc4c0b0, 'grunge'); q.box(2, 1.2, 0, 1.2, 0.62, 2.06, GLASS); q.box(-0.8, 1.3, 0, 3.82, 0.3, 2.14, 0x9a2f22, 'grunge'); q.box(1.5, 2.6, 0, 0.3, 0.2, 1.5, 0x9a2f22); for (const u of [-1.7, 1.8]) for (const v of [-0.95, 0.95]) q.box(u, 0, v, 0.75, 0.75, 0.26, 0x151618); L.solid(103.5, 105.7, 2.6, 35.7, 41.1); }
  for (const z of [36, 58.6]) for (let i = 0; i < 3; i++) { k.box(125.4 + i * 0.9, 0, z, 0.8, 0.6, 0.7, KHAKI, 'grunge'); if (i < 2) k.box(125.8 + i * 0.9, 0.6, z, 0.8, 0.55, 0.7, OLIVE, 'grunge'); } L.solid(125, 127.6, 1.15, 35.6, 36.4); L.solid(125, 127.6, 1.15, 58.2, 59);
  ablaze(L, fires, ward, '-z', 11, 2);
}

function highStreet(L: Level) {
  const k = L.kit, warm = [0x6d2f2a, 0x2f5a58, 0x7a5a2c, 0x394a63, 0x5d3a52];
  shops(L, '+z', 69, 38, 37, 9.4, 8, warm); shops(L, '-z', 69, 56, 37, 9.4, 8, [...warm].reverse());
  patch(k, 50.4, 87.6, 38.4, 55.6, 0x6d6a62, 0.006, 'tiles'); patch(k, 50.4, 87.6, 46.2, 47.8, 0x4d4b45, 0.01);
  // Planters down the middle, trees in them, a bench to each side.
  for (const x of [66, 74, 82]) {
    k.rings(x, 0, 47, [[0, 3.2, 1.8], [0.5, 3.4, 2]], 0xb3a995, 'ashlar', 0.2); L.shade.under(x, 47, 3.4, 2, 0.7, 0.35); patch(k, x - 1.5, x + 1.5, 46.2, 47.8, 0x2c2a20, 0.52); L.solid(x - 1.7, x + 1.7, 0.5, 46, 48); L.tree(x, 47, 3.4);
    L.bench(x, 44.4, -1); L.bench(x, 49.6, 1);
  }
  for (const x of [70, 78, 86]) { lampPost(L, x, 41, 0, 0.9); lampPost(L, x, 53, 0, -0.9); }
  // The gateway onto 7th Avenue.
  for (const z of [39.4, 54.6]) { k.box(87, 0, z, 1.1, 6, 1.1, 0x55524a, 'stone'); L.solid(86.45, 87.55, 6, z - 0.55, z + 0.55); }
  k.box(87, 6, 47, 0.8, 1.2, 16.4, 0x3b4145, 'grunge'); sign(L, 'HIGH STREET', '+x', 87.46, 6.6, 47, 7, 0.95, 0.75); sign(L, 'HIGH STREET', '-x', 86.54, 6.6, 47, 7, 0.95, 0.75);
}

/** The end of 28th Street: two stone piers, a gate that stands open, and the park of Marrow Court behind it. */
function marrow(L: Level) {
  const k = L.kit; for (const s of [-1, 1]) {
    const z = 21 + s * 2.75, o = rect(0.2, z, 1, 1); walls(k, o, 0, o, 3.4, 0xc9bda6, 'ashlar'); band(k, o, 3.2, 0.4, 0.14, 0xd8cdb4); cap(k, o, 3.6, 0xc9bda6, 'grunge'); k.rings(0.2, 3.6, z, [[0, 0.5, 0.5], [0.15, 0.62, 0.62], [0.5, 0.5, 0.5], [0.66, 0.1, 0.1]], 0xc9bda6, 'grunge', 0.5);
    const w = rect(0.2, 21 + s * 4.1, 0.5, 1.7); walls(k, w, 0, w, 2.45, 0xb3a995, 'ashlar'); band(k, w, 2.35, 0.25, 0.1, 0x9a9486); L.solid(-0.3, 0.7, 3.4, 21 + s * 3.6 - 1.4, 21 + s * 3.6 + 1.4); L.shade.under(0.2, z, 1, 1, 0.6, 0.4);
  }
  k.box(0.2, 3.7, 21, 0.14, 0.12, 5.2, 0x24282a); k.box(0.2, 4.5, 21, 0.14, 0.12, 5.2, 0x24282a); sign(L, 'MARROW COURT', '+x', 0.32, 4.13, 21, 4.6, 0.62, 0.8);
}

function streets(L: Level, fires: Blaze[]) {
  const k = L.kit;
  // The checkpoint across 28th Street, a week old and overrun.
  barriers(L, 127.6, 128.4, 16, 26); truck(L, 125.2, 0, false); sandbags(L, 130.6, 18.4, 3.6, false); sandbags(L, 132.4, 16.6, 3.2, true); sandbags(L, 130.6, 24.2, 2.6, false);
  k.box(134.4, 0, 25.2, 2, 0.8, 0.9, 0x5c5a45, 'planks'); L.solid(133.4, 135.4, 0.8, 24.75, 25.65); covered(L, 134.2, 22.6, 0.1, OLIVE); covered(L, 132.4, 20.6, 1.5, OLIVE);
  sign(L, 'ARMY CHECKPOINT  ·  STOP', '+x', 128.5, 2.1, 21, 5, 0.6, 0.6); for (const z of [18.6, 23.4]) k.box(128.3, 0, z, 0.1, 2.4, 0.1, 0x4b5154);
  truck(L, 140.8, 60.2, false); truck(L, 183, 9, false, true);
  // Every way round is shut: buses, containers and what fell.
  const bus = (x: number, z: number, alongX: boolean, c: number, on: boolean) => parkedBus(L, fires, x, z, alongX, c, on);
  bus(100.8, -33, false, 0x6b5a2a, true); bus(83, 21, false, 0x7a2f28, true); bus(133.6, 73, false, 0x3f4a55, false); bus(100, 73, false, 0x5b5148, true); bus(84, -33, false, 0x5a5a50, false); bus(84, 73, false, 0x6b2a26, true); bus(36.6, -33, false, 0x3f4a55, true); bus(36.6, 73, false, 0x6b5a2a, false);
  const wall = (x: number, z0: number, z1: number, c: number) => { k.box(x, 0, (z0 + z1) / 2, 2.4, 2.6, z1 - z0, c, 'planks'); L.shade.round(rect(x, (z0 + z1) / 2, 2.4, z1 - z0), 0.8, 0.35); L.solid(x - 1.2, x + 1.2, 2.6, z0, z1); };
  wall(54, 16, 26, 0x4c5a55); wall(54, -38, -28, 0x6b4a34); wall(54, 68, 78, 0x4c5a55);
  // Traffic that never moved again, straight in its lanes.
  for (const [x, z, X, c, kind] of [[138.4, 36, false, 0x6b2a26, 'sedan'], [138.4, 1, false, 0x3b4a5c, 'wagon'], [143.6, -22, false, 0x7a7a70, 'sedan'], [143.6, 66, false, 0xd9981c, 'taxi'], [155, 18.6, true, 0x3b3f4a, 'sedan'], [170.6, 23.4, true, 0x8a8478, 'wagon'], [182.6, 38, false, 0xd9981c, 'taxi'], [187.4, -14, false, 0x2f4a3a, 'sedan'], [156, 33.6, true, 0x3b3f4a, 'sedan'], [170, 33.6, true, 0x7a7a70, 'sedan'],
    [90.6, 26, false, 0x54585e, 'pickup'], [95.6, 62, false, 0x6b2a26, 'sedan'], [90.6, 6, false, 0xd9981c, 'taxi'], [42.6, 4, false, 0x3b4a5c, 'sedan'], [47.4, 34, false, 0x8a8478, 'wagon'], [24, 18.4, true, 0x6b2a26, 'sedan'], [12, 23.6, true, 0xd9981c, 'taxi']] as const) L.car(x, z, X, c, kind, (x + z) % 2 > 1, kind === 'taxi' && !((x === 182.6)));
  for (const [x, z, X, on, van] of [[143.6, 26, false, true, false], [138.4, -30, false, true, true], [187.4, 30, false, true, false], [148.4, 73, true, true, false], [172, 70.6, true, false, false], [120, -35.6, true, true, false], [95.6, 34, false, true, false], [90.6, -8, false, false, true], [95.6, 16, false, true, false], [90.6, 74, false, false, false], [42.6, 24, false, true, true], [47.4, -20, false, true, false], [42.6, 64, false, true, false], [47.4, 50, false, false, false], [32, 23.6, true, true, false]] as const) wreck(L, fires, x, z, X, on, van, !van && [143.6, 95.6, 47.4, 32].includes(x));
  // The fire engine, its locker open where the hydrant key hangs.
  { const q = local(k, 95.4, -15.6, Math.PI / 2); q.box(0, 0.5, 0, 7.6, 0.5, 2.3, 0x2b2b2a, 'grunge'); q.box(2.9, 1, 0, 1.8, 1.8, 2.4, 0x8a2a1e, 'grunge'); q.box(3.2, 1.8, 0, 1.24, 0.75, 2.44, GLASS); q.box(-0.95, 1, 0, 5.6, 1.7, 2.4, 0x8a2a1e, 'grunge'); q.box(-0.95, 1.6, 0, 5.62, 0.18, 2.44, 0xb9b39c); for (const u of [-2.8, -1.2, 0.5]) q.box(u, 1.1, 0, 1.3, 1.1, 2.46, 0x5b5f60, 'planks'); q.box(-0.8, 2.75, 0.5, 6.4, 0.14, 0.7, 0x8f938e); q.box(-0.8, 2.75, -0.5, 6.4, 0.14, 0.7, 0x8f938e); q.box(2.9, 2.8, 0, 0.35, 0.2, 1.8, 0x31507a); for (const u of [-2.4, 2.6]) for (const v of [-1.05, 1.05]) q.box(u, 0, v, 1, 1, 0.3, 0x151618); L.solid(94.2, 96.6, 2.9, -19.4, -11.8); }
  for (const x of [91, 92.4]) k.rings(x, 0, -11, [[0, 0.55, 0.55], [0.7, 0.05, 0.05]], 0xa8521e, 'flat', 0.4);
  // Lamp posts at the kerbs, one every sixteen metres, none in a crossing.
  for (const [a, b] of Object.values(CITY_AT.avenues)) for (const z of [-20, -4, 10, 34, 58]) { if (a < 180) lampPost(L, a - 0.9, z + (a === 88 && z > 30 ? 2 : 0), 1.7, 0); if (b < 190) lampPost(L, b + 0.9, z + 6 > 60 ? 62 : z + 6 === 40 ? 36 : z + 6 === 16 ? 14 : z + 6, -1.7, 0); }
  // Street names, where they are needed to find the way.
  for (const [t, x, z] of [['28TH STREET', 146.8, 15.2], ['9TH AVENUE', 135, 27.4], ['7TH AVENUE', 98.9, 27.4], ['28TH STREET', 87.2, 27.2], ['5TH AVENUE', 50.9, 27.2], ['28TH STREET', 39.2, 27.2]] as const) { cyl(k, x, 0, z, 0.07, 0.05, 3, 0x4b5154, 'flat', 7); sign(L, t, '+x', x + 0.06, 2.75, z, 2.2, 0.36, 0.55); sign(L, t, '-x', x - 0.06, 2.75, z, 2.2, 0.36, 0.55); }
  // Signals on every corner that has room for them.
  for (const [a, b] of [[88, 98], [136, 146]]) { signals(k, a - 0.6, 15.4, 5.2, 0); signals(k, b + 0.6, 26.8, -5.2, 0); }
  signals(k, 50.6, 15.4, -5.2, 0);
  // Loose paper, bags and stains.
  for (let i = 0; i < 90; i++) { const x = hash(i, 1) * 186 + 2, z = hash(i, 2) * 112 - 36; patch(k, x, x + 0.25 + hash(i, 3) * 0.3, z, z + 0.3, i % 3 ? 0x9b978a : 0x3a3733, 0.024); }
  for (const [x, z, a, b] of [[141, 14, 1.4, 0.9], [152, 35.6, 1, 1.6], [131.6, 21.6, 1.3, 1.1], [120, 47, 1.7, 1], [92.6, 46, 1.2, 1.5], [70, 51.6, 1.4, 0.9], [44, 44, 1.6, 1.2]]) puddle(k, x, z, a, b, 0x3a0c08, 0.022);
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
