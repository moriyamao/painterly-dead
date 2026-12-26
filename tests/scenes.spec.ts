import { expect, test, type Page } from '@playwright/test';

declare global { interface Window { __game: any; __perf: any } }

async function boot(page: Page, scenes = false) {
  const errors: string[] = []; page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`/?test=1${scenes ? '&scenes=1' : ''}`); await page.waitForFunction(() => !!window.__game && !!window.__perf);
  await page.evaluate(() => { window.__game.start(); window.__game.setGodMode(true); });
  return errors;
}
const state = (page: Page) => page.evaluate(() => window.__game.getState());
const draw = (page: Page) => page.evaluate(() => { window.__perf.draw(); });

test('a pickup is only named at the side, and I opens what is carried', async ({ page }) => {
  const errors = await boot(page);
  await page.evaluate(() => { const g = window.__game, k = g.getState().pickups.find((p: any) => p.type === 'ammo' && p.x < 60); g.teleportPlayer(k.x, 0, k.z); g.advance(0.1); });
  await draw(page);
  expect((await state(page)).feed.join()).toMatch(/ammo/i);
  await expect(page.locator('#feed')).toContainText(/ammo/i);
  await expect(page.locator('#msg')).not.toContainText(/ammo/i);
  const [box, view] = [await page.locator('#feed').boundingBox(), page.viewportSize()!];
  expect(Math.min(box!.x, view.width - box!.x - box!.width)).toBeLessThan(view.width * 0.08);   // against one side
  expect(box!.width).toBeLessThan(view.width * 0.4);
  await page.evaluate(() => window.__game.advance(4)); await draw(page);
  expect((await state(page)).feed).toEqual([]);

  await page.keyboard.press('KeyI'); await draw(page);
  await expect(page.locator('#bag')).toBeVisible(); await expect(page.locator('#bag')).toContainText(/pistol/i);
  const t = (await state(page)).time; await page.evaluate(() => window.__game.advance(1));
  expect((await state(page)).time).toBe(t);                    // the world waits
  await page.keyboard.press('KeyI'); await draw(page);
  await expect(page.locator('#bag')).toBeHidden();
  expect(errors).toEqual([]);
});

test('what people say stands at the bottom of the screen', async ({ page }) => {
  await boot(page);
  await page.evaluate(() => { const g = window.__game, k = g.getState().people.find((p: any) => p.id === 'nurse'); g.killAllZombies(); for (const [dx, dz] of [[1.5, 0], [0, 1.5], [-1.5, 0], [0, -1.5]]) { g.teleportPlayer(k.x + dx, 0, k.z + dz); g.lookAt(k.x, k.z, 1.6); g.advance(0.1); g.interact(); if (g.getState().talk) break; } g.choose(-1); });
  await draw(page);
  const h = page.viewportSize()!.height, box = (await page.locator('#talkBox').boundingBox())!;
  expect(box.y).toBeGreaterThan(h * 0.45); expect(box.y + box.height).toBeLessThanOrEqual(h);
});

test('every scene plays to its end, leaves nothing behind, and can be skipped', async ({ page }) => {
  test.setTimeout(110_000);
  const errors = await boot(page, true);
  const names = ['opening', 'climb', 'gather', 'siege', 'final', 'depot', 'harbour', 'hulk', 'done'];
  const r = await page.evaluate((names) => {
    const g = window.__game, out: any = {};
    const look = () => { const s = g.getState(); return JSON.stringify([s.zombies.length, s.people.length, s.player.health, s.player.x, s.player.z, s.objective.step, s.kills, s.time]); };
    const before = look();
    for (const n of names) { g.scene(n); let t = 0; const on = g.getState().scene; for (; t < 120 && g.getState().scene; t += 1 / 60) g.advance(1 / 60); out[n] = [on, t, look() === before]; }
    for (const n of names) { g.scene(n); g.advance(1.3); g.skipScene(); out[n].push(g.getState().scene, look() === before); }
    return out;
  }, names);
  for (const n of names) { expect(r[n][0], n).toBe(n); expect(r[n][1], n).toBeGreaterThan(4); expect(r[n][1], n).toBeLessThan(n === 'opening' ? 110 : 60);   // it ends with the flight over the city
    expect(r[n].slice(2), n).toEqual([true, null, true]); }
  expect(errors).toEqual([]);
});

test('a scene runs between the acts, holds the world, and Space ends it', async ({ page }) => {
  const errors = await boot(page, true);
  await page.evaluate(() => { const g = window.__game; for (let i = 0; i < 90 && g.getState().objective.step !== 'depot'; i++) { g.skipScene(); g.completeObjectiveStep(); g.advance(0.05); } });
  await draw(page);
  let s = await state(page);
  expect(s).toMatchObject({ scene: 'depot', objective: { step: 'depot' } });
  await expect(page.locator('#cine')).toBeVisible();
  const t = s.time; await page.evaluate(() => window.__game.advance(2)); expect((await state(page)).time).toBe(t);
  await page.keyboard.press('Space'); await page.evaluate(() => window.__game.advance(0.2)); await draw(page);
  s = await state(page);
  expect(s.scene).toBeNull(); expect(s.storey).toBe(4); expect(s.phase).toBe('playing');
  await expect(page.locator('#cine')).toBeHidden();
  expect(s.zombies.filter((z: any) => z.x > 140)).toEqual([]);   // Act 4 opens quietly
  expect(errors).toEqual([]);
});

test('nobody walks away from a car that drives into them', async ({ page }) => {
  const errors = await boot(page, true);
  const r = await page.evaluate(() => {
    const g = window.__game; g.scene('opening'); g.advance(23.6);
    const cast = () => g.cast().filter((z: any) => z.type === 'walker'), start = cast();
    let high = 0; const near = [99, 99, 99];
    for (let t = 0; t < 4.6; t += 1 / 60) { g.advance(1 / 60); cast().forEach((z: any, i: number) => { if (z.act === 'thrown') { high = Math.max(high, z.rise); near[i] = 99; } else if (z.car !== null) near[i] = Math.min(near[i], z.car); }); }
    return { start: start.length, down: cast().filter((z: any) => z.act === 'thrown').length, high, near: Math.min(...near) };
  });
  expect(r.start).toBe(3); expect(r.down).toBe(1); expect(r.high).toBeGreaterThan(0.8);
  // The others are out of its way.
  expect(r.near).toBeGreaterThan(0.35); expect(errors).toEqual([]);
});
