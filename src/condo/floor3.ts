import type { Level } from '../level';
import type { FloorPlan } from './plan';

/** Draws the furniture of floor 3. Hit boxes come from the plan, so nothing here may stick out of its rectangle at walking height. */
export function furnishFloor3(L: Level, plan: FloorPlan) {
  for (const p of plan.furniture) {
    const [x0, z0, x1, z1] = p.rect;
    L.kit.box((x0 + x1) / 2, 0, (z0 + z1) / 2, x1 - x0, p.height, z1 - z0, 0x7a5a38, 'planks');
  }
}
