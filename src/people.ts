import * as THREE from 'three';
import { mat, uniqueMat, boxGeo, markFigure, mulberry32 } from './materials';
import { attach, stepFoot, lerpAngle, smooth, unit, taper, type Foot, type Legs } from './zombies';
import { bring, floorAt, heightAt, inCore, warp, DEPOT, OFFSET } from './floors';
import { PLANS, type Dir } from './condo/plan';
import type { Game } from './game';
import type { Pt } from './nav';

/** One breath of a line: its words, when it starts after the line does, and how long it lasts. */
export interface Phrase { text: string; from: number; secs: number }
/** Cut a line where a speaker would breathe. The mouth is moved by this list. */
export function phrases(line: string): Phrase[] {
  const out: Phrase[] = []; let at = 0.08;
  for (const [text] of line.matchAll(/[^.,!?]+[.,!?]*/g)) {
    const n = text.replace(/[^a-z]/gi, '').length; if (!n) continue;
    const secs = Math.min(1.5, 0.14 + n * 0.05);
    out.push({ text, from: at, secs }); at += secs + 0.16;
  }
  return out;
}

/** Something played with one particular line of talk instead of the usual hand. */
export type Cue = 'halt' | 'window' | 'offer' | keyof typeof BEATS;
/** The corporal is only met on the way to Marrow Court, and `base` is a voice on the radio. */
export type PersonId = 'nurse' | 'student' | 'groundskeeper' | 'driver' | 'mechanic' | 'conductor' | 'cleaner' | 'corporal' | 'base';
export const PERSON_IDS: readonly PersonId[] = ['nurse', 'student', 'groundskeeper', 'driver', 'mechanic', 'conductor', 'cleaner'];
type Limb = [pitch: number, out: number, inward: number, elbow: number];
/** One movement that goes with a line: where the hands go, how the rest leans, and until when. `by` is how long it takes to get there. */
interface Beat { r?: Limb; l?: Limb; by?: number; until: number; lean?: number; nod?: number; turn?: number; tilt?: number; twist?: number; drop?: number; /** Rubbing, pumping or steering. */ busy?: number; /** Something to point at. */ at?: Pt }
/** Mr. Okafor and Joy keep the right hand on a handle, so theirs is always the left. */
const BEATS = {
  // Theo
  surrender: { r: [-0.35, 0.95, 0, -2.25], l: [-0.35, 0.95, 0, -2.25], by: 0.2, until: 2.2, lean: -0.1, drop: -0.07 },
  listen: { r: [-1.25, 0.5, -0.05, -2.3], until: 2.6, nod: 0.16, tilt: -0.24, turn: 0.15 },
  yes: { r: [-0.85, 0.3, -0.15, -2.05], by: 0.2, until: 2, lean: -0.05, nod: -0.1, busy: 0.3 },
  stoop: { r: [-1.0, 0.3, -0.35, -1.9], until: 2.4, lean: 0.34, nod: -0.32, drop: -0.1, tilt: 0.12 },
  // Mr. Okafor
  ring: { l: [-1.25, 0.5, -0.05, -2.3], until: 3.6, nod: 0.24, tilt: 0.2, turn: -0.2 },
  heart: { l: [-0.5, 0.04, -1.0, -1.8], until: 3.2, nod: 0.24, lean: 0.03 },
  numb: { l: [-0.8, 0.08, -0.55, -1.3], until: 3, nod: 0.36, turn: 0.2, lean: 0.05 },
  give: { l: [-0.78, -0.1, -0.42, -1.6], until: 2.4, nod: 0.08, lean: 0.13 },
  // Nena
  steer: { r: [-0.95, 0.12, -0.32, -1.3], l: [-0.95, 0.12, -0.32, -1.3], until: 2.4, lean: 0.06, busy: 0.22 },
  point: { r: [-1.4, 0.1, 0, -0.12], until: 2.4, at: { x: 6.5 + OFFSET[DEPOT].x, z: 20 + OFFSET[DEPOT].z } },
  shrug: { r: [-0.45, 0.5, -0.05, -1.9], l: [-0.45, 0.5, -0.05, -1.9], until: 1.8, tilt: 0.14, lean: -0.03 },
  // Ben
  hide: { r: [-0.45, 0.04, -0.98, -1.35], by: 0.2, until: 2.6, twist: 0.42, turn: -0.42, nod: 0.05 },
  show: { l: [-1.0, 0.02, -0.3, -0.75], r: [-0.78, 0.04, -0.85, -0.95], by: 0.6, until: 4, nod: 0.3, lean: 0.05 },
  sweat: { r: [-1.9, 0.35, -0.6, -1.75], until: 2, nod: 0.12, busy: 0.12 },
  // Carlo
  photo: { r: [-0.78, -0.12, -0.45, -1.6], until: 3.2, lean: 0.12, tilt: 0.1 },
  chest: { r: [-0.5, 0.05, -0.95, -1.8], by: 0.15, until: 1.8, lean: -0.12, nod: -0.05 },
  hair: { r: [-1.75, 0.55, -0.1, -2.2], until: 2.2, nod: 0.24, turn: 0.25, busy: 0.12 },
  // Joy
  mouth: { l: [-1.2, 0.05, -0.8, -2.05], by: 0.2, until: 2.6, nod: 0.26, lean: 0.06 },
} satisfies Record<string, Beat>;
/** What somebody in a cutscene is doing on top of standing or walking. */
export type Mood = '' | 'flee' | 'held' | 'down' | 'fell' | 'bang' | 'reach' | 'pull' | 'talk'
  /** Ines, when the player walks her about: at a run, bent low, behind the sights, folded up small, behind something on wheels, with both hands full, throwing. */
  | 'run' | 'sneak' | 'aim' | 'hide' | 'push' | 'carry' | 'throw';
export type PersonState = 'idle' | 'walk' | 'follow' | 'guard' | 'talk';

export const PERSON_R = 0.35;
/** How near the player must be to be looked at, to be spoken to, and where a follower stops. */
const NOTICE = 4, TALK_REACH = 2.2, KEEP = 2.5, LOSE = 3.4, HURRY = 6;
const GUN_FRIGHT = 14;
const YAW: Record<Dir, number> = { '+z': 0, '-z': Math.PI, '+x': Math.PI / 2, '-x': -Math.PI / 2 };

/** Upright and in no doubt: a flat quick stride, unlike anything else in the building. */
const LEGS: Legs = { thigh: 0.44, shin: 0.44, hip: 0.925, ankle: 0.08, toe: 0.19, heel: 0.09, travel: 0.78, duty: 0.62, lead: 0.5, lift: 0.12, late: 1.15, push: 0.6, land: -0.24, bob: 0.02, kick: 1.15 };
const FOOT_L: Foot = { y: 0, z: 0, pitch: 0 }, FOOT_R: Foot = { y: 0, z: 0, pitch: 0 };

export const cube = boxGeo(1, 1, 1);
/** The colours below are as seen in a lit room. This keeps them from washing out in the flashlight. */
const SHADE = 0.5, tone = new THREE.Color();
type Part = THREE.Mesh<THREE.BufferGeometry, THREE.MeshLambertMaterial>;

/** Seconds into the change: until when they stagger, go down, have fits, lie still on their knees and get up again. */
const CHANGE = { stagger: 1.1, down: 1.75, fits: 3.4, still: 4.1, rise: 5.2 };
/** When each fit strikes, and where it throws the head: turned, tilted, nodding. The fourth is the big one, bent over backwards. */
const FITS = [[1.78, 0.9, 0.45, 0.1], [1.98, -0.8, -0.6, -0.3], [2.22, 1.1, 0.2, 0.3], [2.5, -0.25, 0.3, -0.85], [2.9, -1.1, 0.6, 0], [3.02, 0.9, -0.55, -0.35], [3.2, -0.5, 0.65, 0.3]];
const BIG_FIT = 3;
/** From here on the crowd of the dead draws the body, so nothing changes at the moment the zombie takes over. */
const UNDEAD = 2.5 / CHANGE.rise;
/** Dead skin, the grime on everything else, and the faint eyes of the other zombies. */
const DEAD_SKIN = new THREE.Color(0x53684a), GRIME = new THREE.Color(0x2a2619), PALE = new THREE.Color(0xb3aa94), DEAD_EYE = 0x74642a;

/** Room for a street full of people in the opening, or eight and what they have dropped. */
const SLOTS = 14 * 60;
/** Everybody on the player's storey in three draws: cloth, smooth blocks and small square things. */
const NOWHERE = new THREE.Matrix4().makeScale(0, 0, 0);
export class PeopleBatch {
  private warm = 3;
  private cloth = new THREE.InstancedMesh(taper, markFigure(uniqueMat(0xffffff, 'grunge')), SLOTS);
  private smooth = new THREE.InstancedMesh(taper, markFigure(uniqueMat(0xffffff)), SLOTS);
  private small = new THREE.InstancedMesh(cube, this.smooth.material, SLOTS);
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

  /** `litter` is what lies about of people who are gone. */
  sync(people: Person[], eye: Pt, litter: Person[] = []) {
    for (const mesh of this.meshes) mesh.count = 0;
    for (const p of people) this.add(p, eye);
    for (const p of litter) this.add(p, eye);
    // Drawn at no size during the first frames, so that meeting somebody later does not wait for the shader.
    if (this.warm > 0 && !this.cloth.count) { this.warm--; for (const mesh of this.meshes) { mesh.setMatrixAt(0, NOWHERE); mesh.count = 1; } }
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
  private add(p: Person, eye: Pt) {
    if (!p.settle(eye)) return;
    if (!p.undead) this.draw(p.parts, p.tones);
    this.draw(p.things, p.thingTones);
  }
  private draw(parts: Part[], tones: THREE.Color[]) {
    for (let i = 0; i < parts.length; i++) {
      const part = parts[i];
      if (!part.parent!.visible) continue;
      const mesh = part.geometry === cube ? this.small : part.material.map ? this.cloth : this.smooth;
      if (mesh.count >= SLOTS) continue;
      mesh.setColorAt(mesh.count, tones[i]);
      mesh.setMatrixAt(mesh.count++, part.matrixWorld);
    }
  }
}

/** The survivors, where the drawn plan puts them. */
export function spawnPeople(): Person[] {
  return PLANS.flatMap((f) => f.people.map((p) => new Person(p.id as PersonId, p.x + OFFSET[f.level - 1].x, p.z + OFFSET[f.level - 1].z, YAW[p.faces])));
}

// Joints of a pose. Each eases towards its target, so no change of mind snaps. "Left" is the person's own.
/** Work space for the reaching arms. */
const BODY = new THREE.Matrix4(), BACK = new THREE.Matrix4(), G1 = new THREE.Vector3(), G2 = new THREE.Vector3(), G3 = new THREE.Vector3(), Q1 = new THREE.Quaternion(), Q2 = new THREE.Quaternion();
const LEAN = 0, TWIST = 1, ROLL = 2, DROP = 3, NOD = 4, TURN = 5, TILT = 6;
const ARM_L = 7, OUT_L = 8, IN_L = 9, ELBOW_L = 10, ARM_R = 11, OUT_R = 12, IN_R = 13, ELBOW_R = 14, SWAY = 15, JOINTS = 16;

/** The two windows of 3B. */
const REFUGE_WINDOWS: Pt[] = [24.5, 33.5].map((x) => ({ x: x + OFFSET[2].x, z: 33.9 + OFFSET[2].z }));
const spot: Pt = { x: 0, z: 0 };
/** How things lie on the floor: on their back, or a long handle on its side. */
const FLAT = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0.5)), FLAT_POLE = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0.35, Math.PI / 2 - 0.02));

