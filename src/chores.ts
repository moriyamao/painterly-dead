import * as THREE from 'three';
import type { Game } from './game';
import type { Use } from './acts';
import type { Box } from './nav';
import type { ZType } from './zombies';
import { DEPOT, HARBOUR, floorAt } from './floors';
import { boxGeo, mat } from './materials';
import { STEPS, up, type Item } from './story';
import type { Spot } from './areas/spots';

/**
 * The jobs between the big moments of Acts 2 to 5: something is in the way, something is needed for it, and doing it changes the place.
 * What is done follows from the step the story is at, so a save holds nothing extra. Only a job half done at a checkpoint starts again.
 */
const TOP = 3, HALL = 2, LOBBY = 0;
/** Where things lie: storey, x, z, height. */
export const CHORE_PICKUPS: [Item, number, number, number, number][] = [
  ['cable', TOP, 37.15, 31.58, 0.92], ['pills', HALL, 19.5, 24, 0.86],
  ['jerry', DEPOT, 21.6, -35.2, 0.98], ['gatekey', DEPOT, 8, 68.5, 1.06],
  ['cartridge', HARBOUR, 48.9, -26.2, 0.3], ['dockkey', HARBOUR, 38.1, 42.65, 0.95],
];
/** Where a job is done. */
export const CHORE_AT = {
  aerial: [15.5, 8.5] as Spot, corridor: [32, 15.8] as Spot, stairs: [34.6, 12.6] as Spot, window: [37.4, 14] as Spot,
  pump: [19.8, 5.3] as Spot, tank: [13.4, 9.7] as Spot, lock: [37.3, 11] as Spot, dock: [23, -9.8] as Spot, rope: [27.25, -32] as Spot,
};
const at = (id: string) => STEPS.findIndex((k) => k.id === id);
/** Who comes to look when a step begins, never in plain sight. */
const SENT: Record<string, [ZType, number, number, number][]> = {
  aerial: [['walker', TOP, 28, 20], ['runner', TOP, 9, 20]],
  pour: [['walker', DEPOT, 33, 18], ['walker', DEPOT, 6, 18], ['runner', DEPOT, 35, 6]],
  lock: [['walker', DEPOT, 18, 61], ['walker', DEPOT, 32, 69], ['listener', DEPOT, 5, 60]],
  cartridge: [['walker', HARBOUR, 47, 31], ['walker', HARBOUR, 42, 46], ['drowned', HARBOUR, 45.8, -28]],
  dockgate: [['walker', HARBOUR, 9, 17.8], ['runner', HARBOUR, 14, 27.2], ['dog', HARBOUR, 9, 9.2]],
};
/** What is said as a step begins. */
const SAID: Record<string, string> = {
  aerial: 'The radio works, but all you get is noise. Somebody has pulled out the cable that ran to the window in the big hall.',
  pills: 'Mr. Okafor: "Wait, my friend, my heart pills. I left them across the landing in 3A, and there are a lot of stairs."',
  down: 'Mr. Okafor: "Thank you. Grace always puts these in my shirt pocket, so I never learned where they go."',
  brace: 'Ines: "They can get to us from the corridor and from the stairs. Help us block both of them before we call the bus."',
  flash: 'Theo: "Nena said to flash a light at the window when we\'re ready. Everything else is going to see it too, though."',
  siege: 'The bus flashes its lights twice, out past the park. Then glass breaks at the far end of the corridor.',
  diesel: 'Nena: "The can\'s in the fuel store, on the other side of the bus yard. The pump works by hand, but it\'s really loud, so be quick."',
  pour: 'Nena: "That\'s plenty. The tank\'s on the side of the bus facing the pump."',
  fuse: 'Nena: "She\'s full! Now we just need that fuse for the gate. Try the workshop."',
  lock: 'Nena: "It has power! Now there\'s just the padlock. The key is in the office where they send the buses out. Take the side door in the control room and follow the blue line on the floor."',
  cartridge: 'Ines: "I can\'t... Okay. Okay, we have to go." Theo: "The flare gun\'s empty. There\'s a sign for the fish pier over there, and fishermen always have flares in their boats. Let\'s go look."',
  dockgate: 'Theo: "That fits. But the gate to the dock is locked, and this sign says whoever drives the white forklift has the key. It must be in the fish market."',
  beacon: 'Nena: "It\'s open! Everybody onto the dock, and somebody get to that tower!"',
};

export class Chores {
  /** Jobs finished since this step, or this game, began. */
  readonly did = new Set<string>();
  private wire = new THREE.Group(); private padlock = new THREE.Group(); private shut = new THREE.Group(); private open = new THREE.Group(); private rope = new THREE.Group();
  private barriers: Record<'corridor' | 'stairs', { mesh: THREE.Group; box: Box; on: boolean }>;
  private dock: { box: Box; on: boolean };

