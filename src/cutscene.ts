import * as THREE from 'three';
import { enemyMark } from './materials';
import type { Game } from './game';
import type { Pt } from './nav';
import type { Level } from './level';
import { Person, type Mood, type PersonId } from './people';
import { Zombie, type ZType, type StageMood } from './zombies';
import { mulberry32, mat, boxGeo } from './materials';
import { Kit } from './interiors/kit';
import { minibus } from './interiors/bus';
import { up } from './story';
import { SCENES } from './scenes';

type V3 = [number, number, number];
export interface Title { act?: string; name: string; when?: string }
/** One camera set-up. Positions are in the coordinates of `place`; the camera glides from `from` to `to`. */
export interface Shot {
  secs: number; place: number; night: number; light?: number;
  from: V3; to?: V3; look: V3; lookTo?: V3; fov?: number;
  /** Seconds of black at the start and the end. Without them it is a hard cut. */
  fadeIn?: number; fadeOut?: number;
  title?: Title; titleAt?: number;
  /** From the seat of the helicopter: where its floor is, which way its nose points, how far the head is turned from the door, up or down, and its bank. */
  fly?: (t: number) => [x: number, y: number, z: number, yaw: number, turn: number, pitch: number, bank: number];
  /** Out of that seat, onto the ground and to where the game begins: when, how long, the spot, and the way to face. */
  step?: { at: number; secs: number; to: [number, number]; face: number };
  start?: (s: Stage) => void;
  /** Every frame, with the seconds into the shot. */
  tick?: (s: Stage, t: number) => void;
  end?: (s: Stage) => void;
}

/** Somebody or something in a scene, walking a line of points. */
export class Actor {
  route: Pt[] = []; speed = 0; mood: Mood = ''; act: StageMood = 'walk'; face: number | null = null;
  /** Metres up from the floor, for what comes out of the water. */
  rise = 0;
  /** 1 is bent low, to get under a door frame. */
  duck = 0;
  /** How far a thrown body has turned over. */
  roll = 0;
  constructor(public who: Person | Zombie) {}
  get x() { return this.who.x; } get z() { return this.who.z; }
}

/** What a scene has to work with. All positions are local to the shot's place. */
export class Stage {
  people: Person[] = []; zombies: Zombie[] = []; actors: Actor[] = [];
  private props: THREE.Group[] = []; private done = new Set<string>();
  private rnd = mulberry32(77); place = 0; t = 0; private before = 0;
  constructor(public g: Game) {}

  at(x: number, z: number) { return up(this.place, x, z); }
  /** One of the survivors, or with `hue` a stranger in other colours. */
  person(id: PersonId, x: number, z: number, yaw = 0, hue?: number): Actor {
    const q = this.at(x, z), p = new Person(id, q.x, q.z, yaw);
    if (hue !== undefined) p.disguise(hue);
    this.people.push(p); return this.cast(new Actor(p));
  }
  /** Somebody already dressed. */
  extra(p: Person, x: number, z: number, yaw = 0): Actor { const q = this.at(x, z); p.put(q.x, q.z); p.yaw = yaw; this.people.push(p); return this.cast(new Actor(p)); }
  /** Something small, put down anywhere. It goes when the shot does. */
  place3(o: THREE.Group, x: number, y: number, z: number, ry = 0) { const q = this.at(x, z); o.position.set(q.x, y, q.z); o.rotation.y = ry; this.g.scene.add(o); this.props.push(o); return o; }
  zombie(type: ZType, x: number, z: number, yaw = 0): Actor {
    const q = this.at(x, z), k = new Zombie(type, q.x, q.z, this.rnd); k.yaw = yaw;
    this.zombies.push(k); return this.cast(new Actor(k));
  }
  /** A dead one in the clothes of a stranger. */
  risen(id: PersonId, x: number, z: number, yaw: number, hue: number): Actor {
    const q = this.at(x, z), p = new Person(id, q.x, q.z, yaw); p.disguise(hue);
    const k = Zombie.wearing(id, q.x, q.z, this.rnd, p); k.yaw = yaw;
    this.zombies.push(k); return this.cast(new Actor(k));
  }
  private cast(a: Actor) { this.actors.push(a); return a; }
  go(a: Actor, speed: number, ...points: [number, number][]) { a.speed = speed; a.route = points.map(([x, z]) => this.at(x, z)); }
  /** True once, when the shot passes `t`. */
  cue(t: number) { return this.before < t && this.t >= t; }
  once(name: string) { if (this.done.has(name)) return false; this.done.add(name); return true; }
  sound(name: string, x: number, z: number, gain = 1, rate = 1) { const q = this.at(x, z); this.g.audio.play(name, q.x, q.z, { gain, max: 60, spare: 0, rate, clear: true }); }
  blood(x: number, y: number, z: number, n = 1.4) { const q = this.at(x, z); this.g.vfx.blood(q.x, y, q.z, 0, 0, n); }
  shake(n: number) { this.g.cinema.shake = Math.max(this.g.cinema.shake, n); }

