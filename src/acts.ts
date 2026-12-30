import type { Game } from './game';
import type { PersonId } from './people';
import { Person } from './people';
import type { ZType } from './zombies';
import { DEPOT, HARBOUR, OFFSET, floorAt } from './floors';
import { DEPOT_AT, HARBOUR_AT, type Spot } from './areas/spots';
import { DEPOT_YARD_ZOMBIES, DEPOT_ZOMBIES } from './areas/depot';
import { HARBOUR_CLIMBS, HARBOUR_WAVES, HARBOUR_ZOMBIES } from './areas/harbour';
import type { Zombie } from './zombies';
import { STEPS, up } from './story';
import { benTold, joyBitten } from './fates';

/** Seconds: when each push of the depot gate comes, when Mr. Okafor is bitten, and when the gate is up. */
export const HOLD = { pushes: [2, 16, 30, 44], bite: 50, end: 64 };
/** The same for the flare on the jetty. After `end` the last thing comes. */
export const SIGNAL = { pushes: [4, 20, 36, 52], end: 74 };
/** During that one of them gets hold of Joy: when, and how long she can keep its teeth off her. */
export const CATCH = { at: 42, time: 14 };
/** How long before Mr. Okafor turns if nobody goes to him. */
const GOODBYE = 40;

const at = (id: string) => STEPS.findIndex((k) => k.id === id);
/** Steps in which nobody stops to talk. */
const BUSY = new Set(['siege', 'final', 'run', 'turned', 'hold', 'signal', 'hulk', 'ferry', 'done']);
type Zone = [number, number, number, number];
const DEPOT_GUARD: Record<string, Zone> = { nurse: [13, 22, 13.4, 18], student: [18, 28, 13.4, 18], groundskeeper: [6, 13, 8.5, 17] };
const JETTY_GUARD: Record<string, Zone> = { nurse: [19.2, 26.8, -20, -14], student: [19.2, 26.8, -27, -20] };
/** Where Carlo waits when Ben has told him to keep away. */
const APART: Spot = [21.4, 16.4];
const FACE_NORTH = Math.PI, FACE_SOUTH = 0;

/** Something to press E at that belongs to the story: the gate panel, the beacon, the bus. */
export interface Use { x: number; z: number; prompt: string; run: () => void }

/**
 * Acts 4 and 5: the depot and the harbour. Game calls `enter` when a step begins and `update` every frame.
 * Each step sets its own scene, so a run continued from a checkpoint only has to enter its step again.
 */
export class Acts {
  /** Black screen with a title between two places. The world waits. */
  card: { act: string; name: string; when: string; t: number } | null = null;
  private unders = 0;
  gateOn = false; lit = false; hulkDead = false;
  /** Seconds into the present stand, for the gate and for the flare. */
  holdT = 0; private pushes = 0; private bitten = false;
  private scene = 0; private turnedT = 0; private waitT = 0; private ferryT = 0; private shutters = 0;

  constructor(private g: Game) {}

  get busy() { return BUSY.has(STEPS[this.g.step].id); }
  private person(id: PersonId) { return this.g.people.find((k) => k.id === id); }

  // ---- places -------------------------------------------------------------------
  /** Who is about at a step, and where they stand. */
  private cast(id: string): [PersonId, Spot, number][] {
    const n = at(id), out: [PersonId, Spot, number][] = [];
    if (n < at('harbour')) {
      const D = DEPOT_AT;
      for (const k of ['nurse', 'student', 'groundskeeper'] as const) out.push([k, D.trio[k], FACE_SOUTH]);
      out.push(['driver', D.driver, FACE_SOUTH]);
      if (n < at('turned')) out.push(['mechanic', D.mechanic, FACE_SOUTH], ['conductor', D.conductor, FACE_NORTH]);
      else if (benTold(this.g)) out.push(['conductor', APART, -Math.PI / 2]);
      out.push(['cleaner', n < at('leave') ? D.cleaner : [18.4, 13.6], FACE_NORTH]);
    } else {
      const H = HARBOUR_AT, jetty = n >= at('beacon');
      const spots: Record<string, Spot> = jetty ? { nurse: [21, -15], student: [25, -16], driver: [20.4, -28.4], cleaner: [25.6, -28.6], conductor: [23, -30] } : H.trio;
      for (const k of ['nurse', 'student', 'groundskeeper', 'driver', 'cleaner', 'conductor'] as const) {
        if (k === 'groundskeeper' && n > at('goodbye') || k === 'conductor' && !benTold(this.g)) continue;
        if (spots[k]) out.push([k, spots[k], FACE_NORTH]);
      }
    }
    return out;
  }

