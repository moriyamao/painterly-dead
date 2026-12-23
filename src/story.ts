import type { Game } from './game';
import { WORN, type ZType } from './zombies';
import { difficulty } from './progression';
import { SHOTGUN, type WeaponId } from './player';
import type { Person, PersonId } from './people';
import { knownFlag, nameOf } from './talk';
import { DEPOT, HARBOUR, OFFSET } from './floors';
import { DEPOT_AT, HARBOUR_AT } from './areas/spots';
import { HOLD, SIGNAL } from './acts';
import { FIRE, BANDAGE } from './moves';

/** A place on an upper storey: 1 is the second floor. Coordinates are those of the plan. */
export const up = (storey: number, x: number, z: number) => ({ x: x + OFFSET[storey].x, z: z + OFFSET[storey].z });
export const PLACES = { refuge: up(2, 29, 25), theo: up(2, 29, 29.8), radio: up(3, 3.1, 24.8), hall: up(3, 20, 13), flatkey: up(1, 26, 25), battery: up(1, 34, 28.3), lobby: up(0, 30, 13), bus: up(0, 57.4, 55.3) };
/** Beside the door of her bus, outside the transit office. */
export const NENA_AT = up(0, 56.1, 54.3);
/** Seconds into the siege: when the first of them arrive, when each push starts, and when the bus is ready. */
/** Where the three make their stand, on the lobby side away from both ways in. */
export const POSTS: Record<string, [number, number]> = { nurse: [27.6, 7.2], student: [29.2, 6.2], groundskeeper: [30.2, 9.6] };
/** The floor each of them holds during the siege and the last fight: x0, x1, z0, z1. */
export const GUARD: Record<string, [number, number, number, number]> = { nurse: [27, 33, 5.2, 10], student: [27.2, 33.6, 4.8, 9], groundskeeper: [27.4, 34, 8.2, 14.6] };
export const SIEGE = { ready: 15, pushes: [15, 32, 50, 68, 86], end: 110, crowd: 22 };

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

/** The two bosses: the caretaker of Marrow Court, and what came up in the harbour. */
export const BIG = 'Mr. Pruitt', BIGGER = 'The Undertow';

