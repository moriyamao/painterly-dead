import { test, expect, type Page } from '@playwright/test';

/** The four who went in the night before: what is left of them, what is settled with Dizon and with Base, and what comes of it. */
const CITY = 290, DEPOT = 150, HARBOUR = 200;
async function boot(page: Page) {
  const errors: string[] = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('/?test=1&preset=low'); await page.waitForFunction(() => !!window.__game && !!window.__perf);
  await page.evaluate(() => { const g = window.__game; g.start(); g.city(); g.setGodMode(true); g.killAllZombies(); g.advance(0.5); });
  return errors;
}
const state = (page: Page) => page.evaluate(() => window.__game.getState());
/** On to a step, with nobody about. Bautista is left alone. */
const to = (page: Page, step: string) => page.evaluate((step) => {
  const g = window.__game; for (let i = 0; i < 99 && g.getState().objective.step !== step; i++) { g.completeObjectiveStep(); g.skipScene(); g.advance(0.1); }
  if (step !== 'bautista' && step !== 'hulk') g.killAllZombies(); g.advance(0.3); return g.getState().objective.step;
}, step);
/** Stand at (x, z), look at (tx, tz), and read the prompt. */
const stand = (page: Page, x: number, z: number, tx: number, tz: number) => page.evaluate(([x, z, tx, tz]) => {
  const g = window.__game; g.teleportPlayer(x, 0, z); g.lookAt(tx, tz, 1); g.advance(0.1); window.__perf.draw(); return document.getElementById('prompt')!.textContent!;
}, [x, z, tx, tz]);
/** Press, and hear everything that is said in the seconds after. */
const press = (page: Page, secs = 0) => page.evaluate((secs) => { const g = window.__game, heard = new Set<string>(); g.interact(); for (let t = 0; t < secs; t += 0.25) { g.advance(0.25); window.__perf.draw(); const m = document.getElementById('msg')!.textContent; if (m) heard.add(m); } return [...heard].join('\n'); }, secs);
/** Hear them out, and give the reply with these words in it. What was on offer comes back. */
const say = (page: Page, words: string, after = 0) => page.evaluate(([words, after]) => {
  const g = window.__game; g.choose(-1); const offered = g.getState().talk?.replies ?? []; const i = offered.findIndex((r: string) => r.includes(words as string)); if (i >= 0) g.choose(i); g.advance(after as number); return offered as string[];
}, [words, after] as const);
/** Out of the talk, by the last answer each time. */
const done = (page: Page) => page.evaluate(() => { const g = window.__game; for (let i = 0; i < 12 && g.getState().talk; i++) { g.choose(-1); const n = g.getState().talk?.replies.length; if (n) g.choose(n - 1); else for (const type of ['keydown', 'keyup']) window.dispatchEvent(new KeyboardEvent(type, { code: 'KeyE' })); } g.advance(0.3); return g.getState().talk; });
const resume = async (page: Page) => {
  await page.reload(); await page.waitForFunction(() => !!window.__game && !!window.__perf); await page.click('#continueBtn');
  await page.evaluate(() => { const g = window.__game; g.setGodMode(true); g.advance(0.2); });
};
const flags = async (page: Page) => ((await state(page)).said as string[]).filter((f) => /^(corporal|base):/.test(f) && !/:(met|saved)$/.test(f)).sort();

test('the dog tags and the recordings are each found once, and are remembered', async ({ page }) => {
  const errors = await boot(page); await to(page, 'card');
  expect(await stand(page, CITY + 132.9, 27, CITY + 132.9, 28.3)).toContain('Take the dog tags');
  const told = await press(page, 13); expect(told).toContain('That\'s Cruz'); expect(told).toContain('Bautista was with them');
  expect((await state(page)).squad.carried).toEqual(['Cruz']);
  // The recorder lies beside him. It hisses, he speaks, and then it is only a dead recorder.
  expect(await stand(page, CITY + 133.5, 26.9, CITY + 133.42, 27.75)).toContain('Play the recording');
  const cruz = await press(page, 16); expect(cruz).toContain('This is Cruz'); expect(cruz).toContain('I think he\'s breathing');
  expect(await stand(page, CITY + 133.5, 26.9, CITY + 133.42, 27.75)).not.toContain('recording');
  // The other three, wherever they lie, can be reached and played too.
  for (const [x, z, tx, tz, who] of [[171.8, 62.6, 172.9, 63.6, 'Manalo'], [109.5, -13.5, 109.5, -12.35, 'Dizon'], [102, 38.6, 100.72, 38.15, 'Bautista']] as const) {
    expect(await stand(page, CITY + x, z, CITY + tx, tz), who).toContain('Play the recording'); expect(await press(page, 3), who).toContain(who);
  }
  await to(page, 'breaker'); const kept = await flags(page); expect(kept).toEqual(['corporal:cruz', 'corporal:heard1', 'corporal:heard2', 'corporal:heard3', 'corporal:heard4']);
  await resume(page); expect(await flags(page)).toEqual(kept); expect((await state(page)).squad.carried).toEqual(['Cruz']); expect(errors).toEqual([]);
});

