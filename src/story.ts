import type { Game } from './game';
import type { ZType } from './zombies';
import { difficulty } from './progression';

export interface Mark { x: number; z: number; label: string }
export interface Step {
  id: string; act: string;
  text: (g: Game) => string;
  target: (g: Game) => Mark | null;
  /** The next step begins as soon as this is true. */
  done: (g: Game) => boolean;
  /** Save when this step begins. */
  checkpoint?: boolean;
}

/** The story in order. New objectives are entries here; the rules they check live in Game. */
export const STEPS: Step[] = [
  { id: 'fuel', act: 'Blackout', text: g => g.fuelText(), target: g => g.fuelTarget(), done: g => g.powerOn },
  {
    id: 'boss', act: 'The Super', checkpoint: true,
    text: () => 'Kill <b>The Super</b> in the condo stairwell lobby (red door at the far end of the corridor).',
    target: g => g.boss && g.boss.state !== 'dead' ? g.pointAt(g.boss, 'The Super') : null,
    done: g => g.bossDead,
  },
  { id: 'done', act: 'The Super', text: () => 'The stairwell is clear.', target: () => null, done: () => false },
];

export interface Save {
  v: 1; mode: keyof typeof difficulty; step: string;
  time: number; kills: number; shots: number; hits: number; headshots: number; fuel: number; power: boolean;
  player: { x: number; z: number; yaw: number; health: number; mag: number; reserve: number; boards: number; fuel: number; weapon: 'pipe' | 'pistol'; light: boolean };
  taken: string[];
  doors: { name: string; open: boolean; barricaded: boolean }[];
  zombies: { type: ZType; x: number; z: number; hp: number }[];
}

const KEY = 'pd.save', TYPES = ['walker', 'runner', 'brute'];
const num = (...n: unknown[]) => n.every(v => typeof v === 'number' && Number.isFinite(v));
const count = (...n: unknown[]) => n.every(v => Number.isSafeInteger(v) && (v as number) >= 0);

/** The stored checkpoint, or null if there is none or it cannot be trusted. */
export function loadSave(): Save | null {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) || 'null'), p = s?.player;
    const ok = s && s.v === 1 && Object.hasOwn(difficulty, s.mode) && STEPS.some(k => k.id === s.step && k.id !== 'done')
      && num(s.time) && s.time >= 0 && count(s.kills, s.shots, s.hits, s.headshots, s.fuel) && s.fuel <= 3
      && typeof s.power === 'boolean' && s.power === (s.step !== 'fuel')
      && num(p.x, p.z, p.yaw, p.health) && p.health > 0 && count(p.mag, p.reserve, p.boards, p.fuel)
      && (p.weapon === 'pipe' || p.weapon === 'pistol') && typeof p.light === 'boolean'
      && s.taken.every((k: unknown) => typeof k === 'string')
      && s.doors.every((d: any) => typeof d.name === 'string' && typeof d.open === 'boolean' && typeof d.barricaded === 'boolean')
      && s.zombies.length <= 60 && s.zombies.every((z: any) => TYPES.includes(z.type) && num(z.x, z.z, z.hp) && z.hp > 0);
    return ok ? s : null;
  } catch { return null; }
}
export function storeSave(s: Save) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* the run still keeps it in memory */ } }
export function clearSave() { try { localStorage.removeItem(KEY); } catch { /* storage refused */ } }
