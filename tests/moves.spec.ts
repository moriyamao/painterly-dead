import { expect, test, type Page } from '@playwright/test';

async function boot(page: Page) {
  const errors: string[] = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('/?test=1&preset=low');
  await page.waitForFunction(() => !!window.__game);
  // An empty flat world with the player at (20, 20) looking at -z.
  await page.evaluate(async () => {
    const { Game } = await import('/src/game.ts');
    let one: any = null;
    (window as any).yard = () => {
      const g = one ??= new Game();
      for (const z of g.zombies) g.scene.remove(z.group);
      for (const list of [g.zombies, g.pickups, g.people, g.level.colliders, g.level.doors, g.moves.fires, g.moves.flasks]) list.length = 0;
      g.level.nav.doorAt.fill(-1); g.level.nav.blocked.fill(0); g.level.nav.pieced = false;
      g.phase = 'playing'; g.talk = g.note = null; g.message = ''; g.kills = 0; g.wantFire = false; g.items.clear();
      g.moves.stop(); g.moves.scorch = 0;
      Object.assign(g.player, { hasShotgun: false, hasAxe: false, weapon: 'pistol', tube: 0, shells: 0, mag: 12, reserve: 24, fireCd: 0, reloadT: 0, swingT: 0, dodgeT: 0, dodgeCd: 0,
        stamina: 100, staminaDelay: 0, exhausted: false, health: 100, dead: false, god: false, bottles: 0, bandages: 0, keys: {}, vx: 0, vz: 0, auto: null });
      g.teleportPlayer(20, 0, 20); g.lookAt(20, 10, 1.65);
      return g;
    };
    /** Somebody `dist` ahead who stands still, hunting unless told otherwise, and looking at the player. */
    (window as any).put = (g: any, type: string, dist: number, x = 20, state = 'chase') => {
      const z = g.spawnZombie(type, x, 20 - dist);
      z.state = state; z.yaw = state === 'wander' ? Math.PI : 0; z.speed = 0; z.wanderT = 99;
      return z;
    };
  });
  return errors;
}

test('a kick hits everybody in the fan, throws them back and costs stamina', async ({ page }) => {
  const errors = await boot(page);
  const r = await page.evaluate(() => {
    const { yard, put } = window as any, out: any = {};
    const back = (type: string, x = 20, dist = 1.3) => {
      const g = yard(), z = put(g, type, dist, x), hp = z.hp, at = [z.x, z.z];
      g.moves.kick(); g.advance(0.2); const early = z.hp;
      g.advance(0.1); const state = z.state;
      z.dps = 0; g.advance(0.25);
      return { lost: hp - z.hp, early: hp - early, moved: Math.round(Math.hypot(z.x - at[0], z.z - at[1]) * 100) / 100, state };
    };
    for (const type of ['walker', 'runner', 'brute', 'boss']) out[type] = back(type);
    out.side = back('walker', 20.95, 1); out.behind = back('walker', 20, -1.2); out.far = back('walker', 20, 2.4);
    const g = yard(), a = put(g, 'walker', 1.2, 19.6), b = put(g, 'walker', 1.2, 20.4);
    out.first = g.moves.kick(); out.again = g.moves.kick(); out.stamina = Math.round(g.player.stamina);
    g.advance(0.3); out.both = [a.hp, b.hp];
    g.advance(0.5); g.player.stamina = 19; out.tired = g.moves.kick();
    const w = yard(), v = put(w, 'walker', 1.3);
    w.level.colliders.push({ minX: 10, maxX: 30, minY: 0, maxY: 3, minZ: 18.1, maxZ: 18.2 });
    w.moves.kick(); w.advance(0.5); out.stopped = v.z;
    // Charging, he takes the blow and keeps coming.
    const c = yard(), big = put(c, 'boss', 1.6); big.state = 'charge'; big.chargeDx = 0; big.chargeDz = 0.001; big.stateT = -9;
    c.setGodMode(true); c.moves.kick(); big.stateT = 0; c.advance(0.2); big.state = 'charge'; c.advance(0.06); out.charge = [big.hp < big.maxHp, big.state !== 'stagger'];
    return out;
  });
  expect(r.walker).toMatchObject({ lost: 12, early: 0, state: 'stagger' });
  expect(r.walker.moved).toBeCloseTo(1.2, 1);
  expect(r.runner.moved).toBeCloseTo(1.2, 1);
  expect(r.brute.moved).toBeCloseTo(0.6, 1);
  expect(r.boss.lost).toBe(12); expect(r.boss.moved).toBeLessThan(0.2); expect(r.boss.state).not.toBe('stagger');
  expect(r.side.lost).toBe(12); expect(r.behind.lost).toBe(0); expect(r.far.lost).toBe(0);
  expect([r.first, r.again, r.stamina, r.both, r.tired]).toEqual([true, false, 80, [88, 88], false]);
  expect(r.stopped).toBeGreaterThan(18.5);
  expect(r.charge).toEqual([true, true]);
  expect(errors).toEqual([]);
});

