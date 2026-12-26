import * as THREE from 'three';
import { mat } from '../materials';
import type { Game } from '../game';
import { attach, HEAD_YAW, JAW, lerpAngle, smooth, unit, type Zombie } from '../zombies';
import type { Kind } from './kind';
import { limb, walk } from './quad';

/** It has no eyes. It clicks its tongue, waits for an answer, and runs at whatever moved. */
export const LISTEN = { damage: 20, tell: 0.7, leap: 0.5, near: 3.8, ears: 2, wait: 3.6, every: 1.2 };
const LEGS = { height: 0.6, reach: 0.72, lift: 0.12, bob: 0.03 };

function crouch(z: Zombie, g: Game) { z.state = 'crouch'; z.stateT = 0; z.path = null; g.audio.speak(z, 'charge'); }

export const LISTENER: Kind = {
  low: true, stroll: 0.95, cadence: (v) => Math.PI * 2 * v / Math.min(1.7, 0.55 + v * 0.2),
  build(z) {
    const up = z.upper, skin = mat(0x9a9384, 'grunge'), thin = mat(0x7d7466, 'grunge'), rag = mat(0x2b3138, 'grunge'), dark = mat(0x1b0c0b), tooth = mat(0xb4ab90), scar = mat(0x6e4a42, 'grunge'), cube = z.torso.geometry, lie = Math.PI / 2;
    z.torso = attach(up, skin, 0.36, 0.44, 0.25, 0, 0.0, 0.14, lie);
    attach(up, thin, 0.23, 0.36, 0.17, 0, 0.01, -0.13, lie); attach(up, rag, 0.3, 0.24, 0.23, 0, 0.0, -0.31, lie); attach(up, rag, 0.24, 0.24, 0.03, 0.03, -0.17, -0.33, 0.15, 0, 0.12);
    for (let i = 0; i < 7; i++) attach(up, thin, 0.05, 0.075, 0.06, 0, 0.13 - Math.abs(i - 2) * 0.008, 0.29 - i * 0.095, 0.25);
    for (let i = 0; i < 4; i++) for (const s of [-1, 1]) attach(up, thin, 0.024, 0.2, 0.028, s * (0.165 - i * 0.014), -0.01, 0.25 - i * 0.08, 0.15, 0, s * 0.2, cube);
    for (const s of [-1, 1]) attach(up, thin, 0.13, 0.2, 0.05, s * 0.1, 0.12, 0.2, lie, 0, s * 0.3);   // shoulder blades
    attach(up, skin, 0.1, 0.3, 0.11, 0, 0.04, 0.44, 1.15);
    // the head: long, smooth, nothing where the eyes should be, and two flat ears laid along it
    z.head.position.set(0, 0.1, 0.6); z.shapeSkull(0.22, 0.24, 0.27); (z.skull as THREE.Mesh).material = skin;
    attach(z.head, skin, 0.2, 0.31, 0.18, 0, 0.045, 0.03, lie); attach(z.head, scar, 0.15, 0.06, 0.035, 0, 0.045, 0.135, -0.12);
    for (const s of [-1, 1]) { attach(z.head, thin, 0.028, 0.27, 0.15, s * 0.125, 0.055, -0.075, -1.05, s * 0.32, s * 0.08); attach(z.head, scar, 0.02, 0.15, 0.07, s * 0.142, 0.05, -0.05, -1.05, s * 0.32, s * 0.08); }
    attach(z.head, dark, 0.15, 0.05, 0.06, 0, -0.065, 0.115); for (const x of [-0.05, -0.017, 0.017, 0.05]) attach(z.head, tooth, 0.018, 0.045, 0.018, x, -0.055, 0.145, 0, 0, 0, cube);
    z.jaw = new THREE.Group(); z.jaw.position.set(0, -0.085, 0.02); z.head.add(z.jaw);
    attach(z.jaw, skin, 0.16, 0.06, 0.17, 0, -0.03, 0.05); attach(z.jaw, dark, 0.12, 0.025, 0.13, 0, 0.0, 0.055); for (const x of [-0.045, -0.015, 0.015, 0.045]) attach(z.jaw, tooth, 0.016, 0.035, 0.016, x, 0.012, 0.115, 0, 0, 0, cube);

    for (const [front, s] of [[true, -1], [true, 1], [false, -1], [false, 1]] as const) {
      const l = front ? limb(z, { a: 0.36, b: 0.38, at: [s * 0.18, 0.0, 0.27], rest: [s * 0.33, 0.47], pole: [s * 1, 0.55, -0.55], ankle: 0.045, back: 0, front })
        : limb(z, { a: 0.42, b: 0.42, at: [s * 0.12, -0.01, -0.3], rest: [s * 0.27, -0.38], pole: [s * 0.85, 0.7, 0.75], ankle: 0.06, back: 0, front });
      attach(l.hip, front ? skin : rag, front ? 0.095 : 0.14, l.a + 0.08, front ? 0.1 : 0.15, 0, -l.a / 2 + 0.02, 0); attach(l.knee, front || s > 0 ? skin : rag, front ? 0.075 : 0.095, l.b + 0.06, front ? 0.08 : 0.1, 0, -l.b / 2 + 0.02, 0);
      if (front) { attach(l.foot, skin, 0.1, 0.055, 0.12, 0, -0.012, 0.03); for (const f of [-1.2, -0.4, 0.4, 1.2]) attach(l.foot, thin, 0.022, 0.17, 0.024, f * 0.032, -0.022, 0.15, -lie, 0, 0, cube); }
      else attach(l.foot, thin, 0.095, 0.075, 0.25, 0, -0.022, 0.06);
    }
  },

  think(z, dt, g, s) {
    const { d, dx, dz } = s, tx = z.tx - z.x, tz = z.tz - z.z, q = Math.hypot(tx, tz);
    z.cool -= dt; z.heardT += dt;
    // Whoever it walks into, it has found.
    if (d < z.radius + 0.62 && !g.player.dead && (z.state === 'wander' || z.state === 'listen' || z.state === 'chase')) { z.tx = g.player.x; z.tz = g.player.z; z.heardT = 0; crouch(z, g); return true; }
    switch (z.state) {
      case 'investigate': z.state = 'chase'; z.repathT = 0; return true;
      case 'attack': z.state = 'listen'; z.stateT = 0; return true;
      case 'chase':
        if (z.heardT > 9 && !g.waveMode) { z.state = 'listen'; z.stateT = 0; return true; }
        if (q < LISTEN.near && z.heardT < 1.6 && z.cool <= 0 && !g.sightBlocked(z.x, z.z, z.tx, z.tz)) { crouch(z, g); return true; }
        z.repathT -= dt;
        if (z.repathT <= 0) { z.setPath(z.tx, z.tz, g); z.repathT = 0.6; }
        if (z.follow(dt, z.pace, g) || q < 0.7) { z.state = 'listen'; z.stateT = 0; z.path = null; }
        return true;
      case 'listen':
        z.stateT += dt;
        if (Math.floor(z.stateT / 1.3) !== Math.floor((z.stateT - dt) / 1.3)) z.around = z.yaw + (z.dice() * 2 - 1) * 1.8;
        z.yaw = lerpAngle(z.yaw, z.around, dt * 1.5);
        if (z.stateT > LISTEN.wait) { z.state = 'wander'; z.path = null; z.wanderT = 0; }
        return true;
      case 'crouch':
        z.stateT += dt;
        // It goes for the place, not for the person: whoever is quiet now and steps aside is safe.
        if (z.stateT < LISTEN.tell - 0.2) z.yaw = lerpAngle(z.yaw, Math.atan2(tx, tz), dt * 9);
        if (z.stateT < LISTEN.tell) return true;
        z.state = 'leap'; z.stateT = 0; z.chargeHit = false; z.chargeDx = Math.sin(z.yaw); z.chargeDz = Math.cos(z.yaw); z.leapV = Math.max(1.6, Math.min(5, q + 0.7)) / LISTEN.leap;
        g.audio.speak(z, 'attack');
        return true;
      case 'leap':
        z.stateT += dt;
        if (z.jump(dt, LISTEN.leap, 0.55, g) || z.stateT >= LISTEN.leap) { z.state = 'recover'; z.stateT = 0; z.sink = 0; z.cool = LISTEN.every; return true; }
        z.land(LISTEN.damage, 0.55, g, { ...s, dx, dz });
        return true;
      case 'recover':
        z.stateT += dt;
        if (z.stateT > 0.8) { z.state = z.heardT < 1.4 ? 'chase' : 'listen'; z.stateT = 0; z.repathT = 0; }
        return true;
    }
    return false;
  },

  pose(z, _wave, k, dt) {
    const t = z.stateT, leap = z.state === 'leap' ? Math.sin(Math.PI * unit(t / LISTEN.leap)) : 0, tell = z.state === 'crouch' ? 0.4 * smooth(unit(t / 0.08)) + 0.35 * smooth(unit((t - 0.17) / 0.08)) + 0.25 * smooth(unit((t - 0.34) / 0.08)) : 0, coil = z.state === 'crouch' ? smooth(unit((t - LISTEN.tell + 0.14) / 0.12)) : 0, rear = tell * (1 - 0.6 * coil), run = unit((z.span - 0.9) / 0.6) * k, beat = Math.sin(z.walkPhase);
    const breath = Math.sin(z.clock * 2.6 + z.id) * 0.012, click = Math.max(0, Math.sin(z.clock * 5.3 + z.id * 2)) ** 12;
    if (z.state === 'crouch') {
      // Up on its haunches in three jerks, hands spread, the head snapping round to where the sound was. Then it folds down to spring.
      const shake = Math.sin(t * 55) * 0.02 * tell;
      z.body(24, -0.85 * rear + shake, 0, -0.1 * tell - 0.12 * coil, -0.14 * tell - 0.12 * coil, 0, 0.05 * tell - 0.3 * coil); z.to(JAW, 0.95 * tell, 20); z.to(HEAD_YAW, t < 0.17 ? 0.6 : t < 0.34 ? -0.45 : 0, 26);
    }
    else if (z.state === 'leap') { z.body(24, -0.35 + 0.7 * unit(t / LISTEN.leap), 0, 0.02, 0.1, 0, -0.1); z.to(JAW, 1, 30); z.to(HEAD_YAW, 0, 20); }
    else if (z.state === 'recover') { z.body(10, 0.24, 0, -0.14, 0.02, 0, -0.1); z.to(JAW, 0.3, 9); }
    else if (z.state === 'stagger') { z.body(17, -0.25, 0.3 * z.hurtSide, -0.1, -0.1, 0, 0.3); z.to(JAW, 0.7, 18); }
    else {
      const hot = z.state === 'chase';
      z.body(9, hot ? 0.1 + 0.1 * run * beat : -0.12, 0.1 * beat * k, breath + LEGS.bob * k * Math.sin(z.walkPhase * 2) - (hot ? 0.04 : 0), 0, 0, hot ? -0.05 : 0.18);
      // It cocks its head this way and that between the clicks.
      z.to(HEAD_YAW, hot ? 0 : 0.75 * Math.sin(z.clock * 0.9 + z.id), 6); z.to(JAW, hot ? 0.45 : 0.05 + 0.4 * click, hot ? 9 : 40);
    }
    z.headRoll = z.state === 'listen' || z.state === 'wander' ? 0.45 * Math.sin(z.clock * 0.63 + z.id * 3) : 0;
    z.trunk(LEGS.height, z.flinch, dt); walk(z, LEGS, leap, 0.6 * tell, rear);
  },
};
