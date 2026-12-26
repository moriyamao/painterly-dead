import * as THREE from 'three';
import type { Pt } from '../nav';
import type { Game } from '../game';
import { Kit } from '../interiors/kit';
import type { Level } from '../level';
import { Zombie } from '../zombies';
import type { Person } from '../people';
import { mulberry32 } from '../materials';
import type { AudioSys } from '../audio';
import type { Grid } from './nav';
import type { HDoor, Hospital } from './hospital';
import { HALLS, at, room, roomAt } from './plan';
import { stranger } from './cast';

/** What those who walk about here need of the chapter. */
export interface Ward {
  grid: Grid; hosp: Hospital; audio: AudioSys; stand: Game;
  me: { x: number; z: number; crouch: boolean; hidden: boolean; dead: boolean; safe: number; lit: boolean };
  collide(x: number, z: number, r: number, out: Pt): void;
  /** Can somebody standing at a see the player? Bent low, a table is enough to hide behind. */
  sees(x: number, z: number): boolean;
  slide(d: HDoor, open: boolean, how: 'quiet' | 'plain' | 'slam', by?: 'me' | 'other'): void;
  hurt(n: number, x: number, z: number): void; grabbed(d: Dead): void; dragged(n: number): void;
  caption(text: string, x: number, z: number): void;
  blood(x: number, y: number, z: number, n: number): void;
}
const turn = (a: number, b: number, k: number) => { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; else if (d < -Math.PI) d += Math.PI * 2; return a + d * Math.min(1, k); };
const apart = (a: Pt, x: number, z: number) => Math.hypot(a.x - x, a.z - z);
const rnd = mulberry32(2611);

/** Feet that find their way and see to the doors. */
export class Mover {
  path: Pt[] | null = null; private i = 0; private wait = 0; private stuck = 0; private tmp: Pt = { x: 0, z: 0 }; goal: Pt | null = null; pace = 0;
  /** `slow` seconds to get a shut door open. */
  constructor(private w: Ward, public x: number, public z: number, public yaw = 0, public r = 0.28, public slow = 0.25, public may: (d: HDoor) => boolean = (d) => d.lock === '', public never: (d: HDoor) => boolean = () => false) {}
  go(x: number, z: number): boolean {
    this.path = this.w.grid.path(this.x, this.z, x, z, (n) => { const d = this.w.hosp.doors[n]; return this.never(d) || (!d.open && !this.may(d)) ? Infinity : d.open ? 0 : 0.6; });
    this.i = 0; this.stuck = 0; this.goal = this.path ? { x, z } : null; return !!this.path;
  }
  stop() { this.path = null; this.goal = null; this.pace = 0; }
  put(x: number, z: number, yaw = this.yaw) { this.x = x; this.z = z; this.yaw = yaw; this.stop(); }
  /** One stride on. True once there (or if there is no way). */
  step(dt: number, speed: number): boolean {
    const p = this.path; this.pace = 0; if (!p || this.i >= p.length) return true;
    const t = p[this.i], dx = t.x - this.x, dz = t.z - this.z, d = Math.hypot(dx, dz), last = this.i === p.length - 1;
    if (d < (last ? 0.12 : 0.3)) { this.i++; if (this.i < p.length) return false; this.stop(); return true; }
    const nx = this.x + dx / d * 0.55, nz = this.z + dz / d * 0.55;
    for (const o of this.w.hosp.doors) if (o.openAmt < 0.6 && nx > o.box.minX - 0.1 && nx < o.box.maxX + 0.1 && Math.abs(nz - o.z) < 0.42 && Math.abs(this.z - o.z) < 1.1) {
      if (o.open) return false; if (!this.may(o)) { this.stop(); return true; }
      if ((this.wait += dt) > this.slow) { this.wait = 0; this.w.slide(o, true, 'plain', 'other'); } this.yaw = turn(this.yaw, Math.atan2(dx, dz), dt * 8); return false;
    }
    const go = Math.min(d, speed * dt), ox = this.x, oz = this.z; this.w.collide(ox + dx / d * go, oz + dz / d * go, this.r, this.tmp); this.x = this.tmp.x; this.z = this.tmp.z;
    this.yaw = turn(this.yaw, Math.atan2(dx, dz), dt * 7); this.pace = Math.hypot(this.x - ox, this.z - oz) / Math.max(dt, 1e-4);
    if (this.pace < speed * 0.25) { if ((this.stuck += dt) > 0.7) { this.stuck = 0; const g = this.goal; if (g && !this.go(g.x, g.z)) { this.stop(); return true; } if (this.path && this.stuckTwice++ > 5) { this.stuckTwice = 0; this.stop(); return true; } } } else { this.stuck = 0; this.stuckTwice = 0; }
    return false;
  }
  private stuckTwice = 0;
  face(x: number, z: number, k: number) { this.yaw = turn(this.yaw, Math.atan2(x - this.x, z - this.z), k); }
}

