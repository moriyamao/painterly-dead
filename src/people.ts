import * as THREE from 'three';
import { mat, uniqueMat, boxGeo, markFigure, mulberry32 } from './materials';
import { attach, stepFoot, lerpAngle, smooth, unit, taper, type Foot, type Legs } from './zombies';
import { bring, floorAt, heightAt, inCore, warp, OFFSET } from './floors';
import { PLANS, type Dir } from './condo/plan';
import type { Game } from './game';
import type { Pt } from './nav';

export type PersonId = 'nurse' | 'student' | 'groundskeeper';
export type PersonState = 'idle' | 'walk' | 'follow' | 'guard' | 'talk';

export const PERSON_R = 0.35;
/** How near the player must be to be looked at, to be spoken to, and where a follower stops. */
const NOTICE = 4, TALK_REACH = 2.2, KEEP = 2.5, LOSE = 3.4, HURRY = 6;
const GUN_FRIGHT = 14;
const YAW: Record<Dir, number> = { '+z': 0, '-z': Math.PI, '+x': Math.PI / 2, '-x': -Math.PI / 2 };

/** Upright and in no doubt: a flat quick stride, unlike anything else in the building. */
const LEGS: Legs = { thigh: 0.44, shin: 0.44, hip: 0.925, ankle: 0.08, toe: 0.19, heel: 0.09, travel: 0.78, duty: 0.62, lead: 0.5, lift: 0.12, late: 1.15, push: 0.6, land: -0.24, bob: 0.02, kick: 1.15 };
const FOOT_L: Foot = { y: 0, z: 0, pitch: 0 }, FOOT_R: Foot = { y: 0, z: 0, pitch: 0 };

const cube = boxGeo(1, 1, 1);
/** The colours below are as seen in a lit room. This keeps them from washing out in the flashlight. */
const SHADE = 0.5, tone = new THREE.Color();
type Part = THREE.Mesh<THREE.BufferGeometry, THREE.MeshLambertMaterial>;

/** Everybody on the player's storey in three draws: cloth, smooth blocks and small square things. */
export class PeopleBatch {
  private cloth = new THREE.InstancedMesh(taper, markFigure(uniqueMat(0xffffff, 'grunge')), 90);
  private smooth = new THREE.InstancedMesh(taper, markFigure(uniqueMat(0xffffff)), 90);
  private small = new THREE.InstancedMesh(cube, this.smooth.material, 90);
  private meshes = [this.cloth, this.smooth, this.small];

  constructor(scene: THREE.Scene) {
    for (const mesh of this.meshes) {
      mesh.count = 0; mesh.visible = false;
      mesh.frustumCulled = false; mesh.receiveShadow = true;
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.setColorAt(0, new THREE.Color());
      mesh.instanceColor!.setUsage(THREE.DynamicDrawUsage);
      scene.add(mesh);
    }
  }

  sync(people: Person[], eye: Pt) {
    for (const mesh of this.meshes) mesh.count = 0;
    for (const p of people) {
      const by = bring(eye, p);
      if (floorAt(p.x, p.z) !== floorAt(eye.x, eye.z) && !by.y) continue;   // another storey, out of sight
      p.root.position.set(p.x + by.x, heightAt(p.x, p.z) + by.y, p.z + by.z);
      p.root.updateMatrixWorld();
      for (const part of p.parts) {
        if (!part.parent!.visible) continue;
        const mesh = part.geometry === cube ? this.small : part.material.map ? this.cloth : this.smooth;
        mesh.setColorAt(mesh.count, tone.copy(part.material.color).multiplyScalar(SHADE));
        mesh.setMatrixAt(mesh.count++, part.matrixWorld);
      }
    }
    for (const mesh of this.meshes) {
      mesh.visible = mesh.count > 0;
      if (!mesh.visible) continue;
      for (const data of [mesh.instanceMatrix, mesh.instanceColor!]) {
        data.clearUpdateRanges();
        data.addUpdateRange(0, mesh.count * data.itemSize);
        data.needsUpdate = true;
      }
    }
  }
}

/** The survivors, where the drawn plan puts them. */
export function spawnPeople(): Person[] {
  return PLANS.flatMap((f) => f.people.map((p) => new Person(p.id as PersonId, p.x + OFFSET[f.level - 1].x, p.z + OFFSET[f.level - 1].z, YAW[p.faces])));
}

// Joints of a pose. Each eases towards its target, so no change of mind snaps. "Left" is the person's own.
const LEAN = 0, TWIST = 1, ROLL = 2, DROP = 3, NOD = 4, TURN = 5, TILT = 6;
const ARM_L = 7, OUT_L = 8, IN_L = 9, ELBOW_L = 10, ARM_R = 11, OUT_R = 12, IN_R = 13, ELBOW_R = 14, SWAY = 15, JOINTS = 16;

const spot: Pt = { x: 0, z: 0 };

export class Person {
  root = new THREE.Group();
  parts: Part[] = [];
  state: PersonState = 'idle';
  /** Metres per second when running for it; 0 keeps the usual walk. */
  hurry = 0;
  /** Seconds since the last swing of the spade. */
  swing = 9;
  /** Who this person is fighting, or null. Set by the game. */
  foe: Pt | null = null;
  /** How far the weapon is up, 0 to 1. */
  aim = 0;
  /** Recoil, or the slingshot let go: 1 at the shot, then back to 0. */
  private kick = 0;
  private arms = new THREE.Group();
  /** Greetings used so far this run. */
  talks = 0;
  private upper = new THREE.Group(); private head = new THREE.Group();
  private eyes = new THREE.Group(); private mouth = new THREE.Group();
  private armL = new THREE.Group(); private armR = new THREE.Group(); private foreL = new THREE.Group(); private foreR = new THREE.Group();
  private legL = new THREE.Group(); private legR = new THREE.Group(); private kneeL = new THREE.Group(); private kneeR = new THREE.Group();
  private footL = new THREE.Group(); private footR = new THREE.Group();
  /** What the hands are busy with: a clipboard, a radio, a spade. */
  private thing = new THREE.Group();

  private pose = new Float32Array(JOINTS); private goal = new Float32Array(JOINTS); private posed = false;
  private clock: number; private talkT = 9; private fright = 0; private frightT = 9; private phase = 0; private stride = 0; private span = 0; private carry = 0; private turning = 0;
  private drawnX = 0; private drawnZ = 0;

