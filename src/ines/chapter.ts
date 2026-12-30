import { Pads } from './pads';
import { GOODS, Handover, Tend, body, type Good, type Touch } from '../touch';
import * as THREE from 'three';
import type { Box, Pt } from '../nav';
import type { Door } from '../level';
import type { Game } from '../game';
import { AudioSys } from '../audio';
import { Vfx } from '../vfx';
import { Person, PeopleBatch } from '../people';
import { ZombieBatch } from '../zombies';
import { collideCircle, rayBox, sightBlocked } from '../physics';
import { settings, mapCode } from '../settings';
import { binding, forThumbs, thumbs } from './keys';
import { enemyMark } from '../materials';
import type { Painter } from '../painter';
import { phrases } from '../voices';
import { Grid } from './nav';
import { Hospital, loose, type HDoor } from './hospital';
import { Dead, Mover, Screen, type DeadMode, type Ward } from './foes';
import { Hud, type Use } from './hud';
import { ITEMS, type ItemId, type Stack } from './items';
import { at, HALLS, OX, OZ, PIECES, roomAt, type Face } from './plan';
import { make, NAME, type CastId } from './cast';
import { STEPS, Story, type StepId } from './story';

export type Wait = number | (() => boolean);
export type Act = Generator<Wait, void, unknown>;
export interface Actor { id: CastId; p: Person; feet: Mover; mood: Person['mood']; here: boolean; pace: number; look: Pt | null; then: (() => void) | null }
export interface Spot { id: string; x: number; z: number; r: number; y?: number; label: () => string | null; hold?: number; use: () => void }
interface Hide { id: string; x: number; z: number; yaw: number; out: Pt; label: string }
interface Loot { id: string; item: ItemId; n: number; x: number; y: number; z: number; mesh: THREE.Group; when: () => boolean }
export interface Save { v: 2; at: StepId; hp: number; bag: (Stack | null)[]; box: (Stack | null)[]; slots: number; loaded: number; took: string[]; flags: string[]; locks: Record<string, HDoor['lock']>; first: CastId | ''; second: CastId | ''; dead: string[]; time: number; seen: string[]; x?: number; z?: number; floor?: { id: string; item: ItemId; n: number; x: number; z: number }[]; part?: Record<string, number> }
const KEY = 'pd.ines';
export function loadInes(): Save | null { try { const s = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Save | null; return s && s.v === 2 && Array.isArray(s.bag) ? s : null; } catch { return null; } }

/** The start of any part, for tests: as if the ones before it had been played. */
export function sample(at: string): Save {
  const [id, first = 'ruel', second = 'dely'] = at.split(','), n = STEPS.indexOf(id as StepId), bag: (Stack | null)[] = Array(8).fill(null), flags = ['torch', 'askey', 'bag']; if (n > 5) flags.push('seckey'); if (n > 7) flags.push('note'); if (n > 11) flags.push('dock', 'tesshere', 'jam');
  if (n > 7) { bag[0] = { id: 'pistol', n: 1 }; bag[1] = { id: 'rounds', n: 4 }; bag[2] = { id: 'bottle', n: 2 }; bag[3] = { id: 'gauze', n: 2 }; } if (n === 6 || n === 7) bag[4] = { id: 'seckey', n: 1 }; if (n === 10) bag[4] = { id: 'dose', n: 1 };
  return { v: 2, at: id as StepId, hp: 100, bag, box: Array(12).fill(null), slots: 8, loaded: n > 7 ? 3 : 0, took: n > 7 ? ['pistol', 'greenkey', 'fuse1', 'fuse2'] : n > 3 ? ['greenkey'] : [], flags: n > 2 ? flags : [], locks: undefined as unknown as Save['locks'], first: n > 2 ? first as CastId : '', second: n > 10 ? second as CastId : '', dead: [], time: 0, seen: [] };
}
const WALK = 1.9, RUN = 3.7, CREEP = 1.05, V = new THREE.Vector3(), W = new THREE.Vector3(), F = new THREE.Vector3();
const unit = (v: number) => Math.max(0, Math.min(1, v)), ease = (v: number) => { const u = unit(v); return u * u * (3 - 2 * u); };
const bend = (a: number, b: number, k: number) => { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; else if (d < -Math.PI) d += Math.PI * 2; return a + d * Math.min(1, k); };

/** Ines's night at the hospital: over her shoulder, with little to fight with. A game of its own inside the game. */
export class Chapter implements Ward {
  scene = new THREE.Scene(); camera = new THREE.PerspectiveCamera(58, 16 / 9, 0.05, 90); hosp: Hospital; grid = new Grid(); audio = new AudioSys(); vfx: Vfx; hud: Hud; stand: Game;
  me = { x: 0, z: 0, yaw: 0, crouch: false, hidden: false, dead: false, safe: 0, lit: false, hp: 100 };
  body = new Person('nurse', 0, 0); cast = new Map<CastId, Actor>(); foes: Dead[] = []; hunter: Screen; spots: Spot[] = []; loot: Loot[] = []; props = new Map<string, THREE.Object3D>();
  bag: (Stack | null)[] = Array(8).fill(null); box: (Stack | null)[] = Array(12).fill(null); slots = 6; loaded = 0; flags = new Set<string>(); took = new Set<string>(); fallen = new Set<string>(); seen = new Set<string>();
  first: CastId | '' = ''; second: CastId | '' = ''; story: Story; time = 0;
  // ---- the camera ---------------------------------------------------------------------
  cam = { yaw: 0, pitch: -0.08, back: 1.75, side: 0.6, high: 1.5, kick: 0 }; shot: { from: number[]; to: number[]; look: number[]; end?: number[]; secs: number; t: number; fov?: number } | null = null; faceTo: Pt | null = null;
  private keys: Record<string, boolean> = {}; private aim = 0; private aiming = false; private fire = false; private cool = 0; private reloadT = 0; private quick = 0; private quickYaw = 0; private mood: Person['mood'] = ''; private moodT = 0; private stamina = 100; private walked = 0; private spare: Pt = { x: 0, z: 0 };
  private torch = new THREE.SpotLight(0xffefd0, 0, 26, 0.52, 0.62, 1.45); private batch: PeopleBatch; private dead: ZombieBatch; private eye: Pt = { x: 0, z: 0 };
  hide: Hide | null = null; private hides: Hide[] = []; private holdT = 0; private near: Spot | null = null; private holdKey = false; private grab: { by: Dead; t: number } | null = null; private flash = 0; private heard = { t: 0, text: '' }; private tipT = 0; private bottles: { m: THREE.Group; v: THREE.Vector3; t: number }[] = [];
  // ---- a scene that is being played ------------------------------------------------------
  private act: Act | null = null; private wait: Wait = 0; private frozen = false; private hurry = false; private pressed = false; private picking = -1; private line: { t: number; done: boolean } | null = null; private dark = 0; private darkTo = 0; private darkRate = 1;
  carrying: 'tray' | '' = '';
  private pads: Pads;
  /** What two people are doing with their hands, and hands that rest on something for as long as a scene wants. */
  private touch: Touch | null = null; private rests: { p: Person; right: boolean; at: THREE.Vector3; w: number; on: boolean; secs: number }[] = []; private inHand: { o: THREE.Object3D; p: Person; t: number; y: number }[] = []; paused = false; over = false; leaving = false; goalAt: Pt | null = null;
  private off: (() => void)[] = [];