  /** Bring everybody to a place and set it up for the given step. */
  private setScene(id: string, fresh: boolean) {
    const g = this.g, place = at(id) >= at('harbour') ? HARBOUR : DEPOT;
    this.scene = place;
    g.people = this.cast(id).map(([who, [x, z], yaw]) => { const p = up(place, x, z); return new Person(who, p.x, p.z, yaw); });
    const okafor = this.person('groundskeeper'); if (okafor && at(id) >= at('leave')) okafor.bitten = true;
    const ben = this.person('mechanic'); if (ben) ben.bitten = true;
    const joy = this.person('cleaner'); if (joy && joyBitten(g)) joy.bitten = true;
    if (!fresh) return;
    g.messageT = 0;
    g.clearZombies();
    // The depot is quiet until Nena has said what she needs, the harbour until the flare is found.
    if (place === HARBOUR) g.sleepHarbour();
    const [x, z] = place === DEPOT ? DEPOT_AT.arrive : HARBOUR_AT.arrive, q = up(place, x, z);
    g.teleportPlayer(q.x, 0, q.z);
    g.player.yaw = place === DEPOT ? Math.PI : 0; g.player.pitch = 0; g.player.syncCamera(0);
    // A ride is a rest.
    g.player.health = Math.max(g.player.health, 60); g.setNight(place === DEPOT ? 0 : 0.25);
    this.card = place === DEPOT ? { act: 'Act 4', name: 'The depot', when: 'Later that night', t: 3.2 } : { act: 'Act 5', name: 'The harbour', when: 'Almost morning', t: 3.2 };
  }

  // ---- steps ----------------------------------------------------------------------
  /** A step begins, or a run is continued at it. */
  enter(id: string, resumed = false) {
    const g = this.g, n = at(id);
    if (n < at('depot')) return;
    const fresh = !resumed && (id === 'depot' || id === 'harbour');
    if (resumed || fresh) this.setScene(id, fresh);
    this.holdT = this.pushes = this.waitT = this.turnedT = 0; this.grab = null; this.caught = false;
    this.gateOn = n > at('gate'); this.lit = n >= at('signal'); this.hulkDead = n >= at('ferry');
    this.shutters = n >= at('leave') && n < at('harbour') ? 1 : 0;
    g.level.beacon!.visible = this.lit;
    if (g.boss && id !== 'hulk') g.boss = null;
    if (resumed && this.scene === HARBOUR && n < at('beacon') && id !== 'goodbye') this.follow(['nurse', 'student', 'groundskeeper']);
    switch (id) {
      case 'harbour': this.follow(['nurse', 'student', 'groundskeeper']); break;
      case 'diesel': if (!resumed) for (const [type, x, z] of [...DEPOT_ZOMBIES, ...DEPOT_YARD_ZOMBIES]) { const q = up(DEPOT, x, z); g.spawnZombie(type, q.x, q.z); } break;
      case 'turned': this.benTurns(); break;
      case 'gate':
        g.say(resumed ? 'Put the fuse in the gate panel.' : benTold(g) ? 'Joy: "At least he told us, dear. Carlo would have been standing right next to him."' : 'Joy: "He only went to get Ben a chair. That\'s all he was doing."', 5);
        break;
      case 'hold':
        // The yard and the offices are shut from now on. Whoever is still out there stays there, and does not count towards the crowd in the hall.
        for (const z of g.zombies) { const lx = z.x - OFFSET[DEPOT].x; if (floorAt(z.x, z.z) === DEPOT && (z.z < 4 || z.z > 34 || lx > 38)) z.removed = true; }
        this.guard(DEPOT_GUARD, DEPOT); g.audio.powerUp(); break;
      case 'leave':
        for (const k of g.people) if (k.state === 'guard') k.stay();
        if (!resumed) g.say('Nena: "It\'s open! Everybody on the bus!"', 5);
        break;
      case 'goodbye': {
        const o = this.person('groundskeeper');
        if (o) { o.stay(); o.bitten = true; }
        g.say('Theo: "Hey, something\'s wrong with Mr. Okafor."', 6);
        break;
      }
      case 'beacon': this.toJetty(resumed); break;
      case 'signal': this.guard(JETTY_GUARD, HARBOUR); break;
      case 'hulk': this.hulkComes(resumed); break;
      case 'ferry': this.ferryT = resumed ? 4.4 : 0; if (!resumed) g.say('Nena: "That\'s him! That\'s my cousin! Go, go!"', 5); break;
    }
  }

