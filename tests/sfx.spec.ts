import { expect, test, type Page } from '@playwright/test';

/** Start a silent-stage game with one player, then log every creature sound. */
async function stage(page: Page) {
  await page.goto('/?test=1&preset=low');
  await page.waitForFunction(() => !!window.__game);
  await page.evaluate(() => {
    const button = document.createElement('button');
    button.id = 'soundStart';
    button.style.cssText = 'position:fixed;inset:0;z-index:10000';
    button.onclick = async () => {
      button.remove();
      const { Game } = await import('/src/game.ts');
      const { buildStats, soundNames, soundTakes } = await import('/src/audio.ts');
      const g = new Game(false, 'normal');
      g.start();
      while (soundNames.some((n: string) => soundTakes(n).length === 0) || buildStats.left) await new Promise(r => setTimeout(r, 50));
      g.zombies.length = 0; g.player.god = true;
      const log: any[] = [];
      g.audio.onSound = (name: string, d: number, muffled: boolean, take: number) => log.push({ name, d, muffled, take, t: g.audio.ctx.currentTime });
      // Real time, so sounds end and free their voices as they do in play.
      const run = async (seconds: number, each?: () => void) => {
        let last = performance.now();
        const end = last + seconds * 1000;
        while (last < end) {
          await new Promise(r => setTimeout(r, 15));
          const now = performance.now();
          for (let left = Math.min(0.1, (now - last) / 1000); left > 0; left -= 1 / 60) { g.update(Math.min(left, 1 / 60)); each?.(); }
          last = now;
        }
      };
      (window as any).sfx = { g, log, run, buildStats, soundNames, soundTakes };
    };
    document.body.appendChild(button);
  });
  await page.click('#soundStart');
  await page.waitForFunction(() => !!(window as any).sfx, null, { timeout: 110000 });
}

test('every take is clean: level, ends, DC and pitch order', async ({ page }) => {
  await stage(page);
  const r = await page.evaluate(() => {
    const { soundNames, soundTakes, buildStats } = (window as any).sfx, faults: string[] = [];
    const bright: Record<string, number> = {};
    for (const name of soundNames) soundTakes(name).forEach((b: AudioBuffer, i: number) => {
      const x = b.getChannelData(0), n = x.length;
      let peak = 0, dc = 0, cross = 0;
      for (let k = 0; k < n; k++) { peak = Math.max(peak, Math.abs(x[k])); dc += x[k]; if (k && x[k] * x[k - 1] < 0) cross++; }
      if (!(peak > 0.3 && peak < 0.96)) faults.push(`${name} ${i} peak ${peak}`);
      if (Math.abs(dc / n) > 0.004) faults.push(`${name} ${i} dc ${dc / n}`);
      if (Math.abs(x[0]) > 0.01 || Math.abs(x[n - 1]) > 0.01) faults.push(`${name} ${i} clicks`);
      const who = name.split('.')[0];
      if (name.endsWith('.chase')) bright[who] = (bright[who] ?? 0) + cross / b.duration / 2 / soundTakes(name).length;
    });
    return { faults, bright, buildStats };
  });
  console.log('Sound bank', r.buildStats, r.bright);
  expect(r.faults).toEqual([]);
  expect(r.bright.runner).toBeGreaterThan(r.bright.walker * 1.5);
  expect(r.bright.walker).toBeGreaterThan(r.bright.brute * 1.15);
  expect(r.bright.brute).toBeGreaterThan(r.bright.boss * 1.15);
});

test('walker and runner sound off through a whole encounter', async ({ page }) => {
  test.setTimeout(240000);
  await stage(page);
  const r = await page.evaluate(async () => {
    const { g, log, run } = (window as any).sfx, p = g.player, out: any = {};
    const place = (type: string, d: number) => {
      for (let a = 0; a < 6.3; a += 0.2) {
        const x = p.x + Math.sin(a) * d, z = p.z + Math.cos(a) * d;
        if (!g.level.nav.isBlocked(x, z) && !g.sightBlocked(x, z, p.x, p.z)) return g.spawnZombie(type, x, z);
      }
      throw Error('No room');
    };
    for (const type of ['walker', 'runner', 'brute']) {
      log.length = 0;
      const z = place(type, 5), feet: string[] = [];
      z.yaw = Math.atan2(z.x - p.x, z.z - p.z); z.voiceT = 0; // facing away
      await run(1.2);
      z.yaw = Math.atan2(p.x - z.x, p.z - z.z);
      const foot = g.audio.footfall.bind(g.audio);
      g.audio.footfall = (who: any, left: boolean, drag?: number) => {
        // A planted foot is the one drawn ahead of the other, along the way the body faces.
        const reach = (leg: any) => { const v = leg.getWorldPosition(leg.position.clone()); const w = leg.localToWorld(leg.position.clone().set(0, -0.8, 0)); return (w.x - v.x) * Math.sin(who.yaw) + (w.z - v.z) * Math.cos(who.yaw); };
        who.animate(1 / 60); who.group.updateMatrixWorld(true);
        if (!drag && type !== 'walker') feet.push((left ? reach(who.legL) > reach(who.legR) : reach(who.legR) > reach(who.legL)) ? 'ok' : 'wrong');
        foot(who, left, drag);
      };
      // It is still wandering: keep it facing the player until it notices, or it can turn away again by chance.
      await run(type === 'brute' ? 7 : 5, () => { if (!z.alerted) z.yaw = Math.atan2(p.x - z.x, p.z - z.z); });
      g.audio.footfall = foot;
      p.weapon = 'pistol';
      g.hurtZombie(z, 1); await run(0.7);
      g.hurtZombie(z, 1e6, true); await run(0.8);
      out[type] = { names: log.map((l: any) => l.name), log: log.slice(), feet };
      g.zombies.length = 0;
      await run(1.5);
    }
    return out;
  });
  for (const type of ['walker', 'runner', 'brute']) {
    const names: string[] = r[type].names;
    console.log(type, names.join(' '));
    for (const mood of ['idle', 'alert', 'attack', 'hurt', 'death']) expect(names, `${type} ${mood}`).toContain(`${type}.${mood}`);
    expect(names).toEqual(expect.arrayContaining(['swish', 'flesh', 'head', 'fall']));
    expect(r[type].feet).not.toContain('wrong');
  }
  expect(r.walker.names).toEqual(expect.arrayContaining(['step.walker', 'step.drag']));
  const soles = r.runner.names.filter((n: string) => n.startsWith('step.sole'));
  expect(soles.length).toBeGreaterThan(2);
  soles.forEach((n: string, i: number) => { if (i) expect(n).not.toBe(soles[i - 1]); });
});

