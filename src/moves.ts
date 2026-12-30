import * as THREE from 'three';
import type { Game } from './game';
import { HULK, type Zombie } from './zombies';
import type { Door } from './level';
import type { Pt } from './nav';
import { ACTS, flask } from './hands';
import { grenadeMesh } from './grenade';
import { Bile } from './monsters/bile';
import { rayBox } from './physics';
import { bring, floorAt, heightAt, inCondo, inCore, roofed, warp, HALLS, RISE } from './floors';

/** Everything the player can do besides shooting and swinging the pipe. Times are in ACTS and CHOP of src/hands.ts. */
export const KICK = { cost: 20, damage: 12, reach: 1.6, cos: Math.cos(50 * Math.PI / 180), push: 1.2, stagger: 0.75 };
export const DODGE = { cost: 25, time: 0.28, dist: 2.6, safe: 0.22, again: 0.8 };
export const FIRE = { max: 4, speed: 11.5, lift: 2.4, radius: 2.2, time: 6, zombie: 22, player: 10, after: 2, noise: 22 };
export const BANDAGE = { max: 3, heal: 35, fraction: 0.25 };
export const MEDKIT = { cost: 3, max: 3 };
export const GRENADE = { radius: 4, damage: 200, self: 60, noise: 38, max: 3 };
export const AXE = { damage: 70, reach: 2.2, cost: 22, targets: 2 };
export const SNEAK = { reach: 1.5, back: -0.5 };
/**
 * Held by a Walker. It bites at once, again after `second`, and hardest when it has had its `time`. Every press of E is a push, and `pushes` of them
 * in time break the grip. A kick, or any hit that staggers or kills it, does so at once.
 */
export const GRAB = { time: 1.6, second: 0.85, bites: [5, 4, 13], pushes: 5, slack: 0.9, again: 7, off: 0.98 };
/** Too big to be thrown about or to burn well: The Super, and anything else as tough. */
export const huge = (z: Zombie) => z.maxHp > 400;

interface Flask { x: number; y: number; z: number; vx: number; vy: number; vz: number; t: number; side: Pt; mesh: THREE.Group; grenade: boolean }
interface Fire { x: number; z: number; t: number; look: number; crack: number; spots: { x: number; y: number; z: number; far: number; seed: number }[] }

export class Moves {
  flasks: Flask[] = [];
  fires: Fire[] = [];
  victim: Zombie | null = null;
  private scorch = 0; private glow = 0; private clock = 0;
  private spare: THREE.Group[] = [];
  private usingKit = false;
  private v = new THREE.Vector3(); private pt: Pt = { x: 0, z: 0 };

  /** What the bilge leaves about. */
  bile: Bile;
  /** The Walker that has hold of the player. `push` goes from 0 to 1. */
  grip: { z: Zombie; t: number; push: number } | null = null;
  /** The last one that lunged: nobody else does while it is at it. */
  lunger: Zombie | null = null;
  /** Set this while a scene plays that must not be broken into. */
  noGrab = false;
  private grabCd = 0;

  constructor(private g: Game) { this.bile = new Bile(g); }

