import * as THREE from 'three';
import { mat, boxGeo, GB_NEAR, GB_FAR } from './materials';
import { SPAWNS } from './level';
import type { Pt } from './nav';
import { heightAt, warp } from './floors';

export const WALK = 5, SPRINT = 8, EYE = 1.65, PLAYER_R = 0.35;
// Ideal body-hit TTK vs a 100 HP walker, seconds from first input.
export const weapons = {
  pistol: { damage: 40, head: 2, cooldown: 0.22, magazine: 12, reload: 2.2, still: 0.001, moving: 0.023, ttk: 0.44 },
  pipe: { damage: 25, duration: 0.6, impact: 0.22, cost: 15, reach: 2, ttk: 2.02 },
};
export const MAG = weapons.pistol.magazine, RELOAD_T = weapons.pistol.reload, SWING_T = weapons.pipe.duration, SWING_COST = weapons.pipe.cost;

export type Collide = (x: number, z: number, r: number, out: Pt) => void;

export class Player {
  x = SPAWNS.player.x; z = SPAWNS.player.z; yaw = SPAWNS.player.yaw; pitch = 0;
  vx = 0; vz = 0; maxHealth = 100; magSize = MAG; reloadTime = RELOAD_T;
  damageScale = 1; speedScale = 1; regen = 15; damageAngle = 0;
  invertY = false; bobEnabled = true; kickEnabled = true; shakeScale = 1;
  eye = EYE;
  /** Height underfoot: only the stairs differ from 0. */
  floorY = 0;
  get eyeY() { return this.floorY + this.eye; }
  health = 100; stamina = 100; staminaDelay = 0; exhausted = false;
  weapon: 'pipe' | 'pistol' = 'pistol';
  mag = MAG; reserve = 24; reloadT = 0; fireCd = 0; swingT = 0; swingHit = true;
  boards = 0; fuel = 0; god = false; dead = false;
  damageFlash = 0; shake = 0; bob = 0; stepAcc = 0; recoil = 0; muzzleT = 0;
  moving = false; sprinting = false; stepped = false;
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
    const hand = new THREE.Mesh(boxGeo(0.09, 0.1, 0.12), mat(0xb48a6a));
    hand.position.set(0, -0.12, 0.1);
    const arm = new THREE.Mesh(boxGeo(0.09, 0.09, 0.4), mat(0x33485e));
    arm.position.set(0.02, -0.16, 0.34);
    this.vmPistol.add(slide, handle, hand, arm);
    cam.add(this.vmPistol);

    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.8, 6), mat(0x8a8f96));
    pipe.position.y = 0.3;
    const joint = new THREE.Mesh(boxGeo(0.07, 0.07, 0.07), mat(0x8a4a2a));
    joint.position.y = 0.68;
    const hand2 = new THREE.Mesh(boxGeo(0.09, 0.12, 0.1), mat(0xb48a6a));
    hand2.position.y = -0.02;
    const arm2 = new THREE.Mesh(boxGeo(0.09, 0.09, 0.4), mat(0x33485e));
    arm2.position.set(0, -0.1, 0.22);
    this.vmPipe.add(pipe, joint, hand2, arm2);
    cam.add(this.vmPipe);
    this.syncCamera(0);
  }

  look(dx: number, dy: number) {
    const s = 0.0022 * this.sensitivity;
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
    const len = Math.hypot(ix, iz);
    this.moving = len > 0;
    if (this.stamina <= 0) this.exhausted = true;
    if (this.stamina > 20) this.exhausted = false;
    const crouching = !!k.KeyC && !this.auto;
    this.eye += ((crouching ? 1.1 : EYE) - this.eye) * (1 - Math.exp(-18 * dt));
    this.sprinting = !crouching && wantSprint && this.moving && iz > 0 && !this.exhausted;
    this.stepped = false;
    if (this.moving || this.vx || this.vz) {
      const sp = (this.sprinting ? SPRINT : crouching ? WALK * 0.5 : WALK) * this.speedScale;
      const fx = -Math.sin(this.yaw), fz = -Math.cos(this.yaw);
      const rx = Math.cos(this.yaw), rz = -Math.sin(this.yaw);
      const vx = (fx * iz + rx * ix) / (len || 1) * sp * amp, vz = (fz * iz + rz * ix) / (len || 1) * sp * amp;
      const blend = this.auto ? 1 : 1 - Math.exp(-dt * (this.moving ? 15 : 22));
      this.vx += (vx - this.vx) * blend;
      this.vz += (vz - this.vz) * blend;
      if (!this.moving && Math.hypot(this.vx, this.vz) < 0.01) this.vx = this.vz = 0;
      const ox = this.x, oz = this.z;
      collide(this.x + this.vx * dt, this.z + this.vz * dt, PLAYER_R, this.tmp);
      const moved = Math.hypot(this.tmp.x - ox, this.tmp.z - oz);
      if (warp(this.tmp, ox) && this.auto) { const a = this.auto; while (a.i < a.path.length - 1 && Math.hypot(a.path[a.i].x - this.tmp.x, a.path[a.i].z - this.tmp.z) > 20) a.i++; }
      this.x = this.tmp.x; this.z = this.tmp.z;
      this.bob += moved * 1.9;
      this.stepAcc += moved;
      const stride = this.sprinting ? 2.3 : 1.7;
      if (this.stepAcc > stride) { this.stepAcc = 0; this.stepped = true; }
    }
    if (this.sprinting) { this.stamina = Math.max(0, this.stamina - 20 * dt); this.staminaDelay = 1; }
    else if (this.staminaDelay > 0) this.staminaDelay -= dt;
    else this.stamina = Math.min(100, this.stamina + this.regen * dt);

    this.fireCd = Math.max(0, this.fireCd - dt);
    this.recoil = Math.max(0, this.recoil - dt * 5);
    this.damageFlash = Math.max(0, this.damageFlash - dt * 1.6);
    this.shake = Math.max(0, this.shake - dt * 2.8);
    this.muzzleT = Math.max(0, this.muzzleT - dt);
    this.muzzle.intensity = this.muzzleT > 0 ? 60 : 0;
    this.flashlight.intensity = this.flashlightOn ? 120 : 0;
    this.syncCamera(dt);
  }

  useStamina(n: number) { this.stamina = Math.max(0, this.stamina - n); this.staminaDelay = 1; }

  syncCamera(_dt: number) {
    const cam = this.camera;
    this.floorY = heightAt(this.x, this.z);
    const fov = 72 + (this.sprinting && this.kickEnabled ? 4 : 0);
    if (cam.fov !== fov) {
      cam.fov += (fov - cam.fov) * (1 - Math.exp(-10 * _dt));
      if (Math.abs(fov - cam.fov) < 0.01) cam.fov = fov;
      cam.updateProjectionMatrix();
    }
    const bobY = this.bobEnabled ? Math.sin(this.bob) * 0.035 : 0;
    const bobX = this.bobEnabled ? Math.cos(this.bob * 0.5) * 0.02 : 0;
    cam.position.set(this.x, this.floorY + (this.dead ? 0.5 : this.eye) + bobY, this.z);
    cam.rotation.set(this.pitch + this.recoil * 0.05, this.yaw, this.dead ? 0.9 : 0);
    if (this.shake > 0) {
      // trauma-style shake: squared, so small knocks stay subtle and big ones really jolt
      const k = Math.min(1, this.shake) ** 2 * this.shakeScale;
      cam.rotation.x += (Math.random() - 0.5) * 0.09 * k;
      cam.rotation.y += (Math.random() - 0.5) * 0.09 * k;
      cam.rotation.z += (Math.random() - 0.5) * 0.12 * k;
      cam.position.y += (Math.random() - 0.5) * 0.08 * k;
    }

    const pistol = this.weapon === 'pistol';
    this.vmPistol.visible = pistol; this.vmPipe.visible = !pistol;
    if (pistol) {
      const rl = this.reloadT > 0 ? Math.sin(Math.min(1, (this.reloadTime - this.reloadT) / this.reloadTime) * Math.PI) : 0;
      this.vmPistol.position.set(0.2 + bobX, -0.19 + bobY * 0.6 - rl * 0.25, -0.45 + this.recoil * 0.06);
      this.vmPistol.rotation.set(this.recoil * 0.35 - rl * 0.9, 0.04, rl * 0.5);
    } else {
      // swing: wind up, then sweep right-to-left across the view
      const t = this.swingT > 0 ? 1 - this.swingT / SWING_T : 0;
      const sw = this.swingT > 0 ? Math.sin(t * Math.PI) : 0;
      this.vmPipe.position.set(0.3 + bobX - sw * 0.35, -0.42 + bobY * 0.6 + sw * 0.12, -0.5 - sw * 0.15);
      this.vmPipe.rotation.set(-0.35 - sw * 1.0, 0, -0.25 + sw * 1.3);
    }
  }
}