  private path: Pt[] | null = null; private pathI = 0; private pathBuffer: Pt[] = []; private points: Pt[] = [];
  private goalX = 0; private goalZ = 0; private thinkT = 0; private doorT = 0; private stuck = 0; private lost = 0; private waiting = false; private round = 1;
  private homeYaw: number;
  /** The player has been walking against this person, and may now pass through. */
  private pressed = 0; private ghost = false;
  private tmp: Pt = { x: 0, z: 0 };

  constructor(public readonly id: PersonId, public x: number, public z: number, public yaw = 0) {
    this.homeYaw = yaw;
    this.clock = id.length * 2.7;
    this.root.rotation.order = 'YXZ';
    for (const arm of [this.armL, this.armR]) arm.rotation.order = 'XZY'; // the twist runs along the upper arm
    this.upper.position.y = LEGS.hip;
    this.head.add(this.eyes, this.mouth);
    this.armL.add(this.foreL); this.armR.add(this.foreR);
    this.upper.add(this.head, this.armL, this.armR);
    this.root.add(this.upper, this.legL, this.legR);
    if (id === 'nurse') this.buildNurse(); else if (id === 'student') this.buildStudent(); else this.buildGroundskeeper();
    this.root.traverse((o) => { if (o instanceof THREE.Mesh) this.parts.push(o as Part); });
    this.drawnX = x; this.drawnZ = z;
  }

  // ---- bodies ------------------------------------------------------------------
  /** Limbs, neck, skull and face. Everybody has the same bones; `w` is the breadth of the shoulders. */
  private frame(skin: number, sleeve: number, cuff: number, legs: number, shoe: number, w: number, thick: number) {
    const flesh = mat(skin), dark = mat(0x1d1512), white = mat(0xd8cdb8), arm = mat(sleeve, 'grunge'), leg = mat(legs, 'grunge');
    attach(this.upper, flesh, 0.13, 0.16, 0.13, 0, 0.61, 0.005);
    this.head.position.set(0, 0.68, 0.015);
    attach(this.head, flesh, 0.225, 0.29, 0.25, 0, 0.11, 0.005);
    attach(this.head, flesh, 0.17, 0.12, 0.17, 0, 0.0, 0.035);
    attach(this.head, flesh, 0.042, 0.075, 0.06, 0, 0.09, 0.135, -0.2);
    for (const s of [-1, 1]) attach(this.head, flesh, 0.035, 0.07, 0.05, s * 0.115, 0.1, 0);
    this.eyes.position.set(0, 0.122, 0.118);
    for (const s of [-1, 1]) {
      attach(this.eyes, white, 0.05, 0.026, 0.02, s * 0.052, 0, 0, 0, 0, 0, cube);
      attach(this.eyes, dark, 0.024, 0.028, 0.02, s * 0.05, 0, 0.004, 0, 0, 0, cube);
    }
    this.mouth.position.set(0, 0.018, 0.123);
    attach(this.mouth, mat(0x5a2a24), 0.07, 0.016, 0.02, 0, 0, 0, 0, 0, 0, cube);
    for (const [a, fore, s] of [[this.armL, this.foreL, 1], [this.armR, this.foreR, -1]] as const) {
      a.position.set(s * w / 2, 0.5, 0);
      attach(a, arm, 0.145 * thick, 0.37, 0.155 * thick, 0, -0.13, 0);
      fore.position.y = -0.29;
      attach(fore, arm, 0.115 * thick, 0.27, 0.125 * thick, 0, -0.11, 0);
      attach(fore, mat(cuff, 'grunge'), 0.12 * thick, 0.06, 0.13 * thick, 0, -0.23, 0);
      attach(fore, flesh, 0.085, 0.13, 0.055, 0, -0.31, 0.01);
      attach(fore, flesh, 0.03, 0.075, 0.035, -s * 0.045, -0.28, 0.03, 0, 0, -s * 0.4);
    }
    for (const [l, knee, foot, s] of [[this.legL, this.kneeL, this.footL, 1], [this.legR, this.kneeR, this.footR, -1]] as const) {
      l.position.x = s * 0.095 * thick;
      attach(l, leg, 0.18 * thick, 0.52, 0.2 * thick, 0, -0.19, 0);
      knee.position.y = -LEGS.thigh;
      attach(knee, leg, 0.145 * thick, 0.48, 0.16 * thick, 0, -0.2, 0);
      foot.position.y = -LEGS.shin; foot.rotation.order = 'YXZ'; foot.rotation.y = s * 0.14;
      attach(foot, mat(shoe, 'grunge'), 0.115 * thick, 0.13, 0.3, 0, -0.012, 0.045, Math.PI);
      knee.add(foot); l.add(knee);
    }
  }

  /** Ines: a long mustard cardigan open over sea-green scrubs, grey-black hair in a bun, a clipboard. */
  private buildNurse() {
    const wool = mat(0xc28b34, 'grunge'), scrubs = mat(0x4fa39a, 'grunge'), hair = mat(0x2b2220), up = this.upper;
    this.frame(0xa26d4c, 0xc28b34, 0xa9762a, 0x458f87, 0xd9d2c2, 0.36, 0.86);
    attach(up, scrubs, 0.31, 0.6, 0.2, 0, 0.3, 0.01);
    attach(up, scrubs, 0.32, 0.26, 0.23, 0, 0, 0);
    // two open fronts, a back panel, and the hem hanging below the hips
    for (const s of [-1, 1]) {
      attach(up, wool, 0.13, 0.56, 0.25, s * 0.135, 0.3, 0.005, 0, 0, s * 0.03);
      attach(up, wool, 0.12, 0.4, 0.25, s * 0.16, -0.08, 0, 0, 0, s * 0.08);
      attach(up, mat(0xdba84e, 'grunge'), 0.03, 0.62, 0.03, s * 0.085, 0.2, 0.125, 0, 0, s * 0.04, cube);
    }
    attach(up, wool, 0.33, 0.56, 0.09, 0, 0.3, -0.09); attach(up, wool, 0.34, 0.4, 0.09, 0, -0.08, -0.09, 0.08);
    attach(up, mat(0xe6dfcf), 0.075, 0.1, 0.012, 0.07, 0.33, 0.127, 0, 0, 0, cube);    // name badge
    attach(up, mat(0xb3322a), 0.075, 0.025, 0.014, 0.07, 0.365, 0.128, 0, 0, 0, cube);
    attach(this.head, hair, 0.25, 0.17, 0.27, 0, 0.21, -0.02, -0.12);
    attach(this.head, hair, 0.24, 0.2, 0.12, 0, 0.12, -0.09);
    attach(this.head, hair, 0.15, 0.14, 0.14, 0, 0.32, -0.1);
    for (const s of [-1, 1]) attach(this.head, hair, 0.05, 0.24, 0.1, s * 0.112, 0.11, 0.05, 0, 0, s * -0.12);
    attach(this.head, mat(0x9a928a), 0.04, 0.1, 0.05, 0.085, 0.205, 0.1, -0.5, 0, 0.5);   // the grey streak
    for (const s of [-1, 1]) attach(this.head, hair, 0.05, 0.009, 0.02, s * 0.053, 0.16, 0.122, 0, 0, s * -0.12, cube);
    // clipboard along the left forearm
    this.thing.position.set(-0.03, -0.27, 0.07); this.thing.rotation.set(-0.35, 0, 0);
    attach(this.thing, mat(0x6b4a2c), 0.23, 0.32, 0.015, 0, 0, 0, 0, 0, 0, cube); attach(this.thing, mat(0xe9e2cf), 0.2, 0.27, 0.012, 0, -0.01, 0.01, 0, 0, 0, cube);
    attach(this.thing, mat(0x8d9698), 0.09, 0.03, 0.03, 0, 0.145, 0.01, 0, 0, 0, cube);
    this.foreL.add(this.thing);
    // An old pistol, only drawn when it is needed. The barrel runs along the forearm.
    const steel = mat(0x3b4046);
    attach(this.arms, steel, 0.042, 0.2, 0.05, 0, -0.42, 0.055, 0, 0, 0, cube); attach(this.arms, mat(0x5b3a24), 0.036, 0.06, 0.12, 0, -0.345, 0, 0, 0, 0, cube);
    this.arms.visible = false; this.foreR.add(this.arms);
    attach(this.foreR, mat(0x2d4f8f), 0.014, 0.014, 0.14, 0.03, -0.35, 0.05, 0.4, 0, 0, cube);
  }

