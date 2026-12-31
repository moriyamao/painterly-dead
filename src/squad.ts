import * as THREE from 'three';
import type { Game } from './game';
import type { Use } from './acts';
import { Person } from './people';
import { CITY, DEPOT, HARBOUR } from './floors';
import { STEPS, up } from './story';
import { TRACES, Traces } from './areas/bgc/squad';
import { dizon } from './dizon';
import { OVER_RADIO } from './talk';
import { dizonGot, ordered } from './talk-squad';

const at = (id: string) => STEPS.findIndex((k) => k.id === id);
/** The radio in the control room of the depot, and where the helicopter sets down at the harbour. */
export const RADIO: [number, number] = [31.75, 33], PAD: [number, number] = [25.5, -0.5];
/** Seconds the helicopter waits, and where the gate of the clinic sticks. */
export const WAIT = 45, STUCK = 15;
/** Where Bautista comes from: ward 4, where nobody was treated any more. */
const FROM: [number, number] = [121, 53];
/** Where his tags lie for somebody who comes back to the clinic later: on the way out. */
const LEFT: [number, number] = [104.5, 47];

const TAPES: Record<string, string[]> = {
  heard1: ['Cruz: "This is Cruz, it\'s half past eleven on Wednesday. We\'re at the checkpoint, and it\'s really quiet. Everybody\'s just sitting here with their eyes open."', 'Cruz: "Bautista says we should keep walking. I\'m just going to look at this one first, I think he\'s breathing."'],
  heard2: ['Manalo: "Manalo here, I\'m at the hotel. I\'ve got a good view of the whole street from the balcony, so I\'m going up."', 'Manalo: "One of the doctors scratched me on the stairs. It\'s only a scratch, I put water on it."'],
  heard3: ['Dizon: "It\'s Dizon. Manalo isn\'t answering, and Bautista wants to go back for him. I told him no."', 'Dizon: "I\'ve never seen him that angry. He picked up his shield and went and stood by the gate, and he hasn\'t said a word since."'],
  heard4: ['Bautista: "Reyes, if it\'s you who finds this, I\'ve still got your lighter. You said I\'d lose it, and I didn\'t."', 'Bautista: "I don\'t feel very good. I told Dizon I\'m only tired. Come and get your lighter, all right?"'],
  last: ['Dizon: "It\'s Dizon. I don\'t know if anybody can hear this. The gate\'s open, so I guess you made it, Sergeant."', 'Dizon: "They can hear me breathing in here. I should have kept one bullet. That\'s not me being angry, I just thought you\'d want to know."'],
};

/** The team that went in the night before Reyes: what is left of them, and what comes of it later. */
export class Squad {
  private traces: Traces; private queue: { t: number; text: string; secs: number }[] = [];
  dizon: Person | null = null; private vigil = -1;
  /** Bautista, once he has come out, and where he fell. */
  private friend: Game['boss'] = null; private lookT = 0; private called = false; private told = false; private fell: { x: number; z: number } | null = null; down = false;
  /** The helicopter at the harbour: seconds since it came, or below nothing. */
  private heliT = -1; flown = false; private passed = false; private passT = -1;
  constructor(private g: Game) { this.traces = new Traces(g.level, g); this.look(); }

  has(key: string) { return this.g.said.has(`corporal:${key}`); }
  private mark(key: string) { this.g.said.add(`corporal:${key}`); this.look(); }
  /** Somebody's dog tags, taken where they lay. */
  take(who: 'cruz' | 'manalo' | 'own') { if (this.has(who)) return; const g = this.g, p = g.player; this.mark(who); g.audio.play('keys', p.x, p.z, { gain: 0.4 }); g.got(who === 'own' ? 'Bautista\'s dog tags' : `Private ${who === 'cruz' ? 'Cruz' : 'Manalo'}\'s dog tags`); }
  private look() { const f = this.fell && !this.has('own') ? this.fell : null, o = up(CITY, 0, 0); this.traces.show(this.has('cruz'), (id) => this.has(id), f && [f.x - o.x, f.z - o.z]); }
  /** Does Reyes know who that is in there? Told by Dizon or by the recordings, or seen from close by. */
  get named() { return this.called || ['cruz', 'bautista', 'heard3', 'heard4'].some((k) => this.has(k)); }
  private get id() { return STEPS[this.g.step].id; }
  /** Say these one after another, with the hiss of a radio before each. */
  private play(lines: string[], first = 0.3) { let t = first; this.queue = lines.map((text) => { const secs = Math.max(3.4, text.length * 0.062), q = { t, text, secs }; t += secs + 0.4; return q; }); }
  /** On the floor clear of him: he falls on his face, with the shield on his left and the club on his right. */
  private beside(z: { x: number; z: number; yaw: number }) {
    const g = this.g, s = Math.sin(z.yaw), c = Math.cos(z.yaw);
    for (const [side, on] of [[-1.6, -0.45], [-1.5, 2.5], [2.3, 1.3], [0, 3.1], [0, -1.5]]) { const x = z.x + c * side + s * on, y = z.z - s * side + c * on; if (!g.level.nav.isBlocked(x, y)) return { x, z: y }; }
    return { x: z.x, z: z.z };
  }
  get talking() { return this.queue.length > 0; }

