import * as THREE from 'three';
import { mat } from './materials';
import { grenadeMesh } from './grenade';
import { CUFF, GLOVE, KNUCKLE, SLEEVE } from './soldier';
import { attach } from './zombies';
import { glowMat, tongue } from './vfx';

/**
 * What the player sees of their own body: the boot, the left hand with a bottle, a forearm being bandaged, the axe, and
 * two arms from behind. Every move is a short list of poses, and the speed between two poses is set by the second one.
 */
export type Act = 'kick' | 'throw' | 'wrap' | 'takedown' | 'ring';
/** Seconds: length of each move, and the moment that counts. */
export const ACTS: Record<Act, { time: number; at: number }> = {
  kick: { time: 0.6, at: 0.24 }, throw: { time: 0.85, at: 0.55 }, wrap: { time: 2.2, at: 2.2 }, takedown: { time: 0.8, at: 0.48 }, ring: { time: 1.5, at: 0.36 },
};
export const CHOP = { time: 1.05, at: 0.45 };

/** Time, six numbers (mostly a place and three angles), and how to get there: 0 eased at both ends, 1 speeding up, 2 slowing down. */
type Key = [number, number, number, number, number, number, number, (0 | 1 | 2)?];
const now = new Float64Array(6);
function sample(keys: Key[], t: number) {
  let i = 1;
  while (i < keys.length - 1 && t > keys[i][0]) i++;
  const a = keys[i - 1], b = keys[i], u = Math.max(0, Math.min(1, (t - a[0]) / (b[0] - a[0])));
  const k = b[7] === 1 ? u * u : b[7] === 2 ? 1 - (1 - u) * (1 - u) : u * u * (3 - 2 * u);
  for (let n = 0; n < 6; n++) now[n] = (a[n + 1] as number) + ((b[n + 1] as number) - (a[n + 1] as number)) * k;
  return now;
}
function pose(g: THREE.Object3D, keys: Key[], t: number) {
  const k = sample(keys, t);
  g.position.set(k[0], k[1], k[2]); g.rotation.set(k[3], k[4], k[5]);
}
const ramp = (a: number, b: number, t: number) => { const u = Math.max(0, Math.min(1, (t - a) / (b - a))); return u * u * (3 - 2 * u); };