  /** A minibus that can drive, nose to +x, about its own middle. */
  bus() { return this.prop((l) => { minibus(l, 0, 0, true); }); }
  /** A small car with its lamps on, nose to +x. */
  car(color: number) {
    return this.prop((l) => {
      const k = l.kit;
      k.box(0, 0.3, 0, 4.2, 0.68, 1.8, color, 'grunge'); k.box(-0.15, 0.98, 0, 2.2, 0.48, 1.56, 0x1f2a3a); k.box(-0.15, 1.46, 0, 2.2, 0.09, 1.62, color, 'grunge');
      for (const x of [-1.25, -0.1, 0.95]) for (const z of [-0.76, 0.76]) k.box(x, 0.98, z, 0.1, 0.48, 0.08, color, 'grunge');
      for (const x of [-1.3, 1.3]) for (const z of [-0.8, 0.8]) k.box(x, 0, z, 0.68, 0.68, 0.26, 0x15161a);
      k.box(2.1, 0.32, 0, 0.1, 0.16, 1.7, 0x596064); k.box(-2.1, 0.32, 0, 0.1, 0.16, 1.7, 0x596064);
    }, (g) => {
      const lamp = (hex: number, glow: number, x: number, z: number) => { const m = new THREE.Mesh(boxGeo(0.05, 0.2, 0.36), mat(hex, 'none', glow, 1.8)); m.position.set(x, 0.72, z); g.add(m); };
      for (const z of [-0.6, 0.6]) { lamp(0xffe2a0, 0xffd58a, 2.12, z); lamp(0xa02a1c, 0xc0301c, -2.12, z); }
    });
  }
  private prop(build: (l: Level) => void, more?: (g: THREE.Group) => void) {
    // The kit only wants a group to draw into and somewhere to report hit boxes, and a moving prop has none.
    const g = new THREE.Group(), stand = { group: g, solid() {} } as unknown as Level;
    stand.kit = new Kit(stand); build(stand); stand.kit.finish(); more?.(g);
    this.g.scene.add(g); this.props.push(g); return g;
  }
  put(o: THREE.Object3D, x: number, z: number, yaw = 0) { const q = this.at(x, z); o.position.set(q.x, 0, q.z); o.rotation.y = yaw; }

  update(dt: number) {
    this.before = this.t; this.t += dt;
    for (const a of this.actors) {
      let { x, z, yaw } = a.who, left = a.speed * dt;
      while (left > 1e-6 && a.route.length) {
        const q = a.route[0], dx = q.x - x, dz = q.z - z, d = Math.hypot(dx, dz), go = Math.min(d, left);
        if (d > 1e-4) { x += dx / d * go; z += dz / d * go; yaw = turnTo(yaw, Math.atan2(dx, dz), dt * 8); }
        left -= go; if (d - go < 1e-3) a.route.shift();
      }
      if (!a.route.length && a.face !== null) yaw = turnTo(yaw, a.face, dt * 5);
      if (a.who instanceof Person) {
        a.who.stage(dt, this.g, x, z, yaw, a.mood);
        if (a.who.turned) {
          const k = Zombie.wearing(a.who.id, a.who.x, a.who.z, this.rnd, a.who);
          this.people.splice(this.people.indexOf(a.who), 1); this.zombies.push(k); a.who = k;
        }
      } else { a.who.stage(dt, this.g, x, z, yaw, a.act, a.roll); a.who.sink = a.rise + (a.act === 'thrown' ? a.who.sink : a.who.kneeling); a.who.duck += (a.duck - a.who.duck) * Math.min(1, dt * 4); }
    }
  }
  clear() {
    for (const g of this.props) { g.removeFromParent(); g.traverse((o) => { if (o instanceof THREE.Mesh && o.name.startsWith('kit-')) { o.geometry.dispose(); (o.material as THREE.Material).dispose(); } }); }
    this.props = []; this.people = []; this.zombies = []; this.actors = []; this.done.clear(); this.t = this.before = 0;
  }
}
function turnTo(a: number, b: number, k: number) { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; else if (d < -Math.PI) d += Math.PI * 2; return a + d * Math.min(1, k); }