  enter(id: string, resumed = false) {
    const g = this.g, n = at(id); if (resumed) { this.queue = []; if (this.has('stay')) this.mark('tags'); this.look(); }
    if (n >= at('ward') && n <= at('court') && !this.dizon && dizonGot(g) !== 'stay') this.settle();
    if (n > at('court') && this.dizon) this.leave();
    if (id === 'bautista') this.comes(resumed);
    if (n > at('bautista')) { this.takeAway(); this.down = true; if (n < at('fuel') && !this.fell) { const q = up(CITY, ...LEFT); this.fell = { x: q.x, z: q.z }; } }
    if (id === 'hulk' || id === 'signal') { this.passed = false; this.passT = -1; }
    this.look();
    if (id === 'orders') { if (dizonGot(g) === 'ammo' && !this.has('last')) { this.mark('last'); this.play(TAPES.last, 2); } else g.say('Nena: "Do you hear that? There\'s somebody on the radio in the control room."', 5); }
    if (id === 'ferry') { this.heliT = -1; if (resumed && ordered(g) === 'yes') this.heliT = 0; }
  }
  /** Dizon on a bed in the first tent. */
  private settle() {
    const g = this.g, c = TRACES.dizon, q = up(CITY, c.x, c.z), p = this.dizon = dizon();
    p.put(q.x, q.z); p.yaw = c.yaw; p.seat = 'seat'; p.stay(); g.people.push(p);
  }
  private leave() { const g = this.g; g.people = g.people.filter((k) => k !== this.dizon); this.dizon = null; }

  // ---- what is settled with Dizon --------------------------------------------------------
  treat() {
    const g = this.g, p = g.player; if (p.medkits > 0) p.medkits--; else p.bandages -= 2;
    g.given('gauze', () => { if (this.dizon) this.dizon.bitten = true; });
  }
  takeAmmo() { const g = this.g; g.handed('rounds', () => { g.player.rifleReserve += 45; g.got('Rifle ammo +45'); g.audio.pickup(); }, ['rounds', () => { g.player.grenades = Math.min(g.player.grenades + 1, 3); g.got('Grenade'); }]); }
  /** Reyes sits down. It takes as long as it takes. */
  stay() { this.vigil = 0; }

  // ---- Bautista ----------------------------------------------------------------------------
  private comes(resumed: boolean) {
    const g = this.g, q = up(CITY, ...FROM); this.down = false; this.fell = null;
    // Whoever starts this again starts it with something to fight with.
    if (resumed) { const p = g.player; p.rifleReserve = Math.max(p.rifleReserve, 45 - p.rifleMag); p.bandages = Math.max(p.bandages, 1); }
    g.boss = this.friend = g.spawnZombie('armor', q.x, q.z); g.onArmorHalf = () => { this.called = true; g.say('Reyes: "Bautista! It\'s me, it\'s Reyes! Please stop!"', 4); }; g.boss.investigate(g.player.x, g.player.z); g.audio.setBoss(true);
    g.say(resumed ? 'Base: "The gate\'s stuck, and there\'s somebody in there with you."' : this.named ? 'Base: "The gate\'s stuck. Reyes, there\'s somebody behind you. Is that Bautista?"' : 'Base: "The gate\'s stuck. Somebody\'s walking around in that last tent, and he\'s huge."', 5);
  }

