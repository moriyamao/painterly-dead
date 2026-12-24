import * as THREE from 'three';
import { mat, uniqueMat } from '../materials';
import type { Level } from '../level';
import type { ZType } from '../zombies';
import { CITY } from '../floors';
import { CITY_AT } from './spots';
import { inGroup, local, patch, puddle } from './harbour-parts';
import { ASPHALT, GLASS, KHAKI, OLIVE, PAVING, SOOT, barriers, burning, covered, falling, hash, heap, helicopter, lampPost, sandbags, shops, sign, tent, tower, truck, wreck, type Blaze } from './city-parts';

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

/** The financial district on Thursday night: no power, half of it burning. */
export function buildCity(L: Level) {
  const k = L.kit, fires: Blaze[] = [], A = CITY_AT.avenues, S = CITY_AT.streets;
  ground(L);
  // ---- the blocks one can walk round --------------------------------------------------
  // The hotel south of the park: a podium with a deep canopy, and two towers.
  L.box(149, 177, 0, 9, 40, 66, mat(0x8f8876, 'grunge')); L.box(150, 176, 0.4, 4.2, 39.9, 40.02, mat(GLASS, 'curtainWall'), false);
  k.box(163, 9, 53, 28.6, 0.8, 26.6, 0x4a463d, 'grunge'); k.box(163, 4.6, 34.6, 26, 0.6, 10.8, 0x5a5548, 'grunge'); k.box(163, 5.2, 34.6, 26.6, 0.25, 11.4, 0x8a8268, 'grunge');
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
  tower(L, 150.5, 161, 45, 63, 118, 0x7f9aa8, 'curtainWall', false); tower(L, 165, 175.5, 45, 63, 98, 0x93877a, 'facade', false);
  burning(L, fires, '-z', 155.7, 44.9, 46, 9, 3); burning(L, fires, '-x', 150.4, 54, 70, 12, 2); burning(L, fires, '-z', 170.2, 44.9, 26, 8, 2); burning(L, fires, '-z', 163, 39.8, 5.4, 6, 1, true);
  // North of 28th: the tower behind the checkpoint, which does not stand for long, and the substation yard at its back.
  const main = falling(L, 'main', 104, 124, -8, 12, 96, 0x86a0ad, [1, 14], [6, 14, 8]);
  L.solid(103.5, 124.5, 12, -8.5, 12.5); L.solid(104, 126.4, 7, 13, 28.4);
  yard(L);
  // The clinic: buildings on two sides of a court, a gate at the far end.
  clinic(L, fires);
  // West of 7th Avenue: a glass tower, and High Street behind its two rows of shops.
  tower(L, 53, 85.5, -25.5, 13.5, 132, 0x6f8c9c); burning(L, fires, '+x', 85.6, -6, 30, 18, 3); burning(L, fires, '-z', 69, -25.6, 58, 18, 2); burning(L, fires, '+z', 72, 13.6, 84, 14, 3); burning(L, fires, '-x', 52.9, -4, 44, 14, 2);
  highStreet(L);
  // 5th Avenue: a mall on one side, flats on the other.
  tower(L, 2.5, 37.5, -25.5, 13.5, 26, 0xa39a86, 'facade'); tower(L, 6, 18, -20, 4, 74, 0x8d8a80, 'facade', false); burning(L, fires, '+x', 37.6, -8, 9, 14, 2, true); burning(L, fires, '+x', 18.1, -8, 48, 10, 3);
  tower(L, 10.5, 37.5, 28.5, 66, 20, 0x8b7f6d, 'facade'); tower(L, 14, 30, 34, 54, 62, 0x96a3a8, 'facade', false); burning(L, fires, '+z', 22, 54.1, 38, 10, 2); burning(L, fires, '+x', 37.6, 50, 7, 10, 1, true);
  marrow(L);
  streets(L, fires);
  // ---- the rest of the city, out of reach --------------------------------------------------
  skyline(L, fires);
  const falls = [main, falling(L, 'west', 14, 32, -78, -58, 104, 0x7d97a5, [6, 4]), falling(L, 'north', 112, 130, -72, -54, 88, 0x9a9484, [-6, 5]), falling(L, 'south', 58, 78, 116, 134, 92, 0x7a8f9a, [5, -5])];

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
  L.group.add(sky);
  // The edge of what can be walked, where no building already stands in the way.
  for (const [x0, x1, z0, z1] of [[-1, 0, -40, 80], [190, 191, -40, 80], [-1, 191, -39, -38], [-1, 191, 78, 79]]) L.solid(x0, x1, 4, z0, z1);
  void A; void S;
}

