import * as THREE from 'three';
import { boxGeo, mat } from './materials';

/** What the player wears: olive sleeves over dark gloves. */
export const SLEEVE = 0x4b5238, CUFF = 0x5d6446, GLOVE = 0x2f3129, KNUCKLE = 0x3d4034;

const part = (to: THREE.Object3D, c: number, w: number, h: number, d: number, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) => {
  const o = new THREE.Mesh(boxGeo(w, h, d), mat(c)); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); to.add(o); return o;
};

/** The M16, muzzle towards -z, with both hands on it. The magazine and the left hand are groups of their own, for the reload. */
export class Rifle {
  root = new THREE.Group();
  private mag = new THREE.Group(); private left = new THREE.Group();
  constructor() {
    const g = this.root, steel = 0x4a5057, dark = 0x33373c, worn = 0x727a82;
    g.scale.setScalar(0.8);
    part(g, steel, 0.048, 0.075, 0.25, 0, 0, 0); part(g, dark, 0.044, 0.04, 0.2, 0, 0.05, -0.01);
    part(g, worn, 0.01, 0.026, 0.07, 0.026, 0.012, -0.03);                                         // ejection port
    // The carry handle that everybody knows it by.
    part(g, dark, 0.022, 0.018, 0.17, 0, 0.098, -0.01); part(g, dark, 0.022, 0.04, 0.022, 0, 0.076, 0.065); part(g, dark, 0.022, 0.04, 0.022, 0, 0.076, -0.085);
    part(g, dark, 0.062, 0.062, 0.23, 0, 0.008, -0.24); for (let i = 0; i < 4; i++) part(g, steel, 0.066, 0.048, 0.012, 0, 0.008, -0.16 - i * 0.052);
    part(g, worn, 0.02, 0.02, 0.2, 0, 0.012, -0.44); part(g, dark, 0.03, 0.03, 0.05, 0, 0.012, -0.55);
    part(g, dark, 0.014, 0.075, 0.018, 0, 0.055, -0.385); part(g, 0xd9cfb4, 0.006, 0.01, 0.006, 0, 0.096, -0.385);   // front sight
    part(g, dark, 0.038, 0.1, 0.045, 0, -0.08, 0.085, 0.35); part(g, dark, 0.042, 0.09, 0.22, 0, -0.022, 0.24, 0.06);
    part(this.mag, dark, 0.03, 0.12, 0.062, 0, -0.06, 0); part(this.mag, steel, 0.03, 0.07, 0.06, 0, -0.145, -0.014, 0.22); g.add(this.mag);
    part(g, GLOVE, 0.088, 0.09, 0.09, 0.004, -0.075, 0.095, 0.3); part(g, SLEEVE, 0.098, 0.098, 0.36, 0.05, -0.16, 0.3, 0.32, 0.2); part(g, CUFF, 0.104, 0.104, 0.05, 0.015, -0.11, 0.15, 0.32, 0.2);
    part(this.left, GLOVE, 0.09, 0.07, 0.11, -0.004, -0.045, 0, 0, 0.1); part(this.left, KNUCKLE, 0.03, 0.05, 0.1, 0.042, -0.015, 0); part(this.left, CUFF, 0.1, 0.1, 0.05, -0.05, -0.075, 0.095, 0.25, -0.5); part(this.left, SLEEVE, 0.095, 0.095, 0.4, -0.13, -0.12, 0.25, 0.25, -0.5);
    g.add(this.left);
  }
  /** `t` runs 0 to 1 over a reload and is negative without one. Returns where the barrel ends, in camera space. */
  pose(bobX: number, bobY: number, recoil: number, t: number, tip: THREE.Vector3) {
    const k = t < 0 ? 0 : Math.min(1, t / 0.12, (1 - t) / 0.14), out = t < 0 ? 0 : t < 0.3 ? Math.max(0, (t - 0.14) / 0.16) : t < 0.62 ? 1 : Math.max(0, 1 - (t - 0.62) / 0.14);
    const g = this.root;
    g.position.set(0.185 + bobX - k * 0.05, -0.19 + bobY * 0.6 + recoil * 0.008 - k * 0.02, -0.37 + recoil * 0.045);
    g.rotation.set(recoil * 0.05 + k * 0.3, 0.03 + k * 0.25, -k * 0.5);
    tip.set(0, 0.01, -0.48).applyEuler(g.rotation).add(g.position);
    this.mag.position.set(-out * 0.03, -0.04 - out * out * 0.34, -0.05 + out * 0.06); this.mag.visible = out < 0.98;
    this.left.position.set(-k * 0.02 - out * 0.05, -0.028 - k * 0.1 - out * out * 0.3, -0.25 + k * 0.2 + out * 0.06);
  }
}

