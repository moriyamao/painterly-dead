import * as THREE from 'three';
import { mat, uniqueMat, boxGeo, markEnemy } from './materials';
import type { Game } from './game';
import type { Pt } from './nav';

export type ZType = 'walker' | 'runner' | 'brute' | 'boss';
export type ZState = 'wander' | 'investigate' | 'chase' | 'attack' | 'stagger' | 'dead' | 'telegraph' | 'charge' | 'recover';

export const HEAR_RANGE = 15, SIGHT_RANGE = 12, SIGHT_COS = Math.cos((35 * Math.PI) / 180);
export const BARRICADE_BREAK_T = 8;
export const Z_STATS = {
  walker: { hp: 100, speed: 1.4, dps: 10, scale: 1, radius: 0.35, windup: 0.4, period: 0.5, accent: 0x685539 },
  runner: { hp: 60, speed: 4.0, dps: 8, scale: 0.9, radius: 0.3, windup: 0.4, period: 0.5, accent: 0xa32d22 },
  brute: { hp: 205, speed: 1.1, dps: 20, scale: 1.19, radius: 0.36, windup: 0.6, period: 1.2, accent: 0xc25b20 },
  boss: { hp: 600, speed: 2.5, dps: 15, scale: 1.55, radius: 0.6, windup: 0.5, period: 0.7, accent: 0x2f4257 },
};
const CHARGE_TELEGRAPH = 1.2, CHARGE_DMG = 35, CHARGE_SPEED = 11;
/** The Super never leaves the stairwell lobby: its path targets are clamped to this rectangle. */
export const BOSS_LEASH = { minX: 26.7, maxX: 37.5, minZ: 4.4, maxZ: 15.5 };

/** Unit block with cut corners: sloped at the top, widest near it, narrowing downwards. Every Walker part uses it. */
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
const taper = taperGeo();
/** Faint, muted yellow: enough to find a Walker in the dark, far below the attack flare. */
const WALKER_EYE = 0x74642a;

// The Walker's gait. Lengths in metres at scale 1; the phase advances with distance, so planted feet do not skate.
const THIGH = 0.41, SHIN = 0.41, HIP_Y = 0.85, ANKLE_Y = 0.08, WALKER_CADENCE = 5.6;
const STRIDE = (Math.PI * 2) / WALKER_CADENCE;
const smooth = (t: number) => t * t * (3 - 2 * t);

function lerpAngle(a: number, b: number, t: number): number {
  let d = (b - a) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return a + d * Math.min(1, t);
}

let nextId = 1;
const cube = boxGeo(1, 1, 1);

/** The pose hierarchy stays off-scene. At most five draws are needed for the crowd. */
export class ZombieBatch {
  private body = new THREE.InstancedMesh(cube, markEnemy(uniqueMat(0xffffff, 'grunge')), 96 * 11);
  private eyes = new THREE.InstancedMesh(cube, markEnemy(uniqueMat(0x201008, 'none', 0xff381a)), 96 * 2);
  private flare = new THREE.InstancedMesh(cube, markEnemy(uniqueMat(0xff7755, 'none', 0xff3010, 6)), 96 * 2);
  private tapered = new THREE.InstancedMesh(taper, this.body.material, 96 * 24);
  private dull = new THREE.InstancedMesh(taper, markEnemy(uniqueMat(0x6b5f2c, 'none', WALKER_EYE)), 96 * 2);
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

