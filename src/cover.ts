import * as THREE from 'three';
import type { Game } from './game';
import type { Use } from './acts';
import type { Pt } from './nav';
import type { Glow } from './areas/city-parts';
import { Zombie, attach, type ZType } from './zombies';
import { mat } from './materials';
import { Person, cube, type Bones, type Mood } from './people';
import { dizon, trooper } from './dizon';
import { LONG, LongRifle, TakingHand } from './soldier';
import { CITY, OFFSET } from './floors';
import { CITY_AT } from './areas/spots';
import { AJAR, BALCONY, MANALO, WIDER } from './areas/bgc/hotel-balcony';
import { rayBox } from './physics';
import { STEPS } from './story';
import { binding } from './settings';

export { MANALO };
/**
 * Corporal Dizon has to get from the barrier at the end of 9th Avenue into the clinic, on one good leg, and the player lies on the
 * hotel's balcony with a long rifle. Dizon goes from one piece of cover to the next, and waits behind each until the way is clear.
 * While `on`, the player is held up there as on the bus: they look, aim and shoot. Their own weapons stay as they were.
 * If Dizon dies, this begins again from the barrier, and nothing else does.
 */
const OX = OFFSET[CITY].x, EYE = BALCONY.eye, WEST = Math.PI / 2, FOV = 72, SCOPE = 18, SPARE = 60, TAKE = 2.2;
/** The way, in the city's coordinates. The last point of each stretch is where Dizon waits next. */
export const START: [number, number] = [138.7, 76.58];
export const LEGS: [number, number][][] = [
  [[135.1, 76.6], [134.5, 75.2], [135.3, 73], [138.4, 69.4], [137.1, 67.05]],
  [[138.9, 66.4], [139.2, 60.5], [138.9, 57], [137.2, 56.6]],
  [[138.8, 56.2], [139.3, 54.8], [140.4, 54.35]],
  [[138.7, 54.4], [138.6, 50], [137.6, 44.45]],
  [[135.8, 46.3], [133, 47], [129.7, 47.1]],
];
/** Where they come from: out of sight from up here, or already lying in the street. */
const FROM: Record<string, [number, number][]> = {
  bus: [[142.3, 60.2], [142.5, 61.6], [142.2, 58.8], [142.5, 63]],              // the far side of the last bus
  walk: [[135.1, 39], [135.2, 37.6], [134.9, 40.4]],                             // the pavement behind the ambulances
  far: [[135, 32.4], [135.3, 31.2]],                                             // beyond the second one, and from there down the middle of the road
  still: [[140, 61], [139.3, 59.8], [140.3, 58.6]],                              // out in the open: nobody saw it come
  yard: [[131.6, 51.6], [131.8, 41.9]],                                          // behind the clinic's own wall
};
type Plan = 'stand' | 'stare' | 'pass' | 'sleep' | 'hunt';
interface Foe { z: Zombie; plan: Plan; way: [number, number][]; t: number; bite: number; bites: number; jam: number; path: number; heard: number; voice: number }
interface Due { at: number; type: ZType; from: string; plan: Plan; way?: [number, number][]; late: number }
const ROAD: [number, number][] = [[140.6, 31.6], [141, 37]];
const PAST: [number, number][] = [[135.7, 45.4], [139.4, 50.5], [139.6, 57], [140.3, 67.5], [138.2, 72.4]];
/** What is there when it begins, and what comes while Dizon waits at each stop: seconds, kind, from where, and what it means to do. */
const HERE: [[number, number], Plan, number][] = [[[137.4, 71.7], 'stand', -0.6], [[136.1, 69.5], 'sleep', 2], [[140.8, 64.4], 'sleep', 0.4], [[134.8, 49.3], 'sleep', 1.1]];
const WAVES: Omit<Due, 'late'>[][] = [
  [],
  [{ at: 0.8, type: 'walker', from: 'still', plan: 'stare', way: [[140, 61]] }, { at: 7.5, type: 'walker', from: 'walk', plan: 'hunt' }, { at: 9.5, type: 'walker', from: 'bus', plan: 'hunt' }],
  [],
  [{ at: 2.6, type: 'runner', from: 'far', plan: 'hunt' }, { at: 11.5, type: 'walker', from: 'yard', plan: 'hunt' }, { at: 12.5, type: 'walker', from: 'bus', plan: 'hunt' }],
  [{ at: 0.2, type: 'walker', from: 'bus', plan: 'hunt' }, { at: 0.8, type: 'walker', from: 'bus', plan: 'hunt' }, { at: 3, type: 'walker', from: 'far', plan: 'hunt' }, { at: 6, type: 'walker', from: 'bus', plan: 'hunt' }, { at: 9, type: 'runner', from: 'far', plan: 'hunt' }],
];
/** Dizon goes after so many seconds, however it looks. */
const PATIENCE = [24, 30, 30, 32, 42], CROWD = 8;
const LINES = {
  hello: 'Dizon: "I can see you up there! I\'m behind the sandbags at the end of the avenue. My leg is bad, but I can get to the clinic if you cover me."',
  again: 'Dizon: "I\'m behind the sandbags at the end of the avenue. I can get to the clinic if you cover me."',
  van: 'Dizon: "There\'s one standing by the burning van, right where I have to go. If I shoot from down here, they\'ll all come to me."',
  stare: 'Dizon: "That one isn\'t looking at me. It\'s looking up at you."',
  hush: 'Dizon: "Don\'t shoot. They\'re coming right past me, and they haven\'t seen me yet."',
  loud: 'Dizon: "They heard that! They\'re all turning round!"',
  runner: 'Dizon: "There\'s a fast one coming down the street from the checkpoint!"',
  behind: 'Dizon: "Is there somebody up there with you? I thought I saw the door move."',
  pack: 'Dizon: "I can see the way in, but there are a lot of them coming. Keep them off me!"',
  lights: 'Dizon: "The lights just came on in there. Did you see that? Somebody huge was standing in front of the tents at the back."',
  going: 'Dizon: "I can\'t stay out here, so I\'m going in. Watch my back."',
  inside: 'Dizon: "I\'m in. I\'ll lie down in the first tent and wait for you there. Thank you."',
  bitten: 'Dizon: "It\'s got hold of me! Get it off me!"',
  struck: 'Dizon: "That was me you just hit! Look where you\'re shooting!"',
  wait: 'Dizon: "I can\'t wait here any longer. I\'m going."',
} as const;
/** Two tags on a chain, on the front of the vest. They hang on the bone for things that can be taken away. */
function tagsOn(b: Bones) { const steel = mat(0xc4cbd0), chain = mat(0x8a9196); b.upper.add(b.thing); for (const [x, y, r] of [[-0.012, 0.36, 0.12], [0.03, 0.352, -0.22]]) attach(b.thing, steel, 0.04, 0.066, 0.008, x, y, 0.172, 0, 0, r, cube); for (const s of [-1, 1]) attach(b.thing, chain, 0.008, 0.19, 0.008, s * 0.035, 0.47, 0.16, 0.12, 0, s * 0.33, cube); }
const ease = (t: number) => { const u = Math.max(0, Math.min(1, t)); return u * u * (3 - 2 * u); };

