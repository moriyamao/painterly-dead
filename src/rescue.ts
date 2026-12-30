import { STUCK } from './squad';
import * as THREE from 'three';
import type { Game } from './game';
import type { Use } from './acts';
import type { Box, Pt } from './nav';
import type { ZType } from './zombies';
import { Puffs } from './puffs';
import { CITY, SEAM, floorAt } from './floors';
import { STEPS, up } from './story';
import { CITY_AT, type Spot } from './areas/spots';
import { CITY_ZOMBIES } from './areas/city';
import type { Fall } from './areas/city-parts';
import type { GateName } from './areas/bgc/fences';
import { glowMat, tongue } from './vfx';

/** Seconds: how long a tower takes to come down, and how long the clinic gate takes to go up. */
export const FALL_T = 7.5, GATE = { pushes: [1.5, 8], end: 22 };
const at = (id: string) => STEPS.findIndex((k) => k.id === id);
const PUFFS = 11, TONGUES = 5, DUST = 56, NEAR = 60, GLOWS = 9;
const EAST: Spot[] = [[139, 47], [140, 40], [139.4, 55], [141.5, 34]];

/** The prologue: from the helicopter to the gate of Marrow Court. Also everything in the city that burns, falls or flies. */
export class City {
  fell = false; power = false; open = false; wet = false;
  /** The clinic's lamps, for a moment before it has any power: 0 is dark, 1 as bright as they will be, and more is a surge. */
  flash = 0;
  gateT = -1; private pushes = 0; private blazeT = 0; private jetT = 0; private heliT = -1; private chopT = 0;
  private frame = 0; private flames: THREE.InstancedMesh; private smoke: Puffs; private chimneys: number[] = [];
  private d = new THREE.Object3D(); private col = new THREE.Color(); private kept: { color: THREE.Color; distance: number; decay: number }[] | null = null;
  private heard = new Set<string>();
  /** What the last tower to fall sends down the street. */
  private dust = new Puffs(DUST); private dusty: Fall | null = null; private dustT = 0;

  constructor(private g: Game) {
    const { fires } = g.level.city, home = g.level.storeys[CITY];
    fires.forEach((f, i) => { if (f.smoke) this.chimneys.push(i); });
    this.flames = new THREE.InstancedMesh(tongue, glowMat(0xffffff, { vertexColors: true }), fires.length * TONGUES);
    this.smoke = new Puffs(this.chimneys.length * PUFFS); this.dust.mesh.visible = false;
    this.flames.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.flames.frustumCulled = false; home.add(this.flames, this.smoke.mesh, this.dust.mesh);
  }

  /** Is there a roof over this point of the city? */
  sheltered(x: number, z: number) { const lx = x - up(CITY, 0, 0).x; return floorAt(x, z) === CITY && this.parts.roofs.some(([a, b, c, d]) => lx > a && lx < b && z > c && z < d); }
  private get id() { return STEPS[this.g.step].id; }
  /** The padlock on the army's gate is still on. */
  get locked() { return !this.parts.gates.north.want; }
  get here() { return this.g.storey === CITY; }
  /** The gate has gone as far as it will while Bautista is on his feet. */
  get stuck() { return !this.open && this.gateT >= STUCK; }
  /** How far up the gate is, 0 to 1. */
  get height() { return this.open ? 1 : Math.max(0, this.gateT) / GATE.end; }
  private get parts() { return this.g.level.city; }

  // ---- the story -----------------------------------------------------------------
  /** A new run: on the grass under the helicopter. */
  begin() {
    const g = this.g, q = up(CITY, ...CITY_AT.arrive);
    g.step = at('drop'); g.player.equip();
    g.teleportPlayer(q.x, 0, q.z); g.player.yaw = Math.PI / 2; g.player.pitch = 0; g.player.syncCamera(0);
    this.enter('drop'); g.saveCheckpoint(false);
  }

