import type { Level } from '../../level';
import { mat } from '../../materials';
import { ablaze, truck, type Blaze } from '../city-parts';
import { fronts, type Pickup, type Spawns } from './common';
import { buildAvenue } from './clinic-avenue';
import { buildCheckpoint } from './clinic-checkpoint';
import { buildYard } from './clinic-yard';

export const ZOMBIES: Spawns = {
  drop: [['walker', 132.6, 21.6], ['walker', 139.4, 21]],
  // Inside the search tent, where they are not seen from the street.
  card: [['walker', 130, 15.6], ['walker', 132.2, 15.6]],
  ward: [['walker', 139.4, 36.6], ['walker', 142, 49.6], ['walker', 140.4, 64.4], ['walker', 126, 47.2], ['walker', 121, 39.2], ['runner', 114, 46.4], ['walker', 111, 55.2], ['walker', 103.6, 54.6]],
};
export const PICKUPS: Pickup[] = [
  ['rounds', 134.72, 24.98, 0.94],    // beside the log book
  ['ammo', 127.55, 16.2, 0.62],     // on a case at the back of the search tent
  ['bandage', 111, 38.2, 0.98],     // the nurses' tables
  ['bandage', 121.36, 38.3, 0.98],
  ['grenade', 128.3, 51.65, 0.62],  // the guards' case at the entrance
  ['rounds', 104, 59.7, 0.62],      // the stores
  ['rounds', 126.95, 37.75, 0.88],  // the desk under the queue number: for whoever has a long fight in here
  ['rounds', 137.2, 78.4, 0.62],    // the lost post at the end of 9th
];

/** The army checkpoint, 9th Avenue south of it, and the field clinic. x 98 to 147.5, z 13 to 80. */
export function buildClinic(L: Level, fires: Blaze[]) {
  truck(L, 125.2, 0, false);
  L.solid(100, 133.5, 24, 60.5, 66); L.solid(100, 133.5, 14, 28.6, 33.6);
  const ward = fronts(L, { x0: 100, x1: 133.5, z0: 60.5, z1: 66, h: 26, kind: 'flats', shape: 'rect', seed: 3, water: 1 }); fronts(L, { x0: 100, x1: 133.5, z0: 28.6, z1: 33.6, h: 15, kind: 'block', seed: 1, water: 1 });
  ablaze(L, fires, ward, '-z', 11, 2);
  // End walls, with the way in from 9th Avenue and the roller gate onto 7th.
  L.wall('z', 134, 33.6, 60.5, [[47, 6]], mat(0xb3a995, 'ashlar'), 3.6); L.wall('z', 100, 33.6, 60.5, [[47, 6.2]], mat(0xb3a995, 'ashlar'), 4.4);
  buildCheckpoint(L, fires); buildAvenue(L, fires); buildYard(L);
}
