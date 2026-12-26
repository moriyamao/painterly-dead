import * as THREE from 'three';
import { mat } from '../materials';
import type { Level } from '../level';
import { DEPOT } from '../floors';
import { damp, stain } from '../interiors/common';
import { coach } from '../interiors/bus';
import { P } from '../interiors/kit';
import { INK, floorQuad, floorText } from '../condo/floor4-parts';
import { light } from './build';
import { coil, patch, puddle, sheetGeo } from './harbour-parts';
import { DEPOT_AT } from './spots';
import { HAZARD, ORANGE, PAPER, RUBBER, RUST, SKIRT, STEEL, STEEL_DARK, Wall, clock, dress, frames, moving, run, sign, tray, type Gap } from './depot-parts';

const BRICK = 0x6a5a4e, SHEET = 0x5a676b, PALE = 0xa5a08a, CONCRETE = 0x77766c, DUST = 0x8a8678, BLUE = 0x38546a, OIL = 0x25272a, YELLOW = 0xb08a2c;
/** Openings in the wall between the yard and the fuel store, and in the one between the yard and the service run. */
const FUEL: Gap[] = [[5, 3], [21.6, 3]], PANES: Gap[] = [[11, 5], [30, 4]], SIDE: Gap[] = [[-33, 2.4], [-2, 3]];
/** The parked coaches: middle, colour, and whether it still has its front wheel. The middle one of the near row is where something walks. */
const COACHES: [number, number, number, boolean][] = [[4, -21, 0x6a5236, false], [15, -21, 0x2f4a5a, true], [28, -21, 0x5b3a34, false], [4, -9, 0x2f5146, false], [15, -9, 0x2f5146, false], [28, -9, 0x4d5638, true]];

/** North of the hall: the bus yard under the open sky, the fuel store across its far end, and a roofed service run down its east side. */
export function buildYard(L: Level) {
  L.box(-7.6, 37, -0.2, 0, -28, 3.9, mat(0x4b4e50, 'grunge'), false); L.box(-7.6, 37, -0.2, 0, -39.6, -28, mat(0x4f4f4b, 'grunge'), false); L.box(37, 43.6, -0.2, 0, -39.6, 4.1, mat(0x50534f, 'grunge'), false);
  const roof = mat(0x4a4e4d, 'grunge'); L.box(-7.6, 37, 3, 3.2, -39.6, -27.9, roof, false); L.box(37, 43.6, 3, 3.2, -39.6, 4.1, roof, false); L.box(36.9, 37, 3, 3.2, -27.9, 3.9, roof, false);
  run(L, 'x', -28, -7.5, 37, FUEL, PANES, BRICK); run(L, 'z', 37, -39.5, 4, SIDE, [], BRICK); run(L, 'x', -39.5, -7.5, 43.5, [], [], BRICK);
  run(L, 'z', 43.5, -39.5, 4, [], [], BRICK); run(L, 'z', -7.5, -39.5, -28, [], [], BRICK);
  frames(L, 'x', -28, PANES, STEEL);
  sky(L); outside(L); ground(L); coaches(L); fences(L); hallSide(L); fuelSide(L); washer(L); fuelStore(L); serviceRun(L);
}

/** The harbour's sky again, round the eye. It is drawn with the yard only, so nothing indoors pays for it. */
function sky(L: Level) {
  const dome = new THREE.Mesh(new THREE.SphereGeometry(280, 24, 12), L.sky), at = L.storeys[DEPOT].position; dome.frustumCulled = false; dome.renderOrder = 1;
  dome.onBeforeRender = (_r, _s, camera) => { dome.position.set(camera.position.x - at.x, camera.position.y, camera.position.z); dome.scale.setScalar((camera as THREE.PerspectiveCamera).far * 0.98 / 280); dome.updateMatrixWorld(); };
  L.group.add(dome);
}
/** Dark blocks over the fence, two windows still lit, and the lamp of a mast a long way off. */
function outside(L: Level) {
  const k = L.kit, block = mat(0x3a424c, 'facade'), blocks: [number, number, number, number, number][] = [[-19, -30, 10, 16, 11], [-18, -11, 8, 12, 7.5], [-20, 4, 10, 10, 13], [-2, -50, 14, 9, 12], [14, -52, 12, 10, 8.5], [29, -50, 13, 9, 15], [46, -48, 12, 8, 10], [52, -22, 9, 18, 8], [52, 0, 9, 12, 12]];
  for (const [x, z, w, d, h] of blocks) { L.box(x - w / 2, x + w / 2, 0, h, z - d / 2, z + d / 2, block, false); k.box(x, h, z, w + 0.4, 0.4, d + 0.4, 0x1e2126); k.box(x + w * 0.2, h + 0.4, z, 1.8, 1.6, 1.8, 0x2a2e33); }
  for (const [x, y, z, w, d] of [[-14.98, 9.2, 5.6, 0.04, 1], [31, 9.6, -45.48, 1, 0.04], [0.6, 7.4, -45.48, 1, 0.04]]) k.box(x, y, z, w, 1.2, d, light(0xffb468, 0.8), 'glow');
}

