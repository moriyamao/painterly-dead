// Dev helper: node tools/shot.mjs <outfile> "<url query>" "<js to eval before the shot>" [waitMs]
// Requires the dev server on :5183 (npx vite --port 5183).
import { chromium } from '@playwright/test';

const [out = 'shot.png', query = '', script = '', wait = '1500'] = process.argv.slice(2);
const browser = await chromium.launch({ args: ['--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const logs = [];
page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') logs.push(`[${m.type()}] ${m.text()}`); });
page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}`));
await page.goto(`http://localhost:5183/${query}`);
await page.waitForTimeout(800);
if (script) console.log('eval:', JSON.stringify(await page.evaluate(script)));
await page.waitForTimeout(Number(wait));
await page.screenshot({ path: out });
console.log(logs.slice(0, 20).join('\n') || 'no console errors');
await browser.close();
