import type { Kit } from '../../interiors/kit';
import type { Level } from '../../level';
import type { ZType } from '../../zombies';
import { building, type Built, type Plan } from '../build';

/** Zombies by the step at which they turn up: kind, x, z. */
export type Spawns = Record<string, [ZType, number, number][]>;
/** Kind, x, z and the height it lies at. */
export type Pickup = [type: 'ammo' | 'rounds' | 'health' | 'bandage' | 'grenade' | 'bottle', x: number, z: number, y: number];

/** What is tall throws no shadow and is drawn in stretches, so it has a kit of its own. */
export const Tall = {} as { kit: Kit };
/** A building along the way. */
export const fronts = (L: Level, p: Omit<Plan, 'near' | 'shade'>): Built => building(Tall.kit, { ...p, near: true, shade: L.shade });