test('a kick opens a shut door, but not a locked or boarded one', async ({ page }) => {
  await boot(page);
  const r = await page.evaluate(() => {
    const g = window.__game, out: any = {};
    g.start(); g.killAllZombies(); g.setGodMode(true);
    const door = (n: string) => g.getState().doors.find((d: any) => d.name === n);
    const at = (n: string, side: number) => { const d = door(n); g.advance(1); g.teleportPlayer(d.x, 0, d.z + side); g.lookAt(d.x, d.z); g.kick(); g.advance(0.4); return door(n).open; };
    g.setDoor('room1', false); g.setDoor('room2', false);
    out.shut = at('room1', -1); out.exit = at('exit', 1);
    g.barricadeDoor('room2'); out.boarded = at('room2', -1);
    return out;
  });
  expect(r).toEqual({ shut: true, exit: false, boarded: false });
});

test('a dodge covers 2.6 m the way the keys point, is safe at first, and never crosses a wall', async ({ page }) => {
  const errors = await boot(page);
  const r = await page.evaluate(() => {
    const { yard } = window as any, out: any = {}, two = (v: number) => Math.round(v * 100) / 100;
    const go = (keys: object, box?: object) => {
      const g = yard(), p = g.player;
      if (box) g.level.colliders.push(box);
      p.keys = keys; const ok = g.moves.dodge(); p.keys = {};
      g.advance(0.28);
      return { ok, x: two(p.x - 20), z: two(p.z - 20) };
    };
    out.still = go({}); out.left = go({ KeyA: true }); out.ahead = go({ KeyW: true });
    out.wall = go({}, { minX: 10, maxX: 30, minY: 0, maxY: 3, minZ: 20.9, maxZ: 20.95 });
    const g = yard(), p = g.player;
    g.moves.dodge(); g.damagePlayer(30); out.safe = p.health;
    g.advance(0.2); g.damagePlayer(30); out.late = p.health;
    g.advance(0.05); g.damagePlayer(30); out.hit = p.health;
    out.soon = g.moves.dodge(); g.advance(0.6); out.later = g.moves.dodge();
    const t = yard(); t.player.stamina = 24; out.tired = t.moves.dodge();
    // The view tips over and comes back level, unless motion is reduced.
    const roll = (on: boolean) => { const g = yard(); g.player.shake = 0; g.player.tiltEnabled = on; g.player.keys = { KeyD: true }; g.moves.dodge(); g.advance(0.14); const mid = g.player.camera.rotation.z; g.player.keys = {}; g.advance(0.3); return [two(mid), two(g.player.camera.rotation.z)]; };
    out.roll = roll(true); out.level = roll(false);
    return out;
  });
  expect(r.still.ok).toBe(true);
  expect(r.still.x).toBeCloseTo(0, 1); expect(r.still.z).toBeCloseTo(2.6, 1);
  expect(r.left.x).toBeCloseTo(-2.6, 1); expect(r.ahead.z).toBeCloseTo(-2.6, 1);
  expect(r.wall.z).toBeLessThanOrEqual(0.56);
  expect([r.safe, r.late, r.hit]).toEqual([100, 100, 70]);
  expect([r.soon, r.later, r.tired]).toEqual([false, true, false]);
  expect(Math.abs(r.roll[0])).toBeGreaterThan(0.03); expect(r.roll[1]).toBeCloseTo(0, 2);
  expect(r.level).toEqual([0, 0]);
  expect(errors).toEqual([]);
});

