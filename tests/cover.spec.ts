import { test, expect, type Page } from '@playwright/test';

/** Corporal Dizon's run to the clinic, covered from the balcony of the hotel. */
async function boot(page: Page) {
  const errors: string[] = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('/?test=1&preset=low&city=1');
  await page.waitForFunction(() => !!window.__game);
  await page.evaluate(() => {
    const g = window.__game; g.start(); g.city(); g.setGodMode(true); g.advance(0.3);
    for (let i = 0; i < 20 && g.getState().objective.step !== 'cover'; i++) { g.completeObjectiveStep(); g.advance(0.1); }
    g.killAllZombies(); g.advance(0.5);
  });
  return errors;
}
const state = (page: Page) => page.evaluate(() => window.__game.getState());
/** To the door of the staff stairs, and up. */
const climb = (page: Page) => page.evaluate(() => { const g = window.__game; g.teleportPlayer(290 + 169.4, 0, 54.3); g.lookAt(290 + 170.5, 54.3, 1.2); g.advance(0.2); g.interact(); g.advance(3); return g.getState(); });
/** Somebody who shoots well and is not in a hurry: about half a second to find each one, and never while asked not to. */
const marksman = (page: Page, limit = 260) => page.evaluate((limit) => {
  const g = window.__game, log: any[] = []; let t = 0, most = 0, look = 0, last = -1, low = 100, figure = false, scare = false, hush = false;
  for (; t < limit && g.getState().cover; t += 0.1) {
    const c = g.getState().cover; most = Math.max(most, c.foes.filter((f: any) => f.state !== 'dead').length); low = Math.min(low, c.dizon.hp); figure ||= c.figure; scare ||= c.scare > 0; hush ||= c.quiet;
    if (c.dizon.stop !== last) { last = c.dizon.stop; log.push([last, Math.round(t)]); }
    if (c.stage === 'run' && c.ready && c.mag && !c.quiet) {
      const foe = c.foes.filter((f: any) => f.open && f.state !== 'dead' && (f.plan === 'hunt' || f.plan === 'stare' || f.plan === 'stand')).sort((a: any, b: any) => a.far - b.far)[0];
      if (foe && (look += 0.1) > 0.5) { g.lookAt(foe.x, foe.z, foe.y); g.attack(); look = 0; }
    }
    g.advance(0.1);
  }
  const s = g.getState(); return { t, most, low, log, figure, scare, hush, step: s.objective.step, cover: s.cover };
}, limit);

test('the stairs beside the lifts lead up, and up there nobody walks', async ({ page }) => {
  const errors = await boot(page);
  const before = await page.evaluate(() => { const g = window.__game; g.teleportPlayer(290 + 160, 0, 54); g.advance(0.1); return g.getState(); });
  expect(before.objective.step).toBe('cover'); expect(before.cover).toBeNull();
  // On foot to the door, from where the card lay.
  expect(await page.evaluate(() => { const g = window.__game; g.teleportPlayer(290 + 174.1, 0, 63.9); if (!g.botWalkTo(290 + 169.4, 54.3)) return -1; let t = 0; for (; t < 30 && g.botBusy(); t += 0.1) g.advance(0.1); return t; })).toBeGreaterThan(0);
  const s = await climb(page);
  expect(s.cover).toMatchObject({ stage: 'run', scoped: false, mag: 5 }); expect(s.player.y).toBeGreaterThan(6.5);
  const moved = await page.evaluate(() => {
    const g = window.__game, a = g.getState().player; for (const k of ['KeyW', 'KeyA', 'KeyD', 'KeyS', 'KeyQ', 'KeyV', 'KeyT', 'KeyG', 'Digit2']) { dispatchEvent(new KeyboardEvent('keydown', { code: k })); g.advance(0.3); dispatchEvent(new KeyboardEvent('keyup', { code: k })); }
    const b = g.getState().player; return { d: Math.hypot(a.x - b.x, a.z - b.z), y: b.y - a.y, weapon: b.weapon === a.weapon, grenades: b.grenades === a.grenades, act: b.act };
  });
  expect(moved).toEqual({ d: 0, y: 0, weapon: true, grenades: true, act: null });
  expect(errors).toEqual([]);
});

