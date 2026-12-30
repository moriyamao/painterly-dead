import * as THREE from 'three';
import { boxGeo, mat } from './materials';
import type { Actor, Shot, Stage } from './cutscene';
import { aboard, benTold, forGrace, joyBitten } from './fates';
import { Person, type PersonId } from './people';
import { CITY, DEPOT, HARBOUR } from './floors';
import { CITY_AT, HARBOUR_AT } from './areas/spots';
import { BIG, BIGGER } from './story';
import { dizon, trooper } from './dizon';
import { tags } from './areas/bgc/squad';

const N = 0, S = Math.PI, E = Math.PI / 2, W = -Math.PI / 2;   // facing +z, -z, +x and -x
const front = (s: Stage) => s.g.level.doors.find((d) => d.name === 'front')!;
const swing = (s: Stage, open: number) => { const d = front(s); d.openAmt = open; s.g.level.setDoorVisual(d); };
/** The street door as the run left it. */
const doorBack = (s: Stage) => { const d = front(s); d.openAmt = d.open ? 1 : 0; s.g.level.setDoorVisual(d); };
const gateShut = (s: Stage) => { s.g.level.gates!.west.position.y = 0; };
/** On the deck of the ferry: x, and how far behind the end of the jetty. */
const SEATS: Partial<Record<PersonId, [number, number]>> = { nurse: [21.7, 5.2], student: [22.6, 4.6], driver: [23.7, 4.8], cleaner: [24.5, 5.4], conductor: [23.15, 6] };
const ferryAt = (s: Stage, z: number) => { const f = s.g.level.ferry!; f.visible = true; f.position.z = z; };

let hurt: Actor, sick: Actor, last: Actor, extra: Actor[] = [];
/** The one the car runs into: when, and where he was. */
let struck = { t: -1, x: 0, z: 0 };

/** Dizon on the bed, and Reyes next to them with the helmet on. */
let asleep = false;
function pair(s: Stage) {
  asleep = false;
  const d = s.extra(dizon(), 113.0, 40.75, E), r = new Person('corporal', 0, 0, 0, (b) => trooper(b, { skin: 0x8a5c42, hair: 0x1a1412, helmet: true })); r.free = true; const e = s.extra(r, 113.0, 40.05, E);
  for (const a of [d, e]) (a.who as Person).seat = 'seat'; (d.who as Person).bitten = true; (d.who as Person).withWhom = r;
}
/** The tags that were found, side by side, and the lighter if it came back. */
function keepsakes(s: Stage, x: number, z: number, y = 0.5) {
  const n = s.g.squad.carried, all = n.includes('Bautista') ? n.length + 1 : n.length;
  n.forEach((_, i) => { const t = tags(); t.rotation.order = 'YXZ'; t.scale.setScalar(1.5); const o = s.place3(t, x + (i % 2) * 0.02, y + 0.03, z + (i - (all - 1) / 2) * 0.14, Math.PI / 2); o.rotation.x = -Math.PI / 2 + 0.05; });
  if (n.includes('Bautista')) { const g = new THREE.Group(); for (const [c, h, yy] of [[0xb08d45, 0.05, 0.025], [0xd0c9b4, 0.022, 0.062]] as const) { const m = new THREE.Mesh(boxGeo(0.036, h, 0.014), mat(c)); m.position.y = yy; g.add(m); } const o = s.place3(g, x, y + 0.012, z + (n.length - (all - 1) / 2) * 0.14, 0.3); o.rotation.x = Math.PI / 2 - 0.02; }
}
function seatBelow(s: Stage, x: number, y: number, z: number) { const g = new THREE.Group(); for (const [w, h, d, ox, oy, c] of [[0.62, 0.1, 1.5, 0, -0.05, 0x4b5238], [0.1, 0.8, 1.5, 0.34, 0.36, 0x3f4530], [2.6, 0.06, 3, 0, -0.5, 0x2b3033]] as const) { const m = new THREE.Mesh(boxGeo(w, h, d), mat(c, 'grunge')); m.position.set(ox, oy, 0); g.add(m); } s.place3(g, x, y, z); }

/**
 * The scenes, by the step they come before, plus the opening. Extras are the game's own people in other colours.
 * Nothing in here changes the run.
 */
type Seat = [x: number, y: number, z: number, yaw: number, turn: number, pitch: number, bank: number];
/** A smooth way through points, each with its time first. It never stops at one. */
function glide(keys: number[][]) {
  const slope = (i: number, c: number) => { const a = keys[Math.max(0, i - 1)], b = keys[Math.min(keys.length - 1, i + 1)]; return i === 0 || i === keys.length - 1 || (keys[i][c] === b[c]) ? 0 : (b[c] - a[c]) / (b[0] - a[0]); };
  return (t: number): Seat => {
    let i = 0; while (i < keys.length - 2 && t > keys[i + 1][0]) i++;
    const a = keys[i], b = keys[i + 1], h = b[0] - a[0], u = Math.max(0, Math.min(1, (t - a[0]) / h)), v = u * u, w = v * u;
    return [1, 2, 3, 4, 5, 6, 7].map((c) => (2 * w - 3 * v + 1) * a[c] + (w - 2 * v + u) * h * slope(i, c) + (3 * v - 2 * w) * b[c] + (w - v) * h * slope(i + 1, c)) as Seat;
  };
}

