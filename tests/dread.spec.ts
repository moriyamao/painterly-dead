import { test, expect, type Page } from '@playwright/test';

async function boot(page: Page, more = '') {
  const errors: string[] = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('/?test=1&preset=low' + more);
  await page.waitForFunction(() => !!window.__game);
  await page.evaluate(() => { const g = window.__game as any; g.start(); g.setGodMode(true); g.killAllZombies(); g.advance(3); g.teleportPlayer(-12.5, 0, 14); g.lookAt(-12.5, 40); g.advance(0.1); });
  return errors;
}

test('X looks over the shoulder while the legs keep running ahead', async ({ page }) => {
  const errors = await boot(page);
  await page.keyboard.down('KeyW'); await page.keyboard.down('ShiftLeft'); await page.keyboard.down('KeyX');
  const r = await page.evaluate(() => {
    const g = window.__game as any, a = g.getState().player; g.advance(0.7); const b = g.getState().player, back = g.dread().back;
    return { yaw: [a.yaw, b.yaw], z: b.z - a.z, x: Math.abs(b.x - a.x), back };
  });
  expect(r.back).toBeGreaterThan(0.95); expect(r.yaw[0]).toBeCloseTo(r.yaw[1], 5);
  expect(r.z).toBeGreaterThan(2.4); expect(r.x).toBeLessThan(0.05);
  // Nobody shoots over a shoulder.
  const before = await page.evaluate(() => { const g = window.__game as any; g.switchWeapon('pistol'); return g.getState().player.ammo; });
  await page.keyboard.press('Space');
  expect(await page.evaluate(() => { const g = window.__game as any; g.advance(0.3); return g.getState().player.ammo; })).toBe(before);
  await page.keyboard.up('KeyX');
  expect(await page.evaluate(() => { const g = window.__game as any; g.advance(0.6); return g.dread().back; })).toBe(0);
  await page.keyboard.press('Space');
  expect(await page.evaluate(() => { const g = window.__game as any; g.advance(0.3); return g.getState().player.ammo; })).toBe(before - 1);
  expect(errors).toEqual([]);
});

test('bosses have a name on the marker and no health bar anywhere', async ({ page }) => {
  const errors = await boot(page);
  for (const step of ['boss', 'hulk']) {
    const r = await page.evaluate((step) => {
      const g = window.__game as any; for (let i = 0; i < 60 && g.getState().objective.step !== step; i++) { g.completeObjectiveStep(); g.advance(0.05); }
      g.advance(1); (window as any).__perf.draw(); return { step: g.getState().objective.step, bar: !!document.querySelector('#boss, #bossFill'), hud: document.getElementById('hud')!.textContent };
    }, step);
    expect(r.step).toBe(step); expect(r.bar).toBe(false);
    if (step === 'hulk') expect(r.hud).toContain('The Undertow');
  }
  expect(errors).toEqual([]);
});