  sync(zombies: Zombie[]) {
    for (const mesh of this.meshes) mesh.count = 0;
    for (const z of zombies) {
      z.group.position.x = z.x; z.group.position.z = z.z;
      z.group.updateMatrixWorld();
      const angry = z.state === 'telegraph' || z.state === 'charge' || (z.state === 'attack' && z.windingUp);
      for (const part of z.parts) {
        const own = part.geometry === taper;
        const mesh = part.material.emissive.r ? (angry ? this.flare : own ? this.dull : this.eyes) : own ? this.tapered : this.body;
        if (mesh.instanceColor) mesh.setColorAt(mesh.count, part.material.color);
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

export class Zombie {
  id = nextId++;
  hp: number; maxHp: number; speed: number; dps: number; radius: number; scale: number;
  yaw = 0; state: ZState = 'wander';
  group = new THREE.Group();
  private legL: THREE.Group; private legR: THREE.Group; private armL: THREE.Group; private armR: THREE.Group;
  private torso: THREE.Mesh; private head: THREE.Group;
  parts: THREE.Mesh<THREE.BufferGeometry, THREE.MeshLambertMaterial>[] = [];
  // Walker only. Everything above the hips, the knees and the feet; stride fades the gait in and out.
  private upper = new THREE.Group();
  private kneeL = new THREE.Group(); private kneeR = new THREE.Group();
  private footL = new THREE.Group(); private footR = new THREE.Group();
  private stride = 0; private lastPhase = 0; private hang = 0;
  private pathBuffer: Pt[] = [];
  private waypoints: Pt[] = [];
  private lodT = (this.id % 6) / 60;
  private sightT = (this.id % 5) / 60;
  private visible = false;
  private stepT = 0;
  windingUp = false;
  path: Pt[] | null = null; pathI = 0; repathT = 0;
  tx = 0; tz = 0; lastX = 0; lastZ = 0;
  stateT = 0; attackT = 0; lostT = 0; staggerT = 0; deadT = 0; wanderT = 0; groanT: number; walkPhase = 0; doorWait = 0;
  removed = false; chargeCd = 1.0; chargeDx = 0; chargeDz = 0; chargeHit = false; spawnedAdds = false;
  breaking = false;
  private tmp: Pt = { x: 0, z: 0 };

  constructor(public type: ZType, public x: number, public z: number, rnd: () => number) {
    const s = Z_STATS[type];
    this.hp = this.maxHp = s.hp; this.speed = s.speed; this.dps = s.dps; this.radius = s.radius; this.scale = s.scale;
    this.yaw = rnd() * Math.PI * 2;
    this.groanT = 2 + rnd() * 6;
    this.wanderT = rnd() * 3;

    const skin = mat(type === 'runner' ? 0x6f6450 : type === 'boss' ? 0x56603f : 0x4f6345, 'grunge');
    const shirt = mat(s.accent, 'grunge');
    const pants = mat(type === 'boss' ? 0x2a3442 : 0x2e2f33, 'grunge');
    const eyeMat = mat(0x201008, 'none', 0xff381a);
    const g = this.group;
    g.rotation.order = 'YXZ';
    const thin = type === 'runner' ? 0.82 : type === 'brute' ? 1.4 : 1;
    const limb = (w: number, h: number, d: number, m: THREE.Material, px: number, py: number) => {
      const pivot = new THREE.Group();
      pivot.position.set(px, py, 0);
      const mesh = part(w, h, d, m);
      mesh.position.y = -h / 2;
      pivot.add(mesh);
      g.add(pivot);
      return pivot;
    };
    this.legL = limb(0.19 * thin, 0.85, 0.21, pants, -0.13, 0.85);
    this.legR = limb(0.19 * thin, 0.85, 0.21, pants, 0.13, 0.85);
    this.torso = part(0.52 * thin, 0.66, 0.3, shirt);
    this.torso.position.y = 1.18;
    this.head = new THREE.Group();
    this.head.add(part(0.27, 0.29, 0.27, skin));
    this.head.position.set(0, 1.68, 0.03);
    const eyeL = part(0.06, 0.04, 0.03, eyeMat), eyeR = eyeL.clone();
    eyeL.position.set(-0.07, 0.03, 0.14); eyeR.position.set(0.07, 0.03, 0.14);
    const jaw = part(0.16, 0.05, 0.04, mat(0x4a1410));
    jaw.position.set(0, -0.09, 0.135);
    this.head.add(eyeL, eyeR, jaw);
    this.armL = limb(0.13, 0.64, 0.14, skin, -0.33 * thin, 1.46);
    this.armR = limb(0.13, 0.64, 0.14, skin, 0.33 * thin, 1.46);
    if (type === 'runner') {
      // Keep the head close to its hit volume and carry the shoulders forward.
      this.head.position.set(0, 1.61, .19);
      this.armL.position.z = this.armR.position.z = .14;
      this.armL.rotation.z = -.38;
      this.armR.rotation.z = .38;
    }
    g.add(this.torso, this.head);
    if (type === 'walker') this.buildWalker(skin, pants);
    if (type === 'boss') {
      const cap = part(0.3, 0.09, 0.36, mat(0x1c2a3a));
      cap.position.set(0, 0.19, 0.03);
      this.head.add(cap);
      const belt = part(0.56, 0.1, 0.34, mat(0x4d3620));
      belt.position.y = 0.88;
      const keys = part(0.08, 0.16, 0.06, mat(0xc9b46a));
      keys.position.set(0.24, 0.78, 0.16);
      const bib = part(0.34, 0.4, 0.32, mat(0x24384d, 'grunge'));
      bib.position.y = 1.1;
      g.add(belt, keys, bib);
    }
    g.scale.setScalar(this.scale);
    g.position.set(x, 0, z);
    g.traverse(o => { if (o instanceof THREE.Mesh) this.parts.push(o); });
    this.lastX = x; this.lastZ = z;
  }

  get alerted(): boolean {
    return this.state === 'chase' || this.state === 'attack' || this.state === 'telegraph' || this.state === 'charge' || this.state === 'recover';
  }

  investigate(x: number, z: number) {
    if (this.state === 'dead' || this.alerted) return;
    this.tx = x; this.tz = z;
    this.path = null; this.repathT = 0; this.stateT = 0;
    if (this.state !== 'stagger') this.state = 'investigate';
  }

  hit(dmg: number, g: Game): boolean {
    if (this.state === 'dead') return false;
    this.hp -= dmg;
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
      if (this.state === 'wander' || this.state === 'investigate') this.state = 'chase';
    } else {
      this.state = 'stagger'; this.staggerT = 0.45;
    }
    return false;
  }

  private toChase(g: Game) {
    this.state = 'chase'; this.lostT = 0; this.repathT = 0; this.lastX = g.player.x; this.lastZ = g.player.z;
    g.audio.groan(this.x, this.z, this.type, true);
  }

  private setPath(tx: number, tz: number, g: Game) {
    if (this.type === 'boss') {
      const L = BOSS_LEASH;
      tx = Math.max(L.minX, Math.min(L.maxX, tx)); tz = Math.max(L.minZ, Math.min(L.maxZ, tz));
    }
    this.path = g.level.nav.findPath(this.x, this.z, tx, tz, g.doorCost, this.pathBuffer, this.waypoints);
    this.pathI = 0;
  }

  private move(dx: number, dz: number, g: Game) {
    g.collide(this.x + dx, this.z + dz, this.radius, this.tmp);
    this.x = this.tmp.x; this.z = this.tmp.z;
    if (this.type === 'boss') this.keepInLobby();
  }

  keepInLobby() {
    this.x = Math.max(BOSS_LEASH.minX, Math.min(BOSS_LEASH.maxX, this.x));
    this.z = Math.max(BOSS_LEASH.minZ, Math.min(BOSS_LEASH.maxZ, this.z));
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
    this.move((dx / dl) * speed * dt, (dz / dl) * speed * dt, g);
    this.yaw = lerpAngle(this.yaw, Math.atan2(dx, dz), dt * 8);
    this.walkPhase += dt * (this.type === 'walker' ? speed * WALKER_CADENCE : 2.5 + speed * 2.2);
    this.stepT -= dt;
    if (this.stepT <= 0) {
      this.stepT = 0.85 / Math.max(1, speed);
      if ((g.player.x - this.x) ** 2 + (g.player.z - this.z) ** 2 < 144) g.audio.enemyStep(this.x, this.z);
    }
    return false;
  }

  update(dt: number, g: Game) {
    if (this.state === 'dead') {
      this.deadT += dt;
      const k = Math.min(1, this.deadT / 0.55);
      this.group.rotation.x = -k * k * Math.PI * 0.5;
      this.group.position.set(this.x, k * 0.16 * this.scale, this.z);
      if (this.deadT > 1.6) this.removed = true;
      return;
    }
    const p = g.player;
    const dx = p.x - this.x, dz = p.z - this.z;
    const d = Math.hypot(dx, dz);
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
        let inCone = alerted || d < 1.6;
        if (!inCone) inCone = (dx * Math.sin(this.yaw) + dz * Math.cos(this.yaw)) / (d || 1) > SIGHT_COS;
        if (inCone && !g.sightBlocked(this.x, this.z, p.x, p.z)) this.visible = true;
      }
    }
    const sees = !p.dead && this.visible;
    const atkRange = this.radius + 0.95;
    const stats = Z_STATS[this.type];
    this.group.rotation.x = 0;

    switch (this.state) {
      case 'stagger':
        this.staggerT -= dt;
        this.group.rotation.x = -0.35 * Math.max(0, this.staggerT / 0.45);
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
        if (this.lostT > 4 && !g.waveMode) { this.state = 'wander'; this.investigate(this.lastX, this.lastZ); break; }
        if (sees && d < atkRange) {
          this.state = 'attack'; this.windingUp = true; this.attackT = stats.windup;
          g.audio.attackCue(this.x, this.z);
          break;
        }
        if (this.type === 'boss') {
          this.chargeCd -= dt;
          if (sees && d > 3.5 && d < 13 && this.chargeCd <= 0) { this.state = 'telegraph'; this.stateT = 0; g.audio.roar(this.x, this.z); break; }
        }
        // for the first second after losing sight they still "sense" where you are
        const track = this.lostT < 1 || g.waveMode;
        const tx = track ? p.x : this.lastX, tz = track ? p.z : this.lastZ;
        this.repathT -= dt;
        if (this.repathT <= 0) { this.setPath(tx, tz, g); this.repathT = (d > 14 ? 1 : 0.35) + g.rnd() * 0.2; }
        this.follow(dt, this.speed, g);
        break;
      }
      case 'attack':
        this.yaw = lerpAngle(this.yaw, Math.atan2(dx, dz), dt * 10);
        if (p.dead || !sees || d > atkRange + 0.45) { this.state = 'chase'; this.repathT = 0; break; }
        this.attackT -= dt;
        if (this.attackT <= 1e-8) {
          if (this.windingUp) {
            if (!g.sightBlocked(this.x, this.z, p.x, p.z)) g.damagePlayer(this.dps * stats.period, this.x, this.z);
            this.attackT = stats.period - stats.windup;
          } else {
            this.attackT = stats.windup;
            g.audio.attackCue(this.x, this.z);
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
        }
        break;
      case 'charge': {
        this.stateT += dt;
        const ox = this.x, oz = this.z;
        this.move(this.chargeDx * CHARGE_SPEED * dt, this.chargeDz * CHARGE_SPEED * dt, g);
        this.walkPhase += dt * 22;
        const moved = Math.hypot(this.x - ox, this.z - oz);
        if (!this.chargeHit && Math.hypot(p.x - this.x, p.z - this.z) < this.radius + 0.85 && !g.sightBlocked(this.x, this.z, p.x, p.z)) { this.chargeHit = true; g.damagePlayer(CHARGE_DMG, this.x, this.z); }
        if (this.walkPhase % 3 < dt * 22) g.vfx.dust(this.x, 0, this.z, 2);
        if (this.stateT > 1.0 || moved < CHARGE_SPEED * dt * 0.3) { this.state = 'recover'; this.stateT = 0; this.chargeCd = 4.5; if (moved < CHARGE_SPEED * dt * 0.3) { g.audio.thud(); g.vfx.dust(this.x + this.chargeDx * 0.8, 0.6, this.z + this.chargeDz * 0.8, 22); if (d < 14) p.shake = Math.max(p.shake, 0.9 - d * 0.05); } }
        break;
      }
      case 'recover':
        this.stateT += dt;
        if (this.stateT > 0.9) { this.state = 'chase'; this.repathT = 0; }
        break;
    }

    this.groanT -= dt;
    if (this.groanT <= 0) { this.groanT = (alerted ? 2.5 : 5) + g.rnd() * 5; g.audio.groan(this.x, this.z, this.type, false); }
    this.animate(dt);
  }

  /**
   * The tenant: one crooked vertical shape. It faces +z, so its own left is +x: legR and armR
   * are the dragging foot and the hanging arm, legL and armL the stepping foot and the reach.
   */
  private buildWalker(skin: THREE.Material, pants: THREE.Material) {
    const g = this.group, up = this.upper;
    const shirt = mat(0x4a4636, 'grunge'), collar = mat(0x5d5844, 'grunge'), slipper = mat(0x77603f, 'grunge');
    const eye = mat(0x6b5f2c, 'none', WALKER_EYE), mouth = mat(0x2a1512);
    const add = (to: THREE.Object3D, m: THREE.Material, w: number, h: number, d: number, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) => {
      const mesh = part(w, h, d, m, taper);
      mesh.position.set(x, y, z);
      mesh.rotation.set(rx, ry, rz);
      mesh.updateMatrix(); mesh.matrixAutoUpdate = false; // only the joints move
      to.add(mesh);
      return mesh;
    };
    g.clear();
    for (const o of [this.head, this.armL, this.armR, this.legL, this.legR]) o.clear();

    // Offsets in the upper body are measured from the hips.
    up.position.y = HIP_Y;
    this.torso = add(up, shirt, 0.6, 0.66, 0.36, 0.01, 0.37, 0, 0, 0, -0.17);
    add(up, pants, 0.46, 0.36, 0.36, 0, 0, 0);
    add(up, skin, 0.17, 0.2, 0.17, 0.02, 0.66, 0.02);
    add(up, collar, 0.27, 0.13, 0.36, -0.12, 0.65, 0.03, 0.1, 0, 0.5);

    add(this.head, skin, 0.33, 0.35, 0.33, 0, 0, 0);
    add(this.head, skin, 0.31, 0.08, 0.1, 0, 0.055, 0.14, 0.2);
    for (const x of [-0.075, 0.075]) add(this.head, eye, 0.08, 0.045, 0.05, x, 0.005, 0.15);
    add(this.head, mouth, 0.17, 0.05, 0.05, 0, -0.1, 0.125);
    this.head.position.set(0.045, 0.84, 0.06);

    // Reaching arm: long loose cuff. Hanging arm: lower shoulder, sleeve rolled into a thick band.
    this.armL.position.set(-0.27, 0.6, 0.02);
    add(this.armL, shirt, 0.22, 0.5, 0.23, 0, -0.2, 0);
    add(this.armL, shirt, 0.19, 0.12, 0.2, 0, -0.43, 0, Math.PI);
    add(this.armL, skin, 0.13, 0.24, 0.14, 0, -0.55, 0);
    add(this.armL, skin, 0.17, 0.2, 0.1, 0, -0.71, 0.01);
    this.armR.position.set(0.3, 0.47, 0);
    add(this.armR, shirt, 0.21, 0.34, 0.23, 0, -0.12, 0);
    add(this.armR, collar, 0.22, 0.11, 0.23, 0, -0.29, 0);
    add(this.armR, skin, 0.14, 0.38, 0.15, 0, -0.46, 0.02, -0.1);
    add(this.armR, skin, 0.16, 0.22, 0.11, 0, -0.7, 0.05, -0.15);

    for (const [leg, knee, foot, x, out] of [[this.legL, this.kneeL, this.footL, -0.12, -0.08], [this.legR, this.kneeR, this.footR, 0.14, 0.42]] as const) {
      leg.position.set(x, HIP_Y, 0);
      add(leg, pants, 0.24, 0.54, 0.27, 0, -0.2, 0);
      knee.position.y = -THIGH;
      add(knee, pants, 0.2, 0.46, 0.22, 0, -0.2, 0);
      foot.position.y = -SHIN;
      foot.rotation.order = 'YXZ';
      foot.rotation.y = out;
      add(foot, slipper, 0.19, 0.15, 0.36, 0, -0.015, 0.06, Math.PI);
      knee.add(foot); leg.add(knee);
    }
    up.add(this.head, this.armL, this.armR);
    g.add(up, this.legL, this.legR);
  }

  /** Bend one leg so its sole is `lift` off the floor, `z` ahead of the hip, tipped by `pitch` (toe down is positive). */
  private placeFoot(leg: THREE.Group, knee: THREE.Group, foot: THREE.Group, hip: number, lift: number, z: number, pitch: number) {
    // A tipped foot pivots on its toe or heel, so the ankle rides up instead of the sole sinking.
    const drop = hip - ANKLE_Y - lift - Math.sin(Math.abs(pitch)) * (pitch > 0 ? 0.2 : 0.1);
    const d = Math.min(THIGH + SHIN - 0.002, Math.hypot(drop, z));
    const bend = Math.acos((THIGH * THIGH + d * d - SHIN * SHIN) / (2 * THIGH * d));
    const fold = Math.PI - Math.acos((THIGH * THIGH + SHIN * SHIN - d * d) / (2 * THIGH * SHIN));
    leg.position.y = hip;
    leg.rotation.x = -Math.atan2(z, drop) - bend;
    knee.rotation.x = fold;
    foot.rotation.x = pitch - leg.rotation.x - fold;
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
    this.placeFoot(this.legL, this.kneeL, this.footL, hip, lift * k, 0.05 + (z - 0.05) * k, pitch * k);

    const trail = SHORT - (1 - LEFT) * STRIDE;
    if (u >= LEFT) { z = SHORT - (u - LEFT) * STRIDE; pitch = 0.12; }
    else {
      const t = u / LEFT;
      z = trail + (SHORT - trail) * smooth(t);
      pitch = 0.12 + 0.5 * Math.sin(Math.PI * t);
    }
    this.placeFoot(this.legR, this.kneeR, this.footR, hip, 0, -0.05 + (z + 0.05) * k, pitch * k);

    this.upper.position.y = hip;
    this.upper.rotation.set(0.05 + 0.025 * k * weight, 0.07 * k * weight, (0.045 * weight - 0.01) * k);
    this.head.rotation.set(0.1 + 0.07 * k * weight, 0, -0.22 - 0.05 * k * weight);
    return weight * k;
  }

  private animate(dt: number) {
    const g = this.group;
    g.position.set(this.x, 0, this.z);
    g.rotation.y = this.yaw;
    const sw = Math.sin(this.walkPhase);
    this.legL.rotation.x = sw * 0.55; this.legR.rotation.x = -sw * 0.55;
    const reach = this.alerted || this.breaking ? -1.35 : -0.5;
    let aL = reach + sw * 0.15, aR = reach - sw * 0.15;
    if (this.state === 'attack') {
      const k = 1 - this.attackT / Z_STATS[this.type].windup;
      aL = aR = this.windingUp ? -1.35 - k * 1.55 : -1.5;
      g.rotation.x = this.windingUp ? -0.14 * k : 0.32;
    } else if (this.breaking) {
      const f = Math.sin(performance.now() * 0.012 + this.id);
      aL = -1.6 + f * 0.6; aR = -1.6 - f * 0.6;
    } else if (this.type === 'runner') {
      aL = -.48 - sw * 1.18;
      aR = -.48 + sw * 1.18;
      this.legL.rotation.x = sw * .78;
      this.legR.rotation.x = -sw * .78;
    }
    if (this.type === 'walker') {
      const weight = this.shuffle(dt);
      if (this.state !== 'attack' && !this.breaking) {
        aL = (this.alerted ? -1.3 : -0.75) - weight * 0.12;
        aR = 0.06 + weight * 0.1;
      }
      // The hanging arm swings up into an attack instead of snapping.
      aR = this.hang += (aR - this.hang) * Math.min(1, dt * 14);
      this.armL.rotation.z = 0.06; this.armR.rotation.z = 0.2;
    } else {
      this.torso.rotation.x = this.type === 'runner' ? .48 : .1;
      this.head.rotation.z = Math.sin(this.walkPhase * 0.5 + this.id) * 0.18;
    }
    if (this.state === 'telegraph') {
      // wind-up: hunch down, arms back, eyes flare
      const k = this.stateT / CHARGE_TELEGRAPH;
      g.rotation.x = 0.35 * k;
      aL = aR = 0.9 * k;
      g.position.y = -0.12 * k * this.scale;
    } else if (this.type === 'boss') {
      if (this.state === 'charge') { g.rotation.x = 0.4; aL = aR = -1.5; }
    }
    this.armL.rotation.x = aL; this.armR.rotation.x = aR;
  }
}
