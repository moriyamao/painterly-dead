import { mat } from '../materials';
import type { Level } from '../level';
import { DEPOT } from '../floors';

/** Placeholder until the real one is drawn: a bare floor. */
export function buildDepot(L: Level) {
  L.box(2, 38, -0.2, 0, 4, 34, mat(0x4a4d50, 'grunge'), false);
  L.lamps[DEPOT] = { warm: [], red: [] };
}
