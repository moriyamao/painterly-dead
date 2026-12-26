import { test, expect, type Page } from '@playwright/test';

async function boot(page: Page) {
  const errors: string[] = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('/?test=1&preset=low');
  await page.waitForFunction(() => !!window.__game);
  await page.evaluate(async () => {
    const w = window as any, g = w.__game, { Game } = await import('/src/game.ts' as string), { Person } = await import('/src/people.ts' as string);
    g.start(); g.advance(0.1); w.Person = Person; w.Game = Game;
    // A game of our own beside the one on screen, on an empty street.
    const own = w.own = new Game(); own.start(); own.setGodMode(true); own.advance(0.5); own.zombies.length = 0; own.people.length = 0;
    w.clear = () => { own.zombies.length = 0; own.people.length = 0; own.player.health = own.player.maxHealth; own.phase = 'playing'; };
  });
  return errors;
}

const BECOMES: Record<string, string> = { nurse: 'walker', student: 'walker', groundskeeper: 'walker', driver: 'walker', mechanic: 'walker', conductor: 'runner', cleaner: 'walker' };

test('everybody who is bitten can turn, and becomes the right zombie on the spot', async ({ page }) => {
  const errors = await boot(page);
  for (const [id, type] of Object.entries(BECOMES)) {
    const r = await page.evaluate((id) => {
      const w = window as any, g = w.own; w.clear();
      const p = new w.Person(id, -10, 20, 1); p.bitten = true; g.people.push(p); g.teleportPlayer(-10, 0, 16); g.advance(1);
      const well = p.turning; let told = '';
      g.onTurned = (_: any, was: string) => { told = was; };
      g.turnPerson(p); const begun = p.turning; const twice = g.turnPerson(p);
      g.startTalk(p); const talk = g.talk;
      let t = 0, both = false, gap = false, at = { x: p.x, z: p.z }, yaw = p.yaw, last: any;
      while (!g.zombies.length && t < 9) {
        last = p.head.getWorldPosition(p.root.position.clone()).toArray();
        g.advance(1 / 60); t += 1 / 60;
        const here = g.people.includes(p), z = g.zombies.length > 0; both ||= here && z; gap ||= !here && !z;
      }
      const z = g.zombies[0]; z.group.position.set(z.x, 0, z.z); z.group.updateMatrixWorld(true);
      const head = z.head.getWorldPosition(p.root.position.clone()).toArray(), hands = p.things.length;
      return { well, begun, twice, talk: !!talk, t, both, gap, told, type: z.type, was: z.was, listed: g.getState().zombies[0].was, state: z.state, hp: z.hp, off: Math.hypot(z.x - at.x, z.z - at.z), turn: Math.abs(z.yaw - yaw), headY: head[1], last, drawn: z.parts.length, hands, litter: g.litter.includes(p) };
    }, id);
    expect(r, id).toMatchObject({ well: 0, twice: false, talk: false, both: false, gap: false, told: id, type, was: id, listed: id, state: 'chase' });
    expect(r.begun).toBeGreaterThan(0);
    expect(r.t).toBeGreaterThan(4); expect(r.t).toBeLessThan(6.5);
    expect(r.off).toBeLessThan(0.05); expect(r.turn).toBeLessThan(0.1);
    expect(r.headY).toBeGreaterThan(1.2);
    expect(r.drawn).toBeGreaterThan(30);
    expect(r.litter).toBe(r.hands > 0);
    if (id === 'groundskeeper') expect(r.hp).toBeGreaterThanOrEqual(200);
  }
  expect(errors).toEqual([]);
});

test('the bitten look worse and worse, and can still talk until it begins', async ({ page }) => {
  await boot(page);
  const r = await page.evaluate(() => {
    const w = window as any, g = w.own; w.clear();
    const p = new w.Person('mechanic', -10, 20, 0); g.people.push(p); g.teleportPlayer(-10, 0, 17); g.advance(1);
    const ill0 = p.ill; p.bitten = true; g.advance(3); const ill1 = p.ill; g.advance(20); const ill2 = p.ill;
    g.startTalk(p); const talk = !!g.talk; g.turnPerson(p);
    return { ill0, ill1, ill2, talk, after: !!g.talk };
  });
  expect(r.ill0).toBe(0); expect(r.ill1).toBeGreaterThan(0); expect(r.ill2).toBeGreaterThan(r.ill1);
  expect(r).toMatchObject({ talk: true, after: false });   // turning ends the talk
});

