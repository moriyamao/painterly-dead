import { test, expect, type Page } from '@playwright/test';

async function boot(page: Page, soldier: boolean) {
  const errors: string[] = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('/?test=1&preset=low');
  await page.waitForFunction(() => !!window.__game);
  await page.evaluate((soldier) => { const g = window.__game; g.start(); if (soldier) g.giveItem('soldier'); g.killAllZombies(); g.advance(1); }, soldier);
  return errors;
}
/** Walk up to Ines and say hello, with this much health. */
const greet = (page: Page, health = 100) => page.evaluate((health) => {
  const g = window.__game, k = g.getState().people.find((p: any) => p.id === 'nurse');
  if (health < 100) { g.damagePlayer(100 - health); g.advance(0.5); }
  for (let i = 0; i < 8; i++) {
    const a = Math.PI + i * Math.PI / 4;
    g.teleportPlayer(k.x + Math.sin(a) * 1.4, 0, k.z + Math.cos(a) * 1.4); g.lookAt(k.x, k.z, 1.4); g.advance(0.1); window.__perf.draw();
    if (document.getElementById('prompt')!.textContent!.includes('Talk')) break;
  }
  g.advance(1); g.interact();
  return g.getState().talk?.line as string;
}, health);
const next = async (page: Page) => { await page.keyboard.press('KeyE'); return page.evaluate(() => window.__game.getState().talk?.line as string); };
/** The right hand, sampled sixty times a second. */
const film = (page: Page, secs: number, who: string | number = 'nurse') => page.evaluate(([secs, who]) => {
  const out: any[] = []; for (let i = 0; i < (secs as number) * 60; i++) { window.__game.advance(1 / 60); out.push(window.__game.acting(who)); } return out;
}, [secs, who] as const);

test('Ines stops her hand at the uniform, looks at the window, and offers it to somebody hurt', async ({ page }) => {
  const errors = await boot(page, true);
  expect(await greet(page, 45)).toContain('Hands... oh');
  const hands = await film(page, 3), height = hands.map((k) => k.hand), top = Math.max(...height), at = height.indexOf(top) / 60;
  expect(hands[5]).toMatchObject({ cue: 'halt', open: true });
  expect(top).toBeGreaterThan(0.35); expect(at).toBeGreaterThan(0.3); expect(at).toBeLessThan(1.2);
  expect(height.at(-1)!).toBeLessThan(0.05);
  expect(await next(page)).toBe('We were waving a pillowcase out the window when we heard the helicopter. Did they see us?');
  const window3 = await film(page, 2), turn = window3.map((k) => Math.abs(k.turn));
  expect(window3[5]).toMatchObject({ cue: 'window', open: false });
  expect(Math.max(...turn)).toBeGreaterThan(0.6); expect(turn.at(-1)!).toBeLessThan(0.15);
  expect(await next(page)).toContain('I\'m Ines');
  expect((await film(page, 0.1)).at(-1)).toMatchObject({ cue: null, open: false });
  expect(await next(page)).toContain('you\'re bleeding');
  const offer = await film(page, 2.6);
  expect(offer[5].cue).toBe('offer'); expect(Math.max(...offer.map((k) => k.hand))).toBeGreaterThan(0.35);
  expect(offer.at(-1)!.hand).toBeLessThan(0.05);
  // The treatment is still there, once, and only when it is asked for. It helps once the bandage is on.
  const talk = await page.evaluate(() => { const g = window.__game, before = g.getState(); g.choose(before.talk.replies.indexOf('Can you look at this?')); g.advance(3.4); const after = g.getState(); g.choose(-1); return { before: before.player.health, after: after.player.health, again: g.getState().talk.replies.includes('Can you look at this?') }; });
  expect(talk.after).toBeGreaterThan(talk.before); expect(talk.again).toBe(false);
  expect(errors).toEqual([]);
});

test('skipping her lines never leaves a hand up, and without a uniform she says what she always did', async ({ page }) => {
  const errors = await boot(page, true);
  await greet(page);
  await film(page, 0.4);
  await next(page); await next(page);                      // quickly on, with the hand in the air
  const after = await film(page, 1.2), steps = after.slice(1).map((k, i) => Math.abs(k.hand - after[i].hand));
  expect(after[0]).toMatchObject({ cue: null, open: false });
  expect(Math.max(...steps)).toBeLessThan(0.12);           // it moves there, it does not jump
  await page.evaluate(() => { const g = window.__game; for (let i = 0; i < 9 && g.getState().talk; i++) { const t = g.getState().talk; if (t.replies.length) g.choose(t.replies.length - 1); else g.choose(-1); } g.advance(0.6); });
  expect(await page.evaluate(() => window.__game.getState().talk)).toBeNull();
  expect((await film(page, 0.5)).at(-1)!.hand).toBeLessThan(0.05);
  expect(await greet(page)).not.toContain('army');         // said once
  await boot(page, false);
  expect(await greet(page)).toBe('Whoa, whoa, hands up! Let me see them.');
  expect((await film(page, 0.2)).at(-1)!.cue).toBeNull();
  expect(errors).toEqual([]);
});

