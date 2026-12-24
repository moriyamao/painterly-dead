import { expect, test } from '@playwright/test';

test('live input, debug overlay, pause, retry and quit', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.addInitScript(() => {
    localStorage.setItem('pd.preset', 'constructor');
    localStorage.setItem('pd.settings', '{"keys":false}');
    localStorage.setItem('pd.best', 'null');
    const pad = { mapping:'standard', axes:[0,0,0,0], buttons:Array.from({length:17}, () => ({ pressed:false })) };
    Object.defineProperty(navigator, 'getGamepads', { value: () => [pad] });
    (window as any).mockPad = pad;
  });
  await page.goto('/');
  await page.locator('#startBtn').click();
  // The film before the game holds the clock. Space skips it.
  await page.waitForFunction(() => !!window.__game.getState().scene);
  await page.keyboard.press('Space');
  await page.waitForFunction(() => !window.__game.getState().scene);
  await page.keyboard.press('Backquote');
  const stats = page.locator('#fps');
  await expect(stats).toBeVisible();
  await expect(stats).toContainText('JS heap');
  const bounds = await stats.boundingBox();
  expect(bounds!.x).toBeGreaterThanOrEqual(0);
  const player = () => page.evaluate(() => window.__game.getState().player);
  const initial = await player();
  await page.evaluate(() => { (window as any).mockPad.axes[1] = -0.1; });
  await page.waitForFunction(() => window.__game.getState().time > 0.25);
  expect((await player()).x).toBeCloseTo(initial.x, 4);
  await page.evaluate(() => { (window as any).mockPad.axes[1] = -0.7; });
  await expect.poll(async () => { const p = await player(); return Math.hypot(p.x - initial.x, p.z - initial.z); }).toBeGreaterThan(0.1);
  await page.evaluate(() => { (window as any).mockPad.axes[1] = 0; });
  await page.keyboard.down('KeyC');
  await expect.poll(async () => (await player()).y).toBeLessThan(1.25);
  await page.keyboard.up('KeyC');
  const origin = await page.evaluate(() => performance.timeOrigin);
  await page.evaluate(() => window.__game.damagePlayer(500));
  await page.locator('#retryBtn').click();
  expect(await page.evaluate(() => performance.timeOrigin)).toBe(origin);
  expect((await player()).health).toBe(100);
  await page.keyboard.press('KeyP');
  await page.locator('#pauseSettings').click();
  await page.locator('#closeSettings').click();
  await page.locator('#quitBtn').click();
  await expect(page.locator('#startBtn')).toBeVisible();
  expect(errors).toEqual([]);
});

test('wave three pauses for one upgrade and the generator spends credits', async ({ page }) => {
  await page.goto('/?test');
  await page.selectOption('#mode', 'waves');
  await page.click('#startBtn');
  const credits = await page.evaluate(() => {
    const g = window.__game;
    g.setGodMode(true);
    for (let i = 0; i < 120 && g.getState().completed < 3; i++) {
      g.advance(1);
      g.killAllZombies();
    }
    return g.getState().credits;
  });
  expect(credits).toBe(27);
  const options = page.locator('dialog[open] button');
  await expect(options).toHaveCount(3);
  await options.first().click();
  const end = await page.evaluate(() => {
    const g = window.__game;
    const { generator } = g.getState();
    g.teleportPlayer(generator.x, 0, generator.z);
    g.interact();
    g.advance(7);
    return g.getState();
  });
  expect(end.credits).toBe(24);
  expect(end.wave).toBe(4);
  expect(end.phase).toBe('playing');
});
