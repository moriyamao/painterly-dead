import { expect, test, type Page } from '@playwright/test';

async function boot(page: Page) {
  const errors: string[] = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('/?test=1&preset=low');
  await page.waitForFunction(() => !!window.__game);
  // An empty flat world with the player at (20, 20) looking at -z, and one shot at a time through Game.attack().
  await page.evaluate(async () => {
    const { Game } = await import('/src/game.ts');
    let one: any = null; // building the block is slow, so every shot shares one world
    (window as any).range = (seed = 7) => {
      const g = one ??= new Game();
      for (const z of g.zombies) g.scene.remove(z.group);
      g.shots = g.hits = g.headshots = g.kills = g.progress.credits = 0;
      Object.assign(g.player, { hasShotgun: false, tube: 0, shells: 0, fireCd: 0, reloadT: 0 });
      g.phase = 'playing';
      for (const list of [g.zombies, g.pickups, g.level.colliders, g.level.doors]) list.length = 0;
      let s = seed;
      g.rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
      g.setGodMode(true);
      g.giveItem('shotgun');
      g.teleportPlayer(20, 0, 20);
      g.lookAt(20, 10, 1.65);
      return g;
    };
    (window as any).put = (g: any, type: string, dist: number, x = 20) => {
      const z = g.spawnZombie(type, x, 20 - dist);
      z.state = 'chase'; z.yaw = 0; z.animate(0); z.settle();
      return z;
    };
  });
  return errors;
}
const saved = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('pd.save') || 'null'));

test('damage is full to 8 m and fades to nothing at 18 m', async ({ page }) => {
  const errors = await boot(page);
  const r = await page.evaluate(() => {
    const { range, put } = window as any;
    const out: Record<string, number> = {};
    for (const dist of [2, 8, 13, 18, 19]) {
      let sum = 0;
      for (let seed = 1; seed <= 40; seed++) {
        const g = range(seed), z = put(g, 'walker', dist);
        z.hp = 1000;
        g.lookAt(z.x, z.z, 1.1);
        g.attack();
        sum += 1000 - z.hp;
      }
      out[dist] = Math.round(sum / 4) / 10;
    }
    return out;
  });
  console.log('Mean walker body damage by distance', r);
  expect(r[2]).toBeCloseTo(112, 1);
  expect(r[8]).toBeGreaterThan(50);
  expect(r[8]).toBeLessThan(112);
  expect(r[13]).toBeLessThan(r[8] * 0.6);
  expect(r[18]).toBeLessThan(3);
  expect(r[19]).toBe(0);
  expect(errors).toEqual([]);
});

test('shells needed per enemy, and The Super never loses more than 90 to one', async ({ page }) => {
  const errors = await boot(page);
  const r = await page.evaluate(() => {
    const { range, put } = window as any;
    const shells = (type: string, y: number) => {
      const g = range(), z = put(g, type, 2);
      let n = 0, worst = 0;
      while (z.state !== 'dead' && n < 20) {
        // Back to the mark each time: pushed and charging bodies are not what is measured here.
        z.x = 20; z.z = 18; g.player.tube = 5; g.player.fireCd = 0;
        g.lookAt(20, 18, y);
        const hp = z.hp;
        if (!g.attack()) throw Error('Did not fire');
        worst = Math.max(worst, hp - z.hp); n++;
      }
      return { n, worst: Math.round(worst * 10) / 10 };
    };
    return { walker: shells('walker', 1.1), runner: shells('runner', 0.9), brute: shells('brute', 1.2), bruteHead: shells('brute', 2), boss: shells('boss', 1.5), bossHead: shells('boss', 2.6) };
  });
  console.log('Shells to kill at 2 m', r);
  expect(r.walker.n).toBe(1);
  expect(r.runner.n).toBe(1);
  expect(r.brute.n).toBeGreaterThanOrEqual(4);
  expect(r.brute.n).toBeLessThanOrEqual(6);
  expect(r.boss.n).toBe(7);
  expect(r.boss.worst).toBeLessThanOrEqual(90);
  expect(r.bossHead.worst).toBeLessThanOrEqual(90);
  expect(errors).toEqual([]);
});

