import type { Game } from './game';
import type { Item } from './story';
import { STEPS } from './story';
import { MEDKIT } from './moves';

/** What story things are called, at the side of the screen and in the inventory. */
export const NAMES: Record<Item, string> = { key: 'Kiosk key', cutters: 'Bolt cutters', flatkey: 'Flat 2C key', battery: 'Fish tank battery', fuse: 'Gate fuse', flare: 'Flare gun', card: 'Clinic gate card', handle: 'Hydrant key', filmkey: 'Flat 2E key', sewkey: 'Flat 3E key', cable: 'Radio cable', pills: 'Heart pills', jerry: 'Bus fuel can', gatekey: 'Depot gate key', cartridge: 'Flare', dockkey: 'Dock gate key', bell: 'Little brass bell' };

/** One slot of the inventory. `key` is the control that uses it, `on` marks what is in the hands. */
export interface Slot { name: string; count?: string; text: string; icon: string; key?: string; on?: boolean; /** Three of these make a medkit: choosing the slot does it. */ mix?: boolean }

const KEYS = '<circle cx="16" cy="16" r="8"/><path d="M22 22 40 40M34 34l5-5M29 29l4-4"/>';
const ICON = {
  pipe: '<path d="M10 40 36 14M32 8l8 8"/>', axe: '<path d="M12 42 32 12M25 9c6-4 13-2 16 5l-10 5z"/>',
  pistol: '<path d="M6 14h34v9H22l-3 5h-4l-3 12H6l4-17H6z"/>', shotgun: '<path d="M4 30l10-6h30M14 24l-3 6-7 6M24 29h14"/>',
  ammo: '<path d="M10 40V20l4-8 4 8v20zM28 40V20l4-8 4 8v20z"/>', shells: '<path d="M10 40V14h10v26zM10 33h10M28 40V14h10v26zM28 33h10"/>',
  bottle: '<path d="M20 20h8l6 8v14H14V28zM21 20v-7h6v7M24 11c-4-4 2-5 0-9"/>', bandage: '<circle cx="24" cy="24" r="15"/><path d="M24 17v14M17 24h14"/>',
  board: '<path d="M5 18h38v12H5zM11 24h.1M37 24h.1"/>', fuel: '<path d="M11 14h20l6 6v22H11zM17 14V7h9v7M18 23l12 12M30 23 18 35"/>', key: KEYS, flatkey: KEYS, filmkey: KEYS, sewkey: KEYS, gatekey: KEYS, dockkey: KEYS,
  cable: '<circle cx="24" cy="24" r="15"/><circle cx="24" cy="24" r="9"/><path d="M39 24v14h5"/>', pills: '<path d="M14 16h20v26H14zM12 8h24v8H12zM14 24h20M14 34h20"/>', jerry: '<path d="M11 14h20l6 6v22H11zM17 14V7h9v7M18 23l12 12M30 23 18 35"/>', cartridge: '<path d="M16 18h16v24H16zM19 18V8h10v10M16 35h16"/>',
  cutters: '<path d="M14 42 27 18M34 42 21 18M27 18l5-11-8 6-8-6 5 11"/>', battery: '<path d="M7 16h34v24H7zM13 16v-5h6v5M29 16v-5h6v5M13 28h7M28 28h7M31.5 24.5v7"/>',
  knife: '<path d="M9 41 23 27M23 27 40 6c2 9-3 17-11 25zM7 35l8 8"/>', m16: '<path d="M3 22h8l3-4h16l2 3h13v3H31l-2 4h-4l2 10h-6l-2-9h-4l-3 6H9l2-7-8 2z"/>', grenade: '<circle cx="22" cy="29" r="12"/><path d="M18 17v-6h8v6M26 12l9 9M14 11a4 4 0 1 0 4 2"/>',
  medkit: '<path d="M6 15h36v25H6zM17 15V9h14v6M24 21v13M17.5 27.5h13"/>', card: '<path d="M6 12h36v24H6zM6 19h36M12 28h10"/>', handle: '<path d="M24 14v26M12 10h24v5H12zM20 40h8v4h-8z"/>',
  bell: '<path d="M12 36c5-4 4-12 5-17 1-4 4-6 7-6s6 2 7 6c1 5 0 13 5 17zM24 13V5M20 36a4 4 0 0 0 8 0"/>',
  fuse: '<path d="M8 17h8v14H8zM32 17h8v14h-8zM16 20h16v8H16zM18 24c4-4 8 4 12 0"/>', flare: '<path d="M5 14h30v10H22l-3 16h-8l2-16H5zM39 12l4-4M40 19h5M39 26l4 4"/>',
};
const ABOUT: Record<Item, string> = {
  key: 'Red tag. Opens the gas station kiosk.', cutters: 'For the chain on the park shed.', flatkey: 'Blue tag. Opens flat 2C.',
  battery: 'Still charged. For the radio in 4A.', fuse: 'For the gate panel in the control room.', flare: 'Holds one flare. Fire it from the tower on the dock.',
  card: 'Opens the clinic gate, once there is power.', handle: 'Turns on a street hydrant.',
  filmkey: 'White tag. Opens flat 2E, on the second floor.', sewkey: 'Purple tag. Opens flat 3E, on the third floor.',
  cable: 'For the radio. It goes in at the window in 4D.', pills: 'For Mr. Okafor.', jerry: 'For Nena\'s bus.', gatekey: 'Yellow tag. Opens the padlock on the depot gate.', cartridge: 'Goes in the flare gun.', dockkey: 'Blue tag. Opens the gate to the dock.', bell: 'Mr. Pruitt\'s wife rang it for dinner.',
};