  /** Theo: a lilac hoodie too big in the body, a mop of curls, cream headphones round the neck, a radio with its aerial up. */
  private buildStudent() {
    const hood = mat(0x7d6cb0, 'grunge'), rib = mat(0x62539a, 'grunge'), hair = mat(0x4a2c1c), can = mat(0xe3d6b4), up = this.upper;
    this.frame(0xc8946c, 0x7d6cb0, 0x62539a, 0x3a4b66, 0xc9c2b0, 0.4, 0.95);
    attach(up, hood, 0.41, 0.56, 0.27, 0, 0.32, 0);
    attach(up, rib, 0.36, 0.11, 0.25, 0, 0.045, 0);
    attach(up, mat(0x3a4b66, 'grunge'), 0.3, 0.2, 0.21, 0, -0.03, 0);
    attach(up, rib, 0.24, 0.14, 0.05, 0, 0.17, 0.125);
    attach(up, hood, 0.3, 0.2, 0.17, 0, 0.55, -0.12, -0.5);
    for (const s of [-1, 1]) attach(up, mat(0xe6dfcf), 0.012, 0.17, 0.012, s * 0.045, 0.42, 0.135, 0.05, 0, s * 0.05, cube);
    // headphones: two cups on the collarbones, the band behind the neck
    for (const s of [-1, 1]) {
      attach(up, can, 0.075, 0.12, 0.1, s * 0.105, 0.565, 0.085, 0.3, s * -0.5, 0);
      attach(up, mat(0x2c2f36), 0.05, 0.09, 0.07, s * 0.08, 0.56, 0.1, 0.3, s * -0.5, 0);
      attach(up, can, 0.03, 0.03, 0.17, s * 0.115, 0.6, 0, 0, s * 0.15, 0, cube);
    }
    attach(up, can, 0.21, 0.03, 0.035, 0, 0.61, -0.085, 0, 0, 0, cube);
    attach(this.head, hair, 0.27, 0.19, 0.29, 0, 0.225, -0.01);
    attach(this.head, hair, 0.25, 0.2, 0.13, 0, 0.13, -0.1);
    for (const [x, y, z] of [[-0.09, 0.225, 0.1], [0.02, 0.25, 0.115], [0.1, 0.215, 0.085], [-0.03, 0.31, 0], [0.09, 0.29, -0.06], [-0.11, 0.26, -0.05]]) attach(this.head, hair, 0.115, 0.115, 0.115, x, y, z, x * 5, z * 4, y);
    for (const s of [-1, 1]) attach(this.head, hair, 0.056, 0.016, 0.02, s * 0.053, 0.16, 0.122, 0, 0, s * 0.12, cube);
    this.thing.position.set(-0.05, -0.33, 0.06); this.thing.rotation.set(1.45, 0, 0);
    attach(this.thing, mat(0x8e4632), 0.26, 0.17, 0.08, 0, 0, 0, 0, 0, 0, cube); attach(this.thing, mat(0xd9cba6), 0.1, 0.11, 0.012, -0.06, 0, 0.043, 0, 0, 0, cube);
    attach(this.thing, mat(0xe6dfcf, 'none'), 0.09, 0.03, 0.012, 0.065, 0.04, 0.043, 0, 0, 0, cube);
    // A slingshot: a forked branch held upright in the left fist, with two red bands drawn back.
    const wood = mat(0x8a5a30), band = mat(0xb03a2c);
    attach(this.arms, wood, 0.032, 0.032, 0.16, 0, -0.33, 0.02, 0, 0, 0, cube);
    for (const s of [-1, 1]) { attach(this.arms, wood, 0.026, 0.026, 0.12, s * 0.045, -0.33, 0.145, 0, s * 0.35, 0, cube); attach(this.arms, band, 0.012, 0.34, 0.012, s * 0.035, -0.17, 0.185, 0, 0, s * -0.1, cube); }
    this.arms.visible = false; this.foreL.add(this.arms);
    for (const x of [0.04, 0.09]) attach(this.thing, mat(0x23252a), 0.028, 0.028, 0.03, x, -0.035, 0.045, 0, 0, 0, cube);
    attach(this.thing, mat(0xb9c0c2), 0.01, 0.36, 0.01, 0.12, 0.24, -0.02, 0, 0, -0.35, cube);
    this.foreL.add(this.thing);
  }