test('dodging over a stair landing arrives on the next floor and nowhere else', async ({ page }) => {
  await boot(page);
  const r = await page.evaluate(() => {
    const g = window.__game;
    g.start(); g.killAllZombies(); g.setGodMode(true);
    const at = (x: number, z: number, to: number) => { g.advance(1); g.teleportPlayer(x, 0, z); g.lookAt(x + to, z); g.advance(0.02); const y = g.getState().player.y; const q = g.dodge(); g.advance(0.4); const s = g.getState(); return { q, x: s.player.x, z: s.player.z, storey: s.storey, step: Math.abs(s.player.y - y) }; };
    // Looking away from the middle line, so that the step back goes over it: up from the west lane, down from the east one.
    return { up: at(90 + 35.3, 5, -5), down: at(90 + 36.8, 45, 5) };
  });
  expect(r.up).toMatchObject({ q: true, storey: 2 });
  expect(r.up.x).toBeGreaterThan(126); expect(r.up.x).toBeLessThan(128); expect(r.up.z).toBeCloseTo(45, 0);
  expect(r.down).toMatchObject({ q: true, storey: 1 });
  expect(r.down.x).toBeGreaterThan(124); expect(r.down.x).toBeLessThan(126); expect(r.down.z).toBeCloseTo(5, 0);
});

test('a fire bottle breaks on what it meets, burns for six seconds and hurts both sides', async ({ page }) => {
  const errors = await boot(page);
  const r = await page.evaluate(() => {
    const { yard, put } = window as any, out: any = {};
    let g = yard(); out.none = [g.moves.throwBottle(), g.message];
    for (let i = 0; i < 6; i++) g.giveItem('bottle');
    out.max = g.player.bottles;
    const lights = () => { let n = 0; g.scene.traverse((o: any) => { if (o.isLight) n++; }); return n; };
    const before = lights();
    out.thrown = g.moves.throwBottle(); g.advance(0.5); out.held = g.player.bottles; g.advance(0.1); out.left = g.player.bottles;
    let t = 0; while (!g.moves.fires.length && t < 3) { g.advance(1 / 60); t += 1 / 60; }
    out.range = 20 - g.moves.fires[0].z; out.lights = lights() - before;
    g.advance(5.8); out.burning = g.moves.fires.length; g.advance(0.3); out.out = g.moves.fires.length;
    // On a zombie in the way, and on a wall just in front.
    const land = (f: (g: any) => void) => { const g = yard(); g.setGodMode(true); f(g); g.player.bottles = 1; g.moves.throwBottle(); g.advance(1.6); return 20 - g.moves.fires[0].z; };
    out.body = land((g) => put(g, 'brute', 3)); out.wall = land((g) => g.level.colliders.push({ minX: 10, maxX: 30, minY: 0, maxY: 3, minZ: 19, maxZ: 19.1 }));
    // Two seconds in the flames each. The big one takes a third, and backs off at his limit instead of dying.
    const burn = (type: string, s: number, hp = 0) => { const g = yard(), z = put(g, type, 6); z.type === 'boss' && (z.least = 300); if (hp) z.hp = hp; const was = z.hp; g.setGodMode(true); g.moves.smash(z.x, 0, z.z); g.advance(s); const lost = was - z.hp; return { lost, state: z.state, kills: g.kills }; };
    out.walker = burn('walker', 2.05); out.dead = burn('walker', 6); out.boss = burn('boss', 2.05); out.least = burn('boss', 3, 305);
    g = yard(); const z = put(g, 'brute', 6); g.moves.smash(z.x, 0, z.z); g.advance(0.3); z.x = 28; g.advance(1.8); out.alight = z.burnT > 0; g.advance(0.4); out.gone = z.burnT > 0; const hp = z.hp; g.advance(2); out.over = hp - z.hp;
    g = yard(); g.moves.smash(20, 0, 20); g.advance(2.05); out.me = g.player.health;
    g = yard(); g.level.colliders.push({ minX: 10, maxX: 30, minY: 0, maxY: 3, minZ: 19.2, maxZ: 19.3 }); g.moves.smash(20, 0, 18.9); g.advance(2); out.shielded = g.player.health; out.spots = g.moves.fires[0].spots.every((s: any) => s.z < 19.3);
    // Heard a long way off.
    g = yard(); const far = put(g, 'walker', 15, 20, 'wander'); far.x = 34; g.moves.smash(20, 0, 14); out.heard = far.state;
    return out;
  });
  expect(r.none).toEqual([false, 'No fire bottles.']);
  expect([r.max, r.thrown, r.held, r.left]).toEqual([4, true, 4, 3]);
  expect(r.range).toBeGreaterThan(6); expect(r.range).toBeLessThan(13);
  expect(r.lights).toBe(0);
  expect([r.burning, r.out]).toEqual([1, 0]);
  expect(r.body).toBeGreaterThan(2.2); expect(r.body).toBeLessThan(3);
  expect(r.wall).toBeLessThan(0.95);
  expect(r.walker.lost).toBe(44); expect(r.dead).toMatchObject({ state: 'dead', kills: 1 });
  expect(r.boss.lost).toBeCloseTo(44 / 3, 4);
  expect(r.least.lost).toBe(5); expect(r.least.kills).toBe(0);
  expect([r.alight, r.gone, r.over]).toEqual([true, false, 0]);
  expect(r.me).toBe(80); expect(r.shielded).toBe(100); expect(r.spots).toBe(true);
  expect(r.heard).toBe('investigate');
  expect(errors).toEqual([]);
});

