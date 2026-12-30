import * as THREE from 'three';
import { OUTFITS, outfitAt, type Outfit, type OutfitId } from './outfits';
import { mat, uniqueMat, boxGeo, markEnemy, mulberry32 } from './materials';
import type { Game } from './game';
import type { Pt } from './nav';
import { rayBox } from './physics';
import { across, bring, floorAt, heightAt, warp } from './floors';
import { Person, type PersonId } from './people';
import { KINDS } from './monsters/kind';
import { topple, type Limb } from './monsters/quad';
import { burst, swollen } from './monsters/bilge';
import { CLIMB, climbing, fallBack } from './monsters/drowned';
import { LISTEN } from './monsters/listener';
import type { Gear } from './monsters/armor';

export type ZType = 'walker' | 'runner' | 'brute' | 'boss' | 'screamer' | 'hulk' | 'listener' | 'bilge' | 'drowned' | 'dog' | 'armor';
/** What one of them does in a cutscene. */
export type StageMood = 'walk' | 'idle' | 'bite' | 'feed' | 'roar' | 'thrown';
export type ZState = 'wander' | 'investigate' | 'chase' | 'attack' | 'stagger' | 'dead' | 'telegraph' | 'charge' | 'recover' | 'flee' | 'scream' | 'swing' | 'slam'
  | 'lunge' | 'bite' | 'lie' | 'down' | 'rise' | 'climb' | 'listen' | 'circle' | 'crouch' | 'leap' | 'away' | 'spit' | 'tear' | 'drag' | 'under' | 'heed'
  | 'bash' | 'wild' | 'brace' | 'rush' | 'stuck' | 'spent' | 'reel' | 'hark' | 'shed';
/** What a monster of its own kind is told each frame: the player's place as seen from here, and whether it sees them. */
export interface PlayerSense { d: number; dx: number; dz: number; px: number; pz: number; sees: boolean }
/**
 * Chances of the two frights that hang on dice: a Walker brought down that is not dead, and a Walker that grabs instead of clawing.
 * Both are off under ?test, where a test that wants them sets them (1 is always).
 */
const quietRun = typeof location !== 'undefined' && new URLSearchParams(location.search).has('test');
export const HORROR = { feign: quietRun ? 0 : 0.3, grab: quietRun ? 0 : 0.45, dread: quietRun ? 0 : 1 };
/** Lying still: the shortest and longest wait, the health it gets up with, and how long getting up takes. */
export const FEIGN = { min: 6, max: 14, drowned: 10, health: 0.4, warn: 1.5, rise: 1.5, wake: 1.6, hear: 9 };
/** The lean back with the breath, the rush, and how close it must come. */
export const LUNGE = { tell: 0.6, time: 0.42, speed: 4.6, near: 2.2, touch: 0.3, again: 5 };
/** Seconds they beat on a shut door before it flies open, when they are after somebody. */
export const DOOR_HOLD = 2.2;

export const HEAR_RANGE = 15, SIGHT_RANGE = 12, SIGHT_COS = Math.cos((35 * Math.PI) / 180);
export const BARRICADE_BREAK_T = 8;
export const Z_STATS = {
  walker: { hp: 100, speed: 1.4, dps: 13.5, scale: 1, radius: 0.35, windup: 0.4, period: 0.5, accent: 0x685539 },
  runner: { hp: 60, speed: 4.0, dps: 10, scale: 0.9, radius: 0.3, windup: 0.4, period: 0.5, accent: 0xa32d22 },
  brute: { hp: 205, speed: 1.1, dps: 25, scale: 1.19, radius: 0.36, windup: 0.6, period: 1.2, accent: 0xc25b20 },
  boss: { hp: 600, speed: 2.5, dps: 18, scale: 1.55, radius: 0.6, windup: 0.5, period: 0.7, accent: 0x2f4257 },
  screamer: { hp: 45, speed: 2.2, dps: 7, scale: 1.08, radius: 0.3, windup: 0.5, period: 1, accent: 0xcdc6b2 },
  hulk: { hp: 2100, speed: 2.1, dps: 17, scale: 1.75, radius: 0.62, windup: 0.8, period: 1.7, accent: 0xa5521a },
  listener: { hp: 90, speed: 6, dps: 0, scale: 1, radius: 0.36, windup: 0.7, period: 1.2, accent: 0x9a9384 },
  bilge: { hp: 150, speed: 1.15, dps: 9, scale: 1.05, radius: 0.42, windup: 0.6, period: 1.3, accent: 0x77806a },
  drowned: { hp: 140, speed: 1.3, dps: 14, scale: 1.08, radius: 0.38, windup: 0.85, period: 1.8, accent: 0x8b9a96 },
  dog: { hp: 40, speed: 6.5, dps: 9, scale: 1, radius: 0.3, windup: 0.5, period: 1.5, accent: 0x4b4038 },
  armor: { hp: 2050, speed: 2, dps: 30, scale: 1.35, radius: 0.52, windup: 0.9, period: 1.8, accent: 0x4a5236 },
};
const CHARGE_TELEGRAPH = 1.2, CHARGE_DMG = 35, CHARGE_SPEED = 11;
/** The call: how long it takes, how far it is heard, what it does to those who hear it, and the pause before the next one. */
export const SCREAM = { windup: 1.3, range: 25, haste: 1.25, hasteT: 6, every: 12 };
/** The last one's blows. The slam sends a ring along the floor, which grows at `speed` up to `far` metres. */
export const HULK = {
  swing: { windup: 0.8, reach: 2.6, damage: 32, again: 0.55, second: 0.3 }, slam: { windup: 1.1, damage: 30, far: 6, speed: 7.5, near: 4.6, every: 5.5 },
  charge: { windup: 0.9, damage: 36, speed: 10, time: 0.7, every: 4.5 },
  /** `thick`: the most one shotgun blast takes off him while the arm is closed. */
  thick: 70,
  /** At these shares of his health he goes under. It is quiet for `under` seconds, and then he comes up behind whoever is left. */
  dive: { at: [0.75, 0.25], down: 0.9, under: 3.6, tell: 0.9, up: 0.7, deep: 4.4 },
  /** Below half health the arm tears open. He is quicker, he throws the chain, and after a slam the open arm lies there for `open` seconds. */
  tear: { time: 2, at: 0.95 }, haste: 1.25, open: 2.4, weak: 2, melee: 2.4, cap: 170,
  drag: { windup: 0.8, damage: 12, far: 8.5, speed: 17, width: 0.55, every: 4.5, pull: 0.45, to: 2.1 },
};
/** Mr. Pruitt hears the bell his wife rang for dinner: how long he stands there, how far it carries to him, and what the blow that wakes him is worth. */
export const BELL = { time: 6, range: 30, open: 2 };
/** What somebody becomes. They keep their own size, so nothing jumps. */
export const WORN: Record<PersonId, { type: 'walker' | 'runner'; hp?: number; speed?: number; lean: number; tilt: number; reach: number }> = {
  nurse: { type: 'walker', lean: 0.02, tilt: 0.05, reach: 0.1 }, student: { type: 'walker', speed: 1.6, lean: 0.08, tilt: -0.1, reach: 0 },
  groundskeeper: { type: 'walker', hp: 260, speed: 1.05, lean: 0.14, tilt: 0.08, reach: 0.35 }, driver: { type: 'walker', hp: 130, speed: 1.3, lean: 0, tilt: 0.02, reach: 0.15 },
  mechanic: { type: 'walker', hp: 130, lean: 0.1, tilt: -0.06, reach: -0.1 }, conductor: { type: 'runner', lean: 0, tilt: 0, reach: 0 }, cleaner: { type: 'walker', lean: 0.05, tilt: 0.1, reach: 0.05 },
  corporal: { type: 'walker', lean: 0.05, tilt: 0, reach: 0 }, base: { type: 'walker', lean: 0, tilt: 0, reach: 0 },
};
/** The Super waits in the stairwell lobby until he sees or hears the player. After that nothing holds him. */
const BOSS_DEN = { minX: 26.7, maxX: 37.5, minZ: 4.4, maxZ: 15.5 };

/** Unit block with cut corners: sloped at the top, widest near it, narrowing downwards. Nearly every part uses it. */
function taperGeo(): THREE.BufferGeometry {
  // [height, half width, half depth] of each ring, bottom to top
  const rings = [[-0.5, 0.36, 0.38], [0.24, 0.5, 0.5], [0.5, 0.35, 0.37]];
  const corners = [[1, 0.5], [0.5, 1], [-0.5, 1], [-1, 0.5], [-1, -0.5], [-0.5, -1], [0.5, -1], [1, -0.5]];
  const at = (ring: number, i: number) => {
    const [y, w, d] = rings[ring], [x, z] = corners[i % 8];
    return [x * w, y, z * d];
  };
  const pos: number[] = [];
  for (let i = 0; i < 8; i++) {
    for (let k = 0; k < 2; k++) {
      const a = at(k, i), b = at(k, i + 1), c = at(k + 1, i + 1), d = at(k + 1, i);
      pos.push(...a, ...d, ...c, ...a, ...c, ...b);
    }
    if (i > 0 && i < 7) pos.push(...at(0, 0), ...at(0, i), ...at(0, i + 1), ...at(2, 0), ...at(2, i + 1), ...at(2, i));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(pos.flatMap((_, i) => i % 3 ? [] : [(pos[i] + pos[i + 2]) * 0.5, pos[i + 1] * 0.5]), 2));
  g.computeVertexNormals(); // unshared vertices, so the planes stay flat
  return g;
}
export const taper = taperGeo();
/** Faint, muted yellow: enough to find a tenant in the dark, far below the attack flare. The Super's is a dull ember. */
export const DULL_EYE = 0x74642a, BOSS_EYE = 0x7c3a1c;

// The Walker's gait. Lengths in metres at scale 1; the phase advances with distance, so planted feet do not skate.
const THIGH = 0.41, SHIN = 0.41, HIP_Y = 0.85, WALKER_CADENCE = 5.6;
const STRIDE = (Math.PI * 2) / WALKER_CADENCE;
export const smooth = (t: number) => t * t * (3 - 2 * t);
export const unit = (t: number) => Math.max(0, Math.min(1, t));

export interface Legs {
  thigh: number; shin: number; hip: number; ankle: number; toe: number; heel: number;
  /** Metres a sole stays put, and the longest share of a turn it may do so. */
  travel: number; duty: number;
  /** Share of the travel ahead of the body, height of the swing, how late it peaks, toe-off and landing pitch. */
  lead: number; lift: number; late: number; push: number; land: number; bob: number;
  /** Above 1 the foot kicks up behind before it comes through. */
  kick: number;
}
/** The legs of somebody who has turned are the legs they had. */
const OWN_LEGS = { thigh: 0.44, shin: 0.44, ankle: 0.08, toe: 0.19, heel: 0.09 };
const WALKER_LEGS = { thigh: THIGH, shin: SHIN, ankle: 0.085, toe: 0.19, heel: 0.075 };
/** Everyone else. The body's real travel per turn sets the stride, so soles stay put at every speed. */
export const LEGS: Record<Exclude<ZType, 'walker' | 'listener' | 'dog'>, Legs> = {
  runner: { thigh: 0.44, shin: 0.44, hip: 0.86, ankle: 0.08, toe: 0.2, heel: 0.1, travel: 0.8, duty: 0.6, lead: 0.4, lift: 0.27, late: 0.95, push: 1, land: -0.1, bob: 0.025, kick: 1.5 },
  brute: { thigh: 0.4, shin: 0.4, hip: 0.85, ankle: 0.09, toe: 0.25, heel: 0.13, travel: 0.72, duty: 0.64, lead: 0.52, lift: 0.17, late: 1.7, push: 0.5, land: -0.2, bob: 0.03, kick: 1.1 },
  boss: { thigh: 0.42, shin: 0.42, hip: 0.85, ankle: 0.09, toe: 0.24, heel: 0.13, travel: 0.8, duty: 0.62, lead: 0.5, lift: 0.14, late: 1.25, push: 0.6, land: -0.22, bob: 0.025, kick: 1.1 },
  screamer: { thigh: 0.45, shin: 0.45, hip: 0.93, ankle: 0.07, toe: 0.17, heel: 0.08, travel: 0.7, duty: 0.62, lead: 0.5, lift: 0.1, late: 1.1, push: 0.7, land: -0.15, bob: 0.02, kick: 1.2 },
  hulk: { thigh: 0.41, shin: 0.41, hip: 0.84, ankle: 0.09, toe: 0.24, heel: 0.13, travel: 0.72, duty: 0.66, lead: 0.5, lift: 0.13, late: 1.5, push: 0.5, land: -0.2, bob: 0.03, kick: 1.1 },
  bilge: { thigh: 0.38, shin: 0.38, hip: 0.77, ankle: 0.085, toe: 0.22, heel: 0.11, travel: 0.42, duty: 0.7, lead: 0.5, lift: 0.07, late: 1.3, push: 0.35, land: -0.12, bob: 0.02, kick: 1.1 },
  drowned: { thigh: 0.4, shin: 0.4, hip: 0.82, ankle: 0.075, toe: 0.2, heel: 0.1, travel: 0.6, duty: 0.68, lead: 0.5, lift: 0.08, late: 1.4, push: 0.5, land: -0.12, bob: 0.025, kick: 1.1 },
  armor: { thigh: 0.42, shin: 0.42, hip: 0.86, ankle: 0.1, toe: 0.24, heel: 0.14, travel: 0.72, duty: 0.66, lead: 0.5, lift: 0.11, late: 1.4, push: 0.45, land: -0.2, bob: 0.03, kick: 1.1 },
};
/** Where an ankle goes, in upright body space. Shared by every enemy, so posing allocates nothing. */
export interface Foot { y: number; z: number; pitch: number }
const FOOT_L: Foot = { y: 0, z: 0, pitch: 0 }, FOOT_R: Foot = { y: 0, z: 0, pitch: 0 }, FEET = [FOOT_L, FOOT_R];
/** Aim a sole at the floor: tipped, it turns about its toe or its heel, and that point stays where it is. */
function aimFoot(f: Foot, L: { ankle: number; toe: number; heel: number }, lift: number, z: number, pitch: number) {
  const s = Math.sin(Math.abs(pitch)), c = Math.cos(pitch), arm = pitch > 0 ? L.toe : L.heel;
  f.y = L.ankle * c + arm * s + lift;
  f.z = z + (arm * (1 - c) + L.ankle * s) * (pitch > 0 ? 1 : -1);
  f.pitch = pitch;
}
/** Ease a limp joint towards where it comes to rest. */
function limp(o: THREE.Object3D, by: number, x: number, y = 0, z = 0) {
  o.rotation.x += (x - o.rotation.x) * by; o.rotation.y += (y - o.rotation.y) * by; o.rotation.z += (z - o.rotation.z) * by;
}

/** One foot of the gait. `u` counts turns from its landing, `span` is the ground covered per turn. */
export function stepFoot(out: Foot, L: Legs, u: number, span: number) {
  const duty = Math.min(L.duty, L.travel / Math.max(span, 0.01)), run = duty * span, front = run * L.lead;
  let z = front - u * span, lift = 0, pitch: number;
  if (u < duty) {
    const t = u / duty;
    pitch = t < 0.12 ? L.land * (1 - t / 0.12) : L.push * smooth(unit((t - 0.5) / 0.5));
  } else {
    const t = (u - duty) / (1 - duty);
    z = front - run + run * smooth(Math.pow(t, L.kick));
    pitch = L.push + (L.land - L.push) * smooth(Math.pow(t, L.kick));
    lift = L.lift * Math.sin(Math.PI * Math.pow(t, L.late));
  }
  aimFoot(out, L, lift, z, pitch);
}

/** Repeatable variation in -1..1 for one body. It hangs on the id, so the seeded gameplay sequence is never touched. */
function quirk(id: number, n: number): number {
  const v = Math.sin(id * 12.9898 + n * 78.233) * 43758.5453;
  return (v - Math.floor(v)) * 2 - 1;
}

/** Parts added with `fine` only matter up close. Turn this off to shed one to three instances per enemy. */
const FINE_PARTS = true;
// Channels of a pose. Each eases towards its target, so no state change snaps.
export const LEAN = 0, TWIST = 1, ROLL = 2, DROP = 3, BACK = 4, SPREAD = 5, ARM_L = 6, ARM_R = 7, ELBOW_L = 8, ELBOW_R = 9, OUT_L = 10, OUT_R = 11, NOD = 12, TILT = 13;
/** On all fours the elbow channels are free: they turn the head and open the jaw. */
export const HEAD_YAW = ELBOW_R, JAW = ELBOW_L;

export function lerpAngle(a: number, b: number, t: number): number {
  let d = (b - a) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return a + d * Math.min(1, t);
}

let nextId = 1;
const cube = boxGeo(1, 1, 1);
const UNIT_BOX = { minX: -0.5, maxX: 0.5, minY: -0.5, maxY: 0.5, minZ: -0.5, maxZ: 0.5 };
/** Thin limbs and low bodies are given a little more than their drawn size. */
const KIND_BOX = { minX: -0.68, maxX: 0.68, minY: -0.56, maxY: 0.56, minZ: -0.62, maxZ: 0.62 };
const toLocal = new THREE.Matrix4(), rayO = new THREE.Vector3(), rayD = new THREE.Vector3();
/** Ray vs the drawn, rotated box of a part. The unnormalised local ray keeps distances in world units. */
function rayPart(mesh: THREE.Mesh, ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, box = UNIT_BOX): number {
  toLocal.copy(mesh.matrixWorld).invert();
  rayO.set(ox, oy, oz).applyMatrix4(toLocal);
  rayD.set(ox + dx, oy + dy, oz + dz).applyMatrix4(toLocal).sub(rayO);
  return rayBox(rayO.x, rayO.y, rayO.z, rayD.x, rayD.y, rayD.z, box);
}

const FURY = new Set<ZState>(['lunge', 'bite', 'crouch', 'leap', 'spit', 'drag', 'tear', 'bash', 'wild', 'brace', 'rush', 'shed']);
/** States of the armoured one in which he is after somebody, but not about to strike. */
const BUSY = new Set<ZState>(['stuck', 'spent', 'reel', 'hark']);
/** The pose hierarchy stays off-scene. At most five draws are needed for the crowd. */
export class ZombieBatch {
  private body = new THREE.InstancedMesh(cube, markEnemy(uniqueMat(0xffffff, 'grunge')), 96 * 11);
  private eyes = new THREE.InstancedMesh(cube, markEnemy(uniqueMat(0x2a120a, 'none', BOSS_EYE)), 96 * 2);
  private flare = new THREE.InstancedMesh(cube, markEnemy(uniqueMat(0xff7755, 'none', 0xff3010, 6)), 96 * 3);
  private tapered = new THREE.InstancedMesh(taper, this.body.material, 96 * 34);
  private dull = new THREE.InstancedMesh(taper, markEnemy(uniqueMat(0x6b5f2c, 'none', DULL_EYE)), 96 * 2);
  private meshes = [this.body, this.eyes, this.flare, this.tapered, this.dull];

