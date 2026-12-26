import { test, expect, type Page } from '@playwright/test';

async function boot(page: Page, god = false) {
  const errors: string[] = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('/?test=1&preset=low');
  await page.waitForFunction(() => !!window.__game);
  await page.evaluate((god) => {
    const g = window.__game; g.start(); g.setGodMode(true);
    for (let i = 0; i < 90 && g.getState().objective.step !== 'leave'; i++) { g.completeObjectiveStep(); g.advance(0.1); }
    g.killAllZombies(); g.advance(1); g.setGodMode(god);
  }, god);
  return errors;
}
const state = (page: Page) => page.evaluate(() => window.__game.getState());
/** From the seat by the door until it is about to come in for the first time. */
const board = (page: Page) => page.evaluate(() => { const g = window.__game; g.ride(); for (let i = 0; i < 200 && !g.getState().ride.attack; i++) g.advance(0.1); return g.getState(); });

/** Plays it with care: gets out of the way on foot, and shoots when it can. */
const careful = (page: Page) => page.evaluate(() => {
    const g = window.__game, h0 = g.getState().player.health; let t = 0, was = 0;
    for (; t < 120 && g.getState().ride; t += 0.1) {
      const s = g.getState(), a = s.ride.attack, x = s.player.x;
      if (a && !a.beaten) {
        if (a.t < 0.35) was = 0;
        const to = a.x0 < 129.5 ? a.x1 + 0.7 : a.x1 > 138 ? a.x0 - 0.7 : x < 133.5 ? a.x0 - 0.7 : a.x1 + 0.7;
        // 0.35 s to understand it, then walk, then turn and shoot, a little after it shows.
        if (a.t > 0.35 && !was) { was = 1; if (x > a.x0 - 0.35 && x < a.x1 + 0.35) g.botWalkTo(to, 1.8); }
        if (s.ride.target && !g.botBusy() && a.t > 1.5) { g.lookAt(s.ride.target.x, s.ride.target.z, s.ride.target.y); g.attack(); if (s.player.ammo === 0) g.reload(); }
      }
      g.advance(0.1);
    }
    return { t, h0, h1: g.getState().player.health, step: g.getState().objective.step };
  });

test('the ride: everybody is on board, the depot stands still, and nothing is saved on the way', async ({ page }) => {
  const errors = await boot(page);
  const before = await state(page);
  await page.evaluate(() => { const g = window.__game; g.spawnZombie('walker', 168, 15); g.ride(); g.advance(0.5); });
  let s = await state(page);
  expect(s).toMatchObject({ storey: 7, ride: { stage: 'way', breaks: 0, attack: null, target: null }, objective: { step: 'leave' } });
  expect(s.zombies.filter((z: any) => z.state !== 'dead')).toEqual([]);
  expect(s.people.map((p: any) => p.id).sort()).toEqual(['cleaner', 'driver', 'groundskeeper', 'nurse', 'student']);
  expect(s.people.find((p: any) => p.id === 'groundskeeper').bitten).toBe(true);
  // Nobody is free to walk out, and nobody sits in anybody else.
  const walls = await page.evaluate(() => window.__game.walls().boxes.filter((b: any) => b.minX > 128 && b.maxX < 140));
  for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) for (let x = 129.7; x < 138; x += 0.5) {
    expect(walls.some((b: any) => dx ? (dx > 0 ? b.maxX > 138 : b.minX < 129) && b.minZ <= 1.8 && b.maxZ >= 1.8 : (dz > 0 ? b.maxZ > 3.4 : b.minZ < 0.2) && b.minX <= x && b.maxX >= x), `${dx} ${dz} ${x}`).toBe(true);
  }
  for (let i = 0; i < s.people.length; i++) for (let j = 0; j < i; j++) expect(Math.hypot(s.people[i].x - s.people[j].x, s.people[i].z - s.people[j].z)).toBeGreaterThan(0.9);
  // The aisle can be walked from end to end, before it comes.
  const ends = await page.evaluate(() => { const g = window.__game, out: number[] = []; for (const x of [129.75, 137.2, 133.5]) { g.botWalkTo(x, 1.8); for (let t = 0; t < 5 && Math.abs(g.getState().player.x - x) > 0.3; t += 0.1) g.advance(0.1); out.push(Math.abs(g.getState().player.x - x)); } return out; });
  for (const d of ends) expect(d).toBeLessThan(0.4);
  s = await state(page);
  expect([s.player.ammo, s.player.reserve]).toEqual([before.player.ammo, before.player.reserve]);
  expect(await page.evaluate(() => Object.values(localStorage).join(' '))).not.toContain('"harbour"');
  expect(errors).toEqual([]);
});

