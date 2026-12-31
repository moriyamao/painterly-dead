import * as THREE from 'three';
import { mat, boxGeo, handheld, GB_NEAR, GB_FAR } from './materials';
import { SPAWNS } from './level';
import type { Pt } from './nav';
import { ACTS, CHOP, Hands, type Act } from './hands';
import { DODGE } from './moves';
import { heightAt, warp } from './floors';
import { GLOVE, Rifle, SLEEVE, elbow, knife, sleeve } from './soldier';

export const WALK = 5, SPRINT = 8, EYE = 1.65, PLAYER_R = 0.35;
// Ideal body-hit TTK vs a 100 HP walker, seconds from first input.
export const weapons = {
  pistol: { damage: 40, head: 2, cooldown: 0.22, magazine: 12, reload: 2.2, still: 0.001, moving: 0.023, ttk: 0.44 },
  m16: { damage: 36, head: 2, cooldown: 0.35, burst: 3, interval: 0.1, magazine: 30, reload: 2.4, still: 0.003, moving: 0.028, ttk: 0.2 },
  knife: { damage: 34, duration: 0.44, impact: 0.16, cost: 8, reach: 1.25, ttk: 1.04 },
  pipe: { damage: 25, duration: 0.6, impact: 0.22, cost: 15, reach: 2, ttk: 2.02 },
};
/** Pump shotgun: per pellet damage, full to `near` metres and nothing at `far`. */
/** How far round the head goes, in radians. */
export const LOOK_BACK = 2.85;
export const SHOTGUN = {
  pellets: 8, damage: 14, head: 1.6, cone: 3.2 * Math.PI / 180, near: 8, far: 18,
  tube: 5, pump: 0.85, shell: 0.55, noise: 32, push: 0.4, pushRange: 4,
  /** Brutes are thick enough to soak up most of the shot, and one blast never takes more than `bossCap` off The Super. */
  brute: 0.45, bossCap: 90,
};
export type WeaponId = 'pipe' | 'pistol' | 'shotgun' | 'axe' | 'm16' | 'knife';
export const MAG = weapons.pistol.magazine, RELOAD_T = weapons.pistol.reload, SWING_T = weapons.pipe.duration, SWING_COST = weapons.pipe.cost;

export type Collide = (x: number, z: number, r: number, out: Pt) => void;

export class Player {
  x = SPAWNS.player.x; z = SPAWNS.player.z; yaw = SPAWNS.player.yaw; pitch = 0;
  vx = 0; vz = 0; maxHealth = 100; magSize = MAG; reloadTime = RELOAD_T;
  damageScale = 1; speedScale = 1; regen = 15; damageAngle = 0;
  invertY = false; bobEnabled = true; kickEnabled = true; shakeScale = 1;
  eye = EYE;
  /** Held in one place above the ground, with something else in the hands: the balcony. It draws those hands itself. */
  perch: { y: number; pose: () => void } | null = null;
  /** Share of the usual turning speed, for a scope. */
  zoom = 1;
  /** Height underfoot: only the stairs differ from 0. */
  floorY = 0;
  get eyeY() { return this.floorY + this.eye; }
  health = 100; stamina = 100; staminaDelay = 0; exhausted = false;
  weapon: WeaponId = 'pistol';
  soldier = false; throwingGrenade = false;
  rifleMag = weapons.m16.magazine; rifleReserve = 30; burst = 0; burstT = 0;
  grenades = 0; medkits = 0;
  /** A soldier has room for the makings of a medkit. */
  get maxBandages() { return this.soldier ? 6 : 3; }
  /** What they flew in with. */
  equip() { this.soldier = true; this.weapon = 'm16'; this.rifleMag = weapons.m16.magazine; this.rifleReserve = 30; this.bandages = 2; this.grenades = 1; }
  /** Shells can be carried before the gun is found. */
  hasShotgun = false; tube = 0; shells = 0; private loadK = 0; private close = 0;
  mag = MAG; reserve = 24; reloadT = 0; fireCd = 0; swingT = 0; swingHit = true;
  hasAxe = false; bottles = 0; bandages = 0;
  /** What the arms or a leg are doing, and for how long. The rules are in src/moves.ts. */
  act: Act | null = null; actT = 0; dodgeT = 0; dodgeCd = 0; private dodgeX = 0; private dodgeZ = 0; private dodgeRoll = 0; private dodgePitch = 0;
  /** Somebody has hold of the player: no walking, and hardly any turning. */
  held = false;
  /** Share of the usual speed in what lies on the floor. */
  mire = 1;
  /** Off with reduced motion: the camera then stays level through a dodge. */
  tiltEnabled = true;
  boards = 0; fuel = 0; god = false; dead = false;
  damageFlash = 0; shake = 0; bob = 0; stepAcc = 0; recoil = 0; muzzleT = 0;
  moving = false; sprinting = false; stepped = false; crouching = false;
  sensitivity = 1; flashlightOn = true;
  keys: Record<string, boolean> = {};
  /** analog move from the touch stick: x strafe, y forward, each -1..1 */
  stick = { x: 0, y: 0 };
  auto: { path: Pt[]; i: number } | null = null;