  constructor(scene: THREE.Scene) {
    for (const mesh of this.meshes) {
      mesh.count = 0;
      mesh.frustumCulled = false;
      mesh.receiveShadow = true;
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      scene.add(mesh);
    }
    for (const mesh of [this.body, this.tapered]) {
      mesh.setColorAt(0, new THREE.Color());
      mesh.instanceColor!.setUsage(THREE.DynamicDrawUsage);
    }
  }

  /** `turning` are people: those far enough gone are drawn here, among the dead. `extra` is the thing on the bus, which is already in its place. */
  sync(zombies: Zombie[], eye: Pt, turning: Person[] = [], extra: { parts: Zombie['parts']; tones: THREE.Color[]; visible: boolean; angry: boolean } | null = null) {
    for (const mesh of this.meshes) mesh.count = 0;
    for (const p of turning) if (p.undead && p.settle(eye)) this.draw(p.parts, p.tones, false);
    if (extra?.visible) this.draw(extra.parts, extra.tones, extra.angry);
    for (const z of zombies) {
      const far = floorAt(z.x, z.z) !== floorAt(eye.x, eye.z), by = bring(eye, z), over = far ? across(eye, z) : 0;
      if (far && !by.y && !(over && Math.abs(z.x + over - eye.x) < 75)) continue;   // another storey, out of sight
      if (z.hidden) continue;
      z.group.position.set(z.x + z.offX + by.x + over, z.sink + heightAt(z.x, z.z) + by.y, z.z + z.offZ + by.z);
      z.group.updateMatrixWorld();
      const angry = z.state === 'telegraph' || z.state === 'charge' || (z.state === 'attack' && z.windingUp) || z.state === 'scream' || z.state === 'swing' || z.state === 'slam' || FURY.has(z.state);
      this.draw(z.parts, z.tones, angry, z.exposed);
    }
    for (const mesh of this.meshes) {
      mesh.visible = mesh.count > 0;
      if (!mesh.visible) continue;
      // Upload only the slots in use: resending the full buffers every frame can stall the driver.
      for (const data of [mesh.instanceMatrix, mesh.instanceColor]) {
        if (!data) continue;
        data.clearUpdateRanges();
        data.addUpdateRange(0, mesh.count * data.itemSize);
        data.needsUpdate = true;
      }
    }
  }

  private draw(parts: Zombie['parts'], tones: THREE.Color[], angry: boolean, open = false) {
    for (let i = 0; i < parts.length; i++) {
      const part = parts[i], own = part.geometry === taper;
      if (!part.parent!.visible) continue;
      if (part.userData.core) { const m = open ? this.flare : this.eyes; if (m.count < 96 * 2) m.setMatrixAt(m.count++, part.matrixWorld); continue; }
      const mesh = part.material.emissive.r ? (angry || part.userData.lit ? this.flare : own ? this.dull : this.eyes) : own ? this.tapered : this.body;
      if (mesh.count >= mesh.instanceMatrix.count) continue;
      if (mesh.instanceColor) mesh.setColorAt(mesh.count, tones[i]);
      mesh.setMatrixAt(mesh.count++, part.matrixWorld);
    }
  }

  dispose() {
    for (const mesh of this.meshes) {
      mesh.removeFromParent();
      mesh.dispose();
      mesh.material.dispose();
    }
  }
}
function part(w: number, h: number, d: number, material: THREE.Material, geometry: THREE.BufferGeometry = cube) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.scale.set(w, h, d);
  return mesh;
}
/** Fix a tapered (or plain) block to a joint. Only the joints move, so its own matrix is built once. */
export function attach(to: THREE.Object3D, m: THREE.Material, w: number, h: number, d: number, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0, geometry: THREE.BufferGeometry = taper) {
  const mesh = part(w, h, d, m, geometry);
  mesh.position.set(x, y, z);
  mesh.rotation.set(rx, ry, rz);
  mesh.updateMatrix(); mesh.matrixAutoUpdate = false;
  to.add(mesh);
  return mesh;
}
const fine: (...args: Parameters<typeof attach>) => void = FINE_PARTS ? attach : () => {};

export class Zombie {
  id = nextId++;
  /** What a Walker died in. Empty for the other kinds, and for somebody the player knew. */
  outfit: OutfitId | '' = '';
  hp: number; maxHp: number; speed: number; dps: number; radius: number; scale: number;
  yaw = 0; state: ZState = 'wander';
  group = new THREE.Group();
  legL = new THREE.Group(); legR = new THREE.Group(); armL = new THREE.Group(); armR = new THREE.Group();
  torso: THREE.Mesh; head: THREE.Group; skull: THREE.Mesh;
  parts: THREE.Mesh<THREE.BufferGeometry, THREE.MeshLambertMaterial>[] = [];
  tones: THREE.Color[] = [];
  // Everything above the hips, the elbows, the knees and the feet; stride fades the gait in and out.
  upper = new THREE.Group();
  foreL = new THREE.Group(); foreR = new THREE.Group();
  kneeL = new THREE.Group(); kneeR = new THREE.Group();
  footL = new THREE.Group(); footR = new THREE.Group();
  keys?: THREE.Group; private hipL = -0.12; private hipR = 0.14;
  stride = 0; private lastPhase = 0; private hang = 0;
  /** For the tests: how the body is held just now. */
  get stance() { return { left: this.armL.rotation.x, right: this.armR.rotation.x, twist: this.upper.rotation.y, pitch: this.group.rotation.x, wind: this.state === 'attack' ? this.windK : 0 }; }
  /** A Walker's blow: how far along it is, where the arms, the shoulders and the back were when it began and are now, and seconds left of coming out of it. */
  private claw = { k: 1, l: 0, z: 0, y: 0, x: 0, l0: 0, r0: 0, z0: 0, y0: 0, x0: 0, after: 0 };
  // Drawing only: none of this feeds back into the simulation.
  private pose = new Float32Array(14); private drift = new Float32Array(14); private posed = false; ease = 0;
  clock = 0; flinch = 0; hurtSide = 1; span = 0; private drawnX = 0; private drawnZ = 0;
  private pathBuffer: Pt[] = [];
  private waypoints: Pt[] = [];
  private lodT = (this.id % 6) / 60;
  private sightT = (this.id % 5) / 60;
  private visible = false;
  private voiceT = Math.random() * 4; // sound only, so it stays off the seeded sequence
  windingUp = false;
  /** The Super only: he backs off instead of dropping below this health. */
  least = 0;
  /** The Super only: he has been roused and hunts for good. */
  loose = false;
  stuckT = 0;
  /** Drawn offset of a falling body, so its lowest part rests on the floor. */
  sink = 0;
  /** The Undertow: how often he has gone under, where he comes up, and whether this is his second swing in a row. */
  dives = 0; private rise: Pt | null = null; private twice = false;
  /** 0 upright, 1 bent under a door frame. */
  duck = 0;
  path: Pt[] | null = null; pathI = 0; repathT = 0;
  tx = 0; tz = 0; lastX = 0; lastZ = 0;
  stateT = 0; attackT = 0; lostT = 0; staggerT = 0; deadT = 0; wanderT = 0; groanT: number; walkPhase = 0; doorWait = 0;
  removed = false; chargeCd = 1.0; chargeDx = 0; chargeDz = 0; chargeHit = false; spawnedAdds = false;
  breaking = false;
  /** Seen through a scope: it moves smoothly however far off it is. */
  watched = false;
  /** Who this used to be. */
  was?: PersonId;
  /** Seconds left of running faster, after a scream. */
  hasteT = 0;
  private screamCd = 0; shyT = 0; private slamCd = 2.5; private dripT = 0; jaw?: THREE.Group; private mane?: THREE.Group;
  /** The ring on the floor from a slam, as long as it is spreading. */
  ring: { x: number; z: number; r: number; hit: boolean } | null = null;
  /** The last thing tried, so the pose after it is the right one. */
  private spent: 'swing' | 'slam' | 'charge' = 'charge';
  /** Seconds left of easing out of the pose the change ended in, and that pose. */
  private wake = 0; private from: { o: THREE.Object3D; p: THREE.Vector3; q: THREE.Quaternion }[] = [];
  private legs = WALKER_LEGS; private hipY = HIP_Y;
  private tmp: Pt = { x: 0, z: 0 }; private shift = { x: 0, y: 0, z: 0 };

  /** Only what stands on all fours has these. */
  limbs: Limb[] = []; belly?: THREE.Group; headRoll = 0;
  /** Dice of its own: nothing here shifts the seeded run. */
  dice = mulberry32(this.id * 7919 + 13);
  /** Drawn this far from where it stands: over the edge it climbs, or fallen on its side. */
  offX = 0; offZ = 0;
  /** The armoured one: his shield, his club and what he is up to. */
  gear: Gear | null = null;
  cool = 0; around = 1; leapV = 0; faceT = 0; heardT = 99;
  /** It has been down once and got up again. The kill was counted then. */
  risen = false; counted = false; private lost = false;
  /** Where this one stood every day. It still does, and it comes back to it when there is nothing to chase. */
  post: { x: number; z: number; yaw: number } | null = null;
  /** The Super: he has heard the bell, and will not be stopped by it again. */
  called = false;
  private limp = 0; private wakeT = 0; private warned = false; private twitch = 0; private twitchT = 2; private snap = 0; private grabT = 0;
  /** The Undertow: 2 once the arm has torn open. */
  phase = 1; private dragCd = 0; private hook = 0; private whipZ = 0; private core?: THREE.Group; private whole?: THREE.Group; private whip?: THREE.Group;

  constructor(public type: ZType, public x: number, public z: number, rnd: () => number, body?: Person) {
    const s = Z_STATS[type];
    this.hp = this.maxHp = s.hp; this.speed = s.speed; this.dps = s.dps; this.radius = s.radius; this.scale = s.scale;
    this.yaw = rnd() * Math.PI * 2;
    this.groanT = 2 + rnd() * 6;
    this.wanderT = rnd() * 3;

    const skin = mat(type === 'runner' ? 0x685f4b : type === 'boss' ? 0x5d6646 : type === 'brute' ? 0x5a6548 : 0x4f6345, 'grunge');
    const shirt = mat(s.accent, 'grunge');
    const pants = mat(type === 'boss' ? 0x2a3442 : 0x2e2f33, 'grunge');
    const g = this.group;
    g.rotation.order = 'YXZ';
    this.torso = part(0.52, 0.66, 0.3, shirt);
    this.torso.position.y = 1.18;
    this.head = new THREE.Group();
    this.skull = part(0.27, 0.29, 0.27, skin);
    this.head.add(this.skull);
    this.head.position.set(0, 1.68, 0.03);
    this.upper.add(this.head, this.armL, this.armR);
    this.armL.add(this.foreL); this.armR.add(this.foreR);
    if (body) { this.wear(body); return; }
    g.add(this.upper, this.legL, this.legR);
    if (type === 'walker') this.buildWalker(skin, this.outfit = outfitAt(x, z, this.id));
    else if (type === 'runner') this.buildRunner(skin, pants);
    else if (type === 'brute') this.buildBrute(skin, pants);
    else if (type === 'boss') this.buildBoss(skin, shirt, pants);
    else if (type === 'screamer') this.buildScreamer();
    else if (type === 'hulk') this.buildHulk();
    else KINDS[type]!.build(this);
    g.scale.setScalar(this.scale);
    // Nobody is taller than the hit box allows; the crowd varies downwards. There is only one Super.
    if (!this.giant) g.scale.y *= 0.98 + 0.02 * quirk(this.id, 1);
    g.position.set(x, 0, z);
    g.traverse(o => {
      if (!(o instanceof THREE.Mesh)) return;
      this.parts.push(o);
      // Every garment fades a little differently on every body. Instance colours, so no new materials.
      const tone = (o.material as THREE.MeshLambertMaterial).color.clone(), n = tone.getHex() % 97;
      if (!this.giant && o.material.map) {
        const warm = 0.06 * quirk(this.id, n + 100);
        tone.multiplyScalar(1 + 0.16 * quirk(this.id, n)); tone.r *= 1 + warm; tone.b *= 1 - warm;
      }
      this.tones.push(tone);
    });
    this.lastX = x; this.lastZ = z;
  }

  /** The walker or runner that somebody becomes, in their clothes. With `body` it carries on from exactly where that person is; without, it is dressed afresh. */
  static wearing(id: PersonId, x: number, z: number, rnd: () => number, body = new Person(id, x, z)) { return new Zombie(WORN[id].type, x, z, rnd, body); }
  private wear(body: Person) {
    const w = WORN[body.id], b = body.handOver(), g = this.group;
    this.was = body.id; this.outfit = '';
    this.hp = this.maxHp = w.hp ?? this.hp; this.speed = w.speed ?? this.speed; this.scale = 1;
    if (body.awake) this.yaw = body.yaw;
    // A person's left is +x, and here the left is -x. The bitten arm is the one that hangs.
    this.upper = b.upper; this.head = b.head; this.skull = b.skull; this.torso = b.torso;
    this.armL = b.armR; this.armR = b.armL; this.foreL = b.foreR; this.foreR = b.foreL;
    this.legL = b.legR; this.legR = b.legL; this.kneeL = b.kneeR; this.kneeR = b.kneeL; this.footL = b.footR; this.footR = b.footL;
    this.hipL = -b.hip; this.hipR = b.hip; this.legs = OWN_LEGS; this.hipY = 0.91;
    g.add(this.upper, this.legL, this.legR);
    g.scale.setScalar(b.size); g.position.set(this.x, 0, this.z); g.rotation.y = this.yaw;
    this.parts = b.parts; this.tones = b.tones;
    this.lastX = this.drawnX = this.x; this.lastZ = this.drawnZ = this.z;
    if (!body.awake) return;
    this.wake = 0.9; this.hang = this.armR.rotation.x;
    this.from = [this.upper, this.head, this.armL, this.armR, this.foreL, this.foreR, this.legL, this.legR, this.kneeL, this.kneeR, this.footL, this.footR].map((o) => ({ o, p: o.position.clone(), q: o.quaternion.clone() }));
  }
  /** Turns the gait below does not know about are taken out before it poses the body. */
  private straighten() {
    for (const o of [this.legL, this.legR, this.armL, this.armR]) o.rotation.y = 0;
    for (const o of [this.kneeL, this.kneeR, this.foreL, this.foreR]) o.rotation.y = o.rotation.z = 0;
    this.footL.rotation.set(0, -0.14, 0); this.footR.rotation.set(0, 0.14, 0);
  }
  /** The first moments of a new zombie: from the pose the person ended in to its own. */
  private comeRound(dt: number) {
    this.wake = Math.max(0, this.wake - dt);
    if (!this.wake) { this.from = []; return; }
    const k = smooth(1 - this.wake / 0.9);
    for (const { o, p, q } of this.from) { o.position.lerp(p, 1 - k); o.quaternion.slerp(q, 1 - k); }
  }

  /** Too heavy to be knocked about: The Super and the thing from the harbour. */
  get kind() { return KINDS[this.type]; }
  /** Lying, or on all fours: shots are tried against the drawn parts. */
  get low() { return !!this.kind?.low || this.state === 'lie' || this.state === 'down' || this.state === 'climb' || (this.state === 'rise' && this.stateT < FEIGN.rise * 0.6); }
  /** Rests where it is: nobody pushes it aside, and nobody is stopped by it. */
  get still() { return this.state === 'lie' || this.state === 'down' || this.state === 'climb' || this.state === 'under'; }
  /** Under water. */
  get hidden() { return this.state === 'climb' && this.stateT < 0 && this.sink < -2.2 || this.state === 'under' && this.sink < -3.6; }
  /** Share of a standing height at which it is hit, bleeds and burns. */
  get lift() { return this.low && this.state !== 'climb' ? 0.36 : 1; }
  /** The torn arm lies open. */
  get exposed() { return this.phase === 2 && this.state === 'recover' && this.spent === 'slam'; }
  get giant() { return this.type === 'boss' || this.type === 'hulk' || this.type === 'armor'; }
  get pace() { return this.speed * (this.hasteT > 0 ? SCREAM.haste : 1) * (this.limps ? 0.78 : 1) * (this.phase === 2 ? this.type === 'armor' ? 1.4 : HULK.haste : 1); }
  /** A Walker that is nearly done drags itself along. */
  private get limps() { return this.type === 'walker' && this.hp < this.maxHp * 0.36; }

  /** Runner only: distance to the head as drawn, or Infinity if missed or behind its own torso. */
  rayHead(ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, settled = false): number {
    if (this.type !== 'runner') return Infinity;
    if (!settled) this.settle();
    const t = rayPart(this.skull, ox, oy, oz, dx, dy, dz);
    return t < rayPart(this.torso, ox, oy, oz, dx, dy, dz) ? t : Infinity;
  }

  /** Put the drawn parts where the body is now. Once is enough for all the pellets of a shot. */
  settle() {
    this.group.position.set(this.x + this.offX, this.sink, this.z + this.offZ);
    this.group.updateMatrixWorld();
  }
  /** Low bodies: distance to the nearest drawn part, and whether that is the head. */
  rayBody(ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, settled = false): { t: number; head: boolean } {
    if (!settled) this.settle();
    let t = Infinity, head = false;
    for (const m of this.parts) {
      if (!m.parent!.visible) continue;
      const q = rayPart(m, ox, oy, oz, dx, dy, dz, KIND_BOX);
      if (q < t) { t = q; head = m.parent === this.head || m.parent === this.jaw; }
    }
    return { t, head };
  }
  /** Distance to the open arm, while it is open. */
  rayCore(ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, settled = false): number {
    if (!this.exposed) return Infinity;
    if (!settled) this.settle();
    let t = Infinity;
    for (const m of this.foreR.children) if (m instanceof THREE.Mesh) t = Math.min(t, rayPart(m, ox, oy, oz, dx, dy, dz));
    return t;
  }

  get alerted(): boolean {
    return this.state === 'chase' || this.state === 'attack' || this.state === 'telegraph' || this.state === 'charge' || this.state === 'recover' || this.state === 'scream' || this.state === 'swing' || this.state === 'slam'
      || FURY.has(this.state) || BUSY.has(this.state) || this.state === 'circle' || this.state === 'away';
  }

