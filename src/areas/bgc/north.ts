import type { Level } from '../../level';
import type { Blaze } from '../city-parts';
import { type Pickup, type Spawns } from './common';
import { buildEngine } from './north-engine';
import { buildSeventh } from './north-seventh';
import { buildStreet } from './north-street';
import { buildYard } from './north-yard';

export const ZOMBIES: Spawns = {
  // Most of them stand in the open lane and in the firelight. One is in each of the two ways to the breaker, and the listener is by the burning transformer.
  breaker: [['walker', 143.8, -11], ['walker', 141.2, -24.6], ['walker', 142.6, -33.6], ['walker', 128, -34.8], ['walker', 114.4, -32], ['walker', 104.2, -20.4], ['listener', 125.6, -14.4]],
  valve: [['walker', 91.2, 27.9], ['walker', 95.2, 22.6], ['walker', 93.8, 7.6], ['walker', 91.4, -5.2], ['walker', 97.6, -22.4], ['walker', 92.4, 67], ['dog', 92.4, -32.6], ['dog', 90.4, -30.2]],
};
export const PICKUPS: Pickup[] = [
  ['ammo', 145.3, -7.6, 0.62],       // on the ammunition crate behind the sandbags
  ['rounds', 128.35, -12.75, 0.87],  // on the keeper's table
  ['bandage', 101.4, -13, 0.62],     // on the first-aid crate in the yard
  ['rounds', 96.6, -36.3, 0.62],     // on the crate by the police car
  ['bandage', 99.5, 65.5, 0.57],     // on a box in the bus queue
  ['bottle', 88.5, 31.3, 0.87],      // on a cafe table
];

/** 9th Avenue north of the checkpoint, 26th Street with the substation, and all of 7th Avenue with the fire engine. x 81 to 147.5. */
export function buildNorth(L: Level, fires: Blaze[]) {
  buildStreet(L, fires); buildYard(L, fires); buildEngine(L); buildSeventh(L, fires);
}
