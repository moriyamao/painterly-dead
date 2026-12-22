import { test, expect, type Page } from '@playwright/test';

async function boot(page: Page) {
  const errors: string[] = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('/?test=1&preset=low');
  await page.waitForFunction(() => !!window.__game);
  return errors;
}
const state = (page: Page) => page.evaluate(() => window.__game.getState());
const saved = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('pd.save') || 'null'));

/** Pour one can, in trouble: hurt, out of ammo, with a walker close behind. */
async function pourInTrouble(page: Page) {
  await page.evaluate(() => {
    const g = window.__game;
    g.start();
    const s = g.getState(), can = s.pickups.find((k: any) => k.type === 'fuel');
    g.setGodMode(true);
    g.teleportPlayer(can.x, 0, can.z); g.advance(0.1);
    g.teleportPlayer(s.generator.x - 1.5, 0, s.generator.z);
    g.setGodMode(false); g.damagePlayer(90); g.setGodMode(true);
    g.switchWeapon('pistol');
    for (let i = 0; i < 80 && g.getState().player.ammo + g.getState().player.reserve > 0; i++) { g.attack(); g.advance(0.25); if (g.getState().player.reloading) g.advance(2.3); }
    g.teleportPlayer(s.generator.x - 1.5, 0, s.generator.z);
    g.spawnZombie('walker', s.generator.x - 3, s.generator.z);
    g.interact(); g.setGodMode(false);
  });
}

test('dying after a pour continues from the checkpoint, and the run can still be won', async ({ page }) => {
  const errors = await boot(page);
  await pourInTrouble(page);
  const before = await state(page), save = await saved(page);
  expect(before.objective).toMatchObject({ fuelDelivered: 1, step: 'fuel' });
  expect(save.player.health).toBe(10);
  expect(save.player.mag + save.player.reserve).toBe(0);
  await page.evaluate(() => { window.__game.advance(1); window.__game.damagePlayer(500); });
  const died = (await state(page)).time;
  await expect(page.locator('#deathCheckpoint')).toBeVisible();
  await expect(page.locator('#retryBtn')).toHaveText('Start over');
  await page.click('#deathCheckpoint');
  const s = await state(page);
  expect(s.phase).toBe('playing');
  expect(s.time).toBeCloseTo(died, 5);
  expect(s.objective).toMatchObject({ fuelDelivered: 1, powerOn: false, step: 'fuel' });
  expect(s.player.health).toBe(50);
  expect(s.player.ammo + s.player.reserve).toBe(12);
  expect(s.player.fuelCarried).toBe(0);
  expect(s.pickups.filter((k: any) => k.type === 'fuel').length).toBe(2);
  expect(s.kills).toBe(save.kills);
  expect(s.zombies.length).toBe(save.zombies.length);
  for (const z of s.zombies) expect(Math.hypot(z.x - s.player.x, z.z - s.player.z)).toBeGreaterThan(9);
  await page.evaluate(() => {
    const g = window.__game;
    g.setGodMode(true);
    for (const k of g.getState().pickups.filter((k: any) => k.type === 'fuel')) { g.teleportPlayer(k.x, 0, k.z); g.advance(0.1); }
    const at = g.getState().generator;
    g.teleportPlayer(at.x - 1.5, 0, at.z); g.interact(); g.killAllZombies(); g.advance(3);
  });
  expect((await state(page)).phase).toBe('won');
  expect(await saved(page)).toBeNull();
  expect(errors).toEqual([]);
});

test('the boss checkpoint survives a page reload with doors and power intact', async ({ page }) => {
  const errors = await boot(page);
  await expect(page.locator('#continueBtn')).toBeHidden();
  const before = await page.evaluate(() => {
    const g = window.__game;
    g.start(); g.setGodMode(true);
    const doors = g.getState().doors.filter((d: any) => d.name !== 'exit');
    g.barricadeDoor(doors[0].name); g.setDoor(doors[1].name, !doors[1].open);
    g.completeObjectiveStep(); g.completeObjectiveStep(); g.completeObjectiveStep();
    return g.getState();
  });
  expect(before.objective.step).toBe('boss');
  await page.reload();
  await page.waitForFunction(() => !!window.__game);
  await expect(page.locator('#continueBtn')).toContainText('The Super');
  await page.click('#continueBtn');
  const s = await state(page);
  expect(s.objective).toMatchObject({ fuelDelivered: 3, powerOn: true, bossSpawned: true, bossDead: false, step: 'boss' });
  const doors = (g: any) => g.doors.map((d: any) => [d.name, d.open, d.locked, d.barricaded]);
  expect(doors(s)).toEqual(doors(before));
  expect(s.zombies.filter((z: any) => z.type === 'boss').map((z: any) => z.hp)).toEqual([600]);
  await page.evaluate(() => { const g = window.__game; g.setGodMode(true); g.killAllZombies(); g.advance(3); });
  expect((await state(page)).phase).toBe('won');
  expect(errors).toEqual([]);
});

test('a new run keeps the old save until its own first checkpoint', async ({ page }) => {
  await boot(page);
  await pourInTrouble(page);
  const old = await saved(page);
  await page.reload();
  await page.waitForFunction(() => !!window.__game);
  await page.click('#startBtn');
  await page.evaluate(() => { window.__game.advance(0.1); window.__game.damagePlayer(500); });
  await expect(page.locator('#deathCheckpoint')).toBeHidden();
  await expect(page.locator('#retryBtn')).toHaveText('Try again');
  expect(await saved(page)).toEqual(old);
});

test('going back or quitting from the pause menu keeps the run clock', async ({ page }) => {
  await boot(page);
  await pourInTrouble(page);
  await page.evaluate(() => { window.__game.setGodMode(true); window.__game.advance(20); });
  const t = (await state(page)).time;
  await page.keyboard.press('KeyP');
  await page.click('#pauseCheckpoint');
  expect((await state(page)).time).toBeCloseTo(t, 5);
  await page.evaluate(() => { window.__game.setGodMode(true); window.__game.advance(10); });
  await page.keyboard.press('KeyP');
  await page.click('#quitBtn');
  await expect(page.locator('#startBtn')).toHaveText('New game');
  await page.click('#continueBtn');
  const s = await state(page);
  expect(s.time).toBeCloseTo(t + 10, 1);
  expect(s.objective.fuelDelivered).toBe(1);
});

test('damaged saves are ignored and waves never save', async ({ page }) => {
  const errors = await boot(page);
  await pourInTrouble(page);
  const good = await saved(page);
  const bad = ['{', '[]', '7', JSON.stringify({ ...good, v: 2 }), JSON.stringify({ ...good, mode: 'toString' }), JSON.stringify({ ...good, step: 'boss' }),
    JSON.stringify({ ...good, player: { ...good.player, x: null } }), JSON.stringify({ ...good, zombies: [{ type: 'boss', x: 1, z: 1, hp: 1 }] }), JSON.stringify({ ...good, doors: undefined })];
  for (const text of bad) {
    await page.evaluate((t) => localStorage.setItem('pd.save', t), text);
    await page.reload();
    await page.waitForFunction(() => !!window.__game);
    await expect(page.locator('#continueBtn'), text.slice(0, 60)).toBeHidden();
  }
  await page.evaluate(() => localStorage.removeItem('pd.save'));
  await page.selectOption('#mode', 'waves');
  await page.click('#startBtn');
  await page.evaluate(() => { const g = window.__game; g.advance(8); g.damagePlayer(500); });
  await expect(page.locator('#deathCheckpoint')).toBeHidden();
  expect(await saved(page)).toBeNull();
  expect(errors).toEqual([]);
});
