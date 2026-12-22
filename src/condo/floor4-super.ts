import type { Level } from '../level';
import type { FloorPlan } from './plan';
import { doorTrim } from '../interiors/common';
import { BRASS, INK, IVORY, P, Piece, SOOT, course, deskLamp, drapes, floorQuad, floorRing, floorText, piece, power, upper, uprights, walls, type Shell } from './floor4-parts';

const PLUM = 0x43363f, PLUM_DARK = 0x2c242a, ROSE = 0x887a74, STRIPE = 0x7a6c69, WOOD = 0x3b2a22, WOOD_LIGHT = 0x584031, IRON = 0x4b5052, WOOL = 0x4c4a55, TAG = 0xb3a684;
/** One muted colour per storey of the building. Everything he owns is filed under it. */
const FLOOR = [0x7a6238, 0x54685f, 0x4d5b70, 0x74505a];
const FLATS = ['1', '2', '3', '4', '5', '6', '2A', '2B', '2C', '2D', '2E', '3A', '3B', '3C', '3D', '3E'];
const storey = (i: number) => i < 6 ? 0 : i < 11 ? 1 : 2;

/**
 * 4B, the Super's flat. x 20.1..37.9, z 22.1..33.9. Dominant: plum and rose-grey stripes, black-brown wood, exact spacing.
 * Signature: the master key carousel in the middle of a numbered floor dial, with one white tag nobody has filled in.
 */
export function furnishSuperFlat(L: Level, plan: FloorPlan) {
  const k = L.kit, room: Shell = { x0: 20.1, x1: 37.9, z0: 22.1, z1: 33.9, gaps: { S: [[29.2, 30.8]] } };
  for (const [axis, inner, into, a, b, gaps] of walls(room)) k.dado(axis, inner, into, a, b, gaps, PLUM, WOOD, 0.8);
  upper(L, room, 0.85, ROSE); uprights(L, room, 0.4, 0.13, 0.86, 2.7, 0.017, STRIPE, 'grunge');
  course(L, room, 2.7, 2.76, 0.035, WOOD, 'planks'); course(L, room, 2.9, 3, 0.09, WOOD, 'planks');
  doorTrim(k, 'x', 22.1, 1, 30, 1.4, WOOD);

  carousel(L, plan);
  ledgerDesk(L, plan);
  rentSafe(L, plan);
  keyDrawers(L, plan);
  ironBed(L, plan);
  workSink(L, plan);
  bootBench(L, plan);
  tenantWardrobe(L, plan);
  readingChair(L, plan);

  for (const x of [24.5, 33.5]) drapes(new Piece(L, '-z', x, 33.9), 0x5d4d55, BRASS, 0.05, 0.4, 2.5, 4);
  // Mat squared to the door, rug squared to the chair.
  k.rug(30, 23, 1.5, 0.9, 0x3b3338, 0x26201f); k.rug(33.4, 28.75, 2.6, 2.1, 0x57464f, 0x332a30); floorQuad(L, 33.4, 28.75, 1.9, 1.4, 0x4c3e47, 'fabric', 0.022);

  // The door plates of every flat, taken down and hung in order, each with the key its tenant left.
  const row = new Piece(L, '+z', 25.1, 22.1), step = 0.47;
  row.box(0, 1.15, 0.02, 7.6, 0.42, 0.02, 0x33262a, 'planks'); row.box(0, 1.1, 0.03, 7.7, 0.05, 0.05, WOOD, 'planks'); row.box(0, 2.2, 0.03, 7.7, 0.05, 0.05, WOOD, 'planks');
  FLATS.forEach((id, i) => {
    const u = (i - (FLATS.length - 1) / 2) * step, gone = i === 13;
    if (gone) { row.quad(u, 1.88, 0.022, 0.34, 0.46, 0x9c8f86, 'grunge'); row.box(u, 1.5, 0.04, 0.018, 0.02, 0.05, SOOT); return; }
    row.box(u, 1.65, 0.028, 0.34, 0.46, 0.028, [0x54463a, 0x46524c, 0x424b58][storey(i)], 'planks'); row.quad(u, 1.88, 0.045, 0.24, 0.24, IVORY); row.text(u, 1.88, 0.05, 0.15, id, INK);
    row.quad(u, 2.055, 0.05, 0.03, 0.03, BRASS, 'flat', 0.785); row.key(u, 1.5, 0.045, FLOOR[storey(i)]);
  });
  // The register over his desk: a card for each flat, filed by storey. The fourth row has one card.
  const reg = new Piece(L, '+x', 20.1, 25.1);
  reg.box(0, 1.3, 0.03, 2.3, 1.1, 0.03, WOOD, 'planks');
  for (let r = 0; r < 4; r++) { const y = 2.24 - r * 0.26; reg.box(0, y - 0.19, 0.05, 2.2, 0.02, 0.05, WOOD_LIGHT, 'planks'); reg.quad(-1.02, y - 0.06, 0.05, 0.1, 0.18, FLOOR[r]);
    for (let i = 0; i < 6; i++) { if ((r === 3 && i !== 1) || (r === 1 && i === 5) || (r === 2 && i === 5)) continue; const u = -0.76 + i * 0.33; reg.quad(u, y - 0.06, 0.052, 0.24, 0.19, r === 3 ? 0xd6cdb4 : 0xa89c7e); reg.quad(u, y + 0.015, 0.056, 0.24, 0.025, FLOOR[r]); if (r < 3) reg.lines(u, y - 0.09, 0.056, 0.18, 0.09, 2, 0x5b5346); } }
  // Three identical studies of one key, over the drawers.
  const keys = new Piece(L, '-z', 28.7, 33.9);
  for (const u of [-0.95, 0, 0.95]) { keys.pic(u, 1.85, 0.72, 0.86, WOOD, 0xa29678); keys.hoop(u, 2.0, 0.062, 0.095, 0.02, PLUM_DARK, 14); keys.quad(u, 1.76, 0.062, 0.035, 0.32, PLUM_DARK); for (const y of [1.64, 1.71]) keys.quad(u + (u ? 0.05 : -0.05), y, 0.062, 0.08, 0.03, PLUM_DARK); }
  // Mirror, hung to look back at the carousel.
  const m = new Piece(L, '-x', 37.9, 29); m.pic(0, 1.6, 1, 1.4, WOOD, 0x68777a, [[0.05, 0.3, 0.03, 0.97, 0x74848a]], 0.014, 0.09); m.box(0, 2.3, 0.02, 0.3, 0.07, 0.05, BRASS);
  const bed = new Piece(L, '-x', 37.9, 33.1); bed.pic(0, 1.75, 0.7, 0.5, WOOD, 0xa29678, [[0.12, 0.88, 0.2, 0.3, INK], [0.12, 0.7, 0.45, 0.55, INK], [0.12, 0.8, 0.7, 0.8, INK]]);
  const safe = new Piece(L, '+x', 20.1, 32.6); safe.pic(0, 1.95, 0.84, 0.66, WOOD, 0x7f7466, [[0.05, 0.95, 0.05, 0.3, 0x4a4a46], [0.2, 0.8, 0.3, 0.88, 0x6b6257], ...[0, 1, 2, 3, 4, 5].map((i) => [0.26 + (i % 3) * 0.18, 0.36 + (i % 3) * 0.18, 0.42 + (i >> 1 & 1) * 0.22, 0.54 + (i >> 1 & 1) * 0.22, i === 4 ? 0xb49a5a : 0x33353a] as [number, number, number, number, number])]);
}