  /** Mr. Okafor: orange work vest with two pale bands, green cap, grey beard, and a spade to lean on. */
  private buildGroundskeeper() {
    const vest = mat(0xd87a26, 'grunge'), band = mat(0xd9d6b8), shirt = mat(0x5a6b4a, 'grunge'), cap = mat(0x2f6a45, 'grunge'), grey = mat(0xb4aca0), up = this.upper;
    this.frame(0x6a4630, 0x5a6b4a, 0x4c5b3e, 0x6f624c, 0x4a3526, 0.47, 1.12);
    attach(up, shirt, 0.42, 0.58, 0.26, 0, 0.32, 0);
    attach(up, shirt, 0.3, 0.12, 0.2, 0, 0.545, 0);
    attach(up, mat(0x6f624c, 'grunge'), 0.37, 0.24, 0.27, 0, 0, 0);
    for (const s of [-1, 1]) {
      attach(up, vest, 0.19, 0.54, 0.31, s * 0.12, 0.3, 0.005);
      attach(up, band, 0.035, 0.47, 0.02, s * 0.115, 0.3, 0.155, 0, 0, 0, cube);
    }
    attach(up, vest, 0.42, 0.54, 0.09, 0, 0.3, -0.115);
    attach(up, band, 0.43, 0.055, 0.325, 0, 0.16, 0.002, 0, 0, 0, cube);
    attach(up, band, 0.3, 0.05, 0.02, 0, 0.4, -0.165, 0, 0, 0, cube);
    attach(up, mat(0x3a2818), 0.38, 0.05, 0.28, 0, 0.055, 0, 0, 0, 0, cube);
    attach(this.head, cap, 0.255, 0.15, 0.285, 0, 0.235, -0.01);
    attach(this.head, cap, 0.21, 0.025, 0.15, 0, 0.195, 0.175, 0.14, 0, 0, cube);
    attach(this.head, grey, 0.235, 0.11, 0.1, 0, 0.13, -0.09);
    attach(this.head, grey, 0.19, 0.12, 0.13, 0, -0.025, 0.075);
    attach(this.head, grey, 0.095, 0.022, 0.03, 0, 0.042, 0.128, 0, 0, 0, cube);
    for (const s of [-1, 1]) attach(this.head, grey, 0.062, 0.018, 0.02, s * 0.054, 0.157, 0.122, 0, 0, s * -0.06, cube);
    const wood = mat(0x8a6236), iron = mat(0x767f82);
    attach(this.thing, wood, 0.036, 0.86, 0.036, 0, 0.66, 0, 0, 0, 0, cube); attach(this.thing, wood, 0.15, 0.04, 0.045, 0, 1.1, 0, 0, 0, 0, cube);
    attach(this.thing, iron, 0.21, 0.3, 0.03, 0, 0.16, 0, 0, 0, 0, cube); attach(this.thing, iron, 0.05, 0.12, 0.05, 0, 0.32, 0, 0, 0, 0, cube);
    this.root.add(this.thing);
  }

  // ---- orders ------------------------------------------------------------------
  /** Go somewhere and stay there. False if there is no way. */
  walkTo(x: number, z: number, g: Game): boolean {
    if (!this.plan(x, z, g)) return false;
    this.state = 'walk'; this.stuck = 0; this.goalX = x; this.goalZ = z;
    return true;
  }
  /** Come along behind the player, up and down the stairs too, until told to stay. */
  follow() { this.state = 'follow'; this.path = null; this.thinkT = 0; this.waiting = this.sidestep = false; }
  stay() { this.state = 'idle'; this.path = null; this.homeYaw = this.yaw; }
  /** Hold a stretch of floor: keep moving about in it, make room when crowded, close in with a spade. */
  guard(x0: number, x1: number, z0: number, z1: number) {
    if (this.state === 'guard') return;
    this.state = 'guard'; this.path = null; this.zone = [x0, x1, z0, z1]; this.pauseT = 0.3 + this.dice();
  }
  private zone = [0, 0, 0, 0]; private pauseT = 0;
  private dice = mulberry32(11);
  private guardStep(dt: number, g: Game) {
    const foe = this.foe, melee = this.id === 'groundskeeper', d = foe ? Math.hypot(foe.x - this.x, foe.z - this.z) : Infinity;
    this.pauseT -= dt;
    if (melee && foe) {
      // Step in, plant the feet, strike.
      if (d < 1.9) { this.path = null; return; }
      if (this.pauseT <= 0 && this.inZone(foe.x, foe.z)) { this.pauseT = 0.4; this.plan(foe.x, foe.z, g); }
    } else if (this.pauseT <= 0 && (!this.path || d < 2.6)) {
      this.pauseT = foe ? 0.8 : 1; this.wander(foe, g);
    }
    if (!this.path) return;
    if (this.step(dt, foe ? 2.7 : 1.7, g) || this.stuck > 0.6) {
      this.path = null; this.stuck = 0; this.homeYaw = this.yaw;
      this.pauseT = foe ? 1 + this.dice() * 0.9 : 1.2 + this.dice() * 2;
    }
  }
  private inZone(x: number, z: number) { const q = this.zone; return x > q[0] && x < q[1] && z > q[2] && z < q[3]; }
  /** Another place in the zone: a few steps off, and as far as can be from whoever is too close. */
  private wander(foe: Pt | null, g: Game) {
    const q = this.zone, nav = g.level.nav;
    let best = -Infinity, bx = 0, bz = 0;
    for (let i = 0; i < 14; i++) {
      const x = q[0] + (q[1] - q[0]) * this.dice(), z = q[2] + (q[3] - q[2]) * this.dice(), far = Math.hypot(x - this.x, z - this.z);
      if (far < 1.2 || nav.isBlocked(x, z) || !this.clear(x, z, g) || Math.hypot(x - g.player.x, z - g.player.z) < 1.2) continue;
      const s = (foe ? Math.min(5, Math.hypot(x - foe.x, z - foe.z)) : 0) - far * 0.3 + this.dice();
      if (s > best) { best = s; bx = x; bz = z; }
    }
    if (best > -Infinity) this.plan(bx, bz, g);
  }
  /** A shot nearby. */
  startle(x: number, z: number) {
    // Somebody in the middle of a fight has no time to duck.
    if (this.foe || this.aim > 0.2 || floorAt(x, z) !== floorAt(this.x, this.z) || Math.hypot(x - this.x, z - this.z) > GUN_FRIGHT) return;
    this.fright = 1; this.frightT = 0;
  }
  get startled() { return this.frightT < 8; }
  /** Turn to something and bring the spade down on it. */
  strike(x: number, z: number) { this.swing = 0; this.yaw = Math.atan2(x - this.x, z - this.z); }
  /** A shot from the pistol or the slingshot. */
  shoot() { this.kick = 1; }
  /** Weapon up, and pointing near enough at them. */
  get ready() { return !!this.foe && this.aim > 0.85 && Math.abs(this.off(this.foe)) < 1; }
  /** How far to the side somebody is, from straight ahead. */
  private off(at: Pt) { const a = Math.atan2(at.x - this.x, at.z - this.z) - this.yaw; return a - Math.round(a / (Math.PI * 2)) * Math.PI * 2; }
  /** Put down somewhere at once, for a checkpoint. */
  put(x: number, z: number) { this.x = this.drawnX = x; this.z = this.drawnZ = z; this.path = null; }
  /** A new line of talk: move a hand with it. */
  speak() { this.talkT = 0; this.frightT = 9; }