/** Seconds from the shot until the bolt is home again, and what one reload takes. */
export const LONG = { bolt: 1.3, reload: 2.9, magazine: 5 };
/** Private Manalo's rifle: a long barrel on two legs, a scope over it, and a bolt that is worked by hand after every shot. */
export class LongRifle {
  root = new THREE.Group();
  private bolt = new THREE.Group(); private mag = new THREE.Group(); private hand = new THREE.Group(); private casing: THREE.Mesh;
  constructor() {
    // Lighter than it would be by day: nobody lights a torch up there, so only the sky falls on it.
    const g = this.root, steel = 0x76808a, dark = 0x4d555c, stock = 0x8b9168, worn = 0xb4bdc4, glove = 0x5f6152, sleeve = 0x858c66, cuff = 0x9ba278; g.scale.setScalar(0.8);
    // Stock, with a pad for the cheek; the action lies in it.
    part(g, stock, 0.056, 0.07, 0.62, 0, -0.028, -0.1); part(g, stock, 0.05, 0.12, 0.26, 0, -0.06, 0.33, 0.06); part(g, dark, 0.056, 0.13, 0.03, 0, -0.068, 0.47, 0.06); part(g, 0xa0a67c, 0.052, 0.035, 0.18, 0, 0.018, 0.31); part(g, stock, 0.044, 0.12, 0.055, 0, -0.1, 0.13, 0.4);
    part(g, steel, 0.046, 0.05, 0.3, 0, 0.022, 0); part(g, dark, 0.012, 0.024, 0.09, 0.021, 0.03, 0.0);
    // The barrel, longer than anything else in the game, and its brake.
    part(g, steel, 0.028, 0.028, 0.5, 0, 0.022, -0.4); part(g, steel, 0.022, 0.022, 0.42, 0, 0.022, -0.84); part(g, dark, 0.036, 0.034, 0.09, 0, 0.022, -1.08); for (const z of [-1.06, -1.1]) part(g, worn, 0.038, 0.012, 0.012, 0, 0.022, z);
    for (const s of [-1, 1]) { part(g, dark, 0.014, 0.2, 0.014, s * 0.055, -0.115, -0.44, 0.1, 0, s * 0.42); part(g, dark, 0.03, 0.012, 0.03, s * 0.098, -0.212, -0.45); } part(g, dark, 0.05, 0.03, 0.05, 0, -0.03, -0.43);
    // The scope on two rings, with caps turned up.
    part(g, dark, 0.034, 0.034, 0.3, 0, 0.094, 0.0); part(g, dark, 0.052, 0.052, 0.09, 0, 0.094, -0.18); part(g, dark, 0.046, 0.046, 0.07, 0, 0.094, 0.17); part(g, 0x5f97a6, 0.04, 0.04, 0.004, 0, 0.094, -0.226); part(g, 0x2a4450, 0.036, 0.036, 0.004, 0, 0.094, 0.206); part(g, dark, 0.026, 0.03, 0.03, 0, 0.122, 0); part(g, dark, 0.03, 0.026, 0.03, 0.03, 0.094, 0); for (const z of [-0.08, 0.09]) part(g, steel, 0.042, 0.06, 0.022, 0, 0.066, z);
    part(this.mag, dark, 0.034, 0.075, 0.09, 0, 0, 0); g.add(this.mag);
    // The bolt turns and slides; the right hand goes with it.
    part(this.bolt, worn, 0.024, 0.024, 0.13, 0, 0, 0); part(this.bolt, worn, 0.062, 0.013, 0.013, 0.036, -0.008, 0.045, 0, 0, -0.3); part(this.bolt, dark, 0.026, 0.026, 0.026, 0.072, -0.02, 0.045); g.add(this.bolt);
    const h = this.hand; part(h, glove, 0.088, 0.082, 0.095, 0, 0, 0, 0.3); part(h, 0x787b68, 0.092, 0.03, 0.06, 0, 0.03, -0.02, 0.3); part(h, cuff, 0.102, 0.102, 0.05, 0.035, -0.035, 0.075, 0.25, 0.5); part(h, sleeve, 0.096, 0.096, 0.36, 0.13, -0.08, 0.23, 0.25, 0.5); g.add(h);
    // The left hand holds the stock down on the bag from below.
    part(g, glove, 0.088, 0.07, 0.11, -0.03, -0.09, 0.27, 0, 0.5); part(g, cuff, 0.1, 0.1, 0.05, -0.085, -0.105, 0.33, 0.1, -0.9); part(g, sleeve, 0.095, 0.095, 0.36, -0.22, -0.14, 0.42, 0.1, -0.95);
    this.casing = part(g, 0xc79a3c, 0.016, 0.016, 0.06, 0, 0, 0);
  }
  /** `t`: seconds since the shot, or a lot. `load` runs 0 to 1 over a reload and is negative without one. `low` 1 is laid down, out of the way. Returns where the barrel ends. */
  pose(t: number, load: number, kick: number, low: number, tip: THREE.Vector3) {
    const span = (a: number, b: number, v: number) => { const u = Math.max(0, Math.min(1, (v - a) / (b - a))); return u * u * (3 - 2 * u); };
    const up = span(0.3, 0.4, t) - span(0.86, 0.97, t), back = span(0.42, 0.58, t) - span(0.7, 0.86, t), reach = span(0.14, 0.3, t) - span(0.98, 1.2, t);
    const k = load < 0 ? 0 : Math.min(1, load / 0.12, (1 - load) / 0.12), out = load < 0 ? 0 : load < 0.4 ? span(0.14, 0.32, load) : 1 - span(0.5, 0.68, load), g = this.root;
    g.position.set(0.12 + 0.02 * reach, -0.165 - low * 0.5 - k * 0.03 - 0.008 * back, -0.34 + kick * 0.09 + 0.012 * back); g.rotation.set(kick * 0.05 + 0.02 * back - low * 0.5, 0.012 + 0.03 * reach, -0.1 * reach - k * 0.16);
    tip.set(0, 0.018, -0.93).applyEuler(g.rotation).add(g.position);
    this.bolt.position.set(0, 0.034, 0.05 + back * 0.1); this.bolt.rotation.z = up * 1.15;
    this.mag.position.set(0, -0.09 - out * 0.26, -0.03 + out * 0.05); this.mag.visible = out < 0.97;
    const x = 0.075 * Math.cos(up * 1.15) + 0.02, y = 0.034 + 0.075 * Math.sin(up * 1.15) - 0.02;
    this.hand.position.set(0.004 + x * reach, -0.1 + (y + 0.1) * reach - k * 0.04 - out * 0.16, 0.13 + (0.1 + back * 0.1 - 0.13) * reach - k * 0.12);
    const fly = (t - 0.56) / 0.4; this.casing.visible = fly > 0 && fly < 1; if (this.casing.visible) { this.casing.position.set(0.03 + fly * 0.4, 0.05 + fly * 0.3 - fly * fly * 0.55, 0.02 + fly * 0.08); this.casing.rotation.set(fly * 9, fly * 6, 0); }
  }
}

