import * as THREE from 'three';
import { mat } from './materials';
import { flask, type Hands } from './hands';
import { cube, type Person } from './people';
import { attach } from './zombies';
import type { Pt } from './nav';

/** One of the two in a handover: somebody we can see, or the player behind their own eyes. */
export interface Party extends Pt {
  /** Send a hand to a point in the world, `w` of the way there. */
  reach(at: THREE.Vector3, w: number, second?: boolean): void;
  /** Can it use both hands? */
  two?: boolean;
  /** Where that hand really is. */
  palm(out: THREE.Vector3): THREE.Vector3;
  letGo(): void;
  /** How high up things change hands with this one. */
  high: number;
}
export function body(p: Person, right = p.rightFree): Party {
  return {
    get x() { return p.x; }, get z() { return p.z; }, get high() { return p.seat ? 0.98 : 1.12; },
    reach(at, w, second) { const h = right !== !!second ? p.wantR : p.wantL; h.at.copy(at); h.w = w; },
    palm: (out) => p.palmAt(right, out), letGo: () => p.freeHands(), two: true,
  };
}
export function eyes(at: { x: number; z: number; eyeY: number }, hands: Hands, left = false): Party {
  return {
    get x() { return at.x; }, get z() { return at.z; }, get high() { return at.eyeY - 0.19; },
    reach(to, w) { hands.extend(to, w, left); }, palm: (out) => hands.gloveAt(out), letGo: () => hands.extend(null),
  };
}

const ease = (a: number, b: number, t: number) => { const u = Math.max(0, Math.min(1, (t - a) / (b - a))); return u * u * (3 - 2 * u); };
const M = new THREE.Vector3(), A = new THREE.Vector3(), B = new THREE.Vector3(), HOME = new THREE.Vector3(), C = new THREE.Vector3();

/** Something two people do with their hands. `now` is the moment they touch, and nothing has changed hands before it. */
export abstract class Touch {
  t = 0; done = false; private told = false;
  constructor(readonly from: Party, readonly to: Party, private now: () => void, readonly secs: number, readonly at: number) {}
  update(dt: number) { if (this.done) return; this.t += dt; if (this.t >= this.at) this.tell(); this.pose(this.t); if (this.t >= this.secs) this.finish(); }
  private tell() { if (this.told) return; this.told = true; this.now(); }
  /** Over at once: what was to change hands has done so. */
  finish() { if (this.done) return; this.done = true; this.tell(); this.from.letGo(); this.to.letGo(); this.clear(); }
  protected abstract pose(t: number): void;
  protected clear() {}
  /** Where they meet: between the two, a little nearer to whoever takes it, and no further from the eyes than an arm. */
  protected meet(out: THREE.Vector3, y = 0) {
    const a = this.from, b = this.to, d = Math.max(0.01, Math.hypot(b.x - a.x, b.z - a.z)), k = Math.max(0.42, Math.min(0.6, 1 - 0.6 / d));
    return out.set(a.x + (b.x - a.x) * k, Math.max(a.high, b.high) + y, a.z + (b.z - a.z) * k);
  }
  protected toward(p: Party, q: Party, out: THREE.Vector3, far: number, y: number) { const d = Math.max(0.01, Math.hypot(q.x - p.x, q.z - p.z)); return out.set(p.x + (q.x - p.x) / d * far, y, p.z + (q.z - p.z) / d * far); }
}

/** Held out, reached for, held by both, and only then taken. */
export class Handover extends Touch {
  /** `keep` leaves it in the hand of whoever took it. */
  constructor(from: Party, to: Party, private item: THREE.Object3D, private scene: THREE.Object3D, now: () => void, private keep = false, private wide = 0) { super(from, to, now, keep ? 1.75 : 2.15, 1.12); item.visible = false; scene.add(item); }
  protected pose(t: number) {
    const { from, to, item } = this, yaw = Math.atan2(to.x - from.x, to.z - from.z); this.meet(M);
    // The giver brings it up from the side and holds it out until it has been taken.
    this.toward(from, to, HOME, 0.24, from.high - 0.16); A.copy(HOME).lerp(M, ease(0.2, 0.7, t)); A.x -= Math.sin(yaw) * 0.045; A.z -= Math.cos(yaw) * 0.045; this.both(from, A, ease(0, 0.32, t) * (1 - ease(1.25, 1.75, t)), yaw);
    // The other one sees it coming and comes to meet it.
    this.toward(to, from, HOME, 0.26, to.high - 0.1); B.copy(M).lerp(HOME, ease(1.26, 1.7, t)); B.x += Math.sin(yaw) * 0.045 * (1 - ease(1.26, 1.7, t)); B.z += Math.cos(yaw) * 0.045 * (1 - ease(1.26, 1.7, t)); this.both(to, B, ease(0.38, 0.98, t) * (this.keep ? 1 : 1 - ease(1.72, 2.12, t)), yaw + Math.PI);
    if (this.wide) { this.grip(from, A, yaw); this.grip(to, B, yaw + Math.PI); } else { from.palm(A); to.palm(B); } item.position.copy(A).lerp(B, 0.5 * ease(0.96, 1.08, t) + 0.5 * ease(1.12, 1.26, t)); item.rotation.y = yaw; item.visible = t > 0.16 && (this.keep || t < 1.95); item.updateMatrixWorld(true);
  }
  /** Something wide is carried by its two ends. */
  private both(p: Party, at: THREE.Vector3, w: number, yaw: number) {
    if (!this.wide) { p.reach(at, w); return; } const sx = -Math.cos(yaw) * this.wide, sz = Math.sin(yaw) * this.wide;
    C.copy(at); C.x += sx; C.z += sz; p.reach(C, w); C.x -= 2 * sx; C.z -= 2 * sz; p.reach(C, w, true);
  }
  private grip(p: Party, out: THREE.Vector3, yaw: number) { p.palm(out); out.x += Math.cos(yaw) * this.wide; out.z -= Math.sin(yaw) * this.wide; }
  protected clear() { if (!this.keep) this.scene.remove(this.item); }
}

