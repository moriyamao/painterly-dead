import { test, expect, type Page } from '@playwright/test';

/** The player can only get to what the task in hand is about. */
async function boot(page: Page, query: string) {
  await page.goto(`/?test=1&preset=low${query}`);
  await page.waitForFunction(() => !!window.__game);
  await page.evaluate(() => { const g = window.__game; g.start(); g.setGodMode(true); g.advance(0.3); });
}
const to = (page: Page, step: string) => page.evaluate((step) => {
  const g = window.__game;
  for (let i = 0; i < 90 && g.getState().objective.step !== step; i++) { g.completeObjectiveStep(); g.advance(0.05); }
  g.setGodMode(true); return g.getState().objective.step;
}, step);

/** Walk everywhere from where the player stands, a quarter of a metre at a time, through the hit boxes themselves. */
const reach = (page: Page, spots: Record<string, [number, number]>) => page.evaluate((spots) => {
  const g = window.__game, W = 790, H = 510, C = 0.25, R = 0.33, x0 = 286, z0 = -44, m = new Uint8Array(W * H), w = g.walls(), p = g.getState().player;
  for (const k of [...w.boxes, ...w.doors]) {
    if ((k.minY ?? 0) > 1.6 || k.maxY < 0.25) continue;
    for (let z = Math.max(0, Math.ceil((k.minZ - R - z0) / C)); z <= Math.min(H - 1, (k.maxZ + R - z0) / C); z++) for (let x = Math.max(0, Math.ceil((k.minX - R - x0) / C)); x <= Math.min(W - 1, (k.maxX + R - x0) / C); x++) {
      const X = x0 + x * C, Z = z0 + z * C, dx = X - Math.max(k.minX, Math.min(X, k.maxX)), dz = Z - Math.max(k.minZ, Math.min(Z, k.maxZ));
      if (dx * dx + dz * dz < R * R) m[z * W + x] = 1;
    }
  }
  const q = [Math.round((p.z - z0) / C) * W + Math.round((p.x - x0) / C)]; m[q[0]] = 2;
  for (let h = 0; h < q.length; h++) for (const n of [q[h] + 1, q[h] - 1, q[h] + W, q[h] - W]) if (n >= 0 && n < W * H && !m[n] && Math.abs(n % W - q[h] % W) < 2) { m[n] = 2; q.push(n); }
  const out: string[] = [];
  for (const [name, [x, z]] of Object.entries(spots)) for (let a = -4; a <= 4; a++) for (let c = -4; c <= 4; c++) if (!out.includes(name) && m[(Math.round((z - z0) / C) + a) * W + Math.round((x + 290 - x0) / C) + c] === 2) out.push(name);
  return out;
}, spots);

test('in the city every task has its own part of the map, and there is no way round', async ({ page }) => {
  test.setTimeout(90_000);
  await boot(page, '&city=1'); await page.evaluate(() => { window.__game.city(); window.__game.advance(0.3); });
  const card = await page.evaluate(() => { const k = window.__game.getState().pickups.find((k: any) => k.type === 'card'); return [k.x - 290, k.z] as [number, number]; });
  const spots: Record<string, [number, number]> = { checkpoint: [134, 21], card, breaker: [108, -13.6], avenue: [141, -20], panel: [102, 42.6], entrance: [139, 47], engine: [93.2, -13], hydrant: [64, 40.6], fifth: [45, 45], home: [3, 21] };
  const open: [string, string[]][] = [
    ['drop', ['checkpoint']], ['card', ['checkpoint', 'card']], ['cover', ['checkpoint', 'card']], ['breaker', ['checkpoint', 'card']],
    ['ward', ['checkpoint', 'card', 'breaker', 'avenue', 'panel', 'entrance']], ['bautista', ['checkpoint', 'card', 'breaker', 'avenue', 'panel', 'entrance']],
    ['valve', ['checkpoint', 'card', 'breaker', 'avenue', 'panel', 'entrance', 'engine', 'hydrant']],
    ['court', Object.keys(spots)],
  ];
  for (const [step, want] of open) {
    expect(await to(page, step)).toBe(step);
    if (step === 'court') await page.evaluate(() => window.__game.advance(1));
    expect((await reach(page, spots)).sort(), step).toEqual([...want].sort());
  }
});

