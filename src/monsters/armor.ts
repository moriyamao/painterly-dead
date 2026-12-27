import * as THREE from 'three';
import { mat } from '../materials';
import type { Game } from '../game';
import type { Pt } from '../nav';
import { CITY, OFFSET, floorAt, heightAt } from '../floors';
import { rayBox } from '../physics';
import { attach, ARM_L, ARM_R, BOSS_EYE, ELBOW_L, ELBOW_R, LEGS, OUT_L, OUT_R, ROLL, smooth, unit, type PlayerSense, type Zombie } from '../zombies';
import type { Kind } from './kind';

/**
 * The big soldier. Steel in front, and nothing on his back but two straps. He cannot be beaten from where he is looking:
 * he has to be walked round, or made to run into something, or made to look the other way.
 */
/** `back`: how far off his facing somebody must stand to see bare skin. `turn` is radians a second, calm and once the shield is gone. */
export const PLATE = { back: 110 * Math.PI / 180, turn: [1.15, 1.6], blows: 6, within: 2, reel: 0.8, deaf: 2 };
export const BASH = { windup: 0.9, damage: 30, near: 2.05, reach: 2.4, rest: 0.75, every: 0.7 };
/** Both hands on the club, all the way round, and he goes round with it. */
export const WILD = { windup: 0.8, damage: 34, near: 2.2, reach: 2.65, rest: 1.35, spin: 2.6 };
export const CHARGE = { windup: 1.1, lock: 0.2, damage: 36, speed: 9.5, near: 4, far: 13, past: 3.5, stuck: 1.8, rest: 1, every: [5.5, 4] };
/** Somebody behind him and close: this long he puts up with it, and then he comes round with the shield. */
const FLANK = { near: 3, time: 0.75, turn: 4.6 };
const SHED = { at: 0.85, time: 1.6, fly: 0.7 }, HEED = { time: 1.4, turn: 5 };

export interface Gear {
  shield: THREE.Group; panel: THREE.Mesh; straps: THREE.Mesh[]; club: THREE.Group;
  /** Where the shield is held: place and turn, in his own space. */
  hold: Float32Array; held: boolean;
  /** His own clock, when the plates were last hit, and until when he does not mind. */
  t: number; blows: number[]; deaf: number;
  flank: number; about: boolean; run: number; far: number; rest: number; spin: number; after: 'bash' | 'wild' | 'rush';
  /** Dragging the edge along the ground. */
  drag: boolean; scrapeT: number; radioT: number; pathT: number;
  heed: Pt;
  /** The shield once it has left his hands: from where, to where, and for how long. */
  fly: { x: number; y: number; z: number; tx: number; tz: number; ry: number; t: number } | null;
}

const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
/** Come round towards `to`, never faster than `by`. Returns how far off he was. */
function turn(z: Zombie, to: number, by: number) { const d = wrap(to - z.yaw); z.yaw += Math.max(-by, Math.min(by, d)); return Math.abs(d); }
function guards(z: Zombie, x: number, z0: number) {
  const dx = x - z.x, dz = z0 - z.z, d = Math.hypot(dx, dz);
  return d < 1e-6 || (dx * Math.sin(z.yaw) + dz * Math.cos(z.yaw)) / d > Math.cos(PLATE.back);
}
const spot: Pt = { x: 0, z: 0 };
/** How far he could go this way before something stops him. */
function room(z: Zombie, yaw: number, far: number, g: Game, r = 0.45) {
  for (let s = 0.4; s <= far + 1e-6; s += 0.4) { const x = z.x + Math.sin(yaw) * s, y = z.z + Math.cos(yaw) * s; g.collide(x, y, r, spot); if (Math.hypot(spot.x - x, spot.z - y) > 0.03) return s - 0.4; }
  return far;
}
function begin(z: Zombie, state: 'bash' | 'wild' | 'brace' | 'rush' | 'stuck' | 'spent' | 'reel' | 'heed' | 'shed') { z.state = state; z.stateT = 0; z.path = null; z.breaking = false; }
function hunt(z: Zombie) { z.state = 'chase'; z.stateT = 0; z.path = null; z.gear!.pathT = 0; }
/** Whatever he was doing, he now knows about the player. */
function wake(z: Zombie, g: Game) {
  z.loose = true; z.lostT = 0; z.lastX = g.player.x; z.lastZ = g.player.z;
  if (z.state === 'wander' || z.state === 'investigate') { hunt(z); g.audio.speak(z, 'alert'); }
}

function strike(z: Zombie, g: Game, s: PlayerSense, reach: number, damage: number, ahead: number) {
  const front = (s.dx * Math.sin(z.yaw) + s.dz * Math.cos(z.yaw)) / (s.d || 1);
  if (s.d < reach && front > ahead && !g.player.evading && !g.sightBlocked(z.x, z.z, s.px, s.pz)) { g.damagePlayer(damage, z.x, z.z); g.player.shake = Math.max(g.player.shake, 0.9); }
}

/** What he is heard by: the edge of the shield on the ground, and a radio that nobody turned off. */
function noises(z: Zombie, dt: number, g: Game) {
  const q = z.gear!, x = z.x, y = z.z;
  if ((q.scrapeT -= dt) <= 0 && q.drag && q.held && z.stride > 0.4) {
    q.scrapeT = 0.8 + z.dice() * 0.25; g.audio.play('scrape', x, y, { gain: 1.1, max: 46, spare: 5 });
  }
  if (q.drag && q.held && z.stride > 0.4 && z.dice() < dt * 9) { const c = Math.cos(z.yaw), s = Math.sin(z.yaw), a = 0.72, b = -0.1; g.vfx.embers(x + c * a + s * b, heightAt(x, y) + 0.04, y - s * a + c * b, 1); }
  if ((q.radioT -= dt) <= 0) { q.radioT = 6 + z.dice() * 8; g.audio.play('static', x, y, { gain: 0.8, max: 30, spare: 6 }); }
}

