import { test, expect, type Page } from '@playwright/test';

async function boot(page: Page, before?: () => void) {
  const errors: string[] = []; page.on('pageerror', (e) => errors.push(String(e)));
  if (before) await page.addInitScript(before);
  await page.goto('/?test=1&preset=low'); await page.waitForFunction(() => !!(window as any).__game);
  await page.evaluate(() => { const g = (window as any).__game; g.start(); g.setGodMode(true); g.killAllZombies(); g.advance(2); });
  return errors;
}
/** Everything that can be asked of Ines, and what she says to the reply with `words` in it. */
const ask = (page: Page, words: string) => page.evaluate((words) => {
  const g = (window as any).__game, k = g.getState().people.find((p: any) => p.id === 'nurse');
  for (let i = 0; i < 12 && !g.getState().talk; i++) { const a = i * Math.PI / 6; g.teleportPlayer(k.x + Math.sin(a) * 1.4, 0, k.z + Math.cos(a) * 1.4); g.lookAt(k.x, k.z, 1.5); g.advance(0.1); g.interact(); }
  g.choose(-1); const offered = g.getState().talk.replies as string[], i = offered.findIndex((r) => r.includes(words)), lines: string[] = [];
  if (i >= 0) { g.choose(i); for (let n = 0; n < 8 && g.getState().talk; n++) { const t = g.getState().talk; lines.push(t.line); if (t.replies.length) break; for (const type of ['keydown', 'keyup']) window.dispatchEvent(new KeyboardEvent(type, { code: 'KeyE' })); } }
  return { offered: i >= 0, said: lines.join(' ') };
}, words);

test('Ines only talks about her night at the hospital to somebody who has played it, and says what was chosen', async ({ page }) => {
  const errors = await boot(page); expect((await ask(page, 'at the hospital')).offered).toBe(false);
  await page.addInitScript(() => localStorage.setItem('pd.ines.done', '{"first":"cora","second":"dely","tess":true}'));
  await boot(page); const r = await ask(page, 'at the hospital'); expect(r.offered).toBe(true); expect(r.said).toContain('about her wrist'); expect(r.said).toContain('Dely'); expect(r.said).toContain('Tess'); expect(errors).toEqual([]);
});

test('nonsense about her night is as good as nothing', async ({ page }) => {
  const errors = await boot(page, () => localStorage.setItem('pd.ines.done', '{"first":"nobody","second":7}')); expect((await ask(page, 'at the hospital')).offered).toBe(false); expect(errors).toEqual([]);
});

test('going on at the Undertow brings no second helping of rounds', async ({ page }) => {
  test.setTimeout(180_000); await boot(page);
  await page.evaluate(() => { const g = (window as any).__game; for (let i = 0; i < 99 && g.getState().objective.step !== 'hulk'; i++) { g.completeObjectiveStep(); g.skipScene(); g.advance(0.1); } });
  const kept = await page.evaluate(() => JSON.parse(localStorage.getItem('pd.save')!).player.reserve as number);
  for (let i = 0; i < 2; i++) {
    await page.reload(); await page.waitForFunction(() => !!(window as any).__game); await page.click('#continueBtn');
    expect(await page.evaluate(() => (window as any).__game.getState().player.reserve)).toBe(kept);
  }
});

test('thumbs walk Ines about, look round and use things', async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 844, height: 390 }, hasTouch: true }), page = await context.newPage(), errors: string[] = []; page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('/?test=1&preset=low&ines=fuses,ruel'); await page.waitForFunction(() => !!(window as any).__ines, null, { timeout: 60_000 });
  const step = (n: number) => page.evaluate((n) => { const c = (window as any).__ines; for (let i = 0; i < n; i++) c.update(1 / 60); }, n);
  await page.evaluate(() => { document.body.classList.add('touch'); const c = (window as any).__ines; for (let i = 0; i < 3000 && c.act; i++) { c.skip(); c.update(1 / 60); } c.hunter.off(); c.foes = []; c.place(20, 12, 1.57); c.update(1 / 60); });
  await expect(page.locator('#iPads')).toBeVisible(); const where = () => page.evaluate(() => { const c = (window as any).__ines; return { x: c.me.x, yaw: c.cam.yaw, crouch: c.me.crouch }; }), was = await where();
  const touch = await context.newCDPSession(page), send = (type: 'touchStart' | 'touchMove' | 'touchEnd', touchPoints: { x: number; y: number; id: number }[]) => touch.send('Input.dispatchTouchEvent', { type, touchPoints });
  await send('touchStart', [{ x: 120, y: 260, id: 1 }]); await send('touchMove', [{ x: 120, y: 232, id: 1 }]); await step(40); const on = await where(); expect(Math.abs(on.x - was.x)).toBeGreaterThan(0.4);
  await send('touchEnd', []); await step(5); const still = await where(); await step(30); expect((await where()).x).toBeCloseTo(still.x, 3);
  await send('touchStart', [{ x: 520, y: 120, id: 2 }]); await send('touchMove', [{ x: 580, y: 120, id: 2 }]); await send('touchEnd', []); await step(2); expect(Math.abs((await where()).yaw - still.yaw)).toBeGreaterThan(0.05);
  const b = (await page.locator('.ib', { hasText: 'Crouch' }).boundingBox())!; await page.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2); await step(2); expect((await where()).crouch).toBe(true);
  expect(errors).toEqual([]); await context.close();
});