test('walls and closed doors stop pellets, open doors do not', async ({ page }) => {
  await boot(page);
  const r = await page.evaluate(() => {
    const { range, put } = window as any;
    const wall = { minX: 18, maxX: 22, minY: 0, maxY: 3, minZ: 18.4, maxZ: 18.6 };
    const behind = (setup: (g: any) => void) => {
      const g = range(); setup(g);
      const z = put(g, 'walker', 3);
      g.lookAt(20, 17, 1.1); g.attack();
      return { lost: 100 - z.hp, hits: g.hits, shots: g.shots };
    };
    const door = (open: boolean, barricaded = false) => (g: any) => g.level.doors.push({ open, barricaded, openAmt: open ? 1 : 0, box: wall, x: 20, z: 18.5, width: 4 });
    return { wall: behind(g => g.level.colliders.push(wall)), closed: behind(door(false)), boarded: behind(door(true, true)), open: behind(door(true)) };
  });
  const none = { lost: 0, hits: 0, shots: 1 };
  expect(r.wall).toEqual(none);
  expect(r.closed).toEqual(none);
  expect(r.boarded).toEqual(none);
  expect(r.open.lost).toBeGreaterThanOrEqual(100);
});

test('one shell is one shot and one hit, and two enemies in its way both count as kills', async ({ page }) => {
  await boot(page);
  const r = await page.evaluate(() => {
    const { range, put } = window as any;
    const g = range(), a = put(g, 'runner', 4, 19.72), b = put(g, 'runner', 4, 20.28);
    a.hp = b.hp = 10;
    g.lookAt(20, 16, 0.9); g.attack();
    return { a: a.state, b: b.state, kills: g.kills, credits: g.progress.credits, shots: g.shots, hits: g.hits, accuracy: g.stats().accuracy };
  });
  expect(r).toEqual({ a: 'dead', b: 'dead', kills: 2, credits: 2, shots: 1, hits: 1, accuracy: 100 });
});

test('a close hit pushes and staggers, but never through a wall or a thin door', async ({ page }) => {
  await boot(page);
  const r = await page.evaluate(() => {
    const { range, put } = window as any;
    const shove = (type: string, dist: number, setup?: (g: any) => void) => {
      const g = range(); setup?.(g);
      const z = put(g, type, dist);
      z.hp = 5000;
      g.lookAt(z.x, z.z, 1.1); g.attack();
      return { back: Math.round((20 - dist - z.z) * 1000) / 1000, state: z.state };
    };
    const slab = (g: any) => g.level.colliders.push({ minX: 15, maxX: 25, minY: 0, maxY: 3, minZ: 17.55, maxZ: 17.6 });
    return { free: shove('walker', 2), far: shove('walker', 7), slab: shove('walker', 2, slab), runner: shove('runner', 2, slab), boss: shove('boss', 2) };
  });
  expect(r.free.back).toBeCloseTo(0.4, 2);
  expect(r.free.state).toBe('stagger');
  expect(r.far).toEqual({ back: 0, state: 'stagger' });
  expect(r.slab.back).toBeLessThan(0.11);
  expect(r.runner.back).toBeLessThan(0.16);
  expect(r.boss.back).toBe(0);
  expect(r.boss.state).not.toBe('stagger');
});

test('shells go in one at a time and firing breaks off loading', async ({ page }) => {
  const errors = await boot(page);
  const r = await page.evaluate(() => {
    const g = window.__game, out: any = {}, gun = () => g.getState().player.shotgun;
    g.start(); g.killAllZombies(); g.setGodMode(true); g.giveItem('shotgun');
    out.full = g.reload();
    out.first = g.attack(); out.pumping = g.attack();
    g.advance(0.9); g.attack(); g.advance(0.9);
    out.fired = gun();
    out.start = g.reload(); g.advance(0.5); out.before = gun(); g.advance(0.1); out.one = gun();
    out.broke = g.attack(); out.after = { ...gun(), loading: g.getState().player.reloading };
    g.advance(1); out.still = gun();
    g.reload(); g.advance(3); out.topped = gun(); out.done = g.getState().player.reloading;
    // Emptied: loads itself, after the pump.
    for (let i = 0; i < 5; i++) { g.attack(); if (i < 4) g.advance(0.9); }
    out.empty = gun(); out.auto = g.getState().player.reloading; out.dry = g.attack();
    g.advance(1.3); out.early = gun(); g.advance(0.2); out.auto1 = gun();
    g.advance(2); out.last = gun(); out.idle = g.getState().player.reloading;
    return out;
  });
  expect(r).toEqual({
    full: false, first: true, pumping: false, fired: { mag: 3, reserve: 5 },
    start: true, before: { mag: 3, reserve: 5 }, one: { mag: 4, reserve: 4 },
    broke: true, after: { mag: 3, reserve: 4, loading: false }, still: { mag: 3, reserve: 4 },
    topped: { mag: 5, reserve: 2 }, done: false,
    empty: { mag: 0, reserve: 2 }, auto: true, dry: false, early: { mag: 0, reserve: 2 }, auto1: { mag: 1, reserve: 1 },
    last: { mag: 2, reserve: 0 }, idle: false,
  });
  expect(errors).toEqual([]);
});

