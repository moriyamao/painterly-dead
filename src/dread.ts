import type { Game } from './game';
import { floorAt, inCondo, roofed } from './floors';
import { mulberry32 } from './materials';
import { HORROR } from './zombies';
import { STEPS } from './story';

/** Loud enough already: nothing is staged during these. */
const LOUD = new Set(['siege', 'final', 'run', 'turned', 'hold', 'signal', 'hulk', 'ferry', 'done']);
export type Fright = 'far' | 'knock' | 'creak' | 'shots' | 'glass' | 'groan';
const IN_VIEW = 0.95;

/**
 * What the night does while nothing is happening: the rest of the city, heard from a distance, and doors.
 * Everything here is something that is really out there. The torch and the lamps burn steadily.
 * It draws its own random numbers, so a seeded run stays the same with or without it.
 */
export class Dread {
  /** How much of the torch is left. It only goes out while the Undertow is under. */
  light = 1;
  /** The last thing it did, and how often each has happened. Read by the tests. */
  last: Fright | '' = ''; readonly count: Partial<Record<Fright, number>> = {};
  private rnd = mulberry32((Math.random() * 2 ** 31) | 0);
  private dark = 0; private next = 14; private beatT = 0;

  constructor(private g: Game) {}

  /** The torch goes out for this long. */
  blackout(seconds: number) { this.dark = Math.max(this.dark, seconds); this.g.audio.click(); }

  update(dt: number) {
    const g = this.g, p = g.player;
    this.light = 1; if (this.dark > 0) { this.dark -= dt; this.light = 0; }
    if (!HORROR.dread) return;
    let hunted = false, near = Infinity;
    for (const z of g.zombies) {
      if (z.state === 'dead' || floorAt(z.x, z.z) !== floorAt(p.x, p.z)) continue;
      const d = Math.hypot(z.x - p.x, z.z - p.z);
      if (z.alerted && d < 22) hunted = true;
      if (d < near && !this.sees(z.x, z.z, IN_VIEW)) near = d;
    }
    // Something is close, and it is not in front of you: you hear your own heart.
    if (near < 6.5 && (this.beatT -= dt) <= 0) { this.beatT = 0.65 + near * 0.09; g.audio.pulse(0.34 * (1 - near / 8)); }
    const calm = !hunted && !g.boss && !LOUD.has(STEPS[g.step].id) && !p.dead && !p.held && (!g.waveMode || g.director.countdown > 0);
    if (!calm) { this.next = Math.max(this.next, 8); return; }
    if ((this.next -= dt) <= 0) { this.next = 10 + this.rnd() * 14; this.fright(); }
  }

  /** Do one, chosen so that the same thing never comes twice running. */
  fright(want?: Fright): Fright | '' {
    const pool: [Fright, number][] = [['far', 4], ['knock', 2], ['creak', 2], ['shots', 3], ['glass', 2], ['groan', 2]];
    for (let tries = 0; tries < 6; tries++) {
      let pick = want;
      if (!pick) {
        const open = pool.filter(([k]) => k !== this.last);
        let r = this.rnd() * open.reduce((s, [, w]) => s + w, 0);
        pick = (open.find(([, w]) => (r -= w) < 0) ?? open[0])[0];
      }
      if (this.does[pick]()) { this.last = pick; this.count[pick] = (this.count[pick] ?? 0) + 1; return pick; }
      if (want) break;
    }
    return '';
  }
  private does: Record<Fright, () => boolean> = { far: () => this.far(), knock: () => this.knock(), creak: () => this.creak(), shots: () => this.shots(), glass: () => this.away('glass', 0.8, 20), groan: () => this.away('groan', 1.1, 24) };

  /** A place out of sight, this far off. */
  private behind(d: number, side = 0) { const p = this.g.player; return { x: p.x + Math.sin(p.yaw + side) * d, z: p.z + Math.cos(p.yaw + side) * d }; }
  private away(name: string, gain: number, d: number) { const q = this.behind(d + this.rnd() * 8, (this.rnd() - 0.5) * 2.6); this.g.audio.play(name, q.x, q.z, { gain, max: 60 }); return true; }
  /** Somebody, somewhere, who is not doing well. */
  private far() {
    const p = this.g.player, out = !inCondo(p.x, p.z) && !roofed(p.x, p.z), names = ['rec.scream', 'rec.gate', 'rec.growl', 'rec.moan', ...(out ? ['rec.crows', 'rec.crows'] : [])].filter((n) => this.g.audio.has(n));
    const q = this.behind(13 + this.rnd() * 9, (this.rnd() - 0.5) * 2.6), name = names.length ? names[Math.floor(this.rnd() * names.length)] : this.rnd() < 0.5 ? 'person.turn' : 'screamer.idle';
    this.g.audio.play(name, q.x, q.z, { gain: 1.5, max: 44, rate: name === 'rec.scream' ? 0.9 : 1 }); return true;
  }
  /** Other soldiers, a few streets away: two or three short bursts, and then nothing. */
  private shots() {
    const q = this.behind(26 + this.rnd() * 8, (this.rnd() - 0.5) * 2.8), n = 2 + Math.floor(this.rnd() * 2); let at = 0;
    for (let i = 0; i < n; i++) { this.g.audio.play('shots', q.x, q.z, { gain: 1.3, max: 70, at, clear: true, spare: 6 }); at += 0.8 + this.rnd() * 1.1; }
    return true;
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

  /** Is this place in front of the eyes, within `half` radians of the middle? */
  sees(x: number, z: number, half: number) {
    const p = this.g.player, yaw = p.viewYaw, dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz) || 1;
    return (-Math.sin(yaw) * dx - Math.cos(yaw) * dz) / d > Math.cos(half) && !this.g.sightBlocked(p.x, p.z, x, z);
  }
}
