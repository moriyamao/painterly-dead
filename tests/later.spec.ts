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
  g.advance(3.5);   // past the title card
  return g.getState();
}, step);
const walk = (page: Page, x: number, z: number, near = 0.6) => page.evaluate(([x, z, near]) => {
  const g = window.__game; let t = 0;
  if (!g.botWalkTo(x, z)) return 999;
  for (; t < 90 && g.getState().phase === 'playing' && Math.hypot(g.getState().player.x - x, g.getState().player.z - z) > near; t += 0.1) g.advance(0.1);
  return t;
}, [x, z, near]);
const state = (page: Page) => page.evaluate(() => window.__game.getState());
const D = (x: number, z: number): [number, number] => [x + 150, z], H = (x: number, z: number): [number, number] => [x + 200, z];

test('Act 4 on foot: the driver, the fuse, two people who turn, the gate and the bus', async ({ page }) => {
  test.setTimeout(110_000);
  const errors = await boot(page);
  let s = await to(page, 'depot');
  expect(s.storey).toBe(4);
  expect(s.people.map((p: any) => p.id).sort()).toEqual(['cleaner', 'conductor', 'driver', 'groundskeeper', 'mechanic', 'nurse', 'student']);
  expect(s.zombies.filter((z: any) => z.x > 140)).toEqual([]);   // quiet until Nena has spoken
  // Nena says what to do.
  await page.evaluate(() => { const g = window.__game, k = g.getState().people.find((p: any) => p.id === 'driver'); g.killAllZombies(); g.teleportPlayer(k.x, 0, k.z + 1.4); g.lookAt(k.x, k.z, 1.6); g.advance(0.2); g.interact(); g.choose(-1);
    g.choose(g.getState().talk.replies.findIndex((r: string) => r.includes('do we do now'))); g.choose(-1); g.choose(g.getState().talk.replies.length - 1); g.advance(0.2); });
  s = await state(page);
  expect(s.objective.step).toBe('diesel');
  const met = s.zombies.filter((z: any) => z.x > 140);
  expect(met.length).toBeGreaterThan(5);
  for (const z of met) expect(Math.hypot(z.x - s.player.x, z.z - s.player.z)).toBeGreaterThan(8);
  // The bus is empty: the can, the pump, the tank.
  const press = () => page.evaluate(() => { const g = window.__game; g.advance(0.1); g.interact(); g.advance(0.2); return g.getState().objective.step; });
  expect(await walk(page, ...D(19.8, 6), 0.8)).toBeLessThan(20); expect(await press()).toBe('diesel');   // nothing to put it in yet
  expect(await walk(page, ...D(21.6, -34.3), 0.35)).toBeLessThan(60); expect((await state(page)).player.items).toContain('jerry');
  expect(await walk(page, ...D(19.8, 6), 0.8)).toBeLessThan(60); expect(await press()).toBe('pour');
  expect(await walk(page, ...D(13.4, 8.6), 0.8)).toBeLessThan(20); expect(await press()).toBe('fuse');
  expect(await walk(page, ...D(5, 31.8), 1)).toBeLessThan(40);
  await page.evaluate(() => { const g = window.__game, k = g.getState().pickups.find((p: any) => p.type === 'fuse'); if (k) { g.botWalkTo(k.x, k.z); g.advance(2); } });
  s = await state(page);
  expect(s.player.items).toContain('fuse');
  expect(s.objective.step).toBe('turned');
  // Ben turns in front of the player, then Carlo.
  expect(await walk(page, ...D(18, 17.6), 1)).toBeLessThan(30);
  const turned = await page.evaluate(() => {
    const g = window.__game, risen = new Set<string>(); let seen = 0, t = 0;
    for (; t < 40; t += 0.25) { g.advance(0.25); seen = Math.max(seen, g.getState().people.filter((p: any) => p.turning > 0).length); for (const z of g.getState().zombies) if (z.was) risen.add(z.was); if (g.getState().people.length === 5) break; }
    const z = [...risen].sort();   // the others may put one down before the second rises
    return { seen, t, z, step: g.getState().objective.step };
  });
  expect(turned.seen).toBeGreaterThan(0); expect(turned.t).toBeLessThan(30);
  expect(turned.z).toEqual(['conductor', 'mechanic']); expect(turned.step).toBe('turned');
  await page.evaluate(() => { window.__game.killAllZombies(); window.__game.advance(0.3); });
  expect((await state(page)).objective.step).toBe('gate');
  expect(await walk(page, ...D(34, 32), 1.2)).toBeLessThan(40);
  await page.evaluate(() => { window.__game.advance(0.1); window.__game.interact(); window.__game.advance(0.2); });
  // With the power back somebody is on the radio, and wants an answer.
  expect((await state(page)).objective.step).toBe('orders'); expect(await walk(page, ...D(31.75, 31.9), 0.5)).toBeLessThan(20);
  await page.evaluate(() => { const g = window.__game; g.lookAt(181.75, 33.6, 0.8); g.advance(0.1); g.interact(); g.choose(-1); g.choose(g.getState().talk.replies.findIndex((r: string) => r.includes('coming with me'))); for (let i = 0; i < 12 && g.getState().talk; i++) { g.choose(-1); const n = g.getState().talk?.replies.length; if (n) g.choose(n - 1); else for (const type of ['keydown', 'keyup']) window.dispatchEvent(new KeyboardEvent(type, { code: 'KeyE' })); } g.advance(0.3); });
  expect((await state(page)).objective.step).toBe('lock');
  expect(await walk(page, ...D(36.4, 11), 0.8)).toBeLessThan(40); expect(await press()).toBe('lock');   // no key yet
  expect(await walk(page, ...D(8, 69.3), 0.35)).toBeLessThan(80); expect((await state(page)).player.items).toContain('gatekey');
  expect(await walk(page, ...D(36.4, 11), 0.8)).toBeLessThan(80); expect(await press()).toBe('hold');
  await page.evaluate(() => window.__game.teleportPlayer(166, 0, 15));
  const hold = await page.evaluate(() => {
    const g = window.__game; let peak = 0, near = 99, t = 0; const types = new Set<string>();
    for (; t < 90 && g.getState().objective.step === 'hold'; t += 0.5) { g.advance(0.5); const s = g.getState(), here = s.zombies.filter((z: any) => z.state !== 'dead' && z.x > 140); peak = Math.max(peak, here.length); for (const z of here) { near = Math.min(near, Math.hypot(z.x - s.player.x, z.z - s.player.z)); types.add(z.type); } }
    return { peak, near, t, types: [...types], bitten: g.getState().people.find((p: any) => p.id === 'groundskeeper').bitten, step: g.getState().objective.step };
  });
  expect(hold.peak).toBeGreaterThanOrEqual(5); expect(hold.peak).toBeLessThanOrEqual(16); expect(hold.near).toBeLessThan(2);
  expect(hold.types).toContain('screamer'); expect(hold.bitten).toBe(true); expect(hold.step).toBe('leave');
  await page.evaluate(() => { const g = window.__game; g.killAllZombies(); g.advance(0.2); });
  expect(await walk(page, ...D(17.65, 13.4), 1)).toBeLessThan(20);
  await page.evaluate(() => { window.__game.interact(); window.__game.advance(0.2); });
  // The bus is a ride now, and the harbour comes after it.
  expect(await state(page)).toMatchObject({ storey: 7, ride: { stage: 'way', breaks: 0 }, objective: { step: 'leave' } });
  await page.evaluate(() => { const g = window.__game; g.advance(1); for (let i = 0; i < 6; i++) { g.rideBreak(); g.advance(4); } g.advance(10); });
  expect(await state(page)).toMatchObject({ storey: 5, ride: null, card: 'The harbour', objective: { step: 'harbour' } });
  expect(errors).toEqual([]);
});

