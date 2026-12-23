import type { Game } from './game';
import type { Item } from './story';
import { STEPS } from './story';

/** What story things are called, at the side of the screen and in the inventory. */
export const NAMES: Record<Item, string> = { key: 'Kiosk key', cutters: 'Bolt cutters', flatkey: 'Flat 2C key', battery: 'Pump battery', fuse: 'Gate fuse', flare: 'Flare gun' };

/** One slot of the inventory. `key` is the control that uses it, `on` marks what is in the hands. */
export interface Slot { name: string; count?: string; text: string; icon: string; key?: string; on?: boolean }

const KEYS = '<circle cx="16" cy="16" r="8"/><path d="M22 22 40 40M34 34l5-5M29 29l4-4"/>';
const ICON = {
  pipe: '<path d="M10 40 36 14M32 8l8 8"/>', axe: '<path d="M12 42 32 12M25 9c6-4 13-2 16 5l-10 5z"/>',
  pistol: '<path d="M6 14h34v9H22l-3 5h-4l-3 12H6l4-17H6z"/>', shotgun: '<path d="M4 30l10-6h30M14 24l-3 6-7 6M24 29h14"/>',
  ammo: '<path d="M10 40V20l4-8 4 8v20zM28 40V20l4-8 4 8v20z"/>', shells: '<path d="M10 40V14h10v26zM10 33h10M28 40V14h10v26zM28 33h10"/>',
  bottle: '<path d="M20 20h8l6 8v14H14V28zM21 20v-7h6v7M24 11c-4-4 2-5 0-9"/>', bandage: '<circle cx="24" cy="24" r="15"/><path d="M24 17v14M17 24h14"/>',
  board: '<path d="M5 18h38v12H5zM11 24h.1M37 24h.1"/>', fuel: '<path d="M11 14h20l6 6v22H11zM17 14V7h9v7M18 23l12 12M30 23 18 35"/>', key: KEYS, flatkey: KEYS,
  cutters: '<path d="M14 42 27 18M34 42 21 18M27 18l5-11-8 6-8-6 5 11"/>', battery: '<path d="M7 16h34v24H7zM13 16v-5h6v5M29 16v-5h6v5M13 28h7M28 28h7M31.5 24.5v7"/>',
  fuse: '<path d="M8 17h8v14H8zM32 17h8v14h-8zM16 20h16v8H16zM18 24c4-4 8 4 12 0"/>', flare: '<path d="M5 14h30v10H22l-3 16h-8l2-16H5zM39 12l4-4M40 19h5M39 26l4 4"/>',
};
const ABOUT: Record<Item, string> = {
  key: 'Red tag. Opens the gas station kiosk.', cutters: 'For the chain on the park shed.', flatkey: 'Blue tag. Opens flat 2C.',
  battery: 'Still charged. For the radio in 4A.', fuse: 'Fits the panel in the control room.', flare: 'One shot. Fire it from the jetty tower.',
};

/** Everything being carried that is still of some use. */
export function bagItems(g: Game): Slot[] {
  const p = g.player, out: Slot[] = [], add = (id: keyof typeof ICON, name: string, text: string, more: Partial<Slot> = {}) => out.push({ name, text, icon: ICON[id], ...more });
  add('pipe', 'Lead pipe', 'Quiet. Tires you out.', { key: 'Digit1', on: p.weapon === 'pipe' });
  add('pistol', 'Pistol', 'Aim for the head.', { count: `${p.mag}`, key: 'Digit2', on: p.weapon === 'pistol' });
  if (p.hasShotgun) add('shotgun', 'Shotgun', 'Best up close.', { count: `${p.tube}`, key: 'Digit3', on: p.weapon === 'shotgun' });
  if (p.hasAxe) add('axe', 'Fire axe', 'Slow, but it hits hard.', { key: 'Digit4', on: p.weapon === 'axe' });
  if (p.reserve) add('ammo', 'Pistol ammo', 'Spare rounds.', { count: `${p.reserve}` });
  if (p.shells) add('shells', 'Shotgun shells', p.hasShotgun ? 'Spare shells.' : 'No shotgun yet.', { count: `${p.shells}` });
  if (p.bottles) add('bottle', 'Fire bottle', 'Throw it at a group.', { count: `${p.bottles}`, key: 'KeyG' });
  if (p.bandages) add('bandage', 'Bandage', 'Takes a moment. Heals you.', { count: `${p.bandages}`, key: 'KeyH' });
  if (p.boards) add('board', 'Board', 'Hold use at a door to block it.', { count: `${p.boards}`, key: 'KeyE' });
  if (p.fuel) add('fuel', 'Fuel can', 'For the generator.', { count: `${p.fuel}` });
  const at = (id: string) => g.step >= STEPS.findIndex((k) => k.id === id), open = (name: string) => g.level.doors.some((d) => d.name === name && !d.locked);
  const spent: Record<Item, boolean> = { key: at('depot') || open('kiosk'), cutters: at('depot') || open('shed'), flatkey: at('depot') || open('2C'), battery: g.radioUsed, fuse: g.acts.gateOn, flare: g.acts.lit };
  for (const i of g.items) if (!spent[i]) add(i, NAMES[i], ABOUT[i]);
  return out;
}
