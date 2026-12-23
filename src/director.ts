import type { Game } from './game';
import { Z_STATS, type ZType } from './zombies';
import { PLAYER_R } from './player';

export const LAST_WAVE = 10;

// Two-metre buckets span the whole map, upper storeys, depot and harbour included, with a one-cell border.
const COLS = 148, first = new Int32Array(COLS * 64);
let next = new Int32Array(64);
const contact = { x: 0, z: 0 };
export function separate(g: Game) {
  const zs = g.zombies, p = g.player;
  if (next.length < zs.length) next = new Int32Array(zs.length * 2);
  first.fill(-1);
  for (let i = 0; i < zs.length; i++) {
    const a = zs[i];
    if (a.state === 'dead' || a.still) continue;
    const cell = Math.floor((a.x + 42) / 2) + COLS * Math.floor((a.z + 42) / 2);
    for (let row = cell - COLS; row <= cell + COLS; row += COLS) {
      for (let c = row - 1; c <= row + 1; c++) {
        for (let j = first[c]; j >= 0; j = next[j]) {
          const b = zs[j], dx = b.x - a.x, dz = b.z - a.z;
          const d2 = dx * dx + dz * dz, min = a.radius + b.radius;
          if (d2 >= min * min) continue;
          const d = Math.sqrt(d2), push = (min - d) * 0.5;
          const mx = d ? dx * push / d : push, mz = d ? dz * push / d : 0;
          g.collide(a.x - mx, a.z - mz, a.girth, contact); a.x = contact.x; a.z = contact.z;
          g.collide(b.x + mx, b.z + mz, b.girth, contact); b.x = contact.x; b.z = contact.z;
        }
      }
    }
    const dx = a.x - p.x, dz = a.z - p.z, min = a.radius + PLAYER_R;
    if (dx * dx + dz * dz < min * min && a.state !== 'leap') {
      const d = Math.hypot(dx, dz);
      g.collide(p.x + (d ? dx * min / d : min), p.z + (d ? dz * min / d : 0), a.girth, contact);
      a.x = contact.x; a.z = contact.z;
    }
    next[i] = first[cell];
    first[cell] = i;
  }
}

export class WaveDirector {
  wave = 0;
  completed = 0;
  remaining = 0;
  countdown = 0;
  finished = false;
  private spawnT = 0;
  private blockedAttempts = 0;
  private point = { x: 0, z: 0 };

  update(dt: number, g: Game, cap: number, spawnRate: number) {
    if (this.finished || g.player.dead) return;
    let alive = 0;
    for (const z of g.zombies) if (z.state !== 'dead') alive++;
    // A manual tier downgrade can shrink the budget while a wave is active.
    // Return distant enemies to the queue without awarding kills or credits.
    while (alive > cap) {
      let farthest = -1, distance = -1;
      for (let i = 0; i < g.zombies.length; i++) {
        const z = g.zombies[i];
        if (z.state === 'dead') continue;
        const d = (z.x - g.player.x) ** 2 + (z.z - g.player.z) ** 2;
        if (d > distance) { farthest = i; distance = d; }
      }
      g.zombies.splice(farthest, 1);
      this.remaining++;
      alive--;
    }
    if (!this.remaining) {
      if (alive) return;
      if (this.completed < this.wave) {
        this.completed = this.wave;
        this.finished = this.completed === LAST_WAVE;
        this.countdown = this.finished ? 0 : 6;
        return;
      }
      this.countdown = Math.max(0, this.countdown - dt);
      if (this.countdown > 0) return;
      this.wave++;
      this.remaining = 3 + this.wave * 3;
      this.spawnT = 0;
    }
    this.spawnT -= dt;
    if (alive >= cap || this.spawnT > 0) return;
    const type = this.wave >= 3 && this.remaining % Math.max(5, 11 - this.wave) === 0 ? 'brute'
      : this.wave >= 2 && this.remaining % (this.wave >= 6 ? 3 : 4) === 0 ? 'runner' : 'walker';
    if (!this.place(g, type)) {
      // At a fence corner the entire playable arc can be inside the camera.
      // Keep the spawn rules intact and tell the player how to unblock it.
      if (++this.blockedAttempts >= 10 && !alive) {
        g.say('Turn around or move away from the fence to draw out the horde.', 2.5);
        this.blockedAttempts = 0;
      }
      this.spawnT = 0.2;
      return;
    }
    this.blockedAttempts = 0;
    this.remaining--;
    this.spawnT = Math.max(0.32, 1.25 - this.wave * 0.1) / spawnRate;
  }

  private place(g: Game, type: ZType): boolean {
    const p = g.player, nav = g.level.nav;
    const half = Math.atan(Math.tan(p.camera.fov * Math.PI / 360) * p.camera.aspect) + 0.12;
    const radius = Z_STATS[type].radius;
    for (let i = 0; i < 24; i++) {
      const angle = p.yaw + half + g.rnd() * (2 * Math.PI - 2 * half);
      const dist = 9 + g.rnd() * 9;
      const x = p.x - Math.sin(angle) * dist, z = p.z - Math.cos(angle) * dist;
      if (nav.isBlocked(x, z) || nav.doorAtPos(x, z) >= 0) continue;
      g.collide(x, z, radius, this.point);
      if (this.point.x !== x || this.point.z !== z) continue;
      let crowded = false;
      for (const other of g.zombies) {
        if ((other.x - x) ** 2 + (other.z - z) ** 2 < 1.5) { crowded = true; break; }
      }
      if (crowded || !nav.findPath(x, z, p.x, p.z, g.doorCost)) continue;
      const zombie = g.spawnZombie(type, x, z);
      zombie.state = 'chase';
      zombie.yaw = Math.atan2(p.x - x, p.z - z);
      return true;
    }
    return false;
  }
}
