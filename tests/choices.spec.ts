import { test, expect, type Page } from '@playwright/test';

async function boot(page: Page, scenes = false) {
  const errors: string[] = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(`/?test=1&preset=low${scenes ? '&scenes=1' : ''}`);
  await page.waitForFunction(() => !!window.__game);
  await page.evaluate(() => { const g = window.__game; g.start(); g.skipScene(); g.setGodMode(true); });
  return errors;
}
const to = (page: Page, step: string) => page.evaluate((step) => {
  const g = window.__game;
  for (let i = 0; i < 90 && g.getState().objective.step !== step; i++) { g.completeObjectiveStep(); g.skipScene(); g.advance(0.1); }
  g.killAllZombies(); g.advance(3.5);
}, step);
const state = (page: Page) => page.evaluate(() => window.__game.getState());
const run = (page: Page, secs: number) => page.evaluate((secs) => { for (let t = 0; t < secs; t += 0.1) window.__game.advance(0.1); }, secs);
const ids = async (page: Page) => (await state(page)).people.map((p: any) => p.id).sort();
/** Talk to somebody and give these answers, by a few of their words. Returns what they were not offered. */
const ask = (page: Page, who: string, ...answers: string[]) => page.evaluate(([who, answers]) => {
  const g = window.__game, k = g.getState().people.find((p: any) => p.id === who), missing: string[] = [];
  for (let i = 0; i < 24 && g.getState().talk?.who !== who; i++) {
    const a = i * Math.PI / 6, d = i < 12 ? 1.5 : 1.2; g.teleportPlayer(k.x + Math.sin(a) * d, 0, k.z + Math.cos(a) * d); g.lookAt(k.x, k.z, 1.4); g.advance(0.1); g.interact();
  }
  if (g.getState().talk?.who !== who) return ['nobody'];
  for (const w of answers) { g.choose(-1); const i = g.getState().talk?.replies.findIndex((r: string) => r.includes(w)) ?? -1; if (i < 0) missing.push(w); else g.choose(i); }
  for (let i = 0; i < 9 && g.getState().talk; i++) { g.choose(-1); const n = g.getState().talk?.replies.length; if (n) g.choose(n - 1); }
  g.advance(0.2); return missing;
}, [who, answers] as const);
/** Go on from the save, with these flags in it. */
const resume = async (page: Page, flags: string[], change: Record<string, unknown> = {}) => {
  await page.evaluate(([flags, change]) => { const s = JSON.parse(localStorage.getItem('pd.save')!); s.said = [...new Set([...s.said, ...flags as string[]])]; localStorage.setItem('pd.save', JSON.stringify({ ...s, ...change as object })); }, [flags, change] as const);
  await page.reload(); await page.waitForFunction(() => !!window.__game);
  await page.click('#continueBtn');
  await page.evaluate(() => { const g = window.__game; g.setGodMode(true); g.advance(0.3); });
};