export const HUNT = { walk: 1.1, rush: 2.5, sight: 6.5, cone: 0.61, notice: 0.8, reach: 1.3, windup: 1.1, land: 1.65, damage: 40, jam: 2.5, shot: 4, search: 6 };
export type Hunt = 'off' | 'patrol' | 'go' | 'chase' | 'look' | 'raise' | 'jam' | 'pull' | 'still';

/** Somebody bent double over a wheeled hospital screen, tangled in it since Sunday. It cannot be killed. */
export class Screen {
  mode: Hunt = 'off'; feet: Mover; z: Zombie; frame = new THREE.Group(); banned = new Set<string>(); relentless = false;
  private t = 0; private seen = 0; private lost = 0; private rolled = 0; private fold = 1; private lift = 0; private lurch = 0; private think = 0; private spot: Pt = { x: 0, z: 0 }; private legs = 0; private hitDone = false; private far = 0; private saw = 99; hold = 0; private hunted = 0; private calm = 0;
  private wheels: THREE.Object3D[] = [];
  constructor(private w: Ward, scene: THREE.Scene) {
    this.feet = new Mover(w, 0, 0, 0, 0.36, 1.6, (d) => d.lock === '' && !this.barred(d), (d) => this.barred(d)); this.z = Zombie.wearing('driver', 0, 0, rnd, stranger('gown')); this.draw(); scene.add(this.frame); this.frame.visible = false;
  }
  /** A door that leads into a room it has no business in. */
  private barred(d: HDoor) { return this.banned.has(d.room); }
  private draw() {
    const g = this.frame, k = new Kit({ group: g } as unknown as Level, false), S = 0x8f9692, C = 0x4f8a70, D = 0x2c5744;
    for (const s of [-1, 1]) { k.box(s * 0.57, 0.1, 0, 0.035, 1.58, 0.035, S); k.box(s * 0.57, 0.09, 0, 0.05, 0.04, 0.62, S); for (const v of [-0.28, 0.28]) k.box(s * 0.57, 0, v, 0.03, 0.09, 0.09, v > 0 && s > 0 ? 0xa8832f : 0x17181a); }
    for (const y of [1.66, 0.3]) k.box(0, y, 0, 1.17, 0.03, 0.03, S);
    // The cloth, torn down the middle, with what is behind it showing through.
    k.curtain(-0.34, 0.32, 0, 0.46, 1.34, C, 4); k.curtain(0.36, 0.32, 0, 0.42, 1.34, C, 4); k.curtain(0.06, 1.18, 0.015, 0.32, 0.48, D, 3); k.box(-0.08, 0.34, 0.03, 0.07, 0.8, 0.012, D, 'fabric', { rz: 0.16 }); k.box(0.12, 0.4, 0.035, 0.06, 0.6, 0.012, C, 'fabric', { rz: -0.22 });
    k.box(-0.32, 0.55, 0.07, 0.24, 0.42, 0.012, 0x4a120c, 'fabric', { rz: 0.1 }); k.box(0.38, 0.9, 0.07, 0.16, 0.3, 0.012, 0x3f0e0a, 'fabric', { rz: -0.2 }); k.box(-0.2, 1.3, 0.07, 0.12, 0.16, 0.012, 0x5a1610, 'fabric');
    k.finish();
  }
  get x() { return this.feet.x; } get zz() { return this.feet.z; }
  get about() { return this.mode !== 'off'; }
  get after() { return this.mode === 'chase' || this.mode === 'raise' || this.mode === 'pull'; }
  put(x: number, z: number, mode: Hunt = 'patrol', yaw = 0) { this.feet.put(x, z, yaw); this.mode = mode; this.t = this.seen = this.lost = this.hunted = this.calm = 0; this.path(); }
  off() { this.mode = 'off'; }
  private path() { this.think = 0; }