  private follow(ids: PersonId[]) { for (const id of ids) this.person(id)?.follow(); }
  private guard(zones: Record<string, Zone>, place: number) {
    for (const k of this.g.people) {
      const q = zones[k.id]; if (!q) continue;
      const a = up(place, q[0], q[2]), b = up(place, q[1], q[3]);
      k.guard(a.x, b.x, a.z, b.z);
    }
  }

  /** Ben hid a bite. He has come out to the hall, and Carlo is standing too close to him. */
  private benTurns() {
    const g = this.g;
    // A run continued here does the whole thing again, so whoever had turned already is taken away first.
    for (const z of g.zombies) if (z.was) z.removed = true;
    g.people = g.people.filter((k) => k.id !== 'mechanic' && k.id !== 'conductor');
    for (const [id, x, z] of [['mechanic', 13.4, 16.8], ['conductor', ...(benTold(g) ? APART : [14.9, 17.7] as Spot)]] as const) { const q = up(DEPOT, x, z); g.people.push(new Person(id, q.x, q.z, id === 'conductor' && benTold(g) ? -Math.PI / 2 : FACE_SOUTH)); }
    this.person('mechanic')!.bitten = true;
    g.say(benTold(g) ? 'Ben: "Carlo, stay over there, okay? I think it\'s starting. I\'m sorry, everybody."' : 'Carlo: "Ben, I got you a chair. Ben? Hey, you\'re all grey. Somebody help him!"', 5);
  }

  private toJetty(resumed: boolean) {
    const g = this.g;
    if (resumed) return;
    for (const [id, x, z] of [['driver', 20.4, -28.4], ['cleaner', 25.6, -28.6], ['conductor', 23, -30]] as const) { const q = up(HARBOUR, x, z); this.person(id)?.walkTo(q.x, q.z, g); }
    this.follow(['nurse', 'student']);
  }