test('the ride: beaten back six times, once with everything there is to hit with', async ({ page }) => {
  const errors = await boot(page, true);
  await page.evaluate(() => { const g = window.__game; g.giveItem('shotgun'); g.giveItem('shells'); g.giveItem('axe'); });
  await board(page);
  const r = await page.evaluate(() => {
    const g = window.__game, log: any[] = [], arms = ['pistol', 'pipe', 'shotgun', 'axe', 'kick', 'm16'];
    for (const arm of arms) {
      for (let t = 0; t < 12 && !g.getState().ride?.target; t += 0.05) g.advance(0.05);
      const was = g.getState(), q = was.ride, close = arm === 'pipe' || arm === 'kick' || arm === 'axe', T = q.target;
      if (!T) { log.push({ arm, none: true }); continue; }
      // Out of its reach to shoot, and right beside it to hit it by hand.
      if (close) g.teleportPlayer(Math.max(T.x - 0.75, 129.7), 0, 1.8); else g.teleportPlayer(q.attack.kind === 'rake' ? (q.attack.x0 > 133 ? 131.8 : 134.8) : 135.4, 0, 1.8);
      if (arm === 'm16') g.giveItem('soldier');
      if (arm !== 'kick') g.switchWeapon(arm);
      let shots = 0;
      for (let i = 0; i < 500 && g.getState().ride.breaks === q.breaks; i++) { const n = g.getState().ride.target; if (n) { g.lookAt(n.x, n.z, n.y); if (arm === 'kick') g.kick(); else g.attack(); shots++; } g.advance(0.05); }
      const s = g.getState(); log.push({ arm, held: s.player.weapon, kind: q.attack.kind, side: q.attack.side, broke: s.ride.breaks - q.breaks, shots });
      g.teleportPlayer(129.9, 0, 1.8);
    }
    return { log, ride: g.getState().ride };
  });
  expect(r.log.map((l) => l.kind)).toEqual(['hook', 'hook', 'rake', 'rake', 'drop', 'drop']);
  expect(r.log.map((l) => l.side)).toEqual([-1, 1, -1, -1, -1, -1]);
  for (const l of r.log) expect(l, JSON.stringify(r.log)).toMatchObject({ broke: 1 });
  expect(r.ride).toMatchObject({ stage: 'over', breaks: 6, attack: null });
  // It is over, and what was used up and lost stays that way.
  const kept = await page.evaluate(() => { const g = window.__game; const p = g.getState().player; for (let i = 0; i < 40 && g.getState().ride; i++) g.advance(0.5); const s = g.getState(); return { was: [p.ammo, p.reserve, p.shells], now: [s.player.ammo, s.player.reserve, s.player.shells], s }; });
  expect(kept.s).toMatchObject({ storey: 5, ride: null, objective: { step: 'harbour' } }); expect(kept.now).toEqual(kept.was);
  expect(errors).toEqual([]);
});

test('the ride: standing in the wrong place kills, and stepping out of the way does not', async ({ page }) => {
  await boot(page);
  await board(page);
  const lazy = await page.evaluate(() => { const g = window.__game; g.teleportPlayer(133.5, 0, 1.8); const h = [Math.round(g.getState().player.health)]; for (let t = 0; t < 60 && g.getState().phase === 'playing'; t += 0.1) { g.advance(0.1); const s = g.getState(), x = Math.round(s.player.health); if (x < h[h.length - 1]) h.push(x); } return { h, phase: g.getState().phase, step: g.getState().objective.step }; });
  expect(lazy.phase).toBe('dead'); expect(lazy.step).toBe('leave');
  expect(lazy.h.length, String(lazy.h)).toBeGreaterThanOrEqual(3);   // never in one blow
  // A new page: this one gets out of the way, on foot, and hits it when it can.
  await boot(page); await board(page);
  const good = await careful(page);
  expect(good.step).toBe('harbour'); expect(good.h1).toBeGreaterThan(0); expect(good.t).toBeGreaterThan(30);
});