function carousel(L: Level, plan: FloorPlan) {
  const { w, h } = piece(L, plan, 'master key carousel'), R = w / 2, X = 27.75, Z = 27.75, s = new Piece(L, '+x', X, Z);
  // The dial he set into the floor: sixteen flats round the pole, one storey per colour.
  floorRing(L, X, Z, 0, 1.92, 0x2f2629, 0.01, 'grunge'); floorRing(L, X, Z, 1.24, 1.84, 0x5e5049, 0.014, 'grunge'); floorRing(L, X, Z, 1.2, 1.24, BRASS, 0.016); floorRing(L, X, Z, 1.84, 1.88, BRASS, 0.016);
  FLATS.forEach((id, i) => {
    const a = i / 16 * Math.PI * 2, b = a + Math.PI / 16;
    floorText(L, X + Math.sin(a) * 1.5, Z + Math.cos(a) * 1.5, 0.23, id, i === 13 ? 0x3a302f : 0xa8997a, a, 0.02);
    L.kit.box(X + Math.sin(b) * 1.54, 0.014, Z + Math.cos(b) * 1.54, 0.02, 0.004, 0.58, BRASS, 'flat', { ry: b });
    floorQuad(L, X + Math.sin(a) * 1.74, Z + Math.cos(a) * 1.74, 0.34, 0.07, FLOOR[storey(i)], 'flat', 0.019, a);
  });
  // Cast base on four claw feet, a turned column, and three wheels of hooks that narrow towards the top.
  for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + Math.PI / 4; s.box(Math.sin(a) * 0.52, 0, Math.cos(a) * 0.52, 0.12, 0.1, 0.26, SOOT, 'flat', { ry: a }); }
  s.cyl(0, 0.13, 0, 0.64, 0.1, 'y', IRON, 20, 'grunge', 0.6); s.cyl(0, 0.24, 0, 0.44, 0.13, 'y', SOOT, 20, 'flat', 0.24); s.geoFlat(0.6, 0.185);
  s.cyl(0, 1.03, 0, 0.055, 1.5, 'y', BRASS, 12); for (const y of [0.36, 0.66, 1.08, 1.46]) s.cyl(0, y, 0, 0.09, 0.06, 'y', 0xc1a35c, 12);
  s.cyl(0, h - 0.13, 0, 0.1, 0.08, 'y', BRASS, 12, 'flat', 0.03); s.cyl(0, h - 0.045, 0, 0.045, 0.09, 'y', 0xc1a35c, 10, 'flat', 0.01);
  const ring = (y: number, r: number, n: number, first: number) => {
    s.geoFlat(r, y); for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3 + 0.26; s.box(Math.sin(a) * r / 2, y - 0.015, Math.cos(a) * r / 2, 0.026, 0.03, r, WOOD_LIGHT, 'flat', { ry: a }); }
    for (let i = 0; i < n; i++) {
      const a = i / n * Math.PI * 2, e = (first + i) % FLATS.length; if (y > 1.4 && r > 0.4 && (i <= 1 || i === n - 1)) continue;   // room round the blank one
      const at = (o: number, dy: number, bw: number, bh: number, c: number) => s.box(Math.sin(a) * (r + o), y + dy, Math.cos(a) * (r + o), bw, bh, 0.01, c, 'flat', { ry: a });
      const metal = (i * 3) % 5 ? 0x8a7140 : 0x666e6e; at(0.022, -0.06, 0.044, 0.042, metal); at(0.022, -0.155, 0.018, 0.1, metal); at(0.024, -0.25, 0.064, 0.09, FLOOR[storey(e)]);
    }
  };
  ring(0.82, R - 0.04, 24, 0); ring(0.82, 0.48, 14, 3); ring(1.24, 0.6, 20, 5); ring(1.24, 0.38, 12, 2); ring(1.66, 0.47, 16, 0); ring(1.66, 0.27, 8, 7);
  // The blank tag: larger, white, alone at the front of the top wheel.
  s.hoop(0, 1.6, 0.5, 0.045, 0.01, 0xc1a35c, 12); s.box(0, 1.29, 0.495, 0.2, 0.27, 0.014, 0x3a2f2a); s.box(0, 1.3, 0.503, 0.18, 0.25, 0.012, 0xe6dfcb); s.cyl(0, 1.52, 0.512, 0.016, 0.01, 'v', BRASS, 8);
}