  constructor(private canvas: HTMLCanvasElement, frame: HTMLElement, private painter: Painter, private leave: () => void, private test = false) {
    const s = this.scene; s.background = null; s.fog = new THREE.FogExp2(0x080b10, 0.022); enemyMark.value = 0;
    this.stand = { audio: this.audio, player: { x: 0, z: 0, eyeY: 1.6 } } as unknown as Game;
    this.hosp = new Hospital(s); this.grid.build(this.hosp.colliders, this.hosp.doors); s.add(this.torch, this.torch.target);
    this.vfx = new Vfx(s, this.camera, []); this.vfx.rainOn = false; this.batch = new PeopleBatch(s); this.dead = new ZombieBatch(s); this.hunter = new Screen(this, s); this.hud = new Hud(frame);
    this.body.free = true; for (const id of ['ruel', 'cora', 'dely', 'lito', 'tess'] as CastId[]) this.cast.set(id, { id, p: make(id), feet: new Mover(this, 0, 0, 0, 0.27, 0.2, (d) => d.lock !== 'shut' && d.lock !== 'street'), mood: '', here: false, pace: 1.5, look: null, then: null });
    this.audio.occluded = (x, z) => sightBlocked(x, z, this.me.x, this.me.z, this.hosp.colliders, this.hosp.doors as unknown as Door[]);
    this.hides = ([['A', 11.05, 3.5, 0, 10.7, 4.6, 'Hide behind the screen'], ['C', 32.45, 3.85, -Math.PI / 2, 31, 4.2, 'Hide in the locker'], ['G', 6.45, 27.35, -Math.PI / 2, 5, 27.7, 'Hide in the cupboard'], ['M', 20.55, 30.1, -Math.PI / 2, 19, 30.1, 'Hide behind the curtain'], ['F', 36.3, 17.05, -Math.PI / 2, 34.6, 16.6, 'Hide behind the curtain'], ['S', 36.95, 35.45, Math.PI, 36.9, 34.1, 'Hide in the locker']] as [string, number, number, number, number, number, string][]).map(([id, x, z, yaw, ox, oz, label]) => ({ id, ...at(x, z), yaw, out: at(ox, oz), label }));
    this.story = new Story(this); this.listen(); this.pads = new Pads(this, this.hud.root); this.hud.onClose = () => { if (!this.over) this.lock(); };
  }

