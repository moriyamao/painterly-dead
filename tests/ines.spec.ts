import { test, expect, type Page } from '@playwright/test';
import { STEPS, again, listen, open, playTo, ready, title } from './ines-help';

const kept = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('pd.ines') ?? 'null'));
const mark = (page: Page) => page.evaluate(async () => (await import('/src/materials.ts' as string)).enemyMark.value);

// ==== the title ==========================================================================
test('title: Ines is offered beside the main game, and leaving her gives the main game back untouched', async ({ page }) => {
  const errors = await title(page), save = '{"mine":"as it was"}'; await page.evaluate((s) => localStorage.setItem('pd.save', s), save);
  await expect(page.locator('#startBtn')).toBeVisible(); await expect(page.locator('#inesBtn')).toBeVisible(); await expect(page.locator('#inesOn')).toBeHidden(); expect(await mark(page)).toBe(1);
  await page.click('#inesBtn'); await ready(page); await expect(page.locator('#title')).toBeHidden(); expect(await mark(page)).toBe(0);
  expect(await page.evaluate(() => { window.T.settle(); return window.__ines.story.at; })).toBe('tray');
  await page.keyboard.press('KeyP'); await page.click('#iMenu button:has-text("Leave")');
  await expect(page.locator('#title')).toBeVisible(); await expect(page.locator('#ines')).toHaveCount(0); await expect(page.locator('#inesOn')).toBeVisible();
  expect(await mark(page)).toBe(1); expect(await page.evaluate(() => localStorage.getItem('pd.save'))).toBe(save);
  await page.click('#startBtn'); expect(await page.evaluate(() => { window.__game.advance(1); return window.__game.getState().phase; })).toBe('playing'); await expect(page.locator('#title')).toBeHidden();
  await page.keyboard.press('KeyP'); await expect(page.locator('#ines')).toHaveCount(0); expect(errors).toEqual([]);
});
test('title: "Go on" is there with a save, and starting afresh forgets it', async ({ page }) => {
  const errors = await open(page, 'fuses'); expect((await kept(page)).at).toBe('fuses');
  await page.keyboard.press('Escape'); await page.click('#iMenu button:has-text("Leave")'); await expect(page.locator('#inesOn')).toBeVisible();
  await page.evaluate(() => { window.__ines = undefined; }); await page.click('#inesOn'); await ready(page); expect(await page.evaluate(() => window.__ines.story.at)).toBe('fuses');
  await page.evaluate(() => { window.T.settle(); window.T.tap('KeyP'); }); await page.click('#iMenu button:has-text("Leave")');
  await page.evaluate(() => { window.__ines = undefined; }); await page.click('#inesBtn'); await ready(page); expect(await page.evaluate(() => window.__ines.story.at)).toBe('tray'); expect(await kept(page)).toMatchObject({ at: 'tray', took: [], first: '' }); expect(errors).toEqual([]);
});

// ==== every part ==========================================================================
const NEXT: Record<string, string> = { bites: 'dose1', bites2: 'dose2give' };
for (const step of STEPS) test(`step ${step}: loads, its scene ends, and the lights stay as many as they were`, async ({ page }) => {
  let errors: string[] = [];
  for (const [who, read] of [['ruel,dely', false], ['cora,lito', true]] as const) {   // once hurried along, once listened to
    if (!read) errors = await open(page, `${step},${who}`, false); else await again(page, `${step},${who}`, false);
    const before = await page.evaluate(() => window.T.lights()); let end = -1; for (let i = 0; i < 8 && end < 0; i++) end = await page.evaluate((read) => window.T.settle({ read }, 1200), read);
    expect(end, 'the scene ends').toBeGreaterThan(-1);
    const s = await page.evaluate(() => { const c = window.__ines, T = window.T; T.step(30); c.draw(0); return { at: c.story.at, act: !!c.act, frozen: c.frozen, dark: c.dark, free: c.story.at === 'laundry' || c.grid.open(c.me.x, c.me.z), lights: T.lights(), dead: c.me.dead, goal: T.text('iGoal'), first: c.first, second: c.second }; });
    expect(s).toMatchObject({ at: NEXT[step] ?? step, act: false, frozen: false, dark: 0, dead: false, free: true, lights: before }); expect(s.goal).not.toBe(''); expect(s.lights).toBeLessThanOrEqual(8);
    expect([s.first, s.second]).toEqual([STEPS.indexOf(step) > 2 ? who.split(',')[0] : '', STEPS.indexOf(step) > 10 ? who.split(',')[1] : '']);
  }
  expect(errors).toEqual([]);
});

