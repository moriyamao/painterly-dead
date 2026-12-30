import { test, expect, type Page } from '@playwright/test';

async function boot(page: Page) {
  const errors: string[] = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('/?test=1&preset=low');
  await page.waitForFunction(() => !!window.__game);
  await page.evaluate(() => { const g = window.__game; g.start(); g.setGodMode(true); g.killAllZombies(); g.advance(2); });
  return errors;
}
const state = (page: Page) => page.evaluate(() => window.__game.getState());
const draw = (page: Page) => page.evaluate(() => window.__perf.draw());
/** Stand on a free side of somebody, face them and look at the prompt. */
const visit = (page: Page, id: string) => page.evaluate((id) => {
  const g = window.__game, k = g.getState().people.find((p: any) => p.id === id);
  for (let i = 0; i < 8; i++) {
    const a = Math.PI + i * Math.PI / 4;
    g.teleportPlayer(k.x + Math.sin(a) * 1.4, 0, k.z + Math.cos(a) * 1.4); g.lookAt(k.x, k.z, 1.5); g.advance(0.1); window.__perf.draw();
    if (document.getElementById('prompt')!.textContent!.includes('Talk')) break;
  }
  return document.getElementById('prompt')!.textContent;
}, id);
/** Give the reply that contains `text`. */
const reply = (page: Page, text: string) => page.evaluate((text) => {
  const g = window.__game;
  g.choose(-1);   // hears them out
  const i = g.getState().talk.replies.findIndex((r: string) => r.includes(text));
  return i >= 0 && g.choose(i);
}, text);
const leave = (page: Page) => page.evaluate(() => { const g = window.__game; g.choose(-1); const t = g.getState().talk; if (t?.replies.length) g.choose(t.replies.length - 1); for (let i = 0; i < 9 && g.getState().talk; i++) g.interact(); return g.getState().talk; });

test('talk opens with E, holds the world, takes keys and clicks, and closes without acting', async ({ page }) => {
  const errors = await boot(page);
  expect((await state(page)).people.map((p: any) => p.id).sort()).toEqual(['groundskeeper', 'nurse', 'student']);
  expect(await visit(page, 'nurse')).toBe('E   Talk');
  await page.keyboard.press('KeyE');
  await draw(page);
  await expect(page.locator('#talk')).toBeVisible();
  await expect(page.locator('#talkName')).toHaveText('Ines');
  const before = await state(page);
  expect(before.talk).toMatchObject({ who: 'nurse', node: 'meet', replies: [] });
  await page.evaluate(() => window.__game.advance(3));
  expect((await state(page)).time).toBe(before.time);
  await page.keyboard.press('Digit1');                       // nothing to choose yet, and no weapon change
  expect((await state(page)).talk.line).toBe(before.talk.line);
  for (let i = 0; i < 8 && !(await state(page)).talk.replies.length; i++) await page.keyboard.press(i % 2 ? 'Space' : 'KeyE');
  await draw(page);
  expect((await state(page)).talk.replies.length).toBe(4);
  await expect(page.locator('#talkReplies button')).toHaveCount(4);
  await page.locator('#talkReplies button').nth(1).click();   // by mouse: the Super
  expect((await state(page)).talk.node).toBe('super');
  await draw(page);
  await page.locator('#talkBox').click();                     // a click goes on
  await page.keyboard.press('ArrowDown'); await page.keyboard.press('ArrowUp');
  expect((await state(page)).talk.replies).toHaveLength(3);    // what was asked is gone
  expect((await state(page)).talk.replies.join()).not.toContain('big thing');
  await page.keyboard.press('Digit2');
  expect((await state(page)).talk.node).toBe('self');
  await page.keyboard.press('KeyP');
  expect((await state(page)).phase).toBe('paused');
  await page.keyboard.press('KeyP');
  await page.keyboard.press('KeyE'); await page.keyboard.press('Digit2');
  let s = await state(page);
  expect(s.talk).toBeNull();
  await page.evaluate(() => window.__game.advance(0.3)); await draw(page);
  s = await state(page);
  await expect(page.locator('#talk')).toBeHidden();
  expect(s.player).toMatchObject({ weapon: 'pistol', ammo: 12 });
  expect(s.time).toBeGreaterThan(before.time);
  expect(await visit(page, 'nurse')).toBe('E   Talk to Ines');
  // by click to the very end: the last one must not fire
  await page.keyboard.press('KeyE'); await draw(page);
  expect((await state(page)).talk.node).toBe('hello');
  await page.locator('#talkReplies button').last().click();
  await page.evaluate(() => window.__game.advance(0.3));
  expect((await state(page)).talk).toBeNull();
  expect((await state(page)).player.ammo).toBe(12);
  expect(errors).toEqual([]);
});

