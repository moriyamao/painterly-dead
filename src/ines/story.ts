import * as THREE from 'three';
import { binding } from '../settings';
import { furnishRoom4 } from '../interiors/storage';
import type { Act, Chapter, Save, Wait } from './chapter';
import { loose, type HDoor, type Shut } from './hospital';
import { furnish } from './furniture';
import { NAME, make, type CastId } from './cast';
import { OX, OZ, at, roomAt } from './plan';

export type StepId = 'tray' | 'bites' | 'dose1' | 'night' | 'turn1' | 'sleep' | 'greeting' | 'fuses' | 'dose2' | 'bites2' | 'dose2give' | 'tess' | 'key' | 'leave' | 'laundry';
export const STEPS: StepId[] = ['tray', 'bites', 'dose1', 'night', 'turn1', 'sleep', 'greeting', 'fuses', 'dose2', 'bites2', 'dose2give', 'tess', 'key', 'leave', 'laundry'];
const PI = Math.PI, W = -PI / 2, E = PI / 2;
/** Where Ines is when a step is loaded without a place of its own. */
const FROM: Record<StepId, [number, number, number]> = { tray: [21.4, 17.6, 0], bites: [20, 12, PI], dose1: [21.4, 16.4, 0], night: [8.2, 16.4, 0], turn1: [10.8, 12, W], sleep: [10.3, 7.4, E], greeting: [10.9, 28.4, W], fuses: [22.6, 4.6, W], dose2: [20.2, 34.2, PI], bites2: [20, 12.2, PI], dose2give: [32, 15.4, 0], tess: [30.4, 25, E], key: [28, 34.6, W], leave: [10.6, 5.3, W], laundry: [6 - OX, 14.6 - OZ, PI] };
const WHEN: Record<StepId, string> = { tray: 'Sunday, 17:40', bites: 'Sunday, 18:05', dose1: 'Sunday, 19:00', night: 'Sunday, 21:00', turn1: 'Sunday, 23:40', sleep: 'Monday, 00:20', greeting: 'Monday, 08:00', fuses: 'Monday, 08:30', dose2: 'Monday, 10:00', bites2: 'Monday, 13:05', dose2give: 'Monday, 13:20', tess: 'Monday, 14:00', key: 'Monday, 16:55', leave: 'Monday, 17:10', laundry: 'Monday, 18:40' };
export const CODE = '356';
/** The telephone on Dely's desk, and the red button that records. */
const PHONE = [24.3, 1.0, 4.72] as const, BUTTON = [24.34, 1.01, 5.08] as const;
const GREETING = ["You've reached the front desk at Sampaguita Bend. If you're calling about somebody here, please stay on the line.", 'One of us will be with you as soon as we can.'];
const NOTES: Record<string, [string, string[]]> = {
  N1: ['On the call board', ["Please put a tick beside the name when you see them go out. Last week I rang a man's sister to ask where he was and he answered the phone himself.", 'Ines']],
  N2: ['By the phone', ["Ines, hold the red button down until you've finished talking. Last time all we got was the sound of you putting the phone down.", 'Dely']],
  N3: ['On the staff room wall', ["I put your breakfast in the fridge. If you're going to tell me you've eaten, at least take the spoon out of the wrapper.", 'Tess']],
  N4: ['On the security table', ["Ines, I left the drawer open for you. Please don't let anybody take the gun into the ward.", 'Ruel']],
};
const OTHER: Record<string, CastId> = { ruel: 'cora', cora: 'ruel', dely: 'lito', lito: 'dely' };

/** What happens at the hospital, in order, and what each part needs. */
export class Story {
  at: StepId = 'tray'; drag = 1; private reel: ((dt: number) => void) | null = null; private t = 0; private lineT = 0; private calls: { t: number; go: () => void }[] = []; private escort: { to: { x: number; z: number }; went: number; think: number; stuck: boolean; name: string } | null = null; private laundry = false; private phoneT = 0; private hound = 0; private pushing = false; private sawSeat = false; private seatMoves = 0; private seats: THREE.Object3D | null = null;
  constructor(private c: Chapter) { this.spots(); }
  has(f: string) { return this.c.flags.has(f); }
  private mark(f: string) { this.c.flags.add(f); }
  /** The one who did not get the medicine, of the first two and of the second two. */
  private get lost1() { return OTHER[this.c.first || 'ruel']; } private get lost2() { return OTHER[this.c.second || 'dely']; }

  // ==== doors ============================================================================
  private set(id: string, lock: Shut, open = false) { const d = this.c.hosp.door(id); d.lock = lock; d.open = open && !lock; d.openAmt = d.open ? 1 : 0; this.c.hosp.touch(); }
  locks(saved?: Record<string, HDoor['lock']>) {
    if (saved) { for (const [id, l] of Object.entries(saved)) this.set(id, l); return; }
    for (const d of this.c.hosp.doors) this.set(d.id, ''); for (const id of ['CN']) this.set(id, 'key'); for (const id of ['CS', 'QS', 'GS', 'HS', 'MS']) this.set(id, 'bolt'); this.set('MN', 'code'); this.set('IN', 'power'); this.set('IS', 'power'); this.set('front', 'street'); this.set('out', 'street');
  }
  /** Somebody tried a door that does not simply open. True if that has been dealt with here. */
  door(d: HDoor): boolean {
    const c = this.c, no = (t: string) => { c.audio.play('keys', d.x, d.z, { gain: 0.35 }); c.tip(t, 3.5); return true; };
    if (d.lock === 'key') { const key = d.room === 'A' ? 'greenkey' as const : 'seckey' as const; if (!c.count(key)) return no(d.room === 'A' ? 'Receiving is locked. The key has a green tag on it.' : "Ruel's office is locked."); c.lose(key); d.lock = ''; c.audio.play('bolt', d.x, d.z, { gain: 0.7 }); c.slide(d, true, c.me.crouch ? 'quiet' : 'plain'); c.hud.feed('Unlocked. The key stays in the door'); return true; }
    if (d.lock === 'code') { if (this.at === 'tray' || this.at === 'bites' || this.at === 'dose1') return no('The treatment room is closed for the evening.'); c.unlock(); c.hud.keys((code) => { if (code !== CODE) { c.audio.clink(d.x, d.z); return false; } d.lock = ''; c.audio.play('bolt', d.x, d.z, { gain: 0.7 }); c.slide(d, true, 'plain'); return true; }); return true; }
    if (d.lock === 'power') return no('This door needs power, and the light on its panel is dead.');
    if (d.lock === 'shut') return no(d.room === 'D' || d.room === 'F' ? 'Ines shut this door herself, and it stays shut.' : 'It will not open from here.'); return false;
  }
  took(id: string) {
    const c = this.c; if (id === 'pistol') { c.loaded = 3; c.tip(`Hold the right mouse button to aim. It has three rounds in it, and everything in the building will hear a shot.`, 7); }
    if (id === 'greenkey') { const g = c.foes.find((f) => f.key === 'green'); if (g && g.mode === 'lie') this.later(0.7, () => g.rise()); }
    if (id === 'dose1') this.mutter("I don't know what this will do for a bite."); if (id === 'dose2') { this.mutter("There's only enough for one person again."); c.hunter.send(at(25, 25).x, at(25, 25).z); }
    if (id === 'backkey') this.later(0.8, () => this.next('leave'));
  }

  // ==== what there is to use ================================================================
  private spots() {
    const c = this.c, k = `<b>${binding('KeyE')}</b> `, add = (id: string, x: number, z: number, r: number, label: () => string | null, use: () => void, hold?: number) => { const p = at(x, z); c.spots.push({ id, ...p, r, label: () => { const l = label(); return l && k + l; }, use, hold }); };
    for (const [id, x, z] of [['N1', 22.3, 14.4], ['N2', 24.3, 5.1], ['N3', 7.5, 31], ['N4', 28.7, 8.2]] as const) add(id, x, z, 1.5, () => (c.seen.has(id) && id !== 'N1' ? null : 'Read the note'), () => { c.seen.add(id); c.read(...NOTES[id]); });
    add('tray', 22.6, 9.9, 1.6, () => (c.carrying === 'tray' ? 'Put the tray down' : null), () => { c.carrying = ''; c.audio.clink(c.me.x, c.me.z); this.mark('trayback'); c.play(this.dinner()); });
    add('trolley', 7.4, 6.75, 1.6, () => (this.at === 'night' ? 'Hold: take the trolley' : null), () => this.trolley(), 1.1);
    add('phoneA', 5.3, 4.6, 1.5, () => (this.after('night') && this.phoneT <= 0 ? 'Ring the front desk from here' : null), () => { this.phoneT = 45; c.audio.click(); this.ring(24, 4); });
    add('bell', 17.7, 15.7, 1.4, () => (c.first === 'ruel' && this.after('sleep') && !this.has('bell') ? "Press Ruel's button" : null), () => { this.mark('bell'); c.audio.click(); this.ring(30.5, 7, true); c.tip('A bell goes off in his office, on the other side of the building.', 4); });
    add('glass', 5.8, 13, 1.5, () => (this.at === 'turn1' && !this.has('s:look') ? 'Look through the glass' : this.after('sleep') ? 'Look through the glass' : null), () => { if (this.at === 'turn1') c.play(this.look()); else c.play(this.peep('D')); });
    add('glassD2', 5.8, 24, 1.5, () => (this.after('sleep') ? 'Look through the glass' : null), () => c.play(this.peep('D', true)));
    for (const [id, x, z, r] of [['glassF', 29.8, 13, 'F'], ['glassF2', 29.8, 24, 'F'], ['glassA', 7, 11, 'A']] as const) add(id, x, z, 1.4, () => (this.after(r === 'F' ? 'tess' : 'key') ? 'Look through the glass' : null), () => c.play(this.peep(r, z > 20)));
    add('rest', 12.3, 27.9, 1.6, () => (this.at === 'sleep' ? 'Hold: lie down for a while' : null), () => this.next('greeting'), 1);
    add('book', 12.4, 32.2, 1.5, () => (this.after('night') ? 'Write in the night book (save)' : null), () => { c.store(this.at, true); c.audio.cloth(); c.hud.feed('Saved'); });
    add('locker', 12.4, 30.2, 1.6, () => (this.after('night') ? 'Open the locker' : null), () => c.openBox());
    add('record', 24.2, 4.95, 1.5, () => (this.at === 'greeting' && this.has('asked') ? 'Hold: record the message' : null), () => c.play(this.record()), 1.6);
    add('fuses', 20.2, 33.4, 1.5, () => (this.at === 'fuses' ? (c.count('fuse') > 1 ? 'Hold: put the fuses in' : 'Look at the fuse box') : null), () => { if (c.count('fuse') < 2) { c.tip('Two of the four fuses are burnt through.', 3); return; } c.lose('fuse', 2); if (c.count('note')) c.lose('note'); c.audio.clink(c.me.x, c.me.z); c.audio.powerUp(); this.next('dose2'); }, 1);
    add('bag', 32.4, 9.5, 1.4, () => (this.has('bag') ? null : 'Take the cloth bag'), () => { this.mark('bag'); c.slots = 8; c.audio.cloth(); c.prop('bag', null); c.hud.feed('Two more pockets'); });
    add('out', 28, 35.7, 1.8, () => (this.at === 'leave' ? 'Hold: unlock the loading door' : this.at === 'key' || this.at === 'tess' ? 'Try the loading door' : null), () => { if (this.at !== 'leave') { c.tip('It is locked. The key is on the bench in Receiving.', 3); return; } c.play(this.out()); }, 2.2);
    add('wheel', 0, 0, 1.7, () => (this.escort?.stuck ? 'Hold: free the wheel' : null), () => { const e = this.escort!; e.stuck = false; this.mark('jam'); c.audio.clink(c.me.x, c.me.z); if (c.first !== 'cora') { c.audio.chain(c.me.x, c.me.z); c.noise(c.me.x, c.me.z, 12); } }, 1.6);
    const w = (id: string, x: number, z: number, label: () => string | null, use: () => void, hold?: number) => add(id, x - OX, z - OZ, 1.6, () => (this.at === 'laundry' ? label() : null), use, hold);
    w('washer', 4.93, 8.7, () => (this.has('l1') ? null : 'Hold: take her uniform out'), () => { this.mark('l1'); c.audio.cloth(true); this.mutter("It's still wet. I'll hang it over the door."); }, 1.2);
    w('shirt', 5.2, 13, () => (this.has('l1') && !this.has('l2') ? "Check the pocket of Dom's shirt" : null), () => { this.mark('l2'); c.audio.play('keys', c.me.x, c.me.z, { gain: 0.5, clear: true }); this.mutter('His kiosk key again. Every single week.'); });
    w('table', 6.17, 12.7, () => (this.has('l2') && !this.has('l3') ? 'Leave the key with a note' : null), () => { this.mark('l3'); c.play(this.home()); });
  }
  private after(id: StepId) { return STEPS.indexOf(this.at) >= STEPS.indexOf(id); }
  private ring(x: number, z: number, office = false) { const c = this.c, p = at(x, z); for (const s of [0, 2, 4]) this.later(s, () => (office ? c.audio.play('door.bell', p.x, p.z, { gain: 0.8, max: 60 }) || c.audio.ring(p.x, p.z, 60) : c.audio.ring(p.x, p.z, 60))); this.later(0.6, () => c.hunter.send(p.x, p.z, 8)); c.caption(office ? 'A bell rings' : 'A telephone rings', p.x, p.z); }
  private later(t: number, go: () => void) { this.calls.push({ t, go }); }
  /** Something Ines says to herself while the player goes on walking. */
  private mutter(text: string, who: CastId | 'ines' | 'driver' | 'desk' = 'ines') { if (this.c.busy) return; this.lineT = 1.6 + text.length * 0.055; this.c.hud.say(who === 'desk' ? 'The telephone' : NAME[who], text); if (who === 'driver') this.c.audio.radio(); }