export class Cover {
  on = false;
  /** Dizon is in the clinic. */
  done = false;
  /** 0 is clear, 1 is black: the way up and the way down. */
  black = 0;
  /** Private Manalo's dog tags are no longer round their neck. */
  taken = false;
  /** Lent to the city while this is on: the light stick Dizon carries. */
  readonly glow: Glow = { x: 0, y: 1.3, z: 0, color: 0x6dff8a, reach: 7, level: 3.4 };
  /** Lamps are lent to whatever is nearest to this point, and not to the hotel under the balcony. */
  readonly heart: Pt = { x: OX + 139, z: 62 };
  mag = LONG.magazine; spare = SPARE;
  /** The scope is wanted, and how far it is up. */
  scoped = false; k = 0;
  private rifle = new LongRifle(); private left = new TakingHand(); private grabT = -1;
  private stage: 'up' | 'run' | 'lost' | 'down' = 'up'; private t = 0; private kept: { zombies: Zombie[]; people: Person[]; x: number; z: number; eye: number } | null = null;
  private shotT = 9; private loadT = -1; private aimAt = -1; private wasBack = false; private used = false; private flash = 0;
  private sway = { x: 0, y: 0, still: 0, yaw: 0, pitch: 0 }; private kick = 0; private gustT = 2; private clock = 0;
  private who: Person | null = null; private body: Person | null = null; private neck: THREE.Object3D | null = null; private foes: Foe[] = []; private due: Due[] = [];
  /** Dizon: at which stop or on the way from it, seconds there, and how much more they can take. */
  private stop = 0; private going = false; private legI = 0; private stopT = 0; private hp = 100; private tries = 0; private freeze = 0; private held = 0; private shoveT = 0; private step = 0; private yaw = 0; private quiet = false; private passers = false;
  private said = new Set<string>(); private lines: [string, number][] = []; private scare = -1; private figureT = -1; private endT = -1;
  private v = new THREE.Vector3(); private q: Pt = { x: 0, z: 0 };

  constructor(private g: Game) {}
  private get parts() { return this.g.level.city.balcony; }

  // ---- up the stairs and down again ----------------------------------------------------------
  begin() {
    const g = this.g, p = g.player; if (this.on || p.dead) return;
    g.moves.stop(); g.wantFire = false; g.bag = false; g.messageT = 0; p.auto = null; p.vx = p.vz = 0; p.reloadT = 0; p.burst = 0; p.swingT = 0; p.back = 0;
    this.on = true; this.stage = 'up'; this.t = 0; this.tries = 0; this.scoped = this.used = false; this.k = 0;
    g.audio.door(p.x + 0.8, p.z);
  }
  private climb() {
    const g = this.g, p = g.player;
    this.kept = { zombies: g.zombies, people: g.people, x: p.x, z: p.z, eye: p.eye };
    g.zombies = []; p.camera.add(this.rifle.root, this.left.root); this.grabT = -1; p.hands.root.visible = false; p.perch = { y: BALCONY.y, pose: () => this.hands() };
    p.x = OX + EYE.x; p.z = EYE.z; p.eye = EYE.y; p.crouching = false; p.shake = p.recoil = 0;
    // Manalo lay down to sleep beside the rifle, or so it looks: on their back, straight, head to the street.
    const m = this.body = new Person('corporal', OX + 148.42, MANALO.z, WEST, (b) => { trooper(b, { skin: 0xa08c76, hair: 0x1a1613, helmet: false }); tagsOn(b); }); m.free = true; m.up = BALCONY.y; for (let i = 0; i < 90; i++) m.stage(1 / 30, g, m.x, m.z, m.yaw, 'down');
    // One hand on the wound, the other open beside the rifle. The eyes are shut.
    const b = m as unknown as Bones & { eyes: THREE.Object3D }; b.eyes.scale.y = 0.12; b.armL.rotation.set(-0.3, -1.0, 0.1); b.foreL.rotation.x = -1.72; b.armR.rotation.set(0.05, 0, -0.42); b.foreR.rotation.x = -0.12; b.head.rotation.set(0.05, -0.5, 0.06); b.legR.rotation.z = -0.14; b.legL.rotation.z = 0.07;
    this.neck = b.thing; b.thing.visible = !(this.taken ||= g.said.has('corporal:manalo'));
    this.reset(); p.yaw = Math.atan2(EYE.x - START[0], EYE.z - START[1]); p.pitch = -0.2; this.sway.yaw = p.yaw; this.sway.pitch = p.pitch; p.syncCamera(0);
  }
  /** Everything as it was in front of the door. */
  private leave() {
    const g = this.g, p = g.player, k = this.kept; if (!k) return;
    g.zombies = k.zombies; g.people = k.people; p.x = k.x; p.z = k.z; p.yaw = WEST; p.pitch = 0; /* out of the door, not nose to it */ p.eye = k.eye; p.perch = null; p.zoom = 1; p.shake = p.recoil = 0; p.muzzle.intensity = 0; p.hands.root.visible = true; p.camera.remove(this.rifle.root, this.left.root); p.camera.fov = FOV; p.camera.updateProjectionMatrix(); p.syncCamera(0);
    this.kept = null; this.foes.length = 0; this.who = this.body = null; this.parts.figure.visible = this.parts.stick.visible = false; g.city.flash = 0; g.audio.quieten(1, 0.5); g.wantFire = false; g.prompt = '';
  }
  private finish() { this.leave(); this.g.said.add('corporal:saved'); this.on = false; this.done = true; this.scoped = false; this.k = 0; this.lines.length = 0; }
  /** For tests, and for a step that is skipped. */
  complete() { if (this.on) { this.finish(); this.g.messageT = 0; this.black = 0; } this.g.said.add('corporal:saved'); this.done = true; }
  /** A run begun or loaded at some step. */
  resume(done: boolean) { this.done = done; this.black = 0; this.taken = false; }
  /** What is left of the dark once the player is down again. */
  fade(dt: number) { if (!this.on && this.black > 0) this.black = Math.max(0, this.black - dt / 0.7); }