test('what people say follows the run, and gifts are given once', async ({ page }) => {
  const errors = await boot(page);
  const first = async (id: string) => { await visit(page, id); await page.evaluate(() => window.__game.interact()); return (await state(page)).talk.line as string; };
  // An intact chain, then a cut one.
  expect(await first('groundskeeper')).toContain('Good evening');
  await reply(page, 'anything here I can use');
  // The bullets are held out with the last line, and are the player's once both hands have met.
  expect((await state(page)).player.reserve).toBe(24);
  await page.evaluate(() => { const g = window.__game; g.choose(-1); g.advance(3); });
  expect((await state(page)).player.reserve).toBe(30);
  expect(await reply(page, 'anything here I can use')).toBe(false);
  expect((await state(page)).player.reserve).toBe(30);
  await leave(page);
  await page.evaluate(() => {
    const g = window.__game, d = g.getState().doors.find((k: any) => k.name === 'shed');
    g.giveItem('cutters'); g.teleportPlayer(d.x - 1.2, 0, d.z); g.lookAt(d.x, d.z); g.advance(0.05); g.holdInteract(2.2); g.killAllZombies(); g.advance(2);
  });
  expect(await first('groundskeeper')).toContain('chain');
  expect(await reply(page, 'orry about the chain')).toBe(true);
  await page.evaluate(() => window.__game.choose(-1));
  expect((await state(page)).talk.replies.join()).not.toContain('orry about the chain');
  await leave(page);

  // Wounds are dressed once per story step.
  await page.evaluate(() => { const g = window.__game; g.setGodMode(false); g.damagePlayer(80); g.setGodMode(true); });
  await first('nurse');
  expect(await reply(page, 'look at this')).toBe(true);
  await page.evaluate(() => window.__game.advance(3.4));   // the bandage goes on first
  expect((await state(page)).player.health).toBe(70);
  expect(await reply(page, 'look at this')).toBe(false);
  await leave(page);

  // The battery: asked for, then carried.
  await first('student');
  await reply(page, 'plan with the radio');
  await page.evaluate(() => window.__game.choose(-1));
  expect((await state(page)).said).toContain('student:plan');
  await leave(page);
  await page.evaluate(() => window.__game.giveItem('battery'));
  expect(await first('student')).toContain('fish tank');
  expect(await reply(page, 'plan with the radio')).toBe(false);
  await leave(page);

  // The Super on the run.
  await page.evaluate(() => { const g = window.__game; g.teleportPlayer(10, 0, 20); for (let i = 0; i < 90 && g.getState().objective.superStage !== 1; i++) { g.completeObjectiveStep(); g.advance(0.1); } });
  expect((await state(page)).objective.superStage).toBe(1);
  await first('nurse');
  expect(await reply(page, 'big thing')).toBe(true);
  const alive = (await state(page)).talk.line;
  await leave(page);
  expect(alive).toBeTruthy();

  // He fled a last time and the bus is waiting: they come along, and still have time to talk about him.
  await page.evaluate(() => { const g = window.__game; for (let i = 0; i < 90 && g.getState().objective.superStage !== 5; i++) { g.completeObjectiveStep(); g.advance(0.05); } g.killAllZombies(); g.advance(2); });
  expect((await state(page)).objective).toMatchObject({ superStage: 5, bossDead: false });
  await first('nurse');
  expect(await reply(page, 'look at this')).toBe(true);   // a new step, so she sees to the wound first
  expect(await reply(page, 'big thing')).toBe(false);     // asked before
  await leave(page);

  // Once he is dead everybody runs for the bus, and nobody stops for a chat.
  await page.evaluate(() => { const g = window.__game; for (let i = 0; i < 90 && !g.getState().objective.bossDead; i++) { g.completeObjectiveStep(); g.advance(0.05); } g.killAllZombies(); });
  expect((await state(page)).objective).toMatchObject({ bossDead: true, step: 'run' });
  expect((await state(page)).people.map((p: any) => p.id)).toEqual(['nurse', 'student', 'groundskeeper', 'driver']);   // Nena is at her bus
  expect(await visit(page, 'nurse')).not.toContain('Talk');
  await page.evaluate(() => window.__game.interact());
  expect((await state(page)).talk).toBeNull();
  expect(errors).toEqual([]);
});

