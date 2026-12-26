import { test, expect, type Page } from '@playwright/test';

/** The depot's yard and offices: the way in, the way out, and nothing that breaks the fight in the hall. */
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
  g.advance(3.5); return g.getState().objective.step;
}, step);
const state = (page: Page) => page.evaluate(() => window.__game.getState());
/** Seconds it takes on foot, or 999. Anything on the way is put down: this is about the way, not the fight. */
const walk = (page: Page, x: number, z: number, near = 0.8) => page.evaluate(([x, z, near]) => {
  const g = window.__game; let t = 0; g.killAllZombies();
  if (!g.botWalkTo(x, z)) return 999;
  for (let i = 0; t < 90 && Math.hypot(g.getState().player.x - x, g.getState().player.z - z) > near; t += 0.1) { g.advance(0.1); if (++i % 20 === 0) g.killAllZombies(); }
  return t >= 90 ? 999 : t;
}, [x + 150, z, near]);
const put = (page: Page, x: number, z: number) => page.evaluate(([x, z]) => { window.__game.teleportPlayer(x, 0, z); window.__game.advance(0.2); }, [x + 150, z]);

/** Everything the player can walk to through the hit boxes themselves, with every door that can be opened standing open. */
const flood = (page: Page) => page.evaluate(() => {
  const ROOMS: Record<string, number[]> = { hall: [2, 4, 38, 34], yard: [-7.5, -28, 37, 4], fuel: [-7.5, -39.5, 37, -28], run: [37, -39.5, 43.5, 4], link: [38, 20, 43.5, 34], corridor: [2, 34, 43.5, 40], lost: [2, 40, 14, 52], pay: [14, 40, 26, 52], route: [26, 40, 37, 52], entry: [37, 40, 43.5, 52], tickets: [14, 52, 43.5, 74.5], dispatch: [2, 52, 14, 74.5] };
  const g = window.__game, C = 0.125, R = 0.33, x0 = -14, z0 = -46, W = 512, H = 1016, m = new Uint8Array(W * H), w = g.walls(), p = g.getState().player;
  for (const k of [...w.boxes, ...w.doors]) {
    const a = k.minX - 150, b = k.maxX - 150; if (b < x0 || a > 50 || (k.minY ?? 0) > 1.6 || k.maxY < 0.25) continue;
    for (let z = Math.max(0, Math.ceil((k.minZ - R - z0) / C)); z <= Math.min(H - 1, (k.maxZ + R - z0) / C); z++) for (let x = Math.max(0, Math.ceil((a - R - x0) / C)); x <= Math.min(W - 1, (b + R - x0) / C); x++) {
      const X = x0 + x * C, Z = z0 + z * C, dx = X - Math.max(a, Math.min(X, b)), dz = Z - Math.max(k.minZ, Math.min(Z, k.maxZ)); if (dx * dx + dz * dz < R * R) m[z * W + x] = 1;
    }
  }
  const q = [Math.round((p.z - z0) / C) * W + Math.round((p.x - 150 - x0) / C)]; m[q[0]] = 2;
  for (let h = 0; h < q.length; h++) for (const n of [q[h] + 1, q[h] - 1, q[h] + W, q[h] - W]) if (n >= 0 && n < W * H && !m[n]) { m[n] = 2; q.push(n); }
  const seen = new Set<string>(); let out = 0;
  for (const i of q) { const x = x0 + (i % W) * C, z = z0 + Math.floor(i / W) * C; let ok = false; for (const [n, [a, b, c, d]] of Object.entries(ROOMS)) if (x > a - 0.25 && x < c + 0.25 && z > b - 0.25 && z < d + 0.25) { ok = true; if (x > a + 1 && x < c - 1 && z > b + 1 && z < d - 1) seen.add(n); } if (!ok) out++; }
  return { seen: [...seen].sort(), out };
});
/** Zombies and people of the depot who stand inside something. */
const stuck = (page: Page) => page.evaluate(() => { const g = window.__game, s = g.getState(), b = g.walls().boxes.filter((k: any) => (k.minY ?? 0) < 1.6 && k.maxY > 0.3);
  return [...s.zombies.filter((z: any) => z.state !== 'dead'), ...s.people].filter((o: any) => o.x > 140 && o.x < 195 && b.some((k: any) => Math.hypot(o.x - Math.max(k.minX, Math.min(o.x, k.maxX)), o.z - Math.max(k.minZ, Math.min(o.z, k.maxZ))) < 0.15)).map((o: any) => [o.type ?? o.id, o.x - 150, o.z]); });

