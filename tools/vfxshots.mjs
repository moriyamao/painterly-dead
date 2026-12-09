// Dev helper: renders the VFX review frames. node tools/vfxshots.mjs <outdir> [port]
import { chromium } from '@playwright/test';
const [outDir = 'docs', port = '5288'] = process.argv.slice(2);
const browser = await chromium.launch({ args: ['--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const logs = [];
page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}`));
page.on('console', (m) => { if (m.type() === 'error') logs.push(`[error] ${m.text()}`); });
const scenes = {
  'vfx-1-gunshot': `g.teleportPlayer(-10,1.65,20); g.spawnZombie('walker',-14,20.3); g.lookAt(-14,20.3,1.5); g.attack(); g.advance(1/60);`,
  'vfx-2-kill': `g.teleportPlayer(-10,1.65,20); g.spawnZombie('walker',-13.5,20.3); for(let i=0;i<3;i++){g.lookAt(-13.5,20.3,1.3); g.attack(); g.advance(0.25);} g.advance(0.1);`,
  'vfx-3-pipe': `g.switchWeapon('pipe'); g.teleportPlayer(-10,1.65,20); g.spawnZombie('walker',-11.6,20); g.lookAt(-11.6,20,1.4); g.attack(); g.advance(0.32);`,
  'vfx-4-sparks': `g.teleportPlayer(-27,1.65,22); g.lookAt(-35.5,20,1.4); g.attack(); g.advance(1/30);`,
  'vfx-5-embers': `g.teleportPlayer(-1,1.65,25.5); g.lookAt(-4.4,25.5,1.3); g.advance(2.5);`,
  'vfx-6-boss': `g.setGodMode(true); g.completeObjectiveStep(); g.completeObjectiveStep(); g.completeObjectiveStep(); g.advance(0.5); g.setDoor('exit',true); g.teleportPlayer(32,1.65,17); const b=g.getState().zombies.find(z=>z.type==='boss'); g.lookAt(b.x,b.z,1.8); g.completeObjectiveStep(); g.advance(0.25);`,
};
for (const [name, js] of Object.entries(scenes)) {
  await page.goto(`http://localhost:${port}/?test=1&preset=medium`);
  await page.waitForFunction(() => !!window.__game);
  await page.evaluate(`(() => { const g = window.__game; g.start(); g.setGodMode(true); ${js} window.__perf.draw(); })()`);
  await page.screenshot({ path: `${outDir}/${name}.png` });
  console.log('saved', name);
}
console.log(logs.slice(0, 10).join('\n') || 'no page errors');
await browser.close();
