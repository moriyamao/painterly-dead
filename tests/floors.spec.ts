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
  // Only the storey you are on is drawn. On the street that is two: the city stands beside it.
  expect(r.out).toEqual([[1, true, 1], [2, true, 1], [3, true, 1], [2, true, 1], [1, true, 1], [0, true, 2]]);
  expect(r.followed).toBe(true);
  expect(errors).toEqual([]);
});

test('the stair core has one set of walls, clear landings, and a blocked way up only at the top', async ({ page }) => {
  await page.goto('/?test=1&preset=low');
  await page.waitForFunction(() => !!window.__game);
  const r = await page.evaluate(async () => {
    const { Game } = await import('/src/game.ts' as string), { OFFSET, TOP } = await import('/src/floors.ts' as string);
    const g = new Game(false, 'normal'), p = g.player, bad: string[] = []; g.phase = 'playing'; g.setGodMode(true); g.zombies.length = 0;
    for (const d of g.level.doors) d.locked = false;
    g.setDoor(g.level.doors.find((d: any) => d.name === 'stairs'), true);
    for (let f = 1; f <= TOP; f++) {
      const o = OFFSET[f], near = g.level.colliders.map((c: any) => ({ ...c, minX: c.minX - o.x, maxX: c.maxX - o.x, minZ: c.minZ - o.z, maxZ: c.maxZ - o.z })).filter((c: any) => c.maxX > 34 && c.minX < 38 && c.maxZ > 4 && c.minZ < 13.2);
      const over = (a: any, b: any) => Math.min(a.maxX, b.maxX) - Math.max(a.minX, b.minX) > 0.02 && Math.min(a.maxZ, b.maxZ) - Math.max(a.minZ, b.minZ) > 0.25 && Math.min(a.maxY, b.maxY) - Math.max(a.minY, b.minY) > 0.02;
      near.forEach((a: any, i: number) => near.slice(i + 1).forEach((b: any) => { if (over(a, b)) bad.push(`floor ${f + 1}: two hit boxes at ${a.minX.toFixed(2)},${a.minZ.toFixed(2)} and ${b.minX.toFixed(2)},${b.minZ.toFixed(2)}`); }));
      if (near.some((c: any) => c.minX < 37.9 && c.maxX > 34.35 && c.maxZ > 11.25)) bad.push(`floor ${f + 1}: the landing is not clear`);
    }
    // Walk straight into each lane of the top storey: up stops at the furniture, down goes through.
    const o = OFFSET[TOP], push = (x: number) => { g.teleportPlayer(o.x + x, 0, o.z + 12.4); g.botWalkTo(o.x + x, o.z + 9); for (let t = 0; t < 5; t += 0.1) g.advance(0.1); return p.z - o.z; };
    const upBlocked = g.level.nav.isBlocked(o.x + 35.1, o.z + 10) && push(35.1) > 9.9, down = push(36.95);
    // A walker and a runner chase the player down as well as up.
    const chase = (type: string, from: number, to: number) => {
      g.zombies.length = 0; g.teleportPlayer(OFFSET[to].x + 31, 0, OFFSET[to].z + 14);
      const z = g.spawnZombie(type, OFFSET[from].x + 32, OFFSET[from].z + 14); z.state = 'chase';
      for (let t = 0; t < 60; t += 0.1) { z.lostT = 0; g.advance(0.1); if (Math.hypot(z.x - p.x, z.z - p.z) < 2) return true; }
      return false;
    };
    return { bad, upBlocked, down, chases: [chase('walker', 3, 2), chase('runner', 2, 1), chase('walker', 1, 0), chase('walker', 0, 1), chase('runner', 2, 3)] };
  });
  expect(r.bad).toEqual([]);
  expect(r.upBlocked).toBe(true);
  expect(r.down).toBeLessThan(9.6);
  expect(r.chases).toEqual([true, true, true, true, true]);
});

test('no face is drawn twice in the stair core', async ({ page }) => {
  await page.goto('/?test=1&preset=low');
  await page.waitForFunction(() => !!window.__game);
  const twice = await page.evaluate(async () => {
    const { Level } = await import('/src/level.ts' as string), { OFFSET } = await import('/src/floors.ts' as string);
    const L = new Level(), out: string[] = [];
    for (let f = 1; f < 4; f++) {
      const g = L.storeys[f], o = OFFSET[f], seen = new Map<string, number>(); g.updateMatrixWorld(true);
      g.traverse((m: any) => {
        if (!m.isMesh) return;
        const pos = m.geometry.attributes.position, idx = m.geometry.index, n = idx ? idx.count : pos.count, v = m.position.clone();
        for (let c = 0; c < (m.isInstancedMesh ? m.count : 1); c++) {
          const M = m.matrixWorld.clone(); if (m.isInstancedMesh) { const I = M.clone(); m.getMatrixAt(c, I); M.multiply(I); }
          for (let i = 0; i < n; i += 3) {
            const t = [0, 1, 2].map((k) => { v.fromBufferAttribute(pos, idx ? idx.getX(i + k) : i + k).applyMatrix4(M); return [v.x - o.x, v.y, v.z - o.z]; });
            if (!t.every((q) => q[0] > 34.05 && q[0] < 38.15 && q[2] > 3.9 && q[2] < 11.4)) continue;
            const key = t.map((q) => q.map((a) => a.toFixed(3)).join()).sort().join(' ');
            seen.set(key, (seen.get(key) ?? 0) + 1);
          }
        }
      });
      const d = [...seen].filter(([, k]) => k > 1); if (d.length) out.push(`floor ${f + 1}: ${d.length} of ${seen.size}, first ${d[0][0]}`);
    }
    return out;
  });
  expect(twice).toEqual([]);
});