function ledgerDesk(L: Level, plan: FloorPlan) {
  const { s, w, d, h } = piece(L, plan, 'ledger desk');
  s.box(0, h - 0.05, d / 2, w, 0.05, d, WOOD_LIGHT, 'planks'); s.box(0, h - 0.045, d / 2 + 0.02, w - 0.3, 0.047, d - 0.2, 0x4a3b44, 'fabric');
  for (const i of [-1, 1]) { const u = i * (w / 2 - 0.36); s.box(u, 0, d / 2 - 0.02, 0.64, 0.07, d - 0.1, SOOT); s.box(u, 0.07, d / 2 - 0.02, 0.7, h - 0.12, d - 0.05, WOOD, 'planks'); for (let r = 0; r < 4; r++) { s.box(u, 0.1 + r * 0.168, d - 0.04, 0.62, 0.15, 0.02, WOOD_LIGHT, 'planks'); s.box(u, 0.2 + r * 0.168, d - 0.026, 0.16, 0.035, 0.008, TAG); s.box(u, 0.14 + r * 0.168, d - 0.022, 0.1, 0.022, 0.024, BRASS); } }
  s.box(0, 0.1, 0.07, w - 1.42, h - 0.18, 0.04, PLUM_DARK, 'planks'); s.box(0, h - 0.16, d - 0.07, w - 1.44, 0.1, 0.03, WOOD, 'planks');
  // Open rent ledger, square to the chair. The plan's paper lies at u -0.8, so that corner stays bare.
  s.box(0.1, h, 0.52, 0.74, 0.03, 0.46, PLUM_DARK); for (const i of [-1, 1]) { s.box(0.1 + i * 0.175, h + 0.03, 0.52, 0.34, 0.025, 0.42, IVORY, 'flat', { rz: i * 0.035 }); }
  for (let r = 0; r < 7; r++) for (const i of [-1, 1]) s.box(0.1 + i * 0.175, h + 0.0605, 0.37 + r * 0.05, 0.26 - (r % 3) * 0.03, 0.002, 0.012, 0x6d6354, 'flat', { rz: i * 0.035 });
  deskLamp(s, 0.72, h, 0.24, 0x3d333a, power(L, 24.5, 28));
  for (let i = 0; i < 4; i++) s.box(-0.36 + i * 0.13, h, 0.14, 0.11, 0.13, 0.15, FLOOR[i]); for (let i = 0; i < 4; i++) s.box(-0.36 + i * 0.13, h + 0.05, 0.217, 0.07, 0.035, 0.006, IVORY);
  for (let i = 0; i < 5; i++) s.box(0.62 + i * 0.045, h, 0.62, 0.016, 0.014, 0.2, i === 2 ? BRASS : SOOT); s.cyl(1.05, h + 0.06, 0.6, 0.035, 0.12, 'y', WOOD, 8); s.box(1.05, h, 0.6, 0.09, 0.02, 0.07, BRASS);

  const c = piece(L, plan, 'oak chair'), q = c.s; // slatted, straight, no cushion
  for (const u of [-1, 1]) { q.box(u * (c.w / 2 - 0.05), 0, 0.05, 0.06, c.h - 0.05, 0.06, 0x634a34, 'planks'); q.box(u * (c.w / 2 - 0.05), 0, c.d - 0.06, 0.06, 0.45, 0.06, 0x634a34, 'planks'); q.box(u * (c.w / 2 - 0.05), 0.2, c.d / 2, 0.035, 0.05, c.d - 0.12, 0x634a34, 'planks'); }
  q.box(0, 0.44, c.d / 2, c.w, 0.05, c.d, 0x6d5138, 'planks'); q.box(0, c.h - 0.11, 0.05, c.w, 0.11, 0.07, 0x634a34, 'planks'); q.box(0, 0.58, 0.05, c.w - 0.1, 0.06, 0.04, 0x634a34, 'planks'); for (let i = 0; i < 5; i++) q.box((i - 2) * 0.115, 0.62, 0.05, 0.055, c.h - 0.72, 0.03, 0x6d5138, 'planks');
}

