// node tools/layers.mjs 5184 — run against Vite, with no concurrent benchmarks.
import { chromium } from 'playwright';

const port = process.argv[2] || '5184';
const browser = await chromium.launch({ channel: 'msedge', args: ['--ignore-gpu-blocklist'] });
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on('pageerror', console.error);
  page.on('console', m => { if (['error', 'warning'].includes(m.type())) console.error(m.text()); });
  await page.route('**/src/main.ts*', async route => {
    const response = await route.fetch();
    await route.fulfill({ response, body: await response.text() + '\nwindow.sceneTest = {renderer, game, painter};' });
  });
  await page.goto('http://localhost:' + port + '/?test&preset=low');
  await page.waitForFunction(() => window.sceneTest !== undefined);
  const report = await page.evaluate(async () => {
    const { renderer, game, painter } = window.sceneTest;
    const gl = renderer.getContext();
    const timer = gl.getExtension('EXT_disjoint_timer_query_webgl2');
    if (!timer) throw Error('GPU timing unavailable: EXT_disjoint_timer_query_webgl2 missing');
    const tick = () => new Promise(requestAnimationFrame);
    painter.profile = false; // these queries cannot nest inside whole-pass queries
    game.zombies.length = 0;
    game.teleportPlayer(-10, 0, 20);
    game.lookAt(-10, 0, 1.5);
    for (let i = 0; i < 30; i++) {
      game.spawnZombie(i % 2 ? 'runner' : 'walker', -12.5 + i % 6, 15 - Math.floor(i / 6) * 1.6);
    }
    game.phase = 'playing';
    game.update(1 / 60);
    game.player.syncCamera(0);

    const stages = {
      scene: game.scene,
      wash: painter.scene.children.find(mesh => mesh.material === painter.blit),
      underpaint: painter.layers[0].mesh,
      detail: painter.layers[1].mesh,
      contour: painter.layers[2].mesh,
    };
    let active = false;
    const queries = new Map();
    for (const [name, object] of Object.entries(stages)) {
      object.onBeforeRender = () => {
        if (!active) return;
        const query = gl.createQuery();
        queries.set(name, query);
        gl.beginQuery(timer.TIME_ELAPSED_EXT, query);
      };
      object.onAfterRender = () => { if (active) gl.endQuery(timer.TIME_ELAPSED_EXT); };
    }

    const results = {};
    for (const tier of ['low', 'medium', 'high']) {
      __perf.setPreset(tier);
      for (let i = 0; i < 10; i++) { await tick(); __perf.draw(); }
      const samples = Object.fromEntries(Object.keys(stages).map(k => [k, []]));
      for (let i = 0; i < 35; i++) {
        await tick();
        active = true;
        __perf.draw();
        active = false;
        // Contour is the final draw. Waiting for it also covers every earlier stage.
        const deadline = performance.now() + 5000;
        while (!gl.getQueryParameter(queries.get('contour'), gl.QUERY_RESULT_AVAILABLE)) {
          if (performance.now() > deadline || gl.isContextLost()) throw Error('GPU timing stalled');
          await tick();
        }
        const valid = !gl.getParameter(timer.GPU_DISJOINT_EXT);
        for (const [name, query] of queries) {
          if (valid) samples[name].push(gl.getQueryParameter(query, gl.QUERY_RESULT) / 1e6);
          gl.deleteQuery(query);
        }
        queries.clear();
      }
      if (!samples.scene.length) throw Error('All GPU timings were disjoint');
      const medianMs = {};
      for (const [name, values] of Object.entries(samples)) {
        values.sort((a, b) => a - b);
        medianMs[name] = values.length ? values[Math.floor(values.length / 2)] : null;
      }
      results[tier] = { validFrames: samples.scene.length, medianMs };
    }
    return { gpu: __perf.gpu, enemies: game.zombies.length, results };
  });
  console.log(JSON.stringify(report, null, 2));
} finally {
  await browser.close();
}