test('Ben can be talked into telling the others, and then Carlo lives to the end', async ({ page }) => {
  test.setTimeout(120_000);
  const errors = await boot(page);
  await to(page, 'depot');
  // His own story is not enough: somebody else has to be worried too.
  expect(await ask(page, 'mechanic', 'happened to your arm', 'Show me your arm')).toEqual(['Show me your arm']);
  expect(await ask(page, 'conductor', 'Is Ben okay')).toEqual([]);
  expect(await ask(page, 'mechanic', 'Show me your arm', 'tell the others')).toEqual([]);
  expect((await state(page)).said).toEqual(expect.arrayContaining(['mechanic:show', 'mechanic:tell']));
  await to(page, 'turned');
  const r = await page.evaluate(() => {
    const g = window.__game, b = g.getState().people.find((p: any) => p.id === 'mechanic'), c = g.getState().people.find((p: any) => p.id === 'conductor'), risen = new Set<string>(); let t = 0;
    g.teleportPlayer(b.x + 1, 0, b.z + 3);
    for (; t < 30 && g.getState().objective.step === 'turned'; t += 0.1) { g.advance(0.1); for (const z of g.getState().zombies) if (z.was) { risen.add(z.was); if (t > 9) g.killAllZombies(); } }
    return { apart: Math.hypot(b.x - c.x, b.z - c.z), risen: [...risen], step: g.getState().objective.step };
  });
  expect(r.apart).toBeGreaterThan(5); expect(r).toMatchObject({ risen: ['mechanic'], step: 'gate' });
  expect(await ids(page)).toContain('conductor');
  // Ben left something, and it is handed over once.
  const had = (await state(page)).player;
  expect(await ask(page, 'conductor', 'anything I can use')).toEqual([]);
  expect((await state(page)).player.reserve).toBeGreaterThan(had.reserve);
  expect(await ask(page, 'conductor', 'anything I can use')).toEqual(['anything I can use']);
  for (const step of ['hold', 'leave', 'harbour', 'beacon', 'hulk', 'ferry']) {
    await to(page, step); expect(await ids(page), step).toContain('conductor');
    if (step === 'hold' || step === 'hulk') continue;        // two of them move about then
    const spots = await page.evaluate(() => window.__game.getState().people.map((p: any) => [p.x, p.z]));
    for (let i = 0; i < spots.length; i++) for (let j = 0; j < i; j++) expect(Math.hypot(spots[i][0] - spots[j][0], spots[i][1] - spots[j][1]), step).toBeGreaterThan(0.5);
  }
  await page.evaluate(() => { const g = window.__game; g.completeObjectiveStep(); for (let i = 0; i < 90; i++) g.advance(0.1); });
  await expect(page.locator('#winText')).toContainText('Six of you'); await expect(page.locator('#winText')).toContainText('You left Ben and Mr. Okafor behind');
  expect(errors).toEqual([]);
});

test('keeping his secret changes nothing for Carlo, and Ines knows', async ({ page }) => {
  await boot(page);
  await to(page, 'fuse'); await ask(page, 'conductor', 'Is Ben okay'); await ask(page, 'mechanic', 'happened to your arm', 'Show me your arm', 'tell anybody');
  expect((await state(page)).said).toContain('mechanic:quiet');
  await to(page, 'gate');
  expect(await ids(page)).toEqual(['cleaner', 'driver', 'groundskeeper', 'nurse', 'student']);
  await page.evaluate(() => { const g = window.__game, k = g.getState().people.find((p: any) => p.id === 'nurse'); for (let i = 0; i < 12 && !g.getState().talk; i++) { const a = i * Math.PI / 6; g.teleportPlayer(k.x + Math.sin(a) * 1.5, 0, k.z + Math.cos(a) * 1.5); g.lookAt(k.x, k.z, 1.4); g.advance(0.1); g.interact(); } });
  const lines: string[] = []; for (let i = 0; i < 4; i++) { const t = (await state(page)).talk; if (!t) break; lines.push(t.line); if (t.replies.length) break; await page.keyboard.press('KeyE'); }
  expect(lines.join(' ')).toContain('Ben showed you that bite');
});