/** The story in order. New objectives are entries here; the rules they check live in Game. */
export const STEPS: Step[] = [
  { id: 'fuel', act: 'Blackout', text: g => g.fuelText(), target: g => g.fuelTarget(), done: g => g.powerOn },
  {
    id: 'boss', act: 'The caretaker', checkpoint: true,
    text: g => g.boss?.loose ? '<b>Mr. Pruitt</b> got out of the stairwell. Stop him.' : 'The caretaker, <b>Mr. Pruitt</b>, is in the stairwell lobby, behind the red door at the far end of the corridor. Fight him off.',
    target: g => g.boss && g.boss.state !== 'dead' ? g.pointAt(g.boss, BIG) : null,
    done: g => g.superStage > 0,
  },
  {
    id: 'climb', act: 'The building wakes up', checkpoint: true,
    text: () => 'Mr. Pruitt broke through the barricade on the stairs. Go up after him.',
    target: g => g.pointAt(PLACES.refuge, 'Upstairs'), done: g => g.reachedRefuge,
  },
  {
    id: 'refuge', act: 'The building wakes up', checkpoint: true,
    text: () => 'There are people alive in <b>flat 3B</b>. Talk to them.',
    target: g => g.pointAt(PLACES.theo, 'Survivors'), done: g => g.batteryAsked || g.items.has('battery'),
  },
  {
    id: 'battery', act: 'The building wakes up', checkpoint: true,
    text: g => g.items.has('flatkey') ? 'Take the pump battery from the fish keeper\u2019s <b>flat 2C</b>, on the second floor.' : 'The radio needs a battery. The fish keeper in <b>2C</b> has one, and the family in <b>2B</b> kept the spare key.',
    target: g => g.items.has('flatkey') ? g.pointAt(PLACES.battery, 'Battery') : g.pointAt(PLACES.flatkey, 'Flat 2B'), done: g => g.items.has('battery'),
  },
  {
    id: 'radio', act: 'The building wakes up', checkpoint: true,
    text: g => g.superStage === 2 ? '<b>Mr. Pruitt</b> heard you. Get away from him, or hurt him until he backs off. Then take the battery to the <b>radio room, 4A</b>.' : 'Take the battery to the <b>radio room, 4A</b>, on the fourth floor.',
    target: g => g.pointAt(PLACES.radio, 'Radio'), done: g => g.radioUsed,
  },
  {
    id: 'hunt', act: 'The building wakes up', checkpoint: true,
    text: () => '<b>Mr. Pruitt</b> is on this floor. Fight him off.',
    target: g => g.boss && g.boss.state !== 'dead' ? g.pointAt(g.boss, BIG) : null, done: g => g.superStage > 4,
  },
  {
    id: 'gather', act: 'The last bus', checkpoint: true,
    text: () => '<b>Nena</b> is waiting with her bus at the transit office. Fetch the others from <b>flat 3B</b>.',
    target: g => g.pointAt(PLACES.refuge, 'Survivors'), done: g => g.escorting,
  },
  {
    id: 'down', act: 'The last bus', checkpoint: true,
    text: () => 'Lead them down to the <b>lobby</b>. They will keep up with you.',
    target: g => g.pointAt(PLACES.lobby, 'Lobby'), done: g => g.inLobby,
  },
  {
    id: 'siege', act: 'The last bus', checkpoint: true,
    text: g => g.siegeT < SIEGE.ready ? `Watch the corridor and the stairs: <b>${Math.ceil(SIEGE.ready - g.siegeT)} s</b>` : `Hold the lobby until the bus is running: <b>${Math.max(0, Math.ceil(SIEGE.end - g.siegeT))} s</b>`,
    target: () => null, done: g => g.siegeT >= SIEGE.end,
  },
  {
    id: 'final', act: 'The last bus', checkpoint: true,
    text: () => '<b>Mr. Pruitt</b> is between you and the street. Finish him.',
    target: g => g.boss && g.boss.state !== 'dead' ? g.pointAt(g.boss, BIG) : null, done: g => g.bossDead,
  },
  {
    id: 'run', act: 'The last bus', checkpoint: true,
    text: () => 'The street is full of them. Do not fight. <b>Run for the bus.</b>',
    target: g => g.pointAt(PLACES.bus, 'Bus'), done: g => Math.hypot(g.player.x - PLACES.bus.x, g.player.z - PLACES.bus.z) < 3.2,
  },
  {
    id: 'depot', act: 'The depot', checkpoint: true,
    text: () => 'The bus is stuck in the depot. Talk to <b>Nena</b>, the driver.',
    target: g => g.pointAt(up(DEPOT, ...DEPOT_AT.driver), 'Nena'), done: g => g.said.has('driver:gate'),
  },
  {
    id: 'fuse', act: 'The depot', checkpoint: true,
    text: () => 'The gate has no power. Get a <b>fuse</b> from the workshop.',
    target: g => g.pointAt(up(DEPOT, ...DEPOT_AT.fuse), 'Fuse'), done: g => g.items.has('fuse'),
  },
  {
    id: 'turned', act: 'The depot', checkpoint: true,
    text: () => 'Something is wrong with Ben. Go and see. If they turn, <b>stop them</b>.',
    target: g => { const k = g.people.find(p => p.id === 'mechanic') ?? g.zombies.find(z => z.was && z.state !== 'dead') ?? g.people.find(p => p.id === 'conductor'); return k ? g.pointAt(k, nameOf('was' in k && k.was ? k.was : (k as Person).id)) : null; },
    done: g => g.acts.bothDown,
  },
  {
    id: 'gate', act: 'The depot', checkpoint: true,
    text: () => 'Put the fuse in the panel in the <b>control room</b>.',
    target: g => g.pointAt(up(DEPOT, ...DEPOT_AT.panel), 'Gate panel'), done: g => g.acts.gateOn,
  },
  {
    id: 'hold', act: 'The depot', checkpoint: true,
    text: g => `The gate is opening. Keep them off the bus: <b>${Math.max(0, Math.ceil(HOLD.end - g.acts.holdT))} s</b>`,
    target: () => null, done: g => g.acts.holdT >= HOLD.end,
  },
  {
    id: 'leave', act: 'The depot', checkpoint: true,
    text: () => 'The gate is open. <b>Get on the bus.</b>',
    target: g => g.pointAt(up(DEPOT, ...DEPOT_AT.board), 'Bus'), done: g => g.acts.boarded,
  },
  {
    id: 'harbour', act: 'The harbour', checkpoint: true,
    text: () => 'The road ends here. There is a ferry, but it needs a signal. Find a <b>flare</b> in the customs shed.',
    target: g => g.pointAt(up(HARBOUR, ...HARBOUR_AT.flare), 'Flare'), done: g => g.items.has('flare'),
  },
  {
    id: 'goodbye', act: 'The harbour', checkpoint: true,
    text: g => g.people.some(k => k.id === 'groundskeeper' && !k.turning) ? 'Mr. Okafor does not look good. <b>Talk to him.</b>' : 'Mr. Okafor has turned. <b>Stop him.</b>',
    target: g => { const k = g.people.find(p => p.id === 'groundskeeper') ?? g.zombies.find(z => z.was === 'groundskeeper' && z.state !== 'dead'); return k ? g.pointAt(k, 'Mr. Okafor') : null; },
    done: g => g.acts.okaforGone,
  },
  {
    id: 'beacon', act: 'The harbour', checkpoint: true,
    text: () => 'Fire the flare from the <b>tower on the jetty</b>.',
    target: g => g.pointAt(up(HARBOUR, ...HARBOUR_AT.beacon), 'Tower'), done: g => g.acts.lit,
  },
  {
    id: 'signal', act: 'The harbour', checkpoint: true,
    text: g => `The ferry saw it. Hold the jetty: <b>${Math.max(0, Math.ceil(SIGNAL.end - g.acts.holdT))} s</b>`,
    target: () => null, done: g => g.acts.holdT >= SIGNAL.end,
  },
  {
    id: 'hulk', act: 'The harbour', checkpoint: true,
    text: () => '<b>The Undertow</b> came out of the water. Kill it.',
    target: g => g.boss && g.boss.state !== 'dead' && g.boss.state !== 'under' ? g.pointAt(g.boss, BIGGER) : null, done: g => g.acts.hulkDead,
  },
  {
    id: 'ferry', act: 'The harbour', checkpoint: true,
    text: () => 'The ferry is here. <b>Get on it.</b>',
    target: g => g.pointAt(up(HARBOUR, ...HARBOUR_AT.board), 'Ferry'), done: g => g.acts.aboard,
  },
  { id: 'done', act: 'The harbour', text: () => 'Get in. Get in!', target: () => null, done: () => false },
];