function ground(L: Level) {
  const k = L.kit;
  for (let x = -3; x < 37; x += 5) patch(k, x - 0.025, x + 0.025, -27.9, 3.9, 0x2f3234); for (const z of [-24.6, -15, -5.4]) patch(k, -7.4, 36.9, z - 0.025, z + 0.025, 0x2f3234);
  // Six bays, each with its mat and its number, and the bare lane down the middle with a line to follow to the fuel.
  COACHES.forEach(([x, z], i) => {
    const wide = 3.6, half = 2.05; patch(k, x - 3.6, x + 3.6, z - 1.6, z + 1.6, 0x2a2d2f, 0.006, 'fabric'); for (let r = -5; r <= 5; r++) patch(k, x - 3.5, x + 3.5, z + r * 0.28 - 0.02, z + r * 0.28 + 0.02, 0x1f2123, 0.0085, 'flat');
    for (const s of [-1, 1]) patch(k, x - wide, x + wide, z + s * half - 0.05, z + s * half + 0.05, PALE, 0.008); patch(k, x - wide - 0.1, x - wide, z - half, z + half, PALE, 0.008); floorText(L, x + 4.35, z, 1, String(i + 1), PALE, 0, 0.01);
    for (const s of [-1, 1]) { k.box(x - 3.35, 0, z + s * 0.7, 0.2, 0.14, 0.9, CONCRETE, 'grunge'); }
  });
  for (let z = -26.6, i = 0; z < 2; i++) { const n = [1.6, 1.1, 1.9, 1.4][i % 4]; patch(k, 21.54, 21.66, z, Math.min(2.6, z + n), YELLOW, 0.008); z += n + [0.5, 0.25, 0.7][i % 3]; }
  for (const z of [-3.6, -16]) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-0.4, 0, 0, 0.4, 0, 0, 0, 0, -0.9], 3)); k.add(g, 21.6, 0.011, z, YELLOW, 'grunge'); }
  for (const [x, z, a, b, n] of [[10, -14.6, 3, 1.6, 1], [24, -12.4, 2.4, 1.6, 2], [-2.6, -15.4, 2.6, 2.2, 4], [33, -4, 2.6, 1.8, 5], [17.6, -25.2, 3.4, 1.6, 7], [9.4, -3, 2.8, 1.4, 8]]) stain(k, null, x, 0.0105, z, a, b, OIL, n, 'flat');
  for (const [x, z, a, b] of [[20, -13, 1.5, 0.8], [9.5, -5.6, 1.8, 0.7], [23.4, -24.6, 1.6, 0.9], [-4.4, -23.6, 1.5, 1], [33.6, -11, 1.4, 1], [12, -17.2, 1.4, 0.55], [24.2, -1.2, 1.2, 0.6]]) puddle(k, x, z, a, b, 0x2a3844, 0.0125);
  for (const x of [8.6, 21.6, 34]) { patch(k, x - 0.42, x + 0.42, -15.32, -14.68, STEEL_DARK, 0.014, 'flat'); for (let i = 0; i < 5; i++) patch(k, x - 0.34 + i * 0.17 - 0.04, x - 0.34 + i * 0.17 + 0.04, -15.26, -14.74, 0x0e1012, 0.016, 'flat'); }
}

function coaches(L: Level) {
  const k = L.kit;
  COACHES.forEach(([x, z, c, dead], i) => {
    coach(L, x, z, c, dead); const s = new Wall(L, '+z', x, z + 1.1), b = new Wall(L, '-z', x, z - 1.1);
    s.text(-2.2, 0.85, 0.012, 0.34, String(11 + i * 11).split('').map((d) => +d > 6 || +d < 1 ? '4' : d).join(''), 0xb9ae8c);
    // Streaks under the windows, and what people wrote or tied on them.
    for (const u of [-1.6, -0.4, 0.7]) { s.quad(u, 0.98 - (i % 3) * 0.03, 0.006, 0.07, 0.24, 0x24302c); b.quad(u + 0.3, 0.94, 0.006, 0.06, 0.3, 0x24302c); }
    if (dead) { k.box(x + 1.35, 0, z + 0.95, 0.3, 0.3, 0.3, 0x6b5436, 'planks'); k.add(new THREE.CylinderGeometry(0.4, 0.4, 0.24, 14), x + 0.3, 0.12, z + 1.75, RUBBER, 'grunge'); L.solid(x - 0.1, x + 0.7, 0.26, z + 1.35, z + 2.15); }
  });
  // A back window broken outwards, and a coat left on a wing mirror.
  { const b = new Wall(L, '-x', 0.9, -9); b.quad(0, 1.62, 0.02, 1.3, 0.66, 0x07090b); for (const [u, y, t] of [[-0.5, 1.4, 0.6], [0.4, 1.38, -0.5], [0.52, 1.8, 0.9]]) b.quad(u, y, 0.024, 0.2, 0.16, 0x5f7478, 'flat', t); for (let i = 0; i < 9; i++) patch(k, 0.1 + (i * 7 % 5) * 0.12, 0.17 + (i * 7 % 5) * 0.12, -9.7 + i * 0.16, -9.62 + i * 0.16, 0x7f9498, 0.017, 'flat'); }
  for (const [x, z] of [[18.1, -21], [31.1, -9], [7.1, -9]]) for (const s of [-1, 1]) { k.box(x - 0.1, 1.7, z + s * 1.2, 0.05, 0.05, 0.3, SKIRT); k.box(x - 0.08, 1.45, z + s * 1.34, 0.08, 0.34, 0.18, SKIRT); }
  k.rings(7, 0.95, -7.62, [[0, 0.36, 0.14], [0.4, 0.3, 0.16], [0.66, 0.1, 0.08]], 0x7a4434, 'fabric', 0.35);
  // The loose sheet on the roof of the near bus in the middle: see Chores.step.
  const g = new THREE.Group(); g.position.set(15.6, 2.53, -9); L.group.add(g);
  moving(L, g, () => { L.kit.box(0, 0, 0, 2.3, 0.035, 1.7, 0x8c856c, 'grunge'); for (const x of [-1.1, -0.36, 0.36, 1.1]) L.kit.box(x, 0.035, 0, 0.06, 0.03, 1.7, 0x6f6a56, 'grunge'); }); L.busRoof = g;
}

