import * as THREE from 'three';
import type { Level } from '../level';
import { HARBOUR_AT } from './spots';
import { bollard, coil, dim, digits, drum, glow, inGroup, IRON, lamp, mast, pallet, patch, puddle, ROPE, seaMaterial, SOOT, STEEL, tyre, WOOD, YELLOW, CONCRETE } from './harbour-parts';

const DECK = 0x6a5b45, HULL = 0x24343f, WHITE = 0xa8a48f;
type Lamps = [number, number, number][];

/** Water to the horizon, the quay walls, and the hit boxes that keep everyone out of it. */
export function buildWater(L: Level) {
  const k = L.kit, g = new THREE.PlaneGeometry(340, 260), sea = new THREE.Mesh(g, seaMaterial());
  sea.rotation.x = -Math.PI / 2; sea.position.set(30, -0.95, -60); L.group.add(sea);
  // Kerb along the edge. The boxes over the water are low, so shots pass.
  const kerb = (x0: number, x1: number, z0: number, z1: number) => { k.box((x0 + x1) / 2, 0, (z0 + z1) / 2, x1 - x0, 0.36, z1 - z0, CONCRETE, 'grunge'); k.box((x0 + x1) / 2, 0.36, (z0 + z1) / 2, x1 - x0, 0.02, z1 - z0, dim(YELLOW, 0.75), 'grunge'); };
  kerb(0, 17.9, -10, -9.7); kerb(28.1, 40, -10, -9.7);
  // Two ways through the east kerb, into the dry dock.
  for (const [a, b] of [[-9.7, 7], [11, 25], [29, 35.9]]) { kerb(39.7, 40, a, b); L.solid(39.7, 40, 0.38, a, b); }
  L.solid(-1, 17.9, 0.38, -36, -9.7); L.solid(28.1, 40, 0.38, -36, -9.7);
  for (const x of [3, 9, 15, 31, 37]) tyre(k, x, -0.3, -10.12, 'z');
  // Breakwater far to the north-east, with the harbour light at its end.
  for (let i = 0; i < 14; i++) k.box(44 + i * 6, -1.2, -70 - Math.sin(i * 1.3) * 1.5, 6.6, 1.7 + (i * 5 % 4) * 0.35, 5, 0x30383d, 'grunge', { ry: (i % 3 - 1) * 0.12 });
  k.rings(43, 0, -70, [[0, 2.6, 2.6], [6, 1.6, 1.6], [6.2, 2.4, 2.4], [6.5, 2.4, 2.4]], 0x7c7a6c, 'grunge', 0.5); k.rings(43, 8, -70, [[0, 1.7, 1.7], [0.8, 0.3, 0.3]], IRON, 'grunge', 0.5);
  glow(L.group, lamp(0x3a8a58, 0x48d080, 1.3, false), [[43, 6.5, -70, 1, 1.4, 1]]);
}

