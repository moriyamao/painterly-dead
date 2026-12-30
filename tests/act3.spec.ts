import { test, expect, type Page } from '@playwright/test';

async function boot(page: Page) {
  const errors: string[] = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('/?test=1&preset=low');
  await page.waitForFunction(() => !!window.__game);
  await page.evaluate(() => { const g = window.__game; g.start(); g.setGodMode(true); });
  return errors;
}
const to = (page: Page, step: string) => page.evaluate((step) => {
  const g = window.__game;
  for (let i = 0; i < 90 && g.getState().objective.step !== step; i++) { g.completeObjectiveStep(); g.advance(0.1); }
  return g.getState();
}, step);
const walk = (page: Page, x: number, z: number) => page.evaluate(([x, z]) => {
  const g = window.__game; let t = 0;
  if (!g.botWalkTo(x, z)) return 999;
  for (; t < 90 && g.getState().objective.step !== 'depot' && Math.hypot(g.getState().player.x - x, g.getState().player.z - z) > 0.5; t += 0.1) g.advance(0.1);
  return t;
}, [x, z]);

test('fetch the others, reach the lobby, and hold it through three pushes', async ({ page }) => {
  test.setTimeout(110_000);
  const errors = await boot(page);
  await to(page, 'gather');
  expect(await walk(page, 119, 65)).toBeLessThan(90);
  const step = () => page.evaluate(() => { window.__game.advance(0.1); return window.__game.getState().objective.step; });
  expect(await step()).toBe('pills');
  expect(await walk(page, 90 + 18.6, 40 + 24)).toBeLessThan(60); expect(await step()).toBe('down');
  expect(await walk(page, 30, 13)).toBeLessThan(90);
  const r = await page.evaluate(() => {
    const g = window.__game; let wait = 0;
    for (; wait < 20 && g.getState().objective.step === 'down'; wait += 0.1) g.advance(0.1);   // the others are a few steps behind
    const press = (x: number, z: number, lx: number, lz: number) => { g.teleportPlayer(x, 0, z); g.lookAt(lx, lz); g.advance(0.1); g.interact(); g.advance(0.2); return g.getState().objective.step; };
    const jobs = [g.getState().objective.step, press(32, 14.2, 32, 15.8), press(33, 12.6, 34.6, 12.6), press(36.6, 14, 37.8, 14)]; g.teleportPlayer(30, 0, 13);
    const out: any = { wait, jobs, start: g.getState().objective.step, peak: 0, early: 0, near: 99, low: 99 };
    out.people = g.getState().people.map((k: any) => k.x > 25 && k.x < 38 && k.z < 18);
    g.killAllZombies(); g.advance(2.5);
    const t0 = g.getState().time;
    for (let t = 0; t < 140 && g.getState().objective.step === 'siege'; t += 0.5) {
      g.advance(0.5);
      const s = g.getState(), here = s.zombies.filter((z: any) => z.state !== 'dead' && z.x < 85);
      if (s.objective.siege < 14.5) out.early = Math.max(out.early, here.length);
      out.peak = Math.max(out.peak, here.length);
      for (const z of here) out.near = Math.min(out.near, Math.hypot(z.x - s.player.x, z.z - s.player.z));
    }
    out.took = g.getState().time - t0; g.advance(0.1); out.s = g.getState();
    return out;
  });
  expect(r.jobs).toEqual(['brace', 'brace', 'flash', 'siege']); expect(r.start).toBe('siege');
  expect(r.wait).toBeLessThan(12);
  expect(r.people).toEqual([true, true, true]);
  expect(r.early).toBe(0);
  expect(r.peak).toBeGreaterThanOrEqual(10);
  expect(r.peak).toBeLessThanOrEqual(22);
  expect(r.near).toBeLessThan(2);
  expect(r.took).toBeGreaterThan(100); expect(r.took).toBeLessThan(112);
  expect(r.s.objective).toMatchObject({ step: 'final', superStage: 6 });
  expect(r.s.zombies.filter((z: any) => z.type === 'boss').length).toBe(1);
  expect(errors).toEqual([]);
});