  constructor(private g: Game, scene: THREE.Scene) {
    const put = (o: THREE.Object3D, w: number, h: number, d: number, color: number, x: number, y: number, z: number, glow = 0.1) => { const m = new THREE.Mesh(boxGeo(w, h, d), mat(color, 'grunge', color, glow)); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; o.add(m); return m; };
    const place = (o: THREE.Object3D, storey: number, [x, z]: Spot) => { const q = up(storey, x, z); o.position.set(q.x, 0, q.z); o.visible = false; scene.add(o); };
    // The cable in the hall: in at the window, along the wall and off towards the door.
    put(this.wire, 0.05, 0.9, 0.05, 0x1c1d1e, 0.7, 0.5, -0.4); put(this.wire, 2.6, 0.05, 0.05, 0x1c1d1e, 2, 0.08, -0.4); put(this.wire, 0.2, 0.26, 0.08, 0x8f999c, 0.7, 1.05, -0.42, 0.2); put(this.wire, 0.08, 0.08, 0.1, 0xb87a2c, 0.7, 0.98, -0.38, 0.4);
    place(this.wire, TOP, CHORE_AT.aerial);
    const barrier = (spot: Spot, along: 'x' | 'z') => {
      const mesh = new THREE.Group(), body = new THREE.Group(), [x, z] = spot, w = along === 'x' ? 1 : 0.36, d = along === 'x' ? 0.36 : 1;
      for (const s of [-0.75, 0.75]) for (const t of [-0.22, 0.22]) put(body, 0.08, 0.95, 0.08, 0x5c4326, s, 0.46, t).rotation.x = -t * 1.1;
      for (const [y, tilt, c] of [[0.24, 0.02, 0x8f6636], [0.52, -0.03, 0xa87a44], [0.82, 0.015, 0x8f6636]] as const) put(body, 2, 0.2, 0.05, c, 0, y, -0.2).rotation.z = tilt;
      put(body, 1.7, 0.05, 0.44, 0x6b4d2c, 0, 0.95, 0);
      if (along === 'z') body.rotation.y = Math.PI / 2; mesh.add(body); place(mesh, LOBBY, spot);
      return { mesh, on: false, box: { minX: x - w, maxX: x + w, minY: 0, maxY: 0.95, minZ: z - d, maxZ: z + d } };
    };
    this.barriers = { corridor: barrier(CHORE_AT.corridor, 'x'), stairs: barrier(CHORE_AT.stairs, 'z') };
    put(this.padlock, 0.1, 0.2, 0.18, 0xb98a2e, 0.4, 0.42, 0, 0.5); for (const s of [-1, 1]) put(this.padlock, 0.06, 0.07, 0.7, 0x8f999c, 0.42, 0.56, s * 0.36, 0.3).rotation.x = s * 0.25;
    place(this.padlock, DEPOT, CHORE_AT.lock);
    // The gate across the foot of the jetty, shut, and its two leaves folded back along the rails.
    const leaf = (o: THREE.Object3D, w: number) => { for (const y of [0.12, 1.15, 2.2]) put(o, w, 0.08, 0.06, 0x7f8a8c, 0, y, 0); for (let i = 0; i <= 12; i++) put(o, i % 12 ? 0.03 : 0.09, 2.2, 0.04, i % 12 ? 0x5f696c : 0xb8902e, -w / 2 + (w * i) / 12, 1.12, 0); };
    const z = -10.2, mid = up(HARBOUR, 23, z);
    for (const s of [-1, 1]) { const a = new THREE.Group(), b = new THREE.Group(); leaf(a, 4.75); a.position.x = s * 2.4; this.shut.add(a); leaf(b, 4.75); b.rotation.y = Math.PI / 2; b.position.set(s * 4.72, 0, -2.5); this.open.add(b); }
    put(this.shut, 0.3, 0.24, 0.14, 0xb98a2e, 0, 1.1, 0.06, 0.5);
    for (const o of [this.shut, this.open]) { o.position.set(mid.x, 0, mid.z); scene.add(o); }
    this.dock = { on: false, box: { minX: mid.x - 5, maxX: mid.x + 5, minY: 0, maxY: 2.3, minZ: z - 0.12, maxZ: z + 0.12 } };
    // The ferry's rope, round the last post on the jetty.
    for (const y of [0.3, 0.38, 0.46]) put(this.rope, 0.46, 0.06, 0.46, 0xc2a878, 0, y, 0, 0.25); const line = put(this.rope, 0.06, 0.06, 2.6, 0xc2a878, -0.2, 0.42, -1.3, 0.25); line.rotation.x = -0.04; place(this.rope, HARBOUR, CHORE_AT.rope);
    if (!g.waveMode) this.block(this.dock, true); this.show();
  }