test('key 3 and the swap button only reach the shotgun once it is owned', async ({ page }) => {
  const errors = await boot(page);
  await page.evaluate(() => { const g = window.__game; g.start(); g.killAllZombies(); g.setGodMode(true); g.giveItem('shells'); });
  const weapon = () => page.evaluate(() => { window.__game.advance(0.02); return window.__game.getState().player.weapon; });
  await page.keyboard.press('Digit3');
  expect(await weapon()).toBe('pistol');
  const cycle = () => page.evaluate(() => [0, 1, 2, 3].map(() => { window.__game.cycleWeapon(); return window.__game.getState().player.weapon; }));
  expect(await cycle()).toEqual(['pipe', 'pistol', 'pipe', 'pistol']);
  await page.evaluate(() => window.__game.giveItem('shotgun'));
  expect(await weapon()).toBe('shotgun');
  await page.evaluate(() => (window as any).__perf.draw());
  await expect(page.locator('#ammoMain')).toHaveText('5 / 9');
  await expect(page.locator('#ammoSub')).toHaveText('Shotgun');
  expect(await cycle()).toEqual(['pipe', 'pistol', 'shotgun', 'pipe']);
  await page.keyboard.press('Digit3');
  expect(await weapon()).toBe('shotgun');
  await page.keyboard.press('Digit2');
  expect(await weapon()).toBe('pistol');
  expect(errors).toEqual([]);
});

test('pickups give the gun and shells, and the save keeps them', async ({ page }) => {
  const errors = await boot(page);
  const r = await page.evaluate(async () => {
    const { Game } = await import('/src/game.ts');
    const { loadSave, storeSave } = await import('/src/story.ts');
    const out: any = {};
    const g: any = new Game();
    g.onCheckpoint = storeSave;
    g.start(); g.zombies.length = 0; g.setGodMode(true);
    g.teleportPlayer(20, 0, 20);
    g.addPickup('shells', 20, 20); g.advance(0.05);
    out.loose = g.getState().player.shells; out.weapon = g.player.weapon;
    g.saveCheckpoint(); out.looseSave = loadSave()?.player;
    const early: any = new Game(); early.start(); early.restore(loadSave()); out.looseBack = [early.player.hasShotgun, early.player.shells];
    g.addPickup('shotgun', 20, 20); g.advance(0.05);
    out.message = g.feed.map((f: any) => f.text).join(); out.gun = g.getState().player.shotgun; out.now = g.player.weapon;
    out.save = loadSave()?.player;
    g.attack(); g.saveCheckpoint();
    const again: any = new Game(); again.start(); again.restore(loadSave());
    out.back = again.getState().player.shotgun; out.backWeapon = again.player.weapon; out.canFire = again.attack();
    return out;
  });
  expect(r.loose).toBe(4);
  expect(r.weapon).toBe('pistol');
  expect(r.looseSave).toMatchObject({ weapon: 'pistol', shells: 4 });
  expect(r.looseSave).not.toHaveProperty('shotgun');
  expect(r.looseBack).toEqual([false, 4]);
  expect(r.message).toContain('Checkpoint');
  expect(r.gun).toEqual({ mag: 5, reserve: 9 });
  expect(r.now).toBe('shotgun');
  expect(r.save).toMatchObject({ weapon: 'shotgun', shotgun: { mag: 5, reserve: 9 } });
  expect(r.back).toEqual({ mag: 4, reserve: 9 });
  expect(r.backWeapon).toBe('shotgun');
  expect(r.canFire).toBe(true);

  // Older saves still load; anything that does not add up is refused.
  const good = await saved(page);
  const accepted = (player: object) => page.evaluate(async (s) => {
    localStorage.setItem('pd.save', JSON.stringify(s));
    return !!(await import('/src/story.ts')).loadSave();
  }, { ...good, player });
  const { shotgun, ...rest } = good.player, old = { ...rest, weapon: 'pistol' };
  expect(await accepted(good.player)).toBe(true);
  expect(await accepted(old)).toBe(true);
  for (const bad of [
    { ...old, weapon: 'shotgun' }, { ...old, shotgun: null }, { ...old, shotgun: true }, { ...old, shotgun: {} },
    { ...old, shotgun: { mag: 6, reserve: 0 } }, { ...old, shotgun: { mag: -1, reserve: 0 } }, { ...old, shotgun: { mag: 1.5, reserve: 0 } },
    { ...old, shotgun: { mag: 1, reserve: '4' } }, { ...old, shells: -4 }, { ...old, shells: null }, { ...good.player, shells: 4 }, { ...good.player, weapon: 'rocket' },
  ]) expect(await accepted(bad), JSON.stringify(bad)).toBe(false);
  expect(errors).toEqual([]);
});