test('Act 5 on foot: the flare, Mr. Okafor, the jetty, the last thing and the ferry', async ({ page }) => {
  test.setTimeout(110_000);
  const errors = await boot(page);
  await to(page, 'harbour');
  await page.evaluate(() => { window.__game.killAllZombies(); window.__game.advance(2.5); });
  expect(await walk(page, ...H(6.2, -3.6), 1)).toBeLessThan(60);
  await page.evaluate(() => { const g = window.__game, k = g.getState().pickups.find((p: any) => p.type === 'flare'); if (k) { g.botWalkTo(k.x, k.z); g.advance(2); } });
  let s = await state(page);
  expect(s.player.items).toContain('flare'); expect(s.objective.step).toBe('goodbye');
  const said = await page.evaluate(() => { const g = window.__game, k = g.getState().people.find((p: any) => p.id === 'groundskeeper');
    let spot = null; for (const [dx, dz] of [[0, 1.4], [1.4, 0], [-1.4, 0], [0, -1.4]]) { g.teleportPlayer(k.x + dx, 0, k.z + dz); g.lookAt(k.x, k.z, 1.6); g.advance(0.1); g.interact(); if (g.getState().talk?.who === 'groundskeeper') { spot = [dx, dz]; break; } }
    if (!spot) return null; g.choose(-1); const i = g.getState().talk.replies.findIndex((r: string) => r.includes('wrong')); g.choose(i); g.choose(-1); const line = g.getState().talk.node; g.choose(0); for (let n = 0; n < 6 && g.getState().talk; n++) g.choose(-1); g.advance(0.2); return { i, line, open: !!g.getState().talk, said: g.getState().said }; });
  expect(said).toMatchObject({ i: 0, line: 'goodbye', open: false });
  const o = await page.evaluate(() => { const g = window.__game; let t = 0; for (; t < 15 && g.getState().people.some((p: any) => p.id === 'groundskeeper'); t += 0.25) g.advance(0.25); return { t, z: g.getState().zombies.find((z: any) => z.was === 'groundskeeper' && z.state !== 'dead') }; });
  expect(o.t).toBeLessThan(12); expect(o.z).toBeTruthy();
  await page.evaluate(() => { window.__game.killAllZombies(); window.__game.advance(0.3); });
  expect((await state(page)).objective.step).toBe('cartridge');
  const press = () => page.evaluate(() => { const g = window.__game; g.killAllZombies(); g.advance(0.1); g.interact(); g.advance(0.2); return g.getState().objective.step; });
  expect(await walk(page, ...H(48, -26.2), 0.3)).toBeLessThan(60); expect((await state(page)).objective.step).toBe('dockgate');
  // Nobody gets onto the jetty before the gate is open.
  expect(await page.evaluate(() => window.__game.walls().boxes.some((b: any) => b.minX < 223 && b.maxX > 223 && b.minZ < -10 && b.maxZ > -10.4 && b.maxY > 2))).toBe(true);
  expect(await walk(page, ...H(37.3, 42.65), 0.3)).toBeLessThan(60); expect((await state(page)).player.items).toContain('dockkey');
  expect(await walk(page, ...H(23, -8.8), 0.8)).toBeLessThan(60); expect(await press()).toBe('beacon');
  expect(await walk(page, ...H(23, -19), 1.2)).toBeLessThan(60);
  await page.evaluate(() => { window.__game.advance(0.1); window.__game.interact(); window.__game.advance(0.2); });
  expect((await state(page)).objective.step).toBe('signal');
  const hold = await page.evaluate(() => { const g = window.__game; let near = 99, t = 0; for (; t < 100 && g.getState().objective.step === 'signal'; t += 0.5) { g.advance(0.5); const s = g.getState(); for (const z of s.zombies) if (z.state !== 'dead' && z.x > 195) near = Math.min(near, Math.hypot(z.x - s.player.x, z.z - s.player.z)); } return { near, step: g.getState().objective.step }; });
  expect(hold.near).toBeLessThan(2.5); expect(hold.step).toBe('hulk');
  const met = await page.evaluate(() => { const g = window.__game; let t = 0; for (; t < 40; t += 0.25) { g.advance(0.25); const s = g.getState(), b = s.zombies.find((z: any) => z.type === 'hulk'); if (b && Math.hypot(b.x - s.player.x, b.z - s.player.z) < 3.5) return t; } return 99; });
  expect(met).toBeLessThan(30);
  await page.evaluate(() => { window.__game.killAllZombies(); window.__game.advance(0.3); });
  expect((await state(page)).objective.step).toBe('ferry');
  await page.evaluate(() => { const g = window.__game; g.advance(10); g.botWalkTo(223, -32.4); g.advance(6); });
  expect((await state(page)).phase).toBe('playing');   // it is not tied up yet
  expect(await walk(page, ...H(26.4, -31.4), 0.8)).toBeLessThan(20); await press();
  await page.evaluate(() => { const g = window.__game; g.botWalkTo(223, -32.4); g.advance(8); });
  s = await state(page);
  expect(s.phase).toBe('won');
  await expect(page.locator('#winText')).toContainText('ferry');
  expect(await page.evaluate(() => localStorage.getItem('pd.save'))).toBeNull();
  expect(errors).toEqual([]);
});

