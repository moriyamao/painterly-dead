import { RADIO } from './squad';
import { ordered } from './talk-squad';
import type { Game } from './game';
import { WORN, type ZType } from './zombies';
import { difficulty } from './progression';
import { benTold } from './fates';
import { SHOTGUN, weapons, type WeaponId } from './player';
import type { Person, PersonId } from './people';
import { knownFlag, nameOf } from './talk';
import { floorAt, CITY, DEPOT, HARBOUR, OFFSET } from './floors';
import { CITY_AT, DEPOT_AT, HARBOUR_AT } from './areas/spots';
import { GATE } from './rescue';
import { HOLD, SIGNAL } from './acts';
import { CHORE_AT, CHORE_PICKUPS } from './chores';
import { FIRE, BANDAGE, GRENADE, MEDKIT } from './moves';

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
export const BIG = 'Mr. Pruitt', BIGGER = 'Something huge';

/** Points at a story thing still to be fetched. */
const fetch = (g: Game, item: Item, label: string) => { const k = CHORE_PICKUPS.find(([id]) => id === item)!; return g.pointAt(up(k[1], k[2], k[3]), label); };
/** Out of the depot's hall and its four rooms: in the yard, or in the offices. */
const inWing = (g: Game) => { const x = g.player.x - OFFSET[DEPOT].x, z = g.player.z; return floorAt(g.player.x, z) === DEPOT && (z < 4 || z > 34 || x > 38); };