  // ---- held by one of them -----------------------------------------------------------
  /** May a Walker try to catch hold of the player now? One at a time, and never one after the other. */
  mayGrab() {
    const p = this.g.player, l = this.lunger;
    return this.free && !p.god && !this.noGrab && !this.g.bag && !this.g.acts.card && !this.grip && this.grabCd <= 0 && p.act !== 'takedown' && p.dodgeT <= 0 && !(l && l.state === 'lunge' && !l.removed);
  }
  heldBy(z: Zombie) { return this.grip?.z === z; }
  /** Two hands on the player's collar. False if they were not to be had after all. */
  seize(z: Zombie): boolean {
    const { g } = this, p = g.player;
    this.lunger = null;
    if (!this.mayGrab()) return false;
    this.interrupt(); if (p.act !== 'kick') p.act = null;
    p.reloadT = 0; p.auto = null; p.vx = p.vz = 0; p.held = true;
    this.grip = { z, t: 0, push: 0 };
    g.audio.speak(z, 'attack'); g.audio.cloth(true);
    g.damagePlayer(GRAB.bites[0], z.x, z.z);
    return true;
  }
  /** One press. True if there was anything to push against. */
  struggle(): boolean {
    const q = this.grip, { g } = this; if (!q) return false;
    q.push += 1 / GRAB.pushes; g.audio.cloth();
    g.player.shake = Math.min(1.2, g.player.shake + 0.12);
    if (q.push > 0.999) this.breakFree(1.2, 0.9);
    return true;
  }
  /** Pushed off, or done with: it stumbles back either way. */
  private breakFree(push: number, stagger: number) {
    const q = this.grip!, { g } = this, p = g.player, dx = q.z.x - p.x, dz = q.z.z - p.z, d = Math.hypot(dx, dz) || 1;
    this.letGo();
    q.z.knock(dx / d * push, dz / d * push, stagger); g.audio.kickLand();
  }
  private letGo() { this.grip = null; this.g.player.held = false; this.grabCd = GRAB.again; }
  private hang(dt: number) {
    this.grabCd = Math.max(0, this.grabCd - dt);
    const q = this.grip, { g } = this, p = g.player; if (!q) return;
    if (q.z.state !== 'bite' || q.z.removed || p.dead) { this.letGo(); return; }
    const was = q.t; q.t += dt; q.push = Math.max(0, q.push - dt / GRAB.slack * 0.25);
    const dx = q.z.x - p.x, dz = q.z.z - p.z, d = Math.hypot(dx, dz) || 1, k = 1 - Math.exp(-12 * dt);
    // Face to face. With reduced motion the view stays where the player points it.
    if (p.tiltEnabled) {
      const want = Math.atan2(-dx, -dz);
      p.yaw += Math.atan2(Math.sin(want - p.yaw), Math.cos(want - p.yaw)) * k; p.pitch += (-0.13 + 0.03 * Math.sin(q.t * 13) - p.pitch) * k;
    }
    q.z.close(p.x + dx / d * GRAB.off, p.z + dz / d * GRAB.off, k, g);
    if (was < GRAB.second && q.t >= GRAB.second) { g.audio.speak(q.z, 'attack'); g.damagePlayer(GRAB.bites[1], q.z.x, q.z.z); }
    if (this.grip && q.t >= GRAB.time) { g.damagePlayer(GRAB.bites[2], q.z.x, q.z.z); if (this.grip) this.breakFree(0.5, 0.35); }
  }

  /** Is the player in a position to start anything at all? */
  private get free() { const g = this.g; return g.phase === 'playing' && !g.cover.on && !g.player.dead && !g.talk && !g.note && !g.upgradePending; }
  /** A bandage may be broken off for something else, but nothing else is interrupted. */
  private get ready() { const p = this.g.player; return this.free && (!p.act || p.act === 'wrap') && p.swingT <= 0 && p.dodgeT <= 0; }
  /** Hands or feet are committed: a click waits until they are done. */
  get busy() { const a = this.g.player.act; return a !== null && a !== 'wrap'; }

