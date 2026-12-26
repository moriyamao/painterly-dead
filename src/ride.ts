import * as THREE from 'three';
import type { Game } from './game';
import type { Use } from './acts';
import { Person, type PersonId } from './people';
import { OFFSET, RIDE, floorAt } from './floors';
import { benTold } from './fates';
import { BellPull, ease, type Hold } from './monsters/bellpull';
import { BLAZE, CABIN, SEATS, VENT, lampBy, slide, streetAt } from './ride-bus';

/**
 * The way from the depot to the harbour. Everybody sits in Nena's bus, and something that held on to it as it
 * left is on the roof. It reaches in through a window, or comes down through the vent, and each time there is a
 * moment to hit it. Beaten back six times, it lets go. The numbers are those of docs/design/bus-ride.json.
 * The story stays at the step before, so whoever dies here is back at the depot, about to get on.
 */
export type Reach = 'hook' | 'rake' | 'drop';
interface Rule { warn: number; open: [number, number]; strike: [number, number]; band: [number, number]; damage: number; r: number }
/** Seconds from the first warning: when it lands, and from when to when it can be hit. `band` is the stretch of the aisle it gets, and `r` how big the hand is to aim at. */
export const REACH: Record<Reach, Rule> = {
  hook: { warn: 2.3, open: [1, 3.2], strike: [2.3, 2.6], band: [3.2, 5.8], damage: 22, r: 0.31 },
  rake: { warn: 2.7, open: [1.3, 3.6], strike: [2.7, 3], band: [0, 4.5], damage: 28, r: 0.33 },
  drop: { warn: 1.9, open: [0.8, 3.4], strike: [1.9, 2.2], band: [3, 6], damage: 34, r: 0.34 },
};
/** What comes after how many good hits. */
const ORDER: readonly Reach[] = ['hook', 'hook', 'rake', 'rake', 'drop', 'drop'];
/** How much each of those takes before it lets go, and what a hit with each thing is worth. What it has taken stays taken when it comes again. */
const TOUGH = [1, 1, 2, 2, 3, 3], WORTH: Record<string, number> = { pistol: 1, m16: 1, knife: 1, pipe: 2, axe: 3, shotgun: 3, boot: 2 };
/** Between two of them it is somewhere overhead for this long. */
const AWAY = 2.6, FIRST = 14.6, FEINT = 1.5, MIDDLE = 4.5;
/** Nobody starts the ride worse off than somebody who has just come back to a checkpoint. */
const REST = 50;
type V3 = [number, number, number];
const X = OFFSET[RIDE].x, Z = OFFSET[RIDE].z, D = CABIN.d;

interface Attack { kind: Reach; /** -1 is the driver's side, 1 the door side. */ side: -1 | 1; x0: number; x1: number; t: number; hurt: boolean; beaten: number }

export class Ride {
  on = false;
  readonly thing = new BellPull();
  /** Seconds since the door shut, how often it has been beaten back, and how often it has got somebody. */
  t = 0; breaks = 0; got = 0;
  private stage: 'way' | 'fight' | 'over' = 'way'; private stageT = 0;
  private attack: Attack | null = null; private away = 0; private feint = 0; private feinted = false; private misses = 0; private taken = 0; private hitAt = -1;
  private x = 0; private side: -1 | 1 = -1; private stepT = 0; private stepN = 0; private groanT = 4;
  private gone = 0; private speed = 8; private dents: { i: number; t: number; k: number }[] = []; private dentN = 0;
  private bellT = -1; private loopT = -1; private railDrop = { rear: 0, front: 0 }; private railLost: 'rear' | 'front' | '' = ''; private lidUp = 0; private lidLoose = 0;
  private aim = new THREE.Vector3(); private elbow = new THREE.Vector3(); private live = false; private hold: Hold = OFF; private spot = 'side-1'; private flameT = 0;

  constructor(private g: Game) {}

  private get parts() { return this.g.level.ride; }
  /** What the line at the top says. */
  get task() { return this.stage === 'way' && this.stageT < 10.4 ? 'Hold on until the harbour.' : this.stage === 'over' ? 'It\'s gone. Hold on until the harbour.' : '<b>Keep it out of the bus.</b>'; }
  private person(id: PersonId) { return this.g.people.find((k) => k.id === id); }
  /** Something heard at a place in the bus. */
  private play(name: string, x: number, z: number, gain = 1, rate = 1, at = 0) { this.g.audio.play(name, X + x, Z + z, { gain, rate, at, max: 40, clear: true, spare: 0 }); }

