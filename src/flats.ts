import * as THREE from 'three';
import type { Game } from './game';
import type { Door } from './level';
import type { Zombie, ZType } from './zombies';
import { OFFSET, floorAt } from './floors';
import { held } from './limits';
import { boxGeo, mat, uniqueMat } from './materials';
import { up, type Save } from './story';

/**
 * Three flats with a story of their own: the home cinema 2E, the sewing room 3E and Mr. Pruitt's store 4C.
 * Nothing in the campaign needs them. What has happened is read from doors, notes, pickups and the dead, so a save holds nothing extra.
 */
interface Post { door: string; storey: number; type: ZType; /** Where the plan puts them, and where they are kept until something wakes them. */ from: [number, number]; at: [number, number]; yaw: number; room: [number, number, number, number]; z: Zombie | null; done: boolean }
const post = (door: string, storey: number, type: ZType, from: [number, number], at: [number, number], yaw: number, room: [number, number, number, number]): Post => ({ door, storey, type, from, at, yaw, room, z: null, done: false });

/** What can be picked up in them, in plan coordinates: type, x, z, height. The keys lie in the flat next door. */
export const FLAT_PICKUPS: Record<number, readonly (readonly [string, number, number, number])[]> = {
  1: [['filmkey', 7.55, 12.2, 1.2], ['shells', 24.75, 15.5, 0.5], ['shells', 24.75, 16.6, 0.5], ['bottle', 17.4, 9.3, 0.5], ['bottle', 18.4, 9.3, 0.5]],
  2: [['sewkey', 14.45, 12.45, 1.1], ['bandage', 19.3, 15.8, 0.5], ['bandage', 19.3, 16.4, 0.5], ['bandage', 19.3, 17, 0.5], ['health', 20.9, 8.9, 0.5]],
  3: [['rounds', 10.5, 16.2, 0.5], ['rounds', 10.5, 17, 0.5], ['grenade', 10.5, 15.4, 0.5], ['shells', 10.7, 12, 0.5], ['ammo', 10.7, 12.9, 0.5], ['bell', 11.35, 16.75, 1.14]],
};
/** In the sewing room, how near a step may fall before she feels it, by the way it is taken. */
const FELT = { run: 9, walk: 2, creep: 0.8 };
/** After the film: seconds of dark before he turns, and until he comes. */
const DARK = { turn: 1.5, come: 2.6 };
const STORE = { x0: 2, x1: 12, z0: 8, z1: 18 }, HOOK = 1.2;