  private reset() {
    const g = this.g; g.zombies.length = 0; this.foes.length = 0; this.due.length = 0; this.said.clear(); this.lines.length = 0;
    const d = this.who = dizon(); d.put(OX + START[0], START[1]); d.stage(0, g, d.x, d.z, 0, 'hide'); g.people = [d, this.body!];
    Object.assign(this, { stop: 0, going: false, legI: 0, stopT: 0, hp: 100, freeze: 0, held: 0, shoveT: 0, step: 0, yaw: Math.PI, quiet: false, passers: false, scare: -1, figureT: -1, endT: -1, mag: LONG.magazine, spare: SPARE, shotT: 9, loadT: -1, kick: 0 });
    this.parts.figure.visible = false; this.parts.door.rotation.y = -AJAR; this.parts.stick.visible = true; g.city.flash = 0; g.audio.quieten(1, 0.5);
    for (const [[x, z], plan, yaw] of HERE) { const f = this.add('walker', x, z, plan); f.z.yaw = yaw; if (plan === 'sleep') f.z.lie(); }
    this.line(this.tries ? 'again' : 'hello', this.tries ? 4 : 6.5); this.line('van', 4.5);
  }
  private add(type: ZType, x: number, z: number, plan: Plan, way: [number, number][] = []): Foe {
    const zb = this.g.spawnZombie(type, OX + x, z); zb.watched = true; zb.counted = true;
    const f: Foe = { z: zb, plan, way: [...way], t: 0, bite: 0, bites: 0, jam: 0, path: 0, heard: -1, voice: 1 + (zb.id % 5) * 0.7 }; this.foes.push(f); return f;
  }
  private line(id: keyof typeof LINES, t = 4, now = false) { if (this.said.has(id)) return; this.said.add(id); if (now) { this.lines.length = 0; this.g.say(LINES[id], t); } else this.lines.push([LINES[id], t]); }

  // ---- every frame ----------------------------------------------------------------------------
  update(dt: number) {
    const g = this.g, p = g.player, was = this.t; this.t += dt; this.clock += dt; const cue = (t: number) => was < t && this.t >= t;
    if (this.stage === 'up') {
      // The door, two flights in the dark, and then the air.
      this.black = this.t < 1.5 ? Math.min(1, this.t / 0.4) : Math.max(0, 1 - (this.t - 1.5) / 0.8);
      if (cue(0.45)) this.climb(); for (const t of [0.55, 0.8, 1.05, 1.3]) if (cue(t)) g.audio.step(false, 'stone');
      if (cue(1.4)) { g.audio.play('creak', p.x + 2.4, p.z - 1.9, { gain: 0.5, clear: true }); g.audio.gust(1); }
      if (this.t >= 2.3) { this.stage = 'run'; this.t = 0; }
      if (!this.kept) { p.syncCamera(0); return; }
    } else if (this.stage === 'lost') {
      this.black = this.t < 2.2 ? 0 : this.t < 3.2 ? Math.min(1, (this.t - 2.2) / 0.6) : Math.max(0, 1 - (this.t - 3.4) / 0.7);
      if (cue(3.1)) { this.tries++; this.reset(); } if (this.t >= 4.1) { this.stage = 'run'; this.t = 0; }
    } else if (this.stage === 'down') {
      this.black = Math.min(1, this.t / 0.6); for (const t of [0.7, 0.95, 1.2]) if (cue(t)) g.audio.step(false, 'stone');
      if (this.t >= 1.5) { this.finish(); g.audio.door(p.x + 0.8, p.z); return; }
    } else this.black = 0;
    this.gun(dt); this.world(dt); this.talk();
    if ((this.gustT -= dt) <= 0) { this.gustT = 5 + 4 * Math.abs(Math.sin(this.clock * 3.1)); g.audio.gust(0.6 + 0.5 * Math.abs(Math.sin(this.clock))); }
    this.look(dt); p.syncCamera(0);
  }
  private talk() { const g = this.g; if (g.messageT > 0 || !this.lines.length || this.stage === 'lost') return; const [text, t] = this.lines.shift()!; g.say(text, t); }