/** Corrugated sheets on posts, 2.8 m high. The walls of `run` behind them stop everybody. */
function fences(L: Level) {
  const k = L.kit, w = new Wall(L, '+x', -7.4, 0), s = new Wall(L, '-z', 0, 3.9), TONE = [SHEET, 0x515e63, 0x66706f, 0x5a5348];
  run(L, 'z', -7.5, -28, 4, [], [], 0x3b4346, 2.7);
  for (let i = 0; i < 16; i++) { const z = -26.95 + i * 1.98; if (z > 3.4) break; w.geo(sheetGeo(1.96, 2.8 - (i * 5 % 3) * 0.04, 0.33), -z, 0, 0.02, TONE[i * 7 % 4]); }
  for (let i = 0; i < 4; i++) s.geo(sheetGeo(2.3, 2.8 - (i % 2) * 0.05, 0.33), 6.25 - i * 2.3, 0, 0.02, TONE[(i + 1) % 4]);
  for (const y of [0.5, 2.4]) { w.put(12, y, 0.07, 31.8, 0.07, 0.05, STEEL_DARK); s.put(2.7, y, 0.07, 9.3, 0.07, 0.05, STEEL_DARK); }
  for (let z = -27.8; z < 3.9; z += 3.96) { w.put(-z, 0, 0, 0.1, 3.1, 0.12, STEEL_DARK, 'grunge'); w.box(-z, 3.05, -0.1, 0.05, 0.05, 0.5, STEEL_DARK, 'flat', { rx: 0.5 }); }
  for (const [y, v] of [[3.06, -0.02], [3.17, -0.18], [3.27, -0.32]]) w.rod([27.8, y, v], [-3.9, y, v], 0.02, 0x6a6f70);
  // Tyre cages: four, bolted to the fence. All but the last have been emptied.
  for (let i = 0; i < 4; i++) {
    const u = 9.5 + i * 3; for (const a of [-1.45, 1.45]) for (const v of [0.12, 1.42]) w.box(u + a, 0, v, 0.07, 2, 0.07, HAZARD, 'grunge');
    for (const y of [0.06, 1, 1.94]) { w.box(u, y, 1.42, 2.9, 0.05, 0.05, STEEL); w.box(u, y, 0.14, 2.9, 0.05, 0.05, STEEL); for (const a of [-1.45, 1.45]) w.box(u + a, y, 0.77, 0.05, 0.05, 1.3, STEEL); }
    for (let j = 1; j < 12; j++) if (i !== 1 || j < 5) w.box(u - 1.45 + j * 0.242, 0.08, 1.42, 0.018, 1.9, 0.018, 0x7b8587); for (const a of [-1.45, 1.45]) for (let j = 1; j < 5; j++) w.box(u + a, 0.08, 0.14 + j * 0.26, 0.018, 1.9, 0.018, 0x7b8587);
    for (let j = 0; j < [0, 0, 1, 7][i]; j++) w.cyl(u - 0.95 + (j % 4) * 0.62, 0.42 + Math.floor(j / 4) * 0.8, 0.74, 0.4, 0.26, 'u', j % 2 ? RUBBER : 0x292b2d, 14, 'grunge');
  }
  w.solid(12, 2, 1.5, 14);
  // Either end of them: a skip full of torn-out seats, and pallets with a tarpaulin tied over.
  w.put(23.4, 0.12, 0.25, 2.6, 1.05, 1.3, RUST, 'grunge'); w.put(23.4, 1.14, 0.2, 2.7, 0.1, 1.4, STEEL_DARK, 'grunge'); for (const [u, y, t, c] of [[22.7, 1.1, 0.3, 0x3f5f6a], [23.6, 1.16, -0.4, 0x3f5f6a], [24.2, 1.06, 0.7, ORANGE]]) w.soft(u, y, 0.85, 0.9, 0.24, 0.5, c, 0.06, { rz: t }); w.solid(2.7, 1.5, 1.6, 23.4);
  for (const y of [0, 0.16]) w.put(3.4, y, 0.2, 2, 0.12, 1.2, 0x6b5436, 'planks'); w.drape(3.4, 0.28, 0.8, 2.1, 0.95, 1.3, 0x3f5358, 0.06); w.rod([2.35, 0.9, 1.46], [4.45, 0.7, 1.46], 0.03, 0x8f7f58); w.solid(2.1, 1.25, 1.5, 3.4);
}

/** The outside of the hall, y 0 to 4.5: brick below, sheet above, its high windows, and what stands along it. */
function hallSide(L: Level) {
  const k = L.kit, s = new Wall(L, '-z', 0, 3.9), Y: Gap[] = [[DEPOT_AT.yard[0], 1.6]], glow = light(0xffd08a, 1.5);
  dress(L, { x0: 1.9, x1: 37, z0: -28, z1: 4, S: { d: Y } }, [[0, 0.3, 0.05, 0x3a3d3e], [0.3, 1.5, 0.03, BRICK], [1.5, 1.58, 0.05, STEEL_DARK]], STEEL_DARK, 'S');
  for (let x = 2.8; x < 37; x += 1.76) s.geo(sheetGeo(1.74, 1.9, 0.29, 0.04), -x, 2.42, 0.01, [SHEET, 0x546165][Math.floor(x) % 2]); s.put(-19.4, 2.34, 0, 35, 0.09, 0.07, STEEL_DARK); s.put(-19.4, 4.34, 0, 35, 0.16, 0.22, STEEL_DARK, 'grunge');
  for (const x of [7.5, 12.5, 17.5, 27.5, 32.5]) { s.put(-x, 2.95, 0.04, 3.5, 1.06, 0.03, 0x2b3b44); for (let i = 0; i < 5; i++) s.put(-x - 1.7 + i * 0.85, 2.95, 0.06, 0.06, 1.06, 0.05, STEEL_DARK); s.put(-x, 3.45, 0.06, 3.5, 0.06, 0.05, STEEL_DARK); }
  for (const x of [4.4, 24.9, 36.2]) { s.cyl(-x, 2.2, 0.13, 0.055, 4.4, 'y', RUST, 8, 'grunge'); for (const y of [0.4, 1.9, 3.4]) s.put(-x, y, 0, 0.18, 0.05, 0.2, STEEL_DARK); }
  damp(k, '-z', 9, 2.3, 3.865, 3, 1.2, 0x3f3a34, 4); damp(k, '-z', 30.6, 2.3, 3.865, 2.6, 1.4, 0x3f3a34, 6);
  // Lamp over the door, a plate beside it.
  s.put(-21.6, 2.62, 0.05, 1.2, 0.1, 0.34, STEEL_DARK); s.box(-21.6, 2.56, 0.24, 1.05, 0.06, 0.2, glow, 'glow'); sign(s, -21.6, 2.86, 0.06, 1.3, 'HALL');
  // West of the door: seats out of a coach, sand bins, cones. East of it: gas bottles in a rack, a hose box and the barrow.
  for (const x of [6.6, 8.7]) { s.put(-x, 0, 0.12, 1.8, 0.22, 0.5, SKIRT); s.soft(-x, 0.2, 0.42, 1.9, 0.22, 0.6, 0x3f5f6a, 0.05); s.soft(-x, 0.38, 0.16, 1.9, 0.6, 0.18, 0x3f5f6a, 0.05); s.quad(-x + 0.4, 0.7, 0.262, 0.4, 0.1, ORANGE); s.solid(1.9, 1, 0.76, -x); }
  for (const x of [11.4, 12.9]) { s.put(-x, 0, 0.06, 1.3, 0.7, 0.7, HAZARD, 'grunge'); s.put(-x, 0.7, 0.04, 1.36, 0.09, 0.76, 0x8a6a22, 'grunge'); s.quad(-x, 0.4, 0.765, 0.7, 0.2, RUBBER); } s.solid(2.9, 0.8, 0.82, -12.15);
  for (let i = 0; i < 6; i++) s.rings(-14.9, i * 0.09, 0.4, [[0, 0.4, 0.4], [0.04, 0.4, 0.4], [0.05, 0.26, 0.26], [0.6, 0.07, 0.07]], ORANGE, 'flat', 0.3); s.solid(0.42, 1, 0.44, -14.9, 0.18);
  s.put(-17.2, 0, 0.1, 1.9, 0.08, 0.5, STEEL_DARK); s.put(-17.2, 0.9, 0.06, 1.9, 0.06, 0.04, STEEL_DARK); for (let i = 0; i < 5; i++) { const u = -17.95 + i * 0.37; s.cyl(u, 0.73, 0.34, 0.15, 1.3, 'y', [0x7a3a2a, 0x7a3a2a, STEEL, 0x38546a, STEEL][i], 10, 'grunge'); s.rings(u, 1.37, 0.34, [[0, 0.28, 0.28], [0.12, 0.1, 0.1], [0.24, 0.08, 0.08]], STEEL_DARK, 'flat', 0.5); } s.solid(1.95, 1.6, 0.62, -17.2);
  s.put(-26.6, 0.7, 0, 0.9, 0.9, 0.24, 0x8a3426, 'grunge'); s.quad(-26.6, 1.15, 0.245, 0.7, 0.7, 0x5f2620); s.hoop(-26.6, 1.15, 0.26, 0.24, 0.05, PAPER); coil(k, 26.6, 3.3, 0.42);
  s.put(-29.6, 0, 0.06, 1.4, 1.15, 0.66, 0x3f5a44, 'grunge'); s.put(-29.6, 1.15, 0.04, 1.46, 0.09, 0.72, SKIRT); s.put(-31.3, 0, 0.06, 1.4, 1.15, 0.66, 0x4a4e52, 'grunge'); s.put(-31.3, 1.2, 0.14, 1.46, 0.09, 0.72, SKIRT); s.solid(3.2, 1.25, 0.8, -30.45);
  s.rings(-33.4, 0, 0.4, [[0, 0.7, 0.5], [0.4, 0.9, 0.62], [0.62, 0.4, 0.3]], 0x17191b, 'fabric', 0.4); s.rings(-34.2, 0, 0.36, [[0, 0.6, 0.5], [0.3, 0.76, 0.6], [0.5, 0.3, 0.24]], 0x1d2023, 'fabric', 0.4); s.solid(1.7, 0.6, 0.72, -33.8);
}

