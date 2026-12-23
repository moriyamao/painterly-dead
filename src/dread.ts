import { Vector3 } from 'three';
import type { Game } from './game';
import { floorAt, inCondo } from './floors';
import { mulberry32 } from './materials';
import { Zombie, HORROR } from './zombies';
import { STEPS } from './story';
import { LOOK_BACK } from './player';

/** Loud enough already: nothing is staged during these. */
const LOUD = new Set(['siege', 'final', 'run', 'turned', 'hold', 'signal', 'hulk', 'ferry', 'done']);
type Kind = 'watch' | 'behind' | 'glimpse' | 'stalk' | 'face';
export type Fright = 'treads' | 'breath' | 'whisper' | 'far' | 'knock' | 'creak' | 'lamps' | 'torch' | 'watch' | 'stalk';
const IN_VIEW = 0.95, LOOKED_AT = 0.34;

/**
 * What the night does while nothing is happening. Sounds that are not there, lamps that fail, and somebody
 * who stands and looks, and who only comes closer while nobody is looking. The follower does little harm:
 * it is there so that looking back is worth it, and so that not looking back is worse.
 * It draws its own random numbers, so a seeded run stays the same with or without it.
 */
export class Dread {
  /** How much of the torch, and of the lamps in the building, is left this frame. */
  light = 1; lamps = 1;
  figure: Zombie | null = null; kind: Kind | null = null;
  /** The last thing it did, and how often each has happened. Read by the tests. */
  last: Fright | '' = ''; readonly count: Partial<Record<Fright | Kind, number>> = {};
  private rnd = mulberry32((Math.random() * 2 ** 31) | 0);
  private clock = 0; private dark = 0; private flick = 0; private fail = 0; private lampT = 0;
  private next = 16; private calmT = 0; private figureAt = 65; private stalkAt = 150; private glimpseAt = -1;
  private stare = 0; private lived = 0; private met = false;
  private crumbs: { x: number; z: number }[] = []; private along = 0; private cueT = 0;
  private treadT = 0; private echo = -1; private walking = false; private looking = false; private beatT = 0;
  private body: Zombie | null = null;

  constructor(private g: Game) {}

  /** The torch goes out for this long. */
  blackout(seconds: number) { this.dark = Math.max(this.dark, seconds); this.g.audio.click(); }

  update(dt: number) {
    const g = this.g, p = g.player; this.clock += dt;
    this.failing(dt);
    if (!HORROR.dread) return;
    this.follow();
    let hunted = false, near = Infinity;
    for (const z of g.zombies) {
      if (z.state === 'dead' || floorAt(z.x, z.z) !== floorAt(p.x, p.z)) continue;
      const d = Math.hypot(z.x - p.x, z.z - p.z);
      if (z.alerted && d < 22) hunted = true;
      if (d < near && !this.sees(z.x, z.z, IN_VIEW)) near = d;
    }
    // Something is close, and it is not in front of you.
    if (near < 6.5) {
      if (this.dark <= 0) this.light = Math.min(this.light, 1 - 0.4 * (1 - near / 6.5) * (Math.sin(this.clock * 31) * Math.sin(this.clock * 47.3) > 0.25 ? 1 : 0));
      if ((this.beatT -= dt) <= 0) { this.beatT = 0.65 + near * 0.09; g.audio.pulse(0.34 * (1 - near / 8)); }
    }
    const calm = !hunted && !g.boss && !LOUD.has(STEPS[g.step].id) && !p.dead && !p.held && (!g.waveMode || g.director.countdown > 0);
    if (!calm) { this.calmT = 0; this.next = Math.max(this.next, 9); this.treadT = 0; this.glimpseAt = -1; if (this.kind && this.kind !== 'face') this.leave(); }
    else { this.calmT += dt; this.next -= dt; this.figureAt -= dt; this.stalkAt -= dt; }
    this.treads(dt);
    if (this.kind) this.haunt(dt);
    else if (calm) {
      const alone = !g.people.some((k) => Math.hypot(k.x - p.x, k.z - p.z) < 9);
      // Look back often enough, and one day somebody is there.
      const back = p.back > 0.35;
      if (back && !this.looking && alone && this.figureAt <= 0 && this.rnd() < 0.45) this.standBehind();
      this.looking = back;
      if (this.glimpseAt > 0 && (this.glimpseAt -= dt) <= 0 && alone) this.glimpse();
      if (this.next <= 0) { this.next = 11 + this.rnd() * 15; this.fright(alone); }
    }
  }