// ==== doors ===============================================================================
test('doors: a locked one wants its key, and a bolted one opens from inside and then from both sides', async ({ page }) => {
  const errors = await open(page, 'night'); const r = await page.evaluate(() => {
    const T = window.T, c = window.__ines, out: any = {}; T.quiet(); T.clear();
    T.place(9, 2.2, 0); T.useAt('AN'); out.shut = { ...T.door('AN'), tip: T.text('iTip') }; c.must('greenkey'); T.useAt('AN'); T.step(60); out.key = { ...T.door('AN'), left: c.count('greenkey') };
    T.place(35.5, 11.2, Math.PI); T.useAt('QS'); T.step(1); out.outside = { ...T.door('QS'), tip: T.text('iTip') };
    T.place(35.5, 9.8, 0); T.useAt('QS'); T.step(60); out.inside = T.door('QS'); T.useAt('QS'); T.step(60); out.closed = T.door('QS'); T.place(35.5, 11.2, Math.PI); T.useAt('QS'); T.step(60); out.again = T.door('QS');
    // Every other bolt gives way from its own side only.
    out.bolts = ['CS', 'GS', 'HS', 'MS'].map((id) => { const d = c.hosp.door(id), x = d.x - 40, z = d.z + 46; T.place(x, z + 0.8, Math.PI); T.useAt(id); const no = T.door(id).lock; T.place(x, z - 0.8, 0); T.useAt(id); return [id, no, T.door(id).lock]; }); return out;
  });
  expect(r.shut).toMatchObject({ lock: 'key', open: false }); expect(r.shut.tip).toContain('green tag'); expect(r.key).toEqual({ lock: '', open: true, left: 0 });
  expect(r.outside).toMatchObject({ lock: 'bolt', open: false }); expect(r.outside.tip).toContain('bolted'); expect(r.inside).toEqual({ lock: '', open: true }); expect(r.closed).toEqual({ lock: '', open: false }); expect(r.again).toEqual({ lock: '', open: true });
  expect(r.bolts).toEqual(['CS', 'GS', 'HS', 'MS'].map((id) => [id, 'bolt', ''])); expect(errors).toEqual([]);
});
test('doors: the treatment room takes 356 and nothing else, and not before the night', async ({ page }) => {
  const errors = await open(page, 'dose1'); const at = () => page.evaluate(() => { window.T.quiet(); window.T.place(18.5, 25.7, 0); window.T.useAt('MN'); return window.__ines.hud.menu; });
  expect(await at()).toBe(''); await again(page, 'fuses'); expect(await at()).toBe('keys');
  for (const n of [1, 2, 3]) await page.click(`#iKeys button[data-n="${n}"]`); await expect(page.locator('#iCode')).toHaveText('___'); expect(await page.evaluate(() => window.T.door('MN'))).toEqual({ lock: 'code', open: false });
  await page.click('#iMenu button:has-text("Leave it")'); expect(await at()).toBe('keys');
  for (const n of '356') await page.keyboard.press(`Digit${n}`); await expect(page.locator('#iKeys')).toHaveCount(0); expect(await page.evaluate(() => { window.T.step(60); return window.T.door('MN'); })).toEqual({ lock: '', open: true }); expect(errors).toEqual([]);
});
test('doors: the ambulance bay is dead until both fuses are in', async ({ page }) => {
  const errors = await open(page, 'fuses'); const r = await page.evaluate(() => {
    const T = window.T, c = window.__ines, bay = () => { T.place(28, 25.6, 0); T.useAt('IN'); T.step(60); return T.door('IN'); }, box = () => { T.place(20.2, 34.2, Math.PI); return T.useAt('fuses'); }; T.quiet(); const out: any = { dead: bay() };
    c.must('fuse'); box(); out.one = [c.story.at, c.count('fuse')]; c.must('fuse'); out.used = box(); T.settle(); T.quiet(); out.two = [c.story.at, c.count('fuse')]; out.live = bay(); return out;
  });
  expect(r).toEqual({ dead: { lock: 'power', open: false }, one: ['fuses', 1], used: '', two: ['dose2', 0], live: { lock: '', open: true } }); expect(errors).toEqual([]);
});