  enter(id: string, resumed = false) {
    const g = this.g, n = at(id), parts = this.parts;
    if (n >= at('fuel')) { if (this.here && !resumed) this.arrive(); this.shut(true); this.leave(); return; }
    this.shut(false);
    if (resumed) {
      g.cover.resume(n > at('cover'));
      this.fell = n >= at('card'); this.power = n >= at('ward'); this.open = n > at('bautista'); this.wet = n >= at('court');
      this.set('north', true); this.set('main', this.fell); this.set('south', n >= at('court')); this.set('west', false);
      this.jetT = 20; parts.water.stop();
      if (this.open) this.clear('gate'); if (this.wet) this.clear('blaze');
      this.gate('lobby', n >= at('card'), true); this.gate('north', n >= at('ward'), true); this.gate('south', n >= at('ward'), true);
      this.gateT = id === 'bautista' ? STUCK : -1; this.pushes = id === 'bautista' ? 2 : 0; this.blazeT = this.wet ? 9 : 0; parts.heli.group.visible = false;
    }
    const say = (text: string, t = 6) => g.say(text, t);
    if (!resumed && CITY_ZOMBIES[id]) this.rouse(CITY_ZOMBIES[id]);
    switch (id) {
      case 'drop': if (!resumed) { for (const k of ['lobby', 'north', 'south'] as const) this.gate(k, false, true); this.set('north', true); this.heliT = 0; } say('Pilot: "I can\'t stay, there\'s too much smoke. Marrow Court is the apartment building at the other end of 28th Street. Go!"', 7); break;
      case 'card': say(resumed ? 'Base: "The clinic doctors were staying at the hotel. One of them must have the card for the gate."' : 'Base: "28th Street is blocked, so you\'ll have to cut through the army clinic. You need a card to open the gate, and the doctors who have one were staying at the hotel."', 8); break;
      case 'cover': say(resumed ? 'Dizon: "The staff stairs are next to the lifts. Please hurry, I can\'t stay out here much longer."' : 'Dizon: "Is anybody on this channel? I can see your torch in the hotel. I\'m Corporal Dizon, I\'m hurt, and I can\'t cross this street on my own."', 7); if (!resumed) this.more = [7.2, 'Dizon: "Manalo went up to the balcony with the long rifle and stopped answering. Take the staff stairs, they\'re next to the lifts."']; break;
      case 'breaker': say('Base: "The clinic gate has no power. You can turn it back on at the power station on 26th Street. Go quietly, they\'re all over that street."', 7); break;
      case 'ward': say('Base: "You\'ve got lights! So they can see you now. Get to the clinic gate."', 6); break;
      case 'valve': say('Base: "There\'s a fuel truck on fire on High Street. There\'s a hydrant on the same street, and the fire engine on 7th Avenue should have the key that opens it."', 7); break;
      case 'court': say('Base: "That did it! Go right on 5th Avenue, then left on 28th Street. Marrow Court is at the end."', 7); break;
    }
  }

  /** Through the gate and into the park. It is the next step of the same walk: only the numbers change. */
  private arrive() {
    const g = this.g, p = g.player, z = Math.max(19.5, Math.min(22.5, p.z));
    for (const k of g.zombies) if (floorAt(k.x, k.z) === CITY) k.removed = true;
    p.x = Math.min(p.x - SEAM, 78.4); p.z = z; p.syncCamera(0); g.lookFrom();
    p.health = Math.max(p.health, 60); g.boss = null;
    g.audio.chain(79, 21); g.audio.bang(79, 21);
    g.banner = { act: 'Act 1', name: 'Blackout', when: 'Thursday, 10:40 pm', t: 5 };
    g.say('Base: "Sergeant? You\'re breaking up. Say again? Serg..."', 6);
  }
  /** Where a point of the city is drawn just now. */
  private put(x: number, z: number): Pt { return { x: x + this.g.level.storeys[CITY].position.x, z }; }

