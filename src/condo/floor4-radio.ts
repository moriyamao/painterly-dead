import * as THREE from 'three';
import { mat } from '../materials';
import type { Level } from '../level';
import type { FloorPlan } from './plan';
import { doorTrim } from '../interiors/common';
import { BRASS, INK, IVORY, OAK, P, Piece, SOOT, WALNUT, course, deskLamp, drapes, floorQuad, piece, power, upper, uprights, walls, type Shell } from './floor4-parts';

const FELT = 0x86693f, UMBER = 0x40332b, ENAMEL = 0x46504a, ENAMEL_DARK = 0x2f3734, HIDE = 0x6f4a35, CORK = 0x75603f, AMBER = 0x9c7434, WIRE = 0x1f2021, FRAME = 0x33261d;

/**
 * 4A, the radio room. x 2.1..19.9, z 22.1..33.9. Dominant: tan sound panels over umber, black and grey-green enamel.
 * Signature: the broadcast console, two brass tuning wheels either side of a green dial that never went out.
 */
export function furnishRadioRoom(L: Level, plan: FloorPlan) {
  const k = L.kit, room: Shell = { x0: 2.1, x1: 19.9, z0: 22.1, z1: 33.9, gaps: { S: [[10.2, 11.8]] } };
  for (const [axis, inner, into, a, b, gaps] of walls(room)) k.dado(axis, inner, into, a, b, gaps, UMBER, FRAME, 0.8);
  upper(L, room, 0.85, FELT, 'fabric'); uprights(L, room, 1.2, 0.05, 0.86, 2.62, 0.018, 0x4b3b26);
  for (const y of [1.44, 2.03]) course(L, room, y, y + 0.03, 0.016, 0x4b3b26, 'flat');
  course(L, room, 2.62, 2.68, 0.03, FRAME, 'planks'); course(L, room, 2.68, 3, 0.016, 0x74674a); course(L, room, 2.9, 3, 0.07, FRAME, 'planks');
  doorTrim(k, 'x', 22.1, 1, 11, 1.4, FRAME);

  // Linoleum in one-metre squares, one step apart, inside a plain border.
  floorQuad(L, 11, 28, 17.8, 11.8, 0x332f2b, 'grunge', 0.006);
  for (let i = 0; i < 17; i++) for (let j = 0; j < 11; j++) floorQuad(L, 3 + i, 23 + j, 0.985, 0.985, (i + j) % 2 ? 0x50463a : 0x453f37, 'grunge', 0.01);

  broadcastConsole(L, plan);
  operatorChair(L, plan);
  receiverRack(L, plan);
  loggingDesk(L, plan);
  terminalStand(L, plan);
  batteryCase(L, plan);
  relayBench(L, plan);
  coilDrum(L, plan);
  waitingBench(L, plan);

  // Blackout curtains, and the microphone the room is named for, clamped to the sill and aimed at the courtyard.
  const north = [6.5, 15.5].map((x) => new Piece(L, '-z', x, 33.9)), west = new Piece(L, '+x', 2.1, 28);
  for (const w of [...north, west]) drapes(w, 0x5b553c, FRAME);
  west.box(0, 1, 0.04, 0.2, 0.03, 0.12, SOOT); west.rod([0, 1.03, 0.06], [0, 1.24, 0.09], 0.03, BRASS); west.cyl(0, 1.3, 0.09, 0.075, 0.13, 'v', SOOT); west.hoop(0, 1.3, 0.09, 0.085, 0.012, BRASS, 12);
  west.cable([0, 1.02, 0.09], [1.02, 0.9, 0.05], 0.05, 0.016, WIRE, 4);

  // Cable tray under the ceiling, dropping to the rack and the console.
  const w = new Piece(L, '+x', 2.1, 28);
  w.box(0, 2.72, 0.02, 11.6, 0.03, 0.16, ENAMEL_DARK); for (const v of [0.04, 0.08, 0.13]) w.box(0, 2.75, v, 11.6, 0.03, 0.03, WIRE);
  for (const u of [-5.2, -4.95, -4.3, -2.3]) w.box(u, 2.1, 0.05, 0.05, 0.64, 0.04, WIRE);
  for (const u of [2.15, 2.23]) w.box(u, 1.32, 0.03, 0.045, 1.42, 0.03, WIRE);

  // District map over the console: every street that used to answer, ringed or struck out.
  const map = new Piece(L, '+x', 2.1, 24.75), blocks: [number, number, number, number, number][] = [];
  for (let i = 0; i < 6; i++) for (let j = 0; j < 3; j++) blocks.push([0.03 + i * 0.16, 0.16 + i * 0.16, 0.05 + j * 0.32, 0.31 + j * 0.32, i === 2 && j === 1 ? 0x6d5a34 : (i * 3 + j) % 4 ? 0x737256 : 0x5b6a64]);
  map.pic(0, 1.9, 1.96, 0.9, FRAME, 0xa3997b, blocks);
  for (const [u, y] of [[-0.62, 2.08], [0.3, 1.66], [0.62, 2.1], [-0.3, 1.68]]) for (const a of [-1, 1]) map.quad(u, y, 0.1, 0.17, 0.028, INK, 'flat', a * 0.78);
  map.hoop(-0.17, 1.9, 0.1, 0.1, 0.012, BRASS, 14);

  // The unanswered calls: one card for each, over the desk that logged them.
  const log = new Piece(L, '-z', 10.5, 33.9);
  log.box(0, 1.2, 0.02, 2.9, 1.16, 0.03, CORK, 'grunge');
  for (const y of [1.16, 2.33]) log.box(0, y, 0.03, 3, 0.06, 0.05, FRAME, 'planks'); for (const u of [-1.47, 1.47]) log.box(u, 1.2, 0.03, 0.06, 1.16, 0.05, FRAME, 'planks');
  for (let r = 0; r < 4; r++) for (let c = 0; c < 11; c++) {
    if (r === 3 && c > 6) continue;
    const u = -1.25 + c * 0.25, y = 2.16 - r * 0.265; log.quad(u, y, 0.04, 0.19, 0.2, (r * 5 + c * 3) % 7 === 0 ? 0xa39675 : 0xb8ad90);
    log.lines(u, y + 0.03, 0.046, 0.14, 0.1, 2, 0x6a6353); log.quad(u, y - 0.055, 0.046, 0.1, 0.022, 0x4a2e27);
  }

  // Three clocks stopped at the same minute.
  const clocks = new Piece(L, '-x', 19.9, 29.65);
  for (const u of [-0.82, 0, 0.82]) {
    clocks.cyl(u, 1.95, 0.04, 0.29, 0.08, 'v', FRAME, 16); clocks.cyl(u, 1.95, 0.085, 0.24, 0.012, 'v', IVORY, 16);
    for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; clocks.quad(u + Math.sin(a) * 0.2, 1.95 + Math.cos(a) * 0.2, 0.095, 0.016, 0.045, INK, 'flat', -a); }
    clocks.quad(u - 0.035, 2, 0.098, 0.03, 0.13, INK, 'flat', 0.6); clocks.quad(u + 0.06, 1.92, 0.1, 0.02, 0.19, INK, 'flat', -2.05);
    clocks.box(u, 1.48, 0.02, 0.36, 0.08, 0.02, BRASS);
  }
  // Licence and two portraits of announcers over the waiting bench; the quiet lamp over the door.
  const s = new Piece(L, '+z', 6.4, 22.1);
  s.pic(0, 1.75, 0.7, 0.9, FRAME, IVORY, [[0.3, 0.7, 0.74, 0.88, BRASS], [0.14, 0.86, 0.58, 0.62, INK], [0.14, 0.86, 0.46, 0.49, 0x77705c], [0.14, 0.8, 0.36, 0.39, 0x77705c], [0.14, 0.84, 0.26, 0.29, 0x77705c], [0.6, 0.84, 0.08, 0.18, HIDE]]);
  for (const u of [-0.82, 0.82]) s.pic(u, 1.75, 0.6, 0.76, FRAME, 0x8b8168, [[0.12, 0.88, 0.05, 0.4, 0x3f403b], [0.33, 0.67, 0.36, 0.78, u < 0 ? 0xa9997a : 0x7d6b54], [0.3, 0.7, 0.68, 0.84, 0x2f2b26], [0.44, 0.56, 0.05, 0.4, IVORY]]);
  const door = new Piece(L, '+z', 11, 22.1);
  door.box(0, 2.4, 0.06, 0.74, 0.22, 0.1, SOOT); door.quad(0, 2.51, 0.115, 0.62, 0.13, 0x4e2c27); for (const u of [-0.18, 0, 0.18]) door.quad(u, 2.51, 0.12, 0.09, 0.05, 0x8a7a60);
  // Notices to operators on the long empty wall: one frame, one row of headphone hooks.
  const e = new Piece(L, '+z', 15.2, 22.1);
  e.box(0, 1.55, 0.03, 2.2, 0.14, 0.05, OAK, 'planks');
  for (let i = 0; i < 5; i++) { const u = (i - 2) * 0.44; e.box(u, 1.6, 0.08, 0.03, 0.03, 0.09, BRASS); if (i === 3) continue; e.hoop(u, 1.5, 0.09, 0.11, 0.014, SOOT, 12); for (const d of [-0.11, 0.11]) e.cyl(u + d, 1.42, 0.09, 0.05, 0.05, 'u', ENAMEL, 8); }
  e.pic(0, 2.08, 1.5, 0.5, FRAME, 0x5b6a64, [[0.05, 0.95, 0.12, 0.2, 0x8a8672], [0.05, 0.7, 0.36, 0.44, 0x8a8672], [0.05, 0.86, 0.6, 0.68, 0x8a8672]]);
}

