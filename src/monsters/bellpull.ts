import * as THREE from 'three';
import { boxGeo, mat } from '../materials';
import { OFFSET, RIDE } from '../floors';
import { DULL_EYE, attach, smooth, unit } from '../zombies';

/**
 * What climbs onto the roof of the bus. Somebody on their way home in a long white shirt, two metres tall and
 * hardly wider than a coat hanger, with a plastic hand loop off some other bus jammed round one wrist. It is
 * nearly always upside down, so the wet shirt hangs over its face.
 * It is no Zombie: it never walks on a floor and nothing but the ride (src/ride.ts) tells it where to be.
 * Everything here is in the bus's own coordinates. `y` of the body is towards the head, `z` is its front.
 */
type Part = THREE.Mesh<THREE.BufferGeometry, THREE.MeshLambertMaterial>;
type V3 = [number, number, number];
const cube = boxGeo(1, 1, 1), DOWN = new THREE.Vector3(0, -1, 0);
const UPPER = 0.47, FORE = 0.48, THIGH = 0.5, SHIN = 0.52;
const YELLOW = 0xf0b91c, SHIRT = 0x47463d, WET = 0x31342f, SKIN = 0x2c332b, DARK = 0x0b090a;

/** Where every part of it should be. Hands and feet are points to reach for. */
export interface Hold {
  at: V3; /** Which way the top of the head and the chest point. */ crown: V3; front: V3;
  right: V3; left: V3; footR: V3; footL: V3;
  nod?: number; turn?: number; tilt?: number; /** Fingers: 0 flat, 1 a hook. */ curl?: number; jaw?: number; bend?: number;
}
interface Limb { root: THREE.Group; low: THREE.Group; end: THREE.Group; a: number; b: number; from: THREE.Vector3; goal: THREE.Vector3; pole: THREE.Vector3 }

export class BellPull {
  /** Stands where the bus stands in the world; the body moves about inside it. */
  readonly home = new THREE.Group(); private root = new THREE.Group(); readonly parts: Part[] = []; readonly tones: THREE.Color[] = [];
  /** Drawn at all, and with its eyes alight. */
  visible = false; angry = false;
  /** The face: covered, until the shirt tears. */
  bare = false;
  /** 1 just after it was hurt, going back to 0. */
  pain = 0;
  private waist = new THREE.Group(); private head = new THREE.Group(); private jaw = new THREE.Group(); private hood = new THREE.Group(); private face = new THREE.Group(); private rags = new THREE.Group();
  private loop = new THREE.Group(); private fingers: THREE.Group[] = [];
  private armR: Limb; private armL: Limb; private legR: Limb; private legL: Limb;
  private at = new THREE.Vector3(0, 9, 0); private want = new THREE.Vector3(); private turn = new THREE.Quaternion(); private goal = new THREE.Quaternion();
  private pose = { nod: 0, turn: 0, tilt: 0, curl: 0.4, jaw: 0, bend: 0 }; private t = 0;
  private cuff: { tone: THREE.Color; was: THREE.Color }[] = [];
  private m = new THREE.Matrix4(); private x = new THREE.Vector3(); private y = new THREE.Vector3(); private z = new THREE.Vector3(); private q = new THREE.Quaternion(); private v = new THREE.Vector3();