  // ---- every frame ---------------------------------------------------------------------------
  update(dt: number) {
    const g = this.g, id = this.id;
    if (this.queue.length) { for (const q of this.queue) q.t -= dt; while (this.queue.length && this.queue[0].t <= 0) { const q = this.queue.shift()!; if (!OVER_RADIO.test(q.text)) g.audio.radio(); g.say(q.text, q.secs); } }
    if (this.vigil >= 0 && !g.talk) this.sit();
    if (this.friend) {
      if (this.friend.state === 'dead') { this.fell = this.beside(this.friend); this.friend = null; this.down = true; this.look(); g.boss = null; g.audio.setBoss(false); g.say('Base: "The gate\'s moving again. I\'m sorry, Reyes. I know he was your friend."', 5.5); }
      // All that ammunition into the plates: Reyes works out where it would do something. Once, and again much later.
      else if (this.friend.gear!.rung >= (this.told ? 40 : 10) && g.messageT <= 0) {
        g.say(this.told ? 'Reyes: "The front of him is all steel. I have to get around him and shoot the straps on his back."' : 'Reyes: "It\'s just bouncing off. There\'s nothing covering his back, so I have to get behind him."', 5);
        this.told = true; this.friend.gear!.rung = 0;
      }
      // He never gives up on Reyes: whenever he has lost them he goes to look where they are now.
      else if ((this.lookT -= dt) <= 0) { this.lookT = 3; if (this.friend.state === 'wander' || this.friend.state === 'investigate') this.friend.investigate(g.player.x, g.player.z); }
    }
    if (id === 'ward' && !g.city.stuck) this.paces(dt);
    if (id === 'hulk' || this.passT >= 0) this.help(dt);
    if (id === 'ferry' && ordered(g) === 'yes' && (this.passT < 0 || this.passed)) this.waits(dt);
  }
  /** Up and down, up and down, in the last tent, for as long as nobody goes near. Then it stops. */
  private walkT = 1.5; private steps = 0;
  private paces(dt: number) {
    if ((this.walkT -= dt) > 0) return; const g = this.g, n = this.steps++, [x, z] = FROM, k = n % 12, along = k < 6 ? k : 11 - k, q = up(CITY, x - 2.6 + along * 1.05, z + 2.4), d = Math.hypot(g.player.x - q.x, g.player.z - q.z);
    this.walkT = k === 5 || k === 11 ? 1.9 : 0.82; if (d < 6.5) { this.walkT = 3; return; }
    g.audio.play('rec.stomp', q.x, q.z, { gain: 0.34, max: 26, rate: 0.72 }); if (k === 5) g.audio.play('chain', q.x, q.z, { gain: 0.35, max: 24, rate: 0.7 });
  }
  private sit() {
    const g = this.g; this.vigil = -1; const done = () => { this.mark('tags'); this.leave(); g.got('Dizon\'s dog tags'); g.saveCheckpoint(); };
    if (!g.cinema.play('vigil', done)) done();
  }

  // ---- the harbour ------------------------------------------------------------------------------
  /** Dizon lived, and talked the pilot into one pass over the dock. */
  private help(dt: number) {
    const g = this.g, boss = g.boss; if (dizonGot(g) !== 'medkit' || this.passed) return;
    // Once it is on its way it flies the whole way over, whatever has become of the thing in the water.
    const alive = !!boss && boss.state !== 'dead';
    if (this.passT < 0) { if (!alive || boss.hp > boss.maxHp * 0.42 || boss.hidden || boss.state === 'under') return; this.passT = 0; this.play(['Dizon: "Sergeant? It\'s Dizon. I found a pilot who owes me money. Get everybody\'s heads down, right now!"'], 0); return; }
    const before = this.passT, t = this.passT += dt, heli = this.machine(HARBOUR), q = up(HARBOUR, 23, -14), side = (t - 6.4) * 13;
    heli.group.visible = t > 2.5 && t < 13; heli.group.position.set(23 + side, 13 + Math.abs(side) * 0.12, -4); heli.group.rotation.set(0, 0, -0.16); this.spin(dt, q.x + side, q.z + 10);
    if (alive && t > 5.2 && t < 7.6 && Math.floor(t / 0.09) !== Math.floor(before / 0.09)) {
      const x = boss.x + (Math.random() - 0.5) * 2.4, z = boss.z + (Math.random() - 0.5) * 2.4; g.audio.gunshot(); g.vfx.tracer(q.x + side, 12, q.z + 10, x, 0.6, z); g.vfx.impact(x, 0.3, z, 0, 1, 0);
      if (Math.random() < 0.5) { g.hurtZombie(boss, boss.maxHp * 0.011); g.vfx.blood(boss.x, 1.8, boss.z, 0, 0, 0.8); }
    }
    if (t > 13) { this.passed = true; heli.group.visible = false; }
  }
  /** One seat, for less than a minute. */
  private waits(dt: number) {
    const g = this.g, before = this.heliT; this.heliT = Math.max(0, this.heliT) + dt; const t = this.heliT, heli = this.machine(HARBOUR), [x, z] = PAD, q = up(HARBOUR, x, z);
    const come = Math.min(1, t / 6), go = Math.max(0, t - 6 - WAIT), y = 1.05 + (1 - come) ** 2 * 26 + go * go * 0.7;
    heli.group.visible = go < 9; heli.group.position.set(x - (1 - come) * 22 - go * go * 0.6, y, z + (1 - come) * 14); heli.group.rotation.set(0, 0.4, go ? -0.12 : 0.1 * (1 - come)); this.spin(dt, q.x, q.z);
    if (come < 1 || go > 0 && go < 2) { const a = Math.random() * 6.3; g.vfx.dust(q.x + Math.cos(a) * 4, 0.3, q.z + Math.sin(a) * 4, 1); }
    if (before < 0.5 && t >= 0.5) g.say('Pilot: "Sergeant, I\'m setting down where the dock starts. I\'ve got one seat, and I\'m not staying long."', 5);
    if (before < 26 && t >= 26) g.say('Pilot: "I can see the ferry from here. If you\'re coming, come now."', 4);
    if (before < 6 + WAIT && t >= 6 + WAIT) g.say('Base: "The seat\'s empty. All right, Reyes. I hope that boat floats."', 5);
  }
  get waiting() { return this.heliT > 5 && this.heliT < 6 + WAIT; }
  /** The one helicopter there is, lent to whatever part of the world it is needed in. */
  private machine(storey: number) { const { level } = this.g, { heli } = level.city, home = level.storeys[storey]; if (heli.group.parent !== home) { home.add(heli.group); heli.legs.visible = false; } return heli; }
  private chopT = 0;
  private spin(dt: number, x: number, z: number) { const { heli } = this.g.level.city; heli.rotor.rotation.y += dt * 31; heli.tail.rotation.z += dt * 44; if ((this.chopT -= dt) <= 0) { this.chopT = 0.092; this.g.audio.chop(x, z, 0.9); } }