  /** A noise at a place. A shut door between halves it. */
  hear(x: number, z: number, r: number) {
    if (this.mode === 'off' || this.mode === 'still' || (this.calm > 0 && !this.relentless) || this.mode === 'jam' || this.mode === 'raise' || this.mode === 'pull' || (this.mode === 'chase' && this.saw < 1)) return;
    const a = roomAt(x, z)?.id, b = roomAt(this.x, this.zz)?.id, shut = a !== b && [a, b].some((q) => q && !HALLS.has(q) && !this.w.hosp.doors.some((d) => d.room === q && d.open)); if (apart(this.feet, x, z) > (shut ? r / 2 : r)) return;
    this.send(x, z);
  }
  /** Off to see what that was. It stops outside a room that is closed to it. */
  send(x: number, z: number, hold = 0) {
    const q = roomAt(x, z); if (q && this.banned.has(q.id)) { const ds = this.w.hosp.doors.filter((d) => d.room === q.id).sort((a, b) => apart(a, this.x, this.zz) - apart(b, this.x, this.zz)); x = ds[0].x; z = ds[0].z + (ds[0].id[1] === 'N' ? -1.1 : 1.1); }
    const fresh = this.mode !== 'go'; this.far = 3; this.spot = { x, z }; this.hold = hold; if (!this.feet.go(x, z)) { this.mode = 'look'; this.t = 0; return; }
    this.mode = 'go'; this.t = fresh ? -0.7 : 0; if (fresh) { this.lurch = 1; this.w.audio.squeak(this.x, this.zz, 0.2); this.w.caption('The wheel turns this way', this.x, this.zz); }
  }
  /** Shot: the frame takes it, and a wheel folds under. */
  jam(secs = HUNT.shot) { if (this.mode === 'off' || this.mode === 'still') return; this.mode = 'jam'; this.t = -(secs - HUNT.jam); this.lurch = 1; this.w.audio.clink(this.x, this.zz); this.w.audio.speak(this.z, 'hurt'); }
  /** She went behind something. Did it see her go? */
  hid() { if (this.saw < 1.3 && apart(this.feet, this.w.me.x, this.w.me.z) < 9) { this.mode = 'pull'; this.t = 0; this.feet.go(this.w.me.x, this.w.me.z); } else if (this.mode === 'chase') { this.mode = 'look'; this.t = 0; } }

  /** It has had enough of this place: a long way off, and deaf to her until it is gone. */
  private leave() { this.mode = 'patrol'; this.far = 3; this.calm = 12; this.hunted = this.seen = 0; this.feet.stop(); }

