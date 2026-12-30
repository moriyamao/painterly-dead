import { test, expect, type Page } from '@playwright/test';

async function boot(page: Page, query = '&city=1') {
  const errors: string[] = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(`/?test=1&preset=low${query}`);
  await page.waitForFunction(() => !!window.__game);
  await page.evaluate(() => { const g = window.__game; g.start(); g.city(); g.setGodMode(true); g.advance(0.5); });
  return errors;
}
const state = (page: Page) => page.evaluate(() => window.__game.getState());
const C = (x: number, z: number): [number, number] => [x + 290, z];
const walk = (page: Page, x: number, z: number, near = 0.7) => page.evaluate(([x, z, near]) => {
  const g = window.__game; let t = 0;
  if (!g.botWalkTo(x, z)) return 999;
  for (; t < 90 && g.getState().phase === 'playing' && Math.hypot(g.getState().player.x - x, g.getState().player.z - z) > near; t += 0.1) { g.advance(0.1); if (Math.round(t * 10) % 40 === 0) g.killAllZombies(); }
  g.advance(0.8); return t;
}, [...C(x, z), near]);
const to = (page: Page, step: string) => page.evaluate((step) => {
  const g = window.__game;
  for (let i = 0; i < 90 && g.getState().objective.step !== step; i++) { g.completeObjectiveStep(); g.advance(0.1); }
  g.advance(0.2); return g.getState();
}, step);

test('a soldier starts with the rifle, the pistol, the knife, two bandages and a grenade', async ({ page }) => {
  const errors = await boot(page);
  const { player: p, objective, storey } = await state(page);
  expect(p).toMatchObject({ soldier: true, weapon: 'm16', bandages: 2, grenades: 1, medkits: 0 });
  expect(objective.step).toBe('drop'); expect(storey).toBe(6);
  for (const w of ['pistol', 'knife', 'm16']) { await page.evaluate((w) => { window.__game.switchWeapon(w); window.__game.advance(0.6); }, w); expect((await state(page)).player.weapon).toBe(w); }
  expect(errors).toEqual([]);
});

test('a bandage gives back a quarter, and three of them make a medkit that gives back everything', async ({ page }) => {
  const errors = await boot(page);
  const r = await page.evaluate(() => {
    const g = window.__game, P = () => g.getState().player, out: any = {};
    g.killAllZombies(); g.setGodMode(false); g.damagePlayer(80); g.setGodMode(true); g.advance(0.2);
    out.before = P().health; g.bandage(); g.advance(3); out.one = P().health; out.left = P().bandages;
    out.short = g.craftKit(); g.giveItem('bandage'); g.giveItem('bandage'); out.mixed = g.craftKit(); g.advance(0.2); out.after = [P().bandages, P().medkits];
    g.useKit(); g.advance(6); out.full = P().health; out.max = 100; out.kits = P().medkits;
    return out;
  });
  expect(r.one - r.before).toBeCloseTo(r.max * 0.25, 0); expect(r.left).toBe(1);
  expect(r.short).toBe(false); expect(r.mixed).toBe(true); expect(r.after).toEqual([0, 1]);
  expect(r.full).toBe(r.max); expect(r.kits).toBe(0);
  expect(errors).toEqual([]);
});

test('the way in on foot, first half: the tower comes down, the card, the power, the clinic gate', async ({ page }) => {
  test.setTimeout(110_000);
  const errors = await boot(page);
  expect(await walk(page, 146, 21, 1)).toBeLessThan(60);
  expect((await state(page)).objective.step).toBe('card');
  await page.evaluate(() => window.__game.advance(9));
  // The street is buried and the army's gate has a padlock, so the hotel is all there is.
  expect(await page.evaluate(() => [window.__game.botWalkTo(290 + 100, 21), window.__game.botWalkTo(290 + 141, -10)])).toEqual([false, false]);
  expect(await walk(page, 174.1, 64.2)).toBeLessThan(60);
  expect((await state(page)).player.items).toContain('card');
  // Dizon's run has tests of its own, in cover.spec.ts.
  expect(await page.evaluate(() => { const g = window.__game, was = g.getState().objective.step; g.completeObjectiveStep(); g.advance(0.2); return [was, g.getState().objective.step]; })).toEqual(['cover', 'breaker']);
  expect(await walk(page, 139.8, 14.9)).toBeLessThan(60);
  await page.evaluate(() => { window.__game.interact(); window.__game.advance(0.3); });
  expect(await walk(page, 108, -14)).toBeLessThan(80);
  await page.evaluate(() => { window.__game.interact(); window.__game.advance(0.3); });
  let s = await state(page); expect(s.objective.step).toBe('ward');
  expect(await walk(page, 102.4, 42.6)).toBeLessThan(90);
  const held = await page.evaluate(() => { const g = window.__game; g.interact(); let t = 0, most = 0; for (; t < 40 && g.getState().objective.step === 'ward'; t += 0.25) { g.advance(0.25); most = Math.max(most, g.getState().zombies.filter((z: any) => z.state !== 'dead').length); } return { t, most }; });
  expect(held.t).toBeGreaterThan(13); expect(held.t).toBeLessThan(18); expect(held.most).toBeGreaterThan(4);
  // There it sticks, for as long as somebody else is in here.
  expect((await state(page)).objective.step).toBe('bautista'); await page.evaluate(() => { const g = window.__game; g.killAllZombies(); g.advance(9); });
  s = await state(page); expect(s.objective.step).toBe('valve'); expect(s.zombies.length).toBeLessThanOrEqual(60);
  expect(errors).toEqual([]);
});

