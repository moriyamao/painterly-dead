import { test, expect, type Page } from '@playwright/test';

// The simulation is decoupled from rendering in ?test mode: tests step it with
// __game.advance(seconds) at a fixed 60 Hz, so results do not depend on headless fps.
type G = any;
declare global { interface Window { __game: G; __perf: G } }

function watchErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(String(e)));
  return errors;
}

async function boot(page: Page, query = '?test=1') {
  const errors = watchErrors(page);
  await page.goto('/' + query);
  await page.waitForFunction(() => !!window.__game && !!window.__perf);
  return errors;
}

/** Start a quiet sandbox: game running, original zombies gone, god mode on. */
async function sandbox(page: Page, god = true) {
  await page.evaluate((god) => {
    const g = window.__game;
    g.start();
    g.killAllZombies();
    g.advance(2.5);
    g.setGodMode(god);
  }, god);
  expect(await page.evaluate(() => window.__game.getState().zombies.length)).toBe(0);
}

test('boots from the title screen with zero console errors', async ({ page }) => {
  const errors = await boot(page, '?preset=low');
  await expect(page.locator('#title')).toBeVisible();
  await page.click('#startBtn');
  await page.waitForFunction(() => window.__game.getState().phase !== 'title');
  await page.waitForTimeout(1500);
  const s = await page.evaluate(() => window.__game.getState());
  expect(['playing', 'paused']).toContain(s.phase);
  expect(s.player.health).toBe(100);
  expect(s.zombies.filter((z: G) => z.type === 'walker' && z.x < 262).length).toBe(10);
  expect(s.zombies.filter((z: G) => z.type === 'runner' && z.x < 262).length).toBe(3);
  expect(s.pickups.filter((p: G) => p.type === 'fuel').length).toBe(3);
  expect(s.pickups.filter((p: G) => p.type === 'health' && p.x < 85).length).toBe(4);
  expect(s.pickups.filter((p: G) => p.type === 'ammo' && p.x < 85).length).toBe(5);
  expect(s.pickups.filter((p: G) => p.type === 'board' && p.x < 85).length).toBe(4);
  await expect(page.locator('#hud')).toBeVisible();
  expect(errors).toEqual([]);
});

test('a spawned walker reaches the player and reduces health', async ({ page }) => {
  const errors = await boot(page);
  await sandbox(page, false);
  const r = await page.evaluate(() => {
    const g = window.__game;
    g.teleportPlayer(20, 0, 20);
    const id = g.spawnZombie('walker', 26, 20);
    let t = 0;
    while (t < 15 && g.getState().player.health >= 100) { g.advance(0.25); t += 0.25; }
    const s = g.getState();
    return { t, health: s.player.health, z: s.zombies.find((z: G) => z.id === id) };
  });
  expect(r.health).toBeLessThan(100);
  expect(r.t).toBeGreaterThan(2);   // 6 m at 1.4 m/s: it had to walk
  expect(Math.hypot(r.z.x - 20, r.z.z - 20)).toBeLessThan(1.8);
  expect(r.z.state).toBe('attack');
  expect(errors).toEqual([]);
});

test('walker melee is 12.5 damage per second', async ({ page }) => {
  await boot(page);
  await sandbox(page, false);
  const r = await page.evaluate(() => {
    const g = window.__game;
    g.teleportPlayer(20, 0, 20);
    g.spawnZombie('walker', 21, 20);
    let t = 0;
    while (t < 5 && g.getState().player.health >= 100) { g.advance(1 / 60); t += 1 / 60; }
    const h0 = g.getState().player.health;
    g.advance(4);
    return { h0, h1: g.getState().player.health };
  });
  expect(r.h0 - r.h1).toBeGreaterThanOrEqual(43);
  expect(r.h0 - r.h1).toBeLessThanOrEqual(57);
});