function ground(L: Level) {
  const k = L.kit, A = CITY_AT.avenues, S = CITY_AT.streets;
  L.box(-90, 330, -0.8, -0.03, -190, 230, mat(ASPHALT, 'grunge'), false);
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
  L.box(104, 124, 0, 3.1, -11.4, -8.5, mat(0x7c786a, 'grunge')); k.box(114, 3.1, -10, 20.5, 0.25, 3.4, 0x4a473f, 'grunge');
  for (const x of [112.4, 116, 120]) { k.box(x, 0, -11.45, 1.2, 2.2, 0.08, 0x4c554f, 'grunge'); k.box(x, 0.5, -11.5, 0.8, 0.7, 0.04, 0x39403b); }
  // The breaker: a tall cabinet with its door hanging open and the big handle.
  const [x] = CITY_AT.breaker; k.box(x, 0, -11.75, 1.7, 2.3, 0.7, 0x566058, 'grunge'); k.box(x, 0.35, -12.12, 1.4, 1.7, 0.05, 0x23282a); k.box(x + 1.15, 0.2, -12.3, 0.08, 2, 0.8, 0x566058, 'grunge', { ry: 0.5 }); for (const u of [-0.45, 0.05]) for (const y of [0.6, 1.1]) k.box(x + u, y, -12.17, 0.32, 0.34, 0.06, 0x3b4246); k.box(x + 0.45, 0.85, -12.25, 0.09, 0.8, 0.09, 0xb03a1e, 'flat', { rx: 0.4 }); k.box(x + 0.45, 1.62, -12.42, 0.3, 0.1, 0.1, 0xb03a1e);
  L.solid(x - 0.85, x + 0.85, 2.3, -12.15, -11.4);
  sign(L, 'SUBSTATION 26', '-z', 126.6, 1.7, -27.26, 4.6, 0.6);
}

function clinic(L: Level, fires: Blaze[]) {
  const k = L.kit;
  tower(L, 100, 133.5, 60.5, 66, 24, 0x9a9484, 'facade'); L.box(100, 133.5, 0, 14, 28.6, 33.6, mat(0x8a867a, 'facade')); k.box(116.7, 14, 31.1, 34, 0.6, 5.5, 0x4a463d, 'grunge');
  // End walls, with the way in from 9th Avenue and the roller gate onto 7th.
  L.wall('z', 134, 33.6, 60.5, [[47, 6]], mat(0x8f897a, 'grunge'), 3.6); L.wall('z', 100, 33.6, 60.5, [[47, 6.2]], mat(0x8f897a, 'grunge'), 4.4);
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
  burning(L, fires, '-z', 118, 60.4, 11, 12, 2);
}

function highStreet(L: Level) {
  const k = L.kit, warm = [0x6d2f2a, 0x2f5a58, 0x7a5a2c, 0x394a63, 0x5d3a52];
  shops(L, '+z', 69, 38, 37, 9.4, 8, warm); shops(L, '-z', 69, 56, 37, 9.4, 8, [...warm].reverse());
  patch(k, 50.4, 87.6, 38.4, 55.6, 0x6d6a62, 0.006, 'tiles'); patch(k, 50.4, 87.6, 46.2, 47.8, 0x4d4b45, 0.01);
  // Planters down the middle, trees in them, a bench to each side.
  for (const x of [66, 74, 82]) {
    k.rings(x, 0, 47, [[0, 3.2, 1.8], [0.5, 3.4, 2]], 0x77746a, 'stone', 0.2); patch(k, x - 1.5, x + 1.5, 46.2, 47.8, 0x2c2a20, 0.52); L.solid(x - 1.7, x + 1.7, 0.5, 46, 48); L.tree(x, 47, 3.4);
    L.bench(x, 44.4, -1); L.bench(x, 49.6, 1);
  }
  for (const x of [70, 78, 86]) { lampPost(L, x, 41, 0, 0.9); lampPost(L, x, 53, 0, -0.9); }
  // The gateway onto 7th Avenue.
  for (const z of [39.4, 54.6]) { k.box(87, 0, z, 1.1, 6, 1.1, 0x55524a, 'stone'); L.solid(86.45, 87.55, 6, z - 0.55, z + 0.55); }
  k.box(87, 6, 47, 0.8, 1.2, 16.4, 0x3b4145, 'grunge'); sign(L, 'HIGH STREET', '+x', 87.46, 6.6, 47, 7, 0.95, 0.75); sign(L, 'HIGH STREET', '-x', 86.54, 6.6, 47, 7, 0.95, 0.75);
}