  /** Those of a new part turn up where the player is not looking. */
  private rouse(list: readonly [ZType, number, number][]) {
    const g = this.g, p = g.player;
    // Those left far behind are not coming back.
    for (const z of g.zombies) if (floorAt(z.x, z.z) === CITY && Math.hypot(z.x - p.x, z.z - p.z) > 48 && g.sightBlocked(p.x, p.z, z.x, z.z)) z.removed = true;
    this.late = [...list]; this.lateT = 0; this.appear(1);
  }
  /** Nobody appears in plain sight. Whoever would have waits until the player looks the other way, goes round a corner or is far enough off. */
  private late: (readonly [ZType, number, number])[] = []; private lateT = 0;
  private appear(dt: number) {
    if (!this.late.length || (this.lateT -= dt) > 0) return; this.lateT = 0.6;
    const g = this.g, p = g.player;
    this.late = this.late.filter(([type, x, z]) => {
      const q = up(CITY, x, z), spot = g.level.nav.randomNear(q.x, q.z, 1.2, g.rnd) ?? q, d = Math.hypot(spot.x - p.x, spot.z - p.z);
      if (d < 9 || (d < 26 && !g.sightBlocked(p.x, p.z, spot.x, spot.z))) return true;
      g.spawnZombie(type, spot.x, spot.z); return false;
    });
  }
  private shut(on: boolean) { const { open, shut } = this.g.level.gate; open.visible = !on; shut.visible = on; }
  /** A second thing to say, once the first has been read. */
  private more: [number, string] | null = null;
  private living() { let n = 0; for (const z of this.g.zombies) if (z.state !== 'dead' && floorAt(z.x, z.z) === CITY) n++; return n; }
  private hear(name: string) { if (this.heard.has(name)) return false; this.heard.add(name); return true; }

  update(dt: number) {
    if (!this.here) return;
    const g = this.g, p = g.player, x = p.x - up(CITY, 0, 0).x, z = p.z, id = this.id; this.appear(dt);
    if (this.more && (this.more[0] -= dt) <= 0) { if (id === 'cover') g.say(this.more[1], 7); this.more = null; }
    if (id === 'drop' && !this.fell && x < 151 && z > 12 && z < 30) {
      this.fell = true; this.bringDown('main'); this.gate('lobby', true);
      g.say('Base: "The tower! It\'s coming down! Get back!"', 5);
    }
    // One more goes while you are on High Street, and one as you turn towards home.
    if (id === 'valve' && x < 84 && z > 38 && z < 56 && this.hear('south')) { this.bringDown('south'); g.say('Base: "Another one just went down behind you. Don\'t stop."', 4); }
    if (id === 'court' && x < 51 && z < 32 && this.hear('west')) this.bringDown('west');
    if (this.gateT >= 0 && !this.open) this.raise(dt);
    if (this.wet && this.blazeT < 9) this.douse(dt);
  }

  // ---- the clinic gate ----------------------------------------------------------------
  private raise(dt: number) {
    const g = this.g, before = this.gateT; this.gateT = g.squad.down ? this.gateT + dt : Math.min(STUCK, this.gateT + dt); if (this.gateT === before) return;
    const q = up(CITY, ...CITY_AT.gate);
    if (Math.floor(this.gateT / 1.1) !== Math.floor(before / 1.1)) { g.audio.chain(q.x, q.z); g.emitNoise(q.x, q.z, 34, true); }
    if (this.pushes < GATE.pushes.length && this.gateT >= GATE.pushes[this.pushes]) {
      const n = this.pushes++, crowd = ([['walker', 'walker', 'runner'], ['walker', 'walker', 'walker', 'dog']] as ZType[][])[n];
      crowd.forEach((type, i) => {
        if (this.living() >= 18) return;
        const a = up(CITY, ...EAST[(i + n) % EAST.length]), spot = g.level.nav.randomNear(a.x, a.z, 1.5, g.rnd) ?? a;
        g.spawnZombie(type, spot.x, spot.z).investigate(g.player.x, g.player.z);
      });
      g.say(['Base: "It\'s slow. Hold on, it\'s coming up."', 'Base: "There\'s more coming from 9th Avenue, a lot more."'][n], 3.5);
    }
    if (this.gateT >= GATE.end) { this.open = true; this.clear('gate'); g.audio.bang(q.x, q.z); }
  }

