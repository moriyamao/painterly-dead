import type * as THREE from 'three';
import type { Level } from '../level';
import { mat } from '../materials';
import { P } from '../interiors/kit';
import { damp, ground, stain } from '../interiors/common';
import type { FloorPlan } from './plan';
import { boarded, CHALK, curtains, DARK, frame, INK, PAPER, patchwork, pennant, pieces, shell } from './floor3-parts';

/**
 * 3A, signal workshop. x 2.1..19.9, z 22.1..33.9. Petrol blue under grey plaster, ochre lines on the floor.
 * Signature: the pedal dynamo and its red flywheel, on its own mat between the two ceiling lights.
 */
export function furnishWorkshop(L: Level, plan: FloorPlan) {
  const k = L.kit, get = (kind: string) => pieces(k, plan, '3A', kind);
  const BLUE = 0x35464c, STEEL = 0x596462, RED = 0x9c2a1e, OCHRE = 0x7d6836, FRAME = 0x3f5a5c;
  shell(k, [2.1, 19.9, 22.1, 33.9], { dado: BLUE, rail: 0x2b2f30, wall: 0x757a6e, crown: 0x33302b, high: 0.83, doors: [{ wall: '+z', at: 10, width: 1.4 }] });
  const south = (x: number) => frame(k, '+z', x, 22.1), north = (x: number) => frame(k, '-z', x, 33.9), west = (z: number) => frame(k, '+x', 2.1, z), east = (z: number) => frame(k, '-x', 19.9, z);

  // Ceiling: steel joists either side of the lights, one conduit along the middle.
  for (const x of [3.6, 11, 18.4]) k.box(x, 2.86, 28, 0.2, 0.14, 11.7, 0x33302b, 'planks');
  k.box(11, 2.95, 27.2, 17.6, 0.05, 0.06, 0x3b3f3e);

  // Floor: a rubber mat with a painted border under the dynamo, a worn runner from the door, oil, and one long cable.
  k.box(10.15, 0.003, 27.55, 4, 0.012, 2.9, OCHRE, 'fabric'); k.box(10.15, 0.015, 27.55, 3.8, 0.004, 2.7, 0x33383a, 'fabric');
  k.rug(10, 24.05, 1.5, 3.5, 0x5e5a48, 0x3b4a4c); k.rug(15, 26.5, 3.4, 3, 0x46565c, 0x2f3a3e); k.rug(6.1, 23.75, 2.4, 1.3, 0x6b5f45, 0x4a4030);
  for (const [x, z, w, d, s] of [[7.2, 30.2, 1.5, 1.1, 2], [13.4, 30.6, 1.2, 0.9, 4], [4.4, 26.9, 1, 0.8, 3]] as const) stain(k, null, x, 0.006, z, w, d, 0x2c2924, s, 'flat');
  const cable = (x0: number, z0: number, x1: number, z1: number) => k.box((x0 + x1) / 2, 0.006, (z0 + z1) / 2, Math.abs(x1 - x0) + 0.035, 0.016, Math.abs(z1 - z0) + 0.035, INK);
  cable(3.35, 27.8, 9.1, 27.8); cable(3.35, 24.5, 3.35, 27.8); cable(2.85, 24.5, 3.35, 24.5);

  // A groundsheet by the lamp rack with the last lamps stripped for their brass, laid out in order.
  k.box(6.4, 0.003, 31.6, 3.4, 0.008, 2.2, 0x4a5240, 'fabric'); k.box(6.4, 0.011, 31.6, 3.2, 0.003, 2, 0x59603f, 'fabric');
  for (let c = 0; c < 7; c++) for (let r = 0; r < 4; r++) { if ((c * 3 + r) % 8 === 5) continue; const x = 5.1 + c * 0.43, z = 30.95 + r * 0.43; if (r === 0) k.box(x, 0.014, z, 0.2, 0.016, 0.2, [OCHRE, BLUE, 0x59605c][c % 3]); else if (r === 1) k.box(x, 0.014, z, 0.15, 0.012, 0.22, 0x8c9285); else if (r === 2) k.box(x, 0.014, z, 0.05, 0.02, 0.26, P.brass, 'flat', { ry: 0.1 * (c % 3) }); else k.box(x, 0.014, z, 0.16, 0.014, 0.09, INK); }

  // ---- pedal dynamo: half a bicycle bolted to skids, its chain driving a red flywheel, its belt a salvaged dynamo
  {
    const { F } = get('pedal dynamo')[0], Y = 0.7, U = 0.5, W = 0.74, R = 0.56, C = 0.5;
    for (const v of [0.14, 0.96]) F.box(0, 0.019, v, 2.26, 0.1, 0.12, P.oak, 'planks');
    for (const u of [-0.98, -0.42, 0.18, 0.86]) F.box(u, 0.119, 0.55, 0.13, 0.05, 0.98, P.walnut, 'planks');
    F.wheel(U, Y, W, R, 0.055, RED, 'v', 26); F.wheel(U, Y, W, R - 0.07, 0.022, 0x6e1d16, 'v', 22);
    for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3 + 0.2; F.beam([U + Math.cos(a) * 0.08, Y + Math.sin(a) * 0.08, W], [U + Math.cos(a) * (R - 0.06), Y + Math.sin(a) * (R - 0.06), W], 0.05, RED, 'flat', 0.03); }
    F.cyl(U, Y, W, 0.1, 0.12, 0x6e1d16, 'flat', 'v', 12); F.cyl(U, Y, 0.72, 0.026, 0.54, P.steel, 'flat', 'v', 8);
    F.box(U + R * 0.72, Y + R * 0.72 - 0.03, W - 0.05, 0.12, 0.1, 0.06, P.steel);                                                    // balance weight
    for (const v of [0.47, 0.98]) { for (const s of [-1, 1]) F.beam([U + s * 0.3, 0.16, v], [U, Y, v], 0.06, STEEL); F.box(U, Y - 0.05, v, 0.13, 0.1, 0.06, INK); F.box(U, 0.36, v, 0.36, 0.04, 0.04, STEEL); }
    // bicycle: rear stays cut short, crank, saddle, handlebar
    const crank = [-0.34, 0.46, C] as [number, number, number], seat = [-0.66, 0.92, C] as [number, number, number], head = [-0.02, 0.98, C] as [number, number, number];
    F.beam(crank, seat, 0.05, FRAME); F.beam(crank, head, 0.05, FRAME); F.beam([-0.62, 0.86, C], [-0.02, 0.92, C], 0.045, FRAME);
    F.beam([-0.02, 0.98, C], [0.06, 0.16, C], 0.05, FRAME); F.beam(crank, [-0.9, 0.16, C], 0.045, FRAME); F.beam([-0.62, 0.86, C], [-0.9, 0.16, C], 0.04, FRAME); F.beam([-0.34, 0.46, C], [-0.42, 0.16, C], 0.05, STEEL);
    F.beam(seat, [-0.69, 1.02, C], 0.035, P.steel); F.soft(-0.72, 1.01, C, 0.3, 0.08, 0.17, 0x4b3323, 0.035); F.soft(-0.55, 1.02, C, 0.16, 0.055, 0.07, 0x4b3323, 0.025);
    F.beam(head, [-0.05, 1.16, C], 0.04, P.steel); F.cyl(-0.05, 1.17, C, 0.018, 0.54, P.steel, 'flat', 'v', 6);
    for (const s of [-1, 1]) { F.beam([-0.05, 1.17, C + s * 0.26], [-0.2, 1.2, C + s * 0.26], 0.034, INK); F.cyl(-0.34, 0.46, C, 0.03, 0.3, P.steel, 'flat', 'v', 6); }
    F.wheel(-0.34, 0.46, 0.58, 0.15, 0.014, P.steel, 'v', 16); for (let i = 0; i < 3; i++) F.beam([-0.34, 0.46, 0.58], [-0.34 + Math.cos(i * 2.1) * 0.15, 0.46 + Math.sin(i * 2.1) * 0.15, 0.58], 0.022, P.steel);
    for (const s of [-1, 1]) { F.beam([-0.34, 0.46, C + s * 0.13], [-0.34 + s * 0.12, 0.46 + s * 0.13, C + s * 0.13], 0.03, P.steel); F.box(-0.34 + s * 0.12, 0.44 + s * 0.13, C + s * 0.21, 0.1, 0.03, 0.12, INK); }
    F.beam([-0.33, 0.61, 0.58], [U, Y + 0.06, 0.58], 0.018, INK); F.beam([-0.33, 0.31, 0.58], [U, Y - 0.06, 0.58], 0.018, INK); F.cyl(U, Y, 0.58, 0.065, 0.02, P.steel, 'flat', 'v', 10);
    // dynamo, belt, and the meter everyone watched while pedalling
    F.cyl(0.93, 0.33, 0.27, 0.16, 0.36, BLUE, 'grunge', 'v', 14); for (const v of [0.1, 0.44]) F.cyl(0.93, 0.33, v, 0.17, 0.035, STEEL, 'flat', 'v', 14); F.cyl(0.93, 0.33, 0.55, 0.05, 0.05, P.steel, 'flat', 'v', 8); F.box(0.93, 0.16, 0.27, 0.34, 0.05, 0.36, INK);
    F.beam([0.95, 0.385, 0.55], [U + 0.05, Y + 0.085, 0.55], 0.02, 0x3b2b1f, 'flat', 0.035); F.beam([0.89, 0.29, 0.55], [U - 0.05, Y - 0.085, 0.55], 0.02, 0x3b2b1f, 'flat', 0.035); F.cyl(U, Y, 0.55, 0.095, 0.05, P.steel, 'flat', 'v', 10);
    F.box(-0.02, 1.0, 0.72, 0.3, 0.24, 0.1, P.walnut, 'planks'); F.patch(-0.02, 1.12, 0.772, 0.24, 0.18, P.ivory); F.box(-0.02, 1.07, 0.776, 0.1, 0.012, 0.006, INK, 'flat', { rz: 0.5 }); F.patch(0.06, 1.16, 0.776, 0.06, 0.03, RED);
    F.box(-0.7, 0.169, 0.8, 0.34, 0.2, 0.22, 0x5e5030, 'grunge'); F.box(-0.7, 0.369, 0.8, 0.36, 0.02, 0.24, INK);                    // regulator box
  }

  // ---- battery bench, west wall
  {
    const { F, W, D, H } = get('battery bench')[0];
    F.box(0, H - 0.06, D / 2, W, 0.06, D, P.oak, 'planks'); F.box(0, 0.14, D / 2, W - 0.1, 0.05, D - 0.08, P.greyWood, 'planks'); F.box(0, H - 0.18, D - 0.05, W - 0.1, 0.12, 0.05, P.walnut, 'planks');
    for (const u of [-1.43, 0, 1.43]) for (const v of [0.06, D - 0.06]) F.box(u, 0, v, 0.1, H - 0.06, 0.1, P.walnut, 'planks');
    const cell = (u: number, y: number, v: number, c: number) => { F.box(u, y, v, 0.38, 0.27, 0.24, c, 'grunge'); F.box(u, y + 0.27, v, 0.39, 0.03, 0.25, INK); for (const s of [-1, 1]) F.cyl(u + s * 0.12, y + 0.3, v, 0.022, 0.04, s < 0 ? P.brass : P.steel, 'flat', 'y', 6); };
    for (let i = 0; i < 6; i++) cell(-1.16 + i * 0.46 + (i > 2 ? 0.02 : 0), 0.19, 0.42, [0x3b3d3c, 0x4a4d45, 0x3b3d3c, 0x39474c][i % 4]);
    for (let i = 0; i < 4; i++) { cell(-1.2 + i * 0.44, H, 0.24, [0x39474c, 0x3b3d3c, 0x4a4d45, 0x3b3d3c][i]); if (i) F.box(-1.42 + i * 0.44, H + 0.325, 0.24, 0.22, 0.016, 0.02, P.brass); }
    for (let i = 0; i < 5; i++) { F.cyl(0.62 + i * 0.17, H, 0.2, 0.06, 0.2, 0x7d8b84, 'flat', 'y', 8); F.cyl(0.62 + i * 0.17, H + 0.2, 0.2, 0.05, 0.03, INK, 'flat', 'y', 8); }          // glass cells
    F.box(0.9, H, 0.56, 0.5, 0.03, 0.3, 0x5e5030); F.box(0.86, H + 0.03, 0.56, 0.2, 0.05, 0.1, P.steel); F.box(-0.5, H, 0.6, 0.34, 0.02, 0.24, PAPER); F.mug(0.3, H, 0.58, P.sage);
    // charge log over it: one column a day, the last ones short
    const w = west(24.5); w.picture(0, 1.72, 1.9, 0.92, DARK, 0x2f3b38); w.word('3A', -0.72, 2.0, 0.05, 0.11, 0.17, CHALK);
    for (let i = 0; i < 12; i++) { const h = [0.44, 0.46, 0.42, 0.45, 0.4, 0.36, 0.37, 0.28, 0.22, 0.15, 0.08, 0.03][i]; w.patch(-0.42 + i * 0.105, 1.4 + h / 2, 0.05, 0.06, h, i > 8 ? 0x8a5136 : 0x8a8f78); }
    w.patch(0.1, 1.385, 0.052, 1.3, 0.014, CHALK);
  }

  // ---- lamp rack: every resident's lamp, two of them never brought back
  {
    const { F, W, D, H } = get('lamp rack')[0];
    for (const u of [-1.46, 0, 1.46]) for (const v of [0.04, D - 0.04]) F.box(u, 0, v, 0.06, H, 0.06, STEEL);
    F.box(0, 0.1, 0.012, W - 0.1, H - 0.12, 0.02, 0x2f3633);
    for (let r = 0; r < 4; r++) {
      const y = [0.08, 0.5, 0.92, 1.34][r]; F.box(0, y, D / 2, W - 0.02, 0.035, D - 0.02, 0x4a5552, 'grunge'); F.box(0, y - 0.03, D - 0.015, W - 0.02, 0.06, 0.02, STEEL);
      for (let i = 0; i < 9; i++) {
        const u = -1.26 + i * 0.315; F.patch(u, y, D - 0.004, 0.09, 0.04, PAPER);
        if ((r === 2 && i === 5) || (r === 1 && i === 2)) continue;
        if (r === 3) { if (i % 3 !== 1) F.lamp(u, y + 0.035, 0.26, [OCHRE, BLUE, 0x59605c][(i + r) % 3], 0x8c9285, undefined, 0.85); else F.tin(u, y + 0.035, 0.24, 0.14, 0.07, OCHRE, PAPER); }
        else F.lamp(u, y + 0.035, 0.26, [BLUE, OCHRE, 0x59605c, 0x4d5c4a][(i * 2 + r) % 4], (i + r) % 4 ? 0x8c9285 : 0x3a3f3d);
      }
    }
    const w = west(32); w.picture(0, 2.16, 1.5, 0.46, DARK, 0x39474c, [[0.05, 0.62, 0.62, 0.76, CHALK], [0.05, 0.5, 0.36, 0.46, 0x8a8f78], [0.05, 0.56, 0.18, 0.28, 0x8a8f78]]); w.lamp(0.5, 1.98, 0.09, OCHRE, 0x8c9285, undefined, 0.75);
  }

  // ---- tool chest under its peg board, centred between the two north windows
  {
    const { F, W, D, H } = get('tool chest')[0], GREEN = 0x44564e;
    F.box(0, 0, D / 2 - 0.02, W - 0.08, 0.08, D - 0.08, INK); F.box(0, 0.08, D / 2 - 0.015, W, H - 0.13, D - 0.03, 0x38473f, 'grunge'); F.box(0, H - 0.05, D / 2, W, 0.05, D, P.oak, 'planks');
    for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) { const u = (c - 1.5) * 0.735, y = 0.12 + r * 0.17; F.box(u, y, D - 0.022, 0.69, 0.145, 0.025, GREEN, 'grunge'); F.box(u, y + 0.08, D - 0.008, 0.2, 0.025, 0.014, P.brass); F.patch(u + 0.24, y + 0.09, D - 0.008, 0.1, 0.05, PAPER); }
    F.box(-1.12, H, 0.3, 0.22, 0.1, 0.24, STEEL); F.box(-1.12, H + 0.1, 0.27, 0.12, 0.12, 0.3, 0x4a5552); F.cyl(-1.12, H + 0.13, 0.47, 0.015, 0.26, P.steel, 'flat', 'u', 6);    // vice
    F.box(-0.35, H, 0.26, 0.56, 0.18, 0.26, OCHRE, 'grunge'); F.box(-0.35, H + 0.18, 0.26, 0.58, 0.03, 0.28, 0x5e5030); F.box(-0.35, H + 0.24, 0.26, 0.3, 0.025, 0.03, INK); for (const s of [-1, 1]) F.box(-0.35 + s * 0.14, H + 0.2, 0.26, 0.02, 0.05, 0.03, INK);
    for (const [u, h, c] of [[0.35, 0.2, 0x5b6a50], [0.5, 0.26, 0x7a5138], [0.66, 0.18, P.steel]] as const) F.tin(u, H, 0.24, h, 0.06, c, PAPER);
    F.box(1.1, H, 0.28, 0.46, 0.04, 0.3, 0x4a4030); for (let i = 0; i < 4; i++) F.box(0.97 + i * 0.09, H + 0.04, 0.28, 0.022, 0.018, 0.24, i % 2 ? P.steel : P.oak);
    const w = north(11); w.box(0, 1.24, 0.03, 2.9, 1.0, 0.03, 0x574a36, 'grunge'); for (const y of [1.2, 2.24]) w.box(0, y, 0.035, 3.0, 0.05, 0.05, DARK, 'planks'); for (const s of [-1, 1]) w.box(s * 1.475, 1.25, 0.035, 0.05, 0.99, 0.05, DARK, 'planks');
    const t = (u: number, y: number, ww: number, h: number, c: number, rz = 0) => w.box(u, y, 0.06, ww, h, 0.03, c, 'flat', { rz });
    for (let i = 0; i < 5; i++) { const h = 0.24 + i * 0.05, u = -1.28 + i * 0.13; t(u, 2.12 - h, 0.035, h, P.steel); t(u, 2.1, 0.075, 0.06, P.steel); t(u, 2.09 - h, 0.075, 0.06, P.steel); }           // spanners, small to large
    t(-0.45, 1.62, 0.04, 0.44, 0x8a6b45); t(-0.45, 2.02, 0.24, 0.09, P.iron); t(-0.14, 1.7, 0.04, 0.36, 0x8a6b45); t(-0.14, 2.02, 0.16, 0.08, P.iron);
    t(0.3, 1.92, 0.12, 0.16, 0x8a6b45); t(0.56, 1.92, 0.42, 0.12, P.steel, -0.08); t(0.56, 1.89, 0.4, 0.02, P.iron, -0.08);                                      // saw
    for (let i = 0; i < 4; i++) { t(0.92 + i * 0.13, 1.96, 0.045, 0.14, [0x7a5138, OCHRE, BLUE, 0x7a5138][i]); t(0.92 + i * 0.13, 1.76, 0.016, 0.2, P.steel); }
    for (const [u, r, c] of [[0.35, 0.15, INK], [0.75, 0.17, 0x7a5138], [1.16, 0.14, 0x4d5c4a]] as const) for (const q of [0, 0.03]) w.wheel(u, 1.5, 0.06 + q / 3, r - q, 0.014, c, 'v', 14);              // coiled leads
    w.patch(-0.8, 1.48, 0.048, 0.46, 0.09, 0x2f2a20); w.patch(-0.62, 1.48, 0.05, 0.13, 0.16, 0x2f2a20);                                                            // the outline of a missing torch
  }

  // ---- cable drum used as a table, corner of the north and east walls
  {
    const { F, H } = get('cable drum')[0], v = 0.75;
    for (const y of [0.0, H - 0.09]) { F.cyl(0, y, v, 0.74, 0.08, P.oak, 'planks', 'y', 18); F.cyl(0, y + (y ? -0.02 : 0.08), v, 0.68, 0.02, P.walnut, 'planks', 'y', 18); }
    F.cyl(0, 0.1, v, 0.42, H - 0.2, P.walnut, 'planks', 'y', 14);
    for (let i = 0; i < 8; i++) F.cyl(0, 0.115 + i * 0.105, v, i % 2 ? 0.58 : 0.56, 0.095, i > 5 ? 0x4a3a2e : i % 2 ? 0x2c3033 : 0x34393b, 'flat', 'y', 16);
    F.cyl(0, H - 0.012, v, 0.07, 0.014, INK, 'flat', 'y', 8); for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; F.cyl(Math.sin(a) * 0.4, H - 0.012, v + Math.cos(a) * 0.4, 0.022, 0.014, P.steel, 'flat', 'y', 6); }
    F.lamp(-0.3, H, 0.55, OCHRE, 0x8c9285); F.box(0.22, H, 0.78, 0.4, 0.035, 0.28, 0x39474c, 'flat', { ry: 0.3 }); F.box(0.22, H + 0.035, 0.78, 0.36, 0.012, 0.25, PAPER, 'flat', { ry: 0.3 }); F.mug(-0.12, H, 0.98, 0x8a5136);
    const w = north(18.65); w.picture(0, 1.82, 1.3, 0.96, P.oak, 0x39505c); for (const [a, b, c, d] of [[-0.35, 0.2, 0.02, 0.5], [0.35, 0.1, 0.02, 0.4], [0, 0.29, 0.72, 0.02], [0, -0.1, 0.72, 0.02], [0, 0.1, 0.4, 0.02]]) w.patch(a, 1.82 + b - 0.1, 0.052, c, d, CHALK); w.box(-0.35, 1.74, 0.056, 0.17, 0.17, 0.004, 0x39505c); w.wheel(-0.35, 1.825, 0.056, 0.085, 0.01, CHALK, 'v', 12); w.patch(0.35, 1.86, 0.056, 0.14, 0.1, OCHRE);   // wiring plan
  }

  // ---- parts bin: four compartments of salvage
  {
    const { F, W, D, H } = get('parts bin')[0];
    F.box(0, 0.05, D / 2, W - 0.04, 0.04, D - 0.04, P.walnut, 'planks'); for (const v of [0.025, D - 0.025]) for (let i = 0; i < 3; i++) F.box(0, 0.05 + i * 0.2, v, W, 0.185, 0.045, i % 2 ? P.ply : P.oak, 'planks');
    for (const u of [-W / 2 + 0.025, -0.5, 0, 0.5, W / 2 - 0.025]) F.box(u, 0.05, D / 2, 0.045, H - 0.07, D - 0.09, P.oak, 'planks');
    for (const u of [-0.94, 0.94]) for (const v of [0.05, D - 0.05]) F.box(u, 0, v, 0.1, 0.05, 0.1, INK);
    for (let c = 0; c < 4; c++) {
      const u = (c - 1.5) * 0.5; F.box(u, 0.4, D / 2, 0.44, 0.06, D - 0.1, [0x3b3d3c, 0x4a4030, 0x39474c, 0x4a4d45][c]); F.patch(u, 0.5, D + 0.002, 0.2, 0.09, PAPER);
      for (let i = 0; i < 6; i++) { const a = u - 0.13 + (i % 3) * 0.13, b = 0.22 + Math.floor(i / 3) * 0.32 + (i % 2) * 0.05;
        if (c === 0) F.wheel(a, 0.5 + (i % 2) * 0.03, b, 0.07, 0.018, i % 2 ? P.brass : P.steel, i % 3 ? 'v' : 'u', 8); else if (c === 1) F.cyl(a, 0.46, b, 0.045, 0.13, [P.brass, 0x8a5136, INK][i % 3], 'flat', i % 2 ? 'y' : 'u', 8);
        else if (c === 2) F.rings(a, 0.46, b, [[0, 0.04, 0.04], [0.05, 0.05, 0.05], [0.09, 0.1, 0.1], [0.14, 0.05, 0.05]], 0x9aa39a); else F.box(a, 0.46, b, 0.1, 0.07 + (i % 3) * 0.02, 0.13, [STEEL, OCHRE, 0x3b3d3c][i % 3], 'flat', { ry: i * 0.5 }); }
    }
    const w = east(24); w.box(0, 1.3, 0.07, 1.9, 0.86, 0.13, DARK, 'planks');                                                                                      // small drawers for screws and bulbs
    for (let r = 0; r < 4; r++) for (let c = 0; c < 8; c++) { const u = (c - 3.5) * 0.228, y = 1.335 + r * 0.205, open = r === 1 && c === 5; w.box(u, y, open ? 0.17 : 0.14, 0.205, 0.18, open ? 0.08 : 0.025, (r + c * 2) % 5 ? 0x6a5638 : 0x4b5a54, 'planks'); w.box(u, y + 0.07, open ? 0.215 : 0.158, 0.05, 0.025, 0.014, P.brass); }
  }

  // ---- repair table and stool
  {
    const { F, W, D, H } = get('repair table')[0];
    F.box(0, H - 0.055, D / 2, W, 0.055, D, P.ply, 'planks'); F.box(0, H - 0.16, D / 2, W - 0.12, 0.1, D - 0.14, P.oak, 'planks'); F.box(0, 0.2, D / 2, W - 0.16, 0.04, 0.3, P.oak, 'planks');
    for (const s of [-1, 1]) for (const v of [0.07, D - 0.07]) F.box(s * (W / 2 - 0.07), 0, v, 0.09, H - 0.055, 0.09, P.oak, 'planks');
    F.box(-0.15, H, 0.5, 0.9, 0.012, 0.6, 0x39474c, 'fabric');                                                                                                       // work mat with a lamp in pieces
    F.rings(-0.35, H + 0.012, 0.42, [[0, 0.17, 0.17], [0.06, 0.17, 0.17]], OCHRE, 'flat', 0.3); F.rings(-0.35, H + 0.072, 0.42, [[0, 0.05, 0.05], [0.09, 0.09, 0.09], [0.12, 0.04, 0.04]], 0x9aa39a); F.rings(-0.08, H + 0.012, 0.55, [[0, 0.17, 0.17], [0.06, 0.06, 0.06]], OCHRE); F.box(0.12, H + 0.012, 0.4, 0.12, 0.15, 0.012, 0x8c9285); for (let i = 0; i < 5; i++) F.cyl(-0.42 + i * 0.09, H + 0.012, 0.7, 0.014, 0.02, P.brass, 'flat', 'y', 6);
    F.box(0.14, H + 0.012, 0.7, 0.24, 0.022, 0.03, 0x8a6b45); F.box(0.32, H + 0.016, 0.7, 0.14, 0.014, 0.014, P.steel);
    F.box(0.7, H, 0.28, 0.36, 0.26, 0.22, P.walnut, 'planks'); F.patch(0.7, H + 0.15, 0.392, 0.28, 0.17, P.ivory); F.box(0.72, H + 0.1, 0.396, 0.012, 0.13, 0.006, INK, 'flat', { rz: -0.5 }); for (const s of [-1, 1]) F.cyl(0.7 + s * 0.1, H + 0.04, 0.4, 0.02, 0.03, INK, 'flat', 'v', 6);   // meter
    F.cyl(-0.82, H, 0.2, 0.1, 0.04, INK, 'flat', 'y', 10); F.beam([-0.82, H + 0.04, 0.2], [-0.72, H + 0.42, 0.24], 0.025, P.steel); F.beam([-0.72, H + 0.42, 0.24], [-0.42, H + 0.5, 0.4], 0.025, P.steel); F.rings(-0.4, H + 0.38, 0.41, [[0, 0.24, 0.24], [0.13, 0.08, 0.08]], BLUE);
    const S = get('stool')[0], v = S.D / 2; for (const a of [-1, 1]) for (const b of [-1, 1]) S.F.beam([a * 0.22, 0, v + b * 0.22], [a * 0.13, 0.43, v + b * 0.13], 0.045, P.walnut, 'planks'); S.F.box(0, 0.18, v, 0.34, 0.03, 0.03, P.walnut); S.F.cyl(0, 0.43, v, 0.27, 0.05, P.oak, 'planks', 'y', 14); S.F.cyl(0, 0.48, v, 0.23, 0.02, 0x5a4a34, 'fabric', 'y', 14);
    // three finished lamps wait on a rail above the table, clear of the ceiling light
    for (const u of [14.35, 14.7, 15.05]) { k.box(u, 2.5, 25.55, 0.012, 0.42, 0.012, INK); frame(k, '+z', u, 25.55).lamp(0, 2.13, 0, [BLUE, OCHRE, 0x59605c][Math.round((u - 14.35) / 0.35)], 0x8c9285); } k.box(14.7, 2.9, 25.55, 1.1, 0.1, 0.07, P.oak, 'planks');
  }

  // ---- camp bed beside the door, for whoever had the night charge
  {
    const { F, W, D } = get('camp bed')[0];
    for (const u of [-0.95, 0, 0.95]) { F.beam([u, 0, 0.08], [u, 0.36, D - 0.08], 0.045, P.oak, 'planks'); F.beam([u, 0, D - 0.08], [u, 0.36, 0.08], 0.045, P.oak, 'planks'); }
    for (const v of [0.05, D - 0.05]) F.box(0, 0.34, v, W, 0.055, 0.055, P.oak, 'planks'); F.box(0, 0.355, D / 2, W - 0.06, 0.03, D - 0.1, 0x59603f, 'fabric');
    F.soft(-0.82, 0.385, D / 2, 0.44, 0.12, 0.68, P.linen, 0.05); F.soft(0.25, 0.385, D / 2, 1.56, 0.075, D - 0.06, 0x47565e, 0.03); F.soft(0.86, 0.45, D / 2, 0.36, 0.05, D - 0.1, OCHRE, 0.02);
    const w = south(6.1); w.picture(0, 1.72, 1.5, 0.84, P.oak, 0x6f7f80, [[0.04, 0.96, 0.05, 0.36, 0x48574f], [0.2, 0.26, 0.3, 0.86, INK], [0.14, 0.32, 0.78, 0.82, INK], [0.62, 0.7, 0.3, 0.7, INK], [0.57, 0.75, 0.63, 0.67, INK]]);
  }

  // ---- walls: the signal code, painted large where the whole room could learn it
  const code = east(28.7); code.picture(0, 1.68, 2.9, 1.36, DARK, 0x2f3b38);
  ['.-', '-...', '-.-.', '...-', '..-.', '--.', '....', '.--', '-.-', '...'].forEach((row, i) => {
    const c = Math.floor(i / 5), y = 2.16 - (i % 5) * 0.235, u0 = -1.22 + c * 1.42; code.patch(u0, y, 0.052, 0.11, 0.13, i % 2 ? 0x8a8f78 : OCHRE);
    let u = u0 + 0.26; for (const s of row) { const w = s === '-' ? 0.2 : 0.07; code.patch(u + w / 2, y, 0.052, w, 0.065, CHALK); u += w + 0.09; }
  });
  const rota = south(14.9); rota.picture(0, 1.72, 1.5, 0.96, DARK, 0x8d866e); for (let r = 0; r < 4; r++) for (let c = 0; c < 6; c++) rota.patch(-0.42 + c * 0.2, 2.0 - r * 0.19, 0.05, 0.16, 0.14, (r * 5 + c * 3) % 7 < 3 ? [0x4b6068, 0x7a5138, 0x5b6a50][(r + c) % 3] : 0xa59d82); for (let r = 0; r < 4; r++) rota.patch(-0.6, 2.0 - r * 0.19, 0.05, 0.12, 0.03, INK);
  boarded(south(18.1), 0, 1.15, 1.3, 1.0, P.ply, 1); south(3.35).tally(-0.55, 1.9, 38, CHALK, 0.16, 0.018, 4);
  damp(k, '-x', 19.88, 2.84, 32.3, 1.5, 1.1, 0x5d6158, 3); damp(k, '+z', 12.4, 2.84, 22.116, 1.6, 0.9, 0x5d6158, 5);
  curtains(west(28), 0x4a5a5e, STEEL); for (const x of [6.5, 15.5]) curtains(north(x), 0x4a5a5e, STEEL);
}