/** Things carried for a lock. Never used up, so nothing can be wasted. */
export const ITEMS = ['key', 'cutters', 'flatkey', 'battery', 'fuse', 'flare'] as const;
export type Item = typeof ITEMS[number];
export interface Lock { item: Item; place: string; tried: string; hint: string; prompt: string; opened: string; hold: number }
/** Story locks by door name. The item is never behind its own lock. */
export const LOCKS: Record<string, Lock> = {
  kiosk: {
    item: 'key', place: 'Laundry', prompt: 'Unlock the kiosk', hold: 0,
    tried: 'Locked. A note on the glass: BACK IN TEN, DOWN IN THE LAUNDRY.',
    hint: 'The kiosk is locked. Its keeper went to the <b>laundry</b> (room 4 in the condo).',
    opened: 'The kiosk is open.',
  },
  shed: {
    item: 'cutters', place: 'Room 5', prompt: 'Cut the chain', hold: 2,
    tried: 'Chained shut. A tag on the chain: BOLT CUTTERS LENT TO ROOM 5.',
    hint: 'The shed is chained. The bolt cutters were lent to <b>room 5</b> in the condo.',
    opened: 'The chain drops. Something in the park heard it.',
  },
  '2C': {
    item: 'flatkey', place: 'Flat 2B', prompt: 'Unlock flat 2C', hold: 0,
    tried: 'Locked. A card by the bell: SPARE KEY WITH THE FAMILY IN 2B.',
    hint: 'Flat 2C is locked. The family in <b>2B</b> has the spare key.',
    opened: 'Warm, stale water. Nothing hums in here any more.',
  },
};