  private look(dt: number) {
    const m = this.w.me, d = apart(this.feet, m.x, m.z); this.saw += dt; if (m.dead || m.hidden) { this.seen = 0; return false; }
    let off = Math.atan2(m.x - this.x, m.z - this.zz) - this.feet.yaw; off -= Math.round(off / (Math.PI * 2)) * Math.PI * 2;
    const r = this.after ? 11 : m.lit && Math.abs(off) < 1 ? HUNT.sight + 2 : HUNT.sight, can = (d < 1.1 || (d < r && Math.abs(off) < (this.after ? 1.3 : HUNT.cone))) && this.w.sees(this.x, this.zz);
    if (can) { this.seen += dt * (d < 2.6 ? 2 : 1); this.saw = this.after ? 0 : this.saw; } else this.seen = Math.max(0, this.seen - dt * 0.7);
    return can;
  }
  update(dt: number) {
    if (this.mode === 'off') { this.frame.visible = false; return; }
    const w = this.w, m = w.me, f = this.feet, sees = this.look(dt), d = apart(f, m.x, m.z); this.t += dt; let speed = 0;
    // The longer it has been after her, the sooner it loses her once she is out of its sight, and then it leaves her alone for a while.
    this.calm -= dt; if (this.calm > 0 && d > 2.4) this.seen = 0; this.hunted = this.after || this.mode === 'jam' ? this.hunted + dt : (this.mode === 'go' || this.mode === 'look') && d < 9 ? this.hunted + dt * 0.6 : Math.max(0, this.hunted - dt * 0.5);
    const calm = this.mode === 'patrol' || this.mode === 'go' || this.mode === 'look';
    if (calm && this.seen >= HUNT.notice) { this.mode = 'chase'; this.lost = 0; this.saw = 0; this.think = 0; this.lurch = 1; this.far = 3; w.audio.speak(this.z, 'alert'); w.caption('It has seen you', this.x, this.zz); }
    switch (this.mode) {
      case 'patrol':
        // Once it has looked and found nobody it goes a good way off. After that every few turns of its round bring it nearer to wherever she is.
        if (f.path) { if (f.step(dt, speed = HUNT.walk) && !this.relentless) { this.mode = 'look'; this.t = HUNT.search - 1.6; } }   // there: it stands a moment before it goes on
        else { const all = STOPS.filter((s) => apart(f, s.x, s.z) > 3); const want = roomAt(m.x, m.z)?.id === 'H' ? 15 : this.relentless ? 3 : this.far > 0 ? 17 : 9; this.far--; const near = all.sort((a, b) => Math.abs(apart(m, a.x, a.z) - want) - Math.abs(apart(m, b.x, b.z) - want)); const s = near[Math.floor(rnd() * Math.min(near.length, this.legs++ % 2 || this.relentless || want > 9 ? 3 : near.length))]; if (!f.go(s.x, s.z)) f.stop(); }
        break;
      case 'go': if (this.t < 0) break; speed = HUNT.rush; if (f.step(dt, speed)) { this.mode = 'look'; this.t = this.hold ? HUNT.search - this.hold : 0; this.hold = 0; } break;
      case 'look': f.yaw += Math.sin(this.t * 1.1) * dt * 0.9; if (this.t > HUNT.search) { if (this.hunted > 25 && !this.relentless) this.leave(); else { this.mode = 'patrol'; f.stop(); } } else if (this.t > 1.6 && this.t - dt <= 1.6 && this.t < HUNT.search - 2) { const a = rnd() * 6.3, p = w.grid.free(this.x + Math.sin(a) * 2, this.zz + Math.cos(a) * 2); f.go(p.x, p.z); } else if (f.path) f.step(dt, speed = 0.8); break;
      case 'chase':
        if (sees) { this.lost = 0; this.spot = { x: m.x, z: m.z }; } else this.lost += dt;
        if ((this.think -= dt) <= 0) { this.think = 0.3; const q = roomAt(this.spot.x, this.spot.z); if (q && this.banned.has(q.id)) { if (this.hunted > 25 && !this.relentless) this.leave(); else this.send(this.spot.x, this.spot.z, 4); break; } if (this.lost < 1.2) this.spot = { x: m.x, z: m.z }; if (!f.go(this.spot.x, this.spot.z)) { this.mode = 'look'; this.t = 0; } }
        speed = HUNT.rush; if (f.step(dt, speed) && !sees) this.lost += dt * 2; if (sees && d < HUNT.reach) { this.mode = 'raise'; this.t = 0; this.hitDone = false; w.audio.gasp(this.x, this.zz, 1.3); w.audio.speak(this.z, 'attack'); w.caption('It lifts its arms to hit her', this.x, this.zz); }
        else if (this.lost > (this.relentless ? 8 : this.hunted > 25 ? 1 : 5)) { if (this.hunted > 25 && !this.relentless) this.leave(); else { this.mode = 'look'; this.t = 0; } } break;
      case 'raise': f.face(m.x, m.z, dt * (this.t < HUNT.windup - 0.3 ? 5 : 0)); if (this.t >= HUNT.windup && !this.hitDone) { this.hitDone = true; w.audio.slam(this.x, this.zz); if (d < HUNT.land && !m.hidden && w.sees(this.x, this.zz)) w.hurt(HUNT.damage, this.x, this.zz); } if (this.t > HUNT.windup + 0.35) { this.mode = 'jam'; this.t = 0; } break;
      case 'jam': if (this.t > HUNT.jam) { this.mode = 'chase'; this.lost = this.saw > 4 ? 4 : 0; this.think = 0; } break;
      case 'pull': if (!m.hidden) { this.mode = 'chase'; this.saw = 0; break; } if (d > 1.7 && f.path && !f.step(dt, speed = HUNT.rush)) { this.t = 0; break; } f.face(m.x, m.z, dt * 6); if (this.t > 0.5 && this.t - dt <= 0.5) w.audio.pound(this.x, this.zz); if (this.t > 2) { w.dragged(HUNT.damage); this.mode = 'jam'; this.t = 0; } break;
    }
    this.pose(dt, speed);
  }
  /** Walk it somewhere for a scene. */
  stage(dt: number, x: number, z: number, yaw: number, up = 0) { const s = apart(this.feet, x, z) / Math.max(dt, 1e-3); this.feet.x = x; this.feet.z = z; this.feet.yaw = yaw; this.feet.pace = s; this.pose(dt, s, up); }
  private pose(dt: number, _speed: number, up = -1) {
    const f = this.feet, w = this.w, door = w.hosp.doors.some((o) => Math.hypot(o.x - f.x, o.z - f.z) < 1.2), sin = Math.sin(f.yaw), cos = Math.cos(f.yaw), raise = up >= 0 ? up : this.mode === 'raise' ? (this.t < HUNT.windup - 0.18 ? Math.min(1, this.t / 0.5) : -0.35) : 0;
    this.fold += ((door ? 0.66 : 1) - this.fold) * Math.min(1, dt * 5); this.lift += (raise - this.lift) * Math.min(1, dt * (raise < 0 ? 24 : 9)); this.lurch = Math.max(0, this.lurch - dt * 1.4);
    // It pushes, and then the frame coasts: the wheel cries once for every push.
    this.rolled += f.pace * dt; const every = 0.62; if (this.rolled > every) { this.rolled -= every; w.audio.squeak(f.x, f.z, Math.min(1, f.pace / HUNT.rush)); if (f.pace > 1.6) w.audio.play('crumple', f.x, f.z, { gain: 0.25, max: 16, spare: 6 }); }
    const t = performance.now() / 1000, shake = Math.sin(t * 7) * 0.012 + Math.sin(t * 31) * 0.03 * this.lurch, jam = this.mode === 'jam' ? 1 : 0;
    this.frame.visible = true; this.frame.position.set(f.x + sin * 0.2, 0, f.z + cos * 0.2); this.frame.rotation.set(0.05 + shake - 0.2 * Math.max(0, this.lift) + 0.34 * Math.max(0, -this.lift), f.yaw, jam * 0.09 + shake, 'YXZ'); this.frame.scale.set(this.fold, 1, 1); this.frame.updateMatrixWorld();
    const z = this.z, any = z as unknown as { stage: Zombie['stage'] }; any.stage(dt, w.stand, f.x - sin * 0.32, f.z - cos * 0.32, f.yaw, f.pace > 0.1 ? 'walk' : 'idle');
    const bend = 0.82 - 0.6 * Math.max(0, this.lift); z.group.rotation.x = 0; z.upper.rotation.x = bend; z.upper.rotation.z = 0.12 + shake * 2; z.head.rotation.set(-bend * 0.75 + 0.1 * Math.sin(t * 1.7), 0.35 * Math.sin(t * 0.6), 0.5);
    z.armL.rotation.set(-1.75 - 1.05 * this.lift - bend * 0.35, 0, 0.35); z.armR.rotation.set(-1.95 - 0.95 * this.lift - bend * 0.35, 0, -0.42);
  }
}
/** Where its rounds take it. */
const STOPS = [[8, 1.6], [20, 1.6], [32, 1.6], [3.4, 7], [14.1, 7], [26.5, 7], [6, 12], [14, 12], [20, 12], [27, 12], [35, 12], [15.5, 18.5], [24.5, 18.5], [6, 25], [15.5, 25], [24.5, 25], [35, 25], [14.5, 30], [22.5, 30], [8, 34.5], [16, 34.5], [27, 34.4]].map(([x, z]) => at(x, z));