function broadcastConsole(L: Level, plan: FloorPlan) {
  const { s } = piece(L, plan, 'broadcast console'), front = 0.46;
  // Two drawer pedestals, a modesty panel, and a bench top with a rounded lip.
  for (const i of [-1, 1]) {
    s.box(i * 0.9, 0, 0.49, 0.62, 0.08, 0.86, SOOT); s.box(i * 0.9, 0.08, 0.48, 0.68, 0.62, 0.92, WALNUT, 'planks');
    for (let r = 0; r < 3; r++) { s.box(i * 0.9, 0.12 + r * 0.19, 0.945, 0.6, 0.17, 0.02, 0x5b4029, 'planks'); s.box(i * 0.9, 0.19 + r * 0.19, 0.962, 0.18, 0.03, 0.02, BRASS); }
  }
  s.box(0, 0.08, 0.12, 1.2, 0.62, 0.05, 0x33241a, 'planks'); s.box(0, 0.7, 0.5, 2.5, 0.05, 1, OAK, 'planks'); s.box(0, 0.75, 0.5, 2.46, 0.02, 0.96, ENAMEL_DARK, 'grunge');
  // Upright cabinet, brass-trimmed.
  s.box(0, 0.77, 0.21, 2.5, 0.49, 0.42, WALNUT, 'planks'); s.box(0, 1.26, 0.23, 2.5, 0.06, 0.46, OAK, 'planks'); s.box(0, 1.235, 0.445, 2.44, 0.018, 0.03, BRASS);
  s.box(0, 0.79, 0.43, 2.38, 0.44, 0.03, ENAMEL, 'grunge'); s.box(0, 0.79, 0.445, 0.56, 0.44, 0.03, SOOT);
  // The dial: a lit green face behind brass, two scales and a needle.
  const [x, z] = s.at(0, front + 0.012), face = new THREE.Mesh(new THREE.CircleGeometry(0.185, 28), mat(0x24563a, 'none', 0x3fbf74, 0.62));
  face.position.set(x, 1.01, z); face.rotation.y = s.ry; L.group.add(face);
  s.hoop(0, 1.01, front + 0.015, 0.2, 0.024, BRASS, 28);
  for (let i = 0; i <= 12; i++) { const a = (i / 12 - 0.5) * 3.7, r = i % 3 ? 0.155 : 0.145; s.quad(Math.sin(a) * r, 1.01 + Math.cos(a) * r, front + 0.018, i % 3 ? 0.009 : 0.016, i % 3 ? 0.026 : 0.05, 0x10281c, 'flat', -a); }
  s.box(0.035, 1.0, front + 0.022, 0.014, 0.15, 0.006, 0x10180f, 'flat', { rz: -0.5 }); s.cyl(0, 1.01, front + 0.024, 0.024, 0.02, 'v', BRASS, 8);
  // Two tuning wheels on graduated plates. They stand proud of the panel so the hand has room.
  for (const i of [-1, 1]) {
    const u = i * 0.56;
    s.cyl(u, 1.01, front - 0.005, 0.218, 0.02, 'v', IVORY, 24); s.cyl(u, 1.01, front + 0.006, 0.165, 0.012, 'v', ENAMEL_DARK, 24);
    for (let j = 0; j < 24; j++) { const a = j * Math.PI / 12; s.quad(u + Math.sin(a) * 0.194, 1.01 + Math.cos(a) * 0.194, front + 0.008, 0.008, j % 6 ? 0.02 : 0.036, INK, 'flat', -a); }
    s.cyl(u, 1.01, front + 0.05, 0.024, 0.09, 'v', SOOT, 8);
    s.wheel(u, 1.01, front + 0.09, 0.176, 0.021, BRASS, 5, 24, 0.3 * i); s.cyl(u, 1.01, front + 0.12, 0.05, 0.03, 'v', 0xc1a35c, 12);
    s.cyl(u + 0.13 * i, 1.14, front + 0.135, 0.024, 0.075, 'v', SOOT, 8);
    // Outer panel: a pair of meters over a slatted loudspeaker.
    for (const d of [-0.1, 0.1]) { s.box(i * 0.98 + d, 1.075, front - 0.005, 0.17, 0.12, 0.02, SOOT); s.quad(i * 0.98 + d, 1.14, front + 0.008, 0.14, 0.085, 0xb5a67c); s.quad(i * 0.98 + d - 0.02, 1.125, front + 0.012, 0.01, 0.06, INK, 'flat', 0.5); }
    s.box(i * 0.98, 0.81, front - 0.006, 0.36, 0.22, 0.02, SOOT); for (let j = 0; j < 5; j++) s.box(i * 0.98, 0.825 + j * 0.041, front + 0.01, 0.33, 0.018, 0.016, 0x77694a);
    for (let j = 0; j < 3; j++) s.cyl(i * 0.285, 0.9 + j * 0.11, front + 0.004, 0.018, 0.03, 'v', j === 1 ? AMBER : 0x59605a, 8);
  }
  // Sloped control deck: faders, key switches and buttons, then the things left on it.
  s.box(0, 0.765, 0.71, 1.5, 0.07, 0.36, ENAMEL, 'grunge', { rx: 0.14 }); 
  for (let j = 0; j < 12; j++) { const u = -0.61 + j * 0.111; s.box(u, 0.837, 0.7, 0.014, 0.006, 0.26, SOOT, 'flat', { rx: 0.14 }); s.box(u, 0.84, 0.64 + ((j * 7) % 5) * 0.03, 0.06, 0.035, 0.035, j % 4 === 3 ? AMBER : IVORY, 'flat', { rx: 0.14 }); }
  for (let j = 0; j < 14; j++) s.box(-0.65 + j * 0.1, 0.78, 0.915, 0.05, 0.02, 0.03, j % 5 === 2 ? AMBER : 0x8a8672);
  s.box(-0.98, 0.77, 0.74, 0.4, 0.035, 0.32, 0x4f3a2c); s.box(-0.98, 0.805, 0.74, 0.36, 0.02, 0.29, IVORY); s.box(-0.98, 0.826, 0.74, 0.01, 0.002, 0.29, 0x77705c); s.box(-0.8, 0.826, 0.76, 0.012, 0.012, 0.18, SOOT, 'flat', { ry: 0.25 });
  // Desk microphone, turned away from the chair.
  s.cyl(0.98, 0.785, 0.74, 0.09, 0.03, 'y', SOOT, 12); s.box(0.98, 0.8, 0.74, 0.022, 0.17, 0.022, BRASS); s.cyl(0.98, 1.03, 0.74, 0.055, 0.13, 'y', 0x59605a, 10); for (let j = 0; j < 4; j++) s.cyl(0.98, 0.985 + j * 0.03, 0.74, 0.06, 0.01, 'y', SOOT, 10); s.cyl(0.98, 1.1, 0.74, 0.06, 0.02, 'y', BRASS, 10);
}