  /** Is the player close, in front of the camera and not behind a wall? Returns the distance or Infinity. */
  inReach(g: Game): number {
    const p = g.player, dx = this.x - p.x, dz = this.z - p.z, d = Math.hypot(dx, dz);
    if (d > TALK_REACH || (d > 0.5 && (-Math.sin(p.yaw) * dx - Math.cos(p.yaw) * dz) / d < 0.75)) return Infinity;
    return g.sightBlocked(p.x, p.z, this.x, this.z) ? Infinity : d;
  }

  /** Stop a step that would walk into this person. It never pushes back, and gives way when leaned on. */
  bar(fromX: number, fromZ: number, to: Pt) {
    const was = Math.hypot(fromX - this.x, fromZ - this.z), dx = to.x - this.x, dz = to.z - this.z, d = Math.hypot(dx, dz), room = PERSON_R * 2;
    if (d >= room) { if (d > room + 0.1) this.ghost = false; return; }
    if (this.ghost || d >= was) return;
    const keep = Math.min(room, was);
    if (d > 1e-4) { to.x = this.x + dx / d * keep; to.z = this.z + dz / d * keep; } else { to.x = fromX; to.z = fromZ; }
    this.pressed += 2 / 60;
    if (this.pressed > 0.7) this.ghost = true;
  }

  // ---- walking -------------------------------------------------------------------
  private plan(x: number, z: number, g: Game): boolean {
    const cost = (id: number) => { const d = g.level.doors[id]; return d.locked || d.barricaded ? Infinity : d.open ? 0 : 2; };
    this.path = g.level.nav.findPath(this.x, this.z, x, z, cost, this.pathBuffer, this.points);
    this.pathI = 0;
    return !!this.path;
  }

  /** One step along the path. True at its end. Doors, corners and landings are handled as the dead do it. */
  private step(dt: number, speed: number, g: Game): boolean {
    const path = this.path, nav = g.level.nav;
    if (!path || this.pathI >= path.length) return true;
    while (this.pathI < path.length - 1 && nav.los(this.x, this.z, path[this.pathI + 1].x, path[this.pathI + 1].z, g.doorSolid)) this.pathI++;
    const wp = path[this.pathI], id = nav.doorAtPos(wp.x, wp.z);
    if (id >= 0) {
      const door = g.level.doors[id];
      if ((!door.open || door.openAmt < 0.5) && Math.hypot(door.x - this.x, door.z - this.z) < 1.3 + PERSON_R) {
        if (door.barricaded || door.locked) { this.path = null; return true; }
        if (!door.open && (this.doorT += dt) > 0.35) { g.setDoor(door, true); this.doorT = 0; }
        return false;
      }
    }
    const dx = wp.x - this.x, dz = wp.z - this.z, dl = Math.hypot(dx, dz);
    if (dl < 0.2) return ++this.pathI >= path.length;
    // The player is standing on the very spot: near enough.
    if (this.pathI === path.length - 1 && dl < 1.1 && Math.hypot(wp.x - g.player.x, wp.z - g.player.z) < 0.8) return true;
    const ox = this.x, oz = this.z, go = Math.min(dl, speed * dt);
    g.collide(ox + dx / dl * go, oz + dz / dl * go, 0.3, this.tmp);
    // Round the player, never through them.
    const p = g.player, was = Math.hypot(ox - p.x, oz - p.z), px = this.tmp.x - p.x, pz = this.tmp.z - p.z, near = Math.hypot(px, pz);
    if (near < 0.8 && near < was && near > 1e-4) {
      const side = (pz * dx - px * dz >= 0 ? 1 : -1) * this.round, keep = Math.min(0.8, was);
      g.collide(p.x + px / near * keep + pz / near * side * go * 0.7, p.z + pz / near * keep - px / near * side * go * 0.7, 0.3, this.tmp);
      if (Math.hypot(this.tmp.x - p.x, this.tmp.z - p.z) < Math.min(was, 0.75)) { this.tmp.x = ox; this.tmp.z = oz; }
    }
    const moved = Math.hypot(this.tmp.x - ox, this.tmp.z - oz);
    if (warp(this.tmp, ox)) while (this.pathI < path.length - 1 && Math.hypot(path[this.pathI].x - this.tmp.x, path[this.pathI].z - this.tmp.z) > 20) this.pathI++;
    this.x = this.tmp.x; this.z = this.tmp.z;
    this.stuck = moved < go * 0.3 ? this.stuck + dt : 0;
    if (this.stuck > 0.5) this.round = -this.round;   // a wall on that side: try the other
    this.yaw = lerpAngle(this.yaw, Math.atan2(dx, dz), dt * 7);
    this.phase += dt * (2.5 + speed * 2.2) * Math.min(1, moved / go);
    return false;
  }

  /** Out of the way: not on the stairs, not in a doorway, not on top of somebody else. */
  private clear(x: number, z: number, g: Game): boolean {
    if (inCore(x, z)) return false;
    for (const d of g.level.doors) if (Math.hypot(d.x - x, d.z - z) < 1.3) return false;
    for (const o of g.people) {
      if (o === this) continue;
      // Everybody claims the place they are heading for.
      const going = o.state === 'follow' && !o.waiting && o.sidestep;
      if (Math.hypot((going ? o.aimX : o.x) - x, (going ? o.aimZ : o.z) - z) < 0.9) return false;
    }
    return true;
  }
  /** The nearest good place to stand around (cx, cz), between `lo` and `hi` metres from it. */
  private place(cx: number, cz: number, lo: number, hi: number, g: Game, score: (x: number, z: number) => number): boolean {
    const nav = g.level.nav;
    let best = Infinity;
    for (let i = 0; i < 24; i++) {
      const a = i * Math.PI / 6 + 0.2, r = i < 12 ? hi : lo, x = cx + Math.sin(a) * r, z = cz + Math.cos(a) * r;
      if (floorAt(x, z) !== floorAt(cx, cz) || nav.isBlocked(x, z) || !this.clear(x, z, g) || !nav.los(cx, cz, x, z, g.doorSolid)) continue;
      const s = score(x, z);
      if (s < best) { best = s; spot.x = x; spot.z = z; }
    }
    return best < Infinity;
  }

