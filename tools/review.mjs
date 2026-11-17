// Self-review helper: node tools/review.mjs <preset> <outPrefix>
// Shoots the three review views (corridor, lit room, dark room + flashlight).
import { chromium } from '@playwright/test';
const [preset = 'low', prefix = 'docs/review'] = process.argv.slice(2);
const browser = await chromium.launch({ args: ['--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on('pageerror', (e) => console.log('[pageerror]', e.message));
page.on('console', (m) => { if (m.type() === 'error') console.log('[error]', m.text()); });
await page.goto(`http://localhost:5183/?test=1&review=1&preset=${preset}`);
await page.waitForFunction(() => window.__review);
const views = { corridor: [3.5, 20, -Math.PI / 2, 0, false], 'lit-room': [12.2, 23.4, -2.55, -0.08, true], 'dark-room': [8.6, 16.6, 0.72, -0.1, false] };
for (const [name, v] of Object.entries(views)) {
  await page.evaluate((v) => { window.__review(...v); window.__perf.draw(); }, v);
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${prefix}-${preset}-${name}.png` });
  console.log(name, JSON.stringify(await page.evaluate(() => window.__reviewDiff && window.__reviewDiff())));
}
await browser.close();