export type DeadMode = 'lie' | 'rise' | 'idle' | 'wander' | 'go' | 'chase' | 'grab' | 'stun' | 'down' | 'dead' | 'pane' | 'busy';
export class Dead {
  mode: DeadMode; feet: Mover; z: Zombie; hp: number; blind: boolean; key: string; t = 0; private home: Pt; private spot: Pt; private think = 0; private seen = 0; private downs = 0; private wake = 0; private groan = 3; private push = 0;
  constructor(private w: Ward, key: string, x: number, z: number, yaw: number, mode: DeadMode, look: Person | 'blind' | 'jacket' | 'green' | 'gown') {
    this.key = key; this.blind = look === 'blind'; this.mode = mode; this.home = this.spot = { x, z }; this.hp = this.blind ? 150 : 120;
    this.z = look === 'blind' ? new Zombie('listener', x, z, rnd) : Zombie.wearing('driver', x, z, rnd, typeof look === 'string' ? stranger(look) : look);
    this.feet = new Mover(w, x, z, yaw, 0.28, this.blind ? 0.7 : 2.2, undefined, (d) => d.room === 'H'); this.z.x = x; this.z.z = z; this.z.yaw = yaw; this.z.stage(1 / 60, w.stand, x, z, yaw, 'idle'); if (mode === 'lie') this.z.lie();
  }
  get x() { return this.feet.x; } get zz() { return this.feet.z; } get up() { return this.mode !== 'lie' && this.mode !== 'down' && this.mode !== 'dead'; }
  /** Can it do anything to anybody just now? */
  get loose() { return this.up && this.mode !== 'pane'; }
  hear(x: number, z: number, r: number) {
    const d = apart(this.feet, x, z), a = roomAt(x, z)?.id, b = roomAt(this.x, this.zz)?.id, shut = a !== b && [a, b].some((q) => q && !HALLS.has(q) && !this.w.hosp.doors.some((o) => o.room === q && o.open)); if (d > (shut ? r / 2 : r) * (this.blind ? 1 : 0.65)) return;
    if (this.mode === 'lie') { if (d < 3) this.rise(); return; } if (this.mode === 'busy' && d < 7 || this.mode === 'idle' || this.mode === 'wander' || this.mode === 'go' || (this.blind && this.mode === 'chase')) { if (this.feet.go(x, z)) { this.spot = { x, z }; if (this.blind && r > 3) { this.mode = 'chase'; this.t = 0; this.w.audio.speak(this.z, 'alert'); } else if (this.mode !== 'chase') this.mode = 'go'; } }
  }
  rise() { if (this.mode !== 'lie' && this.mode !== 'down') return; this.mode = 'rise'; this.t = 0; (this.z as unknown as { getUp(): void }).getUp(); this.w.audio.gasp(this.x, this.zz, 1.2); }
  hit(dmg: number, head: boolean): 'dead' | 'down' | '' {
    if (this.mode === 'dead') return ''; this.z.flinch = 1; if (head) this.z.snapHead(); this.hp -= dmg;
    if (this.mode === 'down' || this.mode === 'lie') { this.mode = 'dead'; this.w.audio.wound(this.z, 'pistol', head, true); return 'dead'; }
    if (this.hp > 0) { this.w.audio.wound(this.z, 'pistol', head, false); if (this.mode !== 'pane') { this.mode = 'stun'; this.t = 1.6 - 0.9; } return ''; }
    const sure = head || this.downs > 0 || this.blind; this.w.audio.wound(this.z, 'pistol', head, true); this.z.deadT = 0; this.t = 0; this.downs++; this.wake = 22 + rnd() * 22; this.mode = sure ? 'dead' : 'down'; this.hp = 70; return sure ? 'dead' : 'down';
  }
  shoved(secs: number) { this.mode = 'stun'; this.t = 1.6 - secs; const m = this.w.me, d = apart(this.feet, m.x, m.z) || 1, out = { x: 0, z: 0 }; this.w.collide(this.x + (this.x - m.x) / d * 0.7, this.zz + (this.zz - m.z) / d * 0.7, 0.3, out); this.feet.x = out.x; this.feet.z = out.z; this.z.flinch = 1; }

