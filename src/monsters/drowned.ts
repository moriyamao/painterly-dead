import { mat } from '../materials';
import type { Game } from '../game';
import { attach, DULL_EYE, lerpAngle, ROLL, smooth, unit, LEGS, type Zombie } from '../zombies';
import type { Kind } from './kind';

/** They have been in the water for a while. One arm has swollen to twice its size, and it reaches a long way. */
export const SWEEP = { damage: 24, windup: 0.85, reach: 2.2, near: 1.85, rest: 1, every: 0.4 };
/** Hand over hand over the edge. Kicked, it falls back in, and tries again after `again` seconds. */
export const CLIMB = { time: 1.5, deep: 2.2, out: 1.45, again: 4 };

export function climbing(z: Zombie, dt: number, g: Game) {
  const was = z.stateT; z.stateT += dt;
  if (z.stateT < 0) { z.sink = Math.max(-2.7, z.sink - 6 * dt); return; }
  if (was <= 0) { g.audio.play('splash', z.x, z.z, { gain: 1, max: 34 }); g.vfx.splash(z.x - Math.sin(z.yaw) * CLIMB.out, -0.2, z.z - Math.cos(z.yaw) * CLIMB.out, 20); }
  // Up in two heaves, hangs a moment with its chest over the edge, then steps on.
  const u = unit(z.stateT / CLIMB.time), k = 0.55 * smooth(unit(u / 0.45)) + 0.45 * smooth(unit((u - 0.55) / 0.45)), on = smooth(unit((u - 0.35) / 0.65));
  z.sink = -CLIMB.deep * (1 - k); z.offX = -Math.sin(z.yaw) * CLIMB.out * (1 - on); z.offZ = -Math.cos(z.yaw) * CLIMB.out * (1 - on);
  if (z.dice() < dt * 14) g.vfx.water(z.x + z.offX + (z.dice() - 0.5) * 0.6, 1.5 + z.sink, z.z + z.offZ + (z.dice() - 0.5) * 0.6);
  if (z.stateT < CLIMB.time) return;
  z.sink = z.offX = z.offZ = 0; z.state = 'chase'; z.lostT = 0; z.repathT = 0; z.lastX = g.player.x; z.lastZ = g.player.z;
  g.audio.speak(z, 'alert');
}
export function fallBack(z: Zombie) { z.state = 'climb'; z.stateT = -CLIMB.again; }