  // ---- starting ------------------------------------------------------------------
  kick(): boolean {
    const { g } = this, p = g.player;
    if (this.grip && p.stamina < KICK.cost) return this.struggle();
    if (!this.ready || p.stamina < KICK.cost) return false;
    p.begin('kick'); p.useStamina(KICK.cost);
    g.audio.kickSwing();
    return true;
  }
  dodge(): boolean {
    const { g } = this, p = g.player;
    if (this.grip) return this.struggle();
    if (!this.free || p.act === 'kick' || p.act === 'takedown' || p.auto || p.dodgeT > 0 || p.dodgeCd > 0 || p.stamina < DODGE.cost) return false;
    this.interrupt();
    p.startDodge(); p.useStamina(DODGE.cost);
    g.audio.dodge();
    g.emitNoise(p.x, p.z, 5);
    return true;
  }
  throwBottle(): boolean {
    const { g } = this, p = g.player;
    if (g.ride.on) { g.say('You can\'t throw fire in here. Everybody would burn.', 2.5); return false; }
    if (!this.ready || this.grip) return false;
    if (p.bottles <= 0) { g.say('No fire bottles.', 1.5); return false; }
    p.reloadT = 0; p.throwingGrenade = false;
    p.begin('throw');
    g.audio.lightRag();
    return true;
  }
  grenade(): boolean {
    const { g } = this, p = g.player;
    if (g.ride.on) { if (p.soldier) g.say('You can\'t throw a grenade in here. It would kill everybody on the bus.', 2.5); return false; }
    if (!p.soldier || !this.ready || this.grip || g.bag || g.cinema.on || g.acts.card) return false;
    if (p.grenades <= 0) { g.say('No grenades.', 1.5); return false; }
    p.reloadT = 0; p.throwingGrenade = true;
    p.begin('throw');
    return true;
  }
  craftKit(): boolean {
    const { g } = this, p = g.player;
    if (!p.soldier || !this.ready || p.act || this.grip || g.cinema.on || g.acts.card) return false;
    if (p.bandages < MEDKIT.cost) { g.say('You need three bandages.', 1.5); return false; }
    if (p.medkits >= MEDKIT.max) { g.say('No room for another medkit.', 1.5); return false; }
    p.bandages -= MEDKIT.cost; p.medkits++;
    g.audio.cloth(); g.got('Medkit');
    return true;
  }
  bandage() { return this.wrap(false); }
  useKit() { return this.g.player.soldier && this.wrap(true); }
  private wrap(kit: boolean): boolean {
    const { g } = this, p = g.player;
    if (!this.ready || p.act || this.grip || g.cinema.on || g.acts.card) return false;
    if ((kit ? p.medkits : p.bandages) <= 0) { g.say(kit ? 'No medkits.' : 'No bandages.', 1.5); return false; }
    if (p.health >= p.maxHealth) { g.say('You are not hurt.', 1.5); return false; }
    this.usingKit = kit;
    p.reloadT = 0;
    p.begin('wrap');
    g.audio.cloth(); g.audio.own(kit ? 'zip' : 'wrap', 0.7, 0.12); if (kit) g.audio.own('wrap', 0.6, 0.9);
    return true;
  }
  /** The little bell from 4C. It is loud, and only one of them will do anything but come to it. */
  ring(): boolean {
    const { g } = this, p = g.player;
    if (!g.items.has('bell') || !this.ready || p.act || this.grip || g.bag || g.ride.on || g.cinema.on || g.acts.card) return false;
    p.reloadT = 0; p.begin('ring');
    return true;
  }
  takedown(z: Zombie): boolean {
    const p = this.g.player;
    if (!this.ready || !this.unaware(z)) return false;
    this.interrupt();
    p.reloadT = 0; p.vx = p.vz = 0; p.auto = null;
    p.begin('takedown'); this.victim = z;
    this.g.audio.cloth();
    return true;
  }
  /** A bandage comes to nothing when the player is hurt or does something else. It is not used up. */
  interrupt() { const p = this.g.player; if (p.act === 'wrap') p.act = null; }
  /** Drop everything: a talk has begun, or the run is over. */
  stop() { this.g.player.act = null; this.victim = null; if (this.grip) this.letGo(); }

  // ---- the silent one --------------------------------------------------------------
  private unaware(z: Zombie) { return (z.type === 'walker' || z.type === 'runner') && !z.alerted && z.state !== 'dead' && z.state !== 'stagger' && z.state !== 'rise' && !z.still && !z.removed; }
  /** Somebody within reach whose back is turned, and how squarely the player faces them. */
  private behind(): { z: Zombie; dot: number } | null {
    const { g } = this, p = g.player, fx = -Math.sin(p.yaw), fz = -Math.cos(p.yaw);
    let best: Zombie | null = null, dot = 0.75;
    for (const z of g.zombies) {
      const dx = z.x - p.x, dz = z.z - p.z, d = Math.hypot(dx, dz) || 1;
      if (d > SNEAK.reach || !this.unaware(z)) continue;
      const face = (dx * fx + dz * fz) / d;
      if (face <= dot || (-dx * Math.sin(z.yaw) - dz * Math.cos(z.yaw)) / d > SNEAK.back || g.sightBlocked(p.x, p.z, z.x, z.z)) continue;
      best = z; dot = face;
    }
    return best && { z: best, dot };
  }
  /** Whom E would take down, unless the player is clearly looking at something else that E is for. */
  sneakTarget(other: Pt | null): Zombie | null {
    if (!this.ready || this.g.player.act || this.grip) return null;
    const it = this.behind();
    if (!it || !other) return it && it.z;
    const p = this.g.player, dx = other.x - p.x, dz = other.z - p.z, d = Math.hypot(dx, dz) || 1;
    return (-dx * Math.sin(p.yaw) - dz * Math.cos(p.yaw)) / d >= Math.max(0.85, it.dot) ? null : it.z;
  }