test('every line can be reached in the script, is short, and leads somewhere', async ({ page }) => {
  await boot(page);
  const bad = await page.evaluate(async () => {
    const [{ TALKS, knownFlag }, { Game }] = await Promise.all([import('/src/talk.ts' as string), import('/src/game.ts' as string)]);
    const g: any = new Game(false, 'normal'), out: string[] = [];
    const states = [{}, { powerOn: true, superStage: 1, kills: 40 }, { powerOn: true, superStage: 4 }, { bossDead: true, radioUsed: true, powerOn: true }];
    for (const [who, t] of Object.entries<any>(TALKS)) {
      const lines = new Set<string>([...t.hello.flatMap((l: any) => typeof l === 'string' ? l : ['', 'medkit', 'ammo', 'stay', 'saved'].flatMap((gift) => [false, true].map((late) => l({ radioUsed: late, bossDead: late, items: new Set(), read: new Set(), said: new Set(gift ? [`corporal:${gift}`] : []) })))), t.bye, ...t.remarks.map((r: any) => r.say)]), used = new Set<string>();
      for (const r of [...t.asides, ...t.topics, ...Object.values<any>(t.nodes).flatMap((n) => n.replies ?? [])]) { lines.add(r.text); for (const to of [r.to]) if (to) { used.add(to); if (!t.nodes[to]) out.push(`${who}: no node ${to}`); } if (r.to && !knownFlag(`${who}:${r.to}`)) out.push(`${who}: flag ${r.to}`); }
      for (const n of Object.keys(t.nodes)) if (!used.has(n)) out.push(`${who}: nothing leads to ${n}`);
      for (const s of states) for (const item of ['', 'flatkey', 'battery']) {
        Object.assign(g, { powerOn: false, superStage: 0, bossDead: false, radioUsed: false }, s); g.items = new Set(item ? [item] : []);
        for (const n of [{ say: t.meet }, ...Object.values<any>(t.nodes)]) for (const l of typeof n.say === 'function' ? n.say(g) : n.say) lines.add(l);
      }
      for (const l of lines) if (!l || l.length > 160) out.push(`${who}: ${l}`);
    }
    for (const f of ['nurse', 'nurse:', 'x:met', 'nurse:treated:nope', 'student:treated:fuel', 'nurse:asked', 7, 'toString:met']) if (knownFlag(f)) out.push(`flag accepted: ${f}`);
    return out;
  });
  expect(bad).toEqual([]);
});

test('what was talked about survives a checkpoint, and made-up flags are refused', async ({ page }) => {
  const errors = await boot(page);
  for (const id of ['nurse', 'student']) { await visit(page, id); await page.evaluate(() => window.__game.interact()); await reply(page, id === 'nurse' ? 'you okay' : 'radio'); await leave(page); }
  await page.evaluate(() => { const g = window.__game, k = g.getState().pickups.find((p: any) => p.type === 'key'); g.teleportPlayer(k.x, 0, k.z + 0.7); g.advance(0.1); });
  const said = (await state(page)).said;
  expect(said).toEqual(expect.arrayContaining(['nurse:met', 'nurse:self', 'student:met', 'student:plan']));
  const save = await page.evaluate(() => JSON.parse(localStorage.getItem('pd.save')!));
  expect(save).toMatchObject({ v: 3, said, asked: true });
  for (const wrong of [{ v: 2 }, { said: undefined }, { said: 'nurse:met' }, { said: ['nurse:met', 'nurse:met'] }, { said: ['nurse:secret'] }, { said: [3] }]) {
    const loaded = await page.evaluate(async (s) => { localStorage.setItem('pd.save', JSON.stringify(s)); return (await import('/src/story.ts' as string)).loadSave(); }, { ...save, ...wrong });
    expect(loaded, JSON.stringify(wrong)).toBeNull();
  }
  await page.evaluate((s) => localStorage.setItem('pd.save', JSON.stringify(s)), save);
  await page.reload(); await page.waitForFunction(() => !!window.__game);
  await page.click('#continueBtn');
  await page.evaluate(() => { const g = window.__game; g.setGodMode(true); g.killAllZombies(); g.advance(2); });
  expect((await state(page)).said).toEqual(said);
  expect(await visit(page, 'nurse')).toBe('E   Talk to Ines');
  await page.evaluate(() => window.__game.interact());
  expect((await state(page)).talk.node).toBe('hello');
  expect(errors).toEqual([]);
});