  constructor() {
    const shirt = mat(SHIRT, 'grunge'), wet = mat(WET, 'grunge'), skin = mat(SKIN, 'grunge'), pale = mat(0x2f362b, 'grunge'), dark = mat(DARK), nail = mat(0x2c2018), trouser = mat(0x2a2d33, 'grunge'), blood = mat(0x4b1410, 'grunge');
    const up = this.root; this.home.position.set(OFFSET[RIDE].x, 0, OFFSET[RIDE].z); this.home.add(up);
    // Ribs like a birdcage under cloth that sticks to them.
    attach(up, shirt, 0.36, 0.4, 0.2, 0, -0.16, 0); attach(up, wet, 0.4, 0.13, 0.17, 0, -0.01, -0.01);
    for (let i = 0; i < 4; i++) for (const s of [-1, 1]) attach(up, i % 2 ? shirt : wet, 0.15, 0.028, 0.03, s * 0.085, -0.1 - i * 0.065, 0.098, 0, s * 0.3, s * -0.22, cube);
    for (let i = 0; i < 5; i++) attach(up, wet, 0.035, 0.05, 0.05, 0, -0.03 - i * 0.075, -0.105, 0.3, 0, 0);                               // the spine
    attach(up, blood, 0.12, 0.2, 0.012, 0.08, -0.2, 0.108, 0, 0.1, 0.25, cube); attach(up, mat(0x2b2a2c), 0.028, 0.34, 0.014, -0.02, -0.18, 0.112, 0.02, 0, 0.06, cube);   // a tie, still done up
    this.waist.position.set(0, -0.33, 0); up.add(this.waist);
    attach(this.waist, shirt, 0.25, 0.32, 0.155, 0, -0.12, 0); attach(this.waist, wet, 0.22, 0.2, 0.15, 0, -0.27, 0); attach(this.waist, trouser, 0.27, 0.17, 0.18, 0, -0.38, 0); attach(this.waist, dark, 0.275, 0.03, 0.185, 0, -0.31, 0, 0, 0, 0, cube);
    for (const [x, z, h, a] of [[-0.09, 0.085, 0.3, 0.1], [0.08, 0.085, 0.22, -0.12], [0.06, -0.09, 0.34, 0.05], [-0.06, -0.09, 0.26, -0.08]]) attach(this.waist, x > 0 ? shirt : wet, 0.12, h, 0.03, x, -0.36, z, 0, 0, a);

    // A neck that is too long, and a head that is mostly jaw.
    attach(up, pale, 0.085, 0.24, 0.085, 0, 0.13, 0.015, 0.12); for (const s of [-1, 1]) attach(up, skin, 0.022, 0.2, 0.024, s * 0.03, 0.12, 0.05, 0.12, 0, s * -0.12);
    this.head.position.set(0, 0.24, 0.03); up.add(this.head); this.head.add(this.face, this.hood);
    attach(this.face, pale, 0.18, 0.25, 0.21, 0, 0.12, 0); attach(this.face, pale, 0.13, 0.12, 0.13, 0, 0.0, 0.045); attach(this.face, skin, 0.15, 0.035, 0.03, 0, 0.165, 0.098, 0, 0, 0, cube);
    for (const s of [-1, 1]) {
      attach(this.face, dark, 0.066, 0.05, 0.03, s * 0.045, 0.125, 0.095); attach(this.face, mat(0x6b5f2c, 'none', DULL_EYE), 0.03, 0.024, 0.024, s * 0.045, 0.124, 0.106); attach(this.face, skin, 0.045, 0.1, 0.03, s * 0.07, 0.05, 0.08, 0, s * 0.4, s * 0.3); attach(this.face, skin, 0.028, 0.06, 0.04, s * 0.092, 0.1, -0.01);
    }
    attach(this.face, skin, 0.03, 0.05, 0.03, 0, 0.085, 0.105);
    // black hair that hangs whichever way is down, which is over the top of the head
    for (const [x, z, h, a] of [[-0.06, 0.05, 0.34, 0.12], [0.05, 0.07, 0.28, -0.1], [0.08, -0.03, 0.4, -0.16], [-0.08, -0.05, 0.36, 0.14], [0, -0.08, 0.44, 0.02], [0.01, 0.02, 0.3, 0.05]]) attach(this.face, dark, 0.06, h, 0.05, x, 0.2 + h * 0.38, z, z * 1.4, 0, a);
    this.jaw.position.set(0, 0.03, 0.03); this.head.add(this.jaw);
    attach(this.jaw, skin, 0.115, 0.055, 0.12, 0, -0.06, 0.04); attach(this.jaw, dark, 0.085, 0.07, 0.05, 0, -0.018, 0.075);
    for (let i = 0; i < 5; i++) { attach(this.jaw, mat(0x6e664c), 0.011, 0.026, 0.01, -0.034 + i * 0.017, -0.034, 0.104, 0, 0, 0, cube); attach(this.face, mat(0x6e664c), 0.011, 0.024, 0.01, -0.034 + i * 0.017, 0.045, 0.112, 0, 0, 0, cube); }
    // The shirt, pulled down over all that and stuck to it: a brow, two pits, a mouth with cloth sucked into it.
    attach(this.hood, shirt, 0.235, 0.36, 0.265, 0, 0.09, 0.0); attach(this.hood, wet, 0.2, 0.2, 0.24, 0, -0.06, 0.01); attach(this.hood, shirt, 0.19, 0.04, 0.045, 0, 0.165, 0.128); attach(this.hood, wet, 0.045, 0.09, 0.05, 0, 0.09, 0.135);
    for (const s of [-1, 1]) { attach(this.hood, mat(0x191917, 'grunge'), 0.078, 0.062, 0.03, s * 0.052, 0.122, 0.121); attach(this.hood, dark, 0.04, 0.03, 0.02, s * 0.052, 0.12, 0.131); attach(this.hood, wet, 0.02, 0.26, 0.03, s * 0.09, 0.02, 0.115, 0, 0, s * 0.14); }
    attach(this.hood, mat(0x191917, 'grunge'), 0.12, 0.135, 0.03, 0, -0.01, 0.13); attach(this.hood, dark, 0.075, 0.09, 0.02, 0, -0.012, 0.142); attach(this.hood, blood, 0.1, 0.12, 0.02, 0.02, 0.06, 0.131, 0, 0, 0.2);
    // its tails hang past the crown when it is upside down
    this.rags.position.set(0, 0.2, 0); this.hood.add(this.rags);
    for (const [x, z, h, a, c] of [[-0.07, 0.09, 0.32, 0.08, 0], [0.06, 0.1, 0.22, -0.06, 1], [0.1, -0.02, 0.4, -0.1, 0], [-0.1, -0.03, 0.3, 0.1, 1], [0.01, -0.1, 0.44, 0.02, 0], [0, 0.04, 0.26, 0.03, 1]]) attach(this.rags, c ? wet : shirt, 0.125, h, 0.045, x, h * 0.42, z, z * -0.9, 0, a);

    const limb = (x: number, y: number, a: number, b: number, on: THREE.Object3D): Limb => {
      const root = new THREE.Group(), low = new THREE.Group(), end = new THREE.Group(); root.position.set(x, y, 0); low.position.y = -a; end.position.y = -b; root.add(low); low.add(end); on.add(root);
      return { root, low, end, a, b, from: root.position.clone(), goal: new THREE.Vector3(), pole: new THREE.Vector3() };
    };
    const arm = (s: number) => {
      const l = limb(s * 0.2, 0, UPPER, FORE, up);
      attach(l.root, wet, 0.1, 0.24, 0.11, 0, -0.07, 0); attach(l.root, shirt, 0.085, 0.36, 0.09, 0, -0.24, 0); attach(l.root, skin, 0.055, 0.12, 0.06, 0, -0.43, 0); attach(l.low, skin, 0.07, 0.09, 0.075, 0, 0, 0);
      attach(l.low, pale, 0.058, 0.44, 0.062, 0, -0.2, 0); attach(l.low, skin, 0.018, 0.34, 0.02, 0.022, -0.22, 0.026); attach(l.low, skin, 0.05, 0.08, 0.056, 0, -0.44, 0);
      const sleeve = [attach(l.low, shirt, 0.1, 0.17, 0.105, 0, -0.03, 0), attach(l.low, wet, 0.11, 0.045, 0.115, 0, -0.115, 0, 0, 0, 0.1), attach(l.low, wet, 0.05, 0.16, 0.02, 0.02, -0.19, -0.045, 0.2, 0, 0.25)];
      // A hand as long as a face. Four fingers of two joints each, and a thumb.
      attach(l.end, pale, 0.09, 0.14, 0.045, 0, -0.06, 0);
      for (let i = 0; i < 4; i++) {
        const f = new THREE.Group(), g = new THREE.Group(); f.position.set(-0.033 + i * 0.022, -0.12, 0); f.rotation.z = (i - 1.5) * 0.11; const len = [0.1, 0.115, 0.11, 0.09][i]; g.position.y = -len; f.add(g); l.end.add(f); this.fingers.push(f, g);
        attach(f, pale, 0.02, len + 0.02, 0.022, 0, -len / 2, 0); attach(g, skin, 0.017, len, 0.018, 0, -len * 0.45, 0); attach(g, nail, 0.013, 0.04, 0.012, 0, -len - 0.005, 0.002);
      }
      const th = new THREE.Group(); th.position.set(s * -0.045, -0.04, 0.01); th.rotation.set(-0.35, 0, s * -0.55); l.end.add(th); attach(th, pale, 0.024, 0.1, 0.026, 0, -0.045, 0); attach(th, skin, 0.018, 0.08, 0.02, 0, -0.115, 0.005, -0.2); attach(th, nail, 0.013, 0.035, 0.012, 0, -0.16, 0.012);
      return { l, sleeve };
    };
    const R = arm(1), Lf = arm(-1); this.armR = R.l; this.armL = Lf.l;
    // The loop: yellow plastic, with a hand's width of its strap still on it.
    this.loop.position.set(0, -FORE + 0.03, 0); this.loop.rotation.set(0.22, 0, 0.16); this.armR.low.add(this.loop); const yellow = mat(YELLOW), grime = mat(0x9a7416);
    for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; attach(this.loop, i % 3 ? yellow : grime, 0.028, 0.03, 0.078, Math.cos(a) * 0.088, 0, Math.sin(a) * 0.088, 0, -a, 0, cube); }
    attach(this.loop, mat(0x3a332a), 0.036, 0.15, 0.012, 0.1, -0.07, 0, 0, 0, 0.35, cube); attach(this.loop, mat(0x3a332a), 0.012, 0.05, 0.01, 0.135, -0.16, 0, 0, 0, 0.6, cube);