export interface Note { id: string; x: number; y: number; z: number; wall?: '+x' | '-x'; title: string; text: string[] }
/** Papers to read. `wall` is the way a pinned sheet faces; without it the sheet lies flat. */
export const NOTES: Note[] = [
  { id: 'residents', x: 1.88, y: 1.55, z: 21.6, wall: '-x', title: 'To all residents', text: [
    'The power is out until further notice. The backup generator on the ground floor will run the lights and the stairwell lock, but it needs three cans of fuel.',
    'There is one can in room 3. The gas station and the park shed should have the others.',
    'Please keep out of the stairwell after dark.', 'Management'] },
  { id: 'laundry', x: 6.17, y: 0.88, z: 12.72, title: 'Dom,', text: [
    'Your kiosk key was in your work shirt again. It is on this table, same as last time. Please check your pockets.',
    'I am going up to see what the shouting is about.', 'Ines'] },
  { id: 'student', x: 10.12, y: 1.4, z: 11.68, wall: '+x', title: 'Note to self', text: [
    'The groundskeeper lent me his bolt cutters for the bike lock. I promised to bring them back tonight.',
    'He looked scared. He said he was going to chain up the shed and go home.'] },
  { id: 'shopbook', x: -37.42, y: 1, z: 20.72, title: 'Shop book, Monday', text: [
    '18:10  Sold the last of the batteries.', '18:40  Lights out across the whole block.',
    '19:05  A man by the pumps. Not buying. Just standing there.', '19:20  Four of them now.',
    'Key is still in my work shirt, down in the laundry. Pulled the door shut behind me. Back in ten.'] },
  { id: 'groundskeeper', x: 69.32, y: 1.5, z: 30.6, wall: '-x', title: 'Third night', text: [
    'The flower beds were flat again this morning. Last night I heard keys again, and something big was standing by the pond.',
    'I shouted at it. It turned around and looked at me.', 'I\'m putting a chain on this door and going home.'] },
  { id: 'super', x: 29.14, y: 1.45, z: 28.83, wall: '+x', title: 'Whoever fixes the power', text: [
    'The stairwell door locks when the power is out. I\'m going in there so I can\'t get to anybody.',
    'I got bitten on the arm and it\'s getting worse. I feel really big. I know how that sounds.',
    'If you turn the power on that door will open. Please be careful.'] },
  { id: 'fishkey', ...up(1, 26.2, 22.4), y: 0.56, title: 'For the twins\u2019 party', text: [
    'I am sorry to miss the cake. I have to sit with the tank until the power is back. The little pump battery will not last them the week.',
    'You have my spare key. If I do not come down by Sunday, please feed them.', 'Your neighbour in 2C'] },
  { id: 'watch', ...up(2, 28.1, 28.3), y: 0.83, title: 'Watch list', text: [
    'Ines, ten to two. Theo, two to six. Okafor, whenever he likes, he does not sleep.',
    'The shotgun stays in 3C with whoever is on watch. Nobody has been in 3C since Tuesday.',
    'If you hear keys on the stairs: lights off, no talking. On Monday he tried every door.'] },
  { id: 'log', ...up(3, 10, 33.4), y: 0.83, title: 'Radio log', text: [
    'Mon  Fire station. No answer.', 'Tue  Hospital. A recording.', 'Wed  Transit office at the end of the park walk. A voice! She drives the number 9. She still has the bus.',
    'Thu  Battery flat before I could say how many of us there are.'] },
  { id: 'ledger', ...up(3, 20.55, 25.9), y: 0.85, title: 'Keys', text: [
    '1 to 6, returned. 2A, returned. 2B, returned. 2D, returned.', '3B, not returned. 3B not returned. 3B 3B 3B',
    'why is there furniture on my stairs'] },
];

