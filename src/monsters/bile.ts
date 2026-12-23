import * as THREE from 'three';
import { mat } from '../materials';
import { heightAt } from '../floors';
import type { Game } from '../game';
import { SPIT } from './bilge';

interface Glob { x: number; y: number; z: number; vx: number; vy: number; vz: number; t: number; mesh: THREE.Mesh }
interface Pool { x: number; z: number; t: number; mesh: THREE.Mesh }
const G = 9.8, ball = new THREE.IcosahedronGeometry(1, 0), disc = new THREE.CylinderGeometry(1, 1.06, 0.03, 11);

/** What the bilge throws up: in the air, and then on the floor, where it holds on to shoes. */
export class Bile {
  globs: Glob[] = []; pools: Pool[] = [];
  private spareGlobs: THREE.Mesh[] = []; private sparePools: THREE.Mesh[] = [];
  constructor(private g: Game) {}

  private mesh(spare: THREE.Mesh[], shape: THREE.BufferGeometry, m: THREE.Material) {
    const o = spare.pop() ?? new THREE.Mesh(shape, m);
    o.visible = true; o.receiveShadow = true;
    if (!o.parent) this.g.scene.add(o);
    return o;
  }
  /** Thrown in an arc that comes down on (x, z), where the player is now: moving is enough to be missed. */
  spit(x: number, y: number, z: number, tx: number, tz: number) {
    const far = Math.max(1, Math.hypot(tx - x, tz - z)), T = Math.max(0.55, far / SPIT.speed), drop = heightAt(tx, tz) + 0.9 - y;
    this.globs.push({ x, y, z, vx: (tx - x) / T, vz: (tz - z) / T, vy: drop / T + G * T / 2, t: 0, mesh: this.mesh(this.spareGlobs, ball, mat(0x8c9440, 'grunge', 0x232808)) });
  }
  puddle(x: number, z: number) {
    if (this.pools.length > 7) this.free(this.pools.shift()!);
    const mesh = this.mesh(this.sparePools, disc, mat(0x6e7630, 'grunge', 0x171b05));
    mesh.position.set(x, heightAt(x, z) + 0.02, z); mesh.rotation.y = x * 7 + z; mesh.scale.set(0.01, 1, 0.01);
    this.pools.push({ x, z, t: 0, mesh });
  }
  private free(p: Pool) { p.mesh.visible = false; this.sparePools.push(p.mesh); }

  update(dt: number) {
    const { g } = this, p = g.player;
    for (let i = this.globs.length - 1; i >= 0; i--) {
      const b = this.globs[i];
      b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; b.vy -= G * dt; b.t += dt;
      b.mesh.position.set(b.x, b.y, b.z); b.mesh.rotation.set(b.t * 9, b.t * 6, 0); const s = 0.13 + 0.03 * Math.sin(b.t * 30); b.mesh.scale.set(s, 0.27 - s, s);
      g.vfx.bile(b.x, b.y, b.z, 1, 0.6);
      const ground = heightAt(b.x, b.z), near = Math.hypot(b.x - p.x, b.z - p.z), wall = g.sightBlocked(b.x - b.vx * dt, b.z - b.vz * dt, b.x, b.z) && b.y < 2.6;
      const hit = near < 0.55 && b.y < p.eyeY + 0.15 && b.y > ground, flat = b.y <= ground + 0.08;
      if (!hit && !flat && !wall && b.t < 4) continue;
      if (hit || (flat && near < 0.75)) g.damagePlayer(SPIT.damage, b.x - b.vx, b.z - b.vz);
      const x = wall ? b.x - b.vx * dt * 3 : b.x, z = wall ? b.z - b.vz * dt * 3 : b.z;
      g.vfx.bile(x, Math.max(ground + 0.1, Math.min(b.y, 1.4)), z, 22, 2.6); g.audio.play('splat', x, z, { gain: 0.9, max: 30, clear: true });
      this.puddle(x, z);
      b.mesh.visible = false; this.spareGlobs.push(b.mesh); this.globs.splice(i, 1);
    }
    let stuck = false;
    for (let i = this.pools.length - 1; i >= 0; i--) {
      const q = this.pools[i]; q.t += dt;
      if (q.t >= SPIT.time) { this.free(q); this.pools.splice(i, 1); continue; }
      const r = SPIT.radius * Math.min(1, q.t * 5) * Math.min(1, (SPIT.time - q.t) / 0.8);
      q.mesh.scale.set(r, 1, r * 0.86);
      if (Math.hypot(q.x - p.x, q.z - p.z) < r) stuck = true;
    }
    p.mire = stuck ? SPIT.slow : 1;
  }
  clear() { for (const p of this.pools) this.free(p); for (const b of this.globs) { b.mesh.visible = false; this.spareGlobs.push(b.mesh); } this.pools.length = this.globs.length = 0; }
}
