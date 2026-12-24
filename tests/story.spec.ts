import { test, expect, type Page } from '@playwright/test';

async function boot(page: Page) {
  const errors: string[] = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('/?test=1&preset=low');
  await page.waitForFunction(() => !!window.__game);
  return errors;
}
const state = (page: Page) => page.evaluate(() => window.__game.getState());
const saved = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('pd.save') || 'null'));

/** Pour one can, in trouble: hurt, out of ammo, with a walker close behind. */
async function pourInTrouble(page: Page) {
  await page.evaluate(() => {
    const g = window.__game;
    g.start();
    const s = g.getState(), can = s.pickups.find((k: any) => k.type === 'fuel');
    g.setGodMode(true);
    g.teleportPlayer(can.x, 0, can.z); g.advance(0.1);
    g.teleportPlayer(s.generator.x - 1.5, 0, s.generator.z);
    g.setGodMode(false); g.damagePlayer(90); g.setGodMode(true);
    g.switchWeapon('pistol');
    for (let i = 0; i < 80 && g.getState().player.ammo + g.getState().player.reserve > 0; i++) { g.attack(); g.advance(0.25); if (g.getState().player.reloading) g.advance(2.3); }
    g.teleportPlayer(s.generator.x - 1.5, 0, s.generator.z);
    g.spawnZombie('walker', s.generator.x - 3, s.generator.z);
    g.interact(); g.setGodMode(false);
  });
}

test('dying after a pour continues from the checkpoint, and the run can still be won', async ({ page }) => {
  const errors = await boot(page);
  await pourInTrouble(page);
  const before = await state(page), save = await saved(page);
  expect(before.objective).toMatchObject({ fuelDelivered: 1, step: 'fuel' });
  expect(save.player.health).toBe(10);
  expect(save.player.mag + save.player.reserve).toBe(0);
  await page.evaluate(() => { window.__game.advance(1); window.__game.damagePlayer(500); });
  const died = (await state(page)).time;
  await expect(page.locator('#deathCheckpoint')).toBeVisible();
  await expect(page.locator('#retryBtn')).toHaveText('Start over');
  await page.click('#deathCheckpoint');
  const s = await state(page);
  expect(s.phase).toBe('playing');
  expect(s.time).toBeCloseTo(died, 5);
  expect(s.objective).toMatchObject({ fuelDelivered: 1, powerOn: false, step: 'fuel' });
  expect(s.player.health).toBe(50);
  expect(s.player.ammo + s.player.reserve).toBe(12);
  expect(s.player.fuelCarried).toBe(0);
  expect(s.pickups.filter((k: any) => k.type === 'fuel').length).toBe(2);
  expect(s.kills).toBe(save.kills);
  expect(s.zombies.length).toBe(save.zombies.length);
  for (const z of s.zombies) expect(Math.hypot(z.x - s.player.x, z.z - s.player.z)).toBeGreaterThan(9);
  await page.evaluate(() => {
    const g = window.__game;
    g.setGodMode(true);
    for (const k of g.getState().pickups.filter((k: any) => k.type === 'fuel')) { g.teleportPlayer(k.x, 0, k.z); g.advance(0.1); }
    const at = g.getState().generator;
    g.teleportPlayer(at.x - 1.5, 0, at.z); g.interact(); g.advance(0.1);
    for (let i = 0; i < 40 && g.getState().objective.step !== 'done'; i++) { g.completeObjectiveStep(); g.advance(0.1); }
    g.advance(3);
  });
  expect((await state(page)).phase).toBe('won');
  expect(await saved(page)).toBeNull();
  expect(errors).toEqual([]);
});