export interface Save {
  v: 3; mode: keyof typeof difficulty; step: string;
  time: number; kills: number; shots: number; hits: number; headshots: number; fuel: number; power: boolean;
  player: { x: number; z: number; yaw: number; health: number; mag: number; reserve: number; boards: number; fuel: number; weapon: WeaponId; light: boolean;
    /** Only once the gun is owned. `shells` are loose ones picked up before that. */
    shotgun?: { mag: number; reserve: number }; shells?: number;
    /** Left out of a save made before there were any. */
    bottles?: number; bandages?: number; axe?: true };
  taken: string[]; items: Item[]; read: string[]; asked: boolean; stage: number;
  /** What has been talked about, as flags of src/talk.ts. */
  said: string[];
  doors: { name: string; open: boolean; barricaded: boolean; locked: boolean; tried: boolean }[];
  zombies: { type: ZType; x: number; z: number; hp: number; pink?: true; /** Who it used to be. */ was?: PersonId }[];
}

const KEY = 'pd.save', TYPES = ['walker', 'runner', 'brute', 'screamer', 'listener', 'bilge', 'drowned', 'dog'];
const num = (...n: unknown[]) => n.every(v => typeof v === 'number' && Number.isFinite(v));
const count = (...n: unknown[]) => n.every(v => Number.isSafeInteger(v) && (v as number) >= 0);

function armed(p: any): boolean {
  const s = p.shotgun;
  if (s !== undefined && !(s && typeof s === 'object' && count(s.mag, s.reserve) && s.mag <= SHOTGUN.tube && p.shells === undefined)) return false;
  if (p.shells !== undefined && !count(p.shells)) return false;
  if ((p.bottles !== undefined && !(count(p.bottles) && p.bottles <= FIRE.max)) || (p.bandages !== undefined && !(count(p.bandages) && p.bandages <= BANDAGE.max)) || (p.axe !== undefined && p.axe !== true)) return false;
  if (p.weapon === 'axe') return p.axe === true;
  return p.weapon === 'pipe' || p.weapon === 'pistol' || (p.weapon === 'shotgun' && s !== undefined);
}

/** The stored checkpoint, or null if there is none or it cannot be trusted. */
export function loadSave(): Save | null {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) || 'null'), p = s?.player;
    const ok = s && s.v === 3 && Object.hasOwn(difficulty, s.mode) && STEPS.some(k => k.id === s.step && k.id !== 'done')
      && num(s.time) && s.time >= 0 && count(s.kills, s.shots, s.hits, s.headshots, s.fuel) && s.fuel <= 3
      && typeof s.power === 'boolean' && s.power === (s.step !== 'fuel')
      && num(p.x, p.z, p.yaw, p.health) && p.health > 0 && count(p.mag, p.reserve, p.boards, p.fuel)
      && armed(p) && typeof p.light === 'boolean'
      && s.taken.every((k: unknown) => typeof k === 'string') && s.items.every((k: any) => ITEMS.includes(k)) && typeof s.asked === 'boolean' && count(s.stage) && s.stage <= 6
      && s.read.every((k: unknown) => NOTES.some(n => n.id === k))
      && Array.isArray(s.said) && s.said.every(knownFlag) && new Set(s.said).size === s.said.length
      && s.doors.every((d: any) => typeof d.name === 'string' && [d.open, d.barricaded, d.locked, d.tried].every(b => typeof b === 'boolean'))
      && s.zombies.length <= 60 && s.zombies.every((z: any) => TYPES.includes(z.type) && num(z.x, z.z, z.hp) && z.hp > 0 && (z.pink === undefined || z.pink === true)
        && (z.was === undefined || (typeof z.was === 'string' && Object.hasOwn(WORN, z.was) && WORN[z.was as PersonId].type === z.type)));
    return ok ? s : null;
  } catch { return null; }
}
export function storeSave(s: Save) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* the run still keeps it in memory */ } }
export function clearSave() { try { localStorage.removeItem(KEY); } catch { /* storage refused */ } }