test('something gets hold of Joy: the player can save her, and if nobody does she stays behind', async ({ page }) => {
  test.setTimeout(120_000);
  const errors = await boot(page);
  await to(page, 'signal');
  // `to` has already let three and a half seconds go by.
  const grabbed = () => page.evaluate(() => {
    const g = window.__game; let t = 0; g.teleportPlayer(223, 0, -22);
    for (; t < 60; t += 0.1) { g.advance(0.1); if (t < 36 && t % 2 < 0.1) g.killAllZombies(); if (g.getState().objective.held === 'cleaner') break; }
    const s = g.getState(), j = s.people.find((p: any) => p.id === 'cleaner'), z = s.zombies.filter((q: any) => q.type === 'drowned' && q.state !== 'dead').sort((a: any, b: any) => Math.hypot(a.x - j.x, a.z - j.z) - Math.hypot(b.x - j.x, b.z - j.z))[0];
    return { t, near: Math.hypot(z.x - j.x, z.z - j.z), hp: z.hp };
  });
  const first = await grabbed();
  expect(first.t).toBeGreaterThan(38); expect(first.t).toBeLessThan(44); expect(first.near).toBeLessThan(0.8);
  // The others leave it alone, however long they watch.
  await run(page, 6);
  expect((await state(page)).said).not.toContain('cleaner:bitten'); expect((await state(page)).objective.held).toBe('cleaner');
  await page.evaluate(() => { window.__game.killAllZombies(); window.__game.advance(0.2); });
  expect((await state(page)).people.find((p: any) => p.id === 'cleaner').bitten).toBe(false);
  await run(page, 16);
  expect((await state(page)).said).not.toContain('cleaner:bitten');   // once is enough
  // Again from the checkpoint, and this time nobody comes.
  await resume(page, []);
  await grabbed(); await run(page, 14.5);
  let s = await state(page);
  expect(s.said).toContain('cleaner:bitten'); expect(s.people.find((p: any) => p.id === 'cleaner').bitten).toBe(true);
  await to(page, 'ferry'); await resume(page, []);
  s = await state(page); expect(s.people.find((p: any) => p.id === 'cleaner').bitten).toBe(true);
  await run(page, 12);
  expect(await ids(page)).toEqual(['cleaner']);              // the rest are on board
  await page.evaluate(() => { const g = window.__game; g.completeObjectiveStep(); for (let i = 0; i < 90; i++) g.advance(0.1); });
  await expect(page.locator('#winText')).toContainText('Four of you'); await expect(page.locator('#winText')).toContainText('Joy\'s two boys');
  expect(errors).toEqual([]);
});

test('the last scene knows what Mr. Okafor was told and who is there', async ({ page }) => {
  test.setTimeout(120_000);
  const errors = await boot(page, true);
  await to(page, 'ferry');
  const base = await page.evaluate(() => localStorage.getItem('pd.save')!);
  for (const [flags, who, words] of [
    [[], ['nurse', 'student', 'driver', 'cleaner'], ['Is that everybody', 'That\'s everybody']],
    [['groundskeeper:promise', 'mechanic:tell'], ['nurse', 'student', 'driver', 'cleaner', 'conductor'], ['For Grace. He was thinking of you.', 'Is that everybody', 'That\'s everybody']],
    [['groundskeeper:sorry', 'cleaner:bitten'], ['nurse', 'student', 'driver'], ['asked you to go on', 'Is that everybody', 'Everybody who could come', 'your boys, Joy']],
  ] as [string[], string[], string[]][]) {
    await page.evaluate((s) => localStorage.setItem('pd.save', s), base); await resume(page, flags);
    const r = await page.evaluate(() => {
      const g = window.__game, said: string[] = []; g.scene('done'); g.advance(1 / 60); const on = g.cast().map((a: any) => a.id).filter(Boolean);
      for (let i = 0; i < 60 * 14; i++) { g.advance(1 / 60); if (i % 20) continue; (window as any).__perf.draw(); const m = document.getElementById('msg')!.textContent!; if (said.at(-1) !== m) said.push(m); }
      return { on, said };
    });
    expect(r.on).toEqual(who);
    let at = -1; for (const w of words) { const i = r.said.findIndex((m, k) => k > at && m.includes(w)); expect(i, w).toBeGreaterThan(at); at = i; }
  }
  expect(errors).toEqual([]);
});

test('a nightmare gives half the rounds and keeps your place only now and then, and older saves still load', async ({ page }) => {
  const errors = await boot(page);
  const r = await page.evaluate(async () => {
    const [{ Game }, { STEPS, loadSave, storeSave }, { RARE }] = await Promise.all([import('/src/game.ts' as string), import('/src/story.ts' as string), import('/src/progression.ts' as string)]);
    const play = (mode: string) => {
      const g: any = new Game(false, mode), kept: string[] = []; g.cinema.enabled = false; g.campaign = true; g.start(); g.setGodMode(true); g.onCheckpoint = (s: any) => kept.push(s.step);
      const had = g.player.reserve; g.giveRounds(12); const rounds = g.player.reserve - had;
      for (let i = 0; i < 90 && STEPS[g.step].id !== 'ferry'; i++) { g.completeObjectiveStep(); g.advance(0.1); }
      return { rounds, kept: [...new Set(kept)], save: g.checkpoint };
    };
    const normal = play('normal'), dark = play('nightmare'); storeSave(dark.save); const loads = !!loadSave();
    return { normal, dark, loads, known: [...RARE].filter((id) => !STEPS.some((k: any) => k.id === id)) };
  });
  expect(r.known).toEqual([]); expect(r.loads).toBe(true);
  expect(r.normal.rounds).toBe(12); expect(r.dark.rounds).toBe(6);
  expect(r.dark.kept.length).toBeGreaterThan(8); expect(r.dark.kept.length).toBeLessThan(r.normal.kept.length * 0.6);
  expect(r.dark.save.step).toBe('hulk');
  expect(errors).toEqual([]);
});

