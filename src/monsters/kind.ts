import type { Game } from '../game';
import type { Zombie } from '../zombies';
import type { PlayerSense } from '../zombies';
import type { Box } from '../nav';
import { LISTENER } from './listener';
import { BILGE } from './bilge';
import { DROWNED } from './drowned';
import { DOG } from './dog';
import { ARMOR } from './armor';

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

  // ---- only for one that wears plates ----
  /** Is there steel between him and whoever stands at (x, z)? Bullets, blades and boots from there do nothing. */
  guards?(z: Zombie, x: number, z0: number): boolean;
  /** Its own hit test: how far off, whether that is a soft spot, and whether it is steel. `box` is the usual one. */
  ray?(z: Zombie, ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, box: Box, settled: boolean): { t: number; core: boolean; plate: boolean };
  /** So many blows have just been turned by the plates. */
  struck?(z: Zombie, g: Game, blows: number): void;
  /** Hurt, and still alive. */
  hurt?(z: Zombie, g: Game): void;
  /** Something went off, or caught fire, at (x, z). */
  heeds?(z: Zombie, x: number, z0: number, g: Game): void;
  /** 0 to 1: how far he bends for what hangs over him here. */
  stoop?(z: Zombie, g: Game): number;
  /** What falls off him, or out of his hands, once he is dead. */
  drop?(z: Zombie, dt: number): void;
}
export const KINDS: { [type: string]: Kind | undefined } = {
  get listener() { return LISTENER; }, get bilge() { return BILGE; }, get drowned() { return DROWNED; }, get dog() { return DOG; }, get armor() { return ARMOR; },
};