  /** The one pink zombie: skin and clothes keep their light and dark, only the hue changes. */
  pink = false;
  paintPink() {
    this.pink = true;
    for (const t of this.tones) { const light = 0.05 + 2.9 * Math.sqrt(0.3 * t.r + 0.59 * t.g + 0.11 * t.b); t.setHex(0xe0528f).multiplyScalar(light); }
    return this;
  }

  investigate(x: number, z: number) {
    if (this.type === 'listener') { this.hear(x, z); return; }
    if (this.state === 'dead' || this.state === 'flee' || this.state === 'down' || this.state === 'climb' || this.state === 'rise' || this.state === 'under' || this.state === 'heed' || this.alerted) return;
    if (this.state === 'lie') { this.lastX = x; this.lastZ = z; this.getUp(); return; }
    this.loose = true;
    this.tx = x; this.tz = z;
    this.path = null; this.repathT = 0; this.stateT = 0;
    if (this.state !== 'stagger') this.state = 'investigate';
  }

  /** The blind one: a noise at this place. `spot` false is a noise too far off to matter. */
  hear(x: number, z: number) {
    if (this.state === 'dead' || this.state === 'climb') return;
    this.tx = x; this.tz = z; this.heardT = 0; this.loose = true;
    if (this.state !== 'wander' && this.state !== 'investigate' && this.state !== 'listen') return;
    this.state = 'chase'; this.stateT = 0; this.path = null; this.repathT = 0; this.woken = true;
  }
  /** It has just heard something, and says so. */
  private woken = false;
  /** A noise reaches it. The blind one hears twice as far as the others; whoever lies still only stirs for something near. */
  noise(x: number, z: number, radius: number, loud: boolean) {
    const d = Math.hypot(this.x - x, this.z - z);
    if (this.type === 'listener') { if (d <= (loud ? radius : Math.min(radius * LISTEN.ears, 20))) this.hear(x, z); }
    else if (this.state === 'lie') { if (d <= (loud ? Math.min(radius, FEIGN.hear) : Math.min(radius * 0.3, 2.5))) this.investigate(x, z); }
    else if (d <= radius) this.investigate(x, z);
  }

  // ---- not surely dead ----------------------------------------------------------------
  /** Would this blow only put it down for a while? Asked before the blow lands. */
  playsDead(dmg: number, head: boolean, how: string, g: Game): boolean {
    if (this.risen || this.least || head || dmg >= 1000 || dmg < this.hp || this.burnT > 0 || g.waveMode || how === 'burn' || how === 'axe' || how === 'quiet' || this.still || this.state === 'rise') return false;
    return this.type === 'drowned' || (this.type === 'walker' && !this.was && this.dice() < HORROR.feign);
  }
  /** Down, and still. After a while it gets up again, unless somebody makes sure. */
  goDown() {
    this.state = 'down'; this.deadT = this.sink = 0; this.risen = this.counted = true; this.warned = this.breaking = false; this.path = null;
    this.hp = Math.max(1, Math.round(this.maxHp * FEIGN.health)); this.hurtSide = -this.hurtSide;
    this.wakeT = this.type === 'drowned' ? FEIGN.drowned : FEIGN.min + (FEIGN.max - FEIGN.min) * this.dice();
  }
  /** Lie here as if dead. It wakes when somebody comes near, when it is hurt, or at a loud noise close by. */
  lie() {
    this.animate(1 / 60); this.state = 'lie'; this.path = null; this.deadT = 2; this.twitchT = 1 + this.dice() * 3; this.hurtSide = this.dice() < 0.5 ? 1 : -1;
    for (let i = 0; i < 3; i++) this.fall(1);
    return this;
  }
  /** Come up over the edge behind it. `yaw` is the way it faces, away from the water. */
  climb(yaw: number) {
    this.state = 'climb'; this.stateT = 0; this.yaw = yaw; this.sink = -CLIMB.deep; this.offX = -Math.sin(yaw) * CLIMB.out; this.offZ = -Math.cos(yaw) * CLIMB.out; this.path = null;
    return this;
  }
  private getUp() {
    if (this.kind?.low) { this.state = 'chase'; this.offX = this.offZ = this.sink = 0; this.group.rotation.z = 0; return; }
    this.state = 'rise'; this.stateT = 0; this.path = null; this.loose = true; this.keep();
  }
  /** Remember the present pose, to ease out of it. */
  private keep() { this.from = [this.upper, this.head, this.armL, this.armR, this.foreL, this.foreR, this.legL, this.legR, this.kneeL, this.kneeR, this.footL, this.footR].map((o) => ({ o, p: o.position.clone(), q: o.quaternion.clone() })); }
  /** Sits up first, then the legs come under it, and whatever is lowest stays on the floor. */
  private rising() {
    const u = unit(this.stateT / FEIGN.rise), top = smooth(unit(u / 0.6)), legs = smooth(unit((u - 0.3) / 0.7));
    this.from.forEach(({ o, p, q }, i) => { const k = i < 6 ? top : legs; o.position.lerp(p, 1 - k); o.quaternion.slerp(q, 1 - k); });
    const bend = Math.sin(Math.PI * legs) * 0.9;
    this.legL.rotation.x -= bend * 0.6; this.kneeL.rotation.x += bend * 1.4; this.legR.rotation.x -= bend * 0.4; this.kneeR.rotation.x += bend;
    this.upper.rotation.x += Math.sin(Math.PI * unit((u - 0.35) / 0.65)) * 0.5; this.head.rotation.z += Math.sin(u * 40) * 0.1 * (1 - u);
    this.rest();
  }
  /** A finger, or a shoulder: something that ought not to move. */
  private stir(by: number) { this.armL.rotation.z -= 0.16 * by; this.armR.rotation.x -= 0.2 * by; this.head.rotation.y += 0.12 * by; }
  /** Where the ray meets one drawn part, or Infinity. `settle` first. */
  rayMesh(m: THREE.Mesh, ox: number, oy: number, oz: number, dx: number, dy: number, dz: number) { return rayPart(m, ox, oy, oz, dx, dy, dz, KIND_BOX); }
  /** The head is thrown back by a shot. */
  snapHead() { this.snap = 1; }
  /** Leap: along the line chosen when it began. True when something stopped it. */
  jump(dt: number, time: number, high: number, g: Game): boolean {
    const ox = this.x, oz = this.z;
    this.move(this.chargeDx * this.leapV * dt, this.chargeDz * this.leapV * dt, g);
    this.sink = high * Math.sin(Math.PI * unit(this.stateT / time));
    return Math.hypot(this.x - ox, this.z - oz) < this.leapV * dt * 0.3;
  }
  /** Did the leap reach the player? Once is enough. */
  land(damage: number, near: number, g: Game, s: PlayerSense) {
    if (this.chargeHit || Math.hypot(s.px - this.x, s.pz - this.z) > this.radius + near || g.player.evading || g.sightBlocked(this.x, this.z, s.px, s.pz)) return;
    this.chargeHit = true; g.damagePlayer(damage, this.x, this.z);
  }
  /** On all fours: the trunk goes where the pose says. */
  trunk(height: number, flinch: number, dt: number) {
    const p = this.pose, hurt = flinch * flinch * Math.min(1, (1 - flinch) * 6); void dt;
    this.upper.position.set(0, height + p[DROP] - 0.05 * hurt, p[BACK]);
    this.upper.rotation.set(p[LEAN] - 0.2 * hurt, p[TWIST] + 0.35 * hurt * this.hurtSide, p[ROLL]);
    this.head.rotation.set(p[NOD] - p[LEAN] - 0.5 * hurt, p[HEAD_YAW] + 0.4 * hurt * this.hurtSide, this.headRoll);
    if (this.jaw) this.jaw.rotation.x = p[JAW];
    this.posed = true;
  }

  /** `soft` is a steady hurt such as fire: it does not stop them in their tracks. */
  hit(dmg: number, g: Game, soft = false): boolean {
    if (this.state === 'dead') return false;
    if (this.state === 'heed' && !soft) g.bellOver(this);
    if (this.state === 'under' && this.hidden && dmg < 1e6) return false;   // fire does not follow him down
    if (this.least && this.hp - dmg <= this.least) { this.hp = this.least; this.flinch = 1; g.superFlees(); return false; }
    const full = !soft && swollen(this);
    this.hp -= dmg; this.flinch = 1; if (!this.still) this.hurtSide = -this.hurtSide;
    if (this.state === 'down' || full) this.hp = 0;   // finished on the floor, or burst
    this.lastX = g.player.x; this.lastZ = g.player.z; this.lostT = 0;
    if (this.type === 'boss' && !this.spawnedAdds && this.hp <= this.maxHp / 2 && this.hp > 0) {
      this.spawnedAdds = true;
      g.bossHalfHealth(this);
    }
    if (this.type === 'hulk' && !this.spawnedAdds && this.hp <= this.maxHp / 2 && this.hp > 0 && this.state !== 'under') { this.spawnedAdds = true; this.dives = 1; g.hulkHalfHealth(this); this.tearOpen(g); }
    else if (this.type === 'hulk' && this.hp > 0 && this.dives < HULK.dive.at.length && this.hp <= this.maxHp * HULK.dive.at[this.dives] && this.state !== 'tear' && this.state !== 'under') { this.dives++; this.goUnder(g); }
    if (this.hp > 0) this.kind?.hurt?.(this, g);
    if (this.state === 'scream') { g.audio.cut(this); this.screamCd = 2.5; }   // the call is broken off
    if (this.hp <= 0) {
      this.lost = this.state === 'climb'; this.hp = 0; this.state = 'dead'; this.deadT = 0; this.breaking = false; this.ring = null; if (this.whip) this.whip.visible = false;
      if (full) burst(this, g);
      return true;
    }
    if (this.giant) {
      this.loose = true;
      if (this.state === 'wander' || this.state === 'investigate') this.state = 'chase';
    } else if (this.state === 'lie') this.getUp();
    else if (this.state === 'rise' || this.state === 'climb') { /* it comes on all the same */ }
    else if (!soft || !this.alerted) {
      if (this.type === 'listener') this.hear(g.player.x, g.player.z);
      this.state = 'stagger'; this.staggerT = 0.45; this.sink = 0;
    }
    return false;
  }

  /** Knocked back by a blast, in steps short enough that no wall or door is ever crossed. */
  shove(dx: number, dz: number, g: Game) {
    if (this.still) return;
    for (let i = 0; i < 5; i++) this.move(dx / 5, dz / 5, g);
  }

  /** Kicked: thrown (dx, dz) over the next moments, dead or alive, and off balance for `stagger` seconds. */
  knock(dx: number, dz: number, stagger: number) {
    if (this.state === 'climb') { fallBack(this); return; }
    if (this.still) return;
    this.slideX = dx; this.slideZ = dz; this.slideT = 0;
    if (this.state !== 'dead' && this.state !== 'rise') { this.state = 'stagger'; this.staggerT = stagger; this.sink = 0; }
  }
  private slideX = 0; private slideZ = 0; private slideT = 1;
  private slide(dt: number, g: Game) {
    const T = 0.24, a = 1 - this.slideT / T, b = Math.max(0, a - dt / T), k = a * a - b * b;
    this.slideT += dt;
    this.move(this.slideX * k, this.slideZ * k, g);
  }

  /** Drawn towards a place, without a step: it is holding on to somebody there. */
  close(x: number, z: number, k: number, g: Game) { this.move((x - this.x) * k, (z - this.z) * k, g); }

  /** Seconds it stays alight, and time since the fire last bit. */
  burnT = 0; burnAcc = 0;
  /** Catch fire, or go on burning. True if it was not alight before. */
  ignite(seconds: number): boolean {
    const fresh = this.burnT <= 0;
    this.burnT = Math.max(this.burnT, seconds);
    if (!fresh) return false;
    this.burnAcc = 0; this.loose = true;
    if (this.state === 'lie') { this.getUp(); return true; }
    if (this.still || this.state === 'rise') return true;
    if (!this.alerted && this.state !== 'flee') {
      if (this.type === 'boss' || this.type === 'armor') this.state = 'chase'; else { this.state = 'stagger'; this.staggerT = 0.45; }
    }
    return true;
  }

  /** Held from behind. Lasts one frame at a time, so whoever lets go need not say so. */
  private held = 0;
  grip(x: number, z: number, yaw: number, k: number, tight: number, g: Game) {
    g.collide(this.x + (x - this.x) * k, this.z + (z - this.z) * k, this.radius, this.tmp);
    this.x = this.tmp.x; this.z = this.tmp.z;
    this.yaw = lerpAngle(this.yaw, yaw, k);
    this.held = Math.max(0.01, tight); this.state = 'stagger'; this.staggerT = 0.5; this.path = null;
  }

  /** A snarl now, and the claws whistle just before they land. */
  private windUpSound(g: Game) {
    g.audio.speak(this, 'attack');
    g.audio.swipe(this.x, this.z, Z_STATS[this.type].windup - 0.13);
  }

  private toChase(g: Game) {
    this.loose = true;
    this.state = 'chase'; this.lostT = 0; this.repathT = 0; this.lastX = g.player.x; this.lastZ = g.player.z;
    g.audio.speak(this, 'alert');
  }

  /** Back to its place, and then nothing but standing there. */
  private attend(post: { x: number; z: number; yaw: number }, dt: number, g: Game) {
    if (Math.hypot(post.x - this.x, post.z - this.z) < 0.35) { this.path = null; this.yaw = lerpAngle(this.yaw, post.yaw, dt * 2); return; }
    this.repathT -= dt; if (this.repathT <= 0 || !this.path) { this.setPath(post.x, post.z, g); this.repathT = 2; }
    this.follow(dt, this.pace * 0.45, g);
  }
  /** Everything else is forgotten: somebody is calling from over there. */
  heed(x: number, z: number) { this.called = true; this.state = 'heed'; this.stateT = 0; this.path = null; this.tx = x; this.tz = z; }
  setPath(tx: number, tz: number, g: Game) {
    if (this.type === 'boss' && !this.loose) {
      const L = BOSS_DEN;
      tx = Math.max(L.minX, Math.min(L.maxX, tx)); tz = Math.max(L.minZ, Math.min(L.maxZ, tz));
    }
    this.path = g.level.nav.findPath(this.x, this.z, tx, tz, g.doorCost, this.pathBuffer, this.waypoints);
    this.pathI = 0;
  }

  move(dx: number, dz: number, g: Game) {
    g.collide(this.x + dx, this.z + dz, this.girth, this.tmp);
    const from = this.x;
    if (warp(this.tmp, from) && this.path) while (this.pathI < this.path.length - 1 && Math.hypot(this.path[this.pathI].x - this.tmp.x, this.path[this.pathI].z - this.tmp.z) > 20) this.pathI++;
    this.x = this.tmp.x; this.z = this.tmp.z;
  }

  /** The Super is wider than the paths are clear, so he turns a shoulder in doorways and wherever he catches on something. */
  get girth() { return this.giant && (this.duck > 0.2 || this.stuckT > 0.2) ? 0.36 : this.radius; }

  /** How far he must bend for the nearest door frame. */
  private frameAhead(g: Game): number {
    let near = 9;
    for (const d of g.level.doors) {
      const across = Math.abs(d.axis === 'x' ? this.x - d.x : this.z - d.z), through = Math.abs(d.axis === 'x' ? this.z - d.z : this.x - d.x);
      if (across < d.width / 2 + 0.4 && through < near) near = through;
    }
    return smooth(unit((1.9 - near) / 0.8));
  }

  /** Follow the current path. Returns true once the end is reached (or there is no path). */
  follow(dt: number, speed: number, g: Game): boolean {
    const path = this.path;
    this.breaking = false;
    if (!path || this.pathI >= path.length) return true;
    const nav = g.level.nav;
    while (this.pathI < path.length - 1 && nav.los(this.x, this.z, path[this.pathI + 1].x, path[this.pathI + 1].z, g.doorSolid)) this.pathI++;
    const wp = path[this.pathI];
    const did = nav.doorAtPos(wp.x, wp.z);
    if (did >= 0) {
      const door = g.level.doors[did];
      const dd = Math.hypot(door.x - this.x, door.z - this.z);
      if (door.barricaded) {
        if (dd < 1.25 + this.radius) {
          // pound on the barricade until it gives
          this.yaw = lerpAngle(this.yaw, Math.atan2(door.x - this.x, door.z - this.z), dt * 8);
          door.attacked = true;
          this.breaking = true;
          return false;
        }
      } else if (!door.open && dd < 1.3 + this.radius) {
        const before = this.doorWait; this.doorWait += dt;
        if (!this.alerted || this.giant) { if (this.doorWait > 0.7) { g.setDoor(door, true); this.doorWait = 0; } return false; }
        // After somebody: both fists, until the latch gives.
        this.breaking = true; this.yaw = lerpAngle(this.yaw, Math.atan2(door.x - this.x, door.z - this.z), dt * 8);
        if (Math.floor(before / 0.36) !== Math.floor(this.doorWait / 0.36)) { g.audio.pound(door.x, door.z, 1.3); door.openAmt = Math.max(door.openAmt, 0.05); g.vfx.dust(door.x, 1.2, door.z, 2); }
        if (this.doorWait > DOOR_HOLD) {
          this.doorWait = 0; this.breaking = false;
          if (g.setDoor(door, true)) { g.audio.bang(door.x, door.z); g.audio.crash(door.x, door.z); g.vfx.splinters(door.x, 1.1, door.z, 8); g.vfx.dust(door.x, 0.8, door.z, 8); if (Math.hypot(door.x - g.player.x, door.z - g.player.z) < 9) g.player.shake = Math.max(g.player.shake, 0.45); }
        }
        return false;
      }
    }
    const dx = wp.x - this.x, dz = wp.z - this.z;
    const dl = Math.hypot(dx, dz);
    if (dl < 0.25) { this.pathI++; return this.pathI >= path.length; }
    const ox = this.x, oz = this.z;
    this.move((dx / dl) * speed * dt, (dz / dl) * speed * dt, g);
    if (this.giant) this.stuckT = Math.hypot(this.x - ox, this.z - oz) < speed * dt * 0.5 ? Math.min(1, this.stuckT + dt) : Math.max(0, this.stuckT - dt * 0.5);
    this.yaw = lerpAngle(this.yaw, Math.atan2(dx, dz), dt * 8);
    this.stepAhead(dt, this.type === 'walker' ? speed * WALKER_CADENCE : this.kind?.cadence?.(speed) ?? 2.5 + speed * 2.2, g);
    return false;
  }

