// Deterministic aiming bot. Exercise navigation, reload and hit detection, bypass survival and ammo scarcity.
import { chromium } from 'playwright';
const browser = await chromium.launch({channel:'msedge'});
try {
  const page = await browser.newPage();
  page.on('pageerror', console.error);
  page.on('console', m => { if (['error','warning'].includes(m.type())) console.log(m.text()); });
  await page.goto('http://localhost:' + (process.argv[2] || 5184) + '/?test');
  await page.waitForFunction(() => window.__game);
  const result = await page.evaluate(async () => {
    const { Game } = await import('/src/game.ts');
    const g = new Game(true);
    g.phase = 'playing';
    const p = g.player;
    p.god = true; p.reserve = 999;
    let last = 0, kills = 0;
    for (let i=0; i<60*900 && g.phase==='playing'; i++) {
      if (g.upgradePending) g.chooseUpgrade(0);
      if (g.kills !== kills) { kills=g.kills; last=g.time; }
      if (g.time-last>60) break;
      if (!p.fireCd && !p.reloadT) {
        let nearest=null, d=25;
        for (const z of g.zombies) {
          const dist=Math.hypot(z.x-p.x,z.z-p.z);
          if (z.hp>0 && dist<d && !g.sightBlocked(p.x,p.z,z.x,z.z)) { nearest=z; d=dist; }
        }
        if (nearest) {
          g.lookAt(nearest.x,nearest.z,1.65*nearest.scale);
          g.attack();
        } else p.yaw+=0.01;
      }
      g.update(1/60);
    }
    return {phase:g.phase,waves:g.director.completed, ...g.stats(), survivors:g.getState().zombies.filter(z=>z.hp>0)};
  });
  console.log(result);
  if (result.phase!=='won') process.exitCode=1;
} finally { await browser.close(); }