test('the boss checkpoint survives a page reload with doors and power intact', async ({ page }) => {
  const errors = await boot(page);
  await expect(page.locator('#continueBtn')).toBeHidden();
  const before = await page.evaluate(() => {
    const g = window.__game;
    g.start(); g.setGodMode(true);
    const doors = g.getState().doors.filter((d: any) => d.name !== 'exit');
    g.barricadeDoor(doors[0].name); g.setDoor(doors[1].name, !doors[1].open);
    g.completeObjectiveStep(); g.completeObjectiveStep(); g.completeObjectiveStep();
    return g.getState();
  });
  expect(before.objective.step).toBe('boss');
  await page.reload();
  await page.waitForFunction(() => !!window.__game);
  await expect(page.locator('#continueBtn')).toContainText('The caretaker');
  await page.click('#continueBtn');
  const s = await state(page);
  expect(s.objective).toMatchObject({ fuelDelivered: 3, powerOn: true, bossSpawned: true, bossDead: false, step: 'boss' });
  const doors = (g: any) => g.doors.map((d: any) => [d.name, d.open, d.locked, d.barricaded]);
  expect(doors(s)).toEqual(doors(before));
  expect(s.zombies.filter((z: any) => z.type === 'boss').map((z: any) => z.hp)).toEqual([600]);
  await page.evaluate(() => { const g = window.__game; g.setGodMode(true); for (let i = 0; i < 40 && g.getState().objective.step !== 'done'; i++) { g.completeObjectiveStep(); g.advance(0.1); } g.advance(3); });
  expect((await state(page)).phase).toBe('won');
  expect(errors).toEqual([]);
});

test('a new run keeps the old save until its own first checkpoint', async ({ page }) => {
  await boot(page);
  await pourInTrouble(page);
  const old = await saved(page);
  await page.reload();
  await page.waitForFunction(() => !!window.__game);
  await page.click('#startBtn');
  await page.evaluate(() => { window.__game.advance(0.1); window.__game.damagePlayer(500); });
  await expect(page.locator('#deathCheckpoint')).toBeHidden();
  await expect(page.locator('#retryBtn')).toHaveText('Try again');
  expect(await saved(page)).toEqual(old);
});

test('going back or quitting from the pause menu keeps the run clock', async ({ page }) => {
  await boot(page);
  await pourInTrouble(page);
  await page.evaluate(() => { window.__game.setGodMode(true); window.__game.advance(20); });
  const t = (await state(page)).time;
  await page.keyboard.press('KeyP');
  await page.click('#pauseCheckpoint');
  expect((await state(page)).time).toBeCloseTo(t, 5);
  await page.evaluate(() => { window.__game.setGodMode(true); window.__game.advance(10); });
  await page.keyboard.press('KeyP');
  await page.click('#quitBtn');
  await expect(page.locator('#startBtn')).toHaveText('New game');
  await page.click('#continueBtn');
  const s = await state(page);
  expect(s.time).toBeCloseTo(t + 10, 1);
  expect(s.objective.fuelDelivered).toBe(1);
});

test('damaged saves are ignored and waves never save', async ({ page }) => {
  test.setTimeout(300_000);   // loads the game many times over
  const errors = await boot(page);
  await pourInTrouble(page);
  const good = await saved(page);
  const bad = ['{', '[]', '7', JSON.stringify({ ...good, v: 2 }), JSON.stringify({ ...good, mode: 'toString' }), JSON.stringify({ ...good, step: 'boss' }),
    JSON.stringify({ ...good, player: { ...good.player, x: null } }), JSON.stringify({ ...good, zombies: [{ type: 'boss', x: 1, z: 1, hp: 1 }] }), JSON.stringify({ ...good, doors: undefined }),
    JSON.stringify({ ...good, items: ['toString'] }), JSON.stringify({ ...good, read: undefined }), JSON.stringify({ ...good, asked: 1 }), JSON.stringify({ ...good, stage: 9 }), JSON.stringify({ ...good, said: ['nurse:nobody'] })];
  for (const text of bad) {
    await page.evaluate((t) => localStorage.setItem('pd.save', t), text);
    await page.reload();
    await page.waitForFunction(() => !!window.__game);
    await expect(page.locator('#continueBtn'), text.slice(0, 60)).toBeHidden();
  }
  await page.evaluate(() => localStorage.removeItem('pd.save'));
  await page.selectOption('#mode', 'waves');
  await page.click('#startBtn');
  await page.evaluate(() => { const g = window.__game; g.advance(8); g.damagePlayer(500); });
  await expect(page.locator('#deathCheckpoint')).toBeHidden();
  expect(await saved(page)).toBeNull();
  expect(errors).toEqual([]);
});

/** Stand outside a story door, facing it. */
const face = (page: Page, name: string) => page.evaluate((name) => {
  const g = window.__game, d = g.getState().doors.find((k: any) => k.name === name);
  g.teleportPlayer(d.x + (name === 'shed' ? -1.2 : 1.2), 0, d.z); g.lookAt(d.x, d.z); g.advance(0.05);
}, name);