function operatorChair(L: Level, plan: FloorPlan) {
  const { s, w, d, h } = piece(L, plan, 'operator chair');
  s.cyl(0, 0.24, d / 2, 0.045, 0.36, 'y', 0x59605a, 8); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + 0.785; s.rod([0, 0.09, d / 2], [Math.sin(a) * 0.36, 0.05, d / 2 + Math.cos(a) * 0.36], 0.055, SOOT); }
  s.box(0, 0.42, d / 2 + 0.02, w - 0.08, 0.05, d - 0.08, WALNUT, 'planks'); s.soft(0, 0.46, d / 2 + 0.03, w - 0.12, 0.09, d - 0.12, HIDE, 0.035);
  for (const u of [-1, 1]) { s.box(u * (w / 2 - 0.06), 0.45, 0.05, 0.05, h - 0.47, 0.05, WALNUT, 'planks'); s.box(u * (w / 2 - 0.04), 0.7, d / 2, 0.06, 0.04, d - 0.1, WALNUT, 'planks'); s.box(u * (w / 2 - 0.05), 0.46, d - 0.12, 0.04, 0.24, 0.04, WALNUT, 'planks'); }
  s.soft(0, 0.66, 0.065, w - 0.18, 0.4, 0.08, HIDE, 0.03); s.box(0, h - 0.07, 0.05, w - 0.04, 0.07, 0.07, WALNUT, 'planks');
}

