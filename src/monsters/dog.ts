import * as THREE from 'three';
import { mat } from '../materials';
import type { Game } from '../game';
import { ARM_L, attach, DULL_EYE, HEAD_YAW, JAW, lerpAngle, ROLL, unit, smooth, type Zombie } from '../zombies';
import type { Kind } from './kind';
import { limb, walk } from './quad';

/** A yard dog. It runs in, goes round, drops with a growl, and jumps. They take turns. */
export const BITE = { damage: 14, crouch: 0.85, leap: 0.42, near: 5, ring: 3.7, every: 1.5 };
const LEGS = { height: 0.6, reach: 0.62, lift: 0.13, bob: 0.03 };

/** Only one of a pair is in the air at a time. */
const mateBusy = (z: Zombie, g: Game) => g.zombies.some((o) => o !== z && o.type === 'dog' && (o.state === 'crouch' || o.state === 'leap') && Math.hypot(o.x - z.x, o.z - z.z) < 12);

export const DOG: Kind = {
  low: true, stroll: 1.3, cadence: (v) => cadence(v),
  build(z) {
    const up = z.upper, hide = mat(0x4b4038, 'grunge'), bare = mat(0x7a4f45, 'grunge'), bone = mat(0x9b917b), dark = mat(0x1a100d), leather = mat(0x7a1f17, 'grunge'), iron = mat(0x6d7376), eye = mat(0x6b5f2c, 'none', DULL_EYE), lie = Math.PI / 2;
    const cube = z.torso.geometry;
    z.torso = attach(up, hide, 0.28, 0.46, 0.36, 0, -0.03, 0.17, lie);
    attach(up, bare, 0.17, 0.42, 0.2, 0, 0.03, -0.14, lie); attach(up, hide, 0.23, 0.26, 0.26, 0, 0.02, -0.33, -lie);
    for (let i = 0; i < 5; i++) for (const s of [-1, 1]) attach(up, bone, 0.02, 0.24 - i * 0.022, 0.026, s * (0.134 - i * 0.009), -0.045 + i * 0.012, 0.27 - i * 0.075, 0.18, 0, s * 0.14, cube);
    for (let i = 0; i < 6; i++) attach(up, hide, 0.045, 0.07, 0.06, 0, 0.15 - Math.abs(i - 2) * 0.012, 0.28 - i * 0.12, 0.2);
    attach(up, hide, 0.045, 0.36, 0.045, 0, -0.05, -0.55, 0.5);
    // neck, collar and what is left of the chain
    attach(up, hide, 0.16, 0.32, 0.19, 0, 0.13, 0.44, 0.75); attach(up, leather, 0.195, 0.06, 0.225, 0, 0.13, 0.45, 0.75);
    z.keys = new THREE.Group(); z.keys.position.set(0.03, 0.02, 0.5);
    for (let i = 0; i < 6; i++) attach(z.keys, iron, i % 2 ? 0.018 : 0.045, 0.07, i % 2 ? 0.045 : 0.018, 0, -0.03 - i * 0.052, 0, 0, 0, 0, cube);
    up.add(z.keys);
    // a wedge: broad behind the ears, a long bare muzzle, all teeth
    z.head.position.set(0, 0.25, 0.55); z.shapeSkull(0.19, 0.19, 0.2); (z.skull as THREE.Mesh).material = hide;
    attach(z.head, hide, 0.13, 0.27, 0.1, 0, -0.03, 0.18, -lie + 0.08); attach(z.head, bare, 0.09, 0.2, 0.05, 0, 0.0, 0.2, -lie + 0.12);
    for (const s of [-1, 1]) {
      attach(z.head, eye, 0.045, 0.034, 0.04, s * 0.062, 0.035, 0.09);
      attach(z.head, hide, 0.05, s > 0 ? 0.15 : 0.08, 0.035, s * 0.075, 0.12, -0.05, -0.5, 0, -s * 0.35);
      attach(z.head, bone, 0.012, 0.05, 0.16, s * 0.045, -0.075, 0.2, 0.06, 0, 0, cube);
    }
    z.jaw = new THREE.Group(); z.jaw.position.set(0, -0.06, 0.05); z.head.add(z.jaw);
    attach(z.jaw, bare, 0.085, 0.2, 0.045, 0, -0.03, 0.11, -lie); attach(z.jaw, dark, 0.075, 0.17, 0.02, 0, -0.004, 0.11, -lie); for (const s of [-1, 1]) attach(z.jaw, bone, 0.012, 0.035, 0.12, s * 0.033, 0.008, 0.12, 0, 0, 0, cube);

    for (const [front, s] of [[true, -1], [true, 1], [false, -1], [false, 1]] as const) {
      const l = front ? limb(z, { a: 0.27, b: 0.27, at: [s * 0.115, -0.08, 0.27], rest: [s * 0.12, 0.29], pole: [s * 0.15, 0, -1], ankle: 0.045, back: 0, front })
        : limb(z, { a: 0.27, b: 0.25, at: [s * 0.1, -0.02, -0.33], rest: [s * 0.12, -0.33], pole: [s * 0.2, 0, 1], ankle: 0.2, back: 0.09, front });
      attach(l.hip, hide, front ? 0.1 : 0.13, 0.34, front ? 0.13 : 0.19, 0, -0.1, 0); attach(l.knee, front ? hide : bare, 0.065, 0.31, 0.075, 0, -0.12, 0);
      if (front) attach(l.foot, hide, 0.085, 0.07, 0.13, 0, -0.01, 0.03);
      else { attach(l.foot, hide, 0.055, 0.23, 0.06, 0, -0.08, 0.04, -0.42); attach(l.foot, hide, 0.085, 0.07, 0.13, 0, -0.165, 0.11); }
    }
  },

  think(z, dt, g, s) {
    const { d, dx, dz, sees } = s, p = g.player, face = Math.atan2(dx, dz);
    z.cool -= dt;
    switch (z.state) {
      case 'chase': {
        if (sees) { z.lostT = 0; z.lastX = p.x; z.lastZ = p.z; } else z.lostT += dt;
        if (p.dead) { z.state = 'wander'; z.path = null; return true; }
        if (z.lostT > 4 && !g.waveMode) { z.state = 'wander'; z.investigate(z.lastX, z.lastZ); return true; }
        if (sees && d < BITE.near) { z.state = 'circle'; z.stateT = 0.5 + z.dice() * 1.1; z.around = z.id % 2 ? 1 : -1; z.stuckT = 0; z.path = null; return true; }
        z.repathT -= dt;
        if (z.repathT <= 0) { const know = z.lostT < 1 || g.waveMode; z.setPath(know ? p.x : z.lastX, know ? p.z : z.lastZ, g); z.repathT = d > 14 ? 0.9 : 0.3; }
        z.follow(dt, z.pace, g);
        return true;
      }
      case 'circle': case 'away': {
        // Round and round, a little nearer than is comfortable. Afterwards it runs off the same way.
        const away = z.state === 'away', off = away ? 1.1 : Math.max(-0.7, Math.min(0.7, (BITE.ring - d) * 0.8)), side = z.around;
        let mx = -dx / d * off + dz / d * side, mz = -dz / d * off - dx / d * side; const l = Math.hypot(mx, mz) || 1; mx /= l; mz /= l;
        const ox = z.x, oz = z.z, v = away ? z.pace : z.pace * 0.72;
        z.move(mx * v * dt, mz * v * dt, g); z.stepAhead(dt, cadence(v), g);
        z.yaw = lerpAngle(z.yaw, Math.atan2(mx, mz), dt * 10);
        z.stateT -= dt;
        if (Math.hypot(z.x - ox, z.z - oz) < v * dt * 0.5) { z.stuckT += dt; if (z.stuckT > 0.12) { z.around = -z.around; z.stuckT = -0.3; if (!away) z.stateT -= 0.4; } }
        if (!sees && !away || d > 9) { z.state = 'chase'; z.repathT = 0; return true; }
        if (z.stateT > 0) return true;
        if (away) { z.state = 'chase'; z.repathT = 0; return true; }
        if (z.cool > 0 || mateBusy(z, g)) { z.stateT = 0.25; return true; }
        z.state = 'crouch'; z.stateT = 0; g.audio.cut(z); g.audio.play('dog.chase', z.x, z.z, { gain: 1.3, max: 22, rate: 0.8, clear: true });
        return true;
      }
      case 'crouch':
        z.stateT += dt; z.yaw = lerpAngle(z.yaw, face, dt * 14);
        if (z.stateT < BITE.crouch) return true;
        z.state = 'leap'; z.stateT = 0; z.chargeHit = false; z.yaw = face; z.chargeDx = dx / (d || 1); z.chargeDz = dz / (d || 1); z.leapV = Math.max(2.6, Math.min(5.6, d + 1.2)) / BITE.leap;
        g.audio.speak(z, 'attack');
        return true;
      case 'leap':
        z.stateT += dt;
        if (z.jump(dt, BITE.leap, 0.5, g) || z.stateT >= BITE.leap) { z.state = 'away'; z.stateT = 0.7; z.sink = 0; z.cool = BITE.every + z.dice(); z.around = z.dice() < 0.5 ? 1 : -1; z.stuckT = 0; return true; }
        z.land(BITE.damage, 0.5, g, s);
        return true;
    }
    return false;
  },

  pose(z, _wave, k, dt) {
    const t = z.stateT, leap = z.state === 'leap' ? Math.sin(Math.PI * unit(t / BITE.leap)) : 0, low = z.state === 'crouch' ? smooth(unit(t / 0.28)) : 0, run = unit((z.span - 0.9) / 0.6) * k, beat = Math.sin(z.walkPhase * (run > 0.5 ? 1 : 2));
    const pant = Math.sin(z.clock * 9 + z.id) * 0.012 * (1 - k), hurt = z.flinch;
    // Down on its chest and shivering, and then the face comes up, ears and eyes and all, at whoever it is. The lips go up while it waits, and the mouth opens wide just before.
    if (z.state === 'crouch') { const shake = Math.sin(t * 38) * 0.05 * low, last = t > BITE.crouch - 0.2, bare = smooth(unit((t - 0.2) / 0.35)); z.body(last ? 30 : 20, (0.24 - 0.36 * bare) * low, shake * 1.4, -0.23 * low - (last ? 0.03 : 0), (last ? -0.24 : -0.1) * low, 0, (-0.1 - 0.35 * bare) * low); z.to(ROLL, -shake * 2, 26); z.to(JAW, last ? 0.85 : 0.12 + 0.42 * bare, 24); }
    else if (z.state === 'leap') { z.body(24, -0.3 + 0.6 * unit(t / BITE.leap), 0, 0.02, 0.05, 0, -0.1); z.to(JAW, 0.75, 30); }
    else if (z.state === 'stagger') { z.body(18, -0.12, 0.3 * z.hurtSide, -0.08, -0.08, 0, 0.3); z.to(JAW, 0.4, 18); }
    else { z.body(13, 0.02 + 0.1 * run * beat, 0, pant + LEGS.bob * k * beat, 0, 0, z.alerted ? 0.12 : 0.55); z.to(JAW, z.alerted ? 0.3 + 0.1 * Math.sin(z.clock * 11) : 0.12, 10); }
    if (z.state !== 'crouch') z.to(ROLL, 0, 14);
    const look = z.state === 'circle' ? Math.max(-1.1, Math.min(1.1, lerpAngle(0, z.faceT - z.yaw, 1))) : 0;
    z.to(HEAD_YAW, look, 9); z.to(ARM_L, 0, 9);
    z.trunk(LEGS.height, hurt, dt); walk(z, LEGS, leap, 3.2 * low);
    z.keys!.rotation.set(-z.upper.rotation.x + 0.5 * leap + 0.3 * k * Math.sin(z.walkPhase * 2), 0, 0.25 * k * Math.sin(z.walkPhase));
  },
};
/** Radians of gait a second: longer steps the faster it goes. */
const cadence = (v: number) => Math.PI * 2 * v / Math.min(1.75, 0.5 + v * 0.22);