/** One holds out an arm, and the other takes it by the wrist and sees to it: a bandage going round, or a needle. */
export class Tend extends Touch {
  constructor(from: Party, to: Party, private item: THREE.Object3D, private scene: THREE.Object3D, now: () => void, private needle = false) { super(from, to, now, needle ? 2.6 : 3, needle ? 1.5 : 2.2); item.visible = false; scene.add(item); }
  protected pose(t: number) {
    const { from, to, item } = this, end = this.secs, yaw = Math.atan2(to.x - from.x, to.z - from.z), sx = Math.cos(yaw), sz = -Math.sin(yaw), out = 1 - ease(end - 0.5, end, t);
    this.meet(M, this.needle ? -0.04 : 0); to.reach(M, ease(0, 0.55, t) * out);
    // The far hand under the wrist, the near one at work on the forearm.
    const w = ease(0.35, 0.85, t) * out; A.copy(M); A.y -= 0.05; from.reach(A, w, true);
    const turn = this.needle ? 0 : Math.max(0, Math.min(t, end - 0.7) - 0.9) * 8.5, press = this.needle ? 0.07 * (1 - ease(0.95, 1.25, t)) : 0; B.copy(M); B.x += Math.sin(yaw) * 0.1; B.z += Math.cos(yaw) * 0.1; const r = this.needle ? 0 : 0.075;
    B.x += sx * Math.cos(turn) * r; B.z += sz * Math.cos(turn) * r; B.y += (this.needle ? 0.06 + press : Math.sin(turn) * r); from.reach(B, w);
    from.palm(A); item.position.copy(A); item.rotation.y = yaw; item.visible = t > 0.4 && t < end - 0.35; item.updateMatrixWorld(true);
  }
  protected clear() { this.scene.remove(this.item); }
}

const box = (g: THREE.Object3D, c: number, w: number, h: number, d: number, x = 0, y = 0, z = 0) => attach(g, mat(c), w, h, d, x, y, z, 0, 0, 0, cube);
/** What goes from hand to hand. Each lies along z with its middle in the palm. */
export const GOODS = {
  rounds: () => { const g = new THREE.Group(); box(g, 0x8a3a24, 0.07, 0.05, 0.12); box(g, 0xd8c79a, 0.072, 0.02, 0.09, 0, 0.004); for (let i = 0; i < 3; i++) box(g, 0xc79a3e, 0.012, 0.02, 0.012, -0.02 + i * 0.02, 0.034, 0.02); return g; },
  bottle: () => { const g = new THREE.Group(), f = flask(); f.position.y = -0.09; g.add(f); return g; },
  gauze: () => { const g = new THREE.Group(), m = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.055, 9), mat(0xd9d0b8)); m.rotation.z = Math.PI / 2; g.add(m); return g; },
  needle: () => { const g = new THREE.Group(); box(g, 0xe6e2d2, 0.024, 0.024, 0.11, 0, 0, 0.01); box(g, 0x4f8a70, 0.026, 0.026, 0.04, 0, 0, 0.02); box(g, 0xb4bcc0, 0.006, 0.006, 0.05, 0, 0, 0.09); return g; },
  key: () => { const g = new THREE.Group(); box(g, 0xc2a45a, 0.012, 0.012, 0.08, 0, 0, 0.03); box(g, 0xc2a45a, 0.035, 0.012, 0.03, 0, 0, -0.02); box(g, 0xa82a1c, 0.03, 0.006, 0.05, 0, -0.012, -0.065); return g; },
  paper: () => { const g = new THREE.Group(); box(g, 0xe6dcc0, 0.11, 0.004, 0.15); for (let i = 0; i < 4; i++) box(g, 0x4a4436, 0.075, 0.002, 0.006, 0, 0.004, -0.045 + i * 0.026); return g; },
  crackers: () => { const g = new THREE.Group(); box(g, 0xc23b2c, 0.1, 0.045, 0.19); box(g, 0xe6dcc0, 0.06, 0.004, 0.12, 0, 0.025); return g; },
} satisfies Record<string, () => THREE.Object3D>;
export type Good = keyof typeof GOODS;