export const DROWNED: Kind = {
  build(z) {
    const up = z.upper, skin = mat(0x8b9a96, 'grunge'), dark = mat(0x5d6f70, 'grunge'), vein = mat(0x4b5a6b, 'grunge'), shirt = mat(0x3a4a5c, 'grunge'), pants = mat(0x272c30, 'grunge'), weed = mat(0x33532c, 'grunge'), eye = mat(0x6b5f2c, 'none', DULL_EYE), mouth = mat(0x15191a), shell = mat(0x99957f);
    z.torso = attach(up, skin, 0.62, 0.6, 0.42, 0, 0.4, 0); attach(up, shirt, 0.64, 0.36, 0.44, 0.0, 0.5, -0.02, 0, 0, 0.12); attach(up, skin, 0.56, 0.34, 0.44, 0, 0.13, 0.03, Math.PI); attach(up, pants, 0.5, 0.28, 0.4, 0, -0.02, 0);
    attach(up, shirt, 0.2, 0.4, 0.05, -0.17, 0.2, 0.22, 0.08, 0, 0.16); attach(up, vein, 0.03, 0.4, 0.03, 0.12, 0.26, 0.225, 0, 0, 0.35);
    // weed hangs off it like hair and rags
    for (const [x, y, zz, h, a] of [[-0.26, 0.56, 0.16, 0.6, 0.12], [-0.12, 0.6, 0.23, 0.46, -0.14], [0.2, 0.58, -0.2, 0.7, -0.08], [-0.05, 0.55, -0.23, 0.6, 0.06], [0.07, 0.62, 0.22, 0.3, 0.2]]) attach(up, weed, 0.075, h, 0.035, x, y - h * 0.35, zz, 0, 0, a);
    attach(up, weed, 0.42, 0.1, 0.36, -0.08, 0.71, 0, 0, 0, 0.12);
    z.head.position.set(-0.05, 0.84, 0.09); z.shapeSkull(0.27, 0.31, 0.28); (z.skull as import('three').Mesh).material = skin;
    attach(z.head, skin, 0.27, 0.15, 0.23, 0, -0.1, 0.02); for (const x of [-0.066, 0.066]) { attach(z.head, dark, 0.09, 0.075, 0.03, x, 0.015, 0.125); attach(z.head, eye, 0.042, 0.028, 0.035, x, 0.015, 0.135); }
    attach(z.head, mouth, 0.13, 0.085, 0.05, 0, -0.105, 0.115); attach(z.head, weed, 0.29, 0.08, 0.3, 0, 0.13, -0.01, -0.12);
    for (const [x, h, zz] of [[-0.12, 0.42, 0.06], [-0.05, 0.3, 0.14], [0.125, 0.5, 0.02], [0.05, 0.22, 0.145], [0, 0.46, -0.14]]) attach(z.head, weed, 0.055, h, 0.03, x, 0.1 - h * 0.45, zz, 0, 0, x * 0.5);
    z.hangLegs(LEGS.drowned, 0.17, 0.36);
    z.armL.position.set(-0.33, 0.58, 0); z.armR.position.set(0.36, 0.6, 0);
    attach(z.armL, shirt, 0.2, 0.3, 0.22, 0, -0.06, 0); attach(z.armL, skin, 0.16, 0.32, 0.17, 0, -0.2, 0); attach(z.foreL, skin, 0.155, 0.36, 0.16, 0, -0.15, 0, Math.PI); attach(z.foreL, skin, 0.16, 0.2, 0.1, 0, -0.38, 0.01);
    // the big one: swollen tight from the shoulder down, with fingers like bollards
    attach(z.armR, skin, 0.34, 0.5, 0.36, 0.02, -0.16, 0); attach(z.foreR, skin, 0.4, 0.56, 0.4, 0.02, -0.22, 0, Math.PI); attach(z.foreR, dark, 0.34, 0.26, 0.26, 0.02, -0.52, 0.02, Math.PI);
    for (const f of [-1.1, 0, 1.1]) attach(z.foreR, dark, 0.1, 0.24, 0.12, 0.02 + f * 0.105, -0.7, 0.04, 0, 0, f * 0.1);
    attach(z.foreR, vein, 0.035, 0.46, 0.03, -0.05, -0.2, 0.205, 0, 0, 0.25); attach(z.armR, vein, 0.03, 0.34, 0.03, 0.06, -0.16, 0.185, 0, 0, -0.3); attach(z.foreR, weed, 0.42, 0.07, 0.42, 0.02, -0.06, 0, 0, 0, 0.2);
    for (const [x, y, zz] of [[0.21, -0.16, 0.06], [0.2, -0.3, -0.08], [0.17, -0.24, 0.14]]) attach(z.foreR, shell, 0.09, 0.075, 0.09, x, y, zz, 0, 0, 1);
    for (const [leg, knee, foot] of [[z.legL, z.kneeL, z.footL], [z.legR, z.kneeR, z.footR]] as const) {
      attach(leg, pants, 0.27, 0.52, 0.3, 0, -0.19, 0); attach(knee, skin, 0.22, 0.46, 0.24, 0, -0.2, 0, Math.PI); attach(knee, pants, 0.24, 0.16, 0.26, 0, -0.02, 0); attach(foot, dark, 0.19, 0.13, 0.33, 0, -0.015, 0.05, Math.PI);
    }
  },

  think(z, dt, g, s) {
    const { d, dx, dz, sees } = s;
    z.cool -= dt;
    if (z.state === 'swing') {
      z.stateT += dt;
      if (z.stateT < SWEEP.windup - 0.25) z.yaw = lerpAngle(z.yaw, Math.atan2(dx, dz), dt * 6);
      if (z.stateT < SWEEP.windup) return true;
      // Wide: beside it is no better than in front. Out of reach, or through it with a dodge.
      const ahead = (dx * Math.sin(z.yaw) + dz * Math.cos(z.yaw)) / (d || 1);
      if (d < SWEEP.reach + 0.15 && ahead > -0.2 && !g.player.evading && !g.sightBlocked(z.x, z.z, s.px, s.pz)) g.damagePlayer(SWEEP.damage, z.x, z.z);
      z.state = 'recover'; z.stateT = 0;
      return true;
    }
    if (z.state === 'recover') { z.stateT += dt; if (z.stateT > SWEEP.rest) { z.state = 'chase'; z.repathT = 0; z.cool = SWEEP.every; } return true; }
    if (z.state === 'attack') { z.state = 'chase'; return true; }
    if (z.state !== 'chase' || !sees || g.player.dead || d > SWEEP.near) return false;
    z.lostT = 0; z.lastX = g.player.x; z.lastZ = g.player.z; z.yaw = lerpAngle(z.yaw, Math.atan2(dx, dz), dt * 6);
    if (z.cool > 0) return true;
    z.state = 'swing'; z.stateT = 0; z.path = null; g.audio.speak(z, 'attack'); g.audio.swipe(z.x, z.z, SWEEP.windup - 0.15);
    return true;
  },

  pose(z, wave) {
    const t = z.stateT, breath = Math.sin(z.clock * 1.5 + z.id) * 0.02;
    z.to(ROLL, -0.1, 7);
    if (z.state === 'swing') {
      if (t < SWEEP.windup - 0.14) { z.body(8, -0.06, 0.45, -0.05, -0.08, 0.1, 0.1); z.arms(8, -0.4, -1.3, -0.7, -0.6, 0.2, 1.05); z.to(ROLL, -0.24, 8); }   // the big arm hauled round behind
      else { z.body(22, 0.24, -0.8, -0.12, -0.1, 0.12, -0.1); z.arms(23, 0.3, -1.15, -0.4, -0.1, 0.45, 0.1); z.to(ROLL, 0.12, 16); }
    } else if (z.state === 'recover') { const late = t > 0.35; z.body(late ? 5 : 18, 0.3 + breath, late ? -0.3 : -1, -0.1, -0.1, 0.1, 0); z.arms(late ? 5 : 18, 0, late ? -0.4 : -1, -0.35, -0.1, 0.25, late ? 0.1 : -0.1); }
    else if (z.state === 'climb') {
      const u = unit(t / CLIMB.time);
      if (u < 0.5) { z.body(16, 0.22, 0.1 * Math.sin(t * 9), 0, 0, 0.02, -0.5); z.arms(18, -2.5 + 0.5 * Math.sin(t * 9), -2.7 - 0.4 * Math.sin(t * 9), -0.5, -0.3, 0.1, 0.05); }
      else { z.body(11, 0.75 * (1 - unit((u - 0.7) / 0.3)) + 0.15, 0, -0.2 * (1 - u), -0.1, 0.1, -0.5); z.arms(12, -0.9, -1.0, -0.4, -0.15, 0.25, 0.2); }
    } else {
      const hot = z.alerted, lean = 0.16 + breath + 0.03 * Math.abs(wave);
      z.body(7, lean, 0.12 * wave, -0.03, -0.06, 0.02, -lean + 0.12);
      if (z.breaking) { z.pound(1.2); return; }
      z.arms(6, -lean + (hot ? -0.75 : 0) - 0.2 * wave, -lean + 0.05 + 0.2 * wave, hot ? -0.5 : -0.2, -0.06, 0.2, 0.22);
    }
  },
};