  // ---- the rifle ----------------------------------------------------------------------------------
  /** The aim key or the right button: a tap leaves the scope up, holding it lets go again. */
  aim(down: boolean) {
    if (!this.on) return;
    if (!down) { if (this.aimAt >= 0 && this.clock - this.aimAt > 0.3) this.scoped = false; this.aimAt = -1; return; }
    if (this.scoped) { this.scoped = false; this.aimAt = -1; } else { this.scoped = this.used = true; this.aimAt = this.clock; this.g.audio.own('sling', 0.18); }
  }
  /** Turned too far from the street: the barrel cannot follow. */
  private get turned() { let a = this.g.player.yaw - WEST; a -= Math.round(a / (Math.PI * 2)) * Math.PI * 2; return Math.abs(a) > 1.5; }
  get ready() { return this.on && this.stage === 'run' && this.shotT >= LONG.bolt && this.loadT < 0 && !this.turned; }
  reload(): boolean { if (!this.on || this.loadT >= 0 || this.mag >= LONG.magazine || this.spare <= 0 || this.shotT < LONG.bolt - 0.2) return false; this.loadT = 0; this.g.audio.magazine(LONG.reload, true); return true; }
  fire(): boolean {
    const g = this.g, p = g.player; if (!this.ready) return false;
    if (this.mag <= 0) { g.audio.dryFire(); this.reload(); return false; }
    this.mag--; this.shotT = 0; this.kick = 1; this.flash = 0.05; g.shots++; g.audio.longShot(); g.audio.longBolt();
    const d = p.forward(this.v).clone(), hit = g.trace(d, g.level.colliders, g.level.doors, g.zombies, 95), who = this.who!, tall = this.going || this.held > 0 ? 1.7 : 1.15;
    const t = rayBox(p.x, p.eyeY, p.z, d.x, d.y, d.z, { minX: who.x - 0.24, maxX: who.x + 0.24, minY: 0, maxY: tall, minZ: who.z - 0.24, maxZ: who.z + 0.24 });
    const down = t < hit.t && this.hp > 0 ? null : hit.z;
    if (t < hit.t && this.hp > 0) { g.vfx.blood(who.x, Math.min(tall - 0.2, p.eyeY + d.y * t), who.z, d.x, d.z, 1.1); g.audio.play('flesh', who.x, who.z, { gain: 1, max: 70, clear: true }); this.hurt(35, 'struck'); }
    else if (hit.z) { const z = hit.z; g.hits++; if (hit.head) g.headshots++; g.vfx.blood(hit.x, hit.y, hit.z3, d.x, d.z, hit.head ? 1.7 : 1.3); g.kills++; g.progress.credits++; g.hurtZombie(z, 1000, hit.head, 'm16'); }
    // Everybody in the street has heard it. Those who had not found Dizon yet begin to look, and whoever lies where it struck gets up.
    for (const f of this.foes) {
      if (f.z === down || f.z.state === 'dead' || f.plan === 'hunt') continue; const near = Math.hypot(f.z.x - hit.x, f.z.z - hit.z3);
      if (f.plan === 'sleep') { if (near < 2.2) f.heard = 0.5; } else if (f.plan === 'pass') { if (Math.hypot(f.z.x - who.x, f.z.z - who.z) < (this.quiet ? 11 : 6)) { f.heard = 0.35 + (f.z.id % 3) * 0.25; this.line('loud', 3, true); } } else f.heard = 0.9;
    }
    return true;
  }
  private gun(dt: number) {
    const g = this.g, p = g.player, was = this.shotT; this.shotT += dt; this.flash = Math.max(0, this.flash - dt); this.kick = Math.max(0, this.kick - dt * 5);
    if (this.loadT >= 0 && (this.loadT += dt) >= LONG.reload) { const n = Math.min(LONG.magazine - this.mag, this.spare); this.mag += n; this.spare -= n; this.loadT = -1; }
    if (this.mag === 0 && was < LONG.bolt && this.shotT >= LONG.bolt) this.reload();
    const back = p.wantBack || !!p.keys.KeyX; if (back !== this.wasBack) { this.wasBack = back; this.aim(back); }
    if (g.wantFire) { g.wantFire = false; this.fire(); }
    if (this.grabT >= 0 && (this.grabT += dt) > TAKE * TakingHand.has && this.neck) this.neck.visible = false; if (this.grabT > TAKE) this.grabT = -1;
    const want = this.scoped && this.loadT < 0 && !this.turned && this.stage !== 'down' ? 1 : 0; this.k = Math.max(0, Math.min(1, this.k + (want ? dt : -dt) / 0.2));
    p.muzzle.intensity = this.flash > 0 ? 45 : 0; p.muzzleT = this.k < 0.7 ? this.flash : 0; p.flashlight.intensity = 0;
    g.prompt = this.near()?.prompt ?? (!this.used && this.grabT < 0 && this.stage === 'run' && this.t > 1 ? document.body.classList.contains('touch') ? 'Tap Scope to look through the rifle' : `Right mouse button or ${binding('KeyX')}   Look through the scope` : '');
  }
  /** Breathing moves the cross a little, and less and less for whoever keeps still. It really turns the player, so what is under the cross is what is hit. */
  private look(dt: number) {
    const p = this.g.player, s = this.sway, k = p.keys; if (k.ArrowLeft) p.yaw += 1.9 * p.zoom * dt; if (k.ArrowRight) p.yaw -= 1.9 * p.zoom * dt; if (k.ArrowUp) p.pitch += 1.4 * p.zoom * dt; if (k.ArrowDown) p.pitch -= 1.4 * p.zoom * dt;
    const zoom = this.k > 0.5, moved = Math.abs(p.yaw - s.yaw) + Math.abs(p.pitch - s.pitch); s.still = moved > 0.0004 ? Math.max(0, s.still - dt * 3) : s.still + dt;
    const calm = 1 - 0.88 * ease(s.still / 2), a = p.tiltEnabled ? (zoom ? 0.0042 : 0) * calm : 0, t = this.clock, rise = 0.02 * this.kick ** 2;
    const x = a * (Math.sin(t * 0.83) + 0.35 * Math.sin(t * 2.1 + 1)), y = a * 0.8 * Math.sin(t * 1.27 + 0.6) + rise;
    p.yaw += x - s.x; p.pitch = Math.max(-1.25, Math.min(0.6, p.pitch + y - s.y)); s.x = x; s.y = y; s.yaw = p.yaw; s.pitch = p.pitch;
    const e = ease(this.k), fov = FOV + (SCOPE - FOV) * e; p.zoom = 1 + (0.26 - 1) * e; if (Math.abs(p.camera.fov - fov) > 1e-3) { p.camera.fov = fov; p.camera.updateProjectionMatrix(); }
  }
  /** What is in the player's hands up here. Through the scope there is nothing to see but the street. */
  private hands() {
    const p = this.g.player; if (this.grabT >= 0) { this.v.set(MANALO.x, MANALO.y + 0.1, MANALO.z); p.camera.worldToLocal(this.v); }
    this.left.pose(this.grabT / TAKE, this.v); this.rifle.root.visible = this.k < 0.75; this.rifle.pose(this.shotT, this.loadT < 0 ? -1 : this.loadT / LONG.reload, this.kick, this.turned ? 1 : ease(this.k * 1.2) * 0.12, p.barrelTip);
  }