  private followStep(dt: number, g: Game) {
    const p = g.player, same = floorAt(p.x, p.z) === floorAt(this.x, this.z);
    const d = same ? Math.hypot(p.x - this.x, p.z - this.z) : Infinity;
    const seen = d < 9 && !g.sightBlocked(this.x, this.z, p.x, p.z), clear = this.clear(this.x, this.z, g);
    this.lost = seen ? 0 : this.lost + dt;
    this.thinkT -= dt;
    if (this.waiting) {
      const closing = d < 1.25 && (p.vx * (this.x - p.x) + p.vz * (this.z - p.z)) / (d || 1) > 0.5;
      if (closing && this.thinkT <= 0) {
        // The player is coming back this way: step off their line.
        const v = Math.hypot(p.vx, p.vz), nx = -p.vz / v, nz = p.vx / v;
        this.thinkT = 0.5;
        if (this.place(this.x, this.z, 0.9, 1.3, g, (x, z) => -Math.abs((x - p.x) * nx + (z - p.z) * nz)) && this.plan(spot.x, spot.z, g)) this.claim(1.5);
      } else if (d > LOSE || this.lost > 0.6) { this.waiting = false; this.path = null; this.thinkT = 0; }
      else if (!clear && this.thinkT <= 0 && !inCore(this.x, this.z)) {
        // Stopped somewhere awkward: a doorway, or somebody else's toes.
        this.thinkT = 1;
        if (this.place(p.x, p.z, 1.8, 2.3, g, (x, z) => Math.hypot(x - this.x, z - this.z)) && this.plan(spot.x, spot.z, g)) this.claim(1);
      }
      return;
    }
    if (d < KEEP && seen && clear && (!this.sidestep || this.stuck > 0.3)) { this.rest(); return; }
    if (this.thinkT <= 0 || !this.path) {
      this.thinkT = 0.5;
      // Close by, pick a place to stand. Farther off, just come.
      const near = seen && d < 5 && this.place(p.x, p.z, 1.8, 2.3, g, (x, z) => Math.hypot(x - this.x, z - this.z));
      if (near) this.claim(0.5); else this.sidestep = false;
      if (!(near ? this.plan(spot.x, spot.z, g) : this.plan(p.x, p.z, g))) { this.thinkT = 1; return; }
    }
    // On the stairs, or in a crowd, there is no better place: just keep a respectful distance.
    if (!this.sidestep && seen && d < (inCore(this.x, this.z) ? KEEP * 0.8 : 1.4)) { this.rest(); return; }
    if (this.step(dt, this.hurry || (d > HURRY ? 3 : 2.6), g)) this.rest();
    if (this.stuck > 1) { this.path = null; this.stuck = 0; }
  }
  /** Heading for a chosen place beside the player rather than for the player. */
  private sidestep = false; private aimX = 0; private aimZ = 0;
  /** Make for `spot`, and think again in `t` seconds. */
  private claim(t: number) { this.waiting = false; this.sidestep = true; this.aimX = spot.x; this.aimZ = spot.z; this.thinkT = t; }
  private rest() { this.waiting = true; this.sidestep = false; this.path = null; this.stuck = 0; this.thinkT = 0; }

  update(dt: number, g: Game) {
    this.pressed = Math.max(0, this.pressed - dt); this.frightT += dt; this.swing += dt;
    const p = g.player;
    if (this.state === 'talk') this.state = this.before;
    if (this.state === 'follow') this.followStep(dt, g);
    else if (this.state === 'guard') this.guardStep(dt, g);
    else if (this.state === 'walk') {
      if (this.step(dt, this.hurry || 2.6, g)) this.stay();
      else if (this.stuck > 1) { this.stuck = 0; if (!this.plan(this.goalX, this.goalZ, g)) this.stay(); }
    }
    if (floorAt(p.x, p.z) !== floorAt(this.x, this.z) && !bring(p, this).y) return; // nobody is there to see it
    const d = Math.hypot(p.x - this.x, p.z - this.z), standing = this.state === 'idle' || (this.state === 'guard' && !this.path) || (this.state === 'follow' && this.waiting);
    const seen = d < NOTICE && !g.sightBlocked(this.x, this.z, p.x, p.z);
    this.aim = Math.max(0, Math.min(1, this.aim + dt * (this.foe ? 4 : -2))); this.kick = Math.max(0, this.kick - dt * 4);
    if (standing && this.foe) this.face(dt * 2, Math.atan2(this.foe.x - this.x, this.foe.z - this.z));
    else if (standing) this.face(dt, seen ? Math.atan2(p.x - this.x, p.z - this.z) : this.state !== 'follow' ? this.homeYaw : this.yaw);
    else this.turning = 0;
    this.animate(dt, g, seen, false);
  }

  private before: PersonState = 'idle';
  /** Only the one being spoken to moves while the world waits. */
  talking(dt: number, g: Game) {
    if (this.state !== 'talk') { this.before = this.state; this.state = 'talk'; }
    this.face(dt, Math.atan2(g.player.x - this.x, g.player.z - this.z));
    this.animate(dt, g, true, true);
  }

  /** The head turns first; the feet follow once the neck has had enough. */
  private face(dt: number, yaw: number) {
    let off = (yaw - this.yaw) % (Math.PI * 2);
    if (off > Math.PI) off -= Math.PI * 2; else if (off < -Math.PI) off += Math.PI * 2;
    if (Math.abs(off) > 0.55) this.turning = 1; else if (Math.abs(off) < 0.06) this.turning = 0;
    if (!this.turning) return;
    this.yaw += Math.sign(off) * Math.min(Math.abs(off), dt * Math.min(3.2, 0.6 + Math.abs(off) * 3));
    this.phase += dt * 7;
  }

  // ---- pose ----------------------------------------------------------------------
  private arm(right: boolean, pitch: number, out: number, inward: number, elbow: number) {
    const at = right ? ARM_R : ARM_L, q = this.goal;
    q[at] = pitch; q[at + 1] = out; q[at + 2] = inward; q[at + 3] = elbow;
  }