test('a save keeps who a zombie was, and refuses a made-up name', async ({ page }) => {
  await boot(page);
  const r = await page.evaluate(async () => {
    const w = window as any, g = w.own; w.clear();
    const { loadSave, storeSave, clearSave, STEPS } = await import('/src/story.ts' as string);
    g.setPowerOn(); g.fuelDelivered = 3; g.step = STEPS.findIndex((k: any) => k.id === 'boss'); g.teleportPlayer(-10, 0, 45);
    g.spawnZombie('walker', -10, 20, 'driver'); g.spawnZombie('runner', -12, 20, 'conductor'); g.spawnZombie('screamer', -14, 20); g.spawnZombie('hulk', -16, 24); g.spawnZombie('walker', -10, 24);
    g.saveCheckpoint();
    const load = (change?: (s: any) => void) => { const s = JSON.parse(JSON.stringify(g.checkpoint)); change?.(s); storeSave(s); return loadSave(); };
    const good = load(), again = new w.Game(); again.start(); again.restore(good);
    const out = {
      saved: good.zombies.map((z: any) => [z.type, z.was ?? null]), back: again.zombies.filter((z: any) => z.type !== 'boss').map((z: any) => [z.type, z.was ?? null, !z.was || z.parts.length > 30])   // the step brings its own boss
     ,
      old: !!load((s) => { for (const z of s.zombies) delete z.was; }),
      madeUp: load((s) => { s.zombies[0].was = 'mayor'; }), proto: load((s) => { s.zombies[0].was = 'toString'; }), number: load((s) => { s.zombies[0].was = 3; }),
      wrong: load((s) => { s.zombies[0].was = 'conductor'; }), hulk: load((s) => { s.zombies[0] = { type: 'hulk', x: 0, z: 0, hp: 9 }; }),
    };
    clearSave(); return out;
  });
  expect(r.saved).toEqual([['walker', 'driver'], ['runner', 'conductor'], ['screamer', null], ['walker', null]]);
  expect(r.back).toEqual([['walker', 'driver', true], ['runner', 'conductor', true], ['screamer', null, true], ['walker', null, true]]);
  expect(r).toMatchObject({ old: true, madeUp: null, proto: null, number: null, wrong: null, hulk: null });
});

test('the screamer calls everybody near, unless she is stopped', async ({ page }) => {
  const errors = await boot(page);
  const r = await page.evaluate(() => {
    const w = window as any, g = w.own;
    const scene = () => {
      w.clear(); g.teleportPlayer(-10, 0, 12);
      const s = g.spawnZombie('screamer', -10, 22); s.yaw = Math.PI; s.state = 'chase';
      const near = g.spawnZombie('walker', -10, 40), far = g.spawnZombie('walker', -10, 52);
      for (const z of [near, far]) { z.yaw = 0; z.state = 'idle'; }
      let t = 0; while (s.state !== 'scream' && t < 3) { g.advance(1 / 60); t += 1 / 60; }
      return { s, near, far, t };
    };
    const a = scene(), began = a.s.state;
    g.advance(1); const during = a.near.hasteT; g.advance(0.4);
    const called = { state: a.near.state, haste: a.near.hasteT, to: Math.hypot(a.near.tx - a.s.x, a.near.tz - a.s.z), far: a.far.hasteT };
    const z0 = a.near.z; g.advance(2); const speed = (z0 - a.near.z) / 2;
    // left alone she stays off, and calls again
    let least = 99, most = 0, calls = 0, was = '';
    a.near.removed = a.far.removed = true; g.zombies = g.zombies.filter((z: any) => z === a.s);
    for (let i = 0; i < 60 * 14; i++) { g.advance(1 / 60); const d = Math.hypot(a.s.x - g.player.x, a.s.z - g.player.z); if (i > 240) { least = Math.min(least, d); most = Math.max(most, d); } if (a.s.state === 'scream' && was !== 'scream') calls++; was = a.s.state; }
    const b = scene(); g.advance(0.8); g.hurtZombie(b.s, 1e3); g.advance(1);
    const killed = b.near.hasteT;
    return { began, during, called, speed, least, most, calls, killed, dead: b.s.state };
  });
  expect(r.began).toBe('scream'); expect(r.during).toBe(0);
  expect(r.called.state).toMatch(/investigate|chase/); expect(r.called.haste).toBeGreaterThan(5); expect(r.called.to).toBeLessThan(2); expect(r.called.far).toBe(0);
  expect(r.speed).toBeGreaterThan(1.4);
  expect(r.least).toBeGreaterThan(4); expect(r.most).toBeLessThan(11); expect(r.calls).toBe(1);
  expect(r).toMatchObject({ killed: 0, dead: 'dead' });
  expect(errors).toEqual([]);
});