/** Four bays of equipment. Each bay is a list of units from the bottom: [what, height]. */
function receiverRack(L: Level, plan: FloorPlan) {
  const { s, w, d, h } = piece(L, plan, 'receiver rack'), f = d - 0.06, bay = (w - 0.1) / 4;
  s.box(0, 0, d / 2 - 0.02, w - 0.04, 0.1, d - 0.06, SOOT); s.box(0, 0.1, d / 2 - 0.05, w - 0.06, h - 0.16, d - 0.12, 0x2b2f2e, 'grunge'); s.box(0, h - 0.07, d / 2, w, 0.07, d, ENAMEL_DARK, 'grunge');
  for (let i = 0; i <= 4; i++) s.box(-w / 2 + 0.03 + i * (w - 0.06) / 4, 0.06, d / 2 + 0.01, 0.06, h - 0.12, d - 0.02, ENAMEL_DARK, 'grunge');
  const plans: [string, number][][] = [
    [['vent', 0.3], ['patch', 0.44], ['knobs', 0.26], ['meters', 0.36], ['lamps', 0.16], ['vent', 0.34]],
    [['reel', 0.74], ['knobs', 0.26], ['meters', 0.36], ['valves', 0.3], ['blank', 0.2]],
    [['reel', 0.74], ['knobs', 0.26], ['meters', 0.36], ['valves', 0.3], ['blank', 0.2]],
    [['vent', 0.3], ['patch', 0.44], ['knobs', 0.26], ['meters', 0.36], ['lamps', 0.16], ['vent', 0.34]]];
  plans.forEach((units, b) => {
    const c = -w / 2 + 0.05 + bay * (b + 0.5), bw = bay - 0.07; let y = 0.12;
    for (const [what, uh] of units) {
      const m = y + uh / 2; s.box(c, y + 0.006, f - 0.012, bw, uh - 0.014, 0.04, what === 'valves' ? 0x171818 : what === 'blank' || what === 'vent' ? 0x3b4440 : ENAMEL, 'grunge');
      const v = f + 0.01;
      if (what === 'vent') for (let i = 0; i < 5; i++) s.quad(c, y + uh * (i + 0.8) / 5.6, v, bw - 0.16, 0.022, SOOT);
      if (what === 'knobs') for (let i = 0; i < 4; i++) { s.cyl(c + (i - 1.5) * bw / 4.4, m - 0.02, v + 0.02, i === 1 ? 0.06 : 0.042, 0.05, 'v', SOOT, 10); s.quad(c + (i - 1.5) * bw / 4.4, m + 0.075, v, 0.07, 0.018, IVORY); }
      if (what === 'meters') for (const i of [-1, 1]) { s.box(c + i * bw / 4, y + 0.09, v + 0.005, bw / 2 - 0.08, uh - 0.15, 0.025, SOOT); s.quad(c + i * bw / 4, m + 0.03, v + 0.02, bw / 2 - 0.12, uh - 0.22, 0xa99b76); s.quad(c + i * bw / 4 - 0.03 * i, m + 0.02, v + 0.023, 0.012, 0.1, INK, 'flat', i * 0.6); s.quad(c + i * bw / 4, y + 0.05, v, 0.12, 0.02, IVORY); }
      if (what === 'lamps') for (let i = 0; i < 6; i++) s.cyl(c + (i - 2.5) * 0.1, m, v + 0.008, 0.02, 0.02, 'v', i % 3 ? 0x5c5140 : AMBER, 8);
      if (what === 'valves') for (let i = 0; i < 5; i++) { s.cyl(c + (i - 2) * 0.125, m - 0.02, v + 0.012, 0.034, 0.15, 'y', 0x7a6a4e, 8, 'flat', 0.028); s.quad(c + (i - 2) * 0.125, m - 0.03, v + 0.048, 0.02, 0.07, 0xb98a45); }
      if (what === 'patch') { for (let r = 0; r < 4; r++) for (let i = 0; i < 8; i++) s.quad(c + (i - 3.5) * bw / 9, y + 0.1 + r * 0.085, v + 0.002, 0.034, 0.034, SOOT); for (const [p, q, col] of [[-3, 1, HIDE], [-1, 3, 0x5b6a64], [0, 2, AMBER]]) s.cable([c + (p - 0.5) * bw / 9, y + 0.355, v + 0.012], [c + (q - 0.5) * bw / 9, y + 0.185, v + 0.012], 0.12, 0.018, col, 4); }
      if (what === 'reel') { for (const i of [-1, 1]) { s.cyl(c + i * bw / 4, m + 0.12, v + 0.02, 0.155, 0.025, 'v', 0x7f8a8c, 12); s.cyl(c + i * bw / 4, m + 0.12, v + 0.035, i < 0 ? 0.13 : 0.08, 0.012, 'v', 0x3a2a20, 12); s.cyl(c + i * bw / 4, m + 0.12, v + 0.045, 0.035, 0.02, 'v', IVORY, 8); } s.box(c, y + 0.14, v + 0.02, 0.24, 0.1, 0.04, SOOT); for (const i of [-1, 1]) s.rod([c + i * bw / 2.6, m + 0.08, v + 0.04], [c + i * 0.12, y + 0.19, v + 0.04], 0.012, 0x3a2a20); }
      y += uh;
    }
  });
}

