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
  // The way up to 3B is quiet: only the top floor and the listener are awake.
  expect(r.s.zombies.filter((z: any) => z.x > 85).length).toBe(9);
  expect((await saved(page)).step).toBe('climb');
  expect(errors).toEqual([]);
});

test('climb, key, battery, ambush, radio and the last fight can be walked through', async ({ page }) => {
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
  await page.evaluate(() => { const g = window.__game; g.advance(0.4); g.lookAt(90 + 33.5, 22); g.advance(0.05); g.interact(); g.advance(0.5); });
  expect((await step()).doors.find((d: any) => d.name === '2C').locked).toBe(false);
  await reach(90 + 34, 28.3);
  let s = await step();
  expect(s.player.items).toContain('battery');
  expect(s.objective).toMatchObject({ step: 'plug', superStage: 2 });
  const boss = s.zombies.find((z: any) => z.type === 'boss');
  expect(boss.hp).toBe(360);
  expect(Math.hypot(boss.x - s.player.x, boss.z - s.player.z)).toBeGreaterThan(9);
  // He finds the player, and gives up in the end.
  const hunt = await page.evaluate(() => { const g = window.__game; let near = 99, t = 0; for (; t < 100 && g.getState().objective.superStage === 2; t += 0.1) { g.advance(0.1); const s = g.getState(), b = s.zombies.find((z: any) => z.type === 'boss'); if (b) near = Math.min(near, Math.hypot(b.x - s.player.x, b.z - s.player.z)); } return { near, t }; });
  expect(hunt.near).toBeLessThan(3);
  expect(hunt.t).toBeLessThan(90);
  const press = (x: number, z: number) => page.evaluate(([x, z]) => { const g = window.__game; g.lookAt(x, z); g.advance(0.05); g.interact(); g.advance(0.1); return g.getState().objective.step; }, [x, z]);
  // The battery alone is not enough: the cable is in 4B, and it goes in at the window of 4D.
  await reach(90 + 4.6, -40 + 24.8); expect(await press(90 + 2.6, -40 + 24.8)).toBe('aerial');
  await reach(90 + 15.5, -40 + 9.6); expect(await press(90 + 15.5, -40 + 8)).toBe('aerial');
  await reach(90 + 36.4, -40 + 31.58); expect((await step()).player.items).toContain('cable');
  await reach(90 + 15.5, -40 + 9.6); expect(await press(90 + 15.5, -40 + 8)).toBe('radio');
  await reach(90 + 4.6, -40 + 24.8); await press(90 + 2.6, -40 + 24.8);
  s = await step();
  expect(s.objective).toMatchObject({ step: 'hunt', superStage: 4 });
  // A reload brings back the last fight, not a second one.
  await page.reload();
  await page.waitForFunction(() => !!window.__game);
  await page.click('#continueBtn');
  s = await step();
  expect(s.objective).toMatchObject({ step: 'hunt', superStage: 4 });
  expect(s.zombies.filter((z: any) => z.type === 'boss').map((z: any) => z.hp)).toEqual([360]);
  const after = await page.evaluate(() => { const g = window.__game; g.setGodMode(true); g.killAllZombies(); g.advance(22); return g.getState().objective; });
  expect(after).toMatchObject({ step: 'gather', superStage: 5, bossDead: false });
  expect(errors).toEqual([]);
});