  // ---- the burning truck -----------------------------------------------------------------
  private douse(dt: number) {
    const g = this.g, before = this.blazeT; this.blazeT += dt;
    const { fires } = this.parts, B = CITY_AT.blaze, o = up(CITY, 0, 0);
    for (const f of fires) if (!f.out && f.x > B.x0 && f.x < B.x1 + 1 && f.z > B.z0 && f.z < B.z1 && f.z < B.z0 + (this.blazeT - 0.6) * 2.7) { f.out = true; g.vfx.cloud(f.x + o.x, 0.8, f.z, 5, 1.1, 0.42); g.audio.hiss(f.x + o.x, f.z); }
    if (before < 7.5 && this.blazeT >= 7.5) this.clear('blaze');
  }
  /** One of the gates in the army's fence, or the hotel doors. `now` puts it there without the wait. */
  gate(name: GateName, open: boolean, now = false) {
    const k = this.parts.gates[name], { level } = this.g, o = up(CITY, 0, 0), i = level.colliders.findIndex((b) => b.minX === k.bar.minX + o.x && b.maxX === k.bar.maxX + o.x && b.minZ === k.bar.minZ && b.maxZ === k.bar.maxZ);
    k.want = open ? 1 : 0; if (now || !open) k.open = k.want;
    if (open && i >= 0) level.colliders.splice(i, 1); else if (!open && i < 0) level.colliders.push({ ...k.bar, minX: k.bar.minX + o.x, maxX: k.bar.maxX + o.x }); else return;
    level.nav.build(level.colliders, level.doors);
  }
  private slide(dt: number) {
    for (const [name, k] of Object.entries(this.parts.gates)) {
      if (k.open < k.want) { const was = k.open; k.open = Math.min(1, k.open + dt / k.seconds); if (name !== 'lobby' && Math.floor(was * k.seconds / 0.7) !== Math.floor(k.open * k.seconds / 0.7)) this.g.audio.chain(k.x + up(CITY, 0, 0).x, k.z); }
      const e = k.open * k.open * (3 - 2 * k.open); if (k.wreck) { k.panel.visible = k.open < 0.5; k.wreck.visible = !k.panel.visible; } else { k.panel.position.x = k.x + k.slide[0] * e; }
    }
  }
  /** The hydrant, once it is open: the water itself, steam while there is fire under it, and how loud it is from here. */
  private pour(dt: number, ex: number, ez: number) {
    const w = this.parts.water, g = this.g; if (!this.wet) { g.audio.water = 0; if (w.group.visible) w.stop(); return; }
    this.jetT += dt; const near = Math.hypot(w.group.position.x - ex, w.group.position.z - ez); if (near < 90) w.update(dt, this.jetT);
    const l = w.landing, x = w.group.position.x + l.x, z = w.group.position.z + l.z, d = Math.min(near, Math.hypot(x - ex, z - ez)); g.audio.water = Math.max(0, 1 - d / 34) ** 1.6 * w.force;
    if (this.blazeT > 0.8 && this.blazeT < 9 && Math.random() < dt * 7) { const o = up(CITY, 0, 0); g.vfx.cloud(x + o.x + (Math.random() - 0.7) * 3, 0.5, z + (Math.random() - 0.5) * 7, 2, 1.3, 0.34); }
  }
  /** A way that was shut is open from now on. */
  private clear(name: 'gate' | 'blaze') {
    const { level } = this.g, b = this.parts.bars[name], o = up(CITY, 0, 0), same = (k: Box) => Math.abs(k.minX - b.minX - o.x) < 1e-6 && Math.abs(k.maxX - b.maxX - o.x) < 1e-6 && k.minZ === b.minZ + o.z && k.maxZ === b.maxZ + o.z && k.maxY === b.maxY;
    const i = level.colliders.findIndex(same);
    if (i >= 0) { level.colliders.splice(i, 1); level.nav.build(level.colliders, level.doors); }
    if (name === 'gate') this.parts.gate.position.y = 3.35;
    else { for (const f of this.parts.fires) if (f.x > CITY_AT.blaze.x0 && f.x < CITY_AT.blaze.x1 + 1 && f.z > CITY_AT.blaze.z0 && f.z < CITY_AT.blaze.z1) f.out = true; }
  }