function rentSafe(L: Level, plan: FloorPlan) {
  const { s, w, d, h } = piece(L, plan, 'rent safe'), f = d - 0.07;
  for (const u of [-1, 1]) for (const v of [0.12, d - 0.16]) s.cyl(u * (w / 2 - 0.14), 0.05, v, 0.07, 0.1, 'y', SOOT, 8);
  s.box(0, 0.09, f / 2, w, h - 0.09, f, 0x363c3d, 'grunge'); for (const y of [0.1, h - 0.07]) s.box(0, y, f / 2 + 0.01, w + 0, 0.07, f + 0.02, 0x4b5052, 'grunge');
  s.box(0, 0.22, f, w - 0.18, h - 0.36, 0.04, 0x454c4c, 'grunge'); s.box(0, 0.28, f + 0.02, w - 0.32, h - 0.48, 0.025, 0x363c3d, 'grunge');
  for (const y of [0.4, h - 0.32]) s.cyl(-w / 2 + 0.07, y, f + 0.02, 0.035, 0.17, 'y', BRASS, 8);
  for (const [a, b, c, e] of [[0, 0.32, w - 0.4, 0.014], [0, h - 0.24, w - 0.4, 0.014]]) s.box(a, b, f + 0.034, c, e, 0.004, BRASS); for (const i of [-1, 1]) s.box(i * (w / 2 - 0.2), 0.32, f + 0.034, 0.014, h - 0.55, 0.004, BRASS);
  s.wheel(0.12, 0.7, f + 0.05, 0.13, 0.014, BRASS, 3, 16, 0.52); s.cyl(-0.2, 0.7, f + 0.04, 0.07, 0.03, 'v', SOOT, 14); s.cyl(-0.2, 0.7, f + 0.055, 0.035, 0.02, 'v', 0x7f8a8c, 10); for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; s.quad(-0.2 + Math.sin(a) * 0.055, 0.7 + Math.cos(a) * 0.055, f + 0.057, 0.006, 0.014, IVORY, 'flat', -a); }
  s.box(0, 0.93, f + 0.034, 0.36, 0.09, 0.008, BRASS); s.lines(0, 0.975, f + 0.04, 0.28, 0.05, 2, INK);
  // Rent tins on top, one per storey.
  for (let i = 0; i < 4; i++) { s.box((i - 1.5) * 0.27, h, 0.36, 0.22, 0.16, 0.3, FLOOR[i], 'grunge'); s.box((i - 1.5) * 0.27, h + 0.16, 0.36, 0.23, 0.03, 0.31, 0x3a3a38); s.box((i - 1.5) * 0.27, h + 0.19, 0.36, 0.08, 0.02, 0.02, BRASS); s.box((i - 1.5) * 0.27, h + 0.05, 0.512, 0.1, 0.05, 0.004, IVORY); }
}

