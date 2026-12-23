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
  for (let i = 0; i < 14 && g.getState().objective.step !== step; i++) { g.completeObjectiveStep(); g.advance(0.1); }
  return g.getState();
}, step);
const saved = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('pd.save') || 'null'));

test('the lights wake the building, and a hurt Super breaks through the stairs instead of dying', async ({ page }) => {
  const errors = await boot(page);
  await page.evaluate(() => { const g = window.__game; g.killAllZombies(); g.advance(2.5); });
  const s = await to(page, 'boss');
  const woken = s.zombies.filter((z: any) => z.type !== 'boss');
  expect(woken.length).toBeGreaterThanOrEqual(4);
  for (const z of woken) expect(Math.hypot(z.x - s.player.x, z.z - s.player.z)).toBeGreaterThan(6.5);
  expect(s.doors.find((d: any) => d.name === 'stairs').locked).toBe(true);
  const r = await page.evaluate(() => {
    const g = window.__game, boss = () => g.getState().zombies.find((z: any) => z.type === 'boss');
    g.teleportPlayer(29, 0, 14); g.lookAt(boss().x, boss().z, 1.4);
    let low = 600, fled = false, t = 0;
    for (; t < 90 && g.getState().objective.step === 'boss'; t += 0.1) {
      const b = boss();
      if (b) { low = Math.min(low, b.hp); fled ||= b.state === 'flee'; g.lookAt(b.x, b.z, 1.3); g.giveItem('ammo'); g.switchWeapon('pistol'); g.attack(); if (!g.getState().player.ammo) g.reload?.(); }
      g.advance(0.1);
    }
    return { low, fled, t, s: g.getState() };
  });
  expect(r.fled).toBe(true);
  expect(r.low).toBe(360);
  expect(r.s.objective).toMatchObject({ step: 'climb', superStage: 1, bossDead: false });
  expect(r.s.doors.find((d: any) => d.name === 'stairs')).toMatchObject({ locked: false, open: true });
  expect(r.s.zombies.some((z: any) => z.type === 'boss')).toBe(false);
  // The way up to 3B is quiet: only the top floor and the listener are awake yet.
  expect(r.s.zombies.filter((z: any) => z.x > 85).length).toBe(9);
  expect((await saved(page)).step).toBe('climb');
  // Once the survivors send the player on the errand, the two quiet storeys fill.
  const woke = await to(page, 'battery');
  expect(woke.zombies.filter((z: any) => z.x > 85 && z.state !== 'dead').length).toBeGreaterThanOrEqual(22);
  expect(errors).toEqual([]);
});

test('climb, key, battery, ambush and radio can be walked through, with no fight at the radio', async ({ page }) => {
  test.setTimeout(110_000);
  const errors = await boot(page);
  await to(page, 'climb');
  const walk = (x: number, z: number) => page.evaluate(([x, z]) => {
    const g = window.__game; let t = 0;
    if (!g.botWalkTo(x, z)) return -1;
    for (; t < 90 && Math.hypot(g.getState().player.x - x, g.getState().player.z - z) > 0.5; t += 0.1) g.advance(0.1);
    return t;
  }, [x, z]);
  const step = () => page.evaluate(() => { const g = window.__game; g.advance(0.1); return g.getState(); });
  const reach = async (x: number, z: number) => { const t = await walk(x, z); expect(t, `${x},${z}`).toBeGreaterThanOrEqual(0); expect(t).toBeLessThan(90); };
  await reach(90 + 29, 40 + 25);
  expect((await step()).objective.step).toBe('refuge');
  await page.evaluate(() => window.__game.completeObjectiveStep());
  expect((await step()).objective.step).toBe('battery');
  expect((await step()).doors.find((d: any) => d.name === '2C').locked).toBe(true);
  await reach(90 + 26, 25);
  expect((await step()).player.items).toContain('flatkey');
  await reach(90 + 33.5, 20.9);
  await page.evaluate(() => { const g = window.__game; g.lookAt(90 + 33.5, 22); g.advance(0.05); g.interact(); g.advance(0.5); });
  expect((await step()).doors.find((d: any) => d.name === '2C').locked).toBe(false);
  await reach(90 + 34, 28.3);
  let s = await step();
  expect(s.player.items).toContain('battery');
  expect(s.objective).toMatchObject({ step: 'radio', superStage: 2 });
  const boss = s.zombies.find((z: any) => z.type === 'boss');
  expect(boss.hp).toBe(360);
  expect(Math.hypot(boss.x - s.player.x, boss.z - s.player.z)).toBeGreaterThan(9);
  // He finds the player, and gives up in the end.
  const hunt = await page.evaluate(() => { const g = window.__game; let near = 99, t = 0; for (; t < 100 && g.getState().objective.superStage === 2; t += 0.1) { g.advance(0.1); const s = g.getState(), b = s.zombies.find((z: any) => z.type === 'boss'); if (b) near = Math.min(near, Math.hypot(b.x - s.player.x, b.z - s.player.z)); } return { near, t }; });
  expect(hunt.near).toBeLessThan(3);
  expect(hunt.t).toBeLessThan(90);
  await reach(90 + 4.6, -40 + 24.8);
  await page.evaluate(() => { const g = window.__game; g.lookAt(90 + 2.6, -40 + 24.8); g.advance(0.05); g.interact(); g.advance(0.1); });
  s = await step();
  // He hears the call and goes up to wait. The next time is the lobby.
  expect(s.objective).toMatchObject({ step: 'gather', superStage: 5, bossDead: false });
  expect(s.zombies.some((z: any) => z.type === 'boss' && z.state !== 'dead')).toBe(false);
  // A save from the old fight after the radio carries on with the bus.
  await page.evaluate(() => { const s = JSON.parse(localStorage.getItem('pd.save')!); s.step = 'hunt'; s.stage = 4; localStorage.setItem('pd.save', JSON.stringify(s)); });
  await page.reload();
  await page.waitForFunction(() => !!window.__game);
  await page.click('#continueBtn');
  s = await step();
  expect(s.objective).toMatchObject({ step: 'gather', superStage: 5 });
  expect(errors).toEqual([]);
});

test('every Act 2 checkpoint can be continued', async ({ page }) => {
  const errors = await boot(page);
  for (const id of ['climb', 'refuge', 'battery', 'radio']) {
    const before = await to(page, id);
    await page.reload();
    await page.waitForFunction(() => !!window.__game);
    await page.click('#continueBtn');
    const s = await page.evaluate(() => { const g = window.__game; g.setGodMode(true); g.advance(0.1); return g.getState(); });
    expect(s.objective.step, id).toBe(id);
    expect(s.storey, id).toBe(before.storey);
    expect([...s.player.items].sort()).toEqual([...before.player.items].sort());
    expect(s.doors.find((d: any) => d.name === 'stairs').locked).toBe(false);
  }
  expect(errors).toEqual([]);
});
