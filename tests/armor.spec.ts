import { expect, test, type Page } from '@playwright/test';

async function boot(page: Page) {
  const errors: string[] = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('/?test=1&preset=low');
  await page.waitForFunction(() => !!window.__game);
  await page.evaluate(async () => {
    const w = window as any, { Game } = await import('/src/game.ts' as string); Object.assign(w, await import('/src/monsters/armor.ts' as string));
    w.up = (await import('/src/story.ts' as string)).up; w.CITY = (await import('/src/floors.ts' as string)).CITY;
    let one: any = null;
    /** An empty flat world with the player at (20, 20), a soldier, looking at -z. */
    w.yard = () => {
      const g = one ??= new Game();
      for (const z of g.zombies) g.scene.remove(z.group);
      for (const list of [g.zombies, g.pickups, g.people, g.level.colliders, g.level.doors, g.moves.fires, g.moves.flasks]) list.length = 0;
      g.level.nav.doorAt.fill(-1); g.level.nav.blocked.fill(0); g.level.nav.pieced = false; g.moves.stop(); g.phase = 'playing'; g.boss = g.onArmorHalf = g.onArmorDown = null; g.kills = 0; g.bossDead = false;
      Object.assign(g.player, { soldier: true, weapon: 'm16', rifleMag: 30, rifleReserve: 60, mag: 12, reserve: 24, grenades: 2, bottles: 2, burst: 0, fireCd: 0, reloadT: 0, swingT: 0, dodgeT: 0, dodgeCd: 0, stamina: 100, exhausted: false, health: 100, maxHealth: 100, dead: false, god: false, keys: {}, vx: 0, vz: 0, act: null, hasShotgun: false, recoil: 0 });
      g.teleportPlayer(20, 0, 20); g.lookAt(20, 10, 1.65); return g;
    };
    /** Him, `dist` ahead and rooted to the spot. `off` is how far he has turned away from the player. */
    w.him = (g: any, dist: number, off = 0) => { const z = g.spawnZombie('armor', 20, 20 - dist); z.yaw = off; z.state = 'chase'; z.speed = 0; z.chargeCd = 99; z.cool = 99; g.boss = z; return z; };
    w.run = (g: any, secs: number, hz = 60, each?: (t: number) => void) => { for (let i = 0; i < Math.round(secs * hz); i++) { each?.(i / hz); g.update(1 / hz); } };
  });
  return errors;
}

test('from the front everything rings off him, and six blows within two seconds stagger him', async ({ page }) => {
  const errors = await boot(page);
  const r = await page.evaluate(() => {
    const { yard, him, run } = window as any, out: any = { lost: {} };
    for (const how of ['pistol', 'm16', 'knife', 'shotgun', 'axe', 'kick']) for (const off of [0, 1.7]) {
      const g = yard(), z = him(g, how === 'pistol' || how === 'm16' ? 5 : 1.4, off), p = g.player; g.setGodMode(true); z.think0 = 1; let blood = 0, spark = 0; const v = g.vfx, b0 = v.blood, i0 = v.impact; v.blood = (...a: any[]) => { blood++; b0.apply(v, a); }; v.impact = (...a: any[]) => { spark++; i0.apply(v, a); };
      if (how === 'shotgun') Object.assign(p, { hasShotgun: true, tube: 5 }); if (how === 'axe') p.hasAxe = true;
      if (how === 'kick') g.moves.kick(); else { p.weapon = how; g.lookAt(z.x, z.z, 1.6); g.attack(); }
      run(g, 0.9, 60, () => { z.yaw = off; }); v.blood = b0; v.impact = i0;
      out.lost[`${how} ${off}`] = [z.maxHp - z.hp, blood, spark > 0];
    }
    const blows = (n: number, gap: number, state = 'chase') => { const g = yard(), z = him(g, 5); g.setGodMode(true); run(g, 0.1); z.state = state; z.stateT = 0; let t = -1, len = 0; for (let i = 0; i < n; i++) { g.hurtZombie(z, 40, false, 'pistol'); if (z.state === 'reel' && t < 0) t = i + 1; if (z.state !== 'reel') run(g, gap); } while (z.state === 'reel' && len < 3) { g.update(1 / 60); len += 1 / 60; } return [t, Math.round(len * 100) / 100, z.maxHp - z.hp]; };
    out.quick = blows(6, 0.3); out.five = blows(5, 0.1); out.slow = blows(9, 0.45); out.bash = blows(6, 0.1, 'bash');
    // Not again at once.
    { const g = yard(), z = him(g, 5); g.setGodMode(true); run(g, 0.1); let n = 0; for (let i = 0; i < 40; i++) { const was = z.state; g.hurtZombie(z, 40, false, 'm16'); if (was !== 'reel' && z.state === 'reel') n++; run(g, 0.1); } out.often = n; }
    return out;
  });
  for (const [k, v] of Object.entries(r.lost)) expect(v, k).toEqual([0, 0, true]);
  expect(r.quick).toEqual([6, 0.8, 0]); expect(r.bash).toEqual([6, 0.8, 0]); expect(r.five[0]).toBe(-1); expect(r.slow[0]).toBe(-1); expect(r.often).toBeLessThanOrEqual(2);
  expect(errors).toEqual([]);
});