    const leg = (s: number) => {
      const l = limb(s * 0.075, -0.42, THIGH, SHIN, this.waist);
      attach(l.root, trouser, 0.115, 0.54, 0.125, 0, -0.22, 0); attach(l.low, trouser, 0.09, 0.36, 0.1, 0, -0.14, 0); attach(l.low, skin, 0.05, 0.28, 0.056, 0, -0.38, 0); attach(l.end, skin, 0.075, 0.07, 0.24, 0, -0.02, 0.06); for (let i = 0; i < 4; i++) attach(l.end, nail, 0.013, 0.014, 0.04, -0.024 + i * 0.016, -0.03, 0.185);
      return l;
    };
    this.legR = leg(1); this.legL = leg(-1);
    this.root.traverse((o) => { if (o instanceof THREE.Mesh) { this.parts.push(o as Part); this.tones.push((o as Part).material.color.clone()); } });
    for (const m of [...R.sleeve, ...Lf.sleeve]) { const tone = this.tones[this.parts.indexOf(m as Part)]; this.cuff.push({ tone, was: tone.clone() }); }
    this.reset();
  }

  /** As it was before the ride. */
  reset() { this.visible = this.angry = this.bare = false; this.pain = 0; this.loop.visible = true; this.stain(0); this.dress(); this.at.set(0, 9, 0); }
  private dress() { this.hood.visible = this.rags.visible = !this.bare; this.face.visible = this.jaw.visible = this.bare; }
  /** The shirt tears off its face. */
  unveil() { this.bare = true; this.dress(); }
  dropLoop() { this.loop.visible = false; }
  /** How red the cuffs are, 0 to 1. */
  stain(k: number) { for (const c of this.cuff) c.tone.copy(c.was).lerp(BLOOD, k); }

  /** Reach for a hold. `rate` is how fast; 0 is at once. */
  move(dt: number, h: Hold, rate = 9) {
    this.t += dt; this.pain = Math.max(0, this.pain - dt * 2.2);
    const k = rate ? 1 - Math.exp(-rate * dt) : 1, p = this.pose;
    this.at.lerp(this.want.set(...h.at), k);
    this.y.set(...h.crown).normalize(); this.z.set(...h.front); this.z.addScaledVector(this.y, -this.z.dot(this.y)).normalize(); this.x.crossVectors(this.y, this.z);
    this.goal.setFromRotationMatrix(this.m.makeBasis(this.x, this.y, this.z)); this.turn.slerp(this.goal, k);
    for (const [l, to] of [[this.armR, h.right], [this.armL, h.left], [this.legR, h.footR], [this.legL, h.footL]] as const) l.goal.lerp(this.want.set(...to), rate ? 1 - Math.exp(-rate * 1.6 * dt) : 1);
    for (const key of ['nod', 'turn', 'tilt', 'jaw', 'bend'] as const) p[key] += ((h[key] ?? 0) - p[key]) * k; p.curl += ((h.curl ?? 0.4) - p.curl) * k;
    const shake = this.pain * 0.5;
    this.root.position.copy(this.at); this.root.quaternion.copy(this.turn);
    this.waist.rotation.set(p.bend, 0, 0.05 * Math.sin(this.t * 2.1));
    // Now and then the head jerks a little too far, and stays there a moment.
    const tic = Math.sin(this.t * 1.7) > 0.92 ? 0.22 : 0;
    this.head.rotation.set(p.nod + shake * Math.sin(this.t * 41), p.turn + tic + shake * Math.sin(this.t * 33), p.tilt - tic * 1.4 + shake * Math.sin(this.t * 29)); this.jaw.rotation.x = 0.25 + p.jaw * 0.75 + 0.06 * Math.sin(this.t * 13); this.jaw.position.y = 0.03 - p.jaw * 0.05;
    this.rags.rotation.set(0.09 * Math.sin(this.t * 2.3), 0, 0.12 * Math.sin(this.t * 1.7 + 1)); this.loop.rotation.y = 0.5 * Math.sin(this.t * 3.1);
    this.fingers.forEach((f, i) => { f.rotation.x = -(0.15 + p.curl * (i % 2 ? 1.25 : 0.95)) + 0.09 * Math.sin(this.t * 9 + i * 1.9); });
    for (const l of [this.armR, this.armL]) this.bend(l, 1);
    for (const l of [this.legR, this.legL]) this.bend(l, -1);
    this.home.updateMatrixWorld();
  }
  /** Two bones to a point. The elbow goes out behind it and to the side, the knee to the front. */
  private bend(l: Limb, kind: number) {
    const to = this.v.copy(l.goal).sub(this.at).applyQuaternion(this.q.copy(this.turn).invert());
    if (l.root.parent === this.waist) to.sub(this.waist.position).applyQuaternion(this.q.copy(this.waist.quaternion).invert());
    to.sub(l.from); const far = to.length(), d = Math.max(0.12, Math.min(l.a + l.b - 0.004, far)); to.normalize();
    const lift = Math.acos(unit((l.a * l.a + d * d - l.b * l.b) / (2 * l.a * d))); l.pole.set(Math.sign(l.from.x) * (kind > 0 ? 0.9 : 0.35), kind > 0 ? 0.25 : 0, kind > 0 ? -0.6 : 1);
    l.pole.addScaledVector(to, -l.pole.dot(to)).normalize();
    const up = this.x.copy(to).multiplyScalar(Math.cos(lift)).addScaledVector(l.pole, Math.sin(lift)); l.root.quaternion.setFromUnitVectors(DOWN, up);
    const knee = this.y.copy(up).multiplyScalar(l.a), rest = this.z.copy(to).multiplyScalar(d).sub(knee).normalize();
    l.low.quaternion.setFromUnitVectors(DOWN, rest.applyQuaternion(this.q.copy(l.root.quaternion).invert()));
    if (kind < 0) l.end.rotation.x = 0.7;
  }
  /** Points of it in the bus: the wrist with the loop, the elbow of that arm and the middle of the head. */
  wrist(out: THREE.Vector3) { return this.point(out.set(0, 0, 0), this.armR.end); }
  elbow(out: THREE.Vector3) { return this.point(out.set(0, 0, 0), this.armR.low); }
  skull(out: THREE.Vector3) { return this.point(out.set(0, 0.09, 0.03), this.head); }
  private point(v: THREE.Vector3, on: THREE.Object3D) { return v.applyMatrix4(on.matrixWorld).sub(this.home.position); }
}
const BLOOD = new THREE.Color(0x5a1410);
export const ease = (t: number) => smooth(unit(t));
