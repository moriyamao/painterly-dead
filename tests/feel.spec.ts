import { expect, test } from '@playwright/test';

test('movement, wall slide, upgrade stacking and both weapon kills', async ({ page }) => {
  await page.goto('/?test');
  await page.waitForFunction(() => !!window.__game);
  const result = await page.evaluate(async () => {
    const { Player } = await import('/src/player.ts');
    const { collideCircle } = await import('/src/physics.ts');
    const { upgrades } = await import('/src/progression.ts');
    const { Game } = await import('/src/game.ts');
    function travel(diagonal: boolean, wall = false) {
      const p = new Player();
      p.x = p.z = p.yaw = 0;
      p.keys = { KeyW: true, KeyD: diagonal };
      const boxes = wall ? [{ minX: 1, maxX: 1.1, minY: 0, maxY: 2, minZ: -20, maxZ: 20 }] : [];
      for (let i = 0; i < 60; i++) p.update(1/60, (x: number, z: number, r: number, out: any) => collideCircle(x,z,r,boxes,[],out));
      return { distance: Math.hypot(p.x,p.z), x:p.x, z:p.z };
    }
    const player = new Player();
    for (let i = 0; i < 2; i++) for (const upgrade of upgrades) upgrade.apply(player);
    function duel(weapon: 'pipe' | 'pistol') {
      const g = new Game();
      g.phase = 'playing';
      g.zombies.length = 0;
      g.teleportPlayer(20,0,20);
      const x = weapon === 'pipe' ? 21.5 : 24;
      const enemy = g.spawnZombie('walker', x, 20);
      g.switchWeapon(weapon);
      const hp = [];
      let initial = -1;
      for (let i = 0; i < 4 && enemy.hp > 0; i++) {
        g.lookAt(enemy.x, enemy.z, 1);
        if (!g.attack()) throw Error('Unexpected cooldown');
        if (!i) initial = enemy.hp;
        g.advance(weapon === 'pipe' ? 0.65 : 0.25);
        hp.push(enemy.hp);
      }
      return { initial, hp, kills: g.kills };
    }
    return { straight: travel(false), diagonal: travel(true), slide: travel(true,true),
      stats: [player.damageScale, player.reloadTime, player.maxHealth, player.regen, player.magSize, player.speedScale],
      pistol: duel('pistol'), pipe: duel('pipe') };
  });
  expect(result.straight.distance).toBeGreaterThan(4);
  expect(result.diagonal.distance).toBeCloseTo(result.straight.distance, 5);
  expect(result.slide.x).toBeCloseTo(0.65, 4);
  expect(result.slide.z).toBeCloseTo(result.diagonal.z, 4);
  [1.44, 2.2 * 0.85 ** 2, 150, 15 * 1.25 ** 2, 20, 1.21].forEach((v,i) => expect(result.stats[i]).toBeCloseTo(v));
  expect(result.pistol).toEqual({ initial:60, hp:[60,20,0], kills:1 });
  expect(result.pipe).toEqual({ initial:100, hp:[75,50,25,0], kills:1 });
});

test('lethal damage stops pickups and holding use away from a door earns no progress', async ({ page }) => {
  await page.goto('/?test');
  const result = await page.evaluate(async () => {
    const { Game } = await import('/src/game.ts');
    const g = new Game();
    g.phase = 'playing';
    g.zombies.length = 0;
    g.player.boards = 1;
    g.interactPress();
    g.advance(3.1);
    const door = g.level.doors.find((d: any) => !d.locked && !d.isExit);
    g.teleportPlayer(door.x - 0.7, 0, door.z);
    g.lookAt(door.x, door.z);
    g.advance(0.1);
    const early = door.barricaded;
    g.advance(3);
    const kit = g.pickups.find((item: any) => item.type === 'health');
    g.teleportPlayer(kit.x, 0, kit.z);
    g.spawnZombie('walker',kit.x,kit.z).update = () => g.damagePlayer(150);
    g.update(1/60);
    return { early, barricaded:door.barricaded, hp:g.player.health, taken:kit.taken };
  });
  expect(result).toEqual({ early:false, barricaded:true, hp:0, taken:false });
});