test('every checkpoint of Acts 4 and 5 can be continued', async ({ page }) => {
  test.setTimeout(300_000);
  const errors = await boot(page);
  const cast: Record<string, number> = { depot: 7, diesel: 7, pour: 7, fuse: 7, turned: 7, gate: 5, lock: 5, hold: 5, leave: 5, harbour: 5, goodbye: 5, cartridge: 4, dockgate: 4, beacon: 4, signal: 4, hulk: 4, ferry: 4 };
  for (const id of Object.keys(cast)) {
    await to(page, id === 'done' ? 'ferry' : id);
    const before = await state(page);
    await page.reload();
    await page.waitForFunction(() => !!window.__game);
    await page.click('#continueBtn');
    const s = await page.evaluate(() => { const g = window.__game; g.setGodMode(true); g.advance(0.3); return g.getState(); });
    expect(s.objective.step, id).toBe(id);
    expect(s.storey, id).toBe(before.storey);
    expect(s.people.length, id).toBe(cast[id]);
    expect(s.zombies.filter((z: any) => z.type === 'hulk').length, id).toBe(id === 'hulk' ? 1 : 0);
  }
  expect(errors).toEqual([]);
});

test('nobody is stuck if Mr. Okafor is left alone, and he only turns once', async ({ page }) => {
  const errors = await boot(page);
  await to(page, 'goodbye');
  const r = await page.evaluate(() => { const g = window.__game; g.teleportPlayer(222, 0, 31); let t = 0; for (; t < 70 && g.getState().people.some((p: any) => p.id === 'groundskeeper'); t++) g.advance(1); return { t, n: g.getState().zombies.filter((z: any) => z.was === 'groundskeeper').length }; });
  expect(r.t).toBeLessThan(60); expect(r.n).toBe(1);
  expect(errors).toEqual([]);
});