test('a bandage takes 2.2 s, heals 35, and is kept if anything breaks it off', async ({ page }) => {
  const errors = await boot(page);
  const r = await page.evaluate(() => {
    const { yard } = window as any, out: any = {};
    const start = (hp = 40) => { const g = yard(); for (let i = 0; i < 5; i++) g.giveItem('bandage'); g.player.health = hp; g.ok = g.moves.bandage(); return g; };
    let g = yard(); g.player.health = 50; out.none = [g.moves.bandage(), g.message];
    g = start(100); out.well = [g.ok, g.player.bandages];
    g = start(); g.advance(2.1); out.early = [g.player.health, g.player.bandages]; g.advance(0.2); out.done = [g.player.health, g.player.bandages, g.player.act];
    g = start(90); g.advance(2.3); out.cap = g.player.health;
    g = start(); g.advance(1); g.damagePlayer(5); g.advance(2); out.hurt = [g.player.health, g.player.bandages];
    g = start(); g.advance(1); out.fired = g.attack(); g.advance(2); out.shot = [g.player.health, g.player.bandages];
    g = start(); g.advance(1); g.moves.kick(); g.advance(2); out.kicked = [g.player.health, g.player.bandages];
    g = start(); g.player.keys = { KeyW: true, ShiftLeft: true }; g.advance(1); out.slow = 20 - g.player.z;
    return out;
  });
  expect(r.none).toEqual([false, 'No bandages.']);
  expect(r.well).toEqual([false, 3]);
  expect(r.early).toEqual([40, 3]); expect(r.done).toEqual([75, 2, null]);
  expect(r.cap).toBe(100);
  expect(r.hurt).toEqual([35, 3]); expect(r.fired).toBe(true); expect(r.shot).toEqual([40, 3]); expect(r.kicked).toEqual([40, 3]);
  expect(r.slow).toBeGreaterThan(1.5); expect(r.slow).toBeLessThan(2.6);
  expect(errors).toEqual([]);
});

test('the axe has to be found, takes its time and fells two at once', async ({ page }) => {
  const errors = await boot(page);
  const r = await page.evaluate(() => {
    const { yard, put } = window as any, out: any = {}, g = yard(), p = g.player;
    g.switchWeapon('axe'); out.unowned = p.weapon;
    const cycle = () => [0, 1, 2, 3].map(() => { g.cycleWeapon(); return p.weapon; });
    out.before = cycle(); g.addPickup('axe', 20, 20); g.advance(0.05); out.now = [p.weapon, g.feed.map((f: any) => f.text).join()];
    g.switchWeapon('pipe'); out.after = cycle(); g.switchWeapon('axe');
    const zs = [put(g, 'walker', 1.6), put(g, 'walker', 1.7, 20.8), put(g, 'walker', 1.9, 19.2)]; for (const z of zs) z.dps = 0;
    out.swing = g.attack(); out.again = g.attack(); out.stamina = Math.round(p.stamina);
    g.advance(0.42); out.early = zs.map((z) => z.hp); g.advance(0.06); out.hit = zs.map((z) => z.hp);
    g.advance(0.4); out.still = g.attack(); g.advance(0.2); p.stamina = 21; out.tired = g.attack();
    return out;
  });
  expect(r.unowned).toBe('pistol');
  expect(r.before).toEqual(['pipe', 'pistol', 'pipe', 'pistol']);
  expect(r.now[0]).toBe('axe'); expect(r.now[1]).toContain('Fire axe');
  expect(r.after).toEqual(['pistol', 'axe', 'pipe', 'pistol']);
  expect([r.swing, r.again, r.stamina]).toEqual([true, false, 78]);
  expect(r.early).toEqual([100, 100, 100]); expect(r.hit).toEqual([30, 30, 100]);
  expect([r.still, r.tired]).toEqual([false, false]);
  expect(errors).toEqual([]);
});