test('the Undertow takes more than two dozen shells, goes under twice and comes up behind', async ({ page }) => {
  const errors = await boot(page);
  const r = await page.evaluate(async () => {
    const { Game } = await import('/src/game.ts' as string), g = new Game(); g.cinema.enabled = false; g.start(); g.setGodMode(true);
    for (let i = 0; i < 60 && g.getState().objective.step !== 'hulk'; i++) { g.completeObjectiveStep(); g.advance(0.05); }
    g.acts.card = null; g.addPickup('shotgun', g.player.x, g.player.z); g.advance(0.1);
    const z = g.boss, out: any = { hp: z.maxHp, ups: [], dark: [], spot: [], warnings: [], ammo: [g.player.reserve, g.player.shells] };
    for (const q of g.zombies) if (q !== z) q.removed = true;
    // Point blank with every pellet, and never on the open arm.
    g.teleportPlayer(223, 0, -20); z.x = 223; z.z = -17.5; z.state = 'chase'; g.lookAt(z.x, z.z, 1.4); g.advance(0.02);
    let least = 0; for (let i = 0; i < 6; i++) { const h = z.hp; g.player.tube = 5; g.player.fireCd = g.player.reloadT = 0; g.player.weapon = 'shotgun'; g.lookAt(z.x, z.z, 1.4); g.attack(); least = Math.max(least, h - z.hp); }
    out.most = least;
    for (const share of [0.74, 0.49, 0.24]) {
      z.x = 223; z.z = -14; z.state = 'chase'; z.sink = 0; g.lookAt(223, 0); g.hurtZombie(z, z.hp - z.maxHp * share);
      if (z.state !== 'under') { out.ups.push(z.state); g.advance(2.2); continue; }
      out.warnings.push(g.message.split(':')[0]);
      let hid = false, dark = 1; for (let i = 0; i < 400 && z.state === 'under'; i++) { g.advance(1 / 60); hid ||= z.hidden; dark = Math.min(dark, g.dread.light); }
      const p = g.player, d = Math.hypot(z.x - p.x, z.z - p.z), ahead = ((z.x - p.x) * -Math.sin(p.yaw) + (z.z - p.z) * -Math.cos(p.yaw)) / d;
      out.ups.push(z.state); out.dark.push(dark); out.spot.push({ hid, d, ahead, sink: z.sink });
    }
    out.after = [g.player.reserve, g.player.shells]; out.dives = z.dives; return out;
  });
  expect(r.hp / r.most).toBeGreaterThan(24);
  expect(r.warnings).toEqual(['Theo', 'Nena']);
  expect(r.ups).toEqual(['slam', 'tear', 'slam']); expect(r.dives).toBe(2); expect(r.dark).toEqual([0, 0]);
  for (const s of r.spot) { expect(s.hid).toBe(true); expect(s.d).toBeGreaterThan(2.5); expect(s.d).toBeLessThan(6.5); expect(s.ahead).toBeLessThan(0.2); expect(s.sink).toBe(0); }
  expect(r.after[0] - r.ammo[0]).toBe(36); expect(r.after[1] - r.ammo[1]).toBeGreaterThanOrEqual(12);
  expect(errors).toEqual([]);
});

test('each small fright can happen, and a quiet walk has them by itself', async ({ page }) => {
  const errors = await boot(page);
  const r = await page.evaluate(() => {
    const g = window.__game as any; g.haunted(true); const did: Record<string, string> = {};
    for (const k of ['breath', 'whisper', 'far', 'torch']) { did[k] = g.fright(k); g.advance(0.5); }
    let dark = false; for (let i = 0; i < 30; i++) { g.advance(0.1); dark ||= g.dread().light === 0; } const back = g.dread().light;
    g.teleportPlayer(20, 0, 19.5); g.lookAt(34, 19.5); g.advance(0.1);
    did.knock = g.fright('knock'); did.lamps = g.fright('lamps'); g.advance(2); const lamps = g.dread().lamps; g.advance(1.5);
    return { did, dark, back, lamps, lampsAfter: g.dread().lamps };
  });
  expect(r.did).toEqual({ breath: 'breath', whisper: 'whisper', far: 'far', torch: 'torch', knock: 'knock', lamps: 'lamps' });
  expect(r).toMatchObject({ dark: true, lamps: 0.03, lampsAfter: 1 }); expect(r.back).toBeGreaterThan(0.5);
  const walk = await page.evaluate(() => {
    const g = window.__game as any; g.killAllZombies(); g.advance(2); const before = Object.values(g.dread().count).reduce((a: any, b: any) => a + b, 0) as number;
    for (let i = 0; i < 90; i++) { g.advance(1); if (i % 5 === 0) for (const z of g.getState().zombies) if (z.state !== 'dead') g.killAllZombies(); }
    return (Object.values(g.dread().count).reduce((a: any, b: any) => a + b, 0) as number) - before;
  });
  expect(walk).toBeGreaterThanOrEqual(3); expect(walk).toBeLessThan(14);
  expect(errors).toEqual([]);
});