  /** Lays out what there is to find. Only once it is known what she has already taken. */
  things() {
    const c = this.c, lay = c.lay.bind(c), when = (id: StepId) => () => this.after(id);
    lay('dose1', 'dose', 1, 22.32, 1.0, 20, () => this.at === 'dose1'); lay('dose2', 'dose', 1, 24.6, null, 27.5, when('dose2')); lay('greenkey', 'greenkey', 1, 6.45, null, 30.9, when('night')); lay('backkey', 'backkey', 1, 12.0, null, 5.3, () => this.at === 'key');
    lay('fuse1', 'fuse', 1, 28.5, null, 6.8, when('night')); lay('fuse2', 'fuse', 1, 20.5, null, 29.1, when('night')); lay('pistol', 'pistol', 1, 32.45, null, 8.5, when('night'));
    lay('scissors1', 'scissors', 1, 20.1, null, 18.9, when('night')); lay('scissors2', 'scissors', 1, 20.55, null, 28.1, when('night'));
    lay('bottleA', 'bottle', 1, 5.4, null, 4.1, when('night')); lay('bottleG', 'bottle', 1, 2.55, null, 28.4, when('night')); lay('bottleH', 'bottle', 1, 7.45, null, 27.2, when('night')); lay('bottleQ', 'bottle', 1, 37.6, null, 4.3, when('night')); lay('bottleI', 'bottle', 1, 37.5, null, 28.6, when('dose2')); lay('bottleK', 'bottle', 1, 35.3, null, 24, when('night'));
    lay('gauzeE', 'gauze', 1, 22.55, null, 22.3, when('night')); lay('gauzeA', 'gauze', 1, 5.2, null, 5.45, when('night')); lay('gauzeM2', 'gauze', 1, 16.5, null, 29.6, when('night')); lay('gauzeI', 'gauze', 1, 35.5, null, 32.5, when('dose2'));
    lay('spiritM', 'spirit', 1, 16.4, null, 27.2, when('night')); lay('spiritA', 'spirit', 1, 12.1, null, 4.7, when('night')); lay('spiritE', 'spirit', 1, 22.5, null, 16.9, when('night'));
    lay('roundsC', 'rounds', 2, 32.55, null, 7.1, when('night')); lay('roundsQ', 'rounds', 2, 33.4, null, 5.2, when('night')); lay('roundsI', 'rounds', 2, 24.5, null, 29.9, when('dose2')); lay('roundsA', 'rounds', 2, 11.1, null, 9.95, when('night'));
    if (!this.has('bag')) { const g = loose((k) => { k.soft(0, 0, 0, 0.34, 0.36, 0.2, 0x6a5a3a, 'fabric', 0.06); k.box(0, 0.36, 0, 0.16, 0.2, 0.03, 0x4a3e28, 'fabric'); }), p = at(32.6, 9.5); g.position.set(p.x, 0.8, p.z); c.prop('bag', g); }
    // One chair in the waiting room that does not stay where it is put.
    const seat = loose((k) => { k.box(0, 0.42, 0, 0.44, 0.05, 0.42, 0x3f6a7a, 'grunge'); k.box(0, 0.46, -0.2, 0.44, 0.42, 0.04, 0x3f6a7a, 'grunge'); for (const s of [-1, 1]) for (const t of [-1, 1]) k.box(s * 0.18, 0, t * 0.17, 0.035, 0.42, 0.035, 0x2c3032); }), s = at(34.5, 9.7); seat.position.set(s.x, 0, s.z); this.seats = seat; c.prop('seat', seat);
  }

  // ==== talk that is not a scene ================================================================
  canTalk(id: CastId) {
    const s = this.at; if (this.c.busy) return false; if (s === 'tray') return id !== 'tess' || !this.has('trayed'); if (s === 'dose1') return (id === 'ruel' || id === 'cora') && this.c.count('dose') > 0; if (s === 'greeting') return id === 'dely' && !this.has('asked'); if (s === 'dose2give') return (id === 'dely' || id === 'lito'); if (s === 'leave') return id === 'tess' && !this.escort && this.has('tessstaff');
    return (id === this.c.first && (s === 'sleep' || s === 'fuses' || s === 'dose2')) || (id === 'lito' && s === 'fuses') || (id === 'dely' && (s === 'fuses' || s === 'sleep'));
  }
  talk(id: CastId) {
    const c = this.c, s = this.at, a = c.cast.get(id)!; c.faceTo = { x: a.feet.x, z: a.feet.z }; a.look = { x: c.me.x, z: c.me.z }; const go = (act: Act) => c.play(this.close(act));
    if (s === 'tray') { if (id === 'tess') { c.play(this.crackers()); return; } const n = { ruel: "I locked my gun in the office. Yesterday I had to carry a lady to a cab and she kept getting caught on it.", cora: "My wrist's swollen up like bread. I can wait, there are people here worse off than me.", dely: "Everybody who rings tonight has somebody at home with a fever, and nobody upstairs will tell me what to say to them.", lito: "Tess keeps trying to walk on that ankle. I park her chair by the bed so she has to look at it." }[id as 'ruel']; go(c.say(id, n)); return; }
    if (s === 'dose1') { go(this.give1()); return; } if (s === 'dose2give') { go(this.give2()); return; } if (s === 'greeting') { this.mark('asked'); go(this.askGreeting()); return; }
    if (s === 'leave') { go(this.fetchTess()); return; }
    if (id === 'lito') go(c.say('lito', "One fuse is in Ruel's office and the other's in the treatment room. I'll wait here outside the east ward, in case Tess calls.")); else if (id === 'dely') go(c.say('dely', s === 'sleep' ? "Go and lie down, Ines. If the phone rings I'll get it." : "I'm staying by the phone. If that thing comes round this side I'll get under the desk."));
    else go(c.say(id, id === 'ruel' ? "I'm all right. I'm just cold. Go on, somebody has to look after the others." : "It doesn't hurt any more, which I don't like. Go on, I'll be here."));
  }
  private *close(act: Act): Act { yield* act; this.c.faceTo = null; }

  // ---- help for the scenes
  /** The lamps of one room, for as long as a scene needs them. The next part puts them back. */
  private lamp(room: string, on: number, red = false, flicker = 0) { for (const l of this.c.hosp.lamps) if (l.room === room) { l.on = on; l.red = red; l.flicker = flicker; } }
  /** Two people who face each other, seen from the side. */
  private two(a: [number, number], b: [number, number], side: 1 | -1, d = 2, secs = 12, y = 1.52, look = 1.3) {
    const x = (a[0] + b[0]) / 2, z = (a[1] + b[1]) / 2, l = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = -(b[1] - a[1]) / l * side, nz = (b[0] - a[0]) / l * side; this.c.view([x + nx * d, y, z + nz * d], [x, look, z], secs, [x + nx * (d - 0.22), y - 0.04, z + nz * (d - 0.22)]);
  }
  private who(id: CastId) { return this.c.cast.get(id)!; }
  private faces(id: CastId, x: number, z: number) { this.who(id).look = at(x, z); }
  /** What Ines herself does with her hands. */
  private act(mood: 'reach' | 'push' | 'bang' | '', secs = 1) { const c = this.c as unknown as { mood: string; moodT: number }; c.mood = mood; c.moodT = secs; }
  /** Whoever has been bitten by now has a rag round the arm. */
  private rags() { this.c.prop('crackers', null); if (this.at === 'laundry') this.shine(6, 12.6, 0.75); const n = STEPS.indexOf(this.at); for (const id of ['ruel', 'cora', 'dely', 'lito'] as const) this.who(id).p.bitten = n >= (id === 'ruel' || id === 'cora' ? 2 : 10); }