function loggingDesk(L: Level, plan: FloorPlan) {
  const { s, w, d, h } = piece(L, plan, 'logging desk');
  s.box(0, h - 0.05, d / 2, w, 0.05, d, OAK, 'planks'); s.box(0, h - 0.045, d / 2 + 0.02, w - 0.5, 0.047, d - 0.18, 0x4c5148, 'fabric');
  for (const i of [-1, 1]) { s.box(i * (w / 2 - 0.36), 0, d / 2 - 0.02, 0.62, 0.07, d - 0.1, SOOT); s.box(i * (w / 2 - 0.36), 0.07, d / 2 - 0.02, 0.68, h - 0.12, d - 0.06, WALNUT, 'planks'); for (let r = 0; r < 3; r++) { s.box(i * (w / 2 - 0.36), 0.11 + r * 0.22, d - 0.045, 0.6, 0.19, 0.02, 0x5f442c, 'planks'); s.box(i * (w / 2 - 0.36), 0.19 + r * 0.22, d - 0.028, 0.16, 0.03, 0.02, BRASS); } }
  s.box(0, 0.12, 0.06, w - 1.4, h - 0.2, 0.04, 0x33241a, 'planks'); s.box(0, h - 0.17, d - 0.08, w - 1.44, 0.11, 0.03, WALNUT, 'planks');
  // Ledgers by year, squared up; the paper from the plan lies at u 0.5 (x 10), so the middle right stays clear.
  s.books(-1.42, h, 0.16, 0.86, 0.2, [0x4e3a2b, 0x3f4a44, 0x5c4a30, 0x3a3532], 0.3);
  deskLamp(s, 0, h, 0.2, 0x3f4a3f, power(L, 6.5, 28));
  s.box(-0.55, h, 0.46, 0.5, 0.035, 0.34, 0x4e3a2b); s.box(-0.55, h + 0.035, 0.46, 0.46, 0.015, 0.31, IVORY);
  s.box(1.2, h, 0.32, 0.3, 0.04, 0.22, WALNUT, 'planks'); s.box(1.2, h + 0.06, 0.34, 0.03, 0.02, 0.2, BRASS); s.cyl(1.2, h + 0.085, 0.43, 0.03, 0.03, 'y', SOOT, 8); for (const u of [1.12, 1.28]) s.cyl(u, h + 0.06, 0.25, 0.014, 0.05, 'y', BRASS, 6);
}

