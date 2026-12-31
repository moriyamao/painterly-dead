import { Squad } from './squad';
import { smoky, waterTime } from './materials';
import * as THREE from 'three';
import { Level, SPAWNS, type Door } from './level';
import { Player, weapons, SHOTGUN, SWING_T, SWING_COST, type WeaponId } from './player';
import { Zombie, ZombieBatch, type ZType, BARRICADE_BREAK_T, BELL, HEAR_RANGE, HULK } from './zombies';
import { AudioSys } from './audio';
import { Vfx } from './vfx';
import { collideCircle, rayBox, sightBlocked } from './physics';
import { mat, boxGeo, mulberry32 } from './materials';
import { separate, WaveDirector } from './director';
import { quality } from './quality';
import { PLANS } from './condo/plan';
import { Dread } from './dread';
import { Ride } from './ride';
import { Cover } from './cover';
import { newRun, RARE, upgrades, type difficulty } from './progression';
import { Acts, type Use } from './acts';
import { DEPOT_PICKUPS, DEPOT_Y, DEPOT_ZOMBIES } from './areas/depot';
import { HARBOUR_FLARE_Y, HARBOUR_PICKUPS, HARBOUR_QUEUE, HARBOUR_ZOMBIES } from './areas/harbour';
import { CITY_AT, DEPOT_AT, HARBOUR_AT } from './areas/spots';
import { Flats, FLAT_PICKUPS } from './flats';
import { STEPS, LOCKS, NOTES, ITEMS, PLACES, NENA_AT, SIEGE, POSTS, GUARD, MARROW, up, type Save, type Item, type Note } from './story';
import { PeopleBatch, spawnPeople, Person, type PersonId } from './people';
import { Conversation, nameOf } from './talk';
import { Moves, FIRE, AXE, GRENADE } from './moves';
import { grenadeMesh } from './grenade';
import { handBell } from './hands';
import { CHORE_PICKUPS, Chores } from './chores';
import { held, tooSoon } from './limits';
import { GOODS, Handover, Tend, body, eyes, type Good, type Party, type Touch } from './touch';
import { CHOP, flask, fireAxe } from './hands';
import type { Pt, Box } from './nav';
import { bagItems, NAMES } from './bag';
import { Cinema } from './cutscene';
import { City } from './rescue';
import { CITY_PICKUPS, CITY_ZOMBIES } from './areas/city';
import { bring, heightAt, floorAt, inCondo, inYard, outdoors, roofed, CITY, DEPOT, HARBOUR, OFFSET, CORE } from './floors';

/** The way up to 3B and the harbour are empty at first, for at most this many seconds. Storeys 1 and 2 are the way up. */
const QUIET_STOREYS = 2, QUIET = { climb: 150, harbour: 90 };

export type Phase = 'title' | 'playing' | 'paused' | 'dead' | 'won';
export type PickType = 'fuel' | 'health' | 'ammo' | 'board' | 'shotgun' | 'shells' | 'bottle' | 'bandage' | 'axe' | 'rounds' | 'grenade' | Item;
interface Pickup { type: PickType; x: number; z: number; mesh: THREE.Group; taken: boolean; phase: number; y: number; /** Left by a zombie: how many rounds. Not kept in a save. */ drop?: number }
/** What the survivors fight with: seen from, reach, seconds between, damage, damage to The Super, chance to hit. */
const ARMS: Record<string, { see: number; reach: number; every: number; damage: number; boss: number; aim: number; shot?: 'pop' | 'twang' }> = {
  nurse: { see: 10, reach: 10, every: 2.4, damage: 18, boss: 6, aim: 0.8, shot: 'pop' },
  student: { see: 8, reach: 8, every: 2, damage: 11, boss: 3, aim: 0.7, shot: 'twang' },
  groundskeeper: { see: 4, reach: 2.1, every: 1.7, damage: 40, boss: 12, aim: 1 },
};
/** Chance that a dead one leaves ammunition. */
const DROPS: Record<string, number> = { walker: 0.12, runner: 0.16, brute: 0.5, screamer: 0.2, listener: 0.3, bilge: 0.35, drowned: 0.25, dog: 0.06 };
/** Where a bullet or pellet stopped. `z` is null for a wall or for nothing at all. */
interface Shot { z: Zombie | null; /** It met what is on the bus. */ ride: boolean; t: number; head: boolean; /** The open arm of the last one, or the straps of the armoured one. */ core?: boolean; /** Steel: it stops there. */ plate?: boolean; x: number; y: number; z3: number }
type Target = { kind: 'use'; use: Use } | { kind: 'door'; door: Door } | { kind: 'gen' } | { kind: 'radio' } | { kind: 'note'; note: Note } | { kind: 'person'; person: Person } | { kind: 'sneak'; z: Zombie } | null;

/** What light there is without any lamp. */
const DARK = 0.68;
export const PISTOL_DMG = weapons.pistol.damage, PIPE_DMG = weapons.pipe.damage, GUNSHOT_RADIUS = 25, BARRICADE_HOLD = 3, UNBARRICADE_HOLD = 1.5;
export const FUEL_NEEDED = 3;
/** What a checkpoint guarantees, so a save can never be a dead end. */
const SAFE_HEALTH = 50, SAFE_ROUNDS = 12, SAFE_DIST = 10;
const pickKey = (k: { type: string; x: number; z: number }) => `${k.type}@${k.x},${k.z}`;

/** The line at the ticket window of the ferry, in the world. */
const QUEUE = HARBOUR_QUEUE.map(([x, z]) => ({ ...up(HARBOUR, x, z), yaw: -Math.PI / 2 }));
const DAWN = new THREE.Color(0x4a3d46), SUN = new THREE.Color(0xf0b088), ROSE = new THREE.Color(0xffa07c);
const xz = (p: Pt) => [p.x, p.z] as const;

export class Game {
  phase: Phase = 'title';
  time = 0;
  level = new Level();
  player = new Player();
  /** Kick, dodge, fire bottles, bandages, the axe and the silent takedown. */
  moves = new Moves(this);
  zombies: Zombie[] = [];
  pickups: Pickup[] = [];
  scene = new THREE.Scene();
  private moon!: THREE.DirectionalLight;
  /** 0 is the street and the ground floor. */
  storey = 0;
  batch = new ZombieBatch(this.scene);
  /** The survivors of the third floor. */
  people: Person[] = [];
  crowd = new PeopleBatch(this.scene);
  /** What people had in their hands when they turned. It stays on the floor. */
  private litter: Person[] = [];
  /** Somebody has finished turning, and this is the zombie they became. */
  onTurned: ((z: Zombie, was: PersonId) => void) | null = null;
  /** The thing from the harbour at half health. Without a handler it calls three walkers. */
  onHulkCall: ((z: Zombie) => void) | null = null;
  onHulkDown: ((z: Zombie) => void) | null = null;
  /** The armoured one: half dead, when he throws the shield away, and dead. */
  onArmorHalf: ((z: Zombie) => void) | null = null;
  onArmorDown: ((z: Zombie) => void) | null = null;
  director = new WaveDirector();
  progress: ReturnType<typeof newRun>;
  upgradePending = false;
  choices = [0, 1, 2];
  chooseUpgrade(i: number) {
    if (!this.upgradePending || !Number.isInteger(i) || i < 0 || i > 2) return;
    upgrades[this.choices[i]].apply(this.player);
    this.progress.picks++;
    this.upgradePending = false;
  }
  rnd = mulberry32(1234);
  vfx: Vfx;

  fuelDelivered = 0; powerOn = false; powerT = 0;
  bossSpawned = false; bossDead = false; boss: Zombie | null = null;
  /** The Super: 0 in the stairwell, 1 fled upstairs, 2 hunting on the second floor, 3 fled again, 4 on his own floor, 5 fled a third time, 6 the last fight. */
  superStage = 0; private huntT = 0;
  reachedRefuge = false; batteryAsked = false; radioUsed = false;
  escorting = false; inLobby = false; siegeT = 0; private pushes = 0; private runT = 0; private called = false; private dawn = 0; private downT = 0;
  kills = 0; winT = -1; shots = 0; hits = 0; headshots = 0;
  /** seconds left on the crosshair hit marker; headshot marks it red */
  hitT = 0; hitHead = false; killT = 0;
  message = ''; messageT = 0; prompt = '';
  /** What was just picked up, for the side of the screen. The newest is last. */
  feed: { id: number; text: string; t: number }[] = []; private feedId = 0;
  /** The inventory is open. The world waits. */
  bag = false; holdFrac = 0;
  wantFire = false;
  onPhase: ((p: Phase) => void) | null = null;
  items = new Set<Item>(); read = new Set<string>();
  /** The sheet being read. The world waits while it is up. */
  note: Note | null = null;
  /** The talk going on. The world waits for that too. */
  talk: Conversation | null = null;
  onTalk: ((open: boolean) => void) | null = null;
  /** What has been talked about: flags of src/talk.ts, kept in the save. */
  said = new Set<string>();
  /** The whole story from the helicopter on, as the soldier. Off in most tests, which begin at Marrow Court. */
  campaign = false;
  /** Index into STEPS, and the last checkpoint this run reached or was continued from. */
  step = MARROW;
  checkpoint: Save | null = null;
  /** Begun part of the way through, from the list on the title screen. */
  skipped = false;
  /** `first` when a step begins with it. */
  onCheckpoint: ((s: Save, first?: boolean) => void) | null = null;

  private eHeld = false; private eT = 0; private eUsed = false;
  private heldDoor: Door | null = null;
  private v = new THREE.Vector3();
  private waypoint = { x: 0, z: 0, label: '' };
  private generatorTarget: Target = { kind: 'gen' }; private radioTarget: Target = { kind: 'radio' };
  private noteTarget = { kind: 'note' as const, note: NOTES[0] };
  private personTarget: Target = null; private torch = 1;
  private doorTarget = { kind: 'door' as const, door: this.level.doors[0] };
  private shot: Shot = { z: null, ride: false, t: 0, head: false, x: 0, y: 0, z3: 0 };
  private walls: Box[] = []; private gates: Door[] = []; private targets: Zombie[] = [];
  private zbox: Box = { minX: 0, maxX: 0, minY: 0, maxY: 0, minZ: 0, maxZ: 0 };


  constructor(public waveMode = false, public mode: keyof typeof difficulty = 'normal', public audio = new AudioSys()) {
    this.progress = newRun(mode);
    audio.occluded = (x, z) => this.sightBlocked(x, z, this.player.x, this.player.z);
    const s = this.scene;
    s.background = new THREE.Color(0x05060a);
    s.fog = new THREE.FogExp2(0x0a0f1a, 0.017);
    s.add(this.ambient);
    // Moonlight over the open world. Its shadow map is rendered once (static level geometry),
    // which keeps the condo interior dark without paying for shadows every frame.
    const moon = new THREE.DirectionalLight(0x8fa6d8, 0.75);
    moon.position.set(20 - 55, 90, 20 - 40);
    moon.target.position.set(20, 0, 20);
    moon.castShadow = true;
    moon.shadow.mapSize.set(2048, 2048);
    const sc = moon.shadow.camera;
    sc.left = -92; sc.right = 92; sc.top = 92; sc.bottom = -92; sc.near = 10; sc.far = 220;
    moon.shadow.radius = 2;
    moon.shadow.bias = -0.0015; moon.shadow.normalBias = 0.12;
    s.add(moon, moon.target);
    this.moon = moon;
    this.player.camera.traverse((o) => { o.receiveShadow = true; });
    s.add(this.level.group, this.player.camera);
    this.vfx = new Vfx(s, this.player.camera, this.level.fires);
    this.flats = new Flats(this, s);
    this.chores = new Chores(this, s);
    if (!waveMode) for (const [x, z] of SPAWNS.fuel) this.addPickup('fuel', x, z);
    for (const [x, z] of SPAWNS.health) this.addPickup('health', x, z);
    for (const [x, z] of SPAWNS.ammo) this.addPickup('ammo', x, z);
    for (const [x, z] of SPAWNS.board) this.addPickup('board', x, z);
    for (const type of ['bottle', 'bandage'] as const) for (const [x, z] of SPAWNS[type]) if (!waveMode || x < 80) this.addPickup(type, x, z);
    if (waveMode) {
      this.level.genLamp.emissive.setHex(0xffcc55);
      for (const d of this.level.doors) if (LOCKS[d.name]) { d.locked = false; d.open = true; d.openAmt = 1; this.level.setDoorVisual(d); }
      return;
    }
    this.people = spawnPeople();
    this.addPickup('key', ...SPAWNS.key, 1.02); this.addPickup('cutters', ...SPAWNS.cutters, 0.4);
    // The Walker beside the fuel can in room 3 is pink, so every run meets it.
    for (const at of SPAWNS.walkers) { const w = this.spawnZombie('walker', at[0], at[1]); if (at === SPAWNS.walkers[2]) w.paintPink(); }
    for (const [x, z] of SPAWNS.runners) this.spawnZombie('runner', x, z);
    for (const f of PLANS) for (const k of f.items) {
      const at = up(f.level - 1, k.x, k.z), type = k.type === 'key' ? 'flatkey' : k.type;
      this.addPickup(type as PickType, at.x, at.z);
    }
    this.addPickup('battery', PLACES.battery.x, PLACES.battery.z, 0.4);
    const put = (place: number, list: readonly (readonly [string, number, number, number])[]) => { for (const [type, x, z, y] of list) { const q = up(place, x, z); this.addPickup(type as PickType, q.x, q.z, y); } };
    for (const f of [1, 2, 3]) put(f, FLAT_PICKUPS[f]);
    put(DEPOT, [...DEPOT_PICKUPS, ['fuse', ...DEPOT_AT.fuse, DEPOT_Y.fuse + 0.15], ['axe', ...DEPOT_AT.axe, 1.3], ['bottle', ...DEPOT_AT.bottles, DEPOT_Y.bottles + 0.2], ['bandage', ...DEPOT_AT.bandages, DEPOT_Y.bandages + 0.12]]);
    for (const [type, storey, x, z, y] of CHORE_PICKUPS) put(storey, [[type, x, z, y]]);
    put(CITY, [...CITY_PICKUPS.map(([type, x, z, y]) => [type, x, z, y] as const), ['card', ...CITY_AT.card, 1.05], ['handle', ...CITY_AT.valve, 1]]);
    put(HARBOUR, [...HARBOUR_PICKUPS, ['flare', ...HARBOUR_AT.flare, HARBOUR_FLARE_Y + 0.12]]);
  }

  // ---- callbacks shared with zombies / player ------------------------------
  doorCost = (id: number): number => { const d = this.level.doors[id]; return d.locked ? Infinity : d.barricaded ? 25 : d.open ? 0 : this.holds(d) ? Infinity : 2; };
  doorSolid = (id: number): boolean => { const d = this.level.doors[id]; return !d.open || d.barricaded; };
  collide = (x: number, z: number, r: number, out: Pt) => collideCircle(x, z, r, this.level.colliders, this.level.doors, out);
  /** The player is stopped by people as well as by walls, but never pinned between them. */
  private collidePlayer = (x: number, z: number, r: number, out: Pt) => {
    const p = this.player;
    this.collide(x, z, r, out);
    if (!this.people.length) return;
    const cx = out.x, cz = out.z;
    for (const k of this.people) k.bar(p.x, p.z, out);
    if (out.x !== cx || out.z !== cz) this.collide(out.x, out.z, r, out);
  };
  sightBlocked(x0: number, z0: number, x1: number, z1: number): boolean { return sightBlocked(x0, z0, x1, z1, this.level.colliders, this.level.doors); }

  /** Place every drawn body for this frame. */
  syncBodies() {
    const c = this.cinema;
    if (c.on) { this.batch.sync(c.stage.zombies, c.at, c.stage.people); this.crowd.sync(c.stage.people, c.at); return; }
    this.batch.sync(this.zombies, this.player, this.people, this.ride.thing); this.crowd.sync(this.people, this.player, this.litter);
  }
  /** What a cutscene still needs of the world: fire, rain, dust and lamps. */
  sceneTick(dt: number, clock: number, at: Pt) { this.vfx.update(dt, at.x, at.z, false); this.updateLights(dt, clock); this.audio.update(dt, 100, false); }
  /** Show the storey the camera is on. */
  lookFrom() { this.syncStorey(); this.showPickups(); }
  /** Things to pick up are part of the game and not of a film. */
  private showPickups() { const film = this.cinema.on && !this.cinema.shot!.step; for (const k of this.pickups) k.mesh.visible = !film && !k.taken && floorAt(k.x, k.z) === this.storey; }
  get night() { return this.dawn; }
  private ambient = new THREE.HemisphereLight(0x33405a, 0x14100c, DARK);
  /** The sky over a burning city is never quite dark. */
  private get dim() { return this.open ? 1.15 + (DARK - 1.15) * this.indoors : DARK; }
  /** The street and the city: one place under one sky. `indoors` is how far the player is into the condo, 0 to 1. */
  private get open() { return this.storey === 0 || this.storey === CITY; }
  private indoors = 1;
  /** How far the player is out in the depot's yard, 0 to 1. */
  private air = 0;
  /** The big title at the start of an act, over the game. */
  banner: { act: string; name: string; when: string; t: number } | null = null;
  /** Film light: scenes have no torch, so they are lit a little brighter than the game. 1 is the game's own. */
  sceneLight(k: number, game = k === 1 ? 1 : 0) { this.ambient.intensity = 0.85 * k + (this.dim - 0.85 * k) * game; if (outdoors(this.storey)) this.moon.intensity = (0.75 + 0.55 * this.dawn) * (1 + (k - 1) * 0.7 * (1 - game)); }