test('E from behind takes down a zombie that has not noticed, and nobody hears', async ({ page }) => {
  const errors = await boot(page);
  const r = await page.evaluate(() => {
    const { yard, put } = window as any, out: any = {};
    const look = (type: string, dist: number, f: (z: any, g: any) => void = () => {}) => { const g = yard(), z = put(g, type, dist, 20, 'wander'); f(z, g); g.advance(0.12); return g.prompt; };
    out.ready = look('walker', 1.3); out.runner = look('runner', 1.3); out.far = look('walker', 1.8); out.brute = look('brute', 1.3);
    out.front = look('walker', 1.3, (z, g) => { z.yaw = 0; g.setGodMode(true); }); out.awake = look('walker', 1.3, (z) => { z.state = 'chase'; });
    out.wall = look('walker', 1.3, (_z, g) => g.level.colliders.push({ minX: 10, maxX: 30, minY: 0, maxY: 3, minZ: 19.2, maxZ: 19.25 }));
    const g = yard(), z = put(g, 'walker', 1.3, 20, 'wander'), other = put(g, 'walker', 5, 21, 'wander');
    g.advance(0.05); g.tap(); g.player.keys = { KeyW: true };
    g.advance(0.3); out.held = [g.player.act, z.state, g.player.z, g.attack(), g.moves.dodge()];
    g.advance(0.25); out.dead = z.state; g.player.keys = {}; g.advance(0.4); out.end = [g.player.act, g.kills, other.state];
    // A door straight ahead keeps E; one off to the side, or right behind him, does not.
    const door = (x: number, zx: number) => { const g = yard(), z = put(g, 'walker', 1.2, zx, 'wander'); g.level.doors.push({ id: 0, name: 'x', x, z: 18.2, open: false, openAmt: 0, locked: false, barricaded: false, axis: 'x', width: 1, planks: { visible: false }, box: { minX: x - 0.5, maxX: x + 0.5, minY: 0, maxY: 2, minZ: 18.1, maxZ: 18.3 } }); const t = g.findTarget(); g.level.doors.length = 0; return t?.kind; };
    out.door = door(20, 20.6); out.aside = door(21, 20);
    return out;
  });
  expect(r.ready).toBe('E   Take it down quietly'); expect(r.runner).toBe(r.ready);
  for (const k of ['far', 'brute', 'front', 'awake', 'wall']) expect(r[k], k).toBe('');
  expect(r.held).toEqual(['takedown', 'stagger', 20, false, false]);
  expect(r.dead).toBe('dead'); expect(r.end).toEqual([null, 1, 'wander']);
  expect([r.door, r.aside]).toEqual(['door', 'sneak']);
  expect(errors).toEqual([]);
});

test('nothing starts while dead, reading, talking or on another job; reloading gives way', async ({ page }) => {
  const errors = await boot(page);
  const r = await page.evaluate(() => {
    const { yard } = window as any, all = (g: any) => { g.player.health = Math.min(g.player.health, 50); g.player.bottles = g.player.bandages = 2; return ['kick', 'dodge', 'throwBottle', 'bandage'].map((k) => g.moves[k]()); };
    const out: any = {};
    let g = yard(); g.damagePlayer(500); g.player.health = 0; out.dead = all(g);
    g = yard(); g.note = { id: 'residents' }; out.note = all(g); g.note = null;
    g = yard(); g.talk = { done: false }; out.talk = all(g); g.talk = null;
    g = yard(); g.pause(); out.paused = all(g); g.resume();
    g = yard(); g.moves.kick(); out.kicking = all(g);
    g = yard(); g.player.weapon = 'pipe'; g.attack(); out.swinging = all(g).filter((_, i) => i !== 1);
    g = yard(); g.player.mag = 3; g.reload(); g.player.bottles = 1; out.threw = g.moves.throwBottle(); out.reload = g.player.reloadT; out.blocked = [g.attack(), g.reload()];
    g = yard(); g.player.mag = 3; g.reload(); g.moves.kick(); g.advance(2.4); out.loaded = g.player.mag;
    // A click during a kick is not lost.
    g = yard(); g.moves.kick(); g.wantFire = true; g.advance(0.3); out.waits = g.player.mag; g.advance(0.4); out.fires = g.player.mag;
    // Killed with a bandage half on.
    g = yard(); g.player.health = 20; g.player.bandages = 1; g.moves.bandage(); g.advance(0.5); g.damagePlayer(50); out.died = [g.player.act, g.player.bandages];
    return out;
  });
  const no = [false, false, false, false];
  for (const k of ['dead', 'note', 'talk', 'paused', 'kicking']) expect(r[k], k).toEqual(no);
  expect(r.swinging).toEqual([false, false, false]);
  expect([r.threw, r.reload, r.blocked]).toEqual([true, 0, [false, false]]);
  expect(r.loaded).toBe(12);
  expect([r.waits, r.fires]).toEqual([12, 11]);
  expect(r.died).toEqual([null, 1]);
  expect(errors).toEqual([]);
});