  // ---- lamps -------------------------------------------------------------------------
  private failing(dt: number) {
    const buzz = (k: number) => Math.sin(this.clock * 61 + k) * Math.sin(this.clock * 23.7 + k) > -0.12 ? 1 : 0.1;
    this.light = 1; this.lamps = 1;
    if (this.flick > 0) { this.flick -= dt; this.light = buzz(0); if (this.flick <= 0 && this.fail > 0) { this.blackout(this.fail); this.fail = 0; } }
    if (this.dark > 0) { this.dark -= dt; this.light = 0; }
    if (this.lampT > 0) { this.lampT -= dt; this.lamps = this.lampT < 1.1 ? 0.03 : buzz(2); }
  }

  // ---- small things ------------------------------------------------------------------
  /** Do one, chosen so that the same thing never comes twice running. */
  fright(alone = true, want?: Fright): Fright | '' {
    const pool: [Fright, number][] = [['treads', 3], ['breath', 2], ['whisper', 1.6], ['far', 4], ['knock', 2], ['creak', 2], ['lamps', 1.6], ['torch', 2]];
    if (alone && this.figureAt <= 0) pool.push(['watch', 5]);
    if (alone && this.stalkAt <= 0) pool.push(['stalk', 9]);
    for (let tries = 0; tries < 6; tries++) {
      let pick = want;
      if (!pick) {
        const open = pool.filter(([k]) => k !== this.last && (alone || !['treads', 'breath', 'whisper'].includes(k)));
        let r = this.rnd() * open.reduce((s, [, w]) => s + w, 0);
        pick = (open.find(([, w]) => (r -= w) < 0) ?? open[0])[0];
      }
      if (this.does[pick]()) { this.last = pick; this.count[pick] = (this.count[pick] ?? 0) + 1; return pick; }
      if (want) break;
    }
    return '';
  }
  /** A place this far behind the player's back. */
  private behind(d: number, side = 0) { const p = this.g.player; return { x: p.x + Math.sin(p.yaw + side) * d, z: p.z + Math.cos(p.yaw + side) * d }; }
  private does: Record<Fright, () => boolean> = {
    treads: () => this.treads(), breath: () => this.breath(), whisper: () => this.whisper(), far: () => this.far(), knock: () => this.knock(), creak: () => this.creak(),
    lamps: () => this.lampsOut(), torch: () => this.torch(), watch: () => this.watch(), stalk: () => this.stalk(),
  };
  private sound(name: string, other: string) { return this.g.audio.has(name) ? name : other; }