  /** Show and light the storey the player is on. */
  private syncStorey() {
    const eye = this.cinema.on ? this.cinema.at : this.player, f = floorAt(eye.x, eye.z);
    if (f === this.storey) return;
    this.indoors = f === CITY || (f === 0 && (this.storey === CITY || !inCondo(eye.x, eye.z))) ? 0 : 1;
    this.storey = f;
    this.level.show(f); this.overhead(f); if (f === CITY) this.player.camera.layers.disable(1); else this.player.camera.layers.enable(1);
    this.moon.intensity = outdoors(f) ? 0.75 + 0.55 * this.dawn : 0;       // no moonlight through the floors above
    this.scene.userData.far = this.open ? 330 : 0; this.setDawn(this.dawn); this.ambient.intensity = this.dim;
    if (f !== CITY) this.city.leave();
    this.scene.userData.storey = f;
    this.showPickups();
  }

  /** The moon stands over the part that is being walked. */
  private overhead(f: number) {
    const [x, r] = f === CITY ? [382, 118] : [20, 92], m = this.moon, c = m.shadow.camera;
    m.position.set(x - 55, 90, -20); m.target.position.set(x, 0, 20); c.left = c.bottom = -r; c.right = c.top = r; c.updateProjectionMatrix();
    this.scene.userData.moonOver = f === CITY ? 2 : f === 0 ? 1 : 0;
  }
  /** Air, sky and light over the street and the city, and how they change on the way indoors. */
  private weather(dt: number) {
    const eye = this.cinema.on ? this.cinema.at : this.player, at = STEPS[this.step]?.id;
    this.vfx.rainOn = outdoors(this.storey) && this.storey !== CITY && (this.waveMode || this.storey === HARBOUR || this.step > MARROW) && at !== 'boss';
    if (this.storey === DEPOT) {
      this.level.showWings(eye.x, eye.z, dt, this.cinema.on || at === 'hold' || at === 'leave');
      // The yard has no roof. The moon would shine into the hall as well, so out there the air itself is lighter.
      const out = inYard(eye.x, eye.z); this.vfx.rainOn = this.level.wings!.yard.visible;
      this.air += ((out ? 1 : 0) - this.air) * Math.min(1, dt * 3); if (!this.cinema.on) this.ambient.intensity = this.dim * (1 + this.air);
    }
    this.scene.userData.glow = this.open ? 0.95 - 0.5 * this.indoors : 0.45;
    if (!this.open) return;
    const want = this.storey === 0 && inCondo(eye.x, eye.z) ? 1 : this.city.sheltered(eye.x, eye.z) ? 0.7 : 0; this.indoors += (want - this.indoors) * Math.min(1, dt * 2.2);
    if (Math.abs(want - this.indoors) < 0.01) this.indoors = want;
    this.setDawn(this.dawn); if (!this.cinema.on) this.ambient.intensity = this.dim;
  }