/** What a tailor needs of a person. */
export interface Bones {
  frame(skin: number, sleeve: number, cuff: number, legs: number, shoe: number, w: number, thick: number, lower?: number, hand?: number): void;
  upper: THREE.Group; head: THREE.Group; armL: THREE.Group; armR: THREE.Group; foreL: THREE.Group; foreR: THREE.Group; legL: THREE.Group; legR: THREE.Group; kneeL: THREE.Group; kneeR: THREE.Group; torso: THREE.Mesh; thing: THREE.Group;
}

export class Person {
  root = new THREE.Group();
  /** The body with its clothes, and apart from it whatever is in the hands. Colours are those drawn. */
  parts: Part[] = []; tones: THREE.Color[] = [];
  things: Part[] = []; thingTones: THREE.Color[] = [];
  /** Bitten: it shows more and more. Nothing happens until `turn` is called. */
  bitten = false;
  /** 0 is well, 1 is as ill as anybody still standing gets. */
  ill = 0;
  /** The change: 0 before it, then up to 1. */
  turning = 0;
  /** The change is over, and a zombie should stand here instead. */
  get turned() { return this.turning >= 1; }
  /** Did they turn here, rather than come out of a save? */
  get awake() { return this.posed; }
  /** Drawn with the dead by now. */
  get undead() { return this.turning >= UNDEAD; }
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
  /** The shot goes up the arms. */
  jolt() { this.kick = 1; }
  /** Where something held out in the left hand is, in the world. */
  /** Where each hand is wanted, in the world, and how much of the way it has gone: the back bends when the arm alone is too short. */
  readonly wantR = { at: new THREE.Vector3(), w: 0 }; readonly wantL = { at: new THREE.Vector3(), w: 0 };
  /** Lets go of whatever the hands were sent to. */
  freeHands() { this.wantR.w = this.wantL.w = 0; }
  /** The middle of a palm, in the world, as the body stands now. */
  palmAt(right: boolean, out: THREE.Vector3) {
    this.frameNow(); const arm = right ? this.armR : this.armL, fore = right ? this.foreR : this.foreL; arm.updateMatrix(); fore.updateMatrix();
    return out.set(0, -0.33, 0.035).applyMatrix4(fore.matrix).applyMatrix4(arm.matrix).applyMatrix4(BODY);
  }
  /** The left hand is the free one for those who lean on something. */
  get rightFree() { return !this.staff; }
  private frameNow() { const r = this.root; r.position.set(this.x, heightAt(this.x, this.z), this.z); r.updateMatrix(); this.upper.updateMatrix(); BODY.multiplyMatrices(r.matrix, this.upper.matrix); }
  /** How far the back has to bend, and which shoulder comes forward. */
  private stretch(hip: number) {
    let bow = 0; const s = this.root.scale.x, y0 = heightAt(this.x, this.z);
    for (const h of [this.wantR, this.wantL]) {
      if (h.w <= 0) continue; const far = Math.hypot(h.at.x - this.x, h.at.z - this.z) / s, up = (h.at.y - y0) / s; let k = 0;
      while (k < 0.5 && Math.hypot(far - 0.5 * Math.sin(k) - 0.04, up - hip - 0.5 * Math.cos(k)) > 0.57) k += 0.03;
      bow = Math.max(bow, k * h.w);
    }
    return bow;
  }
  /** Bends one arm so that its palm lies on the point it was sent to. */
  private grasp(right: boolean) {
    const h = right ? this.wantR : this.wantL; if (h.w <= 0) return;
    const arm = right ? this.armR : this.armL, fore = right ? this.foreR : this.foreL, A = 0.29, B = 0.325;
    this.frameNow(); G1.copy(h.at).applyMatrix4(BACK.copy(BODY).invert()).sub(arm.position); const d = Math.max(0.16, Math.min(A + B - 0.012, G1.length())); G1.normalize();
    const e = Math.acos(Math.max(-1, Math.min(1, (A * A + B * B - d * d) / (2 * A * B)))) - Math.PI;
    G2.set(0, -A - B * Math.cos(e), -B * Math.sin(e)).normalize(); Q1.setFromUnitVectors(G2, G1);
    // Round that line until the elbow hangs down and a little out.
    G2.set(0, -1, 0).applyQuaternion(Q1); G2.addScaledVector(G1, -G2.dot(G1)); G3.set(right ? -0.5 : 0.5, -1, -0.3); G3.addScaledVector(G1, -G3.dot(G1));
    if (G2.lengthSq() > 1e-6 && G3.lengthSq() > 1e-6) { G2.normalize(); G3.normalize(); const c = Math.max(-1, Math.min(1, G2.dot(G3))), turn = Math.acos(c) * (G2.cross(G3).dot(G1) < 0 ? -1 : 1); Q1.premultiply(Q2.setFromAxisAngle(G1, turn)); }
    arm.quaternion.slerp(Q1, h.w); fore.rotation.x += (e - fore.rotation.x) * h.w;
  }
  handAt(out: THREE.Vector3) { return this.foreL.localToWorld(out.set(0, -0.33, 0.12)); }
  muzzleAt(out: THREE.Vector3) { return this.foreR.localToWorld(out.set(0, -0.54, 0.055)); }
  private arms = new THREE.Group(); private phone = new THREE.Group();
  /** Ines's pen, and her open hand in place of it. */
  private pen = new THREE.Group(); private open = new THREE.Group();
  /** Greetings used so far this run. */
  talks = 0;
  private upper = new THREE.Group(); private head = new THREE.Group();
  private eyes = new THREE.Group(); private mouth = new THREE.Group();
  private armL = new THREE.Group(); private armR = new THREE.Group(); private foreL = new THREE.Group(); private foreR = new THREE.Group();
  private legL = new THREE.Group(); private legR = new THREE.Group(); private kneeL = new THREE.Group(); private kneeR = new THREE.Group();
  private footL = new THREE.Group(); private footR = new THREE.Group();
  /** What the hands are busy with: a clipboard, a radio, a spade. */
  private thing = new THREE.Group();
  /** A rag tied round the bitten arm, the eyes afterwards, and something that swings from the neck. */
  private wrap = new THREE.Group(); private deadEyes = new THREE.Group(); private dangle = new THREE.Group();
  private torso!: THREE.Mesh; private skull!: THREE.Mesh; private skin = 0;
  /** Half the distance between the hips. */
  private hipW = 0.09;
  /** Leans on a long handle that stands on the floor: Mr. Okafor's spade, Joy's mop. */
  private readonly staff: boolean;
  private turnT = 0; private fits = 0; private coughT = 4; private coughing = 9; private tripT = 5; private painted = -1;
  private kneel = { l: 0, r: 0 };
  private dropT = -1; private dropY = 0; private dropQ = new THREE.Quaternion();

  private pose = new Float32Array(JOINTS); private goal = new Float32Array(JOINTS); private posed = false;
  private clock: number; private talkT = 9; private fright = 0; private frightT = 9; private phase = 0; private stride = 0; private span = 0; private carry = 0; private pivot = 0;
  private drawnX = 0; private drawnZ = 0;

  private path: Pt[] | null = null; private pathI = 0; private pathBuffer: Pt[] = []; private points: Pt[] = [];
  private goalX = 0; private goalZ = 0; private thinkT = 0; private doorT = 0; private stuck = 0; private lost = 0; private waiting = false; private round = 1;
  private homeYaw: number;
  /** The player has been walking against this person, and may now pass through. */
  private pressed = 0; private ghost = false;
  private tmp: Pt = { x: 0, z: 0 };

  /** Hands empty: no clipboard, no pen, no habits. `lit` is the small torch in the left one, `tilt` how far up it and the pistol point. */
  free = false; lit = false; tilt = 0; private torch = new THREE.Group();
  /** `dress` builds other people on the same bones. */
  constructor(public readonly id: PersonId, public x: number, public z: number, public yaw = 0, dress?: (b: Bones) => void) {
    this.homeYaw = yaw;
    this.clock = id.length * 2.7;
    this.root.rotation.order = 'YXZ';
    for (const arm of [this.armL, this.armR]) arm.rotation.order = 'XZY'; // the twist runs along the upper arm
    this.upper.position.y = LEGS.hip;
    this.staff = id === 'groundskeeper' || id === 'cleaner';
    this.head.add(this.eyes, this.mouth, this.deadEyes); this.upper.add(this.dangle);
    this.armL.add(this.foreL); this.armR.add(this.foreR);
    this.upper.add(this.head, this.armL, this.armR);
    this.root.add(this.upper, this.legL, this.legR);
    if (dress) dress(this as unknown as Bones);
    else ({ nurse: this.buildNurse, student: this.buildStudent, groundskeeper: this.buildGroundskeeper, driver: this.buildDriver, mechanic: this.buildMechanic, conductor: this.buildConductor, cleaner: this.buildCleaner, corporal: this.buildDriver, base: this.buildDriver })[id].call(this);
    this.buildSigns();
    if (id === 'nurse' && !dress) { attach(this.torch, mat(0x23282b), 0.045, 0.045, 0.17, 0, -0.33, 0.06, 0, 0, 0, cube); attach(this.torch, mat(0xfff2cc, 'none', 0xfff0c0, 2.5), 0.05, 0.05, 0.02, 0, -0.33, 0.15, 0, 0, 0, cube); this.torch.visible = false; this.foreL.add(this.torch); }
    const held = new Set<THREE.Object3D>(); this.thing.traverse((o) => held.add(o));
    this.root.traverse((o) => { if (o instanceof THREE.Mesh) { const mine = !held.has(o); (mine ? this.parts : this.things).push(o as Part); (mine ? this.tones : this.thingTones).push((o as Part).material.color.clone().multiplyScalar(SHADE)); } });
    this.drawnX = x; this.drawnZ = z;
  }