test('the plan puts the shotgun in 3C and shells upstairs', async ({ page }) => {
  const errors = await boot(page);
  const r = await page.evaluate(() => {
    const g = window.__game;
    g.start(); g.setGodMode(true);
    const of = (type: string) => g.getState().pickups.filter((k: any) => k.type === type && k.x < 140).map((k: any) => [k.x, k.z]);
    const guns = of('shotgun'), shells = of('shells'), blocked = [];
    for (const [x, z] of [...shells, ...guns]) { g.teleportPlayer(x, 0, z); g.advance(0.05); }
    if (of('shotgun').length || of('shells').length) blocked.push('left behind');
    return { guns, shells: shells.length, blocked, player: g.getState().player };
  });
  expect(r.guns).toEqual([[94, 55]]);
  expect(r.shells).toBe(7);        // four on the way, two in the home cinema and one in the store
  expect(r.blocked).toEqual([]);
  expect(r.player.weapon).toBe('shotgun');
  expect(r.player.shotgun).toEqual({ mag: 5, reserve: 33 });
  expect(errors).toEqual([]);
});

test('The Super backs off from shells at his limit, and that is a hit but not a kill', async ({ page }) => {
  await boot(page);
  const r = await page.evaluate(() => {
    const { range, put } = window as any;
    const g = range(), z = put(g, 'boss', 2);
    g.boss = z; z.least = 360;
    for (let i = 0; i < 5; i++) { g.player.tube = 5; g.player.fireCd = 0; z.x = 20; z.z = 18; g.lookAt(20, 18, 1.5); g.attack(); }
    const out = { hp: z.hp, state: z.state, kills: g.kills, credits: g.progress.credits, dead: g.bossDead, hits: g.hits };
    g.boss = null; g.superStage = 0;
    return out;
  });
  expect(r).toEqual({ hp: 360, state: 'flee', kills: 0, credits: 0, dead: false, hits: 5 });
});

test('waves hand over the shotgun once after wave 3, and supplies then include shells', async ({ page }) => {
  await boot(page);
  const r = await page.evaluate(async () => {
    const { Game } = await import('/src/game.ts');
    const g: any = new Game(true, 'normal'), out: any = {};
    g.phase = 'playing'; g.setGodMode(true);
    g.teleportPlayer(g.level.generator.x - 1.5, 0, g.level.generator.z);
    g.progress.credits = 6;
    g.tap(); out.before = [g.player.shells, g.feed.map((f: any) => f.text).join()];
    g.director.completed = g.director.wave = 2; g.update(1 / 60); out.two = g.player.hasShotgun;
    g.director.completed = g.director.wave = 3; g.update(1 / 60);
    out.three = [g.player.weapon, g.player.tube, g.player.shells, g.message, g.upgradePending];
    g.chooseUpgrade(0); g.update(1 / 60); out.once = g.player.shells;
    g.tap(); out.after = [g.player.shells, g.feed.map((f: any) => f.text).join()];
    return out;
  });
  expect(r.before[0]).toBe(0);
  expect(r.before[1]).not.toContain('shells');
  expect(r.two).toBe(false);
  expect(r.three.slice(0, 3)).toEqual(['shotgun', 5, 5]);
  expect(r.three[3]).toContain('shotgun');
  expect(r.three[4]).toBe(true);
  expect(r.once).toBe(5);
  expect(r.after[0]).toBe(9);
  expect(r.after[1]).toContain('+4 shells');
});

test('key bindings saved before the shotgun are kept', async ({ page }) => {
  await page.addInitScript(() => {
    const keys = ['KeyI', 'KeyK', 'KeyJ', 'KeyL', 'ShiftLeft', 'KeyC', 'Space', 'KeyE', 'KeyR', 'Digit1', 'Digit3', 'KeyF'];
    localStorage.setItem('pd.settings', JSON.stringify({ sens: 100, vol: 70, music: 75, sfx: 100, ambient: 80, density: 100, scale: 100, feedback: 1, boil: true, mute: false, invertY: false, bob: true, fov: true, highContrast: false, reducedMotion: false, reducedShake: false, waveMode: false, difficulty: 'normal', keys }));
  });
  await boot(page);
  const r = await page.evaluate(async () => {
    const { settings, mapCode } = await import('/src/settings.ts');
    return [settings.keys[0], settings.keys.length, mapCode('Digit3'), mapCode('Digit4')];
  });
  expect(r).toEqual(['KeyI', 24, 'Digit2', 'Digit3']);
});
