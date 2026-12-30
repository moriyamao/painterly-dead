import { test, expect, type Page } from '@playwright/test';
import fs from 'node:fs';

// Headless fps is meaningless (software GL), so these tests check the
// adaptation *logic*, preset switching and image sanity, never raw fps.
declare global { interface Window { __game: any; __perf: any } }

async function boot(page: Page, query = '?test=1') {
  const errors: string[] = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('/' + query);
  await page.waitForFunction(() => !!window.__game && !!window.__perf);
  return errors;
}

test('__perf exposes fps, strokeCount and preset', async ({ page }) => {
  await boot(page);
  const p = await page.evaluate(() => ({ fps: typeof window.__perf.fps, strokeCount: window.__perf.strokeCount, preset: window.__perf.preset, g: window.__perf.gBuffer }));
  expect(p.fps).toBe('number');
  expect(p.preset).toBe('low');
  expect(p.strokeCount).toBe(80_000);
  expect(p.g).toEqual([480, 270]);
});

test('preset stroke budgets: Low ~80k, Medium ~250k, High ~600k, Ultra 1M+, floor 60k', async ({ page }) => {
  await boot(page);
  const r = await page.evaluate(() => {
    const P = window.__perf, out: any = {};
    for (const p of ['low', 'medium', 'high', 'ultra']) out[p] = { max: P.strokeTotal(p, 1, 1), min: P.strokeTotal(p, 1, 0), half: P.strokeTotal(p, 0.5, 1) };
    return out;
  });
  expect(r.low.max).toBe(80_000);
  expect(r.medium.max).toBe(250_000);
  expect(r.high.max).toBe(600_000);
  expect(r.ultra.max).toBeGreaterThanOrEqual(1_000_000);
  for (const p of ['low', 'medium', 'high', 'ultra']) expect(r[p].min).toBe(60_000);
  expect(r.medium.half).toBe(125_000);
  expect(r.low.half).toBe(60_000);   // density can never push below the floor
});

test('adaptation rule: strokes are cut first, then the G-buffer; recovery is the reverse', async ({ page }) => {
  await boot(page);
  const r = await page.evaluate(() => {
    const a = window.__perf.adaptStep;
    return {
      steady: a({ q: 0.5, gLevel: 2 }, 50, 2),
      slow: a({ q: 0.5, gLevel: 2 }, 40, 2),
      verySlow: a({ q: 0.5, gLevel: 2 }, 22, 2),
      floorThenG: a({ q: 0, gLevel: 2 }, 40, 2),
      floorBottom: a({ q: 0, gLevel: 0 }, 10, 2),
      recoverG: a({ q: 0, gLevel: 1 }, 60, 2),
      recoverQ: a({ q: 0.2, gLevel: 2 }, 60, 2),
      capped: a({ q: 1, gLevel: 2 }, 144, 2),
    };
  });
  expect(r.steady).toEqual({ q: 0.5, gLevel: 2 });              // 45-56 fps: leave it alone
  expect(r.slow.q).toBeCloseTo(0.38); expect(r.slow.gLevel).toBe(2);
  expect(r.verySlow.q).toBeCloseTo(0.1); expect(r.verySlow.gLevel).toBe(2);   // < 30 fps: drastic cut
  expect(r.floorThenG).toEqual({ q: 0, gLevel: 1 });
  expect(r.floorBottom).toEqual({ q: 0, gLevel: 0 });
  expect(r.recoverG).toEqual({ q: 0, gLevel: 2 });
  expect(r.recoverQ.q).toBeCloseTo(0.24); expect(r.recoverQ.gLevel).toBe(2);
  expect(r.capped).toEqual({ q: 1, gLevel: 2 });
});

