import { test, expect, type Page } from '@playwright/test';

async function boot(page: Page) {
  const errors: string[] = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('/?test=1&preset=low');
  await page.waitForFunction(() => !!window.__game);
  await page.evaluate(() => { const g = window.__game; g.start(); g.setGodMode(true); g.killAllZombies(); g.advance(2.5); });
  return errors;
}

test('each survivor fights what is after the player, and leaves the unaware alone', async ({ page }) => {
  const errors = await boot(page);
  const r = await page.evaluate(() => {
    const g = window.__game as any, out: any = {};
    for (const id of ['nurse', 'student', 'groundskeeper']) {
      const k = g.getState().people.find((p: any) => p.id === id), near = id === 'groundskeeper' ? 1.6 : 4;
      // A free spot in plain view of this one, on the player's side of the room.
      let at = { x: k.x, z: k.z - near };
      g.teleportPlayer(k.x - 1.5, 0, k.z - 1);
      const z = g.spawnZombie('walker', at.x, at.z), kills = g.getState().kills, hp = () => g.getState().zombies.find((q: any) => q.id === z)?.hp ?? 0;
      const full = hp(); let t = 0;
      for (; t < 40 && hp() > 0; t += 0.25) g.advance(0.25);
      out[id] = { full, left: hp(), t, credit: g.getState().kills - kills };
      g.killAllZombies(); g.advance(2.5);
    }
    return out;
  });
  for (const id of ['nurse', 'student', 'groundskeeper']) { expect(r[id].full).toBeGreaterThan(0); expect(r[id].left, id).toBe(0); expect(r[id].credit, id).toBe(0); }
  console.log('Seconds to put down a Walker in 3B', r);
  expect(errors).toEqual([]);
});

test('no last blow at The Super, and nobody shoots with nothing to shoot at', async ({ page }) => {
  const errors = await boot(page);
  const r = await page.evaluate(async () => {
    const { Game } = await import('/src/game.ts' as any), inner = new Game(false, 'normal'); inner.phase = 'playing'; inner.setGodMode(true); const g = inner, out: any = {};
    for (let i = 0; i < 90 && g.getState().objective.step !== 'siege'; i++) { g.completeObjectiveStep(); g.advance(0.1); }
    g.zombies.length = 0; g.advance(1);
    out.idle = inner.people.map((k: any) => k.foe);
    const o = inner.people.find((k: any) => k.id === 'groundskeeper'), b = inner.spawnZombie('boss', o.x + 1.8, o.z); b.hp = 60;
    // The player stays in front of him, so he stays beside Mr. Okafor.
    for (let i = 0; i < 60; i++) { b.x = o.x + 1.8; b.z = o.z; g.teleportPlayer(o.x + 3.2, 0, o.z); g.advance(0.5); }
    out.boss = b.hp; out.state = b.state;
    return out;
  });
  expect(r.idle).toEqual([null, null, null]);
  expect(r.boss).toBeGreaterThan(0); expect(r.boss).toBeLessThanOrEqual(12);
  expect(errors).toEqual([]);
});

test('the dead drop ammunition now and then, more when the player is nearly out, and never into a save', async ({ page }) => {
  const errors = await boot(page);
  const r = await page.evaluate(async () => {
    const { Game } = await import('/src/game.ts' as any), inner = new Game(false, 'normal'); inner.phase = 'playing'; inner.setGodMode(true); inner.zombies.length = 0; const p = inner.player;
    const run = (reserve: number, type: string, n: number) => {
      let drops = 0, dry = 0, worst = 0;
      for (let i = 0; i < n; i++) {
        p.reserve = reserve;
        const had = inner.pickups.filter((k: any) => k.drop).length ? inner.pickups.filter((k: any) => k.drop) : [];
        for (const k of had) inner.forget(k);
        const z = inner.spawnZombie(type, 6, 20); inner.hurtZombie(z, 1e6); z.removed = true;
        const got = inner.pickups.some((k: any) => k.drop);
        if (got) { drops++; dry = 0; } else worst = Math.max(worst, ++dry);
      }
      inner.zombies.length = 0;
      return { rate: drops / n, worst };
    };
    const plenty = run(60, 'walker', 400); p.mag = 2;
    const low = run(0, 'walker', 400), brute = run(60, 'brute', 200);
    for (let i = 0; i < 80; i++) { const z = inner.spawnZombie('brute', 6 + (i % 9), 20); inner.hurtZombie(z, 1e6); }
    const lying = inner.pickups.filter((k: any) => k.drop && !k.taken).length;
    const k = inner.pickups.find((d: any) => d.drop && d.type === 'ammo'); p.reserve = 10; p.x = k.x; p.z = k.z; inner.updatePickups();
    return { plenty, low, brute, lying, reserve: p.reserve };
  });
  console.log('Ammunition drops', r);
  expect(r.plenty.rate).toBeGreaterThan(0.1); expect(r.plenty.rate).toBeLessThan(0.24);
  expect(r.low.rate).toBeGreaterThan(r.plenty.rate); expect(r.low.rate).toBeLessThan(0.38);
  expect(r.plenty.worst).toBeLessThanOrEqual(8);
  expect(r.brute.rate).toBeGreaterThan(0.35);
  expect(r.lying).toBeLessThanOrEqual(8);
  expect(r.reserve).toBeGreaterThanOrEqual(14); expect((r.reserve - 10) % 4).toBe(0);
  expect(errors).toEqual([]);
});

test('they keep moving in the lobby, and stay in it', async ({ page }) => {
  const errors = await boot(page);
  const r = await page.evaluate(() => {
    const g = window.__game as any;
    for (let i = 0; i < 90 && g.getState().objective.step !== 'siege'; i++) { g.completeObjectiveStep(); g.advance(0.1); }
    g.teleportPlayer(31, 0, 11);
    const walked: any = {}, last: any = {}; let outside = 0;
    for (let t = 0; t < 40; t += 0.25) {
      g.advance(0.25);
      for (const k of g.getState().people) {
        if (last[k.id]) walked[k.id] = (walked[k.id] ?? 0) + Math.hypot(k.x - last[k.id].x, k.z - last[k.id].z);
        if (k.x < 26 || k.x > 38 || k.z < 4 || k.z > 18) outside++;
        last[k.id] = k;
      }
    }
    return { walked, outside };
  });
  for (const id of ['nurse', 'student', 'groundskeeper']) expect(r.walked[id], id).toBeGreaterThan(8);
  expect(r.outside).toBe(0);
  expect(errors).toEqual([]);
});