test('the scope, the bolt, five in the magazine, and a new one', async ({ page }) => {
  const errors = await boot(page); await climb(page);
  const r = await page.evaluate(() => {
    const g = window.__game, C = () => g.getState().cover, out: any = {}; g.lookAt(290 + 141, 30, 0);
    out.plain = (window as any).__perf.gain(); out.wide = C().fov; g.aim(true); g.aim(false); g.advance(0.5); out.narrow = C().fov; out.scoped = C().scoped; out.bright = (window as any).__perf.gain();          // a tap leaves it up
    g.aim(true); g.advance(0.5); out.again = C().scoped; g.aim(true); g.advance(0.6); g.aim(false); g.advance(0.4); out.held = [C().scoped, C().fov];   // held, it goes with the button
    // Pulling all the time: one shot for each time the bolt is worked.
    const shots: number[] = []; let mag = C().mag;
    for (let t = 0; t < 7; t += 1 / 60) { g.lookAt(290 + 141, 30, 0); g.attack(); if (C().mag < mag) { shots.push(t); mag = C().mag; } g.advance(1 / 60); if (C().loading) break; }
    out.gaps = shots.slice(1).map((t, i) => t - shots[i]); out.n = shots.length; out.empty = C().mag; out.loading = C().loading; g.advance(3.2); out.full = [C().mag, C().spare];
    // Turned away from the street it does not fire.
    g.lookAt(290 + 149, 46, 7); g.advance(0.1); out.away = [C().turned, g.attack()]; return out;
  });
  expect(r.plain).toBe(1); expect(r.bright).toBeGreaterThan(2); expect(r.wide).toBe(72); expect(r.narrow).toBeCloseTo(18, 1); expect(r.scoped).toBe(true); expect(r.again).toBe(false); expect(r.held[0]).toBe(false); expect(r.held[1]).toBeCloseTo(72, 1);
  expect(r.n).toBe(5); for (const gap of r.gaps) { expect(gap).toBeGreaterThan(1.2); expect(gap).toBeLessThan(1.45); }
  expect(r.empty).toBe(0); expect(r.loading).toBe(true); expect(r.full).toEqual([5, 55]); expect(r.away).toEqual([true, false]);
  expect(errors).toEqual([]);
});

test('what is under the cross drops at once, and what is beside it does not', async ({ page }) => {
  await boot(page); await climb(page);
  const r = await page.evaluate(() => {
    const g = window.__game, C = () => g.getState().cover, van = () => C().foes.find((f: any) => f.plan === 'stand'), out: any = {}; g.aim(true); g.aim(false); g.advance(1);
    let f = van(); const p = g.getState().player, d = Math.hypot(f.x - p.x, f.z - p.z), k = 0.9 / d; g.lookAt(f.x - (f.z - p.z) * k, f.z + (f.x - p.x) * k, 1.2); g.attack(); out.beside = van()?.state; g.advance(1.4);
    f = C().foes.find((q: any) => q.id === f.id); g.lookAt(f.x, f.z, 1.2); out.fired = g.attack(); out.hit = C().foes.find((q: any) => q.id === f.id).state; return out;
  });
  expect(r).toEqual({ beside: 'wander', fired: true, hit: 'dead' });
});

test('covered well, Dizon reaches the clinic, and everything below is as it was', async ({ page }) => {
  test.setTimeout(200_000);
  const errors = await boot(page);
  const before = await page.evaluate(() => { const g = window.__game; g.spawnZombie('walker', 290 + 151.4, 54); g.teleportPlayer(290 + 169.4, 0, 54.3); g.lookAt(290 + 170.5, 54.3, 1.2); g.advance(0.2); const s = g.getState(); return { ...s.player, zombies: s.zombies.map((z: any) => [z.id, z.x, z.z]), people: s.people.length }; });
  await page.evaluate(() => { window.__game.interact(); window.__game.advance(3); });
  const r = await marksman(page); console.log(JSON.stringify(r));
  expect(r.cover).toBeNull(); expect(r.step).toBe('breaker'); expect(r.low).toBeGreaterThan(0); expect(r.t).toBeGreaterThan(95); expect(r.t).toBeLessThan(190);
  expect(r.most).toBeLessThanOrEqual(8); expect(r).toMatchObject({ figure: true, scare: true, hush: true });
  const s = await state(page); expect(Math.sin(s.player.yaw), 'down the corridor, away from the door').toBeCloseTo(1, 3); for (const k of ['x', 'z', 'y', 'health', 'weapon', 'ammo', 'reserve', 'rifle', 'grenades', 'bandages']) expect(s.player[k], k).toEqual((before as any)[k]);
  expect(await page.evaluate(() => (window as any).__perf.info() && (window as any).__game.getState().cover)).toBeNull();
  expect(s.people.length).toBe(before.people); expect(s.zombies.some((z: any) => before.zombies.some((b: any) => b[0] === z.id))).toBe(true);
  // And they walk again.
  expect(await page.evaluate(() => { const g = window.__game; g.advance(1); g.botWalkTo(290 + 165, 54); g.advance(3); return Math.hypot(g.getState().player.x - 290 - 165, g.getState().player.z - 54); })).toBeLessThan(0.7);
  expect(errors).toEqual([]);
});

