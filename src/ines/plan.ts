import raw from './hospital.json';
import type { Pt } from '../nav';

/**
 * The hospital stands on a patch of the world where nothing else has rules of its own.
 * The drawing counts from its own corner: `at` turns one of its points into a world point.
 */
export const OX = 40, OZ = -46, HIGH = 3.2, DOOR = 2.3;
export const at = (x: number, z: number): Pt => ({ x: x + OX, z: z + OZ });

type R4 = [number, number, number, number];
const move = (r: number[]): R4 => [r[0] + OX, r[1] + OZ, r[2] + OX, r[3] + OZ];
export type Face = '+x' | '-x' | '+z' | '-z';
export interface Room { id: string; name: string; rect: R4 }
export interface Wall { axis: 'x' | 'z'; at: number; from: number; to: number; gaps: { center: number; width: number }[] }
export interface DoorPlan { id: string; axis: 'x' | 'z'; x: number; z: number; width: number }
export interface Pane { room: string; axis: 'x' | 'z'; x: number; z: number; width: number; view: string }
export interface Piece { room: string; kind: string; rect: R4; height: number; faces: Face }

export const ROOMS: Room[] = raw.rooms.map((r) => ({ id: r.id, name: r.name, rect: move(r.rect) }));
export const WALLS: Wall[] = raw.walls.map((w) => {
  const a = w.axis === 'x' ? OX : OZ, c = w.axis === 'x' ? OZ : OX;
  return { axis: w.axis as 'x' | 'z', at: w.at + c, from: w.from + a, to: w.to + a, gaps: w.gaps.map((g) => ({ center: g.center + a, width: g.width })) };
});
export const DOORS: DoorPlan[] = raw.doors.map((d) => ({ ...d, axis: d.axis as 'x' | 'z', x: d.x + OX, z: d.z + OZ }));
export const PANES: Pane[] = raw.windows.map((w) => ({ ...w, axis: w.axis as 'x' | 'z', x: w.x + OX, z: w.z + OZ }));
export const PIECES: Piece[] = raw.furniture.map((f) => ({ ...f, rect: move(f.rect), faces: f.faces as Face }));
export const LAMPS = raw.lights.map((l) => ({ room: l.room, x: l.x + OX, z: l.z + OZ }));

/** Passages are open floor; the others are rooms behind doors. */
export const HALLS = new Set(['N', 'J', 'K', 'S', 'W0', 'W1', 'E1', 'W2', 'E2', 'W3', 'E3']);
export function roomAt(x: number, z: number): Room | null {
  for (const r of ROOMS) if (x >= r.rect[0] && x < r.rect[2] && z >= r.rect[1] && z < r.rect[3]) return r;
  return null;
}
export const room = (id: string) => ROOMS.find((r) => r.id === id)!;