for (const [what, words] of [['medkit', 'Take my medical kit'], ['ammo', 'give me the bullets'], ['stay', 'stay with you']] as const) test(`Dizon: ${what}, once and for good`, async ({ page }) => {
  const errors = await boot(page); expect(await to(page, 'ward')).toBe('ward');
  expect(await stand(page, CITY + 114.5, 41.2, CITY + 113, 40.5)).toContain('Talk'); const before = (await state(page)).player;
  await press(page); expect((await state(page)).talk).toMatchObject({ who: 'corporal', node: 'meet' });
  await say(page, 'Where\'s Bautista'); await say(page, 'What do you need');
  // Somebody who has to think about it can ask again, for as long as nothing has been settled.
  if (what === 'medkit') { await say(page, 'Let me think'); expect((await state(page)).talk).toBeNull(); await press(page); await say(page, 'What do you need'); }
  const offered = await say(page, words, 3.6); expect(offered).toHaveLength(4);
  if (what !== 'stay') { await page.evaluate(() => window.__game.choose(-1)); expect((await state(page)).talk.replies.join()).not.toContain('What do you need'); }
  await done(page); const now = await state(page);
  expect(await flags(page)).toEqual(what === 'stay' ? ['corporal:bautista', 'corporal:need', 'corporal:stay', 'corporal:tags'] : [`corporal:bautista`, `corporal:${what}`, 'corporal:need'].sort());
  expect(now.squad.dizon).toBe(what !== 'stay'); expect(now.squad.carried).toEqual(what === 'stay' ? ['Dizon'] : []);
  const p = now.player; if (what === 'medkit') expect((before.bandages ?? 0) - (p.bandages ?? 0) + 2 * ((before.medkits ?? 0) - (p.medkits ?? 0))).toBe(2);
  if (what === 'ammo') { expect(p.rifle?.reserve ?? p.rifleReserve).toBe((before.rifle?.reserve ?? before.rifleReserve) + 45); expect(p.grenades).toBe(before.grenades + 1); }
  // Later on Dizon is not carried about with the others.
  await to(page, 'fuel'); expect((await state(page)).people.map((k: any) => k.id)).not.toContain('corporal'); expect(errors).toEqual([]);
});