function terminalStand(L: Level, plan: FloorPlan) {
  const { s, w, d, h } = piece(L, plan, 'terminal stand');
  // A steel stand, a low back frame of jacks, and three machines: teleprinter between two screens.
  s.box(0, 0.7, d / 2, w, 0.05, d, ENAMEL_DARK, 'grunge'); for (const u of [-1, 0, 1]) { for (const v of [0.05, d - 0.05]) s.box(u * (w / 2 - 0.04), 0, v, 0.07, 0.7, 0.07, 0x59605a); s.box(u * (w / 2 - 0.04), 0.08, d / 2, 0.05, 0.05, d - 0.1, 0x59605a); }
  s.box(0, 0.2, d / 2 - 0.02, w - 0.1, 0.03, d - 0.16, 0x59605a, 'grunge'); for (const u of [-0.95, -0.55, 0.55, 0.95]) s.box(u, 0.23, d / 2 - 0.04, 0.34, 0.26, 0.46, u % 0.95 ? 0x5a4a36 : 0x4b554f, 'grunge');
  s.box(0, 0.75, 0.09, w, h - 0.81, 0.16, WALNUT, 'planks'); s.box(0, h - 0.06, 0.1, w, 0.06, 0.2, OAK, 'planks');
  for (let r = 0; r < 2; r++) for (let i = 0; i < 26; i++) s.quad((i - 12.5) * 0.096, h - 0.12 - r * 0.075, 0.175, 0.034, 0.034, (i * 5 + r * 3) % 11 ? SOOT : AMBER);
  for (const i of [-1, 1]) {
    const u = i * 0.88; s.box(u, 0.75, 0.42, 0.62, 0.46, 0.44, 0x59604f, 'grunge'); s.box(u, 0.81, 0.635, 0.5, 0.36, 0.03, SOOT); s.quad(u - 0.04, 1.0, 0.655, 0.36, 0.26, 0x1c2b26); s.lines(u - 0.05, 1.02, 0.66, 0.28, 0.18, 4, 0x3c5a49);
    for (let j = 0; j < 3; j++) s.cyl(u + 0.2, 0.9 + j * 0.1, 0.655, 0.022, 0.03, 'v', IVORY, 8);
    s.box(u, 0.75, 0.72, 0.56, 0.035, 0.14, 0x46504a, 'grunge'); for (let j = 0; j < 3; j++) s.box(u, 0.785, 0.675 + j * 0.042, 0.48, 0.012, 0.028, 0xa39675);
  }
  s.box(0, 0.75, 0.46, 0.68, 0.2, 0.56, 0x4b554f, 'grunge'); s.box(0, 0.95, 0.36, 0.62, 0.14, 0.32, 0x5d6860, 'grunge'); s.cyl(0, 1.13, 0.3, 0.07, 0.5, 'u', 0xb8ad90, 10); s.box(0, 1.08, 0.46, 0.44, 0.16, 0.006, 0xb8ad90, 'flat', { rx: -0.2 });
  for (let j = 0; j < 3; j++) s.box(0, 0.95 - j * 0.018, 0.57 + j * 0.06, 0.5, 0.016, 0.04, SOOT);
}

