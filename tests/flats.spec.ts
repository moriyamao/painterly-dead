import { test, expect, type Page } from '@playwright/test';

/** The three side stories upstairs: 2E, 3E and 4C. */
const O: Record<number, [number, number]> = { 1: [90, 0], 2: [90, 40], 3: [90, -40] };
async function boot(page: Page, step: string) {
  const errors: string[] = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('/?test=1&preset=low');
  await page.waitForFunction(() => !!window.__game);
  await page.evaluate(() => { const g = window.__game; g.start(); g.giveItem('soldier'); g.setGodMode(true); });
  await to(page, step);
  return errors;
}
const to = (page: Page, step: string) => page.evaluate((step) => {
  const g = window.__game;
  for (let i = 0; i < 90 && g.getState().objective.step !== step; i++) { g.completeObjectiveStep(); g.advance(0.1); }
  g.setGodMode(true); expect_(g.getState().objective.step === step);
  function expect_(ok: boolean) { if (!ok) throw Error('no step ' + step); }
}, step);
const state = (page: Page) => page.evaluate(() => window.__game.getState());
const door = async (page: Page, name: string) => (await state(page)).doors.find((d: any) => d.name === name);
/** Stand at a place of the plan and look at another. */
const at = (page: Page, f: number, x: number, z: number, lx: number, lz: number, t = 0.1) => page.evaluate(([x, z, lx, lz, t]) => { const g = window.__game; g.teleportPlayer(x, 0, z); g.lookAt(lx, lz, 1.2); g.advance(t); window.__perf.draw(); }, [O[f][0] + x, O[f][1] + z, O[f][0] + lx, O[f][1] + lz, t]);
const walk = (page: Page, f: number, x: number, z: number) => page.evaluate(([x, z]) => {
  const g = window.__game; if (!g.botWalkTo(x, z)) return false;
  for (let t = 0; t < 60; t += 0.1) { g.advance(0.1); const p = g.getState().player; if (Math.hypot(p.x - x, p.z - z) < 0.6) return true; }
  return false;
}, [O[f][0] + x, O[f][1] + z]);
const use = (page: Page) => page.evaluate(() => { window.__game.interact(); window.__game.advance(0.1); window.__perf.draw(); });
const read = async (page: Page, id: string) => {
  await use(page); expect((await state(page)).note).toBe(id);
  const fit = await page.evaluate(() => { const e = document.getElementById('noteSheet')!; return e.scrollHeight - e.clientHeight; });
  expect(fit, `${id} is cut off`).toBeLessThanOrEqual(1);
  await page.keyboard.press('KeyE'); await page.evaluate(() => window.__game.advance(0.05));
  expect((await state(page)).note).toBeNull();
};
/** The one in this flat, by where it is kept. */
const them = async (page: Page, type: string, f: number, x: number, z: number, r = 0.3) => (await state(page)).zombies.find((k: any) => k.type === type && k.state !== 'dead' && Math.hypot(k.x - O[f][0] - x, k.z - O[f][1] - z) < r);
const clear = (page: Page) => page.evaluate(() => { window.__game.killAllZombies(); window.__game.advance(2.5); });
const left = async (page: Page, f: number, [x0, x1]: number[]) => (await state(page)).pickups.filter((k: any) => k.x > O[f][0] + x0 && k.x < O[f][0] + x1 && k.z > O[f][1] + 8 && k.z < O[f][1] + 18).map((k: any) => k.type).sort();
const reload = async (page: Page) => {
  await page.reload(); await page.waitForFunction(() => !!window.__game); await page.click('#continueBtn');
  await page.evaluate(() => { window.__game.setGodMode(true); window.__game.advance(0.2); });
};
const saveNow = (page: Page) => page.evaluate(async () => { const s = JSON.parse(localStorage.getItem('pd.save')!); return (await import('/src/story.ts' as string)).loadSave() !== null && s; });

