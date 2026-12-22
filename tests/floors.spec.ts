import { test, expect } from '@playwright/test';

test('the condo layout is sound: no overlaps, every door, item, person and enemy can be reached', async ({ page }) => {
  await page.goto('/?test=1&preset=low');
  await page.waitForFunction(() => !!window.__game);
  const r = await page.evaluate(async () => {
    const { Level } = await import('/src/level.ts' as string), { PLANS } = await import('/src/condo/plan.ts' as string), { OFFSET } = await import('/src/floors.ts' as string);
    const L = new Level(), bad: string[] = [];
    for (const f of PLANS) {
      const o = OFFSET[f.level - 1], name = (s: string) => `floor ${f.level}: ${s}`;
      const solids = f.furniture.filter((p: any) => p.solid);
      for (const p of f.furniture) {
        const room = f.rooms.find((k: any) => k.id === p.room).rect, [a, b, c, d] = p.rect;
        if (a < room[0] + 0.09 || c > room[2] - 0.09 || b < room[1] + 0.09 || d > room[3] - 0.09) bad.push(name(`${p.kind} is in a wall`));
        for (const q of solids) if (q !== p && a < q.rect[2] - 0.001 && c > q.rect[0] + 0.001 && b < q.rect[3] - 0.001 && d > q.rect[1] + 0.001) bad.push(name(`${p.kind} overlaps ${q.kind}`));
        for (const k of f.doors) if (k.axis === 'x' && a < k.x + k.width / 2 && c > k.x - k.width / 2 && b < k.z + 1.2 && d > k.z - 1.2) bad.push(name(`${p.kind} blocks door ${k.id}`));
      }
      for (const [what, list] of Object.entries({ enemy: f.zombies, item: f.items, person: f.people }) as [string, any[]][]) for (const k of list) {
        if (L.nav.isBlocked(k.x + o.x, k.z + o.z)) bad.push(name(`${what} ${k.type ?? k.id} at ${k.x},${k.z} is inside something`));
        else if (!L.nav.findPath(-10, 20, k.x + o.x, k.z + o.z, () => 1)) bad.push(name(`${what} ${k.type ?? k.id} at ${k.x},${k.z} cannot be reached`));
      }
      for (const k of f.doors) if (!L.nav.findPath(-10, 20, k.x + o.x, k.z + o.z + (k.z > 20 ? 1 : -1), () => 1)) bad.push(name(`door ${k.id} cannot be reached`));
    }
    return bad;
  });
  expect(r).toEqual([]);
});

test('the stairs carry the player and a pursuer to every storey and back', async ({ page }) => {
  const errors: string[] = []; page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('/?test=1&preset=low');
  await page.waitForFunction(() => !!window.__game);
  const r = await page.evaluate(async () => {
    const { Game } = await import('/src/game.ts' as string), { OFFSET } = await import('/src/floors.ts' as string);
    const g = new Game(false, 'normal'), p = g.player, out: any[] = []; g.phase = 'playing'; g.setGodMode(true); g.zombies.length = 0;
    const shut = g.botWalkTo(OFFSET[1].x + 32, 20);
    for (const d of g.level.doors) d.locked = false;
    g.setDoor(g.level.doors.find((d: any) => d.name === 'stairs'), true);
    for (const f of [1, 2, 3, 2, 1, 0]) {
      const x = OFFSET[f].x + 32, z = OFFSET[f].z + 20; g.botWalkTo(x, z);
      for (let t = 0; p.auto && t < 40; t += 0.1) g.advance(0.1);
      out.push([g.storey, Math.hypot(p.x - x, p.z - z) < 0.5, g.level.storeys.filter((s: any) => s.visible).length]);
    }
    g.teleportPlayer(OFFSET[1].x + 30, 0, OFFSET[1].z + 14);
    const z = g.spawnZombie('runner', 32, 14); z.state = 'chase';
    let t = 0; for (; t < 40 && Math.hypot(z.x - p.x, z.z - p.z) > 2; t += 0.1) { z.lostT = 0; g.advance(0.1); }
    return { shut, out, followed: t < 40 };
  });
  expect(r.shut).toBe(false);
  expect(r.out).toEqual([[1, true, 1], [2, true, 1], [3, true, 1], [2, true, 1], [1, true, 1], [0, true, 1]]);
  expect(r.followed).toBe(true);
  expect(errors).toEqual([]);
});