  // ---- bodies ------------------------------------------------------------------
  /** Limbs, neck, skull and face. Everybody has the same bones; `w` is the breadth of the shoulders. */
  private frame(skin: number, sleeve: number, cuff: number, legs: number, shoe: number, w: number, thick: number, lower = sleeve, hand = skin) {
    this.skin = skin;
    const flesh = mat(skin), dark = mat(0x1d1512), white = mat(0xd8cdb8), arm = mat(sleeve, 'grunge'), low = lower === skin ? flesh : mat(lower, 'grunge'), palm = mat(hand), leg = mat(legs, 'grunge');
    attach(this.upper, flesh, 0.13, 0.16, 0.13, 0, 0.61, 0.005);
    this.head.position.set(0, 0.68, 0.015);
    this.skull = attach(this.head, flesh, 0.225, 0.29, 0.25, 0, 0.11, 0.005);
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
      attach(fore, low, 0.115 * thick, 0.27, 0.125 * thick, 0, -0.11, 0);
      attach(fore, cuff === skin ? flesh : mat(cuff, 'grunge'), 0.12 * thick, 0.06, 0.13 * thick, 0, -0.23, 0);
      attach(fore, palm, 0.085, 0.13, 0.055, 0, -0.31, 0.01);
      attach(fore, palm, 0.03, 0.075, 0.035, -s * 0.045, -0.28, 0.03, 0, 0, -s * 0.4);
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
    this.torso = attach(up, scrubs, 0.31, 0.6, 0.2, 0, 0.3, 0.01);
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
    attach(this.pen, mat(0x2d4f8f), 0.014, 0.014, 0.14, 0.03, -0.35, 0.05, 0.4, 0, 0, cube);
    // The same hand with the fingers spread, for when it has something to say.
    const palm = mat(0xa26d4c); attach(this.open, palm, 0.105, 0.09, 0.05, 0, -0.33, 0.01);
    for (const [i, len] of [0.085, 0.1, 0.095, 0.075].entries()) attach(this.open, palm, 0.021, len, 0.026, -0.045 + i * 0.03, -0.375 - len / 2, 0.012, 0, 0, (i - 1.5) * 0.17, cube);
    this.open.visible = false; this.foreR.add(this.pen, this.open);
  }

