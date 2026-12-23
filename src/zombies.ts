import * as THREE from 'three';
import { mat, uniqueMat, boxGeo, markEnemy } from './materials';
import type { Game } from './game';
import type { Pt } from './nav';
import { rayBox } from './physics';
import { bring, floorAt, heightAt, warp } from './floors';

export type ZType = 'walker' | 'runner' | 'brute' | 'boss';
export type ZState = 'wander' | 'investigate' | 'chase' | 'attack' | 'stagger' | 'dead' | 'telegraph' | 'charge' | 'recover' | 'flee';

export const HEAR_RANGE = 15, SIGHT_RANGE = 12, SIGHT_COS = Math.cos((35 * Math.PI) / 180);
export const BARRICADE_BREAK_T = 8;
export const Z_STATS = {
  walker: { hp: 100, speed: 1.4, dps: 12.5, scale: 1, radius: 0.35, windup: 0.4, period: 0.5, accent: 0x685539 },
  runner: { hp: 60, speed: 4.0, dps: 10, scale: 0.9, radius: 0.3, windup: 0.4, period: 0.5, accent: 0xa32d22 },
  brute: { hp: 205, speed: 1.1, dps: 25, scale: 1.19, radius: 0.36, windup: 0.6, period: 1.2, accent: 0xc25b20 },
  boss: { hp: 600, speed: 2.5, dps: 18, scale: 1.55, radius: 0.6, windup: 0.5, period: 0.7, accent: 0x2f4257 },
};
const CHARGE_TELEGRAPH = 1.2, CHARGE_DMG = 35, CHARGE_SPEED = 11;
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
const DULL_EYE = 0x74642a, BOSS_EYE = 0x7c3a1c;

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
const WALKER_LEGS = { thigh: THIGH, shin: SHIN, ankle: 0.085, toe: 0.19, heel: 0.075 };
/** Everyone else. The body's real travel per turn sets the stride, so soles stay put at every speed. */
const LEGS: Record<'runner' | 'brute' | 'boss', Legs> = {
  runner: { thigh: 0.44, shin: 0.44, hip: 0.86, ankle: 0.08, toe: 0.2, heel: 0.1, travel: 0.8, duty: 0.6, lead: 0.4, lift: 0.27, late: 0.95, push: 1, land: -0.1, bob: 0.025, kick: 1.5 },
  brute: { thigh: 0.4, shin: 0.4, hip: 0.85, ankle: 0.09, toe: 0.25, heel: 0.13, travel: 0.72, duty: 0.64, lead: 0.52, lift: 0.17, late: 1.7, push: 0.5, land: -0.2, bob: 0.03, kick: 1.1 },
  boss: { thigh: 0.42, shin: 0.42, hip: 0.85, ankle: 0.09, toe: 0.24, heel: 0.13, travel: 0.8, duty: 0.62, lead: 0.5, lift: 0.14, late: 1.25, push: 0.6, land: -0.22, bob: 0.025, kick: 1.1 },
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
const LEAN = 0, TWIST = 1, ROLL = 2, DROP = 3, BACK = 4, SPREAD = 5, ARM_L = 6, ARM_R = 7, ELBOW_L = 8, ELBOW_R = 9, OUT_L = 10, OUT_R = 11, NOD = 12, TILT = 13;

export function lerpAngle(a: number, b: number, t: number): number {
  let d = (b - a) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return a + d * Math.min(1, t);
}

let nextId = 1;
const cube = boxGeo(1, 1, 1);
const UNIT_BOX = { minX: -0.5, maxX: 0.5, minY: -0.5, maxY: 0.5, minZ: -0.5, maxZ: 0.5 };
const toLocal = new THREE.Matrix4(), rayO = new THREE.Vector3(), rayD = new THREE.Vector3();
/** Ray vs the drawn, rotated box of a part. The unnormalised local ray keeps distances in world units. */
function rayPart(mesh: THREE.Mesh, ox: number, oy: number, oz: number, dx: number, dy: number, dz: number): number {
  toLocal.copy(mesh.matrixWorld).invert();
  rayO.set(ox, oy, oz).applyMatrix4(toLocal);
  rayD.set(ox + dx, oy + dy, oz + dz).applyMatrix4(toLocal).sub(rayO);
  return rayBox(rayO.x, rayO.y, rayO.z, rayD.x, rayD.y, rayD.z, UNIT_BOX);
}

/** The pose hierarchy stays off-scene. At most five draws are needed for the crowd. */
export class ZombieBatch {
  private body = new THREE.InstancedMesh(cube, markEnemy(uniqueMat(0xffffff, 'grunge')), 96 * 11);
  private eyes = new THREE.InstancedMesh(cube, markEnemy(uniqueMat(0x2a120a, 'none', BOSS_EYE)), 96 * 2);
  private flare = new THREE.InstancedMesh(cube, markEnemy(uniqueMat(0xff7755, 'none', 0xff3010, 6)), 96 * 2);
  private tapered = new THREE.InstancedMesh(taper, this.body.material, 96 * 24);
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

  sync(zombies: Zombie[], eye: Pt) {
    for (const mesh of this.meshes) mesh.count = 0;
    for (const z of zombies) {
      const far = floorAt(z.x, z.z) !== floorAt(eye.x, eye.z), by = bring(eye, z);
      if (far && !by.y) continue;   // another storey, out of sight
      z.group.position.set(z.x + by.x, z.sink + heightAt(z.x, z.z) + by.y, z.z + by.z);
      z.group.updateMatrixWorld();
      const angry = z.state === 'telegraph' || z.state === 'charge' || (z.state === 'attack' && z.windingUp);
      for (let i = 0; i < z.parts.length; i++) {
        const part = z.parts[i], own = part.geometry === taper;
        const mesh = part.material.emissive.r ? (angry ? this.flare : own ? this.dull : this.eyes) : own ? this.tapered : this.body;
        if (mesh.instanceColor) mesh.setColorAt(mesh.count, z.tones[i]);
        mesh.setMatrixAt(mesh.count++, part.matrixWorld);
      }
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
  hp: number; maxHp: number; speed: number; dps: number; radius: number; scale: number;
  yaw = 0; state: ZState = 'wander';
  group = new THREE.Group();
  private legL = new THREE.Group(); private legR = new THREE.Group(); private armL = new THREE.Group(); private armR = new THREE.Group();
  private torso: THREE.Mesh; private head: THREE.Group; private skull: THREE.Mesh;
  parts: THREE.Mesh<THREE.BufferGeometry, THREE.MeshLambertMaterial>[] = [];
  tones: THREE.Color[] = [];
  // Everything above the hips, the elbows, the knees and the feet; stride fades the gait in and out.
  private upper = new THREE.Group();
  private foreL = new THREE.Group(); private foreR = new THREE.Group();
  private kneeL = new THREE.Group(); private kneeR = new THREE.Group();
  private footL = new THREE.Group(); private footR = new THREE.Group();
  private keys?: THREE.Group; private hipL = -0.12; private hipR = 0.14;
  private stride = 0; private lastPhase = 0; private hang = 0;
  // Drawing only: none of this feeds back into the simulation.
  private pose = new Float32Array(14); private drift = new Float32Array(14); private posed = false; private ease = 0;
  private clock = 0; private flinch = 0; private hurtSide = 1; private span = 0; private drawnX = 0; private drawnZ = 0;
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
  private stuckT = 0;
  /** Drawn offset of a falling body, so its lowest part rests on the floor. */
  sink = 0;
  /** 0 upright, 1 bent under a door frame. */
  duck = 0;
  path: Pt[] | null = null; pathI = 0; repathT = 0;
  tx = 0; tz = 0; lastX = 0; lastZ = 0;
  stateT = 0; attackT = 0; lostT = 0; staggerT = 0; deadT = 0; wanderT = 0; groanT: number; walkPhase = 0; doorWait = 0;
  removed = false; chargeCd = 1.0; chargeDx = 0; chargeDz = 0; chargeHit = false; spawnedAdds = false;
  breaking = false;
  private tmp: Pt = { x: 0, z: 0 }; private shift = { x: 0, y: 0, z: 0 };

  constructor(public type: ZType, public x: number, public z: number, rnd: () => number) {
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
    g.add(this.upper, this.legL, this.legR);
    if (type === 'walker') this.buildWalker(skin, pants);
    else if (type === 'runner') this.buildRunner(skin, pants);
    else if (type === 'brute') this.buildBrute(skin, pants);
    else this.buildBoss(skin, shirt, pants);
    g.scale.setScalar(this.scale);
    // Nobody is taller than the hit box allows; the crowd varies downwards. There is only one Super.
    if (type !== 'boss') g.scale.y *= 0.98 + 0.02 * quirk(this.id, 1);
    g.position.set(x, 0, z);
    g.traverse(o => {
      if (!(o instanceof THREE.Mesh)) return;
      this.parts.push(o);
      // Every garment fades a little differently on every body. Instance colours, so no new materials.
      const tone = (o.material as THREE.MeshLambertMaterial).color.clone(), n = tone.getHex() % 97;
      if (type !== 'boss' && o.material.map) {
        const warm = 0.06 * quirk(this.id, n + 100);
        tone.multiplyScalar(1 + 0.16 * quirk(this.id, n)); tone.r *= 1 + warm; tone.b *= 1 - warm;
      }
      this.tones.push(tone);
    });
    this.lastX = x; this.lastZ = z;
  }

  /** Runner only: distance to the head as drawn, or Infinity if missed or behind its own torso. */
  rayHead(ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, settled = false): number {
    if (this.type !== 'runner') return Infinity;
    if (!settled) this.settle();
    const t = rayPart(this.skull, ox, oy, oz, dx, dy, dz);
    return t < rayPart(this.torso, ox, oy, oz, dx, dy, dz) ? t : Infinity;
  }

  /** Put the drawn parts where the body is now. Once is enough for all the pellets of a shot. */
  settle() {
    this.group.position.set(this.x, this.sink, this.z);
    this.group.updateMatrixWorld();
  }

  get alerted(): boolean {
    return this.state === 'chase' || this.state === 'attack' || this.state === 'telegraph' || this.state === 'charge' || this.state === 'recover';
  }

  /** The one pink zombie: skin and clothes keep their light and dark, only the hue changes. */
  pink = false;
  paintPink() {
    this.pink = true;
    for (const t of this.tones) { const light = 0.05 + 2.9 * Math.sqrt(0.3 * t.r + 0.59 * t.g + 0.11 * t.b); t.setHex(0xe0528f).multiplyScalar(light); }
    return this;
  }

  investigate(x: number, z: number) {
    if (this.state === 'dead' || this.state === 'flee' || this.alerted) return;
    this.loose = true;
    this.tx = x; this.tz = z;
    this.path = null; this.repathT = 0; this.stateT = 0;
    if (this.state !== 'stagger') this.state = 'investigate';
  }

  /** `soft` is a steady hurt such as fire: it does not stop them in their tracks. */
  hit(dmg: number, g: Game, soft = false): boolean {
    if (this.state === 'dead') return false;
    if (this.least && this.hp - dmg <= this.least) { this.hp = this.least; this.flinch = 1; g.superFlees(); return false; }
    this.hp -= dmg; this.flinch = 1; this.hurtSide = -this.hurtSide;
    this.lastX = g.player.x; this.lastZ = g.player.z; this.lostT = 0;
    if (this.type === 'boss' && !this.spawnedAdds && this.hp <= this.maxHp / 2 && this.hp > 0) {
      this.spawnedAdds = true;
      g.bossHalfHealth(this);
    }
    if (this.hp <= 0) {
      this.hp = 0; this.state = 'dead'; this.deadT = 0; this.breaking = false;
      return true;
    }
    if (this.type === 'boss') {
      this.loose = true;
      if (this.state === 'wander' || this.state === 'investigate') this.state = 'chase';
    } else if (!soft || !this.alerted) {
      this.state = 'stagger'; this.staggerT = 0.45;
    }
    return false;
  }

  /** Knocked back by a blast, in steps short enough that no wall or door is ever crossed. */
  shove(dx: number, dz: number, g: Game) {
    for (let i = 0; i < 5; i++) this.move(dx / 5, dz / 5, g);
  }

  /** Kicked: thrown (dx, dz) over the next moments, dead or alive, and off balance for `stagger` seconds. */
  knock(dx: number, dz: number, stagger: number) {
    this.slideX = dx; this.slideZ = dz; this.slideT = 0;
    if (this.state !== 'dead') { this.state = 'stagger'; this.staggerT = stagger; }
  }
  private slideX = 0; private slideZ = 0; private slideT = 1;
  private slide(dt: number, g: Game) {
    const T = 0.24, a = 1 - this.slideT / T, b = Math.max(0, a - dt / T), k = a * a - b * b;
    this.slideT += dt;
    this.move(this.slideX * k, this.slideZ * k, g);
  }

  /** Seconds it stays alight, and time since the fire last bit. */
  burnT = 0; burnAcc = 0;
  /** Catch fire, or go on burning. True if it was not alight before. */
  ignite(seconds: number): boolean {
    const fresh = this.burnT <= 0;
    this.burnT = Math.max(this.burnT, seconds);
    if (!fresh) return false;
    this.burnAcc = 0; this.loose = true;
    if (!this.alerted && this.state !== 'flee') {
      if (this.type === 'boss') this.state = 'chase'; else { this.state = 'stagger'; this.staggerT = 0.45; }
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

  private setPath(tx: number, tz: number, g: Game) {
    if (this.type === 'boss' && !this.loose) {
      const L = BOSS_DEN;
      tx = Math.max(L.minX, Math.min(L.maxX, tx)); tz = Math.max(L.minZ, Math.min(L.maxZ, tz));
    }
    this.path = g.level.nav.findPath(this.x, this.z, tx, tz, g.doorCost, this.pathBuffer, this.waypoints);
    this.pathI = 0;
  }

  private move(dx: number, dz: number, g: Game) {
    g.collide(this.x + dx, this.z + dz, this.girth, this.tmp);
    const from = this.x;
    if (warp(this.tmp, from) && this.path) while (this.pathI < this.path.length - 1 && Math.hypot(this.path[this.pathI].x - this.tmp.x, this.path[this.pathI].z - this.tmp.z) > 20) this.pathI++;
    this.x = this.tmp.x; this.z = this.tmp.z;
  }

  /** The Super is wider than the paths are clear, so he turns a shoulder in doorways and wherever he catches on something. */
  get girth() { return this.type === 'boss' && (this.duck > 0.2 || this.stuckT > 0.2) ? 0.36 : this.radius; }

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
  private follow(dt: number, speed: number, g: Game): boolean {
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
        this.doorWait += dt;
        if (this.doorWait > 0.7) { g.setDoor(door, true); this.doorWait = 0; }
        return false;
      }
    }
    const dx = wp.x - this.x, dz = wp.z - this.z;
    const dl = Math.hypot(dx, dz);
    if (dl < 0.25) { this.pathI++; return this.pathI >= path.length; }
    const ox = this.x, oz = this.z;
    this.move((dx / dl) * speed * dt, (dz / dl) * speed * dt, g);
    if (this.type === 'boss') this.stuckT = Math.hypot(this.x - ox, this.z - oz) < speed * dt * 0.5 ? Math.min(1, this.stuckT + dt) : Math.max(0, this.stuckT - dt * 0.5);
    this.yaw = lerpAngle(this.yaw, Math.atan2(dx, dz), dt * 8);
    this.stepAhead(dt, this.type === 'walker' ? speed * WALKER_CADENCE : 2.5 + speed * 2.2, g);
    return false;
  }

  /** Advance the gait and sound each foot as the drawn leg lands: legR leads at a quarter turn, legL at three. */
  private stepAhead(dt: number, rate: number, g: Game) {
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

  update(dt: number, g: Game) {
    if (this.slideT < 0.24) this.slide(dt, g);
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
      this.fall(dt);
      if (this.deadT > 1.6) this.removed = true;
      return;
    }
    // Someone just across a stair landing is seen, and hit, as if beside us.
    const p = g.player, by = bring(p, this, this.shift), px = p.x - by.x, pz = p.z - by.z;
    const dx = px - this.x, dz = pz - this.z;
    const d = Math.hypot(dx, dz);
    // Nobody wanders on a storey the player cannot see.
    if (this.state === 'wander' && this.type !== 'boss' && floorAt(this.x, this.z) !== g.storey) return;
    if (d > 14 && this.type !== 'boss' && !this.breaking) {
      this.lodT += dt;
      if (this.lodT < 0.1 - 1e-8) return;
      dt = this.lodT;
      this.lodT = 0;
    }
    const alerted = this.alerted;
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
    const sees = !p.dead && this.visible;
    const atkRange = this.radius + 0.95;
    const stats = Z_STATS[this.type];
    this.group.rotation.x = 0;
    if (this.type === 'boss') this.duck += (this.frameAhead(g) - this.duck) * Math.min(1, dt * (this.state === 'charge' ? 25 : 10));

    switch (this.state) {
      case 'stagger':
        this.staggerT -= dt;
        this.group.rotation.x = -0.35 * unit(this.staggerT / 0.45);
        if (this.staggerT <= 0) { this.state = 'chase'; this.lostT = 0; this.repathT = 0; }
        break;
      case 'wander':
        if (sees) { this.toChase(g); break; }
        this.wanderT -= dt;
        if (this.wanderT <= 0) {
          this.wanderT = 4 + g.rnd() * 5;
          const t = g.level.nav.randomNear(this.x, this.z, 5, g.rnd);
          if (t) this.setPath(t.x, t.z, g);
        }
        this.follow(dt, this.speed * 0.45, g);
        break;
      case 'investigate': {
        if (sees) { this.toChase(g); break; }
        this.repathT -= dt;
        if (this.repathT <= 0) { this.setPath(this.tx, this.tz, g); this.repathT = 1.5; }
        const arrived = this.follow(dt, this.speed * (this.type === 'walker' ? 1 : 0.7), g) || Math.hypot(this.tx - this.x, this.tz - this.z) < 1;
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
        if (this.lostT > 4 && !g.waveMode && this.type !== 'boss') { this.state = 'wander'; this.investigate(this.lastX, this.lastZ); break; }
        if (sees && d < atkRange) {
          this.state = 'attack'; this.windingUp = true; this.attackT = stats.windup;
          this.windUpSound(g);
          break;
        }
        if (this.type === 'boss') {
          this.chargeCd -= dt;
          if (sees && d > 3.5 && d < 13 && this.chargeCd <= 0) { this.state = 'telegraph'; this.stateT = 0; g.audio.windUp(this); break; }
        }
        // for the first second after losing sight they still "sense" where you are; The Super always does
        const track = this.lostT < 1 || g.waveMode || this.type === 'boss';
        const tx = track ? p.x : this.lastX, tz = track ? p.z : this.lastZ;
        this.repathT -= dt;
        if (this.repathT <= 0) { this.setPath(tx, tz, g); this.repathT = (d > 60 ? 2.2 : d > 14 ? 1 : 0.35) + g.rnd() * 0.2; }
        this.follow(dt, this.speed, g);
        break;
      }
      case 'attack':
        this.yaw = lerpAngle(this.yaw, Math.atan2(dx, dz), dt * 10);
        if (p.dead || !sees || d > atkRange + 0.45) { this.state = 'chase'; this.repathT = 0; break; }
        this.attackT -= dt;
        if (this.attackT <= 1e-8) {
          if (this.windingUp) {
            if (!g.sightBlocked(this.x, this.z, px, pz)) g.damagePlayer(this.dps * stats.period, this.x, this.z);
            this.attackT = stats.period - stats.windup;
          } else {
            this.attackT = stats.windup;
            this.windUpSound(g);
          }
          this.windingUp = !this.windingUp;
        }
        break;
      case 'telegraph':
        this.yaw = lerpAngle(this.yaw, Math.atan2(dx, dz), dt * 6);
        this.stateT += dt;
        if (this.stateT >= CHARGE_TELEGRAPH) {
          this.chargeDx = dx / (d || 1); this.chargeDz = dz / (d || 1);
          this.yaw = Math.atan2(dx, dz);
          this.state = 'charge'; this.stateT = 0; this.chargeHit = false;
          g.audio.speak(this, 'charge');
        }
        break;
      case 'charge': {
        this.stateT += dt;
        const ox = this.x, oz = this.z;
        this.move(this.chargeDx * CHARGE_SPEED * dt, this.chargeDz * CHARGE_SPEED * dt, g);
        this.stepAhead(dt, 22, g);
        const moved = Math.hypot(this.x - ox, this.z - oz);
        if (!this.chargeHit && Math.hypot(px - this.x, pz - this.z) < this.radius + 0.85 && !g.sightBlocked(this.x, this.z, px, pz)) { this.chargeHit = true; g.damagePlayer(CHARGE_DMG, this.x, this.z); }
        if (this.walkPhase % 3 < dt * 22) g.vfx.dust(this.x, 0, this.z, 2);
        if (this.stateT > 1.0 || moved < CHARGE_SPEED * dt * 0.3) { this.state = 'recover'; this.stateT = 0; this.chargeCd = 4.5; if (moved < CHARGE_SPEED * dt * 0.3) { g.audio.thud(); g.vfx.dust(this.x + this.chargeDx * 0.8, 0.6, this.z + this.chargeDz * 0.8, 22); if (d < 14) p.shake = Math.max(p.shake, 0.9 - d * 0.05); } }
        break;
      }
      case 'flee':
        this.repathT -= dt;
        if (this.repathT <= 0) { this.setPath(this.tx, this.tz, g); this.repathT = 0.8; }
        this.follow(dt, 6.2, g);
        break;
      case 'recover':
        this.stateT += dt;
        if (this.stateT > 0.9) { this.state = 'chase'; this.repathT = 0; }
        break;
    }

    this.groanT -= dt;
    if (this.groanT <= 0) this.groanT = (alerted ? 2.5 : 5) + g.rnd() * 5; // silent now, but the draw keeps seeded runs identical
    this.voiceT -= dt;
    if (this.voiceT <= 0) this.voiceT = g.audio.murmur(this, this.breaking ? 'attack' : alerted ? 'chase' : 'idle');
    this.animate(dt);
  }

  /**
   * The tenant: one crooked vertical shape. It faces +z, so its own left is +x: legR and armR
   * are the dragging foot and the hanging arm, legL and armL the stepping foot and the reach.
   */
  private buildWalker(skin: THREE.Material, pants: THREE.Material) {
    const up = this.upper;
    const shirt = mat(0x4a4636, 'grunge'), collar = mat(0x5d5844, 'grunge'), slipper = mat(0x77603f, 'grunge');
    const eye = mat(0x6b5f2c, 'none', DULL_EYE), mouth = mat(0x2a1512);
    // Offsets in the upper body are measured from the hips.
    up.position.y = HIP_Y;
    this.torso = attach(up, shirt, 0.6, 0.66, 0.36, 0.01, 0.37, 0, 0, 0, -0.17);
    attach(up, pants, 0.46, 0.36, 0.36, 0, 0, 0);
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
    attach(this.armL, shirt, 0.19, 0.12, 0.2, 0, -0.43, 0, Math.PI);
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
  }

  private hangLegs(L: Legs, x: number, elbow: number) {
    this.hipL = -x; this.hipR = x;
    for (const [leg, knee, foot] of [[this.legL, this.kneeL, this.footL], [this.legR, this.kneeR, this.footR]] as const) {
      knee.position.y = -L.thigh; foot.position.y = -L.shin;
      knee.add(foot); leg.add(knee);
    }
    this.foreL.position.y = this.foreR.position.y = -elbow;
  }
  /** Reuse the skull made in the constructor: the head's hit test follows it. */
  private shapeSkull(w: number, h: number, d: number) {
    const skull = this.head.children[0] as THREE.Mesh;
    skull.geometry = taper; skull.scale.set(w, h, d); skull.updateMatrix(); skull.matrixAutoUpdate = false;
  }

  /** Lean and forward-tipped: narrow ribs, cropped head, one bare arm and shin, a torn shirt tail, pale rubber soles. */
  private buildRunner(skin: THREE.Material, pants: THREE.Material) {
    const up = this.upper, shirt = mat(0x701f18, 'grunge'), hair = mat(0x1f1b19, 'grunge'), shoe = mat(0x1b1c20, 'grunge'), sole = mat(0x89847a, 'grunge');
    const eye = mat(0x6b5f2c, 'none', DULL_EYE);
    this.torso = attach(up, shirt, 0.42, 0.54, 0.27, 0, 0.35, 0.01);
    attach(up, pants, 0.31, 0.27, 0.26, 0, 0.03, 0);
    attach(up, shirt, 0.23, 0.34, 0.07, 0.07, 0.02, -0.15, 0.5, 0, 0.2);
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
      attach(fore, skin, 0.2, 0.2, 0.18, 0, -0.39, 0.01);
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
    this.lastPhase = this.walkPhase;
    this.stride += ((moving ? 1 : 0) - this.stride) * Math.min(1, dt * 8);
    const k = this.stride, u = (this.walkPhase / (Math.PI * 2)) % 1;
    const weight = Math.sin(u * Math.PI * 2 + 0.35); // 1 = over the right foot
    // Up over each planted leg, down between steps, and lower on the bad side.
    const hip = HIP_Y + 0.02 - k * (0.045 + 0.03 * Math.cos(u * Math.PI * 4 - 0.5) + 0.018 * Math.max(0, -weight));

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
    aimFoot(FOOT_L, WALKER_LEGS, lift * k, 0.05 + (z - 0.05) * k, pitch * k);

    const trail = SHORT - (1 - LEFT) * STRIDE;
    if (u >= LEFT) { z = SHORT - (u - LEFT) * STRIDE; pitch = 0.12; }
    else {
      const t = u / LEFT;
      z = trail + (SHORT - trail) * smooth(t);
      pitch = 0.12 + 0.5 * Math.sin(Math.PI * t);
    }
    aimFoot(FOOT_R, WALKER_LEGS, 0, -0.05 + (z + 0.05) * k, pitch * k);
    this.stand(WALKER_LEGS, hip * Math.cos(this.group.rotation.x), hip * Math.sin(this.group.rotation.x), 0, 0);

    this.upper.rotation.set(0.05 + 0.025 * k * weight, 0.07 * k * weight, (0.045 * weight - 0.01) * k);
    this.head.rotation.set(0.1 + 0.07 * k * weight, 0, -0.22 - 0.05 * k * weight);
    return weight * k;
  }

  /** Swing one pose channel towards its target like a damped spring, stable at any frame time. The first pose is taken at once. */
  private to(channel: number, target: number, rate: number) {
    if (!this.posed) { this.pose[channel] = target; return; }
    const w = rate * 1.7, dt = this.ease, off = this.pose[channel] - target, pull = (this.drift[channel] + w * off) * dt, fade = Math.exp(-w * dt);
    this.drift[channel] = (this.drift[channel] - w * pull) * fade;
    this.pose[channel] = target + (off + pull) * fade;
  }
  private arms(rate: number, pitchL: number, pitchR: number, elbowL: number, elbowR: number, outL: number, outR: number) {
    this.to(ARM_L, pitchL, rate); this.to(ARM_R, pitchR, rate);
    this.to(ELBOW_L, elbowL, rate); this.to(ELBOW_R, elbowR, rate);
    this.to(OUT_L, outL, rate); this.to(OUT_R, outR, rate);
  }
  private body(rate: number, lean: number, twist: number, drop: number, back: number, spread: number, nod: number) {
    this.to(LEAN, lean, rate); this.to(TWIST, twist, rate); this.to(DROP, drop, rate);
    this.to(BACK, back, rate); this.to(SPREAD, spread, rate); this.to(NOD, nod, rate);
  }

  /** Legs and secondary motion shared by the Runner, the Brute and the Super; `posture` decides what the body is doing. */
  private step(L: Legs, dt: number) {
    this.ease = dt; this.clock += dt;
    this.flinch = Math.max(0, this.flinch - dt / 0.45);
    const turn = this.walkPhase - this.lastPhase;
    if (turn > 0) {
      const covered = Math.min(3.2, Math.hypot(this.x - this.drawnX, this.z - this.drawnZ) / this.scale / turn * Math.PI * 2);
      this.span += (covered - this.span) * (this.span ? Math.min(1, dt * 12) : 1);
    }
    this.lastPhase = this.walkPhase; this.drawnX = this.x; this.drawnZ = this.z;
    this.stride += ((turn > 0 ? 1 : 0) - this.stride) * Math.min(1, dt * (this.type === 'brute' ? 6 : 9));
    const k = this.stride, u = this.walkPhase / (Math.PI * 2);
    stepFoot(FOOT_R, L, (u + 0.75) % 1, this.span);
    stepFoot(FOOT_L, L, (u + 0.25) % 1, this.span);

    // wave is 1 as the right foot lands and -1 as the left one does.
    const wave = Math.sin(this.walkPhase) * k;
    if (this.type === 'runner') this.runnerPose(wave, k);
    else if (this.type === 'brute') this.brutePose(wave, k);
    else this.bossPose(wave, k);
    this.posed = true;

    const p = this.pose, duck = this.duck, bent = p[LEAN] + duck * Math.max(0, 1.02 - p[LEAN]);
    this.group.rotation.x += p[TILT];
    const hurt = this.flinch * this.flinch * Math.min(1, (1 - this.flinch) * 6) * (this.type === 'runner' ? 1 : this.type === 'brute' ? 0.6 : 0.4);
    for (const f of FEET) {
      // Coming to rest, the foot in the air is set down first, then the other steps up to it.
      const step = unit((f === FOOT_R) === (Math.sin(this.walkPhase) < 0) ? 2 * k - 1 : 2 * k);
      const rest = (f === FOOT_R ? 1 : -1) * (this.type === 'boss' ? 0.1 : 0.13) - 0.03, gap = Math.abs(f.z - rest);
      f.y = L.ankle + (f.y - L.ankle) * step + (turn > 0 ? 0 : gap * step * (1 - step) * 0.9);
      f.z = rest + (f.z - rest) * step; f.pitch *= step;
    }
    // Weight settles over the planted leg just after it lands.
    const load = Math.sin(this.walkPhase - 0.75) * k, bob = -Math.cos(this.walkPhase * 2 - (this.type === 'runner' ? 1.9 : 1.2)) * L.bob * k;
    const sway = load * (this.type === 'brute' ? 0.075 : this.type === 'boss' ? 0.05 : 0.02);
    this.stand(L, L.hip + p[DROP] + bob - 0.07 * hurt - 0.2 * duck * unit(1 + p[DROP] * 3), p[BACK] - 0.05 * hurt - 0.12 * duck, sway, p[SPREAD]);
    this.upper.rotation.set(bent - 0.4 * hurt, p[TWIST] + 0.4 * hurt * this.hurtSide, p[ROLL] - load * (this.type === 'brute' ? 0.09 : 0.04));
    this.head.rotation.set(p[NOD] - 0.35 * hurt - 0.35 * duck, -p[TWIST] * 0.8, load * 0.05 + 0.25 * hurt * this.hurtSide);
    // Bent under a frame, one hand feels ahead for it and the other hangs.
    this.armL.rotation.set(p[ARM_L] + 0.5 * hurt - 0.75 * duck, 0, -p[OUT_L] - 0.3 * hurt); this.armR.rotation.set(p[ARM_R] + 0.5 * hurt - 0.45 * duck, 0, p[OUT_R] + 0.3 * hurt);
    this.foreL.rotation.x = p[ELBOW_L]; this.foreR.rotation.x = p[ELBOW_R];
    if (this.keys) this.keys.rotation.set(-p[LEAN] * 0.7 - 0.3 * Math.abs(wave), 0, 0.3 * load);
  }

  /** 0 to 1 while the claws go up; past 0.62 they are already coming down, so the blow is drawn as it lands. */
  private get windK() { return this.windingUp ? 1 - this.attackT / Z_STATS[this.type].windup : 1; }

  /** A sprinter: long forward diagonal, one arm pumping, the other trailing loose behind. */
  private runnerPose(wave: number, k: number) {
    const mirror = this.id % 2 ? 1 : -1, slump = 0.05 * quirk(this.id, 2), pant = Math.sin(this.clock * 6 + this.id) * 0.03 * (1 - k);
    if (this.state === 'attack') {
      const up = this.windK < 0.62;
      this.to(ROLL, up ? -0.12 * mirror : 0.1 * mirror, 20);
      // Coil, then rake with the leading claw. The whole body tips over the blow.
      if (up) this.body(15, 0.12, 0.45 * mirror, -0.13, -0.1, 0.06, -0.05); else this.body(23, 0.3, -0.35 * mirror, -0.08, -0.06, 0.06, -0.35);
      const claw = up ? -2.75 : -1.15, guard = up ? -1.25 : -0.1, bent = up ? -1.0 : -0.25, other = up ? -1.2 : -0.7;
      if (mirror > 0) this.arms(up ? 15 : 23, guard, claw, other, bent, 0.25, 0.3); else this.arms(up ? 15 : 23, claw, guard, bent, other, 0.3, 0.25);
      this.to(TILT, up ? -0.1 : 0.34, up ? 15 : 24);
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
      const wind = this.windK, up = this.windingUp && wind < 0.66, sunk = !this.windingUp && this.attackT < 0.3;
      if (up) { this.body(9, -0.2, -0.3, 0, -0.02, 0.07, 0.16); this.arms(9, -0.9, -2.9, -0.9, -0.6, 0.35, 0.12); this.to(ROLL, 0.12, 9); }
      else if (!sunk) { this.body(15, 0.4, 0.3, -0.2, -0.16, 0.09, -0.12); this.arms(16, 0.3, -1.0, -0.6, -0.05, 0.5, 0); this.to(ROLL, -0.1, 20); }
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
    if (this.state === 'telegraph') {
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
      const up = this.windingUp && this.windK < 0.64;
      this.to(ROLL, up ? 0.1 : -0.12, 18);
      if (up) { this.body(12, -0.1, -0.5, 0, -0.04, 0.07, 0.1); this.arms(12, -0.8, -2.5, -1.2, -1.2, 0.2, 0.35); }
      else { this.body(18, 0.36, 0.4, -0.12, -0.14, 0.09, -0.1); this.arms(19, 0.2, -1.25, -0.9, -0.2, 0.35, -0.05); }
    } else {
      const hot = this.alerted, lean = 0.12 + breath;
      this.body(9, lean, 0.15 * wave, -0.02, -0.06, 0.02, -lean + 0.1);
      if (this.breaking) { this.pound(1.2); return; }
      this.arms(9, -lean + (hot ? -0.25 : 0) - 0.42 * wave, -lean + (hot ? -0.25 : 0) + 0.42 * wave, hot ? -0.75 : -0.3, hot ? -0.75 : -0.3, 0.16, 0.16);
    }
  }

  /** Beat on a barricade, one fist after the other. */
  private pound(high: number) {
    const f = Math.sin(this.clock * 12 + this.id) * 0.6;
    this.arms(24, -high - 0.7 - f, -high - 0.7 + f, -0.7 + f * 0.5, -0.7 - f * 0.5, 0.12, 0.12);
  }

  /** The body goes limp: legs give, it lands within half a second, and whatever is lowest rests on the floor. */
  private fall(dt: number) {
    const t = this.deadT, g = this.group, side = this.hurtSide, heavy = this.type === 'brute' || this.type === 'boss';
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
    g.position.set(this.x, 0, this.z);
    g.updateMatrixWorld();
    let low = Infinity;
    for (const part of this.parts) {
      const e = part.matrixWorld.elements;
      low = Math.min(low, e[13] - (Math.abs(e[1]) + Math.abs(e[5]) + Math.abs(e[9])) * (part.geometry === taper ? 0.44 : 0.5)); // tapered blocks have cut corners
    }
    this.sink = -low;
  }

  private animate(dt: number) {
    const g = this.group;
    g.position.set(this.x, 0, this.z);
    g.rotation.y = this.yaw;
    if (this.type !== 'walker') { this.step(LEGS[this.type], dt); return; }
    let aL = -1.35, aR = -1.35;
    if (this.state === 'attack') {
      const k = 1 - this.attackT / Z_STATS[this.type].windup;
      aL = aR = this.windingUp ? -1.35 - k * 1.55 : -1.5;
      g.rotation.x = this.windingUp ? -0.14 * k : 0.32;
    } else if (this.breaking) {
      const f = Math.sin(performance.now() * 0.012 + this.id);
      aL = -1.6 + f * 0.6; aR = -1.6 - f * 0.6;
    }
    const weight = this.shuffle(dt);
    if (this.state !== 'attack' && !this.breaking) {
      aL = (this.alerted ? -1.3 : -0.75) - weight * 0.12;
      aR = 0.06 + weight * 0.1;
    }
    // The hanging arm swings up into an attack instead of snapping.
    aR = this.hang += (aR - this.hang) * Math.min(1, dt * 14);
    this.armL.rotation.z = 0.06; this.armR.rotation.z = 0.2;
    this.armL.rotation.x = aL; this.armR.rotation.x = aR;
  }
}