test('the hulk hits hard, and each blow can be avoided', async ({ page }) => {
  const errors = await boot(page);
  const r = await page.evaluate(() => {
    const w = window as any, g = w.own;
    /** One blow from `state`. `move` runs every frame. Gives the health lost. */
    const blow = (state: string, d: number, seconds: number, move?: (p: any, t: number, z: any) => void) => {
      w.clear(); g.setGodMode(false); g.teleportPlayer(-10, 0, 14);
      const z = g.spawnZombie('hulk', -10, 14 + d); z.yaw = Math.PI; z.state = state; z.stateT = 0; z.speed = 0; z.slamCd = z.chargeCd = 99;
      const h = g.player.health;
      if (state === 'telegraph') z.speed = 1.9;
      for (let t = 0; t < seconds; t += 1 / 60) { move?.(g.player, t, z); g.advance(1 / 60); if (z.state === 'chase') { z.speed = 0; z.state = 'recover'; z.stateT = -9; } }
      const lost = h - g.player.health; g.setGodMode(true); return lost;
    };
    const out: any = {
      swing: blow('swing', 2.2, 1), swingBack: blow('swing', 2.2, 1, (p) => { p.z -= 5 / 60; }), swingSide: blow('swing', 2.2, 1, (p, t) => { if (t > 0.45) p.x += 5 / 60; }),
      slam: blow('slam', 4, 2.4), slamFar: blow('slam', 6.6, 2.4), slamDodge: blow('slam', 4, 2.4, (p, t) => { if (t >= 1.48 && t < 1.48 + 1 / 60) p.startDodge(); }), slamRun: blow('slam', 3, 2.4, (p) => { p.z -= 5 / 60; }),
      charge: blow('telegraph', 6, 2.2), chargeSide: blow('telegraph', 6, 2.2, (p, t) => { if (t > 0.6 && t < 1.4) p.x += 5 / 60; }),
    };
    // by himself: finds the player, uses his blows, calls help at half health, dies
    w.clear(); g.teleportPlayer(-10, 0, 12); g.setGodMode(false); g.player.health = g.player.maxHealth = 1e5;
    const z = g.spawnZombie('hulk', -10, 28), seen = new Set<string>(); let called = 0, down = 0; g.onHulkCall = () => called++; g.onHulkDown = () => down++; g.boss = z; z.investigate(-10, 12);
    for (let i = 0; i < 60 * 25; i++) { g.advance(1 / 60); seen.add(z.state); }
    out.lost = 1e5 - g.player.health; out.seen = [...seen];
    g.hurtZombie(z, z.maxHp / 2 + 5); out.called = called; g.onHulkCall = null;
    w.clear(); const y = g.spawnZombie('hulk', -10, 28); g.hurtZombie(y, y.maxHp / 2 + 5); out.helpers = g.zombies.filter((q: any) => q !== y).map((q: any) => q.type);
    g.boss = y; g.hurtZombie(y, 1e9); out.down = down; out.state = g.boss?.state; out.phase = g.phase; out.super = g.bossDead; g.player.maxHealth = 100; g.advance(4); out.left = g.zombies.includes(y); g.onHulkDown = null; g.boss = null;
    return out;
  });
  for (const k of ['swing', 'slam', 'charge']) expect(r[k], k).toBeGreaterThan(5);
  for (const k of ['swingBack', 'swingSide', 'slamFar', 'slamDodge', 'slamRun', 'chargeSide']) expect(r[k], k).toBe(0);
  expect(r.seen).toEqual(expect.arrayContaining(['swing', 'slam', 'recover'])); expect(r.lost).toBeGreaterThan(20);
  expect(r).toMatchObject({ called: 1, helpers: ['walker', 'walker', 'walker'], down: 1, state: 'dead', phase: 'playing', super: false, left: false });
  expect(errors).toEqual([]);
});

test('the hulk gets about the harbour and never stands in a wall', async ({ page }) => {
  await boot(page);
  const r = await page.evaluate(() => {
    const w = window as any, g = w.own; w.clear(); g.chores.block(g.chores.dock, false);   // the gate to the jetty is open by the time he comes
    const z = g.spawnZombie('hulk', 222, 0); let inside = 0; const ends: number[] = [];
    for (const [x, zz] of [[223, -28], [237.5, 24], [211, 1.5], [222, 31], [250, -20], [256, 30], [241, 50], [222, 50], [217, 72]]) {
      g.teleportPlayer(x, 0, zz); z.state = 'chase';
      let d = 99; for (let i = 0; i < 60 * 45 && d > 4; i++) { g.advance(1 / 60); if (g.level.colliders.some((b: any) => b.minY <= 1.5 && b.maxY >= 0.3 && z.x > b.minX - 0.05 && z.x < b.maxX + 0.05 && z.z > b.minZ - 0.05 && z.z < b.maxZ + 0.05)) inside++; d = Math.hypot(z.x - g.player.x, z.z - g.player.z); }
      ends.push(d);
    }
    return { inside, ends, place: g.player.x };
  });
  expect(r.inside).toBe(0); for (const d of r.ends) expect(d).toBeLessThan(4.5);
});