/** The yard side of the fuel store and of the service run. */
function fuelSide(L: Level) {
  const n = new Wall(L, '+z', 0, -27.9), e = new Wall(L, '-x', 36.9, 0), glow = light(0xffd08a, 1.5);
  dress(L, { x0: -7.5, x1: 37, z0: -28, z1: 4, N: { d: FUEL, w: PANES }, E: { d: SIDE.slice(1) } }, [[0, 0.3, 0.05, 0x3a3d3e], [2.86, 3.2, 0.1, STEEL_DARK]], STEEL_DARK, 'NE');
  sign(n, 21.6, 2.62, 0.02, 2.1, 'FUEL', 0.5, 1.1); for (const x of [18.9, 24.3]) { n.put(x, 2.58, 0.02, 0.5, 0.09, 0.34, STEEL_DARK); n.box(x, 2.52, 0.2, 0.42, 0.06, 0.2, glow, 'glow'); }
  n.put(5, 2.62, 0.02, 1.2, 0.1, 0.34, STEEL_DARK); n.box(5, 2.56, 0.2, 1.05, 0.06, 0.2, light(0xff8a4a, 0.7), 'glow'); e.put(-2, 2.62, 0.02, 1.2, 0.1, 0.34, STEEL_DARK); e.box(-2, 2.56, 0.2, 1.05, 0.06, 0.2, glow, 'glow');
  for (const x of [20, 23.2]) for (let i = 0; i < 5; i++) n.put(x, 0.02 + i * 0.44, 0, 0.18, 0.22, 0.03, i % 2 ? RUBBER : HAZARD);
  // Along that wall: empty drums on their sides, a fire point, a bicycle rack nobody came back to.
  for (const [u, y] of [[-6.6, 0.3], [-5.98, 0.3], [-5.36, 0.3], [-6.29, 0.83], [-5.67, 0.83]]) { n.cyl(u, y, 0.52, 0.29, 0.86, 'v', [RUST, 0x3f5f6a, 0x6a6a4a][Math.round(-u * 10) % 3], 12, 'grunge'); n.cyl(u, y, 0.955, 0.2, 0.02, 'v', SKIRT, 10); } n.solid(2, 1.15, 0.98, -5.98);
  n.put(15.9, 0.5, 0, 1.5, 1.3, 0.05, 0x8a2f22, 'grunge'); for (const u of [15.45, 15.9, 16.35]) n.rings(u, 1.05, 0.16, [[0, 0.16, 0.16], [0.26, 0.26, 0.26]], 0x8a2f22, 'flat', 0.5); n.pic(15.9, 2.12, 1.1, 0.4, 0x8a2f22, PAPER, [[0.1, 0.9, 0.36, 0.62, 0x8a2f22]]); n.put(15.9, 0, 0.04, 1.3, 0.46, 0.46, 0x8a2f22, 'grunge'); n.solid(1.4, 0.5, 0.52, 15.9);
  n.put(-1.6, 0, 0.1, 2.6, 0.06, 0.5, STEEL_DARK); for (let i = 0; i < 6; i++) n.hoop(-2.7 + i * 0.44, 0.3, 0.36, 0.26, 0.02, STEEL, 10); n.solid(2.7, 0.6, 0.6, -1.6);
  n.put(34.6, 0, 0.05, 2, 0.9, 0.7, 0x4b5250, 'grunge'); n.put(34.6, 0.9, 0.03, 2.06, 0.06, 0.76, SKIRT); n.solid(2.06, 0.98, 0.82, 34.6);
  // By the way into the service run: a row of dead bollard chargers, the old clocking board, a bench.
  e.bench(-7.6, 2.4, P.oak); e.pic(-7.6, 1.9, 1.8, 0.84, SKIRT, 0x6d5638, [[0.05, 0.3, 0.2, 0.84, PAPER], [0.36, 0.62, 0.3, 0.9, 0xb0a070], [0.68, 0.95, 0.16, 0.8, PAPER]]); e.put(2, 0, 0.04, 1.6, 1.4, 0.5, STEEL, 'grunge'); e.quad(2, 0.9, 0.545, 1, 0.5, 0x2b3134); e.solid(1.6, 1.4, 0.56, 2);
  e.lockers(-11.2, 2.4, 1.3, 0.5, 4, 1, 0x3b4a50, 0x4c5d64);
}