export const SCENES: Record<string, Shot[]> = {
  opening: [
    { // An ordinary evening. One of them is not walking right.
      secs: 7, place: 0, night: 0.9, light: 2.6, fadeIn: 1.4, from: [-13.2, 1.7, 41], to: [-12.6, 1.9, 37.5], look: [-9, 1.4, 22], fov: 50,
      title: { name: 'Marrow Court', when: 'Monday, 6:40 pm' }, titleAt: 0.8,
      start: (s) => {
        s.go(s.person('cleaner', -10.6, 22, N, 0.6), 1.5, [-10.9, 36]); s.go(s.person('conductor', -11.5, 21.6, N, 0.45), 1.5, [-11.8, 36]);
        s.go(s.person('driver', -4.6, 34, S, 0.55), 1.4, [-4.6, 20]); s.go(s.person('student', -16.8, 18, N, 0.3), 1.6, [-19.6, 27], [-19.6, 40]);
        s.go(s.risen('mechanic', -8, 31.5, S, 0.12), 0.7, [-7.6, 24]);
      },
      tick: (s) => { if (s.cue(0.6)) s.g.say('Radio: "Please stay at home tonight. If somebody has been bitten, do not go near them."', 6); },
    },
    { // She stops to help.
      secs: 9, place: 0, night: 0.85, light: 2.6, from: [-11.6, 1.55, 27.3], to: [-10.6, 1.5, 26.6], look: [-7.3, 1.25, 24.5], lookTo: [-6.9, 1.05, 24.9], fov: 46,
      start: (s) => { sick = s.risen('mechanic', -7.6, 24, E, 0.12); hurt = s.person('cleaner', -8.6, 30, S, 0.9); s.go(hurt, 1.7, [-7.04, 24.7]); hurt.face = -2.47; },
      tick: (s, t) => {
        if (s.cue(1.4)) s.g.say('Woman: "Sir? Are you okay? Do you need a doctor?"', 3.4);
        if (s.cue(3.2)) s.sound('walker.idle', -7.6, 24, 1);
        // Her hand goes to his shoulder, and stays there until he turns on her.
        { const w = (hurt.who as Person).wantR, on = Math.min(1, Math.max(0, (t - 3.1) / 0.7)) * Math.min(1, Math.max(0, (5.6 - t) / 0.2)); w.at.set(sick.x + (hurt.x - sick.x) * 0.2, 1.38, sick.z + (hurt.z - sick.z) * 0.2); w.w = on * on * (3 - 2 * on); }
        if (s.cue(4.9)) { sick.face = Math.atan2(hurt.x - sick.x, hurt.z - sick.z); }
        if (s.cue(5.5)) { sick.act = 'bite'; s.go(sick, 1.6, [-7.4, 24.26]); s.sound('walker.attack', -7.6, 24, 1.1); }
        if (s.cue(5.8)) { hurt.mood = 'held'; s.sound('person.turn', -8, 25, 1.3, 1.5); s.g.say('Woman: "Get off! Get OFF me!"', 2.2); }
        for (const t of [6.1, 6.8, 7.5]) if (s.cue(t)) { s.blood(-7, 1.42, 24.75, 0.8); s.sound('claw', -7, 24.8, 0.9); }
        // She goes over backwards and he goes down after her.
        if (s.cue(7.4)) { hurt.mood = 'down'; sick.act = 'walk'; sick.face = -0.9; s.go(sick, 2.6, [-6.5, 24.5], [-5.86, 25.2]); s.sound('fall', -6.5, 25.4, 1); }
        if (s.cue(8.1)) sick.act = 'feed';
      },
    },
    { // Everybody runs. Not everybody gets away.
      secs: 7.5, place: 0, night: 0.75, light: 2.6, from: [-12.7, 1.05, 8.6], to: [-12.6, 1.2, 9.4], look: [-12.4, 1.25, 24], fov: 58,
      start: (s) => {
        extra = ([['student', -14.7, 23, 0.6], ['driver', -11.2, 21, 0.2], ['nurse', -13.6, 26.5, 0.5], ['conductor', -10.7, 25, 0.8], ['cleaner', -15, 28, 0.15]] as const).map(([id, x, z, hue], i) => { const a = s.person(id, x, z, S, hue); a.mood = 'flee'; s.go(a, 4.7 - i * 0.12, [x + (x > -12.6 ? 1.7 : -1.7), 2]); return a; });
        last = s.person('mechanic', -12.4, 27.5, S, 0.7); last.mood = 'flee'; s.go(last, 3.7, [-12.5, 14.2]);
        for (const [x, z, v] of [[-12.9, 34, 5.7], [-11.6, 37, 5.3], [-14.6, 39, 5.4]] as const) { const r = s.zombie('runner', x, z, S); s.go(r, v, [x === -12.9 ? -13.14 : x === -11.6 ? -11.86 : -17.6, x === -14.6 ? 6 : 13.35]); if (x !== -14.6) r.face = x === -12.9 ? E : W; }
        for (const [x, z] of [[-9.6, 30], [-13.4, 33], [-16.5, 31.5], [-7, 27]] as const) s.go(s.zombie('walker', x, z, S), 1.2, [x, 10]);
      },
      tick: (s) => {
        if (s.cue(0.3)) { s.sound('person.turn', -13, 22, 1.2, 1.6); s.g.say('Man: "Go! Don\'t stop! Go!"', 2.4); }
        if (s.cue(1.6)) s.sound('runner.alert', -12.6, 26, 1.2);
        if (s.cue(3.55)) { last.mood = 'fell'; s.sound('fall', -12.5, 14.2, 1); s.sound('person.turn', -12.5, 14.2, 1.3, 1.25); }
        s.actors.slice(6, 8).forEach((a, i) => { if (s.cue(3.9 + i * 0.65)) a.act = 'feed'; });
        for (const t of [4.4, 5, 5.6, 6.3]) if (s.cue(t)) { s.blood(-12.5, 0.35, 13.3, 0.7); s.sound('claw', -12.5, 13.3, 0.9); }
      },
    },
    { // Somebody tries to drive out of it.
      secs: 5.6, place: 0, night: 0.7, light: 2.4, from: [-9.4, 1.5, 19.6], to: [-9.8, 1.6, 20.4], look: [-9.4, 1, 34], lookTo: [-7.4, 1.1, 29], fov: 54, fadeOut: 0.5,
      start: (s) => {
        const car = s.car(0x7d2f2a); car.name = 'cut-car'; s.put(car, -11, 58, S / 2);
        extra = ([[-10.75, 41], [-7.6, 45], [-13.9, 38]] as const).map(([x, z]) => { const a = s.zombie('walker', x, z, S); s.go(a, 1.1, [x, 24]); return a; });
        struck = { t: -1, x: 0, z: 0 };
      },
      tick: (s, t) => {
        const car = s.g.scene.getObjectByName('cut-car'), k = Math.min(1, t / 2.9), v = k * (1.35 - 0.35 * k);
        // Straight down the road, then across it and into the lamp post.
        const z = 58 - 27.8 * v, off = Math.max(0, (46 - z) / 15.8), x = -11 + 4.9 * off * off;
        if (car) s.put(car, x, z, Math.PI / 2 - 0.5 * off * Math.min(1, off * 1.6) + (t > 2.9 ? 0.12 : 0));
        // He is right in its way. It goes through him: up over the bonnet, and down on the road ahead.
        const him = extra[0], o = s.at(0, 0);
        if (struck.t < 0 && z - 2.35 <= him.z - o.z) {
          struck = { t, x: him.x - o.x, z: him.z - o.z }; him.act = 'thrown'; him.route = [];
          s.g.audio.runOver(him.x, him.z); s.shake(0.75); for (const y of [0.7, 1.1, 1.5]) s.blood(struck.x, y, struck.z, 1.5);
          s.g.vfx.sparkle(him.x, 0.8, him.z, 3, 0.7, 0.3);
          if (car) { const m = new THREE.Mesh(boxGeo(0.95, 0.02, 1.05), mat(0x3a0807)); m.position.set(1.6, 0.985, 0.1); car.add(m); const dent = new THREE.Mesh(boxGeo(0.08, 0.44, 1.2), mat(0x24100f)); dent.position.set(2.13, 0.72, 0.1); car.add(dent); }
        }
        if (struck.t >= 0) {
          const u = t - struck.t, air = 0.92, w = Math.min(u, air), slid = Math.max(0, u - air), slide = 2.6 * (1 - Math.exp(-slid * 2.6));
          him.who.x = o.x + struck.x - 0.45 * w - 0.1 * slide; him.who.z = o.z + struck.z - 10.2 * w - slide;
          him.rise = Math.max(0, 0.45 + 4.6 * w - 5.45 * w * w) * (u < air ? 1 : 0); him.roll = -Math.PI * 2 * Math.min(1, w / air); him.who.yaw = S + 0.9 * Math.min(1, u / 1.3);
          if (car) { car.rotation.z = -0.07 * Math.exp(-u * 5) * Math.cos(u * 17); car.position.y = 0.05 * Math.exp(-u * 6); }
          if (s.cue(struck.t + air)) { const x = struck.x - 0.45 * air, zz = struck.z - 10.2 * air; s.sound('crumple', x, zz, 1.3); s.sound('fall', x, zz, 1.4); s.blood(x, 0.25, zz, 1.8); s.g.vfx.dust(him.x, 0.15, him.z, 8); s.shake(0.3); }
          for (const k of [0.18, 0.4, 0.7]) if (s.cue(struck.t + air + k)) s.blood(him.x - o.x, 0.12, him.z - o.z, 0.5);
        }
        if (s.cue(1.1)) s.sound('person.turn', -10, 36, 0.7, 1.4);
        if (s.cue(2.9)) { const q = s.at(-5.8, 28.6); s.g.audio.crash(q.x, q.z); s.g.audio.smash(q.x, q.z); s.g.vfx.dust(q.x, 0.8, q.z, 34); s.g.vfx.sparkle(q.x, 1.1, q.z, 3, 1.4, 0.4); s.shake(1); }
        if (t > 3.1) s.g.setNight(Math.max(0, 0.7 - (t - 3.1) * 0.6));
        if (s.cue(3.6)) s.g.audio.thud();
      },
    },
    { // The lights are gone, and so is she.
      secs: 6, place: 0, night: 0.12, light: 2.6, fadeIn: 0.5, from: [-9.5, 0.95, 27.2], to: [-9, 1.1, 26.8], look: [-7, 0.85, 24.9], lookTo: [-7.1, 1.35, 25.2], fov: 44,
      start: (s) => {
        hurt = s.person('cleaner', -7, 24.9, -0.7, 0.9); (hurt.who as Person).turn();
        // Already on her knees when we see her.
        (hurt.who as Person).rehearse(1.8, s.g);
      },
      tick: (s) => { if (s.cue(4.2)) s.go(hurt, 0.75, [-8.1, 26.4]); if (s.cue(3.2)) s.sound('walker.idle', -8, 25, 1, 1.15); },
    },
    { // Home, nearly.
      secs: 9.4, place: 0, night: 0.3, light: 6, from: [-4.6, 1.35, 18.2], to: [-2.4, 1.3, 18.9], look: [2, 1.3, 20.1], fov: 50, fadeOut: 0.35,
      start: (s) => { swing(s, 0); extra = [s.person('conductor', -9, 23.6, E, 0.9)]; extra[0].mood = 'flee'; s.go(extra[0], 4.4, [-3, 20.4], [1.15, 20.05]); extra[0].face = E; },
      tick: (s) => {
        const man = extra[0];
        if (s.cue(2.6)) { man.mood = 'bang'; s.g.say('Man: "Mr. Pruitt! Open up! It\'s me, from 2D!"', 3); }
        for (const k of [2.7, 3, 3.3, 3.6, 4.4, 4.7]) if (s.cue(k)) { const q = s.at(2, 20); s.g.audio.pound(q.x, q.z); }
        if (s.cue(5.1)) { s.sound('keys', 7, 20, 1); man.mood = ''; }
        if (s.cue(5.8)) s.g.say('Man: "I can hear your keys. Mr. Pruitt?"', 3);
      },
      end: doorBack,
    },
    { // Three days later, from the open door of a helicopter.
      secs: 10.5, place: CITY, night: 0, light: 1.5, fadeIn: 1.2, from: [250, 70, 112], look: [120, 20, 20], fov: 68,
      title: { name: 'Bonifacio Global City', when: 'Thursday, 9:50 pm' }, titleAt: 1.4,
      fly: (t) => [234 - t * 7.9, 78 - t * 0.9 + Math.sin(t * 0.9) * 0.7, 106 - t * 0.4, Math.PI, 0.66 - t * 0.042, -0.3 + Math.sin(t * 0.4) * 0.06, 0.05 + 0.03 * Math.sin(t * 0.8)],
      start: (s) => { for (const n of ['north', 'main', 'west', 'south']) s.g.city.set(n, false); },
      tick: (s) => {
        if (s.cue(1)) s.g.say('Pilot: "That\'s BGC down there, or what\'s left of the city."', 3.4);
        if (s.cue(4.5)) s.g.say('Base: "Sergeant, somebody in an apartment building called Marrow Court got through to us on the radio this morning. Get them out."', 5);
      },
    },
    { // One goes down right in front of them.
      secs: 7.6, place: CITY, night: 0, light: 1.5, from: [138, 44, 0], look: [121, 40, -63], fov: 68,
      fly: (t) => { const away = Math.max(0, t - 4.6); return [139 + away * away * 1.1, 46 + Math.sin(t * 1.1) * 0.6 + away * 1.6, -3 - Math.min(t, 4.6) * 1.1 + away * 3, Math.PI, 0.3 - away * 0.1, 0.12 - t * 0.075, 0.03 * Math.sin(t * 1.6) - Math.min(0.24, away * 0.12)]; },
      tick: (s) => {
        if (s.cue(0.3)) s.g.city.bringDown('north');
        if (s.cue(1)) s.g.say('Pilot: "Look at that. Oh God. Look at that."', 2.8);
        if (s.cue(4.5)) s.g.say('Pilot: "Hold on to something!"', 2.6);
      },
      end: (s) => s.g.city.set('north', true),
    },
    { // Past the burning hotel, round over the park and down onto the grass, out of the seat and away. No cut: the game goes on from here.
      secs: 19, place: CITY, night: 0, light: 1.5, from: [141, 50, 20], look: [163, 20, 40], fov: 72,
      fly: glide([[0, 141, 50, 20, 0.25, 0.25, -0.1, 0.04], [3.5, 156, 45, 21, 0.08, 0.05, -0.14, 0.03], [7, 168, 37, 12, -0.12, -0.1, -0.3, -0.05], [10, 166, 25, 0, -0.05, -0.05, -0.42, -0.04], [13, 163, 8, -6, 0, 0, -0.35, 0], [15.2, 163, 1.05, -6, 0, 0, -0.08, 0], [19, 163, 1.05, -6, 0, 0, 0, 0]]),
      step: { at: 15.9, secs: 3.1, to: CITY_AT.arrive, face: -Math.PI / 2 },
      tick: (s, t) => {
        if (t > 9 && t < 18.5) for (let i = 0; i < 2; i++) { const a = Math.random() * 6.3, r = 4 + Math.random() * 4, q = s.at(163 + Math.cos(a) * r, -6 + Math.sin(a) * r); s.g.vfx.dust(q.x, 0.3, q.z, 1); }
        if (s.cue(0.8)) s.g.say('Pilot: "I can put you down in the park. That\'s as close as I can get."', 3.8);
        if (s.cue(3.6)) { s.sound('boom', 163, 45, 1.6); s.sound('glass', 163, 45, 1); s.shake(0.7); }
        if (s.cue(8.2)) s.g.say('Pilot: "I see a few of them on 28th Street. Stay off the main road if you can."', 3.8);
        if (s.cue(15.2)) { s.shake(0.5); s.g.audio.thud(); }
        if (s.cue(15.5)) s.g.say('Pilot: "Go! Go!"', 1.8);
        if (s.cue(16.5)) s.g.audio.step(true, 'grass'); for (const c of [17.3, 17.8, 18.3, 18.7]) if (s.cue(c)) s.g.audio.step(false, 'grass');
      },
      end: (s) => { s.g.city.set('north', true); s.g.level.city.heli.legs.visible = false; },
    },
  ],

  climb: [
    { // He goes up, one hand on the wall.
      secs: 5.2, place: 0, night: 0, light: 3, fadeIn: 0.7, from: [35.1, 0.7, 13.7], to: [35.1, 0.8, 13.1], look: [35.1, 1.75, 9], lookTo: [35.1, 2.75, 7], fov: 58, fadeOut: 0.4,
      start: (s) => { extra = [s.zombie('boss', 35.1, 10.4, S)]; extra[0].duck = (extra[0].who as never as { duck: number }).duck = 0.7; s.go(extra[0], 1.35, [35.1, 6.2]); },
      tick: (s) => {
        for (const t of [0.4, 1.7, 3]) if (s.cue(t)) s.sound('keys', 35.1, 8, 0.9);
        if (s.cue(3.4)) extra[0].face = 0.6;
        if (s.cue(3.9)) s.g.audio.speak(extra[0].who as never, 'roar');
      },
    },
    { // And the whole building hears him.
      secs: 6.4, place: 1, night: 0, fadeIn: 0.5, from: [29.4, 1.55, 20.6], to: [28, 1.5, 20.4], look: [14, 1.2, 19.9], fov: 48, fadeOut: 0.6,
      title: { act: 'Act 2', name: 'The building wakes up' }, titleAt: 1.6,
      start: (s) => { extra = ([[21, 21.2, N], [17, 18.9, S], [12.5, 20.6, W], [8.5, 19.4, N]] as const).map(([x, z, yaw]) => { const a = s.zombie('walker', x, z, yaw); a.act = 'idle'; return a; }); },
      tick: (s) => {
        if (s.cue(0.8)) s.g.audio.pound(s.at(20, 21).x, s.at(20, 21).z);
        extra.forEach((a, i) => { if (s.cue(1.5 + i * 0.35)) a.face = E; if (s.cue(3 + i * 0.4)) { a.act = 'walk'; s.go(a, 1.1, [a.x - s.at(0, 0).x + 9, a.z - s.at(0, 0).z]); s.sound('walker.alert', 20, 20, 0.7, 0.9 + i * 0.07); } });
      },
    },
  ],

  gather: [
    { // The way out.
      secs: 6, place: 0, night: 0.05, fadeIn: 0.7, from: [63.4, 1.4, 57], to: [62.4, 1.6, 56], look: [56, 1.2, 52.6], fov: 48,
      start: (s) => { s.g.level.busLights!.visible = false; s.go(s.zombie('walker', 50, 56.4, E), 0.9, [57, 56]); },
      tick: (s, t) => {
        if (s.cue(0.5)) s.g.say('Radio: "It\'s Nena, I\'m parked right outside the transit office. I don\'t know how long I can sit here, so please hurry."', 5);
        const on = t > 2.4 && !(t > 2.6 && t < 2.8) && !(t > 3 && t < 3.1); s.g.level.busLights!.visible = on;
        if (s.cue(2.4)) s.g.audio.powerUp();
      },
      end: (s) => { s.g.level.busLights!.visible = false; },
    },
    { // Everything out there has heard the building too.
      secs: 6.6, place: 0, night: 0.05, from: [-3.4, 2.3, 13], to: [-2.6, 2.6, 14.6], look: [-13, 0.9, 27], fov: 56, fadeOut: 0.7,
      title: { act: 'Act 3', name: 'The last bus' }, titleAt: 1.6,
      start: (s) => { for (let i = 0; i < 16; i++) { const x = -17 + (i * 5) % 12 + (i % 3) * 0.4, z = 24 + (i * 7) % 18; s.go(s.zombie(i % 6 === 4 ? 'brute' : 'walker', x, z, 2), 1 + (i % 4) * 0.12, [-6 + (i % 4) * 0.5, 20.5 + (i % 3) * 0.6]); } },
      tick: (s) => { if (s.cue(0.3)) s.sound('walker.alert', -8, 24, 1); if (s.cue(2.1)) s.sound('brute.alert', -10, 26, 0.9); if (s.cue(3.6)) s.sound('walker.idle', -7, 22, 1); },
    },
  ],

  siege: [
    { // The front door does not hold.
      secs: 6.4, place: 0, night: 0, fadeIn: 0.5, light: 3, from: [11.8, 1.5, 20], to: [12.8, 1.45, 20], look: [2.4, 1.2, 20], fov: 46, fadeOut: 0.5,
      start: (s) => { swing(s, 0); for (let i = 0; i < 11; i++) { const a = s.zombie(i === 7 ? 'brute' : i % 4 === 2 ? 'runner' : 'walker', -0.6 - i * 0.75, 20 + ((i * 3) % 5 - 2) * 0.3, E); a.act = 'idle'; } },
      tick: (s, t) => {
        for (const k of [0.4, 0.9, 1.3, 1.7, 2]) if (s.cue(k)) { const q = s.at(2, 20); s.g.audio.pound(q.x, q.z); s.g.vfx.dust(q.x + 0.2, 1.4, q.z, 4); s.shake(0.35); }
        if (s.cue(0.6)) s.g.say('Theo: "That\'s the front door. Guys, that\'s the front door!"', 3.6);
        if (s.cue(2.3)) { const q = s.at(2, 20); s.g.audio.crash(q.x, q.z); s.g.vfx.splinters(q.x + 0.3, 1.2, q.z, 26); s.g.vfx.dust(q.x, 0.8, q.z, 20); s.shake(0.9); s.actors.forEach((a, i) => { a.act = 'walk'; s.go(a, i % 4 === 2 ? 3.6 : 1.7, [2.6, 20 + (i % 3 - 1) * 0.4], [i % 4 === 2 ? 12 : 11 - i * 0.4, 20 + (i % 5 - 2) * 0.55]); }); }
        if (t > 2.3) swing(s, Math.min(1, (t - 2.3) * 5));
        if (s.cue(2.8)) s.sound('runner.alert', 3, 20, 1);
      },
      end: doorBack,
    },
  ],

  final: [
    {
      secs: 6, place: 0, night: 0, light: 3, fadeIn: 0.5, from: [33.2, 0.7, 14.8], to: [33.5, 0.85, 14.3], look: [35.1, 1.9, 8.6], lookTo: [35.1, 1.6, 10.4], fov: 52, fadeOut: 0.4,
      title: { name: BIG, when: 'He had the keys to every door' }, titleAt: 3,
      start: (s) => { extra = [s.zombie('boss', 35.1, 6.2, N)]; s.go(extra[0], 1.15, [35.1, 11.4]); },
      tick: (s) => {
        for (const t of [0.2, 1.2, 2.2]) if (s.cue(t)) s.sound('keys', 35.1, 8, 1);
        for (const t of [0.7, 1.6, 2.5, 3.4]) if (s.cue(t)) { s.g.audio.thud(); s.shake(0.3); }
        if (s.cue(4.5)) { s.g.audio.speak(extra[0].who as never, 'roar'); extra[0].act = 'bite'; s.shake(0.8); }
      },
    },
  ],

  depot: [
    { // Out of the block.
      secs: 6.6, place: 0, night: 0.04, fadeIn: 1, from: [15, 1.3, 46.4], to: [13.6, 1.5, 46.2], look: [40, 1.1, 49.6], lookTo: [9, 1.2, 50], fov: 54,
      start: (s) => { const b = s.bus(); b.name = 'cut-bus'; s.put(b, 46, 49.6, S); for (const [x, z] of [[53, 48.6], [55, 50.4], [57, 49.4]] as const) s.go(s.zombie('runner', x, z, W), 6.4, [10, z]); for (const [x, z] of [[24, 52.6], [20, 53], [33, 52.8]] as const) s.go(s.zombie('walker', x, z, 0), 1.1, [x - 4, 49.8]); },
      tick: (s, t) => {
        const b = s.g.scene.getObjectByName('cut-bus'); if (b) { s.put(b, 46 - 7.4 * t - 0.25 * t * t, 49.6 + 0.12 * Math.sin(t * 2), S + 0.02 * Math.sin(t * 2)); }
        if (s.cue(0.5)) s.g.say('Ines: "Is everybody in? Did anybody get bitten?"', 2.8);
        if (s.cue(3.5)) s.g.say('Nena: "Everybody hold on to something!"', 3);
        if (s.cue(0.1)) s.g.audio.powerUp();
      },
    },
    { // Somebody opens a gate for them, and shuts it again in time.
      secs: 6.6, place: DEPOT, night: 0, light: 3.4, fadeIn: 0.5, from: [11.2, 1.5, 15.9], to: [10.4, 1.5, 15.2], look: [2.4, 1.3, 11], fov: 54,
      start: (s) => {
        const g = s.g.level.gates!.west; g.userData.shut.visible = true; g.userData.burst.visible = false; g.position.y = 2.7;
        const ben = s.person('mechanic', 3.2, 14.4, W), carlo = s.person('conductor', 3.3, 8, W); ben.mood = carlo.mood = 'pull'; ben.face = carlo.face = W;
        for (const [x, z] of [[-3.4, 10], [-4.6, 11.6], [-5.6, 12.6], [-6.4, 10.6]] as const) s.go(s.zombie('walker', x, z, E), 1.5, [1.2, z]);
      },
      tick: (s, t) => {
        const g = s.g.level.gates!.west; g.position.y = t < 1 ? 2.7 : Math.max(0, 2.7 * (1 - (t - 1) / 1.7));
        if (s.cue(0.4)) s.g.say('Carlo: "Shut it! Shut it, shut it!"', 2.4);
        for (const k of [1, 1.6, 2.2]) if (s.cue(k)) { const q = s.at(2.4, 11); s.g.audio.chain(q.x, q.z); }
        if (s.cue(2.7)) { const q = s.at(2.4, 11); s.g.audio.crash(q.x, q.z); s.g.vfx.dust(q.x, 0.2, q.z, 14); s.shake(0.5); s.actors[0].mood = s.actors[1].mood = ''; }
        for (const k of [3.3, 3.7, 4.2, 4.6, 5.3]) if (s.cue(k)) { const q = s.at(2.2, 11); s.g.audio.pound(q.x, q.z); }
        if (s.cue(4.1)) s.g.say('Ben: "It\'ll hold. It\'s fine. I\'m fine."', 2.4);
      },
      end: gateShut,
    },
    { // Quiet, for once.
      secs: 7, place: DEPOT, night: 0, light: 5.5, from: [22.6, 1.65, 15.4], to: [21.7, 1.6, 15.3], look: [17, 1.25, 14.4], fov: 52, fadeOut: 0.8,
      title: { act: 'Act 4', name: 'The depot', when: 'Later that night' }, titleAt: 3.2,
      start: (s) => { const a = s.person('nurse', 16.8, 14.6, E), b = s.person('student', 17.4, 15.9, E), c = s.person('groundskeeper', 15.8, 15.5, E), d = s.person('cleaner', 20.2, 14.2, W); s.person('driver', 16.2, 13.6, E); for (const k of [a, b, c]) k.face = Math.atan2(d.x - k.x, d.z - k.z); d.face = W; },
      tick: (s) => { if (s.cue(0.5)) { s.g.say('Joy: "You\'re safe in here, dears. Sit down, get your breath back. Carlo, would you find Ben a chair?"', 4.8); } },
    },
  ],

  harbour: [
    { // The sea, and nowhere further to drive.
      secs: 7, place: HARBOUR, night: 0.25, fadeIn: 1, light: 2.6, from: [38, 11.5, 34], to: [36, 8.5, 26], look: [21, 1, 2], lookTo: [24, 0, -18], fov: 58,
      start: (s) => { for (const [x, z] of [[9, 12.4], [27.4, 9], [21, 6], [34, 4]] as const) s.go(s.zombie('walker', x, z, W), 0.7, [x - 4, z + 1]); },
      tick: (s) => { if (s.cue(1)) s.g.say('Nena: "The bridge is out, so this is as far as I can take us."', 3.6); },
    },
    { // Something is under the jetty.
      secs: 6, place: HARBOUR, night: 0.25, light: 2.6, from: [28.7, 1.3, -32], to: [28.9, 1.15, -31.4], look: [32.4, -0.5, -20], fov: 44,
      start: (s) => { extra = [s.zombie('hulk', 32, -25, N)]; extra[0].rise = -3.4; extra[0].act = 'idle'; s.go(extra[0], 1.3, [32, -16]); },
      tick: (s, t) => {
        extra[0].rise = -3.4 + 1.15 * Math.sin(Math.PI * Math.min(1, Math.max(0, (t - 0.8) / 4.6)));
        if (s.cue(1)) { const q = s.at(32, -24); s.g.vfx.water(q.x, 0, q.z); s.g.audio.chain(q.x, q.z); }
        for (let k = 1; k < 5; k += 0.25) if (s.cue(k)) { const q = s.at(32 + Math.sin(k * 9) * 0.6, -25 + 1.3 * k); s.g.vfx.water(q.x, 0.1, q.z); }
        if (s.cue(3.4)) s.sound('hulk.idle', 32, -21, 0.9, 0.8);
      },
    },
    {
      secs: 5.6, place: HARBOUR, night: 0.25, from: [21.6, 1.7, 25.4], to: [21.8, 1.7, 26.4], look: [22.4, 1.3, 31.4], fov: 54, fadeOut: 0.8,
      title: { act: 'Act 5', name: 'The harbour', when: 'Almost morning' }, titleAt: 1.4,
      start: (s) => { for (const [id, x, z] of [['nurse', 19.8, 30.4], ['student', 23.8, 30.5], ['driver', 25.4, 31.2], ['cleaner', 22.4, 31.9], ...(benTold(s.g) ? [['conductor', 26.4, 30.6] as const] : [])] as const) s.person(id, x, z, S); const o = s.person('groundskeeper', 20.9, 31.8, S); (o.who as Person).bitten = true; (o.who as Person).ill = 0.6; },
      tick: (s) => { if (s.cue(2.4)) s.g.say('Ines: "Mr. Okafor? You\'re shaking."', 2.6); },
    },
  ],

  hulk: [
    {
      secs: 7.4, place: HARBOUR, night: 0.25, light: 2.8, fadeIn: 0.5, from: [22.4, 1.2, -13.6], to: [22, 1.35, -14.6], look: [30.5, 0.4, -9], lookTo: [27, 2, -7.4], fov: 56, fadeOut: 0.4,
      title: { name: BIGGER, when: 'It takes what the water leaves' }, titleAt: 4.2,
      start: (s) => { extra = [s.zombie('hulk', 30.6, -11.4, W)]; extra[0].rise = -3.6; s.shake(0.4); },
      tick: (s, t) => {
        const a = extra[0], k = Math.min(1, Math.max(0, (t - 0.9) / 2.4)); a.rise = -3.6 * (1 - k * k * (3 - 2 * k));
        if (t < 3.6) for (let n = 0.8; n < 3.4; n += 0.12) if (s.cue(n)) { const q = s.at(30.6 + Math.sin(n * 31) * 0.8, -11.4 + Math.cos(n * 17) * 0.6); s.g.vfx.water(q.x, 0.2, q.z); }
        for (const n of [0.9, 1.9]) if (s.cue(n)) { const q = s.at(30.6, -11); s.g.audio.chain(q.x, q.z); s.g.audio.slam(q.x, q.z); s.shake(0.6); }
        if (s.cue(3.1)) { s.go(a, 1.7, [27.6, -8]); a.face = Math.atan2(22 - 27.6, -14.6 + 8); }
        if (s.cue(5)) { a.act = 'roar'; s.g.audio.speak(a.who as never, 'roar'); s.shake(1); }
      },
    },
  ],

  done: [
    { // Away from the jetty, with everybody who is left.
      secs: 8, place: HARBOUR, night: 1, fadeIn: 1, from: [25.8, 1.7, -30], to: [25.4, 1.9, -30.6], look: [23, 1.4, -40], lookTo: [23, 1.6, -58], fov: 56,
      start: (s) => { ferryAt(s, HARBOUR_AT.jetty.z0); extra = aboard(s.g).map((id) => s.person(id, SEATS[id]![0], HARBOUR_AT.jetty.z0 - SEATS[id]![1], N)); for (const [x, z] of [[21, -25], [24.4, -24], [20.4, -28.4], [22.8, -21]] as const) s.go(s.zombie('walker', x, z, S), 1.2, [x, -33.2]); },
      tick: (s, t) => {
        const z = HARBOUR_AT.jetty.z0 - 0.42 * t * t * Math.min(1, t / 3), o = s.at(0, 0); ferryAt(s, z);
        extra.forEach((a) => { const [x, back] = SEATS[(a.who as Person).id]!, q = s.at(x, z - back); a.who.x = q.x; a.who.z = q.z; void o; });
        if (s.cue(0.4)) s.g.audio.powerUp();
        const grace = forGrace(s.g), late = grace ? 2.4 : 0;
        if (grace && s.cue(0.35)) s.g.say(grace, 3);
        if (s.cue(1.2 + late)) s.g.say('Nena: "Is that everybody?"', 1.9);
        if (s.cue(3.6 + late)) s.g.say(joyBitten(s.g) ? 'Ines: "Everybody who could come."' : 'Ines: "That\'s everybody."', 2);
      },
    },
    { // One last look at the city.
      secs: 7, place: HARBOUR, night: 1, from: [27, 3, -43], to: [28, 4.2, -51], look: [22, 1.5, -10], fov: 58, fadeOut: 0.8,
      title: { name: 'Painterly Dead', when: 'You got out' }, titleAt: 2,
      start: (s) => { ferryAt(s, -66); for (const [x, z] of [[21, -31], [24, -32], [22.4, -29], [25.6, -27], [20, -26]] as const) if (!joyBitten(s.g) || z > -30) s.zombie('walker', x, z, S).act = 'idle';
        // She has come to the end of the jetty to see them off.
        if (!joyBitten(s.g)) return;
        (s.person('cleaner', 23, -33.2, N).who as Person).bitten = true; const c = s.g.cinema.shot!; s.g.cinema.shot = { ...c, from: [23.9, 1.7, -36.6], to: [24.8, 2.6, -44], look: [23, 1.35, -33], light: 3.2 }; },
      tick: (s) => { if (joyBitten(s.g) && s.cue(0.5)) s.g.say('Nena: "We\'ll find your boys, Joy! I promise!"', 3); },
    },
    { // What Reyes carried out of there.
      secs: 8.5, place: HARBOUR, night: 1, light: 2.6, fadeIn: 0.8, from: [22.62, 1.12, -65.56], to: [22.72, 1.0, -65.52], look: [23.15, 0.55, -65.5], fov: 38, fadeOut: 2.2,
      start: (s) => { ferryAt(s, -60); keepsakes(s, 23.15, -65.5); },
      tick: (s) => { const n = s.g.squad.carried; if (s.cue(1.2)) s.g.say(n.length > 1 ? `Reyes: "${n.slice(0, -1).join(', ')} and ${n.at(-1)}. I\'ve got you. We\'re going home."` : n.length ? `Reyes: "I found ${n[0]}. I couldn\'t find the others. I\'m sorry."` : 'Reyes: "There were four of them in there before me. I should have looked."', 5.5); },
    },
  ],

  vigil: [
    { // Two soldiers on the edge of a bed.
      secs: 7.5, place: CITY, night: 0, light: 3.4, fadeIn: 1, from: [115.9, 1.3, 40.1], to: [115.3, 1.3, 40.2], look: [113.1, 0.98, 40.4], fov: 46,
      start: (s) => { pair(s); },
      tick: (s) => { if (s.cue(0.8)) s.g.say('Dizon: "Bautista talked about you the whole way in. He said you owe him a dinner."', 4.2); },
    },
    {
      secs: 7.5, place: CITY, night: 0, light: 3, from: [114.6, 1.25, 38.7], to: [114.5, 1.2, 38.9], look: [113.0, 1.0, 40.5], fov: 44,
      start: (s) => { pair(s); },
      tick: (s) => { if (s.cue(1)) s.g.say('Dizon: "You can go if you want. I\'m just going to close my eyes for a bit."', 4); if (s.cue(5.2)) { asleep = true; } if (asleep) (s.actors[0].who as Person).slump(-0.34 * Math.min(1, (s.t - 5.2) / 1.6), 0.08); },
    },
    { // Later. Only one of them is sitting up.
      secs: 6, place: CITY, night: 0, light: 2.4, fadeIn: 0.8, from: [115.2, 1.6, 41.4], to: [114.8, 1.45, 41.1], look: [113.1, 0.85, 40.4], fov: 46, fadeOut: 1.4,
      start: (s) => { pair(s); asleep = true; s.place3(tags(), 113.18, 0.5, 40.42, 0.4); },
      tick: (s) => { (s.actors[0].who as Person).slump(-0.36, 0.1); if (s.cue(1.6)) s.g.audio.cloth(); },
      end: () => { asleep = false; },
    },
  ],

  alone: [
    { // The door is still open. Down there they are looking up.
      secs: 9, place: HARBOUR, night: 0.8, light: 2.4, fadeIn: 0.6, from: [27.5, 4.2, -15.5], to: [30, 12.5, -7], look: [22.8, 1, -24.5], fov: 50,
      start: (s) => { for (const [i, id] of aboard(s.g).entries()) s.person(id, [21.2, 24.6, 22.6, 25.6, 20.4][i], [-18.2, -17.6, -16.6, -19.4, -19.8][i], [0.5, 0.35, 0.45, 0.3, 0.55][i]); for (const [x, z] of [[21, -9], [24.4, -8], [22.6, -12]] as const) s.go(s.zombie('walker', x, z, S), 0.9, [x, z - 9]); },
      tick: (s) => {
        if (s.cue(0.3)) s.g.audio.powerUp(); if (Math.floor(s.t / 0.092) !== Math.floor((s.t - 1 / 60) / 0.092)) { const q = s.at(16, 4); s.g.audio.chop(q.x, q.z, 1); }
        if (s.cue(1.6)) s.g.say('Theo: "Hey! Hey, wait! Where are you going?"', 3); if (s.cue(5)) s.g.say('Ines: "Let them go, Theo. Get on the boat."', 3.4);
      },
    },
    {
      secs: 9, place: HARBOUR, night: 1, light: 2.4, fadeIn: 0.8, from: [22.5, 41.3, -65.62], to: [22.62, 41.12, -65.55], look: [23.15, 40.58, -65.5], fov: 40, fadeOut: 2.4,
      title: { name: 'Painterly Dead', when: 'You got out alone' }, titleAt: 4.6,
      start: (s) => { seatBelow(s, 23.15, 40.5, -65.5); keepsakes(s, 23.15, -65.5, 40.53); },
      tick: (s) => { if (Math.floor(s.t / 0.092) !== Math.floor((s.t - 1 / 60) / 0.092)) { const q = s.at(23, -65); s.g.audio.chop(q.x, q.z, 0.5); } if (s.cue(1)) s.g.say('Base: "Good to have you back, Sergeant. You did the right thing."', 3.6); },
    },
  ],
};
