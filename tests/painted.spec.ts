import { test, expect, type Page } from '@playwright/test';

declare global { interface Window { __game: any; __perf: any } }

async function boot(page: Page, query = '?test=1&preset=medium') {
  const errors: string[] = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('/' + query);
  await page.waitForFunction(() => !!window.__game && !!window.__perf);
  return errors;
}
/** Tick the box as a player would, and draw until every texture is painted. */
const paint = (page: Page, on: boolean) => page.evaluate((on) => {
  const box = document.getElementById('setPainted') as HTMLInputElement; box.checked = on; box.oninput!(new Event('input'));
  let frames = 0; do { window.__perf.draw(); frames++; } while (window.__perf.painting && frames < 5000);
  return { frames, painting: window.__perf.painting, g: window.__perf.gBuffer.slice(), strokes: window.__perf.strokeCount };
}, on);

test('Painted is off at first, can be switched while playing, is kept, and gives the old look back', async ({ page }) => {
  const errors = await boot(page);
  const look = () => page.evaluate(() => {
    const c = document.querySelector('canvas#c') as HTMLCanvasElement, o = document.createElement('canvas'); o.width = 160; o.height = 90;
    window.__perf.draw(); const x = o.getContext('2d')!; x.drawImage(c, 0, 0, 160, 90); return Array.from(x.getImageData(0, 0, 160, 90).data);
  });
  const apart = (a: number[], b: number[]) => a.reduce((s, v, i) => s + Math.abs(v - b[i]), 0) / a.length;
  await page.evaluate(() => {
    const boil = document.getElementById('setBoil') as HTMLInputElement; boil.checked = false; boil.oninput!(new Event('input'));
    const g = window.__game; g.start(); g.killAllZombies(); g.advance(2.5); g.teleportPlayer(6, 0, 20); g.lookAt(30, 20, 1.4);
  });
  expect(await page.evaluate(() => (document.getElementById('setPainted') as HTMLInputElement).checked)).toBe(false);
  const before = await look();
  const on = await paint(page, true);
  expect(on.painting).toBe(false); expect(on.frames).toBeGreaterThan(3);      // spread over frames, not one long stop
  expect(on.g).toEqual([960, 540]); expect(on.strokes).toBe(70_000);
  const after = await look();
  expect(apart(before, after)).toBeGreaterThan(2);
  const off = await paint(page, false);
  expect(off.g).toEqual([480, 270]); expect(off.strokes).toBe(250_000); expect(off.frames).toBe(1);
  expect(apart(before, await look())).toBeLessThan(0.5);
  expect((await paint(page, true)).frames).toBe(1);                            // painted once, then only hung up again
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('pd.settings')!).painted)).toBe(true);
  await page.reload(); await page.waitForFunction(() => !!window.__perf);
  expect(await page.evaluate(() => (document.getElementById('setPainted') as HTMLInputElement).checked)).toBe(true);
  expect(errors).toEqual([]);
});

test('settings saved before there was a Painted look are kept', async ({ page }) => {
  await boot(page);
  await page.evaluate(async () => { const { settings } = await import('/src/settings.ts' as string), old: any = { ...settings, music: 40 }; delete old.painted; localStorage.setItem('pd.settings', JSON.stringify(old)); });
  await page.reload(); await page.waitForFunction(() => !!window.__perf);
  expect(await page.evaluate(() => [(document.getElementById('setMusic') as HTMLInputElement).value, (document.getElementById('setPainted') as HTMLInputElement).checked])).toEqual(['40', false]);
});

test('Painted trades sharpness for speed, never below its floor, and does not flicker', async ({ page }) => {
  const errors = await boot(page);
  await page.evaluate(() => { const g = window.__game; g.start(); g.killAllZombies(); g.advance(2.5); });
  await paint(page, true);
  const r = await page.evaluate(() => {
    const P = window.__perf, out: any = {};
    for (const p of ['low', 'medium', 'high', 'ultra']) {
      P.setPreset(p); P.setAdaptive(true); const best = P.gBuffer[0];
      for (let i = 0; i < 40; i++) P.feedFps(12); const worst = P.gBuffer[0];
      for (let i = 0; i < 40; i++) P.feedFps(60);
      out[p] = [best, worst, P.gBuffer[0]];
    }
    P.setAdaptive(false); P.setPreset('medium'); out.diff = P.frameDiff(); return out;
  });
  expect([r.low, r.medium, r.high, r.ultra]).toEqual([[640, 480, 640], [960, 640, 960], [1280, 960, 1280], [1280, 960, 1280]]);
  expect(r.diff.sameStep).toBeLessThan(0.01); expect(r.diff.boilStep).toBeLessThan(6); expect(r.diff.meanLevel).toBeGreaterThan(8);
  expect(errors).toEqual([]);
});
