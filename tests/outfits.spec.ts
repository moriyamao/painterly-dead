import { expect, test, type Page } from '@playwright/test';

/** What the Walkers died in, and the line at the ticket window. */
async function boot(page: Page) {
  const errors: string[] = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); }); page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('/?test=1&preset=low'); await page.waitForFunction(() => !!window.__game);
  return errors;
}

test('they are dressed for the place, no two in a row alike, and a crowd of them is three draw calls', async ({ page }) => {
  const errors = await boot(page);
  const r = await page.evaluate(async () => {
    const { Game } = await import('/src/game.ts' as any), { OUTFITS } = await import('/src/outfits.ts' as any), { OFFSET, CITY, DEPOT, HARBOUR } = await import('/src/floors.ts' as any);
    const g = new Game(false, 'normal'); g.cinema.enabled = false; g.phase = 'playing'; g.zombies.length = 0;
    const crowd = () => g.batch.meshes.filter((m: any) => m.count > 0).length;
    const seen = new Set<string>(), draws = new Set<number>(), out: any = { parts: 0 };
    const worn = (f: number, x: number, z: number) => { const s = new Set<string>(); for (let i = 0; i < 12; i++) { const w = g.spawnZombie('walker', OFFSET[f].x + x, OFFSET[f].z + z); out.parts = Math.max(out.parts, w.parts.length); s.add(w.outfit); seen.add(w.outfit); } g.syncBodies(); draws.add(crowd()); g.zombies.length = 0; return [...s].sort(); };
    out.home = worn(1, 10, 10); out.clinic = worn(CITY, 115, 45); out.hotel = worn(CITY, 160, 45); out.depot = worn(DEPOT, 10, 10); out.quay = worn(HARBOUR, 20, 0); out.market = worn(HARBOUR, 41, 50); out.hall = worn(HARBOUR, 7, 50);
    for (const [f, x, z] of [[0, 20, 20], [0, -5, 20], [CITY, 130, 20], [CITY, 110, -20], [DEPOT, 40, 45]]) worn(f, x, z);
    out.unworn = Object.keys(OUTFITS).filter((k) => !seen.has(k)); out.draws = Math.max(...draws);
    out.kin = g.spawnZombie('runner', 20, 20).outfit;
    return out;
  });
  expect(r.home).toEqual(['sleeper', 'tenant']); expect(r.clinic).toEqual(['medic', 'patient', 'soldier']); expect(r.hotel).toEqual(['guest', 'office', 'porter']);
  expect(r.depot).toEqual(['busman', 'commuter', 'fitter']); expect(r.quay).toEqual(['docker', 'passenger']); expect(r.market).toEqual(['docker', 'fishmonger']); expect(r.hall).toEqual(['commuter', 'passenger', 'shopper']);
  expect(r.unworn).toEqual([]); expect(r.draws).toBe(3); expect(r.kin).toBe('');   // rounded parts, square parts, eyes
  expect(r.parts).toBeLessThanOrEqual(34);   // what the crowd's buffers have room for
  expect(errors).toEqual([]);
});

test('the queue at the ticket window stands still until it hears a shot, and goes back to its places', async ({ page }) => {
  const errors = await boot(page);
  const r = await page.evaluate(async () => {
    const { Game } = await import('/src/game.ts' as any), { HARBOUR_QUEUE } = await import('/src/areas/harbour.ts' as any), g = new Game(false, 'normal'); g.cinema.enabled = false; g.phase = 'playing'; g.setGodMode(true);
    for (let i = 0; i < 90 && g.getState().objective.step !== 'cartridge'; i++) { g.completeObjectiveStep(); g.advance(0.1); }
    g.zombies.length = 0; g.people.length = 0; g.teleportPlayer(221, 0, -4);
    const line = HARBOUR_QUEUE.map(([x, z]: number[]) => g.spawnZombie('walker', x + 200, z)), out: any = {};
    const off = () => Math.max(...line.map((z: any) => Math.hypot(z.x - z.post.x, z.z - z.post.z)));
    g.advance(20); out.still = off(); out.away = line.map((z: any) => Math.sin(z.yaw) < -0.95); out.dress = new Set(line.map((z: any) => z.outfit)).size;
    // Two of them are led off and lose interest.
    line[0].x += 0.9; line[0].z += 3; line[2].z += 4; for (let t = 0; t < 30 && off() > 0.4; t += 0.5) g.advance(0.5); out.back = off();
    g.teleportPlayer(212, 0, 48.4); g.emitNoise(212, 48.4, 26); g.advance(0.3); out.woken = line.filter((z: any) => z.state !== 'wander').length;
    return out;
  });
  expect(r.still).toBeLessThan(0.05); expect(r.away).toEqual([true, true, true, true]); expect(r.dress).toBe(3);
  expect(r.back).toBeLessThan(0.4); expect(r.woken).toBe(4);
  expect(errors).toEqual([]);
});