test('pistol and melee both reduce zombie hp; dead zombies are removed', async ({ page }) => {
  const errors = await boot(page);
  await sandbox(page);
  const r = await page.evaluate(() => {
    const g = window.__game;
    const out: G = {};
    g.teleportPlayer(20, 0, 20);
    const id = g.spawnZombie('walker', 24, 20);
    const z = () => g.getState().zombies.find((k: G) => k.id === id);
    g.lookAt(24, 20, 1.0);                       // body shot
    out.fired = g.attack();
    out.afterPistol = z().hp;
    out.ammo = g.getState().player.ammo;
    out.stateAfterHit = z().state;
    g.advance(4);                                // it staggers, then closes in
    g.switchWeapon('pipe');
    g.lookAt(z().x, z().z, 1.0);
    const st0 = g.getState().player.stamina;
    out.swung = g.attack();
    g.advance(0.7);
    out.afterMelee = z().hp;
    out.staminaSpent = st0 - g.getState().player.stamina > 0;
    g.switchWeapon('pistol');
    g.lookAt(z().x, z().z, 1.0);
    g.attack();
    out.afterKill = z().hp;
    out.deadState = z().state;
    g.advance(2.5);
    out.gone = !z();
    out.count = g.getState().zombies.length;
    return out;
  });
  expect(r.fired).toBe(true);
  expect(r.afterPistol).toBe(60);
  expect(r.ammo).toBe(11);
  expect(r.stateAfterHit).toBe('stagger');
  expect(r.swung).toBe(true);
  expect(r.afterMelee).toBe(35);
  expect(r.staminaSpent).toBe(true);
  expect(r.afterKill).toBe(0);
  expect(r.deadState).toBe('dead');
  expect(r.gone).toBe(true);
  expect(r.count).toBe(0);
  expect(errors).toEqual([]);
});

test('magazine, reload and reserve follow the spec', async ({ page }) => {
  await boot(page);
  await sandbox(page);
  const r = await page.evaluate(() => {
    const g = window.__game;
    g.teleportPlayer(20, 0, 20); g.lookAt(30, 20, 1.6);
    for (let i = 0; i < 12; i++) { g.attack(); g.advance(0.3); }
    const empty = g.getState().player;
    g.advance(1.0);
    const mid = g.getState().player;
    g.advance(1.4);
    const full = g.getState().player;
    return { emptyAmmo: empty.ammo, reloading: empty.reloading, midAmmo: mid.ammo, fullAmmo: full.ammo, reserve: full.reserve };
  });
  expect(r.emptyAmmo).toBe(0);
  expect(r.reloading).toBe(true);
  expect(r.midAmmo).toBe(0);       // 2.2 s reload not finished yet
  expect(r.fullAmmo).toBe(12);
  expect(r.reserve).toBe(12);
});

test('gunshots alert zombies within 25 m', async ({ page }) => {
  await boot(page);
  await sandbox(page);
  const r = await page.evaluate(() => {
    const g = window.__game;
    g.teleportPlayer(5, 0, 20); g.lookAt(0, 20, 1.6);
    const near = g.spawnZombie('walker', 24, 28);   // ~20 m away, behind walls
    const far = g.spawnZombie('walker', 36, 6);     // ~34 m away
    g.attack();
    const s = g.getState().zombies;
    return { near: s.find((z: G) => z.id === near).state, far: s.find((z: G) => z.id === far).state };
  });
  expect(r.near).toBe('investigate');
  expect(r.far).toBe('wander');
});

test('a barricaded door blocks a zombie for 8 seconds', async ({ page }) => {
  const errors = await boot(page);
  await sandbox(page);
  const r = await page.evaluate(() => {
    const g = window.__game;
    const door = () => g.getState().doors.find((d: G) => d.name === 'generator');
    const out: G = { barricaded: g.barricadeDoor('generator') };
    g.teleportPlayer(33.5, 0, 20);
    g.lookAt(20, 20, 1.6);
    const id = g.spawnZombie('walker', 33.5, 27);   // the generator room has a single door
    const z = () => g.getState().zombies.find((k: G) => k.id === id);
    g.attack();                                     // noise: it comes to investigate
    let t = 0;
    while (t < 20 && door().breakTimer === 0) { g.advance(0.05); t += 0.05; }
    out.t0 = g.getState().time;
    g.advance(6);
    out.stillAt6 = door().barricaded;
    out.zAt6 = z().z;
    while (t < 60 && door().barricaded) { g.advance(0.05); t += 0.05; }
    out.t1 = g.getState().time;
    out.open = door().open;
    g.advance(4);
    out.zAfter = z().z;
    out.state = z().state;
    return out;
  });
  expect(r.barricaded).toBe(true);
  expect(r.stillAt6).toBe(true);
  expect(r.zAt6).toBeGreaterThan(22.3);             // still inside the room
  expect(r.t1 - r.t0).toBeGreaterThan(7.7);
  expect(r.t1 - r.t0).toBeLessThan(8.4);
  expect(r.open).toBe(true);
  expect(r.zAfter).toBeLessThan(22.2);              // it came through afterwards
  expect(errors).toEqual([]);
});