  private treadsOn = 0;
  private treads(dt?: number): boolean {
    if (dt === undefined) { this.treadT = 9 + this.rnd() * 4; this.treadsOn = 0; return this.g.player.moving; }
    const g = this.g, p = g.player;
    if (this.echo >= 0 && (this.echo -= dt) < 0) { const q = this.behind(2.4); g.audio.play(inCondo(q.x, q.z) ? 'step.soleB' : 'step.wet', q.x, q.z, { gain: 0.62, max: 14, clear: true }); }
    if (this.treadT > 0) {
      this.treadT -= dt;
      if (p.back > 0.5) { this.treadT = 0; this.echo = -1; }
      // Yours, and then another one. When you stop, it takes one step more.
      else if (p.stepped) { this.echo = 0.17; this.treadsOn++; }
      else if (this.walking && !p.moving && this.treadsOn > 2) { this.echo = 0.42; this.treadT = 0; }
    }
    this.walking = p.moving;
    return true;
  }
  private breath() { const q = this.behind(0.7, 0.5 * (this.rnd() < 0.5 ? -1 : 1)); this.g.audio.play(this.sound('rec.breath', 'gasp'), q.x, q.z, { gain: 0.5, max: 8, clear: true, rate: 0.72 }); return true; }
  private whisper() { const q = this.behind(0.8, this.rnd() < 0.5 ? -0.9 : 0.9); this.g.audio.play('whisper', q.x, q.z, { gain: 0.55, max: 8, clear: true }); return true; }
  private far() {
    const p = this.g.player, out = !inCondo(p.x, p.z), names = ['rec.scream', 'rec.laugh', 'rec.wail', 'rec.gate', 'rec.growl', 'rec.moan', ...(out ? ['rec.crows', 'rec.crows'] : [])].filter((n) => this.g.audio.has(n));
    const q = this.behind(13 + this.rnd() * 9, (this.rnd() - 0.5) * 2.6), name = names.length ? names[Math.floor(this.rnd() * names.length)] : this.rnd() < 0.5 ? 'person.turn' : 'screamer.idle';
    this.g.audio.play(name, q.x, q.z, { gain: 1.5, max: 44, rate: name === 'rec.laugh' ? 0.78 : name === 'rec.scream' ? 0.9 : 1 }); return true;
  }
  private door(free: boolean) {
    const g = this.g, p = g.player; let best = null as (typeof g.level.doors)[number] | null, least = 10;
    for (const d of g.level.doors) {
      const off = Math.hypot(d.x - p.x, d.z - p.z);
      if (d.open || off < 3 || off > least || floorAt(d.x, d.z) !== floorAt(p.x, p.z) || (free && (d.locked || d.barricaded || d.isExit || this.sees(d.x, d.z, IN_VIEW + 0.15)))) continue;
      best = d; least = off;
    }
    return best;
  }
  /** Three knocks, from the other side. */
  private knock() { const d = this.door(false); if (!d) return false; [0, 0.42, 0.9].forEach((at, i) => this.g.audio.play('pound', d.x, d.z, { gain: 0.5 + i * 0.12, max: 24, at, clear: true, rate: 1.12 })); return true; }
  /** A door you had shut. */
  private creak() { const d = this.door(true); if (!d) return false; this.g.setDoor(d, true); this.g.audio.play('creak', d.x, d.z, { gain: 1, max: 24, clear: true }); return true; }
  private lampsOut() { this.lampT = 2.8; const p = this.g.player; this.g.audio.play('buzz', p.x, p.z, { gain: 0.5, max: 20, clear: true }); return true; }
  private torch() {
    if (!this.g.player.flashlightOn) return false;
    const p = this.g.player; this.flick = 1.2; this.fail = 1.3 + this.rnd(); this.g.audio.play('buzz', p.x, p.z, { gain: 0.35, max: 20, clear: true });
    if (this.figureAt <= 0 && this.rnd() < 0.55) this.glimpseAt = this.flick + this.fail - 0.06;
    return true;
  }