// ==== pockets =============================================================================
test('pockets: six, eight with the cloth bag; what does not fit stays where it is, and a story thing always fits', async ({ page }) => {
  const errors = await open(page, 'fuses'); const r = await page.evaluate(() => {
    const T = window.T, c = window.__ines, out: any = {}; T.quiet(); T.clear(); c.slots = 6; c.flags.delete('bag');
    for (const id of ['gauze', 'spirit', 'bottle', 'bottle', 'gauze']) c.give(id, 3); c.give('rounds', 12); out.full = [c.bag.filter(Boolean).length, c.give('scissors'), c.give('rounds', 5), c.give('gauze', 1)];
    c.lay('extra', 'scissors', 1, 31, 0, 7); T.place(31, 7.6, Math.PI); out.took = T.useAt('extra'); out.stays = [c.loot.some((l: any) => l.id === 'extra'), T.text('iFeed')];
    T.place(31.8, 9.3, Math.PI / 2); out.bag = T.useAt('bag'); out.slots = c.slots; T.place(31, 7.6, Math.PI); T.useAt('extra'); out.now = [c.count('scissors'), c.loot.some((l: any) => l.id === 'extra')];
    const kinds = ['gauze', 'spirit', 'bottle', 'rounds', 'scissors', 'dressing']; c.give('dressing', 2); const before = kinds.map(T.all); c.must('fuse', 2); c.must('backkey'); out.key = [c.count('fuse'), c.count('backkey'), c.bag.length]; out.lost = kinds.map((id, i) => T.all(id) - before[i]); return out;
  });
  expect(r.full).toEqual([6, 0, 0, 0]); expect(r.took).toBe(''); expect(r.stays[0]).toBe(true); expect(r.stays[1]).toContain('full'); expect(r.bag).toBe(''); expect(r.slots).toBe(8); expect(r.now).toEqual([1, false]);
  expect(r.key).toEqual([2, 1, 8]); expect(r.lost, 'what made room is in the locker').toEqual([0, 0, 0, 0, 0, 0]); expect(errors).toEqual([]);
});
test('pockets: the locker takes things in and gives them back', async ({ page }) => {
  const errors = await open(page, 'fuses'); expect(await page.evaluate(() => { const T = window.T, c = window.__ines; T.quiet(); T.clear(); c.give('bottle', 2); c.give('gauze', 1); T.place(11.4, 30.2, Math.PI / 2); return T.useAt('locker'); })).toBe('');
  const has = () => page.evaluate(() => { const c = window.__ines, n = (l: any[]) => l.filter(Boolean).map((s) => `${s.id} ${s.n}`); return [n(c.bag), n(c.box)]; });
  await page.click('#iMenu .cols > div:first-child .slot[data-i="0"]'); expect(await has()).toEqual([['gauze 1'], ['bottle 2']]);
  await page.click('#iMenu [data-box] .slot[data-i="0"]'); expect(await has()).toEqual([['bottle 2', 'gauze 1'], []]);
  await page.keyboard.press('KeyE'); await expect(page.locator('#iMenu')).toBeHidden(); expect(errors).toEqual([]);
});
test('pockets: gauze and spirit make a dressing, H bandages, R loads the pistol', async ({ page }) => {
  const errors = await open(page, 'fuses'); await page.evaluate(() => { const T = window.T, c = window.__ines; T.quiet(); T.clear(); c.give('gauze', 2); c.give('spirit', 1); c.me.hp = 20; }); await page.keyboard.press('KeyI');
  await page.click('#iMenu .slot[data-i="0"]'); await page.click('#iMenu button:has-text("together")'); await page.keyboard.press('KeyI');
  const r = await page.evaluate(() => {
    const T = window.T, c = window.__ines, n = (...l: string[]) => l.map((i) => c.count(i)), out: any = { made: n('gauze', 'spirit', 'dressing') }; T.tap('KeyH'); out.dressed = [c.me.hp, ...n('gauze', 'dressing')]; c.me.hp = 40; T.tap('KeyH'); out.bandaged = [c.me.hp, ...n('gauze', 'dressing')]; T.tap('KeyH'); out.none = c.me.hp;
    c.give('rounds', 9); T.tap('KeyR'); T.step(150); out.bare = [c.loaded, c.count('rounds')]; c.give('pistol'); c.loaded = 1; T.tap('KeyR'); T.step(20); out.early = c.loaded; T.step(150); out.loaded = [c.loaded, c.count('rounds')]; T.tap('KeyR'); T.step(150); out.full = [c.loaded, c.count('rounds')]; return out;
  });
  expect(r.made).toEqual([1, 0, 1]); expect(r.dressed[0]).toBeGreaterThan(90); expect(r.dressed.slice(1)).toEqual([1, 0]); expect(r.bandaged[0]).toBeGreaterThan(40); expect(r.bandaged[0]).toBeLessThan(100); expect(r.bandaged.slice(1)).toEqual([0, 0]); expect(r.none).toBe(r.bandaged[0]);
  expect(r).toMatchObject({ bare: [0, 9], early: 1, loaded: [6, 4], full: [6, 4] }); expect(errors).toEqual([]);
});
// Two bugs, found 26 December: things vanish. `test.fail` says so by itself once they are mended; make it `test` then.
test.fail('pockets: a dressing made with full pockets is not lost', async ({ page }) => {   // BUG: chapter.ts uses() takes the gauze and the spirit and does not look at what give('dressing') says
  await open(page, 'fuses'); const r = await page.evaluate(() => { const T = window.T, c = window.__ines; T.quiet(); T.clear(); c.give('gauze', 3); c.give('spirit', 3); for (let i = 0; i < 6; i++) c.give('bottle', 3); c.uses(0).find((u: any) => /together/.test(u.label))?.go(); return ['gauze', 'spirit', 'dressing'].map(T.all); });
  expect([[2, 2, 1], [3, 3, 0]]).toContainEqual(r);   // made, or not made: either will do
});
test.fail('pockets: what makes room for a story thing is not lost when the locker is full', async ({ page }) => {   // BUG: chapter.ts must() empties the pocket even if the locker took nothing, or only a part
  await open(page, 'fuses'); const r = await page.evaluate(() => { const T = window.T, c = window.__ines; T.quiet(); T.clear(); for (let i = 0; i < 8; i++) c.give('bottle', 3); for (let i = 0; i < 12; i++) c.give('rounds', 12, c.box); c.must('fuse'); return [c.count('fuse'), T.all('bottle')]; });
  expect(r).toEqual([1, 24]);
});