test('zombies route around a barricade when another way exists', async ({ page }) => {
  await boot(page);
  const r = await page.evaluate(async () => {
    // Every condo room now has a single door, so the loop is built here: one wall with two doors.
    const { NavGrid } = await import('/src/nav.ts' as string);
    const box = (minX: number, maxX: number, minZ: number, maxZ: number) => ({ minX, maxX, minY: 0, maxY: 3, minZ, maxZ });
    const nav = new NavGrid();
    nav.build([box(0, 2, 9.9, 10.1), box(4, 12, 9.9, 10.1), box(14, 16, 9.9, 10.1), box(-0.1, 0.1, 0, 20), box(15.9, 16.1, 0, 20), box(0, 16, -0.1, 0.1), box(0, 16, 19.9, 20.1)],
      [{ id: 0, box: box(2, 4, 9.9, 10.1) }, { id: 1, box: box(12, 14, 9.9, 10.1) }]);
    const doors = (cost: number) => {
      const path = nav.findPath(3, 14, 3, 6, (id: number) => id === 0 ? cost : 2);
      return [...new Set(path.map((p: G) => nav.doorAtPos(p.x, p.z)).filter((id: number) => id >= 0))];
    };
    const g = window.__game;
    return { near: doors(2), barricaded: doors(25), links: g.getState().doors.filter((d: G) => /link/.test(d.name) && d.name !== 'depot-link').length };
  });
  expect(r.near).toEqual([0]);           // the straight way through the near door
  expect(r.barricaded).toEqual([1]);     // the long way once that door is boarded up
  expect(r.links).toBe(0);               // rooms do not lead into each other
});

test('holding E for 3 s barricades a door and uses a board', async ({ page }) => {
  await boot(page);
  await sandbox(page);
  const r = await page.evaluate(() => {
    const g = window.__game;
    const door = () => g.getState().doors.find((d: G) => d.name === 'room3');
    g.giveItem('board');
    g.teleportPlayer(24.5, 0, 20.6);
    g.lookAt(24.5, 22, 1.2);
    g.holdInteract(2.5);
    const early = door().barricaded;
    g.holdInteract(3.1);
    return { early, late: door().barricaded, boards: g.getState().player.boards };
  });
  expect(r.early).toBe(false);
  expect(r.late).toBe(true);
  expect(r.boards).toBe(0);
});

test('stamina: sprint drains 20/s and regenerates 15/s after 1 s', async ({ page }) => {
  await boot(page);
  await sandbox(page);
  const r = await page.evaluate(() => {
    const g = window.__game;
    g.teleportPlayer(4, 0, 20); g.lookAt(30, 20, 1.65);
    const ev = (type: string, code: string) => window.dispatchEvent(new KeyboardEvent(type, { code }));
    const x0 = g.getState().player.x;
    ev('keydown', 'KeyW'); ev('keydown', 'ShiftLeft');
    g.advance(2);
    const a = g.getState().player;
    ev('keyup', 'KeyW'); ev('keyup', 'ShiftLeft');
    g.advance(1);
    const b = g.getState().player.stamina;
    g.advance(2);
    const c = g.getState().player.stamina;
    return { dist: a.x - x0, a: a.stamina, b, c };
  });
  expect(r.dist).toBeGreaterThan(15.5);   // ~8 m/s for 2 s
  expect(r.dist).toBeLessThan(16.5);
  expect(r.a).toBeCloseTo(60, 0);
  expect(r.b).toBeCloseTo(60, 0);
  expect(r.c).toBeCloseTo(90, 0);
});