/** The story in order. New objectives are entries here; the rules they check live in Game. */
export const STEPS: Step[] = [
  {
    id: 'drop', act: 'The drop', checkpoint: true,
    text: () => 'Get to the <b>army checkpoint</b> on 28th Street.',
    target: g => g.pointAt(up(CITY, ...CITY_AT.checkpoint), 'Checkpoint'), done: g => g.city.fell,
  },
  {
    id: 'card', act: 'The drop', checkpoint: true,
    text: () => '28th Street is blocked. Find the <b>card that opens the clinic gate</b> at the hotel.',
    target: g => g.pointAt(up(CITY, ...CITY_AT.card), 'Hotel'), done: g => g.items.has('card'),
  },
  {
    id: 'cover', act: 'The drop', checkpoint: true,
    text: g => g.cover.on ? g.cover.task : 'Corporal Dizon is alive, down on 9th Avenue. Take the <b>staff stairs</b> beside the lifts up to the balcony.',
    target: g => g.cover.on ? null : g.pointAt(up(CITY, ...CITY_AT.stairs), 'Staff stairs'), done: g => g.cover.done && !g.cover.on,
  },
  {
    id: 'breaker', act: 'The drop', checkpoint: true,
    text: g => g.city.locked ? 'The clinic gate has no power. The card came with a key for the <b>army gate</b> on 9th Avenue, go through there.' : 'Turn the power back on at the <b>power station</b> on 26th Street.',
    target: g => g.city.locked ? g.pointAt(up(CITY, ...CITY_AT.north), 'Gate') : g.pointAt(up(CITY, ...CITY_AT.breaker), 'Power station'), done: g => g.city.power,
  },
  {
    id: 'ward', act: 'The drop', checkpoint: true,
    text: g => g.city.gateT < 0 ? 'Use the card at the <b>clinic gate</b>.' : `Stay alive until the gate is up: <b>${Math.max(0, Math.ceil(GATE.end - g.city.gateT))} s</b>`,
    target: g => g.city.gateT < 0 ? g.pointAt(up(CITY, ...CITY_AT.panel), 'Clinic gate') : null, done: g => g.city.open || g.city.stuck,
  },
  {
    id: 'bautista', act: 'The drop', checkpoint: true,
    text: g => g.squad.down ? 'The gate is moving again.' : `The gate is stuck. <b>${g.squad.named ? 'Bautista' : 'Somebody huge'}</b> is in here with you.`,
    target: g => g.boss && g.boss.state !== 'dead' ? g.pointAt(g.boss, g.squad.named ? 'Bautista' : 'Somebody huge') : null, done: g => g.city.open,
  },
  {
    id: 'valve', act: 'The drop', checkpoint: true,
    text: g => g.items.has('handle') ? 'Open the <b>hydrant</b> on High Street and put the fire out.' : 'A fuel truck is burning on High Street. Get the <b>key for the hydrant</b> from the fire engine.',
    target: g => g.city.wet ? null : g.items.has('handle') ? g.pointAt(up(CITY, ...CITY_AT.hydrant), 'Hydrant') : g.pointAt(up(CITY, ...CITY_AT.valve), 'Fire engine'), done: g => g.city.through,
  },
  {
    id: 'court', act: 'The drop', checkpoint: true,
    text: () => 'Get to <b>Marrow Court</b>, at the end of 28th Street.',
    target: g => g.pointAt(up(CITY, ...CITY_AT.court), 'Marrow Court'), done: g => floorAt(g.player.x, g.player.z) === CITY && g.player.x < up(CITY, -0.4, 0).x,
  },
  { id: 'fuel', act: 'Blackout', checkpoint: true, text: g => g.fuelText(), target: g => g.fuelTarget(), done: g => g.powerOn },
  {
    id: 'boss', act: 'The caretaker', checkpoint: true,
    text: g => g.boss?.loose ? '<b>Mr. Pruitt</b> is out of the stairwell.' : 'The caretaker, <b>Mr. Pruitt</b>, is behind the red door at the end of the corridor.',
    target: g => g.boss && g.boss.state !== 'dead' ? g.pointAt(g.boss, BIG) : null,
    done: g => g.superStage > 0,
  },
  {
    id: 'climb', act: 'The building wakes up', checkpoint: true,
    text: () => 'Go up after <b>Mr. Pruitt</b>.',
    target: g => g.pointAt(PLACES.refuge, 'Upstairs'), done: g => g.reachedRefuge,
  },
  {
    id: 'refuge', act: 'The building wakes up', checkpoint: true,
    text: () => 'Somebody is alive in <b>flat 3B</b>.',
    target: g => g.pointAt(PLACES.theo, 'Survivors'), done: g => g.batteryAsked || g.items.has('battery'),
  },
  {
    id: 'battery', act: 'The building wakes up', checkpoint: true,
    text: g => g.items.has('flatkey') ? 'Get the fish tank battery from <b>flat 2C</b>, on the second floor.' : 'The radio needs a battery. There\'s one in <b>flat 2C</b>, and the family in <b>flat 2B</b> kept the spare key.',
    target: g => g.items.has('flatkey') ? g.pointAt(PLACES.battery, 'Battery') : g.pointAt(PLACES.flatkey, 'Flat 2B'), done: g => g.items.has('battery'),
  },
  {
    id: 'plug', act: 'The building wakes up', checkpoint: true,
    text: g => g.superStage === 2 ? 'Keys, close by. Lose <b>Mr. Pruitt</b> or hurt him, then take the battery to <b>4A</b>.' : 'Take the battery to the <b>radio room, 4A</b>, on the fourth floor.',
    target: g => g.pointAt(PLACES.radio, 'Radio'), done: g => g.chores.did.has('plug'),
  },
  {
    id: 'aerial', act: 'The building wakes up', checkpoint: true,
    text: g => g.items.has('cable') ? 'Put the cable in at the <b>window in the big hall, 4D</b>.' : 'The radio only gets noise. Mr. Pruitt has <b>spare cable</b> next to his bed in <b>flat 4B</b>.',
    target: g => g.items.has('cable') ? g.pointAt(up(3, ...CHORE_AT.aerial), 'Window') : fetch(g, 'cable', 'Cable'), done: g => g.chores.did.has('aerial'),
  },
  {
    id: 'radio', act: 'The building wakes up', checkpoint: true,
    text: g => g.superStage === 2 ? 'Keys, close by. Lose <b>Mr. Pruitt</b> or hurt him, then get to the radio in <b>4A</b>.' : 'Go back to <b>4A</b> and call for help on the radio.',
    target: g => g.pointAt(PLACES.radio, 'Radio'), done: g => g.radioUsed,
  },
  {
    id: 'hunt', act: 'The building wakes up', checkpoint: true,
    text: () => 'He heard the radio. <b>Mr. Pruitt</b> is on this floor.',
    target: g => g.boss && g.boss.state !== 'dead' ? g.pointAt(g.boss, BIG) : null, done: g => g.superStage > 4,
  },
  {
    id: 'gather', act: 'The last bus', checkpoint: true,
    text: () => '<b>Nena</b> is waiting with her bus at the transit office. Get the others from <b>flat 3B</b>.',
    target: g => g.pointAt(PLACES.refuge, 'Survivors'), done: g => g.escorting,
  },
  {
    id: 'pills', act: 'The last bus', checkpoint: true,
    text: () => 'Get Mr. Okafor\'s <b>heart pills</b> from <b>flat 3A</b>, across the landing.',
    target: g => fetch(g, 'pills', 'Pills'), done: g => g.items.has('pills'),
  },
  {
    id: 'down', act: 'The last bus', checkpoint: true,
    text: () => 'Take them down to the <b>lobby</b>.',
    target: g => g.pointAt(PLACES.lobby, 'Lobby'), done: g => g.inLobby,
  },
  {
    id: 'brace', act: 'The last bus', checkpoint: true,
    text: g => g.chores.did.has('corridor') ? 'Now block the way from the <b>stairs</b>.' : g.chores.did.has('stairs') ? 'Now block the way from the <b>corridor</b>.' : 'Block the way in from the <b>corridor</b> and from the <b>stairs</b>.',
    target: g => g.chores.did.has('corridor') ? g.pointAt(up(0, ...CHORE_AT.stairs), 'Stairs') : g.pointAt(up(0, ...CHORE_AT.corridor), 'Corridor'), done: g => g.chores.braced,
  },
  {
    id: 'flash', act: 'The last bus', checkpoint: true,
    text: () => 'When you\'re ready, flash your light at the <b>lobby window</b> so Nena starts the bus.',
    target: g => g.pointAt(up(0, ...CHORE_AT.window), 'Window'), done: g => g.chores.did.has('flash'),
  },
  {
    id: 'siege', act: 'The last bus', checkpoint: true,
    text: g => g.siegeT < SIEGE.ready ? `Watch the corridor and the stairs: <b>${Math.ceil(SIEGE.ready - g.siegeT)} s</b>` : `Hold the lobby until the bus is running: <b>${Math.max(0, Math.ceil(SIEGE.end - g.siegeT))} s</b>`,
    target: () => null, done: g => g.siegeT >= SIEGE.end,
  },
  {
    id: 'final', act: 'The last bus', checkpoint: true,
    text: () => '<b>Mr. Pruitt</b> is between you and the street.',
    target: g => g.boss && g.boss.state !== 'dead' ? g.pointAt(g.boss, BIG) : null, done: g => g.bossDead,
  },
  {
    id: 'run', act: 'The last bus', checkpoint: true,
    text: () => 'Don\'t fight. <b>Run for the bus.</b>',
    target: g => g.pointAt(PLACES.bus, 'Bus'), done: g => Math.hypot(g.player.x - PLACES.bus.x, g.player.z - PLACES.bus.z) < 3.2,
  },
  {
    id: 'depot', act: 'The depot', checkpoint: true,
    text: () => 'Talk to <b>Nena</b>.',
    target: g => g.pointAt(up(DEPOT, ...DEPOT_AT.driver), 'Nena'), done: g => g.said.has('driver:gate'),
  },
  {
    id: 'diesel', act: 'The depot', checkpoint: true,
    text: g => g.items.has('jerry') ? 'Fill the can at the <b>fuel pump</b> in the main hall.' : 'The bus is almost out of fuel. Get the <b>empty can</b> from the fuel store, on the other side of the bus yard.',
    target: g => g.items.has('jerry') ? g.pointAt(up(DEPOT, ...CHORE_AT.pump), 'Fuel pump') : inWing(g) ? fetch(g, 'jerry', 'Empty can') : g.pointAt(up(DEPOT, ...DEPOT_AT.yard), 'Door to the yard'), done: g => g.chores.did.has('diesel'),
  },
  {
    id: 'pour', act: 'The depot', checkpoint: true,
    text: () => 'Pour the fuel into <b>Nena\'s bus</b>.',
    target: g => g.pointAt(up(DEPOT, ...CHORE_AT.tank), 'Bus'), done: g => g.chores.did.has('pour'),
  },
  {
    id: 'fuse', act: 'The depot', checkpoint: true,
    text: () => 'Get a <b>fuse</b> from the workshop.',
    target: g => g.pointAt(up(DEPOT, ...DEPOT_AT.fuse), 'Fuse'), done: g => g.items.has('fuse'),
  },
  {
    id: 'turned', act: 'The depot', checkpoint: true,
    text: g => g.zombies.some(z => z.was && z.state !== 'dead') ? benTold(g) ? '<b>Stop Ben.</b>' : '<b>Stop them.</b>' : benTold(g) ? 'Ben is turning.' : 'Carlo is shouting for help.',
    target: g => { const k = g.people.find(p => p.id === 'mechanic') ?? g.zombies.find(z => z.was && z.state !== 'dead') ?? (benTold(g) ? undefined : g.people.find(p => p.id === 'conductor')); return k ? g.pointAt(k, nameOf('was' in k && k.was ? k.was : (k as Person).id)) : null; },
    done: g => g.acts.bothDown,
  },
  {
    id: 'gate', act: 'The depot', checkpoint: true,
    text: () => 'Put the fuse in the gate panel in the <b>control room</b>, so the front gate opens.',
    target: g => g.pointAt(up(DEPOT, ...DEPOT_AT.panel), 'Gate panel'), done: g => g.acts.gateOn,
  },
  {
    id: 'orders', act: 'The depot', checkpoint: true,
    text: () => 'Answer the <b>radio</b> in the control room.',
    target: g => g.pointAt(up(DEPOT, ...RADIO), 'Radio'), done: g => !!ordered(g) && !g.talk,
  },
  {
    id: 'lock', act: 'The depot', checkpoint: true,
    text: g => g.items.has('gatekey') ? 'Unlock the <b>front gate</b>.' : 'The front gate has a padlock on it. Get the <b>key</b> from the office behind lost property. The blue line on the floor leads there.',
    target: g => g.items.has('gatekey') ? g.pointAt(up(DEPOT, ...CHORE_AT.lock), 'Front gate') : inWing(g) ? fetch(g, 'gatekey', 'Key') : g.pointAt(up(DEPOT, ...DEPOT_AT.link), 'Side door'), done: g => g.chores.did.has('lock'),
  },
  {
    id: 'hold', act: 'The depot', checkpoint: true,
    text: g => `Keep them off the bus while the gate opens: <b>${Math.max(0, Math.ceil(HOLD.end - g.acts.holdT))} s</b>`,
    target: () => null, done: g => g.acts.holdT >= HOLD.end,
  },
  {
    id: 'leave', act: 'The depot', checkpoint: true,
    text: g => g.ride.on ? g.ride.task : '<b>Get on the bus.</b>',
    target: g => g.ride.on ? null : g.pointAt(up(DEPOT, ...DEPOT_AT.board), 'Bus'), done: g => g.acts.boarded,
  },
  {
    id: 'harbour', act: 'The harbour', checkpoint: true,
    text: () => 'The ferry needs a signal. Find a <b>flare gun</b> in the customs shed.',
    target: g => g.pointAt(up(HARBOUR, ...HARBOUR_AT.flare), 'Flare'), done: g => g.items.has('flare'),
  },
  {
    id: 'goodbye', act: 'The harbour', checkpoint: true,
    text: g => g.people.some(k => k.id === 'groundskeeper' && !k.turning) ? 'Something is wrong with <b>Mr. Okafor</b>.' : 'Mr. Okafor has turned. <b>Stop him.</b>',
    target: g => { const k = g.people.find(p => p.id === 'groundskeeper') ?? g.zombies.find(z => z.was === 'groundskeeper' && z.state !== 'dead'); return k ? g.pointAt(k, 'Mr. Okafor') : null; },
    done: g => g.acts.okaforGone,
  },
  {
    id: 'cartridge', act: 'The harbour', checkpoint: true,
    text: () => 'The flare gun is empty. Look for a <b>flare</b> by the orange boat on the fish pier.',
    target: g => fetch(g, 'cartridge', 'Orange boat'), done: g => g.items.has('cartridge'),
  },
  {
    id: 'dockgate', act: 'The harbour', checkpoint: true,
    text: g => g.items.has('dockkey') ? 'Unlock the <b>gate to the dock</b>.' : 'The gate to the dock is locked. Look for the <b>key</b> on the white forklift in the fish market.',
    target: g => g.items.has('dockkey') ? g.pointAt(up(HARBOUR, ...CHORE_AT.dock), 'Dock gate') : fetch(g, 'dockkey', 'White forklift'), done: g => g.chores.did.has('dockgate'),
  },
  {
    id: 'beacon', act: 'The harbour', checkpoint: true,
    text: () => 'Fire the flare from the <b>tower on the dock</b>.',
    target: g => g.pointAt(up(HARBOUR, ...HARBOUR_AT.beacon), 'Tower'), done: g => g.acts.lit,
  },
  {
    id: 'signal', act: 'The harbour', checkpoint: true,
    text: g => g.acts.grab?.z.prey ? '<b>Get it off Joy!</b>' : `Hold the dock until the ferry comes: <b>${Math.max(0, Math.ceil(SIGNAL.end - g.acts.holdT))} s</b>`,
    target: g => g.acts.grab?.z.prey ? g.pointAt(g.acts.grab.z, 'Joy') : null, done: g => g.acts.holdT >= SIGNAL.end,
  },
  {
    id: 'hulk', act: 'The harbour', checkpoint: true,
    text: () => '<b>Something huge</b> came out of the water.',
    target: g => g.boss && g.boss.state !== 'dead' && g.boss.state !== 'under' ? g.pointAt(g.boss, BIGGER) : null, done: g => g.acts.hulkDead,
  },
  {
    id: 'ferry', act: 'The harbour', checkpoint: true,
    text: g => !g.acts.docked ? 'The ferry is coming in. Get to the <b>end of the dock</b>.' : g.chores.did.has('rope') ? '<b>Get on the ferry.</b>' : 'Tie the ferry\'s <b>rope</b> to the post, or it will drift off.' + (g.squad.waiting ? ' The <b>helicopter</b> is waiting where the dock starts.' : ''),
    target: g => g.acts.docked && !g.chores.did.has('rope') ? g.pointAt(up(HARBOUR, ...CHORE_AT.rope), 'Rope') : g.pointAt(up(HARBOUR, ...HARBOUR_AT.board), 'Ferry'), done: g => g.acts.aboard || g.squad.flown,
  },
  { id: 'done', act: 'The harbour', text: () => 'Get in. Get in!', target: () => null, done: () => false },
];