  // ---- things to press E at ----------------------------------------------------------------
  private use: Use = { x: 0, z: 0, prompt: '', run: () => {} };
  near(): Use | null {
    const g = this.g, id = this.id, u = this.use;
    const set = ([x, z]: Spot, prompt: string, run: () => void) => {
      const q = up(CITY, x, z); if (Math.hypot(q.x - g.player.x, q.z - g.player.z) > 2.1) return null;
      u.x = q.x; u.z = q.z; u.prompt = prompt; u.run = run; return u;
    };
    const N = this.parts.gates.north;
    if (!N.want) { const it = id === 'breaker' ? set(CITY_AT.north, 'E   Unlock the gate', () => { this.gate('north', true); g.audio.chain(up(CITY, N.x, N.z).x, N.z); }) : set(CITY_AT.north, 'Padlocked', () => {}); if (it) return it; }
    if (id === 'cover') { const up = g.cover.near(); if (up) return up; }
    if (id === 'breaker') return set(CITY_AT.breaker, 'E   Switch the power on', () => this.switchOn());
    if (!this.open && this.gateT < 0) {
      if (id === 'ward') return set(CITY_AT.panel, 'E   Use the card', () => { this.gateT = 0; this.pushes = 0; g.audio.powerUp(); });
      const shut = set(CITY_AT.panel, this.power ? 'It needs a card' : 'No power', () => {}); if (shut) return shut;
    }
    if (id === 'valve' && !this.wet) return set(CITY_AT.hydrant, g.items.has('handle') ? 'E   Open the hydrant' : 'It needs a key', () => { if (g.items.has('handle')) this.flood(); });
    return null;
  }
  private switchOn() {
    const g = this.g, q = up(CITY, ...CITY_AT.breaker);
    this.power = true; g.audio.powerUp(); this.gate('south', true); g.vfx.generatorSparks(q.x, q.z + 1); g.player.shake = Math.max(g.player.shake, 0.35);
    g.emitNoise(q.x, q.z, 45, true);
  }
  private flood() {
    const g = this.g, q = up(CITY, ...CITY_AT.hydrant);
    this.wet = true; this.blazeT = 0; this.jetT = 0; g.audio.chain(q.x, q.z); g.audio.gush(q.x, q.z - 1); 
  }
  /** The hydrant is on and the fire is out of the way. */
  get through() { return this.wet && this.blazeT >= 7.5; }