// ==== the screen ===========================================================================
test('the screen: shots only jam it, however many there are', async ({ page }) => {
  const errors = await open(page, 'dose2'); const r = await page.evaluate(() => {
    const T = window.T, c = window.__ines, h = c.hunter, out: string[] = []; T.quiet(); T.clear(); c.give('pistol');
    for (let i = 0; i < 9; i++) { c.loaded = 6; c.me.hp = 100; T.place(22, 12, Math.PI / 2); T.hunt(27, 12, i ? 'chase' : 'patrol', -Math.PI / 2); T.shoot(() => T.screen(c), 1.1); const hit = h.mode, x = h.x; T.step(60); const held = Math.abs(h.x - x) < 0.05, back = T.until(() => h.mode !== 'jam', 600); out.push(`${c.loaded} ${hit} ${held} ${back >= 0 && back < 400} ${h.about}`); } return out;
  });
  expect(r).toEqual(Array(9).fill('5 jam true true true')); expect(errors).toEqual([]);
});
test('the screen: goes to a noise it can hear, and a bottle draws it away', async ({ page }) => {
  const errors = await open(page, 'fuses'); const r = await page.evaluate(() => {
    const T = window.T, c = window.__ines, h = c.hunter, out: any = {}, from = (x: number, z: number) => Math.hypot(h.x - 40 - x, h.zz + 46 - z); c.foes = []; T.place(11.8, 28); T.clear();
    T.hunt(6, 12); T.noise(30, 12, 9); out.far = h.mode; T.noise(15, 12, 12); out.near = h.mode; T.until(() => h.mode !== 'go', 900); out.there = from(15, 12) < 1.5;
    T.open('QS', false); T.hunt(35.5, 12); T.noise(35.5, 6.5, 9); out.shut = h.mode; T.open('QS', true); T.noise(35.5, 6.5, 9); out.open = h.mode;
    c.give('bottle'); T.place(20, 25, Math.PI / 2); T.hunt(14, 25, 'look', -Math.PI / 2); c.cam.pitch = 0.1; T.tap('KeyG'); out.thrown = c.count('bottle'); T.until(() => h.mode === 'go', 200); out.glass = h.mode; const goal = h.feet.goal; out.ahead = !!goal && goal.x - 40 > 21; return out;
  });
  expect(r).toEqual({ far: 'patrol', near: 'go', there: true, shut: 'patrol', open: 'go', thrown: 0, glass: 'go', ahead: true }); expect(errors).toEqual([]);
});
test('the screen: sees her, strikes only if she stays, and loses her in the end', async ({ page }) => {
  const errors = await open(page, 'fuses'); const r = await page.evaluate(() => {
    const T = window.T, c = window.__ines, h = c.hunter, out: any = {}; c.foes = []; T.place(12, 12, -Math.PI / 2); T.hunt(8, 12, 'look', Math.PI / 2); out.seen = T.until(() => h.mode === 'chase', 240) > 10;
    out.raised = T.until(() => h.mode === 'raise', 600) > 0; T.until(() => c.me.hp < 100, 120); out.struck = c.me.hp < 100 && c.me.hp > 0; c.me.hp = 100; T.until(() => h.mode === 'raise', 900); c.cam.yaw = Math.PI / 2; T.down('KeyW'); T.down('ShiftLeft'); T.until(() => h.mode === 'jam', 200); T.up('KeyW'); T.up('ShiftLeft'); out.missed = c.me.hp;
    T.until(() => h.mode === 'chase', 300); T.open('MN', false); c.hosp.door('MN').lock = 'code'; T.place(19, 30.1); out.lost = T.until(() => h.mode === 'patrol', 2400) > 0; return out;
  });
  expect(r).toEqual({ seen: true, raised: true, struck: true, missed: 100, lost: true }); expect(errors).toEqual([]);
});
test('the screen: does its rounds, walking most of the time and seeing most of the building', async ({ page }) => {
  const errors = await open(page, 'greeting'); let walk = 0; const been = new Set<string>();
  for (let i = 0; i < 9; i++) { const r = await page.evaluate(() => { const T = window.T, c = window.__ines; c.foes = []; T.place(11.8, 28.2); return T.follow(T.screen, 20); }); walk += r.walking / 9; r.been.forEach((b: string) => been.add(b)); }
  expect(walk).toBeGreaterThan(0.5); expect(['N', 'J', 'K', 'S'].filter((r) => been.has(r)).length, [...been].join()).toBeGreaterThanOrEqual(3); expect(been.has('H')).toBe(false); expect(errors).toEqual([]);
});
test('the screen: never goes into the staff room or a room that is closed to it, whatever it hears or sees in there', async ({ page }) => {
  const errors = await open(page, 'night');
  for (const step of ['night', 'sleep', 'fuses', 'dose2', 'key']) {
    if (step !== 'night') await again(page, step); const n = await page.evaluate(() => window.__ines.hunter.banned.size); expect(n).toBeGreaterThan(0);
    for (let i = 0; i < n; i++) {
      const r = await page.evaluate((i) => {
        const T = window.T, c = window.__ines, id = [...c.hunter.banned][i] as string, d = c.hosp.doors.filter((o: any) => o.room === id), q = T.plan.room(id).rect; c.foes = []; for (const o of d) T.open(o.id); let t = 0;
        const p = c.grid.free((q[0] + q[2]) / 2, (q[1] + q[3]) / 2), o = d[0], out = o.id[1] === 'N' ? -1 : 1; T.place(o.x - 40, o.z + 46 - out * 2.4, 0); T.hunt(o.x - 40, o.z + 46 + out * 1.6, 'patrol', out < 0 ? 0 : Math.PI);
        const f = T.follow(T.screen, 18, () => { c.me.hp = 100; if (t++ === 420) T.place(p.x - 40, p.z + 46); if (t % 300 === 0) c.hunter.hear(p.x, p.z, 30); }); return { id, in: f.been.includes(id), about: c.hunter.about };
      }, i); expect(r, step).toEqual({ id: r.id, in: false, about: true });
    }
  }
  expect(errors).toEqual([]);
});
test('the screen: passes by when she hid unseen, and drags her out when it saw her go in', async ({ page }) => {
  const errors = await open(page, 'fuses'); const r = await page.evaluate(() => {
    const T = window.T, c = window.__ines, h = c.hunter, out: any = {}; T.quiet();
    T.place(36.9, 34.1, 0); out.in = T.useAt('hideS'); T.hunt(29, 34.4, 'patrol', Math.PI / 2); T.noise(35, 34.4, 18); out.comes = h.mode; T.until(() => h.mode === 'patrol', 1200); T.step(600); out.passed = [c.me.hp, !!c.hide]; T.tap('KeyE'); out.out = !c.hide;
    T.open('MN', false); T.hunt(8, 25, 'chase', Math.PI / 2); T.place(19, 30.1, 0); T.step(110); T.useAt('hideM'); out.gone = [!!c.hide, h.mode === 'pull']; T.until(() => h.mode === 'patrol', 1200); out.gaveUp = [h.mode, c.me.hp, !!c.hide]; T.tap('KeyE');
    T.place(36.9, 34.1, -Math.PI / 2); T.hunt(33, 34.4, 'look', Math.PI / 2); T.until(() => h.mode === 'chase', 240); T.useAt('hideS'); out.saw = [!!c.hide, h.mode]; T.until(() => !c.hide, 900); out.dragged = [!!c.hide, c.me.hidden, c.me.hp < 100, c.me.dead]; return out;
  });
  expect(r).toEqual({ in: '', comes: 'go', passed: [100, true], out: true, gone: [true, false], gaveUp: ['patrol', 100, true], saw: [true, 'pull'], dragged: [false, false, true, false] }); expect(errors).toEqual([]);
});

