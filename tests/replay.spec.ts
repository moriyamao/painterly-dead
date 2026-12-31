import { expect, test, type Page } from '@playwright/test';

/** Starting again from any part of the story, and having the time to read what people say. */
async function boot(page: Page, store: Record<string, unknown> = {}) {
  const errors: string[] = []; page.on('pageerror', (e) => errors.push(String(e)));
  await page.addInitScript((s) => { for (const [k, v] of Object.entries(s)) if (!sessionStorage.getItem(k)) { sessionStorage.setItem(k, '1'); localStorage.setItem(k, JSON.stringify(v)); } }, store);
  await page.goto('/?test=1&city=1&preset=low'); await page.waitForFunction(() => !!window.__game); return errors;
}
const WON = { 'pd.best': { time: 5000, kills: 100, accuracy: 50 } };

for (const ids of [['card', 'cover', 'bautista', 'fuel'], ['boss', 'climb', 'gather', 'siege'], ['depot', 'hold', 'leave', 'harbour', 'hulk']])
  test(`somebody who has finished can start from ${ids.join(', ')}`, async ({ page }) => {
    const errors = await boot(page, WON);
    const r = await page.evaluate(async (ids) => {
      const { partSave } = await import('/src/replay.ts' as any), { Game } = await import('/src/game.ts' as any), { floorAt } = await import('/src/floors.ts' as any), out: any = {};
      for (const id of ids) {
        const s = partSave(id, 'hard'), g = new Game(false, 'hard'); g.campaign = true; g.cinema.enabled = false; g.phase = 'playing'; g.restore(s); g.advance(0.3); const p = g.player;
        // Whoever starts there stands on free ground, in the right part of the map, with something to fight with and nobody at their throat.
        const near = Math.min(99, ...g.zombies.filter((z: any) => z.state !== 'dead' && floorAt(z.x, z.z) === floorAt(p.x, p.z)).map((z: any) => Math.hypot(z.x - p.x, z.z - p.z)));
        out[id] = [g.getState().objective.step, floorAt(p.x, p.z), s.mode, g.level.nav.isBlocked(p.x, p.z), p.health > 60, p.rifleReserve >= 45, near > 4]; g.batch.dispose();
      }
      return out;
    }, ids);
    const floor: Record<string, number> = { card: 6, cover: 6, bautista: 6, fuel: 0, boss: 0, climb: 0, gather: 3, siege: 0, depot: 4, hold: 4, leave: 4, harbour: 5, hulk: 5 };
    for (const id of ids) expect(r[id], id).toEqual([id, floor[id], 'hard', false, true, true, true]);
    expect(errors).toEqual([]);
  });

test('the list only holds what has been reached, and goes back to how the player came there', async ({ page }) => {
  const errors = await boot(page); await expect(page.locator('#parts')).toBeHidden();
  const steps = (n: string) => page.evaluate((n) => { const g = window.__game; g.start(); if (g.getState().objective.step === 'fuel') g.city(); g.setGodMode(true); for (let i = 0; i < 60 && g.getState().objective.step !== n; i++) { g.completeObjectiveStep(); g.skipScene(); g.advance(0.1); } }, n);
  await steps('cover'); await page.evaluate(() => document.getElementById('quitBtn')!.click());
  await expect(page.locator('#part option')).toHaveText(['The city', 'The hotel balcony']);
  // It is the player's own save that comes back, and it survives leaving the page.
  await page.reload(); await page.waitForFunction(() => !!window.__game); await expect(page.locator('#part option')).toHaveCount(2);
  await page.selectOption('#part', 'card'); await page.click('#partBtn');
  const s = await page.evaluate(() => { const g = window.__game; g.advance(0.2); return [g.getState().phase, g.getState().objective.step]; });
  expect(s).toEqual(['playing', 'card']); expect(errors).toEqual([]);
});

test('a run that began in the middle sets no best time', async ({ page }) => {
  await boot(page, WON);
  const r = await page.evaluate(async () => {
    const { partSave } = await import('/src/replay.ts' as any), { Game } = await import('/src/game.ts' as any), { UI } = await import('/src/ui.ts' as any), s = partSave('hulk', 'normal');
    const g = new Game(false, 'normal'); g.campaign = true; g.cinema.enabled = false; g.phase = 'playing'; g.restore(s); g.saveCheckpoint(); new UI().showPhase('won', g);
    return [s.skipped, g.checkpoint.skipped, g.time < 60, JSON.parse(localStorage.getItem('pd.best')!).time];
  });
  expect(r).toEqual([true, true, true, 5000]);
});