/** Everything being carried that is still of some use. */
export function bagItems(g: Game): Slot[] {
  const p = g.player, out: Slot[] = [], add = (id: keyof typeof ICON, name: string, text: string, more: Partial<Slot> = {}) => out.push({ name, text, icon: ICON[id], ...more });
  if (p.soldier) {
    add('m16', 'M16', 'Three rounds at a time.', { count: `${p.rifleMag}`, key: 'Digit5', on: p.weapon === 'm16' });
    add('knife', 'Swiss knife', 'Quick and quiet. Get close.', { key: 'Digit1', on: p.weapon === 'knife' });
  } else add('pipe', 'Lead pipe', 'Quiet. Tires you out.', { key: 'Digit1', on: p.weapon === 'pipe' });
  add('pistol', 'Pistol', 'Aim for the head.', { count: `${p.mag}`, key: 'Digit2', on: p.weapon === 'pistol' });
  if (p.hasShotgun) add('shotgun', 'Shotgun', 'Best up close.', { count: `${p.tube}`, key: 'Digit3', on: p.weapon === 'shotgun' });
  if (p.hasAxe) add('axe', 'Fire axe', 'Slow, but it hits hard.', { key: 'Digit4', on: p.weapon === 'axe' });
  if (p.reserve) add('ammo', 'Pistol ammo', 'Spare rounds.', { count: `${p.reserve}` });
  if (p.soldier && p.rifleReserve) add('ammo', 'Rifle ammo', 'For the M16.', { count: `${p.rifleReserve}` });
  if (p.shells) add('shells', 'Shotgun shells', p.hasShotgun ? 'Spare shells.' : 'No shotgun yet.', { count: `${p.shells}` });
  if (p.bottles) add('bottle', 'Fire bottle', 'Throw it at a group.', { count: `${p.bottles}`, key: 'KeyG' });
  if (p.grenades) add('grenade', 'Grenade', 'Stand well back.', { count: `${p.grenades}`, key: 'KeyT' });
  if (p.bandages) {
    const mix = p.soldier && p.bandages >= MEDKIT.cost && p.medkits < MEDKIT.max;
    add('bandage', 'Bandage', !p.soldier ? 'Takes a moment. Heals you.' : mix ? 'Heals a quarter. Mix three into a medkit.' : 'Heals a quarter. Three make a medkit.', { count: `${p.bandages}`, key: mix ? 'KeyB' : 'KeyH', mix });
  }
  if (p.medkits) add('medkit', 'Medkit', 'Heals you completely.', { count: `${p.medkits}`, key: 'KeyJ' });
  if (p.boards) add('board', 'Board', 'Hold use at a door to block it.', { count: `${p.boards}`, key: 'KeyE' });
  if (p.fuel) add('fuel', 'Fuel can', 'For the generator.', { count: `${p.fuel}` });
  const at = (id: string) => g.step >= STEPS.findIndex((k) => k.id === id), open = (name: string) => g.level.doors.some((d) => d.name === name && !d.locked);
  const spent: Record<Item, boolean> = { key: at('depot') || open('kiosk'), cutters: at('depot') || open('shed'), flatkey: at('depot') || open('2C'), battery: g.radioUsed, fuse: g.acts.gateOn, flare: g.acts.lit, card: g.city.open || at('fuel'), handle: g.city.wet || at('fuel'), filmkey: at('depot') || open('2E'), sewkey: at('depot') || open('3E'), cable: at('radio'), pills: at('down'), jerry: at('fuse'), gatekey: at('hold'), cartridge: g.acts.lit, dockkey: at('beacon'), bell: false };
  for (const i of g.items) if (!spent[i]) add(i, NAMES[i], ABOUT[i], i === 'bell' ? { key: 'KeyN' } : {});
  return out;
}
