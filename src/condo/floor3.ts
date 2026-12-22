import type { Level } from '../level';
import type { FloorPlan } from './plan';
import { withoutHiddenFaces } from './floor3-parts';
import { furnishHalls } from './floor3-hall';
import { furnishRefuge, furnishWorkshop } from './floor3-north';
import { furnishSewing, furnishWatch, furnishWater } from './floor3-south';

/** Draws the furniture of floor 3, the storey the survivors held. Hit boxes come from the plan, so nothing here may stick out of its rectangle at walking height. */
export function furnishFloor3(L: Level, plan: FloorPlan) {
  for (const [id, draw] of [['3A', furnishWorkshop], ['3B', furnishRefuge], ['3C', furnishWatch], ['3D', furnishWater], ['3E', furnishSewing]] as const) {
    const [x0, z0, x1, z1] = plan.rooms.find((r) => r.id === id)!.rect;
    withoutHiddenFaces(L.kit, [x0, x1, z0, z1], () => draw(L, plan));
  }
  furnishHalls(L);
}