  // ---- getting on and getting off -----------------------------------------------------
  start() {
    const g = this.g, p = g.player; if (this.on || g.waveMode || p.dead) return;
    this.reset(); this.on = true;
    g.moves.stop(); g.moves.fires.length = 0; g.bag = false; g.messageT = 0; g.wantFire = false;
    g.clearZombies();
    const seats: PersonId[] = ['groundskeeper', 'nurse', 'student', 'driver', 'cleaner']; if (benTold(g)) seats.push('conductor');
    g.people = seats.map((id) => { const [x, z, yaw] = SEATS[id as keyof typeof SEATS], k = new Person(id, X + x, Z + z, yaw); k.seat = id === 'driver' ? 'wheel' : 'seat'; return k; });
    this.person('groundskeeper')!.bitten = true;
    p.health = Math.max(p.health, REST); p.crouching = false;
    g.teleportPlayer(X + 7.4, 0, Z + D / 2); p.yaw = Math.PI / 2; p.pitch = 0; p.syncCamera(0);
    g.audio.slam(X + 8.3, Z + D); g.audio.motor(true);
    g.say('Nena: "Ines, can you keep his arm up until we get there?"', 4);
  }
  /** Off again: at the harbour, or because a test went straight on. */
  stop() {
    if (!this.on) return;
    this.on = false; this.thing.visible = false; this.live = false;
    this.g.audio.setBoss(false); this.g.audio.quieten(1, 1); this.g.audio.motor(false); this.g.messageT = 0;
  }
  private reset() {
    const q = this.parts;
    Object.assign(this, { t: 0, breaks: 0, got: 0, stage: 'way', stageT: 0, attack: null, away: 0, feint: 0, feinted: false, misses: 0, taken: 0, hitAt: -1, x: 0.55, side: -1, stepT: 0, stepN: 0, groanT: 4, gone: 0, speed: 8, dents: [], bellT: -1, loopT: -1, railDrop: { rear: 0, front: 0 }, railLost: '', lidUp: 0, lidLoose: 0, live: false, hold: OFF, spot: 'side-1' });
    this.thing.reset(); this.thing.move(0, OFF, 0);
    for (const k of q.panes) { k.broken = k.crack.visible = k.teeth.visible = false; } for (const k of q.cuffs) k.visible = false; for (const k of q.dents) k.visible = false; for (const k of q.trims) k.visible = false;
    q.scratch.visible = q.loop.visible = false; q.lid.rotation.set(0, 0, 0); q.handle.rotation.y = 0;
    for (const k of [q.rails.rear, q.rails.front]) k.rotation.set(0, 0, 0);
  }

  // ---- being hit -----------------------------------------------------------------------
  /** How far along this line of fire the part that can be hit is. */
  ray(d: THREE.Vector3): number {
    if (!this.live) return Infinity;
    const p = this.g.player, r = REACH[this.attack!.kind].r, ox = p.x - X, oz = p.z - Z;
    let t = ball(ox, p.eyeY, oz, d, this.aim, r);
    // The forearm counts too, as far as the elbow: that is what is sticking into the bus.
    if (this.attack!.kind !== 'drop') for (const k of [0.35, 0.7]) t = Math.min(t, ball(ox, p.eyeY, oz, d, MID.lerpVectors(this.aim, this.elbow, k), 0.17));
    return t;
  }
  /** A blow with something held in the hand, or a boot. True if it found it. */
  swing(reach: number, cos: number, boot = false): boolean {
    if (!this.live) return false;
    const p = this.g.player, dx = X + this.aim.x - p.x, dz = Z + this.aim.z - p.z, d = Math.hypot(dx, dz);
    if (d > reach + REACH[this.attack!.kind].r || (d > 0.6 && (-Math.sin(p.yaw) * dx - Math.cos(p.yaw) * dz) / d < cos)) return false;
    this.hit(X + this.aim.x, this.aim.y, Z + this.aim.z, dx / (d || 1), dz / (d || 1), boot ? WORTH.boot : undefined);
    return true;
  }
  /** It has been hit. The first two times one is enough to make it let go; later it holds on harder. */
  hit(x: number, y: number, z: number, dx: number, dz: number, worth = WORTH[this.g.player.weapon] ?? 1) {
    const g = this.g, a = this.attack; g.vfx.blood(x, y, z, dx, dz, 1.3); g.hitT = 0.18; g.hitHead = a?.kind === 'drop';
    if (!a || !this.live || this.hitAt === this.t) return;   // all the shot of one shell is one hit
    this.hitAt = this.t; this.taken += worth;
    if (this.taken < TOUGH[this.breaks]) {
      // Not enough yet, but it shows: it jerks, its sleeve gets redder, and more of it ends up on the floor.
      this.thing.pain = 1; this.thing.stain(Math.min(1, (this.breaks + 0.5) * 0.22)); g.vfx.blood(x, y, z, -dx, -dz, 0.9); g.player.shake = Math.max(g.player.shake, 0.2);
      this.play('head', x - X, z - Z, 0.8, 1.1); this.play('listener.hurt', x - X, z - Z, 1.1, 0.95, 0.02); return; }
    this.taken = 0; this.live = false; a.beaten = a.t; this.breaks++; g.messageT = 0; this.thing.pain = 1; this.thing.stain(Math.min(1, this.breaks * 0.22));
    this.play('head', x - X, z - Z, 1); this.play('listener.hurt', x - X, z - Z, 1.5, 0.78, 0.03); this.play('tear', x - X, z - Z, 0.9, 1, 0.08); this.play('claw', x - X, z - Z, 0.6, 1.2, 0.2);
    g.player.shake = Math.max(g.player.shake, 0.35); g.vfx.blood(x, y, z, -dx, 0, 0.8);
    if (a.kind === 'hook') this.parts.cuffs[a.side < 0 ? 0 : 1].visible = true;
    // The cord it was holding springs back: one short knock of the bell.
    this.ring(0.35, 1.25);
    if (this.breaks === 3) { this.railLost = a.x0 > 1 ? 'front' : 'rear'; this.play('chain', MIDDLE, 1, 0.9); }
    if (this.breaks === 4) { this.play('groan', MIDDLE, D / 2, 1.2, 1.3); this.play('crack', MIDDLE, D / 2, 0.9); g.vfx.dust(X + MIDDLE, 2.2, Z + D / 2, 18, 0.25); }
    if (this.breaks === 5) { this.thing.unveil(); this.play('tear', MIDDLE, D / 2, 1.4, 0.8); this.play('screamer.hurt', MIDDLE, D / 2, 1.1, 0.8, 0.25); }
    if (this.breaks < ORDER.length) return;
    this.thing.dropLoop(); this.loopT = 0; this.stage = 'over'; this.stageT = 0; this.attack = null; g.killT = 0.35; g.audio.setBoss(false);
    this.play('listener.death', MIDDLE, D / 2, 1.5, 0.8);
  }
  /** For tests: whatever it is doing, get to the next chance to hit it, and take that. */
  beat() {
    if (!this.on) return -1;
    if (this.stage === 'over') { this.stageT = Math.max(this.stageT, 11.9); return this.breaks; }
    if (this.stage === 'way') this.fight();
    if (!this.attack || this.attack.beaten >= 0) this.begin();
    const a = this.attack!; a.t = Math.max(a.t, REACH[a.kind].open[0]); this.live = true; this.pose(0); this.find();
    this.hitAt = -1; this.hit(X + this.aim.x, this.aim.y, Z + this.aim.z, 0, a.side, 9);
    return this.breaks;
  }
  /** A bullet that went out through a window. The glass that is still in it does not like that. */
  through(d: THREE.Vector3, end: number) {
    const p = this.g.player, x = p.x - X, z = p.z - Z; let t = Infinity;
    if (d.z) t = Math.min(t, ((d.z < 0 ? 0.02 : D - 0.02) - z) / d.z);
    if (d.x) t = Math.min(t, ((d.x < 0 ? 0.02 : CABIN.w - 0.02) - x) / d.x);
    if (!(t < end)) return;
    const hx = x + d.x * t, hy = p.eyeY + d.y * t, hz = z + d.z * t;
    if (hy > CABIN.head || hy < CABIN.sill) return;
    if (Math.abs(hx - MIDDLE) < 1.05 && this.parts.panes[hz < D / 2 ? 0 : 1].broken) return;
    this.g.vfx.glass(X + hx, hy, Z + hz); this.play('glass', hx, hz, 0.35, 1.3);
  }