/** Where the story reaches Marrow Court. Everything before it is the way there. */
export const MARROW = STEPS.findIndex(k => k.id === 'fuel');

/** Things carried for a lock. Never used up, so nothing can be wasted. */
export const ITEMS = ['key', 'cutters', 'flatkey', 'battery', 'fuse', 'flare', 'card', 'handle', 'filmkey', 'sewkey', 'cable', 'pills', 'jerry', 'gatekey', 'cartridge', 'dockkey', 'bell'] as const;
export type Item = typeof ITEMS[number];
export interface Lock { item: Item; place: string; tried: string; hint: string; prompt: string; opened: string; hold: number }
/** Story locks by door name. The item is never behind its own lock. */
export const LOCKS: Record<string, Lock> = {
  kiosk: {
    item: 'key', place: 'Laundry', prompt: 'Unlock the kiosk', hold: 0,
    tried: 'Locked. A note on the glass: BACK IN TEN, DOWN IN THE LAUNDRY.',
    hint: 'The kiosk is locked. The man who runs it went to the <b>laundry</b> (room 4 in the condo).',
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
  // The side stories, see flats.ts.
  '2E': {
    item: 'filmkey', place: 'Flat 2D', prompt: 'Unlock flat 2E', hold: 0,
    tried: 'Locked, but there\'s a film projector running in there. A card says: FILM FOR THE CHILDREN, MONDAY AT SIX. SPARE KEY WITH BEN IN 2D.',
    hint: 'Flat 2E is locked. Ben in <b>2D</b> has the spare key.', opened: 'The projector is still running.',
  },
  '3E': {
    item: 'sewkey', place: 'Flat 3D', prompt: 'Unlock flat 3E', hold: 0,
    tried: 'Locked, but somebody is using a sewing machine in there. A card says: I CAN\'T HEAR YOU KNOCK. MY KEY IS NEXT DOOR IN 3D.',
    hint: 'Flat 3E is locked. The key is in <b>3D</b>.', opened: 'The sewing machine doesn\'t stop.',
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
    '19:05  There\'s a man by the gas pumps. He\'s not buying anything, he\'s just standing there.', '19:20  Four of them now.',
    'I left the key in my work shirt, down in the laundry, and I\'ve pulled the door shut behind me. Back in ten minutes.'] },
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
    'Ines takes ten to two and Theo takes two to six. Mr. Okafor can do whenever he likes, he doesn\'t sleep anyway.',
    'The shotgun stays in 3C with whoever is on watch. Nobody has been in 3C since Tuesday.',
    'If you hear keys on the stairs, turn the lights off and don\'t talk. It\'s Mr. Pruitt, and on Monday he tried every door.'] },
  { id: 'log', ...up(3, 10, 33.4), y: 0.83, title: 'Radio log', text: [
    'Mon  Called the fire station, nobody picked up.', 'Tue  Called the hospital and got a recording.', 'Wed  Heard a lady on my radio downstairs. She\'s a bus driver, she\'s at the transit office at the end of the park path, and she still has her bus.',
    'Thu  Went back up to 4A at six and got through to the army. I told them we\'re in Marrow Court, flat 3B, but the battery died when they asked how many of us there are.', 'Theo, room 5'] },
  { id: 'ledger', ...up(3, 20.55, 25.9), y: 0.85, title: 'Keys', text: [
    '1 to 6, returned. 2A, returned. 2B, returned. 2D, returned.', '3B, not returned. 3B not returned. 3B 3B 3B',
    'why is there furniture on my stairs'] },
  // The side stories, see flats.ts.
  { id: 'baker', ...up(1, 8.8, 12.24), y: 0.9, title: 'Walter,', text: [
    'I have your spare key here on the bench. Send one of the children round for it if you lock yourself out again.',
    'I can hear them laughing through the wall. I\'m making rolls for all of them, so come and get them when the film is over.', 'Ben, 2D'] },
  { id: 'film', ...up(1, 18.4, 8.55), y: 0.8, title: 'For whoever has my spare key', text: [
    'The lights went out on Monday before the film was over. The other parents came and got their children, but Josie\'s mother was at work until Tuesday, so Josie slept in the front seat under my coat.',
    'When I opened the door for her mother, a man in the corridor bit me. I\'ve locked myself in so I don\'t hurt anybody.',
    'I left the projector switched on. If the power comes back, I\'d like to see how it ends. Take the shotgun shells by the chest, I sold the gun years ago.', 'Walter'] },
  { id: 'water', ...up(2, 13.7, 12.45), y: 0.78, title: 'Water list, Wednesday', text: [
    'One jug for each flat. We have enough for two more days if nobody washes.',
    'Mrs. Petrie in 3E can\'t hear the door, so take her key from this desk and let yourself in. Leave the jug by her sewing machine.',
    'Please walk slowly in there and don\'t go right up to her. She feels it through the floor when somebody runs, and it scares her half to death.'] },
  { id: 'coat', ...up(2, 23.2, 13.9), y: 0.88, title: 'Josie\'s coat', text: [
    'Josie\'s mother brought her up on Tuesday. The poor child has nothing warm to wear, so I\'m making her a red coat.',
    'They left on Wednesday morning to look for the army. I said I\'d have it finished when they came back, and there\'s only one sleeve left to do.',
    'A man bit my arm on the stairs when I saw them off. I\'m hot and I can\'t see the needle properly, but I can still work the pedal.'] },
  { id: 'string', ...up(3, 12.13, 9.6), y: 1.5, wall: '+x', title: 'To everybody in the building', text: [
    'I put some things in my store, 4C, in case you need them. One of them is a pack that a soldier left on our front step tonight. I haven\'t touched what\'s in it.',
    'I got bitten, and I keep trying people\'s doors without meaning to. I tied the old lift bell to the store door so it wakes me up if I go in there.',
    'Before you open it, reach in and lift the string off the hook. That bell is very loud, and the sick ones go to any noise.', 'Pruitt, Monday night'] },
  { id: 'bell', ...up(3, 11.87, 14.6), y: 1.5, wall: '-x', title: 'About the bell', text: [
    'The big one came out of the lift when they closed it down. The little one was my wife\'s. She used to ring it on the stairs when dinner was ready, and I could hear it all the way down in the boiler room.',
    'She died six years ago and I still polish it every Sunday. If I don\'t get better, please take it to somebody who will look after it.', 'Pruitt'] },
  // The harbour: one who sold tickets, and one who gave hers back.
  { id: 'first', ...up(HARBOUR, 3.4, 48), y: 1.06, title: 'Under the till lid', text: [
    'To whoever is on the last boat: I gave Nan the last seat tonight, so please look after her.',
    'If she asks where I am, tell her I still have to count the money.'] },
  { id: 'seat', ...up(HARBOUR, 17, 78.4), y: 0.57, title: 'On the folded shirt', text: [
    'I traded my ticket for the morning boat. You always take forever to close up, so I\'m waiting for you here.',
    'My hand still hurts where that man bit me and I\'m really cold, so I\'m going to lie down for a bit. Wake me up when you\'re done.', 'Nan'] },
  { id: 'bench', ...up(CITY, 157, 10.4), y: 0.55, title: 'If you come back for me', text: [
    'They took the children first, then the old people. They said one more trip.', 'It\'s Wednesday now. I\'m going to try the hotel.',
    'If you find this, I have a blue jacket. Please don\'t shoot me until you\'ve checked.'] },
  { id: 'checkpoint', ...up(CITY, 134.2, 25.2), y: 0.83, title: 'Checkpoint log', text: [
    'Mon 21:00  We were told to let nobody through. Nobody told the people at the fence.', 'Tue 03:20  We fired in the air to scare them off, but the noise only brings more.', 'Tue 04:00  Alvarez got bitten. He says it\'s a cut.',
    'Wed 01:10  Alvarez is outside the fence now. He keeps walking up to it. He still has his helmet on.'] },
  { id: 'ward', ...up(CITY, 121, 38.2), y: 0.88, title: 'For the next shift', text: [
    'Bites on the hands and arms take about a day. Neck, an hour.', 'We stopped writing the names on the sheets. If one of them sits up, don\'t talk to it.',
    'Dr. Lim has the card that opens our gate. She went to the hotel to lie down.'] },
  { id: 'count', ...up(DEPOT, 22.25, -35.4), y: 0.722, title: 'Drivers', text: ['Please put the empty can back on the orange mat when you\'re done with it. I had to walk the whole yard looking for it yesterday.'] },
  { id: 'last-bus', ...up(DEPOT, 2.14, 45.05), y: 1.72, wall: '+x', title: 'Lost property', text: ['If the little girl comes back for her umbrella, hers is the yellow one. Her name is on the inside.', 'She was here with her mother on Monday, waiting for the last bus to the harbour.'] },
];