function keyDrawers(L: Level, plan: FloorPlan) {
  const { s, w, d, h } = piece(L, plan, 'key drawers'), cols = 16, rows = 5, cw = (w - 0.16) / cols, rh = (h - 0.24) / rows;
  s.box(0, 0, d / 2 - 0.02, w - 0.08, 0.1, d - 0.08, SOOT); s.box(0, 0.1, d / 2 - 0.02, w - 0.02, h - 0.15, d - 0.04, WOOD, 'planks'); s.box(0, h - 0.05, d / 2, w, 0.05, d, WOOD_LIGHT, 'planks');
  for (let r = 0; r < rows; r++) for (let i = 0; i < cols; i++) {
    const u = (i - (cols - 1) / 2) * cw, y = 0.14 + r * rh, open = r === 3 && i === 13, v = open ? d - 0.024 : d - 0.034, st = storey(i);
    if (open) { s.box(u, y + 0.01, d - 0.036, cw - 0.022, rh - 0.022, 0.01, 0x151212); s.box(u, y + 0.01, d - 0.014, cw - 0.022, rh * 0.62, 0.02, WOOD_LIGHT, 'planks'); continue; }
    s.box(u, y + 0.01, v, cw - 0.022, rh - 0.022, 0.018, (i + r) % 2 ? 0x584031 : 0x523b2d, 'planks'); s.quad(u, y + rh * 0.68, v + 0.0105, cw * 0.56, 0.05, TAG); s.quad(u, y + rh * 0.68 - 0.02, v + 0.012, cw * 0.56, 0.012, FLOOR[st]); s.quad(u, y + rh * 0.3, v + 0.0125, 0.032, 0.032, BRASS, 'flat', 0.785);
  }
  // Bell jar over one key at the exact middle; card boxes at equal distances.
  s.cyl(0, h + 0.02, 0.32, 0.15, 0.04, 'y', WOOD, 14); s.box(0, h + 0.04, 0.32, 0.02, 0.16, 0.02, BRASS); s.hoop(0, h + 0.24, 0.32, 0.045, 0.012, 0xc1a35c, 12); s.box(0.03, h + 0.07, 0.32, 0.05, 0.025, 0.016, 0xc1a35c);
  for (const i of [-1, 1]) for (let j = 0; j < 3; j++) { const u = i * (0.55 + j * 0.36); s.box(u, h, 0.3, 0.28, 0.17, 0.4, FLOOR[j], 'grunge'); s.box(u, h + 0.17, 0.3, 0.29, 0.03, 0.41, WOOD, 'planks'); s.box(u, h + 0.06, 0.503, 0.12, 0.06, 0.004, IVORY); }
}