/**
 * 3B, the last refuge. x 20.1..37.9, z 22.1..33.9. Ochre and terracotta over warm wood, quilts everywhere.
 * Signature: the quilted map table, on the axis of the door, under two candle lanterns.
 */
export function furnishRefuge(L: Level, plan: FloorPlan) {
  const k = L.kit, get = (kind: string) => pieces(k, plan, '3B', kind);
  const WOOD = 0x5a3d28, CLAY = 0x9a5a3c, HONEY = 0xa8843c, ROSE = 0x8f5f52, SAGE = 0x6f7c5c, CREAM = 0xc9b98f, PLUM = 0x5e4148, NAVY = 0x3b4a5c;
  const CLOTH = [CLAY, CREAM, SAGE, HONEY, ROSE, NAVY], flame: THREE.Material = mat(0xffc070, 'none', 0xffa040, 1.1);
  const power = L.ceiling.find((c) => c.light.position.x === 24.5 && c.light.position.z === 28)!.mat;
  shell(k, [20.1, 37.9, 22.1, 33.9], { dado: WOOD, rail: 0x3a2618, wall: 0xa08a5e, crown: 0x3a2618, doors: [{ wall: '+z', at: 29, width: 1.4 }] });
  const south = (x: number) => frame(k, '+z', x, 22.1), north = (x: number) => frame(k, '-z', x, 33.9), west = (z: number) => frame(k, '+x', 20.1, z), east = (z: number) => frame(k, '-x', 37.9, z);
  const candle = (F: ReturnType<typeof frame>, u: number, y: number, v: number, h = 0.12) => { F.cyl(u, y, v, 0.055, 0.015, P.brass, 'flat', 'y', 8); F.cyl(u, y + 0.015, v, 0.022, h, P.cream, 'flat', 'y', 7); const [a, b] = F.at(u, v); L.box(a - 0.013, a + 0.013, y + h + 0.018, y + h + 0.068, b - 0.013, b + 0.013, flame, false); };

  // Vertical boards on the wainscot and warm beams overhead, placed round the two ceiling lights.
  for (const x of [22, 27, 31, 36]) k.box(x, 2.83, 28, 0.2, 0.17, 11.7, 0x4a3222, 'planks');
  for (let x = 20.6; x < 37.8; x += 0.8) { k.box(x, 0.13, 33.872, 0.03, 0.7, 0.014, 0x452e1e); if (Math.abs(x - 29) > 0.95) k.box(x, 0.13, 22.128, 0.03, 0.7, 0.014, 0x452e1e); }
  for (let z = 22.6; z < 33.8; z += 0.8) for (const x of [20.128, 37.872]) k.box(x, 0.13, z, 0.014, 0.7, 0.03, 0x452e1e);

  // Rugs carried in from every flat: a rag rug under the table, a runner to the door, one mat by each cot, one by the bench.
  patchwork(k, 29, 0.003, 28.1, 6.4, 5, 8, 6, [0x7a4f38, 0x8a7448, 0x5d654a, 0x8d7f60, 0x6b4a42, 0x46505a], 0x4a2f26);
  k.rug(29, 23.85, 1.5, 3.1, 0x7d5a3c, 0x4a2f26); k.rug(35.9, 27.7, 1.6, 3.2, 0x5f6648, 0x7a5a38);
  k.rug(24.05, 28.9, 3, 4, 0x8a5a40, 0x4a2f26); k.rug(24.05, 28.9, 2.1, 3.1, 0x96794a, 0x7a4636, 0.018); k.rug(33.8, 28.4, 2.4, 4, 0x7d6a42, 0x5a3a2e); k.rug(33.8, 28.4, 1.6, 3.2, 0x8a5744, 0x4d5c4a, 0.018);
  for (const [z, c] of [[24.1, 0x7a4f38], [27.1, 0x5d654a], [30.1, 0x46505a]]) k.rug(21.6, z, 0.8, 1.8, c, 0x8d7f60);

  // ---- quilted map table: the block sewn as a map, buttons and reels for the people on it
  {
    const { F, W, D, H } = get('quilted map table')[0], TOP = H - 0.018;
    for (const s of [-1, 1]) for (const v of [0.13, D - 0.13]) { F.rings(s * (W / 2 - 0.15), 0.02, v, [[0, 0.09, 0.09], [0.14, 0.15, 0.15], [0.2, 0.09, 0.09], [H - 0.2, 0.13, 0.13]], WOOD, 'planks', 0.4); }
    F.box(0, H - 0.18, D / 2, W - 0.12, 0.12, D - 0.12, WOOD, 'planks'); F.box(0, H - 0.066, D / 2, W - 0.03, 0.045, D - 0.03, P.oak, 'planks'); F.box(0, 0.16, D / 2, W - 0.4, 0.05, 0.1, WOOD, 'planks');
    // overhang on all four sides, a square at a time, with an uneven scalloped hem
    for (let i = 0; i < 12; i++) for (const v of [0.008, D - 0.008]) { const h = 0.25 + ((i * 5) % 3) * 0.02; F.box((i - 5.5) * (W / 12), TOP - h, v, W / 12 - 0.008, h, 0.014, CLOTH[(i * 2 + (v < 0.1 ? 3 : 0)) % 6], 'fabric'); F.box((i - 5.5) * (W / 12), TOP - h - 0.02, v, W / 12 - 0.03, 0.022, 0.016, PLUM, 'fabric'); }
    for (let i = 0; i < 6; i++) for (const s of [-1, 1]) { const h = 0.25 + ((i * 5) % 3) * 0.02; F.box(s * (W / 2 - 0.008), TOP - h, (i + 0.5) * D / 6, 0.014, h, D / 6 - 0.008, CLOTH[(i * 2 + (s < 0 ? 1 : 4)) % 6], 'fabric'); F.box(s * (W / 2 - 0.008), TOP - h - 0.02, (i + 0.5) * D / 6, 0.016, 0.022, D / 6 - 0.03, PLUM, 'fabric'); }
    F.box(0, TOP, D / 2, W, 0.006, D, PLUM, 'fabric');
    const flat = (u: number, v: number, w: number, d: number, c: number, y = 0) => F.box(u, TOP + 0.006 + y, v, w, 0.004, d, c, 'fabric');
    for (let i = 0; i < 12; i++) for (let j = 0; j < 6; j++) if (i === 0 || j === 0 || i === 11 || j === 5) flat((i - 5.5) * 0.272, 0.14 + j * 0.264, 0.262, 0.254, CLOTH[(i * 2 + j * 3) % 6]);
    flat(0, D / 2, 2.7, 1.04, 0x9d9472);                                                                                                                             // faded ground
    for (const [u, v, w, d, c] of [[-0.95, 0.52, 0.56, 0.3, 0x7d8a66], [0.98, 1.08, 0.5, 0.36, 0x7d8a66], [-0.3, 0.52, 0.36, 0.28, ROSE], [0.34, 0.5, 0.42, 0.26, 0x7a8286], [1.02, 0.52, 0.4, 0.3, 0xb09a70], [-1.0, 1.08, 0.42, 0.34, 0x7a8286], [-0.38, 1.1, 0.42, 0.3, 0xb09a70]] as const) flat(u, v, w, d, c, 0.002);
    const road = (u: number, v: number, w: number, d: number) => flat(u, v, w, d, HONEY, 0.003); road(0, 0.79, 2.66, 0.05); for (const u of [-0.63, 0.06, 0.66]) road(u, D / 2, 0.045, 1.0); road(1.0, 0.84, 0.6, 0.035);
    for (let i = 0; i < 17; i++) flat(-1.28 + i * 0.16, 0.79, 0.08, 0.012, 0x5e4a26, 0.0045);                                                                         // running stitch
    // the condo in felt at the middle of it, then reels, buttons, a thimble
    F.box(-0.3, H, 0.52, 0.2, 0.09, 0.15, CLAY, 'fabric'); for (let i = 0; i < 3; i++) F.box(-0.36 + i * 0.06, H + 0.03, 0.442, 0.025, 0.03, 0.008, CREAM);
    for (const [u, v, c] of [[-0.95, 0.55, HONEY], [0.4, 0.5, NAVY], [1.05, 1.08, ROSE], [0.7, 0.8, SAGE]] as const) { F.cyl(u, H, v, 0.034, 0.012, P.oak, 'flat', 'y', 8); F.cyl(u, H + 0.012, v, 0.024, 0.045, c, 'flat', 'y', 8); F.cyl(u, H + 0.057, v, 0.034, 0.012, P.oak, 'flat', 'y', 8); }
    for (let i = 0; i < 7; i++) F.cyl(-1.1 + ((i * 7) % 11) * 0.22, H - 0.002, 0.42 + ((i * 5) % 4) * 0.13, 0.022, 0.008, [CREAM, PLUM, CLAY][i % 3], 'flat', 'y', 8);
    F.lamp(1.45, H, 0.45, 0x5e5030, flame, L); candle(F, -1.45, H, 0.5); F.mug(-1.48, H, 1.05, P.sage); F.mug(1.42, H, 1.05, CLAY); F.mug(-0.9, H, 1.4, P.ivory); F.box(1.1, H, 1.4, 0.26, 0.03, 0.18, NAVY); F.box(1.1, H + 0.03, 1.4, 0.23, 0.02, 0.16, PAPER);
    F.beam([0.62, H + 0.008, 1.36], [0.82, H + 0.008, 1.42], 0.014, HONEY);
    for (const x of [28, 30]) { k.box(x, 2.5, 27.9, 0.012, 0.4, 0.012, INK); frame(k, '+z', x, 27.9).lamp(0, 2.13, 0, 0x5e5030, flame, L); }                         // lanterns from a cord between two beams
    k.box(29, 2.89, 27.9, 4, 0.02, 0.02, INK);
  }

  // ---- three cots: the nurse's, the student's, the groundskeeper's
  get('field cot').forEach(({ F, W, D }, i) => {
    const side = -1, quilt = [[ROSE, CREAM, CLAY], [NAVY, 0x7a8286, CREAM], [SAGE, HONEY, 0x55603f]][i];
    for (const u of [-W / 2 + 0.12, 0, W / 2 - 0.12]) { F.beam([u, 0, 0.1], [u, 0.34, D - 0.1], 0.05, P.oak, 'planks'); F.beam([u, 0, D - 0.1], [u, 0.34, 0.1], 0.05, P.oak, 'planks'); }
    for (const v of [0.05, D - 0.05]) F.box(0, 0.31, v, W, 0.06, 0.06, P.oak, 'planks'); F.soft(0, 0.33, D / 2, W - 0.06, 0.11, D - 0.06, P.linen, 0.035);
    F.soft(side * 0.83, 0.43, D / 2, 0.42, 0.12, 0.72, i === 1 ? 0xb3a684 : P.ivory, 0.05, { rz: 0.06 });
    F.box(0.26, 0.4, D / 2, 1.58, 0.055, D - 0.02, quilt[2], 'fabric'); for (let a = 0; a < 6; a++) for (let b = 0; b < 4; b++) F.box(-0.39 + a * 0.26, 0.455, 0.14 + b * 0.24, 0.25, 0.007, 0.23, quilt[(a + b * (i + 1)) % 3], 'fabric');
    for (let a = 0; a < 6; a++) F.box(-0.39 + a * 0.26, 0.24, D - 0.006, 0.25, 0.2, 0.012, quilt[(a + 1 + i) % 3], 'fabric');
    F.soft(-0.55, 0.45, D / 2, 0.14, 0.05, D - 0.04, P.ivory, 0.02);                                                                                                  // turned-down sheet
    if (i === 1) { F.box(0.3, 0.47, 0.5, 0.24, 0.035, 0.18, CLAY, 'flat', { ry: 0.4 }); F.box(0.31, 0.505, 0.5, 0.2, 0.012, 0.15, PAPER, 'flat', { ry: 0.4 }); }
    if (i === 0) F.soft(0.8, 0.46, 0.5, 0.4, 0.08, 0.5, CREAM, 0.03); if (i === 2) F.rings(0.7, 0.46, 0.5, [[0, 0.36, 0.3], [0.02, 0.36, 0.3], [0.03, 0.19, 0.17], [0.13, 0.16, 0.14]], 0x6b5a38, 'fabric');
    // each has a peg rail and one thing of their own above the bed
    const w = west([24.1, 27.1, 30.1][i]); if (i !== 1) w.box(0, 1.2, 0.03, 1.5, 0.08, 0.035, WOOD, 'planks');
    if (i === 0) { w.picture(0, 1.72, 0.9, 0.72, WOOD, 0xc0b28a, [[0.4, 0.6, 0.2, 0.8, SAGE], [0.26, 0.74, 0.4, 0.6, SAGE], [0.08, 0.92, 0.06, 0.1, CLAY], [0.08, 0.92, 0.9, 0.94, CLAY]]); for (const s of [-1, 1]) w.picture(s * 0.72, 1.7, 0.34, 0.42, P.oak, 0x8f8870, [[0.25, 0.75, 0.1, 0.55, s < 0 ? NAVY : ROSE], [0.35, 0.65, 0.5, 0.82, 0xa88a6c]]); }
    if (i === 2) { w.picture(0, 1.74, 1.3, 0.76, P.oak, 0xc0b28a); for (let a = 0; a < 4; a++) { const u = -0.42 + a * 0.28, c = [SAGE, 0x7a6b34, 0x55603f, HONEY][a]; w.box(u, 1.5, 0.056, 0.014, 0.46, 0.004, c); for (let b = 0; b < 4; b++) for (const s of [-1, 1]) w.patch(u + s * 0.045, 1.62 + b * 0.09, 0.056, 0.08, 0.035, c, 'flat', s * 0.6); } }
  });
  // The student's drawings, on a cork board over the middle cot.
  const pin = west(27.1); pin.box(0, 1.3, 0.025, 1.7, 0.95, 0.025, 0x6d5638, 'grunge'); for (const y of [1.27, 2.22]) pin.box(0, y, 0.03, 1.78, 0.05, 0.05, WOOD, 'planks');
  for (const [u, y, w, h, c, d, t] of [[-0.55, 1.9, 0.4, 0.5, 0xb7ad92, NAVY, 0.03], [-0.05, 1.95, 0.44, 0.36, 0xa8a48e, CLAY, -0.04], [0.5, 1.9, 0.42, 0.52, 0xb7ad92, SAGE, 0.02], [-0.1, 1.53, 0.34, 0.38, 0xc0b28a, HONEY, 0.05], [0.42, 1.46, 0.4, 0.28, 0xa8a48e, PLUM, -0.03], [-0.55, 1.45, 0.36, 0.26, 0xc0b28a, ROSE, -0.02]] as const) { pin.patch(u, y, 0.042, w, h, c, 'flat', t); pin.patch(u, y - h * 0.12, 0.045, w * 0.56, h * 0.42, d, 'flat', t); pin.patch(u + w * 0.12, y + h * 0.24, 0.046, w * 0.2, h * 0.16, HONEY, 'flat', t); }

  // ---- medicine cupboard: glazed doors, bottles in rows, a green cross
  {
    const { F, W, D, H } = get('medicine cupboard')[0], C = 0xb3a684;
    F.box(0, 0, D / 2 - 0.02, W - 0.08, 0.1, D - 0.08, WOOD, 'planks'); F.box(0, 0.1, 0.02, W, H - 0.1, 0.04, C, 'planks'); for (const u of [-W / 2 + 0.03, 0, W / 2 - 0.03]) F.box(u, 0.1, D / 2 - 0.02, 0.055, H - 0.1, D - 0.05, C, 'planks');
    F.box(0, H - 0.06, D / 2, W, 0.06, D, 0x8f8462, 'planks'); F.box(0, 0.1, D / 2 - 0.02, W, 0.05, D - 0.05, C, 'planks');
    for (const s of [-1, 1]) {
      const c = s * W / 4; F.box(c, 0.14, D - 0.03, W / 2 - 0.05, 0.5, 0.03, 0x9d9270, 'planks'); F.box(c - s * 0.3, 0.36, D - 0.01, 0.03, 0.1, 0.02, P.brass);
      for (let r = 0; r < 3; r++) { const y = 0.68 + r * 0.35; F.box(c, y, D / 2 - 0.03, W / 2 - 0.06, 0.03, D - 0.12, 0x8f8462, 'planks'); for (let i = 0; i < 5; i++) if ((i + r * 2 + (s > 0 ? 1 : 0)) % 6) F.bottle(c - 0.28 + i * 0.14, y + 0.03, 0.36, 0.17 + ((i * 3 + r) % 3) * 0.035, [0x5a3f2a, 0x4d6a54, 0x8c9285, 0x46505a][(i + r) % 4]); }
      for (const u of [c - W / 4 + 0.05, c + W / 4 - 0.05]) F.box(u, 0.68, D - 0.03, 0.05, H - 0.76, 0.03, 0x9d9270, 'planks'); for (const y of [0.66, 1.17, H - 0.12]) F.box(c, y, D - 0.03, W / 2 - 0.04, 0.045, 0.03, 0x9d9270, 'planks');
    }
    F.box(0, H - 0.4, D - 0.012, 0.2, 0.06, 0.012, 0x3f6a4c); F.box(0, H - 0.47, D - 0.012, 0.06, 0.2, 0.012, 0x3f6a4c); k.folded(20.4, H, 32.65, 0.4, 0.5, [P.ivory, CREAM, P.ivory], 3, 0.07); F.box(-0.4, H, 0.3, 0.4, 0.22, 0.3, 0x75603f); F.box(-0.4, H + 0.1, 0.452, 0.14, 0.04, 0.006, 0x3f6a4c);
  }

  // ---- water cooler, refilled by the jug from 3D
  {
    const { F, W, D } = get('water cooler')[0], v = D / 2;
    F.box(0, 0, v, W - 0.06, 0.08, D - 0.08, INK); F.box(0, 0.08, v, W, 0.78, D, 0xa59c80, 'grunge'); F.box(0, 0.86, v, W - 0.04, 0.05, D - 0.04, 0x857c62); F.box(0, 0.5, D - 0.02, 0.44, 0.2, 0.045, 0x3b3f3d); for (const s of [-1, 1]) { F.box(s * 0.1, 0.62, D - 0.01, 0.05, 0.06, 0.02, s < 0 ? NAVY : CLAY); } F.box(0, 0.49, D - 0.005, 0.4, 0.025, 0.01, P.steel);
    F.cyl(0, 0.9, v, 0.1, 0.06, 0x5f7f8c, 'flat', 'y', 12, 0.22); F.cyl(0, 0.96, v, 0.23, 0.31, 0x6f909c, 'flat', 'y', 14); for (const y of [1.02, 1.16]) F.cyl(0, y, v, 0.238, 0.03, 0x587884, 'flat', 'y', 14); F.cyl(0, 1.27, v, 0.23, 0.06, 0x6f909c, 'flat', 'y', 14, 0.12); F.cyl(0, 0.965, v, 0.234, 0.05, 0x3f6474, 'flat', 'y', 14);
    F.patch(0, 0.3, D + 0.003, 0.34, 0.24, PAPER); for (let i = 0; i < 3; i++) F.patch(0, 0.37 - i * 0.07, D + 0.006, 0.24, 0.02, 0x5c5647);
  }

  // ---- ration counter and the ledger board above it
  {
    const { F, W, D, H } = get('ration counter')[0];
    F.box(0, 0, D / 2 - 0.03, W - 0.06, 0.09, D - 0.1, DARK); F.box(0, 0.09, D / 2 - 0.02, W, H - 0.14, D - 0.05, WOOD, 'planks'); F.box(0, H - 0.05, D / 2, W, 0.05, D, P.oak, 'planks');
    for (let i = 0; i < 4; i++) { const u = (i - 1.5) * 0.76; F.box(u, 0.14, D - 0.035, 0.7, 0.68, 0.03, i % 2 ? 0x7a6040 : 0x6f7a5a, 'planks'); F.box(u, 0.2, D - 0.018, 0.54, 0.44, 0.012, i % 2 ? 0x6b5236 : 0x5f6a4c, 'planks'); F.box(u, 0.72, D - 0.012, 0.16, 0.03, 0.02, P.brass); }
    for (let r = 0; r < 3; r++) for (let i = 0; i < 5 - r; i++) F.tin(-1.36 + r * 0.065 + i * 0.13, H + r * 0.12, 0.2, 0.115, 0.058, P.steel, [CLAY, SAGE, HONEY, NAVY][(i + r * 2) % 4]);
    for (let i = 0; i < 3; i++) F.soft(-0.42 + i * 0.27, H, 0.22, 0.25, 0.3 - i * 0.05, 0.24, [CREAM, 0xa39572, CREAM][i], 0.07); F.patch(-0.42, H + 0.15, 0.345, 0.13, 0.1, CLAY);
    F.box(0.62, H, 0.24, 0.4, 0.09, 0.3, INK); for (const s of [-1, 1]) F.wheel(0.62 + s * 0.1, H + 0.1, 0.24, 0.04, 0.01, P.steel, 'v', 8); F.cyl(0.62, H + 0.1, 0.24, 0.13, 0.17, 0x7a5138, 'flat', 'y', 12); F.cyl(0.62, H + 0.27, 0.24, 0.135, 0.02, INK, 'flat', 'y', 12); F.box(0.62, H + 0.29, 0.24, 0.05, 0.03, 0.03, INK);   // pot on the camp stove
    F.rings(1.02, H, 0.26, [[0, 0.18, 0.18], [0.12, 0.2, 0.2], [0.17, 0.1, 0.1]], SAGE); F.beam([1.1, H + 0.1, 0.26], [1.2, H + 0.16, 0.26], 0.03, SAGE);
    F.box(0.05, H, 0.52, 0.42, 0.025, 0.24, P.ply, 'planks'); F.soft(0, H + 0.025, 0.52, 0.24, 0.11, 0.14, 0x8a6236, 0.05); F.box(0.17, H + 0.025, 0.52, 0.02, 0.012, 0.2, P.steel);
    for (let i = 0; i < 3; i++) F.rings(1.36, H + i * 0.035, 0.3, [[0, 0.1, 0.1], [0.05, 0.19, 0.19]], i % 2 ? CREAM : P.ivory); candle(F, -0.85, H, 0.52, 0.09); for (let i = 0; i < 3; i++) F.mug(0.95 + i * 0.16, H, 0.55, [NAVY, CREAM, CLAY][i]);
    const w = north(29.15); w.picture(0, 1.66, 2.5, 0.86, WOOD, 0x35403a);                                                                                          // one row a neighbour, crossed off by the day
    for (let r = 0; r < 4; r++) { const y = 1.94 - r * 0.18; w.patch(-0.98, y, 0.05, 0.3 - (r % 2) * 0.07, 0.05, [CREAM, HONEY, CHALK, 0x7d8a66][r]); for (let c = 0; c < 9; c++) { w.patch(-0.62 + c * 0.195, y, 0.05, 0.15, 0.13, 0x4a5650); if (c < 7 - (r === 3 ? 4 : 0)) w.patch(-0.62 + c * 0.195, y, 0.053, 0.13, 0.02, [CREAM, HONEY, CHALK, 0x7d8a66][r], 'flat', 0.7); } }
    w.box(0, 2.2, 0.12, 2.9, 0.04, 0.22, P.oak, 'planks'); for (const s of [-1, 1]) w.box(s * 1.2, 2.08, 0.09, 0.05, 0.12, 0.14, WOOD, 'planks'); for (let i = 0; i < 13; i++) { const u = -1.32 + i * 0.22; if (i % 4 === 3) w.rings(u, 2.24, 0.12, [[0, 0.1, 0.1], [0.08, 0.15, 0.15], [0.17, 0.08, 0.08], [0.2, 0.1, 0.1]], CLAY); else { w.cyl(u, 2.24, 0.12, 0.06, 0.15, [0x8a6236, 0x6b7a50, 0xa39572][i % 3], 'flat', 'y', 8); w.cyl(u, 2.39, 0.12, 0.062, 0.025, P.brass, 'flat', 'y', 8); } }
  }

  // ---- tool locker, east wall
  {
    const { F, W, D, H } = get('tool locker')[0], G = 0x55604c;
    F.box(0, 0, D / 2 - 0.03, W - 0.06, 0.09, D - 0.08, INK); F.box(0, 0.09, D / 2 - 0.02, W, H - 0.09, D - 0.05, 0x434d3e, 'grunge');
    for (let i = 0; i < 3; i++) { const u = (i - 1) * 0.765; F.box(u, 0.13, D - 0.035, 0.72, H - 0.18, 0.03, G, 'grunge'); for (const y of [0.28, 0.34, 1.68, 1.74]) F.patch(u, y, D - 0.018, 0.4, 0.028, INK); F.box(u + 0.28, 0.92, D - 0.015, 0.04, 0.17, 0.025, P.steel); F.patch(u - 0.05, 1.45, D - 0.018, 0.26, 0.14, [PAPER, HONEY, PAPER][i], 'flat', [0.02, -0.03, 0.05][i]); }
    F.patch(-0.05, 1.1, D - 0.018, 0.3, 0.36, 0x8f8870); F.patch(-0.05, 1.06, D - 0.016, 0.18, 0.2, SAGE); F.box(0.6, H, 0.3, 0.7, 0.24, 0.36, 0x7a5a38, 'planks'); F.soft(-0.5, H, 0.32, 0.8, 0.2, 0.4, NAVY, 0.07);
  }

  // ---- padded bench under the great quilt, which holds a square from every flat
  {
    const { F, W, D, H } = get('padded bench')[0];
    F.box(0, 0, D / 2, W - 0.08, 0.08, D - 0.1, DARK); F.box(0, 0.08, D / 2, W, 0.3, D - 0.02, WOOD, 'planks'); for (let i = 0; i < 3; i++) F.box((i - 1) * 1.08, 0.12, D - 0.005, 0.98, 0.22, 0.01, 0x6b4a32, 'planks');
    F.box(0, 0.38, 0.05, W, H - 0.4, 0.09, WOOD, 'planks'); for (const s of [-1, 1]) { F.box(s * (W / 2 - 0.05), 0.38, D / 2, 0.1, 0.3, D - 0.04, WOOD, 'planks'); F.box(s * (W / 2 - 0.06), 0.68, D / 2, 0.12, 0.05, D, P.oak, 'planks'); }
    for (let i = 0; i < 3; i++) { F.soft((i - 1) * 1.05, 0.38, D / 2 + 0.06, 1.03, 0.15, D - 0.16, [CLAY, 0x8a4f36, CLAY][i], 0.055); F.soft((i - 1) * 1.05, 0.5, 0.17, 1.0, H - 0.52, 0.16, [0x8a4f36, CLAY, 0x8a4f36][i], 0.06); }
    F.soft(-1.3, 0.53, 0.33, 0.44, 0.36, 0.15, CREAM, 0.06, { rx: -0.25 }); F.soft(1.3, 0.53, 0.33, 0.42, 0.38, 0.15, SAGE, 0.06, { rx: -0.25 }); F.soft(0.8, 0.53, 0.55, 0.5, 0.08, 0.5, HONEY, 0.03); F.box(-0.1, 0.53, 0.6, 0.26, 0.04, 0.19, NAVY, 'flat', { ry: 0.3 });
    const w = east(27.7); w.cyl(0, 2.4, 0.06, 0.025, 3.2, P.oak, 'planks', 'u', 6); w.box(0, 1.12, 0.035, 3.0, 1.28, 0.03, PLUM, 'fabric');
    for (let c = 0; c < 9; c++) for (let r = 0; r < 4; r++) { const u = (c - 4) * 0.325, y = 1.17 + r * 0.3, a = CLOTH[(c * 2 + r * 5 + (c * r) % 2) % 6], b = CLOTH[(c * 2 + r * 5 + 3) % 6]; w.box(u, y, 0.053, 0.305, 0.28, 0.008, a, 'fabric'); if ((c + r) % 2) w.box(u, y + 0.055, 0.058, 0.17, 0.17, 0.006, b, 'fabric', { rz: Math.PI / 4 }); else { w.box(u, y + 0.1, 0.058, 0.305, 0.08, 0.004, b, 'fabric'); w.box(u, y, 0.059, 0.08, 0.28, 0.004, b, 'fabric'); } }
  }

  // ---- seed chest with trays of seedlings on its lid
  {
    const { F, W, D, H } = get('seed chest')[0];
    F.box(0, 0, D / 2, W - 0.06, 0.06, D - 0.06, DARK); F.box(0, 0.06, D / 2 - 0.01, W, H - 0.1, D - 0.03, 0x5f6a4c, 'planks'); F.box(0, H - 0.04, D / 2, W, 0.04, D, P.oak, 'planks');
    for (let c = 0; c < 5; c++) for (let r = 0; r < 3; r++) { const u = (c - 2) * 0.31, y = 0.09 + r * 0.155; F.box(u, y, D - 0.018, 0.285, 0.135, 0.02, (c + r) % 3 ? 0x6f7a5a : 0x7a7a52, 'planks'); F.patch(u, y + 0.08, D - 0.006, 0.13, 0.05, PAPER); F.box(u, y + 0.02, D - 0.004, 0.05, 0.02, 0.012, P.brass); }
    for (const s of [-1, 1]) { F.box(s * 0.4, H, 0.34, 0.7, 0.07, 0.42, P.walnut, 'planks'); F.box(s * 0.4, H + 0.06, 0.34, 0.64, 0.018, 0.36, 0x2c2219); for (let i = 0; i < 12; i++) if ((i * 5 + (s > 0 ? 2 : 0)) % 7) { const u = s * 0.4 - 0.24 + (i % 4) * 0.16, v = 0.22 + Math.floor(i / 4) * 0.12; F.box(u, H + 0.078, v, 0.012, 0.07 + (i % 3) * 0.03, 0.012, 0x5f7042); for (const e of [-1, 1]) F.box(u + e * 0.03, H + 0.13 + (i % 3) * 0.03, v, 0.06, 0.01, 0.035, i % 2 ? 0x6f8a4c : 0x5b7a44, 'flat', { rz: e * 0.5 }); } }
    south(36.8).picture(0, 1.68, 0.86, 1.0, P.oak, 0xc0b28a, [[0.47, 0.53, 0.12, 0.7, 0x55603f], [0.24, 0.47, 0.34, 0.44, SAGE], [0.53, 0.76, 0.46, 0.56, SAGE], [0.36, 0.64, 0.68, 0.88, HONEY], [0.44, 0.56, 0.74, 0.82, 0x5a3f2a]]);
  }

  // ---- folded stretcher on two trestles, strapped and ready
  {
    const { F, W, H } = get('folded stretcher')[0];
    for (const u of [-0.72, 0.72]) { for (const s of [-1, 1]) F.beam([u, 0, 0.275 + s * 0.23], [u, 0.72, 0.275 + s * 0.08], 0.055, P.oak, 'planks'); F.box(u, 0.25, 0.275, 0.05, 0.05, 0.36, P.oak, 'planks'); F.box(u, 0.7, 0.275, 0.09, 0.05, 0.42, WOOD, 'planks'); }
    for (const [y, c, k2] of [[0.75, 0x59603f, 0], [0.3, 0x8d7f60, 1]] as const) { for (const s of [-1, 1]) F.cyl(0, y + 0.11, 0.275 + s * 0.13, 0.025, k2 ? 1.9 : W, P.oak, 'planks', 'u', 7); F.soft(0, y, 0.275, k2 ? 1.5 : 1.75, 0.2, 0.25, c, 0.08); for (const u of [-0.45, 0.45]) F.box(u, y - 0.004, 0.275, 0.07, 0.21, 0.262, 0x4b3323); }
    F.soft(0, H - 0.05, 0.275, 0.6, 0.05, 0.24, P.ivory, 0.02);
    south(24.1).picture(0, 1.7, 1.5, 0.9, WOOD, 0xb7ad92, [[0.08, 0.92, 0.12, 0.88, 0x857c62], [0.11, 0.47, 0.56, 0.84, 0xb7ad92], [0.51, 0.89, 0.56, 0.84, 0xc79a58], [0.11, 0.34, 0.16, 0.44, 0xb7ad92], [0.37, 0.58, 0.16, 0.44, 0xb7ad92], [0.61, 0.89, 0.16, 0.44, 0xb7ad92], [0.08, 0.92, 0.485, 0.515, 0x4d6a54]]);
  }

  // ---- the watch: a rota beside the only door, iron brackets for its bar, and every night counted
  const w = south(32.5); w.picture(0, 1.68, 2.2, 1.1, WOOD, 0x35403a); for (let c = 0; c < 7; c++) for (let r = 0; r < 4; r++) w.patch(-0.62 + c * 0.25, 1.98 - r * 0.2, 0.05, 0.21, 0.16, [ROSE, NAVY, 0x6f7c5c][(c + r) % 3]); for (let r = 0; r < 4; r++) { w.patch(-0.9, 1.98 - r * 0.2, 0.05, 0.12, 0.12, CHALK); w.patch(-0.9, 1.98 - r * 0.2 + 0.02, 0.053, 0.014, 0.05, INK); w.patch(-0.88, 1.98 - r * 0.2, 0.053, 0.05, 0.014, INK, 'flat', r * 0.8); } w.patch(0.38, 1.38, 0.054, 0.25, 0.03, HONEY);
  south(26.5).tally(-0.62, 2.0, 57, 0x4a3426, 0.17, 0.018, 5);
  const door = south(29); for (const y of [0.75, 1.35]) for (const s of [-1, 1]) { door.box(s * 0.84, y, 0.06, 0.12, 0.13, 0.06, INK); door.box(s * 0.84, y, 0.1, 0.12, 0.04, 0.03, INK); }
  door.box(0, 2.42, 0.035, 1.5, 0.2, 0.03, WOOD, 'planks'); door.word('3B', 0, 2.52, 0.054, 0.09, 0.13, CREAM);
  boarded(south(34.8), 0, 1.25, 1.1, 0.85, P.oak, 0); boarded(north(36.2), 0, 1.25, 1.3, 0.85, P.oak, 2);
  east(24.3).picture(0, 1.72, 1.9, 1.0, P.oak, 0x8f8a62, [[0.03, 0.97, 0.04, 0.36, 0x5d654a], [0.03, 0.97, 0.36, 0.44, 0x7a7a52], [0.34, 0.66, 0.3, 0.8, 0xa8745a], [0.4, 0.47, 0.42, 0.56, CREAM], [0.53, 0.6, 0.42, 0.56, CREAM], [0.47, 0.53, 0.3, 0.46, WOOD], [0.8, 0.88, 0.7, 0.84, 0xcdb26a]]);

  // Bunting cut from the same cloth, hung flat along the two long walls under the ceiling edge.
  for (const f of [north(29), south(29)]) { f.box(0, 2.745, 0.028, 17.5, 0.014, 0.012, WOOD); for (let i = 0; i < 48; i++) { const u = (i - 23.5) * 0.36; if (f.face === '+z' && Math.abs(u) < 0.8) continue; if (f.face === '-z' && (Math.abs(u - 4.5) < 1.45 || Math.abs(u + 4.5) < 1.45)) continue; pennant(f, u, 2.745, 0.26, 0.22, CLOTH[i % 6]); } }
  // Nightlights on the ceiling circuit, over the cots and the bench.
  for (const [x, z, face] of [[20.1, 22.55, '+x'], [20.1, 31.7, '+x'], [37.9, 30.2, '-x']] as const) { const f = frame(k, face, x, z), [a, b] = f.at(0, 0.12); f.box(0, 1.72, 0.03, 0.1, 0.2, 0.05, P.brass); L.box(a - 0.08, a + 0.08, 1.82, 2.0, b - 0.08, b + 0.08, power, false); f.box(0, 2.0, 0.12, 0.18, 0.02, 0.18, P.brass); }
  for (const x of [24.5, 33.5]) curtains(north(x), CLAY, P.brass, { band: HONEY });
  ground(k, 28.35, 29.65, 22.0, 22.3, WOOD, 'planks', 0.012);
}