  private get id() { return STEPS[this.g.step].id; }
  private block(k: { box: Box; on: boolean }, on: boolean) {
    if (k.on === on) return; k.on = on; const { level } = this.g;
    if (on) level.colliders.push(k.box); else level.colliders.splice(level.colliders.indexOf(k.box), 1);
    level.nav.build(level.colliders, level.doors);
  }
  /** Everything drawn as this step has it. */
  private show() {
    const n = this.g.step, has = (id: string) => n > at(id) || this.did.has(id);
    this.wire.visible = has('aerial');
    for (const k of ['corridor', 'stairs'] as const) { const b = this.barriers[k], on = (n > at('brace') || this.did.has(k)) && n < at('final'); b.mesh.visible = on; this.block(b, on); }
    this.padlock.visible = !has('lock');
    const open = has('dockgate'); this.shut.visible = !open; this.open.visible = open; if (!this.g.waveMode) this.block(this.dock, !open);
    this.rope.visible = this.did.has('rope') || n >= at('done');
  }

  /** A step begins, or a run goes on at it. */
  enter(id: string, resumed = false) {
    this.show(); if (resumed) return;
    // Mr. Pruitt does not go round things.
    if (id === 'final') for (const k of ['corridor', 'stairs'] as const) { const [x, z] = CHORE_AT[k]; this.g.vfx.dust(x, 0.5, z, 16); this.g.audio.crash(x, z); }
    if (SAID[id]) this.g.say(SAID[id], 7);
    if (SENT[id]) this.g.rouse(SENT[id].map(([type, storey, x, z]) => { const q = up(storey, x, z); return [type, q.x, q.z] as const; }));
  }

  /** The first time the can is carried back across the yard, something puts its weight on the roof of the empty bus on the right. Nothing is there. */
  private roofT = -1;
  tick(dt: number) {
    const g = this.g, sheet = g.level.busRoof; if (!sheet || this.roofT > 1) return;
    if (this.roofT < 0) {
      if (this.id !== 'diesel' || !g.items.has('jerry')) return;
      const q = up(DEPOT, 21.6, -14.6), p = g.player; if (p.z < q.z || p.z > q.z + 9 || Math.abs(p.x - q.x) > 5) return;
      this.roofT = 0; g.audio.crash(up(DEPOT, 15.6, 0).x, -9); g.vfx.dust(up(DEPOT, 15.6, 0).x, 2.7, -9, 14);
    }
    this.roofT += dt; const t = Math.min(1, this.roofT), ring = Math.exp(-t * 7) * Math.cos(t * 34);
    sheet.position.y = 2.53 - 0.05 * Math.min(1, t * 9) + 0.09 * ring * Math.min(1, t * 20); sheet.rotation.set(0.05 * Math.min(1, t * 9), 0, -0.045 * Math.min(1, t * 9) + 0.03 * ring);
  }

  private hookT = 1.5; private passed = false;
  /**
   * On the way to the orange boat a loose hook knocks against the workboat behind you, two taps every few seconds.
   * With the flare in hand it has stopped, and somebody walks past the opening under the stern.
   */
  update(dt: number) {
    const g = this.g, id = this.id; if (id !== 'cartridge' && id !== 'dockgate') return;
    const p = g.player, a = up(HARBOUR, 40, -4); if (p.x < a.x) return;
    if (id === 'cartridge') { if (p.z < a.z && !g.items.has('cartridge') && (this.hookT -= dt) <= 0) { const h = up(HARBOUR, 47.4, 0.1); this.hookT = 3.6 + g.rnd() * 2.2; g.audio.clink(h.x, h.z); g.audio.clink(h.x, h.z, 0.42); } return; }
    if (this.passed || p.z < a.z - 5 || p.z > a.z + 14) return;
    this.passed = true; const s = up(HARBOUR, 50.6, 22.6), z = g.zombies.find((z) => z.type === 'runner' && z.state === 'wander' && Math.hypot(z.x - s.x, z.z - s.z) < 16);
    z?.investigate(s.x - 4, s.z);
  }