  // ---- towers --------------------------------------------------------------------------------
  bringDown(name: string) {
    const f = this.parts.falls[name], g = this.g; if (!f || f.t >= 0) return;
    f.t = 0; this.dusty = f; this.dustT = 0; const q = this.put(f.x, f.z);
    g.audio.play('groan', q.x, q.z, { gain: 2.4, max: 200, clear: true }); g.audio.play('glass', q.x, q.z, { gain: 1.4, max: 160, at: 0.9, clear: true }); g.audio.collapse(q.x, q.z); this.jolt(f, 0.7);
  }
  private jolt(f: Fall, n: number) { const g = this.g, q = this.put(f.x, f.z), e = g.cinema.on ? g.cinema.at : g.player, k = n * Math.max(0.15, 1 - Math.hypot(e.x - q.x, e.z - q.z) / 170); if (g.cinema.on) g.cinema.shake = Math.max(g.cinema.shake, k); else g.player.shake = Math.max(g.player.shake, k); }
  /** Standing or already down, without the fall itself. */
  set(name: string, down: boolean) { const f = this.parts.falls[name]; if (this.dusty === f && !down) this.dusty = null; f.t = down ? FALL_T : -1; this.pose(f); }
  private pose(f: Fall) {
    // It gives at the foot, hangs for a moment, and then goes faster and faster.
    const u = f.t < 0 ? 0 : Math.min(1, f.t / FALL_T), k = u < 0.12 ? u * u * 0.6 : 0.00864 + ((u - 0.12) / 0.88) ** 1.9 * 0.99136, sink = k * f.h;
    f.parts.forEach((p, i) => {
      const y = i * f.each - sink, high = i / f.parts.length; p.visible = y > -f.each && u < 1;
      p.position.set(f.lean[0] * k * high * 1.6, y, f.lean[1] * k * high * 1.6);
      p.rotation.set(f.lean[1] * 0.012 * k * (1 + high), 0, -f.lean[0] * 0.012 * k * (1 + high));
    });
    f.rubble.visible = u > 0.45; f.rubble.position.y = u < 0.85 ? -4 * (1 - (u - 0.45) / 0.4) : 0;
  }