test('the ride: on Nightmare it can still be lived through with care, and it kills sooner', async ({ page }) => {
  await page.goto('/?test=1&preset=low');
  await page.evaluate(async () => { const { settings } = await import('/src/settings.ts' as string); localStorage.setItem('pd.settings', JSON.stringify({ ...settings, difficulty: 'nightmare' })); });
  await boot(page); await board(page);
  const still = await page.evaluate(() => { const g = window.__game; g.teleportPlayer(133.5, 0, 1.8); const h = [Math.round(g.getState().player.health)]; for (let t = 0; t < 60 && g.getState().phase === 'playing'; t += 0.1) { g.advance(0.1); const x = Math.round(g.getState().player.health); if (x < h[h.length - 1]) h.push(x); } return { h, phase: g.getState().phase }; });
  expect(still.phase).toBe('dead'); expect(still.h.length, String(still.h)).toBeGreaterThanOrEqual(3);   // even here, never in one blow
  await boot(page); await board(page);
  const good = await careful(page);
  console.log(JSON.stringify({ still, good }));
  expect(good.step).toBe('harbour'); expect(good.h1).toBeGreaterThan(0);
});

test('the ride: it can be done with the pipe alone, without a single round', async ({ page }) => {
  await boot(page, true);
  await page.evaluate(() => { window.__game.switchWeapon('pipe'); });
  await board(page);
  const r = await page.evaluate(() => {
    const g = window.__game, p0 = g.getState().player, seen: number[] = []; let t = 0;
    for (; t < 150 && g.getState().ride?.stage !== 'over'; t += 0.05) {
      const s = g.getState(), a = s.ride.attack, T = s.ride.target;
      // Clear of it until it has struck, then in close for as long as it hangs there.
      if (a && !a.beaten && T && a.t > (a.kind === 'hook' ? 2.65 : a.kind === 'rake' ? 3.05 : 2.25) - 0.35) { if (Math.hypot(T.x - s.player.x, T.z - s.player.z) > 1.2 && !g.botBusy()) g.botWalkTo(T.x > s.player.x ? T.x - 0.8 : T.x + 0.8, 1.8); g.lookAt(T.x, T.z, T.y); g.attack(); }
      else if (!a && !g.botBusy()) g.botWalkTo(131.7, 1.8);
      g.advance(0.05); const b = g.getState().ride?.breaks; if (b !== undefined && !seen.includes(b)) seen.push(b);
    }
    const p = g.getState().player; return { t, seen, over: g.getState().ride?.stage, rounds: [p.ammo, p.reserve], was: [p0.ammo, p0.reserve], weapon: p.weapon };
  });
  expect(r).toMatchObject({ over: 'over', weapon: 'pipe', seen: [0, 1, 2, 3, 4, 5, 6] }); expect(r.rounds).toEqual(r.was);
});

test('the ride: missing costs, fire stays in the bag, and the same reach comes again', async ({ page }) => {
  await boot(page, true);
  await board(page);
  const r = await page.evaluate(() => {
    const g = window.__game; g.teleportPlayer(130, 0, 1.8); for (let i = 0; i < 3; i++) g.giveItem('bottle');
    const had = g.getState().player.bottles; g.throwBottle(); g.grenade(); g.advance(0.1); const has = g.getState().player.bottles;
    const kinds: string[] = [], said: string[] = []; let last = false;
    for (let t = 0; t < 16; t += 0.1) { g.advance(0.1); const a = g.getState().ride.attack; if (a && !last) kinds.push(a.kind + a.side); last = !!a; const m = document.getElementById('message')?.textContent ?? ''; if (!said.includes(m)) said.push(m); }
    return { had, has, kinds, said, breaks: g.getState().ride.breaks };
  });
  expect(r.has).toBe(r.had); expect(r.breaks).toBe(0); expect(r.kinds.length).toBeGreaterThanOrEqual(2); expect(new Set(r.kinds)).toEqual(new Set(['hook-1']));
});

test('the ride: one call still goes straight past it, and a broken off run starts at the depot', async ({ page }) => {
  await boot(page, true);
  const r = await page.evaluate(() => { const g = window.__game; g.ride(); g.advance(12); g.completeObjectiveStep(); g.advance(0.3); const s = g.getState(); return { step: s.objective.step, storey: s.storey, ride: s.ride, z: s.zombies.length, people: s.people.map((p: any) => p.id) }; });
  expect(r).toMatchObject({ step: 'harbour', storey: 5, ride: null }); expect(r.people).toContain('nurse');
});