function ironBed(L: Level, plan: FloorPlan) {
  const { s, w, d, h } = piece(L, plan, 'iron bed'), m = d / 2, E = w / 2;   // seen from -z the head, at the east wall, is on the viewer's left
  const head = -Math.sign(s.at(1, 0)[0] - s.x);
  const end = (u: number, top: number) => { for (const v of [0.05, d - 0.05]) { s.cyl(u, top / 2, v, 0.03, top, 'y', SOOT, 8); s.cyl(u, top - 0.02, v, 0.04, 0.04, 'y', BRASS, 8); } for (const y of [0.3, top - 0.08]) s.box(u, y, m, 0.035, 0.035, d - 0.1, SOOT); for (let i = 1; i < 8; i++) s.box(u, 0.3, i * d / 8, 0.02, top - 0.38, 0.02, SOOT); };
  end(-head * (E - 0.04), h); end(head * (E - 0.04), 0.68);
  s.box(0, 0.26, m, w - 0.1, 0.06, d - 0.08, IRON); s.soft(0, 0.32, m, w - 0.12, 0.16, d - 0.1, 0xa89d86, 0.04);
  // Blanket drawn flat enough to rule a line on, corners squared, sheet turned down by a hand's width.
  s.box(head * 0.26, 0.24, m, w - 0.68, 0.27, d - 0.03, WOOL, 'fabric'); s.box(-head * (E - 0.52), 0.25, m, 0.2, 0.268, d - 0.024, 0xb8ad94, 'fabric'); for (const v of [d - 0.42, 0.42]) s.box(head * 0.26, 0.51, v, w - 0.68, 0.004, 0.07, PLUM, 'fabric');
  s.soft(-head * (E - 0.24), 0.48, m, 0.36, 0.13, 0.72, 0xb8ad94, 0.04); s.box(-head * (E - 0.24), 0.61, m, 0.05, 0.008, 0.09, BRASS);
  s.quad(head * (E - 0.3), 0.36, d - 0.008, 0.2, 0.13, IVORY); s.text(head * (E - 0.3), 0.36, d - 0.003, 0.08, '4B', INK);

  const b = piece(L, plan, 'bedside chest'), q = b.s;
  q.box(0, 0, b.d / 2 - 0.02, b.w - 0.06, 0.07, b.d - 0.08, SOOT); q.box(0, 0.07, b.d / 2 - 0.01, b.w - 0.02, b.h - 0.11, b.d - 0.03, WOOD, 'planks'); q.box(0, b.h - 0.04, b.d / 2, b.w, 0.04, b.d, WOOD_LIGHT, 'planks');
  for (let r = 0; r < 3; r++) { q.box(0, 0.1 + r * 0.185, b.d - 0.03, b.w - 0.09, 0.165, 0.02, WOOD_LIGHT, 'planks'); q.box(0, 0.2 + r * 0.185, b.d - 0.018, 0.12, 0.035, 0.008, TAG); q.box(0, 0.13 + r * 0.185, b.d - 0.012, 0.09, 0.02, 0.022, BRASS); }
  deskLamp(q, 0, b.h, 0.24, 0x3d333a, power(L, 33.5, 28));
  q.cyl(-0.22, b.h + 0.09, 0.6, 0.07, 0.05, 'v', BRASS, 14); q.quad(-0.22, b.h + 0.09, 0.628, 0.09, 0.09, IVORY); q.quad(-0.22, b.h + 0.105, 0.632, 0.008, 0.04, INK); q.box(-0.22, b.h, 0.6, 0.1, 0.03, 0.05, BRASS); q.cyl(0.22, b.h + 0.055, 0.62, 0.035, 0.11, 'y', 0x74848a, 8); q.box(0, b.h, 0.72, 0.24, 0.03, 0.16, PLUM_DARK);
}