export interface Save {
  v: 3; mode: keyof typeof difficulty; step: string;
  time: number; kills: number; shots: number; hits: number; headshots: number; fuel: number; power: boolean;
  player: { x: number; z: number; yaw: number; health: number; mag: number; reserve: number; boards: number; fuel: number; weapon: WeaponId; light: boolean;
    /** Only once the gun is owned. `shells` are loose ones picked up before that. */
    shotgun?: { mag: number; reserve: number }; shells?: number;
    /** Left out of a save made before there were any. */
    bottles?: number; bandages?: number; axe?: true;
    /** The rifle and what goes with it. Left out before the player was a soldier. */
    soldier?: { mag: number; reserve: number; grenades: number; medkits: number } };
  taken: string[]; items: Item[]; read: string[]; asked: boolean; stage: number;
  /** What has been talked about, as flags of src/talk.ts. */
  said: string[];
  doors: { name: string; open: boolean; barricaded: boolean; locked: boolean; tried: boolean }[];
  /** This run did not begin at the beginning, so its time is nobody's record. */
  skipped?: true;
  /** The dead of this part of the story have not shown themselves yet. */
  quiet?: true;
  zombies: { type: ZType; x: number; z: number; hp: number; pink?: true; /** Who it used to be. */ was?: PersonId }[];
}