  // ==== scenes =================================================================================
  private trayMesh() { return loose((k) => { k.box(0, 0, 0, 0.5, 0.025, 0.36, 0xa8742c, 'grunge'); k.rings(-0.1, 0.025, 0, [[0, 0.2, 0.2], [0.02, 0.24, 0.24]], 0xd8d2c0, 'flat', 0.5); k.rings(0.16, 0.025, 0.06, [[0, 0.08, 0.08], [0.1, 0.09, 0.09]], 0x5a7f8a, 'flat', 0.5); }); }
  private *crackers(): Act {
    const c = this.c; c.place(28.05, 19.95, PI); this.faces('tess', 28.05, 19.95); const box = loose((k) => { k.box(0, 0, 0, 0.1, 0.045, 0.19, 0xc23b2c, 'grunge'); k.box(0, 0.045, 0, 0.06, 0.004, 0.12, 0xe6dcc0, 'flat'); }), put = (x: number, y: number, z: number) => { const p = at(x, z); box.position.set(p.x, y, p.z); box.updateMatrixWorld(true); };
    const tray = this.trayMesh(); c.prop('tray0', tray); { const p = at(27.1, 19.05); tray.position.set(p.x, 0.62, p.z); tray.rotation.y = 0.2; tray.updateMatrixWorld(true); }
    this.two([28.0, 19.95], [27.7, 18.98], 1, 2.1, 20); yield 0.5; yield* c.hand('ines', 'tess', box, () => {}, true);
    // She gets on with it while they talk: both hands on the packet in her lap.
    c.rest('tess', 27.8, 0.86, 19.3); c.rest('tess', 27.68, 0.86, 19.32, Infinity, false);
    yield* c.say('ines', 'Can you get these open for me? My hands are still wet.'); yield* c.say('tess', 'Give them here. You eat half of them, though. I saw what you left on your plate last night.'); yield* c.say('ines', "I'll have some later. Are you done with that tray?");
    c.putAway('tess'); c.prop('crackers', box); put(27.95, 0.62, 19.12); c.prop('tray0', null); yield* c.hand('tess', 'ines', this.trayMesh(), () => {}, false, 0.2); c.prop('crackers', null);
    yield* c.say('tess', "Take it. Tell Dely I'm walking to the bus stop with you tonight, whatever Lito says about this ankle."); this.mark('trayed'); c.carrying = 'tray'; c.place(29.3, 20.7, 1.5);
  }
  /** Ines and Dely by the telephone, the same way every time. */
  private desk() { const c = this.c; c.place(22.3, 5.75, 2.5); this.who('dely').feet.put(at(23.52, 4.6).x, at(23.52, 4.6).z, -0.6); this.faces('dely', 22.2, 5.85); this.two([22.2, 5.85], [23.2, 4.45], -1, 2.3, 18, 1.55); if (this.who('ruel').here) this.who('ruel').feet.put(at(19.6, 6).x, at(19.6, 6).z, -2.2); }
  private *dinner(): Act {
    const c = this.c, d = this.who('dely'), p = at(24.3, 4); this.desk(); d.look = p; c.audio.ring(p.x, p.z); yield 1.7; c.rest('dely', ...PHONE); c.audio.ring(p.x, p.z); yield 1.3; c.audio.click(); yield 0.7; c.free('dely'); this.faces('dely', 22.2, 5.85); yield 0.4;
    yield* c.say('dely', "They've hung up. That's six times it's stopped just when I got to it."); yield* c.say('dely', "We need a message on this thing. You do it, Ines. I sound exactly like my mother and I can't stand it."); yield* c.say('ines', "Tomorrow. I haven't even been round the wards yet.");
    yield* c.say('dely', "Then stay near the phone for five minutes. I'm going upstairs to make somebody tell me what I'm meant to say to these people."); yield* c.fade(1, 0.6); this.next('bites');
  }
  private *begin(): Act {
    const c = this.c, p = at(24.3, 4); this.faces('ruel', 18.6, 5); this.faces('cora', 21.6, 5.4); c.put('dely', 23.52, 4.72, E); c.rest('dely', ...PHONE); this.lamp('B', 1.3); c.view([20.9, 1.68, 10.35], [21, 1.2, 5], 7, [20.8, 1.62, 9.3]); yield* this.up(1.6); this.later(0.6, () => c.audio.ring(p.x, p.z)); this.later(2.8, () => c.audio.ring(p.x, p.z));
    yield* c.card('Bonifacio Global City, Taguig', 'The night desk', 'Sampaguita Bend Hospital. Sunday, 17:40', 3.4); c.free('dely');
    c.view([22, 1.75, 21.8], [20.8, 1.35, 16.6], 4.5, [21.9, 1.6, 20.2]); yield 1.2; yield* c.say('ines', "Tess hasn't had anything since lunch. I'll take her some crackers before it gets busy."); yield 0.3; c.behind(0.35);
    c.tip(`Walk with WASD. Look round with the mouse. <b>${binding('KeyE')}</b> to talk and to use things. <b>M</b> for the map.`, 9);
  }
  private *up(secs = 0.9): Act { const c = this.c; yield* c.fade(0, secs); }
  private *bites(): Act {
    const c = this.c, h = c.hunter, pair = ['ruel', 'cora'] as const, dr = c.hosp.door('front'), d = c.hosp.door('BS'); let z = -1.7, to = -1.7, v = 0, up = 0, t = 0; const there: Wait = () => z >= to;
    this.reel = (dt) => { t += dt; z = Math.min(to, z + v * dt); h.stage(dt, at(20, 0).x, at(0, z).z, 0, up); };
    // The street door opens, and one of the hospital's own screens comes in with somebody hanging in it.
    yield* c.card('', 'Sunday, 18:05', '', 1.6); this.lamp('N', 1.3); c.put('ruel', 21.5, 5, PI); c.put('cora', 18.5, 5.3, PI); for (const id of pair) this.faces(id, 20, 0); c.view([20.05, 1.5, 7.2], [20, 1.1, 0], 6, [20.02, 1.45, 6]); yield* this.up(); yield 0.5; dr.lock = ''; c.slide(dr, true, 'plain', 'other'); yield 0.8; to = 0.75; v = 0.85; yield there; yield 0.7;
    c.view([21.8, 1.6, 0.42], [20.15, 1.34, 3], 9, [21.7, 1.58, 0.5]); c.walk('ruel', 21.0, 1.75, 1.7); c.walk('cora', 19.2, 1.75, 1.3); for (const id of pair) this.faces(id, 20, 0.7); yield 0.5; yield* c.say('ruel', "Come in, you're all right, nobody's going to hurt you. Let me just get this door shut behind you."); c.slide(dr, false, 'plain', 'other'); yield 0.7; dr.lock = 'street'; c.audio.play('bolt', dr.x, dr.z, { gain: 0.7 });
    yield* c.say('cora', "They've got themselves tangled up in one of your screens. Hold still, I'll take this side and he'll take that one.");
    c.view([20.05, 1.5, 4.7], [20, 1.35, 0.9], 2.6, [20.02, 1.45, 3.9]); c.walk('ruel', 20.95, 1.62, 1.2); c.walk('cora', 19.12, 1.62, 1.2); c.rest('ruel', 20.57, 1.22, 0.97); c.rest('ruel', 20.57, 0.96, 0.97, Infinity, false); c.rest('cora', 19.43, 1.22, 0.97, Infinity, false); c.rest('cora', 19.43, 0.96, 0.97); yield 1.1; up = 1; c.audio.gasp(at(20, 1).x, at(20, 1).z, 1.4); yield 0.8; up = -0.35; c.audio.slam(at(20, 1).x, at(20, 1).z);
    for (const id of pair) { const a = this.who(id); c.free(id); a.mood = 'held'; c.vfx.blood(a.feet.x, 1.25, a.feet.z, 0, 1, 1.2); } c.audio.play('flesh', at(20, 1.4).x, at(20, 1.4).z, { gain: 0.8 }); c.audio.play('rec.scream', at(20, 1.5).x, at(20, 1.5).z, { gain: 0.7 }); yield 0.5; up = 0; yield 0.7;
    for (const id of pair) { const a = this.who(id); a.look = null; a.p.bitten = true; } this.who('ruel').mood = 'flee'; c.walk('ruel', 17.7, 11.9, 3.4); yield 0.55; this.who('cora').mood = 'flee'; c.walk('cora', 16.5, 12.7, 3.3);
    // The door is hers to shut.
    this.lamp('B', 1.6); c.place(19.15, 12, PI); yield 0.35; to = 8.6; v = 0.72; t = 0; c.release(); this.goalText = 'Shut the door behind them.'; yield () => !d.open || t > 11;
    if (d.open) c.slide(d, false, 'slam', 'other'); else c.audio.slam(d.x, d.z); d.lock = ''; this.goalText = ''; c.freeze(); for (const [id, x, y] of [['ruel', 17.7, 11.9], ['cora', 16.5, 12.7]] as const) { const a = c.put(id, x, y, E); a.look = { x: d.x, z: d.z + 1 }; }
    c.put('lito', 11.6, 11.9, E); c.place(19.5, 12.1, W); c.view([20.75, 1.62, 12.95], [17.4, 1.3, 12.2], 14, [20.5, 1.58, 12.9]); yield 0.8; c.audio.pound(d.x, d.z); yield 0.5; c.audio.pound(d.x, d.z, 0.8); yield 0.7; for (const id of pair) this.faces(id, 19.5, 12.1);
    yield* c.say('ruel', 'I locked the street door, so nobody else is coming in. It got me through the sleeve. It got both of us.'); yield c.walk('lito', 15.3, 12.15, 2.4); this.faces('lito', 19.5, 12.1);
    yield* c.say('lito', 'Come on, both of you, there are beds free in the west ward. Ines, can you find them something for the fever?'); yield* c.fade(1); this.reel = null; this.next('dose1');
  }
  private *dose1(): Act { const c = this.c; yield* c.card('', 'Sunday, 19:00', '', 1.4); c.behind(0.1); yield* this.up(); c.tip("The medicine is in the tall cupboard with the red cross on it, here at the nurses' station.", 5); }
  /** Each of the two says what they would do if they could stand up. Then Ines has to pick. */
  private *offers(a: CastId, b: CastId, la: string, lb: string): Generator<Wait, CastId, unknown> {
    const c = this.c; for (const [id, l] of [[a, la], [b, lb]] as const) { const f = this.who(id).feet, x = f.x - OX, z = f.z - OZ, s = this.inward(id); c.place(x + s * 2.6, z + 2.5, Math.atan2(-s * 2.6, -2.5)); this.faces(id, x + s * 1.5, z + 1.5); c.view([x + s * 1.75, 1.42, z + 1.6], [x + s * 0.1, 1.12, z + 0.1], 9, [x + s * 1.55, 1.38, z + 1.45]); yield 0.3; yield* c.say(id, l); }
    const i = yield* c.choose('There is enough here for one person. Who gets it?', [{ line: `“${la}”`, button: `Give the medicine to ${NAME[a]}` }, { line: `“${lb}”`, button: `Give the medicine to ${NAME[b]}` }]); c.lose('dose'); return i ? b : a;
  }
  /** A look through the glass at whoever is left in there. */
  /** One lamp of the hospital's own, taken to where a scene needs it. */
  private shine(x: number, z: number, on: number) { const L = this.c.hosp.lamps, i = L.length - 1; L[i] = { ...L[i], x, z, room: '', on, level: on, red: false, flicker: 0 }; }
  private *peep(room: 'D' | 'F' | 'A', south = false): Act {
    const c = this.c, dim = c.hosp.lamps.filter((l) => l.room === 'D').map((l) => [l, l.on] as const); if (room === 'D') for (const [l] of dim) l.on = Math.max(l.on, 0.4); if (room === 'D' && south) c.view([5.7, 1.5, 24.3], [3.77, 1.12, 22], 6, [5.6, 1.5, 24.1], undefined, 50); else if (room === 'D') c.view([5.8, 1.62, 12.9], [3.4, 0.9, 21], 6, [5.8, 1.6, 13.25], undefined, 30); else if (room === 'A') c.view([7, 1.6, 11.1], [8.6, 1, 6.6], 6, [7, 1.55, 10.75]); else c.view([29.8, 1.6, south ? 24.1 : 12.9], [south ? 30.6 : 32, 1.1, 18.5], 6, [29.8, 1.55, south ? 23.75 : 13.25]);
    yield 1.2; const text = room === 'D' ? (this.after('fuses') && !south ? "There's a red ribbon on the far bed. I can't see the number from this end." : this.after('fuses') ? "There's the red ribbon. The bed's number is up on the wall." : `${NAME[this.lost1]} is still walking up and down in there.`) : room === 'F' ? 'The curtain is open. There are two of them on their feet now.' : `${NAME[this.c.first as CastId]} is pushing the trolley at the wall. It isn't going anywhere.`; yield* c.say('ines', text); for (const [l, on] of dim) l.on = on; c.behind();
  }
  /** Which way the middle of the ward is from somebody's bed. */
  private inward(id: CastId) { const x = this.who(id).feet.x - OX; return x < 8 || (x > 20 && x < 32) ? 1 : -1; }
  private bedside(id: CastId) { const f = this.who(id).feet, x = f.x - OX, z = f.z - OZ, s = this.inward(id); this.c.place(x + s * 0.2, z + 0.98, PI); this.faces(id, x + s * 0.2, z + 0.98); this.c.view([x + s * 2.5, 1.5, z + 1.2], [x + s * 0.1, 1.23, z + 0.5], 10, [x + s * 2.3, 1.47, z + 1.1]); }
  private *give1(): Act {
    const c = this.c; c.faceTo = null; c.place(8.1, 17.6, 0); c.put('lito', 8.4, 20.2, PI); this.faces('lito', 8.1, 17.6); this.two([8.1, 17.6], [8.4, 20.2], 1, 2.6, 8); yield 0.3; yield* c.say('ines', "There's only enough in here for one of them. Whoever gets it, I'm staying in this ward with them both.");
    const who = yield* this.offers('ruel', 'cora', "That thing turned round at every noise. If I can get up, I'll wire the bell in my office to a button out here, so you can send it over there.", "Tess can't walk far, and her wheelchair squeaks. If my hands stop shaking I'll wrap bits of my coat round the wheels, so it won't hear you two."); c.first = who; const other = this.lost1;
    yield* c.fade(1, 0.6); this.bedside(who); yield* this.up(0.6); yield 0.3; yield* c.say('ines', "Lift your arm up for me. I don't know if this does anything for a bite, but it's helped people with the fever."); yield* c.tend('ines', who, true, () => c.audio.cloth()); yield 0.2; yield* c.say(who, 'Will you stay until I fall asleep? You can do your papers. I just want to hear somebody.'); yield* c.say('ines', "I'm not going anywhere.");
    if (who === 'ruel') yield* c.say('ruel', "Lito, write Ines a note for me and leave it on the table in my office. She won't take my gun unless I tell her to.");
    yield* c.fade(1, 0.5); this.bedside(other); yield* this.up(0.6); yield 0.2; yield* c.tend('ines', other, false, () => c.audio.cloth(true)); yield* c.say(other, other === 'ruel' ? "Lito, write Ines a note for me and leave it on the table in my office. She'll need that gun more than I will." : "It's all right, Ines. I only came in to have my wrist looked at. You go and see to him."); yield 0.6; yield* c.fade(1); this.next('night');
  }
  private *night(): Act {
    const c = this.c, h = c.hunter; yield* c.card('', 'Sunday, 21:00', '', 1.4); c.put('lito', 8.55, 18.35, PI); this.faces('lito', 8.2, 16.5); this.lamp('D', 1); this.two([8.2, 16.4], [8.55, 18.35], 1, 2.5, 16, 1.55); yield* this.up(); yield 0.7;
    c.audio.snap(); this.lamp('D', 0.12); yield 0.35; this.lamp('D', 0.6); yield 0.25; c.audio.snap(); this.lamp('D', 0.42, false, 1); yield 0.9;
    yield* c.say('lito', "That's half the lights gone. If either of these two gets worse we'll have to move them, and the trolley's still in Receiving."); yield* c.say('ines', 'Receiving is locked. Who has the key?'); yield* c.say('lito', "It's in the linen room, on the folding bench. It has a green tag on it. I'd go, but I don't want to leave these two.");
    // It goes by on the other side of the glass.
    let x = 8.9; this.lamp('J', 1.3, true); this.lamp('D', 0.25); this.faces('lito', 5.8, 13.5); c.me.yaw = -2.2; this.reel = (dt) => { x -= dt * 1.15; h.stage(dt, at(x, 0).x, at(0, 12.35).z, W, 0); }; c.view([6.9, 1.5, 15.8], [5.75, 1.5, 13.4], 6, [6.7, 1.5, 15.3]); yield 1.5; yield* c.say('lito', "That's it going past. It never left. If you hear that wheel, get down low and let it go by."); yield () => x < 2.9; this.reel = null; h.put(at(33, 1.6).x, at(33, 1.6).z);
    c.hosp.setLights('night'); c.put('lito', 9.9, 19.2, -2.4); c.me.yaw = 0; c.behind(0); c.me.lit = true; c.tip(`<b>${binding('KeyC')}</b> to crouch, <b>${binding('KeyF')}</b> for the torch, <b>${binding('KeyI')}</b> for your pockets. Running can be heard from a long way off.`, 10);
  }
  private trolley() {
    const c = this.c, h = c.hunter, d = Math.hypot(h.x - c.me.x, h.zz - c.me.z);
    if (!this.has('trolley')) {
      this.mark('trolley'); c.audio.chain(c.me.x, c.me.z); if (d > 9) h.put(at(3.4, 7).x, at(3.4, 7).z, 'patrol'); this.later(0.5, () => h.send(at(9, 5.2).x, at(9, 5.2).z)); c.tip('The trolley rattles, and out in the hall a wheel starts to turn. Hide, or give it something else to go and look at.', 8); return;
    }
    if (h.after || d < 6) { c.tip('Not while it is this close.', 2.5); return; } c.play(this.roll());
  }
  private *roll(): Act { const c = this.c; c.audio.chain(c.me.x, c.me.z); yield* c.fade(1); this.next('turn1'); }
  private *turn1(): Act { const c = this.c; yield* c.card('', 'Sunday, 23:40', '', 1.4); c.behind(W + 0.2); yield* this.up(); this.mutter("It's gone quiet in the west ward. I'll look in through the window before I open the door."); }
  private *look(): Act {
    const c = this.c, one = c.first as CastId, two = this.lost1, he = two === 'ruel' ? 'he' : 'she', s = one === 'ruel' ? 1 : -1, bx = one === 'ruel' ? 3.7 : 12.3; this.mark('s:look');
    const f = c.foe('lost1', bx + s * 1.15, 19.75, Math.atan2(-s * 1.15, -0.8), 'busy', make(two))!; c.gone(two); this.lamp('D', 0.5); c.place(4.7, 12.2, 0.6); let mood: 'idle' | 'walk' | 'bite' = 'idle', pace = 0; this.reel = (dt) => { const g = f.feet; if (pace) { if (g.path) { g.step(dt, pace); mood = 'walk'; } else { g.face(c.camera.position.x, c.camera.position.z, dt * 4); if (mood === 'walk') mood = 'idle'; } } f.z.stage(dt, c.stand, g.x, g.z, g.yaw, mood); };
    if (s > 0) c.view([5.8, 1.6, 12.8], [4.3, 1.1, 19.2], 9, [5.6, 1.55, 13.25], undefined, 34); else c.view([5.3, 1.58, 13.2], [11.2, 1.1, 19], 9, [5.4, 1.55, 13.32], undefined, 34); yield 1.8;
    yield* c.say(one, `Ines? ${NAME[two]}'s been standing over me for ten minutes. I keep asking what's wrong, and ${he} won't say a word.`); yield* c.say('ines', `Lito, open the door at your end and get ${NAME[one]} out. I'll knock on the glass so ${he} looks at me.`);
    const ds = c.hosp.door('DS'), g = at(5.8, 13.5); c.put('lito', 8.4, 24.7, PI); c.view(s > 0 ? [5.8, 1.58, 12.75] : [5.4, 1.58, 13.1], [s > 0 ? 6.6 : 8.4, 1.15, 19], 9, s > 0 ? [5.8, 1.55, 13.1] : [5.5, 1.55, 13.2]); yield 0.5; c.audio.pound(g.x, g.z, 0.35); yield 0.45; c.audio.pound(g.x, g.z, 0.35); yield 0.9; f.feet.go(at(5.8, 14.05).x, at(5.8, 14.05).z); pace = 0.95; yield 0.8;
    c.slide(ds, true, 'quiet', 'other'); yield 0.6; c.walk('lito', 9.6, 25.5, 1.2); c.walk(one, 7.6, 25.3, 1.7); yield () => Math.hypot(f.x - g.x, f.zz - g.z) < 1.5; c.view([5.95, 1.58, 12.55], [5.8, 1.5, 14.1], 6, [5.88, 1.58, 12.85]); yield () => !f.feet.path; yield 1.1; c.slide(ds, false, 'plain', 'other'); mood = 'bite'; c.audio.pound(g.x, g.z); yield 0.7; c.audio.pound(g.x, g.z); yield 1; yield* c.fade(1, 0.35); this.reel = null; this.next('sleep');
  }
  private *sleepy(): Act {
    const c = this.c, one = c.first as CastId; yield* c.card('', 'Monday, 00:20', '', 1.4); this.lamp('A', 1.7); c.put('lito', 11.3, 8.95, 2.6); this.faces('lito', 11.2, 7.6); this.faces(one, 10.4, 7.35); c.place(10.4, 7.35, E); c.view([10.2, 1.55, 5.1], [11, 1.22, 7.7], 14, [10.35, 1.5, 5.4]); yield* this.up(); yield 0.4;
    if (one === 'ruel') { yield* c.say('ruel', "I've wired up that button. It's by the charts at the nurses' station, and it rings the bell in my office. Press it, and then get away from there."); yield* c.say('ruel', "And take this. It's the key to my office. The gun's in the drawer, and I'd rather you had it than nobody did."); }
    else { yield* c.say('cora', "I've wrapped bits of my coat round the wheels on Tess's chair. You can hardly hear it now."); yield* c.say('cora', "Ruel gave me this before the fever got bad. It's the key to his office. The gun's in the drawer, if you know how to use one."); }
    yield* c.hand(one, 'ines', 'key', () => { if (!c.count('seckey') && !this.has('seckey')) { this.mark('seckey'); c.must('seckey'); c.audio.pickup(); } }); yield 0.2; yield* c.say('lito', "I'll sit here. Go and lie down in the staff room, Ines, you've been up since yesterday. That thing has never once gone in there."); c.hosp.setLights('night'); c.behind(0.2); c.store(this.at);
  }
  private *greeting(): Act { const c = this.c; for (let i = 0; i < 4; i++) { c.audio.click(); yield 0.8; } yield* c.card('', 'Monday, 08:00', '', 1.6); c.behind(W); yield* this.up(1.4); this.mutter('I only meant to close my eyes for an hour. Dely will be waiting for me to do that message.'); }
  private *askGreeting(): Act { const c = this.c; c.faceTo = null; this.lamp('B', 1.8); this.desk(); yield 0.3; yield* c.say('dely', "It's been ringing since five. I can't talk to all of them, so you're doing the message whether you like it or not."); yield* c.say('ines', 'All right. What do I say?'); yield* c.say('dely', "Say where they've got through to, and ask them to wait. Hold the red button down until you've finished."); c.hosp.setLights('day'); c.behind(1.3); }
  private *record(): Act {
    const c = this.c, h = c.hunter, bn = c.hosp.door('BN'), scr = { x: 20.05, z: 1.7, to: 1.7, v: 0, yaw: 0, gap: 0 }, us = () => c.view([22, 1.58, 7], [22.95, 1.3, 4.7], 12, [22.05, 1.56, 6.8]);
    this.lamp('B', 1.8); this.set('BN', ''); c.place(23.52, 5.08, E); c.put('dely', 22.75, 4.15, E); this.faces('dely', 23.6, 5); us(); c.rest('ines', ...BUTTON); h.off(); c.audio.click(); yield 0.5; for (const l of GREETING) yield* c.say('ines', l); c.free('ines'); c.audio.click(); yield 0.5; this.faces('dely', 23.5, 5); yield* c.say('dely', "That was lovely. I'll play it back so we know it worked."); c.rest('ines', ...BUTTON, 0.6); yield 0.3; c.audio.click(); yield 0.4;
    // While her voice plays, the doors to the front hall come apart by a hand's width.
    this.lamp('N', 1.2, true); bn.speed = 0; this.reel = (dt) => { scr.x += Math.sign(scr.to - scr.x) * Math.min(Math.abs(scr.to - scr.x), dt * scr.v); bn.openAmt += (scr.gap - bn.openAmt) * Math.min(1, dt * 1.3); c.hosp.touch(); h.stage(dt, at(scr.x, 0).x, at(0, scr.z).z, scr.yaw, 0); }; scr.x = 17; scr.to = 20.05; scr.v = 0.95; scr.yaw = E;
    c.view([20.7, 1.5, 7], [20.05, 1.25, 3], 10, [20.4, 1.48, 5.6]); this.later(3.1, () => { scr.yaw = 0; }); this.later(3.5, () => { scr.gap = 0.24; c.audio.play('creak', bn.x, bn.z, { gain: 0.3, rate: 0.7 }); }); yield* c.say('desk', GREETING[0]); yield* c.say('desk', GREETING[1]); yield () => bn.openAmt > 0.17; yield 0.8;
    us(); this.faces('dely', 20, 3); c.me.yaw = -2.0; yield 0.3; yield* c.say('dely', "Turn it off. Ines, it's right there at the door, turn it off."); c.me.yaw = E; c.rest('ines', ...BUTTON, 0.8); yield 0.3; c.audio.click(); c.view([20.35, 1.48, 4.9], [20.05, 1.35, 2.6], 5, [20.2, 1.47, 4.3]); yield 2.4; scr.gap = 0; c.audio.play('creak', bn.x, bn.z, { gain: 0.25, rate: 0.6 }); yield 1.2; scr.yaw = E; scr.to = 25; scr.v = 1.1; yield 1.6;
    us(); this.faces('dely', 23.5, 5); c.me.yaw = -2.1; yield 1; yield* c.say('dely', 'It came because it heard your voice. If we rang a phone at the other end of the building, I bet it would go over there.'); bn.openAmt = 0; bn.speed = 2.2; this.reel = null; h.frame.visible = false; this.next('fuses');
  }
  private *fuses(): Act {
    const c = this.c, bs = c.hosp.door('BS'); this.lamp('B', 1.8); c.put('dely', 22.9, 4.5, 0); c.place(22.6, 5.6, -0.7); this.faces('dely', 21.4, 7); c.put('lito', 20.2, 11.4, PI); c.slide(bs, true, 'plain', 'other'); c.view([19.7, 1.58, 4.8], [22.1, 1.25, 6.1], 18, [19.9, 1.56, 4.9]); yield c.walk('lito', 21.85, 6.45, 1.9); c.slide(bs, false, 'plain', 'other'); this.faces('lito', 22.6, 5.6);
    yield* c.say('lito', "There's a van coming with more medicine, but the ambulance bay won't open. Two of the fuses in the loading hall have burnt out."); yield* c.say('lito', "Ruel kept a spare one in his office. There's another in the treatment room, but they changed the number on that door last week.");
    yield* c.say('lito', "I couldn't remember the new number, so I wrote down how to work it out. Here."); yield* c.hand('lito', 'ines', 'paper', () => { if (!this.has('note')) { this.mark('note'); c.must('note'); c.audio.pickup(); } }); yield 0.2; yield* c.say('ines', "Keep this door shut while I'm gone."); c.hosp.setLights('low'); c.place(20.5, 6, -0.3); c.tip(`Lito's note is in your pockets (<b>${binding('KeyI')}</b>). The map (<b>M</b>) shows which doors are still locked.`, 9); c.store(this.at);
  }
  private *dose2(): Act {
    const c = this.c, f = c.foes.find((q) => q.key === 'blind'); yield 0.6; this.lamp('I', 0.55); this.reel = (dt) => { if (f) f.z.stage(dt, c.stand, f.x, f.zz, f.feet.yaw, 'idle'); };
    c.view([26.3, 1.55, 28.7], [24.5, 1.0, 27.5], 6, [26, 1.5, 28.4]); yield 0.9; yield* c.say('driver', "I've left the packet in the ambulance bay, on the shelf with the blankets. I can't get the van any closer."); if (f) f.feet.yaw = W; c.view([31.2, 1.5, 31.2], [35.5, 1.35, 29.7], 8, [32.4, 1.5, 30.9]); yield 0.8; yield* c.say('driver', "And be careful. Somebody was standing in there in the dark with their face all torn, and I don't think they could see me."); yield 0.5;
    this.reel = null; c.hosp.setLights('day'); c.behind(E); c.tip("Whoever is in the bay can't see any more, but they can hear you. Crouch, and go in slowly.", 8);
  }
  private *bites2(): Act {
    const c = this.c, f = c.foe('jacket', 20.2, 1.4, 0, 'idle', 'jacket')!, l = this.who('lito'), d = this.who('dely'), bs = c.hosp.door('BS'); this.lamp('B', 1.5); this.lamp('N', 0.9); yield* c.card('', 'Monday, 13:05', '', 1.4); c.put('lito', 19.9, 8.7, PI); c.put('dely', 21.3, 8.5, W); this.faces('lito', 21.3, 8.5); this.faces('dely', 19.9, 8.7); c.view([20.7, 1.55, 5.2], [20.6, 1.15, 8.6], 8, [20.7, 1.52, 5.6]); yield* this.up(); yield* c.say('dely', "Every phone in here goes to Ines's message now. Come on, Lito, I don't want to sit in this room another night.");
    let mood: 'walk' | 'bite' = 'walk'; this.reel = (dt) => { const g = f.feet; if (mood === 'walk') g.step(dt, 1.7); f.z.stage(dt, c.stand, g.x, g.z, g.yaw, g.path || mood === 'bite' ? mood : 'idle'); }; f.feet.go(at(20.4, 7.6).x, at(20.4, 7.6).z); c.view([21.1, 1.75, 1.0], [20.4, 1.2, 8], 5, [21, 1.7, 1.9]); yield 0.8; c.audio.speak(f.z, 'alert'); this.faces('lito', 20.3, 2); this.faces('dely', 20.3, 2); yield 0.5; yield* c.say('lito', 'Dely, get behind me. Dely!');
    c.view([21, 1.58, 12.6], [20.4, 1.15, 6], 5, [20.7, 1.52, 11.7]); yield () => !f.feet.path; mood = 'bite'; c.audio.speak(f.z, 'attack'); l.mood = 'held'; c.vfx.blood(l.feet.x, 1.3, l.feet.z, 0, 1, 1.4); yield 1; f.feet.yaw = 0.75; d.mood = 'held'; c.vfx.blood(d.feet.x, 1.2, d.feet.z, 0, 1, 1.2); c.audio.play('rec.scream', d.feet.x, d.feet.z, { gain: 0.7 }); yield 0.9;
    l.mood = d.mood = 'flee'; l.look = d.look = null; l.p.bitten = d.p.bitten = true; c.walk('dely', 18.7, 12.5, 3.3); yield 0.3; c.walk('lito', 17.5, 11.6, 3.3); c.place(21.45, 11.45, -2.2); this.lamp('J', 0.9); yield 0.45; c.view([24.3, 1.6, 12.95], [20, 1.15, 11.5], 6, [23.9, 1.57, 12.9]); this.act('push', 1); yield 0.75; c.slide(bs, false, 'slam', 'other'); yield 0.7; l.mood = d.mood = ''; this.faces('dely', 20, 10.5); this.faces('lito', 20, 10.5); c.audio.pound(bs.x, bs.z); yield 0.8; c.audio.pound(bs.x, bs.z); yield 1.1; yield* c.fade(1, 0.5); this.reel = null; this.next('dose2give');
  }
  private *give2in(): Act { const c = this.c; yield* c.card('', 'Monday, 13:20', '', 1.2); c.behind(0); yield* this.up(); }
  private *give2(): Act {
    const c = this.c; c.faceTo = null; c.place(31.2, 19.9, 0.1); this.faces('tess', 31.2, 19.9); this.lamp('F', 0.9); this.two([31.2, 19.9], [31, 21.9], 1, 2.4, 8); yield 0.3; yield* c.say('ines', "It's the same as last night, there's only enough for one of them. After this I'm getting you out by the back door, Tess.");
    const who = yield* this.offers('dely', 'lito', "I can still ring the front desk from this bed. I'll do it when you take Tess out, because that thing always goes to the phone.", "One wheel on Tess's chair keeps getting stuck. If I can hold my hands still for long enough, I'll clear it before you take her out."); c.second = who; const other = this.lost2;
    yield* c.fade(1, 0.6); this.bedside(who); yield* this.up(0.6); yield 0.3; yield* c.tend('ines', who, true, () => c.audio.cloth()); yield 0.2; yield* c.say('ines', "I'll be just outside. You'll be able to see me through the window."); yield 0.3; yield* c.fade(1, 0.5); this.bedside(other); yield* this.up(0.6); yield 0.2; yield* c.tend('ines', other, false, () => c.audio.cloth(true));
    yield* c.say(other, other === 'dely' ? "If my mother rings, tell her I'm busy. Don't tell her anything else." : "You picked the right one. Pull that curtain round when you go, will you? I don't want Dely to see me shaking like this."); yield 0.6; yield* c.fade(1); this.next('tess');
  }
  private *tess(): Act {
    const c = this.c, one = c.second as CastId, two = this.lost2, quiet = c.first === 'cora', f = c.foe('lost2', one === 'dely' ? 33.3 : 30.7, 20.2, PI, 'pane', make(two))!; this.lamp('F', 0.9); this.lamp('K', 1.1); yield* c.card('', 'Monday, 14:00', '', 1.4); if (one === 'dely') c.view([29.3, 1.6, 23.95], [34, 1.1, 17], 12, [29.35, 1.55, 23.75]); else c.view([32.2, 1.55, 21], [28.9, 1.15, 17], 12, [31.95, 1.52, 20.7]);
    let go = false; this.reel = (dt) => { const g = f.feet; if (go) { g.step(dt, 0.85); if (!g.path) g.face(c.camera.position.x, c.camera.position.z, dt * 4); } f.z.stage(dt, c.stand, g.x, g.z, g.yaw, go && g.path ? 'walk' : 'idle'); }; this.faces(one, 29.8, 23.5); yield* this.up(); yield 1.2;
    yield* c.say(one, one === 'dely' ? "I'm still by the phone. I'll ring my desk as soon as I hear you and Tess moving." : "I've cleared that wheel, it was full of hair. Her chair should run straight for you now."); yield* c.say(one, `${NAME[two]}'s got up. Don't come in, Ines. I'll pull the curtain across and keep quiet behind it.`); f.feet.go(at(30.1, 22.85).x, at(30.1, 22.85).z); go = true; c.view([29.8, 1.6, 23.95], [30.6, 1.3, 20], 5, [29.78, 1.58, 23.8]); yield 1; c.audio.cloth(true); yield () => !f.feet.path; yield 0.6; c.audio.pound(at(29.8, 23.4).x, at(29.8, 23.4).z); yield 0.6; c.audio.pound(at(29.8, 23.4).x, at(29.8, 23.4).z); yield 0.8;
    this.reel = null; f.t = 0; c.place(30.4, 24.75, E); this.faces('tess', 30.4, 24.75); c.view([28.8, 1.62, 25.95], [32.2, 1.25, 24.8], 14, [29, 1.6, 25.9]); yield 0.4; yield* c.say('tess', "I heard that. You don't have to tell me who it was.");
    const i = yield* c.choose('What do you say to Tess?', [{ line: `It isn't far, but that thing is out there somewhere${quiet ? '.' : ', and her chair makes a noise.'}`, button: "“I'll take you to the back door.”" }, { line: 'Nothing has ever gone into the staff room. You could come back for her later.', button: '“Will you wait in the staff room?”' }]);
    this.mark(i ? 'staff' : 'dock'); c.view([33.9, 1.62, 26.2], [30.6, 1.42, 24.9], 14, [33.75, 1.6, 26.15]); yield 0.2; yield* c.say('ines', i ? 'Will you wait in the staff room? It never goes in there, and I can come back for you.' : "I'll take you to the back door. Lean on the chair and stay behind me."); c.view([28.8, 1.62, 25.95], [32.2, 1.25, 24.8], 14); yield* c.say('tess', i ? "I'll go where you like, as long as I can sit down when I get there." : "I can walk if I've got the chair to lean on. You just tell me when to stop.");
    c.hosp.setLights('day'); c.behind(E); this.follow(); c.store(this.at); c.tip('Tess comes along behind you, and stops when the screen is near. Go ahead of her and see that the way is clear.', 7);
  }
  private follow() { const c = this.c, k = this.has('dock') || this.at === 'leave', a = c.cast.get('tess')!; a.p.seat = ''; a.look = null; this.escort = { to: k ? at(31, 34.5) : at(9.3, 30), went: 0, think: 0, stuck: false, name: k ? 'dock' : 'staff' }; }
  private *arrive(): Act {
    const c = this.c, dock = this.escort!.name === 'dock'; this.escort = null; const t = c.cast.get('tess')!; t.mood = ''; t.feet.stop(); t.look = { x: c.me.x, z: c.me.z }; c.faceTo = { x: t.feet.x, z: t.feet.z }; if (this.at === 'leave') { this.mark('tesshere'); yield* c.say('tess', "I'm right behind you. Get that door open."); c.faceTo = null; return; }
    if (dock) { this.mark('tesshere'); yield* c.say('tess', "It's locked, and the key's on the bench in Receiving. I put it there myself on Friday."); yield* c.say('tess', "I'll be quiet as anything. Go on, before I start thinking about it."); }
    else { this.mark('tessstaff'); yield* c.say('tess', "I'll shut this door after you. If you see my sister at the bus stop, tell her where I am."); yield* c.say('ines', "I'll come back this way. The key to the back door is in Receiving, so I have to go round there first."); } c.faceTo = null; yield* c.fade(1); this.next('key');
  }
  private *key(): Act { const c = this.c; yield* c.card('', 'Monday, 16:55', '', 1.6); c.behind(c.me.yaw); yield* this.up(); this.mutter(`${NAME[c.first as CastId]} was the last one in Receiving. I haven't heard a word out of there for an hour.`); }
  private *leaving(): Act { const c = this.c; c.audio.crash(at(20, 12).x, at(20, 12).z); c.tip('It knows where you are now. Get to the loading door.', 5); yield 0.1; }
  private *fetchTess(): Act { const c = this.c; yield* c.say('ines', "I've got the key. Can you walk?"); yield* c.say('tess', "Slowly. I thought you'd gone without me."); this.follow(); }
  private *out(): Act {
    const c = this.c, h = c.hunter, d = c.hosp.door('out'), with_ = this.has('tesshere'), me = c.me; let x = 16, z = 34.5, go = 0; c.hud.black(0); this.lamp('S', 1.5); c.me.lit = false; c.place(27.75, 35.34, 0); if (with_) c.put('tess', 28.85, 35.4, -0.9);
    this.reel = (dt) => { if (x < 27.4) x = Math.min(27.4, x + dt * 2.3); else z = Math.min(35.2, z + dt * 1.2); h.stage(dt, at(x, 0).x, at(0, z).z, x < 27.4 ? E : 0, x < 27.4 ? 0 : 1); if (go) me.z = Math.min(at(0, 38.3).z, me.z + dt * go); };
    // Down the hall, past the two of them, is where it comes from.
    c.audio.play('bolt', d.x, d.z, { gain: 0.9, clear: true }); c.rest('ines', 27.9, 1.08, 35.85, 1.1); c.view([31.2, 1.6, 34.05], [26, 1.25, 35.05], 5, [30.8, 1.58, 34.1]); yield 0.9; d.lock = ''; c.slide(d, true, 'plain', 'other'); c.audio.speak(h.z, 'alert'); yield 1.3;
    // Then from the yard, looking back in.
    c.view([28.05, 1.5, 41.2], [28, 1.25, 35], 5, [28.05, 1.5, 40.6]); go = 1.9; if (with_) { this.who('tess').mood = 'run'; c.walk('tess', 28.95, 38.2, 1.8); } yield 1.95; c.slide(d, false, 'slam', 'other'); yield 0.55; this.reel = null; h.off(); h.frame.visible = false; if (with_) this.who('tess').mood = ''; d.lock = 'street'; me.yaw = PI; me.lit = true; this.shine(at(28.7, 0).x, at(0, 39.9).z, 0.6); if (with_) this.faces('tess', 28, 36); c.audio.pound(d.x, d.z); yield 1; c.audio.pound(d.x, d.z); yield 1.4;
    if (with_) { me.lit = false; c.place(27.75, 38.3, E); c.put('tess', 28.85, 38.2, W); this.faces('tess', 27.75, 38.3); this.two([27.75, 38.3], [28.95, 38.2], 1, 2.2, 16, 1.52, 1.4); yield 0.6; yield* c.say('tess', "Give me those crackers. You haven't got enough strength left to open them."); yield* c.hand('ines', 'tess', 'crackers', () => {}, true); c.rest('tess', 28.57, 1.06, 38.3); c.rest('tess', 28.57, 1.06, 38.14, Infinity, false); yield* c.say('tess', "My sister's coming for me here. You go home and get out of that uniform. You did put a tick by my name, didn't you?"); yield* c.say('ines', "I've done it. You're the only one on that list I could do it for."); }
    else { me.yaw = 0.35; me.lit = false; c.view([28.5, 1.5, 40.5], [27.75, 1.38, 38.3], 9, [28.4, 1.48, 40.2]); yield 0.8; yield* c.say('ines', "There's a list on the wall for everybody who goes home. I didn't put a tick beside anybody."); } yield 0.6; yield* c.fade(1, 0.8); yield 0.5; this.next('laundry');
  }
  private *washday(): Act { const c = this.c; yield* c.card('Marrow Court', 'Monday, 18:40', 'The laundry, room 4', 2.8); c.behind(PI); yield* this.up(1.2); }
  private *home(): Act {
    const c = this.c; c.audio.play('rec.scream', 6, 24, { gain: 0.16, rate: 0.9 }); yield 0.9; c.audio.cloth(); yield* c.fade(1, 0.5); c.hud.say('', ''); yield* this.up(0.5); c.read('Dom,', ['Your kiosk key was in your work shirt again. It is on this table, same as last time. Please check your pockets.', 'I am going up to see what the shouting is about.', 'Ines']); yield () => !c.hud.menu; yield 0.5; c.audio.play('rec.scream', 6, 17, { gain: 0.35 }); yield 1.2; c.audio.pound(6, 18); yield 0.9; c.faceTo = { x: 6, z: 18 }; yield* c.say('ines', "That's upstairs. Somebody's shouting for a doctor."); yield 0.4; yield* c.fade(1, 1.6); yield 0.6; this.finish();
  }
  private finish() {
    const c = this.c, tess = this.has('tesshere'), name = (id: string) => NAME[id as CastId]; try { localStorage.setItem('pd.ines.done', JSON.stringify({ first: c.first, second: c.second, tess })); } catch { /* storage refused */ } c.forget(); c.over = true; c.unlock();
    const m = Math.floor(c.time / 60); c.hud.pause([{ label: 'Back to the title', go: () => c.exit() }], 'The night desk', 'end', `Ines gave the medicine to ${name(c.first)} and to ${name(c.second)}. ${tess ? 'Tess got out with her, and there is one tick on the list.' : 'Tess is still in the staff room with the door shut, and there are no ticks on the list.'}<br>It took you ${m} minute${m === 1 ? '' : 's'}. What Ines finds upstairs is where the main story begins.`);
  }