function batteryCase(L: Level, plan: FloorPlan) {
  const { s, w, d, h } = piece(L, plan, 'battery case');
  s.box(0, 0, d / 2, w, 0.1, d, WALNUT, 'planks'); s.box(0, 0.1, 0.03, w, h - 0.12, 0.06, WALNUT, 'planks'); for (const i of [-1, 1]) s.box(i * (w / 2 - 0.03), 0.1, d / 2, 0.06, h - 0.24, d, WALNUT, 'planks');
  s.box(0, 0.1, d - 0.03, w - 0.1, 0.14, 0.05, OAK, 'planks'); s.box(0, 0.33, d - 0.03, w - 0.1, 0.05, 0.05, OAK, 'planks');
  for (let r = 0; r < 2; r++) for (let i = 0; i < 5; i++) {
    const u = (i - 2) * 0.25, v = 0.27 + r * 0.38; s.box(u, 0.1, v, 0.21, 0.46, 0.32, 0x5f706a, 'grunge'); s.box(u, 0.12, v + 0.163, 0.17, 0.27, 0.004, 0x37473f); s.box(u, 0.56, v, 0.22, 0.04, 0.33, SOOT);
    for (const e of [-0.06, 0.06]) s.cyl(u + e, 0.63, v, 0.018, 0.07, 'y', e < 0 ? BRASS : 0x7f8a8c, 6); if (i < 4) s.box(u + 0.125, 0.65, v, 0.16, 0.018, 0.03, BRASS);
  }
  for (const i of [-1, 1]) s.box(i * 0.1 - 0.4, 0.6, 0.075, 0.03, 2.1, 0.03, i < 0 ? HIDE : WIRE);
  s.box(-0.4, h + 0.62, 0.04, 0.46, 0.5, 0.06, ENAMEL, 'grunge'); s.box(-0.4, h + 0.82, 0.08, 0.05, 0.2, 0.05, SOOT); s.box(-0.4, h + 0.98, 0.1, 0.24, 0.05, 0.05, BRASS);
}

function relayBench(L: Level, plan: FloorPlan) {
  const { s, w, d, h } = piece(L, plan, 'relay bench');
  s.box(0, h - 0.07, d / 2, w, 0.07, d, OAK, 'planks'); s.box(0, h - 0.001, d / 2 + 0.3, w - 0.5, 0.006, 0.5, 0x3d423d, 'fabric');
  for (const u of [-1, 1]) for (const v of [0.08, d - 0.08]) s.box(u * (w / 2 - 0.08), 0, v, 0.12, h - 0.07, 0.12, WALNUT, 'planks');
  for (const v of [0.08, d - 0.08]) s.box(0, h - 0.19, v, w - 0.2, 0.12, 0.05, WALNUT, 'planks'); s.box(0, 0.16, d / 2, w - 0.12, 0.05, d - 0.16, 0x5b4431, 'planks');
  // Relay sets on the shelf, back to back; their covers are off on the operator's side.
  for (const i of [-1, 0, 1]) { s.box(i * 1.0, 0.21, d / 2, 0.86, 0.36, d - 0.4, ENAMEL_DARK, 'grunge'); for (const v of [0.2 - 0.004, d - 0.2 + 0.004]) for (let r = 0; r < 2; r++) for (let j = 0; j < 5; j++) { const [x, z] = s.at(i + (j - 2) * 0.155, v); L.kit.add(new THREE.PlaneGeometry(0.1, 0.1), x, 0.31 + r * 0.15, z, (j + r + i) % 3 ? 0x7a6a45 : 0x59605a, 'flat', { ry: s.ry + (v < 0.5 ? Math.PI : 0) }); }; }
  // On top: a chassis with coils and valves at each end, the job in hand in the middle.
  for (const i of [-1, 1]) {
    const u = i * 1.1; s.box(u, h, 0.42, 0.72, 0.13, 0.44, 0x59605a, 'grunge'); for (let j = 0; j < 4; j++) s.cyl(u - 0.24 + j * 0.16, h + 0.2, 0.32, 0.035, 0.14, 'y', 0x8b7c5c, 8, 'flat', 0.028);
    for (const e of [-0.17, 0.17]) { s.cyl(u + e, h + 0.21, 0.52, 0.075, 0.15, 'y', 0x86543a, 12); s.cyl(u + e, h + 0.29, 0.52, 0.09, 0.015, 'y', IVORY, 12); }
    for (let j = 0; j < 4; j++) s.cyl(u - 0.24 + j * 0.16, h + 0.065, 0.65, 0.032, 0.04, 'v', SOOT, 8);
  }
  s.box(0.1, h + 0.005, 0.8, 0.5, 0.05, 0.3, 0x59605a, 'grunge'); for (let j = 0; j < 5; j++) s.box(-0.08 + j * 0.09, h + 0.055, 0.8, 0.05, 0.05, 0.2, j % 2 ? 0x86543a : 0x7a6a45);
  s.rod([0.5, h + 0.02, 1.02], [0.72, h + 0.03, 0.78], 0.025, HIDE); s.rod([0.72, h + 0.03, 0.78], [0.8, h + 0.02, 0.69], 0.012, 0x7f8a8c); s.cyl(-0.45, h + 0.03, 0.86, 0.08, 0.05, 'y', 0x86543a, 12); s.cable([-0.4, h + 0.03, 0.86], [-0.12, h + 0.05, 0.8], -0.02, 0.014, 0x86543a, 4);
  s.box(0, h, 0.3, 0.7, 0.24, 0.24, 0x4b3a2a, 'planks'); for (let r = 0; r < 2; r++) for (let j = 0; j < 5; j++) { s.box((j - 2) * 0.132, h + 0.02 + r * 0.11, 0.425, 0.115, 0.095, 0.015, 0x7d6544); s.box((j - 2) * 0.132, h + 0.055 + r * 0.11, 0.436, 0.03, 0.02, 0.012, BRASS); }
}