test('somebody behind you is gone once you have looked, and never stands in a wall', async ({ page }) => {
  const errors = await boot(page);
  const r = await page.evaluate(async () => {
    const g = window.__game as any; g.haunted(true); const all: any[] = [];
    for (const [x, z, tx, tz] of [[-12.5, 14, -12.5, 40], [20, 19.5, 34, 19.5], [-12.5, 25, -12.5, 0]]) {
      g.teleportPlayer(x, 0, z); g.lookAt(tx, tz); g.advance(0.2); if (!g.fright('behind')) { all.push(null); continue; }
      const f = g.dread().figure, p = g.getState().player; g.lookBehind(true); g.advance(0.5); const there = !!g.dread().figure; g.advance(1); const gone = !g.dread().figure; g.lookBehind(false); g.advance(1);
      all.push({ d: Math.hypot(f.x - p.x, f.z - p.z), there, gone });
    }
    return { all, hp: g.getState().player.health, zombies: g.getState().zombies.length };
  });
  for (const k of r.all) { expect(k).not.toBeNull(); expect(k.d).toBeGreaterThan(4); expect(k.d).toBeLessThan(9.2); expect(k.there).toBe(true); expect(k.gone).toBe(true); }
  expect(errors).toEqual([]);
});

test('the follower comes while you do not look, stops when you do, and cannot kill', async ({ page }) => {
  const errors = await boot(page);
  const r = await page.evaluate(async () => {
    const { Game } = await import('/src/game.ts' as string), { HORROR } = await import('/src/zombies.ts' as string); HORROR.dread = 1;
    const run = (look: boolean) => {
      const g = new Game(); g.start(); g.setGodMode(false); g.zombies.length = 0; g.people.length = 0; g.teleportPlayer(-12.5, 0, 6); g.lookAt(-12.5, 40);
      g.player.keys.KeyW = true; for (let i = 0; i < 60 * 8; i++) { g.zombies.length = 0; g.player.stamina = 100; g.advance(1 / 60); } g.player.keys.KeyW = false;
      g.dread.leave?.(); const began = g.dread.fright(true, 'stalk'), start = g.dread.figure && Math.hypot(g.dread.figure.x - g.player.x, g.dread.figure.z - g.player.z);
      let least = 99, face = false; const h = g.player.health; let stood = 0, was: any = null;
      for (let i = 0; i < 60 * 30 && g.dread.kind; i++) {
        g.zombies.length = 0; if (look && i === 120) g.player.wantBack = true;
        g.advance(1 / 60); const f = g.dread.figure; if (!f) break; face ||= g.dread.kind === 'face'; const d = Math.hypot(f.x - g.player.x, f.z - g.player.z); least = Math.min(least, d);
        if (look && i > 150) { if (was && was.x === f.x && was.z === f.z) stood++; was = { x: f.x, z: f.z }; }
      }
      return { began, start, least, face, stood, lost: h - g.player.health, phase: g.phase };
    };
    const out = { ignored: run(false), seen: run(true) }; HORROR.dread = 0; return out;
  });
  expect(r.ignored).toMatchObject({ began: 'stalk', face: true, phase: 'playing' }); expect(r.ignored.lost).toBeGreaterThan(0); expect(r.ignored.lost).toBeLessThan(15);
  expect(r.seen).toMatchObject({ began: 'stalk', face: false, lost: 0 }); expect(r.seen.stood).toBeGreaterThan(5); expect(r.seen.least).toBeGreaterThan(3); expect(r.seen.start).toBeGreaterThan(8);
  expect(errors).toEqual([]);
});

test('every recording loads, is credited and can be heard', async ({ page }) => {
  const errors = await boot(page, '&sfx=1');
  await page.mouse.click(5, 5);
  const names = await page.evaluate(async () => {
    const { AudioSys, RECORDED } = await import('/src/audio.ts' as string), a = new AudioSys(); a.init();
    const want = [...Object.keys(RECORDED).map((n) => 'rec.' + n), ...['condo', 'drip', 'street', 'depot', 'deep'].map((n) => 'rec.loop-' + n)];
    for (let i = 0; i < 300 && !want.every((n) => a.has(n)); i++) await new Promise((r) => setTimeout(r, 100));
    return { missing: want.filter((n) => !a.has(n)), files: Object.entries(RECORDED) };
  });
  expect(names.missing).toEqual([]);
  const text = await page.locator('#credits').textContent();
  for (const who of ['Little Robot Sound Factory', 'CC BY 3.0', 'Monster RPG 2', 'psychhead_']) expect(text).toContain(who);
  expect(errors).toEqual([]);
});