  /** Advance the gait and sound each foot as the drawn leg lands: legR leads at a quarter turn, legL at three. */
  stepAhead(dt: number, rate: number, g: Game) {
    const was = this.walkPhase / (Math.PI * 2), now = was + dt * rate / (Math.PI * 2);
    this.walkPhase += dt * rate;
    const passed = (u: number) => Math.floor(now - u) > Math.floor(was - u);
    if (this.type === 'walker') {
      // The good foot lands at the start of the turn, then the bad one scrapes up behind it.
      if (passed(0)) g.audio.footfall(this, true);
      if (passed(0.04)) g.audio.footfall(this, false, 0.55 * Math.PI * 2 / rate);
    } else if (passed(0.25)) g.audio.footfall(this, false);
    else if (passed(0.75)) g.audio.footfall(this, true);
  }

  /** Moved by a cutscene instead of by its own mind. */
  /** 1 is down on both knees over somebody. Only in scenes. */
  knees = 0;
  /** How far that lowers the body. */
  get kneeling() { const L = this.type === 'walker' ? this.legs : LEGS[this.type as keyof typeof LEGS] ?? OWN_LEGS; return -this.knees * (L.thigh + L.shin * 0.92 - L.thigh * Math.cos(0.5)) * this.scale; }
  /** Bent over a body, tearing at it with both hands and the teeth. */
  private kneel() {
    const k = this.knees, to = (o: THREE.Object3D, x: number, y = 0, z = 0) => { o.rotation.set(o.rotation.x + (x - o.rotation.x) * k, o.rotation.y + (y - o.rotation.y) * k, o.rotation.z + (z - o.rotation.z) * k); };
    const t = this.stateT + this.id * 1.3, pull = Math.sin(t * 5), gnaw = Math.sin(t * 13) * 0.06;
    this.group.rotation.x *= 1 - k;
    to(this.legL, -0.5, 0, -0.12); to(this.legR, -0.5, 0, 0.12); to(this.kneeL, 2.05); to(this.kneeR, 2.05); to(this.footL, 1.1); to(this.footR, 1.1);
    to(this.upper, 0.86 + 0.07 * pull, 0.1 * Math.sin(t * 2.3)); to(this.head, 0.25 + gnaw, 0.16 * Math.sin(t * 3.1), 0.12 * pull);
    to(this.armL, -0.95 + 0.22 * pull, 0, 0.1); to(this.armR, -0.95 - 0.22 * pull, 0, -0.1); to(this.foreL, -0.35); to(this.foreR, -0.35);
  }
  stage(dt: number, g: Game, x: number, z: number, yaw: number, mood: StageMood, roll = 0) {
    if (mood === 'thrown') {
      // Limp, and turning over in the air: `roll` is how far.
      this.x = x; this.z = z; this.yaw = yaw; this.state = 'dead'; this.deadT += dt; this.fall(dt);
      this.group.rotation.y = yaw; this.group.rotation.x = roll; this.rest(); return;
    }
    const speed = dt > 0 ? Math.hypot(x - this.x, z - this.z) / dt : 0;
    this.x = x; this.z = z; this.yaw = yaw; this.stateT += dt;
    if (speed > 0.01) this.stepAhead(dt, this.type === 'walker' ? speed * WALKER_CADENCE : 2.5 + speed * 2.2, g);
    const biting = mood === 'bite' || mood === 'feed';
    this.state = biting ? 'attack' : mood === 'roar' ? this.type === 'hulk' ? 'slam' : 'attack' : mood === 'idle' ? 'wander' : 'chase';
    this.windingUp = mood === 'roar'; this.attackT = mood === 'roar' ? Z_STATS[this.type].windup * 0.35 : 0;
    if (mood === 'roar' && this.type === 'hulk') this.stateT = Math.min(this.stateT, HULK.slam.windup * 0.55);
    this.animate(dt);
    this.knees = Math.max(0, Math.min(1, this.knees + dt * (mood === 'feed' ? 2.6 : -4))); if (this.knees > 0) this.kneel();
  }

  /** Has hold of one of the others, and thinks of nothing else. */
  prey: { x: number; z: number } | null = null;
  update(dt: number, g: Game) {
    if (this.slideT < 0.24) this.slide(dt, g);
    if (this.prey && this.state !== 'dead' && this.state !== 'climb') { this.flinch = Math.max(0, this.flinch - dt * 4); this.stage(dt, g, this.x, this.z, Math.atan2(this.prey.x - this.x, this.prey.z - this.z), 'bite'); return; }
    if (this.held && this.state !== 'dead') {
      const k = this.held; this.held = 0;
      this.group.rotation.x = 0;
      this.animate(dt);
      // Pulled back on the heels, chin up, hands clawing at the arm.
      this.upper.rotation.x -= 0.14 * k; this.head.rotation.x -= 0.2 * k;
      this.armL.rotation.x = -2.3 * k; this.armR.rotation.x = -2.1 * k;
      return;
    }
    if (this.state === 'dead') {
      this.deadT += dt;
      if (this.lost) { this.sink -= 5 * dt; this.animate(dt); }   // back into the water
      else {
        const was = this.sink; this.fall(dt);
        if (was > this.sink + 0.05 && this.deadT < 0.6) this.sink = Math.max(this.sink, was - 3.6 * dt);   // out of the air
      }
      // He was somebody's friend: he stays where he fell until nobody is near.
      if (this.type === 'armor' ? this.deadT > 20 && Math.hypot(this.x - g.player.x, this.z - g.player.z) > 30 : this.deadT > (this.type === 'hulk' ? 3.2 : 1.6)) this.removed = true;
      return;
    }
    if (this.snap > 0) this.snap = Math.max(0, this.snap - dt / 0.5);
    if (this.state === 'down' || this.state === 'lie') { this.lying(dt, g); return; }
    if (this.state === 'climb') { this.group.rotation.x = 0; climbing(this, dt, g); this.animate(dt); return; }
    // Someone just across a stair landing is seen, and hit, as if beside us.
    const p = g.player, by = bring(p, this, this.shift), px = p.x - by.x, pz = p.z - by.z;
    const dx = px - this.x, dz = pz - this.z;
    const d = Math.hypot(dx, dz);
    // Nobody wanders on a storey the player cannot see.
    if (this.state === 'wander' && !this.giant && floorAt(this.x, this.z) !== g.storey) return;
    if (d > 14 && !this.giant && !this.breaking && !this.watched) {
      this.lodT += dt;
      if (this.lodT < 0.1 - 1e-8) return;
      dt = this.lodT;
      this.lodT = 0;
    }
    const alerted = this.alerted;
    this.hasteT = Math.max(0, this.hasteT - dt); this.screamCd -= dt; this.shyT -= dt;
    if (this.type === 'hulk') {
      this.slamCd -= dt; this.dragCd -= dt; this.spread(dt, g, px, pz);
      if (d < 20 && (this.dripT -= dt) < 0) { this.dripT = 0.12; const a = this.clock * 7.3, r = 0.55; g.vfx.water(this.x + Math.sin(a) * r, heightAt(this.x, this.z) + 0.7 + (a % 1.9), this.z + Math.cos(a * 1.7) * r); }
    }
    this.sightT -= dt;
    if (this.sightT <= 0) {
      this.sightT = 5 / 60;
      this.visible = false;
      const range = alerted ? SIGHT_RANGE * 1.6 : SIGHT_RANGE;
      if (d < range) {
        // Close by, they sense whoever is there, except straight behind their back.
        let inCone = alerted || (d < 1.6 && dx * Math.sin(this.yaw) + dz * Math.cos(this.yaw) > -0.5 * d);
        if (!inCone) inCone = (dx * Math.sin(this.yaw) + dz * Math.cos(this.yaw)) / (d || 1) > SIGHT_COS;
        if (inCone && !g.sightBlocked(this.x, this.z, px, pz)) this.visible = true;
      }
    }
    const sees = !p.dead && this.visible && this.type !== 'listener';
    this.faceT = Math.atan2(dx, dz); this.grabT -= dt;
    if (this.woken) { this.woken = false; g.audio.speak(this, 'alert'); }
    const atkRange = this.radius + 0.95;
    const stats = Z_STATS[this.type];
    this.group.rotation.x = 0;
    if (this.giant) this.duck += (Math.max(this.frameAhead(g), this.kind?.stoop?.(this, g) ?? 0) - this.duck) * Math.min(1, dt * (this.state === 'charge' ? 25 : 10));

    const kind = this.kind;
    if (!kind || !kind.think(this, dt, g, { d, dx, dz, px, pz, sees })) switch (this.state) {
      case 'stagger':
        this.staggerT -= dt;
        if (!kind?.low) this.group.rotation.x = -0.35 * unit(this.staggerT / 0.45);
        if (this.staggerT <= 0) { this.state = 'chase'; this.lostT = 0; this.repathT = 0; }
        break;
      case 'wander':
        if (sees) { this.toChase(g); break; }
        if (this.post) { this.attend(this.post, dt, g); break; }
        this.wanderT -= dt;
        if (this.wanderT <= 0) {
          this.wanderT = 4 + g.rnd() * 5;
          const t = g.level.nav.randomNear(this.x, this.z, 5, g.rnd);
          if (t) this.setPath(t.x, t.z, g);
        }
        this.follow(dt, kind?.stroll ?? this.pace * 0.45, g);
        break;
      case 'investigate': {
        if (sees) { this.toChase(g); break; }
        this.repathT -= dt;
        if (this.repathT <= 0) { this.setPath(this.tx, this.tz, g); this.repathT = 1.5; }
        const arrived = this.follow(dt, this.pace * (this.type === 'walker' || this.hasteT > 0 ? 1 : 0.7), g) || Math.hypot(this.tx - this.x, this.tz - this.z) < 1;
        if (arrived) {
          this.stateT += dt;
          this.yaw += dt * 1.3;
          if (this.stateT > 3) { this.state = 'wander'; this.path = null; this.wanderT = 1; }
        }
        break;
      }
      case 'chase': {
        if (sees) { this.lostT = 0; this.lastX = p.x; this.lastZ = p.z; } else this.lostT += dt;
        if (p.dead) { this.state = 'wander'; this.path = null; break; }
        if (this.lostT > 4 && !g.waveMode && !this.giant) { this.state = 'wander'; this.investigate(this.lastX, this.lastZ); break; }
        if (this.type === 'screamer' && this.keepAway(dt, g, sees, d, dx, dz)) break;
        if (this.type === 'hulk') {
          this.chargeCd -= dt;
          if (sees && this.choose(d, g)) break;
        } else if (sees && this.mayLunge(d, g)) break;
        else if (sees && d < atkRange) {
          this.state = 'attack'; this.windingUp = true; this.attackT = stats.windup;
          this.windUpSound(g);
          break;
        }
        if (this.type === 'boss') {
          this.chargeCd -= dt;
          if (sees && d > 3.5 && d < 13 && this.chargeCd <= 0) { this.state = 'telegraph'; this.stateT = 0; g.audio.windUp(this); break; }
        }
        // for the first second after losing sight they still "sense" where you are; The Super always does
        const track = this.lostT < 1 || g.waveMode || this.giant;
        const tx = track ? p.x : this.lastX, tz = track ? p.z : this.lastZ;
        this.repathT -= dt;
        if (this.repathT <= 0) { this.setPath(tx, tz, g); this.repathT = (d > 60 ? 2.2 : d > 14 ? 1 : 0.35) + g.rnd() * 0.2; }
        this.follow(dt, this.pace, g);
        break;
      }
      case 'attack':
        this.yaw = lerpAngle(this.yaw, Math.atan2(dx, dz), dt * 10);
        if (p.dead || !sees || d > atkRange + 0.45) { this.state = 'chase'; this.repathT = 0; break; }
        this.attackT -= dt;
        if (this.attackT <= 1e-8 && !this.windingUp && this.mayLunge(d, g)) break;
        if (this.attackT <= 1e-8) {
          if (this.windingUp) {
            if (!g.sightBlocked(this.x, this.z, px, pz)) g.damagePlayer(this.dps * stats.period, this.x, this.z);
            this.attackT = stats.period - stats.windup;
          } else {
            this.attackT = stats.windup;
            this.windUpSound(g);
          }
          if (this.type === 'screamer' && this.windingUp) this.shyT = 2;   // one scratch, then away again
          this.windingUp = !this.windingUp;
        }
        break;
      case 'telegraph':
        this.yaw = lerpAngle(this.yaw, Math.atan2(dx, dz), dt * 6);
        this.stateT += dt;
        if (this.stateT >= (this.type === 'hulk' ? HULK.charge.windup : CHARGE_TELEGRAPH)) {
          this.chargeDx = dx / (d || 1); this.chargeDz = dz / (d || 1);
          this.yaw = Math.atan2(dx, dz);
          this.state = 'charge'; this.stateT = 0; this.chargeHit = false;
          g.audio.speak(this, 'charge');
        }
        break;
      case 'charge': {
        this.stateT += dt;
        const ox = this.x, oz = this.z, hulk = this.type === 'hulk', fast = hulk ? HULK.charge.speed : CHARGE_SPEED;
        this.move(this.chargeDx * fast * dt, this.chargeDz * fast * dt, g);
        this.stepAhead(dt, 22, g);
        const moved = Math.hypot(this.x - ox, this.z - oz);
        if (!this.chargeHit && Math.hypot(px - this.x, pz - this.z) < this.radius + 0.85 && !g.sightBlocked(this.x, this.z, px, pz)) { this.chargeHit = true; g.damagePlayer(hulk ? HULK.charge.damage : CHARGE_DMG, this.x, this.z); }
        if (this.walkPhase % 3 < dt * 22) g.vfx.dust(this.x, 0, this.z, 2);
        if (this.stateT > (hulk ? HULK.charge.time : 1.0) || moved < fast * dt * 0.3) { this.state = 'recover'; this.spent = 'charge'; this.stateT = 0; this.chargeCd = hulk ? HULK.charge.every : 4.5; if (moved < fast * dt * 0.3) { g.audio.thud(); g.vfx.dust(this.x + this.chargeDx * 0.8, 0.6, this.z + this.chargeDz * 0.8, 22); if (d < 14) p.shake = Math.max(p.shake, 0.9 - d * 0.05); } }
        break;
      }
      case 'flee':
        this.repathT -= dt;
        if (this.repathT <= 0) { this.setPath(this.tx, this.tz, g); this.repathT = 0.8; }
        this.follow(dt, 6.2, g);
        break;
      case 'heed':
        // He stands up straight for the first time in days, and looks for her on the stairs.
        this.stateT += dt; this.yaw = lerpAngle(this.yaw, Math.atan2(this.tx - this.x, this.tz - this.z), dt * 2.2);
        if (this.stateT > BELL.time) g.bellOver(this);
        break;
      case 'recover':
        this.stateT += dt;
        if (this.stateT > (this.type === 'hulk' && this.spent === 'slam' ? (this.phase === 2 ? HULK.open : 1.2) : 0.9)) { this.state = 'chase'; this.repathT = 0; }
        break;
      case 'scream':
        this.stateT += dt;
        this.yaw = lerpAngle(this.yaw, Math.atan2(dx, dz), dt * 4);
        if (this.stateT >= SCREAM.windup) { this.callAll(g); this.screamCd = SCREAM.every; this.state = 'chase'; this.repathT = 0; }
        break;
      case 'swing':
        this.stateT += dt;
        // The aim is fixed a moment before the blow, so a step to the side or back is enough.
        if (this.stateT < 0.5) this.yaw = lerpAngle(this.yaw, Math.atan2(dx, dz), dt * 5);
        if (this.stateT >= HULK.swing.windup) {
          const ahead = (dx * Math.sin(this.yaw) + dz * Math.cos(this.yaw)) / (d || 1);
          if (d < HULK.swing.reach && ahead > 0 && !this.dodged(g) && !g.sightBlocked(this.x, this.z, px, pz)) g.damagePlayer(HULK.swing.damage, this.x, this.z);
          // Once the arm is open, the other fist often follows the first.
          if (this.phase === 2 && !this.twice && this.dice() < HULK.swing.again) { this.twice = true; this.stateT = HULK.swing.second; g.audio.swipe(this.x, this.z, 0.34); break; }
          this.twice = false; this.state = 'recover'; this.spent = 'swing'; this.stateT = 0;
        }
        break;
      case 'under': this.below(dt, g, px, pz); break;
      case 'slam':
        this.stateT += dt;
        if (this.stateT < 0.8) this.yaw = lerpAngle(this.yaw, Math.atan2(dx, dz), dt * 4);
        if (this.stateT >= HULK.slam.windup) {
          this.ring = { x: this.x, z: this.z, r: 0.4, hit: false }; this.slamCd = HULK.slam.every;
          g.audio.slam(this.x, this.z); g.vfx.dust(this.x + Math.sin(this.yaw) * 1.2, 0.1, this.z + Math.cos(this.yaw) * 1.2, 16);
          if (d < 14) p.shake = Math.max(p.shake, 1 - d * 0.05);
          this.state = 'recover'; this.spent = 'slam'; this.stateT = 0;
        }
        break;
      case 'lunge':
        this.stateT += dt;
        if (this.stateT < LUNGE.tell) { if (this.stateT < LUNGE.tell - 0.12) this.yaw = lerpAngle(this.yaw, Math.atan2(dx, dz), dt * 8); break; }
        this.move(Math.sin(this.yaw) * LUNGE.speed * dt, Math.cos(this.yaw) * LUNGE.speed * dt, g);
        this.walkPhase += dt * 9;
        if (Math.hypot(px - this.x, pz - this.z) < this.radius + 0.35 + LUNGE.touch && !p.evading && (dx * Math.sin(this.yaw) + dz * Math.cos(this.yaw)) > 0 && g.moves.seize(this)) { this.state = 'bite'; this.stateT = 0; break; }
        if (this.stateT > LUNGE.tell + LUNGE.time) { this.state = 'recover'; this.stateT = 0; }
        break;
      case 'bite':
        this.stateT += dt; this.yaw = lerpAngle(this.yaw, Math.atan2(dx, dz), dt * 14);
        if (!g.moves.heldBy(this)) { this.state = 'chase'; this.repathT = 0; }
        break;
      case 'rise':
        this.stateT += dt;
        if (this.stateT >= FEIGN.rise) { this.state = 'chase'; this.lostT = 0; this.repathT = 0; this.sink = 0; this.from = []; if (d < 14) { this.lastX = p.x; this.lastZ = p.z; } g.audio.speak(this, 'alert'); }
        break;
      case 'tear':
        this.stateT += dt;
        if (this.phase === 1 && this.stateT >= HULK.tear.at) this.opened(g);
        if (this.stateT >= HULK.tear.time) { this.state = 'chase'; this.repathT = 0; this.dragCd = 0.6; this.slamCd = 4; }
        break;
      case 'drag': this.throwChain(dt, g, d, dx, dz, px, pz, sees); break;
    }

    this.groanT -= dt;
    if (this.groanT <= 0) this.groanT = (alerted ? 2.5 : 5) + g.rnd() * 5; // silent now, but the draw keeps seeded runs identical
    this.voiceT -= dt;
    if (this.voiceT <= 0) this.voiceT = g.audio.murmur(this, this.breaking ? 'attack' : alerted ? 'chase' : 'idle');
    this.animate(dt);
  }

