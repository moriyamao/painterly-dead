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
