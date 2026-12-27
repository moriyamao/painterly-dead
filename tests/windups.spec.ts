import { expect, test, type Page } from '@playwright/test';

async function boot(page: Page) {
  const errors: string[] = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('/?test=1&preset=low');
  await page.waitForFunction(() => !!window.__game);
  // An empty flat world with the player at (20, 20), and one of them `dist` ahead, about to begin this blow.
  await page.evaluate(async () => {
    const { Game } = await import('/src/game.ts' as string), { JAW } = await import('/src/zombies.ts' as string);
    const g: any = new Game();
    const hold = (z: any) => [z.upper.rotation.x, z.upper.rotation.y, z.head.rotation.x, z.upper.position.y, z.upper.position.z, z.group.rotation.x,
      ...(z.limbs.length ? z.limbs.flatMap((l: any) => [l.foot.getWorldPosition(l.foot.position.clone()).y, l.knee.rotation.x]).concat(z.pose[JAW]) : [z.armL.rotation.x, z.armR.rotation.x, z.armR.rotation.z, z.foreL.rotation.x, z.foreR.rotation.x])];
    (window as any).blow = (type: string, state: string, dist: number, hz: number, secs: number, odd: boolean) => {
      for (const list of [g.zombies, g.pickups, g.people, g.level.colliders, g.level.doors, g.moves.bile.globs]) list.length = 0;
      g.level.nav.doorAt.fill(-1); g.level.nav.blocked.fill(0); g.level.nav.pieced = false; g.moves.stop(); g.moves.bile.clear(); g.phase = 'playing';
      Object.assign(g.player, { health: 100, dead: false, god: false, keys: {}, vx: 0, vz: 0, dodgeT: 0, damageFlash: 0 }); g.teleportPlayer(20, 0, 20); g.lookAt(20, 10, 1.65);
      let z = g.spawnZombie(type, 20, 20 - dist); if (!!(z.id % 2) !== odd) { g.zombies.length = 0; z = g.spawnZombie(type, 20, 20 - dist); }
      const still = () => Object.assign(z, { state: 'stagger', staggerT: 9, chargeCd: 99, slamCd: 99, screamCd: 99, dragCd: 99, cool: 99, flinch: 0 });
      z.yaw = 0; z.speed = 0; for (let i = 0; i < hz; i++) { still(); if (!z.limbs.length) z.state = 'wander', z.wanderT = 99, z.sightT = 9, z.visible = false; g.update(1 / hz); }
      g.player.health = 100; g.player.damageFlash = 0; z.tx = 20; z.tz = 20; z.heardT = 0; z.sightT = 0; z.visible = true; z.lostT = 0; z.loose = true; z.yaw = 0; z.around = 1;
      z.state = state; z.stateT = 0; z.path = null; if (state === 'attack') { z.windingUp = true; z.attackT = g.stats[type]; }
      if (state === 'drag') { z.phase = 2; z.whipZ = z.hook = 0; }
      z.group.updateMatrixWorld(true); const rest = hold(z), poses: number[][] = [], hits: [number, number][] = [], fired: number[] = []; let hp = g.player.health, called = false;
      for (let i = 1; i <= Math.round(secs * hz); i++) {
        g.update(1 / hz); z.group.updateMatrixWorld(true); poses.push(hold(z).map((v, k) => v - rest[k]));
        if (g.player.health < hp - 0.01) hits.push([i / hz, Math.round((hp - g.player.health) * 100) / 100]); hp = g.player.health = 100;
        if (!called && state === 'scream' && z.state !== 'scream') { called = true; fired.push(i / hz); }
        if (!called && state === 'spit' && g.moves.bile.globs.length) { called = true; fired.push(i / hz); }
      }
      return { hits, fired, poses };
    };
    g.stats = Object.fromEntries(Object.entries((await import('/src/zombies.ts' as string)).Z_STATS).map(([k, v]: any) => [k, v.windup]));
  });
  return errors;
}