  private finish(id: string) { this.did.add(id); this.show(); }
  private use: Use = { x: 0, z: 0, prompt: '', run: () => {} };
  /** What there is to do here, if the player stands at it. */
  near(): Use | null {
    const g = this.g, id = this.id, u = this.use, A = CHORE_AT;
    const set = (storey: number, spot: Spot, prompt: string, run: (x: number, z: number) => void, reach = 2.1) => {
      const q = up(storey, ...spot); if (Math.hypot(q.x - g.player.x, q.z - g.player.z) > reach || floorAt(q.x, q.z) !== floorAt(g.player.x, g.player.z)) return null;
      u.x = q.x; u.z = q.z; u.prompt = prompt; u.run = () => run(q.x, q.z); return u;
    };
    const has = (item: Item) => g.items.has(item), RADIO: Spot = [3.1, 24.8];
    switch (id) {
      case 'plug': return set(TOP, RADIO, 'E   Connect the battery', () => { this.finish('plug'); g.audio.powerUp(); }, 2);
      case 'aerial': return set(TOP, RADIO, 'Only noise. It needs its cable', () => {}, 2)
        ?? set(TOP, A.aerial, has('cable') ? 'E   Put the new cable in' : 'The cable is missing', (x, z) => { if (!has('cable')) return; this.finish('aerial'); g.audio.click(); g.vfx.generatorSparks(x, z); g.emitNoise(x, z, 16, true); });
      case 'brace': for (const [k, name] of [['corridor', 'corridor'], ['stairs', 'stairs']] as const) {
        if (this.did.has(k)) continue;
        const it = set(LOBBY, A[k], `E   Block the way from the ${name}`, (x, z) => { this.did.add(k); g.audio.bang(x, z); g.vfx.dust(x, 0.3, z, 8); this.stepAside(k); this.show(); }); if (it) return it;
      } return null;
      case 'flash': return set(LOBBY, A.window, 'E   Flash your light at the window', () => { this.finish('flash'); g.audio.click(); });
      case 'diesel': return set(DEPOT, A.pump, has('jerry') ? 'E   Fill the can' : 'You need something to put the fuel in', (x, z) => { if (!has('jerry')) return; this.finish('diesel'); g.audio.gush(x, z); g.audio.chain(x, z); g.emitNoise(x, z, 30, true); });
      case 'pour': return set(DEPOT, A.tank, 'E   Pour the fuel in', (x, z) => { this.finish('pour'); g.audio.gush(x, z); });
      case 'lock': return set(DEPOT, A.lock, has('gatekey') ? 'E   Unlock the gate' : 'It needs a key', (x, z) => { if (!has('gatekey')) return; this.finish('lock'); g.audio.chain(x, z); });
      case 'harbour': case 'goodbye': case 'cartridge': return set(HARBOUR, A.dock, 'Locked', () => {});
      case 'dockgate': return set(HARBOUR, A.dock, has('dockkey') ? 'E   Unlock the gate' : 'It needs a key', (x, z) => { if (!has('dockkey')) return; this.finish('dockgate'); g.audio.chain(x, z); g.audio.door(x, z); g.emitNoise(x, z, 24, true); });
      case 'ferry': return g.acts.docked && !this.did.has('rope') ? set(HARBOUR, A.rope, 'E   Tie the rope', (x, z) => { this.finish('rope'); g.audio.chain(x, z); g.say('Nena: "Got it! Everybody on, come on!"', 4); }) : null;
    }
    return null;
  }
  /** Nobody ends up inside a barrier. */
  private stepAside(k: 'corridor' | 'stairs') {
    const g = this.g, b = this.barriers[k].box, all: { x: number; z: number }[] = [g.player, ...g.people, ...g.zombies];
    for (const o of all) if (o.x > b.minX - 0.4 && o.x < b.maxX + 0.4 && o.z > b.minZ - 0.4 && o.z < b.maxZ + 0.4) { if (k === 'corridor') o.z = b.minZ - 0.45; else o.x = b.minX - 0.45; }
  }
  get tied() { return this.rope.visible; }
  /** Both ways into the lobby are blocked. */
  get braced() { return this.did.has('corridor') && this.did.has('stairs'); }

  /** For tests: do what this step asks. */
  complete(id: string): boolean {
    const need: Partial<Record<string, Item>> = { aerial: 'cable', pills: 'pills', diesel: 'jerry', lock: 'gatekey', cartridge: 'cartridge', dockgate: 'dockkey' };
    if (id === 'ferry') { this.finish('rope'); return false; }
    if (!need[id] && !['plug', 'brace', 'flash', 'pour'].includes(id)) return false;
    if (need[id]) this.g.items.add(need[id]!);
    if (id === 'brace') for (const k of ['corridor', 'stairs'] as const) { this.did.add(k); this.stepAside(k); }
    this.finish(id); return true;
  }
}