/** The end of 28th Street: a fence, a gate that stands open, and Marrow Court over it. */
function marrow(L: Level) {
  const k = L.kit;
  k.box(0.5, 0, 17.4, 0.5, 3, 2.8, 0x6b675d, 'grunge'); k.box(0.5, 0, 24.6, 0.5, 3, 2.8, 0x6b675d, 'grunge'); L.solid(0, 0.8, 3, 16, 18.8); L.solid(0, 0.8, 3, 23.2, 26);
  k.box(0.5, 3, 21, 0.7, 0.5, 10, 0x4a473f, 'grunge'); sign(L, 'MARROW COURT', '+x', 0.92, 3.3, 21, 4.6, 0.62, 0.8);
  L.box(-26, -8, 0, 27, 4, 38, mat(0x9d9079, 'facade'), false); k.box(-17, 27, 21, 18.6, 0.7, 34.6, 0x4a463d, 'grunge'); for (let y = 3; y < 27; y += 3) k.box(-7.8, y, 21, 0.6, 0.18, 33.6, 0x5a5447, 'grunge');
  L.box(-7.96, -7.9, 10, 11.3, 24, 25.6, mat(0x6b4a20, 'none', 0xffb450, 1.3), false);
}

function streets(L: Level, fires: Blaze[]) {
  const k = L.kit;
  // The checkpoint across 28th Street, a week old and overrun.
  barriers(L, 127.6, 128.4, 16, 26); truck(L, 125.2, 0, false); sandbags(L, 130.6, 18.4, 3.6, false); sandbags(L, 132.4, 16.6, 3.2, true); sandbags(L, 130.6, 24.2, 2.6, false);
  k.box(134.4, 0, 25.2, 2, 0.8, 0.9, 0x5c5a45, 'planks'); L.solid(133.4, 135.4, 0.8, 24.75, 25.65); covered(L, 134.2, 22.6, 0.1, OLIVE); covered(L, 132.4, 20.6, 1.5, OLIVE);
  sign(L, 'ARMY CHECKPOINT  ·  STOP', '+x', 128.5, 2.1, 21, 5, 0.6, 0.6); for (const z of [18.6, 23.4]) k.box(128.3, 0, z, 0.1, 2.4, 0.1, 0x4b5154);
  truck(L, 140.8, 60.2, false); truck(L, 183, 9, false, true);
  // Every way round is shut: buses, containers and what fell.
  const bus = (x: number, z: number, alongX: boolean, c: number, on: boolean) => { const q = local(k, x, z, alongX ? 0 : Math.PI / 2), [w, d] = alongX ? [10, 2.5] : [2.5, 10]; q.box(0, 0.4, 0, 9.9, 1.1, 2.4, c, 'grunge'); q.box(0, 1.5, 0, 9.8, 1, 2.3, 0x101315, 'grunge'); for (let i = 0; i < 8; i++) q.box(-4.7 + i * 1.34, 1.5, 0, 0.14, 1, 2.42, c, 'grunge'); q.box(0, 2.5, 0, 9.9, 0.32, 2.4, c, 'grunge'); for (const u of [-3.2, 3]) for (const v of [-1.1, 1.1]) q.box(u, 0, v, 0.95, 0.95, 0.3, 0x151618); L.solid(x - w / 2, x + w / 2, 2.9, z - d / 2, z + d / 2); if (on) for (const u of [-3, 0, 3]) fires.push({ x: x + (alongX ? u : 0), y: 2, z: z + (alongX ? 0 : u), w: 1.6, size: 3.2, lit: u === 0, smoke: u === 0, out: false }); };
  bus(100.8, -33, false, 0x6b5a2a, true); bus(83, 21, false, 0x7a2f28, true); bus(133.6, 73, false, 0x3f4a55, false); bus(100, 73, false, 0x5b5148, true); bus(84, -33, false, 0x5a5a50, false); bus(84, 73, false, 0x6b2a26, true); bus(36.6, -33, false, 0x3f4a55, true); bus(36.6, 73, false, 0x6b5a2a, false);
  const wall = (x: number, z0: number, z1: number, c: number) => { k.box(x, 0, (z0 + z1) / 2, 2.4, 2.6, z1 - z0, c, 'planks'); L.solid(x - 1.2, x + 1.2, 2.6, z0, z1); };
  wall(54, 16, 26, 0x4c5a55); wall(54, -38, -28, 0x6b4a34); wall(54, 68, 78, 0x4c5a55);
  // Traffic that never moved again, straight in its lanes.
  for (const [x, z, X, c, kind] of [[138.4, 36, false, 0x6b2a26, 'sedan'], [138.4, 1, false, 0x3b4a5c, 'wagon'], [143.6, -22, false, 0x7a7a70, 'sedan'], [143.6, 66, false, 0xffc12b, 'taxi'], [155, 18.6, true, 0x3b3f4a, 'sedan'], [170.6, 23.4, true, 0x8a8478, 'wagon'], [182.6, 38, false, 0xffc12b, 'taxi'], [187.4, -14, false, 0x2f4a3a, 'sedan'], [156, 33.6, true, 0x3b3f4a, 'sedan'], [170, 33.6, true, 0x7a7a70, 'sedan'],
    [90.6, 26, false, 0x54585e, 'pickup'], [95.6, 62, false, 0x6b2a26, 'sedan'], [90.6, 6, false, 0xffc12b, 'taxi'], [42.6, 4, false, 0x3b4a5c, 'sedan'], [47.4, 34, false, 0x8a8478, 'wagon'], [24, 18.4, true, 0x6b2a26, 'sedan'], [12, 23.6, true, 0xffc12b, 'taxi']] as const) L.car(x, z, X, c, kind);
  for (const [x, z, X, on, van] of [[143.6, 26, false, true, false], [138.4, -30, false, true, true], [187.4, 30, false, true, false], [148.4, 73, true, true, false], [172, 70.6, true, false, false], [120, -35.6, true, true, false], [95.6, 34, false, true, false], [90.6, -8, false, false, true], [95.6, 16, false, true, false], [90.6, 74, false, false, false], [42.6, 24, false, true, true], [47.4, -20, false, true, false], [42.6, 64, false, true, false], [47.4, 50, false, false, false], [32, 23.6, true, true, false]] as const) wreck(L, fires, x, z, X, on, van);
  // The fire engine, its locker open where the hydrant key hangs.
  { const q = local(k, 95.4, -15.6, Math.PI / 2); q.box(0, 0.5, 0, 7.6, 0.5, 2.3, 0x2b2b2a, 'grunge'); q.box(2.9, 1, 0, 1.8, 1.8, 2.4, 0x8a2a1e, 'grunge'); q.box(3.2, 1.8, 0, 1.24, 0.75, 2.44, GLASS); q.box(-0.95, 1, 0, 5.6, 1.7, 2.4, 0x8a2a1e, 'grunge'); q.box(-0.95, 1.6, 0, 5.62, 0.18, 2.44, 0xb9b39c); for (const u of [-2.8, -1.2, 0.5]) q.box(u, 1.1, 0, 1.3, 1.1, 2.46, 0x5b5f60, 'planks'); q.box(-0.8, 2.75, 0.5, 6.4, 0.14, 0.7, 0x8f938e); q.box(-0.8, 2.75, -0.5, 6.4, 0.14, 0.7, 0x8f938e); q.box(2.9, 2.8, 0, 0.35, 0.2, 1.8, 0x31507a); for (const u of [-2.4, 2.6]) for (const v of [-1.05, 1.05]) q.box(u, 0, v, 1, 1, 0.3, 0x151618); L.solid(94.2, 96.6, 2.9, -19.4, -11.8); }
  for (const x of [91, 92.4]) k.rings(x, 0, -11, [[0, 0.55, 0.55], [0.7, 0.05, 0.05]], 0xa8521e, 'flat', 0.4);
  // Lamp posts at the kerbs, one every sixteen metres, none in a crossing.
  for (const [a, b] of Object.values(CITY_AT.avenues)) for (const z of [-20, -4, 10, 34, 58]) { if (a < 180) lampPost(L, a - 0.9, z + (a === 88 && z > 30 ? 2 : 0), 1.7, 0); if (b < 190) lampPost(L, b + 0.9, z + 6 > 60 ? 62 : z + 6 === 40 ? 36 : z + 6 === 16 ? 14 : z + 6, -1.7, 0); }
  // Street names, where they are needed to find the way.
  for (const [t, x, z] of [['28TH STREET', 146.8, 15.2], ['9TH AVENUE', 135, 27.4], ['7TH AVENUE', 98.9, 27.4], ['28TH STREET', 87.2, 27.2], ['5TH AVENUE', 50.9, 27.2], ['28TH STREET', 39.2, 27.2]] as const) { k.box(x, 0, z, 0.1, 3, 0.1, 0x4b5154); sign(L, t, '+x', x + 0.06, 2.75, z, 2.2, 0.36, 0.55); sign(L, t, '-x', x - 0.06, 2.75, z, 2.2, 0.36, 0.55); }
  // Loose paper, bags and stains.
  for (let i = 0; i < 90; i++) { const x = hash(i, 1) * 186 + 2, z = hash(i, 2) * 112 - 36; patch(k, x, x + 0.25 + hash(i, 3) * 0.3, z, z + 0.3, i % 3 ? 0x9b978a : 0x3a3733, 0.024); }
  for (const [x, z, a, b] of [[141, 14, 1.4, 0.9], [152, 35.6, 1, 1.6], [131.6, 21.6, 1.3, 1.1], [120, 47, 1.7, 1], [92.6, 46, 1.2, 1.5], [70, 51.6, 1.4, 0.9], [44, 44, 1.6, 1.2]]) puddle(k, x, z, a, b, 0x3a0c08, 0.022);
}