  // ---- every frame, in play and in a scene ------------------------------------------------------
  tick(dt: number, t: number, eye: Pt) {
    const { level, vfx } = this.g, parts = this.parts, o = this.put(0, 0), ex = eye.x - o.x, ez = eye.z, d = this.d, still = this.frame === 0, cam = this.g.player.camera.position;
    this.frame++;
    for (const f of Object.values(parts.falls)) if (f.t >= 0 && f.t < FALL_T) {
      const was = f.t; f.t = Math.min(FALL_T, f.t + dt); this.pose(f);
      if (Math.floor(was / 0.16) !== Math.floor(f.t / 0.16)) {
        this.jolt(f, 0.45 + 0.6 * (f.t / FALL_T));
      }
      if (was < FALL_T * 0.72 && f.t >= FALL_T * 0.72) { this.g.audio.lands(f.x + o.x, f.z); }
    }
    this.roll(dt); this.slide(dt); this.pour(dt, ex, ez);
    // Flames far off are moved every fourth frame: nobody can tell.
    parts.fires.forEach((f, i) => {
      const near = Math.abs(f.x - ex) < NEAR && Math.abs(f.z - ez) < NEAR; if (!still && !near && (i + this.frame) % 4) return;
      for (let j = 0; j < TONGUES; j++) {
        const s = i * 3.7 + j * 2.1, h = f.out ? 0 : f.size * (0.8 + 0.24 * Math.sin(t * 6.1 + s) + 0.14 * Math.sin(t * 13.7 + s * 2)) * [1.25, 0.8, 0.7, 0.5, 0.42][j], r = f.out ? 0 : f.w * [0.46, 0.34, 0.32, 0.26, 0.24][j] * (1 + 0.12 * Math.sin(t * 8 + s));
        d.position.set(f.x + [0, -0.42, 0.45, -0.75, 0.8][j] * f.w * (f.turn ? 0.25 : 1), f.y, f.z + (f.turn ? [0, -0.42, 0.45, -0.75, 0.8][j] : Math.sin(s) * 0.2) * f.w); d.rotation.set(0.12 * Math.sin(t * 2.3 + s), s, 0.1 * Math.sin(t * 3.1 + s)); d.scale.set(r, h, r); d.updateMatrix();
        this.flames.setMatrixAt(i * TONGUES + j, d.matrix);
      }
      if (near && f.lit && !f.out && Math.random() < dt * 5) vfx.embers(f.x + o.x, f.y + f.size * 0.6, f.z, 1);
    });
    this.flames.instanceMatrix.needsUpdate = true;
    this.chimneys.forEach((n, c) => {
      if (!still && (c + this.frame) % 3) return; const f = parts.fires[n];
      for (let j = 0; j < PUFFS; j++) {
        const u = (t * 0.045 + j / PUFFS + c * 0.37) % 1, grow = (0.7 + u * 4.2) * (0.6 + f.size * 0.17) * Math.min(1, (1 - u) * 4, u * 14) * (f.out ? 0 : 1), hot = Math.max(0, 1 - u * 5.5), v = 0.006 + 0.009 * u + 0.002 * Math.sin(j * 5 + c);
        d.position.set(f.x + u ** 1.4 * 20 + Math.sin(c + j * 2 + t * 0.2) * u * 2.4, f.y + f.size * 0.9 + u * 32, f.z + u * 6 + Math.cos(c * 2 + j) * u * 2.4);
        const q = d.position; this.smoke.put(c * PUFFS + j, q.x, q.y, q.z, grow * 1.35, v + 0.07 * hot * hot, v * 0.92 + 0.02 * hot * hot, v * 0.95, 0.72 * Math.min(1, u * 9) * (1 - u) ** 0.8, c * 1.7 + j * 2.3 + t * 0.05);
      }
    });
    this.smoke.send();
    let heat = 0; for (const f of parts.fires) if (!f.out && f.y < 14) heat = Math.max(heat, Math.max(0, 1 - Math.hypot(f.x - ex, f.z - ez, f.y - cam.y) / 27) ** 1.7 * Math.min(1, f.size / 3.2));
    this.g.audio.heat = Math.min(1, heat); this.g.audio.pond = Math.max(0, 1 - Math.max(0, Math.hypot(ex + o.x - 52, ez - 30) - 4) / 15) ** 1.6; this.distant(dt, ex + o.x, ez);
    if (!this.here) return;
    // The condo's own lamps are lent to whatever burns nearest, so the city costs no light of its own.
    const lamps = level.ceiling; this.kept ??= lamps.map((c) => ({ color: c.light.color.clone(), distance: c.light.distance, decay: c.light.decay }));
    const lit = [...parts.fires.filter((f) => f.lit && !f.out), ...parts.lights.filter((l) => this.power || !l.power || this.flash > 0), ...(this.g.cover.on ? [this.g.cover.glow] : [])].sort((a, b) => Math.hypot(a.x - ex, a.z - ez) - Math.hypot(b.x - ex, b.z - ez));
    lamps.forEach(({ light }, i) => {
      const f = i < GLOWS ? lit[i] : undefined;
      if (!f) light.intensity = 0;
      else if ('color' in f) { light.position.set(f.x, f.y, f.z); light.color.setHex(f.color); light.distance = f.reach; light.decay = 1.4; light.intensity = f.level * (f.power && !this.power ? this.flash : 1); }
      else { light.position.set(f.x, f.y + 1.6, f.z); light.color.setHex(0xff8a34); light.distance = 21; light.decay = 1.35; light.intensity = 24 * (0.96 + 0.04 * Math.sin(t * 2.1 + i * 2)); }
    });
    parts.lamp.emissive.setHex(this.power ? 0x30ff60 : 0xff2010); parts.lamp.emissiveIntensity = this.power ? 2 : 0;
    parts.gate.position.y = this.height * 3.35;
    this.fly(dt);
  }

  private farT = 6; private farN = 0;
  /** The rest of the city: a siren nobody has turned off, a car alarm, and now and then more. */
  private distant(dt: number, x: number, z: number) {
    if (this.g.cinema.on && !this.here) return;
    if ((this.farT -= dt) > 0) return; const n = this.farN++; this.farT = 13 + (n * 7 % 5) * 3;
    const a = n * 2.4, name = ['siren', 'shots', 'alarm', 'groan', 'shots'][n % 5]; this.g.audio.play(name, x + Math.cos(a) * 34, z + Math.sin(a) * 34, { gain: name === 'groan' ? 0.7 : 0.42, max: 90 });
  }