  // ---- blows --------------------------------------------------------------------------
  /** Everybody in front of the player within `reach` of their skin, nearest first. */
  fan(reach: number, cos: number) {
    const { g } = this, p = g.player, fx = -Math.sin(p.yaw), fz = -Math.cos(p.yaw), out: { z: Zombie; dx: number; dz: number; d: number }[] = [];
    for (const z of g.zombies) {
      if (z.state === 'dead' || z.hidden) continue;
      const by = bring(p, z), dx = z.x + by.x - p.x, dz = z.z + by.z - p.z, d = Math.hypot(dx, dz);
      if (d > reach + z.radius || (d > 0.6 && (dx * fx + dz * fz) / d < cos) || g.sightBlocked(p.x, p.z, p.x + dx, p.z + dz)) continue;
      out.push({ z, dx: dx / (d || 1), dz: dz / (d || 1), d });
    }
    return out.sort((a, b) => a.d - b.d);
  }

  private landKick() {
    const { g } = this, p = g.player;
    if (g.ride.on) { if (g.ride.swing(KICK.reach, KICK.cos, true)) { g.audio.kickLand(); p.shake = Math.min(1.2, p.shake + 0.4); } return; }
    const hit = this.fan(KICK.reach, KICK.cos);
    for (const { z, dx, dz } of hit) {
      g.bleed(z, z.x - dx * 0.25, heightAt(z.x, z.z) + 0.95 * z.scale * z.lift, z.z - dz * 0.25, dx, dz, 0.2);
      g.hurtZombie(z, KICK.damage * p.damageScale, false, 'kick');
      if (huge(z) || z.state === 'flee') continue;
      const k = z.maxHp > 150 ? 0.5 : 1;
      z.knock(dx * KICK.push * k, dz * KICK.push * k, KICK.stagger * k);
    }
    const door = this.doorAhead();
    if (door && g.setDoor(door, true)) {
      g.audio.bang(door.x, door.z); g.audio.crash(door.x, door.z);
      g.vfx.dust(door.x, 0.9, door.z, 12); g.vfx.splinters(door.x, 1, door.z, 5);
      g.emitNoise(door.x, door.z, 14);
    } else if (!hit.length) return;
    g.audio.kickLand();
    p.shake = Math.min(1.2, p.shake + 0.4);
    g.emitNoise(p.x, p.z, 8);
  }
  /** A shut door within reach of the boot that nothing but its latch holds. */
  private doorAhead(): Door | null {
    const { g } = this, p = g.player, fx = -Math.sin(p.yaw), fz = -Math.cos(p.yaw);
    let best: Door | null = null, bd = 1.7;
    for (const d of g.level.doors) {
      if (d.open || d.locked || d.barricaded) continue;
      const b = d.box, dx = Math.max(b.minX, Math.min(b.maxX, p.x)) - p.x, dz = Math.max(b.minZ, Math.min(b.maxZ, p.z)) - p.z, dist = Math.hypot(dx, dz);
      if (dist < bd && (dx * fx + dz * fz) / (dist || 1) > 0.7) { best = d; bd = dist; }
    }
    return best;
  }