test('a follower keeps up over the stairs and back, opens doors, and never pins the player', async ({ page }) => {
  const errors = await boot(page);
  const r = await page.evaluate(async () => {
    const [{ Game }, { OFFSET, floorAt, inCore }] = await Promise.all([import('/src/game.ts' as string), import('/src/floors.ts' as string)]);
    const g: any = new Game(false, 'normal'), p = g.player, out: any = {}; g.phase = 'playing'; g.setGodMode(true); g.zombies.length = 0;
    const k = g.people.find((q: any) => q.id === 'student'), gap = () => floorAt(k.x, k.z) === floorAt(p.x, p.z) ? Math.hypot(k.x - p.x, k.z - p.z) : 99;
    const at = (f: number, x: number, z: number) => [OFFSET[f].x + x, OFFSET[f].z + z] as const;
    let nearest = 9;
    const go = (f: number, x: number, z: number) => {
      const ok = g.botWalkTo(...at(f, x, z)); let t = 0;
      while (p.auto && t < 60) { g.advance(0.05); t += 0.05; nearest = Math.min(nearest, gap()); }
      const walked = ok && !p.auto; t = 0;
      while ((gap() > 3.4 || !k.waiting) && t < 45) { g.advance(0.05); t += 0.05; nearest = Math.min(nearest, gap()); }
      const door = Math.min(...g.level.doors.map((d: any) => Math.hypot(d.x - k.x, d.z - k.z)));
      return walked && t < 45 && door > 1.2 && !inCore(k.x, k.z);
    };
    g.teleportPlayer(k.x, 0, k.z - 1.8); k.follow();
    out.corridor = go(2, 20, 20); out.up = go(3, 31, 15); out.upstairs = floorAt(k.x, k.z) === 3;
    out.inside = go(3, 20, 13); out.back = go(2, 12, 20); out.home = floorAt(k.x, k.z) === 2;
    out.apart = nearest > 0.6;
    // Walk straight at somebody who stays put: stopped at first, let through after a moment.
    k.stay(); const x0 = k.x; k.z = OFFSET[2].z + 20; k.x = OFFSET[2].x + 16;
    g.teleportPlayer(k.x - 2, 0, k.z); p.yaw = -Math.PI / 2; p.keys.KeyW = true;
    g.advance(0.7); out.stopped = p.x < k.x - 0.6; g.advance(2); out.through = p.x > k.x + 0.5; p.keys.KeyW = false;
    out.unmoved = Math.abs(k.x - (OFFSET[2].x + 16)) < 0.01 && Number.isFinite(x0);
    k.walkTo(p.x, p.z, g); g.advance(6); out.besides = k.state === 'idle' && gap() > 0.7 && gap() < 1.5;
    g.teleportPlayer(...([at(2, 20, 19)[0], 0, at(2, 20, 19)[1]] as const));
    out.walk = k.walkTo(...at(2, 24, 20), g); g.advance(6); out.there = k.state === 'idle' && Math.hypot(k.x - at(2, 24, 20)[0], k.z - at(2, 24, 20)[1]) < 0.4;
    // Bullets and the dead leave people alone.
    g.teleportPlayer(k.x - 2, 0, k.z); g.lookAt(k.x, k.z); g.attack(); g.advance(0.2); out.flinch = k.fright > 0.5; g.advance(2); out.unhurt = g.people.length === 3 && g.hits === 0;
    g.syncBodies(); out.drawn = g.crowd.meshes.filter((m: any) => m.visible).length; g.teleportPlayer(...([90 + 20, 0, 20] as const)); for (let i = 0; i < 4; i++) g.syncBodies(); out.elsewhere = g.crowd.meshes.filter((m: any) => m.visible).length;
    // All three at once: nobody stands in anybody else.
    g.teleportPlayer(...([at(2, 14, 20)[0], 0, at(2, 14, 20)[1]] as const)); g.people.forEach((q: any) => q.follow()); g.advance(25);
    out.crowd = g.people.every((q: any) => q.waiting && Math.hypot(q.x - p.x, q.z - p.z) < 3.5 && g.people.every((o: any) => o === q || Math.hypot(o.x - q.x, o.z - q.z) > 0.7));
    out.waves = new Game(true, 'normal').people.length;
    return out;
  });
  expect(r).toEqual({ corridor: true, up: true, upstairs: true, inside: true, back: true, home: true, apart: true, stopped: true, through: true, unmoved: true, besides: true, crowd: true, walk: true, there: true, flinch: true, unhurt: true, drawn: 3, elsewhere: 0, waves: 0 });
  expect(errors).toEqual([]);
});