test('keys, the counts on screen and a talk that begins with a bandage half on', async ({ page }) => {
  const errors = await boot(page);
  const act = () => page.evaluate(() => { window.__game.advance(0.05); return window.__game.getState().player.act; });
  await page.evaluate(() => { const g = window.__game; g.start(); g.killAllZombies(); g.giveItem('bottle'); g.giveItem('bottle'); g.giveItem('bandage'); g.giveItem('axe'); g.switchWeapon('pistol'); g.damagePlayer(30); (window as any).__perf.draw(); });
  await expect(page.locator('#kit')).toHaveText('G  Bottles 2   ·   H  Bandages 1');
  await page.keyboard.press('KeyV'); expect(await act()).toBe('kick');
  await page.evaluate(() => window.__game.advance(1));
  await page.keyboard.press('KeyQ'); expect(await page.evaluate(() => window.__game.getState().player.dodging)).toBe(true);
  await page.evaluate(() => window.__game.advance(1));
  await page.keyboard.press('KeyG'); expect(await act()).toBe('throw');
  await page.evaluate(() => window.__game.advance(3));
  await page.keyboard.press('KeyH'); expect(await act()).toBe('wrap');
  await page.keyboard.press('Digit4'); expect(await page.evaluate(() => window.__game.getState().player.weapon)).toBe('axe');
  const r = await page.evaluate(async () => {
    const { Game } = await import('/src/game.ts');
    const g: any = new Game(); g.start(); g.zombies.length = 0;
    const who = g.people[0]; g.teleportPlayer(who.x + 1.2, 0, who.z); g.lookAt(who.x, who.z);
    g.player.health = 50; g.player.bandages = 1; g.moves.bandage(); g.advance(0.3);
    g.startTalk(who);
    const shown = [...g.player.hands.root.children, g.player.vmPistol].some((o: any) => o.visible);
    return [g.player.act, g.player.bandages, shown, g.moves.kick()];
  });
  expect(r).toEqual([null, 1, false, false]);
  expect(errors).toEqual([]);
});

