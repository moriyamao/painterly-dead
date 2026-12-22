import { chromium } from 'playwright';

const label = process.argv[2] || 'room';
import { createServer } from 'vite';
const server = await createServer({ server: { host: '127.0.0.1', port: 5191, strictPort: true } });
await server.listen();
const browser = await chromium.launch({ channel: 'msedge', args: ['--enable-precise-memory-info'] });
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on('console', m => { if (m.type() === 'error') console.error(m.text()); });
  page.on('pageerror', e => console.error('PAGE ERROR', e.message));
  await page.route('**/src/main.ts*', async route => {
    const response = await route.fetch();
    await route.fulfill({ response, body: await response.text() + '\nwindow.__roomBench={game,painter,renderer};' });
  });
  await page.goto(`http://127.0.0.1:5191/?test=1&preset=medium`);
  await page.waitForFunction(() => window.__roomBench);
  const result = await page.evaluate(async view => {
    const { game, painter, renderer } = window.__roomBench;
    game.phase = 'playing';
    const [x,z,tx,tz,y] = ({
      shed: [59,29,68,32,2.2], pond: [57,25,52,30,0.55],
      facade: [48,49,50,58,4],
      city: [-10,20,-12,58,11], cars: [-5,2,-10,7,1.3],
    })[view] || [14,25,16,32,1.1];
    game.player.x = x;
    game.player.z = z;
    game.lookAt(tx,tz,y);
    game.player.flashlightOn = false;
    game.player.flashlight.intensity = 0;
    for (const c of game.level.ceiling) { c.light.intensity = c.base; c.mat.emissiveIntensity = 1.6; }
    for (const z of game.zombies) z.group.visible = false;
    const crowd = [];
    if (view === 'runner') {
      for (const [kind, dx] of [['walker', 0], ['runner', 1.5]]) {
        const zombie = game.spawnZombie(kind, x + dx, z + 3.5);
        zombie.yaw = Math.PI + .7;
        zombie.state = 'wander';
        zombie.walkPhase = 1;
        zombie.animate(0);
        crowd.push(zombie);
      }
    }
    game.batch.sync(crowd);
    painter.adaptive = false;
    painter.boil = false;
    painter.profile = true;
    document.querySelector('#title').classList.add('hidden');
    document.querySelector('#hud').classList.add('hidden');
    const tick = () => new Promise(requestAnimationFrame);
    for (let i = 0; i < 25; i++) { await tick(); painter.render(game.scene, game.player.camera, 1, 0); }
    const times = [], scene = [], paint = [], start = await tick();
    let previous = start;
    for (let i = 0; i < 240; i++) {
      painter.render(game.scene, game.player.camera, 1, 0);
      const now = await tick(); times.push(now - previous); previous = now;
      if (painter.timings.scene >= 0 && painter.timings.paint >= 0) {
        scene.push(painter.timings.scene); paint.push(painter.timings.paint);
      }
    }
    const median = a => a.sort((x, y) => x - y)[Math.floor(a.length / 2)];
    return { gpu: __perf.gpu, frames: times.length, fps: 240000 / (previous - start),
      frameMedianMs: median(times), sceneMedianMs: scene.length ? median(scene) : null,
      paintMedianMs: paint.length ? median(paint) : null,
      calls: renderer.info.render.calls, triangles: renderer.info.render.triangles,
      gbuffer: painter.gBufferSize, scale: painter.scale };
  }, process.argv[3]);
  await page.screenshot({ path: `docs/qa/room2-${label}.png` });
  console.log(JSON.stringify(result));
} finally { await browser.close(); await server.close(); }