test('every line of every scene stays up long enough to be read', async ({ page }) => {
  await boot(page);
  const r = await page.evaluate(async () => {
    const { SCENES } = await import('/src/scenes.ts' as any), { Game } = await import('/src/game.ts' as any), fast: string[] = []; let lines = 0;
    for (const id of Object.keys(SCENES)) {
      const g = new Game(false, 'normal'); g.campaign = true; g.start(); g.setGodMode(true); g.cinema.enabled = true; let over = false; if (!g.cinema.play(id, () => { over = true; })) { fast.push(`${id} did not play`); continue; }
      let last = '', from = 0, t = 0;
      const shut = () => { const n = [...last.matchAll(/"([^"]*)"/g)].reduce((s, m) => s + m[1].length, 0); if (n > 30) { lines++; if (n / (t - from) > 16) fast.push(`${id}: ${n} letters in ${(t - from).toFixed(1)} s: ${last}`); } };
      for (; t < 120 && !over; t += 0.05) { const m = g.messageT > 0 ? g.message : ''; if (m !== last) { shut(); last = m; from = t; } g.advance(0.05); }
      g.batch.dispose();
    }
    return { fast, lines };
  });
  expect(r.fast).toEqual([]); expect(r.lines).toBeGreaterThan(12);
});

test('the title names every key the soldier starts with', async ({ page }) => {
  await boot(page); const line = page.locator('#title .keys.deskOnly.controls');
  for (const words of ['WASD move', 'T grenade', 'J medkit', 'H bandage', '1/2/3/4/5 weapons']) await expect(line).toContainText(words);
});

test('Reyes works out that the front of Bautista is no use, and only when it is', async ({ page }) => {
  await boot(page, WON);
  const r = await page.evaluate(async () => {
    const { partSave } = await import('/src/replay.ts' as any), { Game } = await import('/src/game.ts' as any), out: any = {};
    for (const side of ['front', 'back']) {
      const g = new Game(false, 'normal'); g.campaign = true; g.cinema.enabled = false; g.phase = 'playing'; g.restore(partSave('bautista', 'normal')); g.setGodMode(true); const heard: string[] = [], say = g.say.bind(g); g.say = (t: string, s: number) => { heard.push(t); say(t, s); };
      const z = g.boss, p = g.player;
      for (let i = 0; i < 24; i++) { const a = z.yaw + (side === 'front' ? 0 : Math.PI); p.x = z.x + Math.sin(a) * 4; p.z = z.z + Math.cos(a) * 4; g.hurtZombie(z, 5, false, 'm16'); g.advance(0.5); }
      out[side] = heard.filter((t) => t.includes('get behind him')).length; g.batch.dispose();
    }
    return out;
  });
  expect(r).toEqual({ front: 1, back: 0 });
});

test('the death screen counts fuel only while fuel is the job', async ({ page }) => {
  const errors = await boot(page, WON), stats: Record<string, string> = {};
  for (const id of ['card', 'fuel']) {
    await page.selectOption('#part', id); await page.evaluate(() => document.getElementById('partBtn')!.click());
    stats[id] = await page.evaluate(() => { const g = window.__game as any; g.damagePlayer(9999); g.advance(6); return document.getElementById('deathStats')!.textContent!; });
    await page.evaluate(() => document.getElementById('deadQuitBtn')?.click()); await page.reload(); await page.waitForFunction(() => !!window.__game);
  }
  expect(stats.card).toContain('Put to rest'); expect(stats.card).not.toContain('Fuel'); expect(stats.fuel).toContain('Fuel poured'); expect(errors).toEqual([]);
});

test('going back to an early part does not take the later ones off the list', async ({ page }) => {
  await boot(page);
  const list = () => page.evaluate(() => [...(document.getElementById('part') as HTMLSelectElement).options].map((o) => o.value));
  // A save from before the parts were kept, far into the story.
  await page.evaluate(async () => { const { partSave } = await import('/src/replay.ts' as any); localStorage.setItem('pd.save', JSON.stringify(partSave('siege', 'normal'))); localStorage.removeItem('pd.parts'); });
  await page.reload(); await page.waitForFunction(() => !!window.__game); const before = await list(); expect(before.at(-1)).toBe('siege');
  await page.selectOption('#part', 'card'); await page.click('#partBtn');
  // Playing on from there saves over the old place.
  const step = await page.evaluate(() => { const g = window.__game as any, at = () => JSON.parse(localStorage.getItem('pd.save')!).step; g.setGodMode(true); for (let i = 0; i < 12 && at() === 'siege'; i++) { g.completeObjectiveStep(); g.advance(0.5); } return at(); });
  expect(before).toContain('card'); expect(step).not.toBe('siege');
  await page.reload(); await page.waitForFunction(() => !!window.__game); expect(await list()).toEqual(before);
});