  // ==== the parts, in order ======================================================================
  start(id: StepId, _fresh: boolean, save: Save | null) {
    this.at = id; this.setup(); if (save?.x !== undefined) { this.c.place(save.x - OX, save.z! - OZ, PI); this.resume(); } else { this.c.place(...FROM[id]); this.scene(); }
  }
  /** After a part has begun and is taken up in the middle. */
  private resume() { const c = this.c; c.hud.card('', ''); if (this.at === 'tess') this.follow(); c.play((function* (): Act { yield* c.fade(1, 0.01); yield* c.fade(0, 0.8); })(), false); }
  /** On to the next part, from inside a scene or out of one. */
  next(id: StepId) { this.c.handsOff(); this.at = id; this.reel = null; this.escort = null; this.goalText = ''; const cut = id !== 'fuses' && id !== 'dose2' && id !== 'leave'; this.setup(cut); if (cut) this.c.place(...FROM[id]); this.c.store(id); this.scene(); }
  private scene() {
    const s: Record<StepId, () => Act> = { tray: () => this.begin(), bites: () => this.bites(), dose1: () => this.dose1(), night: () => this.night(), turn1: () => this.turn1(), sleep: () => this.sleepy(), greeting: () => this.greeting(), fuses: () => this.fuses(), dose2: () => this.dose2(), bites2: () => this.bites2(), dose2give: () => this.give2in(), tess: () => this.tess(), key: () => this.key(), leave: () => this.leaving(), laundry: () => this.washday() };
    const c = this.c, cut = this.at !== 'fuses' && this.at !== 'dose2' && this.at !== 'leave', act = s[this.at](); c.play((function* (): Act { if (cut) { c.hud.black(1); yield* c.fade(1, 0.01); } else yield* c.fade(0, 0.3); yield* act; })(), this.at !== 'leave');
  }
  /** Everybody and everything where this part needs it. */
  private setup(all = true) {
    const c = this.c, s = this.at, h = c.hunter, n = STEPS.indexOf(s), one = c.first as CastId, sun = n < 3; c.hosp.setLights(sun ? 'all' : s === 'key' || s === 'leave' ? 'low' : n < 6 ? 'night' : n < 8 ? 'low' : 'day'); c.hosp.setDay(n < 2 ? 2 : n < 6 ? 0 : n > 11 ? 2 : 1); c.audio.setPower(n < 3 || n > 7); if (n > 2) this.mark('torch'); else c.me.lit = false; c.carrying = ''; if (s === 'tray' && this.has('trayed') && !this.has('trayback')) c.carrying = 'tray';
    if (all || s === 'leave') { for (const id of ['ruel', 'cora', 'dely', 'lito', 'tess'] as const) if (all) c.gone(id); }
    const ban = ['H']; if (n >= 3 && n < 5) ban.push('D'); if (n < 10) ban.push('F'); if (n < 9) ban.push('B'); if (n >= 5 && n < 12) ban.push('A'); h.banned = new Set(ban); h.relentless = s === 'leave';
    c.hosp.door('front').lock = 'street'; c.hosp.door('out').lock = 'street'; if (s === 'tray') for (const id of ['BN', 'BS', 'EN', 'ES', 'FN', 'FS', 'DN', 'AS', 'AN']) this.set(id, '', true); if (s === 'bites') { this.set('BN', '', true); this.set('BS', '', true); }
    if (s === 'dose1') { for (const d of c.hosp.doors) if (!d.lock) this.set(d.id, '', d.room === 'D' && d.id === 'DN'); this.set('AN', '', false); } if (s === 'night') { if (!c.took.has('greenkey') || c.count('greenkey')) { this.set('AN', 'key'); } if (!this.has('askey')) { this.mark('askey'); this.set('AS', 'bolt'); } this.set('DN', ''); this.set('DS', ''); }
    if (s === 'turn1' || s === 'sleep') { this.set('AN', ''); this.set('AS', ''); } if (n === 4) { this.set('DN', 'shut'); this.set('DS', ''); } if (n >= 5) { this.set('DN', 'shut'); this.set('DS', 'shut'); } if (n >= 11) { this.set('FN', 'shut'); this.set('FS', 'shut'); } if (n >= 8 && n < 14) for (const id of ['IN', 'IS']) if (c.hosp.door(id).lock === 'power') c.hosp.door(id).lock = ''; if (s === 'bites2') { this.set('BN', '', true); this.set('BS', '', true); }
    // ---- the living
    if (s === 'tray' || s === 'bites') { c.put('ruel', 21.6, 5.6, PI); c.put('cora', 18.4, 5, E); c.put('dely', 23.2, 4.4, E); c.put('lito', 9.6, 7.6, W); c.put('tess', 27.7, 18.98, 0, true); if (s === 'bites') { c.put('ruel', 21.6, 5.2, PI); c.gone('dely', 'tess', 'lito'); } }
    if (s === 'dose1' || s === 'night') { c.put('ruel', 3.7, 18.98, 0, true); c.put('cora', 12.3, 18.98, 0, true); c.put('lito', 8.4, 20.6, PI).look = null; c.put('dely', 23.2, 4.4, E); c.put('tess', 27.7, 18.98, 0, true); }
    if (s === 'turn1') { c.put(one, one === 'ruel' ? 3.7 : 12.3, 18.98, 0, true); c.put(this.lost1, 9.2, 18.4, E); c.put('tess', 27.7, 18.98, 0, true); c.put('dely', 23.2, 4.4, E); }
    if (n >= 5 && n < 9) { c.put(one, 11.85, 7.4, W, true); c.put('tess', 27.7, 18.98, 0, true); c.put('dely', 23.2, 4.4, E); if (all) c.put('lito', s === 'sleep' ? 10.4 : 30, s === 'sleep' ? 8.6 : 15.3, s === 'sleep' ? E : 0); }
    if (s === 'bites2') { c.put('lito', 19.9, 8.9, PI); c.put('dely', 21.2, 8.8, W); } if (s === 'dose2give') { c.put('lito', 27.7, 15.73, 0, true); c.put('dely', 36.3, 15.73, 0, true); c.put('tess', 31, 21.9, PI); }
    if (s === 'tess') { c.put('tess', 32.4, 25, W); const two = c.second as CastId; c.put(two, two === 'lito' ? 27.7 : 36.3, 15.73, 0, true); } if (s === 'key' || s === 'leave') { if (this.has('dock')) { this.mark('tesshere'); c.put('tess', 31, 34.5, W); } else { this.mark('tessstaff'); c.put('tess', 11.4, 28.2, W); } }
    // ---- the others
    c.foes = c.foes.filter((f) => n > 2 && n < 14 && !(f.key === 'lost1' && s === 'turn1')); c.unfoe('first', 'second'); if (n >= 3 && n < 14) { const g = c.foe('green', 4.7, 30.2, 0, c.took.has('greenkey') ? 'idle' : 'lie', 'green'); } if (n >= 5 && n < 14) { c.unfoe('lost1'); c.foe('lost1', 5.6, 14.3, PI, 'pane', make(this.lost1)); }
    if (n >= 8 && n < 14) c.foe('blind', 35.6, 29.6, W, 'idle', 'blind'); if (n >= 10 && n < 14) { c.unfoe('jacket'); c.foe('jacket', 16.5, 1.5, E, 'idle', 'jacket'); } if (n >= 12 && n < 14) { c.unfoe('lost2'); c.foe('lost2', 30.2, 22.7, 0, 'pane', make(this.lost2)); c.foe('second', 29.4, 14.3, PI, 'pane', make(c.second as CastId)); if (!c.fallen.has('first')) c.foe('first', 8.3, 6.8, W, 'busy', make(one)); }
    if (all) { if (n < 3 || n === 14 || s === 'bites2') h.off(); else { const [x, z] = s === 'night' ? [33, 1.6] : s === 'turn1' ? [33, 1.6] : s === 'sleep' ? [26.5, 7] : s === 'greeting' ? [15.5, 1.6] : s === 'dose2give' ? [15.5, 18.5] : s === 'tess' ? [14.5, 30] : [20, 12]; h.put(at(x, z).x, at(x, z).z); } } else if (s === 'fuses') h.put(at(31, 1.6).x, at(31, 1.6).z); else if (s === 'leave') { const p = at(20, 12); if (Math.hypot(h.x - c.me.x, h.zz - c.me.z) > 9) h.put(p.x, p.z); this.later(0.3, () => h.send(c.me.x, c.me.z)); }
    if (n < 3 || n === 14) h.frame.visible = false; c.prop('chair', null); if (n >= 11 && n < 14 && !this.has('tesshere') || s === 'tess') { const g = loose((k, group) => { const L = c.hosp.stand(group), was = c.hosp.colliders.length; (L as unknown as { kit: typeof k }).kit = k; furnish(L, { room: '', kind: 'wheelchair', rect: [-0.4, -0.45, 0.4, 0.45], height: 0.95, faces: '+z' }); c.hosp.colliders.length = was; }); if (one === 'cora') { const y = loose((k) => { for (const q of [-1, 1]) k.box(q * 0.33, 0.02, 0, 0.09, 0.1, 0.42, 0xc9a02e, 'fabric'); }); g.add(y); } c.prop('chair', g); }
    this.rags(); if (s === 'laundry') this.room4(); this.calls = []; if (s === 'leave') this.later(0.3, () => h.send(c.me.x, c.me.z));
  }
  /** Room 4 of the condo, the very same one, for the last few minutes. */
  private room4() {
    if (this.laundry) return; this.laundry = true; const c = this.c, g = new THREE.Group(), L = c.hosp.stand(g), k = L.kit, wall = 0x8c8770, solid = (x0: number, x1: number, z0: number, z1: number) => { k.box((x0 + x1) / 2, 0, (z0 + z1) / 2, x1 - x0, 3.2, z1 - z0, wall, 'peeling'); c.hosp.colliders.push({ minX: x0, maxX: x1, minY: 0, maxY: 3.2, minZ: z0, maxZ: z1 }); };
    solid(1.9, 2.1, 7.9, 18.1); solid(9.9, 10.1, 7.9, 18.1); solid(1.9, 10.1, 7.9, 8.1); solid(1.9, 10.1, 17.9, 18.1); k.box(6, -0.04, 13, 8, 0.04, 10, 0x4a4a42, 'tiles'); k.box(6, 3.2, 13, 8, 0.05, 10, 0x77766a, 'peeling'); k.box(6, 0, 17.88, 1.5, 2.3, 0.06, 0x5a4630, 'planks'); k.box(6.6, 1.05, 17.83, 0.05, 0.05, 0.08, 0xb08d45); k.box(6, 1.25, 8.12, 1.5, 1.2, 0.04, 0x1a2230, 'flat'); for (const y of [1.2, 2.45]) k.box(6, y, 8.14, 1.66, 0.08, 0.08, 0x5a4630, 'planks'); for (const x of [5.2, 6, 6.8]) k.box(x, 1.2, 8.14, 0.06, 1.3, 0.07, 0x5a4630, 'planks');
    furnishRoom4({ ...L, kit: k, solid: (x0: number, x1: number, h: number, z0: number, z1: number) => { c.hosp.colliders.push({ minX: x0, maxX: x1, minY: 0, maxY: h, minZ: z0, maxZ: z1 }); } } as unknown as typeof L); k.soft(5.15, 1.32, 12.75, 0.44, 0.06, 0.36, 0x3a5a7a, 'fabric', 0.03); k.finish(); c.scene.add(g); g.updateMatrixWorld(true);
  }