/** Hip place, then thigh, knee and ankle bend. Chambered first, straightened at 0.24 s, and drawn back before it drops. */
const KICK: Key[] = [
  [0, 0.17, -1.15, -0.1, 0.9, -1.4, 0], [0.13, 0.13, -0.58, -0.26, 2, -2, 0.2, 2], [0.24, 0.05, -0.5, -0.38, 1.8, -0.14, 0.22, 1],
  [0.33, 0.05, -0.52, -0.36, 1.76, -0.1, 0.14, 2], [0.45, 0.11, -0.68, -0.24, 1.85, -1.7, 0.1], [0.6, 0.18, -1.35, -0.05, 0.9, -1.5, 0, 1],
];
const THROW: Key[] = [
  [0, -0.34, -0.58, -0.42, 0.3, 0, 0.3], [0.27, -0.19, -0.2, -0.5, 0.08, 0, 0.12, 2], [0.44, -0.31, -0.1, -0.52, 0.42, 0, 0.3],
  [0.55, -0.13, -0.05, -0.6, -0.75, 0, -0.05, 1], [0.67, 0, -0.27, -0.6, -1.5, 0, -0.2, 2], [0.85, -0.12, -0.72, -0.45, -1.3, 0, 0],
];
const ARM: Key[] = [
  [0, -0.12, -0.6, -0.45, 0.4, 0.2, 0.7], [0.32, -0.05, -0.2, -0.47, 0.1, 0.16, 0.28, 2], [1.8, -0.05, -0.19, -0.47, 0.1, 0.16, 0.28],
  [1.93, -0.07, -0.185, -0.45, 0.02, 0.16, 0.34, 2], [2.2, -0.14, -0.62, -0.42, 0.4, 0.2, 0.7],
];
/** The bell comes up on the left, is shaken, and goes down again. */
const RING: Key[] = [[0, -0.3, -0.66, -0.44, 0.5, 0, 0.4], [0.32, -0.17, 0.02, -0.55, 0.1, 0.1, 0.1, 2], [1.12, -0.16, 0.03, -0.55, 0.06, 0.1, 0.08], [1.5, -0.3, -0.7, -0.42, 0.5, 0, 0.3]];
/** The axe, in a group drawn at 0.62 of its size and as much nearer: it looks the same, and stays out of the flashlight. */
const REST: Key = [0, 0.04, -0.47, -0.62, -0.3, 0, -0.62];
const CHOPS: Key[] = [
  REST, [0.28, 0.25, -0.25, -0.6, 0.42, 0, -0.42], [0.36, 0.27, -0.21, -0.58, 0.62, 0, -0.44], [0.45, 0.05, -0.34, -0.58, -1.05, 0.1, 0.13, 1],
  [0.54, 0, -0.5, -0.56, -1.72, 0.1, 0.2, 2], [0.65, 0, -0.51, -0.55, -1.68, 0.1, 0.19], [1.05, ...REST.slice(1, 7) as [number, number, number, number, number, number]],
];
/** Left hand, then right hand, both from behind the neck of whoever is held 0.8 m ahead. */
const GRAB_L: Key[] = [[0, -0.42, -0.5, -0.3, 0, 0, 0], [0.18, -0.1, -0.05, -0.98, 0, 0, 0, 2], [0.44, -0.08, -0.05, -0.94, 0, 0, 0], [0.5, 0.02, -0.07, -0.86, 0, 0, 0, 1], [0.6, 0.03, -0.14, -0.78, 0, 0, 0, 2], [0.8, -0.35, -0.65, -0.35, 0, 0, 0]];
const GRAB_R: Key[] = [[0, 0.42, -0.5, -0.3, 0, 0, 0], [0.22, 0.18, 0.05, -0.82, 0, 0, 0, 2], [0.44, 0.2, 0.06, -0.8, 0, 0, 0], [0.5, -0.04, 0.03, -0.86, 0, 0, 0, 1], [0.6, -0.07, -0.03, -0.8, 0, 0, 0, 2], [0.8, 0.35, -0.65, -0.35, 0, 0, 0]];

const BACK = new THREE.Vector3(0, 0, 1), dir = new THREE.Vector3(), at = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
const SKIN = 0xb48a6a, CLOTH = 0xc9bfa6;