test('scripted bot delivers 3 fuel cans, the boss spawns, killing it wins', async ({ page }) => {
  const errors = await boot(page);
  await page.evaluate(() => { const g = window.__game; g.start(); g.setGodMode(true); });
  const walk = async (x: number, z: number) =>
    page.evaluate(([x, z]) => {
      const g = window.__game;
      let t = 0;
      for (;;) {
        const p = g.getState().player;
        if (Math.hypot(p.x - x, p.z - z) < 0.6 || t > 90) break;
        g.botWalkTo(x, z);        // re-plan every half second (doors and zombies move)
        g.advance(0.5); t += 0.5;
      }
      return t;
    }, [x, z]);
  const s0 = await page.evaluate(() => window.__game.getState());
  expect(s0.doors.find((d: G) => d.name === 'exit').locked).toBe(true);
  // The kiosk and the shed are locked: fetch what opens them first, as a player would.
  for (const item of ['key', 'cutters']) { const k = s0.pickups.find((p: G) => p.type === item); expect(await walk(k.x, k.z + 0.7)).toBeLessThan(90); }   // the key lies on a table
  expect(await page.evaluate(() => window.__game.getState().player.items)).toEqual(['key', 'cutters']);
  let carried = 0;
  for (const f of s0.pickups.filter((p: G) => p.type === 'fuel')) {
    const lock = s0.doors.find((d: G) => d.locked && d.name !== 'exit' && d.name !== 'stairs' && Math.hypot(d.x - f.x, d.z - f.z) < 3);
    if (lock) {
      expect(await walk(lock.x + (lock.name === 'shed' ? -1.2 : 1.2), lock.z)).toBeLessThan(90);
      await page.evaluate((d) => { const g = window.__game; g.lookAt(d.x, d.z); if (d.name === 'shed') g.holdInteract(2.2); else g.interact(); }, lock);
    }
    expect(await walk(f.x, f.z)).toBeLessThan(90);
    carried++;
    expect(await page.evaluate(() => window.__game.getState().player.fuelCarried)).toBe(carried);
  }
  expect(await walk(s0.generator.x - 1.5, s0.generator.z)).toBeLessThan(90);
  const s1 = await page.evaluate(() => { const g = window.__game; g.interact(); g.advance(0.5); return g.getState(); });
  expect(s1.objective.fuelDelivered).toBe(3);
  expect(s1.objective.powerOn).toBe(true);
  expect(s1.objective.bossSpawned).toBe(true);
  expect(s1.doors.find((d: G) => d.name === 'exit').locked).toBe(false);
  const boss = s1.zombies.find((z: G) => z.type === 'boss');
  expect(boss.hp).toBe(600);
  expect(boss.x).toBeGreaterThan(26);   // in the stairwell lobby
  expect(boss.z).toBeLessThan(18);
  const s2 = await page.evaluate(() => { const g = window.__game; for (let i = 0; i < 90 && g.getState().objective.step !== 'done'; i++) { g.completeObjectiveStep(); g.advance(0.1); } g.advance(3); return g.getState(); });
  expect(s2.objective.bossDead).toBe(true);
  expect(s2.phase).toBe('won');
  await expect(page.locator('#win')).toBeVisible();
  expect(errors).toEqual([]);
});

test('boss: telegraphed charge hits for 35 and half health spawns two walkers', async ({ page }) => {
  await boot(page);
  await sandbox(page, false);
  const r = await page.evaluate(() => {
    const g = window.__game;
    const out: G = {};
    g.teleportPlayer(32, 0, 6);
    const id = g.spawnZombie('boss', 32, 15);
    const boss = () => g.getState().zombies.find((z: G) => z.id === id);
    let t = 0, tele0 = -1, tele1 = -1;
    while (t < 12 && g.getState().player.health >= 100) {
      g.advance(1 / 60); t += 1 / 60;
      const st = boss().state;
      if (st === 'telegraph' && tele0 < 0) tele0 = t;
      if (st === 'charge' && tele1 < 0) tele1 = t;
    }
    out.telegraph = tele1 - tele0;
    out.damage = 100 - g.getState().player.health;
    g.setGodMode(true);
    g.giveItem('ammo'); g.giveItem('ammo'); g.giveItem('ammo');
    const before = g.getState().zombies.length;
    let shots = 0;
    while (boss().hp > 300 && shots < 40) { g.lookAt(boss().x, boss().z, 1.0); if (g.attack()) shots++; g.advance(0.3); if (g.getState().player.reloading) g.advance(2.3); }
    out.hp = boss().hp;
    out.added = g.getState().zombies.length - before;
    out.addTypes = g.getState().zombies.filter((z: G) => z.id !== id).map((z: G) => z.type);
    return out;
  });
  expect(r.telegraph).toBeGreaterThan(1.15);
  expect(r.telegraph).toBeLessThan(1.3);
  expect(r.damage).toBe(35);
  expect(r.hp).toBeLessThanOrEqual(300);
  expect(r.added).toBe(2);
  expect(r.addTypes).toEqual(['walker', 'walker']);
});