test('the keys jump once per charge and never on the half-health roar', async ({ page }) => {
  await stage(page);
  const r = await page.evaluate(async () => {
    const { g, log, run } = (window as any).sfx, p = g.player;
    g.teleportPlayer(33.4, 0, 10);
    const boss = g.spawnZombie('boss', 29, 10);
    boss.hp = boss.maxHp;
    g.hurtZombie(boss, boss.maxHp * 0.6);
    const half = log.map((l: any) => l.name);
    g.zombies.length = 0;
    await run(2.5); // let the first roar finish
    log.length = 0; g.zombies.push(boss);
    boss.state = 'chase'; boss.chargeCd = 0;
    await run(3.4);
    return { half, charge: log.map((l: any) => l.name) };
  });
  console.log('half health:', r.half.join(' '), '| charge:', r.charge.join(' '));
  expect(r.half).toContain('boss.roar');
  expect(r.half).not.toContain('keys');
  expect(r.charge.filter((n: string) => n === 'keys')).toHaveLength(1);
  expect(r.charge).toEqual(expect.arrayContaining(['boss.roar', 'boss.charge', 'step.boss']));
});

test('forty enemies stay inside the voice cap, two groans at a time, no repeats', async ({ page }) => {
  await stage(page);
  const r = await page.evaluate(async () => {
    const { g, log, run } = (window as any).sfx, p = g.player, types = ['walker', 'walker', 'runner', 'brute'];
    for (let i = 0; i < 40; i++) {
      const at = g.level.nav.randomNear(p.x, p.z, 16, Math.random) ?? { x: p.x + 2, z: p.z };
      g.spawnZombie(types[i % 4], at.x, at.z).state = 'chase';
    }
    let peak = 0, groans = 0;
    const spent: number[] = [], step = g.update.bind(g);
    g.update = (dt: number) => { const t = performance.now(); step(dt); spent.push(performance.now() - t); };
    await run(8, () => {
      peak = Math.max(peak, g.audio.voiceCount);
      const now = g.audio.ctx.currentTime;
      groans = Math.max(groans, g.audio.mouths.filter((m: any) => m.rank < 2 && m.end > now).length);
    });
    spent.sort((a, b) => a - b);
    const counts: Record<string, number> = {}, last: Record<string, number> = {};
    let repeats = 0;
    for (const l of log) { counts[l.name] = (counts[l.name] ?? 0) + 1; if (last[l.name] === l.take) repeats++; last[l.name] = l.take; }
    return { peak, groans, repeats, counts, cap: g.audio.voiceCap, p95: spent[Math.floor(spent.length * 0.95)] };
  });
  console.log('Crowd', r);
  expect(r.peak).toBeLessThanOrEqual(r.cap);
  expect(r.groans).toBeLessThanOrEqual(2);
  expect(r.repeats).toBe(0);
});

test('a wall muffles and halves a voice', async ({ page }) => {
  await stage(page);
  const r = await page.evaluate(() => {
    const { g } = (window as any).sfx, a = g.audio, p = g.player, z = { id: 9001, type: 'walker', x: p.x, z: p.z - 4 };
    a.setListener(p.x, p.z, 0);
    let muffled: boolean[] = [];
    a.onSound = (_: string, __: number, m: boolean) => muffled.push(m);
    a.occluded = () => false; a.speak(z, 'alert'); const open = a.mouths.at(-1).level;
    a.occluded = () => true; a.speak(z, 'death'); const shut = a.mouths.at(-1).level;
    return { muffled, open, shut };
  });
  expect(r.muffled).toEqual([false, true]);
  expect(r.shut).toBeLessThan(r.open * 0.75);
});