  // ---- somebody ----------------------------------------------------------------------
  /** Is this place in front of the eyes, within `half` radians of the middle? */
  sees(x: number, z: number, half: number) {
    const p = this.g.player, yaw = p.viewYaw, dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz) || 1;
    return (-Math.sin(yaw) * dx - Math.cos(yaw) * dz) / d > Math.cos(half) && !this.g.sightBlocked(p.x, p.z, x, z);
  }
  /** Taller than people are, too thin, and nearly black. It does not breathe. */
  private somebody() {
    if (this.body) return this.body;
    const z = new Zombie('screamer', 0, 0, this.rnd);
    z.group.scale.set(z.scale * 0.88, z.scale * 1.2, z.scale * 0.88);
    z.parts.forEach((o, i) => { const t = z.tones[i], l = (t.r + t.g + t.b) / 3; if (o === z.skull) t.setRGB(0.5, 0.49, 0.45); else t.setScalar(l * 0.045); });
    return this.body = z;
  }
  private stand(kind: Kind, x: number, z: number) {
    const g = this.g, p = g.player, f = this.somebody(), yaw = Math.atan2(p.x - x, p.z - z);
    f.x = x; f.z = z; for (let i = 0; i < 30; i++) f.stage(1 / 30, g, x, z, yaw, 'idle');
    f.head.rotation.z = (this.rnd() < 0.5 ? -1 : 1) * 0.42; f.sink = 0;
    if (kind === 'face') {
      // Stooped, so that the face is where you are looking.
      f.group.position.set(x, 0, z); f.group.updateMatrixWorld(); const at = f.skull.getWorldPosition(new Vector3());
      f.x -= at.x - x; f.z -= at.z - z; f.sink = p.eye - at.y + Math.tan(p.pitch) * 1.1;
    }
    this.figure = f; this.kind = kind; this.stare = this.lived = 0; this.met = false; this.count[kind] = (this.count[kind] ?? 0) + 1;
    this.figureAt = 50 + this.rnd() * 40;
  }
  private turnTo(f: Zombie) { f.yaw = Math.atan2(this.g.player.x - f.x, this.g.player.z - f.z); f.group.rotation.y = f.yaw; }
  /** A free place from `lo` to `hi` metres off, in the direction `yaw` give or take `wide`, that can be seen from here. */
  private place(yaw: number, wide: number, lo: number, hi: number) {
    const g = this.g, p = g.player;
    for (let i = 0; i < 26; i++) {
      const a = yaw + (this.rnd() * 2 - 1) * wide, d = lo + this.rnd() * (hi - lo), q = g.level.nav.randomNear(p.x - Math.sin(a) * d, p.z - Math.cos(a) * d, 0.35, this.rnd);
      if (q && floorAt(q.x, q.z) === floorAt(p.x, p.z) && Math.hypot(q.x - p.x, q.z - p.z) > lo - 0.5 && !g.sightBlocked(p.x, p.z, q.x, q.z) && !g.zombies.some((z) => Math.hypot(z.x - q.x, z.z - q.z) < 1)) return q;
    }
    return null;
  }
  /** Off to the side where nobody is looking yet. */
  private watch() {
    const p = this.g.player, side = this.rnd() < 0.5 ? -1 : 1, q = this.place(p.yaw + side * 1.55, 0.4, 9, 17) ?? this.place(p.yaw - side * 1.55, 0.4, 7, 17);
    if (!q) return false;
    this.stand('watch', q.x, q.z); return true;
  }
  standBehind() { const q = this.place(this.g.player.yaw - LOOK_BACK, 0.2, 4.6, 8.5); if (q) this.stand('behind', q.x, q.z); return !!q; }
  private glimpse() { const q = this.place(this.g.player.viewYaw, 0.3, 4.5, 8); if (q) { this.stand('glimpse', q.x, q.z); this.g.audio.play(this.sound('rec.low', 'gasp'), q.x, q.z, { gain: 0.8, max: 30, clear: true }); } }
  /** It takes the way you came, and it is in no hurry. */
  private stalk() {
    if (this.crumbs.length < 26) return false;
    const at = Math.max(0, this.crumbs.length - 34), q = this.crumbs[at];
    if (this.sees(q.x, q.z, IN_VIEW)) return false;
    this.stand('stalk', q.x, q.z); this.along = at; this.stalkAt = 130 + this.rnd() * 70; this.cueT = 3; this.g.audio.quieten(0.12, 2.5); return true;
  }
  private follow() {
    const p = this.g.player, c = this.crumbs, l = c[c.length - 1], d = l ? Math.hypot(p.x - l.x, p.z - l.z) : 9;
    if (d < 0.5) return;
    if (l && d > 2.5) { c.length = 0; if (this.kind === 'stalk') this.leave(); }
    c.push({ x: p.x, z: p.z });
    if (c.length > 90) { c.shift(); this.along = Math.max(0, this.along - 1); }
  }
  private leave() { this.figure = null; this.kind = null; this.g.audio.quieten(1, 1.5); }
  /** Gone between one blink of the torch and the next. */
  private vanish(sting: number) {
    const f = this.figure!, g = this.g; this.dark = Math.max(this.dark, 0.16); this.flick = Math.max(this.flick, 0.5);
    if (sting) { g.audio.play(this.sound(sting > 0.6 ? 'rec.sting' : 'rec.low', 'gasp'), f.x, f.z, { gain: sting, max: 40, clear: true }); g.audio.panting(); }
    this.leave();
  }

  private haunt(dt: number) {
    const g = this.g, p = g.player, f = this.figure!, d = Math.hypot(f.x - p.x, f.z - p.z), seen = this.sees(f.x, f.z, IN_VIEW);
    this.lived += dt; if (seen) this.met = true;
    this.stare = seen && this.sees(f.x, f.z, this.kind === 'behind' ? 0.7 : LOOKED_AT) && (this.light > 0.5 || !p.flashlightOn) ? this.stare + dt : Math.max(0, this.stare - dt * 0.5);
    if (floorAt(f.x, f.z) !== floorAt(p.x, p.z)) return this.leave();
    switch (this.kind) {
      case 'watch':
        if (!seen) this.turnTo(f);
        if (this.stare > 1.2) this.vanish(0.55);
        else if (d < 6 || (this.met && !seen && this.lived > 4) || this.lived > 28) this.leave();
        return;
      case 'behind': if (this.stare > 0.7) this.vanish(0.75); else if (p.back < 0.1 && this.lived > 0.4) this.leave(); return;
      case 'glimpse': if (this.lived > 0.6) this.vanish(0.7); return;
      case 'face': if (this.lived > 0.42) { this.leave(); this.dark = Math.max(this.dark, 1.5); } return;
    }
    // The follower. Seen, it stands. Unseen, it comes.
    if (seen) { if (this.stare > 0.9) { this.vanish(0.75); this.stalkAt = Math.min(this.stalkAt, this.rnd() < 0.4 ? 22 : 999); } return; }
    let go = Math.max(1.15, Math.hypot(p.vx, p.vz) + 0.45) * dt;
    while (go > 0 && this.along < this.crumbs.length) {
      const q = this.crumbs[this.along], l = Math.hypot(q.x - f.x, q.z - f.z);
      if (l <= go) { f.x = q.x; f.z = q.z; go -= l; this.along++; } else { f.x += (q.x - f.x) / l * go; f.z += (q.z - f.z) / l * go; go = 0; }
    }
    this.turnTo(f);
    if ((this.cueT -= dt) <= 0) {
      this.cueT = 1.1 + d * 0.22;
      g.audio.play(d > 6 ? 'crack' : this.sound('rec.breath', 'gasp'), f.x, f.z, { gain: 0.45, max: 18, clear: true, rate: 0.75 });
      if (d < 5) this.flick = Math.max(this.flick, 0.3);
    }
    if (d < 1.6) this.caught();
    else if (this.lived > 75) this.leave();
  }
  /** You did not look. */
  private caught() {
    const g = this.g, p = g.player, x = p.x - Math.sin(p.viewYaw) * 1.1, z = p.z - Math.cos(p.viewYaw) * 1.1;
    if (g.sightBlocked(p.x, p.z, x, z)) this.vanish(1.2);
    else { this.stand('face', x, z); this.dark = this.flick = 0; g.audio.play(this.sound('rec.sting', 'screamer.alert'), x, z, { gain: 1.5, max: 30, clear: true }); g.audio.play('screamer.alert', x, z, { gain: 0.9, max: 20, clear: true }); }
    p.shake = Math.max(p.shake, 0.9); g.audio.panting();
    if (p.health > 25) g.damagePlayer(8, x, z);
  }
}