test('his back bleeds, and the straps count double', async ({ page }) => {
  const errors = await boot(page);
  const r = await page.evaluate(() => {
    const { yard, him, run, PLATE } = window as any, out: any = {};
    const shoot = (off: number, y: number, dx = 0, weapon = 'pistol') => { const g = yard(), z = him(g, 5, off); g.setGodMode(true); run(g, 0.4, 60, () => { z.yaw = off; }); z.yaw = off; g.player.weapon = weapon; g.player.recoil = 0; g.player.moving = false; g.rnd = () => 0.5; z.settle(); g.lookAt(z.x + dx, z.z, y); const hp = z.hp; g.attack(); return hp - z.hp; };
    // where the straps cross, and beside them
    { const g = yard(), z = him(g, 5, Math.PI); run(g, 0.4, 60, () => { z.yaw = Math.PI; }); z.settle(); const v = z.gear.straps[0].getWorldPosition(z.gear.straps[0].position.clone()); out.y = v.y; }
    out.cross = shoot(Math.PI, out.y); out.low = shoot(Math.PI, 1.0); out.head = shoot(Math.PI, 2.35); out.rifle = shoot(Math.PI, 1.0, 0, 'm16');
    out.just = shoot(PLATE.back + 0.05, 1.0); out.notyet = shoot(PLATE.back - 0.05, 1.0);
    { const g = yard(), z = him(g, 1.3, Math.PI); g.player.weapon = 'knife'; g.attack(); run(g, 0.4, 60, () => { z.yaw = Math.PI; }); out.knife = z.maxHp - z.hp; }
    // Nobody comes up behind him and ends it with one hand.
    { const g = yard(), z = him(g, 1.2, Math.PI); z.state = 'wander'; z.wanderT = 99; z.sightT = 9; z.visible = false; out.target = g.moves.sneakTarget(null); out.down = g.moves.takedown(z); out.alive = z.hp === z.maxHp; }
    return out;
  });
  expect(r.low).toBe(40); expect(r.cross).toBe(80); expect(r.head).toBe(40); expect(r.rifle).toBeCloseTo(21.6, 3);
  expect(r.just).toBeGreaterThanOrEqual(40); expect(r.notyet).toBe(0); expect(r.knife).toBe(68);
  expect(r).toMatchObject({ target: null, down: false, alive: true });
  expect(errors).toEqual([]);
});

test('a grenade and a fire bottle hurt from any side, and he turns to where it went off', async ({ page }) => {
  const errors = await boot(page);
  const r = await page.evaluate(() => {
    const { yard, him, run } = window as any, out: any = {};
    const off = (z: any, x: number, y: number) => Math.abs(Math.atan2(Math.sin(Math.atan2(x - z.x, y - z.z) - z.yaw), Math.cos(Math.atan2(x - z.x, y - z.z) - z.yaw)));
    { const g = yard(), z = him(g, 6); g.lookAt(20, 14, 1.4); g.moves.grenade(); run(g, 1.2); out.front = z.maxHp - z.hp; }
    { const g = yard(), z = him(g, 7), x = 20.6, y = 10.6; g.moves.detonate({ x, y: 0.1, z: y }); const s = z.state; run(g, 0.9); out.behind = [z.maxHp - z.hp, s, off(z, x, y), off(z, 20, 20)]; g.lookAt(20, 13, 1.1); g.player.recoil = 0; const hp = z.hp; g.attack(); out.open = hp - z.hp; run(g, 0.9); out.then = z.state; }
    { const g = yard(), z = him(g, 7), x = 20, y = 11.6; g.moves.smash(x, 0.1, y); run(g, 0.9); out.fire = [off(z, x, y), z.state]; run(g, 3); out.burnt = z.maxHp - z.hp; }
    return out;
  });
  expect(r.front).toBeGreaterThan(120); expect(r.behind[0]).toBeGreaterThan(50); expect(r.behind[1]).toBe('heed'); expect(r.behind[2]).toBeLessThan(0.1); expect(r.behind[3]).toBeGreaterThan(2);
  expect(r.open).toBeGreaterThan(20); expect(r.then).not.toBe('heed'); expect(r.fire[0]).toBeLessThan(0.1); expect(r.burnt).toBeGreaterThan(15);
  expect(errors).toEqual([]);
});