/** Plays scenes with their own actors. The run itself stands still, and is exactly as it was once the scene is over. */
export class Cinema {
  /** Off in most tests, which want to get on with it. */
  enabled = true;
  shot: Shot | null = null; name = '';
  black = 0; title: Title | null = null; shake = 0;
  /** Where the camera is, for whatever depends on the storey being looked at. */
  at: Pt = { x: 0, z: 0 };
  readonly stage: Stage;
  private list: Shot[] = []; private n = 0; private clock = 0;
  private kept = { message: '', messageT: 0, night: 0 };
  private onEnd: (() => void) | null = null;
  private a = new THREE.Vector3(); private b = new THREE.Vector3();
  constructor(private g: Game) { this.stage = new Stage(g); }

  get on() { return !!this.shot; }
  play(name: string, onEnd: (() => void) | null = null): boolean {
    const list = SCENES[name];
    if (!this.enabled || !list || this.g.waveMode) return false;
    const g = this.g;
    if (this.on) this.skip();
    this.kept = { message: g.message, messageT: g.messageT, night: g.night };
    g.messageT = 0; g.wantFire = false; g.player.keys = {}; g.player.auto = null; g.bag = false; g.interactRelease();
    g.acts.card = null; g.moves.stop(); g.moves.noGrab = true; enemyMark.value = 0;
    this.name = name; this.list = list; this.n = -1; this.onEnd = onEnd; this.shake = 0;
    this.next();
    return true;
  }
  /** Straight to the end of the scene. */
  skip() { if (!this.on) return; this.shot!.end?.(this.stage); this.finish(); }

  private next() {
    this.shot?.end?.(this.stage);
    this.stage.clear(); this.title = null; this.g.level.city.heli.legs.visible = this.g.level.city.heli.group.visible = false;
    const s = this.list[++this.n];
    if (!s) { this.finish(); return; }
    this.shot = s; this.stage.place = s.place; this.black = s.fadeIn ? 1 : 0;
    const q = up(s.place, s.from[0], s.from[2]); this.at = q;
    this.g.setNight(s.night); this.g.lookFrom();
    s.start?.(this.stage); this.stage.update(1 / 60); this.aim(0);
  }
  private finish() {
    const g = this.g, end = this.onEnd; if (this.shot?.step) g.player.raise = 1;
    g.audio.hushVoice(); this.stage.clear(); this.shot = null; this.title = null; this.black = 0; this.onEnd = null; this.name = '';
    g.moves.noGrab = false; enemyMark.value = 1;
    g.message = this.kept.message; g.messageT = this.kept.messageT;
    g.setNight(this.kept.night); g.lookFrom(); g.sceneLight(1);
    g.player.camera.near = 0.05; g.player.camera.fov = 72; g.player.camera.updateProjectionMatrix(); g.player.syncCamera(0);
    end?.();
  }