/** Drive-through brushes against the east wall, taller than the buses. */
function washer(L: Level) {
  const e = new Wall(L, '-x', 36.9, -17.5), k = L.kit;
  floorQuad(L, 35.2, -17.5, 3.4, 8, 0x3f484a, 'tiles', 0.009); e.put(0, 0, 0, 7, 0.1, 1.8, STEEL_DARK, 'grunge');
  for (const u of [-3.4, 0, 3.4]) { e.put(u, 0.1, 0.1, 0.2, 2.5, 0.24, HAZARD, 'grunge'); e.put(u, 0.1, 1.5, 0.2, 2.5, 0.2, HAZARD, 'grunge'); e.put(u, 2.5, 0.1, 0.24, 0.24, 1.7, STEEL, 'grunge'); } e.put(0, 2.56, 1.42, 7, 0.24, 0.3, STEEL, 'grunge'); e.put(0, 2.8, 1.5, 6.4, 0.06, 0.06, 0x6f8a8a);
  for (const u of [-2.5, -0.85, 0.85, 2.5]) for (let i = 0; i < 8; i++) e.rings(u, 0.14 + i * 0.29, 0.86, [[0, 0.98, 0.98], [0.13, 1.18, 1.18], [0.27, 0.96, 0.96]], i % 4 === 3 ? 0x8f5a34 : i % 2 ? 0x2f5568 : 0x3b6577, 'boucle', 0.5);
  e.solid(7, 2.8, 1.9); puddle(k, 34, -16.2, 1, 1.4, 0x2a3844, 0.0125);
}