test('2E: the key is with the baker, the film ends, and he turns round', async ({ page }) => {
  test.setTimeout(90_000);
  const errors = await boot(page, 'battery');
  await at(page, 1, 21, 19.3, 21, 18, 1);
  expect(await them(page, 'walker', 1, 17.7, 12.65)).toBeTruthy();
  await use(page);
  await expect(page.locator('body')).toContainText('SPARE KEY WITH BEN IN 2D');
  expect(await door(page, '2E')).toMatchObject({ locked: true, tried: true });
  expect((await page.locator('#objective').innerText())).not.toContain('2E');
  await at(page, 1, 8.8, 11.3, 8.8, 12.24); await read(page, 'baker');
  await walk(page, 1, 7.55, 11.4); expect((await state(page)).player.items).toContain('filmkey');
  // Back from the checkpoint the key made: still locked, still in front of his screen.
  await reload(page);
  let s = await state(page); expect(s.player.items).toContain('filmkey'); expect(s.pickups.some((k: any) => k.type === 'filmkey')).toBe(false);
  expect(await door(page, '2E')).toMatchObject({ locked: true });
  expect(await them(page, 'walker', 1, 17.7, 12.65)).toBeTruthy();
  await at(page, 1, 21, 19.3, 21, 18); await use(page);
  expect(await door(page, '2E')).toMatchObject({ locked: false, open: true });
  await at(page, 1, 22, 16.5, 17.7, 12.6, 3); expect(await them(page, 'walker', 1, 17.7, 12.65)).toBeTruthy();   // he is watching
  await at(page, 1, 18.4, 9.7, 18.4, 8.55); await read(page, 'film');
  await at(page, 1, 23.5, 10.5, 17.7, 12.6, 1.5); expect(await them(page, 'walker', 1, 17.7, 12.65)).toBeTruthy();
  await page.evaluate(() => window.__game.advance(3)); expect(await them(page, 'walker', 1, 17.7, 12.65, 0.2)).toBeFalsy();
  await clear(page);
  const before = (await state(page)).player.shells;
  await at(page, 1, 24.4, 16, 25.5, 16, 0.2); expect((await state(page)).player.shells).toBe(before + 8);
  expect(await left(page, 1, [16, 26])).toEqual(['bottle']);   // the one by the screen
  // Loot stays taken.
  await page.evaluate(() => window.__game.completeObjectiveStep()); await saveNow(page); await reload(page);
  expect(await left(page, 1, [16, 26])).toEqual(['bottle']); expect((await state(page)).read).toEqual(expect.arrayContaining(['baker', 'film']));
  s = await state(page); expect(s.player.shells).toBe(before + 8);
  expect(errors).toEqual([]);
});

test('3E: she sews on while the player keeps away, and gets up when somebody runs', async ({ page }) => {
  test.setTimeout(90_000);
  const errors = await boot(page, 'refuge');
  await at(page, 2, 22, 19.3, 22, 18, 1); await use(page);
  await expect(page.locator('body')).toContainText('MY KEY IS NEXT DOOR IN 3D');
  await at(page, 2, 13.7, 13.5, 13.7, 12.45); await read(page, 'water');
  await at(page, 2, 14.45, 13.3, 14.45, 12.4); expect((await state(page)).player.items).toContain('sewkey');
  await reload(page);
  expect(await them(page, 'runner', 2, 19.4, 12.3)).toBeTruthy();
  await at(page, 2, 22, 19.3, 22, 18); await use(page); expect(await door(page, '3E')).toMatchObject({ locked: false, open: true });
  // All of it can be had at a walk.
  await at(page, 2, 22, 16.4, 20, 16.4);
  for (const [x, z] of [[19.6, 16.4], [22, 16.4], [22, 12.4], [21.6, 9.2]]) expect(await walk(page, 2, x, z), `${x},${z}`).toBe(true);
  expect(await them(page, 'runner', 2, 19.4, 12.3)).toBeTruthy();
  expect(await left(page, 2, [18, 26])).not.toContain('bandage');
  await at(page, 2, 23.2, 12.6, 23.2, 13.9); await read(page, 'coat');
  expect(await them(page, 'runner', 2, 19.4, 12.3)).toBeTruthy();
  // Then somebody runs.
  await at(page, 2, 21.6, 16.8, 21.6, 9);
  await page.keyboard.down('ShiftLeft'); await page.keyboard.down('KeyW'); await page.evaluate(() => window.__game.advance(1)); await page.keyboard.up('KeyW'); await page.keyboard.up('ShiftLeft');
  await page.evaluate(() => window.__game.advance(0.3));
  expect(await them(page, 'runner', 2, 19.4, 12.3)).toBeFalsy();
  expect((await state(page)).zombies.some((z: any) => z.type === 'runner' && ['chase', 'attack', 'lunge', 'investigate'].includes(z.state) && z.x < O[2][0] + 26 && z.x > O[2][0] + 18)).toBe(true);
  await clear(page);
  // Ines has one thing to say about it.
  await page.evaluate(() => {
    const g = window.__game, k = g.getState().people.find((p: any) => p.id === 'nurse');
    for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; g.teleportPlayer(k.x + Math.sin(a) * 1.4, 0, k.z + Math.cos(a) * 1.4); g.lookAt(k.x, k.z, 1.5); g.advance(0.1); window.__perf.draw(); if (document.getElementById('prompt')!.textContent!.includes('Talk')) break; }
    g.interact(); g.choose(-1);
  });
  const said = await page.evaluate(() => { 
    const g = window.__game, find = () => g.getState().talk.replies.findIndex((r: string) => r.includes('sewing machine'));
    for (let n = 0; n < 4 && find() < 0; n++) { g.choose(0); g.choose(-1); }   // asides come one at a time
    g.choose(find()); return g.getState().talk.line;
  });
  expect(said).toContain('Mrs. Petrie');
  expect(errors).toEqual([]);
});

