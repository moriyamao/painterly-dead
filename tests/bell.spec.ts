import { expect, test, type Page } from '@playwright/test';

/** Mr. Pruitt's wife's bell: found in 4C, rung with N, and the one thing he still stops for. */
async function boot(page: Page) {
  const errors: string[] = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); }); page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('/?test=1&preset=low'); await page.waitForFunction(() => !!window.__game);
  return errors;
}

test('it is on the boxes in 4C, and it is kept in a save', async ({ page }) => {
  const errors = await boot(page);
  const r = await page.evaluate(() => {
    const g = window.__game; g.start(); g.setGodMode(true);
    for (let i = 0; i < 40 && g.getState().objective.step !== 'radio'; i++) { g.completeObjectiveStep(); g.advance(0.1); }
    g.killAllZombies(); g.advance(2.5); g.setDoor('4C', true);
    const at = g.getState().pickups.find((k: any) => k.type === 'bell'), before = g.getState().player.items.includes('bell');
    g.teleportPlayer(at.x - 1.9, 0, at.z); g.botWalkTo(at.x - 0.8, at.z); for (let t = 0; t < 4; t += 0.1) g.advance(0.1);
    return { before, after: g.getState().player.items.includes('bell'), left: g.getState().pickups.filter((k: any) => k.type === 'bell').length };
  });
  expect(r).toEqual({ before: false, after: true, left: 0 });
  const kept = await page.evaluate(async () => {
    const { Game } = await import('/src/game.ts' as any), a = new Game(false, 'normal'), b = new Game(false, 'normal');
    a.start(); a.giveItem('bell'); a.saveCheckpoint(); b.start(); b.restore(JSON.parse(JSON.stringify(a.checkpoint)));
    return [b.items.has('bell'), b.pickups.filter((k: any) => k.type === 'bell' && !k.taken).length];
  });
  expect(kept).toEqual([true, 0]);
  expect(errors).toEqual([]);
});

/** The lobby in the last fight, with him four metres off and nothing between. */
const lobby = `async () => {
  const { Game } = await import('/src/game.ts'), g = new Game(false, 'normal'); g.cinema.enabled = false; g.phase = 'playing'; g.setGodMode(true); g.rnd = () => 0.5;
  for (let i = 0; i < 90 && g.getState().objective.step !== 'final'; i++) { g.completeObjectiveStep(); g.advance(0.1); }
  g.zombies.length = 0; g.teleportPlayer(28.6, 0, 7); g.advance(0.1);
  const b = g.boss = g.spawnZombie('boss', 32, 10); b.state = 'chase';
  return { g, b };
}`;

test('he puts everything down for six seconds, once, and the others hold their fire', async ({ page }) => {
  const errors = await boot(page);
  const r = await page.evaluate(async (lobby) => {
    const { g, b } = await (0, eval)(lobby)(), out: any = {};
    out.without = [g.moves.ring(), b.state]; g.giveItem('bell'); out.rang = g.moves.ring();
    for (let t = 0; t < 1 && b.state !== 'heed'; t += 0.05) g.advance(0.05);
    const hp = b.hp, x = b.x, z = b.z; let t = 0, moved = 0;
    for (; t < 12 && b.state === 'heed'; t += 0.1) { g.advance(0.1); moved = Math.max(moved, Math.hypot(b.x - x, b.z - z)); if (t > 2 && t < 2.1) out.away = Math.cos(b.yaw - Math.atan2(g.player.x - b.x, g.player.z - b.z)); }
    out.t = t; out.moved = moved; out.hurt = hp - b.hp; out.after = b.state; out.hears = !!g.bellHearer;
    g.moves.ring(); g.advance(1); out.again = b.state === 'heed';
    return out;
  }, lobby);
  expect(r.without).toEqual([false, 'chase']); expect(r.rang).toBe(true);
  expect(r.t).toBeGreaterThan(5.7); expect(r.t).toBeLessThan(6.4);
  expect(r.moved).toBeLessThan(0.3); expect(r.away).toBeLessThan(0.3); expect(r.hurt).toBe(0);
  expect(r.after).toBe('chase'); expect(r.hears).toBe(false); expect(r.again).toBe(false);
  expect(errors).toEqual([]);
});

test('the shot that wakes him counts twice, and only that one', async ({ page }) => {
  const errors = await boot(page);
  const r = await page.evaluate(async (lobby) => {
    const { g, b } = await (0, eval)(lobby)(); g.people.length = 0;
    const shot = () => { const hp = b.hp; g.player.cooldown = 0; g.lookAt(b.x, b.z, 1.3); g.attack(); return hp - b.hp; };
    const plain = shot(); g.giveItem('bell'); g.advance(1); b.x = 32; b.z = 10; g.moves.ring();
    for (let t = 0; t < 1 && b.state !== 'heed'; t += 0.05) g.advance(0.05);
    g.advance(2); const listening = shot(), after = b.state; g.advance(1);
    return { plain, listening, after, next: shot() };
  }, lobby);
  expect(r.plain).toBeGreaterThan(0); expect(r.listening).toBeCloseTo(r.plain * 2, 5); expect(r.after).not.toBe('heed'); expect(r.next).toBeLessThan(r.listening);
  expect(errors).toEqual([]);
});

test('with nobody to stop for it, it only brings the dead', async ({ page }) => {
  const errors = await boot(page);
  const r = await page.evaluate(async () => {
    const { Game } = await import('/src/game.ts' as any), g = new Game(false, 'normal'); g.cinema.enabled = false; g.phase = 'playing'; g.setGodMode(true); g.zombies.length = 0; g.giveItem('bell');
    const p = g.player, z = g.spawnZombie('walker', p.x + 9, p.z); z.yaw = Math.PI / 2; z.state = 'wander';   // its back to the player
    const hears = !!g.bellHearer, rang = g.moves.ring(); g.advance(0.6);
    return { hears, rang, state: z.state };
  });
  expect(r.hears).toBe(false); expect(r.rang).toBe(true); expect(['investigate', 'chase', 'listen']).toContain(r.state);
  expect(errors).toEqual([]);
});