test('the can is across the yard, the key at the far end of the offices, and every room can be walked to', async ({ page }) => {
  test.setTimeout(180_000);
  const errors = await boot(page);
  await to(page, 'diesel');
  expect((await state(page)).zombies.filter((z: any) => z.state !== 'dead' && z.x > 140 && z.z < 3).length).toBe(3);
  expect(await stuck(page)).toEqual([]);
  await put(page, 17.6, 14.2);
  expect(await walk(page, 21.6, -34.3, 0.35)).toBeLessThan(60); expect((await state(page)).player.items).toContain('jerry');
  for (const [x, z] of [[-3, -33.4], [40, -36], [40, 1], [-5, -6], [19.8, 6]]) expect(await walk(page, x, z), `${x}, ${z}`).toBeLessThan(90);
  await to(page, 'lock');
  expect(await stuck(page)).toEqual([]);
  expect(await flood(page)).toEqual({ seen: ['corridor', 'dispatch', 'entry', 'fuel', 'hall', 'link', 'lost', 'pay', 'route', 'run', 'tickets', 'yard'], out: 0 });
  await put(page, 17.6, 14.2);
  expect(await walk(page, 8, 69.3, 0.35)).toBeLessThan(80); expect((await state(page)).player.items).toContain('gatekey');
  for (const [x, z] of [[4, 46], [20, 50], [31, 46], [40, 46], [30, 72], [36.4, 11]]) expect(await walk(page, x, z), `${x}, ${z}`).toBeLessThan(90);
  expect(errors).toEqual([]);
});

test('the two notes can be read', async ({ page }) => {
  await boot(page); await to(page, 'lock');
  for (const [id, x, z, tx, tz] of [['count', 22.25, -34.3, 22.25, -35.4], ['last-bus', 3.5, 45.05, 2.14, 45.05]] as const) {
    await put(page, x, z);
    expect(await page.evaluate(([x, z]) => { const g = window.__game; g.killAllZombies(); g.lookAt(x, z); g.advance(0.05); g.interact(); return g.getState().note; }, [tx + 150, tz])).toBe(id);
    await page.evaluate(() => { window.__game.interact(); window.__game.advance(0.1); });
  }
});

test('whoever is behind a door can always get out, and nobody hides behind one during the fight', async ({ page }) => {
  test.setTimeout(120_000);
  const errors = await boot(page); await to(page, 'lock');
  const open = (name: string, on = true) => page.evaluate(([name, on]) => window.__game.setDoor(name as string, on as boolean), [name, on] as const);
  for (const name of ['depot-yard', 'depot-link']) { const d = (await state(page)).doors.find((k: any) => k.name === name); await put(page, d.x - 150 - (name === 'depot-link' ? 1.2 : 0), d.z + (name === 'depot-link' ? 0 : 1.2)); expect(await open(name)).toBe(true); }
  await to(page, 'hold'); await put(page, 16, 15);
  await page.evaluate(() => window.__game.advance(0.5));
  const s = await state(page);
  expect(s.doors.filter((d: any) => ['depot-yard', 'depot-link'].includes(d.name)).map((d: any) => d.open)).toEqual([false, false]);
  expect(s.zombies.filter((z: any) => z.state !== 'dead' && z.x > 140 && (z.z < 4 || z.z > 34 || z.x > 188))).toEqual([]);
  // Out of the yard and out of the offices, even now.
  await put(page, 21.6, 2.8); expect(await open('depot-yard')).toBe(true); await put(page, 16, 15);
  await put(page, 39.2, 22); expect(await open('depot-link')).toBe(true); await put(page, 16, 15);
  // Wherever in the hall the player stands, beside the new doors too, they are found.
  for (const [x, z] of [[21.6, 5.2], [36.8, 22]]) {
    await put(page, x, z);
    const near = await page.evaluate(() => { const g = window.__game; let near = 99; for (let t = 0; t < 25 && near > 2 && g.getState().objective.step === 'hold'; t += 0.5) { g.advance(0.5); const s = g.getState(); for (const k of s.zombies) if (k.state !== 'dead' && k.x > 140) near = Math.min(near, Math.hypot(k.x - s.player.x, k.z - s.player.z)); } return near; });
    expect(near, `${x}, ${z}`).toBeLessThan(2);
  }
  expect(errors).toEqual([]);
});

test('a game saved before the yard was built goes on, with the can or the key already in the bag', async ({ page }) => {
  await boot(page);
  for (const [step, item, next, x, z] of [['diesel', 'jerry', 'pour', 19.8, 6], ['lock', 'gatekey', 'hold', 36.4, 11]] as const) {
    await to(page, step); await page.evaluate((item) => { const s = JSON.parse(localStorage.getItem('pd.save')!); s.items = [...s.items, item]; localStorage.setItem('pd.save', JSON.stringify(s)); }, item);
    await page.reload(); await page.waitForFunction(() => !!window.__game); await page.click('#continueBtn');
    await page.evaluate(() => { window.__game.setGodMode(true); window.__game.advance(0.3); });
    const s = await state(page);
    expect(s.player.items).toContain(item); expect(s.pickups.some((p: any) => p.type === item)).toBe(false);
    await put(page, x, z); expect(await page.evaluate(() => { const g = window.__game; g.killAllZombies(); g.advance(0.1); g.interact(); g.advance(0.2); return g.getState().objective.step; })).toBe(next);
  }
});