  // ==== starting, keeping, going back ====================================================
  begin(save: Save | null) {
    if (!this.test) this.audio.init(); this.mix();
    if (save) { this.me.hp = save.hp; this.bag = save.bag.map((s) => s && { ...s }); this.box = save.box.map((s) => s && { ...s }); this.slots = save.slots; this.loaded = save.loaded; this.took = new Set(save.took); this.flags = new Set(save.flags); this.fallen = new Set(save.dead); this.seen = new Set(save.seen); this.first = save.first; this.second = save.second; this.time = save.time; }
    this.story.things(); for (const f of save?.floor ?? []) this.lay(f.id, f.item, f.n, f.x, 0, f.z); for (const l of this.loot) l.n = save?.part?.[l.id] ?? l.n;
    this.story.locks(save?.locks); this.story.start(save?.at ?? 'tray', !save, save); if (!loadInes()) this.store(save?.at ?? 'tray'); this.lock();
  }
  store(at: StepId, here = false) {
    const locks: Save['locks'] = {}; for (const d of this.hosp.doors) locks[d.id] = d.lock;
    const s: Save = { v: 2, at, hp: this.me.hp, bag: this.bag, box: this.box, slots: this.slots, loaded: this.loaded, took: [...this.took], flags: [...this.flags], locks, first: this.first, second: this.second, dead: [...this.fallen], time: this.time, seen: [...this.seen], floor: this.loot.filter((l) => l.id.startsWith('left')).map((l) => ({ id: l.id, item: l.item, n: l.n, x: l.x - OX, z: l.z - OZ })), part: Object.fromEntries(this.loot.map((l) => [l.id, l.n])), ...(here ? { x: this.me.x, z: this.me.z } : {}) };
    try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* the run goes on without it */ }
  }
  forget() { try { localStorage.removeItem(KEY); } catch { /* storage refused */ } }
  mix() { const s = settings; this.audio.setMix(s.vol / 100, s.music / 100, s.sfx / 100, s.ambient / 100, s.voices / 100, s.mute); }
  dispose() { this.handsOff(); this.pads.dispose(); this.off.forEach((f) => f()); this.hud.dispose(); this.audio.dispose(); enemyMark.value = 1; if (document.pointerLockElement === this.canvas) document.exitPointerLock(); }
  /** The same moment again, as it was last kept. */
  again() { this.over = true; this.leaving = true; }

  // ==== scenes ===========================================================================
  get busy() { return !!this.act; }
  /** Play something out. The player only watches while `frozen`. */
  play(act: Act, frozen = true) { this.act = act; this.wait = 0; this.frozen = frozen; this.hurry = false; this.keys = {}; this.aiming = this.fire = false; if (frozen && this.hide) this.unhide(); }
  private runAct(dt: number) {
    for (let guard = 0; this.act && guard < 400; guard++) {
      if (typeof this.wait === 'number') { if (this.wait > 0 && !this.hurry) { this.wait -= dt; return; } }
      else if (!this.wait()) { if (!this.hurry) return; for (const a of this.cast.values()) if (a.feet.goal) { a.feet.put(a.feet.goal.x, a.feet.goal.z, a.feet.yaw); } if (!this.wait()) { if (this.picking === -1) return; } }
      const act = this.act, n = act.next(); if (this.act !== act) continue;   // that one led straight into another
      if (n.done) { this.act = null; this.frozen = false; this.hurry = false; this.shot = null; this.faceTo = null; this.hud.scene(false); this.hud.say('', ''); return; } this.wait = n.value;
    }
  }
  /** The sound of a line, and the mouth that goes with it. What the telephone plays back is Ines's own greeting. */
  voice(who: CastId | 'ines' | 'driver' | 'desk', text: string) {
    this.audio.hushVoice(); if (who === 'driver') this.audio.radio();
    if (who === 'driver' || who === 'desk') this.audio.say(who === 'desk' ? 'nurse' : 'pilot', null, phrases(text)); else this.person(who).speak(text);
  }
  *say(who: CastId | 'ines' | 'driver' | 'desk', text: string): Act {
    const name = who === 'desk' ? 'The telephone' : NAME[who], line: { t: number; done: boolean } = this.line = { t: 0, done: false }, long = 1.5 + text.length * 0.052; this.pressed = false;
    this.hud.say(name, text, this.shot ? '' : thumbs() ? 'Tap to go on' : `${binding('KeyE')}: go on`); const a = who !== 'ines' && who !== 'driver' && who !== 'desk' ? this.cast.get(who) : null; if (a) a.mood = 'talk'; else if (who === 'ines' && this.frozen) this.mood = 'talk', this.moodT = 9;
    this.voice(who, text); yield () => { if (this.hurry || this.pressed || line.t > (this.shot ? long : long * 1.6)) line.done = true; return line.done; };
    if (a) a.mood = ''; else if (who === 'ines') this.moodT = 0; this.audio.hushVoice(); this.hud.say('', ''); this.line = null; yield 0.12;
  }
  // ---- hands
  person(id: CastId | 'ines') { return id === 'ines' ? this.body : this.cast.get(id)!.p; }
  /** One holds something out, the other comes to meet it, and only then does it change hands. */
  *hand(from: CastId | 'ines', to: CastId | 'ines', what: Good | THREE.Object3D, now: () => void = () => {}, keep = false, wide = 0): Act {
    const o = typeof what === 'string' ? GOODS[what]() : what, p = this.person(to); this.free(from); this.free(to); const h = this.touch = new Handover(body(this.person(from)), body(p), o, this.scene, () => { this.audio.cloth(); now(); }, keep, wide);
    yield () => { if (this.hurry) h.finish(); return h.done; }; if (keep) this.inHand.push({ o, p, t: Infinity, y: 0 });
  }
  /** One sees to the arm of the other. */
  *tend(from: CastId | 'ines', to: CastId, needle = true, now: () => void = () => {}): Act {
    this.free(from); this.free(to); const h = this.touch = new Tend(body(this.person(from)), body(this.person(to), false), GOODS[needle ? 'needle' : 'gauze'](), this.scene, now, needle); yield () => { if (this.hurry) h.finish(); return h.done; };
  }
  /** A hand laid on something, in the hospital's own metres. It stays until `free`, or for some seconds. */
  rest(id: CastId | 'ines', x: number, y: number, z: number, secs = Infinity, right = true) {
    const p = this.person(id), q = at(x, z); let r = this.rests.find((o) => o.p === p && o.right === right); if (!r) this.rests.push(r = { p, right, at: new THREE.Vector3(), w: 0, on: true, secs }); r.at.set(q.x, y, q.z); r.on = true; r.secs = secs;
  }
  free(id: CastId | 'ines') { for (const r of this.rests) if (r.p === this.person(id)) r.on = false; }
  /** Whatever somebody still had in the hand is put away. */
  putAway(id: CastId | 'ines') { const p = this.person(id); this.inHand = this.inHand.filter((h) => { if (h.p !== p) return true; this.scene.remove(h.o); return false; }); this.free(id); }
  /** A new part begins: nobody holds or touches anything. */
  handsOff() { this.touch?.finish(); this.touch = null; for (const r of this.rests) r.p.freeHands(); this.rests = []; for (const h of this.inHand) this.scene.remove(h.o); this.inHand = []; this.body.freeHands(); for (const a of this.cast.values()) a.p.freeHands(); }
  private hands(dt: number) {
    for (const r of this.rests) { if ((r.secs -= dt) <= 0) r.on = false; r.w += ((r.on ? 1 : 0) - r.w) * Math.min(1, dt * (r.on ? 9 : 7)); if (!r.on && r.w < 0.02) r.w = 0; const w = r.right ? r.p.wantR : r.p.wantL; w.at.copy(r.at); w.w = ease(r.w); }
    this.rests = this.rests.filter((r) => r.on || r.w > 0);
    if (this.touch) { this.touch.update(dt); if (this.touch.done) this.touch = null; }
    for (const h of this.inHand) { h.t -= dt; h.p.palmAt(true, V); if (h.t === Infinity) { h.p.palmAt(false, F); if (h.p.wantL.w > 0.5) V.lerp(F, 0.5); h.o.position.copy(V); } else h.o.position.lerp(V.setY(V.y + h.y), Math.min(1, dt * 16)); h.o.rotation.y = h.p.yaw; h.o.updateMatrixWorld(true); if (h.t <= 0) this.scene.remove(h.o); }
    this.inHand = this.inHand.filter((h) => h.t > 0);
  }
  *fade(to: 0 | 1, secs = 0.8): Act { this.darkTo = to; this.darkRate = 1 / secs; yield () => { if (this.hurry) this.dark = to; return Math.abs(this.dark - to) < 0.02; }; }
  *card(a: string, b: string, c = '', secs = 2.4): Act { this.hud.card(a, b, c); yield secs; this.hud.card('', ''); yield 0.5; }
  /** Two offers. Comes back with which. */
  *choose(title: string, list: { line: string; button: string }[]): Generator<Wait, number, unknown> { this.hurry = false; this.picking = -1; this.unlock(); this.hud.pick(title, list, (i) => { this.picking = i; }); yield () => this.picking >= 0; const i = this.picking; this.picking = -1; this.hud.picked(); this.lock(); return i; }
  view(from: number[], look: number[], secs = 1, to = from, end?: number[], fov?: number) { const g = (p: number[]) => [p[0] + OX, p[1], p[2] + OZ]; this.hud.scene(true); this.shot = { from: g(from), to: g(to), look: g(look), end: end && g(end), secs, t: 0, fov }; }
  /** In the middle of a scene: her own feet again, and then not. */
  release() { this.frozen = false; this.hurry = false; this.shot = null; this.hud.scene(false); }
  freeze() { this.frozen = true; this.keys = {}; this.aiming = false; }
  exit() { this.leave(); }
  /** Back over her shoulder, looking where she looks. */
  behind(yaw = this.me.yaw) { this.shot = null; this.hud.scene(false); this.cam.yaw = yaw; this.cam.pitch = -0.08; }
  place(x: number, z: number, yaw: number) { const p = at(x, z); this.me.x = p.x; this.me.z = p.z; this.me.yaw = yaw; this.me.hidden = false; this.hide = null; this.me.crouch = false; this.behind(yaw); this.body.stage(1 / 60, this.stand, p.x, p.z, yaw, ''); }
  put(id: CastId, x: number, z: number, yaw: number, seat = false) { const a = this.cast.get(id)!, p = at(x, z); a.here = true; a.feet.put(p.x, p.z, yaw); a.p.seat = seat ? 'seat' : ''; a.mood = ''; a.look = null; a.then = null; a.p.stage(1 / 60, this.stand, p.x, p.z, yaw, ''); return a; }
  gone(...ids: CastId[]) { for (const id of ids) this.cast.get(id)!.here = false; }
  walk(id: CastId, x: number, z: number, pace = 1.6) { const a = this.cast.get(id)!, p = at(x, z); a.p.seat = ''; a.pace = pace; a.feet.go(p.x, p.z); return () => !a.feet.path; }
  get cut() { return !!this.shot; }

  // ==== what the hospital asks for =========================================================
  collide(x: number, z: number, r: number, out: Pt) { collideCircle(x, z, r, this.hosp.colliders, this.hosp.doors as unknown as Door[], out); }
  private lowCover = { t: 0 };
  sees(x: number, z: number) {
    const m = this.me; if (sightBlocked(x, z, m.x, m.z, this.hosp.colliders, this.hosp.doors as unknown as Door[])) return false;
    if (!m.crouch) return true; const d = Math.hypot(x - m.x, z - m.z); if (d < 1.6) return true;
    // Bent low: the line from their eyes to her back must clear every table and bed.
    const dx = (m.x - x) / d, dz = (m.z - z) / d; for (const b of this.hosp.colliders) if (b.minY < 0.5 && b.maxY > 0.6 && b.maxY < 1.5 && this.crosses(b, x, z, dx, dz, d)) return false; return true;
  }
  private crosses(b: Box, x: number, z: number, dx: number, dz: number, d: number) { const t = rayBox(x, 1.5, z, dx * d, -0.75, dz * d, b); return t < 0.97; }
  /** Everything that hears, hears this. What goes on in the staff room stays there, short of a shot. */
  noise(x: number, z: number, r: number) { if (r < 25 && roomAt(x, z)?.id === 'H') return; this.hunter.hear(x, z, r); for (const f of this.foes) f.hear(x, z, r); }
  caption(text: string, x: number, z: number) {
    const m = this.me, a = Math.atan2(x - m.x, z - m.z) - this.cam.yaw, q = Math.round(((a / (Math.PI * 2)) % 1 + 1) * 4) % 4, d = Math.hypot(x - m.x, z - m.z); if (d > 26) return;
    this.heard = { t: 2.6, text: `${text}, ${['ahead', 'on the left', 'behind you', 'on the right'][q]}` };
  }
  blood(x: number, y: number, z: number, n: number) { this.vfx.blood(x, y, z, x - this.me.x, z - this.me.z, n); }
  slide(d: HDoor, open: boolean, how: 'quiet' | 'plain' | 'slam', by: 'me' | 'other' = 'me') {
    if (d.open === open) return; d.open = open; d.speed = how === 'quiet' ? 1.1 : how === 'slam' ? 5 : 2.2; this.hosp.touch();
    if (how === 'slam') { this.audio.slam(d.x, d.z); } else this.audio.play('creak', d.x, d.z, { gain: how === 'quiet' ? 0.2 : 0.55, max: 22, spare: 6 }), this.audio.door(d.x, d.z);
    if (by === 'me') this.noise(d.x, d.z, how === 'quiet' ? 1.5 : how === 'slam' ? 12 : 4.5);
  }
  hurt(n: number, x: number, z: number) {
    const m = this.me; if (m.dead || (this.frozen && this.act)) return; m.hp -= n; m.safe = Math.max(m.safe, 0.9); this.flash = 1; this.audio.hurt(); this.audio.clawed(m.x, m.z); this.cam.kick = 1; this.vfx.blood(m.x, 1.2, m.z, m.x - x, m.z - z, 1); this.mood = 'held'; this.moodT = 0.45;
    if (m.hp <= 0) { m.hp = 0; m.dead = true; this.hud.close(); this.audio.play('rec.scream', m.x, m.z, { gain: 0.7, clear: true }); this.deadT = 0; }
  }
  private deadT = 0;
  grabbed(d: Dead) {
    if (this.grab) return; const cut = this.count('scissors') > 0; this.audio.gasp(this.me.x, this.me.z, 1.3); this.audio.speak(d.z, 'attack'); this.grab = { by: d, t: 0 }; this.me.safe = 3; if (cut) this.tip('It has hold of her. The scissors!', 2);
  }
  private struggle(dt: number) {
    const g = this.grab; if (!g) return; g.t += dt; const m = this.me, d = g.by; this.mood = 'held'; this.moodT = 0.2; m.yaw = bend(m.yaw, Math.atan2(d.x - m.x, d.zz - m.z), dt * 12); const cut = this.count('scissors') > 0;
    if (g.t < (cut ? 0.5 : 1.15)) return; this.grab = null;
    if (cut) { this.lose('scissors', 1); d.hit(45, false); d.shoved(2.4); this.audio.play('flesh', d.x, d.zz, { gain: 0.9 }); this.blood(d.x, 1.4, d.zz, 1.4); this.hud.feed('The scissors are gone'); } else { this.hurt(d.blind ? 45 : 30, d.x, d.zz); d.shoved(1.9); }
    m.safe = 1.7; this.noise(m.x, m.z, 9);
  }
  dragged(n: number) { this.unhide(); this.hurt(n, this.hunter.x, this.hunter.zz); }

  // ==== pockets ==========================================================================
  count(id: ItemId) { return this.bag.reduce((n, s) => n + (s?.id === id ? s.n : 0), 0); }
  /** How many found room. */
  give(id: ItemId, n = 1, into = this.bag, most = into === this.bag ? this.slots : into.length): number {
    let left = n; const cap = ITEMS[id].most; for (let i = 0; i < most && left; i++) { const s = into[i]; if (s?.id === id && s.n < cap) { const k = Math.min(left, cap - s.n); s.n += k; left -= k; } }
    for (let i = 0; i < most && left; i++) if (!into[i]) { const k = Math.min(left, cap); into[i] = { id, n: k }; left -= k; } return n - left;
  }
  lose(id: ItemId, n = 1) { for (let i = 0; i < this.bag.length && n; i++) { const s = this.bag[i]; if (s?.id !== id) continue; const k = Math.min(n, s.n); s.n -= k; n -= k; if (!s.n) this.bag[i] = null; } }
  /** A story thing always finds room: something else goes to the locker for it, or on the floor if that is full too. The pistol goes last. */
  must(id: ItemId, n = 1) { while (n > 0) { const k = this.give(id, n); n -= k; if (!n) break; let i = this.bag.findIndex((s) => s && !ITEMS[s.id].key && s.id !== 'pistol'); if (i < 0) i = this.bag.findIndex((s) => s && !ITEMS[s.id].key); if (i < 0) return; const s = this.bag[i]!, kept = this.give(s.id, s.n, this.box); if (kept) this.hud.feed(`${ITEMS[s.id].name}: put in the locker`); if (kept < s.n) { this.drop(s.id, s.n - kept); this.hud.feed(`${ITEMS[s.id].name}: put on the floor`); } this.bag[i] = null; } }
  private uses(i: number): Use[] {
    const s = this.bag[i]!, list: Use[] = []; if (s.id === 'gauze' || s.id === 'dressing') list.push({ label: 'Use it', go: () => this.heal(s.id as 'gauze') }); if (s.id === 'bottle') list.push({ label: 'Throw it', go: () => { this.hud.close(); this.toss(); } });
    if ((s.id === 'gauze' && this.count('spirit')) || (s.id === 'spirit' && this.count('gauze'))) list.push({ label: 'Put gauze and spirit together', go: () => { this.lose('gauze'); this.lose('spirit'); if (this.give('dressing')) this.audio.cloth(true); else { this.give('gauze'); this.give('spirit'); this.hud.feed('No room for it in your pockets'); } } });
    if (s.id === 'pistol' || s.id === 'rounds') list.push({ label: 'Load the pistol', go: () => this.reload() });
    if (!ITEMS[s.id].key && s.id !== 'pistol') list.push({ label: 'Leave it here', go: () => { this.drop(s.id, s.n); this.bag[i] = null; } }); return list;
  }
  private heal(id?: 'gauze' | 'dressing') { const k = id ?? (this.count('dressing') && this.me.hp < 60 ? 'dressing' : this.count('gauze') ? 'gauze' : this.count('dressing') ? 'dressing' : null); if (!k || this.me.hp >= 100) { if (!k) this.hud.feed('Nothing to bandage it with'); return; } this.lose(k); this.me.hp = Math.min(100, this.me.hp + (k === 'gauze' ? 35 : 90)); this.audio.cloth(true); this.hud.feed(k === 'gauze' ? 'Bandaged' : 'Cleaned and dressed'); }
  private reload() { const n = Math.min(6 - this.loaded, this.count('rounds')); if (!this.count('pistol') || n <= 0 || this.reloadT > 0) return; this.reloadT = 1.5; this.audio.magazine(1.5, false); }

  // ---- things to pick up --------------------------------------------------------------------
  drop(item: ItemId, n: number) { const p = this.me; this.lay(`left${Math.round(performance.now())}-${this.loot.length}-${Math.round(this.time)}`, item, n, p.x - OX + Math.sin(p.yaw) * 0.45, 0, p.z - OZ + Math.cos(p.yaw) * 0.45); }
  /** Something small on a surface. Without a height it goes on top of whatever stands there. */
  lay(id: string, item: ItemId, n: number, x: number, y: number | null, z: number, when: () => boolean = () => true) {
    if (this.took.has(id)) return; const p = at(x, z); if (y === null) { const on = PIECES.filter((q) => p.x > q.rect[0] && p.x < q.rect[2] && p.z > q.rect[1] && p.z < q.rect[3]); y = on.length ? Math.max(...on.map((q) => /bench|chair|seat/.test(q.kind) && !/instrument/.test(q.kind) ? 0.46 : q.height)) : 0; }
    const mesh = loose((k) => {
      if (item === 'bottle') { k.rings(0, 0, 0, [[0, 0.075, 0.075], [0.17, 0.08, 0.08], [0.23, 0.03, 0.03], [0.3, 0.03, 0.03]], 0x5f8a5a, 'flat', 0.5); }
      else if (item === 'gauze') { k.box(0, 0, 0, 0.2, 0.1, 0.12, 0xd8d2c0, 'fabric'); k.box(0, 0.03, 0.062, 0.2, 0.03, 0.005, 0xb3322a); } else if (item === 'spirit') { k.rings(0, 0, 0, [[0, 0.1, 0.1], [0.15, 0.1, 0.1], [0.18, 0.04, 0.04], [0.23, 0.04, 0.04]], 0x4a7f9c, 'flat', 0.5); k.box(0, 0.05, 0.052, 0.07, 0.06, 0.004, 0xe6dfcb); }
      else if (item === 'rounds') { k.box(0, 0, 0, 0.16, 0.08, 0.1, 0x8a3a26, 'grunge'); k.box(0, 0.081, 0, 0.12, 0.004, 0.07, 0xd8c890); } else if (item === 'scissors') { for (const s of [-1, 1]) { k.box(0, 0.005, 0, 0.022, 0.012, 0.22, 0xb8bfbe, 'flat', { ry: s * 0.2 }); k.box(s * 0.035, 0.005, -0.12, 0.05, 0.014, 0.05, 0xb3322a); } }
      else if (item === 'pistol') { k.box(0, 0.01, 0, 0.24, 0.045, 0.05, 0x3b4046); k.box(-0.08, 0.01, 0.07, 0.07, 0.04, 0.13, 0x5b3a24); } else if (item === 'fuse') { k.box(0, 0, 0, 0.1, 0.2, 0.08, 0xd9d2bf); for (const v of [0.02, 0.15]) k.box(0, v, 0, 0.115, 0.03, 0.095, 0xb08d45); k.box(0, 0.07, 0.041, 0.06, 0.06, 0.004, 0xb3322a); }
      else if (item === 'dose') { k.box(0, 0, 0, 0.26, 0.09, 0.18, 0xe4ddc8, 'grunge'); k.box(0, 0.091, 0, 0.14, 0.003, 0.05, 0xb3322a); k.box(0, 0.092, 0, 0.05, 0.003, 0.14, 0xb3322a); } else if (item === 'note') { k.box(0, 0, 0, 0.2, 0.004, 0.28, 0xe4ddc8); }
      else { k.add(new THREE.TorusGeometry(0.035, 0.01, 5, 12), 0, 0.012, 0, 0xc9a752, 'flat', { rx: Math.PI / 2 }); k.box(0.08, 0.004, 0, 0.12, 0.016, 0.018, 0xc9a752); k.box(-0.08, 0.004, 0.02, 0.1, 0.01, 0.06, item === 'greenkey' ? 0x3f9a58 : item === 'seckey' ? 0x3f6a9a : 0xb3322a); }
    });
    mesh.position.set(p.x, y + 0.005, p.z); mesh.rotation.y = (x * 7 + z * 3) % 1.2 - 0.6; mesh.updateMatrixWorld(true); this.scene.add(mesh); this.loot.push({ id, item, n, x: p.x, y, z: p.z, mesh, when });
  }
  private take(l: Loot) {
    const key = ITEMS[l.item].key; let got = l.n; if (key) this.must(l.item, l.n); else got = this.give(l.item, l.n); if (!got) { this.hud.feed('Your pockets are full'); this.audio.click(); return; }
    this.audio.pickup(); this.hud.feed(`${ITEMS[l.item].name}${got > 1 ? ` × ${got}` : ''}`); l.n -= got; if (l.n > 0) return; this.took.add(l.id); this.rest('ines', l.x - OX, l.y + 0.05, l.z - OZ, 0.3); if (l.y < 0.4) { this.mood = 'sneak'; this.moodT = 0.5; } this.inHand.push({ o: l.mesh, p: this.body, t: 0.42, y: -0.03 }); this.loot.splice(this.loot.indexOf(l), 1); if (!this.seen.has('i:' + l.item)) { this.seen.add('i:' + l.item); if (!key) this.tip(ITEMS[l.item].text, 5); } this.story.took(l.id);
  }
  left(roomId: string) { return this.loot.some((l) => l.when() && roomAt(l.x, l.z)?.id === roomId); }

  // ==== the player ========================================================================
  tip(t: string, secs = 6) { this.hud.tip(forThumbs(t)); this.tipT = secs; }
  private toss() {
    if (!this.count('bottle') || this.frozen || this.hide) return; this.lose('bottle'); this.audio.toss(); this.mood = 'throw'; this.moodT = 0.3; const m = loose((k) => k.rings(0, -0.15, 0, [[0, 0.075, 0.075], [0.17, 0.08, 0.08], [0.23, 0.03, 0.03], [0.3, 0.03, 0.03]], 0x5f8a5a, 'flat', 0.5));
    this.dir(F); m.position.set(this.me.x + F.x * 0.4, 1.5, this.me.z + F.z * 0.4); this.scene.add(m); this.bottles.push({ m, v: new THREE.Vector3(F.x * 9.5, F.y * 9.5 + 2.6, F.z * 9.5), t: 0 });
  }
  private fly(dt: number) {
    for (const b of [...this.bottles]) { b.t += dt; b.v.y -= 9.8 * dt; const p = b.m.position, step = b.v.length() * dt; V.copy(b.v).normalize(); const hit = this.wall(p.x, p.y, p.z, V.x, V.y, V.z, step + 0.06); p.addScaledVector(b.v, dt); b.m.rotation.x += dt * 9; b.m.rotation.z += dt * 5; b.m.updateMatrixWorld(true);
      if (hit < step + 0.06 || p.y < 0.05 || b.t > 4) { this.scene.remove(b.m); this.bottles.splice(this.bottles.indexOf(b), 1); this.audio.play('glass', p.x, p.z, { gain: 1, max: 34, clear: true }); this.vfx.glass(p.x, Math.max(0.1, p.y), p.z); this.noise(p.x - V.x * 0.3, p.z - V.z * 0.3, 18); } }
  }
  private dir(out: THREE.Vector3) { const c = this.cam, p = c.pitch; return out.set(Math.sin(c.yaw) * Math.cos(p), Math.sin(p), Math.cos(c.yaw) * Math.cos(p)); }
  /** Metres to the first wall, thing or shut door along a line. */
  private wall(x: number, y: number, z: number, dx: number, dy: number, dz: number, max: number, r = 0) {
    let t = max; for (const b of this.hosp.colliders) { if (b.maxX < x - max - r || b.minX > x + max + r || b.maxZ < z - max - r || b.minZ > z + max + r) continue; const q = r ? rayBox(x, y, z, dx, dy, dz, { minX: b.minX - r, maxX: b.maxX + r, minY: b.minY, maxY: b.maxY + r * 0.5, minZ: b.minZ - r, maxZ: b.maxZ + r }) : rayBox(x, y, z, dx, dy, dz, b); if (q < t) t = q; }
    for (const d of this.hosp.doors) if (d.openAmt < 0.6) { const q = rayBox(x, y, z, dx, dy, dz, d.box); if (q < t) t = q; } if (dy < 0) t = Math.min(t, (y - 0.02) / -dy); return t;
  }
  private shoot() {
    if (this.cool > 0 || this.reloadT > 0) return; if (!this.loaded) { this.audio.dryFire(); this.cool = 0.4; if (this.count('rounds')) this.reload(); return; }
    this.loaded--; this.cool = 0.42; this.body.jolt(); this.cam.kick = 0.7; this.flash = Math.max(this.flash, 0.0); this.audio.gunshot(); this.muzzle = 0.06; const o = this.camera.position; this.dir(F);
    // The line runs from the eye, but nothing between the eye and Ines counts.
    const skip = Math.hypot(o.x - this.me.x, o.z - this.me.z) * 0.8, sx = o.x + F.x * skip, sy = o.y + F.y * skip, sz = o.z + F.z * skip; let t = this.wall(sx, sy, sz, F.x, F.y, F.z, 40), who: Dead | 'screen' | null = null, head = false;
    for (const f of this.foes) { if (f.mode === 'dead' || !Number.isFinite(f.x)) continue; const q = f.z.rayBody(sx, sy, sz, F.x, F.y, F.z); if (q.t < t) { t = q.t; who = f; head = q.head; } }
    if (this.hunter.about) { const h = this.hunter, q = h.z.rayBody(sx, sy, sz, F.x, F.y, F.z).t, e = rayBox(sx, sy, sz, F.x, F.y, F.z, { minX: h.x - 0.55, maxX: h.x + 0.55, minY: 0.1, maxY: 1.7, minZ: h.zz - 0.55, maxZ: h.zz + 0.55 }), m = Math.min(q, e); if (m < t) { t = m; who = 'screen'; } }
    const hx = sx + F.x * t, hy = sy + F.y * t, hz = sz + F.z * t; this.ground(); this.body.muzzleAt(V); this.vfx.tracer(V.x, V.y, V.z, hx, hy, hz);
    if (who === 'screen') { this.hunter.jam(); this.blood(hx, hy, hz, 0.8); this.vfx.impact(hx, hy, hz, -F.x, 0.2, -F.z); } else if (who) { this.blood(hx, hy, hz, head ? 1.6 : 1); if (who.hit(head ? 95 : 42, head) === 'dead') this.fallen.add(who.key); } else this.vfx.impact(hx, hy, hz, -F.x, -F.y, -F.z);
    this.noise(this.me.x, this.me.z, 30);
  }
  private muzzle = 0;
  /** Her bones are kept at the middle of the world until they are drawn. */
  private ground() { this.body.root.position.set(this.me.x, 0, this.me.z); this.body.root.updateMatrixWorld(true); }
  get armed() { return this.count('pistol') > 0; }

  private move(dt: number) {
    const m = this.me, k = this.keys, c = this.cam; m.safe = Math.max(0, m.safe - dt); this.cool = Math.max(0, this.cool - dt); this.moodT = Math.max(0, this.moodT - dt); if (this.reloadT > 0 && (this.reloadT -= dt) <= 0) { const n = Math.min(6 - this.loaded, this.count('rounds')); this.lose('rounds', n); this.loaded += n; }
    if (this.quick > 0) { const u = Math.min(dt / 0.26, this.quick); this.quick -= u; c.yaw += Math.PI * u; }
    const lock = this.frozen || m.dead || !!this.hide || !!this.grab; let fx = 0, fz = 0; if (!lock) { fz = (k.KeyW || k.ArrowUp ? 1 : 0) - (k.KeyS || k.ArrowDown ? 1 : 0); fx = (k.KeyD || k.ArrowRight ? 1 : 0) - (k.KeyA || k.ArrowLeft ? 1 : 0); if (!fx && !fz) { const q = this.stick; if (Math.hypot(q.x, q.y) > 0.22) { fx = q.x; fz = q.y; } } }
    this.aiming = !lock && this.armed && (this.mouse2 || k.aim) && this.carrying === ''; this.aim += ((this.aiming ? 1 : 0) - this.aim) * Math.min(1, dt * 9);
    const some = fx || fz, run = !!(some && fz >= 0 && (k.ShiftLeft || Math.hypot(this.stick.x, this.stick.y) > 0.94) && !m.crouch && !this.aiming && !this.carrying && this.stamina > 0 && !this.spent); this.stamina = run ? Math.max(0, this.stamina - dt * 14) : Math.min(100, this.stamina + dt * 11); if (this.stamina <= 0) this.spent = true; else if (this.stamina > 35) this.spent = false;
    if (some) {
      const n = Math.hypot(fx, fz), sin = Math.sin(c.yaw), cos = Math.cos(c.yaw), dx = (sin * fz - cos * fx) / n, dz = (cos * fz + sin * fx) / n, v = (run ? RUN : m.crouch ? CREEP : this.aiming ? 1.15 : fz < 0 ? WALK * 0.75 : WALK) * (m.hp <= 33 ? 0.86 : 1) * this.story.drag;
      const ox = m.x, oz = m.z; this.collide(m.x + dx * v * dt, m.z + dz * v * dt, 0.27, this.spare); m.x = this.spare.x; m.z = this.spare.z;
      for (const a of this.cast.values()) if (a.here) { const d = Math.hypot(m.x - a.feet.x, m.z - a.feet.z); if (d < 0.55 && d > 1e-3) { this.collide(a.feet.x + (m.x - a.feet.x) / d * 0.55, a.feet.z + (m.z - a.feet.z) / d * 0.55, 0.27, this.spare); m.x = this.spare.x; m.z = this.spare.z; } }
      const went = Math.hypot(m.x - ox, m.z - oz), side = Math.atan2(-fx, Math.abs(fz) || 0.0001) * (fz < 0 ? -1 : 1); m.yaw = bend(m.yaw, this.aiming ? c.yaw : c.yaw + (fz ? side : side * 0.8), dt * 11);
      const before = this.walked; this.walked += went; const pace = run ? 1.25 : m.crouch ? 0.75 : 0.85; if (Math.floor(before / pace) !== Math.floor(this.walked / pace)) { this.audio.step(run, 'tile', m.crouch); if (!m.crouch) this.noise(m.x, m.z, run ? 9 : 4); }
    } else if (this.aiming || (!lock && Math.abs(Math.atan2(Math.sin(c.yaw - m.yaw), Math.cos(c.yaw - m.yaw))) > 1.1)) m.yaw = bend(m.yaw, c.yaw, dt * 9);
    if (this.faceTo) { const y = Math.atan2(this.faceTo.x - m.x, this.faceTo.z - m.z); m.yaw = bend(m.yaw, y, dt * 6); if (!this.shot) { c.yaw = bend(c.yaw, y + 0.24, dt * 4); c.pitch += (-0.05 - c.pitch) * Math.min(1, dt * 4); } }
    if (this.aiming && this.fire) { this.fire = false; this.shoot(); } this.fire = false;
    // ---- the body
    const b = this.body; b.lit = m.lit && !this.carrying && !this.hide; b.tilt = this.aiming ? c.pitch : c.pitch * 0.7; b.aim = this.aim > 0.4 ? 1 : 0;
    const mood: Person['mood'] = m.dead ? 'down' : this.moodT > 0 ? this.mood : this.hide ? 'hide' : this.aiming ? 'aim' : this.carrying ? 'carry' : m.crouch ? 'sneak' : run ? 'run' : ''; b.stage(dt, this.stand, m.x, m.z, m.yaw, mood);
  }
  private spent = false; private mouse2 = false;

  private lens(dt: number) {
    const c = this.cam, m = this.me, cam = this.camera; c.kick = Math.max(0, c.kick - dt * 3.2);
    if (this.shot) {
      const s = this.shot; s.t += dt; const u = ease(s.t / s.secs), mix = (a: number[], b: number[]) => a.map((v, i) => v + (b[i] - v) * u); const p = mix(s.from, s.to), l = s.end ? mix(s.look, s.end) : s.look; cam.position.set(p[0], p[1], p[2]); cam.lookAt(l[0], l[1], l[2]); this.fov(s.fov ?? 46, 1);
      if (!settings.reducedMotion) { const t = performance.now() / 1000; cam.rotation.x += Math.sin(t * 0.9) * 0.004; cam.rotation.y += Math.sin(t * 0.7) * 0.005; } this.body.root.visible = true; return;
    }
    const a = this.aim, k = Math.min(1, dt * 8), high = this.hide ? 1.35 : m.dead ? 0.6 : m.crouch ? 1.08 : 1.5; c.high += (high - c.high) * k; const side = this.hide ? 0 : 0.6 - 0.08 * a, back = this.hide ? 0.02 : 1.75 - 0.65 * a;
    this.dir(F); const rx = -Math.cos(c.yaw), rz = Math.sin(c.yaw), y = c.high; let px = m.x, pz = m.z; if (this.hide) { px += Math.sin(this.hide.yaw) * 0.28; pz += Math.cos(this.hide.yaw) * 0.28; }
    const s = Math.max(0, this.wall(px, y, pz, rx, 0, rz, side + 0.16) - 0.16), want = Math.min(side, s); c.side += (want - c.side) * (want < c.side ? 1 : k); const ox = px + rx * c.side, oz = pz + rz * c.side;
    const free = Math.max(0.05, this.wall(ox, y, oz, -F.x, -F.y, -F.z, back + 0.2) - 0.2), go = Math.min(back, free); c.back += (go - c.back) * (go < c.back ? 1 : Math.min(1, dt * 5));
    const bob = settings.bob && !settings.reducedMotion ? Math.sin(this.walked * 7) * 0.012 : 0, shake = settings.reducedMotion || settings.reducedShake ? 0 : c.kick * settings.feedback;
    cam.position.set(ox - F.x * c.back, Math.max(0.2, Math.min(3, y - F.y * c.back + bob)), oz - F.z * c.back); V.copy(cam.position).add(F); cam.lookAt(V); if (shake) { cam.rotation.z += Math.sin(c.kick * 40) * 0.03 * shake; cam.rotation.x += 0.03 * shake; }
    this.body.root.visible = c.back > 0.42 && !this.hide; this.fov(58 - 14 * a, Math.min(1, dt * 10));
  }
  private fov(v: number, k: number) { const c = this.camera; if (Math.abs(c.fov - v) > 0.05) { c.fov += (v - c.fov) * k; c.updateProjectionMatrix(); } }

  // ---- using things -------------------------------------------------------------------------
  private doorText(d: HDoor): string | null {
    const E = `<b>${binding('KeyE')}</b>`, inside = Math.abs(d.z - this.me.z) < 2 && roomAt(this.me.x, this.me.z)?.id === d.room; if (d.lock === '') return `${E} ${d.open ? 'Close' : 'Open'}`; if (d.lock === 'bolt' && inside) return `${E} Undo the bolt`; return `${E} Try the door`;
  }
  private useDoor(d: HDoor) {
    const inside = roomAt(this.me.x, this.me.z)?.id === d.room, how = this.me.crouch ? 'quiet' : this.keys.ShiftLeft && d.open ? 'slam' : 'plain';
    if (d.lock === '') { this.slide(d, !d.open, how); return; } if (d.lock === 'bolt' && inside) { d.lock = ''; this.audio.play('bolt', d.x, d.z, { gain: 0.6 }); this.slide(d, true, how); this.hud.feed('Unbolted. It opens from both sides now'); return; }
    if (this.story.door(d)) return; this.audio.play('keys', d.x, d.z, { gain: 0.35 }); this.noise(d.x, d.z, 3); if (d.lock === 'bolt') this.tip('It is bolted from the other side.', 3);
  }
  private unhide() { const h = this.hide; if (!h) return; this.hide = null; this.me.hidden = false; this.me.x = h.out.x; this.me.z = h.out.z; this.me.yaw = h.yaw; this.audio.play('creak', h.x, h.z, { gain: 0.25 }); }
  private hideIn(h: Hide) { this.hide = h; this.me.hidden = true; this.me.crouch = false; this.me.x = h.x; this.me.z = h.z; this.me.yaw = h.yaw; this.cam.yaw = h.yaw; this.cam.pitch = 0; this.audio.cloth(); this.hunter.hid(); }
  private find() {
    this.near = null; if (this.frozen || this.me.dead || this.grab) return; if (this.hide) { this.near = { id: 'out', x: 0, z: 0, r: 9, label: () => `<b>${binding('KeyE')}</b> Come out`, use: () => this.unhide() }; return; }
    const m = this.me, c = this.cam; let best = Infinity; const E = `<b>${binding('KeyE')}</b>`;
    const see = (id: string, x: number, z: number, r: number, label: () => string | null, use: () => void, hold?: number, y?: number) => { const dx = x - m.x, dz = z - m.z, d = Math.hypot(dx, dz); if (d > r) return; const f = d < 0.35 ? 1 : (dx * Math.sin(c.yaw) + dz * Math.cos(c.yaw)) / d; if (f < 0.2) return; const s = d * (1.6 - f); if (s >= best) return; const l = label(); if (!l) return; best = s; this.near = { id, x, z, r, label: () => l, use, hold, y }; };
    for (const s of this.spots) see(s.id, s.x, s.z, s.r, s.label, s.use, s.hold);
    for (const l of this.loot) if (l.when()) see(l.id, l.x, l.z, 1.35, () => `${E} ${ITEMS[l.item].name}`, () => this.take(l));
    for (const h of this.hides) see('hide' + h.id, h.x, h.z, 1.7, () => (this.carrying ? null : `${E} ${h.label}`), () => this.hideIn(h));
    for (const d of this.hosp.doors) if (d.lock !== 'street') { const lx = Math.max(d.box.minX, Math.min(d.box.maxX, m.x)); see(d.id, lx, d.z, 1.35, () => this.doorText(d), () => this.useDoor(d)); }
    for (const a of this.cast.values()) if (a.here) see(a.id, a.feet.x, a.feet.z, 1.7, () => (this.story.canTalk(a.id) ? `${E} Talk to ${NAME[a.id]}` : null), () => this.story.talk(a.id));
  }
  press() { if (this.hud.menu) { if (this.hud.menu !== 'pause' && this.hud.menu !== 'dead' && this.hud.menu !== 'end') this.hud.close(); return; } if (this.act && this.frozen) { this.pressed = true; return; } this.find(); const s = this.near; if (!s) return; if (s.hold) { this.holdKey = true; return; } this.touchSpot(s, 0.35); s.use(); }
  /** Her hand goes to whatever she uses. */
  private touchSpot(s: Spot, secs: number) { const m = this.me, d = Math.hypot(s.x - m.x, s.z - m.z); if (this.cast.has(s.id as CastId) || this.loot.some((l) => l.id === s.id) || s.id.startsWith('hide') || s.id === 'out' && this.hide || this.carrying || d < 0.2) return; const k = Math.min(1, 0.78 / d); this.rest('ines', m.x + (s.x - m.x) * k - OX, s.id === 'wheel' ? 0.42 : 1.05, m.z + (s.z - m.z) * k - OZ, secs); if (s.id === 'wheel') { this.mood = 'sneak'; this.moodT = 0.3; } }
  private keep(dt: number) { const s = this.near; if (this.holdKey && s?.hold && !this.frozen) { this.holdT += dt; this.touchSpot(s, 0.2); this.hud.hold(this.holdT / s.hold); if (this.holdT >= s.hold) { this.holdT = 0; this.holdKey = false; this.hud.hold(0); s.use(); } } else if (this.holdT) { this.holdT = Math.max(0, this.holdT - dt * 3); this.hud.hold(this.holdT / (s?.hold ?? 1)); if (!s?.hold) this.holdT = 0; } }
  openMap() { const m = this.me; this.unlock(); this.hud.map((id) => (HALLS.has(id) ? '' : this.left(id) ? (this.flags.has('been' + id) ? 'red' : '') : this.flags.has('been' + id) ? 'blue' : ''), this.hosp.doors, { x: m.x, z: m.z, yaw: m.yaw }, this.goalAt); }
  openBag() { this.unlock(); this.hud.bag(this.bag, this.slots, (i) => this.uses(i)); }
  openBox() { this.unlock(); this.audio.play('creak', this.me.x, this.me.z, { gain: 0.3 }); this.hud.store(this.bag, this.slots, this.box, (from, i) => { const a = from === 'bag' ? this.bag : this.box, s = a[i]; if (!s) return; s.n -= this.give(s.id, s.n, from === 'bag' ? this.box : this.bag); if (!s.n) a[i] = null; }); }
  read(title: string, text: string[]) { this.unlock(); this.audio.cloth(); this.hud.paper(title, text); }

  // ==== every frame =========================================================================
  update(dt: number) {
    if (this.leaving) return; if (this.hud.menu) { this.pads.update(true); if (this.hud.menu === 'end') this.audio.update(dt, 100, true); return; }
    this.pads.update(this.hud.choosing); this.time += dt; const m = this.me; if (this.line) this.line.t += dt; this.dark += Math.sign(this.darkTo - this.dark) * Math.min(Math.abs(this.darkTo - this.dark), dt * this.darkRate); this.hud.black(ease(this.dark));
    this.runAct(dt); this.hands(dt); this.move(dt); this.struggle(dt); this.fly(dt); for (const a of this.cast.values()) if (a.here) this.lead(a, dt);
    if (!(this.frozen && this.act)) { this.hunter.update(dt); for (const f of this.foes) f.update(dt); } else for (const f of this.foes) if (this.shot && f.mode === 'pane' && f.key !== 'lost2') f.update(dt); if (this.act) this.story.film(dt);
    this.story.tick(dt); const r = roomAt(m.x, m.z); if (r) this.flags.add('been' + r.id);
    this.find(); this.keep(dt); this.hosp.update(dt, this.shot ? this.shot.from[0] : m.x, this.shot ? this.shot.from[2] : m.z, settings.reducedMotion);
    this.lens(dt); const p = (this.stand as unknown as { player: { x: number; z: number; eyeY: number } }).player; p.x = this.shot ? this.camera.position.x : m.x; p.z = this.shot ? this.camera.position.z : m.z; p.eyeY = this.shot ? this.camera.position.y : 1.55;
    // ---- light, sound, paint
    const lit = m.lit && !m.dead && !this.shot?.fov; this.torch.intensity += ((lit ? (this.hide ? 12 : 95) : 0) - this.torch.intensity) * Math.min(1, dt * 16); if (this.hide || this.shot) V.set(m.x, 1.35, m.z); else { this.ground(); this.body.handAt(V); V.y = Math.max(0.6, V.y); } this.torch.position.copy(V); if (this.shot) F.set(Math.sin(m.yaw), -0.05, Math.cos(m.yaw)); else this.dir(F); if (this.shot || this.hide) this.torch.target.position.copy(V).addScaledVector(F, 6); else this.torch.target.position.copy(this.camera.position).addScaledVector(F, 7); this.torch.target.updateMatrixWorld();
    this.muzzle = Math.max(0, this.muzzle - dt); this.vfx.update(dt, m.x, m.z, false); if (this.bottles.length || this.muzzle) this.scene.updateMatrixWorld();
    const after = (this.hunter.after ? 3 : 0) + this.foes.filter((f) => f.mode === 'chase').length; this.audio.setListener(this.shot ? this.camera.position.x : m.x, this.shot ? this.camera.position.z : m.z, this.cam.yaw); this.audio.update(dt, m.hp, !m.dead, this.stamina, after);
    this.flash = Math.max(0, this.flash - dt * 1.6); this.tipT -= dt; if (this.tipT <= 0) this.hud.tip(''); this.heard.t -= dt;
    this.hud.hear(this.heard.t > 0 ? this.heard.text : ''); this.hud.prompt(this.near ? this.near.label()! : ''); this.hud.state(m.hp); this.hud.red(Math.max(this.flash * 0.9, m.dead ? 1 : m.hp < 34 ? 0.35 : 0)); this.hud.dot(!this.frozen && !this.hide && !m.dead, this.aim > 0.5); this.hud.ammo(this.armed, this.loaded, this.count('rounds'), this.count('bottle'));
    if (m.dead && (this.deadT += dt) > 2.2 && !this.over) { this.over = true; this.unlock(); this.hud.pause([{ label: 'Go on from the last save', go: () => this.again() }, { label: 'Leave', go: () => this.leave() }], 'Nobody came', 'dead', 'Nothing Ines had written down was lost.'); }
  }
  private lead(a: Actor, dt: number) {
    const f = a.feet; if (f.path && f.step(dt, a.pace)) { f.stop(); const t = a.then; a.then = null; t?.(); } if (!f.path && a.look) f.face(a.look.x, a.look.z, dt * 5); a.p.stage(dt, this.stand, f.x, f.z, f.yaw, a.mood);
  }
  /** Put what has moved where it is drawn. */
  sync() {
    const e = this.eye; e.x = this.camera.position.x; e.z = this.camera.position.z; const people = [...this.cast.values()].filter((a) => a.here).map((a) => a.p); if (this.body.root.visible) people.push(this.body);
    this.batch.sync(people, e); const z = this.foes.map((f) => f.z); if (this.hunter.about || this.hunter.frame.visible) z.push(this.hunter.z); this.dead.sync(z, e);
  }
  draw(now: number) { this.sync(); this.painter.render(this.scene, this.camera, now / 1000, (this.me.dead ? 1 : this.flash) * settings.feedback); }

  // ---- other bodies --------------------------------------------------------------------------
  foe(key: string, x: number, z: number, yaw: number, mode: DeadMode, look: ConstructorParameters<typeof Dead>[6]) { const old = this.foes.find((f) => f.key === key); if (old || this.fallen.has(key)) return old ?? null; const p = at(x, z), f = new Dead(this, key, p.x, p.z, yaw, mode, look); this.foes.push(f); return f; }
  unfoe(...keys: string[]) { this.foes = this.foes.filter((f) => !keys.includes(f.key)); }
  prop(name: string, o: THREE.Object3D | null) { const was = this.props.get(name); if (was) this.scene.remove(was); this.props.delete(name); if (o) { this.props.set(name, o); this.scene.add(o); o.updateMatrixWorld(true); } }

  // ==== hands on the keyboard ==================================================================
  lock() { if (this.test || this.over || thumbs()) return; try { const r = this.canvas.requestPointerLock() as unknown as Promise<void> | undefined; r?.catch?.(() => {}); } catch { /* no pointer to catch */ } }
  unlock() { this.keys = {}; this.mouse2 = false; if (document.pointerLockElement === this.canvas) { this.letGo = true; document.exitPointerLock(); } }
  private letGo = false;
  pause() { if (this.hud.menu || this.over) return; this.unlock(); this.audio.setPaused(true); const on = () => { this.audio.setPaused(false); this.hud.close(); }; this.hud.pause([{ label: 'Go on', go: on }, { label: 'Last save', go: () => this.again() }, { label: 'Leave', go: () => this.leave() }], 'Paused', 'pause', KEYS()); }
  private listen() {
    const on = <T extends Event>(t: EventTarget, name: string, f: (e: T) => void) => { const g = (e: Event) => { if ((e as KeyboardEvent).code === 'Backquote') return; e.stopImmediatePropagation(); f(e as T); }; t.addEventListener(name, g, true); this.off.push(() => t.removeEventListener(name, g, true)); };
    on<KeyboardEvent>(window, 'keydown', (e) => this.key(e)); on<KeyboardEvent>(window, 'keyup', (e) => { const c = mapCode(e.code); this.keys[c] = false; if (c === 'KeyE') this.holdKey = false; });
    on<MouseEvent>(document, 'mousemove', (e) => { if (document.pointerLockElement !== this.canvas && !(e.buttons & 1 && !this.hud.menu)) return; this.turn(e.movementX, e.movementY); });
    const down = (e: MouseEvent) => { if (this.hud.menu || this.picking >= 0 || !(e.target instanceof HTMLElement) || e.target.closest('#iPick,#iMenu')) return; if (document.pointerLockElement !== this.canvas) this.lock(); if (e.button === 2) this.mouse2 = true; else if (e.button === 0) { if (this.act && this.frozen) this.pressed = true; else this.fire = true; } };
    const frame = this.hud.root.parentElement!; const md = (e: Event) => down(e as MouseEvent); frame.addEventListener('mousedown', md); this.off.push(() => frame.removeEventListener('mousedown', md));
    on<MouseEvent>(window, 'mouseup', (e) => { if (e.button === 2) this.mouse2 = false; }); const menu = (e: Event) => e.preventDefault(); frame.addEventListener('contextmenu', menu); this.off.push(() => frame.removeEventListener('contextmenu', menu));
    on(window, 'blur', () => { if (!this.test && !thumbs()) this.pause(); }); on(document, 'visibilitychange', () => { if (document.hidden) this.pause(); });
    on(document, 'pointerlockchange', () => { if (document.pointerLockElement !== this.canvas) { if (!this.letGo && !this.hud.menu && !this.test) this.pause(); this.letGo = false; } });
  }
  turn(dx: number, dy: number) { if (this.frozen || this.me.dead) return; const s = settings.sens / 100 * 0.0022 * (1 - 0.45 * this.aim); this.cam.yaw -= dx * s; this.cam.pitch = Math.max(-0.95, Math.min(0.8, this.cam.pitch - dy * s * (settings.invertY ? -1 : 1))); if (this.hide) { const d = Math.atan2(Math.sin(this.cam.yaw - this.hide.yaw), Math.cos(this.cam.yaw - this.hide.yaw)); this.cam.yaw = this.hide.yaw + Math.max(-0.7, Math.min(0.7, d)); } }
  private key(e: KeyboardEvent) {
    const c = mapCode(e.code); if (c === 'F2') { e.preventDefault(); this.painter.plain = !this.painter.plain; return; } if (c === 'Tab' || c === 'Space' || c.startsWith('Arrow')) e.preventDefault(); if (e.repeat) return; const menu = this.hud.menu;
    if (menu === 'keys' && /^(Digit|Numpad)\d$/.test(e.code)) { this.hud.press(e.code.slice(-1)); this.audio.click(); return; }
    if (menu) { if (menu === 'dead' || menu === 'end') return; if (menu === 'pause') { if (c === 'KeyP' || c === 'Escape') { this.audio.setPaused(false); this.hud.close(); } return; } if (['KeyE', 'Escape', 'KeyI', 'KeyM', 'Tab', 'KeyP'].includes(c)) this.hud.close(); return; }
    if (c === 'Digit1' || c === 'Digit2') { const b = this.hud.root.querySelector<HTMLButtonElement>(`#iPick:not(.off) button[value="${+c.slice(-1) - 1}"]`); if (b) { b.click(); return; } }
    this.command(c);
  }
  private command(c: string) {
    if (c === 'KeyP' || c === 'Escape') { this.pause(); return; } if (this.act && this.frozen) { if (c === 'KeyE' || c === 'Enter') this.pressed = true; else if (c === 'Space') { if (this.shot) this.hurry = true; else this.pressed = true; } return; }
    this.keys[c] = true; if (this.me.dead) return; if (c === 'KeyE') this.press(); else if (c === 'KeyC') { if (!this.hide && !this.carrying) this.me.crouch = !this.me.crouch; } else if (c === 'KeyF') { if (this.flags.has('torch')) { this.me.lit = !this.me.lit; this.audio.click(); } } else if (c === 'KeyR') this.reload(); else if (c === 'KeyG') this.toss(); else if (c === 'KeyH') this.heal(); else if (c === 'KeyQ' && !this.hide && this.quick <= 0) this.quick = 1; else if (c === 'KeyI' || c === 'Tab') this.openBag(); else if (c === 'KeyM') this.openMap();
  }
  // ---- thumbs
  private stick = { x: 0, y: 0 };
  /** Is the player only looking on? */
  get watching() { return !!this.act && this.frozen; }
  steer(x: number, y: number) { this.stick.x = x; this.stick.y = y; }
  sights(on: boolean) { this.mouse2 = on; }
  /** A button on the glass, by the key it stands for. */
  thumb(code: string, on: boolean) {
    if (!on) { this.keys[code] = false; if (code === 'KeyE') this.holdKey = false; return; } if (this.hud.menu || this.picking >= 0) return;
    if (code === 'fire') this.fire = true; else this.command(code === 'pause' ? 'KeyP' : code);
  }
  /** For tests: hold a key down, or let go. */
  hold(code: string, on: boolean) { this.keys[code] = on; } skip() { if (this.shot) this.hurry = true; this.pressed = true; }
}
export type { Face };
const KEYS = () => thumbs() ? 'Left thumb: walk, and run at the edge of the stick. Right thumb: look round. Tap to go on when somebody speaks.' : [['WASD', 'walk'], [binding('ShiftLeft'), 'run'], [binding('KeyC'), 'crouch'], [binding('KeyE'), 'use'], [binding('KeyF'), 'torch'], ['Right mouse', 'aim'], ['Click', 'shoot'], [binding('KeyR'), 'reload'], [binding('KeyG'), 'throw a bottle'], [binding('KeyH'), 'bandage'], [binding('KeyQ'), 'turn round'], [`${binding('KeyI')} or Tab`, 'pockets'], ['M', 'map']].map(([k, t]) => `<b class="k">${k}</b> ${t}`).join(' &nbsp; ');