  /** Theo: a lilac hoodie too big in the body, a mop of curls, cream headphones round the neck, a radio with its aerial up. */
  private buildStudent() {
    const hood = mat(0x7d6cb0, 'grunge'), rib = mat(0x62539a, 'grunge'), hair = mat(0x4a2c1c), can = mat(0xe3d6b4), up = this.upper;
    this.frame(0xc8946c, 0x7d6cb0, 0x62539a, 0x3a4b66, 0xc9c2b0, 0.4, 0.95);
    this.torso = attach(up, hood, 0.41, 0.56, 0.27, 0, 0.32, 0);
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
    this.hipW = 0.107;
    this.torso = attach(up, shirt, 0.42, 0.58, 0.26, 0, 0.32, 0);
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

  /** Nena: stocky, a teal uniform shirt with short sleeves, a peaked navy cap, and the depot keys on a yellow lanyard. */
  private buildDriver() {
    const skin = 0xa8714e, teal = mat(0x2a9aa0, 'grunge'), deep = mat(0x1f6f76, 'grunge'), navy = mat(0x232c44, 'grunge'), hair = mat(0x2a1c18), lace = mat(0xf0b62e), up = this.upper, brass = mat(0xe0b050);
    this.frame(skin, 0x2a9aa0, skin, 0x2b3350, 0x1c1a1c, 0.47, 1.16, skin);
    this.hipW = 0.11; this.root.scale.setScalar(0.94);
    this.torso = attach(up, teal, 0.46, 0.58, 0.31, 0, 0.32, 0);
    attach(up, teal, 0.46, 0.3, 0.35, 0, 0.13, 0.012);
    attach(up, teal, 0.3, 0.12, 0.2, 0, 0.55, 0);
    attach(up, navy, 0.42, 0.22, 0.32, 0, -0.02, 0);
    attach(up, mat(0x171316), 0.43, 0.05, 0.345, 0, 0.045, 0.004, 0, 0, 0, cube); attach(up, mat(0xb9b2a0), 0.06, 0.05, 0.02, 0, 0.045, 0.178, 0, 0, 0, cube);
    attach(up, deep, 0.025, 0.42, 0.016, 0, 0.32, 0.163, 0, 0, 0, cube);
    for (const s of [-1, 1]) {
      attach(up, mat(0xd9d5c6), 0.1, 0.05, 0.05, s * 0.06, 0.575, 0.115, 0.3, 0, s * -0.55, cube);          // open collar
      attach(up, navy, 0.12, 0.025, 0.13, s * 0.19, 0.592, 0, 0, 0, s * -0.22, cube);                      // epaulettes
      attach(s > 0 ? this.armL : this.armR, deep, 0.176, 0.045, 0.186, 0, -0.26, 0, 0, 0, 0, cube);          // hem of the short sleeve
      attach(up, lace, 0.022, 0.31, 0.014, s * 0.05, 0.44, 0.158, 0.06, 0, s * -0.3, cube);
      attach(this.head, hair, 0.05, 0.21, 0.17, s * 0.112, 0.08, -0.02, 0, 0, s * 0.06);
      attach(this.head, hair, 0.052, 0.013, 0.02, s * 0.053, 0.158, 0.122, 0, 0, s * -0.1, cube);
    }
    attach(up, mat(0xe6dfcf), 0.09, 0.05, 0.014, 0.125, 0.4, 0.158, 0, 0, 0, cube);                          // name plate
    attach(this.head, hair, 0.235, 0.24, 0.11, 0, 0.09, -0.095);
    attach(this.head, navy, 0.26, 0.09, 0.28, 0, 0.215, 0, 0, 0, 0);
    attach(this.head, navy, 0.33, 0.08, 0.33, 0, 0.285, -0.005, 0.1);
    attach(this.head, mat(0x2a9aa0), 0.255, 0.035, 0.27, 0, 0.215, 0.004, 0, 0, 0, cube);
    attach(this.head, mat(0x14151b), 0.22, 0.02, 0.13, 0, 0.19, 0.175, 0.28, 0, 0, cube);
    attach(this.head, brass, 0.05, 0.05, 0.02, 0, 0.25, 0.148, 0, 0, 0, cube);
    this.dangle.position.set(0, 0.3, 0.172);
    attach(this.dangle, brass, 0.075, 0.075, 0.02, 0, -0.03, 0, 0, 0, 0.78, cube);
    for (const [x, turn] of [[-0.035, -0.35], [0.005, 0.05], [0.04, 0.4]]) attach(this.dangle, x < 0.01 && x > 0 ? mat(0xb9c0c2) : brass, 0.026, 0.12, 0.012, x, -0.11, 0.004, 0, 0, turn, cube);
    attach(this.foreL, mat(0x1c1a1c), 0.13, 0.03, 0.13, 0, -0.225, 0, 0, 0, 0, cube); attach(this.foreL, mat(0xd9d5c6), 0.02, 0.045, 0.05, 0.07, -0.225, 0, 0, 0, 0, cube);
  }

  /** Ben: oily navy coveralls with the sleeves rolled, a red rag over one shoulder, and a cloth tied round the forearm he keeps out of sight. */
  private buildMechanic() {
    const skin = 0xb07f5a, navy = mat(0x2d4779, 'grunge'), dark = mat(0x1e3056, 'grunge'), hair = mat(0x1f1a18), rag = mat(0xc8402c, 'grunge'), oil = mat(0x10131a), steel = mat(0xb4bdc0), up = this.upper;
    this.frame(skin, 0x2d4779, skin, 0x2d4779, 0x7a5230, 0.46, 1.08, skin);
    this.hipW = 0.103; this.root.scale.setScalar(1.02);
    this.torso = attach(up, navy, 0.43, 0.58, 0.27, 0, 0.32, 0);
    attach(up, navy, 0.38, 0.34, 0.26, 0, 0.06, 0); attach(up, navy, 0.29, 0.12, 0.19, 0, 0.55, 0);
    attach(up, dark, 0.385, 0.05, 0.27, 0, 0.09, 0, 0, 0, 0, cube);
    attach(up, steel, 0.016, 0.5, 0.014, 0, 0.33, 0.137, 0, 0, 0, cube);
    for (const s of [-1, 1]) {
      attach(up, dark, 0.11, 0.1, 0.05, s * 0.07, 0.56, 0.085, 0.25, 0, s * -0.5);
      attach(s > 0 ? this.armL : this.armR, dark, 0.18, 0.08, 0.19, 0, -0.29, 0);                             // rolled sleeve
      attach(this.head, hair, 0.05, 0.018, 0.022, s * 0.053, 0.158, 0.122, 0, 0, s * 0.1, cube);
      attach(this.head, hair, 0.022, 0.1, 0.07, s * 0.112, 0.13, 0.035);
    }
    attach(up, mat(0xe6dfcf), 0.1, 0.05, 0.012, -0.11, 0.41, 0.138, 0, 0, 0, cube);
    attach(up, dark, 0.11, 0.12, 0.014, 0.11, 0.24, 0.136, 0, 0, 0, cube); attach(up, steel, 0.022, 0.13, 0.014, 0.1, 0.31, 0.142, 0, 0, 0.12, cube);
    for (const [x, y, w, h] of [[-0.09, 0.2, 0.11, 0.1], [-0.13, 0.12, 0.07, 0.06], [0.06, 0.13, 0.08, 0.05]]) attach(up, oil, w, h, 0.012, x, y, 0.136, 0, 0, x * 4, cube);
    attach(this.legL, oil, 0.1, 0.13, 0.012, 0, -0.26, 0.108, 0, 0, 0.2, cube); attach(this.kneeR, oil, 0.1, 0.1, 0.012, 0, -0.06, 0.088, 0, 0, -0.3, cube);
    // the rag: over the left shoulder, a long end in front and a short one behind
    attach(up, rag, 0.15, 0.06, 0.29, 0.135, 0.605, 0.005, 0, 0, -0.18);
    attach(up, rag, 0.15, 0.31, 0.035, 0.14, 0.46, 0.15, 0.06, 0, 0.06); attach(up, rag, 0.14, 0.24, 0.035, 0.14, 0.49, -0.145);
    attach(up, mat(0xe6cfae), 0.13, 0.03, 0.04, 0.147, 0.35, 0.156, 0, 0, 0.06, cube);
    attach(this.head, hair, 0.235, 0.1, 0.26, 0, 0.235, -0.01); attach(this.head, hair, 0.23, 0.15, 0.08, 0, 0.15, -0.1);
    attach(this.head, hair, 0.12, 0.038, 0.045, 0, 0.046, 0.132);
    attach(this.head, oil, 0.05, 0.03, 0.01, 0.075, 0.075, 0.125, 0, 0.3, 0.4, cube);
  }

  /** Carlo: thin, a maroon waistcoat over a white shirt, a strap from the shoulder to the ticket pouch, hair combed up. */
  private buildConductor() {
    const wine = mat(0x9c2440, 'grunge'), back = mat(0x74192e, 'grunge'), white = mat(0xddd5c0, 'grunge'), black = mat(0x1d1d24), hair = mat(0x3a2419), hide = mat(0xb07a3c, 'grunge'), brass = mat(0xe0b050), up = this.upper;
    this.frame(0xc7946c, 0xddd5c0, 0xc4bba4, 0x26282f, 0x2c1b14, 0.36, 0.8);
    this.hipW = 0.08; this.root.scale.setScalar(1.03);
    this.torso = attach(up, white, 0.31, 0.58, 0.19, 0, 0.31, 0);
    attach(up, mat(0x26282f, 'grunge'), 0.28, 0.22, 0.19, 0, -0.01, 0);
    attach(up, back, 0.325, 0.5, 0.07, 0, 0.3, -0.08);
    attach(up, black, 0.045, 0.24, 0.018, 0, 0.43, 0.105, 0.03, 0, 0, cube); attach(up, black, 0.055, 0.045, 0.03, 0, 0.56, 0.095, 0, 0, 0, cube);
    for (const s of [-1, 1]) {
      attach(up, wine, 0.14, 0.45, 0.225, s * 0.1, 0.29, 0.005, 0, 0, s * -0.06);
      attach(up, wine, 0.07, 0.1, 0.18, s * 0.06, 0.05, 0.02, 0, 0, s * 0.5);                                // points of the waistcoat
      attach(up, white, 0.07, 0.05, 0.04, s * 0.045, 0.585, 0.085, 0.3, 0, s * -0.5, cube);
      attach(this.head, hair, 0.03, 0.12, 0.11, s * 0.108, 0.15, 0.005);
      attach(this.head, hair, 0.05, 0.013, 0.02, s * 0.053, 0.16, 0.122, 0, 0, s * 0.08, cube);
    }
    for (const y of [0.13, 0.2, 0.27]) attach(up, brass, 0.022, 0.022, 0.014, 0.012, y, 0.122, 0, 0, 0, cube);
    // the strap runs from the left shoulder to the pouch on the right hip, front and back
    for (const z of [0.125, -0.122]) attach(up, hide, 0.04, 0.63, 0.014, -0.015, 0.3, z, 0, 0, -0.52, cube);
    attach(up, hide, 0.045, 0.02, 0.25, 0.14, 0.575, 0, 0, 0, -0.4, cube);
    attach(up, hide, 0.13, 0.2, 0.2, -0.2, -0.02, 0.03); attach(up, mat(0x7d5226), 0.14, 0.09, 0.21, -0.205, 0.045, 0.03, 0, 0, 0, cube);
    attach(up, brass, 0.02, 0.03, 0.04, -0.28, 0.01, 0.03, 0, 0, 0, cube); attach(up, mat(0xeee6cb), 0.05, 0.09, 0.09, -0.19, 0.11, 0.03, 0, 0, -0.15, cube);
    attach(this.head, hair, 0.24, 0.13, 0.25, 0, 0.225, -0.02); attach(this.head, hair, 0.23, 0.17, 0.09, 0, 0.13, -0.095);
    attach(this.head, hair, 0.2, 0.14, 0.12, 0.01, 0.295, 0.065, -0.45, 0, -0.08); attach(this.head, hair, 0.13, 0.1, 0.1, -0.04, 0.33, 0.02, -0.3, 0, 0.2);
    // The phone with the pictures of the dog, only in the hand while he shows them.
    attach(this.phone, black, 0.085, 0.15, 0.016, 0, 0, 0, 0, 0, 0, cube); attach(this.phone, mat(0x9fc4cf, 'none', 0x7fb0c0), 0.07, 0.125, 0.006, 0, 0, 0.01, 0, 0, 0, cube); attach(this.phone, mat(0x9a6a3a), 0.04, 0.05, 0.006, 0, -0.01, 0.014, 0, 0, 0, cube);
    this.phone.position.set(0, -0.36, 0.05); this.phone.rotation.set(2.35, 0, 0); this.phone.visible = false; this.foreR.add(this.phone);
  }

  /** Joy: a sage apron over a pale blue shirt, yellow rubber gloves to the elbow, a bun on top of her head, and a mop. */
  private buildCleaner() {
    const skin = 0xbd8a62, sage = mat(0x93ab78, 'grunge'), seam = mat(0x6f8659, 'grunge'), blue = mat(0x7f9fbd, 'grunge'), hair = mat(0x7b4527), rubber = mat(0xf0c222), up = this.upper;
    this.frame(skin, 0x7f9fbd, 0xf0c222, 0x565064, 0xd6d0c4, 0.37, 0.92, 0xf0c222, 0xf0c222);
    this.root.scale.setScalar(0.93);
    this.torso = attach(up, blue, 0.33, 0.58, 0.22, 0, 0.31, 0);
    attach(up, mat(0x565064, 'grunge'), 0.32, 0.24, 0.23, 0, -0.01, 0);
    attach(up, sage, 0.25, 0.32, 0.05, 0, 0.33, 0.105);
    attach(up, sage, 0.35, 0.26, 0.26, 0, 0.06, 0.006);
    attach(up, sage, 0.36, 0.42, 0.06, 0, -0.18, 0.115, -0.07); for (const s of [-1, 1]) attach(up, sage, 0.06, 0.38, 0.2, s * 0.165, -0.15, 0.03, 0, 0, s * 0.07);
    attach(up, seam, 0.355, 0.035, 0.27, 0, 0.14, 0.006, 0, 0, 0, cube); attach(up, seam, 0.22, 0.14, 0.02, 0, -0.1, 0.15, -0.07, 0, 0, cube);
    attach(up, seam, 0.16, 0.07, 0.04, 0, 0.14, -0.14, 0, 0, 0.1); for (const s of [-1, 1]) attach(up, seam, 0.035, 0.2, 0.02, s * 0.04, 0.03, -0.14, 0, 0, s * 0.2, cube);
    attach(up, mat(0x3f8fc4), 0.05, 0.11, 0.04, 0.07, -0.03, 0.17); attach(up, mat(0xe6dfcf), 0.03, 0.05, 0.06, 0.07, 0.04, 0.175, 0, 0, 0, cube);  // spray bottle in the pocket
    for (const s of [-1, 1]) {
      attach(up, sage, 0.035, 0.2, 0.02, s * 0.09, 0.52, 0.095, -0.35, 0, s * 0.12, cube); attach(up, sage, 0.035, 0.42, 0.02, s * 0.06, 0.38, -0.115, 0.03, 0, s * -0.3, cube);
      attach(s > 0 ? this.foreL : this.foreR, rubber, 0.135, 0.05, 0.145, 0, 0, 0);                             // flared top of the glove
      attach(this.head, hair, 0.035, 0.17, 0.1, s * 0.112, 0.12, 0.02);
      attach(this.head, hair, 0.05, 0.011, 0.02, s * 0.053, 0.162, 0.122, 0, 0, s * -0.12, cube);
    }
    attach(this.head, hair, 0.245, 0.15, 0.265, 0, 0.215, -0.015, -0.1); attach(this.head, hair, 0.235, 0.18, 0.1, 0, 0.13, -0.095);
    attach(this.head, hair, 0.15, 0.14, 0.15, 0, 0.35, -0.03); attach(this.head, rubber, 0.1, 0.03, 0.1, 0, 0.285, -0.03, 0, 0, 0, cube);
    attach(this.head, sage, 0.25, 0.035, 0.06, 0, 0.275, 0.045, 0.5, 0, 0, cube);                               // hair band
    const pole = mat(0xd2b27a), yarn = mat(0xd8d3c4), grey = mat(0xaaa698);
    attach(this.thing, pole, 0.032, 1.16, 0.032, 0, 0.82, 0, 0, 0, 0, cube); attach(this.thing, mat(0x3f8fc4), 0.036, 0.1, 0.036, 0, 1.36, 0, 0, 0, 0, cube);
    attach(this.thing, mat(0x3f8fc4), 0.12, 0.07, 0.07, 0, 0.25, 0, 0, 0, 0, cube);
    for (const [x, z, a] of [[-0.075, 0.02, -0.3], [0, 0.045, 0], [0.075, 0.02, 0.3], [0.03, -0.05, 0.12], [-0.04, -0.045, -0.15]]) attach(this.thing, x > 0.05 || z < 0 ? grey : yarn, 0.08, 0.25, 0.075, x, 0.125, z, Math.PI + z * 3, 0, -a);
    this.root.add(this.thing);
  }

  /** Signs everybody can show: a stained cloth round the left forearm, and the eyes of the dead under the lids. */
  private buildSigns() {
    const cloth = mat(0xcfc3a4), stain = mat(0x6e2a1c);
    attach(this.wrap, cloth, 0.142, 0.2, 0.15, 0, -0.13, 0); attach(this.wrap, cloth, 0.15, 0.045, 0.158, 0, -0.08, 0, 0, 0, 0.14, cube);
    attach(this.wrap, stain, 0.02, 0.09, 0.08, 0.066, -0.14, 0.01, 0, 0, 0, cube); attach(this.wrap, stain, 0.07, 0.08, 0.02, 0.02, -0.15, 0.068, 0, 0, 0.3, cube);
    attach(this.wrap, cloth, 0.03, 0.1, 0.02, -0.05, -0.2, 0.075, 0.2, 0, -0.4, cube);
    this.foreL.add(this.wrap); this.wrap.visible = this.id === 'mechanic';
    this.deadEyes.position.copy(this.eyes.position); this.deadEyes.visible = false;
    for (const s of [-1, 1]) attach(this.deadEyes, mat(0x6b5f2c, 'none', DEAD_EYE), 0.062, 0.036, 0.04, s * 0.052, 0, 0);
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
  /** Back to what this one was doing before. */
  resume(was: PersonState) { this.hurry = 0; if (this.state === was) return; if (was === 'guard') this.guard(...this.zone as [number, number, number, number]); else if (was === 'follow') this.follow(); else this.stay(); }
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
  /** A new line of talk: move a hand with it, or play what belongs to that line. The mouth follows the words. */
  speak(line = '', cue?: Cue) {
    this.talkT = 0; this.frightT = 9; this.cue = cue;
    this.said = phrases(line).map((p) => { const n = p.text.replace(/[^a-z]/gi, '').length; return { ...p, opens: n < 5 ? 1 : n < 14 ? 2 : 3 }; });
    if (!line) this.said.push({ text: '', from: 0, secs: 0.8, opens: 2 }, { text: '', from: 0.95, secs: 0.9, opens: 3 });
  }
  /** Something called out while the world goes on, `after` seconds from now: the mouth and a hand go with it. */
  call(line: string, after = 0, cue?: Cue) {
    if (this.turning || this.state === 'talk') return;
    const fright = this.frightT; this.speak(line, cue); this.frightT = fright;
    const last = this.said.at(-1); this.talkT = -after; this.voiceT = after + Math.max(1.6, last ? last.from + last.secs + 0.2 : 0);
  }
  /** How long the voice still goes on. */
  private voiceT = 0;
  /** For the tests: the beat being played, how high the right hand is over the hips, and the mouth. */
  get acting() { const p = this.pose, up = -0.29 * Math.cos(p[ARM_R]) - 0.31 * Math.cos(p[ARM_R] + p[ELBOW_R]); const left = -0.29 * Math.cos(p[ARM_L]) - 0.31 * Math.cos(p[ARM_L] + p[ELBOW_L]); return { cue: this.cue ?? null, hand: 0.5 + up, left: 0.5 + left, open: this.open.visible, turn: p[TURN], lean: p[LEAN], mouth: this.mouth.scale.y }; }
  /** The phrases of the line being said, in seconds since it began. */
  private said: (Phrase & { opens: number })[] = [];
  private cue?: Cue; private loose = 0;
  /** How far the mouth is open, 0 to 1: a few uneven openings to a phrase, shut in between and after. */
  private get jaw() {
    for (const s of this.said) {
      const u = (this.talkT - s.from) / s.secs; if (u < 0 || u >= 1) continue;
      const v = u * s.opens, i = Math.floor(v);
      return Math.sin((v - i) * Math.PI) * (0.55 + 0.45 * Math.abs(Math.sin(s.from * 7 + i * 2.4)));
    }
    return 0;
  }

  /** Is the player close, in front of the camera and not behind a wall? Returns the distance or Infinity. */
  inReach(g: Game): number {
    const p = g.player, dx = this.x - p.x, dz = this.z - p.z, d = Math.hypot(dx, dz);
    if (d > TALK_REACH || (d > 0.5 && (-Math.sin(p.yaw) * dx - Math.cos(p.yaw) * dz) / d < 0.75)) return Infinity;
    return g.sightBlocked(p.x, p.z, this.x, this.z) ? Infinity : d;
  }

  /** Stop a step that would walk into this person. It never pushes back, and gives way when leaned on. */
  bar(fromX: number, fromZ: number, to: Pt) {
    const was = Math.hypot(fromX - this.x, fromZ - this.z), dx = to.x - this.x, dz = to.z - this.z, d = Math.hypot(dx, dz), room = PERSON_R * 2;
    if (this.seat) return;   // the seat itself is in the way
    if (d >= room) { if (d > room + 0.1) this.ghost = false; return; }
    if (this.ghost || d >= was) return;
    const keep = Math.min(room, was);
    if (d > 1e-4) { to.x = this.x + dx / d * keep; to.z = this.z + dz / d * keep; } else { to.x = fromX; to.z = fromZ; }
    this.pressed += 2 / 60;
    if (this.pressed > 0.7) this.ghost = true;
  }

  // ---- in a cutscene ---------------------------------------------------------------
  mood: Mood = ''; private lie = 0;
  /** Metres over the floor of the map: somebody on the hotel's balcony. */
  up = 0;
  // ---- in a seat of the bus ----------------------------------------------------------
  /** Sitting down, or sitting at the wheel. The ride sets this, and then nobody walks or turns on the spot. */
  seat: '' | 'seat' | 'wheel' = '';
  /** Head down between the knees, hands over it. */
  low = false;
  /** Something overhead that is being listened to. */
  heed: Pt | null = null;
  /** Holding the arm of whoever sits on this one's right. */
  tends = false;
  private sit(q: Float32Array, seen: boolean) {
    const t = this.clock, wheel = this.seat === 'wheel', down = this.low || this.fright > 0.25;
    // The hips are at the height of the cushion, and the bus rocks everybody the same way.
    q[DROP] = 0.55 / this.root.scale.y - LEGS.hip; q[SWAY] = 0; q[TWIST] = 0; q[ROLL] = 0.018 * Math.sin(t * 1.3 + this.x) - (this.bitten ? 0.05 : 0); q[LEAN] = this.bitten ? 0.1 : 0.03 + 0.008 * Math.sin(t * 1.7);
    if (this.staff) this.arm(true, -0.62, 0.1, -0.1, -0.75);
    if (this.id === 'groundskeeper' && !this.bitten) this.arm(false, -0.55, 0.05, -0.5, -0.9);
    if (this.id === 'cleaner') this.arm(false, -0.72, 0.02, -0.55, -0.95);
    if (wheel) { const turn = 0.09 * Math.sin(t * 0.9) + 0.05 * Math.sin(t * 2.3); this.arm(true, -0.95 + turn, 0.12, -0.2, -0.75); this.arm(false, -0.95 - turn, 0.12, -0.2, -0.75); q[LEAN] = 0.1; if (!seen) { q[NOD] = -0.05; q[TURN] = t % 9 < 0.9 ? -0.5 : 0; } }
    else if (!seen && !this.heed) q[NOD] = Math.max(q[NOD], 0.12);
    if (this.tends) { this.arm(true, -0.75, 0.75, 0.15, -0.55 + 0.12 * Math.sin(t * 4)); this.arm(false, -0.8, 0.05, -1.05, -0.9); q[TURN] = -0.95; q[NOD] = 0.38; q[ROLL] = -0.12; q[LEAN] = 0.16; }
    if (this.heed) {
      let off = Math.atan2(this.heed.x - this.x, this.heed.z - this.z) - this.yaw; off -= Math.round(off / (Math.PI * 2)) * Math.PI * 2;
      q[TURN] = Math.max(-1, Math.min(1, off)) * (wheel ? 0.4 : 1); q[NOD] = wheel ? -0.12 : -0.52;
    }
    if (!down) return;
    if (wheel) { q[LEAN] = 0.36; q[NOD] = 0.12; q[TURN] = 0; return; }
    const shake = 0.03 * Math.sin(t * 27 + this.x * 5);
    q[LEAN] = 0.82 + shake * 0.4; q[NOD] = 0.42; q[TURN] = 0; q[ROLL] = shake;
    if (this.staff) { this.arm(true, -1.5, 0.12, -0.2, -0.7); this.arm(false, -2.5 + shake, 0.2, -0.35, -1.75); }
    else { this.arm(false, -2.45 + shake, 0.22, -0.3, -1.85); this.arm(true, -2.45 - shake, 0.22, -0.3, -1.85); }
  }
  /** A stranger: the same bones, other colours, nothing in the hands. */
  disguise(hue: number) {
    this.things = [];
    const own = this.tones;
    this.parts.forEach((part, i) => {
      const c = part.material.color; if (c.getHex() === this.skin || part.material.emissive.r) return;
      part.material = part.material.clone(); part.material.color.offsetHSL(hue, -0.12, 0); own[i].copy(part.material.color).multiplyScalar(SHADE);
    });
  }
  /** Moved by a scene instead of by their own mind. */
  stage(dt: number, g: Game, x: number, z: number, yaw: number, mood: Mood) {
    const speed = dt > 0 ? Math.hypot(x - this.x, z - this.z) / dt : 0;
    this.x = x; this.z = z; this.yaw = yaw; this.mood = mood;
    if (this.turning) { this.change(dt, g); return; }
    if (speed > 0.01) this.phase += dt * (2.5 + speed * 2.2);
    this.kick = Math.max(0, this.kick - dt * 4);
    this.lie = Math.max(0, Math.min(1, this.lie + dt * (mood === 'down' || mood === 'fell' ? 2.6 : -4)));
    this.animate(dt, g, false, mood === 'talk');
    this.root.rotation.x = (mood === 'fell' ? 1.5 : -1.5) * smooth(this.lie);
  }
  /** Sitting where they died: chin down, arms where they fell. */
  slump(side = 0.1, back = -0.2) { this.upper.rotation.set(back, 0.06, side); this.head.rotation.set(0.62, 0.2, side * 0.8 + 0.1 * Math.sign(side)); this.armL.rotation.set(-0.12, 0, 0.2); this.armR.rotation.set(-0.3, 0.1, -0.24); this.foreL.rotation.x = -0.3; this.foreR.rotation.x = -0.75; }
  /** Get part of the change over with, without a sound. */
  rehearse(secs: number, g: Game) { const quiet = { audio: { play() {} }, player: g.player } as unknown as Game; for (let t = 0; t < secs; t += 1 / 60) this.change(1 / 60, quiet); }
  private perform(q: Float32Array, k: number, wave: number) {
    const t = this.clock, shake = Math.sin(t * 23) * 0.12;
    switch (this.mood) {
      case 'flee': q[LEAN] += 0.16; q[TURN] = Math.sin(t * 1.9 + this.id.length) > 0.5 ? 0.9 : 0; this.arm(false, -0.5 - 1.1 * wave, 0.22, -0.1, -1.5); this.arm(true, -0.5 + 1.1 * wave, 0.22, -0.1, -1.5); break;
      case 'held': q[LEAN] = -0.22 + shake * 0.6; q[TWIST] = shake * 2; q[NOD] = -0.35 + shake; q[TILT] = 0.3; q[DROP] = -0.08; this.arm(false, -1.5 + shake, 0.2, -0.15, -0.9 + shake * 3); this.arm(true, -1.6 - shake, 0.2, -0.15, -0.8 - shake * 3); break;
      case 'down': q[LEAN] = 0.04; q[NOD] = 0.2; q[TURN] = 0.4; q[ROLL] = 0; this.arm(false, -0.25 + shake * (1 - this.lie), 0.8, 0, -0.5); this.arm(true, -0.1, 0.55, 0, -0.9); break;
      case 'fell': q[LEAN] = 0; q[NOD] = -0.25; q[TURN] = 0.5; q[ROLL] = 0; this.arm(false, -2.5 + shake, 0.35, 0, -0.5); this.arm(true, -2.2 - shake, 0.4, 0, -0.9); break;
      case 'bang': { const f = Math.sin(t * 21) * 0.35; q[LEAN] = 0.12; q[NOD] = -0.05; this.arm(false, -1.7 + f, 0.1, 0, -0.75 + f); this.arm(true, -1.7 - f, 0.1, 0, -0.75 - f); break; }
      case 'run': q[LEAN] += 0.12; q[TURN] = 0; q[NOD] = -0.12; this.arm(false, this.lit ? -0.75 - 0.35 * wave : -0.35 - 0.95 * wave, 0.12, -0.25, -1.35); this.arm(true, -0.35 + 0.95 * wave, 0.14, -0.1, -1.4); break;
      case 'sneak': q[DROP] = -0.3 + 0.015 * Math.sin(this.phase * 2); q[LEAN] = 0.5; q[NOD] = -0.42; q[TURN] = 0; this.arm(true, -0.55 + 0.22 * wave, 0.24, -0.15, -1.1); if (!this.lit) this.arm(false, -0.55 - 0.22 * wave, 0.24, -0.15, -1.1); else this.arm(false, -1.0 - 0.6 * this.tilt, 0.08, -0.25, -0.95); break;
      case 'aim': { const up = this.tilt, back = this.kick; q[LEAN] = 0.05; q[TWIST] = -0.12 + 0.05 * wave; q[TURN] = 0.12; q[TILT] = -0.09; q[NOD] = -up; q[DROP] = -0.03; this.arm(true, -1.5 - up - 0.35 * back, 0, 0.3, -0.06 - 0.25 * back); this.arm(false, -1.34 - up - 0.2 * back, 0, -0.45, -0.32); break; }
      case 'hide': q[DROP] = -0.4; q[LEAN] = 0.72; q[NOD] = -0.3; q[TURN] = 0.35 * Math.sin(t * 0.7); this.arm(false, -1.5, 0.1, -0.7, -1.9); this.arm(true, -1.2, 0.1, -0.75, -2.1); break;
      case 'push': q[LEAN] = 0.24; q[NOD] = -0.14; this.arm(false, -0.98, 0.06, 0, -0.42); this.arm(true, -0.98, 0.06, 0, -0.42); break;
      case 'carry': this.arm(false, -0.42, 0.06, -0.12, -1.2); this.arm(true, -0.42, 0.06, -0.12, -1.2); break;
      case 'throw': q[TWIST] = -0.35; q[LEAN] = -0.05; this.arm(true, -2.5, 0.25, 0, -1.0); this.arm(false, -1.1, 0.1, 0, -0.3); break;
      case 'reach': q[LEAN] = 0.14; this.arm(false, -1.05, 0.05, -0.15, -0.3); break;
      case 'pull': q[DROP] = -0.14 - 0.06 * Math.sin(t * 5); q[LEAN] = 0.3; this.arm(false, -1.9 + 0.35 * Math.sin(t * 5), 0.05, -0.3, -0.5); this.arm(true, -1.6 - 0.35 * Math.sin(t * 5), 0.05, -0.3, -0.5);
    }
  }

  // ---- walking -------------------------------------------------------------------
  private plan(x: number, z: number, g: Game): boolean {
    const cost = (id: number) => { const d = g.level.doors[id]; return d.locked || d.barricaded || (!d.open && g.holds(d)) ? Infinity : d.open ? 0 : 2; };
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

  /** Somebody this one is busy with: they stand face to face, and everything else waits. */
  withWhom: Person | null = null;
  update(dt: number, g: Game) {
    if (this.turning) { this.change(dt, g); return; }
    if (this.withWhom) { const o = this.withWhom; this.frightT += dt; this.aim = Math.max(0, this.aim - dt * 3); this.face(dt * 1.6, Math.atan2(o.x - this.x, o.z - this.z)); this.animate(dt, g, false, false); return; }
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
    if (this.seat) this.pivot = 0;
    else if (standing && this.foe) this.face(dt * 2, Math.atan2(this.foe.x - this.x, this.foe.z - this.z));
    else if (standing) this.face(dt, seen ? Math.atan2(p.x - this.x, p.z - this.z) : this.state !== 'follow' ? this.homeYaw : this.yaw);
    else this.pivot = 0;
    this.animate(dt, g, seen, false);
  }

  private before: PersonState = 'idle';
  /** Only the one being spoken to moves while the world waits. */
  /** A step or two closer to somebody, until `near` away. True once there. */
  approach(dt: number, to: Pt, near: number) {
    const dx = to.x - this.x, dz = to.z - this.z, d = Math.hypot(dx, dz), go = Math.min(dt * 1.25, d - near);
    if (this.seat || go <= 0) return true;
    this.x += dx / d * go; this.z += dz / d * go; this.phase += dt * 5.2; return d - go - near < 0.01;
  }
  talking(dt: number, g: Game) {
    if (this.turning) return;
    if (this.state !== 'talk') { this.before = this.state; this.state = 'talk'; }
    this.face(dt, Math.atan2(g.player.x - this.x, g.player.z - this.z));
    this.animate(dt, g, true, true);
  }

  /** The head turns first; the feet follow once the neck has had enough. */
  private face(dt: number, yaw: number) {
    let off = (yaw - this.yaw) % (Math.PI * 2);
    if (off > Math.PI) off -= Math.PI * 2; else if (off < -Math.PI) off += Math.PI * 2;
    if (Math.abs(off) > 0.55) this.pivot = 1; else if (Math.abs(off) < 0.06) this.pivot = 0;
    if (!this.pivot) return;
    this.yaw += Math.sign(off) * Math.min(Math.abs(off), dt * Math.min(3.2, 0.6 + Math.abs(off) * 3));
    this.phase += dt * 7;
  }

  // ---- pose ----------------------------------------------------------------------
  private arm(right: boolean, pitch: number, out: number, inward: number, elbow: number) {
    const at = right ? ARM_R : ARM_L, q = this.goal;
    q[at] = pitch; q[at + 1] = out; q[at + 2] = inward; q[at + 3] = elbow;
  }

  private animate(dt: number, g: Game, seen: boolean, talking: boolean) {
    this.clock += dt; this.talkT += dt; this.voiceT = Math.max(0, this.voiceT - dt);
    talking ||= this.voiceT > 0;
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
    if (!this.free) this.habit(t, seen, k, wave); else if (this.lit) this.arm(false, -0.5 - 0.6 * this.tilt - 0.05 * wave, 0.04, -0.3, -1.05 - 0.35 * this.tilt);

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
    if (this.bitten) this.sicken(dt, g, k, wave);
    if (talking) { if (this.cue) this.play(q); else this.gesture(q); }
    else if (this.cue) { this.cue = undefined; this.loose = 0.25; }
    this.loose = Math.max(0, this.loose - dt);
    if (this.foe && !talking) this.fight(q, k);
    if (this.mood) this.perform(q, k, wave);
    if (this.seat) this.sit(q, seen);
    else if (this.fright > 0.25) {
      // Down behind both forearms, before there is time to think about it.
      q[DROP] = -0.2; q[LEAN] = 0.42; q[NOD] = 0.35; q[TURN] = 0;
      this.arm(false, -1.5, 0.12, -0.5, -2.2); this.arm(true, -1.5, 0.12, -0.5, -2.2);
    }
    this.ease(this.fright > 0.25 ? 22 : this.cue || this.loose ? 16 : this.foe || this.mood ? 14 : 7, dt);
    this.apply(k, talking);
  }
  private ease(speed: number, dt: number) {
    const rate = this.posed ? 1 - Math.exp(-dt * speed) : 1;
    for (let i = 0; i < JOINTS; i++) this.pose[i] += (this.goal[i] - this.pose[i]) * rate;
    this.posed = true;
  }

  // ---- bitten, and what comes of it -------------------------------------------------
  /** Holding the arm, unsteady, pale; a cough now and then, and a stumble on the move. */
  private sicken(dt: number, g: Game, k: number, wave: number) {
    this.ill = Math.min(1, Math.max(0.25, this.ill) + dt / 70);
    this.wrap.visible = true;
    const s = this.ill, q = this.goal, t = this.clock, reel = Math.sin(t * 1.15) + 0.5 * Math.sin(t * 2.3 + 1);
    this.paint(s * 0.55, 0);
    q[LEAN] += 0.1 * s; q[NOD] += 0.1 * s; q[SWAY] += 0.045 * s * reel * (1 - 0.5 * k); q[ROLL] -= 0.05 * s * reel; q[DROP] -= 0.02 * s;
    if (!this.foe) {
      // The bitten arm is held to the belly, by the other hand if that one is free.
      this.arm(false, -0.28 - 0.06 * wave, 0.02, -0.95, -1.45);
      if (!this.staff) this.arm(true, -0.5, 0.04, -0.98, -1.25 - 0.05 * Math.sin(t * 3));
    }
    if ((this.coughT -= dt) <= 0) { this.coughT = 6.5 - 3 * s + 3 * this.dice(); this.coughing = 0; g.audio.play('person.cough', this.x, this.z, { gain: 0.6 + 0.3 * s, max: 16, spare: 6, rate: this.pitch }); }
    const c = this.coughing += dt;
    if (c < 1) {
      const jerk = Math.max(0, Math.sin(c * Math.PI * 2 / 0.34)) * (1 - c);
      q[LEAN] += 0.16 + 0.2 * jerk; q[NOD] += 0.2 + 0.25 * jerk; q[TURN] *= 0.3;
      if (!this.staff && !this.foe) this.arm(true, -1.15, 0.05, -0.75, -2.05);
    }
    // A foot catches, and they only just stay up.
    if (k > 0.6 && (this.tripT -= dt) < 0) {
      const u = -this.tripT / 0.7, dip = Math.sin(Math.min(1, u) * Math.PI) * (0.4 + 0.6 * s);
      q[LEAN] += 0.38 * dip; q[DROP] -= 0.12 * dip; q[ROLL] += 0.16 * dip; q[OUT_R] += 0.7 * dip;
      if (u >= 1) this.tripT = 3 + 4 * this.dice();
    }
  }
  /** Size of the throat, for the player of sounds. */
  private get pitch() { return { nurse: 1.12, student: 1.04, groundskeeper: 0.86, driver: 1.06, mechanic: 0.9, conductor: 1.1, cleaner: 1.18, corporal: 1.02, base: 1 }[this.id]; }

  /** Colours between well (0, 0), pale and ill (1, 0) and dead (any, 1). */
  private paint(pale: number, dead: number) {
    const at = pale + dead * 2;
    if (Math.abs(at - this.painted) < 0.01) return;
    this.painted = at;
    this.parts.forEach((part, i) => {
      const own = part.material.color, skin = own.getHex() === this.skin, to = this.tones[i].copy(own).multiplyScalar(SHADE);
      if (part.material.emissive.r) return;
      if (!skin) { to.lerp(GRIME, 0.32 * dead); return; }
      const light = 0.62 + 1.1 * Math.sqrt(0.3 * own.r + 0.59 * own.g + 0.11 * own.b);       // whoever was darker stays a little darker
      to.lerp(tone.copy(PALE).multiplyScalar(SHADE * light * 0.85), pale * 0.75);
      to.lerp(tone.copy(DEAD_SKIN).multiplyScalar(light), dead);
    });
  }

  /** Begin to turn. About five seconds, and there is no way back. */
  turn() {
    if (this.turning) return;
    this.turning = 1e-3; this.turnT = 0; this.fits = 0; this.state = 'idle'; this.path = null; this.foe = null; this.fright = 0; this.hurry = 0; this.pivot = 0; this.bitten = true;
    this.arms.visible = false; this.wrap.visible = true;
    if (!this.staff) this.thing.visible = true;
  }

  private change(dt: number, g: Game) {
    const q = this.goal, was = this.turnT, t = this.turnT = was + dt, at = (s: number) => was < s && t >= s;
    this.clock += dt; this.frightT = 9;
    this.stride += (0 - this.stride) * Math.min(1, dt * 8);
    const cue = (name: string, gain: number) => g.audio.play(name, this.x, this.z, { gain, max: 26, spare: 2, rate: this.pitch });
    if (!was) cue('person.choke', 0.9);
    if (at(0.55)) this.letGo();
    if (at(CHANGE.stagger + 0.05)) cue('person.choke', 0.8);
    if (at(CHANGE.stagger + 0.3)) g.audio.play('fall', this.x, this.z, { gain: 0.5, max: 20, spare: 4 });
    while (this.fits < FITS.length && t >= FITS[this.fits][0]) { cue('crack', 0.75); if (this.fits === BIG_FIT) cue('person.turn', 1); this.fits++; }
    if (at(CHANGE.still + 0.15)) g.audio.play('walker.idle', this.x, this.z, { gain: 0.8, max: 24, spare: 2, rate: this.pitch });

    const step = (a: number, b: number) => smooth(unit((t - a) / (b - a))), up = unit((t - CHANGE.still) / (CHANGE.rise - CHANGE.still));
    // One knee, then the other. Getting up, the right foot is planted first.
    this.kneel.l = step(CHANGE.stagger + 0.18, CHANGE.down) * (1 - smooth(unit((up - 0.52) / 0.38)));
    this.kneel.r = step(CHANGE.stagger, CHANGE.stagger + 0.4) * (1 - smooth(unit((up - 0.2) / 0.36)));
    const low = step(CHANGE.stagger, CHANGE.down - 0.05), high = smooth(unit((up - 0.34) / 0.6));
    q[DROP] = -0.03 - 0.395 * low * (1 - high);
    let speed = 9;
    if (t < CHANGE.stagger) {
      const reel = Math.sin(t * 6.4), k = unit(t / 0.3);
      q[LEAN] = 0.42 * k + 0.1 * Math.sin(t * 9); q[SWAY] = 0.12 * reel * k; q[ROLL] = -0.16 * reel * k; q[TWIST] = 0.3 * Math.sin(t * 4.1); q[NOD] = 0.35; q[TURN] = -0.3 * reel; q[TILT] = 0.15 * reel; q[DROP] -= 0.07 * k;
      this.arm(false, -0.5, 0.05, -0.9, -1.5); this.arm(true, -0.55, 0.35 * Math.max(0, reel), -0.85, -1.45);
    } else if (t < CHANGE.down) {
      speed = 13;
      q[LEAN] = 0.85; q[SWAY] = -0.05; q[ROLL] = 0.1; q[TWIST] = 0; q[NOD] = 0.3; q[TURN] = 0; q[TILT] = -0.1;
      this.arm(false, -1.1, 0.12, 0, -0.35); this.arm(true, -1.25, 0.15, 0, -0.3);
    } else if (t < CHANGE.fits) {
      // On the hands and knees. Every fit throws the head and the spine somewhere else, and none comes when expected.
      speed = 24;
      const n = Math.max(0, this.fits - 1), [when, turn, tilt, nod] = FITS[n], e = Math.min(1, Math.exp((when - t) * 6)), side = n % 2 ? 1 : -1, shake = Math.sin(t * 47) * 0.05 + Math.sin(t * 31 + 1) * 0.04;
      if (n === BIG_FIT) {
        // Bent over backwards with the arms flung wide.
        q[LEAN] = -0.3 + shake; q[TWIST] = 0.15; q[ROLL] = shake; q[NOD] = nod + shake * 2; q[TURN] = turn; q[TILT] = tilt; q[DROP] = -0.4;
        this.arm(false, 0.35 + shake, 1.05, 0, -0.9 - shake * 3); this.arm(true, 0.2 - shake, 1.2, 0, -0.55 + shake * 3);
      } else {
        const lean = 0.95 - 0.5 * e + shake;
        q[LEAN] = lean; q[TWIST] = side * 0.55 * e; q[ROLL] = -side * 0.28 * e + shake; q[SWAY] = side * 0.06 * e;
        q[TURN] = turn; q[TILT] = tilt + shake; q[NOD] = nod;
        this.arm(false, -lean - 0.1 + (side > 0 ? -0.7 * e : 0), 0.15 + (side > 0 ? 0.8 * e : 0), 0, -0.12 - (side > 0 ? 1.5 * e : 0.1));
        this.arm(true, -lean - 0.1 + (side < 0 ? -0.7 * e : 0), 0.15 + (side < 0 ? 0.8 * e : 0), 0, -0.12 - (side < 0 ? 1.5 * e : 0.1));
      }
    } else if (t < CHANGE.still) {
      // Nothing at all.
      speed = 8;
      q[LEAN] = 0.95; q[TWIST] = 0; q[ROLL] = 0.06; q[SWAY] = 0; q[NOD] = 0.55; q[TURN] = 0; q[TILT] = 0.12;
      this.arm(false, -0.8, 0.12, 0, -0.1); this.arm(true, -0.75, 0.12, 0, -0.1);
    } else {
      // The head comes up first. Then the rest of it remembers how to stand.
      const lean = 0.95 - 0.83 * high;
      q[LEAN] = lean; q[TWIST] = 0.22 * Math.sin(up * Math.PI); q[ROLL] = 0.06 + 0.12 * Math.sin(up * Math.PI); q[NOD] = -0.62 * lean + 0.12; q[TURN] = 0; q[TILT] = -0.24; q[SWAY] = 0.03 * Math.sin(up * Math.PI * 2);
      this.arm(false, 0.1 - lean, 0.18, 0, -0.15); this.arm(true, -0.45 - 0.75 * high, 0.1, 0, -0.35);
    }
    this.ease(speed, dt);
    this.paint(Math.max(0.55 * this.ill, 0.5 * unit(t / 0.8)) * (1 - step(1.6, 3)), step(1.5, 3.5));
    this.turning = Math.max(1e-3, Math.min(1, t / CHANGE.rise));
    this.apply(this.stride, false);
    // Wide open in the fits, shut while it is still, and then those other eyes.
    const shut = t > CHANGE.fits - 0.1, open = smooth(unit((up - 0.06) / 0.16));
    this.eyes.visible = !open; this.deadEyes.visible = open > 0;
    this.eyes.scale.y = shut ? 0.12 : t > CHANGE.stagger ? 1.35 : t % 0.5 < 0.1 ? 0.15 : 1;
    if (open) this.deadEyes.scale.y = Math.max(0.1, open);
    this.mouth.scale.y = t < CHANGE.stagger ? 1.8 : t < CHANGE.fits ? (this.fits - 1 === BIG_FIT ? 4.5 : 2 + Math.sin(t * 29)) : 1.6 + up;
    this.fallen(dt);
  }

  /** Whatever was in the hands drops to the floor beside them. */
  private letGo() {
    if (!this.things.length || this.dropT >= 0) return;
    this.root.updateMatrixWorld(true); this.root.attach(this.thing);
    this.dropT = 0; this.dropY = this.thing.position.y; this.dropQ.copy(this.thing.quaternion);
  }
  private fallen(dt: number) {
    if (this.dropT < 0 || this.dropT > 1) return;
    const u = this.dropT += dt, at = this.thing;
    if (this.staff) {
      // It tips over its foot, away from the body.
      const a = Math.min(1, u * u * 2.6); at.quaternion.slerpQuaternions(this.dropQ, FLAT_POLE, a); at.position.y = this.dropY + (0.05 - this.dropY) * a;
    } else { at.position.y = Math.max(0.05, this.dropY - 4.9 * u * u); at.quaternion.slerpQuaternions(this.dropQ, FLAT, unit(u / 0.42)); }
  }

  /** Hand the body over to the zombie it has become, with everything where it is. Also used to dress a zombie out of a save. */
  handOver() {
    this.turning = 1; this.arms.visible = this.eyes.visible = false; this.wrap.visible = this.deadEyes.visible = true; this.deadEyes.scale.y = 1;
    this.paint(0, 1);
    if (this.dropT < 0) { this.thing.removeFromParent(); this.things = []; }
    const shown = this.parts.map((p) => p.parent!.visible);
    const body = { upper: this.upper, head: this.head, skull: this.skull, torso: this.torso, armL: this.armL, armR: this.armR, foreL: this.foreL, foreR: this.foreR,
      legL: this.legL, legR: this.legR, kneeL: this.kneeL, kneeR: this.kneeR, footL: this.footL, footR: this.footR, hip: this.hipW, size: this.root.scale.x,
      parts: this.parts.filter((_, i) => shown[i]), tones: this.tones.filter((_, i) => shown[i]) };
    this.parts = []; this.tones = [];
    return body;
  }
  /** Put the drawn body where the person is, as seen by `eye`. False if that is out of sight. */
  settle(eye: Pt): boolean {
    const by = bring(eye, this);
    if (floorAt(this.x, this.z) !== floorAt(eye.x, eye.z) && !by.y) return false;   // another storey
    this.root.position.set(this.x + by.x, heightAt(this.x, this.z) + by.y + this.up + 0.15 * this.lie, this.z + by.z);
    this.root.updateMatrixWorld();
    return true;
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
    } else if (this.id === 'driver') {
      // Thumbs in the belt like somebody waiting for a late passenger. Every so often a look at the watch.
      const watch = still && !seen && t % 12 > 9.6;
      if (still) { this.arm(true, 0.12, 0.42, -0.55, -1.15); this.arm(false, 0.12, 0.42, -0.55, -1.15); }
      else { q[ROLL] = 0.07 * wave; this.arm(false, 0.04 - 0.32 * wave, 0.24, 0, -0.55); this.arm(true, 0.04 + 0.32 * wave, 0.24, 0, -0.55); }
      if (watch) { this.arm(false, -0.75, 0.12, -0.9, -1.5); q[NOD] = 0.42; q[TURN] = 0.18; }
      q[LEAN] -= 0.04;
    } else if (this.id === 'mechanic') {
      // The left arm stays pressed to his side. The other hand goes to it when nobody is looking.
      const itch = still && !seen && t % 8 > 4.6;
      this.arm(false, 0.16, 0.06, -0.85, -1.35);
      if (itch) { this.arm(true, -0.45, 0.04, -0.95, -1.3 + 0.12 * Math.sin(t * 15)); q[NOD] = 0.4; q[TURN] = 0.35; }
      else if (still) { this.arm(true, 0.05, 0.12, 0, -0.18); q[NOD] = Math.max(q[NOD], 0.14); q[ROLL] -= 0.04; }
      else { q[LEAN] += 0.07; this.arm(true, 0.05 + 0.5 * wave, 0.14, 0, -0.35); }
    } else if (this.id === 'conductor') {
      // Cannot stand still: up on the toes, counting tickets that nobody will ask for.
      if (still && !seen) {
        const flick = t % 7 < 4.8;
        this.arm(false, -0.62, 0.06, -0.55, -1.35); this.arm(true, -0.66, 0.05, -0.55 - (flick ? 0.18 * Math.max(0, Math.sin(t * 7)) : 0), -1.3 - (flick ? 0.15 * Math.sin(t * 7) : 0));
        q[NOD] = flick ? 0.44 : -0.05; q[SWAY] += 0.018 * Math.sin(t * 3.1); q[DROP] = -0.012 + 0.012 * Math.sin(t * 3.1);
      } else if (still) { this.arm(true, 0.08, 0.16, -0.1, -0.75); this.arm(false, 0.06, 0.06, -0.1, -0.2); q[SWAY] += 0.02 * Math.sin(t * 2.6); }
      else { q[LEAN] -= 0.03; this.arm(false, 0.04 - 0.62 * wave, 0.08, 0, -1.0); this.arm(true, 0.04 + 0.62 * wave, 0.14, 0, -1.0); }
    } else if (this.id === 'cleaner') {
      // Mopping, because the floor is still a floor. She stops and leans on it to listen.
      const push = still && !seen ? Math.sin(t * 2.1) : 0;
      this.arm(true, -0.72 - 0.08 * push, 0.04, -0.12 + 0.12 * push, -0.95); this.arm(false, -0.42 - 0.08 * push, 0.02, -0.95 - 0.1 * push, -1.0);
      if (still && !seen) { q[LEAN] += 0.1; q[NOD] = 0.32; q[TWIST] = -0.16 * push; q[TURN] = 0; }
      else if (!still) { this.arm(true, -0.42, 0.14, -0.05, -0.95); this.arm(false, 0.04 - 0.35 * wave, 0.1, 0, -0.6); q[ROLL] = 0.035 * wave; }
    } else {
      // Both weight and patience on the spade. Now and then the back of a hand across the brow.
      const wipe = still && !seen && t % 13 > 11.2;
      if (still) this.arm(true, -0.5, 0.06, -0.05, -0.82); else this.arm(true, -0.42, 0.2, 0.05, -0.9);
      if (wipe) { this.arm(false, -1.9, 0.35, -0.6, -1.75); q[NOD] = 0.12; }
      else if (still) this.arm(false, 0.05, 0.3, -0.75, -1.05);          // thumb in the belt
      q[ROLL] += still ? -0.05 : 0; q[SWAY] -= still ? 0.02 : 0;
    }
  }

  /** The beats that belong to a line. Seconds are from the start of it, long enough to be seen after the words are read. */
  private play(q: Float32Array) {
    const u = this.talkT, over = (a: number, b: number) => smooth(unit((u - a) / (b - a)));
    if (this.cue === 'halt') {
      // A palm on its way up to stop somebody. Then the uniform, and it goes no further. The shoulder lets go before the hand.
      const up = over(0, 0.36), sink = over(1.05, 1.35), down = over(1.2, 1.75), look = over(0.22, 0.4) * (1 - over(0.95, 1.25));
      this.blend(q, up * (1 - down), -0.66 + 0.2 * sink, -0.06, -0.3, -1.72 + 0.2 * sink);
      q[LEAN] += -0.05 * up * (1 - sink) + 0.03 * sink * (1 - down); q[ROLL] += 0.05 * up * (1 - sink); q[NOD] += 0.3 * look;
    } else if (this.cue === 'window') {
      // A breath, and a look over the shoulder at the glass.
      const w = over(0.2, 0.5) * (1 - over(1.25, 1.6)), breath = over(0, 0.2) * (1 - over(0.3, 0.7));
      const off = REFUGE_WINDOWS.map((o) => this.off(o)).reduce((a, b) => Math.abs(b) < Math.abs(a) ? b : a);
      q[LEAN] -= 0.04 * breath; q[TURN] += Math.max(-0.85, Math.min(0.85, off)) * w; q[TWIST] += Math.max(-0.12, Math.min(0.12, off)) * w; q[NOD] -= 0.08 * w;
    } else if (this.cue !== 'offer') {
      const b: Beat = BEATS[this.cue!], w = over(0, b.by ?? 0.35) * (1 - over(b.until, b.until + 0.5)), rub = (b.busy ?? 0) * Math.sin(u * 7) * w;
      if (b.r) this.blend(q, w, ...b.r); if (b.l) this.blend(q, w, ...b.l, 1);
      q[LEAN] += (b.lean ?? 0) * w; q[NOD] += (b.nod ?? 0) * w; q[TILT] += (b.tilt ?? 0) * w; q[TWIST] += (b.twist ?? 0) * w; q[TURN] += (b.turn ?? 0) * w; q[DROP] += (b.drop ?? 0) * w;
      if (this.cue === 'steer') { q[TWIST] += rub; q[ROLL] += rub * 0.5; q[ARM_L] -= rub; q[ARM_R] += rub; } else if (b.r) q[ELBOW_R] += rub;
      if (b.at) { const off = Math.max(-1.1, Math.min(1.1, this.off(b.at))) * w; q[TWIST] += off * 0.8; q[TURN] += (off * 0.2 - q[TURN]) * w * (u < 1.3 ? 1 : 1 - over(1.3, 1.7)); }
    } else {
      // Leaning in with a hand out, palm up, eyes on the arm that bleeds.
      const up = over(0, 0.24) * (1 - over(1.5, 1.9)), look = over(0.05, 0.25) * (1 - over(1.1, 1.4));
      this.blend(q, up, -0.78, -0.14, -0.42, -1.62); q[LEAN] += 0.105 * up; q[NOD] += 0.3 * look - 0.1 * up; q[TURN] += 0.12 * look; q[TILT] += 0.08 * up;
    }
  }
  /** Bring an arm part of the way from what it was doing: the right one, or the left. */
  private blend(q: Float32Array, w: number, pitch: number, out: number, inward: number, elbow: number, side = 0) {
    const a = side ? ARM_L : ARM_R;
    q[a] += (pitch - q[a]) * w; q[a + 1] += (out - q[a + 1]) * w; q[a + 2] += (inward - q[a + 2]) * w; q[a + 3] += (elbow - q[a + 3]) * w;
  }

  /** A hand comes up with each new line and settles again. */
  private gesture(q: Float32Array) {
    const u = this.talkT, up = smooth(unit(u / 0.35)) * (1 - smooth(unit((u - 1.5) / 0.7))), beat = Math.sin(u * 6.5) * up;
    q[NOD] += 0.05 * Math.sin(u * 5) * up; q[TILT] += 0.07 * up; q[LEAN] += 0.03 * up;
    if (this.staff) { q[ARM_L] -= 0.75 * up; q[OUT_L] += 0.05 * up; q[IN_L] += 0.7 * up; q[ELBOW_L] -= 0.1 * up - 0.12 * beat; }
    else if (this.id === 'nurse') { q[ARM_R] -= 0.5 * up; q[OUT_R] += 0.12 * up; q[IN_R] += 0.3 * up; q[ELBOW_R] -= 0.95 * up + 0.14 * beat; }
    else { q[ARM_R] -= 0.35 * up; q[OUT_R] += 0.3 * up; q[IN_R] += 0.6 * up; q[ELBOW_R] -= 0.5 * up + 0.25 * beat; }
  }

  private apply(k: number, talking: boolean) {
    const p = this.pose, u = this.phase / (Math.PI * 2), L = LEGS;
    this.root.rotation.y = this.yaw;
    stepFoot(FOOT_R, L, (u + 0.75) % 1, this.span); stepFoot(FOOT_L, L, (u + 0.25) % 1, this.span);
    for (const f of [FOOT_L, FOOT_R]) {
      // Standing, the feet are a little apart; turning on the spot lifts them in turn.
      const rest = f === FOOT_L ? 0.035 : -0.035, pick = this.pivot * (1 - k) * Math.max(0, Math.sin(this.phase) * (f === FOOT_L ? 1 : -1)) * 0.06;
      f.y = L.ankle + (f.y - L.ankle) * k + pick; f.z = rest + (f.z - rest) * k; f.pitch *= k;
      if (this.seat) { f.z = 0.31 - rest * 0.6; if (this.seat === 'wheel' && f === FOOT_R) { f.z = 0.4; f.pitch = -0.35; f.y += 0.05; } }
    }
    if (this.turning) this.kneelFeet();
    const long = (L.thigh + L.shin) * 0.997, bob = -Math.cos(this.phase * 2 - 1.2) * L.bob * k;
    let hip = L.hip + p[DROP] + bob - 0.02 * k;
    for (const f of [FOOT_L, FOOT_R]) hip = Math.min(hip, f.y + Math.sqrt(Math.max(0.02, long * long - f.z * f.z)));
    this.bend(this.legL, this.kneeL, this.footL, FOOT_L, hip, p[SWAY]); this.bend(this.legR, this.kneeR, this.footR, FOOT_R, hip, p[SWAY]);
    this.upper.position.set(p[SWAY], hip, p[DROP] * 0.35);
    const busy = Math.max(this.wantR.w, this.wantL.w), bow = busy > 0 ? this.stretch(hip) : 0;
    this.upper.rotation.set(p[LEAN] + bow, p[TWIST] + 0.2 * (this.wantR.w - this.wantL.w), p[ROLL]);
    this.head.rotation.set(p[NOD] + 0.2 * busy - 0.45 * bow, p[TURN] * (1 - 0.7 * busy) - 0.14 * (this.wantR.w - this.wantL.w), p[TILT] - p[ROLL]);
    this.armL.rotation.set(p[ARM_L], p[IN_L], p[OUT_L]); this.armR.rotation.set(p[ARM_R], -p[IN_R], -p[OUT_R]);
    this.foreL.rotation.x = p[ELBOW_L]; this.foreR.rotation.x = p[ELBOW_R];
    if (busy > 0) { this.grasp(true); this.grasp(false); }
    const t = this.clock;
    this.eyes.scale.y = t % 3.7 < 0.13 ? 0.15 : this.fright > 0.25 ? 1.35 : 1;
    const jaw = talking ? this.jaw : 0; this.mouth.scale.y = 1 + 1.9 * jaw; this.mouth.position.y = 0.018 - 0.01 * jaw;
    this.dangle.rotation.x = -p[LEAN] - 0.08 * Math.abs(Math.sin(this.phase)) * k;
    if (this.turning && (this.dropT >= 0 || !this.staff)) return;
    // The clipboard and the radio go away while the hands are needed.
    const armed = this.aim > 0.45 && !this.staff;
    this.arms.visible = armed; this.phone.visible = this.cue === 'photo';
    this.open.visible = !armed && (this.cue === 'halt' || this.cue === 'offer'); this.pen.visible = !this.open.visible && !this.free && busy < 0.05; this.torch.visible = this.lit && !armed;
    // Offered, the hand tips over at the wrist so that the palm lies open to whoever is looking.
    const tip = this.cue === 'offer' ? 0.95 : 0; this.open.rotation.x = tip; this.open.position.set(0, 0.27 * (Math.cos(tip) - 1), 0.27 * Math.sin(tip));
    if (!this.staff) this.thing.visible = !armed && !this.free && busy < 0.05 && !(this.seat && (this.low || this.fright > 0.25)) && this.seat !== 'wheel';
    if (this.id === 'cleaner') {
      // The head of the mop slides about in front of her; on the move it is carried at her side.
      const c = this.carry, push = p[TWIST] / -0.16 * (1 - c);
      this.thing.position.set(-0.12 - 0.22 * c + 0.13 * push, 0.16 * c + bob * c, 0.5 - 0.16 * c); if (this.seat) this.thing.position.set(-0.2, 0, 0.46); this.thing.rotation.set(-0.16 + 0.04 * c, 0, 0.09 * push);
    }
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

  /** Feet for the change: stumbling on the spot, then knees on the floor with the toes tucked under. */
  private kneelFeet() {
    const t = this.turnT, back = this.pose[DROP] * 0.35 - 0.42, reel = t < CHANGE.stagger ? Math.sin(t * 6.4) * unit(t / 0.2) : 0;
    for (const f of [FOOT_L, FOOT_R]) {
      const left = f === FOOT_L, k = left ? this.kneel.l : this.kneel.r, s = left ? reel : -reel;
      f.y += Math.max(0, s) * 0.07; f.z -= s * 0.1;
      f.y += (0.2 - f.y) * k + 0.07 * Math.sin(k * Math.PI); f.z += (back - f.z) * k; f.pitch += (1.25 - f.pitch) * k;
    }
  }

  /** Bend a leg so that its ankle lands on the target. */
  private bend(leg: THREE.Group, knee: THREE.Group, foot: THREE.Group, f: Foot, hip: number, sway: number) {
    const L = LEGS, side = leg === this.legL ? 1 : -1, z = this.pose[DROP] * 0.35, drop = hip - f.y, reach = f.z - z, d = Math.min(L.thigh + L.shin - 0.002, Math.hypot(drop, reach));
    const open = Math.acos((L.thigh * L.thigh + d * d - L.shin * L.shin) / (2 * L.thigh * d));
    const fold = Math.PI - Math.acos((L.thigh * L.thigh + L.shin * L.shin - d * d) / (2 * L.thigh * L.shin));
    const swing = -Math.atan2(reach, drop) - open;
    leg.position.set(side * this.hipW + sway, hip, z);
    leg.rotation.set(swing, 0, Math.atan2(side * 0.03 - sway, drop));
    knee.rotation.x = fold; foot.rotation.x = f.pitch - swing - fold;
  }
}