/** Quay between the yard and the water. The ground round HARBOUR_AT.hulk is kept open. */
export function buildQuay(L: Level, warm: Lamps, red: Lamps, lit: number[][], alarm: number[][]) {
  const k = L.kit;
  for (const x of [2.4, 7.2, 12, 31.5, 36]) bollard(L, x, -9.2, 0, -1, x !== 7.2);
  for (const z of [-5, 1, 6]) bollard(L, 39.1, z, 1, 0);
  coil(k, 13.2, -8.7); coil(k, 32.7, -8.8); coil(k, 38.4, 2.2);
  // Three low blocks to put between yourself and a charge.
  for (const [x, z, along] of [[28.4, -4.4, 1], [28, 3.2, 0], [20.2, 3.6, 1]]) block(L, x, z, !!along);
  warm.push(mast(L, 30.5, 9.05, 0, -0.9, lit), mast(L, 18.45, -6.6, 0.9, 0, lit));
  // The worn ring where lorries turned.
  patch(k, 18.6, 34, 5.9, 6, 0x8a743a, 0.005); patch(k, 33.9, 34, -9.2, 6, 0x8a743a, 0.005);
  for (const [x, z, a, b] of [[24.6, -6.2, 1.8, 0.8], [30.6, 0.6, 0.9, 1.6], [21, -1.8, 0.7, 1.1], [36.4, 7, 1.1, 0.6], [8, -8.2, 1.7, 0.5], [2.6, 2, 0.6, 1.4], [15, -8, 1, 0.4]]) puddle(k, x, z, a, b);

  // East side: nets on their pallets, fish boxes, spare pallets.
  nets(L, 36.6, -5.4); pallet(L, 36, -2, 'fish', 1); pallet(L, 37.3, -2, 'fish', 2); pallet(L, 36.6, 3.6, 'empty', 2, 'z');
  // Behind the shed: pots along its back wall, floats beside them.
  for (let i = 0; i < 6; i++) pot(L, 6 + i * 1.02, -6.62, i % 3 ? 2 : 3);
  drum(L, 13, -6.5, 0x55603e); drum(L, 13.7, -6.5, 0x31566a); drum(L, 14.4, -6.5, 0x7a3a26); pallet(L, 16, -6.72, 'empty', 1);
  // West passage, against the fence.
  for (const z of [-7.4, -5.9]) pallet(L, 0.8, z, 'crate', 1, 'z'); pallet(L, 0.8, 3.2, 'drums', 1, 'z'); pallet(L, 0.8, 4.6, 'sacks', 1, 'z'); pallet(L, 0.8, 8.6, 'empty', 2, 'z');
  // a caged red lamp on the shed's west wall
  k.box(3.84, 2.4, 0, 0.1, 0.3, 0.3, IRON, 'grunge'); alarm.push([3.74, 2.44, 0, 0.12, 0.2, 0.18]); red.push([3.3, 2.5, 0]);
  // a lamp each side of the sign over the shed door
  for (const x of [8.6, 13.4]) { k.box(x, 2.62, 6.28, 0.3, 0.12, 0.36, IRON, 'grunge'); lit.push([x, 2.59, 6.3, 0.22, 0.03, 0.26]); }
  warm.push([11, 2.7, 7.4]);
  // against the shed's east wall
  pallet(L, 18.78, -3.4, 'fish', 1, 'z'); pallet(L, 18.78, -2.1, 'sacks', 1, 'z'); coil(k, 18.75, -0.7);
}

/** Concrete mooring block with two lifting eyes, 0.9 high. */
function block(L: Level, x: number, z: number, alongX: boolean) {
  const k = L.kit, w = alongX ? 2 : 0.9, d = alongX ? 0.9 : 2;
  k.rings(x, 0, z, [[0, w, d], [0.82, w, d], [0.9, w - 0.14, d - 0.14]], CONCRETE, 'grunge', 0.12); k.box(x, 0.3, z, w + 0.012, 0.16, d + 0.012, YELLOW, 'grunge');
  for (const s of [-0.6, 0.6]) k.add(new THREE.TorusGeometry(0.1, 0.025, 5, 8).rotateY(alongX ? 0 : Math.PI / 2), x + (alongX ? s : 0), 0.9, z + (alongX ? 0 : s), STEEL);
  L.solid(x - w / 2, x + w / 2, 0.9, z - d / 2, z + d / 2);
}
export function nets(L: Level, x: number, z: number) {
  const k = L.kit;
  for (const s of [-0.62, 0.62]) k.box(x + s, 0, z, 1.2, 0.14, 1.9, dim(WOOD, 0.8), 'planks');
  [[0.14, 2.5, 1.9, 0.42, 0x3c5a4c], [0.52, 2.3, 1.7, 0.36, 0x49604a], [0.84, 1.9, 1.4, 0.3, 0x2f5058]].forEach(([y, w, d, h, c]) => k.drape(x, y, z, w, h, d, c, 'boucle', 0.09));
  for (let i = 0; i < 7; i++) { const a = i / 7 * 6.28; k.add(new THREE.IcosahedronGeometry(0.12, 0), x + Math.cos(a) * 1.02, 0.62 + (i % 2) * 0.1, z + Math.sin(a) * 0.82, i % 3 ? 0x8a5a2a : 0x9a9078, 'grunge'); }
  L.solid(x - 1.25, x + 1.25, 1.1, z - 0.95, z + 0.95);
}
/** Rowing boat keel up on two trestles, along z. */
export function dinghy(L: Level, x: number, z: number, paint = 0x35606a) {
  const k = L.kit;
  k.rings(x, 0.42, z, [[0, 1.5, 3.7], [0.1, 1.5, 3.7], [0.4, 1.1, 3.2], [0.56, 0.3, 2.7]], paint, 'planks', 0.75); k.box(x, 0.97, z, 0.07, 0.08, 2.6, 0x4c3a25, 'planks'); k.rings(x, 0.4, z, [[0, 1.58, 3.8], [0.08, 1.58, 3.8]], 0x9a9078, 'planks', 0.75);
  for (const s of [-0.95, 0.95]) { k.box(x, 0.34, z + s, 1.3, 0.1, 0.12, WOOD, 'planks'); for (const u of [-0.5, 0.5]) k.box(x + u, 0, z + s, 0.08, 0.36, 0.34, WOOD, 'planks'); }
  L.solid(x - 0.76, x + 0.76, 1.05, z - 1.88, z + 1.88);
}
/** Wire crab pots piled against a wall. */
export function pot(L: Level, x: number, z: number, n: number) {
  const k = L.kit, W = 0.9, H = 0.42;
  for (let i = 0; i < n; i++) { const y = i * H; k.box(x, y + 0.03, z, W - 0.1, H - 0.08, 0.7, i % 2 ? 0x24302f : 0x2b2c26, 'boucle'); for (const a of [-1, 1]) for (const b of [-1, 1]) k.box(x + a * 0.42, y, z + b * 0.37, 0.05, H, 0.05, 0x6a5a40); for (const v of [y, y + H - 0.05]) for (const b of [-1, 1]) k.box(x, v, z + b * 0.37, W, 0.05, 0.05, 0x6a5a40); k.box(x, y + H * 0.45, z - 0.37, W, 0.03, 0.03, ROPE); k.box(x, y + 0.04, z - 0.36, 0.03, H - 0.08, 0.03, ROPE); }
  L.solid(x - W / 2, x + W / 2, n * H, z - 0.4, z + 0.4);
}