/** Measured before the wind-ups were redrawn (the dog's was made longer afterwards, so that it can be seen coming): seconds from the start of the blow to the hit at 30 and at 60 steps a second, and what it takes. */
const BLOWS: [type: string, state: string, dist: number, wind: number, at30: number, at60: number, damage: number][] = [
  ['walker', 'attack', 1.2, 0.4, 0.4, 0.4, 6.75], ['runner', 'attack', 1.15, 0.4, 0.4, 0.4, 5], ['brute', 'attack', 1.2, 0.6, 0.6, 0.6, 30],
  ['boss', 'attack', 1.4, 0.5, 0.5, 0.5, 12.6], ['boss', 'telegraph', 4, 1.2, 43 / 30, 86 / 60, 35], ['screamer', 'attack', 1.15, 0.5, 0.5, 0.5, 7],
  ['hulk', 'swing', 2, 0.8, 25 / 30, 0.8, 32], ['hulk', 'slam', 3, 1.1, 43 / 30, 86 / 60, 30], ['hulk', 'telegraph', 4.5, 0.9, 38 / 30, 73 / 60, 36], ['hulk', 'drag', 5, 0.8, 1.1, 65 / 60, 12],
  ['listener', 'crouch', 2.6, 0.7, 29 / 30, 58 / 60, 20], ['bilge', 'attack', 1.25, 0.6, 0.6, 0.6, 11.7], ['bilge', 'spit', 5, 1.15, 50 / 30, 99 / 60, 12],
  ['drowned', 'swing', 1.7, 0.85, 26 / 30, 0.85, 24], ['dog', 'crouch', 3, 0.85, 34 / 30, 66 / 60, 14],
];
const far = (a: number[], b: number[]) => Math.max(...a.map((v, i) => Math.abs(v - b[i])));

for (const hz of [30, 60]) test(`every blow is drawn back first, and lands when and as hard as it always did, at ${hz} steps a second`, async ({ page }) => {
  const errors = await boot(page);
  for (const odd of [true, false]) for (const [type, state, dist, wind, at30, at60, damage] of BLOWS) {
    const at = hz === 30 ? at30 : at60, name = `${type} ${state} ${odd}`;
    const r = await page.evaluate(([type, state, dist, hz, secs, odd]) => (window as any).blow(type, state, dist, hz, secs, odd), [type, state, dist, hz, at + 0.05, odd] as const);
    expect(r.hits.length, name).toBe(1); expect(r.hits[0][0], name).toBeCloseTo(at, 5); expect(r.hits[0][1], name).toBeCloseTo(damage, 2);
    const pose = (t: number) => r.poses[Math.round(t * hz) - 1] as number[], rest = pose(at).map(() => 0);
    expect(far(pose(wind * 0.7), rest), `${name}: the pull-back`).toBeGreaterThan(0.4);
    expect(far(pose(at), pose(wind * 0.7)), `${name}: the strike`).toBeGreaterThan(0.4);
  }
  expect(errors).toEqual([]);
});

for (const hz of [30, 60]) test(`a blow is still in the air at four fifths, and through at the hit, at ${hz} steps a second`, async ({ page }) => {
  await boot(page);
  for (const [type, state, dist, wind] of BLOWS.filter((b) => b[1] === 'attack' || b[1] === 'swing')) {
    const r = await page.evaluate(([type, state, dist, hz, secs]) => (window as any).blow(type, state, dist, hz, secs, true), [type, state, dist, hz, wind + 0.07] as const);
    const pose = (t: number) => r.poses[Math.min(r.poses.length, Math.ceil(t * hz - 1e-6)) - 1] as number[], after = wind + 1.9 / 30, way = far(pose(wind * 0.68), pose(after));
    if (type !== 'walker') expect(far(pose(wind * 0.6), r.poses[Math.floor(wind * 0.79 * hz) - 1]), type).toBeLessThan(way * 0.45);
    expect(far(pose(wind), pose(after)), type).toBeLessThan(way * 0.45);
  }
});

test('the call takes as long as it did, folded up first and then thrown back', async ({ page }) => {
  await boot(page);
  for (const hz of [30, 60]) {
    const r = await page.evaluate((hz) => (window as any).blow('screamer', 'scream', 6, hz, 1.4, true), hz);
    expect(r.fired[0]).toBeCloseTo(1.3, 5); expect(r.hits).toEqual([]);
    expect(r.poses[Math.round(0.25 * hz)][0]).toBeGreaterThan(0.2); expect(r.poses[Math.round(0.9 * hz)][0]).toBeLessThan(-0.2);
  }
});