test('player death shows the death screen', async ({ page }) => {
  await boot(page);
  await sandbox(page, false);
  await page.evaluate(() => { window.__game.damagePlayer(60); window.__game.damagePlayer(60); });
  expect(await page.evaluate(() => window.__game.getState().phase)).toBe('dead');
  await expect(page.locator('#death')).toBeVisible();
});

test('controls work without mouse capture: strafe, arrow-key turn, drag look, click and Space fire', async ({ page }) => {
  await boot(page);
  await sandbox(page);
  const key = (type: string, code: string) => page.evaluate(([t, c]) => { window.dispatchEvent(new KeyboardEvent(t, { code: c })); }, [type, code]);
  const st = () => page.evaluate(() => window.__game.getState().player);
  await page.evaluate(() => { window.__game.teleportPlayer(-12, 0, 0); window.__game.lookAt(20, 0, 1.65); });
  const a = await st();
  await key('keydown', 'KeyD');
  await page.evaluate(() => window.__game.advance(1));
  await key('keyup', 'KeyD');
  const b = await st();
  expect(b.z - a.z).toBeGreaterThan(4.5);          // facing +x, "right" is +z: strafed ~5 m
  expect(Math.abs(b.x - a.x)).toBeLessThan(0.2);
  await key('keydown', 'ArrowLeft');
  await page.evaluate(() => window.__game.advance(0.5));
  await key('keyup', 'ArrowLeft');
  const c = await st();
  expect(c.yaw - b.yaw).toBeCloseTo(1.3, 1);
  // drag on the game with the mouse (no pointer lock in this mode)
  await page.mouse.move(500, 360);
  await page.mouse.down();
  await page.mouse.move(600, 360, { steps: 5 });
  await page.mouse.up();
  await page.evaluate(() => window.__game.advance(0.5));
  const d = await st();
  expect(d.yaw).toBeLessThan(c.yaw - 0.1);          // dragged right: turned right
  expect(d.ammo).toBe(11);                          // the click also fired
  await key('keydown', 'Space');
  await page.evaluate(() => window.__game.advance(0.5));
  expect((await st()).ammo).toBe(10);
});

test('open world: the condo has a street entrance and fuel is spread across the block', async ({ page }) => {
  await boot(page);
  const s = await page.evaluate(() => window.__game.getState());
  expect(s.player.x).toBeLessThan(0);               // starts outside, on the street
  const front = s.doors.find((d: G) => d.name === 'front');
  expect(front).toBeTruthy();
  const fuel = s.pickups.filter((p: G) => p.type === 'fuel');
  const inCondo = (p: G) => p.x > 2 && p.x < 38 && p.z > 4 && p.z < 34;
  expect(fuel.filter(inCondo).length).toBe(1);
  expect(fuel.filter((p: G) => !inCondo(p)).length).toBe(2);
  expect(s.zombies.filter((z: G) => !inCondo(z)).length).toBeGreaterThanOrEqual(4);
  // the world is walkable well beyond the old 40 m floor: bot walks from the street to the park
  const r = await page.evaluate(() => {
    const g = window.__game;
    g.start(); g.killAllZombies(); g.setGodMode(true);
    let t = 0;
    for (;;) {
      const p = g.getState().player;
      if (Math.hypot(p.x - 60, p.z - 20) < 0.8 || t > 60) break;
      g.botWalkTo(60, 20); g.advance(0.5); t += 0.5;
    }
    return { t, p: g.getState().player };
  });
  expect(r.t).toBeLessThan(60);
  expect(r.p.x).toBeGreaterThan(58);
});
