import { expect, test } from '@playwright/test';

/** People are read, not heard: a line moves the mouth and makes no sound of its own. */
test('nobody makes a sound by speaking, and the mouth still goes with the words', async ({ page }) => {
  await page.goto('/?test=1&preset=low'); await page.waitForFunction(() => !!window.__game);
  await page.evaluate(() => {
    const button = document.createElement('button'); button.id = 'soundStart'; button.style.cssText = 'position:fixed;inset:0;z-index:10000';
    button.onclick = async () => { button.remove(); const { Game } = await import('/src/game.ts' as any), g = new Game(false, 'normal'); g.start(); g.setGodMode(true); g.zombies.length = 0; (window as any).v = g; };
    document.body.appendChild(button);
  });
  await page.click('#soundStart'); await page.waitForFunction(() => !!(window as any).v, null, { timeout: 40_000 });
  const r = await page.evaluate(async () => {
    const g = (window as any).v, { Person } = await import('/src/people.ts' as any), p = g.player, log: string[] = [];
    g.people = [new Person('nurse', p.x + 1.5, p.z, 0), new Person('groundskeeper', p.x - 1.5, p.z, 0)];
    const c: AudioContext = g.audio.ctx, make = c.createBufferSource.bind(c); let started = 0; const running = c.state;
    // Steps, the wind and the building go on by themselves, so only what begins in the moment of speaking is counted.
    c.createBufferSource = () => { started++; return make(); }; g.audio.onSound = (name: string) => log.push(name);
    const mouths = g.people.map(() => 0), hear = (text: string) => { log.length = started = 0; g.say(text, 5); const at = started + log.length; for (let i = 0; i < 40; i++) { g.advance(0.05); g.people.forEach((k: any, n: number) => { mouths[n] = Math.max(mouths[n], k.jaw); }); } return at + log.filter((n) => n.startsWith('say.')).length; };
    const heard = [hear('Ines: "Stay behind me. I will go first, and you will follow."'), hear('Mr. Okafor: "I can hear something moving behind that wall."'), hear('Base: "Say again, over."'), hear('Woman: "Is anybody there?"')];
    return { running, heard, mouths: mouths.map((m) => m > 0.3) };
  });
  expect(r).toEqual({ running: 'running', heard: [0, 0, 0, 0], mouths: [true, true] });
});

test('the settings have no slider for voices, and a save from when they did still loads', async ({ page }) => {
  await page.goto('/?test=1&preset=low'); await page.waitForFunction(() => !!window.__game);
  await page.evaluate(async () => { const { settings } = await import('/src/settings.ts' as any); localStorage.setItem('pd.settings', JSON.stringify({ ...settings, music: 40, voices: 30 })); });
  await page.reload(); await page.waitForFunction(() => !!window.__game);
  expect(await page.evaluate(async () => (await import('/src/settings.ts' as any)).settings.music)).toBe(40);
  await expect(page.getByText('Voices', { exact: true })).toHaveCount(0);
});
