import { expect, test, type Page } from '@playwright/test';

/** The survivors are heard under their subtitles: a murmur made from the letters of the line. */
async function stage(page: Page) {
  await page.goto('/?test=1&preset=low'); await page.waitForFunction(() => !!window.__game);
  await page.evaluate(() => {
    const button = document.createElement('button'); button.id = 'soundStart'; button.style.cssText = 'position:fixed;inset:0;z-index:10000';
    button.onclick = async () => {
      button.remove(); const { Game } = await import('/src/game.ts' as any), g = new Game(false, 'normal'); g.start(); g.setGodMode(true); g.zombies.length = 0;
      const log: any[] = []; g.audio.onSound = (name: string, d: number) => { if (name.startsWith('say.')) log.push({ name, d }); };
      const wait = (s: number) => new Promise((r) => setTimeout(r, s * 1000));
      const until = async (f: () => boolean, s = 8) => { for (let t = 0; t < s && !f(); t += 0.02) await wait(0.02); return f(); };
      (window as any).v = { g, log, wait, until };
    };
    document.body.appendChild(button);
  });
  await page.click('#soundStart'); await page.waitForFunction(() => !!(window as any).v, null, { timeout: 40_000 });
}

test('every voice is clean, lasts as long as its words, and keeps its own pitch', async ({ page }) => {
  await stage(page);
  const r = await page.evaluate(async () => {
    const { g, until } = (window as any).v, { VOICES, phrases } = await import('/src/voices.ts' as any), faults: string[] = [], hz: Record<string, number> = {};
    // The strongest repeat between 60 and 400 times a second.
    const pitch = (x: Float32Array, from: number, rate: number) => { let best = 0, at = 0; for (let lag = Math.floor(rate / 400); lag < rate / 60; lag++) { let s = 0, a = 0, b = 0; for (let i = 0; i < 1500; i++) { const p = x[from + i], q = x[from + i + lag]; s += p * q; a += p * p; b += q * q; } const c = s / Math.sqrt(a * b + 1e-9); if (c > best + 0.04) { best = c; at = lag; } } return at ? rate / at : 0; };
    for (const who of Object.keys(VOICES)) {
      const line = phrases('We came down the lane on the second floor. Are you leaving now? 14 more! Mm.');
      g.audio.say(who, null, line); const l = g.audio.lines.get(who);
      if (!await until(() => l.playing.length === line.length)) { faults.push(`${who} said ${l.playing.length} of ${line.length}`); continue; }
      const mid: number[] = [];
      l.playing.forEach((s: AudioBufferSourceNode, i: number) => {
        const b = s.buffer!, x = b.getChannelData(0); let peak = 0; for (const v of x) { if (!Number.isFinite(v)) { faults.push(`${who} ${i} not a number`); break; } peak = Math.max(peak, Math.abs(v)); }
        if (peak < 0.2 || peak > 0.97) faults.push(`${who} ${i} peak ${peak}`); if (Math.abs(x[0]) > 0.01 || Math.abs(x[x.length - 1]) > 0.01) faults.push(`${who} ${i} clicks`);
        if (b.duration < line[i].secs || b.duration > line[i].secs + 0.4) faults.push(`${who} ${i} lasts ${b.duration} for ${line[i].secs}`);
        if (i < 2) for (const at of [0.3, 0.45, 0.6]) mid.push(pitch(x, Math.floor(at * line[i].secs * b.sampleRate), b.sampleRate));
      });
      hz[who] = mid.sort((a, b) => a - b)[3]; g.audio.hushVoice();
    }
    return { faults, hz };
  });
  console.log('Pitch of each voice', r.hz);
  expect(r.faults).toEqual([]);
  expect(r.hz.groundskeeper).toBeLessThan(r.hz.student); expect(r.hz.student).toBeLessThan(r.hz.nurse); expect(r.hz.groundskeeper).toBeLessThan(120);
});

test('a line is heard from the one who says it, breaks off at the next, and is silent with voices at nought', async ({ page }) => {
  await stage(page);
  const r = await page.evaluate(async () => {
    const { g, log, until, wait } = (window as any).v, { Person } = await import('/src/people.ts' as any), out: any = {}, p = g.player;
    g.people = [new Person('nurse', p.x + 3, p.z, 0), new Person('groundskeeper', p.x - 2, p.z, 0)];
    const step = async (s: number) => { for (let t = 0; t < s; t += 0.05) { g.advance(0.05); await wait(0.05); } };
    await step(0.1); g.say('Ines: "Stay behind me. I will go first, and you will follow."', 6); await step(0.6);
    const first = g.audio.lines.get('nurse'); await until(() => first.playing.length > 0); out.who = [...new Set(log.map((l: any) => l.name))]; out.near = Math.abs(log[0].d - Math.hypot(g.people[0].x - p.x, g.people[0].z - p.z)) < 0.5;
    log.length = 0; g.say('Mr. Okafor: "Listen."', 3); out.over = first.over; await step(0.4); await until(() => log.length > 0); out.next = [...new Set(log.map((l: any) => l.name))];
    log.length = 0; g.say('The lights go out.', 3); await step(0.5); out.told = log.length;
    g.say('Base: "Say again, over."', 3); await until(() => log.length > 0); out.radio = log[0].name;
    g.audio.setMix(1, 1, 1, 1, 0, false); out.nought = g.audio.talk.gain.value;
    return out;
  });
  expect(r).toEqual({ who: ['say.nurse'], near: true, over: true, next: ['say.groundskeeper'], told: 0, radio: 'say.base', nought: 0 });
});

test('the setting is there, starts at 80, and an older save of the settings gets it', async ({ page }) => {
  await page.goto('/?test=1&preset=low'); await page.waitForFunction(() => !!window.__game);
  await page.evaluate(async () => { const { settings } = await import('/src/settings.ts' as any), old = { ...settings, music: 40 }; delete old.voices; localStorage.setItem('pd.settings', JSON.stringify(old)); });
  await page.reload(); await page.waitForFunction(() => !!window.__game);
  const r = await page.evaluate(async () => { const { settings } = await import('/src/settings.ts' as any); return settings; });
  expect(r.voices).toBe(80); expect(r.music).toBe(40);
});