// ==== the dead ============================================================================
test('the dead: a grab hurts, and scissors get her out of it whole', async ({ page }) => {
  const errors = await open(page, 'fuses'); const r = await page.evaluate(() => {
    const T = window.T, c = window.__ines, out: any = {}; const go = (key: string) => { T.quiet(); c.me.hp = 100; c.me.safe = 0; T.place(19, 25, -Math.PI / 2); return c.foe(key, 15, 25, Math.PI / 2, 'idle', 'gown'); }; T.clear();
    go('a'); out.held = T.until(() => c.grab, 1200) > 0; T.until(() => !c.grab, 200); out.bare = [c.me.hp < 100, c.me.dead];
    const f = go('b'); c.give('scissors'); T.until(() => c.grab, 1200); T.until(() => !c.grab, 200); out.cut = [c.me.hp, c.count('scissors'), f.mode, f.hp < 120]; return out;
  });
  expect(r).toEqual({ held: true, bare: [true, false], cut: [100, 0, 'stun', true] }); expect(errors).toEqual([]);
});
test('the dead: shot in the head they stay down, shot in the body they get up again', async ({ page }) => {
  const errors = await open(page, 'fuses'); const r = await page.evaluate(() => {
    const T = window.T, c = window.__ines, out: any = {}; T.clear(); c.give('pistol'); const go = (key: string) => { T.quiet(); c.loaded = 6; T.place(19, 25, -Math.PI / 2); c.me.safe = 99; return c.foe(key, 15.5, 25, -Math.PI / 2, 'idle', 'gown'); }, at = (f: any) => () => ({ x: f.x, z: f.zz });
    let f = go('head'); let k = 0; while (k < 5 && f.mode !== 'down' && f.mode !== 'dead') { T.shoot(at(f), 1.66); k++; } out.head = [c.loaded, f.mode, c.fallen.has('head')]; T.step(1200); T.step(1200); out.stays = f.mode;
    f = go('body'); let n = 0; while (n < 5 && f.mode !== 'down' && f.mode !== 'dead') { T.shoot(at(f), 1.05); n++; } out.body = [n > k, f.mode, c.fallen.has('body')]; T.place(35, 34.4); out.later = [1, 2, 3].some(() => T.until(() => f.mode === 'rise', 1200) >= 0) && T.until(() => f.mode === 'chase', 200) > 0; return out;
  });
  expect(r).toEqual({ head: [4, 'dead', true], stays: 'dead', body: [true, 'down', false], later: true }); expect(errors).toEqual([]);
});
test('the dead: somebody lying down gets up when she walks by, and not when she creeps', async ({ page }) => {
  const errors = await open(page, 'night'); const r = await page.evaluate(() => { const T = window.T, c = window.__ines, f = c.foes.find((q: any) => q.key === 'green'); c.hunter.off(); const was = f.mode, p = c.grid.free(f.x + 0.9, f.zz); c.me.crouch = true; c.me.x = p.x; c.me.z = p.z; T.step(120); const crept = f.mode; c.me.crouch = false; T.step(5); return { was, near: Math.hypot(c.me.x - f.x, c.me.z - f.zz) < 1.15, crept, walked: f.mode, drawn: Math.hypot(f.z.x - f.x, f.z.z - f.zz) < 0.5 }; });
  expect(r).toEqual({ was: 'lie', near: true, crept: 'lie', walked: 'rise', drawn: true }); expect(errors).toEqual([]);
});
test('the dead: none of them comes into the staff room', async ({ page }) => {
  const errors = await open(page, 'dose2'); for (const look of ['gown', 'blind']) for (const side of ['HN', 'HS']) {
    const r = await page.evaluate(([look, side]) => {
      const T = window.T, c = window.__ines, n = side === 'HN'; T.quiet(); c.me.hp = 100; T.open('HN', n); T.open('HS', !n); T.place(10, n ? 28.6 : 31.2); const f = c.foe(look + side, 10, n ? 24.6 : 34.6, n ? 0 : Math.PI, 'idle', look); let t = 0;
      const b = T.follow(() => ({ x: f.x, z: f.zz }), 20, () => { if (t++ % 240 === 60) f.hear(c.me.x, c.me.z, 30); }); return { in: b.been.includes('H'), hp: c.me.hp, been: b.been.length > 0 };
    }, [look, side]); expect(r, `${look} at ${side}`).toEqual({ in: false, hp: 100, been: true });
  }
  expect(errors).toEqual([]);
});
test('the dead: the blind one goes by ear and not by eye', async ({ page }) => {
  const errors = await open(page, 'dose2'); const r = await page.evaluate(() => {
    const T = window.T, c = window.__ines, go = (key: string, look: string) => { T.quiet(); c.me.safe = 0; T.place(20, 25, -Math.PI / 2); c.me.lit = true; return c.foe(key, 15, 25, Math.PI / 2, 'idle', look); };
    let f = go('eyes', 'gown'); const sighted = T.until(() => f.mode === 'chase', 240) >= 0; f = go('ears', 'blind'); const blind = T.until(() => f.mode === 'chase', 600); T.noise(20, 25, 8); const heard = f.mode, x = f.x; T.step(60); return { sighted, blind, heard, comes: f.x - x > 1 };
  });
  expect(r).toEqual({ sighted: true, blind: -1, heard: 'chase', comes: true }); expect(errors).toEqual([]);
});