function workSink(L: Level, plan: FloorPlan) {
  const { s, w, d, h } = piece(L, plan, 'work sink'), ENAMEL = 0xa39b88;
  // Trough at one end, bench with the key cutter at the other. Cupboards below are lettered.
  s.box(0, 0, d / 2 - 0.03, w - 0.06, 0.09, d - 0.1, SOOT); s.box(0, 0.09, d / 2 - 0.02, w - 0.02, 0.57, d - 0.06, PLUM_DARK, 'grunge');
  for (let i = 0; i < 4; i++) { const u = (i - 1.5) * (w - 0.06) / 4; s.box(u, 0.12, d - 0.05, (w - 0.06) / 4 - 0.03, 0.5, 0.025, 0x54464e, 'grunge'); s.box(u, 0.44, d - 0.034, 0.12, 0.1, 0.006, IVORY); s.text(u, 0.49, d - 0.028, 0.06, 'ABCD'[i], INK); s.cyl(u + 0.2, 0.36, d - 0.025, 0.016, 0.03, 'v', BRASS, 6); }
  s.box(0.66, 0.66, d / 2, 1.28, h - 0.66, d, WOOD_LIGHT, 'planks'); s.box(0.66, h - 0.04, d / 2, 1.28, 0.04, d, 0x6a6a62, 'grunge');
  const t = -0.65; s.box(t, 0.66, d / 2, 1.24, 0.06, d, ENAMEL); for (const v of [0.05, d - 0.05]) s.box(t, 0.66, v, 1.26, h - 0.66, 0.1, ENAMEL); for (const u of [-0.58, 0, 0.58]) s.box(t + u, 0.66, d / 2, 0.08, h - 0.67, d - 0.1, ENAMEL); for (const u of [-0.29, 0.29]) s.box(t + u, 0.72, d / 2, 0.5, 0.015, d - 0.2, 0x5d6660);
  for (const u of [-0.29, 0.29]) { s.box(t + u, h, 0.08, 0.035, 0.24, 0.035, BRASS); s.box(t + u, h + 0.22, 0.17, 0.03, 0.03, 0.2, BRASS); s.box(t + u, h + 0.15, 0.26, 0.03, 0.08, 0.03, BRASS); for (const e of [-0.08, 0.08]) s.cyl(t + u + e, h + 0.06, 0.09, 0.028, 0.04, 'v', e < 0 ? 0x7a4c40 : 0x4d5b70, 6); }
  // Splashback of small tiles, then the boards: blanks to the right, finished keys to the left.
  s.box(0, h + 0.0, 0.03, w, 0.36, 0.02, 0x7b7a70, 'tiles'); s.box(0, h + 0.36, 0.035, w, 0.03, 0.04, WOOD, 'planks');
  s.box(0, 1.4, 0.035, w, 0.86, 0.03, 0x5a4a41, 'planks'); for (const y of [1.37, 2.24]) s.box(0, y, 0.04, w + 0.06, 0.05, 0.05, WOOD, 'planks');
  for (let r = 0; r < 3; r++) for (let i = 0; i < 18; i++) if (!(r === 1 && i === 12)) s.key((i - 8.5) * 0.138, 2.18 - r * 0.27, 0.06, i > 8 ? 0x9a8e74 : FLOOR[r], i > 8 ? 0x7f8a8c : BRASS);
  // The cutter: motor, spindle, two clamps.
  s.box(0.7, h, 0.38, 0.62, 0.05, 0.36, SOOT); s.cyl(0.52, h + 0.17, 0.32, 0.09, 0.24, 'u', IRON, 12, 'grunge'); s.cyl(0.71, h + 0.17, 0.32, 0.055, 0.03, 'u', 0x9a9c96, 14); s.box(0.86, h + 0.05, 0.34, 0.12, 0.12, 0.18, IRON, 'grunge'); s.box(0.86, h + 0.17, 0.34, 0.1, 0.012, 0.03, BRASS); s.rod([0.94, h + 0.12, 0.42], [1.0, h + 0.3, 0.5], 0.022, 0x7f8a8c); s.cyl(1.0, h + 0.31, 0.5, 0.03, 0.05, 'y', SOOT, 8);
  for (let i = 0; i < 3; i++) s.box(0.22 + i * 0.02, h + i * 0.03, 0.42, 0.24, 0.03, 0.2, [0x6b5f4e, TAG, 0x54464e][i]);
}

function bootBench(L: Level, plan: FloorPlan) {
  const { s, w, d, h } = piece(L, plan, 'boot bench'), n = 5, c = (w - 0.06) / n;
  s.box(0, h - 0.06, d / 2, w, 0.06, d, WOOD_LIGHT, 'planks'); s.box(0, 0, 0.03, w - 0.04, h - 0.06, 0.04, PLUM_DARK, 'planks'); s.box(0, 0.03, d / 2, w - 0.04, 0.04, d - 0.03, WOOD, 'planks');
  for (let i = 0; i <= n; i++) s.box((i - n / 2) * c, 0, d / 2, 0.04, h - 0.06, d - 0.02, WOOD, 'planks');
  // Tenants' shoes in pairs, toes out, a tag for each. The last space is waiting.
  for (let i = 0; i < n; i++) { const u = (i - (n - 1) / 2) * c; s.quad(u, h - 0.03, d + 0.002, 0.1, 0.045, TAG); if (i === n - 1) continue; const col = [0x2b211c, 0x44302a, 0x2a2e32, 0x4d4333][i]; for (const e of [-0.085, 0.085]) { s.soft(u + e, 0.07, d - 0.24, 0.115, 0.1, 0.33, col, 0.03, {}, 'flat'); s.soft(u + e, 0.13, d - 0.34, 0.11, i === 1 ? 0.2 : 0.09, 0.14, col, 0.025, {}, 'flat'); s.box(u + e, 0.068, d - 0.24, 0.12, 0.02, 0.33, SOOT); } }
  // His coat and cap over it, and three pegs marked for other sizes.
  s.box(0, 1.8, 0.03, w, 0.14, 0.04, WOOD, 'planks'); for (let i = 0; i < 5; i++) s.box((i - 2) * 0.44, 1.83, 0.08, 0.03, 0.04, 0.09, BRASS);
  s.rings(0, 0.86, 0.14, [[0, 0.62, 0.16], [0.6, 0.5, 0.15], [0.86, 0.54, 0.14], [0.95, 0.24, 0.1]], 0x2a282f, 'fabric', 0.3); s.box(0, 0.88, 0.222, 0.02, 0.8, 0.008, SOOT); for (let i = 0; i < 4; i++) s.cyl(0.05, 1.1 + i * 0.15, 0.225, 0.016, 0.012, 'v', BRASS, 6); for (const i of [-1, 1]) s.rod([i * 0.25, 1.68, 0.14], [i * 0.33, 1.08, 0.15], 0.12, 0x2a282f);
  s.cyl(-0.88, 1.93, 0.17, 0.13, 0.07, 'y', 0x2a282f, 12, 'fabric', 0.15); s.box(-0.88, 1.88, 0.29, 0.2, 0.02, 0.09, SOOT); s.cyl(-0.88, 1.92, 0.305, 0.025, 0.012, 'v', BRASS, 8);
  s.wheel(0.88, 1.68, 0.1, 0.11, 0.008, BRASS, 0, 14); for (let i = 0; i < 6; i++) s.box(0.88 + (i - 2.5) * 0.03, 1.45, 0.1, 0.014, 0.13, 0.01, i % 2 ? BRASS : 0x7f8a8c, 'flat', { rz: (i - 2.5) * 0.12 });
}