/** Planked jetty, x 18..28, z -34..-10, railed on both sides. The north end opens where the ferry's ramp comes down. */
export function buildJetty(L: Level, warm: Lamps, red: Lamps, lit: number[][], alarm: number[][]) {
  const k = L.kit, { x0, x1, z0, z1 } = HARBOUR_AT.jetty, cx = (x0 + x1) / 2;
  k.box(cx, -0.5, (z0 + z1) / 2, x1 - x0 - 0.2, 0.36, z1 - z0 - 0.1, 0x2c241b, 'planks');
  for (let i = 0; i < 40; i++) { const w = 0.6, z = z1 - 0.3 - i * w; k.box(cx, -0.12, z, x1 - x0, 0.12, w - 0.035, dim(DECK, 0.82 + ((i * 7) % 5) * 0.07), 'planks'); }
  // steel seams over the bearers
  for (const x of [x0 + 2, cx, x1 - 2]) k.box(x, 0, (z0 + z1) / 2, 0.1, 0.012, z1 - z0, dim(DECK, 0.6), 'planks');
  k.box(cx, 0, z1, x1 - x0, 0.02, 0.36, STEEL, 'grunge');
  for (const [x, s] of [[x0, -1], [x1, 1]]) {
    const e = x - s * 0.1;
    k.box(e, 0, (z0 + z1) / 2, 0.2, 0.26, z1 - z0, dim(DECK, 0.7), 'planks'); for (const y of [0.6, 0.98]) k.box(e, y, (z0 + z1) / 2, 0.09, 0.12, z1 - z0, DECK, 'planks');
    for (let i = 0; i <= 8; i++) { const z = z1 - 0.1 - i * 2.975; k.box(e, 0.2, z, 0.15, 0.95, 0.15, dim(DECK, 0.7), 'planks'); }
    for (let i = 0; i < 7; i++) { const z = z1 - 1.4 - i * 3.6; k.add(new THREE.CylinderGeometry(0.17, 0.2, 2.6, 9), x + s * 0.2, -1.1, z, 0x3a2f22, 'planks'); if (i % 2) tyre(k, x + s * 0.4, -0.3, z, 'x'); }
    L.solid(e - 0.12, e + 0.12, 1.12, z0, z1);
  }
  // North end: rail either side of a 3.4 m gap, posts with a red lamp each, and a low sill to stop at.
  const gap = 1.7;
  for (const s of [-1, 1]) {
    const a = cx + s * gap, b = cx + s * 5, c = (a + b) / 2; k.box(c, 0, z0 + 0.1, 3.3, 0.26, 0.2, dim(DECK, 0.7), 'planks'); for (const y of [0.6, 0.98]) k.box(c, y, z0 + 0.1, 3.3, 0.12, 0.09, DECK, 'planks');
    k.box(a, 0, z0 + 0.12, 0.24, 2.3, 0.24, YELLOW, 'grunge'); for (const y of [0.5, 1.1, 1.7]) k.box(a, y, z0 + 0.12, 0.25, 0.24, 0.25, SOOT); k.box(a, 2.3, z0 + 0.12, 0.3, 0.06, 0.3, IRON); alarm.push([a, 2.36, z0 + 0.12, 0.18, 0.22, 0.18]);
    L.solid(Math.min(a, b) - (s > 0 ? 0.12 : 0), Math.max(a, b) + (s < 0 ? 0.12 : 0), 1.12, z0, z0 + 0.24); tyre(k, cx + s * 2.6, -0.3, z0 - 0.14, 'z'); tyre(k, cx + s * 4, -0.3, z0 - 0.14, 'z');
  }
  k.box(cx, 0, z0 + 0.06, gap * 2 - 0.24, 0.03, 0.12, YELLOW, 'grunge'); L.solid(cx - gap, cx + gap, 0.4, -36, z0 + 0.12); L.solid(x0 - 0.2, x1 + 0.2, 0.38, -36, z0);
  red.push([cx + gap, 2.7, z0 + 0.7]);
  for (let i = 0; i < 6; i++) k.box(cx - 1.4 + i * 0.56, 0.002, z0 + 0.75, 0.2, 0.006, 0.7, dim(YELLOW, 0.8), 'grunge', { ry: 0.6 });
  // cover: loads left square to the rail, a clear way down each side of the tower
  pallet(L, 18.9, -13, 'crate', 1); pallet(L, 27.15, -15, 'sacks', 1); pallet(L, 27.15, -16.3, 'crate', 1); pallet(L, 18.9, -18.6, 'fish', 1); pallet(L, 27.15, -24.6, 'drums', 1); pallet(L, 18.9, -26.4, 'crate', 1); pallet(L, 20.2, -26.4, 'sacks', 0);
  drum(L, 27.4, -26, 0x31566a); coil(k, 19, -30); coil(k, 27, -30.4); for (const x of [18.75, 27.25]) bollard(L, x, -32, 0, 0, false);
  // lamp posts on the rail
  const post = (x: number, z: number, s: number) => warm.push(mast(L, x, z, s, 0, lit));
  post(18.45, -15.8, 0.9); post(27.55, -28.4, -0.9);
  puddle(k, 21, -23.6, 0.9, 0.5); puddle(k, 25.6, -12.6, 1.1, 0.5); puddle(k, 25, -30, 0.7, 0.4);
  beacon(L);
}

