import { test, expect, type Page } from '@playwright/test';

/** The dry dock, the fish pier and the four halls: every place can be reached, the water cannot, and nobody is lost on the way. */
async function boot(page: Page, step: string) {
  const errors: string[] = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); }); page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('/?test=1&preset=low'); await page.waitForFunction(() => !!window.__game);
  await page.evaluate((step) => { const g = window.__game; g.start(); g.setGodMode(true); for (let i = 0; i < 90 && g.getState().objective.step !== step; i++) { g.completeObjectiveStep(); g.advance(0.1); } g.advance(3.5); }, step);
  return errors;
}
const walk = (page: Page, x: number, z: number, near = 0.8) => page.evaluate(([x, z, near]) => {
  const g = window.__game; let t = 0; if (!g.botWalkTo(x, z)) return 999;
  for (; t < 90 && Math.hypot(g.getState().player.x - x, g.getState().player.z - z) > near; t += 0.1) g.advance(0.1);
  return t;
}, [x + 200, z, near]);

test('every item, note and way through can be reached from where the bus stops, and the water cannot', async ({ page }) => {
  const errors = await boot(page, 'harbour');
  const notes = [[203.4, 48], [217, 78.4]];
  const r = await page.evaluate((notes) => {
    const g = window.__game, s = g.getState(), C = 0.25, R = 0.33, X0 = 196, Z0 = -40, W = 272, H = 488, m = new Uint8Array(W * H), { boxes, doors } = g.walls();
    for (const k of [...boxes, ...doors]) { if ((k.minY ?? 0) > 1.6 || k.maxY < 0.25) continue;
      for (let z = 0; z < H; z++) for (let x = 0; x < W; x++) { const a = X0 + x * C, b = Z0 + z * C; if (Math.hypot(a - Math.max(k.minX, Math.min(a, k.maxX)), b - Math.max(k.minZ, Math.min(b, k.maxZ))) < R) m[z * W + x] = 1; } }
    const id = (x: number, z: number) => Math.round((z - Z0) / C) * W + Math.round((x - X0) / C), q = [id(s.player.x, s.player.z)]; m[q[0]] = 2;
    for (let h = 0; h < q.length; h++) for (const n of [q[h] + 1, q[h] - 1, q[h] + W, q[h] - W]) if (n >= 0 && n < W * H && !m[n]) { m[n] = 2; q.push(n); }
    const near = (x: number, z: number, r: number) => { for (let a = -r; a <= r; a += C) for (let b = -r; b <= r; b += C) if (Math.hypot(a, b) <= r && m[id(x + a, z + b)] === 2) return true; return false; };
    const lost = [...s.pickups.filter((p: any) => p.x > 200 && p.x < 262 && p.z > -9.5 || p.x > 240 && p.x < 262).map((p: any) => [p.x, p.z, 1.1]), ...notes.map(([x, z]) => [x, z, 1.6])].filter(([x, z, r]) => !near(x, z, r));
    const stuck = s.zombies.filter((z: any) => z.x > 200 && z.x < 262 && m[id(z.x, z.z)] !== 2).map((z: any) => [z.type, z.x - 200, z.z]);
    // Points over the sea, and one in the middle of each new place.
    const wet = [[42, -20], [58, -20], [50, -34], [61, 10], [30, -20], [36, -12]].filter(([x, z]) => m[id(x + 200, z)] === 2), dry = [[50, -20], [43.5, 10], [56, 10], [41, 55], [40, 70], [24, 50], [15, 71]].filter(([x, z]) => m[id(x + 200, z)] !== 2);
    let edge = 0; for (let z = 0; z < H; z++) if (m[z * W + W - 1] === 2) edge++;
    return { lost, stuck, wet, dry, edge };
  }, notes);
  expect(r).toEqual({ lost: [], stuck: [], wet: [], dry: [], edge: 0 });
  expect(errors).toEqual([]);
});

test('Ines and Theo keep up to the orange boat, through the halls and back to the gate', async ({ page }) => {
  test.setTimeout(110_000);
  const errors = await boot(page, 'cartridge');
  const calm = () => page.evaluate(() => { const g = window.__game; g.killAllZombies(); const far = () => { const s = g.getState(); return ['nurse', 'student'].map((id) => { const k = s.people.find((p: any) => p.id === id); return Math.hypot(k.x - s.player.x, k.z - s.player.z); }); }; for (let i = 0; i < 30 && Math.max(...far()) > 5; i++) g.advance(0.5); return far(); });
  const with2 = async () => { for (const d of await calm()) expect(d).toBeLessThan(7); };
  await calm(); expect(await walk(page, 43, 27)).toBeLessThan(60); await with2();
  expect(await walk(page, 48, -26.2)).toBeLessThan(60); await with2();
  expect(await page.evaluate(() => window.__game.getState().objective.step)).toBe('dockgate');
  await calm(); expect(await walk(page, 37.3, 42.65)).toBeLessThan(60); await with2();
  expect(await page.evaluate(() => window.__game.getState().player.items)).toContain('dockkey');
  expect(await walk(page, 53, 74.8)).toBeLessThan(60); await with2();   // the ice room
  expect(await walk(page, 17, 76.8)).toBeLessThan(60); await with2();   // the waiting room
  expect(await walk(page, 6, 47.4)).toBeLessThan(60); await with2();    // the ticket counter
  expect(await walk(page, 23, -8.8)).toBeLessThan(60); await with2();
  expect(errors).toEqual([]);
});

test('a game saved with the flare already found does not show a second one', async ({ page }) => {
  await boot(page, 'dockgate');
  await page.evaluate(() => { const s = JSON.parse(localStorage.getItem('pd.save')!); s.items = [...new Set([...s.items, 'cartridge'])]; s.taken = s.taken.filter((t: string) => !t.startsWith('cartridge')); localStorage.setItem('pd.save', JSON.stringify(s)); });
  await page.reload(); await page.waitForFunction(() => !!window.__game);
  await page.click('#continueBtn');
  const s = await page.evaluate(() => { const g = window.__game; g.advance(0.5); return g.getState(); });
  expect(s.objective.step).toBe('dockgate'); expect(s.pickups.some((p: any) => p.type === 'cartridge')).toBe(false); expect(s.pickups.some((p: any) => p.type === 'dockkey')).toBe(true);
});
