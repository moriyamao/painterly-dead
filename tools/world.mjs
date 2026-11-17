// Dev helper: node tools/world.mjs [preset]  -> docs/world-*.png (open-world views, drawn on demand)
import { chromium } from '@playwright/test';
const preset = process.argv[2] ?? 'medium';
const browser = await chromium.launch({ args: ['--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on('pageerror', (e) => console.log('[pageerror]', e.message));
page.on('console', (m) => { if (m.type() === 'error') console.log('[error]', m.text()); });
await page.goto(`http://localhost:5183/?test=1&preset=${preset}`);
await page.waitForFunction(() => !!window.__game && !!window.__perf);
await page.evaluate(() => { const g = window.__game; g.start(); g.setGodMode(true); g.advance(0.1); });
// [name, player x, z, look-at x, z, look-at height]
const views = [
  ['condo-street', -14, 14, 12, 22, 9],
  ['entrance', -7, 20, 2, 20, 2.2],
  ['parking', 30, -16, 8, -2, 3],
  ['gas-station', -15, 30, -30, 19, 2.5],
  ['park', 43, 20, 62, 26, 2],
  ['corridor', 4, 20, 30, 20, 1.5],
];
for (const [name, x, z, lx, lz, ly] of views) {
  await page.evaluate(([x, z, lx, lz, ly]) => { const g = window.__game; g.teleportPlayer(x, 0, z); g.lookAt(lx, lz, ly); window.__perf.draw(); }, [x, z, lx, lz, ly]);
  await page.waitForTimeout(500);
  await page.screenshot({ path: `docs/world-${name}.png` });
  console.log(name, 'ok');
}
await browser.close();