// ==== the night book =======================================================================
test('the night book: a reload goes on in the same place with the same things', async ({ page }) => {
  const errors = await open(page, 'fuses,cora'); const look = () => page.evaluate(() => { const c = window.__ines, p = window.T.where(); return { at: c.story.at, x: +p.x.toFixed(1), z: +p.z.toFixed(1), hp: c.me.hp, bag: c.bag, box: c.box, slots: c.slots, loaded: c.loaded, first: c.first, took: [...c.took].sort(), fallen: [...c.fallen], locks: c.hosp.doors.map((d: any) => d.id + d.lock) }; });
  expect(await page.evaluate(() => {
    const T = window.T, c = window.__ines; T.quiet(); T.clear(); c.me.hp = 55; c.loaded = 2; for (const [i, n] of [['pistol', 1], ['rounds', 5], ['gauze', 2], ['note', 1]]) c.give(i, n); c.give('bottle', 3, c.box); c.fallen.add('green'); T.open('CN', false); T.open('GS', false); T.place(28.5, 5.9, 0); const got = T.useAt('fuse1'); T.place(11.5, 32, Math.PI / 2); return got + T.useAt('book');
  })).toBe(''); const was = await look(); expect(was.took).toContain('fuse1');
  await page.goto('/?test=1&preset=low'); await page.click('#inesOn'); await ready(page); await page.evaluate(() => window.T.settle()); expect(await look()).toEqual(was); expect(await page.evaluate(() => window.__ines.foes.some((f: any) => f.key === 'green'))).toBe(false); expect(errors).toEqual([]);
});
test.fail('the night book: what she has taken is not lying there again after a reload', async ({ page }) => {   // BUG: story.ts things() lays everything out in the constructor, before chapter.ts begin() knows what was taken
  await open(page, 'fuses'); const there = () => page.evaluate(() => ['fuse1', 'roundsC', 'pistol', 'greenkey'].filter((id) => window.__ines.loot.some((l: any) => l.id === id)));
  expect(await page.evaluate(() => { const T = window.T, c = window.__ines; T.quiet(); T.clear(); for (const id of ['fuse1', 'roundsC', 'pistol', 'greenkey']) { const l = c.loot.find((q: any) => q.id === id); if (l) c.take(l); } T.place(11.5, 32, Math.PI / 2); return T.useAt('book'); })).toBe(''); expect(await there()).toEqual([]);
  await page.goto('/?test=1&preset=low'); await page.click('#inesOn'); await ready(page); expect(await there()).toEqual([]);
});
test.fail('the night book: something she put down is still lying there after a reload', async ({ page }) => {   // BUG: chapter.ts drop() lays it down, and store() keeps nothing of what is lying about
  await open(page, 'fuses'); await page.evaluate(() => { const T = window.T, c = window.__ines; T.quiet(); T.clear(); T.place(11.4, 31, Math.PI / 2); c.give('gauze', 2); c.uses(0).find((u: any) => /Leave/.test(u.label)).go(); T.place(11.5, 32, Math.PI / 2); T.useAt('book'); });
  const was = await page.evaluate(() => window.T.all('gauze')); await page.goto('/?test=1&preset=low'); await page.click('#inesOn'); await ready(page); expect(await page.evaluate(() => window.T.all('gauze'))).toBe(was);
});
for (const alone of [false, true]) test(`dying: she goes on from the last save${alone ? ', with the game running by itself' : ''}`, async ({ page }) => {
  const errors = listen(page); await page.goto(`/?preset=low${alone ? '' : '&test=1'}`); await page.waitForFunction(() => !!window.__game);
  await page.evaluate(async () => { const url = (await (await fetch('/src/main.ts')).text()).match(/\/src\/ines\/chapter\.ts[^"']*/)![0], m = await import(url), begin = m.Chapter.prototype.begin; m.Chapter.prototype.begin = function (s: any) { window.__ines = this; return begin.call(this, s); }; localStorage.setItem('pd.ines', JSON.stringify({ ...m.sample('fuses'), hp: 80, x: 51.5, z: -14 })); document.getElementById('inesOn')!.click(); });
  await page.waitForFunction(() => window.__ines); await page.evaluate((alone) => { const c = window.__ines; (window as any).__was = c; c.hud.close(); c.give('bottle', 1); c.act = null; c.frozen = false; c.hurt(500, c.me.x + 1, c.me.z); if (!alone) for (let i = 0; i < 200; i++) c.update(1 / 60); }, alone);
  await page.click('#iMenu button:has-text("last save")', { timeout: 15000 }); await page.waitForFunction(() => window.__ines !== (window as any).__was);
  const s = await page.evaluate(() => { const c = window.__ines; return { at: c.story.at, hp: c.me.hp, dead: c.me.dead, x: c.me.x, z: c.me.z, bottles: c.count('bottle'), huds: document.querySelectorAll('#ines').length }; }); expect(s).toMatchObject({ at: 'fuses', hp: 80, dead: false, bottles: 0, huds: 1 }); expect(Math.hypot(s.x - 51.5, s.z + 14)).toBeLessThan(0.3); expect(errors).toEqual([]);
});

// ==== who gets the medicine ==================================================================
const glass = (page: Page, id: string, x: number, z: number, yaw: number) => page.evaluate(([id, x, z, yaw]) => { const T = window.T; T.quiet(); T.place(x, z, yaw); const no = T.useAt(id); if (no) return no; T.until(() => document.querySelector('#iSay:not(.off)'), 300); const t = T.text('iSay'); T.settle(); return t; }, [id, x, z, yaw] as const);
for (const [first, second, up1, up2] of [['ruel', 'lito', 'cora', 'dely'], ['cora', 'dely', 'ruel', 'lito']]) test(`the medicine: ${first} and ${second} are given it, and ${up1} and ${up2} turn`, async ({ page }) => {
  const errors = await open(page, 'dose1'), o = { first, second, tess: 0 }, here = () => page.evaluate(() => [...window.__ines.cast.values()].filter((a: any) => a.here).map((a: any) => a.id)), cap = (s: string) => s[0].toUpperCase() + s.slice(1);
  expect(await playTo(page, 'sleep', o)).toBe('sleep'); await page.evaluate(() => window.T.settle()); let h = await here(); expect(h).toContain(first); expect(h).not.toContain(up1); expect((await kept(page)).first).toBe(first); expect(await glass(page, 'glass', 5.8, 12.4, 0)).toContain(cap(up1));
  await again(page, `dose2give,${first}`); expect(await playTo(page, 'tess', o)).toBe('tess'); expect(await page.evaluate(() => window.__ines.story.lost2)).toBe(up2); expect(await kept(page)).toMatchObject({ first, second }); h = await here(); expect(h).toContain(second); expect(h).not.toContain(up2);
  await again(page, `key,${first},${second}`); expect(await glass(page, 'glassA', 7, 11.4, Math.PI)).toContain(cap(first)); expect(errors).toEqual([]);
});

// ==== the ways it can end. The whole night from the first minute is played in ines-play.spec.ts ============
for (const [name, who, o, tick] of [['she takes Tess to the back door', 'ruel,dely', { tess: 0 }, true], ['Tess waits in the staff room and is fetched', 'cora,lito', { tess: 1, fetch: true }, true], ['Tess is left in the staff room', 'ruel,lito', { tess: 1 }, false]] as const) test(`the end: ${name}`, async ({ page }) => {
  const errors = await open(page, `tess,${who}`, false), [first, second] = who.split(','); await page.evaluate(() => localStorage.setItem('pd.save', 'mine'));
  for (const step of ['key', 'leave', 'laundry', 'end']) { expect(await playTo(page, step, o, 240)).toBe(step); if (step !== 'end') expect((await kept(page)).at).toBe(step); }
  await expect(page.locator('#iMenu')).toContainText('The night desk'); await expect(page.locator('#iMenu')).toContainText(tick ? 'one tick' : 'no ticks');
  expect(await page.evaluate(() => [localStorage.getItem('pd.ines'), JSON.parse(localStorage.getItem('pd.ines.done')!), localStorage.getItem('pd.save'), window.T.lit.size, Math.max(...window.T.lit) <= 8])).toEqual([null, { first, second, tess: tick }, 'mine', 1, true]);
  await page.click('#iMenu button'); await expect(page.locator('#title')).toBeVisible(); await expect(page.locator('#inesOn')).toBeHidden(); expect(await mark(page)).toBe(1); expect(errors).toEqual([]);
});