  /** Dust boils out of the foot of the falling tower, rolls away on all sides and hangs there. */
  private roll(dt: number) {
    const f = this.dusty, d = this.d; this.dust.mesh.visible = !!f; if (!f) return;
    const t = this.dustT += dt; if (t > 19) { this.dusty = null; return; }
    for (let i = 0; i < DUST; i++) {
      const age = t - 0.5 - (i / DUST) * FALL_T, life = 6 + (i * 7 % 5), u = age / life, a = i * 2.4, out = 1 - Math.exp(-age * 0.42);
      const grow = u <= 0 || u >= 1 ? 0 : (3 + (i % 4) + out * 6) * Math.min(1, u * 9, (1 - u) * 2.2);
      d.position.set(f.x + f.lean[0] * 0.5 + Math.cos(a) * (f.w * 0.42 + out * (17 + i % 7 * 2)), 1.5 + (i % 5) * 2.2 + age * 1.3, f.z + f.lean[1] * 0.5 + Math.sin(a) * (f.d * 0.42 + out * (17 + i % 7 * 2)));
      const q = d.position, v = 0.05 + 0.025 * (i % 3); this.dust.put(i, q.x, q.y, q.z, grow * 1.3, v * 1.15, v, v * 0.86, u <= 0 || u >= 1 ? 0 : 0.85 * Math.min(1, u * 7, (1 - u) * 1.6), a + t * 0.06 * (i % 2 ? 1 : -1));
    }
    this.dust.send();
  }

  /** The helicopter turns its blades, and once the player is down it goes. */
  private fly(dt: number) {
    const { heli } = this.parts, g = this.g;
    if (!g.cinema.on && this.heliT >= 0) {
      this.heliT += dt; const t = this.heliT, k = Math.max(0, t - 1.5), [x, z] = CITY_AT.landing;
      heli.group.visible = t < 17; heli.legs.visible = false;
      heli.group.position.set(x + Math.max(0, t - 5) ** 2 * 0.9, 1.05 + k * k * 0.42, z - Math.max(0, t - 6) ** 1.6 * 0.5); heli.group.rotation.set(0, 0, -Math.min(0.16, Math.max(0, t - 4) * 0.04));
      if (t < 6 && Math.random() < 0.5) { const a = Math.random() * 6.3, q = up(CITY, x + Math.cos(a) * 5, z + Math.sin(a) * 5); g.vfx.dust(q.x, 0.3, q.z, 1); }
      if (t >= 17) this.heliT = -1;
    }
    if (!heli.group.visible) return;
    heli.rotor.rotation.y += dt * 31; heli.tail.rotation.z += dt * 44;
    if ((this.chopT -= dt) <= 0) { this.chopT = 0.092; const p = heli.group.position, q = up(CITY, p.x, p.z); g.audio.chop(q.x, q.z, g.cinema.on && heli.legs.visible ? 0.5 : 1 - Math.min(0.9, p.y / 90)); }
  }

  /** Give the lamps back. */
  leave() {
    if (!this.kept) return;
    this.g.level.ceiling.forEach((c, i) => { const k = this.kept![i]; c.light.color.copy(k.color); c.light.distance = k.distance; c.light.decay = k.decay; c.light.intensity = this.g.powerOn ? c.base : 0; });
    this.kept = null; this.parts.heli.group.visible = false; this.heliT = -1;
  }

  /** For tests: do what this step asks. */
  complete(id: string) {
    const g = this.g;
    switch (id) {
      case 'drop': this.gate('lobby', true, true); this.fell = true; this.set('main', true); break;
      case 'card': g.items.add('card'); break;
      case 'cover': g.cover.complete(); break;
      case 'breaker': this.gate('north', true, true); this.gate('south', true, true); this.power = true; break;
      case 'ward': this.gateT = STUCK; this.pushes = 2; break;
      case 'bautista': this.open = true; this.clear('gate'); break;
      case 'valve': g.items.add('handle'); this.wet = true; this.blazeT = 9; this.clear('blaze'); break;
      case 'court': { const q = up(CITY, ...CITY_AT.court); g.teleportPlayer(q.x, 0, q.z); }
    }
  }
}