function chase(z: Zombie, dt: number, g: Game, s: PlayerSense) {
  const q = z.gear!, p = g.player, { d, dx, dz, sees } = s, angry = z.phase === 2 ? 1 : 0;
  if (p.dead) { z.state = 'wander'; z.path = null; return; }
  if (sees) { z.lostT = 0; z.lastX = p.x; z.lastZ = p.z; } else z.lostT += dt;
  const face = Math.atan2(dx, dz), off = Math.abs(wrap(face - z.yaw));
  q.drag = angry ? false : !sees || d > (q.drag ? 6 : 7.5);
  q.flank = sees && d < FLANK.near && off > PLATE.back ? q.flank + dt : Math.max(0, q.flank - dt * 0.5);
  if (sees && z.cool <= 0) {
    const about = q.flank > FLANK.time;
    if (about || (d < (angry ? WILD.near : BASH.near) && off < 1.1)) {
      q.about = about; q.flank = 0; begin(z, angry ? 'wild' : 'bash');
      g.audio.speak(z, 'attack'); g.audio.swipe(z.x, z.z, (angry ? WILD : BASH).windup - 0.16); return;
    }
    if (z.chargeCd <= 0 && d > CHARGE.near && d < CHARGE.far && off < 0.5 && room(z, face, 1.8, g) >= 1.6) { begin(z, 'brace'); g.audio.speak(z, 'charge'); return; }
  }
  if ((q.pathT -= dt) <= 0) { z.setPath(p.x, p.z, g); q.pathT = d > 14 ? 1 : 0.4; }
  // The feet go where the path goes, but only as fast as he has turned that way.
  const at = z.path?.[z.pathI], way = at ? Math.atan2(at.x - z.x, at.z - z.z) : face, yaw = z.yaw, near = sees && d < 9;
  const go = d < 1.45 && sees ? 0 : Math.max(near ? 0.3 : 0.12, Math.cos(wrap(way - yaw)));
  if (go) z.follow(dt, z.pace * go, g); else if (off > 0.12) z.stepAhead(dt, 4.5, g);
  if (z.breaking) return;
  const want = near ? face : z.yaw === yaw ? way : Math.atan2((z.path?.[Math.min(z.pathI, z.path.length - 1)]?.x ?? p.x) - z.x, (z.path?.[Math.min(z.pathI, z.path.length - 1)]?.z ?? p.z) - z.z);
  z.yaw = yaw; turn(z, want, PLATE.turn[angry] * dt);
}

function rush(z: Zombie, dt: number, g: Game, s: PlayerSense) {
  const q = z.gear!, p = g.player, ox = z.x, oz = z.z, step = CHARGE.speed * dt;
  z.move(z.chargeDx * step, z.chargeDz * step, g); z.stepAhead(dt, 19, g);
  const along = (z.x - ox) * z.chargeDx + (z.z - oz) * z.chargeDz; q.run += along;
  if (Math.floor(z.stateT / 0.09) !== Math.floor((z.stateT - dt) / 0.09)) g.vfx.dust(z.x, 0, z.z, 2);
  const dx = s.px - z.x, dz = s.pz - z.z, d = Math.hypot(dx, dz);
  if (!z.chargeHit && d < z.radius + 0.85 && dx * z.chargeDx + dz * z.chargeDz > -0.2 && !p.evading && !g.sightBlocked(z.x, z.z, s.px, s.pz)) {
    z.chargeHit = true; g.damagePlayer(CHARGE.damage, z.x, z.z); g.audio.play('bash', z.x, z.z, { gain: 1, max: 40, clear: true });
    p.shake = 1.2; p.pull(z.chargeDx * 0.8, z.chargeDz * 0.8, g.collide);
    q.after = 'rush'; q.rest = 0.7; begin(z, 'spent'); z.chargeCd = CHARGE.every[z.phase - 1]; return;
  }
  if (along < step * 0.6) {
    begin(z, 'stuck'); z.chargeCd = CHARGE.every[z.phase - 1];
    g.audio.play('bash', z.x, z.z, { gain: 1.3, max: 46, clear: true }); g.audio.thud();
    g.vfx.dust(z.x + z.chargeDx * 0.8, 0.7, z.z + z.chargeDz * 0.8, 24); g.vfx.impact(z.x + z.chargeDx * 0.75, 1.3, z.z + z.chargeDz * 0.75, -z.chargeDx, 0.3, -z.chargeDz);
    p.shake = Math.max(p.shake, 0.9 - d * 0.05);
  } else if (q.run >= q.far) { q.after = 'rush'; q.rest = CHARGE.rest; begin(z, 'spent'); z.chargeCd = CHARGE.every[z.phase - 1]; }
}

