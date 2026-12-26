import { expect, test, type Page } from '@playwright/test';

async function boot(page: Page) {
  const errors: string[] = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('/?test=1&preset=low');
  await page.waitForFunction(() => !!window.__game);
  // An empty flat world with the player at (20, 20) looking at -z.
  await page.evaluate(async () => {
    const { Game } = await import('/src/game.ts' as string);
    (window as any).HORROR = (await import('/src/zombies.ts' as string)).HORROR; (window as any).story = await import('/src/story.ts' as string); (window as any).Game = Game;
    let one: any = null;
    (window as any).yard = () => {
      const g = one ??= new Game();
      for (const z of g.zombies) g.scene.remove(z.group);
      for (const list of [g.zombies, g.pickups, g.people, g.level.colliders, g.level.doors, g.moves.fires, g.moves.flasks, g.moves.bile.globs]) list.length = 0;
      g.level.nav.doorAt.fill(-1); g.level.nav.blocked.fill(0); g.level.nav.pieced = false;
      g.phase = 'playing'; g.talk = g.note = null; g.message = ''; g.kills = 0; g.wantFire = false; g.items.clear();
      g.moves.stop(); g.moves.scorch = 0; g.moves.grabCd = 0; g.moves.lunger = null; g.moves.bile.clear(); Object.assign((window as any).HORROR, { feign: 0, grab: 0 });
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

test('the frights that hang on dice are off in a test until it asks for them', async ({ page }) => {
  await boot(page);
  expect(await page.evaluate(() => (window as any).HORROR)).toEqual({ feign: 0, grab: 0, dread: 0 });
});

test('a Walker brought down may only be lying there, and is counted once', async ({ page }) => {
  const errors = await boot(page);
  const r = await page.evaluate(() => {
    const { yard, put, HORROR } = window as any, out: any = {};
    const fell = (how: any, dmg = 200, head = false, set?: (g: any, z: any) => void, type = 'walker') => { const g = yard(); HORROR.feign = 1; g.setGodMode(true); const z = put(g, type, 6); set?.(g, z); g.hurtZombie(z, dmg, head, how); return [z.state, g.kills]; };
    out.body = fell(undefined); out.head = fell(undefined, 200, true); out.axe = fell('axe'); out.quiet = fell('quiet', 1e9, true); out.fire = fell(undefined, 200, false, (_g, z) => z.ignite(3)); out.surely = fell(undefined, 1e9);
    out.runner = fell(undefined, 200, false, undefined, 'runner'); out.waves = fell(undefined, 200, false, (g) => { g.waveMode = true; }); yard().waveMode = false;
    out.least = fell(undefined, 200, false, (_g, z) => { z.least = 1; });

    const g = yard(); HORROR.feign = 1; g.setGodMode(true); const z = put(g, 'walker', 6);
    g.hurtZombie(z, 200); const hp = z.hp; let still = 0, moved = 0, t = 0;
    while (z.state === 'down' && t < 20) { const a = z.armL.rotation.z; g.advance(1 / 60); t += 1 / 60; if (t > 1.3 && t < 4.4) still = Math.max(still, Math.abs(z.armL.rotation.z - a)); if (z.warned) moved = Math.max(moved, Math.abs(z.armL.rotation.z - a)); }
    out.rise = { t, hp, still, moved, state: z.state }; g.advance(1.8); out.up = z.state;
    g.hurtZombie(z, 200); out.again = [z.state, g.kills];

    // One blow makes sure, and it does not count twice.
    const k = yard(); HORROR.feign = 1; const y = put(k, 'walker', 1.2); k.hurtZombie(y, 200); k.advance(1.3); k.player.pitch = -0.6; const before = y.state; k.moves.kick(); k.advance(0.5); out.sure = [before, y.state, k.kills];
    const s = yard(); HORROR.feign = 1; s.setGodMode(true); const x = put(s, 'walker', 4); s.hurtZombie(x, 200); s.advance(1.4); s.lookAt(x.x + x.offX, x.z + x.offZ, 0.2); s.player.recoil = 0; s.attack(); out.shot = [x.state, s.kills];
    return out;
  });
  expect(r.body).toEqual(['down', 1]); expect(r.waves).toEqual(['dead', 1]);
  for (const k of ['head', 'axe', 'quiet', 'fire', 'surely', 'runner']) expect(r[k], k).toEqual(['dead', 1]);
  expect(r.least[1]).toBe(0);
  expect(r.rise.t).toBeGreaterThanOrEqual(6); expect(r.rise.t).toBeLessThan(14.1);
  expect(r.rise).toMatchObject({ hp: 40, state: 'rise' }); expect(r.rise.still).toBeLessThan(1e-3); expect(r.rise.moved).toBeGreaterThan(0.005);
  expect(r.up).toMatch(/chase|attack/); expect(r.again).toEqual(['dead', 1]);
  expect(r.sure).toEqual(['down', 'dead', 1]); expect(r.shot).toEqual(['dead', 1]);
  expect(errors).toEqual([]);
});

test('a Walker leans back, lunges and holds on, and E, a kick or a dodge deals with it', async ({ page }) => {
  const errors = await boot(page);
  const r = await page.evaluate(() => {
    const { yard, put, HORROR } = window as any, out: any = {};
    /** One lunge. `each` runs every frame with the seconds since it began. */
    const lunge = (each?: (g: any, z: any, t: number) => void, set?: (g: any) => void) => {
      const g = yard(); HORROR.grab = 1; const z = put(g, 'walker', 1.9); z.speed = 1.4; set?.(g);
      const seen: string[] = []; let tell = 0, prompt = '', held = 0, close = 9, faced = 9;
      for (let t = 0; t < 3.4; t += 1 / 60) {
        each?.(g, z, t); g.advance(1 / 60); if (seen.at(-1) !== z.state) seen.push(z.state);
        if (z.state === 'lunge' && z.stateT <= 0.6) tell += 1 / 60;
        if (g.moves.grip) { held += 1 / 60; prompt = g.prompt; close = Math.min(close, Math.hypot(z.x - g.player.x, z.z - g.player.z)); faced = Math.abs(Math.atan2(Math.sin(g.player.yaw - Math.atan2(g.player.x - z.x, g.player.z - z.z)), Math.cos(g.player.yaw - Math.atan2(g.player.x - z.x, g.player.z - z.z)))); }
        if (z.state === 'recover' || (z.state === 'stagger' && t > 0.3)) { z.speed = 0; z.dps = 0; z.grabT = 99; }
      }
      return { lost: Math.round(100 - g.player.health), seen, tell, prompt, held, close, faced, free: !g.player.held };
    };
    let n = 0;
    out.passive = lunge(); out.fight = lunge((g) => { if (g.moves.grip && n++ % 7 === 0) g.interactPress(); });
    out.kick = lunge((g) => { if (g.moves.grip?.t > 0.2) g.moves.kick(); });
    out.early = lunge((g, z) => { if (z.state === 'lunge' && z.stateT > 0.25 && !g.player.act) g.moves.kick(); });
    out.dodge = lunge((g, z) => { if (z.state === 'lunge' && z.stateT > 0.6 && g.player.dodgeT <= 0) { g.player.dodgeCd = 0; g.player.stamina = 100; g.player.startDodge(); } });
    out.god = lunge(undefined, (g) => g.setGodMode(true)); out.scene = lunge(undefined, (g) => { g.moves.noGrab = true; }); yard().moves.noGrab = false;
    // One at a time.
    const g = yard(); HORROR.grab = 1; for (const x of [19.2, 20, 20.8]) put(g, 'walker', 1.8, x); let most = 0; g.player.health = g.player.maxHealth = 1e4;
    for (let i = 0; i < 300; i++) { g.advance(1 / 60); most = Math.max(most, g.zombies.filter((z: any) => z.state === 'bite' || z.state === 'lunge').length); } out.most = most; g.player.maxHealth = 100;
    return out;
  });
  expect(r.passive.seen).toEqual(expect.arrayContaining(['lunge', 'bite'])); expect(r.passive.prompt).toMatch(/^E +Break free!$/);
  expect(r.passive.tell).toBeGreaterThan(0.5); expect(r.passive.held).toBeGreaterThan(1.4); expect(r.passive.held).toBeLessThan(1.8);
  expect(r.passive.lost).toBeGreaterThanOrEqual(20); expect(r.passive.lost).toBeLessThanOrEqual(24); expect(r.passive.close).toBeLessThan(1.05); expect(r.passive.faced).toBeLessThan(0.1);
  expect(r.fight.lost).toBeGreaterThanOrEqual(4); expect(r.fight.lost).toBeLessThanOrEqual(10); expect(r.fight.held).toBeLessThan(0.9);
  expect(r.kick.held).toBeLessThan(0.7); expect(r.early.seen).not.toContain('bite'); expect(r.dodge.seen).not.toContain('bite'); expect(r.dodge.lost).toBe(0);
  for (const k of ['god', 'scene']) expect(r[k].seen, k).not.toContain('bite');
  for (const k of ['passive', 'fight', 'kick', 'early', 'dodge']) expect(r[k].free, k).toBe(true);
  expect(r.most).toBe(1); expect(errors).toEqual([]);
});

test('one lies among the dead until somebody comes near, and a save remembers it', async ({ page }) => {
  await boot(page);
  const r = await page.evaluate(() => {
    const { yard, put, Game, story } = window as any, out: any = {};
    const lie = (dist: number) => { const g = yard(); g.setGodMode(true); const z = put(g, 'walker', dist, 20, 'wander'); z.lie(); z.speed = 1; return [g, z]; };
    let [g, z] = lie(4); g.advance(8); out.far = z.state; g.teleportPlayer(20, 0, 17.4); g.advance(0.1); out.near = z.state; g.advance(1.8); out.up = z.state;
    [g, z] = lie(5); g.advance(1); g.emitNoise(20, 20, 9); out.sprint = z.state; g.emitNoise(20, 20, 25, true); out.gun = z.state;
    [g, z] = lie(5); g.hurtZombie(z, 20); out.hit = z.state;
    [g, z] = lie(5); out.takedown = g.moves.unaware(z);
    g = new Game(); g.start(); g.zombies.length = g.people.length = 0; g.setPowerOn(); g.fuelDelivered = 3; g.step = story.STEPS.findIndex((k: any) => k.id === 'boss'); g.teleportPlayer(-10, 0, 45); g.spawnZombie('walker', -10, 20).lie(); g.saveCheckpoint(); const s = JSON.parse(JSON.stringify(g.checkpoint)); story.storeSave(s); const back = story.loadSave(); story.clearSave();
    out.valid = !!back; const again = new Game(); again.start(); again.restore(back); out.saved = again.zombies.filter((q: any) => q.type === 'walker').map((q: any) => q.state);
    return out;
  });
  expect(r).toMatchObject({ far: 'lie', near: 'rise', sprint: 'lie', gun: 'rise', hit: 'rise', takedown: false, valid: true, saved: ['lie'] });
  expect(r.up).toMatch(/chase|attack|lunge/);
});

test('the listener finds noise, and nobody who keeps quiet', async ({ page }) => {
  const errors = await boot(page);
  const r = await page.evaluate(() => {
    const { yard, put } = window as any, out: any = {};
    { const g = yard(), z = put(g, 'listener', 3, 20, 'wander'); g.lookAt(20, 17, 0.5); g.advance(5); out.still = [z.state, g.player.health]; }
    { const g = yard(), z = put(g, 'listener', 9, 20, 'wander'); z.speed = 6; g.emitNoise(20, 20, 9); out.heard = z.state; let t = 0, tell = 0; while (g.player.health === 100 && t < 6) { g.advance(1 / 60); t += 1 / 60; if (z.state === 'crouch') tell += 1 / 60; } out.bit = [t, tell, 100 - g.player.health]; }
    { const g = yard(), z = put(g, 'listener', 6, 20, 'wander'); z.speed = 6; g.emitNoise(20, 20, 9); g.teleportPlayer(23, 0, 21); g.advance(5); out.aside = g.player.health; void z; }
    { const g = yard(), z = put(g, 'listener', 14, 20, 'wander'); g.emitNoise(20, 20, 3.5); out.step = z.state; }
    return out;
  });
  expect(r.still).toEqual([expect.stringMatching(/wander|listen/), 100]); expect(r.heard).toBe('chase'); expect(r.step).toMatch(/wander/);
  expect(r.bit[0]).toBeLessThan(4); expect(r.bit[1]).toBeGreaterThan(0.6); expect(r.bit[2]).toBeGreaterThan(15); expect(r.aside).toBe(100);
  expect(errors).toEqual([]);
});

test('the bilge spits what slows, and bursts when it is shot while it swells', async ({ page }) => {
  const errors = await boot(page);
  const r = await page.evaluate(() => {
    const { yard, put } = window as any, out: any = {};
    const spit = (each?: (g: any) => void) => { const g = yard(), z = put(g, 'bilge', 8); z.state = 'spit'; z.stateT = 0; z.cool = 99; let mire = 1, pools = 0; for (let i = 0; i < 180; i++) { each?.(g); g.advance(1 / 60); mire = Math.min(mire, g.player.mire); pools = Math.max(pools, g.moves.bile.pools.length); } z.state = 'stagger'; z.staggerT = 99; g.advance(5.5); return { lost: Math.round(100 - g.player.health), mire, pools, after: g.moves.bile.pools.length, free: g.player.mire }; };
    out.stand = spit(); out.walk = spit((g) => { g.player.x += 2.6 / 60; });
    const burst = (at: number, soft = false) => { const g = yard(), z = put(g, 'bilge', 6), a = put(g, 'walker', 7.5, 20.5), far = put(g, 'walker', 12); z.state = 'spit'; z.stateT = at; g.hurtZombie(z, 9, false, soft ? 'burn' : undefined); return [z.state, a.hp < 100, far.hp, g.player.health]; };
    out.burst = burst(0.8); out.early = burst(0.1); out.fire = burst(0.8, true);
    const g = yard(), z = put(g, 'bilge', 3); z.speed = 1.15; g.setGodMode(true); g.advance(4); out.away = Math.hypot(z.x - g.player.x, z.z - g.player.z);
    return out;
  });
  expect(r.stand).toMatchObject({ lost: 12, mire: 0.5, pools: 1, after: 0, free: 1 }); expect(r.walk.lost).toBe(0); expect(r.walk.pools).toBe(1);
  expect(r.burst).toEqual(['dead', true, 100, 100]); expect(r.early[0]).not.toBe('dead'); expect(r.fire[0]).not.toBe('dead'); expect(r.away).toBeGreaterThan(4);
  expect(errors).toEqual([]);
});

test('the drowned climb out, fall back when kicked, sweep wide and get up once', async ({ page }) => {
  const errors = await boot(page);
  const r = await page.evaluate(() => {
    const { yard, put } = window as any, out: any = {};
    { const g = yard(); g.setGodMode(true); const z = put(g, 'drowned', 8); z.climb(0); const low = z.sink; g.advance(0.75); const mid = z.sink; g.advance(0.9); out.climb = [low, mid, z.sink, z.state]; }
    { const g = yard(); g.setGodMode(true); const z = put(g, 'drowned', 1.3); z.climb(0); g.advance(0.7); g.moves.kick(); g.advance(0.3); const back = z.stateT < 0; g.advance(1); const hidden = z.hidden; g.advance(5); out.kicked = [back, hidden, z.state !== 'climb', z.sink]; }
    const sweep = (x: number, z0: number, each?: (g: any, z: any) => void) => { const g = yard(), z = put(g, 'drowned', 1.7); z.yaw = 0; z.state = 'swing'; z.stateT = 0; g.teleportPlayer(20 + x, 0, 20 + z0); for (let i = 0; i < 66; i++) { each?.(g, z); g.advance(1 / 60); } return Math.round(100 - g.player.health); };
    out.hit = sweep(0, 0); out.beside = sweep(0, 0, (g) => { g.player.x = Math.min(21, g.player.x + 1.5 / 60); }); out.back = sweep(0, 0, (g) => { g.player.z += 2.6 / 60; });
    { const g = yard(); g.setGodMode(true); const z = put(g, 'drowned', 8); g.hurtZombie(z, 500); const s1 = z.state; g.advance(12); const s2 = z.state; g.hurtZombie(z, 500); out.twice = [s1, s2, z.state, g.kills]; }
    { const g = yard(), z = put(g, 'drowned', 8); g.hurtZombie(z, 500, true); out.head = z.state; const y = put(g, 'drowned', 8); y.ignite(3); g.hurtZombie(y, 500); out.fire = y.state; }
    return out;
  });
  expect(r.climb[0]).toBeLessThan(-2); expect(r.climb[1]).toBeGreaterThan(-1.7); expect(r.climb[1]).toBeLessThan(-0.3); expect(r.climb.slice(2)).toEqual([0, 'chase']);
  expect(r.kicked).toEqual([true, true, true, 0]); expect(r.hit).toBe(24); expect(r.beside).toBe(24); expect(r.back).toBe(0);
  expect(r.twice).toEqual(['down', expect.stringMatching(/chase|swing|recover/), 'dead', 1]); expect(r).toMatchObject({ head: 'dead', fire: 'dead' });
  expect(errors).toEqual([]);
});

test('dogs circle and leap one at a time, and a step aside is enough', async ({ page }) => {
  const errors = await boot(page);
  const r = await page.evaluate(() => {
    const { yard, put } = window as any, out: any = {};
    { const g = yard(); g.player.health = g.player.maxHealth = 1e4; const pack = [put(g, 'dog', 7, 18.5), put(g, 'dog', 7, 21.5)]; for (const z of pack) z.speed = 6.5; const seen = new Set<string>(); let both = 0; for (let i = 0; i < 900; i++) { g.advance(1 / 60); for (const z of pack) seen.add(z.state); if (pack.every((z) => z.state === 'leap' || z.state === 'crouch')) both++; } out.pack = { seen: [...seen], both, lost: 1e4 - g.player.health }; g.player.maxHealth = 100; }
    const leap = (each?: (g: any, z: any) => void) => { const g = yard(), z = put(g, 'dog', 3); z.state = 'crouch'; z.stateT = 0; for (let i = 0; i < 70; i++) { each?.(g, z); g.advance(1 / 60); } return Math.round(100 - g.player.health); };
    out.stand = leap(); out.aside = leap((g, z) => { if (z.state === 'leap') g.player.x += 5 / 60; });
    return out;
  });
  expect(r.pack.seen).toEqual(expect.arrayContaining(['circle', 'crouch', 'leap'])); expect(r.pack.both).toBe(0); expect(r.pack.lost).toBeGreaterThan(14);
  expect(r.stand).toBe(14); expect(r.aside).toBe(0); expect(errors).toEqual([]);
});

test('shots hit the low ones where they are drawn, and not the air above them', async ({ page }) => {
  await boot(page);
  const r = await page.evaluate(() => {
    const { yard, put } = window as any, out: any = {};
    for (const type of ['dog', 'listener']) for (const side of [0, Math.PI / 2]) {
      const g = yard(), z = put(g, type, 5); g.setGodMode(true); z.yaw = side; g.advance(0.2); z.yaw = side; z.x = 20; z.z = 15; z.state = 'stagger'; z.staggerT = 9;
      const shoot = (y: number) => { g.player.mag = 12; g.player.fireCd = 0; g.player.reloadT = 0; g.player.recoil = 0; g.lookAt(20, 15, y); const hp = z.hp; g.attack(); const hit = z.hp < hp; z.hp = 1e4; z.state = 'stagger'; z.staggerT = 9; z.sink = 0; return hit; };
      z.hp = 1e4; out[type + (side ? 'Side' : 'Front')] = [shoot(0.5), shoot(1.6)];
    }
    const g = yard(), z = put(g, 'dog', 1.2); z.state = 'circle'; g.player.weapon = 'pipe'; const hp = z.hp; g.lookAt(z.x, z.z, 0.4); g.attack(); g.advance(0.5); out.pipe = z.hp < hp;
    return out;
  });
  for (const k of ['dogFront', 'dogSide', 'listenerFront', 'listenerSide']) expect(r[k], k).toEqual([true, false]);
  expect(r.pipe).toBe(true);
});

test('the new ones stand on the floor and lie on it when they are dead', async ({ page }) => {
  await boot(page);
  const r = await page.evaluate(() => {
    const { yard, put } = window as any, out: any = {};
    const low = (z: any) => { z.settle(); let y = 9; for (const m of z.parts) { if (!m.parent.visible) continue; const e = m.matrixWorld.elements; y = Math.min(y, e[13] - 0.5 * (Math.abs(e[1]) + Math.abs(e[5]) + Math.abs(e[9]))); } return y; };
    const top = (z: any) => { let y = 0; for (const m of z.parts) y = Math.max(y, m.matrixWorld.elements[13]); return y; };
    for (const type of ['listener', 'bilge', 'drowned', 'dog']) {
      const g = yard(); g.setGodMode(true); const z = put(g, type, 7, 20, 'wander'); g.advance(1); const stand = low(z);
      g.hurtZombie(z, 1e9, true); g.advance(1.6); out[type] = { stand, dead: low(z), top: top(z), hp: z.hp };
    }
    return out;
  });
  for (const [k, v] of Object.entries(r) as any) { expect(Math.abs(v.stand), k).toBeLessThan(0.09); expect(v.dead, k).toBeGreaterThan(-0.06); expect(v.dead, k).toBeLessThan(0.06); expect(v.top, k).toBeLessThan(k === 'bilge' ? 1 : 0.85);   // it lies over its belly
    expect(v.hp).toBe(0); }
});

test('a shut door holds them for a while, and then flies open', async ({ page }) => {
  await boot(page);
  const r = await page.evaluate(() => {
    const g = (window as any).__game; const w = window as any; const own = new w.Game(); own.start(); own.setGodMode(true); own.advance(0.3); own.zombies.length = own.people.length = 0; void g;
    const d = own.level.doors.find((q: any) => !q.open && !q.locked && !q.barricaded && Math.abs(q.z) < 200); if (!d) return null;
    const along = d.axis === 'x' || (d.maxX - d.minX) > (d.maxZ - d.minZ), nx = along ? 0 : 1, nz = along ? 1 : 0;
    own.teleportPlayer(d.x + nx * 2.5, 0, d.z + nz * 2.5); const z = own.spawnZombie('walker', d.x - nx * 1.1, d.z - nz * 1.1); z.state = 'chase'; z.lastX = own.player.x; z.lastZ = own.player.z; z.lostT = 0;
    let t = 0, pounding = 0; while (!d.open && t < 12) { own.advance(1 / 60); t += 1 / 60; if (z.breaking) pounding += 1 / 60; }
    return { t, pounding, open: d.open };
  });
  expect(r).not.toBeNull(); expect(r!.open).toBe(true); expect(r!.pounding).toBeGreaterThan(1.8); expect(r!.pounding).toBeLessThan(2.6);
});

test('the Undertow tears his arm open at half health, and lies open after a slam', async ({ page }) => {
  const errors = await boot(page);
  const r = await page.evaluate(() => {
    const { yard, put } = window as any, out: any = {};
    const torn = () => { const g = yard(); const z = put(g, 'hulk', 6); g.onHulkCall = () => {}; g.setGodMode(true); g.hurtZombie(z, z.maxHp / 2 + 1); const state = z.state; g.advance(2.1); g.zombies.length = 0; g.zombies.push(z); g.setGodMode(false); return [g, z, state]; };
    let [g, z, state] = torn(); out.tear = [state, z.phase];
    z.state = 'recover'; z.spent = 'slam'; z.stateT = 0; out.open = z.exposed; g.setGodMode(true); g.advance(2.2); const late = z.state; g.advance(0.4); out.shut = [late, z.state === 'recover', z.exposed];
    const drag = (each?: (g: any, z: any) => void) => { const [g, z] = torn(); g.teleportPlayer(20, 0, 20); z.x = 20; z.z = 13.5; z.yaw = 0; z.state = 'drag'; z.stateT = 0; z.whipZ = z.hook = 0; z.speed = 0; let near = 9; for (let i = 0; i < 120; i++) { each?.(g, z); g.advance(1 / 60); near = Math.min(near, Math.hypot(z.x - g.player.x, z.z - g.player.z)); if (z.state === 'swing') break; } return [Math.round(100 - g.player.health), near, z.state]; };
    out.drag = drag(); out.aside = drag((g, z) => { if (z.stateT > 0.6 && z.stateT < 1.3) g.player.x += 4 / 60; });
    return out;
  });
  expect(r.tear).toEqual(['tear', 2]); expect(r.open).toBe(true); expect(r.shut).toEqual(['recover', false, false]);
  expect(r.drag[0]).toBe(12); expect(r.drag[1]).toBeLessThan(2.6); expect(r.drag[2]).toBe('swing'); expect(r.aside[0]).toBe(0);
  expect(errors).toEqual([]);
});