test('kiosk and shed stay shut without their item, say where it is, and open with it', async ({ page }) => {
  const errors = await boot(page);
  await page.evaluate(() => { const g = window.__game; g.start(); g.killAllZombies(); g.advance(2.5); g.setGodMode(true); });
  for (const [name, item, place] of [['kiosk', 'key', 'laundry'], ['shed', 'cutters', 'room 5']]) {
    await face(page, name);
    const shut = await page.evaluate(([name, place]) => {
      const g = window.__game, door = () => g.getState().doors.find((k: any) => k.name === name), d = door();
      g.interact(); g.holdInteract(2.5); g.advance(0.1); window.__perf.draw();
      return { tried: door().tried, locked: door().locked, open: door().open, inside: g.botWalkTo(d.x + (name === 'shed' ? 1.5 : -1.5), d.z), hint: document.getElementById('objective')!.textContent!.includes(place) };
    }, [name, place]);
    expect(shut, name).toEqual({ tried: true, locked: true, open: false, inside: false, hint: true });
    await page.evaluate((item) => { const g = window.__game, k = g.getState().pickups.find((p: any) => p.type === item); g.teleportPlayer(k.x, 0, k.z + 0.7); g.advance(0.1); }, item);
    expect((await saved(page)).items).toContain(item);
    await face(page, name);
    const before = (await state(page)).zombies.length;
    await page.evaluate((name) => { const g = window.__game; if (name === 'shed') { g.interact(); g.holdInteract(1); } }, name);
    if (name === 'shed') expect((await state(page)).doors.find((d: any) => d.name === name).locked).toBe(true);   // a tap or a short hold does not cut it
    await page.evaluate((name) => { const g = window.__game; if (name === 'shed') g.holdInteract(2.1); else g.interact(); }, name);
    const after = await state(page);
    expect(after.doors.find((d: any) => d.name === name)).toMatchObject({ locked: false, open: true });
    expect(after.zombies.length - before).toBe(name === 'shed' ? 3 : 0);
    for (const z of after.zombies) { expect(Math.hypot(z.x - after.player.x, z.z - after.player.z)).toBeGreaterThan(9); }
  }
  expect(errors).toEqual([]);
});

test('locks, items and read notes survive a checkpoint', async ({ page }) => {
  await boot(page);
  await page.evaluate(() => {
    const g = window.__game; g.start(); g.setGodMode(true);
    g.teleportPlayer(0.5, 0, 21.5); g.lookAt(1.9, 21.6, 1.5); g.interact(); g.interact();
    g.giveItem('key');
  });
  await page.keyboard.press('KeyE');
  await face(page, 'kiosk'); await page.evaluate(() => window.__game.interact());
  await face(page, 'shed'); await page.evaluate(() => {
    const g = window.__game; g.interact();
    const k = g.getState().pickups.find((p: any) => p.type === 'cutters'); g.teleportPlayer(k.x, 0, k.z + 0.7); g.advance(0.1);
  });
  const before = await state(page);
  await page.reload(); await page.waitForFunction(() => !!window.__game);
  await page.click('#continueBtn');
  const s = await state(page);
  expect(s.player.items).toEqual(['key', 'cutters']);
  expect(s.read).toEqual(['residents']);
  expect(s.doors.map((d: any) => [d.name, d.locked, d.tried, d.open])).toEqual(before.doors.map((d: any) => [d.name, d.locked, d.tried, d.open]));
  expect(s.doors.find((d: any) => d.name === 'kiosk').locked).toBe(false);
  expect(s.pickups.some((p: any) => p.type === 'cutters')).toBe(false);
});