  /** Whenever he shows himself again, somebody has found a few more rounds. There is no end to him otherwise. */
  private hulkBack() {
    this.g.giveRounds(12); this.g.giveShells(6);
  }
  /** `resumed`: the rounds he brought out were given before the run was saved. */
  private hulkComes(resumed: boolean) {
    const g = this.g, q = up(HARBOUR, ...HARBOUR_AT.hulk);
    // He is trouble enough: of the crowd still standing only the three furthest off stay. The scene hides it.
    const rest = g.zombies.filter((z) => z.state !== 'dead' && floorAt(z.x, z.z) === HARBOUR).sort((a, b) => Math.hypot(b.x - g.player.x, b.z - g.player.z) - Math.hypot(a.x - g.player.x, a.z - g.player.z));
    for (const z of rest.slice(3)) z.removed = true;
    g.callOff();
    if (!resumed) this.hulkBack();
    g.onHulkUnder = (_z, down) => { if (down) g.say(['Theo: "Where did he go? Where did he GO?"', 'Nena: "He\'s under us. He\'s right under us."'][this.unders++ % 2], 3.2); else this.hulkBack(); };
    g.onHulkCall = (z) => { g.onHulkCall = null; g.hulkHalfHealth(z); this.hulkBack(); };
    g.boss = g.spawnZombie('hulk', q.x, q.z);
    g.boss.investigate(g.player.x, g.player.z);
    g.audio.setBoss(true); g.audio.speak(g.boss, 'roar');
    g.player.shake = Math.max(g.player.shake, 0.8);
    this.guard(JETTY_GUARD, HARBOUR);
    g.say('Theo: "What is THAT?"', 5);
  }

  // ---- every frame -----------------------------------------------------------------
  update(dt: number) {
    const g = this.g, id = STEPS[g.step].id;
    if (at(id) < at('depot')) return;
    this.moveParts(dt); g.chores.tick(dt);
    if (id === 'turned') this.watchTurning(dt);
    else if (id === 'hold') this.stand(dt, HOLD.pushes, DEPOT);
    else if (id === 'signal') this.stand(dt, SIGNAL.pushes, HARBOUR);
    else if (id === 'goodbye') this.sayGoodbye(dt);
    else if (id === 'hulk' && g.boss?.state === 'dead' && !this.hulkDead) {
      this.hulkDead = true; g.audio.setBoss(false);
    } else if (id === 'ferry') this.boarding(dt);
  }

  /** Gates and ferry. */
  private moveParts(dt: number) {
    const { gates, ferry } = this.g.level, id = STEPS[this.g.step].id;
    if (this.scene === DEPOT && gates) {
      if (id === 'hold') this.shutters = Math.min(0.92, this.holdT / HOLD.end);
      gates.east.position.y = this.shutters * 3.6;
      const burst = id === 'hold' && this.pushes > 0 || at(id) > at('hold');
      gates.east.userData.bus.visible = at(id) >= at('hold');
      gates.west.userData.burst.visible = burst; gates.west.userData.shut.visible = !burst;
    }
    if (this.scene === HARBOUR && ferry) {
      ferry.visible = id === 'ferry' || id === 'done';
      const k = Math.min(1, this.ferryT / 9), far = (1 - k) * (1 - k);
      ferry.position.z = HARBOUR_AT.jetty.z0 - 46 * far;
    }
  }

  private watchTurning(dt: number) {
    const g = this.g, before = this.turnedT; this.turnedT += dt;
    const near = (id: PersonId) => { const k = this.person(id); return k ? Math.hypot(k.x - g.player.x, k.z - g.player.z) : Infinity; };
    const ben = this.person('mechanic'), carlo = this.person('conductor');
    // He holds on until the first line has been said and somebody is there to see it, but not for ever.
    if (ben && !ben.turning && this.turnedT > 4.2 && (near('mechanic') < 14 && !g.sightBlocked(g.player.x, g.player.z, ben.x, ben.z) || this.turnedT > 25)) { g.turnPerson(ben); this.turnedT = 100; }
    if (this.turnedT >= 100) {
      if (before < 102 && this.turnedT >= 102) g.say(benTold(g) ? 'Carlo: "I\'m sorry, Ben. I\'m so sorry, man."' : 'Ines: "Get away from him! Carlo, let go of him!"', 4);
      if (benTold(g)) return;
      if (carlo && !carlo.bitten && this.turnedT >= 104.5) { carlo.bitten = true; g.say('Carlo: "He bit me! He bit me!"', 4); }
      if (carlo && !carlo.turning && this.turnedT >= 107) g.turnPerson(carlo);
    }
  }
  /** Both of them have turned and been dealt with. */
  get bothDown() {
    const g = this.g;
    return this.turnedT > 107 && !this.person('mechanic') && (benTold(g) || !this.person('conductor')) && !g.zombies.some((z) => z.was && z.state !== 'dead');
  }