  camera = new THREE.PerspectiveCamera(72, 16 / 9, GB_NEAR, GB_FAR);
  flashlight = new THREE.SpotLight(0xfff0d0, 120, 32, 0.6, 0.6, 1.5);
  muzzle = new THREE.PointLight(0xffc070, 0, 12, 1.5);
  vmPistol = new THREE.Group();
  vmPipe = new THREE.Group();
  vmShotgun = new THREE.Group();
  rifle = new Rifle(); vmKnife = knife();
  hands = new Hands();
  barrelTip = new THREE.Vector3();
  private pump = new THREE.Group(); private loadHand = new THREE.Group(); private casing!: THREE.Mesh;
  private tmp: Pt = { x: 0, z: 0 };

  constructor() {
    const cam = this.camera;
    cam.rotation.order = 'YXZ';
    this.flashlight.position.set(0.12, -0.08, -0.75);
    this.flashlight.target.position.set(0.05, -0.05, -2);
    cam.add(this.flashlight, this.flashlight.target, this.muzzle);
    this.muzzle.position.set(0.2, -0.1, -0.8);

    const metal = mat(0x30343a), grip = mat(0x4d3620);
    const slide = new THREE.Mesh(boxGeo(0.05, 0.065, 0.24), metal);
    const handle = new THREE.Mesh(boxGeo(0.045, 0.14, 0.06), grip);
    handle.position.set(0, -0.09, 0.08); handle.rotation.x = 0.25;
    const hand = new THREE.Mesh(boxGeo(0.09, 0.1, 0.12), mat(GLOVE));
    hand.position.set(0, -0.12, 0.1);
    const arm = new THREE.Mesh(boxGeo(0.09, 0.09, 0.4), mat(SLEEVE));
    arm.position.set(0.02, -0.16, 0.34);
    this.vmPistol.add(slide, handle, hand, arm);
    for (const [w, h, d, x, y, z, c] of [[0.052, 0.034, 0.2, 0, -0.026, 0.012, 0x23262b], [0.026, 0.026, 0.02, 0, 0.004, -0.126, 0x6a7178], [0.008, 0.018, 0.012, 0, 0.04, -0.105, 0xd9cfb4], [0.034, 0.016, 0.014, 0, 0.038, 0.105, 0x1b1d21], [0.01, 0.026, 0.06, 0.022, 0.018, -0.01, 0x7a828a]]) {
      const o = new THREE.Mesh(boxGeo(w, h, d), mat(c)); o.position.set(x, y, z); this.vmPistol.add(o);
    }
    for (let i = 0; i < 4; i++) { const o = new THREE.Mesh(boxGeo(0.053, 0.045, 0.006), mat(0x1b1d21)); o.position.set(0, 0.006, 0.062 + i * 0.014); this.vmPistol.add(o); }
    cam.add(this.vmPistol);

    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.8, 6), mat(0x8a8f96));
    pipe.position.y = 0.3;
    const joint = new THREE.Mesh(boxGeo(0.07, 0.07, 0.07), mat(0x8a4a2a));
    joint.position.y = 0.68;
    const hand2 = new THREE.Mesh(boxGeo(0.09, 0.12, 0.1), mat(GLOVE));
    hand2.position.y = -0.02;
    this.vmPipe.add(pipe, joint, hand2); sleeve(this.vmPipe);
    cam.add(this.vmPipe);
    this.buildShotgun();
    cam.add(this.vmShotgun, this.rifle.root, this.vmKnife, this.hands.root, this.hands.axe);
    handheld(cam);
    this.syncCamera(0);
  }

  /** Seconds for a fresh magazine in the rifle. */
  get rifleTime() { return weapons.m16.reload * this.reloadTime / RELOAD_T; }
  /** Seconds to push one shell in. The reload upgrade counts here too. */
  get shellTime() { return SHOTGUN.shell * this.reloadTime / RELOAD_T; }

  /** Long and heavy: steel over a walnut fore-end that slides, with the left hand on it. */
  private buildShotgun() {
    const steel = mat(0x464d56), worn = mat(0x69727b), wood = mat(0x8a5630), skin = mat(GLOVE), sleeve = mat(SLEEVE), red = mat(0xb02a1c), brass = mat(0xc79a3c);
    const part = (to: THREE.Group, m: THREE.Material, w: number, h: number, d: number, x: number, y: number, z: number, rx = 0, ry = 0) => {
      const o = new THREE.Mesh(boxGeo(w, h, d), m);
      o.position.set(x, y, z); o.rotation.set(rx, ry, 0); to.add(o);
      return o;
    };
    const tube = (r: number, len: number, m: THREE.Material, y: number, z: number) => {
      const o = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 8), m);
      o.rotation.x = Math.PI / 2; o.position.set(0, y, z); this.vmShotgun.add(o);
    };
    const g = this.vmShotgun;
    part(g, steel, 0.056, 0.085, 0.26, 0, 0, 0);
    part(g, worn, 0.012, 0.035, 0.09, 0.027, 0.012, -0.02);       // ejection port
    part(g, worn, 0.02, 0.012, 0.2, 0, 0.046, -0.02);
    // Short enough to stay out of the flashlight, which would burn the muzzle white.
    tube(0.02, 0.44, steel, 0.024, -0.34); tube(0.017, 0.36, worn, -0.022, -0.29);
    part(g, steel, 0.028, 0.056, 0.022, 0, 0, -0.455);            // band that joins barrel and tube
    part(g, brass, 0.01, 0.014, 0.01, 0, 0.05, -0.55);
    part(g, wood, 0.05, 0.075, 0.13, 0, -0.035, 0.18, 0.3);
    part(g, wood, 0.055, 0.115, 0.22, 0, -0.085, 0.33, 0.12);
    part(g, skin, 0.085, 0.095, 0.1, 0.005, -0.065, 0.16, 0.3);
    part(g, sleeve, 0.095, 0.095, 0.36, 0.05, -0.15, 0.36, 0.3, 0.2);
    const p = this.pump;
    part(p, wood, 0.066, 0.062, 0.17, 0, 0, 0);
    for (const z of [-0.05, 0, 0.05]) part(p, mat(0x63391c), 0.07, 0.05, 0.012, 0, -0.004, z);
    g.add(p);
    // The left hand is on the pump, and leaves it to fetch shells.
    const h = this.loadHand;
    part(h, skin, 0.1, 0.06, 0.1, -0.005, -0.03, 0, 0, 0.15);
    part(h, sleeve, 0.09, 0.09, 0.42, -0.1, -0.09, 0.2, 0.25, -0.5);
    const shell = new THREE.Group();
    part(shell, red, 0.03, 0.03, 0.055, 0, 0, 0); part(shell, brass, 0.032, 0.032, 0.018, 0, 0, 0.035);
    shell.position.set(0.012, 0.022, -0.05); shell.name = 'shell'; h.add(shell);
    g.add(h);
    this.casing = part(g, red, 0.024, 0.024, 0.06, 0, 0, 0);
    part(this.casing as unknown as THREE.Group, brass, 0.026, 0.026, 0.018, 0, 0, 0.032);
  }

  private poseShotgun(dt: number, bobX: number, bobY: number) {
    const span = (a: number, b: number, t: number) => { const u = Math.max(0, Math.min(1, (t - a) / (b - a))); return u * u * (3 - 2 * u); };
    const loading = this.reloadT > 0 && this.fireCd <= 0;
    this.loadK += ((loading ? 1 : 0) - this.loadK) * (1 - Math.exp(-14 * dt));
    if (this.fireCd > 0) this.loadK = 0;
    const t = SHOTGUN.pump - this.fireCd, live = this.fireCd > 0;
    const back = live ? span(0.26, 0.42, t) - span(0.48, 0.66, t) : 0, k = this.loadK, r = this.recoil;
    const g = this.vmShotgun;
    g.position.set(0.19 + bobX - k * 0.06, -0.185 + bobY * 0.6 + r * 0.012 - back * 0.018 + k * 0.03, -0.37 + r * 0.075 + back * 0.015);
    g.rotation.set(r * 0.13 - back * 0.05 + k * 0.32, 0.035 + back * 0.05 + k * 0.32, back * 0.12 - k * 0.55);
    this.barrelTip.set(0, 0.024, -0.6).applyEuler(g.rotation).add(g.position);
    this.pump.position.set(0, -0.026, -0.29 + back * 0.12);
    // From below the frame, up to the loading port and forward with the shell.
    const u = loading ? Math.min(1, 1 - this.reloadT / this.shellTime) : 1;
    const up = span(0, 0.5, u), push = span(0.55, 0.85, u), h = this.loadHand;
    h.position.set(-0.06 * (1 - up) * k, (-0.026 - 0.035) + (up * 0.005 - (1 - up) * 0.22) * k, (-0.29 + back * 0.12) * (1 - k) + (0.02 + (1 - up) * 0.12 - push * 0.07) * k);
    h.getObjectByName('shell')!.visible = loading && k > 0.3 && push < 0.95;
    // The spent shell hops out to the right as the pump comes back.
    const fly = live ? (t - 0.36) / 0.3 : -1;
    this.casing.visible = fly > 0 && fly < 1;
    if (this.casing.visible) {
      this.casing.position.set(0.04 + fly * 0.34, 0.02 + fly * 0.26 - fly * fly * 0.42, -0.03 + fly * 0.05);
      this.casing.rotation.set(fly * 7, fly * 5, 0);
    }
  }

  begin(act: Act) { this.act = act; this.actT = 0; }
  /** No harm comes to the player for most of a dodge. */
  get evading() { return this.dodgeT > DODGE.time - DODGE.safe; }
  /** Step aside the way the keys or the stick point, or straight back. */
  startDodge() {
    const k = this.keys, stick = Math.hypot(this.stick.x, this.stick.y) > 0.15;
    let ix = stick ? this.stick.x : (k.KeyD ? 1 : 0) - (k.KeyA ? 1 : 0), iz = stick ? this.stick.y : (k.KeyW || k.ArrowUp ? 1 : 0) - (k.KeyS || k.ArrowDown ? 1 : 0);
    const len = Math.hypot(ix, iz);
    if (len) { ix /= len; iz /= len; } else iz = -1;
    const s = Math.sin(this.yaw), c = Math.cos(this.yaw);
    this.dodgeX = c * ix - s * iz; this.dodgeZ = -s * ix - c * iz;
    this.dodgeRoll = -ix * 0.055; this.dodgePitch = -iz * 0.03;
    this.dodgeT = DODGE.time; this.dodgeCd = DODGE.again;
  }
  /** One step on foot, stopped by walls and carried over a stair landing. Returns the metres covered. */
  private go(dx: number, dz: number, collide: Collide): number {
    const ox = this.x, oz = this.z;
    collide(ox + dx, oz + dz, PLAYER_R, this.tmp);
    const moved = Math.hypot(this.tmp.x - ox, this.tmp.z - oz);
    if (warp(this.tmp, ox) && this.auto) { const a = this.auto; while (a.i < a.path.length - 1 && Math.hypot(a.path[a.i].x - this.tmp.x, a.path[a.i].z - this.tmp.z) > 20) a.i++; }
    this.x = this.tmp.x; this.z = this.tmp.z;
    return moved;
  }

  /** Dragged by somebody else, and stopped by walls like any other step. */
  pull(dx: number, dz: number, collide: Collide) { for (let i = 0; i < 3; i++) this.go(dx / 3, dz / 3, collide); this.vx = this.vz = 0; }

  look(dx: number, dy: number) {
    if (this.act === 'takedown') return;
    const s = 0.0022 * this.sensitivity * this.zoom * (this.held ? 0.35 : 1 - 0.6 * this.back);
    this.yaw -= dx * s;
    this.pitch = Math.max(-1.45, Math.min(1.45, this.pitch - dy * s * (this.invertY ? -1 : 1)));
  }

  forward(out: THREE.Vector3): THREE.Vector3 {
    const cp = Math.cos(this.pitch);
    return out.set(-Math.sin(this.yaw) * cp, Math.sin(this.pitch), -Math.cos(this.yaw) * cp);
  }

  update(dt: number, collide: Collide) {
    const k = this.keys;
    let ix = 0, iz = 0;
    let wantSprint = false;
    if (this.auto) {
      const a = this.auto;
      const wp = a.path[a.i];
      const dx = wp.x - this.x, dz = wp.z - this.z;
      const d = Math.hypot(dx, dz);
      if (d < 0.3) { a.i++; if (a.i >= a.path.length) this.auto = null; }
      else { this.yaw = Math.atan2(-dx, -dz); iz = 1; }
    } else if (!this.dead) {
      if (k.KeyW || k.ArrowUp) iz += 1;
      if (k.KeyS || k.ArrowDown) iz -= 1;
      if (k.KeyD) ix += 1;
      if (k.KeyA) ix -= 1;
      // keyboard turning, for when the mouse is not captured
      if (k.ArrowLeft) this.yaw += 2.6 * dt;
      if (k.ArrowRight) this.yaw -= 2.6 * dt;
      wantSprint = !!(k.ShiftLeft || k.ShiftRight);
    }
    let amp = 1;
    const sm = Math.hypot(this.stick.x, this.stick.y);
    if (!this.auto && !this.dead && sm > 0.15) {
      // touch stick: analog speed, pushed to the rim to sprint
      ix = this.stick.x; iz = this.stick.y; amp = Math.min(1, sm);
      if (sm > 0.92 && iz > 0.5) wantSprint = true;
    }
    const busy = this.act;
    if (busy === 'takedown' || this.held) ix = iz = 0;
    const len = Math.hypot(ix, iz);
    this.moving = len > 0;
    if (this.stamina <= 0) this.exhausted = true;
    if (this.stamina > 20) this.exhausted = false;
    const crouching = this.crouching = !!k.KeyC && !this.auto && busy !== 'takedown';
    if (this.raise > 0) this.raise = Math.max(0, this.raise - dt * 1.8);
    this.eye += ((crouching ? 1.1 : EYE) - this.eye) * (1 - Math.exp(-18 * dt));
    this.sprinting = !crouching && busy !== 'wrap' && wantSprint && this.moving && iz > 0 && !this.exhausted;
    this.stepped = false;
    this.dodgeCd = Math.max(0, this.dodgeCd - dt);
    if (this.dodgeT > 0) {
      // Off the mark at once and settling at the end, in steps too short to skip a wall or the middle of a landing.
      const a = this.dodgeT / DODGE.time, b = Math.max(0, a - dt / DODGE.time), d = (a * a - b * b) * DODGE.dist;
      for (let i = 0; i < 3; i++) this.go(this.dodgeX * d / 3, this.dodgeZ * d / 3, collide);
      this.dodgeT = Math.max(0, this.dodgeT - dt); if (this.dodgeT < 1e-6) this.dodgeT = 0;
      this.vx = this.dodgeX * 2; this.vz = this.dodgeZ * 2;
    } else if (busy === 'takedown' || this.held) this.vx = this.vz = 0;
    else if (this.moving || this.vx || this.vz) {
      const slow = busy === 'wrap' ? 0.45 : busy === 'kick' ? 0.6 : 1;
      const sp = (this.sprinting ? SPRINT : crouching ? WALK * 0.5 : WALK) * this.speedScale * slow * this.mire;
      const fx = -Math.sin(this.yaw), fz = -Math.cos(this.yaw);
      const rx = Math.cos(this.yaw), rz = -Math.sin(this.yaw);
      const vx = (fx * iz + rx * ix) / (len || 1) * sp * amp, vz = (fz * iz + rz * ix) / (len || 1) * sp * amp;
      const blend = this.auto ? 1 : 1 - Math.exp(-dt * (this.moving ? 15 : 22));
      this.vx += (vx - this.vx) * blend;
      this.vz += (vz - this.vz) * blend;
      if (!this.moving && Math.hypot(this.vx, this.vz) < 0.01) this.vx = this.vz = 0;
      const moved = this.go(this.vx * dt, this.vz * dt, collide);
      this.bob += moved * 1.9;
      this.stepAcc += moved;
      const stride = this.sprinting ? 2.3 : 1.7;
      if (this.stepAcc > stride) { this.stepAcc = 0; this.stepped = true; }
    }
    if (this.sprinting) { this.stamina = Math.max(0, this.stamina - 20 * dt); this.staminaDelay = 1; }
    else if (this.staminaDelay > 0) this.staminaDelay -= dt;
    else this.stamina = Math.min(100, this.stamina + this.regen * dt);

    const back = (!!k.KeyX || this.wantBack) && !this.dead && !this.held && busy !== 'takedown' ? 1 : 0;
    this.back += (back - this.back) * (1 - Math.exp(-(back ? 11 : 14) * dt)); if (Math.abs(back - this.back) < 0.002) this.back = back;
    this.fireCd = Math.max(0, this.fireCd - dt);
    this.recoil = Math.max(0, this.recoil - dt * 5);
    this.damageFlash = Math.max(0, this.damageFlash - dt * 1.6);
    this.shake = Math.max(0, this.shake - dt * 2.8);
    this.muzzleT = Math.max(0, this.muzzleT - dt);
    this.muzzle.intensity = this.muzzleT > 0 ? 60 : 0;
    // With somebody held close the torch would be inside them, so it is drawn back and dimmed.
    this.close += (((busy === 'takedown' && this.actT < ACTS.takedown.time - 0.2) ? 1 : this.held ? 0.72 : 0) - this.close) * (1 - Math.exp(-16 * dt));
    this.flashlight.position.z = -0.75 + this.close;
    this.flashlight.intensity = this.flashlightOn ? 120 * (1 - 0.96 * Math.min(1, this.close * 1.5)) : 0;
    this.syncCamera(dt);
  }

  /** How far the head is turned to look behind: 0 ahead, 1 over the shoulder. The legs go on as they were. */
  back = 0;
  /** Held on a gamepad or on the screen. The key is read from `keys`. */
  wantBack = false;
  /** Where the eyes point, as against `yaw`, where the body goes. */
  get viewYaw() { return this.yaw - this.back * LOOK_BACK; }

  useStamina(n: number) { this.stamina = Math.max(0, this.stamina - n); this.staminaDelay = 1; }

  syncCamera(_dt: number) {
    const cam = this.camera;
    this.floorY = this.perch ? this.perch.y : heightAt(this.x, this.z);
    const fov = 72 + (this.sprinting && this.kickEnabled ? 4 : 0);
    if (cam.fov !== fov) {
      cam.fov += (fov - cam.fov) * (1 - Math.exp(-10 * _dt));
      if (Math.abs(fov - cam.fov) < 0.01) cam.fov = fov;
      cam.updateProjectionMatrix();
    }
    const bobY = this.bobEnabled ? Math.sin(this.bob) * 0.035 : 0;
    const bobX = this.bobEnabled ? Math.cos(this.bob * 0.5) * 0.02 : 0;
    cam.position.set(this.x, this.floorY + (this.dead ? 0.5 : this.eye) + bobY, this.z);
    cam.rotation.set(this.pitch * (1 - this.back * 0.7) + this.recoil * 0.05, this.viewYaw, this.dead ? 0.9 : 0);
    if (this.back > 0) {
      // Over the right shoulder, so the head moves out a little and tips.
      const s = Math.sin(this.back * Math.PI), out = this.back * 0.1;
      cam.position.x += Math.cos(this.yaw) * out; cam.position.z -= Math.sin(this.yaw) * out;
      cam.rotation.x -= this.back * 0.05; if (this.tiltEnabled) cam.rotation.z -= s * 0.09 + this.back * 0.035;
    }
    if (this.tiltEnabled && !this.dead) {
      const u = 1 - this.dodgeT / DODGE.time, s = this.dodgeT > 0 ? Math.sin(u * Math.PI) : 0, kick = this.act === 'kick' ? Math.sin(Math.min(1, this.actT / 0.5) * Math.PI) : 0;
      cam.position.y -= s * 0.17 + kick * 0.03;
      cam.rotation.x += s * this.dodgePitch + kick * 0.022; cam.rotation.z += s * this.dodgeRoll + kick * 0.018;
    }
    if (this.shake > 0) {
      // trauma-style shake: squared, so small knocks stay subtle and big ones really jolt
      const k = Math.min(1, this.shake) ** 2 * this.shakeScale;
      cam.rotation.x += (Math.random() - 0.5) * 0.09 * k;
      cam.rotation.y += (Math.random() - 0.5) * 0.09 * k;
      cam.rotation.z += (Math.random() - 0.5) * 0.12 * k;
      cam.position.y += (Math.random() - 0.5) * 0.08 * k;
    }

    if (this.perch) { for (const g of [this.vmPistol, this.vmPipe, this.vmShotgun, this.rifle.root, this.vmKnife, this.hands.axe]) g.visible = false; this.perch.pose(); return; }
    const pistol = this.weapon === 'pistol', shotgun = this.weapon === 'shotgun';
    this.vmPistol.visible = pistol; this.vmPipe.visible = this.weapon === 'pipe'; this.vmShotgun.visible = shotgun;
    const axe = this.weapon === 'axe', rifle = this.weapon === 'm16', blade = this.weapon === 'knife';
    this.rifle.root.visible = rifle; this.vmKnife.visible = blade;
    this.hands.update(_dt, this.dead ? null : this.act, this.actT, axe, axe && this.swingT > 0 ? CHOP.time - this.swingT : -1, bobX, bobY, this.throwingGrenade);
    if (shotgun) this.poseShotgun(_dt, bobX, bobY);
    else if (pistol) {
      const rl = this.reloadT > 0 ? Math.sin(Math.min(1, (this.reloadTime - this.reloadT) / this.reloadTime) * Math.PI) : 0;
      this.vmPistol.position.set(0.2 + bobX, -0.19 + bobY * 0.6 - rl * 0.25, -0.45 + this.recoil * 0.06);
      this.vmPistol.rotation.set(this.recoil * 0.35 - rl * 0.9, 0.04, rl * 0.5);
    } else if (rifle) this.rifle.pose(bobX, bobY, this.recoil, this.reloadT > 0 ? 1 - this.reloadT / this.rifleTime : -1, this.barrelTip);
    else if (blade) {
      // Out, across and back, all from the wrist.
      const t = this.swingT > 0 ? 1 - this.swingT / weapons.knife.duration : 0, back = Math.sin(Math.min(1, t / 0.3) * Math.PI), cut = this.swingT > 0 ? Math.sin(Math.max(0, Math.min(1, (t - 0.18) / 0.82)) * Math.PI) : 0;
      this.vmKnife.position.set(0.24 + bobX + back * 0.04 * +(t < 0.3) - cut * 0.3, -0.25 + bobY * 0.6 + cut * 0.09, -0.42 - cut * 0.17);
      this.vmKnife.rotation.set(-0.5 - cut * 0.75, 0.1 + cut * 0.35, -0.22 + cut * 0.95); elbow(this.vmKnife);
    } else if (!axe) {
      // swing: wind up, then sweep right-to-left across the view
      const t = this.swingT > 0 ? 1 - this.swingT / SWING_T : 0;
      const sw = this.swingT > 0 ? Math.sin(t * Math.PI) : 0;
      this.vmPipe.position.set(0.3 + bobX - sw * 0.35, -0.42 + bobY * 0.6 + sw * 0.12, -0.5 - sw * 0.15);
      this.vmPipe.rotation.set(-0.35 - sw * 1.0, 0, -0.25 + sw * 1.3); elbow(this.vmPipe);
    }
    const inHand = axe ? this.hands.axe : shotgun ? this.vmShotgun : pistol ? this.vmPistol : rifle ? this.rifle.root : blade ? this.vmKnife : this.vmPipe;
    if (!axe) this.hands.dip(inHand);
    if (this.raise > 0) inHand.position.y -= this.raise ** 2 * 0.7;
    if (this.back > 0) inHand.position.y -= Math.min(1, this.back * 2.2) * 0.75;
  }
  /** 1 is out of sight. The hands come up by themselves. */
  raise = 0;
  /** Everything goes down for a talk. */
  lowerHands() {
    this.hands.root.visible = true;
    for (const g of [this.vmPistol, this.vmPipe, this.vmShotgun, this.rifle.root, this.vmKnife, this.hands.axe, ...this.hands.root.children]) g.visible = false;
  }
}