  /** Dead to look at: down for a while, or waiting for somebody to come near. */
  private lying(dt: number, g: Game) {
    const p = g.player; this.deadT += dt;
    if (this.deadT < 1.2) { this.fall(dt); return; }
    const near = Math.hypot(p.x - this.x, p.z - this.z);
    if (this.twitch > 0) { const a = this.twitch; this.twitch = Math.max(0, a - dt); const at = (t: number) => Math.sin(unit(t / 0.4) * Math.PI) * (0.7 + 0.3 * Math.sin(t * 60)); this.stir(at(this.twitch) - at(a)); }
    if (this.state === 'lie') {
      if (near < FEIGN.wake && !p.dead && floorAt(p.x, p.z) === floorAt(this.x, this.z)) { this.lastX = p.x; this.lastZ = p.z; g.audio.gasp(this.x, this.z); this.getUp(); return; }
      if ((this.twitchT -= dt) <= 0) { this.twitchT = 2.2 + this.dice() * 2.6; this.twitch = 0.4; }
      return;
    }
    if (!this.warned && this.deadT >= this.wakeT - FEIGN.warn) { this.warned = true; this.twitch = 0.4; this.twitchT = 0.55; g.audio.gasp(this.x, this.z); }
    if (this.warned && (this.twitchT -= dt) <= 0) { this.twitchT = 0.5; this.twitch = 0.4; }
    if (this.deadT >= this.wakeT) this.getUp();
  }
  /** Close enough to catch hold of somebody, and in the mood for it. */
  private mayLunge(d: number, g: Game): boolean {
    if (this.type !== 'walker' || !HORROR.grab || this.grabT > 0 || d > LUNGE.near || !g.moves.mayGrab()) return false;
    this.grabT = LUNGE.again;
    if (this.dice() >= HORROR.grab) return false;
    this.state = 'lunge'; this.stateT = 0; this.path = null; this.windingUp = false; g.moves.lunger = this;
    g.audio.cut(this); g.audio.gasp(this.x, this.z, 1.35);
    return true;
  }

  // ---- the Undertow, once it is half dead ------------------------------------------------
  /** The skin of the arm cannot hold any longer. */
  private tearOpen(g: Game) { this.state = 'tear'; this.stateT = 0; this.path = null; this.ring = null; g.audio.play('tear', this.x, this.z, { gain: 1.3, max: 40, clear: true }); }
  private opened(g: Game) {
    this.phase = 2; this.core!.visible = true; this.whole!.visible = false;
    const m = this.core!.getWorldPosition(new THREE.Vector3());
    g.vfx.blood(m.x, heightAt(this.x, this.z) + m.y, m.z, Math.sin(this.yaw), Math.cos(this.yaw), 2.4); g.vfx.bile(m.x, m.y, m.z, 16, 3);
    g.player.shake = Math.max(g.player.shake, 0.5);
  }
  /** Down through the boards, and the lights go with him. */
  private goUnder(g: Game) {
    this.state = 'under'; this.stateT = 0; this.path = null; this.ring = null; this.rise = null; this.twice = false; if (this.whip) this.whip.visible = false; this.hook = this.whipZ = 0;
    g.audio.cut(this); g.audio.play('splash', this.x, this.z, { gain: 1.2, max: 40, clear: true }); g.vfx.splash(this.x, 0.1, this.z, 34); g.hulkUnder(this, true);
  }
  private below(dt: number, g: Game, px: number, pz: number) {
    const D = HULK.dive, p = g.player, was = this.stateT, t = this.stateT += dt, up = D.down + D.under;
    if (t < up - D.tell) { this.sink = -D.deep * Math.min(1, t / D.down); return; }
    if (!this.rise) {
      // Behind the back, near enough to feel, never on top of anybody.
      const fx = -Math.sin(p.yaw), fz = -Math.cos(p.yaw); let best = -Infinity;
      this.rise = { x: this.x, z: this.z };
      for (let i = 0; i < 90; i++) {   // beside the tower only a few spots are open
        const a = this.dice() * Math.PI * 2, r = 3.6 + this.dice() * 1.8, q = g.level.nav.randomNear(px + Math.sin(a) * r, pz + Math.cos(a) * r, 0.4, () => this.dice());
        if (!q || floorAt(q.x, q.z) !== floorAt(px, pz) || g.sightBlocked(q.x, q.z, px, pz)) continue;
        const d = Math.hypot(q.x - px, q.z - pz), score = -(((q.x - px) * fx + (q.z - pz) * fz) / (d || 1)) - (d < 3 ? 3 : 0);
        if (score > best) { best = score; this.rise = q; }
      }
      this.x = this.rise.x; this.z = this.rise.z; g.audio.chain(this.x, this.z);
    }
    if (t < up) { if (Math.floor(t * 9) !== Math.floor(was * 9)) g.vfx.water(this.x + (this.dice() - 0.5) * 1.4, 0.15, this.z + (this.dice() - 0.5) * 1.4); return; }
    if (was < up) { this.yaw = Math.atan2(px - this.x, pz - this.z); g.audio.play('splash', this.x, this.z, { gain: 1.2, max: 40, clear: true }); g.audio.speak(this, 'roar'); g.vfx.splash(this.x, 0.1, this.z, 34); p.shake = Math.max(p.shake, 0.7); g.hulkUnder(this, false); }
    this.sink = -D.deep * (1 - Math.min(1, (t - up) / D.up));
    if (t >= up + D.up) { this.sink = 0; this.state = 'slam'; this.stateT = 0; }
  }
  /** The chain flies along the floor of the aim, and whoever it winds round is pulled in. Aside, or through it with a dodge. */
  private throwChain(dt: number, g: Game, d: number, dx: number, dz: number, px: number, pz: number, sees: boolean) {
    const D = HULK.drag, was = this.whipZ, p = g.player; this.stateT += dt;
    if (this.stateT < D.windup) { if (this.stateT < D.windup - 0.22) this.yaw = lerpAngle(this.yaw, Math.atan2(dx, dz), dt * 6); this.whipZ = 0; return; }
    if (this.hook > 0) {
      // Reeled in, never through a wall.
      this.hook -= dt; const pull = Math.max(0, d - D.to) * Math.min(1, dt / Math.max(dt, this.hook + dt)); this.yaw = lerpAngle(this.yaw, Math.atan2(dx, dz), dt * 8);
      p.pull(-dx / (d || 1) * pull, -dz / (d || 1) * pull, g.collide); this.whipZ = Math.max(0.6, d);
      if (this.hook <= 0) { this.whip!.visible = false; this.dragCd = D.every; this.state = 'swing'; this.stateT = 0.1; g.audio.speak(this, 'attack'); g.audio.swipe(this.x, this.z, HULK.swing.windup - 0.26); }
      return;
    }
    if (!was) g.audio.chain(this.x, this.z);
    this.whip!.visible = true; this.whipZ = Math.min(D.far, was + D.speed * dt);
    const fx = Math.sin(this.yaw), fz = Math.cos(this.yaw), along = dx * fx + dz * fz, side = Math.abs(dx * fz - dz * fx);
    if (sees && along > was - 0.4 && along <= this.whipZ && side < D.width && !this.dodged(g) && !g.sightBlocked(this.x, this.z, px, pz)) { g.damagePlayer(D.damage, this.x, this.z); this.hook = D.pull; g.audio.chain(p.x, p.z); return; }
    if (this.stateT > D.windup + 0.75) { this.whip!.visible = false; this.whipZ = 0; this.dragCd = D.every; this.state = 'recover'; this.spent = 'swing'; this.stateT = 0; }
  }

  // ---- the screamer -------------------------------------------------------------------
  /** She calls when she can, and otherwise stays about six to nine metres off. True if that is all for this frame. */
  private keepAway(dt: number, g: Game, sees: boolean, d: number, dx: number, dz: number): boolean {
    if (!sees) return false;
    if (this.screamCd <= 0 && d < SIGHT_RANGE * 1.6) { this.state = 'scream'; this.stateT = 0; this.path = null; g.audio.speak(this, 'roar'); return true; }
    return this.backOff(dt, g, d, dx, dz, 6, 9, 7.5, 1.15);
  }
  /** Stay between `near` and `far` metres off. False if there is nothing to do about the distance. */
  backOff(dt: number, g: Game, d: number, dx: number, dz: number, near: number, far: number, want: number, haste: number): boolean {
    if (d > far || (d < this.radius + 0.95 && this.shyT <= 0)) return false;
    if (d > near && !(this.path && this.shyT > 0)) { this.path = null; this.yaw = lerpAngle(this.yaw, Math.atan2(dx, dz), dt * 6); return true; }
    this.repathT -= dt;
    if (!this.path || this.repathT <= 0) {
      // Of a few places behind her, the one nearest to the right distance.
      let best = Infinity, x = this.x, z = this.z;
      for (let i = 0; i < 8; i++) {
        const q = g.level.nav.randomNear(this.x - dx / (d || 1) * 3, this.z - dz / (d || 1) * 3, 4, g.rnd);
        if (!q || floorAt(q.x, q.z) !== floorAt(this.x, this.z)) continue;
        const off = Math.abs(Math.hypot(q.x - this.x - dx, q.z - this.z - dz) - want);
        if (off < best) { best = off; x = q.x; z = q.z; }
      }
      this.setPath(x, z, g); this.repathT = 1.2; this.shyT = Math.max(this.shyT, 0.6);
    }
    if (this.follow(dt, this.pace * haste, g)) this.path = null;
    return true;
  }
  /** Everybody in earshot comes to this place, and for a while they come faster. */
  private callAll(g: Game) {
    for (const z of g.zombies) {
      if (z === this || z.state === 'dead' || z.giant || Math.hypot(z.x - this.x, z.z - this.z) > SCREAM.range) continue;
      z.hasteT = SCREAM.hasteT; z.investigate(this.x, this.z);
    }
  }

  // ---- the thing from the harbour --------------------------------------------------------
  /** Pick a blow for this distance. */
  private choose(d: number, g: Game): boolean {
    const start = (s: 'slam' | 'swing' | 'telegraph' | 'drag') => { this.state = s; this.stateT = 0; this.path = null; return true; };
    if (this.slamCd <= 0 && d < HULK.slam.near) { g.audio.speak(this, 'roar'); return start('slam'); }
    if (d < HULK.swing.reach - 0.4) { g.audio.speak(this, 'attack'); g.audio.swipe(this.x, this.z, HULK.swing.windup - 0.16); g.audio.chain(this.x, this.z); return start('swing'); }
    if (this.phase === 2 && this.dragCd <= 0 && d > 3 && d < HULK.drag.far - 0.5) { this.whipZ = this.hook = 0; g.audio.speak(this, 'charge'); g.audio.chain(this.x, this.z); return start('drag'); }
    if (this.chargeCd <= 0 && d > 4 && d < 11) { g.audio.speak(this, 'charge'); g.audio.chain(this.x, this.z); return start('telegraph'); }
    return false;
  }
  /** Is the player in the middle of a dodge? */
  private dodged(g: Game) { return g.player.evading; }
  /** The ring runs out along the floor and stops at walls. It strikes once, as it passes. */
  private spread(dt: number, g: Game, px: number, pz: number) {
    const q = this.ring; if (!q) return;
    const was = q.r; q.r += HULK.slam.speed * dt;
    const d = Math.hypot(px - q.x, pz - q.z);
    if (!q.hit && d > was - 0.3 && d <= Math.min(q.r + 0.2, HULK.slam.far)) {
      q.hit = true;
      if (!this.dodged(g) && !g.sightBlocked(q.x, q.z, px, pz)) g.damagePlayer(HULK.slam.damage, q.x, q.z);
    }
    if (q.r >= HULK.slam.far) { this.ring = null; return; }
    g.vfx.ring(q.x, q.z, q.r, (x, z) => !g.sightBlocked(q.x, q.z, x, z));
  }

  /** Thin and tall in a torn hospital gown, bare arms and shins, a neck too long, black hair to the waist. */
  private buildScreamer() {
    const up = this.upper, skin = mat(0x6d7565, 'grunge'), gown = mat(0x8f8b7e, 'grunge'), worn = mat(0x69665b, 'grunge'), hair = mat(0x15110f, 'grunge'), eye = mat(0x6b5f2c, 'none', DULL_EYE), dark = mat(0x1b0c0a);
    this.torso = attach(up, gown, 0.32, 0.5, 0.2, 0, 0.27, 0);
    attach(up, gown, 0.3, 0.34, 0.21, 0, 0.0, 0);
    // the skirt is torn into strips of different lengths
    for (const [x, y, z, h, a] of [[-0.09, -0.27, 0.075, 0.42, 0.06], [0.07, -0.22, 0.085, 0.34, -0.05], [0.1, -0.3, -0.07, 0.5, -0.05], [-0.07, -0.25, -0.08, 0.4, 0.07], [0.0, -0.33, 0.0, 0.46, 0]]) attach(up, y < -0.26 ? gown : worn, 0.17, h, 0.09, x, y, z, 0, 0, a);
    fine(up, mat(0x6b3a2c, 'grunge'), 0.1, 0.16, 0.012, 0.05, 0.15, 0.1, 0, 0, 0.3, cube);
    attach(up, skin, 0.25, 0.1, 0.15, 0, 0.5, 0.01);
    attach(up, skin, 0.085, 0.27, 0.09, 0, 0.6, 0.02, 0.1);
    this.head.position.set(0, 0.72, 0.045);
    this.shapeSkull(0.19, 0.28, 0.215);
    (this.skull as THREE.Mesh).material = skin;
    for (const x of [-0.05, 0.05]) { attach(this.head, dark, 0.066, 0.055, 0.03, x, 0.02, 0.095); attach(this.head, eye, 0.04, 0.026, 0.03, x, 0.02, 0.105); }
    this.jaw = new THREE.Group(); this.jaw.position.set(0, -0.06, 0.088);
    attach(this.jaw, dark, 0.09, 0.05, 0.05, 0, -0.012, 0); this.head.add(this.jaw);
    attach(this.head, hair, 0.215, 0.13, 0.24, 0, 0.1, -0.015, -0.1);
    attach(this.head, hair, 0.06, 0.3, 0.05, 0.035, 0.03, 0.115, 0, 0, 0.28);
    this.mane = new THREE.Group(); this.mane.position.set(0, 0.08, -0.05);
    attach(this.mane, hair, 0.22, 0.74, 0.08, 0, -0.33, -0.065, 0.04);
    for (const s of [-1, 1]) attach(this.mane, hair, 0.065, 0.62 + s * 0.06, 0.09, s * 0.11, -0.28, 0.05, 0, 0, s * 0.07);
    this.head.add(this.mane);

    this.hangLegs(LEGS.screamer, 0.08, 0.34);
    for (const [arm, fore, side] of [[this.armL, this.foreL, -1], [this.armR, this.foreR, 1]] as const) {
      arm.position.set(side * 0.17, 0.46, 0);
      attach(arm, gown, 0.12, 0.17, 0.13, 0, -0.05, 0);
      attach(arm, skin, 0.075, 0.38, 0.08, 0, -0.17, 0);
      attach(fore, skin, 0.066, 0.4, 0.07, 0, -0.17, 0);
      for (const f of [-1, 0, 1]) attach(fore, skin, 0.022, 0.2, 0.024, f * 0.026, -0.45, 0.01, 0, 0, f * 0.12);
    }
    for (const [leg, knee, foot] of [[this.legL, this.kneeL, this.footL], [this.legR, this.kneeR, this.footR]] as const) {
      attach(leg, skin, 0.105, 0.5, 0.12, 0, -0.21, 0);
      attach(knee, skin, 0.08, 0.5, 0.09, 0, -0.21, 0);
      attach(foot, skin, 0.085, 0.1, 0.25, 0, -0.01, 0.04, Math.PI);
    }
  }