  /** The axe comes down on the two nearest. */
  chop() {
    const { g } = this, p = g.player;
    if (g.ride.on) { if (g.ride.swing(AXE.reach, 0.6)) { g.audio.axeHit(); p.shake = Math.min(1.2, p.shake + 0.5); } return; }
    const hit = this.fan(AXE.reach, 0.6).slice(0, AXE.targets);
    if (!hit.length) return;
    for (const { z, dx, dz } of hit) {
      g.bleed(z, z.x - dx * 0.25, heightAt(z.x, z.z) + 1.4 * z.scale * z.lift, z.z - dz * 0.25, dx * 0.7, dz * 0.7, 1.6);
      g.hurtZombie(z, AXE.damage * p.damageScale * (z.exposed ? HULK.melee : z.type === 'armor' ? HULK.weak : 1), false, 'axe');
    }
    g.audio.axeHit();
    p.shake = Math.min(1.2, p.shake + 0.5);
    g.emitNoise(p.x, p.z, 9);
  }

  // ---- each frame ------------------------------------------------------------------------
  update(dt: number) {
    const p = this.g.player;
    this.clock += dt;
    if (p.act) {
      const was = p.actT, { time, at } = ACTS[p.act], now = p.actT = was + dt, lands = was < at && now >= at;
      if (p.act === 'kick') { if (lands) this.landKick(); }
      else if (p.act === 'throw') { if (lands) this.release(); }
      else if (p.act === 'ring') { if (lands) this.g.ringBell(); }
      else if (p.act === 'wrap') {
        for (const t of [0.75, 1.1, 1.45, 1.85]) if (was < t && now >= t) this.g.audio.cloth(t > 1.8);
        if (lands) this.healed();
      } else this.hold(dt, now, lands);
      if (now >= time) { p.act = null; this.victim = null; }
    }
    this.hang(dt);
    this.fly(dt);
    this.burn(dt);
    this.bile.update(dt);
  }

  private healed() {
    const { g } = this, p = g.player, was = p.health;
    if (was >= p.maxHealth) return;
    if (this.usingKit) { p.medkits--; p.health = p.maxHealth; }
    else { p.bandages--; p.health = Math.min(p.maxHealth, was + (p.soldier ? p.maxHealth * BANDAGE.fraction : BANDAGE.heal)); }
    g.got(`Health +${Math.round(p.health - was)}`);
  }

  /** Keep the two of them together, turn the view to the back of the neck, and finish it. */
  private hold(dt: number, t: number, lands: boolean) {
    const { g } = this, p = g.player, z = this.victim, k = 1 - Math.exp(-14 * dt);
    if (!z) return;
    if (z.state === 'dead' || z.removed) { this.victim = null; return; }
    const dx = z.x - p.x, dz = z.z - p.z, want = Math.atan2(-dx, -dz);
    p.yaw += Math.atan2(Math.sin(want - p.yaw), Math.cos(want - p.yaw)) * k; p.pitch += (-0.1 - p.pitch) * k;
    z.grip(p.x - Math.sin(p.yaw) * 0.92, p.z - Math.cos(p.yaw) * 0.92, p.yaw + Math.PI, k, Math.min(1, t / 0.25), g);
    if (!lands) return;
    g.audio.snap();
    p.shake = Math.min(1.2, p.shake + 0.25);
    g.hurtZombie(z, 1e9, false, 'quiet');
    g.emitNoise(p.x, p.z, 1.2);
    this.victim = null;
  }

  // ---- fire bottles and impact grenades ------------------------------------------------------
  private flaskMesh(grenade: boolean) {
    const m = grenade ? grenadeMesh() : flask(); m.scale.setScalar(0.8);
    this.g.scene.add(m);
    return m;
  }
  private release() {
    const { g } = this, p = g.player, d = p.forward(this.v);
    const grenade = p.throwingGrenade;
    if (grenade) p.grenades--; else p.bottles--;
    g.audio.toss();
    const mesh = grenade ? this.flaskMesh(true) : this.spare.pop() ?? this.flaskMesh(false);
    mesh.visible = true;
    // It flies from the eye, where nothing can be in the way, and is drawn coming in from the left hand.
    this.flasks.push({ x: p.x, y: p.eyeY, z: p.z, vx: d.x * FIRE.speed + p.vx * 0.4, vy: d.y * FIRE.speed + FIRE.lift, vz: d.z * FIRE.speed + p.vz * 0.4, t: 0, side: { x: -Math.cos(p.yaw), z: Math.sin(p.yaw) }, mesh, grenade });
  }