test('every movement belongs to a line somebody says, and hands come down again', async ({ page }) => {
  await boot(page);
  const r = await page.evaluate(async () => {
    const [{ TALKS, LATER, OPENINGS }, { Person }, { Game }] = await Promise.all([import('/src/talk.ts' as string).then(async (t) => ({ ...t, ...(await import('/src/talk-later.ts' as string)) })), import('/src/people.ts' as string), import('/src/game.ts' as string)]);
    const lost: string[] = [], src = (await Promise.all(['/src/talk.ts', '/src/talk-later.ts'].map((f) => fetch(f + '?raw').then((q) => q.text())))).join('\n').replace(/const OPENINGS[\s\S]*?\n\};/, '');
    for (const [who, list] of Object.entries<any>(OPENINGS)) for (const [a] of list) { if (!TALKS[who] && !LATER[who]) lost.push(who); if (!src.replaceAll('\\', '').split(a).slice(1).length) lost.push(`${who}: ${a}`); }
    const g: any = new Game(false, 'normal'), out: any[] = []; g.start(); g.zombies.length = 0; g.setGodMode(true);
    for (const [who, list] of Object.entries<any>(OPENINGS)) for (const [line, cue] of list) {
      const p = new Person(who, -10, 20, 0); g.people = [p]; g.teleportPlayer(-10, 0, 22); for (let i = 0; i < 90; i++) p.talking(1 / 60, g);
      const rest = p.acting; p.speak(line, cue); let far = 0, jump = 0, was = rest;
      for (let i = 0; i < 60 * 5.5; i++) { p.talking(1 / 60, g); const a = p.acting; far = Math.max(far, Math.abs(a.hand - rest.hand), Math.abs(a.left - rest.left), Math.abs(a.lean - rest.lean)); jump = Math.max(jump, Math.abs(a.hand - was.hand), Math.abs(a.left - was.left)); was = a; }
      out.push({ who, cue, far, jump, back: Math.max(Math.abs(was.hand - rest.hand), Math.abs(was.left - rest.left)) });
    }
    return { lost, out };
  });
  expect(r.lost).toEqual([]);
  for (const k of r.out) { expect(k.far, `${k.who} ${k.cue}`).toBeGreaterThan(0.08); expect(k.jump, `${k.who} ${k.cue}`).toBeLessThan(0.12); expect(k.back, `${k.who} ${k.cue}`).toBeLessThan(0.08); }
});

test('whoever calls out is the one whose mouth moves', async ({ page }) => {
  await boot(page);
  const r = await page.evaluate(async () => {
    const { Game } = await import('/src/game.ts' as string), g: any = new Game(false, 'normal'); g.start(); g.zombies.length = 0; g.setGodMode(true);
    const spots: Record<string, number> = {}; for (const k of g.people) { k.put(-10 + (spots[k.id] = Object.keys(spots).length * 1.5), 20); k.stay(); } g.teleportPlayer(-9, 0, 15);
    g.say('Mr. Okafor: "Ah!" Ines: "Show me. Show me your arm. Now."', 5);
    const open: Record<string, [number, number]> = {};
    for (let i = 0; i < 60 * 5; i++) { g.zombies.length = 0; g.advance(1 / 60); for (const k of g.people) if (k.acting.mouth > 1.2) (open[k.id] ??= [i / 60, 0])[1] = i / 60; }
    return open;
  });
  expect(Object.keys(r).sort()).toEqual(['groundskeeper', 'nurse']);
  expect(r.nurse[0]).toBeGreaterThan(r.groundskeeper[1] - 0.2);
});
