import * as THREE from 'three';
import { smooth, unit, type Zombie } from '../zombies';

/** A leg of something on all fours: two bones and a foot, hung from the trunk. */
export interface Limb {
  hip: THREE.Group; knee: THREE.Group; foot: THREE.Group; a: number; b: number;
  /** Joint on the trunk, where the foot rests, and which way the knee points. */
  at: [number, number, number]; rest: [number, number]; pole: [number, number, number];
  /** Height and set-back of the foot joint over the sole. */
  ankle: number; back: number; front: boolean;
}
export interface Gait { height: number; reach: number; lift: number; bob: number }

const H = new THREE.Vector3(), F = new THREE.Vector3(), D = new THREE.Vector3(), P = new THREE.Vector3(), K = new THREE.Vector3(), X = new THREE.Vector3();
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), R = new THREE.Quaternion(), UP = new THREE.Vector3(1, 0, 0);

export function limb(z: Zombie, l: Omit<Limb, 'hip' | 'knee' | 'foot'>): Limb {
  const out: Limb = { ...l, hip: new THREE.Group(), knee: new THREE.Group(), foot: new THREE.Group() };
  out.knee.position.y = -l.a; out.foot.position.y = -l.b;
  out.knee.add(out.foot); out.hip.add(out.knee); z.group.add(out.hip);
  z.limbs.push(out);
  return out;
}

/** Where the leg hangs from, as the trunk is turned now. */
function joint(z: Zombie, l: Limb) { return H.set(...l.at).applyEuler(z.upper.rotation).add(z.upper.position); }

/** Bend a leg so that its foot joint comes to F, with the knee towards the pole. The sole keeps `pitch`. */
function place(l: Limb, pitch: number) {
  D.copy(F).sub(H);
  const d = Math.min(l.a + l.b - 0.002, Math.max(Math.abs(l.a - l.b) + 0.02, D.length())), cos = (l.a * l.a + d * d - l.b * l.b) / (2 * l.a * d);
  D.normalize();
  P.set(...l.pole); P.addScaledVector(D, -P.dot(D)).normalize();
  K.copy(D).multiplyScalar(cos).addScaledVector(P, Math.sqrt(Math.max(0, 1 - cos * cos)));   // along the first bone
  P.addScaledVector(K, -P.dot(K)).normalize(); K.negate();
  M.makeBasis(X.crossVectors(K, P), K, P);
  l.hip.position.copy(H); l.hip.quaternion.setFromRotationMatrix(M);
  const fold = Math.PI - Math.acos(Math.max(-1, Math.min(1, (l.a * l.a + l.b * l.b - d * d) / (2 * l.a * l.b))));
  l.knee.rotation.set(fold, 0, 0);
  l.foot.quaternion.copy(Q.copy(l.hip.quaternion).multiply(l.knee.quaternion).invert()).multiply(R.setFromAxisAngle(UP, pitch));
}

/** Four feet: planted ones stay where they are while the body passes over them. `air` is 1 in the middle of a leap, `rear` 1 with the hands off the floor and spread. */
export function walk(z: Zombie, g: Gait, air = 0, crouch = 0, rear = 0) {
  const k = z.stride, u0 = z.walkPhase / (Math.PI * 2), span = Math.max(0.05, z.span), run = unit((span - 0.9) / 0.6);
  z.limbs.forEach((l, i) => {
    joint(z, l);
    const left = i % 2 === 0;   // front left, front right, hind left, hind right
    const trot = l.front === left ? 0 : 0.5, bound = (l.front ? 0 : 0.45) + (left ? 0 : 0.14), u = (u0 + trot + (bound - trot) * run + 8) % 1;
    const travel = Math.min(span * 0.62, g.reach), duty = travel / span;
    let fz: number, up = 0, pitch = 0;
    if (u < duty) { fz = travel / 2 - u * span; pitch = 0.5 * smooth(unit((u / duty - 0.7) / 0.3)); }
    else { const t = (u - duty) / (1 - duty); fz = -travel / 2 + travel * smooth(t); up = g.lift * Math.sin(Math.PI * t); pitch = 0.5 * (1 - t); }
    const forward = l.front ? 1 : -1;
    F.set(l.rest[0] * (1 + 0.25 * crouch), l.ankle + up * k, l.rest[1] + fz * k - l.back + forward * 0.08 * crouch);
    if (air > 0) { F.y += (0.16 + (l.front ? 0.06 : 0)) * air; F.z += forward * 0.3 * air; F.x *= 1 - 0.3 * air; pitch = pitch * (1 - air) + 0.9 * air; }
    if (rear > 0 && l.front) { F.y += 0.62 * rear; F.z += 0.12 * rear; F.x *= 1 + 0.55 * rear; }
    place(l, l.front && rear > 0 ? 0.8 * rear : pitch * Math.max(k, air));
  });
}

/** Over on its side, legs stretched out stiffly. */
export function topple(z: Zombie, rate: number) {
  const g = z.group, side = z.hurtSide, up = z.upper;
  g.rotation.z += (side * 1.5 - g.rotation.z) * rate; g.rotation.x += -g.rotation.x * rate;
  up.rotation.x += (0.05 - up.rotation.x) * rate; up.rotation.y += -up.rotation.y * rate; up.rotation.z += -up.rotation.z * rate;
  z.head.rotation.x += (0.35 - z.head.rotation.x) * rate; z.head.rotation.y += -z.head.rotation.y * rate; z.head.rotation.z += (0.2 * side - z.head.rotation.z) * rate;
  z.limbs.forEach((l, i) => {
    joint(z, l); l.hip.position.copy(H);
    R.setFromEuler(E.set((l.front ? -0.5 : 0.45) + (i % 2 ? 0.25 : -0.1), 0, (i % 2 ? 1 : -1) * 0.08));
    l.hip.quaternion.slerp(R, rate);
    l.knee.rotation.x += ((l.front ? 0.5 : 0.35) - l.knee.rotation.x) * rate; l.foot.quaternion.slerp(R.setFromEuler(E.set(0.5, 0, 0)), rate);
  });
  // It rolls over its own middle and not over its feet.
  const by = Math.sin(g.rotation.z) * up.position.y;
  z.offX = Math.cos(z.yaw) * by; z.offZ = -Math.sin(z.yaw) * by;
}
const E = new THREE.Euler();