for (const hz of [30, 60]) test(`every blow is seen coming, hurts whoever stays, and misses whoever moves, at ${hz} steps a second`, async ({ page }) => {
  const errors = await boot(page);
  const r = await page.evaluate((hz) => {
    const { yard, him, BASH, WILD, CHARGE } = window as any;
    /** One blow. Gives when it landed, what it took, and how long he showed it. `move` steers the player. */
    const blow = (state: string, dist: number, secs: number, move?: (g: any, z: any) => void) => {
      const g = yard(), z = him(g, dist); if (state === 'wild') { z.phase = 2; z.spawnedAdds = true; z.gear.held = false; z.gear.fly = { x: 14, y: 1, z: 14, tx: 14, tz: 14, ry: 0, t: 1 }; }
      for (let i = 0; i < hz / 2; i++) { g.update(1 / hz); z.x = 20; z.z = 20 - dist; z.yaw = 0; } g.player.health = 100; z.state = state; z.stateT = 0; z.path = null;
      let at = -1, tell = 0, lost = 0; const seen: string[] = [], arm = z.armL.rotation.x; let far = 0;
      for (let i = 1; i <= Math.round(secs * hz); i++) { move?.(g, z); g.update(1 / hz); if (z.state === state) { tell = i / hz; far = Math.max(far, Math.abs(z.armL.rotation.x - arm) + Math.abs(z.upper.rotation.y) + Math.abs(z.upper.rotation.x)); } if (seen.at(-1) !== z.state) seen.push(z.state); if (at < 0 && g.player.health < 100) { at = i / hz; lost = 100 - g.player.health; } }
      return { at, lost, tell, seen, far };
    };
    const keys = (k: any, from = 0, to = 9) => (g: any, z: any) => { const t = z.state === 'bash' || z.state === 'wild' || z.state === 'brace' ? z.stateT : 9; g.player.keys = t >= from && t < to ? k : t < 9 ? {} : g.player.keys; };
    return {
      bash: blow('bash', 1.8, 1.2), bashBack: blow('bash', 1.8, 1.2, keys({ KeyS: true }, 0.35)), bashSide: blow('bash', 1.8, 1.2, keys({ KeyD: true }, 0.35)), bashDodge: blow('bash', 1.8, 1.2, (g, z) => { if (z.state === 'bash' && z.stateT > 0.78 && g.player.dodgeT <= 0) { g.player.dodgeCd = 0; g.player.stamina = 100; g.player.startDodge(); } }),
      wild: blow('wild', 1.8, 1.1), wildBack: blow('wild', 1.8, 1.1, keys({ KeyS: true }, 0.25)),
      rush: blow('brace', 7, 2.4), rushSide: blow('brace', 7, 2.4, keys({ KeyD: true }, 0.75)), T: [BASH.windup, WILD.windup, CHARGE.windup],
    };
  }, hz);
  const step = 1 / hz + 1e-6;
  expect(Math.abs(r.bash.at - 0.9)).toBeLessThan(step); expect(r.bash.lost).toBeCloseTo(30, 3); expect(Math.abs(r.wild.at - 0.8)).toBeLessThan(step); expect(r.wild.lost).toBeCloseTo(34, 3);
  expect(r.rush.tell).toBeGreaterThan(1.1 - 2 * step); expect(r.rush.tell).toBeLessThan(1.1 + step); expect(r.rush.at).toBeGreaterThan(1.5); expect(r.rush.at).toBeLessThan(2); expect(r.rush.lost).toBeCloseTo(36, 3); expect(r.rush.seen).toEqual(expect.arrayContaining(['brace', 'rush', 'spent']));
  for (const k of ['bash', 'wild', 'rush'] as const) expect(r[k].far, `${k}: drawn back`).toBeGreaterThan(0.8);
  for (const k of ['bashBack', 'bashSide', 'bashDodge', 'wildBack', 'rushSide'] as const) expect(r[k].lost, k).toBe(0);
  expect(errors).toEqual([]);
});