test('4C: the bell rings for whoever does not read the note', async ({ page }) => {
  test.setTimeout(90_000);
  const errors = await boot(page, 'radio');
  await at(page, 3, 7.5, 19.3, 7.5, 18); await use(page);
  await expect(page.locator('body')).toContainText('READ MY NOTE NEXT DOOR IN 4D');
  expect(await door(page, '4C')).toMatchObject({ open: false, tried: true });
  const heard = async () => (await state(page)).zombies.filter((z: any) => z.x > 90 && z.x < 102 && z.z < -22 && ['investigate', 'chase', 'attack', 'lunge'].includes(z.state)).length;
  expect(await heard()).toBe(0);
  await use(page); expect((await door(page, '4C')).open).toBe(true); expect(await heard()).toBeGreaterThanOrEqual(2);
  // Once: the string is down now.
  await clear(page); await at(page, 3, 7.5, 19.3, 7.5, 18); await use(page); await use(page); expect((await door(page, '4C')).open).toBe(true);
  expect(errors).toEqual([]);
});

test('4C: with the note read the string comes off, and the loot is there once', async ({ page }) => {
  test.setTimeout(90_000);
  const errors = await boot(page, 'radio');
  await at(page, 3, 13.2, 9.6, 12.1, 9.6); await read(page, 'string');
  await at(page, 3, 7.5, 19.3, 7.5, 18); await use(page);
  // A checkpoint in between keeps what was found out.
  await page.evaluate(() => { const g = window.__game; g.completeObjectiveStep(); g.advance(0.1); }); expect(await saveNow(page)).toMatchObject({ step: 'hunt' });
  await reload(page); await to(page, 'gather'); expect(await door(page, '4C')).toMatchObject({ open: false, tried: true });
  await at(page, 3, 7.5, 19.3, 7.5, 18);
  await expect(page.locator('#prompt')).toContainText('Unhook the string');
  await page.evaluate(() => { window.__game.holdInteract(1.4); });
  expect((await door(page, '4C')).open).toBe(true);
  await expect(page.locator('body')).not.toContainText('Everything on this floor heard that');
  await clear(page);
  await at(page, 3, 10.3, 14.6, 11.9, 14.6); await read(page, 'bell');
  const p = (await state(page)).player;
  for (const [x, z] of [[10.4, 16.6], [10.5, 12.4]]) expect(await walk(page, 3, x, z)).toBe(true);
  const q = (await state(page)).player; expect(q.rifle.reserve).toBe(p.rifle.reserve + 30); expect(q.shells).toBe(p.shells + 4);
  const rest = await left(page, 3, [2, 12]); expect(rest).not.toContain('rounds'); expect(rest).not.toContain('grenade');
  await page.evaluate(() => { window.__game.completeObjectiveStep(); }); await reload(page);
  expect(await left(page, 3, [2, 12])).toEqual(rest);
  expect(errors).toEqual([]);
});

test('the main story never needs or mentions them, and an old save still loads', async ({ page }) => {
  test.setTimeout(90_000);
  const errors = await boot(page, 'climb');
  const seen = await page.evaluate(() => {
    const g = window.__game, out: string[] = [];
    for (let i = 0; i < 90 && g.getState().objective.step !== 'depot'; i++) { window.__perf.draw(); out.push(document.getElementById('objective')!.textContent!); g.completeObjectiveStep(); g.advance(0.1); }
    return { text: out.join(' '), s: g.getState() };
  });
  expect(seen.s.objective.step).toBe('depot'); expect(seen.text).not.toMatch(/2E|3E|4C|2D|3D/);
  for (const n of ['2E', '3E']) expect(seen.s.doors.find((d: any) => d.name === n).locked).toBe(true);
  // From before there were any: both doors unlocked, 4C open, nobody in their place.
  await page.reload(); await page.waitForFunction(() => !!window.__game); await page.evaluate(() => { const g = window.__game; g.start(); g.setGodMode(true); }); await to(page, 'battery');
  const ok = await page.evaluate(async () => {
    const s = JSON.parse(localStorage.getItem('pd.save')!);
    for (const d of s.doors) { if (d.name === '2E' || d.name === '3E') d.locked = false; if (d.name === '4C') d.open = true; }
    s.zombies = s.zombies.filter((z: any) => z.x < 85); localStorage.setItem('pd.save', JSON.stringify(s));
    return (await import('/src/story.ts' as string)).loadSave() !== null;
  });
  expect(ok).toBe(true); await reload(page);
  await at(page, 1, 21, 19.3, 21, 18); await expect(page.locator('#prompt')).toContainText('Open door'); await use(page); expect((await door(page, '2E')).open).toBe(true);
  await at(page, 1, 24.4, 16, 25.5, 16, 0.3); expect((await state(page)).player.shells).toBeGreaterThanOrEqual(8);
  // 4C stays shut until the radio, and then it has its string.
  await to(page, 'radio'); await at(page, 3, 7.5, 19.3, 7.5, 18); await use(page); expect(await door(page, '4C')).toMatchObject({ open: false, tried: true });
  expect(errors).toEqual([]);
});