  /** Hold a place against three pushes. */
  /** One of them hauls itself out of the water, not right beside the player. */
  private surface(i: number) {
    const g = this.g;
    for (let k = 0; k < HARBOUR_CLIMBS.length; k++) {
      const [x, z, yaw] = HARBOUR_CLIMBS[(i + k) % HARBOUR_CLIMBS.length], q = up(HARBOUR, x, z);
      if (Math.hypot(q.x - g.player.x, q.z - g.player.z) < 5 || g.zombies.some((o) => o.state !== 'dead' && Math.hypot(o.x - q.x, o.z - q.z) < 1.2)) continue;
      g.spawnZombie('drowned', q.x, q.z).climb(yaw); return;
    }
  }
  private stand(dt: number, pushes: number[], place: number) {
    const g = this.g, before = this.holdT; this.holdT += dt;
    if (this.pushes < pushes.length && this.holdT >= pushes[this.pushes]) {
      const n = this.pushes++, depot = place === DEPOT;
      const crowd: ZType[] = depot
        ? ([['walker', 'walker', 'walker', 'runner'], ['walker', 'walker', 'dog', 'dog'], ['walker', 'walker', 'screamer', 'listener'], ['walker', 'walker', 'walker', 'runner', 'brute']] as ZType[][])[n]
        : ([['walker', 'walker', 'walker', 'walker', 'drowned', 'drowned'], ['walker', 'walker', 'dog', 'dog', 'runner', 'drowned', 'drowned'], ['walker', 'walker', 'walker', 'bilge', 'screamer', 'drowned', 'drowned', 'drowned'], ['walker', 'walker', 'brute', 'runner', 'runner', 'bilge', 'drowned', 'drowned', 'drowned']] as ZType[][])[n];
      crowd.sort((a, b) => Number(b === 'drowned') - Number(a === 'drowned')).forEach((type, i) => {
        // The ones from the water always get their turn, even when the yard is still full.
        if (type === 'drowned') { if (this.living() < 17) this.surface(i + n * 2); return; }
        if (this.living() >= 14) return;
        const [x, z] = depot ? DEPOT_AT.breach : HARBOUR_WAVES[(i + n) % HARBOUR_WAVES.length], q = up(place, x, z);
        const p = g.level.nav.randomNear(q.x, q.z, depot ? 2 : 1.5, g.rnd) ?? q;
        g.spawnZombie(type, p.x, p.z).investigate(g.player.x, g.player.z);
      });
      // The jetty is long: somebody passes ammunition along twice.
      if (!depot && n % 2) { g.giveRounds(12); g.giveShells(4); }
      if (depot && n === 0) { const q = up(DEPOT, 2.4, 11); g.audio.crash(q.x, q.z); g.vfx.dust(q.x, 1, q.z, 20); g.player.shake = Math.max(g.player.shake, 0.6); }
      const lines = depot
        ? ['Nena: "They broke the other gate! Keep them off my bus!"', 'Theo: "Dogs! Watch your legs!"', 'Theo: "There\'s a screaming one! Shoot that one first!"', 'Theo: "More! And a big one!"']
        : ['Theo: "They\'re climbing out of the water!"', 'Ines: "How long does a ferry take?!"', 'Theo: "The fat one spits! Get off that stuff!"', 'Nena: "Lights! I can see his lights! Hold on!"'];
      g.say(lines[n], 4);
    }
    if (place === DEPOT && !this.bitten && this.holdT >= HOLD.bite) {
      this.bitten = true;
      const o = this.person('groundskeeper'); if (o) { o.bitten = true; o.speak(); } g.tendTo(this.person('nurse'), o);
      g.say('Mr. Okafor: "Ah!" Ines: "Show me. Show me your arm. Now."', 5);
    }
    if (place === HARBOUR) this.holdJoy(dt);
    if (Math.floor(this.holdT / 2) !== Math.floor(before / 2)) this.hunt();
  }
  /** The one that has got hold of Joy, how long it has had her, and whether that has been settled. */
  grab: { z: Zombie; t: number } | null = null; private caught = false;
  /** Out of the water right behind her. The others cannot shoot without hitting her, so it is up to the player. */
  private holdJoy(dt: number) {
    const g = this.g, joy = this.person('cleaner'); if (!joy) return;
    if (!this.grab) {
      if (this.caught || this.holdT < CATCH.at) return;
      const q = up(HARBOUR, 27.1, -28.6), z = g.spawnZombie('drowned', q.x, q.z).climb(-Math.PI / 2);
      this.caught = true; this.grab = { z, t: 0 }; joy.stay(); joy.put(q.x - 1.3, q.z); joy.yaw = -Math.PI / 2; return;
    }
    const { z } = this.grab;
    if (z.state === 'dead' || z.removed) { this.grab = null; joy.mood = ''; g.say('Joy: "Thank you, dear. Oh, look at me, I\'m shaking."', 4); return; }
    if (z.state === 'climb') return;
    if (!z.prey) {
      z.prey = joy; z.x = joy.x + 0.62; z.z = joy.z; joy.mood = 'held'; g.audio.speak(z, 'attack'); g.audio.play('person.choke', joy.x, joy.z, { gain: 1.4, max: 40, rate: 1.3 });
      g.say('Joy: "It\'s got me! Get it off me!" Theo: "I can\'t shoot it, I\'ll hit Joy! Help her!"', 5);
    }
    if ((this.grab.t += dt) < CATCH.time) return;
    // Too late. It lets go of her and wants the next one.
    this.grab = null; z.prey = null; z.state = 'chase'; z.investigate(g.player.x, g.player.z);
    joy.mood = ''; joy.bitten = true; g.said.add('cleaner:bitten'); g.vfx.blood(joy.x, 1.3, joy.z, -1, 0, 0);
    g.say('Joy: "It bit me. Oh, no. No, no, no, it bit me."', 5);
  }
  /** They know where the noise is. */
  private hunt() { const g = this.g; for (const z of g.zombies) if (z.state === 'wander' && floorAt(z.x, z.z) === this.scene) z.investigate(g.player.x, g.player.z); }
  /** How many are about. Whoever still stands in a queue is no part of the crowd. */
  private living() { let n = 0; for (const z of this.g.zombies) if (z.state !== 'dead' && floorAt(z.x, z.z) === this.scene && !(z.post && z.state === 'wander')) n++; return n; }