  update(dt: number) {
    const w = this.w, m = w.me, f = this.feet, z = this.z, d = apart(f, m.x, m.z); this.t += dt; z.flinch = Math.max(0, z.flinch - dt * 3);
    if (this.mode === 'lie') { if (d < 1.15 && !m.dead && !m.crouch) this.rise(); return; }
    if (this.mode === 'down' || this.mode === 'dead') { if (z.deadT < 1.3) z.stage(dt, w.stand, f.x, f.z, f.yaw, 'thrown', 0); if (this.mode === 'down') { z.deadT += z.deadT < 1.3 ? 0 : dt; if (this.t > this.wake) this.rise(); } return; }
    if (this.mode === 'rise') { z.stateT += dt; (z as unknown as { animate(dt: number): void }).animate(dt); if (this.t > 1.5) { (z as unknown as { from: unknown[] }).from = []; z.sink = 0; z.state = 'chase'; this.mode = 'chase'; this.t = 0; w.audio.speak(z, 'alert'); } return; }
    if ((this.groan -= dt) < 0) { this.groan = 4 + rnd() * 6; w.audio.murmur(z, this.mode === 'chase' ? 'chase' : 'idle'); }
    let mood: Parameters<Zombie['stage']>[5] = 'idle', speed = 0;
    if (this.mode === 'pane') {
      // Behind the glass. It knows when somebody stands on the other side of it.
      if (d < 4.5) { f.face(m.x, m.z, dt * 3); if ((this.push -= dt) < 0) { this.push = 0.9 + rnd() * 1.8; w.audio.pound(f.x, f.z, 0.8); this.think = 0.45; } } this.think -= dt; z.stage(dt, w.stand, f.x, f.z, f.yaw, this.think > 0 ? 'bite' : 'idle'); return;
    }
    if (this.mode === 'busy') { z.stage(dt, w.stand, f.x, f.z, f.yaw, 'bite'); if (!m.crouch && d < 2 || d < 0.8) { this.mode = 'chase'; this.t = 0; w.audio.speak(z, 'alert'); } return; }
    // Eyes for those who still have them: a wide, short look. Slower to notice somebody low down.
    let off = Math.atan2(m.x - f.x, m.z - f.z) - f.yaw; off -= Math.round(off / (Math.PI * 2)) * Math.PI * 2;
    const sees = !this.blind && !m.hidden && !m.dead && d < (m.crouch ? 4 : 8) && (Math.abs(off) < 1.1 || d < 1.2) && w.sees(f.x, f.z); this.seen = sees ? this.seen + dt : Math.max(0, this.seen - dt);
    if (this.mode !== 'chase' && this.mode !== 'grab' && this.mode !== 'stun' && this.seen > 0.5) { this.mode = 'chase'; this.t = 0; w.audio.speak(z, 'alert'); }
    if (this.mode === 'stun') { if (this.t > 1.6) { this.mode = 'chase'; this.t = 0; } }
    else if (this.mode === 'idle') { if (this.t > 4) { const a = rnd() * 6.3, p = w.grid.free(this.home.x + Math.sin(a) * 3, this.home.z + Math.cos(a) * 3); if (roomAt(p.x, p.z)?.id === roomAt(this.home.x, this.home.z)?.id && f.go(p.x, p.z)) this.mode = 'wander'; this.t = 0; } }
    else if (this.mode === 'wander' || this.mode === 'go') { speed = this.blind ? 1 : this.mode === 'go' ? 1 : 0.55; mood = 'walk'; if (f.step(dt, speed) || this.t > 14) { this.mode = 'idle'; this.t = 0; f.stop(); } }
    else if (this.mode === 'chase') {
      mood = 'walk'; speed = this.blind ? 3.1 : 1.2;
      if (!this.blind && (this.think -= dt) <= 0) { this.think = 0.4; if (sees || this.t < 4) { this.spot = { x: m.x, z: m.z }; if (sees) this.t = 0; } if (!f.go(this.spot.x, this.spot.z)) { this.mode = 'idle'; this.t = 0; } }
      const done = f.step(dt, speed); if ((done && !sees) || this.t > 9) { this.mode = 'idle'; this.t = 0; f.stop(); }
    }
    if ((this.mode === 'chase' || (this.blind && this.mode !== 'stun' && d < 0.62)) && d < 0.98 && !m.hidden && !m.dead && m.safe <= 0 && w.sees(f.x, f.z)) { this.mode = 'grab'; this.t = 0; f.stop(); w.grabbed(this); }
    if (this.mode === 'grab') { mood = 'bite'; f.face(m.x, m.z, dt * 10); }
    z.stage(dt, w.stand, f.x, f.z, f.yaw, mood);
  }
  /** For the ones who are only there to be looked at. */
  static facing(id: string, x: number, z: number) { const q = room(id).rect; return Math.atan2((q[0] + q[2]) / 2 - x, (q[1] + q[3]) / 2 - z); }
}