test('he runs into a wall and is stuck there with his back open, or runs past and is slow to turn', async ({ page }) => {
  const errors = await boot(page);
  const r = await page.evaluate(() => {
    const { yard, him, run } = window as any, out: any = {};
    const go = (wall: any, hz = 60) => {
      const g = yard(), z = him(g, 7); g.setGodMode(true); if (wall) { g.level.colliders.push(wall); g.level.nav.build(g.level.colliders, []); } run(g, 0.3, hz); z.x = 20; z.z = 13; z.yaw = 0; z.state = 'brace'; z.stateT = 0;
      const seen: Record<string, number> = {}; let hit = 0, open = 0;
      for (let i = 0; i < 5 * hz; i++) { if (z.state === 'brace' && z.stateT > 0.95) g.player.keys = { KeyD: true }; else if (z.state !== 'rush') g.player.keys = {}; const s = z.state; g.update(1 / hz); if (s === 'stuck' || s === 'spent') { g.teleportPlayer(z.x - Math.sin(z.yaw) * 4, 0, z.z - Math.cos(z.yaw) * 4); g.lookAt(z.x, z.z, 1.5); if (!hit) { open = z.hp; g.player.recoil = 0; g.player.weapon = 'pistol'; g.player.fireCd = 0; g.attack(); hit = open - z.hp; } } seen[s] = (seen[s] ?? 0) + 1 / hz; if (s === 'stuck' || s === 'spent') { if (z.state === 'chase') break; } }
      return { seen, hit, z: z.z, x: z.x };
    };
    out.wall = go({ minX: 15, maxX: 25, minY: 0, maxY: 3, minZ: 21, maxZ: 21.4 }); out.table = go({ minX: 19, maxX: 21, minY: 0, maxY: 0.8, minZ: 19, maxZ: 20 }); out.free = go(null); out.wall30 = go({ minX: 15, maxX: 25, minY: 0, maxY: 3, minZ: 21, maxZ: 21.4 }, 30);
    return out;
  });
  for (const k of ['wall', 'table', 'wall30']) { expect(r[k].seen.stuck, k).toBeCloseTo(1.8, 1); expect(r[k].hit, k).toBeGreaterThanOrEqual(40); }
  expect(r.wall.z).toBeLessThan(20.55); expect(r.table.z).toBeLessThan(18.55); expect(r.wall.z).toBeCloseTo(r.wall30.z, 1);
  expect(r.free.seen.stuck).toBeUndefined(); expect(r.free.seen.spent).toBeGreaterThan(0.8); expect(r.free.hit).toBeGreaterThanOrEqual(40); expect(r.free.z).toBeGreaterThan(22);
  expect(errors).toEqual([]);
});