/** Lamp tower in the middle of the jetty, 5 m high. Its switch box is on the south leg side. */
function beacon(L: Level) {
  const k = L.kit, [x, z] = HARBOUR_AT.beacon, C = 0x8a3a2a, H = 4.1;
  k.box(x, 0, z, 1.5, 0.2, 1.5, CONCRETE, 'grunge'); L.solid(x - 0.75, x + 0.75, 5, z - 0.75, z + 0.75);
  for (const a of [-1, 1]) for (const b of [-1, 1]) k.box(x + a * 0.48, 0.2, z + b * 0.48, 0.13, H - 0.2, 0.13, C, 'grunge');
  for (const y of [1.45, 2.75]) for (const s of [-1, 1]) { k.box(x, y, z + s * 0.48, 1, 0.09, 0.08, C, 'grunge'); k.box(x + s * 0.48, y, z, 0.08, 0.09, 1, C, 'grunge'); }
  const len = Math.hypot(0.9, 1.25), a = Math.atan2(1.25, 0.9);
  for (let i = 0; i < 3; i++) for (const s of [-1, 1]) { const y = 0.8 + i * 1.3 - 0.03; k.box(x, y, z + s * 0.48, len, 0.06, 0.05, dim(C, 0.8), 'grunge', { rz: (i % 2 ? 1 : -1) * a }); if (s < 0) k.box(x - 0.48, y, z, 0.05, 0.06, len, dim(C, 0.8), 'grunge', { rx: (i % 2 ? 1 : -1) * a }); }
  // platform with a rail, lamp house, cap
  k.box(x, H, z, 1.5, 0.08, 1.5, IRON, 'grunge'); for (const s of [-1, 1]) { k.box(x + s * 0.72, H + 0.5, z, 0.04, 0.04, 1.48, STEEL); k.box(x, H + 0.5, z + s * 0.72, 1.48, 0.04, 0.04, STEEL); for (const t of [-1, 1]) k.box(x + s * 0.72, H + 0.08, z + t * 0.72, 0.05, 0.46, 0.05, STEEL); }
  k.box(x, H + 0.08, z, 0.62, 0.14, 0.62, WHITE, 'grunge'); k.box(x, H + 0.22, z, 0.44, 0.5, 0.44, 0x2b353c); for (const p of [-1, 1]) for (const q of [-1, 1]) k.box(x + p * 0.26, H + 0.22, z + q * 0.26, 0.06, 0.52, 0.06, WHITE, 'grunge');
  k.rings(x, H + 0.74, z, [[0, 0.78, 0.78], [0.06, 0.78, 0.78], [0.3, 0.12, 0.12]], C, 'grunge', 0.35);
  // ladder on the east side, switch box facing whoever comes from the quay
  for (const s of [-0.18, 0.18]) k.box(x + 0.62, 0.2, z + s, 0.05, H + 0.4, 0.05, STEEL); for (let y = 0.45; y < H; y += 0.32) k.box(x + 0.62, y, z, 0.04, 0.04, 0.36, STEEL);
  k.box(x, 0.98, z + 0.6, 0.52, 0.7, 0.2, 0x4f5b58, 'grunge'); k.box(x, 1.02, z + 0.705, 0.44, 0.62, 0.014, 0x66736e, 'grunge'); k.box(x, 1.2, z + 0.73, 0.12, 0.2, 0.05, SOOT); k.box(x, 1.3, z + 0.78, 0.05, 0.17, 0.05, 0xa32d22, 'flat', { rx: 0.5 }); k.box(x, 1.52, z + 0.715, 0.3, 0.07, 0.006, YELLOW); k.box(x, 0.2, z + 0.62, 0.06, 0.8, 0.06, IRON);
  // What the switch turns on: the lamp itself, a pilot light on the box, and the glow on the platform and the boards.
  L.beacon = inGroup(L, x, z, (_, g) => {
    glow(g, lamp(0xfff0c8, 0xffe6b0, 2.6, false), [[0, H + 0.21, 0, 0.47, 0.52, 0.47], [0, 1.6, 0.72, 0.07, 0.07, 0.03]]);
    glow(g, lamp(0xc89a58, 0xd89a48, 0.8), [[0, H + 0.085, 0, 1.36, 0.01, 1.36], [0, H + 0.735, 0, 0.74, 0.01, 0.74]]);
  });
  L.beacon.visible = false;
}

