// Windows desktop QA. Uses only a fresh Edge profile and closes it on completion.
import { chromium } from 'playwright';
import { strict as assert } from 'node:assert';
import { setTimeout as delay } from 'node:timers/promises';
const browser = await chromium.launch({ channel: 'msedge', headless: false });
try {
  const context = await browser.newContext({ viewport: null });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', error => { console.error(error); errors.push(error.message); });
  page.on('console', m => { if (['warning','error'].includes(m.type())) errors.push(m.text()); });
  await page.goto('http://localhost:' + (process.argv[2] || 5184) + '/?preset=low');
  const phase = state => page.waitForFunction(s => window.__game?.getState().phase === s, state, { timeout: 30000, polling:100 });
  await phase('title');
  await page.click('#startBtn');
  await phase('playing');
  const background = await context.newPage();
  await background.bringToFront();
  await phase('paused');
  await page.bringToFront();
  await phase('paused');
  console.log('Tab switch paused');
  await page.click('#resumeBtn');
  await phase('playing');
  const client = await context.newCDPSession(page);
  const { windowId } = await client.send('Browser.getWindowForTarget');
  async function change(windowState) {
    await client.send('Browser.setWindowBounds', { windowId, bounds: { windowState } });
    const deadline = Date.now() + 10000;
    for (;;) {
      const { bounds } = await client.send('Browser.getWindowBounds', { windowId });
      if (bounds.windowState === windowState) return;
      if (Date.now() > deadline) assert.equal(bounds.windowState, windowState);
      await delay(100);
    }
  }
  await change('minimized');
  // A minimized window can throttle or freeze its own timers. Poll from Node.
  for (let i = 0; i < 30; i++) {
    if (await page.evaluate(() => window.__game.getState().phase === 'paused')) break;
    await delay(100);
  }
  console.log('Minimized', await page.evaluate(() => ({
    hidden: document.hidden, focused: document.hasFocus(), phase: window.__game.getState().phase,
  })));
  assert.equal(await page.evaluate(() => window.__game.getState().phase), 'paused');
  await change('normal');
  await page.bringToFront();
  await phase('paused');
  console.log('Minimize paused');
  await page.click('#resumeBtn');
  await phase('playing');
  await page.reload();
  await phase('title');
  console.log('Mid-game reload returned to title');
  assert.deepEqual(errors, []);
} finally { await browser.close(); }