test('half dead he throws the shield away, and then he swings himself round', async ({ page }) => {
  const errors = await boot(page);
  const r = await page.evaluate(() => {
    const { yard, him, run } = window as any, out: any = {}; const g = yard(), z = him(g, 1.9); g.setGodMode(true); let half = 0, down = 0; g.onArmorHalf = () => half++; g.onArmorDown = () => down++;
    run(g, 0.3); const slow = z.pace; z.speed = 1.75; const calm = z.pace; z.speed = 0;
    g.hurtZombie(z, z.maxHp / 2 - 5, false, 'grenade'); run(g, 0.1); out.notyet = [half, z.gear.held]; g.hurtZombie(z, 10, false, 'grenade'); g.hurtZombie(z, 10, false, 'grenade'); run(g, 0.1); out.shed = z.state; run(g, 1.7); out.after = [half, z.gear.held, z.phase]; z.speed = 1.75; out.faster = z.pace / calm; z.speed = 0; void slow;
    // It lies flat on the ground, and stays there while he moves.
    const at = () => { z.settle(); const v = z.gear.shield.getWorldPosition(z.gear.shield.position.clone()); return [v.x, v.y, v.z]; }; run(g, 0.5); const a = at(); z.yaw += 1.3; z.x += 0.8; run(g, 1 / 60); const b = at(); out.lies = [a[1], Math.hypot(a[0] - b[0], a[2] - b[2])];
    // Front plates still hold.
    z.x = 20; z.z = 15; z.yaw = 0; run(g, 1 / 60); const hp = z.hp; g.hurtZombie(z, 40, false, 'pistol'); out.front = hp - z.hp;
    // The swing leaves his back to whoever stepped away from it.
    z.x = 20; z.z = 18.1; z.yaw = 0; z.state = 'wild'; z.stateT = 0; let open = 0; for (let i = 0; i < 180; i++) { if (z.state === 'wild' && z.stateT > 0.3) g.player.keys = { KeyS: true }; else g.player.keys = {}; g.update(1 / 60); const off = Math.abs(Math.atan2(Math.sin(Math.atan2(g.player.x - z.x, g.player.z - z.z) - z.yaw), Math.cos(Math.atan2(g.player.x - z.x, g.player.z - z.z) - z.yaw))); if (off > 110 * Math.PI / 180) open += 1 / 60; } out.open = open;
    z.yaw = Math.PI; g.hurtZombie(z, 1e6); out.dead = [z.state, down, g.bossDead, g.phase]; run(g, 5); out.stays = g.zombies.includes(z); g.killAllZombies();
    return out;
  });
  expect(r.notyet).toEqual([0, true]); expect(r.shed).toBe('shed'); expect(r.after).toEqual([1, false, 2]); expect(r.faster).toBeGreaterThan(1.15);
  expect(r.lies[0]).toBeLessThan(0.2); expect(r.lies[1]).toBeLessThan(0.05); expect(r.front).toBe(0); expect(r.open).toBeGreaterThan(0.6);
  expect(r.dead).toEqual(['dead', 1, false, 'playing']); expect(r.stays).toBe(true); expect(errors).toEqual([]);
});

test('somebody who stays at his back is swept off it, and somebody who steps away gets another look at it', async ({ page }) => {
  const errors = await boot(page);
  const r = await page.evaluate(() => {
    const { yard, him, FLANK } = window as any;
    const stay = (two: boolean, leave: boolean, hz: number) => {
      const g = yard(), z = him(g, 1.9, Math.PI), p = g.player; z.cool = 0; if (two) { z.phase = 2; z.spawnedAdds = true; z.gear.held = false; z.gear.fly = { x: 14, y: 1, z: 14, tx: 14, tz: 14, ry: 0, t: 1 }; }
      let tell = 0, at = -1, lost = 0, open = 0, spun = false;
      for (let i = 1; i <= 4 * hz && !spun; i++) {
        const s = z.state; if (s === 'chase') z.yaw = Math.PI; p.keys = leave && (s === 'bash' || s === 'wild') && z.stateT > 0.35 ? { KeyS: true } : {}; g.update(1 / hz);
        if (z.state === 'bash' || z.state === 'wild') tell += 1 / hz; if (at < 0 && p.health < 100) { at = i / hz; lost = 100 - p.health; }
        const off = Math.abs(Math.atan2(Math.sin(Math.atan2(p.x - z.x, p.z - z.z) - z.yaw), Math.cos(Math.atan2(p.x - z.x, p.z - z.z) - z.yaw))); if (z.state === 'spent' && z.gear.spin <= 0 && off > 1.95) open += 1 / hz; if (s === 'spent' && z.state === 'chase') spun = true;
      }
      return { tell, at, lost, open, spun };
    };
    return { time: FLANK.time, shield: stay(false, false, 60), slow: stay(false, false, 30), club: stay(true, false, 60), away: stay(false, true, 60), away2: stay(true, true, 60) };
  });
  for (const k of ['shield', 'slow'] as const) { expect(r[k].lost, k).toBeCloseTo(30, 3); expect(r[k].tell, k).toBeGreaterThan(0.8); expect(r[k].at, k).toBeGreaterThan(r.time + 0.9); expect(r[k].at, k).toBeLessThan(2.3); }
  expect(r.club.lost).toBeCloseTo(34, 3); expect(r.club.tell).toBeGreaterThan(0.7);
  for (const k of ['away', 'away2'] as const) { expect(r[k].lost, k).toBe(0); expect(r[k].spun, k).toBe(true); expect(r[k].open, k).toBeGreaterThan(0.5); }
  expect(errors).toEqual([]);
});