  private animate(dt: number, g: Game, seen: boolean, talking: boolean) {
    this.clock += dt; this.talkT += dt;
    this.fright = Math.max(0, this.fright - dt / 1.3);
    const t = this.clock, q = this.goal, p = g.player;
    const moved = Math.hypot(this.x - this.drawnX, this.z - this.drawnZ), moving = moved > 0.002 && moved < 1;
    this.drawnX = this.x; this.drawnZ = this.z;
    this.stride += ((moving ? 1 : 0) - this.stride) * Math.min(1, dt * 8);
    if (moving && dt > 0) this.span += (Math.min(2.4, moved / dt * Math.PI * 2 / (2.5 + 2.6 * 2.2)) - this.span) * Math.min(1, dt * 10);
    const k = this.stride, wave = Math.sin(this.phase) * k, breath = Math.sin(t * 1.7), shift = Math.sin(t * 0.37 + 1) + 0.4 * Math.sin(t * 0.91);
    this.carry += ((k > 0.3 ? 1 : 0) - this.carry) * Math.min(1, dt * 6);

    q[LEAN] = 0.02 + 0.09 * k + breath * 0.008; q[TWIST] = 0.13 * wave; q[ROLL] = 0.025 * shift * (1 - k); q[DROP] = 0; q[SWAY] = 0.028 * shift * (1 - k);
    q[TILT] = -0.02 * shift; q[TURN] = 0; q[NOD] = 0.02;
    this.arm(false, 0.04 - 0.4 * wave, 0.1, 0, -0.25 - 0.45 * k); this.arm(true, 0.04 + 0.4 * wave, 0.1, 0, -0.25 - 0.45 * k);
    this.habit(t, seen, k, wave);

    // Eyes on the player, or a slow look round every few seconds.
    const glance = Math.floor(t / 3.3), look = Math.sin(glance * 12.9898 + this.id.length) * 43758.5453, side = look - Math.floor(look);
    if (seen) {
      let off = Math.atan2(p.x - this.x, p.z - this.z) - this.yaw;
      off -= Math.round(off / (Math.PI * 2)) * Math.PI * 2;
      const d = Math.hypot(p.x - this.x, p.z - this.z);
      q[TURN] = Math.max(-1.15, Math.min(1.15, off)) - q[TWIST];
      q[NOD] = -Math.atan2(p.eyeY - (heightAt(this.x, this.z) + 1.66), Math.max(0.6, d)) - q[LEAN];
    } else if (k < 0.3 && side > 0.6) { q[TURN] = (side > 0.8 ? 1 : -1) * 0.7; q[NOD] = -0.04; }
    else if (k > 0.3) q[NOD] = -q[LEAN];
    if (talking) this.gesture(q);
    if (this.foe && !talking) this.fight(q, k);
    if (this.fright > 0.25) {
      // Down behind both forearms, before there is time to think about it.
      q[DROP] = -0.2; q[LEAN] = 0.42; q[NOD] = 0.35; q[TURN] = 0;
      this.arm(false, -1.5, 0.12, -0.5, -2.2); this.arm(true, -1.5, 0.12, -0.5, -2.2);
    }
    const rate = this.posed ? 1 - Math.exp(-dt * (this.fright > 0.25 ? 22 : this.foe ? 14 : 7)) : 1;
    for (let i = 0; i < JOINTS; i++) this.pose[i] += (q[i] - this.pose[i]) * rate;
    this.posed = true;
    this.apply(k, talking);
  }

  /** Weapon up and eyes on them. On the move the body turns at the waist. */
  private fight(q: Float32Array, k: number) {
    const off = Math.max(-1, Math.min(1, this.off(this.foe!))), kick = this.kick;
    q[TWIST] = off; q[TURN] = 0; q[NOD] = -0.02; q[TILT] = 0; q[LEAN] = 0.04 + 0.06 * k;
    if (this.id === 'nurse') { this.arm(true, -1.5 - 0.3 * kick, 0, 0.22, -0.06 - 0.2 * kick); this.arm(false, -1.32 - 0.2 * kick, 0, -0.5, -0.32); q[TILT] = -0.08; }
    else if (this.id === 'groundskeeper') { this.arm(true, -0.35, 0.02, 0.42, -1.1); this.arm(false, -0.7, 0.02, 0.42, -0.75); q[LEAN] += 0.08; q[DROP] = -0.05; }
    else if (this.id === 'student') {
      // Left arm straight out with the fork, right hand back at the cheek until the shot goes.
      this.arm(false, -1.52, 0, 0.1, -0.05); this.arm(true, -1.45 + 0.25 * kick, 0.25, 0.35, -2.05 + 1.1 * kick); q[TILT] = 0.12;
    }
  }

  /** What each of them does with their hands when nobody is asking anything. */
  private habit(t: number, seen: boolean, k: number, wave: number) {
    const q = this.goal, still = k < 0.3;
    if (this.id === 'nurse') {
      // Writing up a chart. It is tucked under the arm to walk and held to the chest to listen.
      if (still && !seen) {
        const line = (t * 0.55) % 1, busy = t % 9 < 6.5;
        this.arm(false, -0.5, 0.1, -0.75, -1.25);
        this.arm(true, busy ? -0.62 : -0.35, 0.12, -0.5 - 0.3 * line, busy ? -1.3 + Math.sin(t * 21) * 0.025 : -1.75);
        q[NOD] = busy ? 0.42 : 0.1; q[TURN] = busy ? 0.12 : -0.3;
      } else if (still) { this.arm(false, -0.35, 0.1, -1.05, -1.75); this.arm(true, 0.02, 0.1, -0.1, -0.35); }
      else this.arm(false, 0.1 - 0.12 * wave, 0.06, -0.6, -1.5);
    } else if (this.id === 'student') {
      // One hand under the radio, the other on its dial, an ear bent to it.
      this.arm(false, still ? -0.55 : -0.2 - 0.1 * wave, 0.08, still ? -0.5 : -0.35, still ? -1.2 : -1.25);
      if (still && !seen) {
        this.arm(true, -0.72, 0.06, -0.62, -1.2 + 0.05 * Math.sin(t * 2.3)); q[IN_R] += 0.1 * Math.sin(t * 1.3);
        q[LEAN] += 0.1; q[NOD] = 0.42 + 0.05 * Math.sin(t * 0.8); q[TILT] = 0.2 * (t % 11 < 5 ? 1 : 0.2);
      } else if (still) this.arm(true, -0.3, 0.12, -0.4, -1.0);
    } else {
      // Both weight and patience on the spade. Now and then the back of a hand across the brow.
      const wipe = still && !seen && t % 13 > 11.2;
      if (still) this.arm(true, -0.5, 0.06, -0.05, -0.82); else this.arm(true, -0.42, 0.2, 0.05, -0.9);
      if (wipe) { this.arm(false, -1.9, 0.35, -0.6, -1.75); q[NOD] = 0.12; }
      else if (still) this.arm(false, 0.05, 0.3, -0.75, -1.05);          // thumb in the belt
      q[ROLL] += still ? -0.05 : 0; q[SWAY] -= still ? 0.02 : 0;
    }
  }