  // ---- things to press E at ----------------------------------------------------------------------
  private use: Use = { x: 0, z: 0, prompt: '', run: () => {} };
  near(): Use | null {
    const g = this.g, id = this.id, n = at(id), u = this.use, p = g.player;
    const set = (x: number, z: number, reach: number, prompt: string, run: () => void) => { if (Math.hypot(x - p.x, z - p.z) > reach) return null; u.x = x; u.z = z; u.prompt = prompt; u.run = run; return u; };
    if (n < at('fuel')) {
      const c = up(CITY, TRACES.cruz.x, TRACES.cruz.z);
      if (!this.has('cruz')) { const it = set(c.x, c.z, 1.7, 'E   Take the dog tags', () => { this.take('cruz'); if (!this.talking) this.play(['Base: "That\'s Cruz. I should have told you, Sergeant. I sent four people in there last night, before you."', 'Base: "They stopped answering after two hours. Bautista was with them. I\'m sorry."'], 0.6); }); if (it) return it; }
      if (this.fell && !this.has('own')) { const it = set(this.fell.x, this.fell.z, 2, 'E   Take his dog tags and the lighter', () => { this.take('own'); g.got('Your lighter'); }); if (it) return it; }
      for (const t of TRACES.tapes) if (!this.has(t.id)) { const q = up(CITY, t.x, t.z), it = set(q.x, q.z, 1.5, 'E   Play the recording', () => { this.mark(t.id); g.audio.click(); this.play(TAPES[t.id], 0.4); }); if (it) return it; }
      return null;
    }
    if (id === 'orders') { if (ordered(g)) return null; const q = up(DEPOT, ...RADIO); return set(q.x, q.z, 2.1, 'E   Answer the radio', () => { g.audio.radio(); g.startTalk(this.voice(q.x, q.z)); }); }
    if (id === 'ferry' && this.waiting) { const q = up(HARBOUR, ...PAD); return set(q.x, q.z, 3.6, 'E   Get in the helicopter, alone', () => { this.flown = true; }); }
    return null;
  }
  private base: Person | null = null;
  /** Base has no body: only somebody to talk to. */
  private voice(x: number, z: number) {
    if (!this.base) { const p = this.base = new Person('base', 0, 0, 0, () => {}), g = this.g; p.talking = () => {}; p.speak = () => { g.audio.radio(); }; }
    this.base.x = x; this.base.z = z; return this.base;
  }
  /** What has been carried out of there. */
  get carried() { return [['cruz', 'Cruz'], ['manalo', 'Manalo'], ['own', 'Bautista'], ['tags', 'Dizon']].filter(([k]) => this.has(k)).map(([, n]) => n); }

  /** For tests: do what this step asks. */
  complete(id: string) {
    const g = this.g;
    if (id === 'bautista') { this.takeAway(); this.down = true; }
    if (id === 'orders' && !ordered(g)) g.said.add('base:no');
  }
  /** He is not to be left standing somewhere once his part is over. */
  private takeAway() { const g = this.g, z = this.friend; this.friend = null; if (!z) return; if (z.state !== 'dead') z.removed = true; if (g.boss === z) g.boss = null; g.audio.setBoss(false); }
  get state() { return { carried: this.carried, down: this.down, waiting: this.waiting, flown: this.flown, passed: this.passed, dizon: !!this.dizon, talking: this.talking, fell: this.fell, overhead: this.g.level.city.heli.group.visible, gate: this.g.city.height }; }
}