/** The bottle itself, standing on the origin: in the hand, in the air and as something to pick up. */
export function flask() {
  const g = new THREE.Group(), glass = mat(0x55703a, 'none', 0x2c3a14, 0.5);
  const tube = (r0: number, r1: number, h: number, y: number, m: THREE.Material) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, h, 8), m); o.position.y = y; g.add(o); };
  tube(0.036, 0.036, 0.15, 0.07, glass); tube(0.036, 0.014, 0.04, 0.165, glass); tube(0.014, 0.014, 0.05, 0.205, glass);
  tube(0.037, 0.037, 0.055, 0.075, mat(0xc8b98c));
  attach(g, mat(0xb8a988), 0.03, 0.06, 0.03, 0.006, 0.25, 0, 0, 0, -0.25);
  return g;
}
/** A dinner bell, mouth down on the origin and its handle up along y. */
export function handBell() {
  const g = new THREE.Group(), brass = mat(0xb9923f, 'none', 0x6a5020, 0.35);
  const cup = new THREE.Mesh(new THREE.LatheGeometry([[0.062, 0], [0.056, 0.012], [0.043, 0.035], [0.036, 0.065], [0.026, 0.082], [0, 0.088]].map(([r, y]) => new THREE.Vector2(r, y)), 14), brass); brass.side = THREE.DoubleSide; g.add(cup);
  attach(g, brass, 0.022, 0.022, 0.022, 0, 0.095, 0); attach(g, mat(0x4a2e1c), 0.03, 0.1, 0.03, 0, 0.15, 0); attach(g, brass, 0.02, 0.02, 0.02, 0, 0.205, 0); attach(g, mat(0x2b2723), 0.018, 0.018, 0.018, 0, 0.004, 0);
  return g;
}
/** The fire axe, handle up along y, blade towards -z. */
export function fireAxe() {
  const h = new THREE.Group(), wood = mat(0x9a6a38), steel = mat(0x7d868e), red = mat(0xa82a1c), edge = mat(0xb4bcc0);
  attach(h, wood, 0.036, 0.5, 0.048, 0, 0.12, 0); attach(h, wood, 0.034, 0.44, 0.044, 0, 0.52, -0.004);
  attach(h, mat(0x6d4722), 0.044, 0.08, 0.06, 0, -0.12, 0.008);
  attach(h, red, 0.056, 0.12, 0.13, 0, 0.69, -0.01);
  attach(h, red, 0.046, 0.15, 0.1, 0, 0.69, -0.1); attach(h, edge, 0.022, 0.2, 0.05, 0, 0.69, -0.165);
  attach(h, steel, 0.036, 0.055, 0.12, 0, 0.7, 0.1);
  return h;
}

/** A fist with a sleeve behind it, along +z. */
function arm(long = 0.42) {
  const g = new THREE.Group(), skin = mat(GLOVE), sleeve = mat(SLEEVE);
  attach(g, skin, 0.105, 0.1, 0.125, 0, 0, 0);
  attach(g, mat(KNUCKLE), 0.1, 0.03, 0.05, 0, 0.028, -0.052);       // knuckles
  attach(g, skin, 0.075, 0.08, 0.1, 0, -0.005, 0.085);
  attach(g, mat(CUFF), 0.105, 0.105, 0.05, 0, -0.005, 0.13);     // cuff
  attach(g, sleeve, 0.105, long, 0.105, 0, -0.01, 0.13 + long / 2, -Math.PI / 2);
  return g;
}
/** Put a fist somewhere, with its forearm pointing back at the elbow. */
function reach(g: THREE.Object3D, x: number, y: number, z: number, ex: number, ey: number, ez: number) {
  g.position.set(x, y, z);
  g.quaternion.setFromUnitVectors(BACK, dir.set(ex - x, ey - y, ez - z).normalize());
}

export class Hands {
  root = new THREE.Group();
  axe = new THREE.Group();
  /** 0 with the weapon up, 1 with it lowered out of the way. */
  stow = 0;
  private leg = new THREE.Group(); private hip = new THREE.Group(); private knee = new THREE.Group(); private foot = new THREE.Group();
  private toss = new THREE.Group(); private tossArm = arm(); private bottle = flask(); private grenade = grenadeMesh(); private rag: THREE.Mesh[] = [];
  private wrap = new THREE.Group(); private fore = new THREE.Group(); private winder = arm(); private roll!: THREE.Mesh; private strip!: THREE.Mesh; private bands: THREE.Mesh[] = []; private cut!: THREE.Mesh;
  private chime = new THREE.Group(); private bell = handBell(); private ringArm = arm();
  private grab = new THREE.Group(); private gl = arm(0.95); private gr = arm(0.5);
  private haft = new THREE.Group(); private tool = fireAxe(); private low = arm(); private high = arm();
  /** One glove that goes out to somebody: to take what they hold, to give, or to have the arm looked at. */
  private offer = new THREE.Group(); private glove = arm(0.6);
  private clock = 0;
  private inverse = new THREE.Matrix4();