test('live adaptation walks the stroke count between the floor of the preset and its max', async ({ page }) => {
  await boot(page);
  const r = await page.evaluate(() => {
    const P = window.__perf;
    P.setPreset('medium'); P.setAdaptive(true);
    const start = P.strokeCount;
    const down: number[] = [];
    let s: any;
    for (let i = 0; i < 12; i++) { s = P.feedFps(38); down.push(s.strokeCount); }
    const floor = { strokes: s.strokeCount, g: s.gBuffer.slice() };
    for (let i = 0; i < 6; i++) s = P.feedFps(20);
    const bottom = { strokes: s.strokeCount, g: s.gBuffer.slice() };
    for (let i = 0; i < 40; i++) s = P.feedFps(60);
    const back = { strokes: s.strokeCount, g: s.gBuffer.slice() };
    P.setAdaptive(false);
    return { start, down, floor, bottom, back, perfPreset: P.preset, perfStrokes: P.strokeCount };
  });
  expect(r.start).toBe(250_000);
  for (let i = 1; i < r.down.length; i++) expect(r.down[i]).toBeLessThanOrEqual(r.down[i - 1]);
  expect(r.floor.strokes).toBe(140_000);
  expect(r.bottom.strokes).toBe(140_000);
  expect(r.bottom.g).toEqual([480, 270]);          // Medium keeps its picture, however slow it gets
  expect(r.back.strokes).toBe(250_000);
  expect(r.back.g).toEqual([480, 270]);
  expect(r.perfPreset).toBe('medium');
  expect(r.perfStrokes).toBe(250_000);
});

test('High keeps its paint at 55 fps, forgives one slow second, and recovers slowly', async ({ page }) => {
  await boot(page);
  const result = await page.evaluate(() => {
    const perf = window.__perf;
    perf.setPreset('high');
    perf.setAdaptive(true);
    const canvas = document.querySelector('canvas#c') as HTMLCanvasElement;
    const width = canvas.width;
    const before = perf.strokeCount;
    for (let i = 0; i < 20; i++) perf.feedFps(55);
    perf.feedFps(12); const hitch = perf.strokeCount;
    const sameWidth = width === canvas.width;
    perf.feedFps(49); const down = perf.strokeCount, ratio = canvas.width / width;
    for (let i = 0; i < 3; i++) perf.feedFps(60);
    const held = perf.strokeCount;
    for (let i = 0; i < 4; i++) perf.feedFps(60);
    return { before, hitch, down, sameWidth, held, up: perf.strokeCount, ratio };
  });
  expect(result.hitch).toBe(result.before);
  expect(result.down).toBeLessThan(result.before);
  expect(result.sameWidth).toBe(true);
  expect(result.held).toBe(result.down);
  expect(result.up).toBeGreaterThan(result.held);
  expect(result.ratio).toBeCloseTo(0.9);
});

test('no setting falls far below the one under it, with paint or without', async ({ page }) => {
  await boot(page);
  const r = await page.evaluate(() => {
    const P = window.__perf, canvas = document.querySelector('canvas#c') as HTMLCanvasElement, plain = document.getElementById('setPlain') as HTMLInputElement, out: any = {};
    for (const paint of [true, false]) for (const p of ['medium', 'high', 'ultra']) {
      plain.checked = !paint; plain.onchange!(new Event('change')); P.setPreset(p); P.setAdaptive(true); const full = canvas.width;
      for (let i = 0; i < 60; i++) P.feedFps(12);
      out[p + (paint ? '' : ' plain')] = [P.gBuffer[0], P.strokeCount, Math.round(canvas.width / full * 10) / 10];
    }
    return out;
  });
  expect(r).toEqual({ medium: [480, 140_000, 0.8], high: [480, 250_000, 0.8], ultra: [640, 500_000, 0.9], 'medium plain': [480, 250_000, 1], 'high plain': [480, 600_000, 1], 'ultra plain': [640, 1_100_000, 1] });
});