  private fly(dt: number) {
    const { g } = this;
    for (let i = this.flasks.length - 1; i >= 0; i--) {
      const f = this.flasks[i], len = Math.hypot(f.vx, f.vy, f.vz), step = len * dt, ux = f.vx / len, uy = f.vy / len, uz = f.vz / len;
      let near = step + 0.05, hit = false;
      const meet = (t: number) => { if (t < near) { near = t; hit = true; } };
      for (const b of g.level.colliders) if (Math.abs((b.minX + b.maxX) / 2 - f.x) < (b.maxX - b.minX) / 2 + 1 && Math.abs((b.minZ + b.maxZ) / 2 - f.z) < (b.maxZ - b.minZ) / 2 + 1) meet(rayBox(f.x, f.y, f.z, ux, uy, uz, b));
      for (const d of g.level.doors) if (!d.open || d.barricaded || d.openAmt <= 0.5) meet(rayBox(f.x, f.y, f.z, ux, uy, uz, d.box));
      for (const z of g.zombies) {
        if (z.state === 'dead' || z.hidden || Math.abs(z.x - f.x) > 1.5 || Math.abs(z.z - f.z) > 1.5) continue;
        const r = z.radius + 0.05, y = heightAt(z.x, z.z);
        meet(rayBox(f.x, f.y, f.z, ux, uy, uz, { minX: z.x - r, maxX: z.x + r, minY: y, maxY: y + (z.low ? 0.9 : 1.85) * z.scale, minZ: z.z - r, maxZ: z.z + r }));
      }
      const go = hit ? Math.max(0, near - 0.12) : step, ox = f.x, floor = floorAt(f.x, f.z);
      f.x += ux * go; f.y += uy * go; f.z += uz * go; f.vy -= 9.8 * dt; f.t += dt;
      this.pt.x = f.x; this.pt.z = f.z;
      if (warp(this.pt, ox)) { f.x = this.pt.x; f.z = this.pt.z; f.y -= (floorAt(f.x, f.z) - floor) * RISE; }
      const ground = heightAt(f.x, f.z), roof = f.x < 140 && inCondo(f.x, f.z) && !inCore(f.x, f.z);
      if ((roof && f.y > 2.8 || roofed(f.x, f.z) && f.y > HALLS.high - 0.2) && f.vy > 0) hit = true;
      if (f.y < ground + 0.06) { f.y = ground + 0.06; hit = true; }
      if (hit || f.t > 4) {
        f.mesh.visible = false; this.flasks.splice(i, 1);
        if (f.grenade) this.detonate(f);
        else { this.spare.push(f.mesh); this.smash(f.x, f.y, f.z); }
        continue;
      }
      const by = bring(g.player, f), k = Math.max(0, 1 - f.t / 0.25);
      f.mesh.position.set(f.x + by.x + f.side.x * 0.16 * k, f.y + by.y - 0.06 * k, f.z + by.z + f.side.z * 0.16 * k);
      f.mesh.rotation.set(f.t * 9, Math.atan2(f.vx, f.vz), 0);
      if (f.grenade) continue;
      for (let n = 0; n < 2; n++) g.vfx.flame(f.mesh.position.x, f.mesh.position.y + 0.02, f.mesh.position.z, 0.07 - n * 0.03, 0.26 - n * 0.1, 0.9, Math.atan2(-f.vx, -f.vz), n);
      if (f.t > 0.2 && Math.random() < 0.5) g.vfx.embers(f.mesh.position.x, f.mesh.position.y, f.mesh.position.z, 1);
    }
  }