test('the clinic gate sticks until Bautista is down, also after a reload, and then goes on by itself', async ({ page }) => {
  const errors = await boot(page); await to(page, 'ward');
  const gate = () => page.evaluate(() => window.__game.getState().squad.gate as number);
  expect(await stand(page, CITY + 102.4, 42.6, CITY + 101.2, 42.6)).toContain('Use the card'); await press(page);
  const t = await page.evaluate(() => { const g = window.__game; let t = 0; for (; t < 40 && g.getState().objective.step === 'ward'; t += 0.1) { g.advance(0.1); g.teleportPlayer(290 + 104, 0, 47); } return t; });
  expect(t).toBeGreaterThan(14); expect(t).toBeLessThan(17); let s = await state(page); expect(s.objective.step).toBe('bautista'); expect(s.squad.down).toBe(false);
  // Nobody has told Reyes who it is.
  const says = () => page.evaluate(() => window.__game.objectiveText() as string); expect(await says()).toContain('Somebody huge'); expect(await says()).not.toContain('Bautista');
  await page.evaluate(() => window.__game.advance(6)); const stuck = await gate(); expect(stuck).toBeGreaterThan(0.5); expect(stuck).toBeLessThan(0.8); expect((await state(page)).objective.step).toBe('bautista');
  // Somebody who got here with nothing left can still win it the next time.
  await page.evaluate(() => { const k = Object.keys(localStorage).find((k) => localStorage.getItem(k)!.includes('"step":"bautista"'))!, v = JSON.parse(localStorage.getItem(k)!); v.player.soldier.mag = v.player.soldier.reserve = 0; delete v.player.bandages; localStorage.setItem(k, JSON.stringify(v)); });
  await resume(page); s = await state(page); expect(s.objective.step).toBe('bautista'); expect(s.player.rifle.mag + s.player.rifle.reserve).toBe(45); expect(s.player.bandages).toBe(1); expect(await gate()).toBeCloseTo(stuck, 5); expect(s.zombies.filter((z: any) => z.boss || z.type === 'armor' || z.type === 'brute').length).toBeGreaterThan(0);
  await page.evaluate(() => { window.__game.recall('corporal:heard4'); window.__game.advance(0.1); }); expect(await says()).toContain('Bautista');
  // He comes for them wherever they go in there, and not for the place where they were.
  const near = await page.evaluate(() => { const g = window.__game, out: number[] = []; for (const [x, z] of [[104, 47], [128, 47]]) { let least = 99; for (let t = 0; t < 26; t += 0.25) { g.teleportPlayer(290 + x, 0, z); g.advance(0.25); const k = g.getState().zombies.find((k: any) => k.type === 'armor'); least = Math.min(least, Math.hypot(k.x - 290 - x, k.z - z)); } out.push(least); } return out; });
  for (const d of near) expect(d).toBeLessThan(3.2);
  await page.evaluate(() => { const g = window.__game; g.killAllZombies(); g.advance(1); }); expect((await state(page)).squad.down).toBe(true);
  const on = await page.evaluate(() => { const g = window.__game; let t = 0; for (; t < 12 && g.getState().objective.step === 'bautista'; t += 0.1) g.advance(0.1); return t; }); expect(on).toBeGreaterThan(4); expect(on).toBeLessThan(9);
  expect((await state(page)).objective.step).toBe('valve');
  // What he carried can still be picked up by somebody who comes back to it later.
  await resume(page); expect(await stand(page, CITY + 104.5, 45.8, CITY + 104.5, 47)).toContain('Take his dog tags and the lighter'); await press(page, 0.5); expect((await state(page)).squad.carried).toEqual(['Bautista']);
  expect(await stand(page, CITY + 104.5, 45.8, CITY + 104.5, 47)).not.toContain('dog tags'); expect(errors).toEqual([]);
});

test('Base wants an answer, and hanging up is not one', async ({ page }) => {
  const errors = await boot(page); expect(await to(page, 'orders')).toBe('orders');
  expect(await stand(page, DEPOT + 31.75, 31.6, DEPOT + 31.75, 33.4)).toContain('Answer the radio'); await press(page);
  expect((await state(page)).talk).toMatchObject({ who: 'base', node: 'meet' }); await say(page, 'never told me'); await done(page);
  expect((await state(page)).objective.step).toBe('orders');
  await stand(page, DEPOT + 31.75, 31.6, DEPOT + 31.75, 33.4); await press(page); const offered = await say(page, 'coming with me'); expect(offered.join()).not.toContain('never told me'); await done(page);
  expect((await state(page)).objective.step).toBe('lock'); expect(await flags(page)).toEqual(['base:no', 'base:team']);
  // Nothing comes for somebody who said no.
  await to(page, 'ferry'); await page.evaluate(() => window.__game.advance(12)); expect((await state(page)).squad.waiting).toBe(false); expect(errors).toEqual([]);
});

test('the helicopter waits for less than a minute, and whoever gets in is alone', async ({ page }) => {
  test.setTimeout(180_000); const errors = await boot(page); await to(page, 'orders'); await page.evaluate(() => window.__game.recall('base:yes', 'corporal:cruz', 'corporal:own')); await to(page, 'ferry');
  const wait = await page.evaluate(() => { const g = window.__game; let from = -1, until = -1; for (let t = 0; t < 70 && until < 0; t += 0.25) { g.advance(0.25); g.killAllZombies(); const w = g.getState().squad.waiting; if (w && from < 0) from = t; if (!w && from >= 0) until = t; } return [from, until]; });
  expect(wait[0]).toBeGreaterThan(3); expect(wait[0]).toBeLessThan(8); expect(wait[1] - wait[0]).toBeGreaterThan(40); expect(wait[1] - wait[0]).toBeLessThan(60);
  // It has gone. The ferry is still there for everybody.
  expect((await state(page)).objective.step).toBe('ferry'); expect(await stand(page, HARBOUR + 23.8, -2.8, HARBOUR + 25.5, -0.5)).not.toContain('helicopter');
  await resume(page); await page.evaluate(() => { const g = window.__game; g.advance(8); g.killAllZombies(); });
  expect(await stand(page, HARBOUR + 23.8, -2.8, HARBOUR + 25.5, -0.5)).toContain('Get in the helicopter, alone'); await press(page);
  await page.evaluate(() => { const g = window.__game; for (let i = 0; i < 40 && g.getState().phase === 'playing'; i++) g.advance(0.25); });
  const s = await state(page); expect(s.phase).toBe('won'); expect(s.squad.flown).toBe(true); const text = await page.locator('#winText').textContent();
  expect(text).toContain('into the helicopter'); expect(text).toContain('Cruz and Bautista'); expect(errors).toEqual([]);
});

