// Run with the dev server on port 5184. Use real wall time, a fixed 720p
// framebuffer, and a moving crowd. Query object creation stays off the hot path.
import { chromium } from 'playwright';
const seconds = Number(process.argv[2] || 300);
const adaptive = process.argv.includes('--adaptive');
const tiers = process.argv.slice(3).filter(v => v !== '--adaptive');
const browser = await chromium.launch({channel: 'msedge', args: ['--enable-precise-memory-info', '--ignore-gpu-blocklist']});
try {
  for (const tier of tiers.length ? tiers : ['low', 'high']) {
    const page = await browser.newPage({viewport: {width:1280, height:720}});
    page.on('pageerror', e => console.error(e));
    page.on('console', m => { if (m.type() !== 'debug') console.log(m.text().slice(0, 1000)); });
    await page.route('**/@vite/client', route => route.fulfill({contentType:'text/javascript',body:''}));
    const source = await (await page.request.get('http://localhost:5184/src/game.ts')).text();
    const three = source.match(/['"]([^'"]*\/three\.js[^'"]*)['"]/)[1];
    await page.route('**/src/main.ts*', route => route.fulfill({contentType:'text/javascript', body:`
      import { Game } from '/src/game.ts';
      import { Painter } from '/src/painter.ts';
      import { UI } from '/src/ui.ts';
      import { quality } from '/src/quality.ts';
      import { WebGLRenderer } from '${three}';
      const renderer = new WebGLRenderer({canvas: document.querySelector('#c'), antialias:false});
      renderer.setSize(1280,720,false);
      renderer.shadowMap.autoUpdate=false;
      const game = new Game(), painter = new Painter(renderer), ui = new UI();
      painter.setPreset(new URLSearchParams(location.search).get('preset'));
      painter.adaptive=false;
      const gl=renderer.getContext(), ext=gl.getExtension('WEBGL_debug_renderer_info');
      window.__perf = {gpu:ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : 'unknown', draw(){
        ui.showPhase(game.phase,game);
        painter.render(game.scene,game.player.camera,0,0);
        ui.update(game,painter,60);
      }};
      window.stress={renderer,game,painter,quality,ui};
    `}));
    await page.goto('http://localhost:5184/?test&preset='+tier);
    await page.waitForFunction(() => window.stress);
    await page.evaluate(() => {
      const {game:g, quality:q} = window.stress;
      g.zombies.length = 0;
      g.setGodMode(true);
      g.start();
      g.teleportPlayer(-10,0,20);
      g.lookAt(-10,0,1.5);
      for (let i=0; i<q.enemyCap; i++) {
        const z = g.spawnZombie(i%5===0 ? 'brute' : i%2 ? 'runner' : 'walker', -12.5+i%6, 15-Math.floor(i/6)*1.5);
        z.yaw = Math.atan2(g.player.x-z.x,g.player.z-z.z);
        z.investigate(-10,20);
      }
      g.update(1/60);
      g.batch?.sync(g.zombies);
      __perf.draw();
    });
    if (!adaptive) await page.screenshot({path:'stress-'+tier+'.png'});
    const result = await page.evaluate(async ({seconds,adaptive}) => {
      const {game:g, painter:p, renderer:r, quality:q, ui} = window.stress;
      const tick = () => new Promise(requestAnimationFrame);
      const samples = new Float32Array(seconds*240);
      let prev = await tick(), frames = 0, over = 0, calls = 0, tris = 0, sim = 0, events = 0;
      const start = prev, initial = performance.memory?.usedJSHeapSize;
      p.adaptive = adaptive;
      let peak = initial, last = 0, windowStart = start, windowFrames = 0;
      while (prev-start < seconds*1000) {
        const now = await tick(), ms = now-prev;
        prev = now;
        sim += Math.min(ms, 50)/1000;
        while (sim >= 1/60) {
          g.update(1/60);
          sim -= 1/60;
          if (++events%6===0) {
            const v = g.vfx;
            v.blood(-10,1.4,18,0,-1);
            v.impact(-9,1.2,18,0,1,1);
            v.tracer(-9.8,1.4,19.8,-10,1.4,18);
            v.sparkle(-11,1,18);
            v.splinters(-11,0.5,18);
            v.generatorSparks(-9,17);
            v.flash.visible = true;
          }
        }
        if (g.phase !== 'playing' || g.zombies.length !== q.enemyCap) throw Error('Invalid crowd or phase');
        g.batch.sync(g.zombies);
        p.render(g.scene,g.player.camera,now/1000,0.4);
        ui.update(g,p,1000/ms);
        calls += r.info.render.calls;
        tris += r.info.render.triangles;
        if (ms>33.34) over++;
        samples[frames++] = ms;
        peak = Math.max(peak,performance.memory?.usedJSHeapSize);
        if (adaptive && now-windowStart >= 1000) {
          const fps = 1000*(frames-windowFrames)/(now-windowStart);
          p.adapt(fps);
          console.log([Math.round((now-start)/1000),fps.toFixed(2),p.scale,p.strokeCount].join(' '));
          windowFrames = frames;
          windowStart = now;
        }
        if (now-start-last>=60000) {
          last = now-start;
          console.log([p.preset,Math.round(last/1000),frames,performance.memory?.usedJSHeapSize].join(' '));
        }
      }
      const end = performance.memory?.usedJSHeapSize;
      const times = samples.subarray(0,frames).sort();
      return {tier:p.preset,gpu:__perf.gpu,adaptive,scale:p.scale,strokes:p.strokeCount,enemies:g.zombies.length,frames,over,
        seconds:(prev-start)/1000,ms:(prev-start)/frames,fps:1000*frames/(prev-start),
        p95:times[Math.floor(frames*0.95)],draws:calls/frames,triangles:tris/frames,
        textures:r.info.memory.textures,initial,peak,end,delta:end-initial};
    },{seconds,adaptive});
    console.log(JSON.stringify(result));
    await page.close();
  }
} finally { await browser.close(); }
