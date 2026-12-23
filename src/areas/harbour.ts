import { mat } from '../materials';
import type { Level } from '../level';
import { HARBOUR } from '../floors';

/** Placeholder until the real one is drawn: a bare floor. */
export function buildHarbour(L: Level) {
  L.box(0, 44, -0.2, 0, -36, 36, mat(0x4a4d50, 'grunge'), false);
  L.lamps[HARBOUR] = { warm: [], red: [] };
}