  constructor() {
    this.buildLeg(); this.buildToss(); this.buildWrap(); this.buildAxe();
    this.grab.add(this.gl, this.gr); this.chime.add(this.bell, this.ringArm);
    this.offer.add(this.glove);
    this.root.add(this.leg, this.toss, this.wrap, this.grab, this.offer, this.chime);
    for (const g of this.root.children) g.visible = false;
  }

  private buildLeg() {
    const cloth = mat(SLEEVE), fold = mat(0x3b412b), boot = mat(0x2d2822), dark = mat(0x201d19), sole = mat(0x2a2522), lace = mat(0xa8936c);
    this.leg.scale.setScalar(0.55);
    attach(this.hip, cloth, 0.2, 0.52, 0.22, 0, -0.2, 0);
    this.knee.position.y = -0.45;
    attach(this.knee, cloth, 0.175, 0.4, 0.185, 0, -0.14, 0);
    attach(this.knee, fold, 0.19, 0.07, 0.2, 0, -0.29, 0);            // the hem, over the boot
    attach(this.knee, boot, 0.145, 0.2, 0.16, 0, -0.37, 0, Math.PI);
    this.foot.position.y = -0.45;
    attach(this.foot, boot, 0.15, 0.31, 0.13, 0, -0.01, -0.07, -Math.PI / 2);
    attach(this.foot, dark, 0.14, 0.1, 0.1, 0, 0.005, -0.2, -Math.PI / 2);
    attach(this.foot, sole, 0.16, 0.035, 0.36, 0, -0.08, -0.075);
    for (const z of [-0.05, -0.095, -0.14]) attach(this.foot, lace, 0.09, 0.014, 0.018, 0, 0.062, z);
    this.knee.add(this.foot); this.hip.add(this.knee); this.leg.add(this.hip);
  }

  private buildToss() {
    for (const [r, g, b, s] of [[1, 0.3, 0.02, 1], [1.5, 0.85, 0.16, 0.6]]) {
      const m = glowMat(0xffffff); m.color.setRGB(r, g, b);
      const f = new THREE.Mesh(tongue, m); f.userData.size = s; this.rag.push(f); this.bottle.add(f);
    }
    this.toss.add(this.bottle, this.grenade, this.tossArm);
  }

