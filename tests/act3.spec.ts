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
  for (let i = 0; i < 20 && g.getState().objective.step !== step; i++) { g.completeObjectiveStep(); g.advance(0.1); }
  return g.getState();
}, step);
const walk = (page: Page, x: number, z: number) => page.evaluate(([x, z]) => {
  const g = window.__game; let t = 0;
  if (!g.botWalkTo(x, z)) return 999;
  for (; t < 90 && g.getState().phase === 'playing' && Math.hypot(g.getState().player.x - x, g.getState().player.z - z) > 0.5; t += 0.1) g.advance(0.1);
  return t;
}, [x, z]);

test('fetch the others, reach the lobby, and hold it through three pushes', async ({ page }) => {
  test.setTimeout(110_000);
  const errors = await boot(page);
  await to(page, 'gather');
  expect(await walk(page, 119, 65)).toBeLessThan(90);
  expect((await page.evaluate(() => { window.__game.advance(0.1); return window.__game.getState(); })).objective.step).toBe('down');
  expect(await walk(page, 30, 13)).toBeLessThan(90);
  const r = await page.evaluate(() => {
    const g = window.__game, out: any = { start: g.getState().objective.step, peak: 0, early: 0, near: 99, low: 99 };
    g.killAllZombies(); g.advance(2.5);
    const t0 = g.getState().time;
    for (let t = 0; t < 120 && g.getState().objective.step === 'siege'; t += 0.5) {
      g.advance(0.5);
      const s = g.getState(), here = s.zombies.filter((z: any) => z.state !== 'dead' && z.x < 85);
      if (s.objective.siege < 14.5) out.early = Math.max(out.early, here.length);
      out.peak = Math.max(out.peak, here.length);
      for (const z of here) out.near = Math.min(out.near, Math.hypot(z.x - s.player.x, z.z - s.player.z));
    }
    out.took = g.getState().time - t0; g.advance(0.1); out.s = g.getState();
    return out;
  });
  expect(r.start).toBe('siege');
  expect(r.early).toBe(0);
  expect(r.peak).toBeGreaterThanOrEqual(8);
  expect(r.peak).toBeLessThanOrEqual(16);
  expect(r.near).toBeLessThan(2);
  expect(r.took).toBeGreaterThan(80); expect(r.took).toBeLessThan(90);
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
  await page.evaluate(() => window.__game.advance(3));
  expect(await page.evaluate(() => window.__game.getState().phase)).toBe('won');
  await expect(page.locator('#winText')).toContainText('bus');
  expect(await page.evaluate(() => localStorage.getItem('pd.save'))).toBeNull();
  expect(errors).toEqual([]);
});

test('every Act 3 checkpoint can be continued', async ({ page }) => {
  const errors = await boot(page);
  for (const id of ['gather', 'down', 'siege', 'final', 'run']) {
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