/** One worn picture of an old film: a child on a hill, waving. */
function frame() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 226; const q = c.getContext('2d')!, dot = (x: number, y: number, a: number, b: number) => { q.beginPath(); q.ellipse(x, y, a, b, 0, 0, 7); q.fill(); };
  q.fillStyle = '#c9c4b2'; q.fillRect(0, 0, 512, 226); q.fillStyle = '#e2ddcb'; dot(390, 60, 34, 34);
  q.fillStyle = '#8f8b7d'; dot(120, 250, 240, 110); q.fillStyle = '#5c594f'; dot(400, 270, 300, 120);
  q.fillStyle = '#2a2926'; q.fillRect(98, 60, 9, 96); dot(102, 62, 40, 30);
  dot(330, 88, 10, 12); q.beginPath(); q.moveTo(330, 96); q.lineTo(312, 142); q.lineTo(348, 142); q.fill(); q.fillRect(319, 140, 7, 20); q.fillRect(334, 140, 7, 20);
  q.lineWidth = 6; q.strokeStyle = '#2a2926'; q.beginPath(); q.moveTo(330, 108); q.lineTo(352, 78); q.moveTo(330, 108); q.lineTo(312, 124); q.stroke();
  q.lineWidth = 1.5; q.strokeStyle = '#efead8'; for (const x of [58, 214, 221, 447]) { q.beginPath(); q.moveTo(x, 0); q.lineTo(x + 5, 226); q.stroke(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export class Flats {
  private film = post('2E', 1, 'walker', [17.7, 12.65], [17.7, 12.65], -Math.PI / 2, [16, 26, 8, 18]);
  private sewing = post('3E', 2, 'runner', [20.6, 12.3], [19.4, 12.3], -Math.PI / 2, [18, 26, 8, 18]);
  private picture: THREE.Mesh; private glow = uniqueMat(0x6d6a5e, 'none', 0xffffff, 1);
  /** The ceiling light of 2E. He put it out for the film, so while the player is on that floor it stands in for the light off the screen. */
  private lamp: { light: THREE.PointLight; mat: THREE.MeshLambertMaterial; base: number; color: THREE.Color; at: THREE.Vector3 } | null = null; private dimmed = false;
  private t = 0; private darkT = -1; private inT = 0; private sprung = false; private hookT = 0; private rose = 0;

  constructor(private g: Game, scene: THREE.Scene) {
    for (const name of ['2E', '3E', '4C']) this.doors.set(name, g.level.doors.find((d) => d.name === name)!);
    const p = up(1, 16.3115, 12.65); this.picture = new THREE.Mesh(new THREE.PlaneGeometry(3.3, 1.46), this.glow);
    this.glow.map = this.glow.emissiveMap = frame();
    const lamp = g.level.ceiling.find((c) => c.light.position.x === 22 && c.light.position.z === 13); if (lamp) this.lamp = { ...lamp, color: lamp.light.color.clone(), at: lamp.light.position.clone() };
    this.picture.position.set(p.x, 1.3, p.z); this.picture.rotation.y = Math.PI / 2; this.picture.visible = false; scene.add(this.picture);
    // The cards on their doors, on the corridor side.
    if (!g.waveMode) for (const name of ['2E', '3E', '4C']) { const d = this.door(name), c = new THREE.Mesh(boxGeo(0.2, 0.15, 0.01), mat(0xe2dac2, 'none', 0xe2dac2, 0.3)); c.position.set(d.width / 2, 1.55, 0.065); d.pivot.add(c); }
  }

  private doors = new Map<string, Door>();
  private door(name: string) { return this.doors.get(name)!; }
  private inside([x0, x1, z0, z1]: Post['room'], f: number) { const p = this.g.player, x = p.x - OFFSET[f].x, z = p.z - OFFSET[f].z; return floorAt(p.x, p.z) === f && x > x0 && x < x1 && z > z0 && z < z1; }
  private near(k: { type: string; x: number; z: number }, q: Post) { return k.type === q.type && [q.from, q.at].some(([x, z]) => { const u = up(q.storey, x, z); return Math.hypot(k.x - u.x, k.z - u.z) < 0.3; }); }
  /** A checkpoint moves whoever stands close to the player. These two stay where they are, behind their doors. */
  keeps(k: Save['zombies'][number]) { return [this.film, this.sewing].some((q) => this.near(k, q) && !this.inside(q.room, q.storey)); }

  /** Two floors are still asleep when the player first comes up. She is at her machine all the same: her door is locked, and she can be heard. */
  early(k: { type: string; x: number; z: number }) { return this.g.storey === 2 && this.door('3E').locked && this.near(k, this.sewing); }
  /** Already there, or already over with: not to be woken a second time. */
  isUp(k: { type: string; x: number; z: number }) { return [this.film, this.sewing].some((q) => this.near(k, q) && (!this.door(q.door).locked || this.g.zombies.some((z) => this.near(z, q)))); }

  /** Is this one busy with its own thing? Then it does not think for itself this frame. */
  holds(z: Zombie, dt: number): boolean {
    for (const q of [this.film, this.sewing]) {
      if (!q.z && !q.done && this.near(z, q)) q.z = z;
      if (q.z !== z) continue;
      const seat = q === this.sewing, here = this.inside(q.room, q.storey), p = this.g.player;
      const d = Math.hypot(z.x - p.x, z.z - p.z);
      if ((p.act === 'takedown' && d < 2) || z.state === 'stagger' || z.state === 'down' || z.state === 'dead' || (here && this.wakes(q, d))) { this.release(q); return false; }
      const a = up(q.storey, ...q.at), turn = !seat && this.darkT > DARK.turn ? Math.min(1, (this.darkT - DARK.turn) / (DARK.come - DARK.turn)) : 0;
      let to = Math.atan2(p.x - z.x, p.z - z.z) - q.yaw; to = Math.atan2(Math.sin(to), Math.cos(to));
      z.stage(dt, this.g, a.x, a.z, q.yaw + to * turn * turn, 'idle');
      if (seat) this.sit(z);
      return true;
    }
    return false;
  }
  private wakes(q: Post, d: number) {
    const p = this.g.player, shot = p.muzzleT > 0;
    if (q === this.film) return shot || d < 1.6 || this.darkT > DARK.come;
    return shot || d < (p.crouching ? FELT.creep : !p.stepped ? 1.1 : p.sprinting ? FELT.run : FELT.walk);
  }
  private release(q: Post) {
    const z = q.z!, p = this.g.player; q.z = null; q.done = true;
    if (q === this.film) { if (this.darkT < 0) this.darkT = 0; }
    else { const a = up(2, 20.15, 12.3); z.offX = z.x - a.x; z.x = a.x; this.rose = 0.45; this.riser = z; }
    if (z.state !== 'wander') return;
    this.g.audio.play('gasp', z.x, z.z, { gain: 1.3, clear: true });
    z.investigate(p.x, p.z);
  }
  private riser: Zombie | null = null;
  /** On the stool, head over the needle, one foot on the treadle. */
  private sit(z: Zombie) {
    const beat = this.stitching ? Math.sin(this.t * 13) : 0;
    z.sink = -0.36; z.group.rotation.x = 0;
    z.legL.rotation.set(-1.42, 0, -0.1); z.legR.rotation.set(-1.42 + 0.03 * beat, 0, 0.1); z.kneeL.rotation.set(1.42, 0, 0); z.kneeR.rotation.set(1.3 - 0.06 * beat, 0, 0); z.footL.rotation.x = 0; z.footR.rotation.x = 0.12 + 0.14 * beat;
    z.upper.rotation.set(0.3 + 0.012 * beat, 0, 0); z.head.rotation.set(0.42, 0.05 * Math.sin(this.t * 0.7), 0);
    z.armL.rotation.set(-1.15, 0, -0.1); z.armR.rotation.set(-1.1 + 0.02 * beat, 0, 0.1); z.foreL.rotation.set(-0.35, 0, 0); z.foreR.rotation.set(-0.35, 0, 0);
  }
  /** A seam, a breath, the next seam. */
  private get stitching() { return this.t % 5.2 < 3.9; }

  /** The film runs until somebody has seen it with him. Behind a locked door it always runs. */
  private get running() { return this.g.powerOn && this.darkT < 0 && (this.door('2E').locked || !!this.film.z); }

  private dim(on: boolean, k: number) {
    const l = this.lamp; if (!l || (!on && !this.dimmed)) return;
    this.dimmed = on;
    if (on) { l.light.position.set(16.95, 1.45, 12.65); l.light.color.setHex(0xc9d2dc); l.light.intensity = 9 * k; l.mat.emissiveIntensity = 0; }
    else { if (this.g.storey < 4) l.light.position.copy(l.at); l.light.color.copy(l.color); l.light.intensity = this.g.powerOn ? l.base : 0; l.mat.emissiveIntensity = this.g.powerOn ? 1.6 : 0; }
  }

  update(dt: number) {
    const g = this.g, was = this.t; this.t += dt;
    const every = (n: number) => Math.floor(this.t / n) !== Math.floor(was / n), storey = g.storey;
    // 2E
    const run = this.running; this.picture.visible = run && storey === 1;
    this.dim(storey === 1, run ? this.glow.emissiveIntensity : 0);
    if (run && storey === 1) {
      const a = up(1, 22.5, 12.4); this.glow.emissiveIntensity = 0.9 + 0.07 * Math.sin(this.t * 31) + 0.1 * Math.sin(this.t * 7.3) * Math.sin(this.t * 2.1); this.glow.map!.offset.y = 0.004 * Math.sin(this.t * 23);
      if (every(0.34)) g.audio.play('mag.in', a.x, a.z, { gain: 0.3, max: 13, rate: 1.5, spare: 8 });
      if (every(1.02)) g.audio.play('wrap', a.x, a.z, { gain: 0.35, max: 13, rate: 1.7, spare: 8 });
      if (this.film.z && this.inside(this.film.room, 1)) {
        this.inT += dt;
        // It ends when his note has been read, or when the player has been in there for a while.
        if ((g.read.has('film') && !g.note && this.inT > 1.2) || this.inT > 40) { this.darkT = 0; g.audio.play('bolt', a.x, a.z, { gain: 1.1, clear: true }); g.say('The film is over.', 3); }
      }
    } else if (this.darkT >= 0) this.darkT += dt;
    // 3E
    if (this.rose > 0 && this.riser) {
      const z = this.riser, k = Math.min(1, dt / this.rose); this.rose -= dt; z.offX *= 1 - k; if (z.state !== 'dead') z.sink *= 1 - k;
      if (this.rose <= 0) { z.offX = 0; this.riser = null; }
    }
    if (storey === 2 && this.sewing.z && this.stitching && every(0.24)) { const a = up(2, 18.6, 12.3); g.audio.play('mag.in', a.x, a.z, { gain: 0.45, max: 14, rate: 0.8, spare: 8 }); }
    // 4C: whoever opens the door pulls the string.
    const d = this.door('4C'); if (d.open && !this.sprung && !held(g, d)) { if (this.strung) this.ring(d); this.sprung = true; }
  }

  // ---- 4C ------------------------------------------------------------------------------
  /** The string from the door to the bell is still up. */
  private get strung() {
    const g = this.g, o = OFFSET[3];
    return !this.sprung && !g.waveMode && !g.read.has('bell') && !g.pickups.some((k) => k.taken && !k.drop && k.x > o.x + STORE.x0 && k.x < o.x + STORE.x1 && k.z > o.z + STORE.z0 && k.z < o.z + STORE.z1);
  }
  /** After a checkpoint: a door that stood open has already been through this. */
  resume() { const d = this.door('4C'); this.sprung = d.open && !held(this.g, d); }
  private ring(d: Door) {
    const g = this.g, b = up(3, 7.6, 12.5);
    if (Math.hypot(d.x - g.player.x, d.z - g.player.z) > 14) return;
    for (let i = 0; i < 7; i++) g.audio.play('bell', b.x, b.z, { gain: 2 - i * 0.2, max: 60, at: i * 0.42, clear: i === 0 });
    g.player.shake = Math.max(g.player.shake, 0.2);
    g.emitNoise(b.x, b.z, 22, true); g.say('The bell. Everything on this floor heard that.', 4);
  }
  /** Is E on this door about the string? */
  owns(d: Door) { return d.name === '4C' && !d.open && !d.barricaded && this.strung; }
  tap(d: Door) {
    if (!d.tried) { d.tried = true; this.g.audio.pound(d.x, d.z, 0.3); this.g.say('It opens a finger wide. There\'s a string tied to the other side. A card says: READ MY NOTE NEXT DOOR IN 4D FIRST. PRUITT.', 7); }
    else this.g.setDoor(d, true);
  }
  prompt(d: Door) { return !d.tried ? 'E   Open door' : this.g.read.has('string') ? 'Hold E   Unhook the string      E   Open anyway' : 'E   Open anyway'; }
  /** Holding E with the note read. Returns how far along it is; at 1 the door is open and the bell is still. */
  unhook(d: Door, held: number): number {
    if (!d.tried || !this.g.read.has('string') || held < 0.3) return 0;
    this.hookT = held / HOOK; if (this.hookT < 1) return this.hookT;
    this.sprung = true; this.g.setDoor(d, true); this.g.say('The string comes off its hook. The bell stays quiet.', 4);
    return 1;
  }
}