test('every Act 2 checkpoint can be continued', async ({ page }) => {
  test.setTimeout(300_000);   // loads the game many times over
  const errors = await boot(page);
  for (const id of ['climb', 'refuge', 'battery', 'plug', 'aerial', 'radio', 'hunt']) {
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

test('the way up is quiet until the errand, and a continued run never fills it twice', async ({ page }) => {
  const errors = await boot(page);
  const up = () => page.evaluate(() => window.__game.getState().zombies.filter((z: any) => z.x > 85 && z.state !== 'dead').length);
  const again = async () => { await page.reload(); await page.waitForFunction(() => !!window.__game); await page.click('#continueBtn'); await page.evaluate(() => { window.__game.setGodMode(true); window.__game.advance(0.1); }); };
  await to(page, 'climb');
  await again();
  expect((await saved(page)).quiet).toBe(true); expect(await up()).toBe(9);
  // Too long on the way: everybody wakes, and the next checkpoint keeps them once.
  await page.evaluate(() => { for (let i = 0; i < 155; i++) window.__game.advance(1); });
  expect(await up()).toBe(22);
  await to(page, 'refuge');
  expect((await saved(page)).quiet).toBeUndefined();
  await again();
  expect(await up()).toBe(22);
  await to(page, 'battery');
  await page.evaluate(() => window.__game.advance(0.5));
  expect(await up()).toBeLessThanOrEqual(25);
  expect(errors).toEqual([]);
});

test('the harbour is quiet until the flare is found', async ({ page }) => {
  const errors = await boot(page);
  const here = () => page.evaluate(() => window.__game.getState().zombies.filter((z: any) => z.x > 195 && z.state !== 'dead').length);
  await to(page, 'leave'); await page.evaluate(() => { const g = window.__game; g.completeObjectiveStep(); g.advance(0.3); });
  for (let i = 0; i < 2; i++) {
    expect((await page.evaluate(() => window.__game.getState())).objective.step).toBe('harbour'); expect(await here()).toBe(0);
    if (!i) { await page.reload(); await page.waitForFunction(() => !!window.__game); await page.click('#continueBtn'); await page.evaluate(() => { window.__game.setGodMode(true); window.__game.advance(0.2); }); }
  }
  await page.evaluate(() => { const g = window.__game; g.completeObjectiveStep(); g.advance(1); });
  expect(await here()).toBeGreaterThan(5);
  expect(errors).toEqual([]);
});

test('the call from 4A names the people Ines introduced, or else counts them, and is never made twice', async ({ page }) => {
  const errors = await boot(page);
  const atRadio = () => page.evaluate(() => { const g = window.__game; g.killAllZombies(); g.teleportPlayer(90 + 4.6, 0, -40 + 24.8); g.lookAt(90 + 2.6, -40 + 24.8); g.advance(0.05); window.__perf.draw(); return document.getElementById('prompt')!.textContent!; });
  const call = () => page.evaluate(() => { const g = window.__game; g.interact(); g.advance(0.1); window.__perf.draw(); return { line: document.getElementById('msg')!.textContent!, step: g.getState().objective.step }; });
  const meet = (id: string) => page.evaluate((id) => {
    const g = window.__game, k = g.getState().people.find((p: any) => p.id === id);
    for (let i = 0; i < 8 && !g.getState().talk; i++) { const a = Math.PI + i * Math.PI / 4; g.teleportPlayer(k.x + Math.sin(a) * 1.4, 0, k.z + Math.cos(a) * 1.4); g.lookAt(k.x, k.z, 1.4); g.advance(0.1); g.interact(); }
    return !!g.getState().talk;
  }, id);
  const leave = async () => { for (let i = 0; i < 12 && (await page.evaluate(() => !!window.__game.getState().talk)); i++) await page.evaluate(() => { const g = window.__game, t = g.getState().talk; if (t.replies.length) g.choose(t.replies.length - 1); else window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyE', bubbles: true })); }); };
  const again = async () => { await page.reload(); await page.waitForFunction(() => !!window.__game); await page.click('#continueBtn'); await page.evaluate(() => { window.__game.setGodMode(true); window.__game.advance(0.1); }); };

  // No battery, no call.
  await to(page, 'battery');
  expect(await atRadio()).toContain('needs a battery');
  // The two others alone do not give all three names.
  await to(page, 'radio');
  for (const id of ['student', 'groundskeeper']) { expect(await meet(id), id).toBe(true); await leave(); }
  expect(await atRadio()).toBe('E   Call for four people');
  let r = await call();
  expect(r.step).toBe('hunt');
  expect(r.line).toBe('RadioOh thank god. Four of you? Yeah, I\'ve got room. I\'m Nena, I\'m a bus driver and I\'ve still got my bus. Get to the transit office and I\'ll take you all.');
  // (The speaker's name stands in a box of its own, ahead of the words.) A continued run is past the call: the radio is quiet.
  await again();
  expect(await atRadio()).toBe('');
  expect((await page.evaluate(() => document.getElementById('msg')!.textContent!))).not.toContain('Nena');

  await page.evaluate(() => localStorage.clear());
  await page.reload(); await page.waitForFunction(() => !!window.__game);
  await page.evaluate(() => { const g = window.__game; g.start(); g.setGodMode(true); });
  await to(page, 'radio');
  expect(await meet('nurse')).toBe(true); await leave();
  expect(await atRadio()).toBe('E   Call for Ines, Theo and Mr. Okafor');
  r = await call();
  expect(r.step).toBe('hunt');
  expect(r.line).toBe('RadioOh thank god. Okay, Ines, Theo, Mr. Okafor and you, that\'s four. I\'m Nena, I\'m a bus driver and I\'ve still got my bus. Get to the transit office and I\'ll take you all.');
  expect(errors).toEqual([]);
});