function tenantWardrobe(L: Level, plan: FloorPlan) {
  const { s, w, d, h } = piece(L, plan, 'wardrobe'), n = 3, c = (w - 0.12) / n, f = d - 0.05;
  s.box(0, 0, d / 2 - 0.03, w - 0.06, 0.12, d - 0.08, SOOT); s.box(0, 0.12, d / 2 - 0.03, w - 0.02, h - 0.2, d - 0.06, WOOD, 'planks'); s.box(0, h - 0.09, d / 2, w, 0.09, d, WOOD_LIGHT, 'planks'); s.box(0, 0.1, d / 2, w, 0.05, d, WOOD_LIGHT, 'planks');
  for (let i = 0; i < n; i++) {
    const u = (i - 1) * c; s.box(u, 0.17, f, c - 0.03, h - 0.28, 0.03, WOOD_LIGHT, 'planks'); for (const [y, ph] of [[0.26, 0.68], [1.06, 0.82]]) s.box(u, y, f + 0.018, c - 0.2, ph, 0.012, WOOD, 'planks');
    s.quad(u, 1.62, f + 0.03, 0.26, 0.2, IVORY); s.text(u, 1.62, f + 0.034, 0.13, `${i + 1}`, INK); s.box(u, 1.4, f + 0.026, 0.26, 0.04, 0.006, FLOOR[i]); s.box(u + (i === 2 ? -1 : 1) * (c / 2 - 0.09), 0.96, f + 0.022, 0.035, 0.12, 0.02, BRASS);
  }
}

function readingChair(L: Level, plan: FloorPlan) {
  const { s, w, d, h } = piece(L, plan, 'reading chair'), HIDE = 0x2f2527, SEAT = 0x3b2f31;
  for (const u of [-1, 1]) for (const v of [0.1, d - 0.1]) s.rings(u * (w / 2 - 0.12), 0, v, [[0, 0.05, 0.05], [0.16, 0.09, 0.09]], WOOD, 'planks');
  s.soft(0, 0.15, d / 2, w - 0.08, 0.2, d - 0.06, HIDE, 0.04); s.soft(0, 0.33, d / 2 + 0.1, w - 0.36, 0.16, d - 0.28, SEAT, 0.05);
  s.soft(0, 0.3, 0.14, w - 0.14, h - 0.3, 0.24, HIDE, 0.07); for (const u of [-1, 1]) { s.soft(u * (w / 2 - 0.1), 0.28, d / 2, 0.2, 0.36, d - 0.04, HIDE, 0.06); s.soft(u * (w / 2 - 0.11), 0.6, 0.27, 0.13, h - 0.68, 0.32, HIDE, 0.05); }
  for (let r = 0; r < 2; r++) for (let i = 0; i < 3; i++) s.box((i - 1) * 0.2 + (r ? 0.1 : 0) - (r ? 0.1 : 0), 0.68 + r * 0.18, 0.258, 0.03, 0.03, 0.012, BRASS);
  s.box(0, 0.49, d / 2 + 0.12, 0.26, 0.04, 0.18, PLUM_DARK); s.box(0, 0.53, d / 2 + 0.12, 0.05, 0.008, 0.14, BRASS);
}