  /** He turns once he has said what he had to say, or when nobody comes. */
  private sayGoodbye(dt: number) {
    const g = this.g, o = this.person('groundskeeper'); this.waitT += dt;
    if (o && !o.turning && (g.said.has('groundskeeper:goodbye') || this.waitT > GOODBYE)) g.turnPerson(o);
  }
  get okaforGone() { return !this.person('groundskeeper') && !this.g.zombies.some((z) => z.was === 'groundskeeper' && z.state !== 'dead'); }

  private boarding(dt: number) {
    const g = this.g, before = this.ferryT, to = up(HARBOUR, ...HARBOUR_AT.board); this.ferryT += dt;
    if (!before) g.audio.powerUp();
    if (before < 7 && this.ferryT >= 7) for (const k of g.people) { if (k.id === 'cleaner' && joyBitten(g)) continue; k.hurry = 4.2; k.walkTo(to.x, to.z, g); }
    if (joyBitten(g) && before < 4.5 && this.ferryT >= 4.5) g.say('Joy: "I\'m not getting on that boat, not with this bite. Just find my two boys for me, please."', 6);
    if (this.ferryT > 9) g.people = g.people.filter((k) => Math.hypot(k.x - to.x, k.z - to.z) > 1.3);
    g.setNight(0.25 + 0.75 * Math.min(1, this.ferryT / 20));
    if (Math.floor(this.ferryT / 5) !== Math.floor(before / 5) && this.living() < 12) {
      const [x, z] = HARBOUR_WAVES[Math.floor(this.ferryT / 5) % HARBOUR_WAVES.length], q = up(HARBOUR, x, z);
      g.spawnZombie(Math.floor(this.ferryT / 5) % 3 ? 'walker' : 'runner', q.x, q.z).investigate(g.player.x, g.player.z);
      this.surface(Math.floor(this.ferryT / 5));
    }
  }
  /** The ferry has come in. */
  get docked() { return this.ferryT > 9; }
  /** It is tied up and the player is at the rail. */
  get aboard() { const g = this.g, to = up(HARBOUR, ...HARBOUR_AT.board); return this.docked && g.chores.did.has('rope') && Math.hypot(g.player.x - to.x, g.player.z - to.z) < 1.9; }