test('every note can be read; the world waits, and E or a click closes it without acting', async ({ page }) => {
  const errors = await boot(page);
  const spots: [string, number, number, number, number][] = [['residents', 0.5, 21.5, 1.9, 21.6], ['laundry', 6.2, 14.2, 6.17, 12.7], ['student', 11.6, 11.7, 10.1, 11.7], ['shopbook', -36.2, 20.7, -37.4, 20.7], ['groundskeeper', 68.2, 31.1, 69.3, 30.6], ['super', 30.5, 28.8, 29.1, 28.8],
    ['fishkey', 116.2, 23.6, 116.2, 22.4], ['watch', 118.1, 69.4, 118.1, 68.3], ['log', 100, -7.6, 100, -6.6], ['ledger', 111.6, -13.3, 110.55, -14.1]];
  await page.evaluate(() => { const g = window.__game; g.start(); g.setGodMode(true); });
  for (const [id, x, z, tx, tz] of spots) {
    const t = await page.evaluate(([x, z, tx, tz]) => { const g = window.__game; g.teleportPlayer(x, 0, z); g.lookAt(tx, tz); g.advance(0.05); g.interact(); const t = g.getState().time; g.advance(3); window.__perf.draw(); return g.getState().time - t; }, [x, z, tx, tz]);
    expect(t, id).toBe(0);
    expect((await state(page)).note).toBe(id);
    await expect(page.locator('#note')).toBeVisible();
    expect((await page.locator('#noteText').innerText()).length).toBeGreaterThan(60);
    const fit = await page.evaluate(() => { const e = document.getElementById('noteSheet')!; return e.scrollHeight - e.clientHeight; });
    expect(fit, `${id} is cut off`).toBeLessThanOrEqual(1);
    const ammo = (await state(page)).player.ammo;
    if (id === 'laundry') await page.keyboard.press('Space'); else await page.keyboard.press('KeyE');
    await page.evaluate(() => { window.__game.advance(0.2); window.__perf.draw(); });
    const s = await state(page);
    expect(s.note, `${id} closed`).toBeNull();
    expect(s.player.ammo).toBe(ammo);
    await expect(page.locator('#note')).toBeHidden();
  }
  expect((await state(page)).read.length).toBe(10);
  expect(errors).toEqual([]);
});

test('waves keep both doors open and leave the story items out', async ({ page }) => {
  await boot(page);
  await page.selectOption('#mode', 'waves');
  await page.click('#startBtn');
  const s = await state(page);
  for (const name of ['kiosk', 'shed']) expect(s.doors.find((d: any) => d.name === name)).toMatchObject({ locked: false, open: true });
  expect(s.pickups.some((p: any) => ['key', 'cutters', 'fuel'].includes(p.type))).toBe(false);
});

test('the Super waits in the stairwell, then follows the player out, bending under the door frames', async ({ page }) => {
  const errors = await boot(page);
  const r = await page.evaluate(async () => {
    const { Game } = await import('/src/game.ts' as string);
    const g: any = new Game(false, 'normal'), out: any = {}; g.phase = 'playing'; g.setGodMode(true); g.zombies.length = 0; g.turnPowerOn();
    const B = g.boss, exit = g.level.doors.find((d: any) => d.isExit);
    g.teleportPlayer(4, 0, 32); g.advance(10); out.waits = B.z < 16 && !B.loose;
    g.teleportPlayer(32, 0, 15); B.yaw = Math.atan2(32 - B.x, 15 - B.z); g.advance(1); out.roused = B.loose;
    const chase = (x: number, z: number, limit: number) => {
      g.teleportPlayer(x, 0, z); let t = 0, bent = 0;
      while (t < limit && Math.hypot(B.x - x, B.z - z) > 1.8) { g.advance(1 / 30); t += 1 / 30; if (Math.abs(B.z - exit.z) < 0.2) bent = Math.max(bent, B.duck); }
      return { reached: t < limit, bent };
    };
    const hall = chase(12, 20, 40); out.hall = hall.reached; out.bent = hall.bent > 0.9;
    out.upright = B.duck < 0.1; out.street = chase(-10, 20, 40).reached;
    // A barricade holds him for a while, not for good.
    const front = g.level.doors.find((d: any) => d.name === 'front');
    B.x = -4; B.z = 20; g.setDoor(front, false); front.barricaded = true; front.breakTimer = 0; g.teleportPlayer(8, 0, 20);
    g.advance(4); out.held = B.x < 2; out.pounds = B.breaking; g.advance(20); out.through = B.x > 2;
    return out;
  });
  expect(r).toEqual({ waits: true, roused: true, hall: true, bent: true, upright: true, street: true, held: true, pounds: true, through: true });
  expect(errors).toEqual([]);
});

test('exactly one zombie is pink, before and after a checkpoint', async ({ page }) => {
  const errors = await boot(page);
  const pink = async () => (await state(page)).zombies.filter((z: any) => z.pink);
  await pourInTrouble(page);
  expect((await pink()).map((z: any) => z.type)).toEqual(['walker']);
  await page.reload();
  await page.waitForFunction(() => !!window.__game);
  await page.click('#continueBtn');
  expect((await pink()).map((z: any) => z.type)).toEqual(['walker']);
  expect(errors).toEqual([]);
});
