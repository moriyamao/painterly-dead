import * as THREE from 'three';
import { mat } from '../materials';
import { heightAt } from '../floors';
import type { Game } from '../game';
import { attach, DULL_EYE, lerpAngle, ROLL, smooth, unit, LEGS, type Zombie } from '../zombies';
import type { Kind } from './kind';

/** Full of harbour water, and worse. It keeps its distance and is sick at people. */
export const SPIT = { damage: 12, windup: 1.15, near: 5.5, far: 11, every: 3.6, speed: 9, radius: 1.25, slow: 0.5, time: 5 };
export const BURST = { reach: 3, damage: 70, player: 10, playerReach: 2.2 };
/** When a shot into it bursts it: from shortly after it begins to swell until it lets go. */
export const swollen = (z: Zombie) => z.type === 'bilge' && z.state === 'spit' && z.stateT > 0.25 && z.stateT <= SPIT.windup;

/** Everything inside comes out at once, over whoever stands near. */
export function burst(z: Zombie, g: Game) {
  const p = g.player;
  g.audio.play('burst', z.x, z.z, { gain: 1.2, max: 40, clear: true });
  g.vfx.bile(z.x, heightAt(z.x, z.z) + 0.9, z.z, 46, 5);
  g.moves.bile.puddle(z.x, z.z);
  p.shake = Math.max(p.shake, 0.5 - Math.hypot(p.x - z.x, p.z - z.z) * 0.05);
  for (const o of [...g.zombies]) if (o !== z && o.state !== 'dead' && Math.hypot(o.x - z.x, o.z - z.z) < BURST.reach && !g.sightBlocked(z.x, z.z, o.x, o.z)) g.hurtZombie(o, BURST.damage, false, 'kick');
  if (Math.hypot(p.x - z.x, p.z - z.z) < BURST.playerReach && !g.sightBlocked(z.x, z.z, p.x, p.z)) g.damagePlayer(BURST.player, z.x, z.z);
}