  update(dt: number) {
    const s = this.shot!, g = this.g, stage = this.stage;
    g.wantFire = false;
    if (g.messageT > 0) g.messageT -= dt;
    this.shake = Math.max(0, this.shake - dt * 1.6); this.clock += dt;
    stage.update(dt); s.tick?.(stage, stage.t);
    if (this.shot !== s) return;
    const t = stage.t;
    this.title = s.title && t >= (s.titleAt ?? 1) ? s.title : null;
    this.black = Math.max(s.fadeIn ? 1 - t / s.fadeIn : 0, s.fadeOut ? 1 - (s.secs - t) / s.fadeOut : 0, 0);
    this.aim(Math.min(1, t / s.secs)); g.sceneLight(s.light ?? 1.9, this.down);
    g.sceneTick(dt, this.clock, this.at);
    if (t >= s.secs) this.next();
  }
  private bank = 0;
  /** How far the player is from the seat to standing on the ground, 0 to 1. */
  private get down() { const s = this.shot?.step; return s ? Math.max(0, Math.min(1, (this.stage.t - s.at) / s.secs)) : 0; }
  /** Sit in the door of the helicopter, boots over the edge, and look out. Leaves the point looked at in `a`. */
  private ride(s: Shot, o: Pt) {
    const { group, legs } = this.g.level.city.heli, cam = this.g.player.camera, [x, y, z, yaw, turn, pitch, bank] = s.fly!(this.stage.t);
    group.visible = legs.visible = true; group.position.set(x, y, z); group.rotation.set(bank, yaw, 0, 'YXZ');
    legs.position.set(0, 0, 0.62); legs.rotation.y = Math.PI;
    group.updateMatrix(); this.a.set(0, 1.16, 0.66).applyMatrix4(group.matrix);
    cam.position.set(this.a.x + o.x, this.a.y, this.a.z + o.z); this.at.x = cam.position.x; this.at.z = cam.position.z;
    let out = yaw + turn; const u = this.down;
    if (u > 0) {
      // A push off the floor, a drop onto bent knees, and then a few steps, turning to face the way to go.
      const { to, face } = s.step!, walk = Math.max(0, (u - 0.16) / 0.84), w = walk * walk * (3 - 2 * walk), hop = Math.min(1, u / 0.2), sx = this.a.x, sz = this.a.z, y0 = this.a.y;
      legs.visible = u < 0.1; const lz = sz + 1.1 * hop, ground = 1.65 - 0.5 * Math.max(0, 1 - Math.abs(u - 0.23) / 0.13) + Math.sin(walk * 22) * 0.035 * Math.sin(walk * Math.PI);
      cam.position.set(sx + (to[0] - sx) * w + o.x, u < 0.2 ? y0 + (ground - y0) * hop * hop : ground, lz + (to[1] - lz) * w + o.z); out += (face - out) * (w * w * (3 - 2 * w));
    }
    this.at.x = cam.position.x; this.at.z = cam.position.z; const c = Math.cos(pitch);   // the door looks along the machine's own +z
    this.a.set(cam.position.x - o.x + Math.sin(out) * c * 10, cam.position.y + Math.sin(pitch) * 10, cam.position.z - o.z + Math.cos(out) * c * 10); this.bank = -bank;
  }
  private aim(k: number) {
    const s = this.shot!, e = k * k * (3 - 2 * k) * 0.5 + k * 0.5, cam = this.g.player.camera, o = up(s.place, 0, 0), a = this.a, b = this.b;
    a.fromArray(s.from); if (s.to) a.lerp(b.fromArray(s.to), e);
    cam.position.set(a.x + o.x, a.y, a.z + o.z); this.at.x = cam.position.x; this.at.z = cam.position.z;
    a.fromArray(s.look); if (s.lookTo) a.lerp(b.fromArray(s.lookTo), e);
    if (s.fly) this.ride(s, o);
    const dx = a.x + o.x - cam.position.x, dy = a.y - cam.position.y, dz = a.z + o.z - cam.position.z;
    // The breath of somebody holding the camera, and any knock.
    const c = this.clock, h = this.g.player.shakeScale * (1 - this.down), j = Math.min(1, this.shake) ** 2 * h;
    cam.rotation.set(Math.atan2(dy, Math.hypot(dx, dz)) + h * 0.004 * Math.sin(c * 1.3) + j * 0.05 * Math.sin(c * 61), Math.atan2(-dx, -dz) + h * 0.005 * Math.sin(c * 0.9 + 1) + j * 0.05 * Math.sin(c * 53), j * 0.05 * Math.sin(c * 47));
    if (s.fly) cam.rotation.z += this.bank;
    const fov = s.fov ?? 55, near = s.fly ? 0.2 : 0.05; if (cam.fov !== fov || cam.near !== near) { cam.fov = fov; cam.near = near; cam.updateProjectionMatrix(); }
    this.g.player.lowerHands(); this.g.player.flashlight.intensity = this.g.player.flashlightOn ? 120 * this.down : 0; this.g.player.muzzle.intensity = 0;
    this.g.audio.setListener(cam.position.x, cam.position.z, cam.rotation.y);
  }
}