/** Small passenger ferry, bow to the jetty. At rest it lies docked: the lead slides it in along z. */
export function buildFerry(L: Level) {
  const { jetty } = HARBOUR_AT, cx = (jetty.x0 + jetty.x1) / 2;
  L.ferry = inGroup(L, cx, jetty.z0, (k, g) => {
    // local: x across, z runs back from the bow at -1.9 to the stern at -20
    const hull = (y0: number, y1: number, w0: number, w1: number, c: number) => {
      const out = (w: number, bow: number): [number, number][] => [[-w * 0.62, bow], [w * 0.62, bow], [w, bow - 3], [w, -19], [w * 0.8, -20], [-w * 0.8, -20], [-w, -19], [-w, bow - 3]], a = out(w0, -2.3), b = out(w1, -1.9), p: number[] = [], uv: number[] = [];
      for (let i = 0; i < 8; i++) { const j = (i + 1) % 8, q = [[a[i], y0], [b[i], y1], [b[j], y1], [a[i], y0], [b[j], y1], [a[j], y0]] as [[number, number], number][]; for (const [[x, z], y] of q) { p.push(x, y, z); uv.push((x + z) / 2, y / 2); } }
      const h = new THREE.BufferGeometry(); h.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); h.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); h.computeVertexNormals(); k.add(h, 0, 0, 0, c, 'grunge');
    };
    hull(-1.2, -0.35, 2.9, 3.2, 0x5a2a22); hull(-0.35, 0.02, 3.2, 3.3, HULL); hull(0.02, 0.95, 3.3, 3.42, HULL); hull(0.95, 1.05, 3.46, 3.46, WHITE);
    // deck, with bulwarks seen from inside
    k.box(0, -0.08, -12.4, 6.3, 0.08, 15, 0x5d5342, 'planks'); k.box(0, -0.08, -3.4, 4, 0.08, 3.2, 0x5d5342, 'planks');
    for (const s of [-1, 1]) { k.box(s * 3.24, 0, -12.2, 0.1, 1.02, 14.6, dim(WHITE, 0.7), 'grunge'); k.box(s * 2.62, 0, -3.45, 0.1, 1.02, 3.3, dim(WHITE, 0.7), 'grunge', { ry: -s * 0.4 }); tyre(k, s * 3.45, 0.2, -8, 'x'); tyre(k, s * 3.45, 0.2, -13, 'x'); }
    // ramp down on the boards, its chains, and the two bow posts
    k.box(0, -0.03, -0.95, 2.9, 0.08, 2.5, STEEL, 'grunge', { rx: 0.02 }); for (let i = 0; i < 6; i++) k.box(0, 0.045, 0.1 - i * 0.42, 2.7, 0.025, 0.06, IRON);
    for (const s of [-1, 1]) { k.box(s * 1.75, 0, -2.2, 0.2, 1.9, 0.2, YELLOW, 'grunge'); k.box(s * 1.58, 0.88, -1.15, 0.05, 0.05, 2.75, IRON, 'flat', { rx: -0.72 }); }
    // cabin, wheelhouse, funnel, mast
    k.box(0, 0, -12.2, 5, 2.5, 9, WHITE, 'grunge'); k.box(0, 0, -12.2, 5.04, 0.5, 9.04, HULL, 'grunge'); k.box(0, 2.5, -11.9, 5.8, 0.14, 10.4, dim(WHITE, 0.75), 'grunge');
    k.box(0, 0.02, -7.68, 1.1, 2.05, 0.06, 0x3a4a50, 'grunge');
    k.box(0, 2.64, -9.6, 3, 2, 2.8, WHITE, 'grunge'); k.box(0, 4.64, -9.5, 3.5, 0.12, 3.4, HULL, 'grunge');
    k.rings(0, 2.64, -13.6, [[0, 1.1, 1.5], [2.3, 0.95, 1.3]], 0x8a3a2a, 'grunge', 0.5); k.rings(0, 4.3, -13.6, [[0, 1.02, 1.36], [0.34, 1.02, 1.36], [0.64, 0.95, 1.3]], SOOT, 'grunge', 0.5);
    k.box(0, 4.76, -10.4, 0.1, 2.2, 0.1, STEEL); k.box(0, 6.2, -10.4, 1.3, 0.06, 0.06, STEEL);
    for (const s of [-1, 1]) { for (let i = 0; i < 6; i++) k.box(s * 2.8, 2.64, -7.4 - i * 1.8, 0.05, 0.85, 0.05, STEEL); k.box(s * 2.8, 3.46, -11.9, 0.05, 0.05, 9.2, STEEL); k.add(new THREE.TorusGeometry(0.3, 0.08, 6, 12), s * 1.6, 1.5, -7.66, 0xa8562a, 'grunge'); k.box(s * 1.3, 0, -5.2, 0.5, 0.45, 1.6, 0x6b5436, 'planks'); }
    const panes: number[][] = [[-1.65, 1.2, -7.69, 0.9, 0.9, 0.02], [1.65, 1.2, -7.69, 0.9, 0.9, 0.02], [0, 3.55, -8.19, 2.6, 0.75, 0.02]].map(([x, y, z, w, h, d]) => Math.abs(x) > 1 ? [x, 1.05 + 0.85, z, w, 0.42, d] : [x, y, z, w, h, d]);
    for (const s of [-1, 1]) { for (let i = 0; i < 5; i++) panes.push([s * 2.51, 1.15, -8.9 - i * 1.65, 0.02, 0.85, 1.15]); panes.push([s * 1.51, 3.55, -9.5, 0.02, 0.75, 2]); }
    glow(g, lamp(0xe0b870, 0xf0bc68, 1.1), panes);
    glow(g, lamp(0xfff2d0, 0xffe8b8, 2.2, false), [[0, 6.95, -10.4, 0.2, 0.22, 0.2], [-1.75, 1.9, -2.2, 0.16, 0.18, 0.16], [1.75, 1.9, -2.2, 0.16, 0.18, 0.16]]);
    glow(g, lamp(0xa82a1c, 0xe03020, 1.6, false), [[-1.8, 4.3, -8.5, 0.16, 0.2, 0.3]]); glow(g, lamp(0x2a8a4c, 0x30c868, 1.4, false), [[1.8, 4.3, -8.5, 0.16, 0.2, 0.3]]);
    digits(k, '+x', 3.5, 0.5, -16, 0.42, '27', WHITE); digits(k, '-x', -3.5, 0.5, -16, 0.42, '27', WHITE);
  });
}
