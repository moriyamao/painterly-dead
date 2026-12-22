import raw from '../../docs/design/condo-floors.json';
import type { ZType } from '../zombies';

/** The drawn plan of the upper storeys. The format is described in docs/design/condo-floors-brief.md. */
export type Dir = '+x' | '-x' | '+z' | '-z';
export type Rect = [number, number, number, number];
export interface Piece { room: string; kind: string; rect: Rect; height: number; faces: Dir; solid: boolean; note?: string }
export interface FloorPlan {
  level: number;
  rooms: { id: string; name: string; rect: Rect; floor: string; idea: string; object: string }[];
  walls: { axis: 'x' | 'z'; at: number; from: number; to: number; gaps: { center: number; width: number }[] }[];
  doors: { id: string; axis: 'x' | 'z'; x: number; z: number; width: number; state: 'open' | 'closed' | 'locked' }[];
  windows: { wall: 'north' | 'south' | 'west'; at: number }[];
  furniture: Piece[];
  zombies: { type: ZType; x: number; z: number }[];
  items: { type: string; x: number; z: number }[];
  people: { id: string; x: number; z: number; faces: Dir }[];
  notes: { id: string; x: number; y: number; z: number; subject: string }[];
}
export const PLANS = (raw as unknown as { floors: FloorPlan[] }).floors;