test('bottles, bandages and the axe are saved; older saves load and nonsense is refused', async ({ page }) => {
  const errors = await boot(page);
  const r = await page.evaluate(async () => {
    const { Game } = await import('/src/game.ts');
    const { loadSave, storeSave } = await import('/src/story.ts');
    const g: any = new Game(), out: any = {};
    g.onCheckpoint = storeSave; g.start(); g.zombies.length = 0;
    g.saveCheckpoint(); out.plain = loadSave()!.player;
    const k = g.pickups.find((k: any) => k.type === 'bottle'); g.teleportPlayer(k.x, 0, k.z); g.advance(0.05); out.got = [k.taken, g.player.bottles, g.feed.map((f: any) => f.text).join()];
    g.giveItem('bottle'); g.giveItem('bandage'); g.giveItem('axe');
    g.saveCheckpoint();
    const back: any = new Game(); back.start(); back.restore(loadSave()!);
    out.back = [back.player.weapon, back.player.hasAxe, back.player.bottles, back.player.bandages, back.pickups.find((q: any) => q.type === 'bottle' && q.x === k.x).taken];
    const good = JSON.parse(localStorage.getItem('pd.save')!), ok = (player: object) => { localStorage.setItem('pd.save', JSON.stringify({ ...good, player: { ...good.player, ...player } })); return !!loadSave(); };
    out.good = ok({}); out.v = good.v;
    out.bad = [{ bottles: 5 }, { bottles: -1 }, { bottles: '2' }, { bandages: 4 }, { bandages: null }, { axe: false }, { axe: 1 }, { axe: undefined }].map(ok);
    localStorage.setItem('pd.save', JSON.stringify({ ...good, player: out.plain })); const old = loadSave();
    const early: any = new Game(); early.start(); early.restore(old!); out.old = [early.player.bottles, early.player.bandages, early.player.hasAxe];
    // Full hands leave things where they are.
    g.player.bottles = 4; g.addPickup('bottle', g.player.x, g.player.z); g.advance(0.05); out.full = [g.player.bottles, g.pickups.at(-1).taken];
    return out;
  });
  for (const k of ['bottles', 'bandages', 'axe']) expect(r.plain).not.toHaveProperty(k);
  expect(r.got.slice(0, 2)).toEqual([true, 1]);
  expect(r.back).toEqual(['axe', true, 2, 1, true]);
  expect([r.good, r.v]).toEqual([true, 3]);
  expect(r.bad).toEqual(Array(8).fill(false));
  expect(r.old).toEqual([0, 0, false]); expect(r.full).toEqual([4, false]);
  expect(errors).toEqual([]);
});

test('bindings saved before the new moves are kept, whatever they were', async ({ page }) => {
  const errors = await boot(page);
  const migrate = async (keys: string[]) => {
    await page.evaluate(async (keys) => { const { settings } = await import('/src/settings.ts'); localStorage.setItem('pd.settings', JSON.stringify({ ...settings, sens: 130, keys })); }, keys);
    await page.reload(); await page.waitForFunction(() => !!window.__game);
    return page.evaluate(async () => { const { settings, mapCode } = await import('/src/settings.ts'); return { sens: settings.sens, keys: settings.keys, q: mapCode('KeyQ'), four: mapCode('Digit4') }; });
  };
  const old = ['KeyW', 'KeyS', 'KeyA', 'KeyD', 'ShiftLeft', 'KeyC', 'Space', 'KeyE', 'KeyR', 'Digit1', 'Digit2', 'KeyF', 'Digit3'];
  expect((await migrate(old)).keys).toEqual([...old, 'KeyV', 'KeyQ', 'KeyG', 'KeyH', 'Digit4', 'KeyI', 'KeyX', 'Digit5', 'KeyT', 'KeyJ', 'KeyB', 'KeyN']);
  // Q was already Use and 4 the shotgun: they stay so, and the new moves go elsewhere.
  const mine = old.map((k) => k === 'KeyE' ? 'KeyQ' : k === 'Digit3' ? 'Digit4' : k), r = await migrate(mine);
  expect(r.sens).toBe(130); expect(r.keys.slice(0, 13)).toEqual(mine);
  expect(r.keys).toHaveLength(25); expect(new Set(r.keys).size).toBe(25);
  expect([r.q, r.four]).toEqual(['KeyE', 'Digit3']);
  expect(errors).toEqual([]);
});

test('waves trade a bottle and a bandage with the other supplies', async ({ page }) => {
  await boot(page);
  const r = await page.evaluate(async () => {
    const { Game } = await import('/src/game.ts');
    const g: any = new Game(true, 'normal'); g.phase = 'playing'; g.setGodMode(true);
    g.teleportPlayer(g.level.generator.x - 1.5, 0, g.level.generator.z);
    g.progress.credits = 3; g.tap();
    const got = [g.player.bottles, g.player.bandages, g.feed.map((f: any) => f.text).join()], found = g.pickups.filter((k: any) => k.type === 'bottle').length;
    g.player.health = 40; return { got, found, wrap: g.moves.bandage(), kick: (g.moves.interrupt(), g.moves.kick()) };
  });
  expect(r.got.slice(0, 2)).toEqual([1, 1]); expect(r.got[2]).toContain('+1 fire bottle');
  expect(r.found).toBeGreaterThan(0); expect(r.wrap).toBe(true); expect(r.kick).toBe(true);
});