/** Fuel store. x -7.4..36.9, z -39.4..-28.1. Dusty brick with an oil line; the one clean, orange thing in it is the mat under the can. */
function fuelStore(L: Level) {
  const k = L.kit, n = new Wall(L, '+z', 0, -39.4), s = new Wall(L, '-z', 0, -28.1), w = new Wall(L, '+x', -7.4, 0), e = new Wall(L, '-x', 36.9, 0);
  dress(L, { x0: -7.5, x1: 37, z0: -39.5, z1: -28, S: { d: FUEL, w: PANES }, E: { d: SIDE.slice(0, 1) } }, [[0, 0.16, 0.04, SKIRT], [0.16, 1.1, 0.022, 0x4a4238], [1.1, 1.2, 0.03, ORANGE, 'flat'], [1.2, 3, 0.012, 0x7b7566], [2.88, 3, 0.06, STEEL_DARK]], STEEL_DARK);
  for (let x = -3.4; x < 37; x += 5) { k.box(x, 2.8, -33.75, 0.16, 0.2, 11.2, STEEL_DARK, 'grunge'); floorQuad(L, x, -33.75, 0.04, 11.2, 0x3b3b38, 'flat', 0.004); } for (const z of [-36.4, -31.1]) k.box(14.7, 2.9, z, 44, 0.08, 0.08, STEEL, 'grunge');
  n.cyl(14.7, 2.6, 0.18, 0.06, 44, 'u', RUST, 8, 'grunge'); n.cyl(14.7, 2.42, 0.14, 0.04, 44, 'u', HAZARD, 8); for (let x = -5; x < 37; x += 4) n.put(x, 2.34, 0, 0.07, 0.36, 0.24, STEEL_DARK);
  for (const [x, z, a, b, i] of [[-3.4, -34, 3, 3.4, 1], [15, -33, 3.6, 2.4, 3], [31.4, -35, 3.4, 2.2, 5], [6.4, -31.4, 2.6, 1.6, 6]]) stain(k, null, x, 0.0065, z, a, b, 0x2e2d2a, i, 'flat');
  // The gutter in front of the doors, and orange pads under every tap.
  patch(k, -7.3, 36.8, -30.05, -29.75, STEEL_DARK, 0.008, 'flat'); for (let x = -7.1; x < 36.8; x += 0.5) patch(k, x, x + 0.34, -29.99, -29.81, 0x0f1113, 0.01, 'flat');
  for (const [x, z, a, b] of [[-4.4, -34.2, 1.2, 9], [31.5, -37.5, 6, 1]]) floorQuad(L, x, z, a, b, 0x7a4a2c, 'fabric', 0.009);

  // The can bench on its mat, square under the one lamp that works.
  floorQuad(L, 21.6, -35.5, 5.2, 2, 0x5f3218, 'fabric', 0.009); floorQuad(L, 21.6, -35.5, 5, 1.8, 0xb8602a, 'fabric', 0.0115); for (let i = -4; i <= 4; i++) floorQuad(L, 21.6 + i * 0.55, -35.5, 0.05, 1.8, 0x9c4e20, 'flat', 0.013);
  k.box(21.6, 0.62, -35.5, 3.2, 0.1, 1, 0x6b5436, 'planks'); for (const x of [-1.45, 1.45]) for (const z of [-0.36, 0.36]) k.box(21.6 + x, 0, -35.5 + z, 0.1, 0.62, 0.1, STEEL_DARK); k.box(21.6, 0.2, -35.5, 2.9, 0.06, 0.8, STEEL_DARK); L.solid(20, 23.2, 0.72, -36, -35);
  for (const [x, c] of [[20.5, 0x7a3426], [20.95, 0x55584a], [22.6, 0x7a3426]]) { k.box(x, 0.26, -35.6, 0.34, 0.32, 0.2, c, 'grunge'); } k.rings(22.8, 0.72, -35.7, [[0, 0.1, 0.1], [0.12, 0.12, 0.12], [0.26, 0.34, 0.34]], STEEL, 'flat', 0.5); k.soft(20.5, 0.72, -35.55, 0.42, 0.07, 0.3, 0x8a7a68, 'fabric', 0.02);
  tray(L, 21.6, -36, 'x', null, 3, 0.02); k.box(21.6, 2.8, -36, 1.7, 0.05, 0.22, light(0xffdca0, 1.7), 'glow');
  { const wall = new Wall(L, '+z', 21.6, -39.4); wall.quad(0, 1.65, 0.026, 6, 0.9, 0x948c74, 'grunge'); wall.pic(0, 1.72, 1.7, 1.1, ORANGE, PAPER, [[0.36, 0.64, 0.16, 0.66, 0x8a3426], [0.5, 0.62, 0.66, 0.78, 0x8a3426], [0.1, 0.9, 0.84, 0.92, INK]], 0.03); for (const u of [-2.4, 2.4]) { wall.put(u, 0, 0.04, 1.9, 0.94, 0.6, STEEL, 'grunge'); wall.put(u, 0.94, 0.02, 1.96, 0.05, 0.66, SKIRT); for (let i = 0; i < 3; i++) wall.rings(u - 0.6 + i * 0.6, 0.99, 0.36, [[0, 0.3, 0.3], [0.34, 0.3, 0.3], [0.42, 0.12, 0.12]], [0x55584a, 0x7a3426, 0x38546a][i], 'grunge', 0.4); wall.solid(1.96, 1, 0.7, u); } }

  // The big tank on its two saddles, square across the room between the ways out, with a bollard at each corner; pallets of tins at the other end.
  { const t = new Wall(L, '+z', 11.6, -33.4); for (const u of [-2.4, 2.4]) { t.box(u, 0, 0, 0.5, 0.62, 1.7, CONCRETE, 'grunge'); t.cyl(u, 1.42, 0, 0.965, 0.16, 'u', STEEL_DARK, 18); } t.cyl(0, 1.42, 0, 0.94, 7, 'u', 0x6d5a3a, 18, 'grunge'); for (const u of [-3.52, 3.52]) t.cyl(u, 1.42, 0, 0.7, 0.06, 'u', 0x5a4a30, 16, 'grunge');
    t.cyl(-1.2, 2.42, 0, 0.26, 0.2, 'y', STEEL, 12); t.cyl(1.4, 2.6, 0, 0.05, 0.6, 'y', RUST, 8); t.quad(0, 1.42, 0.945, 2.6, 0.34, HAZARD); t.lines(0, 1.42, 0.95, 2, 0.24, 2, INK); t.cyl(3.7, 0.62, 0.3, 0.05, 0.5, 'u', RUST, 8); t.wheel(3.86, 0.62, 0.36, 0.14, 0.022, 0x9a2f22); L.solid(8, 15.35, 2.4, -34.36, -32.44);
    for (const u of [-4.1, 4.3]) for (const v of [-1.1, 1.1]) { t.cyl(u, 0.5, v, 0.1, 1, 'y', HAZARD, 10, 'grunge'); t.cyl(u, 0.75, v, 0.105, 0.14, 'y', RUBBER, 10); const [x, z] = t.at(u, v); L.solid(x - 0.1, x + 0.1, 1, z - 0.1, z + 0.1); } floorQuad(L, 11.7, -33.4, 8.6, 2.6, 0x5a4a28, 'grunge', 0.0078); floorQuad(L, 11.7, -33.4, 8.3, 2.3, 0x3f3f3c, 'grunge', 0.0092); }
  for (const x of [28.6, 32.4]) { const t = new Wall(L, '+z', x, -33.2); for (const v of [-0.5, 0, 0.5]) t.box(0, 0, v, 2.4, 0.12, 0.14, 0x6b5436, 'planks'); t.box(0, 0.12, 0, 2.4, 0.05, 1.3, 0x6b5436, 'planks'); for (let y = 0; y < (x < 30 ? 2 : 3); y++) for (let i = 0; i < 5; i++) for (const v of [-0.32, 0.32]) if (y < 2 || i % 2) t.box(-0.96 + i * 0.48, 0.17 + y * 0.4, v, 0.42, 0.38, 0.54, [0x7a4434, 0x59646a, 0x8a7a50][(i + y + (v > 0 ? 1 : 0)) % 3], 'grunge'); t.box(0.3, 0.9, 0, 0.05, 0.1, 1.32, ORANGE); L.solid(x - 1.2, x + 1.2, 1.2, -33.85, -32.55); }

  // Barrels, two deep along the west wall. Shelf of spill pads with the drivers' note on it and one clean square in the dust.
  for (let i = 0; i < 17; i++) for (const v of [0.42, 1.24]) { const u = 29.45 + i * 0.6; if (v > 1 && (i === 6 || i === 13)) continue; w.drum(u, v, [0x3f5f6a, 0x3f5f6a, RUST, 0x6a6a4a, 0x3f5f6a][(i * 3 + (v > 1 ? 2 : 0)) % 5], 0.1, 0.96); } w.put(34.2, 0, 0.04, 10.4, 0.1, 1.84, STEEL_DARK, 'grunge'); w.solid(10.4, 1.1, 1.9, 34.2);
  for (let i = 0; i < 6; i++) for (const v of [0.06, 1.02]) n.put(2.05 + i * 1.98, 0, v, 0.08, 1.62, 0.07, STEEL_DARK); n.put(7, 0, 0.02, 9.9, 1.6, 0.02, 0x3a3631);
  for (const y of [0.14, 0.64, 1.14, 1.6]) { n.put(7, y, 0.04, 9.96, 0.04, 1.05, y > 1.5 ? DUST : STEEL, 'grunge'); if (y < 1.5) for (let i = 0; i < 9; i++) { const u = 2.7 + i * 1.07, m = (i * 5 + Math.round(y * 10)) % 6; if (m === 4) continue; for (let j = 0; j < 2 + m % 2; j++) n.soft(u, y + 0.04 + j * 0.12, 0.55, 0.86, 0.11, 0.8, [0x9a5a34, 0x8a8678, 0xa8622f][(m + j) % 3], 0.03); } }
  floorQuad(L, 9.2, -38.85, 0.62, 0.62, 0x565a58, 'flat', 1.646); for (const [x, c] of [[3.2, 0x55584a], [4.1, 0x7a3426], [10.9, 0x7a3426]]) { n.put(x, 1.64, 0.4, 0.42, 0.42, 0.24, c, 'grunge'); n.put(x, 2.06, 0.46, 0.24, 0.05, 0.06, c); } n.solid(10, 1.66, 1.1, 7);
  // Locked tins behind mesh, hand pump, hoses.
  n.put(31.5, 0, 0, 7, 0.1, 1.2, SKIRT); for (let i = 0; i <= 7; i++) n.put(28.04 + i * 0.99, 0.1, 1.12, 0.06, 1.6, 0.06, STEEL_DARK); for (const y of [0.1, 0.62, 1.14, 1.64]) { n.put(31.5, y, 0.02, 6.96, 0.05, 1.16, STEEL_DARK, 'grunge'); if (y < 1.6) for (let i = 0; i < 17; i++) if ((i * 7 + Math.round(y * 9)) % 5) n.rings(28.4 + i * 0.39, y + 0.05, 0.72, [[0, 0.3, 0.3], [0.32, 0.3, 0.3]], [0x7a4434, 0x59646a, 0x8a7a50, 0x38546a][(i + Math.round(y * 4)) % 4], 'grunge', 0.5); }
  for (let i = 0; i < 46; i++) n.box(28.1 + i * 0.151, 0.1, 1.16, 0.012, 1.58, 0.012, 0x7b8587); for (let y = 0.3; y < 1.6; y += 0.26) n.box(31.5, y, 1.165, 6.9, 0.012, 0.012, 0x7b8587); n.put(31.5, 0.86, 1.17, 0.2, 0.24, 0.06, 0x8a6a2c); n.solid(7, 1.7, 1.2, 31.5); n.pic(31.5, 2.08, 1.6, 0.36, SKIRT, 0x9a2f22, [[0.1, 0.9, 0.3, 0.7, PAPER]]);
  n.shelves(15.4, 4, 0.6, 3, [0x7a4434, 0x4a5a62, 0x8a7a50], STEEL_DARK); n.extinguisher(18); n.extinguisher(25.6);
  // Yard wall: overalls on hooks between the ways out, a workbench under each window.
  for (const [x, a] of [[11, 4.6], [30, 3.6]]) { s.put(-x, 0.8, 0, a, 0.08, 0.7, 0x6b5436, 'planks'); for (const u of [-a / 2 + 0.1, 0, a / 2 - 0.1]) s.put(-x + u, 0, 0.06, 0.09, 0.8, 0.58, STEEL_DARK); s.put(-x, 0.24, 0.06, a - 0.1, 0.05, 0.56, STEEL_DARK); for (let i = 0; i < 4; i++) s.put(-x - a / 2 + 0.5 + i * a / 4, 0.29, 0.12, 0.5, 0.26 + (i % 2) * 0.1, 0.4, [0x4a5a62, RUST, 0x8a7a50, STEEL][i], 'grunge'); s.put(-x + a / 2 - 0.6, 0.88, 0.2, 0.36, 0.22, 0.24, 0x38546a, 'grunge'); s.put(-x - 0.4, 0.88, 0.26, 0.5, 0.05, 0.12, STEEL); s.solid(a, 0.9, 0.74, -x); }
  s.put(-16.6, 1.8, 0, 3.4, 0.12, 0.05, P.walnut, 'planks'); for (let i = 0; i < 6; i++) { const u = -18.1 + i * 0.6; s.put(u, 1.76, 0.05, 0.04, 0.05, 0.1, STEEL); if (i !== 2) s.rings(u, 0.75, 0.15, [[0, 0.42, 0.14], [0.6, 0.4, 0.2], [0.98, 0.12, 0.1]], [ORANGE, 0x38546a, ORANGE, ORANGE, 0x4a5644, 0x38546a][i], 'fabric', 0.35); } s.bench(-16.6, 3, 0x6b5436);
  s.lockers(-25.4, 3.2, 1.9, 0.5, 6, 1, 0x3b4a50, 0x4c5d64); clock(s, -25.4, 2.4, 0.03, 0.22, SKIRT); s.lockers(0.6, 4.6, 1.2, 0.5, 6, 2, 0x5a4a34, 0x6a583c);
  e.put(-36.6, 0, 0.04, 3.4, 0.7, 0.8, 0x4b5250, 'grunge'); e.cyl(-36.6, 1.05, 0.44, 0.34, 3, 'u', 0x7a3426, 14, 'grunge'); for (const u of [-37.6, -35.6]) e.cyl(u, 1.05, 0.44, 0.355, 0.06, 'u', STEEL_DARK, 14); e.solid(3.4, 1.42, 0.86, -36.6); e.pic(-30.1, 1.7, 1.1, 0.8, HAZARD, PAPER, [[0.1, 0.9, 0.62, 0.86, INK], [0.1, 0.7, 0.36, 0.44, 0x6a6353], [0.1, 0.84, 0.18, 0.26, 0x6a6353]]);
}