/** The left hand alone: it goes out to something, closes on it, holds it up for a moment and puts it away. */
export class TakingHand {
  root = new THREE.Group(); private tags = new THREE.Group(); private from = new THREE.Vector3(-0.3, -0.62, -0.16); private show = new THREE.Vector3(-0.11, 0.05, -0.5); private to = new THREE.Vector3();
  constructor() {
    const g = this.root, glove = 0x4d5044, s = new THREE.Group(); s.name = 'sleeve'; g.add(s);
    // The back of the hand, four bent fingers, and the thumb against them.
    part(g, glove, 0.086, 0.046, 0.085, 0, 0, 0); part(g, 0x62665a, 0.09, 0.022, 0.03, 0, 0.02, -0.035);
    for (let i = 0; i < 4; i++) { const x = -0.034 + i * 0.0227; part(g, i % 2 ? glove : 0x575a4d, 0.02, 0.026, 0.05, x, 0.002, -0.063, -0.35); part(g, i % 2 ? glove : 0x575a4d, 0.02, 0.045, 0.022, x, -0.032, -0.086, 0.12); } part(g, glove, 0.024, 0.028, 0.065, 0.05, -0.02, -0.045, -0.25, 0.45);
    part(s, 0x6b7154, 0.09, 0.09, 0.05, 0, 0, 0.07); part(s, 0x585e46, 0.084, 0.084, 0.6, 0, 0, 0.38);
    for (const [x, r, z] of [[-0.012, 0.14, -0.09], [0.018, -0.17, -0.082]]) part(this.tags, 0xc4cbd0, 0.042, 0.068, 0.006, x, -0.165, z, 0, 0, r); for (const x of [-0.014, 0.014]) part(this.tags, 0x8a9196, 0.005, 0.09, 0.005, x, -0.09, -0.086, 0, 0, x * -6); g.add(this.tags);
    g.visible = false;
  }
  /** `t` runs from 0 to 1, `at` is what it takes, in the eyes' own space. From `TakingHand.has` on, it has it. */
  pose(t: number, at: THREE.Vector3) {
    const ease = (a: number, b: number) => { const u = Math.max(0, Math.min(1, (t - a) / (b - a))); return u * u * (3 - 2 * u); }, g = this.root; g.visible = t > 0 && t < 1; if (!g.visible) return;
    const out = ease(0, 0.28), near = ease(0.36, 0.56), away = ease(0.82, 1); this.to.copy(at); if (this.to.length() > 0.72) this.to.setLength(0.72);
    g.position.lerpVectors(this.from, this.to, out).lerp(this.show, near).lerp(this.from, away); g.rotation.set(0.1 - 0.55 * out + 0.35 * near, 0.12 - 0.5 * near, 0.12 * near); this.tags.visible = t > TakingHand.has; this.tags.rotation.z = 0.35 * Math.sin((t - 0.36) * 30) * (1 - near * 0.8); elbow(g, -0.42 + 0.12 * near, -0.72, 0.12);
  }
  static has = 0.33;
}