  /** A drowned docker: a wide sou'wester and orange oilskins gone dark with sea water, one arm swollen to a club under rope and chain. */
  private buildHulk() {
    const up = this.upper, skin = mat(0x465853, 'grunge'), oil = mat(0x8f4314, 'grunge'), wet = mat(0x522911, 'grunge'), wool = mat(0x222d36, 'grunge'), rope = mat(0x9c7d42, 'grunge'), iron = mat(0x3b4043), shell = mat(0x99957f), weed = mat(0x2f4a2c, 'grunge'), boot = mat(0x16191a, 'grunge');
    const eye = mat(0x6b5f2c, 'none', DULL_EYE);
    this.torso = attach(up, wool, 0.84, 0.62, 0.48, 0, 0.42, -0.01);
    attach(up, wool, 0.6, 0.3, 0.4, 0, 0.68, -0.06, 0.2);
    attach(up, oil, 0.56, 0.46, 0.16, 0, 0.36, 0.2);
    for (const x of [-0.22, 0.22]) { attach(up, oil, 0.11, 0.46, 0.07, x, 0.6, 0.17, -0.5); attach(up, oil, 0.11, 0.6, 0.07, x * 0.8, 0.45, -0.25, 0.08); fine(up, iron, 0.07, 0.06, 0.03, x, 0.52, 0.285, 0, 0, 0, cube); }
    attach(up, wet, 0.72, 0.38, 0.52, 0, 0.1, 0);
    attach(up, wet, 0.6, 0.24, 0.44, 0, -0.06, 0);
    attach(up, rope, 0.7, 0.07, 0.53, 0, 0.13, 0, 0, 0, 0.05);
    fine(up, weed, 0.09, 0.5, 0.05, -0.27, 0.42, 0.25, 0, 0, 0.18); fine(up, weed, 0.07, 0.36, 0.05, -0.17, 0.46, 0.29, 0, 0, -0.1); attach(up, weed, 0.3, 0.09, 0.3, -0.3, 0.74, 0, 0, 0, 0.3);
    for (const [x, y, z, w] of [[0.29, 0.75, 0.06, 0.11], [0.2, 0.8, -0.02, 0.08], [0.36, 0.68, -0.07, 0.09], [-0.12, 0.62, -0.27, 0.11], [0.05, 0.52, -0.28, 0.08], [0.17, 0.17, 0.28, 0.08], [0.24, 0.24, 0.27, 0.06]]) fine(up, shell, w, w * 0.8, w, x, y, z, x * 2, 0, z * 4);

    this.shapeSkull(0.27, 0.3, 0.28); (this.skull as THREE.Mesh).material = skin;
    attach(this.head, skin, 0.25, 0.14, 0.2, 0, -0.12, 0.04);
    for (const x of [-0.065, 0.065]) attach(this.head, eye, 0.06, 0.035, 0.05, x, 0.0, 0.12);
    attach(this.head, mat(0x15100e), 0.14, 0.055, 0.05, 0, -0.11, 0.12);
    for (const x of [-0.07, 0, 0.065]) fine(this.head, weed, 0.045, 0.2 + x, 0.035, x, -0.21, 0.13, -0.1, 0, x);
    attach(this.head, oil, 0.32, 0.15, 0.34, 0, 0.13, -0.01);
    attach(this.head, oil, 0.46, 0.035, 0.44, 0, 0.075, -0.01, 0.06, 0, 0, cube); attach(this.head, wet, 0.4, 0.035, 0.26, 0, 0.0, -0.25, -0.6, 0, 0, cube);
    this.head.position.set(0, 0.83, 0.13);

    this.hangLegs(LEGS.hulk, 0.19, 0.36);
    this.armL.position.set(-0.41, 0.6, 0); this.armR.position.set(0.45, 0.6, 0);
    attach(this.armL, wool, 0.25, 0.48, 0.28, 0, -0.15, 0); attach(this.foreL, wool, 0.2, 0.2, 0.22, 0, -0.06, 0); attach(this.foreL, skin, 0.17, 0.34, 0.18, 0, -0.18, 0); attach(this.foreL, skin, 0.2, 0.2, 0.15, 0, -0.38, 0.01);
    // the arm: skin like a drowned man's, with mooring rope wound round it and the chain still on
    attach(this.armR, wool, 0.34, 0.3, 0.37, 0, -0.06, 0); attach(this.armR, skin, 0.36, 0.36, 0.38, 0, -0.22, 0);
    // `whole` is what bursts at half health, and `core` what is underneath.
    const whole = this.whole = new THREE.Group(), core = this.core = new THREE.Group(); this.foreR.add(whole, core); core.visible = false;
    attach(whole, skin, 0.42, 0.52, 0.43, 0, -0.18, 0, Math.PI); attach(this.foreR, skin, 0.36, 0.26, 0.34, 0, -0.45, 0.01); attach(this.foreR, skin, 0.13, 0.2, 0.13, -0.17, -0.42, 0.1, 0, 0, -0.4);
    for (const [y, w, a] of [[0.0, 0.42, 0.12], [-0.1, 0.45, -0.1], [-0.2, 0.47, 0.14], [-0.31, 0.46, -0.08]]) attach(whole, rope, w, 0.075, w + 0.02, 0, y, 0, a * 0.6, 0, a);
    attach(this.armR, rope, 0.41, 0.07, 0.43, 0, -0.14, 0, 0.1, 0, 0.16);
    for (const [x, y, z] of [[0.21, -0.26, 0.05], [0.18, -0.36, 0.14], [0.2, -0.13, -0.1]]) fine(this.foreR, shell, 0.1, 0.09, 0.1, x, y, z, 0, 0, 1);
    this.keys = new THREE.Group(); this.keys.position.set(0.08, -0.36, 0.2);
    for (let i = 0; i < 5; i++) attach(this.keys, iron, i % 2 ? 0.035 : 0.085, 0.11, i % 2 ? 0.085 : 0.035, 0, -0.045 - i * 0.085, 0, 0, 0, 0, cube);
    this.foreR.add(this.keys);
    for (const [y, a] of [[-0.05, 0.75], [-0.25, -0.7]]) attach(whole, iron, 0.075, 0.5, 0.05, 0, y, 0.225, 0, 0, a, cube);
    const raw = mat(0x5e1712, 'grunge'), glow = mat(0x2a120a, 'none', BOSS_EYE);
    attach(core, raw, 0.26, 0.5, 0.27, 0, -0.18, 0, Math.PI);
    for (const [x, z, ry, h] of [[-0.21, 0.05, 1.3, 0.54], [0.22, -0.02, -1.35, 0.5], [0.02, -0.22, 0.1, 0.56], [-0.17, 0.2, 0.6, 0.34], [0.19, 0.2, -0.6, 0.3]]) attach(core, skin, 0.24, h, 0.06, x * 1.25, -0.17, z * 1.25, z > 0.1 ? -0.3 : 0, ry, x * 1.2);
    for (const [x, y, z, w, h] of [[0, -0.08, 0.13, 0.17, 0.2], [0.03, -0.27, 0.12, 0.14, 0.17], [-0.11, -0.18, 0.08, 0.1, 0.24], [0.12, -0.12, 0.07, 0.09, 0.2], [0, -0.2, -0.12, 0.15, 0.26]]) attach(core, glow, w, h, 0.1, x, y, z).userData.core = true;
    // the chain at full length, along the way he faces
    const whip = this.whip = new THREE.Group(); whip.visible = false; whip.position.set(0.25, 0.75, 0.2); this.group.add(whip);
    for (let i = 0; i < 22; i++) attach(whip, iron, i % 2 ? 0.03 : 0.085, i % 2 ? 0.085 : 0.03, 0.045, 0, Math.sin(i * 0.9) * 0.05, (i + 0.5) / 22, 0, 0, 0, cube);
    for (const [leg, knee, foot] of [[this.legL, this.kneeL, this.footL], [this.legR, this.kneeR, this.footR]] as const) {
      attach(leg, wet, 0.31, 0.54, 0.36, 0, -0.18, 0);
      attach(knee, boot, 0.27, 0.5, 0.3, 0, -0.18, 0); attach(knee, wet, 0.29, 0.16, 0.32, 0, 0.0, 0);
      attach(foot, boot, 0.26, 0.2, 0.44, 0, 0.005, 0.06, Math.PI);
    }
  }

  /** She drifts with her arms hanging, folds up for breath, and then the head goes back as far as the neck allows. */
  private screamerPose(wave: number, k: number) {
    const sway = Math.sin(this.clock * 1.3 + this.id) * (1 - k);
    let open = 0.5;
    if (this.state === 'scream') {
      const t = this.stateT, out = smooth(unit((t - 0.32) / 0.2)), shake = Math.sin(t * 61) * 0.035 * out;
      open = 0.4 + 3 * out + 0.4 * Math.sin(t * 40) * out;
      this.to(ROLL, shake, 24);
      if (t < 0.32) { this.body(13, 0.5, 0, -0.08, -0.04, 0.02, 0.35); this.arms(13, -0.9, -0.9, -1.9, -1.9, 0.05, 0.05); }
      else { this.body(19, -0.3 + shake, 0, 0.0, 0.03, 0.05, -0.68 + shake * 2); this.arms(17, 0.55 + shake * 2, 0.55 - shake * 2, -0.35, -0.35, 0.75, 0.75); }
    } else if (this.state === 'attack') {
      const up = this.windingUp && this.windK < 0.81;
      this.to(ROLL, up ? -0.16 : 0.12, 14);
      // Bends away like a reed, one long arm over the hair and the other hand almost on the face, and rakes down with her mouth open.
      open = up ? 1.1 : 2.6;
      if (up) { this.body(14, -0.24, 0.5, 0, -0.08, 0.03, 0.34); this.arms(14, -1.05, -2.35, -0.3, -1.05, -0.12, 0.05); }
      else { this.body(28, 0.34, -0.5, -0.05, -0.05, 0.04, -0.2); this.arms(30, 0.35, this.windingUp ? -1.15 : -0.8, -0.6, -0.1, 0.3, -0.35); }
    } else {
      const hot = this.alerted, lean = 0.1 + 0.06 * k;
      this.to(ROLL, 0.05 * sway, 5);
      this.body(7, lean, 0.16 * wave + 0.05 * sway, -0.01, -0.03, 0, hot ? 0.02 : 0.32);
      if (this.breaking) { this.pound(1.1); return; }
      this.arms(6, -lean + 0.1 - 0.16 * wave, -lean + (hot ? -0.35 : 0.1) + 0.16 * wave, hot ? -0.3 : -0.1, hot ? -0.9 : -0.1, 0.1, 0.1);
    }
    if (this.jaw) this.jaw.scale.y += (open - this.jaw.scale.y) * Math.min(1, this.ease * 18);
  }

  /** Everything follows the heavy arm: it drags at his side, goes up slowly, and takes the whole body with it when it comes down. */
  private hulkPose(wave: number, k: number) {
    const t = this.stateT, breath = Math.sin(this.clock * 1.6) * 0.025;
    this.to(ROLL, -0.08, 7);
    if (this.state === 'swing') {
      if (t < HULK.swing.windup - 0.14) { this.body(9, -0.08, 0.55, -0.06, -0.12, 0.12, 0.1); this.arms(9, -0.3, -1.75, -0.6, -0.95, 0.2, 0.85); this.to(ROLL, -0.22, 8); }
      else { this.body(22, 0.34, -0.85, -0.14, -0.12, 0.14, -0.15); this.arms(23, 0.35, -0.85, -0.5, -0.1, 0.4, 0.25); this.to(ROLL, 0.12, 16); }   // under the eyes, or it is all that is seen
    } else if (this.state === 'slam') {
      const tremble = Math.sin(t * 50) * 0.015 * unit(t - 0.4);
      if (t < HULK.slam.windup - 0.15) { this.body(7, -0.14 + tremble, 0, 0.01, -0.08, 0.14, 0.24); this.arms(8, -2.3, -2.2 + tremble * 3, -1.35, -1.1, -0.05, -0.02); this.to(ROLL, 0, 8); }
      else { this.body(24, 0.85, 0, -0.26, -0.2, 0.16, -0.45); this.arms(26, -1.15, -1.15, -0.1, -0.05, 0.02, 0.02); this.to(ROLL, 0, 16); }
    } else if (this.state === 'tear') {
      const shake = Math.sin(t * 46) * 0.03 * unit(t / 0.5), out = t > HULK.tear.at;
      this.to(ROLL, 0.12 + shake, 12);
      if (!out) { this.body(9, 0.42 + shake, 0.3, -0.16, -0.1, 0.13, 0.1); this.arms(9, -1.25, -0.75, -1.5, -0.7, -0.25, 0.1); }
      else { this.body(12, -0.3 + shake, -0.2, -0.02, 0, 0.16, -0.5); this.arms(15, 0.4, -1.0 + shake * 3, -0.6, -0.2, 0.7, 1.15); }
    } else if (this.state === 'drag') {
      const w = HULK.drag.windup;
      if (t < w - 0.12) { this.body(9, -0.1, 0.45, -0.05, -0.1, 0.13, 0.12); this.arms(12, -1.1, -2.55 + 0.4 * Math.sin(t * 13), -0.3, -0.5, 0, 0.3 + 0.45 * Math.cos(t * 13)); }
      else if (this.hook > 0) { this.body(14, -0.2, 0.5, -0.12, 0.04, 0.16, 0); this.arms(14, -0.8, -1.0, -1.2, -0.9, 0.1, 0.4); }
      else { this.body(22, 0.45, -0.5, -0.12, -0.14, 0.13, -0.2); this.arms(24, 0.3, -1.5, -0.5, -0.05, 0.35, 0.05); }
    } else if (this.state === 'telegraph') {
      const s = smooth(unit(t / 0.6));
      this.body(12, 0.15 + 0.45 * s, 0.5 * s, -0.22 * s, -0.14 * s, 0.14, -0.35 * s); this.arms(11, -1.05 * s, 0.45 * s + 0.04 * Math.sin(t * 43) * s, -0.15, -0.5, 0.05, 0.2 + 0.95 * s);
    } else if (this.state === 'charge') {
      this.body(18, 0.62, -0.3 + 0.1 * wave, -0.1, -0.2, 0.03, -0.35); this.arms(18, -0.6 - 0.3 * wave, -1.5 + 0.1 * wave, -1.2, -0.75, 0.2, -0.05);
    } else if (this.state === 'recover') {
      const heave = Math.sin(t * 8) * 0.04;
      if (this.spent === 'slam' && this.phase === 2) { this.body(14, 0.62 + heave, 0.25, -0.24, -0.16, 0.15, -0.3); this.arms(14, -0.7, -1.15 + heave, -0.6, -0.15, 0.1, 0.3); this.to(ROLL, 0.12, 9); }
      else if (this.spent === 'slam') { this.body(t < 0.55 ? 24 : 5, t < 0.55 ? 0.88 : 0.45 + heave, 0, t < 0.55 ? -0.28 : -0.1, -0.2, 0.16, t < 0.55 ? -0.4 : -0.1); this.arms(t < 0.55 ? 24 : 6, -1.1, -1.1, -0.1, -0.08, 0.05, 0.05); this.to(ROLL, 0, 9); }
      else if (this.spent === 'swing') { const late = t > 0.3; this.body(late ? 6 : 19, 0.34 + heave, late ? -0.4 : -0.95, -0.12, -0.12, 0.13, -0.1); this.arms(late ? 6 : 19, 0.2, late ? -0.6 : -0.85, -0.5, -0.12, 0.35, late ? 0.05 : -0.1); this.to(ROLL, 0.08, 10); }
      else { this.body(9, 0.5 + heave, 0, -0.16, -0.16, 0.14, 0.1); this.arms(8, -0.5, -0.75, -0.2, -0.1, 0.15, 0.1); }
    } else {
      const hot = this.alerted, lean = 0.2 + breath + 0.04 * Math.abs(wave);
      this.body(7, lean, 0.13 * wave, -0.03, -0.08, 0.03, -lean + 0.05);
      if (this.breaking) { this.pound(1.2); return; }
      this.arms(6, -lean + (hot ? -0.45 : 0) - 0.3 * wave, -lean + 0.14 + 0.16 * wave, hot ? -0.8 : -0.3, -0.08, 0.2, 0.2);
    }
  }

  /**
   * The tenant: one crooked vertical shape. It faces +z, so its own left is +x: legR and armR
   * are the dragging foot and the hanging arm, legL and armL the stepping foot and the reach.
   */
  private buildWalker(skin: THREE.Material, name: OutfitId) {
    const up = this.upper, look: Outfit = OUTFITS[name];
    const shirt = mat(typeof look.shirt === 'number' ? look.shirt : look.shirt[this.id % look.shirt.length], 'grunge'), collar = mat(look.trim, 'grunge'), slipper = mat(look.shoe, 'grunge');
    const hips = mat(look.pants, 'grunge'), pants = look.bareLegs ? skin : hips, cuff = look.bareArms ? skin : shirt;
    const eye = mat(0x6b5f2c, 'none', DULL_EYE), mouth = mat(0x2a1512);
    // Offsets in the upper body are measured from the hips.
    up.position.y = HIP_Y;
    this.torso = attach(up, shirt, 0.6, 0.66, 0.36, 0.01, 0.37, 0, 0, 0, -0.17);
    attach(up, hips, 0.46, 0.36, 0.36, 0, 0, 0);
    fine(up, skin, 0.17, 0.2, 0.17, 0.02, 0.66, 0.02);
    attach(up, collar, 0.27, 0.13, 0.36, -0.12, 0.65, 0.03, 0.1, 0, 0.5);

    this.head.clear();
    attach(this.head, skin, 0.33, 0.35, 0.33, 0, 0, 0);
    fine(this.head, skin, 0.31, 0.08, 0.1, 0, 0.055, 0.14, 0.2);
    for (const x of [-0.075, 0.075]) attach(this.head, eye, 0.08, 0.045, 0.05, x, 0.005, 0.15);
    fine(this.head, mouth, 0.17, 0.05, 0.05, 0, -0.1, 0.125);
    this.head.position.set(0.045, 0.84, 0.06);

    // Reaching arm: long loose cuff. Hanging arm: lower shoulder, sleeve rolled into a thick band.
    this.armL.position.set(-0.27, 0.6, 0.02);
    attach(this.armL, shirt, 0.22, 0.5, 0.23, 0, -0.2, 0);
    attach(this.armL, cuff, look.bareArms ? 0.14 : 0.19, look.bareArms ? 0.24 : 0.12, look.bareArms ? 0.15 : 0.2, 0, -0.43, 0, Math.PI);
    attach(this.armL, skin, 0.13, 0.24, 0.14, 0, -0.55, 0);
    attach(this.armL, skin, 0.17, 0.2, 0.1, 0, -0.71, 0.01);
    this.armR.position.set(0.3, 0.47, 0);
    attach(this.armR, shirt, 0.21, 0.34, 0.23, 0, -0.12, 0);
    attach(this.armR, collar, 0.22, 0.11, 0.23, 0, -0.29, 0);
    attach(this.armR, skin, 0.14, 0.38, 0.15, 0, -0.46, 0.02, -0.1);
    attach(this.armR, skin, 0.16, 0.22, 0.11, 0, -0.7, 0.05, -0.15);

    for (const [leg, knee, foot, x, out] of [[this.legL, this.kneeL, this.footL, -0.12, -0.08], [this.legR, this.kneeR, this.footR, 0.14, 0.42]] as const) {
      leg.position.set(x, HIP_Y, 0);
      attach(leg, pants, 0.24, 0.54, 0.27, 0, -0.2, 0);
      knee.position.y = -THIGH;
      attach(knee, pants, 0.2, 0.46, 0.22, 0, -0.2, 0);
      foot.position.y = -SHIN;
      foot.rotation.order = 'YXZ';
      foot.rotation.y = out;
      attach(foot, slipper, 0.19, 0.15, 0.36, 0, -0.015, 0.06, Math.PI);
      knee.add(foot); leg.add(knee);
    }
    look.add?.({ up, head: this.head, armR: this.armR });
  }

  hangLegs(L: Legs, x: number, elbow: number) {
    this.hipL = -x; this.hipR = x;
    for (const [leg, knee, foot] of [[this.legL, this.kneeL, this.footL], [this.legR, this.kneeR, this.footR]] as const) {
      knee.position.y = -L.thigh; foot.position.y = -L.shin;
      knee.add(foot); leg.add(knee);
    }
    this.foreL.position.y = this.foreR.position.y = -elbow;
  }
  /** Reuse the skull made in the constructor: the head's hit test follows it. */
  shapeSkull(w: number, h: number, d: number) {
    const skull = this.head.children[0] as THREE.Mesh;
    skull.geometry = taper; skull.scale.set(w, h, d); skull.updateMatrix(); skull.matrixAutoUpdate = false;
  }