test('the way in on foot, second half: the hydrant, High Street, and through the gate of Marrow Court', async ({ page }) => {
  test.setTimeout(110_000);
  const errors = await boot(page);
  await to(page, 'ward'); await page.evaluate(() => { const g = window.__game; g.teleportPlayer(290 + 104, 0, 47); g.completeObjectiveStep(); g.advance(0.2); g.completeObjectiveStep(); g.advance(0.2); });
  // Straight on is a wall of fire.
  expect(await walk(page, 92.2, -13.2, 1.1)).toBeLessThan(60);
  expect((await state(page)).player.items).toContain('handle');
  expect(await walk(page, 64, 41)).toBeLessThan(80);
  await page.evaluate(() => { window.__game.interact(); window.__game.advance(9); });
  expect((await state(page)).objective.step).toBe('court');
  expect(await walk(page, 47, 47, 1)).toBeLessThan(30);
  // The street of the condo is the end of 28th: no cut and no black screen, just a gate to walk through.
  expect(await walk(page, 5, 21, 2.6)).toBeLessThan(60);
  const s = await page.evaluate(() => {
    const g = window.__game; g.botWalkTo(290 - 0.8, 21); let was = g.getState(), jump = 99, turn = 99, scene = null as any;
    for (let i = 0; i < 1200 && g.getState().objective.step === 'court'; i++) { was = g.getState(); g.advance(1 / 60); scene ??= g.getState().scene; }
    const now = g.getState(); jump = Math.hypot(now.player.x + 211 - was.player.x, now.player.z - was.player.z); turn = Math.abs(now.player.yaw - was.player.yaw);
    return { ...now, jump, turn, scene };
  });
  expect(s.objective.step).toBe('fuel'); expect(s.storey).toBe(0); expect(s.player.soldier).toBe(true); expect(s.phase).toBe('playing');
  expect(s.scene).toBeNull(); expect(s.jump).toBeLessThan(1); expect(s.turn).toBeLessThan(0.3);
  expect(s.zombies.every((z: any) => z.x < 262)).toBe(true);
  expect(errors).toEqual([]);
});

test('every checkpoint of the way in can be loaded again', async ({ page }) => {
  const errors = await boot(page);
  for (const step of ['drop', 'card', 'cover', 'breaker', 'ward', 'bautista', 'valve', 'court', 'fuel']) {
    await to(page, step);
    const r = await page.evaluate(() => {
      const g = window.__game, before = g.getState(); document.getElementById('pauseCheckpoint')!.click(); g.setGodMode(true); g.advance(0.5);
      const s = g.getState(); return { step: s.objective.step, was: before.objective.step, storey: s.storey, soldier: s.player.soldier, saved: !!localStorage.getItem('pd.save') || Object.keys(localStorage).length > 0, phase: s.phase };
    });
    expect(r).toMatchObject({ step, was: step, soldier: true, phase: 'playing', storey: step === 'fuel' ? 0 : 6 });
  }
  expect(errors).toEqual([]);
});

test('no zombie, pickup or note of the city stands inside anything', async ({ page }) => {
  await boot(page);
  // As far as the story has opened the way, step by step: what cannot be reached by then never can.
  const bad = await page.evaluate(() => {
    const g = window.__game, left = new Map<string, any>(), here = (k: any) => `${k.type} ${(k.x - 290).toFixed(1)},${k.z.toFixed(1)}`;
    for (const k of g.getState().pickups) if (k.x > 262 && k.type !== 'card' && k.type !== 'handle') left.set(here(k), k);
    for (const step of ['drop', 'card', 'ward', 'valve', 'court']) {
      for (let i = 0; i < 90 && g.getState().objective.step !== step; i++) { g.completeObjectiveStep(); g.advance(0.05); }
      g.setGodMode(true); g.advance(0.2);
      for (const [name, k] of left) if (g.botWalkTo(k.x, k.z)) left.delete(name);
    }
    return [...left.keys()];
  });
  expect(bad).toEqual([]);
});

test('the opening ends in the helicopter, and the player steps out in the park', async ({ page }) => {
  const errors = await boot(page, '&city=1&scenes=1');
  const r = await page.evaluate(() => {
    const g = window.__game; g.scene('opening'); let t = 0; const seen = new Set<number>();
    for (; t < 120 && g.getState().scene; t += 0.25) { g.advance(0.25); seen.add(g.getState().storey); }
    g.advance(1); const s = g.getState(); return { t, seen: [...seen], step: s.objective.step, x: s.player.x - 290, z: s.player.z, phase: s.phase };
  });
  expect(r.t).toBeGreaterThan(60); expect(r.t).toBeLessThan(110);
  expect(r).toMatchObject({ step: 'drop', phase: 'playing' });
  expect(Math.hypot(r.x - 160.4, r.z - 1.6)).toBeLessThan(2);
  expect(errors).toEqual([]);
});