  // ==== every frame ================================================================================
  goalText = '';
  film(dt: number) { this.reel?.(dt); }
  private goal(): [string, { x: number; z: number } | null] {
    const c = this.c, p = (x: number, z: number) => at(x, z), n = (id: string) => NAME[id as CastId]; if (this.goalText) return [this.goalText, null];
    switch (this.at) {
      case 'tray': return this.has('trayed') ? ['Take the empty tray to Admissions, by the front door.', p(22.6, 9.4)] : ['Take Tess some crackers. She is in the east ward.', p(27.7, 19.5)];
      case 'dose1': return c.count('dose') ? ['Give the medicine to Ruel or to Cora, in the west ward.', p(8, 18.5)] : ["Get the medicine from the cupboard at the nurses' station.", p(22, 20)];
      case 'night': return c.count('greenkey') ? ['Unlock Receiving. The door is on the front hall.', p(9, 3)] : !c.took.has('greenkey') ? ['Find the key with the green tag in the linen room.', p(6.2, 30.9)] : [this.has('trolley') ? 'Get rid of the thing in the hall, then take the trolley.' : 'Take the empty trolley from Receiving.', p(7, 6.75)];
      case 'turn1': return ['Look into the west ward through the window in the hall.', p(5.8, 12.6)]; case 'sleep': return ['Get some sleep in the staff room.', p(11.8, 28)]; case 'greeting': return [this.has('asked') ? 'Hold the red button and record the message.' : 'Help Dely with the telephone in Admissions.', p(23.6, 4.3)];
      case 'fuses': { const k = c.count('fuse'); return k > 1 ? ['Put both fuses in the box in the loading hall.', p(20.2, 33.8)] : [`Find two fuses. One is in Ruel's office (Security) and one is in the treatment room. (${k} of 2)`, c.took.has('fuse1') ? p(18.5, 26.5) : p(30.5, 3)]; }
      case 'dose2': return c.count('dose') ? ['Take the medicine back to Dely and Lito in Admissions.', p(20, 10.5)] : ['Get the medicine from the blanket shelf in the ambulance bay.', p(24.6, 27.5)]; case 'dose2give': return ['Give the medicine to Dely or to Lito.', p(32, 15.5)];
      case 'tess': return this.escort ? [this.escort.stuck ? 'The wheel is stuck. Free it.' : this.escort.name === 'dock' ? 'Take Tess to the loading door.' : 'Take Tess to the staff room.', this.escort.to] : ['', null]; case 'key': return ['Get the key to the back door. It is on the bench in Receiving.', p(12, 5.3)];
      case 'leave': return this.escort ? ['Take Tess to the loading door.', p(28, 35)] : [this.has('tessstaff') && !this.has('tesshere') ? 'Get out by the loading door. Tess is still in the staff room.' : 'Get out by the loading door.', p(28, 35)];
      case 'laundry': return [this.has('l2') ? 'Leave the key on the table with a note.' : this.has('l1') ? "Check the pocket of Dom's work shirt." : 'Take the uniform out of the washing machine.', null]; default: return ['', null];
    }
  }
  tick(dt: number) {
    const c = this.c, m = c.me, h = c.hunter; this.t += dt; this.phoneT -= dt; this.drag = c.carrying ? 0.86 : 1; for (const q of [...this.calls]) if ((q.t -= dt) <= 0) { this.calls.splice(this.calls.indexOf(q), 1); q.go(); }
    if (this.lineT > 0 && !c.busy && (this.lineT -= dt) <= 0) c.hud.say('', ''); const [text, to] = this.goal(); c.hud.goal(WHEN[this.at], text); c.goalAt = to;
    if (c.carrying === 'tray') { if (!c.props.has('tray')) c.prop('tray', this.trayMesh()); const o = c.props.get('tray')!; o.position.set(m.x + Math.sin(m.yaw) * 0.42, 0.98, m.z + Math.cos(m.yaw) * 0.42); o.rotation.y = m.yaw; o.updateMatrixWorld(true); } else if (c.props.has('tray')) c.prop('tray', null);
    this.lead(dt); if (c.busy) return; const near = (x: number, z: number, r: number) => Math.hypot(m.x - at(x, z).x, m.z - at(x, z).z) < r;
    if (this.at === 'dose2' && c.count('dose') && (near(20, 12, 3.4) || near(20, 2, 3) || roomAt(m.x, m.z)?.id === 'B') && !h.after && !c.foes.some((f) => f.mode === 'chase' || f.mode === 'grab')) { c.play((function* (me: Story): Act { yield* c.fade(1, 0.6); me.next('bites2'); })(this)); return; }
    // Calls that nobody answers.
    if (this.at === 'key' && !this.has('call') && near(20, 11, 6)) { this.mark('call'); const p = at(24.3, 4); c.audio.ring(p.x, p.z); this.later(2.2, () => c.audio.ring(p.x, p.z)); this.later(4.2, () => { c.audio.click(); this.mutter(GREETING[0], 'desk'); }); this.later(12.5, () => this.mutter('Somebody is still ringing us. I left it on.')); this.later(4.4, () => h.send(at(24, 4).x, at(24, 4).z, 7)); }
    // At the end it never loses her for long.
    if (this.at === 'leave' && h.about && !h.after && (this.hound -= dt) < 0) { this.hound = 4.5; if (roomAt(m.x, m.z)?.id !== 'H') h.send(m.x, m.z); }
    this.scares(dt, near);
  }
  /** Three small things that are only seen by somebody who stops to look. */
  private scares(dt: number, near: (x: number, z: number, r: number) => boolean) {
    const c = this.c, m = c.me, on = this.after('night') && !c.hunter.after && this.at !== 'laundry', looks = (x: number, z: number, k = 0.8) => { const p = at(x, z), dx = p.x - c.me.x, dz = p.z - c.me.z, d = Math.hypot(dx, dz); return (dx * Math.sin(c.cam.yaw) + dz * Math.cos(c.cam.yaw)) / d > k; };
    // The chair in the waiting room: every time she has looked at it and turns her back, it stands nearer and faces her.
    const seat = this.seats!, q = seat.position, d = Math.hypot(m.x - q.x, m.z - q.z), at_ = looks(q.x - OX, q.z - OZ, 0.75), away = !looks(q.x - OX, q.z - OZ, 0.25);
    if (on && this.after('greeting') && !this.has('seat') && roomAt(m.x, m.z)?.id === roomAt(q.x, q.z)?.id && d > 1.5) {
      if (at_) { this.sawSeat = true; this.t = 0; } else if (away && this.sawSeat && this.t > 0.7) {
        const go = Math.min(1.1, d - 1.35), x = q.x + (m.x - q.x) / d * go, z = q.z + (m.z - q.z) / d * go; this.sawSeat = false;
        if (c.grid.open(x, z)) { seat.position.set(x, 0, z); seat.rotation.y = Math.atan2(m.x - x, m.z - z); seat.updateMatrixWorld(true); c.audio.play('creak', x, z, { gain: 0.5, rate: 0.7, clear: true }); if (++this.seatMoves > 2) this.mark('seat'); }
      }
    }
    // Two of them outside the window by the loading door, right up against the glass. Nobody is there when she looks again.
    const there = c.foes.some((f) => f.key === 'glass1');
    if (on && this.after('dose2') && !this.has('dark') && near(31, 34.4, 2) && looks(31.5, 36, 0.7)) { if (!there) { c.foe('glass1', 31.1, 37, PI, 'pane', 'gown'); c.foe('glass2', 31.9, 37.05, PI, 'pane', 'green'); this.t = 0; c.audio.gasp(m.x, m.z, 0.5); } }
    else if (there) { c.unfoe('glass1', 'glass2'); if (this.t > 1) this.mark('dark'); }
    if (on && !this.has('lift') && near(6.5, 1.5, 2) && looks(4.5, 0.4)) { this.mark('lift'); const p = at(4.5, 0.4); c.audio.play('zap', p.x, p.z, { gain: 0.25 }); this.later(1.1, () => c.audio.pound(p.x, p.z, 0.5)); this.later(2.4, () => { c.audio.cloth(); c.caption('Something slides down behind the lift doors', p.x, p.z); }); }
  }
  private lead(dt: number) {
    const c = this.c, e = this.escort, chair = c.props.get('chair'), a = c.cast.get('tess')!; if (chair && a.here) { const g = a.feet, k = e ? 0.62 : 0.8; chair.position.set(g.x + Math.sin(g.yaw) * k, 0, g.z + Math.cos(g.yaw) * k); chair.rotation.y = g.yaw; chair.updateMatrixWorld(true); }
    // Both hands on its handles whenever it is with her.
    if (chair && a.here && !a.p.seat && a.mood !== 'run') { const g = a.feet, k = (e ? 0.62 : 0.8) - 0.36; for (const [w, s] of [[a.p.wantR, -1], [a.p.wantL, 1]] as const) { w.at.set(g.x + Math.sin(g.yaw) * k + Math.cos(g.yaw) * 0.19 * s, 0.94, g.z + Math.cos(g.yaw) * k - Math.sin(g.yaw) * 0.19 * s); w.w = Math.min(1, w.w + dt * 3); } this.pushing = true; } else if (this.pushing) { this.pushing = false; a.p.freeHands(); }
    if (!e) return; const m = c.me, f = a.feet, d = Math.hypot(m.x - f.x, m.z - f.z), h = Math.hypot(c.hunter.x - f.x, c.hunter.zz - f.z), wait = e.stuck || (this.at !== 'leave' && (h < 4.5 || c.hunter.after)); const s = c.spots.find((q) => q.id === 'wheel')!; s.x = f.x; s.z = f.z; a.mood = wait && !e.stuck ? 'held' : 'push'; a.pace = d > 5 ? 2 : 1.6;
    if (wait) f.stop(); else if ((e.think -= dt) <= 0) { e.think = 0.35; if (Math.hypot(f.x - e.to.x, f.z - e.to.z) < 3.2 && Math.hypot(m.x - e.to.x, m.z - e.to.z) < 5) f.go(e.to.x, e.to.z); else if (d > 1.9) f.go(m.x, m.z); else f.stop(); }
    e.went += f.pace * dt; if (f.pace > 0.5) { const n = Math.floor(e.went / 0.9); if (n !== Math.floor((e.went - f.pace * dt) / 0.9)) { if (c.first !== 'cora') { c.audio.squeak(f.x, f.z, 0.15); c.hunter.hear(f.x, f.z, 5); } } }
    if (e.went > 4 && !this.has('jam') && !e.stuck) { if (c.second === 'lito') { this.mark('jam'); } else { e.stuck = true; c.audio.clink(f.x, f.z); c.audio.slam(f.x, f.z); this.mutter("It's stuck again. Can you get at it from there?", 'tess'); } }
    if (e.went > 5 && c.second === 'dely' && !this.has('ringB')) { this.mark('ringB'); this.ring(24, 4); this.mutter('That was Dely.'); }
    if (Math.hypot(f.x - e.to.x, f.z - e.to.z) < 0.9 && !c.busy) c.play(this.arrive());
  }
}