/** Service run. x 37.1..43.4, z -39.4..3.9. A plated pit down the middle, tools to one side and pipes to the other. */
function serviceRun(L: Level) {
  const k = L.kit, w = new Wall(L, '+x', 37.1, 0), e = new Wall(L, '-x', 43.4, 0), n = new Wall(L, '+z', 0, -39.4), s = new Wall(L, '-z', 0, 3.9);
  dress(L, { x0: 37, x1: 43.5, z0: -39.5, z1: 4, W: { d: SIDE } }, [[0, 0.16, 0.04, SKIRT], [0.16, 1.3, 0.022, 0x35475a], [1.3, 1.38, 0.03, HAZARD, 'flat'], [1.38, 3, 0.012, 0x77786c], [2.88, 3, 0.06, STEEL_DARK]], STEEL_DARK);
  for (let z = -37; z < 4; z += 4) { k.box(40.25, 2.78, z, 6.3, 0.22, 0.16, STEEL_DARK, 'grunge'); floorQuad(L, 40.25, z, 6.3, 0.04, 0x3b3b38, 'flat', 0.004); }
  floorQuad(L, 40.2, -20, 2.4, 25, HAZARD, 'grunge', 0.007); floorQuad(L, 40.2, -20, 2.1, 24.7, RUBBER, 'flat', 0.0095); for (let i = 0; i < 17; i++) { const z = -31.6 + i * 1.45; floorQuad(L, 40.2, z, 2.04, 1.4, i % 2 ? 0x4d565b : 0x465056, 'grunge', 0.012); for (const u of [-0.7, 0.7]) floorQuad(L, 40.2 + u, z, 0.06, 0.24, RUBBER, 'flat', 0.0145); }
  for (const [x, z, a, b, i] of [[41.4, -4, 2.2, 2.6, 2], [38.6, -24, 1.8, 3, 4], [41, -36, 2.6, 1.8, 6]]) stain(k, null, x, 0.0165, z, a, b, OIL, i, 'flat');
  // Pipes with their hand wheels; hose reels opposite.
  for (const [y, v, r, c] of [[0.4, 0.4, 0.2, STEEL], [0.95, 0.34, 0.15, RUST], [1.42, 0.3, 0.12, 0x4f6b58], [1.84, 0.26, 0.09, HAZARD], [2.2, 0.2, 0.07, STEEL]]) e.cyl(-22, y, v, r, 12, 'u', c, 12, 'grunge'); for (const u of [-27.8, -24, -20, -16.2]) { e.put(u, 0, 0, 0.12, 2.4, 0.12, STEEL_DARK); for (const y of [0.18, 0.78, 1.28, 1.74, 2.1]) e.put(u, y, 0.1, 0.1, 0.05, 0.5, STEEL_DARK); }
  for (const [u, y, r, v] of [[-26, 0.95, 0.26, 0.62], [-22, 1.42, 0.22, 0.56], [-18.4, 0.4, 0.3, 0.74]]) { e.cyl(u, y, v - 0.1, 0.05, 0.2, 'v', STEEL_DARK, 8); e.wheel(u, y, v, r, 0.03, 0x9a2f22); } e.solid(12, 2.4, 0.9, -22);
  for (let i = 0; i < 4; i++) { const u = 7.9 + i * 1.75; w.put(u, 0.4, 0, 1.3, 1.36, 0.08, i % 2 ? 0x35475a : 0x3f535f, 'grunge'); for (const v of [0.14, 0.5]) { w.cyl(u, 1.08, v, 0.62, 0.05, 'v', 0x8a3426, 16, 'grunge'); } w.cyl(u, 1.08, 0.32, 0.46 - (i % 3) * 0.06, 0.32, 'v', i === 2 ? HAZARD : RUBBER, 14, 'grunge'); w.cyl(u, 1.08, 0.55, 0.1, 0.06, 'v', STEEL, 8); w.cable([u + 0.46, 1.08, 0.32], [u + 0.5, 0.3, 0.36], 0.05, 0.045, i === 2 ? HAZARD : RUBBER, 4); w.put(u, 0, 0.02, 1.2, 0.4, 0.5, STEEL_DARK, 'grunge'); } w.solid(7, 1.8, 0.7, 10.5);
  // Tool benches on the outer wall, bus doors and glass stacked at the blind end.
  e.put(-7.6, 0.82, 0, 7, 0.08, 0.76, 0x6b5436, 'planks'); for (const u of [-11, -8.7, -6.4, -4.2]) e.put(u, 0, 0.06, 0.1, 0.82, 0.64, STEEL_DARK); e.put(-7.6, 0.2, 0.06, 6.9, 0.05, 0.6, STEEL_DARK); for (let i = 0; i < 7; i++) e.put(-10.6 + i, 0.25, 0.14, 0.66, 0.3 + (i % 3) * 0.08, 0.42, [0x4a5a62, RUST, 0x8a7a50, STEEL, 0x7a4434, STEEL_DARK, 0x4a5a62][i], 'grunge');
  e.put(-7.6, 1.3, 0.02, 6.6, 1.2, 0.03, 0x4c4636, 'grunge'); for (let i = 0; i < 22; i++) if (i % 7 !== 4) e.put(-10.6 + i * 0.28, 1.95 - (i % 4) * 0.13, 0.05, 0.05 + (i % 3) * 0.02, 0.3 + (i % 4) * 0.12, 0.04, [STEEL, RUST, STEEL_DARK][i % 3]); e.put(-9.8, 0.9, 0.2, 0.4, 0.26, 0.36, 0x7a3426, 'grunge'); e.put(-6, 0.9, 0.16, 0.7, 0.12, 0.4, STEEL); e.put(-4.7, 0.9, 0.2, 0.44, 0.34, 0.3, 0x38546a, 'grunge'); e.solid(7, 0.94, 0.8, -7.6);
  for (let i = 0; i < 5; i++) n.box(39 + i * 0.5, 0.02, 0.2 + i * 0.06, 0.9, 1.9, 0.05, i % 2 ? 0x2f5146 : 0x5b3a34, 'grunge', { rx: -0.1 }); for (let i = 0; i < 3; i++) n.quad(39.3 + i * 0.5, 1.4, 0.36 + i * 0.12, 0.5, 0.6, 0x1c2a33); n.solid(3, 1.9, 0.7, 40); n.drum(42.6, 0.5, 0x3f5f6a); n.drum(42.6, 1.12, RUST); n.solid(0.7, 0.9, 1.3, 42.7);
  e.shelves(-32.6, 5, 0.6, 4, [0x7a4434, 0x4a5a62, 0x8a7a50], RUBBER); w.lockers(23.6, 5, 1.95, 0.5, 9, 1, 0x35475a, 0x43586e, 0x5d6a5a); w.bench(18.2, 3, 0x6b5436); w.pic(18.2, 1.9, 1.6, 0.9, SKIRT, 0x6d5638, [[0.05, 0.4, 0.2, 0.86, PAPER], [0.5, 0.94, 0.3, 0.8, 0xb0a070]]);
  s.put(-40.2, 0, 0.04, 3, 0.9, 0.7, 0x4b5250, 'grunge'); s.put(-40.2, 0.9, 0.02, 3.06, 0.06, 0.76, SKIRT); for (const u of [-41.2, -39.4]) s.put(u, 0.96, 0.2, 0.5, 0.3, 0.4, u < -40 ? 0x7a4434 : 0x59646a, 'grunge'); s.solid(3.06, 1, 0.82, -40.2); w.extinguisher(-0.4);
  // One lamp works, over the way back to the yard; the others only hang there.
  for (const z of [-34, -26, -17]) tray(L, 40, z, 'z', null, 3, 0.22); tray(L, 40, -8, 'z', null, 3, 0.36); k.box(40, 2.46, -8, 0.22, 0.05, 1.7, light(0xffdca0, 1.4), 'glow');
}