test('everything new on the map can be reached and stands clear', async ({ page }) => {
  await boot(page);
  const r = await page.evaluate(async () => {
    const { Game } = await import('/src/game.ts');
    const [{ FLAT_PICKUPS }, { up }] = await Promise.all([import('/src/flats.ts' as string), import('/src/story.ts' as string)]);
    // What lies side by side in the three locked flats has its own test in flats.spec.ts.
    const theirs = Object.entries<any>(FLAT_PICKUPS).flatMap(([f, list]) => list.map(([, x, z]: any) => up(+f, x, z)));
    const g: any = new Game(), mine = g.pickups.filter((k: any) => k.x < 140 && !theirs.some((q: any) => Math.hypot(q.x - k.x, q.z - k.z) < 0.05)).filter((k: any) => k.type === 'bottle' || k.type === 'bandage');
    const bad = mine.filter((k: any) => g.level.nav.isBlocked(k.x, k.z) || !g.level.nav.findPath(-10, 20, k.x, k.z, () => 1)
      || g.pickups.some((o: any) => o !== k && Math.hypot(o.x - k.x, o.z - k.z) < 1.6) || g.level.doors.some((d: any) => Math.hypot(d.x - k.x, d.z - k.z) < 1.5)
      || g.level.colliders.some((b: any) => b.minY < 1.5 && b.maxY > 0.25 && k.x > b.minX - 0.35 && k.x < b.maxX + 0.35 && k.z > b.minZ - 0.35 && k.z < b.maxZ + 0.35));
    return { bottles: mine.filter((k: any) => k.type === 'bottle').length, bandages: mine.filter((k: any) => k.type === 'bandage').length, bad: bad.map((k: any) => [k.type, k.x, k.z]) };
  });
  expect(r).toEqual({ bottles: 5, bandages: 6, bad: [] });
});

test('touch buttons do not overlap on a phone, and work', async ({ page }) => {
  const errors = await boot(page);
  for (const [width, height] of [[812, 375], [375, 812]]) {
    await page.setViewportSize({ width, height });
    const r = await page.evaluate(() => {
      document.body.classList.add('touch'); const g = window.__game; g.start();
      for (const id of ['touch', 'tRing']) document.getElementById(id)!.classList.remove('hidden');   // the bell's button is only there now and then
      const f = document.getElementById('frame')!.getBoundingClientRect();
      const b = [...document.querySelectorAll<HTMLElement>('.tb')].map((e) => { const r = e.getBoundingClientRect(); return { id: e.id, x: r.x + r.width / 2, y: r.y + r.height / 2, r: r.width / 2, wide: e.scrollWidth > e.clientWidth + 1, out: r.x < f.x || r.right > f.right || r.y < f.y || r.bottom > f.bottom }; });
      const clash = b.flatMap((p, i) => b.slice(i + 1).filter((q) => Math.hypot(p.x - q.x, p.y - q.y) < p.r + q.r).map((q) => `${p.id}/${q.id}`));
      const ammo = document.getElementById('ammo')!.getBoundingClientRect();
      return { n: b.length, clash, bad: b.filter((p) => p.wide || p.out || (p.x - p.r < ammo.right && p.y + p.r > ammo.top)).map((p) => p.id) };
    });
    expect(r, `${width}x${height}`).toEqual({ n: 15, clash: [], bad: [] });
  }
  await page.setViewportSize({ width: 812, height: 375 });
  await page.locator('#tKick').dispatchEvent('pointerdown');
  expect(await page.evaluate(() => { window.__game.advance(0.05); return window.__game.getState().player.act; })).toBe('kick');
  expect(errors).toEqual([]);
});

test('the gamepad reaches every move once per press', async ({ page }) => {
  await boot(page);
  const r = await page.evaluate(async () => {
    const { pollPad } = await import('/src/pad.ts'), g = (window as any).yard();
    const pad = { mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false })) };
    Object.defineProperty(navigator, 'getGamepads', { value: () => [pad], configurable: true });
    g.player.bottles = g.player.bandages = 2; g.player.health = 50; g.giveItem('bell');
    return [5, 1, 4, 13, 10].map((i) => {
      g.player.stamina = 100; pad.buttons[i].pressed = true; pollPad(g, 1 / 60);
      const did = g.player.act ?? (g.player.dodgeT > 0 ? 'dodge' : null);
      g.advance(3); pollPad(g, 1 / 60); const again = g.player.act; pad.buttons[i].pressed = false; pollPad(g, 1 / 60);
      return [did, again];
    });
  });
  expect(r).toEqual([['kick', null], ['dodge', null], ['throw', null], ['wrap', null], ['ring', null]]);
});