test('the last fight ends him, the street fills, and the bus is a real way out', async ({ page }) => {
  const errors = await boot(page);
  await to(page, 'final');
  await page.evaluate(() => window.__game.teleportPlayer(30, 0, 13));
  const met = await page.evaluate(() => { const g = window.__game; for (let t = 0; t < 40; t += 0.1) { g.advance(0.1); const s = g.getState(), b = s.zombies.find((z: any) => z.type === 'boss'); if (Math.hypot(b.x - s.player.x, b.z - s.player.z) < 3) return t; } return 99; });
  expect(met).toBeLessThan(30);
  const s = await page.evaluate(() => { const g = window.__game; g.killAllZombies(); g.advance(0.2); return g.getState(); });
  expect(s.objective).toMatchObject({ step: 'run', bossDead: true });
  expect(s.phase).toBe('playing');
  const crowd = s.zombies.filter((z: any) => z.state !== 'dead');
  expect(crowd.length).toBeGreaterThanOrEqual(6);
  for (const z of crowd) expect(Math.hypot(z.x - s.player.x, z.z - s.player.z)).toBeGreaterThan(8);
  // A reload keeps him dead and the way open.
  await page.reload();
  await page.waitForFunction(() => !!window.__game);
  await page.click('#continueBtn');
  const back = await page.evaluate(() => { const g = window.__game; g.setGodMode(true); g.advance(0.1); return g.getState(); });
  expect(back.objective).toMatchObject({ step: 'run', bossDead: true });
  expect(back.zombies.some((z: any) => z.type === 'boss')).toBe(false);
  expect(await walk(page, 57.4, 55.3)).toBeLessThan(60);
  // The bus is not the end any more: it drives to the depot.
  const next = await page.evaluate(() => { const g = window.__game; g.advance(0.2); return g.getState(); });
  expect(next).toMatchObject({ phase: 'playing', storey: 4, card: 'The depot', objective: { step: 'depot' } });
  expect(errors).toEqual([]);
});

test('every Act 3 checkpoint can be continued', async ({ page }) => {
  test.setTimeout(300_000);   // loads the game many times over
  const errors = await boot(page);
  for (const id of ['gather', 'pills', 'down', 'brace', 'flash', 'siege', 'final', 'run']) {
    await to(page, id);
    await page.reload();
    await page.waitForFunction(() => !!window.__game);
    await page.click('#continueBtn');
    const s = await page.evaluate(() => { const g = window.__game; g.setGodMode(true); g.advance(0.1); return g.getState(); });
    expect(s.objective.step, id).toBe(id);
    expect(s.zombies.filter((z: any) => z.type === 'boss').length, id).toBe(id === 'final' ? 1 : 0);
  }
  expect(errors).toEqual([]);
});

test('the survivors pull their weight in the siege and get on the bus', async ({ page }) => {
  const errors = await boot(page);
  await to(page, 'siege');
  const r = await page.evaluate(() => {
    const g = window.__game, out: any = {}; g.killAllZombies(); g.advance(2.5);
    const at = (id: string) => g.getState().people.find((k: any) => k.id === id);
    out.posts = g.getState().people.map((k: any) => `${k.x},${k.z}`);
    // Mr. Okafor's spade: a Walker beside him goes down without the player's help.
    const o = at('groundskeeper'); g.teleportPlayer(27.5, 0, 9.5);
    const id = g.spawnZombie('walker', o.x + 1.6, o.z), kills = g.getState().kills;
    g.advance(8);
    out.spade = !g.getState().zombies.some((z: any) => z.id === id && z.state !== 'dead'); out.credit = g.getState().kills - kills;
    // Ines helps when it is needed, and not again at once.
    g.killAllZombies(); g.advance(2.5);
    const n = at('nurse'); g.teleportPlayer(n.x + 1.5, 0, n.z + 0.8); g.setGodMode(false);
    g.damagePlayer(g.getState().player.health - 20); g.setGodMode(true);
    g.advance(0.2); out.healed = g.getState().player.health; g.advance(3); out.again = g.getState().player.health;
    return out;
  });
  expect(new Set(r.posts).size).toBe(3);
  expect(r.spade).toBe(true); expect(r.credit).toBe(0);
  expect(r.healed).toBeCloseTo(50, 0); expect(r.again).toBeCloseTo(50, 0);
  await to(page, 'run');
  await page.evaluate(() => { const g = window.__game; g.teleportPlayer(-3, 0, 20); g.lookAt(-10, 20); });
  const left = await page.evaluate(() => { const g = window.__game; let t = 0; for (; t < 45 && g.getState().people.length; t += 0.5) g.advance(0.5); return { t, n: g.getState().people.length }; });
  expect(left.n).toBe(0);
  expect(left.t).toBeLessThan(40);
  expect(errors).toEqual([]);
});
