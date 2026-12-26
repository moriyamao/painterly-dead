import type { Pt } from './nav';

/**
 * The game's rules are flat, so each storey has its own patch of the map: same plan, shifted sideways.
 * The stair core joins them. Halfway up, on the landing, whoever crosses the middle line is moved to
 * the same spot of the next storey's copy, which is drawn identically, so the climb looks continuous.
 */
export const RISE = 3, TOP = 3;
/** Where storey 0 (ground) to 3 (the fourth floor) lie. Whole metres, so the nav grids line up. */
export const OFFSET: readonly Pt[] = [{ x: 0, z: 0 }, { x: 90, z: 0 }, { x: 90, z: 40 }, { x: 90, z: -40 }, { x: 150, z: 0 }, { x: 200, z: 0 }, { x: 290, z: 0 }, { x: 129, z: 0 }];
/** Places away from Marrow Court. Each is a patch of its own, like a storey, but no stairs lead there. */
export const DEPOT = 4, HARBOUR = 5, CITY = 6;
/** Ground that can be walked on in those places, in their own coordinates: x0, x1, z0, z1. */
export const GROUNDS: Record<number, [number, number, number, number]> = { [DEPOT]: [-7.6, 43.6, -39.6, 74.6], [HARBOUR]: [0, 60, -36, 79], [CITY]: [-2, 190, -41, 81] };
/** Inside the bus on the way to the harbour. A small patch between the upper storeys and the depot, where nothing else is. */
export const RIDE = 7;
GROUNDS[RIDE] = [0.1, 9.5, 0.8, 2.8];
const riding = (x: number, z: number) => x > 128.6 && x < 140 && z > -6 && z < 10;
/** From a point on the street to the same point as the city has it: add to x. The city's x 0 is the street's x 79. */
export const SEAM = 211;
/** Under the open sky: moonlight, rain and wet steps. */
export const outdoors = (floor: number) => floor === 0 || floor === HARBOUR || floor === CITY;
/** The bus yard behind the depot has no roof, though the rest of the depot has. World coordinates. */
export const inYard = (x: number, z: number) => x > OFFSET[DEPOT].x - 7.4 && x < OFFSET[DEPOT].x + 36.9 && z > -27.9 && z < 3.9;
/** The market, the ice room, the terminal and the waiting room of the harbour stand under one roof: x0, x1, z0, z1 between the outer walls, in the harbour's own coordinates. */
export const HALLS = { x0: 2, x1: 59.8, z0: 36, z1: 79, high: 3.6 };
/** Is this world point under it? No rain falls there and no moon gets in, though the rest of the harbour is open. */
export const roofed = (x: number, z: number) => x > 200 + HALLS.x0 && x < 200 + HALLS.x1 && z > HALLS.z0 && z < HALLS.z1;
/** Stair core, inner faces: the west lane climbs to the landing, the east lane comes up from below. */
export const CORE = { x0: 34.3, x1: 37.8, z0: 4.1, z1: 11.2, mid: 36, landing: 5.9, foot: 10.4 };

export function floorAt(x: number, z: number): number { return x < 80 ? 0 : riding(x, z) ? RIDE : x > 262 ? CITY : x > 195 ? HARBOUR : x > 140 ? DEPOT : z > 40 ? 2 : z < 0 ? 3 : 1; }
/** Is this world point inside the condo's outline, on any storey? */
export function inCondo(x: number, z: number): boolean {
  if (riding(x, z)) return false;
  if (x > 140) return x < 195 && !inYard(x, z);   // the depot has a roof too, except over its yard
  const o = OFFSET[floorAt(x, z)], lx = x - o.x, lz = z - o.z;
  return lx > 2 && lx < 38 && lz < 34 && lz > (lx > 26 ? 4 : 8);
}
export function inCore(x: number, z: number): boolean {
  if (x > 140) return false;
  const o = OFFSET[floorAt(x, z)], lx = x - o.x, lz = z - o.z;
  return lx > CORE.x0 && lx < CORE.x1 && lz > CORE.z0 && lz < CORE.z1;
}
/** Height of the walking surface above that storey's own floor. */
export function heightAt(x: number, z: number): number {
  if (x < 80 && (x < CORE.x0 || x > CORE.x1 || z < CORE.z0 || z > CORE.z1)) return 0;
  if (!inCore(x, z)) return 0;
  const f = floorAt(x, z), o = OFFSET[f], west = x - o.x < CORE.mid;
  if (!west && f === 0) return 0;
  const t = Math.max(0, Math.min(1, (CORE.foot - (z - o.z)) / (CORE.foot - CORE.landing)));
  return (west ? 1 : -1) * t * RISE / 2;
}
/** Carry a walker over the middle of a landing to the next storey. `fromX` is where the step began. */
export function warp(p: Pt, fromX: number): boolean {
  if (p.x > 140 || (p.x < 80 && (p.x < 35 || p.x > 38))) return false;
  const f = floorAt(p.x, p.z), o = OFFSET[f], line = o.x + CORE.mid;
  const lz = p.z - o.z;
  if (lz < CORE.z0 || lz > CORE.landing + 0.2) return false;
  const to = fromX < line && p.x >= line ? f + 1 : fromX >= line && p.x < line ? f - 1 : -1;
  if (to < 0 || to > TOP) return false;
  p.x += OFFSET[to].x - o.x; p.z += OFFSET[to].z - o.z;
  return true;
}
/** The street and the city are drawn side by side: what to add to x to see something in one from the other. 0 where that does not apply. */
export function across(eye: Pt, it: Pt): number { const a = floorAt(eye.x, eye.z), b = floorAt(it.x, it.z); return a === CITY && b === 0 ? SEAM : a === 0 && b === CITY ? -SEAM : 0; }
/** How to draw or reach something on the other side of a landing: add x, z and y to bring it next to `eye`. */
export const NEAR = { x: 0, y: 0, z: 0 };
export function bring(eye: Pt, it: Pt, out = NEAR) {
  out.x = out.y = out.z = 0;
  const a = floorAt(eye.x, eye.z), b = floorAt(it.x, it.z);
  if (Math.abs(a - b) !== 1 || !inCore(eye.x, eye.z) || !inCore(it.x, it.z)) return out;
  out.x = OFFSET[a].x - OFFSET[b].x; out.z = OFFSET[a].z - OFFSET[b].z; out.y = (b - a) * RISE;
  return out;
}