test('preset switching and the benchmark set __perf.preset / __perf.benchmark', async ({ page }) => {
  const errors = await boot(page);
  const sw = await page.evaluate(() => {
    const P = window.__perf, out: any = {};
    for (const p of ['medium', 'high', 'ultra', 'low']) { P.setPreset(p); out[p] = { preset: P.preset, strokes: P.strokeCount, sel: (document.getElementById('setPreset') as HTMLSelectElement).value }; }
    out.rec = [P.recommendPreset({ low: 60, medium: 58, high: 41, ultra: 19 }), P.recommendPreset({ low: 31, medium: 20, high: 12, ultra: 5 }), P.recommendPreset({ low: 144, medium: 144, high: 143, ultra: 120 })];
    return out;
  });
  expect(sw.medium).toEqual({ preset: 'medium', strokes: 250_000, sel: 'medium' });
  expect(sw.high).toEqual({ preset: 'high', strokes: 600_000, sel: 'high' });
  expect(sw.ultra.strokes).toBeGreaterThanOrEqual(1_000_000);
  expect(sw.low).toEqual({ preset: 'low', strokes: 80_000, sel: 'low' });
  expect(sw.rec).toEqual(['medium', 'low', 'ultra']);
  // short benchmark run: it must visit every preset and leave the recommended one active
  const b = await page.evaluate(() => window.__perf.runBenchmark(0.4));
  expect(Object.keys(b.results)).toEqual(['low', 'medium', 'high', 'ultra']);
  for (const k of Object.keys(b.results)) expect(b.results[k]).toBeGreaterThan(0);
  expect(b.running).toBe(false);
  expect(await page.evaluate(() => window.__perf.preset)).toBe(b.recommended);
  expect(await page.evaluate(() => window.__perf.benchmark.recommended)).toBe(b.recommended);
  expect(errors).toEqual([]);
});

test('no flicker: frames inside one boil step are identical, the boil itself is gentle', async ({ page }) => {
  await boot(page);
  await page.evaluate(() => { const g = window.__game; g.start(); g.killAllZombies(); g.advance(2.5); });
  for (const preset of ['low', 'medium']) {
    const d = await page.evaluate((p) => { window.__perf.setPreset(p); return window.__perf.frameDiff(); }, preset);
    expect(d.sameStep).toBeLessThan(0.01);
    expect(d.boilStep).toBeGreaterThan(0);
    expect(d.boilStep).toBeLessThan(6);
    expect(d.meanLevel).toBeGreaterThan(8);     // dark, but not black
  }
});

test('milestone screenshots are non-blank and differ from each other', async ({ page }) => {
  test.setTimeout(300_000);
  await boot(page, '?test=1&preset=medium');
  fs.mkdirSync('docs', { recursive: true });
  const shots: Record<string, Buffer> = {};
  const snap = async (name: string) => {
    await page.evaluate(() => window.__perf.draw());
    await page.waitForTimeout(400);
    shots[name] = await page.screenshot({ path: `docs/shot-${name}.png` });
    const lvl = await page.evaluate(() => window.__perf.frameDiff().meanLevel);
    expect(lvl, `${name} is not blank`).toBeGreaterThan(6);
  };
  await snap('1-title');
  await page.evaluate(() => { const g = window.__game; g.start(); g.setGodMode(true); g.advance(0.2); });
  await snap('2-corridor');
  await page.evaluate(() => { const g = window.__game; g.killAllZombies(); g.advance(2.5); g.teleportPlayer(20, 0, 20); g.spawnZombie('walker', 23.2, 20.3); g.spawnZombie('runner', 24.5, 19.4); g.lookAt(24, 20, 1.2); g.advance(0.4); });
  await snap('3-zombies');
  await page.evaluate(() => { const g = window.__game; g.killAllZombies(); g.advance(2.5); g.teleportPlayer(8.6, 0, 16.6); g.lookAt(3, 11, 1.3); g.advance(0.1); });
  await snap('4-dark-room');
  await page.evaluate(() => { const g = window.__game; for (let i = 0; i < 3; i++) g.completeObjectiveStep(); g.advance(2.5); g.teleportPlayer(31, 0, 16.5); g.lookAt(32, 9, 1.4); g.advance(0.2); });
  await snap('5-boss-lobby');
  await page.evaluate(() => { window.dispatchEvent(new KeyboardEvent('keydown', { code: 'F2' })); });
  await snap('6-plain-renderer');
  const names = Object.keys(shots);
  for (let i = 0; i < names.length; i++) for (let j = i + 1; j < names.length; j++) {
    expect(shots[names[i]].equals(shots[names[j]]), `${names[i]} vs ${names[j]}`).toBe(false);
  }
});