export const BILGE: Kind = {
  build(z) {
    const up = z.upper, skin = mat(0x77806a, 'grunge'), pale = mat(0x99a084, 'grunge'), wader = mat(0x343d33, 'grunge'), net = mat(0x1d2a2c, 'grunge'), rope = mat(0x9c7d42, 'grunge'), cork = mat(0xb0602c, 'grunge'), eye = mat(0x6b5f2c, 'none', DULL_EYE), dark = mat(0x1c1410), sore = mat(0x7a5040, 'grunge'), cube = z.torso.geometry;
    // narrow sloping shoulders over an enormous belly that hangs down past the hips
    z.torso = attach(up, skin, 0.56, 0.46, 0.4, 0, 0.5, -0.04); attach(up, skin, 0.42, 0.22, 0.3, 0, 0.7, -0.05, 0.25);
    attach(up, wader, 0.6, 0.3, 0.46, 0, 0.0, -0.05);
    const belly = z.belly = new THREE.Group(); belly.position.set(0, 0.22, 0.06); up.add(belly);
    attach(belly, pale, 0.84, 0.56, 0.62, 0, 0.02, 0.1, Math.PI); attach(belly, skin, 0.72, 0.42, 0.5, 0, 0.2, 0.06); attach(belly, pale, 0.6, 0.34, 0.42, 0, -0.2, 0.17, Math.PI + 0.25);
    attach(belly, sore, 0.09, 0.3, 0.03, 0.03, -0.02, 0.415, 0, 0, 0.1); for (const [x, y] of [[-0.24, 0.1], [0.27, 0.0], [-0.17, -0.2]]) attach(belly, sore, 0.11, 0.09, 0.04, x, y, 0.37, 0, x * 1.4, 0);
    // a torn net over one shoulder and round the belly, with its rope and floats
    for (let i = 0; i < 4; i++) attach(belly, net, 0.026, 0.56, 0.026, -0.27 + i * 0.18, 0.06, 0.4 - Math.abs(i - 1.5) * 0.055, 0, 0, -0.5, cube);
    for (let i = 0; i < 3; i++) attach(belly, net, 0.026, 0.54, 0.026, -0.18 + i * 0.18, 0.03, 0.41 - Math.abs(i - 1) * 0.055, 0, 0, 0.6, cube);
    attach(up, rope, 0.09, 0.86, 0.07, -0.05, 0.42, 0.24, -0.22, 0, 0.75); for (const [x, y, zz] of [[-0.31, 0.66, 0.15], [0.2, 0.2, 0.5], [-0.4, 0.12, 0.28]]) attach(up, cork, 0.12, 0.1, 0.12, x, y, zz, 0.4, 0, 0.6);
    for (const [x, h, a] of [[-0.3, 0.6, 0.12], [-0.12, 0.44, -0.05], [0.28, 0.52, -0.1]]) attach(up, net, 0.15, h, 0.03, x, 0.3, -0.27, 0.06, 0, a);
    z.head.position.set(0, 0.82, 0.08); z.shapeSkull(0.18, 0.2, 0.19); (z.skull as THREE.Mesh).material = pale;
    for (const x of [-0.042, 0.042]) attach(z.head, eye, 0.045, 0.03, 0.03, x, 0.025, 0.085);
    z.jaw = new THREE.Group(); z.jaw.position.set(0, -0.045, 0.07); z.head.add(z.jaw); attach(z.jaw, dark, 0.09, 0.05, 0.05, 0, -0.012, 0); attach(z.head, pale, 0.2, 0.1, 0.17, 0, -0.1, 0.02);
    z.hangLegs(LEGS.bilge, 0.2, 0.33);
    for (const [arm, fore, side] of [[z.armL, z.foreL, -1], [z.armR, z.foreR, 1]] as const) {
      arm.position.set(side * 0.3, 0.62, -0.02);
      attach(arm, skin, 0.15, 0.4, 0.16, 0, -0.14, 0); attach(fore, skin, 0.11, 0.36, 0.12, 0, -0.14, 0); attach(fore, pale, 0.13, 0.19, 0.08, 0, -0.36, 0.01);
    }
    for (const [leg, knee, foot] of [[z.legL, z.kneeL, z.footL], [z.legR, z.kneeR, z.footR]] as const) {
      attach(leg, wader, 0.29, 0.5, 0.33, 0, -0.17, 0); attach(knee, wader, 0.22, 0.44, 0.24, 0, -0.17, 0); attach(foot, wader, 0.21, 0.17, 0.36, 0, 0, 0.05, Math.PI);
    }
  },

  think(z, dt, g, s) {
    const { d, dx, dz, sees } = s;
    z.cool -= dt; z.shyT -= dt;
    if (z.state === 'spit') {
      const was = z.stateT; z.stateT += dt;
      if (z.stateT < SPIT.windup) z.yaw = lerpAngle(z.yaw, Math.atan2(dx, dz), dt * 5);
      if (was < SPIT.windup && z.stateT >= SPIT.windup) {
        const y = heightAt(z.x, z.z) + 1.45;
        g.moves.bile.spit(z.x + Math.sin(z.yaw) * 0.35, y, z.z + Math.cos(z.yaw) * 0.35, s.px, s.pz);
        g.audio.play('spit', z.x, z.z, { gain: 1, max: 34 });
      }
      if (z.stateT > SPIT.windup + 0.6) { z.state = 'chase'; z.repathT = 0; z.cool = SPIT.every * (0.85 + 0.3 * z.dice()); }
      return true;
    }
    if (z.state !== 'chase' || !sees || g.player.dead) return false;
    if (z.cool <= 0 && d > 2.4 && d < SPIT.far) { z.state = 'spit'; z.stateT = 0; z.path = null; z.cool = SPIT.every; g.audio.speak(z, 'charge'); return true; }
    z.lostT = 0; z.lastX = g.player.x; z.lastZ = g.player.z;
    return z.backOff(dt, g, d, dx, dz, 6, 10, 8, 1);
  },

  pose(z, wave, k) {
    const t = z.stateT, breath = Math.sin(z.clock * 1.7 + z.id);
    let full = 1 + 0.025 * breath, open = 0.6;
    z.to(ROLL, 0.05 * wave, 7);
    if (z.state === 'spit') {
      const s = smooth(unit(t / (SPIT.windup - 0.15))), out = t > SPIT.windup - 0.1;
      if (!out) { full = 1 + 0.42 * s + 0.03 * Math.sin(t * 34) * s; z.body(7, -0.26 * s, 0, -0.03, -0.03, 0.1, -0.45 * s); z.arms(7, 0.35 * s, 0.35 * s, -0.7 * s, -0.7 * s, 0.75 * s, 0.75 * s); open = 0.5; }
      else { full = 0.86; z.body(24, 0.5, 0, -0.1, -0.1, 0.1, -0.35); z.arms(16, 0.55, 0.55, -0.3, -0.3, 0.5, 0.5); open = 3.2; }
    } else if (z.state === 'attack') {
      // The belly swings out of the way first, then the wet hand comes over the head and slaps down, and the belly follows it.
      const up = z.windingUp && z.windK < 0.82;
      full = up ? 1.1 : 0.95; z.to(ROLL, up ? -0.16 : 0.12, 12);
      z.body(up ? 10 : 24, up ? -0.2 : 0.3, up ? 0.5 : -0.45, -0.04, up ? -0.1 : -0.04, 0.08, up ? 0.2 : -0.05); z.arms(up ? 11 : 26, up ? -1.0 : 0.2, up ? -2.35 : z.windingUp ? -1.1 : -0.8, -0.4, up ? -0.95 : -0.1, up ? 0 : 0.4, up ? 0.05 : -0.3);
    } else {
      z.body(6, -0.05 + 0.02 * breath, 0.1 * wave, -0.02, 0.02, 0.05, 0.12);
      if (z.breaking) z.pound(1.0); else z.arms(6, 0.1 + 0.22 * wave, 0.1 - 0.22 * wave, -0.35, -0.35, 0.42, 0.42);
    }
    const b = z.belly!, a = Math.min(1, z.ease * (z.state === 'spit' && t > SPIT.windup - 0.1 ? 30 : 9)), now = b.scale.x + (full - b.scale.x) * a;
    b.scale.set(now, 1 + (now - 1) * 0.55, now); b.rotation.x = 0.05 * Math.sin(z.walkPhase * 2) * k; b.rotation.z = 0.07 * Math.sin(z.walkPhase - 0.6) * k;
    if (z.jaw) z.jaw.scale.y += (open - z.jaw.scale.y) * Math.min(1, z.ease * 18);
  },
};
