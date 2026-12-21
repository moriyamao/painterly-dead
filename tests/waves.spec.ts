import { expect, test, type Page } from '@playwright/test';

async function runWaves(page: Page, waves: number) {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('/?test=1&preset=low');
  await page.waitForFunction(() => !!window.__game);
  await page.evaluate(async () => {
    const { Game } = await import('/src/game.ts');
    const { quality, tiers } = await import('/src/quality.ts');
    Object.assign(quality, tiers.low);
    const game = new Game(true, 'normal');
    (window as any).simulation = { game, cap: tiers.low.enemyCap };
    if (game.audio.ctx) throw Error('Audio started before input');
    const button = document.createElement('button');
    button.id = 'simulationStart';
    button.style.cssText = 'position:fixed;inset:0;z-index:10000';
    button.onclick = () => { game.start(); button.remove(); };
    document.body.appendChild(button);
  });
  await page.click('#simulationStart');
  const result = await page.evaluate(target => {
    const { game: g, cap } = (window as any).simulation;
    const p = g.player, director = g.director;
    p.god = true;
    const spawn = g.spawnZombie.bind(g);
    let spawned = 0, peak = 0, minDistance = Infinity, clearAt = Infinity;
    const timings: number[] = [];
    const point = { x: 0, z: 0 };
    g.spawnZombie = (type: string, x: number, z: number) => {
      const zombie = spawn(type, x, z);
      spawned++;
      const dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz);
      minDistance = Math.min(minDistance, d);
      const half = Math.atan(Math.tan(p.camera.fov * Math.PI / 360) * p.camera.aspect);
      if (-(dx * Math.sin(p.yaw) + dz * Math.cos(p.yaw)) / d > Math.cos(half)) throw Error('Spawn in view');
      g.collide(x, z, zombie.radius, point);
      if (point.x !== x || point.z !== z || g.level.nav.isBlocked(x, z)) throw Error('Spawn overlaps a wall');
      return zombie;
    };
    // Keep every cohort alive until the cap or the end of the spawn queue.
    // Scripted damage then clears it through the normal death/kill path.
    for (let frame = 0; frame < 60 * 600 && director.completed < target; frame++) {
      if (g.upgradePending) g.chooseUpgrade(0);
      const start = performance.now();
      g.update(1 / 60);
      const elapsed = performance.now() - start;
      let alive = 0;
      for (const z of g.zombies) if (z.state !== 'dead') alive++;
      peak = Math.max(peak, alive);
      if (alive > cap) throw Error('Cap exceeded');
      if (alive === cap) timings.push(elapsed);
      if (alive && (alive === cap || !director.remaining) && !isFinite(clearAt)) clearAt = frame + 180;
      if (frame === clearAt) {
        g.killAllZombies();
        clearAt = Infinity;
        p.yaw += 0.63;
      }
      if (g.audio.voiceCount > g.audio.voiceCap) throw Error('Audio cap exceeded');
    }
    timings.sort((a, b) => a - b);
    const summary = {
      completed: director.completed, spawned, kills: g.kills, minDistance, cap, peak,
      voices: g.audio.peakVoices, voiceCap: g.audio.voiceCap,
      ticksAtCap: timings.length, p95SimulationMs: timings[Math.floor(timings.length * 0.95)],
      finished: director.finished,
    };
    g.audio.dispose();
    return summary;
  }, waves);
  console.log('Wave simulation', result);
  expect(errors).toEqual([]);
  expect(result.completed).toBe(waves);
  expect(result.kills).toBe(result.spawned);
  expect(result.minDistance).toBeGreaterThanOrEqual(8.99);
  expect(result.voices).toBeGreaterThan(0);
  expect(result.voices).toBeLessThanOrEqual(result.voiceCap);
  if (waves === 10) {
    expect(result.finished).toBe(true);
    expect(result.peak).toBe(result.cap);
    expect(result.p95SimulationMs).toBeLessThan(1000 / 60);
  }
}

test('smoke: boot and clear two waves', async ({ page }) => runWaves(page, 2));
test('ten waves respect collision, view, population and voice limits', async ({ page }) => runWaves(page, 10));

test('facing inward at a corner asks the player to turn before spawning', async ({ page }) => {
  await page.goto('/?test=1&preset=low');
  const result = await page.evaluate(async () => {
    const { Game } = await import('/src/game.ts');
    const g = new Game(true, 'normal');
    const p = g.player;
    p.x = p.z = -37.5;
    p.camera.aspect = 16 / 9;
    p.camera.fov = 90;
    p.yaw = -3 * Math.PI / 4;
    for (let i = 0; i < 180; i++) g.director.update(1 / 60, g, 30, 1);
    const blocked = g.zombies.length;
    p.yaw += Math.PI;
    for (let i = 0; i < 60; i++) g.director.update(1 / 60, g, 30, 1);
    return { blocked, hint: g.message, after: g.zombies.length };
  });
  expect(result.blocked).toBe(0);
  expect(result.hint).toContain('Turn around');
  expect(result.after).toBeGreaterThan(0);
});