  // ---- things to press E at -----------------------------------------------------------
  private use: Use = { x: 0, z: 0, prompt: '', run: () => {} };
  /** What this step offers, if the player is beside it. */
  near(): Use | null {
    const g = this.g, id = STEPS[g.step].id, u = this.use;
    const set = (place: number, [x, z]: Spot, reach: number, prompt: string, run: () => void) => {
      const q = up(place, x, z);
      if (Math.hypot(q.x - g.player.x, q.z - g.player.z) > reach) return null;
      u.x = q.x; u.z = q.z; u.prompt = prompt; u.run = run; return u;
    };
    if (id === 'gate') return set(DEPOT, DEPOT_AT.panel, 2.2, 'E   Put the fuse in', () => { this.gateOn = true; });
    if (id === 'leave') return set(DEPOT, DEPOT_AT.board, 2.2, 'E   Get on the bus', () => { g.ride.start(); });
    if (id === 'beacon') return set(HARBOUR, HARBOUR_AT.beacon, 3.2, 'E   Fire the flare', () => {
      this.lit = true; g.level.beacon!.visible = true; g.audio.gunshot();
      const q = up(HARBOUR, ...HARBOUR_AT.beacon); g.vfx.sparkle(q.x, 4.5, q.z, 3, 0.8, 0.4);
      g.emitNoise(q.x, q.z, 60, true);
    });
    return null;
  }
  boarded = false;

  /** For tests: do what this step asks. */
  complete(id: string) {
    const g = this.g, drop = (who: PersonId[]) => { g.people = g.people.filter((k) => !who.includes(k.id)); for (const z of [...g.zombies]) if (z.was && z.state !== 'dead') g.hurtZombie(z, 1e9); };
    this.card = null;
    switch (id) {
      case 'depot': g.said.add('driver:gate'); break;
      case 'fuse': g.items.add('fuse'); break;
      case 'turned': drop(benTold(g) ? ['mechanic'] : ['mechanic', 'conductor']); this.turnedT = 200; break;
      case 'gate': this.gateOn = true; break;
      case 'hold': this.holdT = HOLD.end; break;
      case 'leave': g.ride.stop(); this.boarded = true; break;
      case 'harbour': g.items.add('flare'); break;
      case 'goodbye': drop(['groundskeeper']); break;
      case 'beacon': this.lit = true; g.level.beacon!.visible = true; break;
      case 'signal': this.holdT = SIGNAL.end; break;
      case 'hulk': if (g.boss) g.hurtZombie(g.boss, 1e9); this.hulkDead = true; g.audio.setBoss(false); break;
      case 'ferry': { this.ferryT = 10; const q = up(HARBOUR, ...HARBOUR_AT.board); g.teleportPlayer(q.x, 0, q.z); }
    }
  }
}
