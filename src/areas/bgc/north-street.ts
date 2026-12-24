import type { Level } from '../../level';
import { patch, puddle, reel } from '../harbour-parts';
import { barriers, covered, lampPost, parkedBus, sandbags, sign, type Blaze } from '../city-parts';
import { signals } from '../build';
import { BLOOD, arrow, auto, bench, bin, boards, burnt, cabinet, chunks, cone, crate, drain, flat, glassBits, gratedTree, helmet, lid, planter, rod, skid, spilt, suitcase } from './north-bits';

/**
 * 9th Avenue north of the checkpoint, and 26th Street as far as the substation. On Thursday everybody drove for the army's gate and nobody got through:
 * the queue still stands in the lane that leads to it. The open lane beside it is the quick way and the loud one, past the bus and in the light of the fire.
 * The quiet way is behind the queue: between the planters and the fallen tower, along the substation fence, and in behind the road works.
 */
export function buildStreet(L: Level, fires: Blaze[]) {
  const k = L.kit;
  // ---- 9th Avenue: the queue, nose to the gate --------------------------------------------------
  auto(L, 138.4, 7.6, '+z', 0xc08a22, 'taxi', 'open'); auto(L, 138.3, 2.3, '+z', 0x54585e, 'sedan'); auto(L, 138.5, -2.9, '+z', 0x8a8678, 'van', 'open');
  auto(L, 138.3, -9.7, '+z', 0x4a2a28, 'sedan', 'open'); auto(L, 138.4, -14.9, '+z', 0x3b4a5c, 'wagon'); auto(L, 138.5, -20.2, '+z', 0x5b5f58, 'pickup');
  // What they carried on foot, as far as the fence. Kept to the west of the gate.
  sign(L, 'GATE CLOSED  ·  TURN BACK', '-z', 136.3, 1.95, 13.16, 3, 0.45, 0.35);
  for (const [x, z, a, c, h] of [[137.7, 12.7, 0.1, 0x2f3b46, 0.66], [137.1, 12.8, -0.15, 0x58323a, 0.52], [136.5, 12.65, 0.05, 0x3b4a3c, 0.7], [134.9, 12.8, 0.2, 0x2a2d33, 0.6], [134.3, 12.7, -0.1, 0x5b4632, 0.5]]) suitcase(k, x, z, a, c, h);
  suitcase(k, 135.7, 12.1, 0.7, 0x6b5a44, 0.6, true); spilt(k, 133.2, 12.2, 0.25, 0x3a4654); covered(L, 132.2, 10.6, 1.35, 0x6d7068); puddle(k, 132.5, 10.4, 0.8, 0.6, BLOOD, 0.012);
  // The forecourt of the tower: planters in line with the kerb, benches between them, trees and lamps by turns.
  for (const z of [5.2, -1.4]) planter(L, 133.3, z, 1.1, 3.4, 0.62); for (const z of [1.9, -5.2]) { bench(L, 133.3, z, 1); bin(L, 133.3, z + 1.35); }
  for (const z of [5.4, 0.7, -8.6]) gratedTree(L, 135.05, z, 3.5); for (const z of [10, -4, -20]) lampPost(L, 135.1, z, 1.7, 0); for (const z of [2, -14]) lampPost(L, 146.5, z, -1.7, 0);
  chunks(k, 129.6, 132, -6.5, 12, 26, 3); chunks(k, 131.5, 137, -6, 11, 12, 5); L.solid(124.5, 128.4, 1.2, -5, 13);      // the heap itself, once the tower is down
  cabinet(L, 134.55, -11.6, 1); for (const z of [-24.6, -12.8]) drain(k, 136.3, z); lid(k, 141, -7.2); lid(k, 143, 9);
  for (const [x, s] of [[138.4, 1], [143.6, -1]] as const) for (const z of [-24.4, s > 0 ? -6.3 : 6.8]) arrow(k, x, z, s);
  // ---- the lane out of town ---------------------------------------------------------------------
  // The army had made cars weave here: two rows of concrete, and a post behind sandbags that looks north. It did not hold.
  barriers(L, 142.1, 146, 3, 3.6); barriers(L, 139.9, 143.1, -3.7, -3.1); for (const [x, z, d] of [[141.6, 3.3, undefined], [143.7, -3.4, undefined], [144.9, -2.6, 2.2]] as [number, number, number | undefined][]) cone(k, x, z, d);
  sandbags(L, 144.3, -8.5, 3.4, true); sandbags(L, 142.8, -7.5, 1.4, false); crate(L, 145.3, -7.6, 0.9, 0.5, 0.6); crate(L, 145.5, -6.6, 0.6, 0.36, 0.5, 0x4a5038); helmet(k, 143.6, 0, -6.9, 0x454b33, 0.3); covered(L, 144, -5.6, 0.2, 0x454b33); puddle(k, 143.5, -5.9, 0.9, 0.6, BLOOD, 0.006);
  for (let i = 0; i < 16; i++) flat(k, 143.4 + (i * 7 % 16) * 0.11, 0.012, -7.7 + (i * 5 % 9) * 0.13, 0.06, 0.02, 0xa88a4a, i * 1.3);
  // A bus that had turned round. Its people went on by foot.
  parkedBus(L, null, 143.7, -17.6, false, 0x6f7a74, false); k.box(144.93, 0.4, -20.9, 0.06, 2, 0.95, 0x0b0d0e); spilt(k, 145.7, -20.2, 1.9, 0x5b4632); suitcase(k, 145.6, -18.6, 1.4, 0x2f3b46, 0.6); suitcase(k, 145.55, -21.6, 0.4, 0x58323a, 0.5, true);
  // ---- the crossing: one came down 26th without looking ------------------------------------------
  burnt(L, fires, 138.4, -30.8, '+z', true, true); burnt(L, fires, 141.8, -30.6, '-x', false); skid(k, [150, -30.9], [144, -30.6], -0.006); glassBits(k, 140, -29.2, 1.4, 16); chunks(k, 139.6, 141, -33, -32, 3, 9);
  signals(k, 135, -26.6, 5.2, 0); drain(k, 146, -27.4);
  // ---- 26th Street: a cable being dug up, boarded in, with room to creep past between it and the fence --------------
  patch(k, 124, 131.4, -31.9, -30.9, 0x0c0b0a, -0.006); for (const z of [-31.9, -30.9]) k.box(127.7, -0.02, z, 7.4, 0.07, 0.1, 0x4a463e, 'grunge'); for (const [z, c] of [[-31.6, 0x23201c], [-31.4, 0x5a2a20], [-31.2, 0x23201c]]) k.box(127.7, -0.02, z, 7.3, 0.05, 0.08, c);
  for (const [x, w, h] of [[125.6, 1.9, 0.55], [127.5, 2.3, 0.7], [129.7, 1.9, 0.5]]) k.rings(x, -0.03, -32.45, [[0, w, 0.95], [h * 0.6, w * 0.6, 0.55], [h, w * 0.2, 0.16]], [0x4a4034, 0x54493a][Math.floor(x) % 2], 'grunge', 0.5, { ry: 0.1 });
  rod(k, [126.6, 0.6, -32.3], [127.1, 1.35, -32.5], 0.045, 0x6b5436, 'planks'); boards(L, 123.6, -33.1, 131.8, -33.1); boards(L, 123.6, -30.3, 131.8, -30.3); boards(L, 123.6, -33, 123.6, -30.4); boards(L, 131.8, -33, 131.8, -30.4); L.solid(123.6, 131.8, 0.6, -33.1, -30.3);
  reel(L, 133.2, -32.2, 'x', 0x24221f); for (const [x, z, d] of [[122.8, -33.2, undefined], [122.7, -30.2, undefined], [132.6, -30, undefined], [122.4, -31.7, 0.7]] as [number, number, number | undefined][]) cone(k, x, z, d); sign(L, 'ROAD WORK', '+x', 131.95, 1.32, -31.7, 1.7, 0.36, 0.3);
  // Cars along the north kerb, and one that burns across from the substation gate and shows the way in.
  auto(L, 131.4, -36.9, '-x', 0x3f4a3a, 'wagon'); burnt(L, fires, 120, -35.6, '-x', true); auto(L, 112.6, -36.9, '-x', 0x8a8678, 'van'); glassBits(k, 120, -33.9, 1.6, 12);
  for (const x of [126.4, 109]) gratedTree(L, x, -39.6, 3.3); lampPost(L, 118.9, -38.7, 0, 1.7); lampPost(L, 134, -38.7, 0, 1.7); bin(L, 116.6, -38.9); cabinet(L, 111.4, -39.9, 1, 0.9);
  // The far end, where the last of them drove at the fence.
  auto(L, 105.7, -35.4, '-x', 0x4a2a28, 'sedan', 'open'); auto(L, 105.6, -30.7, '-x', 0x6f726c, 'wagon', 'shut', 0.06); skid(k, [114, -30.4], [108, -30.7], -0.006); covered(L, 108.7, -33.4, 0.5, 0x7d7f78); suitcase(k, 107.6, -33.2, 1, 0x3b4a3c, 0.6, true); suitcase(k, 104.1, -33, 1.5, 0x5b4632, 0.55); spilt(k, 104.4, -32, 1.3, 0x2f3b46); glassBits(k, 103.8, -30.6, 0.7, 8);
  for (const x of [105, 113, 128, 133]) drain(k, x, -28.3);
}