  setPhase(p: Phase) { this.phase = p; this.onPhase?.(p); }
  start() { this.audio.init(); this.audio.quieten(1, 1); if (this.phase === 'title') this.setPhase('playing'); }
  pause() { if (this.phase === 'playing') { this.bag = false; this.setPhase('paused'); } }
  toggleBag() { if (this.bag) this.bag = false; else if (this.phase === 'playing' && !this.cinema.on && !this.talk && !this.note && !this.acts.card) { this.bag = true; this.wantFire = false; this.player.keys = {}; } }
  bagItems() { return bagItems(this); }
  resume() { if (this.phase === 'paused') this.setPhase('playing'); }
  say(text: string, t = 3) {
    // Nobody is heard, so everything has to be read: never less time than an ordinary reader needs.
    const words = [...text.matchAll(/: "([^"]*)"/g)].reduce((n, m) => n + m[1].length, 0) || text.length;
    this.message = text; this.messageT = Math.max(t, 0.7 + words / 15);
    // Whoever is saying it is seen to say it, one after the other. Nobody is heard: people speak in subtitles only.
    let after = 0;
    for (const [, name, line] of text.matchAll(/([A-Z][A-Za-z. ]*): "([^"]*)"/g)) {
      (this.cinema?.on ? this.cinema.stage.people : this.people)?.find((k) => nameOf(k.id) === name)?.call(line, after);
      after += 0.6 + line.length * 0.045;
    }
  }
  /** A short line at the side: the name of a thing, never what it is for. */
  got(text: string) { this.feed.push({ id: ++this.feedId, text, t: 3.2 }); if (this.feed.length > 5) this.feed.shift(); }

  private addPickup(type: PickType, x: number, z: number, y = type === 'board' ? 0.45 : 0.5) {
    const g = new THREE.Group();
    const add = (w: number, h: number, d: number, color: number, px = 0, py = 0, pz = 0, em = 0.25) => {
      const m = new THREE.Mesh(boxGeo(w, h, d), mat(color, 'none', color, em));
      m.position.set(px, py, pz);
      g.add(m);
      return m;
    };
    if (type === 'fuel') { add(0.3, 0.38, 0.17, 0xc0261c, 0, 0, 0, 0.45); add(0.08, 0.1, 0.08, 0xd9cfb4, 0.08, 0.23, 0); add(0.16, 0.04, 0.05, 0x30343a, -0.04, 0.24, 0); }
    else if (type === 'health') { add(0.32, 0.22, 0.24, 0xe6dfcf, 0, 0, 0, 0.4); add(0.2, 0.06, 0.25, 0xc0261c, 0, 0.02, 0, 1.6); add(0.06, 0.18, 0.25, 0xc0261c, 0, 0.02, 0, 1.6); }
    else if (type === 'ammo') { add(0.26, 0.14, 0.16, 0x5a6a3a, 0, 0, 0, 0.6); add(0.27, 0.04, 0.17, 0xd9b84a, 0, 0.03, 0, 1.4); }
    else if (type === 'rounds') { for (const px of [-0.07, 0.07]) { add(0.1, 0.24, 0.05, 0x3b4046, px, 0, 0, 0.7).rotation.z = px * 1.2; add(0.11, 0.035, 0.055, 0xd9b84a, px, 0.12, 0, 1.3); } }
    else if (type === 'grenade') { const b = grenadeMesh(); b.scale.setScalar(2.3); b.position.y = -0.16; g.add(b); }
    else if (type === 'card') { add(0.3, 0.19, 0.02, 0xd9cfb4, 0, 0, 0, 0.6); add(0.3, 0.05, 0.024, 0x2f6a4a, 0, 0.05, 0, 0.9); add(0.07, 0.08, 0.024, 0x30343a, -0.09, -0.03, 0); }
    else if (type === 'handle') { add(0.07, 0.5, 0.07, 0xb03a1e, 0, 0, 0, 0.6); add(0.34, 0.08, 0.08, 0xb03a1e, 0, 0.27, 0, 0.6); add(0.13, 0.13, 0.13, 0x7f8a8c, 0, -0.26, 0, 0.5); }
    else if (type === 'fuse') { add(0.1, 0.3, 0.1, 0xe2dac2, 0, 0, 0, 0.45); for (const s of [-0.17, 0.17]) add(0.12, 0.06, 0.12, 0xc79a3c, 0, s, 0, 0.8); }
    else if (type === 'flare') { add(0.3, 0.08, 0.07, 0xd9561e, 0.04, 0.05, 0, 0.7); add(0.08, 0.17, 0.06, 0x30343a, -0.08, -0.06, 0).rotation.z = -0.25; add(0.06, 0.1, 0.09, 0xd9cfb4, 0.18, 0.05, 0, 0.5); }
    else if (type === 'battery') { add(0.34, 0.24, 0.2, 0x2f4a5a, 0, 0, 0, 0.45); add(0.35, 0.05, 0.21, 0xd9b84a, 0, 0.05, 0, 0.6); for (const s of [-0.1, 0.1]) add(0.05, 0.07, 0.05, 0x9aa4a6, s, 0.15, 0, 0.5); }
    else if (type === 'key' || type === 'flatkey' || type === 'filmkey' || type === 'sewkey' || type === 'gatekey' || type === 'dockkey') { add(0.05, 0.2, 0.03, 0xd9b84a, 0, -0.04, 0, 0.35); add(0.14, 0.12, 0.03, 0xd9b84a, 0, 0.11, 0, 0.35); add(0.06, 0.03, 0.03, 0xd9b84a, 0.05, -0.12, 0, 0.35); add(0.06, 0.03, 0.03, 0xd9b84a, 0.05, -0.06, 0, 0.35); add(0.12, 0.14, 0.04, ({ key: 0xc0261c, flatkey: 0x3f8f8a, filmkey: 0xd9cfb4, sewkey: 0x8a4a78, gatekey: 0xb8902e, dockkey: 0x3f6a86 })[type], 0, 0.23, 0, 0.3); }
    else if (type === 'cable') { for (const s of [0, 0.07, 0.14]) { const m = add(0.3, 0.05, 0.3, 0x24282a, 0, s - 0.07, 0, 0.3); m.rotation.y = s * 5; } add(0.12, 0.24, 0.12, 0xb87a2c, 0, 0, 0, 0.6); }
    else if (type === 'pills') { add(0.13, 0.2, 0.13, 0xc9701e, 0, 0, 0, 0.5); add(0.15, 0.06, 0.15, 0xe6dfcf, 0, 0.13, 0, 0.5); add(0.135, 0.09, 0.135, 0xe6dfcf, 0, -0.01, 0, 0.4); }
    else if (type === 'jerry') { add(0.34, 0.4, 0.16, 0x4a5c3a, 0, 0, 0, 0.45); add(0.2, 0.04, 0.05, 0x30343a, -0.03, 0.25, 0); add(0.08, 0.08, 0.08, 0xd9cfb4, 0.12, 0.23, 0); }
    else if (type === 'cartridge') { add(0.36, 0.16, 0.22, 0xd9561e, 0, -0.06, 0, 0.6); for (const px of [-0.09, 0, 0.09]) add(0.06, 0.14, 0.06, 0xd9cfb4, px, 0.08, 0, 0.6); }
    else if (type === 'bell') { const b = handBell(); b.scale.setScalar(1.7); b.position.y = -0.2; b.rotation.z = 0.2; g.add(b); }
    else if (type === 'cutters') { for (const s of [-1, 1]) { add(0.05, 0.5, 0.05, 0xc0261c, s * 0.08, -0.1, 0, 0.6).rotation.z = s * 0.2; add(0.07, 0.2, 0.04, 0x9aa4a6, s * 0.04, 0.27, 0, 0.5).rotation.z = -s * 0.2; } add(0.16, 0.1, 0.06, 0x7f8a8c, 0, 0.16, 0, 0.4); }
    else if (type === 'shotgun') {
      const s = new THREE.Group(), lay = (w: number, h: number, d: number, c: number, px: number, py: number, em: number, turn = 0) => { const o = add(w, h, d, c, px, py, 0, em); o.rotation.z = turn; s.add(o); };
      lay(0.24, 0.09, 0.06, 0x4a5058, 0, 0, 0.5); lay(0.54, 0.04, 0.04, 0x4a5058, 0.36, 0.022, 0.5); lay(0.44, 0.035, 0.035, 0x7f8a8c, 0.32, -0.024, 0.4);
      lay(0.17, 0.07, 0.075, 0x8f5a30, 0.33, -0.022, 0.5); lay(0.13, 0.07, 0.05, 0x8f5a30, -0.17, -0.03, 0.5, 0.3); lay(0.2, 0.12, 0.055, 0x8f5a30, -0.31, -0.075, 0.5, 0.12);
      s.position.x = -0.1; s.rotation.z = 0.35; g.add(s);
    }
    else if (type === 'shells') {
      add(0.24, 0.13, 0.15, 0xb02a1c, 0, -0.03, 0, 0.55); add(0.245, 0.035, 0.155, 0xe6dfcf, 0, -0.03, 0, 0.5);
      for (const px of [-0.075, 0, 0.075]) for (const pz of [-0.035, 0.035]) { add(0.045, 0.05, 0.045, 0xc0261c, px, 0.055, pz, 0.6); add(0.048, 0.022, 0.048, 0xd9b84a, px, 0.088, pz, 1.2); }
    }
    else if (type === 'bottle') { const b = flask(); b.scale.setScalar(1.8); b.position.y = -0.24; b.rotation.z = 0.16; g.add(b); }
    else if (type === 'bandage') { for (const turn of [0, Math.PI / 4]) add(0.15, 0.15, 0.13, 0xb5aa90, 0, 0, 0, 0.2).rotation.z = turn; add(0.15, 0.018, 0.26, 0xa89d84, 0.04, -0.1, 0.05, 0.2); for (const [w, h] of [[0.1, 0.035], [0.035, 0.1]]) add(w, h, 0.14, 0xc0261c, 0, 0, 0, 1); }
    else if (type === 'axe') { const a = fireAxe(); a.scale.setScalar(1.1); a.position.set(0.2, -0.22, 0); a.rotation.set(0, Math.PI / 2, 0.75); g.add(a); }
    else { const b = add(0.95, 0.05, 0.18, 0xa87a44, 0, 0, 0, 0.3); b.rotation.z = 0.5; const c = add(0.95, 0.05, 0.18, 0x8f6636, 0.05, -0.02, 0.05, 0.3); c.rotation.z = 0.35; }
    g.traverse((o) => { o.receiveShadow = true; });
    g.position.set(x, y, z);
    g.visible = floorAt(x, z) === this.storey;
    this.scene.add(g);
    this.pickups.push({ type, x, z, mesh: g, taken: false, phase: x + z, y });
  }

  /** With `was` it wears that person's clothes: a name for a fresh body, or the person who has just turned. */
  spawnZombie(type: ZType, x: number, z: number, was?: PersonId | Person): Zombie {
    const zb = !was ? new Zombie(type, x, z, this.rnd) : typeof was === 'string' ? Zombie.wearing(was, x, z, this.rnd) : Zombie.wearing(was.id, x, z, this.rnd, was);
    zb.group.traverse((o) => { o.receiveShadow = true; });
    this.zombies.push(zb);
    zb.hp = zb.maxHp = Math.round(zb.maxHp * this.progress.health);
    if (type === 'walker' && !was) zb.post = QUEUE.find((q) => Math.hypot(q.x - x, q.z - z) < 0.5) ?? null;
    return zb;
  }

  bossHalfHealth(boss: Zombie) {
    for (let i = 0; i < 2; i++) {
      const p = this.level.nav.randomNear(boss.x, boss.z, 4, this.rnd) ?? { x: boss.x + (i ? 1.2 : -1.2), z: boss.z };
      const w = this.spawnZombie('walker', p.x, p.z);
      w.state = 'chase';
    }
    this.say('It\'s calling the others...');
    this.audio.speak(boss, 'roar');
  }

  hulkHalfHealth(hulk: Zombie) {
    this.audio.speak(hulk, 'roar'); this.audio.chain(hulk.x, hulk.z);
    if (this.onHulkCall) { this.onHulkCall(hulk); return; }
    for (let i = 0; i < 3; i++) {
      const p = this.level.nav.randomNear(hulk.x, hulk.z, 6, this.rnd);
      if (p) this.spawnZombie('walker', p.x, p.z).state = 'chase';
    }
    this.say('It\'s calling the others...');
  }

  onHulkUnder: ((z: Zombie, down: boolean) => void) | null = null;
  /** He goes under, or comes up again. The torch dies with him. */
  hulkUnder(hulk: Zombie, down: boolean) {
    this.dread.blackout(down ? HULK.dive.down + HULK.dive.under : 0.25); this.audio.quieten(down ? 0.05 : 1, down ? 0.3 : 0.15); this.audio.setBoss(!down);
    this.onHulkUnder?.(hulk, down);
  }

  /** Somebody bitten begins to turn. About five seconds later a zombie stands there in their clothes, and it wants the player. */
  turnPerson(p: Person): boolean {
    if (p.turning || !this.people.includes(p)) return false;
    if (this.talk?.person === p) { this.dropHands(); this.widen(0, 1); this.talk = null; this.onTalk?.(false); }
    p.turn();
    return true;
  }
  private replaceTurned() {
    for (let i = this.people.length - 1; i >= 0; i--) {
      const p = this.people[i]; if (!p.turned) continue;
      this.people.splice(i, 1);
      const z = this.spawnZombie('walker', p.x, p.z, p);
      z.state = 'chase'; z.loose = true; z.lastX = this.player.x; z.lastZ = this.player.z;
      if (p.things.length) { this.litter.push(p); if (this.litter.length > 8) this.litter.shift(); }
      this.audio.speak(z, 'alert');
      this.onTurned?.(z, p.id);
    }
  }

  /** Why the story keeps this door shut for now. */
  holds(d: Door) { return held(this, d); }
  /** Doors that were left open and are not to be used yet fall shut once the player is not next to them. */
  private closeHeld() { const p = this.player; for (const d of this.level.doors) if (d.open && Math.hypot(d.x - p.x, d.z - p.z) > 2.5 && this.holds(d)) d.open = false; }
  setDoor(d: Door, open: boolean): boolean {
    if (d.locked || d.barricaded || d.open === open || (open && this.holds(d))) return false;
    d.open = open;
    this.audio.door(d.x, d.z);
    return true;
  }
  barricade(d: Door): boolean {
    if (d.locked || d.isExit || d.barricaded) return false;
    d.open = false; d.barricaded = true; d.breakTimer = 0;
    this.level.setDoorVisual(d);
    this.audio.bang(d.x, d.z);
    return true;
  }

  emitNoise(x: number, z: number, radius: number, loud = false) {
    const lim = loud ? radius : Math.min(radius, HEAR_RANGE);
    for (const zb of this.zombies) {
      if (zb.state === 'dead' || (zb.alerted && zb.type !== 'listener')) continue;
      zb.noise(x, z, lim, loud);
    }
  }

  damagePlayer(n: number, x = this.player.x, z = this.player.z - 1, burn = false) {
    const p = this.player;
    if (p.god || p.dead || this.phase !== 'playing' || p.evading) return;
    this.moves.interrupt();
    p.damageAngle = Math.atan2(x - p.x, p.z - z) + p.yaw;
    n *= this.progress.damage;
    p.health = Math.max(0, p.health - n);
    p.damageFlash = 1;
    p.shake = Math.min(1.2, p.shake + (burn ? 0.15 : 0.35) + n / 40);
    this.audio.hurt();
    if (!burn) this.audio.clawed(x, z);
    if (p.health <= 0) {
      p.dead = true; p.auto = null; this.moves.stop();
      p.syncCamera(0);
      this.audio.setBoss(false);
      this.setPhase('dead');
    }
  }

  /** `how` says what did it, when it was not the weapon in hand. */
  hurtZombie(zb: Zombie, dmg: number, head = false, how: WeaponId | 'kick' | 'burn' | 'quiet' | 'grenade' = this.player.weapon) {
    if (dmg < 1e6 && how !== 'burn' && how !== 'grenade' && how !== 'quiet' && zb.kind?.guards?.(zb, this.player.x, this.player.z)) { this.turnedAside(zb, how === 'shotgun' ? 3 : 1); return; }
    if (zb.playsDead(dmg, head, how, this)) {
      // It drops like any other, and counts like any other. It only is not over.
      this.kills++; this.progress.credits++; this.killT = 0.35; this.hitT = 0.18; this.hitHead = false;
      this.audio.wound(zb, how, false, true); this.vfx.death(zb.x, zb.z, zb.scale); zb.goDown(); this.maybeDrop(zb);
      return;
    }
    if (head) zb.snapHead();
    const listening = zb.state === 'heed'; if (listening && how !== 'burn') dmg *= BELL.open;
    const died = zb.hit(dmg, this, how === 'burn');
    if (how !== 'burn') { this.hitT = 0.18; this.hitHead = head; }
    if (how !== 'burn' || died) this.audio.wound(zb, how, head, died);
    if (!died) return;
    this.killT = 0.35;
    if (how !== 'quiet') this.vfx.death(zb.x, zb.z, zb.scale * (zb.low ? 0.6 : 1));
    if (!zb.counted) { this.kills++; this.progress.credits++; this.maybeDrop(zb); }
    if (zb.type === 'hulk') this.hulkFalls(zb); else if (zb.type === 'armor') this.armorFalls(zb); else if (zb === this.boss) this.superFalls(zb, listening);
  }
  private hulkFalls(zb: Zombie) {
    this.audio.setBoss(false); this.audio.quieten(1, 1);
    this.player.shake = 1.3; this.vfx.dust(zb.x, 0.2, zb.z, 34); this.audio.chain(zb.x, zb.z);
    this.onHulkDown?.(zb);
  }
  /** Steel met steel: no harm done, but he feels it. */
  private turnedAside(zb: Zombie, blows: number) { this.audio.clang(zb.x, zb.z); zb.kind!.struck!(zb, this, blows); }
  /** What flies off him where he is hit from (x, z): sparks from the plates, blood from the back. */
  bleed(zb: Zombie, x: number, y: number, z: number, dx: number, dz: number, amount: number) {
    if (zb.kind?.guards?.(zb, this.player.x, this.player.z)) this.vfx.impact(x - dx * 0.4, y, z - dz * 0.4, -dx, 0.2, -dz); else this.vfx.blood(x, y, z, dx, dz, amount);
  }
  private armorFalls(zb: Zombie) {
    this.audio.setBoss(false); this.audio.quieten(1, 1);
    this.player.shake = Math.max(this.player.shake, 0.9); this.vfx.dust(zb.x, 0.2, zb.z, 30);
    this.audio.play('bash', zb.x, zb.z, { gain: 0.8, max: 40, at: 0.55, rate: 0.8, clear: true });
    this.onArmorDown?.(zb);
  }
  private superFalls(zb: Zombie, listening: boolean) {
    this.bossDead = true;
    this.audio.setBoss(false);
    this.say(listening ? 'He was still looking up the stairs. His keys hit the floor.' : 'His keys hit the floor. Then nothing.', 5);
    this.player.shake = 1.3;
    this.vfx.dust(zb.x, 0.2, zb.z, 30);
    this.vfx.blood(zb.x, 1.9, zb.z, 0, 0, 2.6);
  }

  // ---- combat ---------------------------------------------------------------
  reload(): boolean {
    const p = this.player;
    if (this.cover.on) return this.cover.reload();
    if (p.act && p.act !== 'kick') return false;
    if (p.weapon === 'shotgun') {
      if (p.reloadT > 0 || p.tube >= SHOTGUN.tube || p.shells <= 0) return false;
      p.reloadT = p.fireCd + p.shellTime;   // the pump is worked first
      return true;
    }
    if (p.weapon === 'm16') {
      if (p.reloadT > 0 || p.rifleMag >= weapons.m16.magazine || p.rifleReserve <= 0) return false;
      p.burst = 0; p.reloadT = p.rifleTime; this.audio.magazine(p.rifleTime, true);
      return true;
    }
    if (p.weapon !== 'pistol' || p.reloadT > 0 || p.mag >= p.magSize || p.reserve <= 0) return false;
    p.reloadT = p.reloadTime;
    this.audio.magazine(p.reloadTime, false);
    return true;
  }
  switchWeapon(w: WeaponId) {
    const p = this.player;
    if (this.cover.on || p.weapon === w || p.swingT > 0 || (w === 'shotgun' && !p.hasShotgun) || (w === 'axe' && !p.hasAxe) || (w === 'm16' && !p.soldier)) return;
    if (p.soldier ? w === 'pipe' : w === 'knife') return;
    p.weapon = w; p.reloadT = 0; p.burst = 0; this.audio.own(w === 'knife' ? 'draw' : 'sling', 0.4);
  }
  /** The next weapon that is owned, for the single swap button of touch and gamepad. */
  cycleWeapon() {
    const p = this.player;
    if (this.cover.on) { this.cover.aim(true); return; }   // the same button is the scope up there
    const own = (['pipe', 'knife', 'm16', 'pistol', 'shotgun', 'axe'] as const).filter((w) => w === 'shotgun' ? p.hasShotgun : w === 'axe' ? p.hasAxe : w === 'pipe' ? !p.soldier : w === 'pistol' || p.soldier);
    this.switchWeapon(own[(own.indexOf(p.weapon as 'pistol') + 1) % own.length]);
  }
  /** The fire axe goes straight into the hands. */
  takeAxe() {
    const p = this.player;
    if (p.hasAxe) return;
    p.hasAxe = true; p.weapon = 'axe'; p.reloadT = p.swingT = 0; p.swingHit = true;
  }
  /** Hand over the shotgun, loaded, with five spare. A second one is only worth its shells. */
  private takeShotgun() {
    const p = this.player;
    p.shells += 5;
    if (p.hasShotgun) { p.shells += SHOTGUN.tube; return; }
    p.hasShotgun = true; p.tube = SHOTGUN.tube;
    p.weapon = 'shotgun'; p.reloadT = p.swingT = 0; p.swingHit = true;
  }

  attack(): boolean {
    const p = this.player;
    if (this.cover.on) return this.phase === 'playing' && this.cover.fire();
    if (p.dead || this.phase !== 'playing' || this.moves.busy) return false;
    this.moves.interrupt();
    if (p.weapon === 'axe') {
      if (p.swingT > 0 || p.stamina < AXE.cost) return false;
      p.swingT = CHOP.time; p.swingHit = false;
      p.useStamina(AXE.cost);
      this.audio.axeSwing();
      return true;
    }
    if (p.weapon === 'pipe') {
      if (p.swingT > 0 || p.stamina < SWING_COST) return false;
      p.swingT = SWING_T; p.swingHit = false;
      p.useStamina(SWING_COST);
      this.audio.swing();
      return true;
    }
    if (p.weapon === 'knife') {
      if (p.swingT > 0 || p.stamina < weapons.knife.cost) return false;
      p.swingT = weapons.knife.duration; p.swingHit = false;
      p.useStamina(weapons.knife.cost);
      this.audio.swing();
      return true;
    }
    if (p.weapon === 'm16') {
      if (p.reloadT > 0 || p.fireCd > 0 || p.burst > 0) return false;
      if (p.rifleMag <= 0) { this.audio.click(); this.reload(); return false; }
      p.fireCd = weapons.m16.cooldown; p.burst = Math.min(weapons.m16.burst, p.rifleMag); p.burstT = 0;
      this.rifleRound();
      return true;
    }
    if (p.weapon === 'shotgun') return this.fireShotgun();
    if (p.reloadT > 0 || p.fireCd > 0) return false;
    if (p.mag <= 0) { this.audio.click(); this.reload(); return false; }
    p.mag--; p.fireCd = weapons.pistol.cooldown; p.recoil = 1; p.muzzleT = 0.06; this.shots++;
    this.audio.gunshot();
    p.shake = Math.min(1.2, p.shake + 0.22);
    this.emitNoise(p.x, p.z, GUNSHOT_RADIUS, true);
    for (const k of this.people) k.startle(p.x, p.z);
    this.hitscan();
    if (p.mag === 0) this.reload();
    return true;
  }

  /** One round of a burst. The rest follow from `update`. */
  private rifleRound() {
    const p = this.player;
    p.burst--; p.burstT = weapons.m16.interval; p.rifleMag--; p.recoil = Math.min(1.6, p.recoil + 0.7); p.muzzleT = 0.05; this.shots++;
    this.audio.rifle();
    p.shake = Math.min(1.2, p.shake + 0.14);
    this.emitNoise(p.x, p.z, GUNSHOT_RADIUS + 3, true);
    for (const k of this.people) k.startle(p.x, p.z);
    this.hitscan(weapons.m16);
    if (p.rifleMag === 0) { p.burst = 0; this.reload(); }
  }

  private hitscan(gun: { damage: number; head: number; still: number; moving: number } = weapons.pistol) {
    const p = this.player, d = p.forward(this.v);
    const spread = p.moving ? gun.moving : gun.still;
    const lateral = (this.rnd() * 2 - 1) * spread;
    d.x += lateral * Math.cos(p.yaw);
    d.z -= lateral * Math.sin(p.yaw);
    d.y += (this.rnd() * 2 - 1) * spread;
    d.normalize();
    const hit = this.trace(d, this.level.colliders, this.level.doors, this.zombies, 60), best = hit.z;
    if (hit.ride) { this.hits++; this.ride.hit(hit.x, hit.y, hit.z3, d.x, d.z); return; }
    if (!best) return;
    if (hit.plate) { this.hits++; this.vfx.impact(hit.x, hit.y, hit.z3, -d.x, -d.y, -d.z); this.turnedAside(best, 1); return; }
    this.vfx.blood(hit.x, hit.y, hit.z3, d.x, d.z, hit.head ? 1.5 : 0.9);
    this.hits++; if (hit.head) this.headshots++;
    // Three rounds at a time would make short work of anything huge, so each counts for less there.
    this.hurtZombie(best, gun.damage * p.damageScale * (hit.head ? gun.head : 1) * (hit.core ? HULK.weak : 1) * (gun === weapons.m16 && best.giant ? 0.6 : 1), hit.head);
  }

  private fireShotgun(): boolean {
    const p = this.player;
    if (p.fireCd > 0) return false;
    if (p.tube <= 0) { if (p.reloadT <= 0) { this.audio.dryFire(); this.reload(); } return false; }
    p.reloadT = 0;   // firing breaks off loading
    p.tube--; p.fireCd = SHOTGUN.pump; p.recoil = 2; p.muzzleT = 0.08; this.shots++;
    this.audio.blast();
    p.shake = Math.min(1.2, p.shake + 0.45);
    this.emitNoise(p.x, p.z, SHOTGUN.noise, true);
    this.pellets();
    if (p.tube === 0) this.reload();
    return true;
  }

  /** Could anything within `r` of this spot be touched by the cone of pellets? */
  private inCone(x: number, y: number, z: number, r: number, f: THREE.Vector3, far: number): boolean {
    const p = this.player, dx = x - p.x, dy = y - p.eyeY, dz = z - p.z;
    const along = dx * f.x + dy * f.y + dz * f.z;
    if (along < -r || along > far + r) return false;
    return Math.sqrt(Math.max(0, dx * dx + dy * dy + dz * dz - along * along)) <= r + (along + r) * Math.tan(SHOTGUN.cone);
  }

  private pellets() {
    const p = this.player, f = p.forward(new THREE.Vector3()), d = this.v, far = 30;
    // What the cone cannot reach is sorted out once, not once a pellet.
    const near = (b: Box) => this.inCone((b.minX + b.maxX) / 2, (b.minY + b.maxY) / 2, (b.minZ + b.maxZ) / 2, Math.hypot(b.maxX - b.minX, b.maxY - b.minY, b.maxZ - b.minZ) / 2, f, far);
    const { walls, gates, targets: crowd } = this;
    walls.length = gates.length = crowd.length = 0;
    for (const b of this.level.colliders) if (near(b)) walls.push(b);
    for (const g of this.level.doors) if (near(g.box)) gates.push(g);
    for (const z of this.zombies) {
      if (z.state === 'dead') continue;
      const by = bring(p, z);
      if (!this.inCone(z.x + by.x, heightAt(z.x, z.z) + by.y + 0.95 * z.scale, z.z + by.z, 1.4 * z.scale, f, far)) continue;
      crowd.push(z); if (z.type === 'runner' || z.low || z.exposed || z.kind?.ray) z.settle();
    }
    const taken = new Map<Zombie, { dmg: number; n: number; heads: number; t: number }>();
    const rung = new Set<Zombie>();
    const cy = Math.cos(p.yaw), sy = Math.sin(p.yaw), sp = Math.sin(p.pitch), cp = Math.cos(p.pitch);
    for (let i = 0; i < SHOTGUN.pellets; i++) {
      // One pellet to each eighth of the circle, so a shot never bunches to one side.
      const a = (i + this.rnd()) / SHOTGUN.pellets * Math.PI * 2, r = Math.sqrt(this.rnd()) * Math.tan(SHOTGUN.cone);
      const u = Math.cos(a) * r, v = Math.sin(a) * r;
      d.set(f.x + cy * u + sy * sp * v, f.y + cp * v, f.z - sy * u + cy * sp * v).normalize();
      const hit = this.trace(d, walls, gates, crowd, far, true), z = hit.z;
      if (hit.ride) { this.hits++; this.ride.hit(hit.x, hit.y, hit.z3, d.x, d.z); continue; }
      const k = Math.min(1, (SHOTGUN.far - hit.t) / (SHOTGUN.far - SHOTGUN.near));
      if (!z || k <= 0) continue;
      if (hit.plate) { this.vfx.impact(hit.x, hit.y, hit.z3, -d.x, -d.y, -d.z); rung.add(z); continue; }
      this.vfx.blood(hit.x, hit.y, hit.z3, d.x, d.z, hit.head ? 0.5 : 0.35);
      let w = taken.get(z);
      if (!w) taken.set(z, w = { dmg: 0, n: 0, heads: 0, t: Infinity });
      w.dmg += SHOTGUN.damage * k * (hit.head ? SHOTGUN.head : 1) * (hit.core ? HULK.weak : 1); w.n++; w.t = Math.min(w.t, hit.t);
      if (hit.head) w.heads++;
    }
    for (const z of rung) if (!taken.has(z)) this.turnedAside(z, 3);
    if (!taken.size) return;
    this.hits++;
    let heads = false;
    for (const [z, w] of taken) {
      const head = w.heads * 2 > w.n;
      heads ||= head;
      let dmg = w.dmg * p.damageScale * (z.type === 'brute' ? SHOTGUN.brute : 1);
      if (z.giant) dmg = Math.min(z.exposed || z.type === 'armor' ? HULK.cap : z.type === 'hulk' ? HULK.thick : SHOTGUN.bossCap, dmg);
      this.hurtZombie(z, dmg, head);
      if (z.hp > 0 && !z.giant && w.t < SHOTGUN.pushRange) z.shove(-sy * SHOTGUN.push, -cy * SHOTGUN.push, this);
    }
    this.hitHead = heads;
    if (heads) this.headshots++;
  }

  /** Follow one bullet or pellet from the eye to the first thing it meets, and draw its path. The result is reused. */
  trace(d: THREE.Vector3, walls: Box[], doors: Door[], targets: Zombie[], far: number, settled = false): Shot {
    const p = this.player;
    let tWall = far;
    for (const b of walls) { const t = rayBox(p.x, p.eyeY, p.z, d.x, d.y, d.z, b); if (t < tWall) tWall = t; }
    for (const door of doors) {
      if (door.open && !door.barricaded && door.openAmt > 0.5) continue;
      const t = rayBox(p.x, p.eyeY, p.z, d.x, d.y, d.z, door.box); if (t < tWall) tWall = t;
    }
    let best: Zombie | null = null, bt = tWall, onHead = false, feet = 0, core = false, steel: Zombie | null = null;
    const zb = this.zbox;
    for (const z of targets) {
      if (z.state === 'dead' || z.hidden) continue;
      const r = 0.33 * z.scale;
      const by = bring(p, z), y = heightAt(z.x, z.z) + by.y, ox = p.x - by.x, oy = p.eyeY - y, oz = p.z - by.z;
      zb.minX = z.x - r; zb.maxX = z.x + r; zb.minZ = z.z - r; zb.maxZ = z.z + r; zb.minY = 0; zb.maxY = 1.85 * z.scale;
      // The Runner's head swings outside its body box, so it is tested where it is drawn.
      if (z.low) { const q = z.rayBody(ox, oy, oz, d.x, d.y, d.z, settled); if (q.t < bt) { bt = q.t; best = z; onHead = q.head; core = false; feet = y; } continue; }
      if (z.kind?.ray) { const q = z.kind.ray(z, ox, oy, oz, d.x, d.y, d.z, zb, settled); if (q.t < bt) { bt = q.t; best = z; onHead = false; core = q.core; steel = q.plate ? z : null; feet = y; } continue; }
      const tc = z.rayCore(ox, oy, oz, d.x, d.y, d.z, settled); if (tc < bt) { bt = tc; best = z; onHead = core = true; feet = y; continue; }
      const th = z.rayHead(ox, oy, oz, d.x, d.y, d.z, settled), skull = th < tWall;
      const t = skull ? th : rayBox(ox, oy, oz, d.x, d.y, d.z, zb);
      if (t < bt) { bt = t; best = z; onHead = skull; core = false; feet = y; }
    }
    const thing = this.ride.on ? this.ride.ray(d) : Infinity, met = !best && thing < tWall;
    if (met) bt = thing;
    // tracer starts at the barrel (offset right/down from the eye) and ends where the round stops
    const end = best || met ? bt : tWall;
    const rx = Math.cos(p.yaw), rz = -Math.sin(p.yaw);
    const hx = p.x + d.x * end, hy = p.eyeY + d.y * end, hz = p.z + d.z * end;
    if (end > 2.2) this.vfx.tracer(p.x + rx * 0.12 + d.x * 1.6, p.eyeY - 0.08 + d.y * 1.6, p.z + rz * 0.12 + d.z * 1.6, hx, hy, hz);
    if (this.ride.on && !met) this.ride.through(d, end);
    if (!best && !met && tWall < far) this.vfx.impact(hx - d.x * 0.05, hy - d.y * 0.05, hz - d.z * 0.05, -d.x, -d.y, -d.z);
    const s = this.shot;
    s.z = best; s.ride = met; s.t = end; s.x = hx; s.y = hy; s.z3 = hz;
    s.core = core; s.plate = !!best && steel === best; s.head = !!best && (onHead || (!best.low && !best.kind?.ray && p.eyeY + d.y * bt - feet > 1.5 * best.scale));
    return s;
  }

  private meleeHit() {
    const p = this.player, arm = p.weapon === 'knife' ? weapons.knife : weapons.pipe;
    if (this.ride.on) { if (this.ride.swing(arm.reach, 0.55)) { p.shake = Math.min(1.2, p.shake + 0.3); if (arm === weapons.pipe) this.audio.thud(); } return; }
    const fx = -Math.sin(p.yaw), fz = -Math.cos(p.yaw);
    let best: Zombie | null = null, bd = 1e9;
    for (const z of this.zombies) {
      if (z.state === 'dead' || z.hidden) continue;
      const by = bring(p, z), dx = z.x + by.x - p.x, dz = z.z + by.z - p.z, d = Math.hypot(dx, dz);
      if (d > arm.reach + z.radius || d >= bd) continue;
      if (d > 0.6 && (dx * fx + dz * fz) / d < 0.55) continue;
      if (this.sightBlocked(p.x, p.z, p.x + dx, p.z + dz)) continue;
      best = z; bd = d;
    }
    if (best) {
      const nx = (best.x - p.x) / (bd || 1), nz = (best.z - p.z) / (bd || 1);
      this.bleed(best, best.x - nx * 0.25, 1.35 * best.scale * best.lift, best.z - nz * 0.25, nx * 0.7 - Math.cos(p.yaw) * 0.6, nz * 0.7 + Math.sin(p.yaw) * 0.6, 1.1);
      p.shake = Math.min(1.2, p.shake + 0.3);
      this.hurtZombie(best, arm.damage * p.damageScale * (best.exposed ? HULK.melee : best.type === 'armor' ? HULK.weak : 1)); if (arm === weapons.pipe) this.audio.thud(); this.emitNoise(p.x, p.z, arm === weapons.pipe ? 8 : 4);
    }
  }

  // ---- interaction ------------------------------------------------------------
  private sneak = { kind: 'sneak' as const, z: null as unknown as Zombie };
  private findTarget(): Target {
    const t = this.facing(), z = this.moves.sneakTarget(!t ? null : t.kind === 'door' ? t.door : t.kind === 'note' ? t.note : t.kind === 'person' ? t.person : t.kind === 'radio' ? PLACES.radio : t.kind === 'use' ? t.use : this.level.generator);
    if (!z) return t;
    this.sneak.z = z;
    return this.sneak;
  }
  private facing(): Target {
    const p = this.player, g = this.level.generator;
    if (this.ride.on || this.cover.on) { const use = this.ride.on ? this.ride.near() : this.cover.near(); return use && { kind: 'use', use }; }
    if (Math.hypot(g.x - p.x, g.z - p.z) < 2.6) return this.generatorTarget;
    const use = this.waveMode ? null : this.squad.near() ?? (this.step < MARROW ? this.city.near() : this.chores.near() ?? this.acts.near()); if (use) return { kind: 'use', use };
    if (!this.waveMode && Math.hypot(PLACES.radio.x - p.x, PLACES.radio.z - p.z) < 2) return this.radioTarget;
    const fx = -Math.sin(p.yaw), fz = -Math.cos(p.yaw);
    let best: Door | null = null, bd = 2.3;
    for (const d of this.level.doors) {
      const dx = d.x - p.x, dz = d.z - p.z, dist = Math.hypot(dx, dz);
      if (dist >= bd || (d.name === 'stairs' && !d.locked)) continue;
      if (dist > 0.9 && (dx * fx + dz * fz) / dist < 0.3) continue;
      best = d; bd = dist;
    }
    let sheet: Note | null = null;
    if (!this.waveMode) for (const n of NOTES) {
      const dx = n.x - p.x, dz = n.z - p.z, dist = Math.hypot(dx, dz);
      if (dist >= Math.min(bd, 1.8) || (dist > 0.5 && (dx * fx + dz * fz) / dist < 0.6)) continue;
      const off = n.wall ? (n.wall === '+x' ? 0.25 : -0.25) : 0;
      if (this.sightBlocked(p.x, p.z, n.x + off, n.z)) continue;
      sheet = n; bd = dist;
    }
    let who: Person | null = null;
    // Nobody has time to talk while the lobby is under attack.
    if (!this.acts.busy) for (const k of this.people) { if (k.turning) continue; const d = k.inReach(this); if (d < Math.max(bd, 1.2) && d < Infinity) { who = k; bd = d; } }
    if (who) return this.personTarget = { kind: 'person', person: who };
    if (sheet) { this.noteTarget.note = sheet; return this.noteTarget; }
    if (!best) return null;
    this.doorTarget.door = best;
    return this.doorTarget;
  }

  interactPress() {
    if (this.cinema.on) return;
    if (this.bag) { this.bag = false; this.eHeld = this.eUsed = true; return; }
    if (this.talk) { this.talk.press(); this.endTalk(); this.eHeld = this.eUsed = true; return; }
    if (this.note) { this.note = null; this.eHeld = this.eUsed = true; return; }
    if (this.moves.grip) { this.moves.struggle(); this.eHeld = this.eUsed = true; return; }
    if (!this.eHeld) { this.eHeld = true; this.eT = 0; this.eUsed = false; }
  }
  interactRelease() {
    if (this.eHeld && !this.eUsed && this.eT < 0.3 && this.phase === 'playing') this.tap();
    this.eHeld = false;
  }
  /** Tap E: toggle a door or feed the generator. */
  tap() {
    const t = this.findTarget();
    if (!t || t.kind === 'sneak') { if (t) this.moves.takedown(t.z); return; }
    const eye = this.player.eyeY; if (t.kind === 'use') this.reachFor(t.use.x, eye - 0.35, t.use.z, 0.5); else if (t.kind === 'note') this.reachFor(t.note.x, t.note.y ?? eye - 0.3, t.note.z); else if (t.kind === 'door') { const b = t.door.box; this.reachFor(Math.max(b.minX, Math.min(b.maxX, this.player.x)), eye - 0.45, Math.max(b.minZ, Math.min(b.maxZ, this.player.z))); }
    else if (t.kind === 'gen') this.reachFor(this.level.generator.x, eye - 0.5, this.level.generator.z, 0.6); else if (t.kind === 'radio') this.reachFor(PLACES.radio.x, eye - 0.4, PLACES.radio.z, 0.6);
    if (t.kind === 'gen') { this.deposit(); return; }
    if (t.kind === 'use') { t.use.run(); return; }
    if (t.kind === 'radio') { this.useRadio(); return; }
    if (t.kind === 'note') { this.note = t.note; this.read.add(t.note.id); return; }
    if (t.kind === 'person') { this.startTalk(t.person); return; }
    const d = t.door, lock = LOCKS[d.name];
    const why = d.open || d.barricaded ? '' : this.holds(d);
    if (why) { this.audio.pound(d.x, d.z, 0.4); this.say(why, 4); }
    else if (d.locked && lock) {
      if (!this.items.has(lock.item)) { d.tried = true; this.audio.pound(d.x, d.z); this.say(lock.tried, 5); }
      else if (lock.hold) this.say('Hold E to cut the chain.');
      else this.unlock(d);
    } else if (this.flats.owns(d)) this.flats.tap(d);
    else if (d.name === 'stairs') this.say('The stairs are blocked with furniture. No way through.', 4);
    else if (d.locked) this.say(d.isExit ? 'Locked. It won\'t open without power.' : 'Locked.');
    else if (d.barricaded) this.say('Barricaded. Hold E to pull the boards off.');
    else this.setDoor(d, !d.open);
  }

  // ---- people ---------------------------------------------------------------------
  startTalk(person: Person) {
    this.poke = null; this.player.hands.extend(null);
    if (person.turning) return;
    this.prompt = ''; this.wantFire = false;
    this.talk = new Conversation(this, person);
    person.talking(0, this);
    this.moves.stop(); this.player.lowerHands();   // the weapon goes down
    this.onTalk?.(true);
  }
  /** What the player and somebody else are doing with their hands. What it brings comes when the hands meet, and at the latest when the talk is over. */
  private touching: { person: Person; list: (() => Touch)[]; now: Touch | null; near: number } | null = null;
  private withHands(...list: ((me: Party, them: Party) => Touch)[]) {
    const person = this.talk?.person; this.dropHands(); if (!person) return;
    const me = (left: boolean) => eyes(this.player, this.player.hands, left);
    this.touching = { person, list: list.map((f) => () => { const t = f(me(false), body(person)); return t instanceof Tend ? f(me(true), body(person)) : t; }), now: null, near: 1.12 };
  }
  /** Somebody puts something in the player's hand. */
  handed(what: Good, now: () => void, ...more: [Good, () => void][]) {
    if (!this.talk) { now(); for (const [, f] of more) f(); return; }
    this.withHands(...[[what, now] as [Good, () => void], ...more].map(([good, f]) => (me: Party, them: Party) => new Handover(them, me, GOODS[good](), this.scene, f)));
  }
  /** The player puts something in somebody's hand. */
  given(what: Good, now: () => void) { if (!this.talk) { now(); return; } this.withHands((me, them) => new Handover(me, them, GOODS[what](), this.scene, now)); }
  /** Somebody sees to the player's arm. */
  tended(now: () => void) { if (!this.talk) { now(); return; } this.withHands((me, them) => new Tend(them, me, GOODS.gauze(), this.scene, now)); }
  private dropHands() {
    const h = this.touching; if (!h) return; this.touching = null; h.now?.finish(); for (const f of h.list) f().finish(); this.player.hands.extend(null); h.person.freeHands();
  }
  /** The flashlight is turned aside, and what it throws back lights the hands from above. It is the lamp of the muzzle, which has nothing to do in a talk. */
  private beam = 0; private kept: { at: THREE.Vector3; color: THREE.Color; distance: number } | null = null;
  private widen(to: number, k: number) {
    const l = this.player.muzzle; this.beam += (to - this.beam) * k; if (this.beam < 0.01) this.beam = 0;
    if (this.beam) { this.kept ||= { at: l.position.clone(), color: l.color.clone(), distance: l.distance }; l.position.set(-0.22, 0.34, 0.12); l.color.setHex(0xffe6c8); l.distance = 4; l.intensity = 5 * this.beam; }
    else if (this.kept) { l.position.copy(this.kept.at); l.color.copy(this.kept.color); l.distance = this.kept.distance; l.intensity = 0; this.kept = null; }
  }
  /** Whoever stands right in front of the flashlight takes less of it, and it is held further back. */
  private closeUp(p: Game['player']) {
    let near = 2.6; const fx = -Math.sin(p.yaw), fz = -Math.cos(p.yaw);
    for (const list of [this.people, this.zombies]) for (const k of list) { const dx = k.x - p.x, dz = k.z - p.z, d = Math.hypot(dx, dz); if (d < near && (dx * fx + dz * fz) / (d || 1) > 0.8 && !('state' in k && k.state === 'dead')) near = d; }
    this.nearest += (near - this.nearest) * 0.15; const k = Math.max(0, Math.min(1, (this.nearest - 0.7) / 1.9)); p.flashlight.position.z = Math.max(p.flashlight.position.z, -0.75 + 0.7 * (1 - k)); return 0.22 + 0.78 * k * k;
  }
  private nearest = 2.6;
  /** Two of the survivors with each other: one walks up and sees to the other's arm, while the world goes on. */
  private pair: { a: Person; b: Person; t: number; was: Person['state']; run: number; touch: Touch | null } | null = null;
  tendTo(a: Person | undefined, b: Person | undefined) {
    if (this.pair || !a || !b || a.turning || b.turning || a.seat || b.seat || Math.hypot(a.x - b.x, a.z - b.z) > 14 || floorAt(a.x, a.z) !== floorAt(b.x, b.z)) return;
    this.pair = { a, b, t: 0, was: a.state, run: 0, touch: null }; b.withWhom = a;
  }
  private stepPair(dt: number) {
    const q = this.pair; if (!q) return; const { a, b } = q; q.t += dt;
    if (q.t > 13 || a.turning || b.turning || !this.people.includes(a) || !this.people.includes(b) || this.talk || q.touch?.done) { q.touch?.finish(); a.withWhom = b.withWhom = null; a.freeHands(); b.freeHands(); a.resume(q.was); this.pair = null; return; }
    if (q.touch) { q.touch.update(dt); return; }
    // Round whatever is in the way at a run, and the last steps straight up to them.
    const far = Math.hypot(a.x - b.x, a.z - b.z);
    if (!a.withWhom && (far > 1.9 || this.sightBlocked(a.x, a.z, b.x, b.z))) { if ((q.run -= dt) <= 0) { q.run = 0.6; a.hurry = 4; const k = 1.2 / far; if (!a.walkTo(b.x + (a.x - b.x) * k, b.z + (a.z - b.z) * k, this)) q.t += 0.6; } return; }
    a.withWhom = b; if (a.approach(dt * 1.7, b, 1)) q.touch = new Tend(body(a), body(b, false), GOODS.gauze(), this.scene, () => this.audio.cloth(true));
  }
  /** The player's own left hand, on its way to what is being used or picked up. */
  private poke: { at: THREE.Vector3; t: number; secs: number } | null = null;
  private reachFor(x: number, y: number, z: number, secs = 0.42) {
    const p = this.player, dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz); if (p.act || p.dead || this.talk || this.touching || this.cover.on || this.waveMode && d < 0.1) return;
    // No further than an arm, and never behind the shoulder: things walked over are taken low down in front.
    const fx = -Math.sin(p.yaw), fz = -Math.cos(p.yaw), k = Math.min(1, 0.72 / (d || 1)), front = d > 0.3 && (dx * fx + dz * fz) / d > 0.35, at = front ? { x: p.x + dx * k, z: p.z + dz * k } : { x: p.x + fx * 0.6, z: p.z + fz * 0.6 };
    const y1 = Math.max(p.eyeY - 0.5, Math.min(p.eyeY - 0.12, y)); if (this.poke && this.poke.t > this.poke.secs * 0.3) { this.poke.at.set(at.x, y1, at.z); this.poke.t = Math.min(this.poke.t, this.poke.secs * 0.5); return; }
    this.poke = { at: new THREE.Vector3(at.x, y1, at.z), t: 0, secs };
  }
  private stepReach(dt: number) {
    const q = this.poke; if (!q) return; q.t += dt; const u = q.t / q.secs, p = this.player;
    if (u >= 1 || p.act || p.dead) { this.poke = null; p.hands.extend(null); return; }
    p.hands.extend(q.at, Math.sin(Math.PI * Math.min(1, u)) ** 0.7, true);
  }
  get handsBusy() { return !!this.touching; }
  private stepHands(dt: number) {
    const h = this.touching; if (!h) return; const p = this.player, k = h.person;
    // Close enough to reach first, and the player looks at who is in front of them.
    if (!h.now && !k.approach(dt, p, h.near) && this.level.nav.los(k.x, k.z, p.x, p.z, this.doorSolid)) return;
    let off = Math.atan2(-(k.x - p.x), -(k.z - p.z)) - p.yaw; off -= Math.round(off / (Math.PI * 2)) * Math.PI * 2; const turn = Math.min(1, dt * 5); p.yaw += off * turn; p.pitch += (-0.07 - p.pitch) * turn; p.syncCamera(0); this.widen(1, turn);
    if (!h.now) { const f = h.list.shift(); if (!f) { this.touching = null; p.hands.extend(null); return; } h.now = f(); }
    h.now.update(dt); if (h.now.done) h.now = null;
  }
  /** Give reply `i`, by key, click or tap. */
  choose(i: number): boolean {
    const ok = !!this.talk?.choose(i);
    this.endTalk();
    return ok;
  }
  private endTalk() {
    if (!this.talk?.done) return;
    this.dropHands(); this.widen(0, 1);
    this.talk = null; this.wantFire = false;
    this.onTalk?.(false);
  }
  /** Ines dresses a wound. */
  treat() {
    const p = this.player, was = p.health;
    p.health = Math.min(p.maxHealth, p.health + 50);
    this.audio.pickup();
    this.got(`Health +${Math.round(p.health - was)}`);
  }
  giveRounds(n: number) { const r = this.ration(15); n = this.ration(n); this.player.reserve += n; if (this.player.soldier) { this.player.rifleReserve += r; this.got(`Rifle ammo +${r}`); } this.audio.pickup(); this.got(`Pistol ammo +${n}`); }
  /** Shells passed along by somebody, for a gun the player has. */
  giveShells(n: number) { if (!this.player.hasShotgun) return; n = this.ration(n); this.player.shells += n; this.got(`Shotgun shells +${n}`); }

  /** Open a story lock. Cutting the chain is loud, and the park answers. */
  private unlock(d: Door) {
    const lock = LOCKS[d.name];
    d.locked = false;
    this.level.setDoorVisual(d);
    this.setDoor(d, true);
    this.say(lock.opened, 4);
    if (!lock.hold) return;
    this.audio.crash(d.x, d.z);
    this.player.shake = Math.max(this.player.shake, 0.3);
    this.emitNoise(d.x, d.z, 30, true);
    for (const [type, x, z] of [['walker', 60, 44], ['walker', 76, 22], ['runner', 45, 24]] as const) {
      const at = this.level.nav.randomNear(x, z, 3, this.rnd) ?? { x, z };
      this.spawnZombie(type, at.x, at.z).investigate(d.x, d.z);
    }
  }

  private deposit() {
    const p = this.player;
    if (this.waveMode) {
      if (this.progress.credits < 3) return this.say('Need 3 credits');
      this.progress.credits -= 3;
      p.reserve += 12;
      p.health = Math.min(p.maxHealth, p.health + 30);
      this.audio.pickup();
      if (p.hasShotgun) p.shells += 4;
      p.bottles = Math.min(FIRE.max, p.bottles + 1); p.bandages = Math.min(p.maxBandages, p.bandages + 1);
      for (const t of ['+12 ammo', ...(p.hasShotgun ? ['+4 shells'] : []), '+30 health', '+1 fire bottle', '+1 bandage']) this.got(t);
      return;
    }
    if (this.powerOn) return;
    if (p.fuel <= 0) { this.say(`The generator is dry. Fuel ${this.fuelDelivered}/${FUEL_NEEDED}`); return; }
    this.fuelDelivered += p.fuel; p.fuel = 0;
    this.audio.pickup();
    if (this.fuelDelivered >= FUEL_NEEDED) this.turnPowerOn();
    else {
      this.saveCheckpoint();
      this.got(`Fuel ${this.fuelDelivered}/${FUEL_NEEDED}`);
    }
  }

  private turnPowerOn() {
    if (this.powerOn) return;
    this.setPowerOn();
    this.audio.powerUp();
    this.vfx.generatorSparks(this.level.generator.x, this.level.generator.z);
    this.callSuper(SPAWNS.boss.x, SPAWNS.boss.z, 1, 0.6);
    // The lights wake the building: rooms the player has cleared fill up again.
    this.rouse([['walker', 6.5, 26], ['walker', 15.5, 26], ['walker', 24.5, 26], ['walker', 6, 14], ['walker', 14, 14], ['runner', 22, 14], ['brute', 5, 20]]);
    this.player.shake = Math.max(this.player.shake, 0.5);
    this.say('Power restored. Somewhere in the stairwell, a lock clicks open.', 6);
    this.advanceStory();
  }

  /** Lights, exit lock and The Super: shared by the generator and by a continued run. */
  private setPowerOn() {
    this.powerOn = true; this.powerT = 0; this.fuelDelivered = FUEL_NEEDED;
    this.level.doors.find((d) => d.isExit)!.locked = false;
    this.level.genLamp.emissive.setHex(0x20ff50);
    this.audio.setPower(true);
  }

  /** Bring The Super into the world. `least` is the health at which he backs off; 0 means he fights to the end. */
  private callSuper(x: number, z: number, hp: number, least: number) {
    if (this.boss && this.boss.state !== 'dead') this.boss.removed = true;
    const b = this.boss = this.spawnZombie('boss', x, z);
    b.hp = b.maxHp * hp; b.least = b.maxHp * least; b.spawnedAdds = hp <= 0.5;
    this.bossSpawned = true;
    this.audio.setBoss(true);
    return b;
  }

  /** Hurt enough: he makes for the stairs. The first time he goes straight through the barricade. */
  superFlees() {
    const b = this.boss;
    if (!b || b.state === 'dead' || b.state === 'flee') return;
    if (b.state === 'heed') this.bellOver(b);
    b.state = 'flee'; b.repathT = 0; b.path = null; this.huntT = 0;
    const first = this.superStage === 0, at = first ? { x: 35.1, z: 12.3 } : up(2, 35.1, 9);
    b.tx = at.x; b.tz = at.z;
    this.audio.speak(b, 'roar');
    this.say(first ? 'He runs for the stairs, keys swinging.' : 'He\'s backing off.', 4);
  }

  // ---- the bell from 4C ------------------------------------------------------------
  /** Mr. Pruitt, if he is near enough to hear it and has not stopped for it before. */
  get bellHearer(): Zombie | null {
    const b = this.boss, p = this.player;
    return this.items.has('bell') && b && b.type === 'boss' && !b.called && b.state !== 'dead' && b.state !== 'flee' && floorAt(b.x, b.z) === floorAt(p.x, p.z) && Math.hypot(b.x - p.x, b.z - p.z) < BELL.range ? b : null;
  }
  /** She rang it on the stairs when dinner was ready. He puts everything down, and the others hold their fire. */
  ringBell() {
    const p = this.player, b = this.bellHearer;
    this.audio.play('handbell', p.x, p.z, { gain: 1.1, max: 60, clear: true }); this.emitNoise(p.x, p.z, 24, true);
    if (!b) return;
    const o = OFFSET[floorAt(b.x, b.z)]; b.heed(o.x + CORE.mid - 0.9, o.z + CORE.foot);
    this.audio.cut(b); this.audio.setBoss(false); this.audio.quieten(0.2, 0.8);
    this.say(this.people.some((k) => k.id === 'groundskeeper' && !k.turning && floorAt(k.x, k.z) === this.storey) ? 'Mr. Okafor: "That\'s his wife\'s bell. He thinks dinner is ready."' : 'He stops. He knows that bell.', 5);
  }
  /** Nobody came down, or somebody hurt him. */
  bellOver(b: Zombie) {
    b.state = 'chase'; this.audio.quieten(1, 0.4); this.audio.setBoss(true); this.audio.speak(b, 'roar');
  }

  private updateSuper(dt: number) {
    const b = this.boss, p = this.player;
    if (this.superStage === 2 && b && b.state !== 'flee') { this.huntT += dt; if (this.huntT > 60) this.superFlees(); }
    // At the end he always knows where the player went.
    if (this.superStage === 6 && b && (b.state === 'wander' || b.state === 'investigate') && Math.floor(this.time / 2) !== Math.floor((this.time - dt) / 2)) b.investigate(p.x, p.z);
    if (!b || b.state !== 'flee') return;
    this.huntT += dt;
    const stairs = this.level.doors.find((d) => d.name === 'stairs')!;
    // However far the chase went, he is gone after a while.
    if (this.superStage === 0) {
      if (stairs.locked && (Math.hypot(b.x - 35.1, b.z - 12.3) < 1 || this.huntT > 25)) {
        this.openStairs();
        this.audio.crash(stairs.x, stairs.z); this.vfx.splinters(stairs.x, 1.1, stairs.z, 30); this.vfx.dust(stairs.x, 0.6, stairs.z, 16);
        if (Math.hypot(stairs.x - p.x, stairs.z - p.z) < 16) p.shake = Math.max(p.shake, 0.9);
        const at = up(1, 37, 8); b.tx = at.x; b.tz = at.z; b.repathT = 0;
      }
      if (floorAt(b.x, b.z) > 0 || this.huntT > 32) this.superGone(1);
    } else if (floorAt(b.x, b.z) === 2 || this.huntT > 20) this.superGone(this.superStage + 1);
  }

  private superGone(stage: number) {
    if (this.boss) this.boss.removed = true;
    this.boss = null; this.superStage = stage; this.huntT = 0;
    this.audio.setBoss(false);
    if (stage === 1) { this.openStairs(); this.populateFloors(); this.say('It smashed right through. The whole building heard that.', 6); }
    else this.say('You hear his keys going up. Then it\'s quiet.', 4);
  }

  // ---- Act 3: down to the lobby, the siege, the last fight, the bus --------------------
  private updateEscape(dt: number) {
    const p = this.player, id = STEPS[this.step].id;
    if (this.acts.busy) this.helpOut(dt);
    this.acts.update(dt); this.squad.update(dt);
    if (id === 'siege' || id === 'final') for (const k of this.people) if (k.state === 'idle') k.guard(...GUARD[k.id]);
    if (id === 'gather' && this.storey === 2 && p.x > OFFSET[2].x + 20 && p.z > OFFSET[2].z + 22.3) {
      this.escorting = true; this.escort(true);
      this.say('Theo: "Ines, she actually heard us! She\'s waiting for us, so grab your stuff and let\'s go!"', 5);
    } else if (id === 'down' && this.storey === 0 && p.x > 26 && p.z < 17.5) {
      this.downT += dt;
      // Wait for the slowest, but not for ever.
      if (this.downT > 14 || this.people.every((k) => floorAt(k.x, k.z) === 0 && k.x > 25)) { this.inLobby = true; this.escort(false); }
    }
    else if (id === 'siege') this.updateSiege(dt);
    else if (id === 'final' && !this.boss) this.lastFight();
    else if (id === 'run') this.updateRun(dt);
    else if (id === 'done' && this.winT < 0 && this.phase === 'playing') this.winT = this.cinema.enabled ? 0.2 : 1.8;
  }

  // ---- the survivors fight ----------------------------------------------------------
  private armT: Record<string, number> = {}; private seekT = 0; private fought = false;
  /**
   * Each of them takes on the nearest zombie in reach. Only those that already know about the player (or are almost
   * touching), so nobody gives a quiet player away. They cannot be hurt, and they never take the last blow at The Super.
   */
  private peopleFight(dt: number) {
    const p = this.player, storey = floorAt(p.x, p.z);
    this.seekT -= dt;
    const seek = this.seekT <= 0; if (seek) this.seekT = 0.2;
    for (const k of this.people) {
      const arm = ARMS[k.id], foe = k.foe as Zombie | null;
      if (!arm || k.turning) { k.foe = null; continue; }   // the others have nothing to fight with
      this.armT[k.id] = (this.armT[k.id] ?? 0) - dt;
      if (foe && (foe.state === 'dead' || foe.removed || foe.still || foe.state === 'heed')) k.foe = null;
      if (seek) {
        let near: Zombie | null = null, best = arm.see;
        if (floorAt(k.x, k.z) === storey && k.state !== 'talk') for (const z of this.zombies) {
          if (z.state === 'dead' || z.removed || z.state === 'flee' || z.state === 'heed' || z.still || z.prey) continue;   // not with somebody in its arms
          const d = Math.hypot(z.x - k.x, z.z - k.z) - z.radius;
          if (d < best && (z.alerted || d < 2.5) && !this.sightBlocked(k.x, k.z, z.x, z.z)) { best = d; near = z; }
        }
        k.foe = near;
      }
      const z = k.foe as Zombie | null;
      if (!z || this.armT[k.id] > 0) continue;
      const dx = z.x - k.x, dz = z.z - k.z, d = Math.hypot(dx, dz);
      if (d - z.radius > arm.reach || (arm.shot && !k.ready)) continue;
      // Never through the player.
      const t = ((p.x - k.x) * dx + (p.z - k.z) * dz) / (d * d);
      if (arm.shot && t > 0 && t < 1 && Math.hypot(k.x + dx * t - p.x, k.z + dz * t - p.z) < 0.5) continue;
      this.armT[k.id] = arm.every * (0.9 + 0.2 * this.luck());
      if (!this.fought && k.id === 'nurse' && STEPS[this.step].id !== 'turned') { this.fought = true; this.say('Ines: "Yes, I have a gun. Don\'t look at me, shoot!"', 4); }
      if (arm.shot) {
        k.shoot(); this.audio[arm.shot](k.x, k.z);
        const hit = this.luck() < arm.aim, y = heightAt(k.x, k.z) + 1.4, s = hit ? 0 : 0.5, far = hit ? 1 : 1.3, ux = dx / d, uz = dz / d;
        this.vfx.tracer(k.x + ux * 0.8, y, k.z + uz * 0.8, k.x + dx * far + uz * s, z.low ? y - 0.95 : y - 0.1, k.z + dz * far - ux * s);
        if (!hit) continue;
      } else k.strike(z.x, z.z);
      const dmg = z.giant ? arm.boss : arm.damage;
      if (z.giant && z.hp <= dmg && !z.least) continue;
      if (z.kind?.guards?.(z, k.x, k.z)) { this.vfx.impact(z.x - dx / d * 0.5, heightAt(z.x, z.z) + 1.5, z.z - dz / d * 0.5, -dx / d, 0.2, -dz / d); this.turnedAside(z, 1); continue; }
      this.vfx.blood(z.x, heightAt(z.x, z.z) + 1.3 * z.lift, z.z, dx / d, 0, dz / d);
      const died = z.hit(dmg, this);
      this.audio.wound(z, arm.shot ? 'pistol' : 'pipe', false, died);
      if (died) { this.vfx.death(z.x, z.z, z.scale); this.maybeDrop(z); k.foe = null; }
    }
  }

  // ---- ammunition on the dead ----------------------------------------------------------
  /** Its own dice, so the rest of the run is not shifted by it. */
  private luck = mulberry32(77); private dry = 0;
  /** Now and then one of them was carrying some: more often when the player is nearly out, and never a long dry spell. */
  private maybeDrop(z: Zombie) {
    if (this.waveMode || z.giant) return;
    const p = this.player, low = p.mag + p.reserve + (p.soldier ? p.rifleMag + p.rifleReserve : 0) + (p.hasShotgun ? (p.tube + p.shells) * 2 : 0) < 12;
    const odds = DROPS[z.type] * (low ? 2 : 1);
    if (this.luck() >= odds && ++this.dry < 9) return;
    this.dry = 0;
    const shells = p.hasShotgun && this.luck() < 0.35, at = this.level.nav.isBlocked(z.x, z.z) ? this.level.nav.randomNear(z.x, z.z, 1, this.luck) ?? z : z;
    const rifle = p.soldier && !shells && this.luck() < 0.5;
    this.addPickup(shells ? 'shells' : rifle ? 'rounds' : 'ammo', at.x, at.z);
    const k = this.pickups[this.pickups.length - 1]; k.drop = shells ? 2 : rifle ? 9 : 4;
    const old = this.pickups.filter((d) => d.drop && !d.taken);
    if (old.length > 8) this.forget(old[0]);
  }
  private forget(k: Pickup) { this.scene.remove(k.mesh); this.pickups.splice(this.pickups.indexOf(k), 1); }

  // ---- the three survivors in Act 3 ------------------------------------------------
  /** Acts 4 and 5. */
  acts = new Acts(this);
  /** The way from the depot to the harbour, and what gets on. */
  ride = new Ride(this);
  /** Corporal Dizon's run to the clinic, seen from the hotel's balcony. */
  cover = new Cover(this);
  /** The jobs between the big moments. */
  chores: Chores;
  /** The side stories upstairs. */
  flats: Flats;
  /** The way in: the city between the helicopter and Marrow Court. */
  city = new City(this);
  /** The four who went in before, and what comes of them. */
  squad = new Squad(this);
  /** What the dark does while nothing else is going on. */
  dread = new Dread(this);
  readonly cinema: Cinema = new Cinema(this);
  private healT = 0;
  private helpOut(dt: number) {
    const p = this.player; this.healT -= dt;
    for (const k of this.people) {
      if (k.id === 'nurse' && !k.turning && this.healT <= 0 && p.health < 45 && Math.hypot(k.x - p.x, k.z - p.z) < 7 && !this.sightBlocked(k.x, k.z, p.x, p.z)) {
        this.healT = 28; p.health = Math.min(p.maxHealth, p.health + 30); this.audio.pickup();
        this.say('Ines: "Hold on, I got you."   +30', 3);
      }
    }
  }
  private escort(follow: boolean) { for (const k of this.people) if (follow) k.follow(); else k.walkTo(...POSTS[k.id], this); }

  /** Five pushes, from the corridor and down the stairs. Whoever is left alive keeps coming. */
  private updateSiege(dt: number) {
    const p = this.player, before = this.siegeT;
    this.siegeT += dt;
    if (!before) this.audio.crash(5, 20);
    if (this.pushes < SIEGE.pushes.length && this.siegeT >= SIEGE.pushes[this.pushes]) {
const n = this.pushes++, door: Pt = { x: 7, z: 20 }, stairs = up(1, 32, 14);
      // The corridor fills from the street door, the stairs from the floor above. Each push brings something the last one did not.
      const crowds: [ZType[], ZType[]][] = [
        [['walker', 'walker', 'walker', 'walker'], ['walker', 'walker']],
        [['walker', 'walker', 'walker', 'dog', 'dog'], ['walker', 'walker', 'runner']],
        [['walker', 'walker', 'walker', 'brute', 'runner'], ['walker', 'walker', 'runner', 'listener']],
        [['walker', 'walker', 'walker', 'walker', 'dog', 'dog'], ['walker', 'walker', 'screamer']],
        [['walker', 'walker', 'walker', 'brute', 'runner', 'runner'], ['walker', 'walker', 'walker', 'brute', 'runner']],
      ];
      crowds[n].forEach((types, side) => types.forEach((type, i) => {
        if (this.living() >= SIEGE.crowd) return;
        const c = side ? stairs : door, x = c.x + ((i * 5) % 7 - 3) * 0.9, z = c.z + (i % 3 - 1) * 0.8;
        const at = this.level.nav.randomNear(x, z, 1.2, this.rnd) ?? c;
        this.spawnZombie(type, at.x, at.z).investigate(p.x, p.z);
      }));
      this.audio.crash(5, 20);
      if (n === 2) { this.giveRounds(12); this.giveShells(4); }
      if (this.people.length) this.say(['Theo: "They\'re coming from the corridor! And the stairs!"', 'Theo: "Dogs! They\'ve got dogs now?!"', 'Mr. Okafor: "Here, take these. I found them behind the desk."', 'Ines: "Get the one that screams! Quick!"', 'Theo: "That\'s all of them, right? Please tell me that\'s all of them!"'][n], 4);
    }
    // They know where the noise is.
    if (Math.floor(this.siegeT / 2) !== Math.floor(before / 2) && this.pushes) for (const z of this.zombies) if (z.state === 'wander' && floorAt(z.x, z.z) < 2) z.investigate(p.x, p.z);
  }
  private living() { let n = 0; for (const z of this.zombies) if (z.state !== 'dead' && floorAt(z.x, z.z) < 2) n++; return n; }

  /** Half dead and past caring. He comes down his own stairs and does not leave again. */
  private lastFight() {
    this.superStage = 6;
    const at = up(1, 35.1, 9), b = this.callSuper(at.x, at.z, 0.5, 0);
    b.investigate(this.player.x, this.player.z);
    this.audio.speak(b, 'roar');
    this.say('Keys, on the stairs. He\'s coming back.', 5);
  }

  private updateRun(dt: number) {
    const p = this.player, nav = this.level.nav;
    if (!this.runT) {
      const exit = this.level.doors.find((d) => d.isExit)!;
      exit.barricaded = false; exit.open = true; this.level.setDoorVisual(exit);
      for (const k of this.people) if (k.id !== 'driver') { k.hurry = 4.4; k.walkTo(PLACES.bus.x, PLACES.bus.z, this); }
      // Nena stands at the door of her bus until the last of them is in.
      const nena = new Person('driver', NENA_AT.x, NENA_AT.z, -Math.PI / 3); this.people.push(nena); this.called = false;
      this.say('You can hear the bus, out past the park. Go!', 5);
      // A crowd along the way, never on the line itself, so there is always a way through.
      const path = nav.findPath(-8, 20, PLACES.bus.x, PLACES.bus.z, () => 1) ?? [];
      for (let i = 0; i < 18; i++) {
        const q = path[Math.floor((0.08 + 0.8 * i / 18) * path.length)];
        const at = q && nav.randomNear(q.x, q.z, 7, this.rnd);
        if (at && Math.hypot(at.x - p.x, at.z - p.z) > 9 && path.every((k) => Math.hypot(k.x - at.x, k.z - at.z) > 1.6)) this.spawnZombie(i % 5 === 3 ? 'runner' : i % 7 === 5 ? 'dog' : 'walker', at.x, at.z);
      }
    }
    // They get on as they arrive.
    this.people = this.people.filter((k) => Math.hypot(k.x - PLACES.bus.x, k.z - PLACES.bus.z) > 1.1);
    if (this.people.length === 1 && this.people[0].id === 'driver') this.people.length = 0;
    if (!this.called && Math.hypot(p.x - PLACES.bus.x, p.z - PLACES.bus.z) < 20) {
      this.called = true;
      this.say('Nena: "Over here! Come on, come on!"', 4);
    }
    const before = this.runT; this.runT += dt; this.level.busLights!.visible = true;
    if (this.dawn < 1) { this.dawn = Math.min(1, this.dawn + dt / 25); this.setDawn(this.dawn); }
    // More follow out of the building behind the player.
    if (Math.floor(this.runT / 5) !== Math.floor(before / 5) && !inCondo(p.x, p.z) && this.living() < 20) {
      const at = nav.randomNear(8, 20, 3, this.rnd);
      if (at && Math.hypot(at.x - p.x, at.z - p.z) > 14) this.spawnZombie(this.rnd() < 0.35 ? 'runner' : 'walker', at.x, at.z).investigate(p.x, p.z);
    }
  }

  /** How far the night has gone: 0 is dark, 1 is first light. */
  setNight(t: number) { this.dawn = t; this.setDawn(t); }
  clearZombies() { for (const z of this.zombies) this.scene.remove(z.group); this.zombies.length = 0; this.asleep = []; this.waking = false; this.boss = null; }
  private smog = new THREE.Color(0x1d1312); private ember = new THREE.Color(0xff9a6a);
  /** First light: the cold moon warms and the fog lifts a little. */
  private setDawn(t: number) {
    const fog = this.scene.fog as THREE.FogExp2;
    fog.color.setHex(0x0a0f1a).lerp(DAWN, t); fog.density = 0.017 - 0.004 * t;
    const out = this.open ? 1 - this.indoors : 0, night = 1 - t; smoky(out * (1 - 0.6 * t));
    if (out) { fog.color.lerp(this.smog, out * night); fog.density += (0.0042 + 0.003 * t - fog.density) * out; }
    this.moon.color.setHex(0x8fa6d8).lerp(SUN, t);
    this.level.sky.emissive.setHex(0xffffff).lerp(ROSE, t); this.level.sky.emissiveIntensity = 0.55 + 1.5 * t;
    if (this.open) { this.level.sky.emissive.lerp(this.ember, night); this.level.sky.emissiveIntensity += 1.05 * night; }
    if (outdoors(this.storey)) this.moon.intensity = 0.75 + 0.55 * t;
  }

  private openStairs() {
    const d = this.level.doors.find((k) => k.name === 'stairs')!;
    d.locked = false; d.open = true; d.openAmt = 1;
    this.level.setDoorVisual(d);
  }

  /** Enemies appear only where the player is not looking: far away, or behind a wall. */
  rouse(list: readonly (readonly [ZType, number, number])[]) {
    const p = this.player;
    for (const [type, x, z] of list) {
      const at = this.level.nav.randomNear(x, z, 1.5, this.rnd) ?? { x, z }, d = Math.hypot(at.x - p.x, at.z - p.z);
      if (d < 7 || (d < 20 && !this.sightBlocked(p.x, p.z, at.x, at.z))) continue;
      this.spawnZombie(type, at.x, at.z);
    }
  }

  /** The upper storeys stay empty until the stairs are open. */
  private populateFloors() {
    this.sleepFloors();
    for (const f of PLANS) if (f.level - 1 > QUIET_STOREYS) for (const z of f.zombies) { const at = up(f.level - 1, z.x, z.z); this.spawnZombie(z.type, at.x, at.z); }
    const q = up(3, 9, 20); this.spawnZombie('listener', q.x, q.z);
  }

  /** Kept back so that a place is quiet at first, and since when. Once `waking`, each appears as soon as the player would not see it happen. */
  private asleep: { type: ZType; x: number; z: number }[] = []; private asleepAt = 0; private waking = false;
  private sleep(list: { type: ZType; x: number; z: number }[]) { this.asleep = list; this.asleepAt = this.time; this.waking = false; }
  private sleepFloors() { this.sleep(PLANS.filter((f) => f.level - 1 <= QUIET_STOREYS).flatMap((f) => f.zombies.map((z) => ({ type: z.type, ...up(f.level - 1, z.x, z.z) }))).filter((z) => !this.flats.isUp(z))); }
  sleepHarbour() { this.sleep(HARBOUR_ZOMBIES.map(([type, x, z]) => ({ type, ...up(HARBOUR, x, z) }))); }
  /** Nobody else is coming: whoever has not appeared by now stays away. */
  callOff() { this.sleep([]); }
  /** The errand has started, the flare is found, or it has been quiet for long enough. */
  private stir() {
    if (!this.asleep.length) return;
    this.asleep = this.asleep.filter((z) => !this.flats.early(z) || !this.spawnZombie(z.type, z.x, z.z));
    const p = this.player, id = STEPS[this.step].id, first = ['boss', 'climb', 'refuge'].includes(id);
    this.waking ||= first ? this.batteryAsked || this.items.has('flatkey') || this.items.has('battery') || this.time - this.asleepAt > QUIET.climb
      : id !== 'harbour' || this.items.has('flare') || this.time - this.asleepAt > QUIET.harbour;
    if (!this.waking) return;
    this.asleep = this.asleep.filter((z) => {
      const d = Math.hypot(z.x - p.x, z.z - p.z);
      if (d < 7 || (d < 24 && !this.sightBlocked(p.x, p.z, z.x, z.z))) return true;
      this.spawnZombie(z.type, z.x, z.z); return false;
    });
  }

  /** Theo's request. Called from the conversation. */
  askForBattery() {
    if (this.batteryAsked) return;
    this.batteryAsked = true;
    this.rouse([['walker', ...xz(up(1, 19, 20))], ['walker', ...xz(up(1, 10, 20))], ['brute', ...xz(up(1, 27, 20))]]);
  }

  /** Ines names all three of them when she says hello. Anybody who has not met her can only give a number: those three and the player. */
  private get knowsNames() { return this.said.has('nurse:met'); }
  private useRadio() {
    if (this.radioUsed) return;
    if (!this.items.has('battery')) { this.say('No power. It needs a battery.', 4); return; }
    this.radioUsed = true;
    this.audio.powerUp();
    this.superStage = 4;
    this.callSuper(PLACES.hall.x, PLACES.hall.z, 0.6, 0.25).investigate(this.player.x, this.player.z);
    this.advanceStory();
    this.say(this.knowsNames ? 'Radio: "Oh thank god. Okay, Ines, Theo, Mr. Okafor and you, that\'s four. I\'m Nena, I\'m a bus driver and I\'ve still got my bus. Get to the transit office and I\'ll take you all."' : 'Radio: "Oh thank god. Four of you? Yeah, I\'ve got room. I\'m Nena, I\'m a bus driver and I\'ve still got my bus. Get to the transit office and I\'ll take you all."', 8);
  }

  // ---- story steps and checkpoints ------------------------------------------------
  private advanceStory() {
    while (!this.waveMode && STEPS[this.step].done(this)) {
      const id = STEPS[++this.step].id;
      if (this.step <= MARROW) this.city.enter(id);
      this.acts.enter(id); this.chores.enter(id); this.squad.enter(id);
      if (STEPS[this.step].checkpoint) { this.entering = true; this.saveCheckpoint(); this.entering = false; }
      this.cinema.play(id === 'done' && this.squad.flown ? 'alone' : id);
    }
  }

  /** A step has just begun. */
  private entering = false;
  /** So many rounds as this difficulty makes of `n`. */
  ration(n: number) { return Math.max(1, Math.round(n * this.progress.ammo)); }
  /** Without `store` it is good for this run only, and an older save on this computer stays. */
  saveCheckpoint(store = true) {
    const p = this.player;
    if (this.waveMode || p.dead || this.ride.on || this.cover.on) return;   // a run broken off on the bus goes on from the depot
    if (this.progress.saves === 'rarely' && this.checkpoint && !(this.entering && RARE.has(STEPS[this.step].id))) return;
    this.checkpoint = {
      v: 3, mode: this.mode, step: STEPS[this.step].id,
      time: this.time, kills: this.kills, shots: this.shots, hits: this.hits, headshots: this.headshots,
      fuel: this.fuelDelivered, power: this.powerOn,
      player: { x: p.x, z: p.z, yaw: p.yaw, health: p.health, mag: p.mag, reserve: p.reserve, boards: p.boards, fuel: p.fuel, weapon: p.weapon, light: p.flashlightOn,
        ...(p.hasShotgun ? { shotgun: { mag: p.tube, reserve: p.shells } } : p.shells ? { shells: p.shells } : {}),
        ...(p.bottles && { bottles: p.bottles }), ...(p.bandages && { bandages: p.bandages }), ...(p.hasAxe && { axe: true as const }),
        ...(p.soldier && { soldier: { mag: p.rifleMag, reserve: p.rifleReserve, grenades: p.grenades, medkits: p.medkits } }) },
      taken: this.pickups.filter((k) => k.taken && !k.drop).map(pickKey), items: [...this.items], read: [...this.read], said: [...this.said], asked: this.batteryAsked, stage: this.superStage,
      doors: this.level.doors.map((d) => ({ name: d.name, open: d.open, barricaded: d.barricaded, locked: d.locked, tried: d.tried })),
      ...(this.skipped && { skipped: true as const }), ...(this.asleep.length > 0 && !this.waking && { quiet: true as const }),
      zombies: [...this.zombies.filter((z) => z.state !== 'dead' && !z.giant).map((z) => ({ type: z.type, x: z.x, z: z.z, hp: z.hp, ...(z.pink && { pink: true as const }), ...(z.was && { was: z.was }), ...(z.state === 'lie' && { lie: true as const }) })),
        ...(this.waking ? this.asleep.map((z) => ({ ...z, hp: 1e4 })) : [])],
    };
    if (!store) return;
    this.onCheckpoint?.(this.checkpoint, this.entering);
    this.feed = this.feed.filter((f) => f.text !== 'Checkpoint'); this.got('Checkpoint');
  }

  /** Put a freshly started story run back to a checkpoint. */
  restore(s: Save) {
    const p = this.player, q = s.player;
    this.checkpoint = s; this.skipped = !!s.skipped;
    this.step = Math.max(0, STEPS.findIndex((k) => k.id === s.step));
    this.time = s.time; this.kills = s.kills; this.shots = s.shots; this.hits = s.hits; this.headshots = s.headshots;
    this.fuelDelivered = s.fuel;
    if (!this.level.nav.isBlocked(q.x, q.z)) { p.x = q.x; p.z = q.z; p.yaw = q.yaw; this.syncStorey(); }
    p.health = Math.min(p.maxHealth, Math.max(SAFE_HEALTH, q.health));
    p.mag = Math.min(p.magSize, q.mag); p.reserve = Math.max(q.reserve, SAFE_ROUNDS - p.mag);
    p.boards = q.boards; p.fuel = q.fuel; p.weapon = q.weapon;
    p.hasShotgun = !!q.shotgun; p.tube = q.shotgun?.mag ?? 0; p.shells = q.shotgun?.reserve ?? q.shells ?? 0;
    p.hasAxe = !!q.axe; p.bottles = q.bottles ?? 0; p.bandages = q.bandages ?? 0;
    p.flashlightOn = q.light;
    // A run from before the soldier goes on as one, with what they flew in with.
    if (q.soldier) { p.soldier = true; p.rifleMag = q.soldier.mag; p.rifleReserve = q.soldier.reserve; p.grenades = q.soldier.grenades; p.medkits = q.soldier.medkits; }
    else if (this.campaign) { const had = { weapon: p.weapon, bandages: p.bandages }; p.equip(); p.bandages = Math.max(2, had.bandages); if (had.weapon !== 'pipe') p.weapon = had.weapon; }
    // What is in the bag has been picked up, wherever it lay when that run was saved.
    for (const k of this.pickups) if (s.taken.includes(pickKey(k)) || s.items.includes(k.type as Item)) { k.taken = true; k.mesh.visible = false; }
    this.items = new Set(s.items); this.read = new Set(s.read); this.said = new Set(s.said);
    for (const d of this.level.doors) {
      const was = s.doors.find((k) => k.name === d.name);
      if (!was) continue;
      d.tried = was.tried; if (LOCKS[d.name]) d.locked = was.locked;
      d.barricaded = was.barricaded && !d.isExit; d.open = was.open && !d.barricaded; d.openAmt = d.open ? 1 : 0;
      this.level.setDoorVisual(d);
    }
    this.flats.resume();
    for (const z of this.zombies) this.scene.remove(z.group);
    this.zombies.length = 0;
    for (const k of s.zombies) {
      let at: Pt = k;
      if (!this.flats.keeps(k) && (Math.hypot(k.x - p.x, k.z - p.z) < SAFE_DIST || this.level.nav.isBlocked(k.x, k.z))) {
        const f = floorAt(k.x, k.z), spots = f >= DEPOT ? (f === DEPOT ? DEPOT_ZOMBIES : f === HARBOUR ? HARBOUR_ZOMBIES : Object.values(CITY_ZOMBIES).flat()).map(([, x, z]) => { const u = up(f, x, z); return [u.x, u.z]; }) : f ? PLANS[f - 1].zombies.map((q) => { const u = up(f, q.x, q.z); return [u.x, u.z]; }) : [...SPAWNS.walkers, ...SPAWNS.runners];
        const far = spots.sort((a, b) => Math.hypot(b[0] - p.x, b[1] - p.z) - Math.hypot(a[0] - p.x, a[1] - p.z))[this.zombies.length % 3];
        at = this.level.nav.randomNear(far[0], far[1], 3, this.rnd) ?? { x: far[0], z: far[1] };
      }
      const z = this.spawnZombie(k.type, at.x, at.z, k.was);
      z.hp = Math.min(z.maxHp, k.hp);
      if (k.pink) z.paintPink();
      if ((k as { lie?: boolean }).lie) z.lie();
    }
    if (s.power) this.setPowerOn();
    this.batteryAsked = s.asked; this.superStage = s.stage;
    const at = (id: string) => this.step >= STEPS.findIndex((k) => k.id === id);
    this.reachedRefuge = at('refuge'); this.radioUsed = at('hunt'); this.escorting = at('pills'); this.inLobby = at('brace');
    // Whoever is coming along is beside the player again, or at their post.
    if (this.escorting) for (const k of this.people) {
      const [x, z] = this.inLobby ? POSTS[k.id] : [p.x, p.z], spot = this.inLobby ? { x, z } : this.level.nav.randomNear(x, z, 2.5, this.rnd) ?? { x, z };
      k.put(spot.x, spot.z); if (this.inLobby) k.stay(); else k.follow();
    }
    if (at('run')) { this.bossDead = this.bossSpawned = true; this.siegeT = SIEGE.end; }
    if (at('climb')) this.openStairs();
    if (s.step === 'boss') this.callSuper(SPAWNS.boss.x, SPAWNS.boss.z, 1, 0.6);
    else if (s.step === 'hunt') this.callSuper(PLACES.hall.x, PLACES.hall.z, 0.6, 0.25).investigate(p.x, p.z);
    else if (s.step === 'final') this.lastFight();
    else if (s.stage === 2) this.superStage = 3;            // he does not wait beside a checkpoint
    this.asleep = []; this.waking = false;
    if (s.quiet) { if (s.step === 'harbour') this.sleepHarbour(); else this.sleepFloors(); }
    if (this.step < MARROW) this.city.enter(s.step, true);
    this.acts.enter(s.step, true); this.chores.enter(s.step, true); this.squad.enter(s.step, true);
    p.syncCamera(0);
    this.say('Back at the last checkpoint.');
  }

  private interaction(dt: number) {
    const p = this.player;
    this.prompt = ''; this.holdFrac = 0;
    if (this.moves.grip) { this.prompt = 'E   Break free!'; this.holdFrac = this.moves.grip.push; return; }
    const t = this.findTarget();
    const door = t?.kind === 'door' ? t.door : null;
    if (door !== this.heldDoor) { this.heldDoor = door; this.eT = 0; }
    if (!t) return;
    if (t.kind === 'gen') {
      if (this.waveMode) this.prompt = 'E   Supplies • 3 credits for 12 rounds' + (p.hasShotgun ? ', 4 shells' : '') + ', 30 health, a fire bottle and a bandage';
      else if (!this.powerOn) this.prompt = p.fuel > 0 ? 'E   Pour fuel into the generator' : `Generator needs fuel (${this.fuelDelivered}/${FUEL_NEEDED})`;
    } else if (t.kind === 'use') this.prompt = t.use.prompt;
    else if (t.kind === 'sneak') this.prompt = 'E   Take it down quietly';
    else if (t.kind === 'note') this.prompt = 'E   Read';
    else if (t.kind === 'person') this.prompt = this.said.has(`${t.person.id}:met`) ? `E   Talk to ${nameOf(t.person.id)}` : 'E   Talk';
    else if (t.kind === 'radio') this.prompt = this.radioUsed ? '' : this.items.has('battery') ? `E   Call for ${this.knowsNames ? 'Ines, Theo and Mr. Okafor' : 'four people'}` : 'The radio is dead. It needs a battery';
    else {
      const d = t.door, lock = LOCKS[d.name];
      if (d.barricaded) this.prompt = 'Hold E   Remove barricade';
      else if (!d.open && this.holds(d)) this.prompt = 'E   Try the door';
      else if (this.flats.owns(d)) this.prompt = this.flats.prompt(d);
      else if (d.locked && lock) this.prompt = this.items.has(lock.item) ? `${lock.hold ? 'Hold E' : 'E'}   ${lock.prompt}` : d.tried ? 'Locked' : 'E   Try the door';
      else if (d.locked) this.prompt = d.name === 'stairs' ? 'E   Look at the barricade' : d.isExit ? 'Locked. No power' : 'Locked';
      else this.prompt = `E   ${d.open ? 'Close' : 'Open'} door` + (p.boards > 0 && !d.isExit ? '      Hold E   Barricade' : '');
    }
    if (!this.eHeld) return;
    this.eT += dt;
    if (t.kind !== 'door' || this.eUsed) return;
    const d = t.door, lock = LOCKS[d.name];
    if (!d.open && !d.barricaded && this.holds(d)) return;
    if (this.flats.owns(d)) { this.holdFrac = this.flats.unhook(d, this.eT); if (this.holdFrac >= 1) this.eUsed = true; }
    else if (d.locked && lock?.hold && this.items.has(lock.item)) {
      this.holdFrac = this.eT / lock.hold;
      if (this.eT >= lock.hold) { this.eUsed = true; this.unlock(d); }
    } else if (d.barricaded) {
      this.holdFrac = this.eT / UNBARRICADE_HOLD;
      if (this.eT >= UNBARRICADE_HOLD) {
        d.barricaded = false; d.breakTimer = 0; p.boards++; this.eUsed = true;
        this.level.setDoorVisual(d);
        this.audio.door(d.x, d.z);
      }
    } else if (p.boards > 0 && !d.locked && !d.isExit && this.eT > 0.3 && !this.holds(d)) {
      this.holdFrac = this.eT / BARRICADE_HOLD;
      if (this.eT >= BARRICADE_HOLD) {
        if (this.barricade(d)) { p.boards--; this.say('Door barricaded.'); }
        this.eUsed = true;
      }
    }
  }

  // ---- per-frame systems --------------------------------------------------------
  private updateDoors(dt: number) {
    this.closeHeld();
    for (const d of this.level.doors) {
      const target = d.open && !d.barricaded ? 1 : 0;
      if (d.openAmt !== target) {
        d.openAmt = target > d.openAmt ? Math.min(1, d.openAmt + dt * 4) : Math.max(0, d.openAmt - dt * 4);
        this.level.setDoorVisual(d);
      }
      if (d.barricaded && d.attacked) {
        const before = Math.floor(d.breakTimer * 1.5);
        d.breakTimer += dt;
        if (Math.floor(d.breakTimer * 1.5) !== before) { this.audio.pound(d.x, d.z); this.vfx.splinters(d.x, 1.2, d.z, 4); }
        d.planks.position.y = Math.sin(this.time * 45) * 0.012;
        if (d.breakTimer >= BARRICADE_BREAK_T) {
          d.barricaded = false; d.open = true; d.breakTimer = 0;
          this.level.setDoorVisual(d);
          this.audio.crash(d.x, d.z);
          this.vfx.splinters(d.x, 1.1, d.z, 26); this.vfx.dust(d.x, 0.5, d.z, 10);
          if (Math.hypot(d.x - this.player.x, d.z - this.player.z) < 12) this.player.shake += 0.4;
        }
      }
      d.attacked = false;
    }
  }

  private updatePickups() {
    const p = this.player;
    for (const k of this.pickups) {
      if (k.taken) continue;
      k.mesh.rotation.y = this.time * 1.2 + k.phase;
      k.mesh.position.y = k.y + Math.sin(this.time * 2 + k.phase) * 0.06;
      if (Math.hypot(k.x - p.x, k.z - p.z) > 1.15 || tooSoon(this, k.type as Item)) continue;
      if (k.type === 'health') { if (p.health >= p.maxHealth) continue; p.health = Math.min(p.maxHealth, p.health + 40); this.got('Health kit'); }
      else if (k.type === 'ammo') { const n = this.ration(k.drop ?? 6); p.reserve += n; this.got(`Pistol ammo +${n}`); }
      else if (k.type === 'shells') { const n = this.ration(k.drop ?? 4); p.shells += n; this.got(`Shotgun shells +${n}`); }
      else if (k.type === 'shotgun') this.takeShotgun();
      else if (k.type === 'bottle') { if (p.bottles >= FIRE.max) continue; p.bottles++; this.got('Fire bottle'); }
      else if (k.type === 'bandage') { if (p.bandages >= p.maxBandages) continue; p.bandages++; this.got('Bandage'); }
      else if (k.type === 'rounds') { const n = this.ration(k.drop ?? 15); p.rifleReserve += n; this.got(`Rifle ammo +${n}`); }
      else if (k.type === 'grenade') { if (p.grenades >= GRENADE.max) continue; p.grenades++; this.got('Grenade'); }
      else if (k.type === 'axe') this.takeAxe();
      else if (k.type === 'board') { p.boards++; this.got('Board'); }
      else if (k.type === 'fuel') { p.fuel++; this.got('Fuel can'); }
      else this.items.add(k.type as Item);
      k.taken = true; k.mesh.visible = false; this.reachFor(k.x, k.y, k.z, 0.36);
      if (ITEMS.includes(k.type as Item)) {
        this.got(NAMES[k.type as Item]); this.saveCheckpoint();
      }
      if (k.type === 'battery' && this.superStage === 1) {
        // Wherever he has been, he comes down the stairs now.
        this.superStage = 2; this.huntT = 0;
        const s = up(1, 35.1, 12.5), b = this.callSuper(s.x, s.z, 0.6, 0.4);
        b.investigate(p.x, p.z);
        this.audio.speak(b, 'roar');
      }
      if (k.type === 'shotgun') {
        this.got('Shotgun'); this.saveCheckpoint();
      }
      if (k.type === 'axe') {
        this.got('Fire axe'); this.saveCheckpoint();
      }
      if (k.type === 'fuel') this.vfx.sparkle(k.x, 0.6, k.z, 3, 0.9, 0.5);
      else if (k.type === 'health') this.vfx.sparkle(k.x, 0.6, k.z, 2.6, 2.6, 2.3);
      else this.vfx.sparkle(k.x, 0.6, k.z);
      this.audio.pickup();
    }
  }

  private updateLights(dt: number, t = this.time) {
    waterTime.value = t; this.weather(dt);
    if (this.open && this.indoors < 1) this.city.tick(dt, t, this.cinema.on ? this.cinema.at : this.cover.on ? this.cover.heart : this.player);
    for (const e of this.level.emergency) {
      const on = this.powerOn ? 0.12 : 0.72;   // steady: nothing in the building blinks
      e.light.intensity = e.base * on;
      e.mat.emissiveIntensity = 1.5 * on + 0.1;
    }
    for (const f of this.level.fires) {
      const fl = 0.8 + 0.05 * Math.sin(t * 2.3 + f.phase);
      f.light.intensity = 14 * fl;
      f.mat.emissiveIntensity = 2.2 * fl;
    }
    if (this.powerOn && this.powerT < 2) {
      this.powerT += dt;
      const fl = Math.min(1, this.powerT / 1.5);
      for (const c of this.level.ceiling) { c.light.intensity = c.base * fl; c.mat.emissiveIntensity = 1.6 * fl; }
    }
  }

  /** On the bus nothing else goes on: no depot, no harbour, nothing to pick up, no story and no save. */
  private rideOn(dt: number) {
    const p = this.player;
    this.ride.update(dt);
    if (p.dead) return;
    this.stepPair(dt); for (const k of this.people) k.update(dt, this);
    this.vfx.update(dt, p.x, p.z, p.muzzleT > 0, p.weapon === 'shotgun' || p.weapon === 'm16' ? p.barrelTip : null);
    this.updateLights(dt);
    this.messageT = Math.max(0, this.messageT - dt); this.hitT = Math.max(0, this.hitT - dt); this.killT = Math.max(0, this.killT - dt);
    this.audio.setPlace('bus'); this.audio.setListener(p.x, p.z, p.viewYaw);
    this.audio.update(dt, p.health, true, p.stamina, 0);
    if (!this.ride.on) this.advanceStory();
  }

  /** On the balcony nothing else goes on either. */
  private coverOn(dt: number) {
    const p = this.player; this.poke = null; if (this.eHeld) this.eT += dt;
    this.cover.update(dt);
    this.vfx.update(dt, p.x, p.z, p.muzzleT > 0, p.barrelTip);
    this.updateLights(dt);
    this.messageT = Math.max(0, this.messageT - dt); this.hitT = Math.max(0, this.hitT - dt); this.killT = Math.max(0, this.killT - dt);
    this.audio.setPlace('city'); this.audio.setListener(p.x, p.z, p.viewYaw);
    this.audio.update(dt, p.health, true, p.stamina, 0);
    if (!this.cover.on) this.advanceStory();
  }

  update(dt: number) {
    if (this.phase !== 'playing') return;
    if (this.cinema.on) { this.cinema.update(dt); return; }
    if (this.acts.card) { this.wantFire = false; if ((this.acts.card.t -= dt) <= 0) this.acts.card = null; return; }
    for (const f of this.feed) f.t -= dt;
    if (this.banner && (this.banner.t -= dt) <= 0) this.banner = null;
    if (this.feed.length && this.feed[0].t <= 0) this.feed.shift();
    if (this.bag) { this.wantFire = false; return; }
    if (this.note) { if (this.wantFire) { this.wantFire = false; this.note = null; } return; }
    if (this.talk) {
      if (this.wantFire) { this.wantFire = false; this.talk.press(); this.endTalk(); }
      this.stepHands(dt);
      this.talk?.person.talking(dt, this);
      // Face to face the beam would burn them white: it is turned aside, and its glow does the work.
      this.torch += (0.02 - this.torch) * Math.min(1, dt * 6); if (!this.touching) this.widen(0.8, Math.min(1, dt * 6));
      this.player.flashlight.intensity = this.player.flashlightOn ? 120 * this.torch : 0;
      if (this.messageT > 0) this.messageT -= dt;
      return;
    }
    if (this.upgradePending) return;
    const p = this.player;
    if (this.waveMode) {
      this.director.update(dt, this, quality.enemyCap, this.progress.spawnRate);
      if (this.director.finished) return this.setPhase('won');
      if (this.director.completed >= 3 && !p.hasShotgun) {
        this.takeShotgun();
        this.audio.pickup();
        this.say('Three waves down. This pump shotgun is yours now.', 5);
      }
      if (this.director.completed >= (this.progress.picks + 1) * 3) {
        const start = Math.floor(this.rnd() * upgrades.length);
        for (let i = 0; i < 3; i++) this.choices[i] = (start + i) % upgrades.length;
        this.upgradePending = true;
        return;
      }
    }
    this.time += dt; this.cover.fade(dt);
    if (this.cover.on) { this.coverOn(dt); return; }
    if (p.auto) this.botDoors();
    const cd = p.fireCd;
    p.update(dt, this.collidePlayer);
    if (p.weapon === 'shotgun' && cd > 0.59 && p.fireCd <= 0.59) this.audio.pump();
    this.syncStorey();
    if (p.stepped) { this.audio.step(p.sprinting, this.level.under(p.x, p.z), p.crouching); if (!p.crouching) this.emitNoise(p.x, p.z, p.sprinting ? 9 : 3.5); }
    this.moves.update(dt);
    if (p.dead) return;

    if (p.reloadT > 0) {
      p.reloadT -= dt;
      if (p.reloadT <= 0 && p.weapon === 'shotgun') {
        p.tube++; p.shells--;
        this.audio.shellIn();
        p.reloadT = p.tube < SHOTGUN.tube && p.shells > 0 ? p.reloadT + p.shellTime : 0;
      } else if (p.reloadT <= 0 && p.weapon === 'm16') { const n = Math.min(weapons.m16.magazine - p.rifleMag, p.rifleReserve); p.rifleMag += n; p.rifleReserve -= n; p.reloadT = 0; }
      else if (p.reloadT <= 0) { const n = Math.min(p.magSize - p.mag, p.reserve); p.mag += n; p.reserve -= n; p.reloadT = 0; }
    }
    if (p.burst > 0 && (p.burstT -= dt) <= 0) { if (p.weapon === 'm16' && p.reloadT <= 0 && !this.moves.busy) this.rifleRound(); else p.burst = 0; }
    if (p.swingT > 0) {
      p.swingT -= dt;
      if (p.weapon === 'axe') { if (!p.swingHit && p.swingT <= CHOP.time - CHOP.at) { p.swingHit = true; this.moves.chop(); } }
      else if (!p.swingHit && p.swingT <= (p.weapon === 'knife' ? weapons.knife.duration - weapons.knife.impact : SWING_T - weapons.pipe.impact)) { p.swingHit = true; this.meleeHit(); }
    }
    if (p.back > 0.3) this.wantFire = false;   // nobody aims over a shoulder
    if (this.wantFire && !this.moves.busy) { this.wantFire = false; this.attack(); }
    this.interaction(dt); this.stepReach(dt);
    // Nobody likes a torch in the face, and it washes them out.
    this.torch += ((this.prompt.startsWith('E   Talk') ? 0.3 : 1) - this.torch) * Math.min(1, dt * 6);
    if (!this.ride.on) this.dread.update(dt);
    p.flashlight.intensity *= this.torch * this.dread.light * this.closeUp(p);
    if (this.ride.on) { this.rideOn(dt); return; }

    const zs = this.zombies;
    for (let i = 0; i < zs.length; i++) {
      if (!this.flats.holds(zs[i], dt)) zs[i].update(dt, this);
      if (p.dead) return;
    }
    separate(this);
    if (this.people.length) this.peopleFight(dt);
    this.stepPair(dt); for (const k of this.people) k.update(dt, this);
    this.replaceTurned();
    for (let i = zs.length - 1; i >= 0; i--) if (zs[i].removed) { this.scene.remove(zs[i].group); zs.splice(i, 1); }

    for (const z of zs) if (z.state !== 'dead' && z.hp < z.maxHp * 0.5 && this.rnd() < dt * 3) this.vfx.drip(z.x, 1.1 * z.scale * z.lift, z.z);
    this.updateSuper(dt);
    if (!this.reachedRefuge && this.storey === 2 && p.x > OFFSET[2].x + 20 && p.z > OFFSET[2].z + 22.3) this.reachedRefuge = true;
    if (!this.waveMode && this.step < MARROW) this.city.update(dt);
    if (!this.waveMode) this.updateEscape(dt);
    this.stir();
    if (!this.waveMode) { this.flats.update(dt); this.chores.update(dt); }
    this.advanceStory();
    this.updateDoors(dt);
    this.updatePickups();
    this.vfx.update(dt, p.x, p.z, p.muzzleT > 0, p.weapon === 'shotgun' || p.weapon === 'm16' ? p.barrelTip : null);
    this.updateLights(dt);
    if (this.messageT > 0) this.messageT -= dt;
    if (this.hitT > 0) this.hitT -= dt;
    if (this.killT > 0) this.killT -= dt;
    let chasing = 0;
    for (const z of zs) if (z.state === 'chase') chasing++;
    this.audio.setPlace(this.boss ? 'deep' : floorAt(p.x, p.z) === DEPOT && !inYard(p.x, p.z) ? 'depot' : inCondo(p.x, p.z) ? 'condo' : roofed(p.x, p.z) ? 'depot' : this.vfx.rainOn ? 'street' : 'city');
    this.audio.setListener(p.x, p.z, p.viewYaw);
    this.audio.update(dt, p.health, !p.dead, p.stamina, chasing);
    if (!p.dead && this.winT >= 0) { this.winT -= dt; if (this.winT < 0) this.setPhase('won'); }
  }

  objectiveText(): string {
    if (this.waveMode) {
      if (this.director.finished) return 'Marrow Court secured.';
      if (this.director.countdown > 0) return 'Next wave in ' + Math.ceil(this.director.countdown) + ' s';
      return 'Survive ten waves. Trade 3 credits for supplies at the generator.';
    }
    return STEPS[this.step].text(this);
  }

  fuelText(): string {
    const carried = this.player.fuel;
    if (this.fuelDelivered + carried >= FUEL_NEEDED) return `Bring the fuel to the <b>generator</b> in the condo (last door on the left of the corridor). <b>${this.fuelDelivered}/${FUEL_NEEDED}</b>`;
    // One job at a time: a door that turned out to be locked comes first, then the cans still out there.
    const left = this.pickups.filter((p) => p.type === 'fuel' && !p.taken).map((p) => p.x < 0 ? 'the <b>gas station</b>' : p.x > 40 ? 'the <b>park shed</b>' : '<b>room 3</b> in the condo');
    const cans = `<b>${this.fuelDelivered}/${FUEL_NEEDED}</b>` + (carried ? ` &middot; carrying ${carried}` : '');
    for (const [name, k] of Object.entries(LOCKS)) {
      const d = this.level.doors.find((o) => o.name === name); if (!d?.locked || !d.tried || name.length < 3) continue;
      return `${this.items.has(k.item) ? `You have what you need. Go back and open the <b>${name === 'shed' ? 'park shed' : 'gas station'}</b>.` : k.hint}<br>Fuel cans: ${cans}`;
    }
    return `Find fuel for the generator. There ${left.length > 1 ? 'are cans' : 'is a can'} in ${left.join(', ').replace(/, ([^,]*)$/, ' and $1')}. ${cans}`;
  }

  pointAt(target: Pt, label: string) {
    // Something on another storey is reached by the stairs.
    const here = floorAt(this.player.x, this.player.z), there = floorAt(target.x, target.z), up = there > here;
    const at = here === there ? target : { x: OFFSET[here].x + CORE.mid + (up ? -0.9 : 0.9), z: OFFSET[here].z + CORE.z1 };
    this.waypoint.x = at.x;
    this.waypoint.z = at.z;
    this.waypoint.label = here === there ? label : `${label}, ${up ? 'up' : 'down'} the stairs`;
    return this.waypoint;
  }

  /** Reused HUD waypoint, valid until the next update. */
  objectiveTarget(): { x: number; z: number; label: string } | null {
    if (this.waveMode) return this.pointAt(this.level.generator, 'Supplies');
    return STEPS[this.step].target(this);
  }

  /** The locked story door that a can sits behind, if any. */
  private lockOn(k: Pt): Door | null {
    for (const d of this.level.doors) if (d.locked && LOCKS[d.name] && Math.hypot(d.x - k.x, d.z - k.z) < 3) return d;
    return null;
  }

  fuelTarget() {
    const p = this.player;
    if (this.fuelDelivered + p.fuel >= FUEL_NEEDED) return this.pointAt(this.level.generator, 'Generator');
    let best: Pt | null = null, bd = Infinity, label = 'Fuel';
    for (const k of this.pickups) {
      if (k.taken || k.type !== 'fuel') continue;
      // A lock the player has tried points at what opens it, until they are carrying it.
      const door = this.lockOn(k), lock = door && LOCKS[door.name];
      const need = lock && door.tried && !this.items.has(lock.item), at = need ? this.pickups.find((i) => i.type === lock.item)! : k;
      const d = Math.hypot(at.x - p.x, at.z - p.z);
      if (d < bd) { bd = d; best = at; label = need ? lock.place : 'Fuel'; }
    }
    if (best) return this.pointAt(best, label);
    return p.fuel > 0 ? this.pointAt(this.level.generator, 'Generator') : null;
  }

  /** Run summary for the end screens. */
  stats() {
    const m = Math.floor(this.time / 60), s = Math.floor(this.time % 60);
    return {
      time: this.time, clock: `${m}:${String(s).padStart(2, '0')}`, kills: this.kills,
      accuracy: this.shots ? Math.round((this.hits / this.shots) * 100) : 0, headshots: this.headshots,
      health: Math.round(this.player.health), fuel: this.fuelDelivered, notes: `${this.read.size}/${NOTES.length}`,
    };
  }

  // ---- debug / test API ------------------------------------------------------------
  getState() {
    const p = this.player;
    return {
      phase: this.phase, time: this.time,
      wave: this.director.wave, completed: this.director.completed, credits: this.progress.credits,
      player: { x: p.x, y: p.eyeY, z: p.z, yaw: p.yaw, pitch: p.pitch, health: p.health, stamina: p.stamina, weapon: p.weapon, ammo: p.mag, reserve: p.reserve, boards: p.boards, fuelCarried: p.fuel, items: [...this.items], god: p.god, dead: p.dead, reloading: p.reloadT > 0, shotgun: p.hasShotgun ? { mag: p.tube, reserve: p.shells } : null, shells: p.shells,
        axe: p.hasAxe, bottles: p.bottles, bandages: p.bandages, soldier: p.soldier, rifle: p.soldier ? { mag: p.rifleMag, reserve: p.rifleReserve } : null, grenades: p.grenades, medkits: p.medkits, act: p.act, dodging: p.dodgeT > 0, held: p.held },
      fires: this.moves.fires.map((f) => ({ x: f.x, z: f.z, t: f.t })), flying: this.moves.flasks.length,
      zombies: this.zombies.map((z) => ({ id: z.id, type: z.type, state: z.state, hp: z.hp, x: z.x, z: z.z, pink: z.pink, was: z.was, burning: z.burnT > 0, phase: z.phase })),
      grab: this.moves.grip && { by: this.moves.grip.z.id, push: this.moves.grip.push }, puddles: this.moves.bile.pools.length,
      objective: { fuelDelivered: this.fuelDelivered, fuelNeeded: FUEL_NEEDED, powerOn: this.powerOn, bossSpawned: this.bossSpawned, bossDead: this.bossDead, superStage: this.superStage, siege: this.siegeT, step: STEPS[this.step].id, held: this.acts.grab?.z.prey ? 'cleaner' : null },
      doors: this.level.doors.map((d) => ({ id: d.id, name: d.name, x: d.x, z: d.z, open: d.open, locked: d.locked, tried: d.tried, barricaded: d.barricaded, breakTimer: d.breakTimer })),
      pickups: this.pickups.filter((k) => !k.taken).map((k) => ({ type: k.type, x: k.x, z: k.z })),
      generator: { ...this.level.generator },
      storey: this.storey, kills: this.kills, note: this.note?.id ?? null, read: [...this.read],
      people: this.people.map((k) => ({ id: k.id, x: k.x, z: k.z, state: k.state, turning: k.turning, bitten: k.bitten })),
      ride: this.ride.state, squad: this.squad.state, cover: this.cover.state,
      card: this.acts.card?.name ?? null, scene: this.cinema.on ? this.cinema.name : null, bag: this.bag, feed: this.feed.map((f) => f.text),
      said: [...this.said],
      talk: this.talk && { who: this.talk.who, node: this.talk.node, line: this.talk.lines[this.talk.line], replies: this.talk.asking ? this.talk.replies.map((r) => r.text) : [] },
    };
  }
  teleportPlayer(x: number, _y: number, z: number) { const p = this.player; p.vx = p.vz = 0; p.x = x; p.z = z; p.auto = null; p.syncCamera(0); this.syncStorey(); }
  lookAt(x: number, z: number, y = 1.2) {
    const p = this.player, dx = x - p.x, dz = z - p.z;
    p.yaw = Math.atan2(-dx, -dz); p.pitch = Math.atan2(y - p.eyeY, Math.hypot(dx, dz));
    p.syncCamera(0);
  }
  setGodMode(on: boolean) { this.player.god = !!on; }
  giveItem(name: string): boolean {
    const p = this.player;
    switch (name) {
      case 'ammo': p.reserve += 6; return true;
      case 'health': p.health = Math.min(p.maxHealth, p.health + 40); return true;
      case 'board': p.boards++; return true;
      case 'fuel': p.fuel++; return true;
      case 'key': case 'cutters': case 'flatkey': case 'battery': case 'fuse': case 'flare': case 'card': case 'handle': case 'filmkey': case 'sewkey': case 'cable': case 'pills': case 'jerry': case 'gatekey': case 'cartridge': case 'dockkey': case 'bell': this.items.add(name); return true;
      case 'pipe': case 'pistol': p.weapon = name; return true;
      case 'soldier': p.equip(); return true;
      case 'shells': p.shells += 4; return true;
      case 'shotgun': this.takeShotgun(); return true;
      case 'bottle': p.bottles = Math.min(FIRE.max, p.bottles + 1); return true;
      case 'bandage': p.bandages = Math.min(p.maxBandages, p.bandages + 1); return true;
      case 'grenade': p.grenades = Math.min(GRENADE.max, p.grenades + 1); return true;
      case 'rounds': p.rifleReserve += 15; return true;
      case 'axe': this.takeAxe(); return true;
    }
    return false;
  }
  completeObjectiveStep() {
    this.squad.complete(STEPS[this.step].id);
    if (this.step < MARROW) this.city.complete(STEPS[this.step].id);
    else if (!this.powerOn) { this.fuelDelivered++; if (this.fuelDelivered >= FUEL_NEEDED) this.turnPowerOn(); }
    else if (this.chores.complete(STEPS[this.step].id)) { /* done there */ }
    else switch (STEPS[this.step].id) {
      case 'boss': this.superGone(1); break;
      case 'climb': this.reachedRefuge = true; break;
      case 'refuge': this.askForBattery(); break;
      case 'battery': this.items.add('battery'); break;
      case 'radio': this.items.add('battery'); this.useRadio(); break;
      case 'hunt': this.superGone(5); break;
      case 'gather': this.escorting = true; this.escort(true); break;
      case 'down': this.inLobby = true; for (const k of this.people) { k.put(...POSTS[k.id]); k.stay(); } break;
      case 'siege': this.siegeT = SIEGE.end; break;
      case 'final': if (!this.boss) this.lastFight(); this.hurtZombie(this.boss!, 1e9); break;
      case 'run': this.teleportPlayer(PLACES.bus.x, 0, PLACES.bus.z); break;
      default: this.acts.complete(STEPS[this.step].id);
    }
    this.advanceStory();
    return this.getState().objective;
  }
  killAllZombies(): number {
    let n = 0;
    for (const z of [...this.zombies]) if (z.state !== 'dead') { this.hurtZombie(z, 1e9); n++; }
    return n;
  }
  /** Step the simulation synchronously at 60 Hz (tests run faster than real time). */
  advance(seconds: number) {
    const n = Math.round(seconds * 60);
    for (let i = 0; i < n && this.phase === 'playing'; i++) this.update(1 / 60);
    return this.time;
  }
  /** Autopilot: walk the player along the nav path to (x,z), opening doors on the way. */
  botWalkTo(x: number, z: number): boolean {
    const p = this.player;
    const cost = (id: number) => { const d = this.level.doors[id]; return d.locked || d.barricaded ? Infinity : d.open ? 0 : 1; };
    const path = this.level.nav.findPath(p.x, p.z, x, z, cost);
    p.auto = path && path.length ? { path, i: 0 } : null;
    return !!p.auto;
  }
  private botDoors() {
    const p = this.player;
    for (const d of this.level.doors) if (!d.open && !d.locked && !d.barricaded && Math.hypot(d.x - p.x, d.z - p.z) < 1.4) this.setDoor(d, true);
  }
  holdInteract(seconds: number) { this.interactPress(); this.advance(seconds); this.eT = 1; this.interactRelease(); }
}