test('dead, he lies where he fell until the player has gone', async ({ page }) => {
  const errors = await boot(page);
  const r = await page.evaluate(() => {
    const { yard, him, run } = window as any, g = yard(), z = him(g, 3, Math.PI); run(g, 0.5); g.hurtZombie(z, 1e6); const at = [z.x, z.z, z.state]; run(g, 40, 30); const then = [z.x, z.z, z.state], here = g.zombies.includes(z);
    g.teleportPlayer(60, 0, 60); run(g, 1); return { at, then, here, gone: !g.zombies.includes(z), score: g.kills };
  });
  expect(r.at[2]).toBe('dead'); expect(r.then[2]).toBe('dead'); expect(Math.hypot(r.at[0] - r.then[0], r.at[1] - r.then[1])).toBeLessThan(0.01); expect(r.here).toBe(true); expect(r.gone).toBe(true); expect(r.score).toBe(1);
  expect(errors).toEqual([]);
});

/** The field clinic as it is in the story, and nobody in it but the two of them. */
async function clinic(page: Page) { const errors = await boot(page); await page.addScriptTag({ path: 'tests/armor-bot.js' }); await page.evaluate(async () => { (window as any).Game = (await import('/src/game.ts' as string)).Game; }); return errors; }
const inside = `(g, z) => g.level.colliders.some((b) => b.minY <= 1.5 && b.maxY >= 0.3 && z.x > b.minX - 0.05 && z.x < b.maxX + 0.05 && z.z > b.minZ - 0.05 && z.z < b.maxZ + 0.05)`;

test('in the clinic he gets to wherever the player is, and into no wall', async ({ page }) => {
  const errors = await clinic(page); test.setTimeout(120_000);
  const r = await page.evaluate((inside) => {
    const w = window as any, bad = (0, eval)(inside), { g, z, p } = w.clinic(w.Game, w.up, w.CITY); p.god = true; const out: any[] = []; let within = 0;
    for (const [x, y] of [[112, 47], [104, 38], [131, 40], [131, 57], [121, 57], [104, 56], [126, 47], [111, 37], [112, 56], [120, 38], [102, 47], [130, 48]]) {
      const q = w.up(w.CITY, x, y), s = g.level.nav.randomNear(q.x, q.z, 1.5, () => 0.5) ?? q; g.teleportPlayer(s.x, 0, s.z); z.investigate(s.x, s.z); let t = 0, d = 99, turns = 0;
      while (t < 40 && d > 2.3) { g.player.health = 100; const yaw = z.yaw; g.update(1 / 30); t += 1 / 30; d = Math.hypot(z.x - p.x, z.z - p.z); if (bad(g, z)) within++; turns = Math.max(turns, z.state === 'spent' ? 0 : Math.abs(Math.atan2(Math.sin(z.yaw - yaw), Math.cos(z.yaw - yaw))) * 30); }
      out.push({ at: [x, y], t: Math.round(t * 10) / 10, d: Math.round(d * 10) / 10, turns });
    }
    return { out, within };
  }, inside);
  expect(r.within).toBe(0); for (const o of r.out) { expect(o.d, `${o.at}`).toBeLessThan(2.4); expect(o.turns, `${o.at}: he turns like a heavy man`).toBeLessThan(5.1); }
  expect(errors).toEqual([]);
});

for (const [hz, seed] of [[60, 5], [30, 6]]) test(`a careful player beats him in the clinic, but not quickly, at ${hz} steps a second`, async ({ page }) => {
  const errors = await clinic(page); test.setTimeout(150_000);
  const r = await page.evaluate(([hz, seed, inside]) => { const w = window as any, bad = (0, eval)(inside as string), c = w.clinic(w.Game, w.up, w.CITY); let within = 0; const f = w.fight(c, seed, hz, 200, () => { if (bad(c.g, c.z)) within++; }); return { ...f, within }; }, [hz, seed, inside] as const);
  expect(r.dead, JSON.stringify(r)).toBe(true); expect(r.within).toBe(0); expect(r.time).toBeGreaterThan(30); expect(r.time).toBeLessThan(180); expect(r.half).toBeGreaterThan(8);
  expect(errors).toEqual([]);
});