for (const [saved, had] of [['corporal:medkit', true], ['corporal:ammo', false]] as const) test(`at the Undertow ${had ? 'Dizon sends help, once' : 'nobody comes if Dizon got nothing'}`, async ({ page }) => {
  test.setTimeout(180_000); const errors = await boot(page); await page.evaluate((f) => window.__game.recall(f), saved); await to(page, 'hulk');
  const r = await page.evaluate(() => {
    const g = window.__game, big = () => g.getState().zombies.find((z: any) => z.type === 'hulk'), out: number[] = []; const most = big().maxHp ?? big().hp;
    g.teleportPlayer(200 + 23, 0, -30); let passed = false; for (let t = 0; t < 45; t += 0.1) { const z = big(); if (!z) break; if (t < 0.15) g.weaken(0.4); g.advance(0.1); g.teleportPlayer(200 + 23, 0, -30); out.push(big()?.hp ?? 0); passed ||= g.getState().squad.passed; }
    return { most, first: out[1], last: out.at(-1)!, passed };
  });
  if (had) { // Dying there does not use the favour up.
    await resume(page); expect((await state(page)).squad.passed).toBe(false);
    // And when the thing dies while it is overhead, it flies on and does not stay hanging there.
    const sky = await page.evaluate(() => { const g = window.__game, up = () => g.getState().squad.overhead; g.teleportPlayer(200 + 23, 0, -30); for (let t = 0; t < 45 && !up(); t += 0.1) { if (t < 0.15) g.weaken(0.4); g.advance(0.1); g.teleportPlayer(200 + 23, 0, -30); } const came = up(); g.killAllZombies(); g.advance(1); const still = up(); g.advance(14); return { came, still, left: up() }; });
    expect(sky).toEqual({ came: true, still: true, left: false });
  }
  expect(r.passed).toBe(had); if (had) { expect(r.first - r.last).toBeGreaterThan(r.most * 0.02); expect(r.first - r.last).toBeLessThan(r.most * 0.3); }
  expect(errors).toEqual([]);
});

test('what Ines overheard, and the last page of every way it can end', async ({ page }) => {
  const errors = await boot(page);
  const texts = await page.evaluate(async () => {
    const { ending } = await import('/src/fates.ts' as string), { LATER } = await import('/src/talk-later.ts' as string), { STEPS } = await import('/src/story.ts' as string);
    const g = (flown: boolean, carried: string[], ...said: string[]) => ({ said: new Set(said), squad: { flown, carried }, items: new Set(), step: STEPS.findIndex((k: any) => k.id === 'hold') });
    const heard = (answer: string) => LATER.nurse.remarks.find((r: any) => r.when(g(false, [], answer)))?.id;
    return { yes: heard('base:yes'), no: heard('base:no'), pages: [
      ending(g(false, [], 'base:no')), ending(g(false, ['Cruz'], 'base:yes', 'corporal:medkit')), ending(g(true, ['Cruz', 'Manalo', 'Bautista', 'Dizon'], 'base:yes', 'corporal:stay')), ending(g(false, ['Manalo', 'Bautista'], 'base:no', 'corporal:ammo')), ending(g(false, ['Cruz'], 'base:no', 'corporal:met')),
    ].map((p: string[]) => p.join('\n')) };
  });
  expect([texts.yes, texts.no]).toEqual(['order', 'refused']);
  const [nothing, helped, alone, took, forgot] = texts.pages;
  expect(nothing).toContain('Nobody found out'); expect(nothing).toContain('disobeyed'); expect(helped).toContain('Cruz\'s dog tags'); expect(helped).toContain('hospital bed'); expect(helped).toContain('seat in the helicopter was empty');
  expect(alone).toContain('Cruz, Manalo, Bautista and Dizon'); expect(alone).toContain('wasn\'t alone'); expect(alone).not.toContain('onto the ferry. '); expect(took).toContain('Nobody went back'); expect(forgot).toContain('waited in the clinic'); expect(errors).toEqual([]);
});