  // ---- the street -----------------------------------------------------------------------------------
  private far(z: Pt) { const w = this.who!; return Math.hypot(z.x - w.x, z.z - w.z); }
  /** Can this be seen from the rifle, with nothing in front of it? Whichever way the player is looking. */
  private open(x: number, y: number, z: number) {
    const p = this.g.player, dx = x - p.x, dy = y - p.eyeY, dz = z - p.z, l = Math.hypot(dx, dy, dz); for (const b of this.g.level.colliders) if (rayBox(p.x, p.eyeY, p.z, dx / l, dy / l, dz / l, b) < l - 0.3) return false; return true;
  }
  /** The same, and in the picture just now. */
  private seen(x: number, z: number) {
    const p = this.g.player, dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz), half = Math.atan(Math.tan(p.camera.fov * Math.PI / 360) * p.camera.aspect) + 0.08;
    return (-Math.sin(p.yaw) * dx - Math.cos(p.yaw) * dz) / d > Math.cos(half) && (this.open(x, 1.6, z) || this.open(x, 0.4, z));
  }
  private world(dt: number) {
    this.appear(dt); for (const f of this.foes) this.foe(f, dt); this.apart();
    for (let i = this.foes.length; i--;) if (this.foes[i].z.removed) { const z = this.foes[i].z; this.g.scene.remove(z.group); this.g.zombies.splice(this.g.zombies.indexOf(z), 1); this.foes.splice(i, 1); }
    this.dizon(dt); this.scares(dt);
  }
  private get alive() { return this.foes.filter((f) => f.z.state !== 'dead').length; }
  private appear(dt: number) {
    if (this.stage !== 'run') return;
    for (const d of this.due) d.at -= dt;
    for (let i = 0; i < this.due.length; i++) {
      const d = this.due[i]; if (d.at > 0 || this.alive >= CROWD) continue; d.late += dt;
      // Nobody appears in the picture. After a while they come from somewhere else that is hidden.
      for (const from of d.late > 2.5 ? [d.from, 'bus', 'yard', 'far'] : [d.from]) {
        const at = FROM[from].find(([x, z]) => !this.seen(OX + x, z) && this.foes.every((f) => Math.hypot(f.z.x - OX - x, f.z.z - z) > 0.75)); if (!at) continue;
        const f = this.add(d.type, at[0], at[1], d.plan, from === 'still' ? [] : d.way ?? (from === 'far' ? ROAD : [])); if (d.plan === 'stare') f.z.yaw = Math.atan2(this.g.player.x - f.z.x, this.g.player.z - f.z.z); this.due.splice(i--, 1); if (d.type === 'runner') { this.g.audio.play('runner.alert', f.z.x, f.z.z, { gain: 2, max: 90, clear: true }); this.line('runner', 3.2, true); } break;
      }
    }
  }
  private foe(f: Foe, dt: number) {
    const g = this.g, z = f.z, w = this.who!; f.t += dt; f.jam -= dt;
    // Shot while it stared: the street can be heard again.
    if (z.state === 'dead') { if (f.plan === 'stare') { f.plan = 'stand'; g.audio.quieten(1, 0.6); } z.update(dt, g); return; }
    if (f.heard > 0 && (f.heard -= dt) <= 0) this.wake(f);
    if (z.state === 'lie') { if (f.plan === 'sleep' && this.going && this.far(z) < 2.9) this.wake(f); else z.update(dt, g); return; }
    if (z.state === 'rise' || z.state === 'stagger') { z.update(dt, g); return; }
    if ((f.voice -= dt) <= 0) { f.voice = 3.5 + (z.id % 4) * 0.8; if (f.plan !== 'stare') g.audio.play(`${z.type}.${f.plan === 'hunt' ? 'chase' : 'idle'}`, z.x, z.z, { gain: 1.5, max: 80, clear: true, spare: 6 }); }
    const go = (x: number, zz: number, speed: number) => {
      const dx = x - z.x, dz = zz - z.z, d = Math.hypot(dx, dz); if (d < 0.3) return true;
      // Straight at it when there is nothing between, and along the ground plan otherwise.
      if (d < 1.8 && f.jam <= 0) { const ox = z.x, oz = z.z; z.move(dx / d * speed * dt, dz / d * speed * dt, g); z.yaw += Math.atan2(Math.sin(Math.atan2(dx, dz) - z.yaw), Math.cos(Math.atan2(dx, dz) - z.yaw)) * Math.min(1, dt * 7); z.stepAhead(dt, z.type === 'walker' ? speed * 3.4 : 2.5 + speed * 2.2, g); if (Math.hypot(z.x - ox, z.z - oz) > speed * dt * 0.1) return false; f.jam = 1.5; f.path = 0; return true; }
      if ((f.path -= dt) <= 0) { f.path = 0.8 + (z.id % 5) * 0.07; z.setPath(x, zz, g); } return z.follow(dt, speed, g);
    };
    let mood: 'walk' | 'idle' | 'bite' = 'walk'; const pace = z.speed * (z.type === 'runner' ? 0.95 : 0.86);
    // Those who only come past stand still and listen as long as Dizon is out on the street in front of them.
    if (f.plan === 'pass' && this.going && this.stop === 1 && this.far(z) < 9 && z.z < w.z) mood = 'idle';
    else if (f.plan === 'pass') { const [x, zz] = f.way[0]; if (go(OX + x, zz, pace) || Math.hypot(z.x - OX - x, z.z - zz) < 0.7) { f.way.shift(); f.path = 0; if (!f.way.length) { f.plan = 'stand'; f.t = -99; } } }
    else if (f.plan === 'stare') {
      if (f.way.length) { const [x, zz] = f.way[0]; if (go(OX + x, zz, pace * 0.8) && Math.hypot(z.x - OX - x, z.z - zz) < 1.2) { f.way.shift(); f.t = 0; } }
      else {
        // It turns round, looks up, and that is all it does.
        mood = 'idle'; const p = g.player, a = Math.atan2(p.x - z.x, p.z - z.z); z.yaw += Math.atan2(Math.sin(a - z.yaw), Math.cos(a - z.yaw)) * Math.min(1, dt * 1.6); if (f.t > 0.6) { this.line('stare', 4, true); g.audio.quieten(0.25, 1.5); } if (f.t > 15) this.wake(f);
      }
    } else if (f.plan === 'hunt' && f.way.length && this.far(z) > 4) {
      const [x, zz] = f.way[0]; if (go(OX + x, zz, pace) || Math.hypot(z.x - OX - x, z.z - zz) < 1.2) { f.way.shift(); f.path = 0; }
    } else if (f.plan === 'hunt') { if (this.far(z) < 0.95 && this.hp > 0 && this.endT < 0) { mood = 'bite'; z.yaw += Math.atan2(Math.sin(Math.atan2(w.x - z.x, w.z - z.z) - z.yaw), Math.cos(Math.atan2(w.x - z.x, w.z - z.z) - z.yaw)) * Math.min(1, dt * 8); if ((f.bite += dt) > 1.45) { f.bite = 0; f.bites++; g.audio.play('walker.attack', z.x, z.z, { gain: 1.6, max: 80, clear: true }); this.hurt((this.tries > 1 ? 18 : 24) * g.progress.damage, 'bitten');
        // After every second bite Dizon gets both hands on it and pushes it off. That is all they can do.
        if (this.hp > 0 && f.bites % 2 === 0) { const d = Math.max(0.1, this.far(z)); this.shoveT = 0.5; z.knock((z.x - w.x) / d * 1.1, (z.z - w.z) / d * 1.1, 0.9); g.audio.play('thud', w.x, w.z, { gain: 1, max: 60, clear: true }); } } } else if (this.hp > 0 && this.endT < 0) go(w.x, w.z, pace); else mood = 'idle'; }
    else { mood = 'idle'; if (f.t > 0 && this.going && this.far(z) < 4.2) this.wake(f); }
    z.stage(dt, g, z.x, z.z, z.yaw, mood);
    if (f.plan === 'stare' && !f.way.length) { const k = ease((f.t - 0.4) / 1.4); z.head.rotation.x -= 0.62 * k; z.upper.rotation.x -= 0.12 * k; }
  }
  private wake(f: Foe) { const z = f.z, w = this.who!; if (f.plan === 'stare') this.g.audio.quieten(1, 0.4); f.plan = 'hunt'; f.way.length = 0; f.heard = -1; f.path = 0; if (z.state === 'lie') { this.g.audio.play('gasp', z.x, z.z, { gain: 1.8, max: 80, clear: true }); z.investigate(w.x, w.z); } else this.g.audio.play(`${z.type}.alert`, z.x, z.z, { gain: 1.7, max: 80, clear: true }); }
  /** They do not walk through each other. */
  private apart() { const l = this.foes; for (let i = 0; i < l.length; i++) for (let j = 0; j < i; j++) { const a = l[i].z, b = l[j].z; if (a.state === 'dead' || b.state === 'dead' || a.still || b.still) continue; const dx = a.x - b.x, dz = a.z - b.z, d = Math.hypot(dx, dz) || 0.01, gap = 0.68 - d; if (gap > 0) { a.move(dx / d * gap * 0.25, dz / d * gap * 0.25, this.g); b.move(-dx / d * gap * 0.25, -dz / d * gap * 0.25, this.g); } } }

  // ---- Dizon ------------------------------------------------------------------------------------------
  private hurt(n: number, why: 'bitten' | 'struck') {
    if (this.hp <= 0 || this.stage !== 'run' || this.endT >= 0) return; const g = this.g, w = this.who!; this.hp -= n; this.held = why === 'bitten' ? 0.9 : 0.4; g.vfx.blood(w.x, 1.2, w.z, 0, 0, 0.8); g.audio.play('person.choke', w.x, w.z, { gain: 1.4, max: 80, clear: true });
    if (this.hp > 0) { this.line(why, 2.8, true); return; }
    this.hp = 0; this.stage = 'lost'; this.t = 0; this.lines.length = 0; g.audio.quieten(0.3, 0.6); g.say('Dizon didn\'t make it.', 2.4);
  }
  private dizon(dt: number) {
    const g = this.g, w = this.who!; this.held = Math.max(0, this.held - dt); let x = w.x, z = w.z, mood: Mood = 'hide', moving = false;
    if (this.stage === 'lost') mood = 'down';
    else if (this.shoveT > 0) { this.shoveT -= dt; mood = 'push'; const f = this.foes.find((f) => f.z.state === 'stagger'); if (f) this.yaw = Math.atan2(f.z.x - x, f.z.z - z); }
    else if (this.held > 0) mood = 'held';
    else if (this.stage === 'run' && this.endT < 0) {
      // Inside the gate it is over as soon as nothing comes after them any more.
      if (this.stop >= LEGS.length) { if ((this.stopT += dt) > 12 || this.foes.every((f) => f.z.state === 'dead' || f.plan === 'sleep' || this.far(f.z) > 7)) { this.endT = 0; this.line('inside', 4.5, true); } }
      else if (!this.going) { this.stopT += dt; if (this.mayGo(dt)) this.setOff(); }
      else if (this.stopping(dt)) mood = 'hide';
      else {
        const [tx, tz] = LEGS[this.stop][this.legI], dx = OX + tx - x, dz = tz - z, d = Math.hypot(dx, dz), chased = this.foes.some((f) => f.plan === 'hunt' && f.z.state !== 'dead' && f.z.state !== 'lie' && this.far(f.z) < 6);
        // One good leg: a long step and a short one.
        this.step += dt * (chased ? 6.4 : 5.2); const v = (chased ? 1.75 : 1.4) * (0.62 + 0.38 * Math.sin(this.step)), go = Math.min(d, v * dt); moving = true; mood = chased ? 'run' : '';
        if (d > 1e-4) { x += dx / d * go; z += dz / d * go; const a = Math.atan2(dx, dz); this.yaw += Math.atan2(Math.sin(a - this.yaw), Math.cos(a - this.yaw)) * Math.min(1, dt * 5); }
        if (d - go < 0.02 && ++this.legI >= LEGS[this.stop].length) this.arrive();
      }
    } else if (this.endT >= 0) {
      // Straight on towards the tents, as long as they can still be seen through the gate.
      this.step += dt * 5.2; const dx = OX + 120.5 - x, dz = 46.4 - z, d = Math.hypot(dx, dz), go = Math.min(d, 1.25 * (0.62 + 0.38 * Math.sin(this.step)) * dt); mood = '';
      if (d > 0.05) { moving = true; x += dx / d * go; z += dz / d * go; const a = Math.atan2(dx, dz); this.yaw += Math.atan2(Math.sin(a - this.yaw), Math.cos(a - this.yaw)) * Math.min(1, dt * 5); }
    }
    if (!moving && mood === 'hide') { const [tx, tz] = this.stop < LEGS.length ? LEGS[this.stop][this.legI] ?? LEGS[this.stop][0] : [OX, z], a = Math.atan2(OX + tx - x, tz - z); this.yaw += Math.atan2(Math.sin(a - this.yaw), Math.cos(a - this.yaw)) * Math.min(1, dt * 2.5); }
    // A hand on the bad leg, whatever else they do.
    const grip = mood !== 'down' && mood !== 'held' && mood !== 'push', c = Math.cos(this.yaw), s = Math.sin(this.yaw); w.wantR.w += ((grip ? 0.85 : 0) - w.wantR.w) * Math.min(1, dt * 6); w.wantR.at.set(x - 0.13 * c + 0.13 * s, mood === 'hide' ? 0.58 : 0.74, z + 0.13 * s + 0.13 * c);
    w.stage(dt, g, x, z, this.yaw, mood); w.root.rotation.z = moving ? 0.05 + 0.07 * Math.sin(this.step) : 0;
    const b = w as unknown as Bones, m = this.parts.stick; w.settle(g.player); b.upper.localToWorld(this.v.set(0.17, 0.56, 0.1)); m.position.set(this.v.x - OX, this.v.y, this.v.z); m.rotation.set(0.2, this.yaw, 0.25); Object.assign(this.glow, { x: this.v.x - OX + 0.3 * s, y: this.v.y + 0.35, z: this.v.z + 0.3 * c });
    this.heart.z = this.figureT >= 0 && this.figureT < 3 ? 50 : z > 60 ? 62 : 54; this.heart.x = OX + (this.figureT >= 0 && this.figureT < 3 ? 126 : 139);
  }
  /** Is there anybody left who would have them? */
  private mayGo(dt: number): boolean {
    const i = this.stop, T = this.stopT; void dt; if (i >= LEGS.length || this.lines.length && i === 0 && T < 7) return false;
    if (this.quiet) { if (this.foes.some((f) => f.plan === 'pass' && f.z.state !== 'dead' && (this.far(f.z) < 6 || f.z.z < this.who!.z))) return T > PATIENCE[i]; this.quiet = false; }
    if (i === 4 && this.figureT < 0) { if (!this.clear(9) && T < PATIENCE[4]) return false; this.figureT = 0; return false; }
    if (i === 4) return this.figureT > 6.6;
    if (this.scare >= 0 && this.scare < 3) return false;
    if (T > PATIENCE[i]) { this.line('wait', 3, true); return true; }
    return T > [3, 5, 3, 13, 0][i] && this.clear(i === 0 ? 9 : 13);
  }
  private clear(r: number) { return !this.due.length && this.foes.every((f) => f.z.state === 'dead' || f.plan === 'sleep' || (f.plan === 'pass' || (f.plan === 'stand' && f.t < 0)) && this.far(f.z) > 6 || this.far(f.z) > r && f.plan !== 'hunt' && f.plan !== 'stare'); }
  private setOff() {
    this.going = true; this.legI = 0; this.freeze = 0;
    // While they limp along the cars, three more come down the pavement from the north. They have not heard anything yet.
    if (this.stop === 1 && !this.passers) { this.passers = true; for (let i = 0; i < 3; i++) this.due.push({ at: 1.5 + i * 0.9, type: 'walker', from: 'walk', plan: 'pass', way: PAST, late: 0 }); }
  }
  /** Something stands right beside the way. They wait a moment for it to be dealt with. */
  private stopping(dt: number) { if (this.freeze > 6) return false; const f = this.foes.find((f) => f.z.state !== 'dead' && f.plan === 'stand' && f.t > 0 && this.far(f.z) < 5.5); if (f) this.freeze += dt; return !!f; }
  private arrive() {
    const g = this.g; this.stop++; this.going = false; this.stopT = 0; this.legI = 0; void g;
    if (this.stop >= LEGS.length) return;
    this.due.push(...WAVES[this.stop].map((d) => ({ ...d, late: 0 })));
    if (this.stop === 2 && !this.said.has('loud') && this.foes.some((f) => f.plan === 'pass' && f.z.state !== 'dead')) { this.quiet = true; this.line('hush', 4.5, true); }
    if (this.stop === 4) { this.line('pack', 3.6, true); for (const f of this.foes) if (f.plan === 'stand' || f.plan === 'pass') f.heard = 2 + (f.z.id % 3); }
  }

  // ---- what is not in the street ------------------------------------------------------------------------
  private scares(dt: number) {
    const g = this.g, p = g.player, { door, figure } = this.parts; if (this.stage === 'lost') return;
    if (this.stop === 3 && !this.going && this.scare < 0 && this.stopT > 6.5) this.scare = 0;
    if (this.scare >= 0) {
      // Somebody crosses the balcony behind the player. Whoever looks round finds the door further open than it was.
      const was = this.scare, at = (t: number) => was <= t && this.scare > t; this.scare += dt; const say = (name: string, x: number, z: number, gain: number, rate = 1) => g.audio.play(name, OX + x, z, { gain, rate, clear: true, spare: 0 });
      if (at(0)) { g.audio.quieten(0.15, 0.4); say('creak', 148.8, 46, 0.9, 0.8); } if (at(0.9)) say('step.soleB', 148.4, 46.6, 1); if (at(1.5)) say('step.soleA', 148, 47.6, 1.1); if (at(1.62)) say('casing', 147.6, 47.4, 0.5); if (at(2.3)) say('rec.breath', 147.4, 48, 0.8, 0.85); if (at(3.4)) this.line('behind', 4.4); if (at(4.5)) g.audio.quieten(1, 1);
      door.rotation.y = -AJAR - (WIDER - AJAR) * ease(this.scare / 1.3);
    }
    if (this.figureT >= 0) {
      const f = this.figureT += dt, on = f > 1 && f < 3.1; g.city.flash = !on ? 0 : f < 1.2 ? 1 : f < 1.3 ? 0 : f < 2.75 ? 2.3 + 0.4 * Math.sin(f * 60) : f < 2.88 ? 0 : 0.8; figure.visible = f > 1 && f < 2.8;
      if (f - dt < 1 && f >= 1) { g.audio.play('hum', OX + 122, 50, { gain: 1.5, max: 80, clear: true }); g.audio.play('zap', OX + 117, 51, { gain: 1.6, max: 80, clear: true }); g.audio.play('rec.sting', p.x, p.z, { gain: 0.35, clear: true }); }
      if (f - dt < 1.9 && f >= 1.9) g.audio.play('step.brute', OX + 123, 52, { gain: 2.4, max: 80, clear: true, rate: 0.7 }); if (f > 3.2) { this.line('lights', 4.2); this.line('going', 3); }
    } else g.city.flash = 0;
    if (this.endT >= 0 && (this.endT += dt) > 5 && this.stage === 'run') { this.stage = 'down'; this.t = 0; }
  }

  // ---- for the game, the hud and the tests -----------------------------------------------------------------
  private use: Use = { x: 0, z: 0, prompt: '', run: () => {} };
  /** The staff stairs, from below. Up on the balcony: Private Manalo, if somebody has something to do there. */
  near(): Use | null {
    const p = this.g.player, u = this.use;
    if (!this.on) { const x = OX + CITY_AT.stairs[0], z = CITY_AT.stairs[1]; if (this.done || STEPS[this.g.step].id !== 'cover' || Math.hypot(x - p.x, z - p.z) > 1.7) return null; u.x = x + 0.5; u.z = z; u.prompt = 'E   Go up to the balcony'; u.run = () => this.begin(); return u; }
    if (this.taken || this.g.said.has('corporal:manalo') || this.stage !== 'run' || this.k > 0.3) return null; const dx = MANALO.x - p.x, dz = MANALO.z - p.z, d = Math.hypot(dx, dz); if ((-Math.sin(p.yaw) * dx - Math.cos(p.yaw) * dz) / d < 0.8) return null;
    u.x = MANALO.x; u.z = MANALO.z; u.prompt = 'E   Take the dog tags'; u.run = () => this.take(); return u;
  }
  /** What becomes of the tags is the business of the squad's own story. */
  private take() { this.taken = true; this.grabT = 0; this.g.audio.own('sling', 0.25); this.g.squad.take('manalo'); }
  /** What the corner of the screen says about the rifle. */
  get ammo(): [string, string] { return [`${this.mag} / ${this.spare}`, this.loadT >= 0 ? 'Reloading...' : this.shotT < LONG.bolt ? 'Working the bolt' : 'Long rifle']; }
  /** Good glass gathers light: about half as bright again in the dark parts, once the eye is at the scope. */
  get gain() { return this.on && this.kept ? 1 + 1.75 * ease((this.k - 0.55) / 0.3) : 1; }
  get jolt() { return this.kick; }
  get task() { return 'Lie still and <b>cover Dizon</b> until they are in the clinic.'; }
  get state() {
    if (!this.on) return null; const w = this.who;
    return { stage: this.stage, t: this.t, black: this.black, scoped: this.scoped, fov: this.g.player.camera.fov, mag: this.mag, spare: this.spare, ready: this.ready, loading: this.loadT >= 0, turned: this.turned, quiet: this.quiet, scare: this.scare, figure: this.parts.figure.visible, tries: this.tries, prompt: this.near()?.prompt ?? '',
      dizon: w && { x: w.x, z: w.z, hp: this.hp, stop: this.stop, going: this.going, mood: w.mood }, foes: this.foes.map((f) => ({ id: f.z.id, type: f.z.type, plan: f.plan, state: f.z.state, x: f.z.x, z: f.z.z, y: f.z.low ? 0.25 : 1.15, far: w ? this.far(f.z) : 0, open: this.open(f.z.x, f.z.low ? 0.4 : 1.15, f.z.z) })) };
  }
}
