import type { Game } from '../game';
import type { Zombie } from '../zombies';
import type { PlayerSense } from '../zombies';
import { LISTENER } from './listener';
import { BILGE } from './bilge';
import { DROWNED } from './drowned';
import { DOG } from './dog';

/** One of the later monsters. What it does not handle itself, the common rules of src/zombies.ts do. */
export interface Kind {
  /** On all fours: its hit test follows the drawn parts, and it stands on `Zombie.limbs`. */
  low?: true;
  /** Metres a second when it has nothing to do. */
  stroll?: number;
  /** Radians of gait a second at this speed. */
  cadence?(v: number): number;
  build(z: Zombie): void;
  /** Bodies on two legs only set their pose here; those on four legs do everything. */
  pose(z: Zombie, wave: number, k: number, dt: number): void;
  /** True if this state is dealt with for this frame. */
  think(z: Zombie, dt: number, g: Game, s: PlayerSense): boolean;
}
export const KINDS: { [type: string]: Kind | undefined } = {
  get listener() { return LISTENER; }, get bilge() { return BILGE; }, get drowned() { return DROWNED; }, get dog() { return DOG; },
};