const KEY = 'pd.save', TYPES = ['walker', 'runner', 'brute', 'screamer', 'listener', 'bilge', 'drowned', 'dog'];
const num = (...n: unknown[]) => n.every(v => typeof v === 'number' && Number.isFinite(v));
const count = (...n: unknown[]) => n.every(v => Number.isSafeInteger(v) && (v as number) >= 0);

function armed(p: any): boolean {
  const s = p.shotgun;
  if (s !== undefined && !(s && typeof s === 'object' && count(s.mag, s.reserve) && s.mag <= SHOTGUN.tube && p.shells === undefined)) return false;
  if (p.shells !== undefined && !count(p.shells)) return false;
  if ((p.bottles !== undefined && !(count(p.bottles) && p.bottles <= FIRE.max)) || (p.bandages !== undefined && !(count(p.bandages) && p.bandages <= (p.soldier ? 6 : BANDAGE.max))) || (p.axe !== undefined && p.axe !== true)) return false;
  const k = p.soldier;
  if (k !== undefined && !(k && typeof k === 'object' && count(k.mag, k.reserve, k.grenades, k.medkits) && k.mag <= weapons.m16.magazine && k.grenades <= GRENADE.max && k.medkits <= MEDKIT.max)) return false;
  if (p.weapon === 'axe') return p.axe === true;
  if (p.weapon === 'm16' || p.weapon === 'knife') return !!k;
  return p.weapon === 'pipe' && !k || p.weapon === 'pistol' || (p.weapon === 'shotgun' && s !== undefined);
}

/** The stored checkpoint, or null if there is none or it cannot be trusted. */
export function loadSave(): Save | null { try { return checked(JSON.parse(localStorage.getItem(KEY) || 'null')); } catch { return null; } }
/** The same save if every part of it can be trusted, otherwise null. */
export function checked(s: any): Save | null {
  try {
    const p = s?.player;
    const ok = s && s.v === 3 && Object.hasOwn(difficulty, s.mode) && STEPS.some(k => k.id === s.step && k.id !== 'done')
      && num(s.time) && s.time >= 0 && count(s.kills, s.shots, s.hits, s.headshots, s.fuel) && s.fuel <= 3
      && typeof s.power === 'boolean' && s.power === (STEPS.findIndex(k => k.id === s.step) > MARROW)
      && num(p.x, p.z, p.yaw, p.health) && p.health > 0 && count(p.mag, p.reserve, p.boards, p.fuel)
      && armed(p) && typeof p.light === 'boolean'
      && s.taken.every((k: unknown) => typeof k === 'string') && s.items.every((k: any) => ITEMS.includes(k)) && typeof s.asked === 'boolean' && (s.quiet === undefined || s.quiet === true) && (s.skipped === undefined || s.skipped === true) && count(s.stage) && s.stage <= 6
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