  // ---- every frame -----------------------------------------------------------------------
  update(dt: number) {
    const g = this.g, still = !g.player.tiltEnabled;
    this.t += dt; const was = this.stageT; this.stageT += dt; const cue = (t: number) => was < t && this.stageT >= t;
    if (this.stage === 'way') this.way(cue);
    else if (this.stage === 'fight') this.fighting(dt);
    else if (this.over(cue)) return;
    this.pose(dt); this.find(); this.fittings(dt, still); this.outside(dt, still); this.crew();
    // The bus is never quite still, and neither are you. Not with reduced motion.
    if (!still && !g.player.dead) { const c = g.player.camera, t = this.t; c.position.y += 0.008 * Math.sin(t * 9.1) * Math.sin(t * 0.83) + 0.004 * Math.sin(t * 17); c.rotation.z += 0.006 * Math.sin(t * 0.9) + 0.0025 * Math.sin(t * 3.7); }
    if ((this.groanT -= dt) <= 0) { this.groanT = 5 + 5 * Math.abs(Math.sin(this.t * 3.3)); const x = 1 + 7 * Math.abs(Math.sin(this.t * 5.1)); this.play(this.stepN++ % 2 ? 'keys' : 'creak', this.stepN % 2 ? 9.2 : x, D / 2, 0.22, 0.8); }
  }
  /** What is going on before it shows itself. */
  private way(cue: (t: number) => boolean) {
    const g = this.g;
    if (cue(5)) this.ring(1);
    if (cue(7)) g.say('Nena: "I cut the wire to that bell last week."', 3.2);
    if (cue(9.1)) { this.thing.visible = true; this.thing.move(0, BEHIND(0), 0); this.play('step.palm', -0.3, 1.8, 0.9, 0.8); }
    if (cue(9.95)) { this.parts.panes[2].crack.visible = true; this.play('slam', -0.1, 1.9, 0.8, 1.5); this.play('glass', 0, 1.9, 0.5, 0.8); this.play('step.claw', 0, 1.9, 0.9, 1.4, 0.35); this.ring(0.6, 0.94); g.player.shake = Math.max(g.player.shake, 0.4); }
    if (cue(11.2)) { g.audio.setBoss(true); this.play('groan', 0.4, 1.8, 0.8, 1.2); g.say('Theo: "Something was hanging on the back window. It\'s on the roof now, I can hear it."', 3.4); }
    if (this.stageT > 11.2) this.x = 0.5 + (MIDDLE - 0.5) * ease((this.stageT - 11.2) / 3);
    if (this.stageT >= FIRST) this.fight();
  }
  private fight() { this.stage = 'fight'; this.stageT = 0; this.x = MIDDLE; this.thing.visible = true; this.g.audio.setBoss(true); this.begin(); }

