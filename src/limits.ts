import type { Game } from './game';
import type { Door } from './level';
import { CITY, DEPOT, OFFSET, floorAt, inCondo } from './floors';
import { STEPS, type Item } from './story';

/** What the story keeps shut until it gets there. A door says why when it is tried; nobody else can open it either. */
const at = (id: string) => STEPS.findIndex((k) => k.id === id);
const CLIMB = at('climb'), REFUGE = at('refuge'), BATTERY = at('battery'), RADIO = at('plug'), SIEGE = at('siege'), DOWN = at('down'), FUSE = at('diesel'), PANEL = at('gate'), LOCK = at('lock'), HOLD = at('hold');

/** From which step on a thing can be picked up. */
const SINCE: Partial<Record<Item, number>> = { card: at('card'), handle: at('valve'), flatkey: BATTERY, battery: BATTERY, fuse: at('fuse'), flare: at('harbour'), cable: at('aerial'), pills: at('pills'), jerry: at('diesel'), gatekey: at('lock'), cartridge: at('cartridge'), dockkey: at('dockgate') };
export const tooSoon = (g: Game, item: Item) => !g.waveMode && g.step < (SINCE[item] ?? 0);

/** Why this door stays shut for now, or nothing. Whoever is already behind it can always get out. */
export function held(g: Game, d: Door): string {
  if (g.waveMode) return '';
  const s = g.step, p = g.player, name = d.name;
  if (name === 'front') {
    if (s < CLIMB || s >= SIEGE || !inCondo(p.x, p.z)) return '';
    return s === CLIMB ? 'He went up the stairs, not outside.' : s >= DOWN ? 'Not yet. We wait for Nena\'s bus in the lobby.' : 'Not yet. I\'m not done in here.';
  }
  if (name.startsWith('depot-')) {
    // Behind any of them: in the yard, in the rooms along the hall, in the offices. The side door of the control room is the one with rooms on both sides.
    const x = p.x - OFFSET[DEPOT].x, z = p.z - OFFSET[DEPOT].z, here = floorAt(p.x, p.z) === DEPOT, office = here && (z > 34 || (z > 20 && x > 38));
    if (name === 'depot-yard') return here && z < 4 ? '' : s < FUSE ? 'I should talk to Nena first.' : s >= HOLD ? 'Not now. The bus is about to leave.' : '';
    if (name === 'depot-link') return office ? '' : s < LOCK ? 'The offices. I should get the front gate working first.' : s >= HOLD ? 'Not now. The bus is about to leave.' : '';
    if (here && z > 20) return '';
    if (name === 'depot-control') return s < PANEL ? 'Not yet. I need a fuse first.' : '';
    return name !== 'depot-canteen' && s < FUSE ? 'I should talk to Nena first.' : '';
  }
  if (name.length !== 2 || (name[0] !== '2' && name[0] !== '4') || s < CLIMB) return '';
  const f = floorAt(d.x, d.z), z = p.z - OFFSET[f].z;
  if (floorAt(p.x, p.z) === f && f !== CITY && (z > 22 || z < 18) && p.x - OFFSET[f].x < 33.8) return '';
  if (name[0] === '2') return s >= BATTERY ? '' : s === REFUGE ? 'Locked. Somebody\'s alive upstairs, in 3B.' : 'Locked. He went further up, not in here.';
  return s >= RADIO ? '' : s < REFUGE ? 'Locked. I can hear somebody on the floor below.' : s < BATTERY ? 'Locked. The people in 3B might know more.' : 'Locked. The radio\'s no use without a battery anyway.';
}