/** The shield goes. It flies to the side with the most room, and stays where it lands. */
function throwShield(z: Zombie, g: Game) {
  const q = z.gear!; let best = -1, way = z.yaw + 1.2;
  for (const a of [1.2, 0.8, 1.7, -1.2, 2.3, -2]) { const r = room(z, z.yaw + a, 3.6, g, 0.5); if (r > best + 0.3) { best = r; way = z.yaw + a; } }
  z.settle(); const at = q.shield.getWorldPosition(new THREE.Vector3());
  q.held = false; z.phase = 2;
  q.fly = { x: at.x, y: at.y - z.sink, z: at.z, tx: z.x + Math.sin(way) * Math.max(0.7, best), tz: z.z + Math.cos(way) * Math.max(0.7, best), ry: way, t: 0 };
  g.audio.play('swish', z.x, z.z, { gain: 0.9, max: 20, rate: 0.7 });
}
function flying(z: Zombie, dt: number, g: Game | null) {
  const q = z.gear!, f = q.fly!, was = f.t; f.t += dt;
  const u = unit(f.t / SHED.fly), x = f.x + (f.tx - f.x) * u - z.x, y = f.z + (f.tz - f.z) * u - z.z, c = Math.cos(z.yaw), s = Math.sin(z.yaw), k = z.scale, high = f.y * (1 - u) + 1.5 * Math.sin(Math.PI * u) * (1 - u * 0.3) + 0.05;
  q.shield.position.set((x * c - y * s) / k, (high - z.sink) / k, (x * s + y * c) / k);
  q.shield.rotation.set(-Math.PI / 2 - (1 - u) * 5.2, f.ry - z.yaw, (1 - u) * 1.4, 'YXZ');
  if (g && was < SHED.fly && f.t >= SHED.fly) { g.audio.play('bash', f.tx, f.tz, { gain: 0.9, max: 40, rate: 1.25, clear: true }); g.audio.play('scrape', f.tx, f.tz, { gain: 0.8, max: 30, at: 0.08 }); g.vfx.dust(f.tx, 0.1, f.tz, 12); }
}

const m1 = new THREE.Matrix4(), v1 = new THREE.Vector3();
/** Bring a hand to `at`, a point in the space of the upper body. One frame behind, which nobody sees. */
function reach(z: Zombie, left: boolean, at: THREE.Vector3, rate: number) {
  // His own left is +x, which is armR.
  const arm = left ? z.armR : z.armL, A = 0.36, B = 0.4, x = at.x - arm.position.x, y = at.y - arm.position.y, d = at.z - arm.position.z, r = Math.max(0.3, Math.min(A + B - 0.01, Math.hypot(x, y, d)));
  const e = -Math.acos(Math.max(-1, Math.min(1, (r * r - A * A - B * B) / (2 * A * B)))), down = A + B * Math.cos(e), fore = B * Math.sin(e);
  const out = Math.asin(Math.max(-0.95, Math.min(0.95, x / (down || 1)))), pitch = wrap(Math.atan2(d, y) - Math.atan2(-fore, -down * Math.cos(out)));
  // An arm goes up in front, never round behind the back.
  z.to(left ? ARM_R : ARM_L, pitch > 1.2 ? pitch - Math.PI * 2 : pitch, rate); z.to(left ? ELBOW_R : ELBOW_L, e, rate); z.to(left ? OUT_R : OUT_L, left ? out : -out, rate);
}