test('a mouth moves with the words and rests while the player thinks', async ({ page }) => {
  await boot(page, true);
  await greet(page);
  const m = (await film(page, 6)).map((k) => k.mouth), opened = m.filter((v, i) => i && v > 1.1 && m[i - 1] <= 1.1).length;
  expect(opened).toBeGreaterThanOrEqual(5); expect(opened).toBeLessThanOrEqual(12);
  expect(Math.max(...m)).toBeGreaterThan(1.6);
  expect(m.slice(-60).every((v) => v === 1)).toBe(true);
});

for (const hz of [30, 60]) test(`a Walker draws back one shoulder and the blow lands when it always did, at ${hz} pictures a second`, async ({ page }) => {
  const errors = await boot(page, true);
  const r = await page.evaluate((hz) => {
    const g = window.__game; g.teleportPlayer(8, 0, 20); g.lookAt(12, 20); const id = g.spawnZombie('walker', 10.4, 20), z = () => g.getState().zombies.find((k: any) => k.id === id);
    for (let i = 0; i < 300 && z().state !== 'attack'; i++) g.advance(1 / hz);
    const hp = g.getState().player.health, out: any[] = []; let hit = -1;
    for (let i = 0; i < hz * 0.8 && hit < 0; i++) { g.advance(1 / hz); out.push(g.acting(id)); if (g.getState().player.health < hp) hit = (i + 1) / hz; }
    return { hit, out, state: z().state };
  }, hz);
  expect(Math.abs(r.hit - 0.4)).toBeLessThanOrEqual(1.5 / hz);
  const left = r.out.map((k) => k.left), top = left.indexOf(Math.min(...left)) / hz;
  expect(Math.min(...left)).toBeLessThan(-2.4);            // over the head
  expect(Math.max(...r.out.map((k) => Math.abs(k.right)))).toBeLessThan(1.4);   // the other one stays low
  expect(top).toBeGreaterThan(0.2); expect(top).toBeLessThan(r.hit - 0.05);
  expect(r.out.some((k) => k.twist < -0.1)).toBe(true); expect(r.out.at(-1).twist).toBeGreaterThan(0.1);
  expect(errors).toEqual([]);
});

test('a blow that misses folds away, and a kick breaks it off', async ({ page }) => {
  await boot(page, true);
  const r = await page.evaluate(() => {
    const g = window.__game, go = () => { g.killAllZombies(); g.teleportPlayer(8, 0, 20); g.lookAt(12, 20); g.advance(0.3); const id = g.spawnZombie('walker', 10.4, 20); for (let i = 0; i < 400 && g.getState().zombies.find((k: any) => k.id === id).state !== 'attack'; i++) g.advance(1 / 60); return id; };
    const of = (id: number) => g.getState().zombies.find((k: any) => k.id === id);
    let id = go(); g.advance(0.3); const hp = g.getState().player.health, was = g.acting(id); g.teleportPlayer(5.4, 0, 20);
    const miss: any[] = [was]; for (let i = 0; i < 24; i++) { g.advance(1 / 60); miss.push(g.acting(id)); }
    const missed = { miss, state: of(id).state, lost: hp - g.getState().player.health };
    id = go(); const full = g.getState().player.health; g.kick(); let broke = ''; for (let i = 0; i < 24 && broke !== 'stagger'; i++) { g.advance(1 / 60); broke = of(id).state; }
    return { missed, broke, lost: full - g.getState().player.health };
  });
  expect(r.missed.lost).toBeLessThanOrEqual(0);
  const p = r.missed.miss.map((k) => k.left), jump = Math.max(...p.slice(1).map((v, i) => Math.abs(v - p[i])));
  expect(jump).toBeLessThan(0.45);
  expect(Math.abs(r.missed.miss.at(-1).pitch)).toBeLessThan(0.05); expect(Math.abs(r.missed.miss.at(-1).twist)).toBeLessThan(0.12);
  expect(r.broke).toBe('stagger'); expect(r.lost).toBeLessThanOrEqual(0);
});