  /** Lean and forward-tipped: narrow ribs, cropped head, one bare arm and shin, a torn shirt tail, pale rubber soles. */
  private buildRunner(skin: THREE.Material, pants: THREE.Material) {
    const up = this.upper, shirt = mat(0x701f18, 'grunge'), hair = mat(0x1f1b19, 'grunge'), shoe = mat(0x1b1c20, 'grunge'), sole = mat(0x89847a, 'grunge');
    const eye = mat(0x6b5f2c, 'none', DULL_EYE);
    this.torso = attach(up, shirt, 0.42, 0.54, 0.27, 0, 0.35, 0.01);
    attach(up, pants, 0.31, 0.27, 0.26, 0, 0.03, 0);
    attach(up, shirt, 0.23, 0.28, 0.06, 0.07, 0.05, -0.125, 0.12, 0, 0.2);
    fine(up, pants, 0.27, 0.19, 0.03, 0, 0.44, -0.135, 0, 0, 0, cube);

    this.shapeSkull(0.235, 0.31, 0.28);
    attach(this.head, hair, 0.25, 0.17, 0.27, 0, 0.09, -0.05, -0.3);
    fine(this.head, skin, 0.215, 0.07, 0.09, 0, 0.05, 0.11, 0.25);
    for (const x of [-0.063, 0.063]) attach(this.head, eye, 0.06, 0.038, 0.05, x, 0.002, 0.12);
    this.head.position.set(0, 0.74, 0.06);

    this.hangLegs(LEGS.runner, 0.1, 0.32);
    for (const [arm, fore, side] of [[this.armL, this.foreL, -1], [this.armR, this.foreR, 1]] as const) {
      arm.position.set(side * 0.225, 0.52, 0);
      attach(arm, side < 0 ? shirt : skin, side < 0 ? 0.15 : 0.115, 0.4, side < 0 ? 0.16 : 0.13, 0, -0.14, 0);
      attach(fore, skin, 0.1, 0.36, 0.11, 0, -0.14, 0);
      attach(fore, skin, 0.1, 0.18, 0.07, 0, -0.36, 0.01);
    }
    for (const [leg, knee, foot] of [[this.legL, this.kneeL, this.footL], [this.legR, this.kneeR, this.footR]] as const) {
      attach(leg, pants, 0.18, 0.54, 0.21, 0, -0.2, 0);
      attach(knee, leg === this.legR ? skin : pants, 0.13, 0.5, 0.15, 0, -0.21, 0);
      attach(foot, shoe, 0.13, 0.14, 0.34, 0, 0, 0.05, Math.PI);
      attach(foot, sole, 0.125, 0.035, 0.3, 0, -0.062, 0.05, 0, 0, 0, cube);
    }
  }

  /** A wall with legs: sloped shoulders swallow the head, and one forearm is a filthy plaster cast. */
  private buildBrute(skin: THREE.Material, pants: THREE.Material) {
    const up = this.upper, shirt = mat(0x60361f, 'grunge'), cast = mat(0x918b79, 'grunge'), boot = mat(0x211d1b, 'grunge');
    const eye = mat(0x6b5f2c, 'none', DULL_EYE);
    this.torso = attach(up, shirt, 0.84, 0.66, 0.5, 0, 0.45, 0);
    attach(up, shirt, 0.56, 0.3, 0.38, 0, 0.72, -0.07, 0.2);
    attach(up, skin, 0.6, 0.36, 0.5, 0, 0.17, 0.045);
    attach(up, pants, 0.58, 0.3, 0.44, 0, 0.01, 0);

    this.shapeSkull(0.24, 0.27, 0.26);
    attach(this.head, skin, 0.22, 0.13, 0.17, 0, -0.1, 0.05);
    fine(this.head, skin, 0.23, 0.08, 0.1, 0, 0.055, 0.1, 0.25);
    for (const x of [-0.055, 0.055]) attach(this.head, eye, 0.06, 0.036, 0.05, x, 0.005, 0.107);
    this.head.position.set(0, 0.85, 0.15);

    this.hangLegs(LEGS.brute, 0.2, 0.35);
    this.armL.position.set(-0.4, 0.6, 0); this.armR.position.set(0.4, 0.6, 0);
    attach(this.armL, shirt, 0.25, 0.46, 0.28, 0.01, -0.15, 0);
    attach(this.foreL, skin, 0.18, 0.38, 0.19, 0, -0.16, 0);
    attach(this.foreL, skin, 0.18, 0.2, 0.13, 0, -0.38, 0.01);
    attach(this.armR, shirt, 0.31, 0.48, 0.34, -0.01, -0.15, 0);
    attach(this.foreR, cast, 0.29, 0.44, 0.3, 0, -0.17, 0, Math.PI);
    attach(this.foreR, skin, 0.19, 0.16, 0.17, 0, -0.42, 0.01);
    for (const [leg, knee, foot] of [[this.legL, this.kneeL, this.footL], [this.legR, this.kneeR, this.footR]] as const) {
      attach(leg, pants, 0.29, 0.52, 0.34, 0, -0.18, 0);
      attach(knee, pants, 0.23, 0.46, 0.26, 0, -0.18, 0);
      attach(foot, boot, 0.25, 0.2, 0.42, 0, 0.005, 0.06, Math.PI);
    }
  }

  /** The superintendent: navy cap, bib overalls, brown belt, and the brass keys on his right hip. */
  private buildBoss(skin: THREE.Material, layer: THREE.Material, pants: THREE.Material) {
    const up = this.upper, bib = mat(0x1f3044, 'grunge'), navy = mat(0x1c2a3a, 'grunge'), brass = mat(0xa08a48), boot = mat(0x231d18, 'grunge');
    const eye = mat(0x2a120a, 'none', BOSS_EYE);
    this.torso = attach(up, layer, 0.74, 0.64, 0.38, 0, 0.38, 0);
    attach(up, bib, 0.42, 0.44, 0.12, 0, 0.29, 0.16);
    for (const x of [-0.16, 0.16]) fine(up, bib, 0.075, 0.655, 0.41, x, 0.38, 0);
    attach(up, pants, 0.52, 0.3, 0.38, 0, 0, 0);
    attach(up, mat(0x4d3620), 0.6, 0.11, 0.42, 0, 0.09, 0);

    this.shapeSkull(0.28, 0.31, 0.29);
    fine(this.head, mat(0x3a372f, 'grunge'), 0.21, 0.07, 0.07, 0, -0.075, 0.135);
    attach(this.head, navy, 0.32, 0.17, 0.34, 0, 0.13, -0.01);
    attach(this.head, navy, 0.3, 0.035, 0.18, 0, 0.085, 0.2, 0.16, 0, 0, cube);
    for (const x of [-0.07, 0.07]) attach(this.head, eye, 0.065, 0.035, 0.03, x, 0.025, 0.135, 0, 0, 0, cube);
    this.head.position.set(0, 0.82, 0.07);

    this.keys = new THREE.Group();
    this.keys.position.set(-0.3, 0.05, 0.13);
    attach(this.keys, brass, 0.14, 0.11, 0.06, 0, -0.03, 0);
    attach(this.keys, brass, 0.06, 0.15, 0.03, -0.055, -0.12, 0.01, 0, 0, -0.5, cube);
    attach(this.keys, brass, 0.06, 0.17, 0.03, 0.03, -0.14, -0.005, 0, 0, 0.22, cube);
    up.add(this.keys);

    this.hangLegs(LEGS.boss, 0.18, 0.36);
    for (const [arm, fore, side] of [[this.armL, this.foreL, -1], [this.armR, this.foreR, 1]] as const) {
      arm.position.set(side * 0.37, 0.57, 0);
      attach(arm, layer, 0.26, 0.48, 0.29, 0, -0.15, 0);
      attach(fore, layer, 0.22, 0.13, 0.24, 0, -0.03, 0);
      attach(fore, skin, 0.18, 0.38, 0.19, 0, -0.16, 0);
      attach(fore, skin, 0.17, 0.17, 0.13, 0, -0.39, 0.01);
      for (let i = 0; i < 4; i++) fine(fore, skin, 0.036, 0.15, 0.05, (i - 1.5) * 0.042, -0.52 + Math.abs(i - 1.3) * 0.012, 0.03, -0.3, 0, (i - 1.5) * 0.07);
      fine(fore, skin, 0.045, 0.13, 0.05, -side * 0.095, -0.43, 0.05, -0.25, 0, -side * 0.5);
    }
    for (const [leg, knee, foot] of [[this.legL, this.kneeL, this.footL], [this.legR, this.kneeR, this.footR]] as const) {
      attach(leg, pants, 0.27, 0.54, 0.31, 0, -0.2, 0);
      attach(knee, pants, 0.22, 0.5, 0.25, 0, -0.2, 0);
      attach(foot, boot, 0.24, 0.2, 0.42, 0, 0.005, 0.055, Math.PI);
    }
  }

  /**
   * Put the hips at (hipY, hipZ) and bend both legs onto the ankle targets in FEET. All in upright body
   * space: the pitch of the whole group is undone, so a lunge or a flinch never drives the soles into the floor.
   */
  private stand(L: { thigh: number; shin: number }, hipY: number, hipZ: number, sway: number, spread: number) {
    // Straight legs only reach so far, so a long stride lowers the hips instead of lifting the feet.
    const long = (L.thigh + L.shin) * 0.995;
    for (const f of FEET) hipY = Math.min(hipY, f.y + Math.sqrt(Math.max(0.02, long * long - (f.z - hipZ) * (f.z - hipZ))));
    const tilt = this.group.rotation.x, c = Math.cos(tilt), s = Math.sin(tilt), y = hipY * c + hipZ * s, z = hipZ * c - hipY * s;
    this.upper.position.set(sway, y, z);
    this.bend(this.legL, this.kneeL, this.footL, L, FOOT_L, hipY, hipZ, y, z, this.hipL, sway, -spread);
    this.bend(this.legR, this.kneeR, this.footR, L, FOOT_R, hipY, hipZ, y, z, this.hipR, sway, spread);
  }
  private bend(leg: THREE.Group, knee: THREE.Group, foot: THREE.Group, L: { thigh: number; shin: number }, f: Foot, hipY: number, hipZ: number, y: number, z: number, x: number, sway: number, spread: number) {
    const drop = hipY - f.y, reach = f.z - hipZ, d = Math.min(L.thigh + L.shin - 0.002, Math.hypot(drop, reach));
    const open = Math.acos((L.thigh * L.thigh + d * d - L.shin * L.shin) / (2 * L.thigh * d));
    const fold = Math.PI - Math.acos((L.thigh * L.thigh + L.shin * L.shin - d * d) / (2 * L.thigh * L.shin));
    const swing = -Math.atan2(reach, drop) - open;
    leg.position.set(x + sway, y, z);
    leg.rotation.x = swing - this.group.rotation.x;
    leg.rotation.z = Math.atan2(spread - sway, drop * Math.cos(swing) - reach * Math.sin(swing));
    knee.rotation.x = fold;
    foot.rotation.x = f.pitch - swing - fold;
  }

  /** Right foot steps and takes the weight; the left toe scrapes up behind it, never leaving the floor. */
  private shuffle(dt: number) {
    const moving = this.walkPhase !== this.lastPhase;
    this.lastPhase = this.walkPhase; this.clock += dt;
    this.limp += ((this.limps ? 1 : 0) - this.limp) * Math.min(1, dt * 4);
    this.stride += ((moving ? 1 : 0) - this.stride) * Math.min(1, dt * 8);
    const k = this.stride, u = (this.walkPhase / (Math.PI * 2)) % 1;
    const weight = Math.sin(u * Math.PI * 2 + 0.35); // 1 = over the right foot
    // Up over each planted leg, down between steps, and lower on the bad side.
    const hip = this.hipY + 0.02 - k * (0.045 + 0.03 * Math.cos(u * Math.PI * 4 - 0.5) + 0.018 * Math.max(0, -weight)) - this.limp * (0.05 + 0.06 * k * Math.max(0, -weight));

    const RIGHT = 0.62, LEFT = 0.55, REACH = 0.34, SHORT = 0.12;
    let z: number, lift = 0, pitch = 0;
    if (u < RIGHT) {
      z = REACH - u * STRIDE;
      const heel = Math.max(0, (u / RIGHT - 0.7) / 0.3);
      pitch = heel * 0.45 - 0.28 * Math.max(0, 1 - u / 0.08);
    } else {
      const t = (u - RIGHT) / (1 - RIGHT), back = REACH - RIGHT * STRIDE;
      z = back + (REACH - back) * smooth(t);
      lift = 0.05 * Math.sin(Math.PI * t);
      pitch = 0.45 - 0.73 * t;
    }
    aimFoot(FOOT_L, this.legs, lift * k, 0.05 + (z - 0.05) * k, pitch * k);

    const trail = SHORT - (1 - LEFT) * STRIDE;
    if (u >= LEFT) { z = SHORT - (u - LEFT) * STRIDE; pitch = 0.12; }
    else {
      const t = u / LEFT;
      z = trail + (SHORT - trail) * smooth(t);
      pitch = 0.12 + 0.5 * Math.sin(Math.PI * t);
    }
    aimFoot(FOOT_R, this.legs, 0, -0.05 + (z + 0.05) * k, pitch * k);
    this.stand(this.legs, hip * Math.cos(this.group.rotation.x), hip * Math.sin(this.group.rotation.x), 0, 0);

    this.upper.rotation.set(0.05 + 0.025 * k * weight, 0.07 * k * weight, (0.045 * weight - 0.01) * k);
    this.head.rotation.set(0.1 + 0.07 * k * weight, 0, -0.22 - 0.05 * k * weight);
    if (this.limp > 0.01) { this.upper.rotation.x += this.limp * (0.2 + 0.09 * k * weight); this.upper.rotation.z += this.limp * 0.12 * (1 + k * weight); this.head.rotation.x += this.limp * 0.1; }
    if (this.was) {
      const w = WORN[this.was];
      this.upper.rotation.x += w.lean; this.upper.rotation.z += w.tilt; this.head.rotation.x -= 0.15 + w.lean * 0.8;
      this.foreL.rotation.x = -0.35; this.foreR.rotation.x = -0.18;
    }
    return weight * k;
  }

  /** Swing one pose channel towards its target like a damped spring, stable at any frame time. The first pose is taken at once. */
  to(channel: number, target: number, rate: number) {
    if (!this.posed) { this.pose[channel] = target; return; }
    const w = rate * 1.7, dt = this.ease, off = this.pose[channel] - target, pull = (this.drift[channel] + w * off) * dt, fade = Math.exp(-w * dt);
    this.drift[channel] = (this.drift[channel] - w * pull) * fade;
    this.pose[channel] = target + (off + pull) * fade;
  }
  arms(rate: number, pitchL: number, pitchR: number, elbowL: number, elbowR: number, outL: number, outR: number) {
    this.to(ARM_L, pitchL, rate); this.to(ARM_R, pitchR, rate);
    this.to(ELBOW_L, elbowL, rate); this.to(ELBOW_R, elbowR, rate);
    this.to(OUT_L, outL, rate); this.to(OUT_R, outR, rate);
  }
  body(rate: number, lean: number, twist: number, drop: number, back: number, spread: number, nod: number) {
    this.to(LEAN, lean, rate); this.to(TWIST, twist, rate); this.to(DROP, drop, rate);
    this.to(BACK, back, rate); this.to(SPREAD, spread, rate); this.to(NOD, nod, rate);
  }

  /** How far this turn of the legs carries the body, measured. Returns the turn since the last frame. */
  private gait(dt: number) {
    this.ease = dt; this.clock += dt;
    this.flinch = Math.max(0, this.flinch - dt / 0.45);
    const turn = this.walkPhase - this.lastPhase;
    if (turn > 0) {
      const covered = Math.min(3.2, Math.hypot(this.x - this.drawnX, this.z - this.drawnZ) / this.scale / turn * Math.PI * 2);
      this.span += (covered - this.span) * (this.span ? Math.min(1, dt * 12) : 1);
    }
    this.lastPhase = this.walkPhase; this.drawnX = this.x; this.drawnZ = this.z;
    this.stride += ((turn > 0 ? 1 : 0) - this.stride) * Math.min(1, dt * (this.type === 'brute' ? 6 : 9));
    return turn;
  }
  /** Legs and secondary motion shared by the Runner, the Brute and the Super; `posture` decides what the body is doing. */
  private step(L: Legs, dt: number) {
    const turn = this.gait(dt);
    const k = this.stride, u = this.walkPhase / (Math.PI * 2);
    stepFoot(FOOT_R, L, (u + 0.75) % 1, this.span);
    stepFoot(FOOT_L, L, (u + 0.25) % 1, this.span);

    // wave is 1 as the right foot lands and -1 as the left one does.
    const wave = Math.sin(this.walkPhase) * k;
    if (this.type === 'runner') this.runnerPose(wave, k);
    else if (this.type === 'brute') this.brutePose(wave, k);
    else if (this.type === 'screamer') this.screamerPose(wave, k);
    else if (this.type === 'hulk') this.hulkPose(wave, k);
    else if (this.kind) this.kind.pose(this, wave, k, dt);
    else this.bossPose(wave, k);
    this.posed = true;

    const p = this.pose, duck = this.duck, bent = p[LEAN] + duck * Math.max(0, 1.02 - p[LEAN]);
    this.group.rotation.x += p[TILT];
    const hurt = this.flinch * this.flinch * Math.min(1, (1 - this.flinch) * 6) * (this.type === 'runner' || this.type === 'screamer' ? 1 : this.type === 'brute' ? 0.6 : this.type === 'hulk' ? 0.25 : 0.4);
    for (const f of FEET) {
      // Coming to rest, the foot in the air is set down first, then the other steps up to it.
      const step = unit((f === FOOT_R) === (Math.sin(this.walkPhase) < 0) ? 2 * k - 1 : 2 * k);
      const rest = (f === FOOT_R ? 1 : -1) * (this.type === 'boss' ? 0.1 : this.type === 'screamer' ? 0.04 : 0.13) - 0.03, gap = Math.abs(f.z - rest);
      f.y = L.ankle + (f.y - L.ankle) * step + (turn > 0 ? 0 : gap * step * (1 - step) * 0.9);
      f.z = rest + (f.z - rest) * step; f.pitch *= step;
    }
    // Weight settles over the planted leg just after it lands.
    const load = Math.sin(this.walkPhase - 0.75) * k, bob = -Math.cos(this.walkPhase * 2 - (this.type === 'runner' ? 1.9 : 1.2)) * L.bob * k;
    const sway = load * (this.type === 'brute' || this.type === 'hulk' || this.type === 'bilge' ? 0.075 : this.type === 'boss' ? 0.05 : 0.02);
    this.stand(L, L.hip + p[DROP] + bob - 0.07 * hurt - 0.2 * duck * unit(1 + p[DROP] * 3), p[BACK] - 0.05 * hurt - 0.12 * duck, sway, p[SPREAD]);
    this.upper.rotation.set(bent - 0.4 * hurt, p[TWIST] + 0.4 * hurt * this.hurtSide, p[ROLL] - load * (this.type === 'brute' ? 0.09 : 0.04));
    this.head.rotation.set(p[NOD] - 0.35 * hurt - 0.35 * duck, -p[TWIST] * 0.8, load * 0.05 + 0.25 * hurt * this.hurtSide);
    // Bent under a frame, one hand feels ahead for it and the other hangs.
    this.armL.rotation.set(p[ARM_L] + 0.5 * hurt - 0.75 * duck, 0, -p[OUT_L] - 0.3 * hurt); this.armR.rotation.set(p[ARM_R] + 0.5 * hurt - 0.45 * duck, 0, p[OUT_R] + 0.3 * hurt);
    this.foreL.rotation.x = p[ELBOW_L]; this.foreR.rotation.x = p[ELBOW_R];
    if (this.whip?.visible) this.whip.scale.z = Math.max(0.05, this.whipZ - 0.2) / this.scale;
    if (this.keys) this.keys.rotation.set(-p[LEAN] * 0.7 - 0.3 * Math.abs(wave), 0, 0.3 * load);
    // The chain hangs down whatever the arm does, and the hair falls away from a head thrown back.
    if (this.keys && this.type === 'hulk') this.keys.rotation.set(-p[LEAN] - p[ARM_R] - p[ELBOW_R] + 0.25 * Math.sin(this.walkPhase) * k, 0, -p[OUT_R]);
    if (this.mane) this.mane.rotation.x = Math.max(-0.12, -0.75 * p[NOD] - 0.6 * p[LEAN]);
  }