  private detonate(f: Flask) {
    const { g } = this, p = g.player, { x, y, z } = f;
    g.audio.boom(x, z); g.emitNoise(x, z, GRENADE.noise, true);
    for (const k of g.people) k.startle(x, z);
    const by = bring(p, f), fx = x + by.x, fy = y + by.y, fz = z + by.z;
    g.vfx.glass(fx, fy, fz); g.vfx.dust(fx, fy, fz, 24);
    g.vfx.sparkle(fx, fy, fz, 4, 2, 0.35);
    const strength = (at: Pt) => {
      const off = bring(f, at), tx = at.x + off.x, tz = at.z + off.z;
      const d = Math.hypot(tx - x, heightAt(at.x, at.z) + off.y + 0.9 - y, tz - z);
      if (d >= GRENADE.radius || g.sightBlocked(x, z, tx, tz)) return 0;
      return 1 - (d / GRENADE.radius) ** 2;
    };
    for (const enemy of g.zombies) {
      if (enemy.state === 'dead' || enemy.hidden || enemy.removed) continue;
      const k = strength(enemy);
      if (k) { g.hurtZombie(enemy, GRENADE.damage * k, false, 'grenade'); enemy.kind?.heeds?.(enemy, x, z, g); }
    }
    const self = strength(p);
    if (self) g.damagePlayer(GRENADE.self * self, fx, fz, true);
  }

  /** Glass everywhere, and the floor below catches. */
  smash(x: number, y: number, z: number) {
    const { g } = this;
    g.vfx.glass(x, y, z);
    g.audio.smash(x, z);
    g.emitNoise(x, z, FIRE.noise, true);
    for (const k of g.people) k.startle(x, z);
    const spots: Fire['spots'] = [], base = heightAt(x, z), N = 36;
    for (let i = 0; i < N; i++) {
      const far = Math.sqrt((i + 0.3) / N) * (FIRE.radius - 0.15), a = i * 2.39996 + Math.random() * 0.5, sx = x + Math.cos(a) * far, sz = z + Math.sin(a) * far;
      let sy = heightAt(sx, sz), shut = Math.abs(sy - base) > 0.7 || g.sightBlocked(x, z, sx, sz);
      // Low furniture burns on top. Nothing burns inside a cupboard.
      if (!shut) for (const b of g.level.colliders) if (sx > b.minX && sx < b.maxX && sz > b.minZ && sz < b.maxZ && b.minY < 1.4 && b.maxY > sy + 0.05) { if (b.maxY > 1.3) { shut = true; break; } sy = b.maxY; }
      if (!shut) spots.push({ x: sx, y: sy, z: sz, far, seed: Math.random() * 50 });
    }
    this.fires.push({ x, z, t: 0, look: 0, crack: 0, spots });
    if (this.fires.length > 5) this.fires.shift();
  }
  /** Is this point in the flames, on the same floor, with no wall between? */
  private inside(f: Fire, at: Pt) {
    const by = bring(f, at), x = at.x + by.x, z = at.z + by.z;
    return Math.hypot(x - f.x, z - f.z) <= FIRE.radius && !this.g.sightBlocked(f.x, f.z, x, z);
  }