  private begin() {
    const g = this.g, kind = ORDER[Math.min(this.breaks, 5)], q = REACH[kind], side = kind === 'hook' ? (this.breaks ? 1 : -1) : -1, front = kind === 'rake' && g.player.x - X >= MIDDLE;
    this.attack = { kind, side, x0: front ? MIDDLE : q.band[0], x1: front ? CABIN.w : q.band[1], t: 0, hurt: false, beaten: -1 };
    this.side = side; this.live = false; g.audio.quieten(1, 0.2);
    if (kind === 'hook') { this.tap(0.12); this.tap(0.62); }
    else if (kind === 'rake') { this.play('groan', MIDDLE, D / 2, 1.3, 1.1); this.play('step.drag', MIDDLE, 1, 1.2, 0.6, 0.2); }
    else { this.play('creak', MIDDLE, D / 2, 1.4, 0.7); this.ring(0.8, 1.02, true); }
    this.caption();
  }
  /** Two knocks of the loop on the glass, or on the frame once the glass is gone. */
  private tap(at: number) { const z = this.side < 0 ? 0 : D; this.play('step.claw', MIDDLE, z, 1.5, 0.75, at); this.play(this.parts.panes[this.side < 0 ? 0 : 1].broken ? 'pipe' : 'head', MIDDLE, z, 0.4, 1.7, at); }
  /** Where it is coming, in words, and an arrow for whichever way the player happens to be facing. */
  private caption() {
    const g = this.g, p = g.player, a = this.attack!, aft = a.kind === 'rake', x = X + (aft ? (a.x0 + a.x1) / 2 : MIDDLE), z = Z + (a.kind === 'drop' ? D / 2 : a.side < 0 ? 0 : D), dx = x - p.x, dz = z - p.z;
    const off = Math.atan2(Math.cos(p.yaw) * dx - Math.sin(p.yaw) * dz, -Math.sin(p.yaw) * dx - Math.cos(p.yaw) * dz), arrow = Math.abs(off) < 0.6 ? '↑' : Math.abs(off) > 2.5 ? '↓' : off < 0 ? '←' : '→';
    g.message = `${arrow}  ${a.kind === 'hook' ? `It's at the middle window, on the ${a.side < 0 ? 'driver\'s' : 'door'} side.` : aft ? `It's pulling the rail down at the ${a.x0 > 1 ? 'front' : 'back'} of the bus.` : 'It\'s coming down through the roof, in the middle.'}`;
    g.messageT = Math.max(0.1, REACH[a.kind].warn - a.t);
  }

  private fighting(dt: number) {
    const g = this.g, a = this.attack;
    if (this.feint > 0) {
      // Once, before the last one: the roof gives without a sound, and nothing comes. Then it does.
      this.feint -= dt; if (this.feint <= 0) this.begin(); return;
    }
    if (!a) {
      this.prowl(dt); this.away -= dt;
      if (this.away > 0) return;
      if (this.breaks === 5 && !this.feinted) { this.feinted = true; this.feint = FEINT; g.audio.quieten(0.04, 0.2); this.dent(MIDDLE, D / 2, 1.5); return; }
      this.begin(); return;
    }
    const q = REACH[a.kind], was = a.t; a.t += dt; const cue = (t: number) => was < t && a.t >= t, p = g.player;
    if (a.beaten >= 0) { if (a.t > a.beaten + 0.9) this.leave(); return; }
    if (a.t < q.warn) this.caption();
    if (a.kind === 'rake') this.buckle(a, was);
    if (a.kind === 'drop' && cue(0.35)) this.play('step.claw', MIDDLE, D / 2, 1.2, 0.6);
    if (cue(q.open[0])) this.burst(a);
    this.live = a.t >= q.open[0] && a.t <= q.open[1];
    if (cue(q.strike[0]) && !a.hurt) {
      a.hurt = true; const x = p.x - X, z = a.kind === 'drop' ? D / 2 : a.kind === 'rake' ? 1.05 : a.side < 0 ? 0.9 : D - 0.9;
      this.play('swish', MIDDLE, z, 1.3, 0.8); this.play('listener.attack', MIDDLE, z, 1.3, 0.8); if (a.kind === 'rake') { this.play('chain', (a.x0 + a.x1) / 2, 1.05, 1.1); this.play('pipe', (a.x0 + a.x1) / 2, 1.05, 1.1, 0.7, 0.12); }
      if (x >= a.x0 && x <= a.x1) { const before = p.health; g.damagePlayer(q.damage, X + MIDDLE, Z + z); if (p.health < before) this.got++; if (p.dead) return; }
      else p.shake = Math.max(p.shake, 0.3);
    }
    if (a.t <= q.open[1] + 0.35) return;
    // It had its try and nobody touched it. It will do the same again.
    if (a.kind === 'hook' && !this.misses++) g.say('Joy: "Hit the hand when it comes through the window."', 3);
    this.play('step.claw', MIDDLE, a.side < 0 ? 0 : D, 1, 0.9); this.leave();
  }
  private leave() { const n = ORDER[Math.min(5, this.breaks)]; this.attack = null; this.live = false; this.away = AWAY - 0.5; this.stepT = 0.25; this.side = n === 'hook' && this.breaks ? 1 : -1; }
  /** In at last: the glass goes, or the lid does. */
  private burst(a: Attack) {
    const g = this.g, z = a.side < 0 ? 0 : D;
    if (a.kind === 'drop') { this.play('slam', MIDDLE, D / 2, 1, 1.2); this.play('screamer.attack', MIDDLE, D / 2, 0.9, 0.7); g.vfx.dust(X + MIDDLE, 2.2, Z + D / 2, 18, 0.25); g.player.shake = Math.max(g.player.shake, 0.5); return; }
    const pane = this.parts.panes[a.side < 0 ? 0 : 1];
    if (!pane.broken) { pane.broken = true; pane.crack.visible = false; pane.teeth.visible = true; for (const u of [-0.5, 0, 0.5]) g.vfx.glass(X + MIDDLE + u, 1.5, Z + z + (z ? -0.1 : 0.1)); g.audio.crash(X + MIDDLE, Z + z); this.play('glass', MIDDLE, z, 1.6); g.player.shake = Math.max(g.player.shake, 0.55); }
    this.play('listener.alert', MIDDLE, z, 1.2, 0.8);
  }
  /** The ceiling gives along the half it means to pull down, one dent after another, and a nail scores the paint. */
  private buckle(a: Attack, was: number) {
    const s = a.x0 > 1 ? 1 : -1;
    for (let i = 0; i < 4; i++) { const at = 0.15 + i * 0.42; if (was < at && a.t >= at) { const x = MIDDLE + s * (0.7 + i * 1.05); this.dent(x, 1.1 + (i % 2) * 0.35, 1.05); this.play('pound', x, 1.1, 0.75, 0.9); this.play('step.drag', x, 1, 0.9, 0.7); } }
    const m = this.parts.scratch, len = 4.1 * ease(a.t / 1.8); m.visible = a.t < 3.6; m.scale.x = Math.max(0.01, len); m.position.set(MIDDLE + s * (0.3 + len / 2), CABIN.h - 0.027, 0.98);
  }
  /** On hands and feet along one side of the roof. Its fingers hook over the top of the windows as it goes. */
  private prowl(dt: number) {
    const to = MIDDLE + (this.away > 1.1 ? 1.7 * (this.breaks % 2 ? -1 : 1) : 0); this.x += Math.max(-2.2 * dt, Math.min(2.2 * dt, to - this.x));
    if ((this.stepT -= dt) > 0) return;
    this.stepT = 0.36 + 0.1 * (this.stepN % 3); this.stepN++; const z = this.side < 0 ? 0.55 : D - 0.55, x = this.x + (this.stepN % 2 ? 0.5 : -0.45);
    this.dent(x, z + (this.stepN % 2 ? -0.15 : 0.2) * this.side, 0.7); this.play(this.stepN % 2 ? 'step.palm' : 'step.claw', x, z, 1.25, 0.7); if (this.stepN % 3 === 0) this.play('step.drag', x, z, 1, 0.62); if (this.stepN % 5 === 0) this.play('listener.idle', x, z, 0.8, 0.8);
  }
  private dent(x: number, z: number, k: number) {
    const i = this.dentN++ % this.parts.dents.length, m = this.parts.dents[i]; m.position.x = x; m.position.z = z; m.rotation.y = i * 1.3; this.dents = this.dents.filter((d) => d.i !== i); this.dents.push({ i, t: 0, k });
    if (k < 1.2) this.g.vfx.dust(X + x, CABIN.h - 0.08, Z + z, 4, 0.2);
  }
  private ring(gain: number, rate = 1, half = false) { this.bellT = 0; this.play('bell', 0.2, D / 2, gain, rate * (half ? 0.9 : 1)); }

  /** After the last hit: it is dragged off the back, and nobody sees it land. True when the bus is there. */
  private over(cue: (t: number) => boolean): boolean {
    const g = this.g;
    if (cue(1.2)) { this.play('step.drag', 2.4, 1.8, 1.4, 0.6); this.dent(2.6, 1.6, 0.9); } if (cue(1.6)) { this.play('claw', 0.8, 1.8, 1.2, 0.7); this.dent(1.1, 1.7, 0.9); }
    if (cue(1.9)) { this.play('tear', 0, 1.8, 1, 0.8); this.play('step.claw', 0, 1.8, 1.2, 0.7); } if (cue(2.5)) this.play('fall', -4, 1.8, 1.2, 0.8);
    if (cue(3)) g.say('Joy: "Could you pull over for a minute? I think I\'m going to be sick."', 3.8);
    if (cue(7)) g.say('Nena: "We\'re nearly there, Joy. Try opening the window."', 4);
    if (this.stageT < 12) return false;
    this.stop(); g.acts.boarded = true;
    return true;
  }

  // ---- where it is ------------------------------------------------------------------------
  /** The part that can be hit, and the arm it is on. */
  private find() { if (this.attack?.kind === 'drop') this.thing.skull(this.aim); else { this.thing.wrist(this.aim); this.thing.elbow(this.elbow); } }
  private pose(dt: number) {
    // Above the vent it is out of sight until the lid opens, and it changes places while nobody can see it: never through the ceiling.
    const w = this.attack, inn = w?.kind === 'drop', out = this.stage === 'fight' && (this.feint > 0 || (inn && (w.t < REACH.drop.open[0] - 0.12 || (w.beaten >= 0 && w.t > w.beaten + 0.6))));
    const spot = this.stage === 'over' || inn || this.feint > 0 ? 'vent' : `side${this.side}`, jump = this.stage !== 'way' && spot !== this.spot; this.spot = spot;
    this.thing.visible = this.stage === 'way' ? this.stageT >= 9.1 : this.stage === 'fight' ? !out : this.stageT < 0.8 || (this.stageT > 1.8 && this.stageT < 3.4);
    const a = this.attack, T = this.stageT, s = this.side, zc = s < 0 ? 0 : D; let h: Hold = this.hold, rate = 9; this.thing.angry = this.live;
    const roof = (x: number, t: number): Hold => {
      const u = Math.sin(t * 7), v = Math.cos(t * 7), out = zc + s * 0.14, dir = 1;
      return { at: [x, 2.64, zc - s * 0.52], crown: [dir, -0.12, 0], front: [0, -1, -s * 0.15], right: [x + 0.62 + u * 0.16, 2.2 + Math.max(0, v) * 0.22, out], left: [x + 0.3 - u * 0.2, 2.24 + Math.max(0, -v) * 0.22, out], footR: [x - 1.0 - u * 0.15, 2.5, zc - s * 0.3], footL: [x - 1.2 + u * 0.15, 2.5, zc - s * 1.1], nod: -0.9, curl: 0.9, jaw: 0.1 };
    };
    if (this.stage === 'way') h = T < 9 ? OFF : T < 11 ? BEHIND(T - 9) : roof(this.x, T), rate = T < 11 ? 12 : 5;
    else if (this.stage === 'over') {
      // Up out of the hatch, along the roof on its back, and down past the back window.
      if (T < 0.7) { h = { ...HANG(1.55 + T * 1.4, this.facing()), jaw: 1, right: [4.1, 1.8, 2.3], left: [4.9, 1.9, 1.3] }; rate = 12; }
      else if (T < 1.8) { h = { ...roof(4 - (T - 0.7) * 3.6, T), front: [0, 1, 0.2] }; h.at = [4 - (T - 0.7) * 3.6, 2.7, 1.8]; h.right = [h.at[0] + 0.6, 2.72, 1.3]; h.left = [h.at[0] + 0.7, 2.72, 2.3]; h.footR[2] = 1.6; h.footL[2] = 2; rate = 10; }
      else if (T < 3.4) { const f = T - 1.8, y = 2.5 - 1.1 * Math.min(1, f * 1.6) - 6.5 * Math.max(0, f - 0.72) ** 2; h = { at: [-0.32 - f * 0.25 - 4 * Math.max(0, f - 0.72), y, 1.8 + 0.2 * Math.sin(T * 9)], crown: [0, -1, 0.15], front: [1, 0, 0.1], right: [-0.1 - 4 * Math.max(0, f - 0.72), y - 0.05, 1.2], left: [-0.1 - 4 * Math.max(0, f - 0.72), y + 0.1, 2.45], footR: [-0.3, y + 1.2, 1.7], footL: [-0.35, y + 1.2, 2], nod: -0.1, jaw: 1, curl: 0.2 }; rate = f < 0.1 ? 0 : 18; }
      else h = OFF;
    } else if (!a) { h = this.feint > 0 ? HANG(3.4, 0) : roof(this.x, this.t); rate = 7; }
    else {
      const q = REACH[a.kind], t = a.t, inn = a.beaten >= 0 ? 0 : t < q.open[0] ? 0 : t < q.open[1] ? 1 : 0, cut = t >= q.strike[0] && t < q.strike[1] + 0.12 && a.beaten < 0, f = Math.min(1, (t - q.strike[0]) / 0.3), sway = Math.sin(t * 5.3);
      if (a.kind === 'drop') {
        if (inn) {
          const yaw = this.facing(), fx = Math.sin(yaw), fz = Math.cos(yaw), low = 1.8; h = HANG(low, yaw);
          if (cut) { const w = Math.sin(f * Math.PI); h.right = [MIDDLE + fx * (0.5 + 0.55 * w) + fz * 0.5 * (1 - 2 * f), 1.15 + 0.2 * w, 1.8 + fz * (0.5 + 0.55 * w) - fx * 0.5 * (1 - 2 * f)]; h.left = [MIDDLE + fx * (0.45 + 0.5 * w) - fz * 0.45 * (1 - 2 * f), 1.05 + 0.2 * w, 1.8 + fz * (0.45 + 0.5 * w) + fx * 0.45 * (1 - 2 * f)]; h.curl = 0.5; }
          rate = cut ? 26 : 13;
        } else { h = HANG(3.4, 0); rate = 11; }
      } else {
        // Hanging head down off the edge of the roof, one shoulder in the window.
        const bow = t < q.open[0] && a.beaten < 0, X0 = MIDDLE - 0.22;
        if (inn) {
          h = LEAN(X0, zc, s, 1); const along = a.kind === 'rake' ? (a.x0 > 1 ? 1 : -1) : 0, w = cut ? Math.sin(f * Math.PI) : 0;
          h.right = [MIDDLE + sway * 0.05 + (along ? along * 0.75 * w : 0.55 * w * Math.sin(f * 6.3)), 1.4 + 0.035 * Math.sin(t * 8) + (along ? 0.32 * (t < q.strike[0] ? ease((t - 2.1) / 0.5) : 0) : 0) - 0.18 * w, zc - s * (1.05 + 0.3 * w * (along ? 0.3 : 1))]; h.curl = cut ? 0.95 : 0.25 + 0.3 * Math.abs(sway); rate = cut ? 24 : 12;
        } else if (bow) { const knock = [0.12, 0.62].some((k) => t > k && t < k + 0.14) ? 0.1 : 0; h = LEAN(X0, zc, s, 0); h.right = [MIDDLE, 1.5, zc + s * (0.2 - knock)]; h.curl = 0.8; rate = 12; }
        else { h = LEAN(X0, zc, s, -0.4); h.right = [MIDDLE + 0.2, 2.2, zc + s * 0.5]; h.curl = 1; rate = 10; }
      }
    }
    this.hold = h; this.thing.move(dt, h, dt && !jump ? rate : 0);
  }
  /** The way from the vent to the player. */
  private facing() { const p = this.g.player; return Math.atan2(p.x - X - MIDDLE, p.z - Z - D / 2); }

  // ---- the bus itself -------------------------------------------------------------------------
  private fittings(dt: number, still: boolean) {
    const q = this.parts, a = this.attack, t = this.t, rock = still ? 0 : 0.07 * Math.sin(t * 2.1) + 0.04 * Math.sin(t * 3.7);
    for (const g of q.straps) g.rotation.x = rock * 1.6; q.wire.rotation.set(rock * 2 + (this.bellT >= 0 ? Math.max(0, 1 - this.bellT) * 0.6 * Math.sin(t * 17) : 0), 0, rock); q.cord.rotation.set(rock, 0, rock * 0.6); q.wheel.rotation.z = 0.14 * Math.sin(t * 0.9) + 0.07 * Math.sin(t * 2.3);
    if (this.bellT >= 0) { this.bellT += dt; q.bell.rotation.x = Math.max(0, 1 - this.bellT) * 0.22 * Math.sin(this.bellT * 60); if (this.bellT > 1.1) this.bellT = -1; }
    for (let i = this.dents.length; i--;) { const d = this.dents[i], m = q.dents[d.i]; d.t += dt; const k = d.k * (d.t < 0.09 ? d.t / 0.09 : 1 - 0.55 * ease((d.t - 0.09) / 0.5)) * (1 - ease((d.t - 2.6) / 1.6)); m.visible = k > 0.02 && !(this.lidUp > 0.15 && Math.abs(m.position.x - MIDDLE) < 0.9 && Math.abs(m.position.z - D / 2) < 0.8); m.scale.set(0.8 + 0.3 * d.k, Math.max(0.01, k), 0.8 + 0.3 * d.k); if (d.t > 4.3) { m.visible = false; this.dents.splice(i, 1); } }
    // The strip over the part of the aisle that is about to be hit fills from the middle outwards.
    const warn = a && a.beaten < 0 && a.t < REACH[a.kind].strike[1] ? Math.min(1, a.t / REACH[a.kind].warn) : 0;
    q.trims.forEach((m, i) => { m.visible = warn > 0 && (a!.kind !== 'hook' || i === (a!.side < 0 ? 0 : 1)); if (m.visible) { const from = Math.max(a!.x0, 0.1), to = Math.min(a!.x1, CABIN.w - 0.1), o = a!.kind === 'rake' ? (a!.x0 > 1 ? from : to) : (from + to) / 2, k = 0.12 + 0.88 * warn; m.scale.x = (to - from) * k; m.position.x = o + ((from + to) / 2 - o) * k; } });
    // Glass bows before it goes.
    q.panes.slice(0, 2).forEach((p, i) => { const mine = a && a.beaten < 0 && a.kind === 'hook' && i === (a.side < 0 ? 0 : 1) && !p.broken; if (!mine) return; p.crack.visible = a.t > 0.12; const k = 0.35 + 0.65 * Math.min(1, a.t); p.crack.scale.set(k, 1, 1); p.crack.position.z = (i ? D : 0) + (i ? -1 : 1) * 0.06 * ease(a.t); });
    // The rail: down on whoever is under it, and back up unless it was torn off for good.
    for (const half of ['rear', 'front'] as const) {
      const mine = a?.kind === 'rake' && (a.x0 > 1) === (half === 'front') && a.beaten < 0, down = this.railLost === half ? 0.92 : mine && a.t > 2.7 && a.t < 3.6 ? 1 : 0, tug = mine && a.t > 1.6 && a.t < 2.7 ? 0.07 + 0.05 * Math.sin(a.t * 24) : 0;
      this.railDrop[half] += (Math.max(down, tug) - this.railDrop[half]) * (1 - Math.exp(-(down ? 22 : 5) * dt)); const g = q.rails[half], turn = this.railDrop[half] * 0.27; g.rotation.z = half === 'rear' ? -turn : turn; g.children.at(-1)!.rotation.x = rock * 1.6;
    }
    // The vent: the handle turns, then the lid flies up. After the rails it never quite shuts again.
    const drop = a?.kind === 'drop', open = this.stage === 'over' || (drop && a.beaten < 0 ? a.t > REACH.drop.open[0] - 0.12 : drop && a.t < a.beaten + 0.7); if (this.breaks >= 4) this.lidLoose += (1 - this.lidLoose) * Math.min(1, dt * 6);
    q.handle.rotation.y = drop && a.beaten < 0 && a.t < 0.9 ? 1.57 * ease(a.t / 0.75) : q.handle.rotation.y * (1 - Math.min(1, dt * 2)); this.lidUp += ((open ? 1 : 0) - this.lidUp) * (1 - Math.exp(-(open ? 18 : 6) * dt));
    const rattle = still ? 0 : 0.015 * Math.sin(t * 23) * this.lidLoose; q.lid.rotation.set(this.lidLoose * 0.07 * (1 - this.lidUp), 0, this.lidUp * 1.9 + (this.lidLoose * 0.09 + rattle) * (1 - this.lidUp));
    if (this.loopT >= 0) {
      const b = this.loopT; this.loopT += dt; const u = this.loopT, m = q.loop; m.visible = true;
      const y = u < 0.5 ? 1.35 - 5.2 * u * u : u < 0.8 ? 0.55 * Math.sin((u - 0.5) / 0.3 * Math.PI) * 0.5 : 0; m.position.set(MIDDLE + 0.1 + Math.min(u, 1) * 0.55, 0.035 + Math.max(0, y), D / 2 - 0.15 - Math.min(u, 1) * 0.3); m.rotation.set(Math.max(0, 1 - u) * 5, u < 1 ? u * 7 : 7, Math.max(0, 1 - u) * 3);
      if (b < 0.5 && u >= 0.5) { this.play('casing', 4.9, 1.6, 0.9, 0.5); this.ring(0.7); }
    }
  }
  private outside(dt: number, still: boolean) {
    const g = this.g; const want = this.stage === 'over' && this.stageT > 9 ? 2.5 : 8.4; this.speed += (want - this.speed) * Math.min(1, dt * 0.8);
    this.gone += dt * this.speed * (still ? 0.35 : 1); slide(this.parts, this.gone, still);
    // One of the shared lamps goes past with the street lamp that is nearest. With reduced motion it stays ahead of the bus.
    const by = lampBy(this.parts); g.level.ceiling[0].light.position.set(still ? 13 : by.x, 3.9, by.side < 0 ? -3.1 : 6.7);
    const x = streetAt(this.parts, BLAZE.piece, BLAZE.x); if (x < -30 || x > 46 || floorAt(g.player.x, g.player.z) !== RIDE) return;
    // The car that is on fire. The flames are the game's own and are drawn anew each frame.
    this.flameT += dt; const t = this.flameT;
    for (let i = 0; i < 16; i++) { const u = (i % 8) * 0.45 - 1.6, w = i < 8 ? -0.45 : 0.45, beat = 0.75 + 0.25 * Math.sin(t * 11 + i * 2.1); g.vfx.flame(X + x + u, 0.05 + (i % 3) * 0.2, Z + BLAZE.z + w, 0.34 * beat, (1.1 + 0.6 * Math.sin(i * 1.7)) * beat, -0.35, i, i % 5 === 4 ? 1 : 0); }
    if (Math.abs(x - 4) < 12) g.audio.crackle(X + x, Z + BLAZE.z);
  }
  /** Everybody else. They listen to it walk about, and get down when it comes. */
  private crew() {
    const a = this.attack, busy = !!a && a.beaten < 0, up = this.stage === 'fight' || (this.stage === 'way' && this.stageT > 9.6), heed = up && !busy ? { x: X + (this.stage === 'way' && this.stageT < 11.2 ? 0 : this.x), z: Z + (this.feint > 0 ? D / 2 : this.side < 0 ? 0.6 : D - 0.6) } : null;
    this.g.people.forEach((k, i) => { k.low = busy && a.t > 0.18 + i * 0.09; k.heed = this.stage === 'over' && this.stageT < 2.4 ? { x: X, z: Z + D / 2 } : heed; k.tends = k.id === 'nurse' && !k.heed && !k.low && (this.stage === 'way' ? this.stageT > 0.9 : this.stageT > 4); });
  }

  // ---- for the hud and the tests ----------------------------------------------------------------
  private use: Use = { x: 0, z: 0, prompt: '', run: () => {} };
  /** The card beside the middle window, under the frayed cord. */
  near(): Use | null {
    const p = this.g.player, dx = X + 5.68 - p.x, dz = Z + 0.1 - p.z, d = Math.hypot(dx, dz); if (this.attack || d > 1.5 || (-Math.sin(p.yaw) * dx - Math.cos(p.yaw) * dz) / d < 0.8) return null;
    const u = this.use; u.x = X + 5.68; u.z = Z + 0.1; u.prompt = 'E   Read the card'; u.run = () => this.g.say('The card says “Pull once to ask the driver to stop.” Somebody has cut through the cord.', 4.5); return u;
  }
  get state() {
    if (!this.on) return null; const a = this.attack;
    return { t: this.t, stage: this.stage, breaks: this.breaks, got: this.got, away: this.away, feint: this.feint > 0, attack: a && { kind: a.kind, side: a.side, x0: a.x0 + X, x1: a.x1 + X, t: a.t, beaten: a.beaten >= 0 }, target: this.live ? { x: this.aim.x + X, y: this.aim.y, z: this.aim.z + Z, r: REACH[a!.kind].r } : null, thing: { visible: this.thing.visible, bare: this.thing.bare }, vent: VENT };
  }
}

/** Nowhere: lying on the roof over the back door, out of sight. */
const OFF: Hold = { at: [-6, 6, 1.8], crown: [1, 0, 0], front: [0, -1, 0], right: [-5, 6, 1.4], left: [-5, 6, 2.2], footR: [-7, 6, 1.5], footL: [-7, 6, 2] };
/** At the back window, `t` seconds from when it comes into sight: head down over the edge, and one hand flung at the glass. */
const BEHIND = (t: number): Hold => {
  const down = ease(t / 0.7), hit = t > 0.8 && t < 1.55, up = ease((t - 1.6) / 0.4), y = 2.75 - 0.8 * down + 0.9 * up, x = -0.36;
  return { at: [x, y, 1.75], crown: [0.1, -1, 0.12], front: [1, 0.1, 0.15], right: hit ? [-0.05, 1.5 - 0.12 * (t - 0.8), 1.32] : [x - 0.1, y - 0.1, 1.2], left: [-0.13, 2.18 + 0.4 * up, 2.45], footR: [-0.1, 3, 1.4], footL: [-0.1, 3, 2.2], nod: 0.05, tilt: 0.25, curl: hit ? 0.3 : 0.8, jaw: 0.6 };
};
/** Down through the vent, its shoulders at height `y`, turned towards the player. */
const HANG = (y: number, yaw: number): Hold => {
  const fx = Math.sin(yaw), fz = Math.cos(yaw), side = (r: number, f: number, h: number): V3 => [MIDDLE + fz * r + fx * f, h, 1.8 - fx * r + fz * f];
  return { at: [MIDDLE, y, 1.8], crown: [fx * 0.12, -1, fz * 0.12], front: [fx, 0.1, fz], right: side(-0.34, 0.42, y - 0.42), left: side(0.42, 0.2, y - 0.3), footR: [4.0, 2.6 + Math.max(0, y - 1.8), 1.3], footL: [5.0, 2.6 + Math.max(0, y - 1.8), 2.3], nod: -0.2, jaw: 0.8, curl: 0.35, bend: 0.1 };
};
/** Off the edge of the roof beside a window whose glass is at `z`: `k` 1 with the shoulder in it, 0 in front of it. */
const LEAN = (x: number, z: number, s: number, k: number): Hold => ({
  at: [x, 1.83 + 0.06 * (1 - k), z + s * (0.24 - 0.33 * k)], crown: [-0.55, -0.8, -s * 0.25], front: [0.15, -0.25, -s], right: [x, 1.5, z], left: [x - 0.62, 2.02, z + s * 0.09], footR: [x + 0.5, 2.55, z - s * 0.4], footL: [x + 0.15, 2.55, z - s * 0.7], nod: -0.1, turn: 0.35, tilt: 0.2, jaw: 0.7, bend: -0.2,
});
const MID = new THREE.Vector3();
/** Ray against a ball: the distance, 0 from inside, or never. */
function ball(ox: number, oy: number, oz: number, d: THREE.Vector3, c: THREE.Vector3, r: number): number {
  const x = c.x - ox, y = c.y - oy, z = c.z - oz, near = x * x + y * y + z * z; if (near < r * r) return 0;
  const along = x * d.x + y * d.y + z * d.z, off = near - along * along;
  return along < 0 || off > r * r ? Infinity : along - Math.sqrt(r * r - off);
}