function skyline(L: Level, fires: Blaze[]) {
  const colors = [0x7f97a4, 0x9a9484, 0x6b8391, 0x8b7f6d, 0x93a0a5], put = (x0: number, x1: number, z0: number, z1: number, h: number, i: number) => tower(L, x0, x1, z0, z1, h, colors[i % 5], i % 2 ? 'facade' : 'curtainWall', false);
  // North of 26th Street, one row deep, with the tall ones set back.
  ([[-14, 6, -66, -44, 58], [38, 56, -64, -42, 46], [62, 82, -68, -44, 124], [88, 106, -62, -42, 70], [138, 160, -70, -44, 142], [168, 190, -66, -42, 82], [-44, -22, -90, -62, 118], [40, 64, -112, -84, 150], [92, 112, -110, -88, 96], [146, 172, -122, -92, 104], [196, 218, -96, -70, 128]] as const).forEach(([a, b, c, d, h], i) => put(a, b, c, d, h, i));
  // East of 11th Avenue and west past Marrow Court.
  ([[196, 220, -34, -6, 92], [196, 216, 4, 26, 126], [198, 222, 36, 62, 74], [226, 246, -20, 16, 146], [-60, -36, -34, -4, 88], [-66, -40, 40, 70, 64]] as const).forEach(([a, b, c, d, h], i) => put(a, b, c, d, h, i + 2));
  // South of 30th the old streets begin: low roofs in crooked rows, all the way out.
  const k = L.kit; for (let r = 0; r < 6; r++) for (let i = 0; i < 20; i++) { const w = 7 + hash(i, r) * 7, x = -40 + i * 13 + hash(r, i) * 4, z = 86 + r * 10 + hash(i, r + 4) * 3, h = 3.5 + hash(i + 2, r) * 6; if (x > 50 && x < 86 && z > 106) continue; k.box(x, 0, z, w, h, 7, [0x6f675a, 0x5a5850, 0x7a6a56, 0x4f5552][(i + r) % 4], 'grunge'); k.box(x, h, z, w + 0.6, 0.3, 7.6, [0x5b3a2a, 0x4a4d4e, 0x6b4a34][(i * 3 + r) % 3], 'planks', { rx: (hash(i, r) - 0.5) * 0.1 }); }
  ([[96, 116, 150, 172, 98], [18, 40, 150, 170, 84], [150, 172, 152, 176, 120], [-30, -8, 140, 162, 70]] as const).forEach(([a, b, c, d, h], i) => put(a, b, c, d, h, i));
  // Fires all over it.
  for (const [f, x, z, y, w, n] of [['+z', 72, -43.9, 64, 14, 3], ['+z', 149, -43.9, 38, 16, 3], ['+z', 97, -41.9, 28, 12, 2], ['+z', 179, -41.9, 50, 14, 2], ['+z', 52, -83.9, 100, 16, 4], ['-x', 195.9, 14, 60, 14, 3], ['-x', 195.9, -20, 40, 16, 2], ['-x', 197.9, 48, 30, 14, 2], ['-x', 225.9, -2, 104, 18, 4], ['+z', 47, -41.9, 20, 12, 2], ['+z', -4, -43.9, 30, 12, 2], ['+x', -35.9, -20, 52, 14, 3], ['+x', -21.9, -76, 80, 14, 3], ['-z', 106, 149.9, 60, 12, 2], ['-z', 161, 151.9, 80, 14, 3], ['-z', 29, 149.9, 40, 12, 2]] as const) burning(L, fires, f, x, z, y, w, n);
  for (let i = 0; i < 9; i++) fires.push({ x: -20 + i * 26 + hash(i, 7) * 10, y: 5, z: 92 + hash(i, 8) * 40, w: 3.4, size: 6 + hash(i, 9) * 4, lit: false, smoke: i % 2 === 0, out: false });
  // The same low roofs behind the towers to the east and north, and a few more tall ones out there: seen from the air only.
  const roof = [0x5b3a2a, 0x4a4d4e, 0x6b4a34, 0x524f46], wall = [0x6f675a, 0x5a5850, 0x7a6a56, 0x4f5552];
  const low = (x: number, z: number, i: number) => { const w = 8 + hash(i, 21) * 7, d = 7 + hash(i, 22) * 4, h = 4 + hash(i, 23) * 9; k.box(x, 0, z, w, h, d, wall[i % 4], 'grunge'); k.box(x, h, z, w + 0.6, 0.3, d + 0.6, roof[(i * 3 + 1) % 4], 'grunge'); };
  for (let r = 0; r < 5; r++) for (let i = 0; i < 25; i++) low(254 + r * 15 + hash(r, i) * 4, -150 + i * 15 + hash(i, r) * 3, r * 17 + i);
  for (let r = 0; r < 4; r++) for (let i = 0; i < 22; i++) low(-70 + i * 15 + hash(r, i + 5) * 4, -136 - r * 14 + hash(i, r) * 3, r * 22 + i + 90);
  ([[262, 280, -70, -48, 88], [276, 296, 30, 54, 110], [246, 262, 70, 90, 66], [204, 222, 78, 98, 58], [240, 258, 116, 138, 94]] as const).forEach(([a, b, c, d, h], i) => put(a, b, c, d, h, i + 1));
  burning(L, fires, '-x', 275.9, 42, 80, 16, 3); burning(L, fires, '-x', 245.9, 80, 40, 14, 3); burning(L, fires, '-x', 203.9, 88, 34, 14, 2);
  for (let i = 0; i < 6; i++) fires.push({ x: 256 + hash(i, 31) * 50, y: 6, z: -90 + i * 34, w: 3.6, size: 7 + hash(i, 32) * 4, lit: false, smoke: true, out: false });
}