  private burn(dt: number) {
    const { g } = this, p = g.player, vfx = g.vfx, t = this.clock;
    let hurt: Fire | null = null, bright: Fire | null = null, near = 14;
    for (let i = this.fires.length - 1; i >= 0; i--) {
      const f = this.fires[i];
      f.t += dt;
      if (f.t >= FIRE.time) { this.fires.splice(i, 1); continue; }
      f.look -= dt; f.crack -= dt;
      if (f.look <= 0) {
        f.look = 0.1;
        for (const z of g.zombies) if (z.state !== 'dead' && this.inside(f, z) && z.ignite(FIRE.after)) { g.audio.speak(z, 'hurt'); z.kind?.heeds?.(z, f.x, f.z, g); }
      }
      if (this.inside(f, p)) hurt = f;
      if (f.crack <= 0) { f.crack = 0.07 + Math.random() * 0.12; g.audio.crackle(f.x, f.z); }
      const by = bring(p, f), d = Math.hypot(f.x + by.x - p.x, f.z + by.z - p.z);
      if (d > 45 || (floorAt(f.x, f.z) !== floorAt(p.x, p.z) && !by.y)) continue;
      if (d < near) { near = d; bright = f; }
      // It spreads from the middle in a moment, and gutters from the edge at the end.
      const size = Math.min(1, f.t * 5), left = Math.min(1, (FIRE.time - f.t) / 1.3);
      for (const s of f.spots) {
        const k = Math.min(1, Math.max(0, size * 2.4 - s.far)) * Math.max(0, Math.min(1, left * 2.4 - s.far * 0.6));
        if (k <= 0.02) continue;
        const x = s.x + by.x, y = s.y + by.y, z = s.z + by.z;
        const beat = 0.72 + 0.2 * Math.sin(t * 9 + s.seed) + 0.16 * Math.sin(t * 17.3 + s.seed * 2.1), lean = 0.12 + 0.12 * Math.sin(t * 5 + s.seed), turn = s.seed + t * 0.8, tall = (1.2 - s.far * 0.3) * (0.62 + 0.38 * Math.sin(s.seed * 7)) * beat * k + 0.14 * k;
        vfx.flame(x, y - 0.02, z, 0.36 * k, 0.05, 0, s.seed, 1);
        vfx.flame(x, y, z, 0.17 * k, tall, lean, turn, 0);
        vfx.flame(x + Math.cos(s.seed) * 0.07, y, z + Math.sin(s.seed) * 0.07, 0.12 * k, tall * 0.6, -lean, turn + 2, 0);
      }
      if (Math.random() < dt * 26 * left && f.spots.length) { const s = f.spots[Math.floor(Math.random() * f.spots.length)]; vfx.embers(s.x + by.x, s.y + by.y + 0.5, s.z + by.z, 1); }
    }
    this.scorch = hurt ? this.scorch + dt : Math.max(0, this.scorch - dt);
    if (hurt && this.scorch >= 0.5) { this.scorch -= 0.5; g.damagePlayer(FIRE.player * 0.5, hurt.x, hurt.z, true); }

    for (const z of g.zombies) {
      if (z.burnT <= 0) continue;
      z.burnT -= dt;
      if (z.state === 'dead') { if (z.deadT > 1.1) z.burnT = 0; }
      else if ((z.burnAcc += dt) >= 0.5) { z.burnAcc -= 0.5; g.hurtZombie(z, FIRE.zombie * 0.5 * (huge(z) ? 1 / 3 : 1), false, 'burn'); }
      const by = bring(p, z);
      if (floorAt(z.x, z.z) !== floorAt(p.x, p.z) && !by.y) continue;
      const s = z.scale, low = z.state === 'dead' ? Math.max(0.2, 1 - z.deadT * 1.8) * (z.low ? 0.5 : 1) : z.lift, fade = Math.min(1, z.burnT * 2 + 0.15), y0 = heightAt(z.x, z.z) + by.y;
      for (let i = 0; i < 6; i++) {
        const a = i * 1.047 + z.id, r = (i < 4 ? 0.24 : 0.12) * s, y = y0 + (0.35 + i * 0.22) * s * low, beat = 0.75 + 0.25 * Math.sin(t * 14 + i * 2.3 + z.id);
        vfx.flame(z.x + by.x + Math.cos(a) * r, y, z.z + by.z + Math.sin(a) * r, 0.1 * s * fade, 0.5 * s * beat * fade, 0.15, a, i % 3 === 2 ? 1 : 0);
      }
      if (Math.random() < dt * 5) vfx.embers(z.x + by.x, y0 + 1.5 * s * low, z.z + by.z, 1);
    }

    // The lamp of the muzzle flash stands in the flames while nobody is firing, so no new light is ever needed.
    const want = bright ? 26 * Math.min(1, bright.t * 4, (FIRE.time - bright.t) / 1.3) * (g.sightBlocked(p.x, p.z, bright.x, bright.z) ? 0.35 : 1) : 0;
    this.glow += (want - this.glow) * Math.min(1, dt * 10);
    const lamp = p.muzzle;
    if (p.muzzleT > 0 || this.glow < 0.05 || !bright) lamp.position.set(0.2, -0.1, -0.8);
    else {
      const by = bring(p, bright);
      p.camera.updateMatrixWorld();
      p.camera.worldToLocal(lamp.position.set(bright.x + by.x, heightAt(bright.x, bright.z) + by.y + 1.1, bright.z + by.z));
      lamp.intensity = this.glow * (0.94 + 0.05 * Math.sin(t * 2.6));
    }
  }
}