export const ARMOR: Kind = {
  build(z) {
    const up = z.upper, cube = z.torso.geometry;
    const plate = mat(0x4c5535, 'grunge'), worn = mat(0x687048, 'grunge'), edge = mat(0x2a2f1f, 'grunge'), cloth = mat(0x3b4029, 'grunge'), black = mat(0x15181a, 'grunge'), skin = mat(0x8e7a66, 'grunge'), hand = mat(0x77705c, 'grunge'), raw = mat(0x5a1711, 'grunge'), blood = mat(0x4a0d0a, 'grunge'), strap = mat(0xe9dfbd), steel = mat(0x3d454b, 'grunge'), bare = mat(0x8c979c), glass = mat(0x101a1e), eye = mat(0x2a120a, 'none', BOSS_EYE);

    // ---- behind: bare skin, torn, and the two straps that hold it all on ----
    z.torso = attach(up, skin, 0.74, 0.64, 0.36, 0, 0.41, -0.05); attach(up, skin, 0.54, 0.26, 0.28, 0, 0.7, -0.08, 0.2);
    for (const [x, y, h, a] of [[-0.2, 0.52, 0.3, 0.35], [-0.12, 0.5, 0.34, 0.35], [0.2, 0.26, 0.24, -0.3], [0.03, 0.16, 0.2, 0.9]]) attach(up, raw, 0.045, h, 0.03, x, y, -0.225, 0, 0, a);
    const straps = [-1, 1].map((s) => attach(up, strap, 0.095, 0.8, 0.045, 0, 0.41, -0.245, 0.03, 0, s * 0.72, cube));
    attach(up, edge, 0.13, 0.13, 0.05, 0, 0.41, -0.268, 0, 0, Math.PI / 4, cube);
    for (const s of [-1, 1]) { attach(up, strap, 0.095, 0.05, 0.32, s * 0.27, 0.735, -0.06, 0.1, 0, 0, cube); attach(up, strap, 0.05, 0.07, 0.3, s * 0.325, 0.13, -0.1, 0, 0, 0, cube); }
    // what is left of the shirt hangs from the sides
    for (const [x, y, h, a] of [[-0.33, 0.3, 0.56, 0.06], [0.34, 0.34, 0.5, -0.05], [-0.24, 0.02, 0.26, 0.2], [0.2, 0.0, 0.3, -0.12], [0.02, -0.02, 0.22, 0.05]]) attach(up, cloth, 0.13, h, 0.06, x, y, -0.18, 0.04, 0, a);
    attach(up, cloth, 0.56, 0.28, 0.42, 0, -0.01, 0);

    // ---- in front: steel from the throat to the knees ----
    attach(up, plate, 0.8, 0.5, 0.2, 0, 0.5, 0.19, -0.05); attach(up, worn, 0.5, 0.3, 0.06, 0, 0.54, 0.295, -0.05, 0, 0, cube); attach(up, plate, 0.68, 0.2, 0.19, 0, 0.22, 0.2, 0.08); attach(up, plate, 0.6, 0.17, 0.18, 0, 0.07, 0.19, 0.1);
    for (const s of [-1, 1]) attach(up, plate, 0.09, 0.46, 0.26, s * 0.375, 0.42, 0.08);
    attach(up, plate, 0.3, 0.32, 0.12, 0, -0.14, 0.2, 0.12, 0, 0);
    attach(up, edge, 0.72, 0.05, 0.22, 0, 0.315, 0.2, 0, 0, 0, cube); attach(up, edge, 0.64, 0.04, 0.2, 0, 0.145, 0.2, 0, 0, 0, cube);
    // a collar as high as the mouth, open at the back
    attach(up, plate, 0.54, 0.24, 0.12, 0, 0.8, 0.2, -0.22); for (const s of [-1, 1]) attach(up, plate, 0.1, 0.22, 0.3, s * 0.255, 0.79, 0.07, -0.1, 0, s * -0.12);
    for (const [x, y, zz, w, h, a] of [[-0.18, 0.44, 0.33, 0.2, 0.26, 0.4], [0.15, 0.62, 0.325, 0.13, 0.16, -0.5], [0.08, 0.2, 0.3, 0.26, 0.1, 0.1], [-0.05, 0.8, 0.265, 0.18, 0.12, 0]]) attach(up, blood, w, h, 0.02, x, y, zz, -0.05, 0, a);
    for (const [x, y, h, a] of [[0.2, 0.46, 0.22, 0.8], [-0.06, 0.6, 0.18, 0.7]]) attach(up, bare, 0.014, h, 0.012, x, y, 0.33, 0, 0, a, cube);
    // three pouches on the belt, and the radio on the shoulder with its aerial
    for (const x of [-0.24, 0.24]) attach(up, cloth, 0.13, 0.15, 0.1, x, 0.02, 0.27, 0, 0, 0, cube);
    attach(up, black, 0.1, 0.18, 0.09, -0.31, 0.77, 0.16, -0.1, 0, 0.12, cube); attach(up, black, 0.016, 0.42, 0.016, -0.35, 1.02, 0.14, -0.1, 0, 0.1, cube); attach(up, bare, 0.06, 0.03, 0.012, -0.31, 0.79, 0.21, 0, 0, 0.12, cube);

    // ---- the helmet: a dome with a brim, dark glass with a crack across it, and one light behind ----
    z.head.position.set(0, 0.88, 0.06); z.shapeSkull(0.27, 0.3, 0.27); (z.skull as THREE.Mesh).material = hand;
    attach(z.head, plate, 0.4, 0.27, 0.42, 0, 0.11, -0.01); attach(z.head, worn, 0.3, 0.1, 0.32, 0, 0.225, -0.01); attach(z.head, edge, 0.42, 0.035, 0.44, 0, 0.045, 0.0, 0.05, 0, 0, cube);
    attach(z.head, plate, 0.36, 0.17, 0.12, 0, -0.03, -0.17, 0.1); for (const s of [-1, 1]) attach(z.head, plate, 0.06, 0.2, 0.22, s * 0.185, -0.03, -0.02);
    attach(z.head, glass, 0.32, 0.2, 0.07, 0, -0.045, 0.165, -0.08, 0, 0, cube); attach(z.head, edge, 0.34, 0.05, 0.09, 0, -0.16, 0.155, 0, 0, 0, cube);
    attach(z.head, eye, 0.075, 0.042, 0.03, -0.075, -0.03, 0.197, 0, 0, 0, cube);
    for (const [x, y, h, a] of [[0.05, -0.03, 0.17, 0.5], [0.09, -0.07, 0.12, -0.7], [0.01, 0.0, 0.1, 1.3], [0.1, -0.01, 0.09, 1.1]]) attach(z.head, bare, 0.011, h, 0.01, x, y, 0.206, -0.08, 0, a, cube);
    attach(z.head, blood, 0.1, 0.15, 0.03, 0.12, 0.1, 0.18, -0.2, 0, 0.3);

    // ---- arms: great round shoulders, and then torn sleeves over bare skin ----
    z.hangLegs(LEGS.armor, 0.19, 0.36);
    for (const [arm, fore, s] of [[z.armL, z.foreL, -1], [z.armR, z.foreR, 1]] as const) {
      arm.position.set(s * 0.44, 0.62, 0);
      attach(arm, plate, 0.32, 0.27, 0.38, s * 0.03, 0.03, 0, 0, 0, s * -0.25); attach(arm, worn, 0.24, 0.07, 0.3, s * 0.02, 0.155, 0, 0, 0, s * -0.25); attach(arm, edge, 0.3, 0.035, 0.36, s * 0.05, -0.095, 0, 0, 0, s * -0.2, cube);
      attach(arm, cloth, 0.23, 0.34, 0.25, 0, -0.2, 0); for (const x of [-0.07, 0.05]) attach(arm, cloth, 0.09, 0.2, 0.05, x, -0.36, -0.1, 0, 0, x);
      attach(fore, hand, 0.16, 0.34, 0.17, 0, -0.13, 0); attach(fore, s > 0 ? plate : raw, s > 0 ? 0.2 : 0.06, 0.2, s > 0 ? 0.2 : 0.05, 0, -0.17, s > 0 ? 0 : 0.075); attach(fore, black, 0.17, 0.19, 0.15, 0, -0.38, 0.01);
    }
    for (const [leg, knee, foot] of [[z.legL, z.kneeL, z.footL], [z.legR, z.kneeR, z.footR]] as const) {
      attach(leg, cloth, 0.29, 0.54, 0.33, 0, -0.18, 0); attach(leg, plate, 0.27, 0.32, 0.1, 0, -0.17, 0.155);
      attach(knee, cloth, 0.23, 0.44, 0.25, 0, -0.19, 0); attach(knee, black, 0.21, 0.17, 0.12, 0, -0.005, 0.13); attach(knee, plate, 0.22, 0.27, 0.09, 0, -0.23, 0.115);
      attach(foot, black, 0.24, 0.21, 0.44, 0, 0, 0.055, Math.PI);
    }

    // ---- the club: his own rifle, held by the barrel ----
    const club = new THREE.Group(); club.position.set(0, -0.4, 0.02); z.foreL.add(club);
    attach(club, steel, 0.045, 0.4, 0.045, 0, -0.12, 0, 0, 0, 0, cube); attach(club, black, 0.075, 0.3, 0.1, 0, -0.4, 0, 0, 0, 0, cube); attach(club, black, 0.05, 0.2, 0.07, 0, -0.38, 0.12, 0.2, 0, 0, cube); attach(club, edge, 0.07, 0.28, 0.17, 0, -0.66, -0.03, -0.12, 0, 0, cube); attach(club, blood, 0.08, 0.12, 0.18, 0, -0.75, -0.035, -0.12, 0, 0, cube);

    // ---- the shield: as tall as his chest, bent back at the sides, with a slot to look through ----
    const shield = new THREE.Group(); shield.rotation.order = 'YXZ'; z.group.add(shield);
    const panel = attach(shield, steel, 0.5, 1.2, 0.045, 0, 0, 0, 0, 0, 0, cube);
    for (const s of [-1, 1]) { attach(shield, steel, 0.17, 1.2, 0.04, s * 0.315, 0, -0.04, 0, s * 0.5, 0, cube); attach(shield, edge, 0.035, 1.22, 0.06, s * 0.385, 0, -0.08, 0, s * 0.5, 0, cube); }
    attach(shield, edge, 0.62, 0.05, 0.065, 0, 0.6, -0.005, 0, 0, 0, cube); attach(shield, bare, 0.6, 0.035, 0.06, 0, -0.6, -0.005, 0, 0, 0, cube);
    attach(shield, glass, 0.36, 0.13, 0.02, 0, 0.4, 0.022, 0, 0, 0, cube); for (const y of [0.325, 0.475]) attach(shield, edge, 0.42, 0.03, 0.035, 0, y, 0.022, 0, 0, 0, cube);
    for (const [x, y, h, a] of [[-0.12, 0.1, 0.42, 0.7], [-0.05, 0.05, 0.36, 0.72], [0.02, 0.02, 0.3, 0.75], [0.16, -0.3, 0.3, -0.4], [-0.17, -0.38, 0.22, 1.2], [0.1, 0.24, 0.16, 1.4]]) attach(shield, bare, 0.016, h, 0.01, x, y, 0.024, 0, 0, a, cube);
    for (const [x, y, w, h, a] of [[0.13, -0.05, 0.17, 0.3, 0.2], [-0.14, -0.22, 0.14, 0.2, -0.3]]) attach(shield, blood, w, h, 0.012, x, y, 0.024, 0, 0, a);
    attach(shield, black, 0.04, 0.3, 0.05, 0, 0.02, -0.07, 0, 0, 0, cube); attach(shield, black, 0.3, 0.05, 0.05, 0, -0.12, -0.07, 0, 0, 0, cube);

    z.gear = { shield, panel, straps, club, hold: new Float32Array([0.55, 0.62, 0.1, 0.15, 0.5, -0.06]), held: true, t: 0, blows: [], deaf: 0, flank: 0, about: false, run: 0, far: 0, rest: 0, spin: 0, after: 'bash', drag: true, scrapeT: 0, radioT: 2 + z.dice() * 4, pathT: 0, heed: { x: 0, z: 0 }, fly: null };
    z.chargeCd = 2.5;
  },

  guards,
  ray(z, ox, oy, oz, dx, dy, dz, box, settled) {
    if (!settled) z.settle();
    const q = z.gear!, t = rayBox(ox, oy, oz, dx, dy, dz, box), s = q.held ? z.rayMesh(q.panel, ox, oy, oz, dx, dy, dz) : Infinity;
    if (guards(z, ox, oz) || s < t) return { t: Math.min(t, s), core: false, plate: true };
    let c = Infinity; for (const m of q.straps) c = Math.min(c, z.rayMesh(m, ox, oy, oz, dx, dy, dz));
    return { t: Math.min(t, c), core: c < Infinity, plate: false };
  },

  struck(z, g, blows) {
    const q = z.gear!; wake(z, g); z.flinch = Math.max(z.flinch, 0.55);
    if (q.t < q.deaf) return;
    while (blows--) q.blows.push(q.t);
    q.blows = q.blows.filter((t) => q.t - t <= PLATE.within);
    if (q.blows.length < PLATE.blows || ['rush', 'stuck', 'shed', 'reel'].includes(z.state)) return;
    q.blows = []; q.spin = 0; begin(z, 'reel'); g.audio.cut(z); g.audio.speak(z, 'hurt'); g.audio.play('bash', z.x, z.z, { gain: 0.7, max: 40, rate: 1.4, clear: true });
  },
  hurt(z, g) {
    if (z.spawnedAdds || z.hp > z.maxHp / 2) return;
    z.spawnedAdds = true; g.onArmorHalf?.(z);
  },
  heeds(z, x, y, g) {
    if (z.state === 'dead') return;
    wake(z, g); if (['rush', 'stuck', 'shed'].includes(z.state)) return;
    const here = Math.hypot(x - z.x, y - z.z) < 0.35;
    Object.assign(z.gear!.heed, here ? { x: g.player.x, z: g.player.z } : { x, z: y }); z.gear!.spin = 0; begin(z, 'heed');
  },
  /** The canvas over the ends of the tents hangs lower than he is tall. */
  stoop(z, g) {
    if (floorAt(z.x, z.z) !== CITY) return 0;
    const x = z.x - OFFSET[CITY].x, y = z.z - OFFSET[CITY].z; let k = 0;
    for (const [a, b, c, d] of g.level.city.roofs) if (x > a && x < b && d - c < 7) k = Math.max(k, 1 - Math.min(Math.abs(y - c), Math.abs(y - d)) / 1.1);
    return 0.6 * smooth(unit(k * 1.6));
  },
  drop(z, dt) {
    const q = z.gear!, h = q.hold, k = 1 - Math.exp(-9 * dt);
    if (z.deadT <= dt * 1.5) for (const o of [q.shield, q.club]) o.traverse((m) => { m.userData.loose = true; });
    q.club.rotation.x += (-0.2 - q.club.rotation.x) * k;
    if (!q.held) { flying(z, dt, null); return; }
    // It stands for a moment without him, and then it goes over beside him.
    if (z.deadT < 0.25) return;
    const to = [0.95, 0.05 - z.sink / z.scale, 0.45, Math.PI / 2, 0.5, 0], fall = 1 - Math.exp(-Math.min(14, 26 * (z.deadT - 0.25)) * dt);
    for (let i = 0; i < 6; i++) h[i] += (to[i] - h[i]) * fall;
    q.shield.position.set(h[0], h[1], h[2]); q.shield.rotation.set(h[3], h[4], h[5]);
  },

  think(z, dt, g, s) {
    const q = z.gear!, p = g.player, { dx, dz } = s, face = Math.atan2(dx, dz), angry = z.phase === 2 ? 1 : 0;
    q.t += dt; z.cool -= dt; z.chargeCd -= dt; noises(z, dt, g); if (q.fly && q.fly.t < SHED.fly) flying(z, dt, g);
    if (z.spawnedAdds && z.phase === 1 && z.state !== 'rush' && z.state !== 'shed') { q.spin = 0; begin(z, 'shed'); g.audio.cut(z); g.audio.speak(z, 'roar'); }
    const was = z.stateT;
    switch (z.state) {
      case 'wander': case 'investigate': q.drag = true; return false;
      case 'chase': chase(z, dt, g, s); return true;
      case 'bash': case 'wild': {
        const A = z.state === 'bash' ? BASH : WILD, t = z.stateT += dt;
        // The aim is fixed a quarter of a second before the blow, and he puts his weight behind it.
        if (was < A.windup - 0.25) turn(z, face, (q.about ? FLANK.turn : PLATE.turn[angry] * 1.5) * dt);
        else if (was < A.windup - 1e-6) z.move(Math.sin(z.yaw) * 1.8 * dt, Math.cos(z.yaw) * 1.8 * dt, g);
        if (t < A.windup - 1e-6) return true;
        strike(z, g, s, A.reach, A.damage, z.state === 'bash' ? 0.35 : -0.1);
        g.audio.play(z.state === 'bash' ? 'bash' : 'swish', z.x, z.z, { gain: z.state === 'bash' ? 0.7 : 1, max: 30, rate: z.state === 'bash' ? 1.15 : 0.65, clear: true });
        q.after = z.state; q.rest = A.rest; q.spin = z.state === 'wild' ? WILD.spin : 0; begin(z, 'spent'); z.cool = A.rest + BASH.every; return true;
      }
      case 'brace':
        z.stateT += dt;
        for (const t of [0.34, 0.68]) if (was < t && z.stateT >= t) { g.audio.play('bash', z.x, z.z, { gain: 0.55, max: 40, rate: 1.5, clear: true }); if (q.held) g.vfx.embers(z.x + Math.sin(z.yaw) * 0.8, 1.1, z.z + Math.cos(z.yaw) * 0.8, 4); }
        if (was < CHARGE.windup - CHARGE.lock) turn(z, face, 2.4 * dt);
        if (z.stateT < CHARGE.windup - 1e-6) return true;
        begin(z, 'rush'); z.chargeHit = false; z.chargeDx = Math.sin(z.yaw); z.chargeDz = Math.cos(z.yaw); q.run = 0; q.far = Math.min(CHARGE.far + 1, s.d + CHARGE.past);
        return true;
      case 'rush': z.stateT += dt; rush(z, dt, g, s); return true;
      case 'stuck': z.stateT += dt; if (z.stateT >= CHARGE.stuck - 1e-6) { hunt(z); z.cool = 0.4; } return true;
      case 'spent':
        z.stateT += dt;
        // The club carries him round with it, from his right to his left.
        if (q.spin > 0) { const a = Math.min(q.spin, 7.5 * dt); z.yaw += a; q.spin -= a; }
        if (z.stateT >= q.rest - 1e-6) hunt(z);
        return true;
      case 'reel':
        z.stateT += dt; if (z.stateT < 0.45) z.move(-Math.sin(z.yaw) * 1.3 * dt, -Math.cos(z.yaw) * 1.3 * dt, g);
        if (z.stateT >= PLATE.reel - 1e-6) { hunt(z); q.deaf = q.t + PLATE.deaf; z.cool = Math.max(z.cool, 0.2); }
        return true;
      case 'heed':
        z.stateT += dt; turn(z, Math.atan2(q.heed.x - z.x, q.heed.z - z.z), HEED.turn * dt);
        if (z.stateT >= HEED.time - 1e-6) hunt(z);
        return true;
      case 'shed':
        z.stateT += dt;
        if (was < SHED.at && z.stateT >= SHED.at) { throwShield(z, g); p.shake = Math.max(p.shake, 0.4); }
        if (z.stateT >= SHED.time - 1e-6) { hunt(z); z.chargeCd = 1.5; }
        return true;
      default: hunt(z); return true;
    }
  },

  pose(z, wave, k, dt) {
    const q = z.gear!, t = z.stateT, s = z.state, two = z.phase === 2, breath = Math.sin(z.clock * 1.7) * 0.022;
    let rate = 9, grip = !q.held, bend = -0.75; const h: number[] = [0.55, 0.63, 0.06, 0.16, 0.5, -0.07];   // the shield at his side, its edge on the ground
    const put = (...v: number[]) => { for (let i = 0; i < 6; i++) h[i] = v[i]; };
    /** The right arm with the club. The left one follows the shield, or takes hold of the club as well. */
    const right = (r: number, pitch: number, elbow: number, out: number) => { z.to(ARM_L, pitch, r); z.to(ELBOW_L, elbow, r); z.to(OUT_L, out, r); };
    z.to(ROLL, 0, 8);
    switch (s) {
      case 'bash':
        rate = t < BASH.windup - 0.13 ? 9 : 26;
        if (rate < 20) { z.body(9, -0.02, 0.62, -0.1, -0.12, 0.12, 0.08); right(9, -0.9, -1.1, 0.1); put(0.5, 0.84, 0.02, -0.1, 0.8, -0.12); bend = -0.3; }
        else { z.body(24, 0.42, -0.5, -0.12, -0.02, 0.14, -0.2); right(20, 0.5, -0.5, 0.4); put(0.08, 0.9, 1.0, -0.12, -0.12, 0.05); }
        break;
      case 'wild':
        grip = true;
        if (t < WILD.windup - 0.13) { z.body(9, -0.06, -0.85, -0.08, -0.12, 0.13, 0.1); right(9, -1.35, -0.75, 0.75); bend = 0.9; z.to(ROLL, -0.14, 8); }
        else { z.body(24, 0.36, 0.75, -0.14, -0.06, 0.15, -0.15); right(24, -1.35, -0.12, -0.3); bend = -0.1; z.to(ROLL, 0.12, 18); }
        break;
      case 'brace': {
        const down = smooth(unit(t / 0.3)), beat = Math.max(0, 1 - Math.abs(t - 0.34) / 0.12, 1 - Math.abs(t - 0.68) / 0.12), shake = Math.sin(t * 44) * 0.012 * down, go = smooth(unit((t - 0.85) / 0.2));
        z.body(13, 0.2 + 0.34 * down + shake, 0.12 * go, -0.2 * down, -0.16 * down, 0.14, -0.42 * down); right(22, -1.5 + 0.55 * beat - 0.5 * go, -1.25 + 0.7 * beat, 0.25 - 0.35 * beat); bend = -0.6;
        rate = 16; put(0.14, 0.63 - 0.02 * beat, 0.5 - 0.05 * go, -0.12 * down, 0.05, 0); if (two) grip = false;
        break;
      }
      case 'rush': rate = 18; z.body(18, 0.62, 0.1 * wave, -0.12, -0.2, 0.03, -0.45); right(16, two ? -1.5 : 0.5 + 0.35 * wave, -0.7, 0.25); put(0.08, 0.74, 0.62, -0.1, 0.04, 0.03 * wave); break;
      case 'stuck': {
        const pull = Math.max(0, Math.sin(t * 5.2)) * (t > 0.35 ? 1 : 0), jolt = unit(1 - t / 0.18);
        rate = 20; z.body(16, 0.52 - 0.3 * jolt - 0.16 * pull, 0.12 * pull, -0.14, -0.14 - 0.1 * pull, 0.17, 0.2); right(14, two ? -1.7 : -1.2, -0.5, 0.35); put(0.1, 0.72, 0.52, -0.05, 0.05, 0.2 - 0.07 * pull); bend = 0.2; grip = false; z.to(ROLL, 0.07 * Math.sin(t * 5.2), 9);
        break;
      }
      case 'spent': {
        const heave = Math.sin(t * 7) * 0.035;
        if (q.after === 'wild') { grip = true; z.body(9, 0.5 + heave, 0.5, -0.16, -0.08, 0.17, 0.1); right(9, -0.95, -0.15, -0.15); bend = -0.2; z.to(ROLL, 0.12, 7); }
        else if (q.after === 'rush') { z.body(9, 0.42 + heave, 0, -0.14, -0.14, 0.15, 0.12); right(8, -0.5, -0.25, 0.2); put(0.34, 0.62, 0.42, 0.05, 0.25, 0.08); }
        else { z.body(t < 0.3 ? 20 : 7, 0.34 + heave, t < 0.3 ? -0.5 : -0.2, -0.1, -0.06, 0.13, -0.1); right(8, 0.1, -0.5, 0.35); put(0.16, 0.72, t < 0.3 ? 0.9 : 0.55, 0, 0, 0.04); }
        break;
      }
      case 'reel': { const w = unit(t / 0.12) * (1 - unit((t - 0.55) / 0.25)); rate = 20; z.body(17, -0.34 * w, 0.4 * w, -0.08, 0.05 * w, 0.12, -0.45 * w); right(16, -0.6 * w, -0.5, 0.2 + 0.85 * w); put(0.5 + 0.2 * w, 0.72 + 0.12 * w, 0.3 - 0.2 * w, -0.25 * w, 0.4 + 0.7 * w, -0.4 * w); z.to(ROLL, -0.14 * w, 14); if (two) grip = false; break; }
      case 'shed': {
        const shake = Math.sin(t * 40) * 0.025, off = t > 0.42, gone = t > SHED.at - 0.12;
        if (!off) { z.body(11, 0.46 + shake, 0.2, -0.14, -0.1, 0.15, 0.1); right(12, -1.2, -1.3, -0.35); put(0.22 + shake, 0.72, 0.5, 0.15, 0, shake * 3); }
        else if (!gone) { rate = 13; z.body(11, -0.2, 0.5, -0.02, -0.04, 0.15, -0.35); right(11, -1.0, -0.6, 0.5); put(0.5, 1.32, 0.1, -0.7, 0.5, -0.4); }
        else { rate = 26; z.body(18, t < 1.05 ? 0.4 : -0.24 + shake, t < 1.05 ? -0.55 : 0, -0.08, 0, 0.17, t < 1.05 ? -0.1 : -0.6 + shake); right(13, 0.3, -0.7, 0.75); if (q.held) put(0.3, 1.2, 0.7, 0.2, 0.2, 0); grip = false; }
        break;
      }
      case 'attack': { const up = z.windingUp; z.body(12, up ? -0.22 : 0.2, 0, -0.05, 0, 0.14, up ? -0.5 : 0); right(12, up ? 0.3 : -0.4, -0.6, 0.6); put(0.55, 0.72, 0.3, 0, 0.5, -0.1); break; }
      default: {
        const hot = z.alerted, close = hot && !q.drag, lean = (two ? 0.3 : close ? 0.25 : 0.17) + breath + 0.03 * Math.abs(wave);
        z.body(7, lean, (two ? -0.22 : close ? 0.1 : 0.06) + 0.1 * wave, close ? -0.06 : -0.03, -0.06, close ? 0.07 : 0.04, -lean + (hot ? 0.04 : 0.24));
        z.to(ROLL, close || two ? 0 : 0.05, 6);   // the weight of it pulls him down on that side
        if (z.breaking) { z.pound(1.2); right(24, -1.6 + 0.6 * Math.sin(z.clock * 12), -0.7, 0.12); }
        else if (two) right(7, -0.55 + 0.08 * wave, -0.35, 0.12); else right(7, -lean + 0.1 - 0.22 * wave, -0.3, 0.2);
        if (two) bend = -0.35;
        if (close) put(0.2, 0.71 + 0.012 * wave, 0.47, -0.03 + breath, 0.12, 0.015 * wave); else { h[1] += 0.01 * Math.sin(z.walkPhase * 2) * k; h[2] += 0.04 * wave; h[5] += 0.02 * wave; }
      }
    }
    const a = q.hold, e = 1 - Math.exp(-rate * 1.4 * dt); for (let i = 0; i < 6; i++) a[i] += (h[i] - a[i]) * e;
    q.club.rotation.x += (bend - q.club.rotation.x) * (1 - Math.exp(-12 * dt));
    if (q.held) { q.shield.position.set(a[0], a[1], a[2]); q.shield.rotation.set(a[3], a[4], a[5]); } else flying(z, 0, null);
    // The left hand: on the grip behind the shield, or on the barrel beside the other one, or flat against what he ran into.
    z.upper.updateMatrix();
    if (q.held) { q.shield.updateMatrix(); v1.set(0, 0.02, -0.1).applyMatrix4(q.shield.matrix).applyMatrix4(m1.copy(z.upper.matrix).invert()); reach(z, true, v1, 40); }
    else if (grip) { for (const o of [z.armL, z.foreL, q.club]) o.updateMatrix(); v1.set(0, 0.13, 0.03).applyMatrix4(q.club.matrix).applyMatrix4(z.foreL.matrix).applyMatrix4(z.armL.matrix); reach(z, true, v1, 40); }
    else { const up = s === 'stuck' || s === 'rush', r = s === 'reel' || s === 'shed'; z.to(ARM_R, up ? -1.75 : r ? 0.2 : -0.7, 13); z.to(ELBOW_R, up ? -0.35 : -0.6, 13); z.to(OUT_R, r ? 0.8 : 0.2, 13); }
  },
};