  /** 0 to 1 while a blow is drawn back. The strike starts at about four fifths, so that it arrives as the blow lands. */
  get windK() { return this.windingUp ? 1 - this.attackT / Z_STATS[this.type].windup : 1; }

  /** A sprinter: long forward diagonal, one arm pumping, the other trailing loose behind. */
  private runnerPose(wave: number, k: number) {
    const mirror = this.id % 2 ? 1 : -1, slump = 0.05 * quirk(this.id, 2), pant = Math.sin(this.clock * 6 + this.id) * 0.03 * (1 - k);
    if (this.state === 'attack') {
      const up = this.windK < 0.8, past = !this.windingUp, shiver = up ? Math.sin(this.clock * 71) * 0.09 : 0;
      this.to(ROLL, up ? -0.14 * mirror : 0.12 * mirror, 24);
      // Rears back with one claw shaking over the head and the other snatching at the face, then rakes across. The whole body tips over the blow.
      if (up) this.body(17, -0.04, 0.6 * mirror, -0.12, -0.16, 0.08, 0.02 + shiver * 0.5); else this.body(32, 0.3, (past ? -0.6 : -0.45) * mirror, -0.08, -0.06, 0.06, -0.35);
      const claw = up ? -2.6 + shiver : past ? -0.8 : -1.15, guard = up ? -1.3 - shiver : 0.35, bent = up ? -1.0 : -0.2, other = up ? -0.45 : -0.9, wide = up ? 0.12 : -0.4, near = up ? -0.12 : 0.4;
      if (mirror > 0) this.arms(up ? 17 : 32, guard, claw, other, bent, near, wide); else this.arms(up ? 17 : 32, claw, guard, bent, other, wide, near);
      this.to(TILT, up ? -0.12 : 0.34, up ? 15 : 32);
      return;
    }
    this.to(TILT, 0, 14);
    const hot = this.alerted, lean = (hot ? 0.36 + 0.16 * k : 0.3) + slump + pant;
    this.to(ROLL, 0, 14);
    this.body(14, lean, 0.24 * wave, hot ? -0.02 * (1 - k) - 0.02 : -0.04, -0.12, 0, -lean * 0.8 + 0.06);
    if (this.breaking) { this.pound(1.1); return; }
    const pump = (hot ? 1.05 : 0.7) * wave, base = -lean + (hot ? 0.3 : 0.1);
    const trail = -lean + (hot ? 1.25 : 0.55);
    if (mirror > 0) this.arms(18, base - pump, trail + pump * 0.3, -1.75 - 0.25 * wave, -0.4 - 0.2 * wave, 0.16, 0.3);
    else this.arms(18, trail - pump * 0.3, base + pump, -0.4 + 0.2 * wave, -1.75 + 0.25 * wave, 0.3, 0.16);
  }

  /** Slow and top-heavy: the plaster arm hangs like a club, and every blow is a two-second commitment. */
  private brutePose(wave: number, k: number) {
    const slump = 0.04 * quirk(this.id, 2), breath = Math.sin(this.clock * 1.9 + this.id) * 0.025;
    if (this.state === 'attack') {
      const wind = this.windK, up = this.windingUp && wind < 0.82, sunk = !this.windingUp && this.attackT < 0.3;
      // The cast is hauled back past the hip, goes up over the head by its own weight, and comes down through the middle.
      if (up && wind < 0.24) { this.body(12, 0.12, 0.5, -0.08, -0.06, 0.08, -0.05); this.arms(12, -0.9, 0.7, -0.6, -0.3, 0.1, 0.3); this.to(ROLL, -0.14, 10); }
      else if (up) { this.body(11, -0.2, 0.42, 0.01, -0.12, 0.09, 0.2); this.arms(12, -0.75, -2.45, -0.5, -1.0, 0.1, -0.05); this.to(ROLL, -0.1, 9); }
      else if (!sunk) { this.body(23, 0.42, -0.35, -0.2, -0.16, 0.09, -0.12); this.arms(25, 0.3, -0.95, -0.6, -0.05, 0.5, -0.22); this.to(ROLL, 0.12, 20); }
      else { this.body(6, 0.22, 0.05, -0.08, -0.08, 0.07, -0.1); this.arms(6, -0.2, -0.5, -0.5, -0.3, 0.3, 0.12); this.to(ROLL, 0, 6); }
      return;
    }
    const hot = this.alerted, lean = 0.17 + slump + breath + 0.05 * Math.abs(wave);
    this.to(ROLL, 0, 8);
    this.body(8, lean, 0.2 * wave, -0.03, -0.08, 0.02, -lean + 0.12);
    if (this.breaking) { this.pound(1.4); return; }
    // The good arm gropes forward once it has seen you; the cast only swings.
    this.arms(6, (hot ? -0.75 : -lean) - 0.22 * wave, -lean + 0.05 + 0.3 * wave, hot ? -0.75 : -0.3, -0.16, 0.2, 0.16);
  }

  /** The Super: level-capped stride, a planted wind-up with both elbows behind the hips, a ramming charge, a spent slump. */
  private bossPose(wave: number, k: number) {
    const breath = Math.sin(this.clock * 2.2) * 0.02;
    this.to(ROLL, 0, 9);
    if (this.state === 'heed') {
      // The hands hang, the back comes up, and the head goes back until he looks up the stairs.
      const t = this.stateT, up = smooth(unit(t / 1.2));
      this.body(5, 0.1 - 0.16 * up + breath, 0.05 * Math.sin(t * 0.8) * up, 0.015 * up, -0.01, 0, -0.3 * up); this.arms(5, 0.03, 0.03, -0.1, -0.1, 0.08, 0.08);
    } else if (this.state === 'telegraph') {
      const t = this.stateT / CHARGE_TELEGRAPH, sink = smooth(unit((t - 0.14) / 0.5)), tremble = Math.sin(this.stateT * 47) * 0.014 * sink;
      this.body(16, -0.1 + 0.78 * sink + tremble, 0, 0.01 - 0.25 * sink, -0.02 - 0.2 * sink, 0.13, 0.05 - 0.28 * sink);
      this.arms(13, 0.05 + 0.62 * sink, 0.05 + 0.62 * sink, -0.3 - 1.25 * sink, -0.3 - 1.25 * sink, 0.25 + 0.2 * sink, 0.25 + 0.2 * sink);
    } else if (this.state === 'charge') {
      this.body(20, 0.72, 0.28 + 0.1 * wave, -0.1, -0.24, 0.02, -0.3);
      this.arms(20, -1.75 - 0.12 * wave, -1.95 + 0.12 * wave, -0.45, -0.6, 0.15, 0);
    } else if (this.state === 'recover') {
      const jolt = 0.35 * unit(1 - this.stateT / 0.2), heave = Math.sin(this.stateT * 9) * 0.045;
      this.body(10, 0.5 - jolt + heave, -0.12, -0.17, -0.16, 0.15, 0.2);
      this.arms(8, -0.5, -0.95, -0.12, -0.25, 0.12, 0.05);
      this.to(ROLL, 0.12, 8);
    } else if (this.state === 'attack') {
      const up = this.windingUp && this.windK < 0.81;
      this.to(ROLL, up ? -0.12 : 0.12, 18);
      // One hand gropes ahead while the other goes up behind his ear. Then he slaps down across.
      if (up) { this.body(14, -0.1, 0.5, -0.03, -0.12, 0.09, 0.22); this.arms(14, -0.6, -2.15, -0.8, -1.45, 0.05, 0.12); }
      else { this.body(27, 0.36, this.windingUp ? -0.42 : -0.55, -0.12, -0.14, 0.09, -0.1); this.arms(29, 0.2, -1.05, -0.9, -0.15, 0.35, -0.3); }
    } else {
      const hot = this.alerted, lean = 0.12 + breath;
      this.body(9, lean, 0.15 * wave, -0.02, -0.06, 0.02, -lean + 0.1);
      if (this.breaking) { this.pound(1.2); return; }
      this.arms(9, -lean + (hot ? -0.25 : 0) - 0.42 * wave, -lean + (hot ? -0.25 : 0) + 0.42 * wave, hot ? -0.75 : -0.3, hot ? -0.75 : -0.3, 0.16, 0.16);
    }
  }

  /** Beat on a barricade, one fist after the other. */
  pound(high: number) {
    const f = Math.sin(this.clock * 12 + this.id) * 0.6;
    this.arms(24, -high - 0.7 - f, -high - 0.7 + f, -0.7 + f * 0.5, -0.7 - f * 0.5, 0.12, 0.12);
  }

  /** The body goes limp: legs give, it lands within half a second, and whatever is lowest rests on the floor. */
  private fall(dt: number) {
    if (this.kind?.low) { topple(this, Math.min(1, dt * (2 + 26 * this.deadT))); this.rest(); return; }
    const t = this.deadT, g = this.group, side = this.hurtSide, heavy = this.type === 'brute' || this.type === 'bilge' || this.giant;
    const kneel = heavy && t < 0.27, rate = Math.min(1, dt * (kneel ? 9 : heavy ? 26 * t : 1.5 + 27 * t));
    g.rotation.x += -g.rotation.x * rate;
    if (this.type === 'walker') {
      limp(this.upper, rate, -1.5, 0.12, 0); limp(this.head, rate, -0.05, 0.5, -0.3);
      limp(this.armL, rate, -0.05, 0, -0.75); limp(this.armR, rate, 0.1, 0, 0.45);
      limp(this.legL, rate, -1.95, 0, -0.12); limp(this.kneeL, rate, 0.85); limp(this.legR, rate, -1.52, 0, 0.16); limp(this.kneeR, rate, 0.08);
      limp(this.footL, rate, 0.3, this.footL.rotation.y, 0); limp(this.footR, rate, 0.35, this.footR.rotation.y, 0);
    } else if (kneel) {
      limp(this.upper, rate, 0.25, 0, 0.08 * side); limp(this.head, rate, 0.45, 0, 0.1);
      limp(this.legL, rate, 0.05, 0, -0.1); limp(this.kneeL, rate, 1.75); limp(this.legR, rate, -0.1, 0, 0.1); limp(this.kneeR, rate, 1.75);
      limp(this.footL, rate, 1); limp(this.footR, rate, 1);
      limp(this.armL, rate, 0.1, 0, -0.25); limp(this.armR, rate, 0.1, 0, 0.25); limp(this.foreL, rate, -0.2); limp(this.foreR, rate, -0.2);
    } else {
      // Everyone else pitches onto the face: the Runner with his momentum, the big ones from their knees.
      const flat = heavy ? 1.72 : 1.6; // thighs slope down from a thick belly
      limp(this.upper, rate, 1.52, 0, 0.1 * side); limp(this.head, rate, -0.12, 0.7 * side, 0.1);
      limp(this.armL, rate, side > 0 ? -2.7 : 0.05, 0, side > 0 ? -0.35 : -0.5); limp(this.armR, rate, side > 0 ? 0.05 : -2.7, 0, side > 0 ? 0.5 : 0.35);
      limp(this.foreL, rate, side > 0 ? -0.1 : -0.3); limp(this.foreR, rate, side > 0 ? -0.3 : -0.1);
      limp(this.legL, rate, flat, 0, side > 0 ? -0.3 : -0.08); limp(this.kneeL, rate, 0.02); limp(this.legR, rate, flat, 0, side > 0 ? 0.08 : 0.3); limp(this.kneeR, rate, 0.02);
      limp(this.footL, rate, 1.1); limp(this.footR, rate, 1.1);
    }
    this.kind?.drop?.(this, dt);
    this.rest();
  }
  /** Let the body down until its lowest part lies on the floor. */
  private rest() {
    const g = this.group;
    g.position.set(this.x, 0, this.z);
    g.updateMatrixWorld();
    let low = Infinity;
    for (const part of this.parts) {
      if (!part.parent!.visible || part.userData.loose || part.userData.carried) continue;
      const e = part.matrixWorld.elements;
      low = Math.min(low, e[13] - (Math.abs(e[1]) + Math.abs(e[5]) + Math.abs(e[9])) * (part.geometry === taper ? 0.44 : 0.5)); // tapered blocks have cut corners
    }
    this.sink = -low;
  }

  private animate(dt: number) {
    const g = this.group;
    g.position.set(this.x, 0, this.z);
    g.rotation.y = this.yaw;
    if (this.wake > 0) this.straighten();
    if (this.type === 'walker') this.stagger(dt);
    else if (this.type === 'listener' || this.type === 'dog') { this.gait(dt); this.kind!.pose(this, Math.sin(this.walkPhase) * this.stride, this.stride, dt); }
    else this.step(LEGS[this.type], dt);
    if (this.wake > 0) this.comeRound(dt);
    if (this.state === 'rise') this.rising();
    if (this.snap > 0) { const k = this.snap * this.snap * Math.min(1, (1 - this.snap) * 9 + 0.15); this.head.rotation.x -= 0.95 * k; this.head.rotation.z += 0.3 * k * this.hurtSide; this.upper.rotation.x -= 0.12 * k; }
  }
  private stagger(dt: number) {
    const g = this.group;
    let aL = -1.35, aR = -1.35;
    if (this.state === 'attack') {
      const c = this.claw;
      if (this.windingUp) {
        // One shoulder goes back, that arm comes up over the head while the other gropes ahead, and then it falls. It arrives as the blow lands.
        const k = this.windK, on = smooth(unit(k / 0.3)), high = smooth(unit((k - 0.35) / 0.35)), hit = unit((k - 0.7) / 0.3) ** 2, mix = (a: number, b: number, h: number, d: number) => { const v = a + (b - a) * on; return v + (h - v) * high + (d - h) * hit; };
        if (k < c.k) { c.l0 = this.armL.rotation.x; c.r0 = this.armR.rotation.x; c.z0 = c.z; c.y0 = c.y; c.x0 = c.x; }
        c.k = k; aL = mix(c.l0, -1.75, -2.85, -1.3); aR = mix(c.r0, -0.1, -0.85, -0.45);
        c.z = mix(c.z0, -0.32, -0.12, 0.3); c.y = mix(c.y0, -0.16, -0.2, 0.26); c.x = mix(c.x0, -0.1, -0.14, 0.3);
      } else {
        const k = smooth(unit(1 - this.attackT / (Z_STATS[this.type].period - Z_STATS[this.type].windup)));
        c.k = 1; aL = -1.3 + 0.25 * k; aR = -0.45; c.z = 0.3 + 0.25 * k; c.y = 0.26 - 0.14 * k; c.x = 0.3 - 0.16 * k;
      }
      c.l = aL; c.after = 0.15; this.hang = aR; g.rotation.x = c.x;
    } else if (this.state === 'lunge') {
      // Back on its heels with a long breath in, arms opening, and then all of it at once.
      const t = this.stateT, k = smooth(unit(t / (LUNGE.tell - 0.1))), go = smooth(unit((t - LUNGE.tell + 0.08) / 0.16));
      g.rotation.x = -0.2 * k + 0.55 * go; aL = -1.0 - 0.9 * k + 0.35 * go; aR = -0.4 - 1.5 * k + 0.35 * go;
    } else if (this.state === 'bite') { g.rotation.x = 0.13 + 0.05 * Math.sin(this.stateT * 13); aL = -1.5; aR = -1.45; }
    else if (this.state === 'recover') { g.rotation.x = 0.42 * unit(1 - this.stateT / 0.8); aL = -0.8; aR = -0.5; } else if (this.breaking) {
      const f = Math.sin(performance.now() * 0.012 + this.id);
      aL = -1.6 + f * 0.6; aR = -1.6 - f * 0.6;
    }
    // Out of a blow that found nobody, or was broken off, the body straightens instead of snapping back.
    const c = this.claw, left = this.state === 'attack' ? 1 : (c.after = Math.max(0, c.after - dt)) / 0.15;
    if (this.state !== 'attack') { c.k = 1; if (left && this.state !== 'stagger') g.rotation.x += c.x * left; }
    const weight = this.shuffle(dt);
    this.upper.rotation.y += c.y * left;
    if (this.state === 'lunge' && this.stateT < LUNGE.tell) { this.head.rotation.x -= 0.5 * smooth(unit(this.stateT / 0.45)); this.upper.rotation.x -= 0.1; }
    else if (this.state === 'bite') { this.head.rotation.x += 0.12 + 0.22 * Math.sin(this.stateT * 15); this.head.rotation.z += 0.3 + 0.15 * Math.sin(this.stateT * 9); }
    if (this.state !== 'attack' && this.state !== 'lunge' && this.state !== 'bite' && this.state !== 'recover' && !this.breaking) {
      aL = (this.alerted ? -1.3 : -0.75) - weight * 0.12 + (this.was ? WORN[this.was].reach : 0);
      aR = 0.06 + weight * 0.1;
    }
    if (left && this.state !== 'attack') aL += (c.l - aL) * left; else if (!left) c.x = c.y = c.z = 0;
    // The hanging arm swings up into an attack instead of snapping.
    if (this.state !== 'attack') aR = this.hang += (aR - this.hang) * Math.min(1, dt * 14);
    this.armL.rotation.z = 0.06 + c.z * left; this.armR.rotation.z = this.state === 'bite' ? -0.12 : 0.2;
    if (this.state === 'lunge') { const k = smooth(unit(this.stateT / 0.4)) * (1 - 0.8 * smooth(unit((this.stateT - LUNGE.tell) / 0.15))); this.armL.rotation.z -= 0.55 * k; this.armR.rotation.z += 0.45 * k; }
    this.armL.rotation.x = aL; this.armR.rotation.x = aR;
  }
}