test('nobody covers them: Dizon dies, and it begins again from the barrier', async ({ page }) => {
  test.setTimeout(150_000);
  const errors = await boot(page); await climb(page);
  const r = await page.evaluate(() => {
    const g = window.__game; let t = 0, lost = -1, stop = 0; for (; t < 160; t += 0.25) { const c = g.getState().cover; if (lost < 0) stop = c.dizon.stop; if (c.stage === 'lost' && lost < 0) lost = t; if (c.tries) break; g.advance(0.25); }
    g.advance(1.5); const s = g.getState(); return { t, lost, stop, c: s.cover, step: s.objective.step, phase: s.phase, hp: s.player.health };
  });
  console.log(JSON.stringify({ lost: r.lost, stop: r.stop }));
  expect(r.lost).toBeGreaterThan(0); expect(r.phase).toBe('playing'); expect(r.step).toBe('cover'); expect(r.hp).toBe(100);
  expect(r.c).toMatchObject({ stage: 'run', tries: 1, mag: 5, dizon: { hp: 100, stop: 0 } }); expect(r.c.foes.length).toBe(4);
  expect(errors).toEqual([]);
});

test('a shot while three of them go past turns them all round, and Dizon can be hit too', async ({ page }) => {
  test.setTimeout(150_000);
  await boot(page); await climb(page);
  const r = await page.evaluate(() => {
    const g = window.__game, C = () => g.getState().cover; let look = 0, t = 0, hp = 0, after = 0;
    for (; t < 120 && !(C().quiet && C().foes.filter((f: any) => f.plan === 'pass').some((f: any) => f.far < 6)); t += 0.1) {
      const c = C(), d = c.dizon; if (!hp && d.going && d.z < 74.4 && c.ready && c.mag) { hp = d.hp; g.lookAt(d.x, d.z, 1.1); g.attack(); after = C().dizon.hp; }   // out in the open, on the way to the van
      if (c.ready && c.mag && !c.quiet && c.dizon.stop < 2) { const f = c.foes.filter((f: any) => f.open && f.state !== 'dead' && f.plan !== 'sleep' && f.plan !== 'pass').sort((a: any, b: any) => a.far - b.far)[0]; if (f && (look += 0.1) > 0.4) { g.lookAt(f.x, f.z, f.y); g.attack(); look = 0; } } g.advance(0.1); }
    const quiet = C().quiet, pass = C().foes.filter((f: any) => f.plan === 'pass').length; g.advance(1.5); g.lookAt(290 + 140, 30, 0); g.attack(); g.advance(1.2); const hunt = C().foes.filter((f: any) => f.plan === 'hunt' && f.state !== 'dead').length;
    return { quiet, pass, hunt, hp, after };
  });
  expect(r.quiet).toBe(true); expect(r.pass).toBe(3); expect(r.hunt).toBeGreaterThanOrEqual(2); expect(r.hp).toBeGreaterThan(40); expect(r.after).toBe(r.hp - 35);
});

test('the step is saved below, never on the balcony, and Continue leads back to the stairs', async ({ page }) => {
  const errors = await boot(page); await climb(page);
  await page.evaluate(() => { window.__game.advance(5); });
  expect(await page.evaluate(() => { const s = JSON.parse(localStorage.getItem('pd.save')!); return [s.step, s.player.x < 290 + 180 && s.player.x > 290 + 100]; })).toEqual(['cover', true]);
  await page.reload(); await page.waitForFunction(() => !!window.__game); await page.click('#continueBtn');
  const s = await page.evaluate(() => { window.__game.setGodMode(true); window.__game.advance(0.5); return window.__game.getState(); });
  expect(s).toMatchObject({ phase: 'playing', cover: null, objective: { step: 'cover' } }); expect(s.player.y).toBeLessThan(2);
  expect((await climb(page)).cover).toMatchObject({ stage: 'run' });
  // Skipped from up there: down again at once, and the next thing to do is the power.
  const e = await page.evaluate(() => { const g = window.__game; g.completeObjectiveStep(); g.advance(0.2); return g.getState(); });
  expect(e).toMatchObject({ cover: null, objective: { step: 'breaker' } }); expect(e.player.y).toBeCloseTo(1.65, 2); expect(e.player.x).toBeCloseTo(290 + 169.4, 1);
  expect(errors).toEqual([]);
});

test('Private Manalo\'s dog tags can be taken from beside the rifle, once', async ({ page }) => {
  const errors = await boot(page); await climb(page);
  const r = await page.evaluate(() => {
    const g = window.__game, out: any = {}; g.lookAt(290 + 147.35, 49.4, 6.2); g.advance(0.1); const seen = () => g.getState().cover.prompt; out.offer = seen(); g.interact(); g.advance(0.2); out.after = seen(); g.lookAt(290 + 140, 60, 0); g.advance(0.1); out.away = seen(); out.stage = g.getState().cover.stage; return out;
  });
  expect(r.offer).toBe('E   Take the dog tags'); expect(r.after).not.toBe(r.offer); expect(r.away).not.toBe(r.offer); expect(r.stage).toBe('run'); expect(errors).toEqual([]);
});