const BACK = new THREE.Vector3(0, 0, 1), way = new THREE.Vector3(), turn = new THREE.Quaternion();
/** Cuff and sleeve behind a fist that swings something. */
export function sleeve(to: THREE.Object3D) {
  const s = new THREE.Group(); s.name = 'sleeve'; s.position.set(0, -0.025, 0.01); to.add(s);
  part(s, GLOVE, 0.076, 0.076, 0.09, 0, 0, 0.05); part(s, CUFF, 0.1, 0.1, 0.05, 0, 0, 0.1); part(s, SLEEVE, 0.095, 0.095, 0.62, 0, 0, 0.42);
}
/** However the wrist turns, the forearm runs back down to an elbow that stays out of sight. */
export function elbow(held: THREE.Object3D, x = 0.36, y = -0.72, z = 0.02) {
  way.set(x, y, z).sub(held.position).normalize().applyQuaternion(turn.copy(held.quaternion).invert());
  held.getObjectByName('sleeve')!.quaternion.setFromUnitVectors(BACK, way);
}

/** The folding knife, blade up along y. */
export function knife() {
  const g = new THREE.Group(); sleeve(g);
  part(g, 0x8f2a20, 0.026, 0.13, 0.036, 0, -0.01, 0); part(g, 0xc9c2ae, 0.028, 0.022, 0.012, 0, 0.012, 0); part(g, 0xc9c2ae, 0.028, 0.012, 0.022, 0, 0.012, 0); part(g, 0x9aa1a5, 0.028, 0.02, 0.038, 0, 0.062, 0);
  part(g, 0xb9c0c2, 0.008, 0.15, 0.028, 0, 0.145, 0); part(g, 0xb9c0c2, 0.008, 0.05, 0.018, 0, 0.226, -0.004, -0.3);
  part(g, GLOVE, 0.088, 0.1, 0.1, 0, -0.02, 0.012); part(g, KNUCKLE, 0.092, 0.08, 0.03, 0, -0.02, -0.045);
  return g;
}