  private buildWrap() {
    const skin = mat(SKIN), sleeve = mat(SLEEVE), white = mat(CLOTH, 'none', CLOTH, 0.22), g = this.fore;
    // The left forearm lies along x, fist to the right, sleeve pushed up.
    attach(g, skin, 0.095, 0.3, 0.095, 0.02, 0, 0, 0, 0, -Math.PI / 2);
    attach(g, mat(GLOVE), 0.115, 0.1, 0.12, 0.225, 0.005, 0);
    attach(g, mat(KNUCKLE), 0.04, 0.09, 0.1, 0.275, 0.01, 0);
    attach(g, mat(CUFF), 0.06, 0.13, 0.13, -0.12, 0, 0);
    attach(g, sleeve, 0.135, 0.34, 0.135, -0.29, 0, 0, 0, 0, -Math.PI / 2);
    this.cut = attach(g, mat(0x7a1d14), 0.05, 0.02, 0.05, 0.012, 0.042, 0.015);  // what the bandage is for
    for (let i = 0; i < 4; i++) {
      const o = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.06, 0.046, 9), i % 2 ? mat(0xb5aa90, 'none', 0xb5aa90, 0.18) : white);
      o.rotation.set(0, 0, Math.PI / 2 + (i % 2 ? 0.09 : -0.07)); o.position.set(-0.05 + i * 0.041, 0, 0);
      this.bands.push(o); g.add(o);
    }
    this.roll = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.05, 9), white); this.roll.rotation.z = Math.PI / 2;
    this.strip = new THREE.Mesh(new THREE.BoxGeometry(0.042, 1, 0.006), white);
    this.wrap.add(g, this.winder, this.roll, this.strip);
  }

  private buildAxe() {
    this.axe.scale.setScalar(0.62);
    this.haft.add(this.tool);
    this.axe.add(this.haft, this.low, this.high);
  }

  /** `chop` is seconds into a swing of the axe, or a negative number. */
  update(dt: number, act: Act | null, t: number, armed: boolean, chop: number, bobX: number, bobY: number, throwingGrenade = false) {
    this.clock += dt;
    // Two hands on the job, or only one leg: how far the weapon goes down.
    const low = !act ? 0 : act === 'kick' ? (t < 0.4 ? 0.45 : 0) : act === 'throw' ? (t < 0.68 ? 0.4 : 0) : t < ACTS[act].time - 0.2 ? 1 : 0;
    this.stow += (low - this.stow) * (1 - Math.exp(-15 * dt));
    this.leg.visible = act === 'kick'; this.toss.visible = act === 'throw'; this.wrap.visible = act === 'wrap'; this.grab.visible = act === 'takedown'; this.chime.visible = act === 'ring';
    this.axe.visible = armed;
    if (act === 'kick') this.poseKick(t);
    else if (act === 'throw') this.poseToss(t, throwingGrenade);
    else if (act === 'wrap') this.poseWrap(t);
    else if (act === 'ring') this.poseRing(t);
    else if (act === 'takedown') {
      const away = ramp(0.55, 0.78, t) * 0.8;
      let k = sample(GRAB_L, t); reach(this.gl, k[0], k[1], k[2], -0.46, -0.16 - away, -0.5 + away * 0.4);
      k = sample(GRAB_R, t); reach(this.gr, k[0], k[1], k[2], 0.46, -0.42 - away, -0.16);
    }
    if (armed) this.poseAxe(chop, bobX, bobY);
  }

  /** Send the glove to a point in the world, `w` of the way from out of sight. `left` is the other hand. */
  extend(to: THREE.Vector3 | null, w = 0, left = false) {
    const on = this.offer.visible = !!to && w > 0.01; if (!on) return; this.root.updateWorldMatrix(true, false);
    const s = left ? -1 : 1; at.copy(to!).applyMatrix4(this.inverse.copy(this.root.matrixWorld).invert()); const far = at.length(); if (far > 0.74) at.multiplyScalar(0.74 / far);
    const x = s * 0.36 + (at.x - s * 0.36) * w, y = -0.72 + (at.y + 0.72) * w, z = -0.3 + (at.z + 0.3) * w; reach(this.glove, x, y, z, s * 0.4, -0.66, 0.02);
  }
  /** Where the glove is, in the world. */
  gloveAt(out: THREE.Vector3) { this.root.updateWorldMatrix(true, true); return this.glove.localToWorld(out.set(0, 0.02, -0.05)); }

  /** Lower a weapon group that has just been posed. */
  dip(g: THREE.Object3D) { g.position.y -= this.stow * 0.42; g.rotation.x -= this.stow * 0.5; }

  private poseKick(t: number) {
    const k = sample(KICK, t);
    this.hip.position.set(k[0], k[1], k[2]); this.hip.rotation.set(k[3], 0.06, 0);
    this.knee.rotation.x = k[4]; this.foot.rotation.x = k[5];
  }

  private poseToss(t: number, grenade: boolean) {
    pose(this.toss, THROW, t);
    this.bottle.visible = !grenade && t < ACTS.throw.at;
    this.grenade.visible = grenade && t < ACTS.throw.at;
    // The forearm hangs from an elbow that stays put, whichever way the wrist is bent.
    this.toss.updateMatrix(); at.set(-0.42, -0.62, -0.12);
    at.applyMatrix4(this.inverse.copy(this.toss.matrix).invert()); reach(this.tossArm, 0, 0.02, 0, at.x, at.y, at.z);
    if (grenade) return;
    for (const f of this.rag) {
      const s = f.userData.size * (0.8 + 0.2 * Math.sin(this.clock * 31 + f.id) + 0.15 * Math.sin(this.clock * 19));
      f.position.set(0.012, 0.235, s < 0.8 ? 0.012 : 0); f.scale.set(0.035 * s, 0.12 * s, 0.035 * s);
      // Flames rise, however the bottle is held.
      f.rotation.set(-this.toss.rotation.x * 0.8, 0, -this.toss.rotation.z);
    }
  }

  private poseRing(t: number) {
    pose(this.chime, RING, t);
    this.chime.rotation.z += 0.42 * Math.sin((t - ACTS.ring.at) * 23) * ramp(0.3, 0.42, t) * (1 - ramp(0.95, 1.15, t));
    this.bell.position.set(0, -0.15, 0); this.chime.updateMatrix(); at.set(-0.42, -0.66, -0.1).applyMatrix4(this.inverse.copy(this.chime.matrix).invert()); reach(this.ringArm, 0, 0.01, 0, at.x, at.y, at.z);
  }

  private poseWrap(t: number) {
    pose(this.fore, ARM, t);
    this.fore.updateMatrix();
    // Four turns round the arm, each laying one band beside the last.
    const u = Math.max(0, Math.min(3.999, (t - 0.38) / 1.4 * 4)), n = Math.floor(u), turn = (u - n) * Math.PI * 2, x = -0.05 + 0.041 * Math.min(3, u);
    for (let i = 0; i < 4; i++) {
      const on = Math.max(0, Math.min(1, (u - i) * 1.6)), b = this.bands[i];
      b.visible = on > 0; b.scale.set(0.75 + 0.25 * on, 1, 0.75 + 0.25 * on);
    }
    this.cut.visible = u < 1.2;
    const come = ramp(0.1, 0.36, t), tug = ramp(1.78, 1.92, t), go = ramp(1.95, 2.2, t), r = 0.125 + 0.03 * Math.sin(turn);
    at.set(x + 0.02, Math.cos(turn) * r, Math.sin(turn) * r).applyMatrix4(this.fore.matrix);
    const hx = at.x + (1 - come) * 0.3 + tug * 0.13 + go * 0.12, hy = at.y - (1 - come) * 0.45 + tug * 0.05 - go * 0.6, hz = Math.max(-0.62, at.z);
    reach(this.winder, hx + 0.035, hy - 0.02, hz + 0.02, 0.42, -0.62, -0.16);
    this.roll.position.set(hx, hy + 0.025, hz - 0.01);
    // The cloth between the arm and the roll.
    const s = this.strip; s.visible = t > 0.36 && t < 1.97;
    dir.set(x, 0, 0).applyMatrix4(this.fore.matrix); at.copy(this.roll.position).sub(dir);
    const d = at.length(); s.position.copy(dir).addScaledVector(at, 0.5); s.scale.y = d; s.quaternion.setFromUnitVectors(up, at.normalize());
  }

  private poseAxe(chop: number, bobX: number, bobY: number) {
    const h = this.haft, live = chop >= 0;
    pose(h, CHOPS, live ? chop : 0);
    if (!live) { h.position.x += bobX * 1.4; h.position.y += bobY; h.rotation.z += bobX * 0.6; }
    this.dip(h);
    // Carried with its cheek turned to the eye, swung edge first.
    this.tool.rotation.y = 0.75 * (live ? 1 - ramp(0, 0.25, chop) + ramp(0.7, 1.05, chop) : 1);
    h.updateMatrix();
    // The upper hand slides down to the lower one as the axe falls, and back up as it is lifted.
    const slide = live ? ramp(0.3, 0.45, chop) - ramp(0.66, 0.95, chop) : 0;
    at.set(0, -0.04, 0).applyMatrix4(h.matrix); reach(this.low, at.x, at.y, at.z, -0.36, -0.95, -0.1);
    at.set(0, 0.34 - slide * 0.24, 0).applyMatrix4(h.matrix); reach(this.high, at.x, at.y, at.z, 0.56, -0.8, 0.02);
  }
}