test('the army gate opens with the key on the card, and the other one with the power', async ({ page }) => {
  await boot(page, '&city=1'); await page.evaluate(() => { window.__game.city(); window.__game.advance(0.3); });
  const press = (x: number, z: number) => page.evaluate(([x, z]) => { const g = window.__game; g.teleportPlayer(x + 290, 0, z); g.advance(0.1); const prompt = g.getState().prompt ?? ''; g.interact(); g.advance(0.3); return prompt; }, [x, z]);
  const beyond = { avenue: [141, 5] as [number, number] }, clinic = { entrance: [139, 40] as [number, number] };
  await press(139.6, 14.6); expect(await reach(page, beyond)).toEqual([]);
  await to(page, 'breaker');
  await press(139.6, 14.6); expect(await reach(page, beyond)).toEqual(['avenue']); expect(await reach(page, clinic)).toEqual([]);
  await press(108, -13.6); expect(await page.evaluate(() => window.__game.getState().objective.step)).toBe('ward');
  expect(await reach(page, clinic)).toEqual(['entrance']);
});

test('in the condo nothing of a later task can be opened or picked up', async ({ page }) => {
  await boot(page, '');
  const go = (x: number, z: number) => page.evaluate(([x, z]) => { const g = window.__game; g.teleportPlayer(x, 0, z); g.advance(0.2); return g.getState(); }, [x, z]);
  const tries = (names: string[]) => page.evaluate((names) => { const g = window.__game; return names.map((n) => { const d = g.getState().doors.find((k: any) => k.name === n); g.teleportPlayer(d.x, 0, d.z + (d.z > (d.x > 140 ? 19.5 : d.z < 0 ? -20 : 20) ? -1.2 : 1.2)); if (n === 'depot-link') g.teleportPlayer(d.x - 1.2, 0, d.z); g.advance(0.1); const ok = d.open || g.setDoor(n, true); g.setDoor(n, false); return ok; }); }, names);
  for (const step of ['climb', 'refuge']) {
    await to(page, step);
    // The key in 2B and the battery in 2C stay where they are, even for somebody who gets in.
    for (const [x, z] of [[90 + 26, 25], [90 + 34, 28.3]]) await go(x, z);
    const s = await go(90 + 20, 20);
    expect(s.objective.step).toBe(step); expect(s.objective.superStage).toBe(1); expect(s.player.items).not.toContain('flatkey'); expect(s.player.items).not.toContain('battery');
    expect(await tries(['2A', '2B', '4A', '4B'])).toEqual([false, false, false, false]);
  }
  await to(page, 'battery'); expect(await tries(['2A', '2B', '4A'])).toEqual([true, true, false]);
  await to(page, 'plug'); expect(await tries(['4A', '4B'])).toEqual([true, true]);
  await to(page, 'depot'); await page.evaluate(() => window.__game.advance(4)); expect(await tries(['depot-workshop', 'depot-control', 'depot-yard', 'depot-link'])).toEqual([false, false, false, false]);
  await to(page, 'diesel'); expect(await tries(['depot-workshop', 'depot-control', 'depot-yard', 'depot-link'])).toEqual([true, false, true, false]);
  await to(page, 'gate'); expect(await tries(['depot-control', 'depot-link'])).toEqual([true, false]);
  await to(page, 'lock'); expect(await tries(['depot-yard', 'depot-link', 'depot-lost', 'depot-pay', 'depot-route'])).toEqual([true, true, true, true, true]);
  await to(page, 'hold'); expect(await tries(['depot-yard', 'depot-link'])).toEqual([false, false]);
});