test('the screen goes dark as you run out of breath, and clears again', async ({ page }) => {
  const errors = await boot(page);
  const dark = () => page.evaluate(() => { (window as any).__perf.draw(); return { dark: +document.getElementById('tired')!.style.opacity, stamina: (window.__game as any).getState().player.stamina }; });
  expect((await dark()).dark).toBe(0);
  await page.keyboard.down('KeyW'); await page.keyboard.down('ShiftLeft');
  await page.evaluate(() => (window.__game as any).advance(2)); expect((await dark()).dark).toBe(0);
  await page.evaluate(() => (window.__game as any).advance(1.6)); const some = await dark(); expect(some.dark).toBeGreaterThan(0.3); expect(some.dark).toBeLessThan(0.95);
  await page.evaluate(() => (window.__game as any).advance(1.3)); expect((await dark()).dark).toBeGreaterThan(0.95);
  await page.keyboard.up('ShiftLeft'); await page.keyboard.up('KeyW');
  await page.evaluate(() => (window.__game as any).advance(12)); expect((await dark()).dark).toBe(0);
  expect(errors).toEqual([]);
});

test('gunshots do not call the Undertow off his dive, so he always comes back up', async ({ page }) => {
  const errors = await boot(page);
  const r = await page.evaluate(async () => {
    const { Game } = await import('/src/game.ts' as string), g = new Game(); g.cinema.enabled = false; g.start(); g.setGodMode(true);
    for (let i = 0; i < 60 && g.getState().objective.step !== 'hulk'; i++) { g.completeObjectiveStep(); g.advance(0.05); }
    const z = g.boss, out: any[] = [];
    for (const share of [0.74, 0.49, 0.24]) {
      g.teleportPlayer(223, 0, -20); z.x = 223; z.z = -14; z.state = 'chase'; z.sink = 0; g.lookAt(223, 0);
      z.hp = z.maxHp * (share + 0.02); z.dives = share < 0.5 ? 1 : 0; z.spawnedAdds = share < 0.3;
      g.hurtZombie(z, z.hp - z.maxHp * share);
      const under = z.state === 'under', said = g.message.split(':')[0]; let shots = 0, t = 0, buried = 0, seen = 0;
      // Blind fire the whole time, with everybody else in the fight.
      for (; t < 12; t += 1 / 60) {
        g.player.mag = 12; g.player.weapon = 'pistol'; if (Math.floor(t * 3) !== Math.floor((t - 1 / 60) * 3) && g.attack()) shots++;
        g.advance(1 / 60); if (z.state !== 'under' && z.sink < -1) buried++; if (t > 5.2 && z.sink > -0.5 && !z.hidden) seen++;
      }
      out.push({ under, said, shots, buried, seen: seen / 60 });
    }
    // Hurt past the half while he is still going down: the arm waits until he is up again.
    z.hp = z.maxHp * 0.76; z.dives = 0; z.spawnedAdds = false; z.state = 'chase'; z.sink = 0; g.hurtZombie(z, z.maxHp * 0.02); g.advance(0.3); g.hurtZombie(z, z.maxHp * 0.3);
    const still = z.state; g.advance(7); return { out, still, sink: z.sink };
  });
  expect(r.out.map((k) => k.under)).toEqual([true, false, true]);
  // Only people who are still alive by then say anything about it.
  expect([r.out[0].said, r.out[2].said]).toEqual(['Theo', 'Nena']);
  for (const k of r.out) { expect(k.shots).toBeGreaterThan(8); expect(k.buried).toBe(0); expect(k.seen).toBeGreaterThan(1.5); }
  expect(r.still).toBe('under'); expect(r.sink).toBeGreaterThan(-1);
  expect(errors).toEqual([]);
});