function coilDrum(L: Level, plan: FloorPlan) {
  const { s, w, d, h } = piece(L, plan, 'coil drum'), y = h / 2 + 0.03, r = h / 2 - 0.03;
  // Cable reel in a timber cradle, its flange towards the console.
  for (const v of [0.12, d - 0.12]) { s.cyl(0, y, v, r, 0.07, 'v', OAK, 20, 'planks'); s.hoop(0, y, v, r - 0.02, 0.022, 0x59605a, 20); }
  s.cyl(0, y, d / 2, r - 0.13, d - 0.28, 'v', 0x2a2c2b, 18); for (let i = 0; i < 9; i++) s.cyl(0, y, 0.22 + i * (d - 0.44) / 8, r - 0.105, 0.055, 'v', i % 2 ? 0x34332f : 0x3f3a33, 18);
  const f = d - 0.082; for (let i = 0; i < 3; i++) s.box(0, y - 0.06, f + 0.012, r * 1.8, 0.12, 0.025, 0x5f442c, 'planks', { rz: i * Math.PI / 3 + 0.2 }); s.cyl(0, y, f + 0.03, 0.14, 0.03, 'v', 0x59605a, 12); s.cyl(0, y, f + 0.04, 0.06, 0.03, 'v', SOOT, 10);
  for (const u of [-1, 1]) { s.box(u * (w / 2 - 0.09), 0, d / 2, 0.18, 0.12, d, WALNUT, 'planks'); s.box(u * (w / 2 - 0.2), 0.1, d / 2, 0.12, 0.12, d, WALNUT, 'planks', { rz: u * 0.6 }); }
}

function waitingBench(L: Level, plan: FloorPlan) {
  const { s, w, d, h } = piece(L, plan, 'waiting bench');
  for (const u of [-1, 0, 1]) { s.box(u * (w / 2 - 0.05), 0, d / 2, 0.08, 0.4, d - 0.04, WALNUT, 'planks'); if (u) { s.box(u * (w / 2 - 0.05), 0.4, d / 2, 0.08, 0.24, 0.06, WALNUT, 'planks'); s.box(u * (w / 2 - 0.05), 0.62, d / 2, 0.1, 0.05, d - 0.06, WALNUT, 'planks'); } }
  s.box(0, 0.36, d / 2, w, 0.06, d, OAK, 'planks'); s.box(0, 0.4, 0.05, w, h - 0.4, 0.06, WALNUT, 'planks'); s.box(0, h - 0.06, 0.05, w, 0.06, 0.1, OAK, 'planks');
  for (const i of [-1, 0, 1]) { s.soft(i * (w - 0.24) / 3, 0.42, d / 2 + 0.05, (w - 0.24) / 3 - 0.02, 0.1, d - 0.16, HIDE, 0.035); s.soft(i * (w - 0.24) / 3, 0.52, 0.12, (w - 0.24) / 3 - 0.04, 0.26, 0.08, HIDE, 0.03); }
}