  /** A hand comes up with each new line and settles again. */
  private gesture(q: Float32Array) {
    const u = this.talkT, up = smooth(unit(u / 0.35)) * (1 - smooth(unit((u - 1.5) / 0.7))), beat = Math.sin(u * 6.5) * up;
    q[NOD] += 0.05 * Math.sin(u * 5) * up; q[TILT] += 0.07 * up; q[LEAN] += 0.03 * up;
    if (this.id === 'groundskeeper') { q[ARM_L] -= 0.75 * up; q[OUT_L] += 0.05 * up; q[IN_L] += 0.7 * up; q[ELBOW_L] -= 0.1 * up - 0.12 * beat; }
    else if (this.id === 'nurse') { q[ARM_R] -= 0.5 * up; q[OUT_R] += 0.12 * up; q[IN_R] += 0.3 * up; q[ELBOW_R] -= 0.95 * up + 0.14 * beat; }
    else { q[ARM_R] -= 0.35 * up; q[OUT_R] += 0.3 * up; q[IN_R] += 0.6 * up; q[ELBOW_R] -= 0.5 * up + 0.25 * beat; }
  }

  private apply(k: number, talking: boolean) {
    const p = this.pose, u = this.phase / (Math.PI * 2), L = LEGS;
    this.root.rotation.y = this.yaw;
    stepFoot(FOOT_R, L, (u + 0.75) % 1, this.span); stepFoot(FOOT_L, L, (u + 0.25) % 1, this.span);
    for (const f of [FOOT_L, FOOT_R]) {
      // Standing, the feet are a little apart; turning on the spot lifts them in turn.
      const rest = f === FOOT_L ? 0.035 : -0.035, pick = this.turning * (1 - k) * Math.max(0, Math.sin(this.phase) * (f === FOOT_L ? 1 : -1)) * 0.06;
      f.y = L.ankle + (f.y - L.ankle) * k + pick; f.z = rest + (f.z - rest) * k; f.pitch *= k;
    }
    const long = (L.thigh + L.shin) * 0.997, bob = -Math.cos(this.phase * 2 - 1.2) * L.bob * k;
    let hip = L.hip + p[DROP] + bob - 0.02 * k;
    for (const f of [FOOT_L, FOOT_R]) hip = Math.min(hip, f.y + Math.sqrt(Math.max(0.02, long * long - f.z * f.z)));
    this.bend(this.legL, this.kneeL, this.footL, FOOT_L, hip, p[SWAY]); this.bend(this.legR, this.kneeR, this.footR, FOOT_R, hip, p[SWAY]);
    this.upper.position.set(p[SWAY], hip, p[DROP] * 0.35);
    this.upper.rotation.set(p[LEAN], p[TWIST], p[ROLL]);
    this.head.rotation.set(p[NOD], p[TURN], p[TILT] - p[ROLL]);
    this.armL.rotation.set(p[ARM_L], p[IN_L], p[OUT_L]); this.armR.rotation.set(p[ARM_R], -p[IN_R], -p[OUT_R]);
    this.foreL.rotation.x = p[ELBOW_L]; this.foreR.rotation.x = p[ELBOW_R];
    const t = this.clock;
    this.eyes.scale.y = t % 3.7 < 0.13 ? 0.15 : this.fright > 0.25 ? 1.35 : 1;
    this.mouth.scale.y = talking && this.talkT < 1.9 ? 1 + 1.6 * Math.abs(Math.sin(t * 13) * Math.sin(t * 5.1)) : 1;
    // The clipboard and the radio go away while the hands are needed.
    const armed = this.aim > 0.45 && this.id !== 'groundskeeper';
    this.arms.visible = armed;
    if (this.id !== 'groundskeeper') this.thing.visible = !armed;
    if (this.id === 'groundskeeper') {
      const c = this.carry;
      // At rest it is a walking stick. In a fight both hands level it, and a blow is a hard shove forward.
      const w = smooth(this.aim), jab = this.swing < 0.5 ? Math.sin(this.swing / 0.5 * Math.PI) : 0, at = this.thing.position, turn = this.thing.rotation;
      at.set(-0.36 + p[SWAY] * 0.5, 0.14 * c + bob * c, 0.33 - 0.03 * c); turn.set(-0.02 - 0.1 * c, 0.25, -0.05);
      this.armR.rotation.x -= 0.45 * jab; this.armL.rotation.x -= 0.4 * jab; this.foreR.rotation.x += 0.35 * jab; this.foreL.rotation.x += 0.3 * jab; this.upper.rotation.x += 0.16 * jab;
      const side = Math.sin(p[TWIST]) * w, ahead = 0.98 + 0.34 * jab;
      at.x += (ahead * side - 0.02 - at.x) * w; at.y += (hip + 0.2 - 0.04 * jab - at.y) * w; at.z += (ahead * Math.cos(p[TWIST]) - at.z) * w;
      turn.x += (-1.52 - turn.x) * w; turn.y += (0 - turn.y) * w; turn.z += (-p[TWIST] - turn.z) * w;
    }
  }

  /** Bend a leg so that its ankle lands on the target. */
  private bend(leg: THREE.Group, knee: THREE.Group, foot: THREE.Group, f: Foot, hip: number, sway: number) {
    const L = LEGS, side = leg === this.legL ? 1 : -1, z = this.pose[DROP] * 0.35, drop = hip - f.y, reach = f.z - z, d = Math.min(L.thigh + L.shin - 0.002, Math.hypot(drop, reach));
    const open = Math.acos((L.thigh * L.thigh + d * d - L.shin * L.shin) / (2 * L.thigh * d));
    const fold = Math.PI - Math.acos((L.thigh * L.thigh + L.shin * L.shin - d * d) / (2 * L.thigh * L.shin));
    const swing = -Math.atan2(reach, drop) - open;
    leg.position.set(side * (this.id === 'groundskeeper' ? 0.107 : 0.09) + sway, hip, z);
    leg.rotation.set(swing, 0, Math.atan2(side * 0.03 - sway, drop));
    knee.rotation.x = fold; foot.rotation.x = f.pitch - swing - fold;
  }
}
