import { expect, test, type Page } from '@playwright/test';

// Every shot goes through Game.attack(). Only the random spread is removed, on the test's own Game.
interface Shot {
  type?: 'runner' | 'walker'; pose?: 'run' | 'strike'; view?: number; dist?: number; aim?: 'head' | 'torso';
  block?: 'wall' | 'walker'; gap?: number;
}
const FRONT = 0, SIDE = Math.PI / 2, OTHER_SIDE = -Math.PI / 2, BACK = Math.PI;

async function fire(page: Page, shots: Shot[]) {
  await page.goto('/?test');
  await page.waitForFunction(() => !!window.__game);
  return page.evaluate(async (shots) => {
    const { Game } = await import('/src/game.ts');
    return shots.map(({ type = 'runner', pose = 'run', view = 0, dist = 3, aim = 'head', block, gap = 1 }) => {
      const g: any = new Game();
      g.phase = 'playing';
      g.zombies.length = 0;
      g.level.colliders.length = 0; g.level.doors.length = 0;
      g.rnd = () => 0.5; // centre of the spread range
      const z = g.spawnZombie(type, 20, 20);
      if (pose === 'strike') {
        // Let the real attack cycle tip the body: wind up next to the player, then strike.
        g.setGodMode(true);
        g.teleportPlayer(20, 0, 21.1);
        z.yaw = 0; z.state = 'chase';
        for (let i = 0; i < 120 && z.group.rotation.x < 0.3; i++) g.advance(1 / 60);
        if (z.state !== 'attack' || z.group.rotation.x < 0.3) throw Error('No strike pose');
      } else {
        z.state = 'chase'; z.walkPhase = 1; z.yaw = 0;
        z.animate(0);
      }
      z.group.updateMatrixWorld(true);
      const part = aim === 'head' ? z.head.children[0] : z.torso;
      const e = part.matrixWorld.elements, x = e[12], y = e[13], tz = e[14];
      // view 0 looks into its face
      const sx = Math.sin(z.yaw + view), sz = Math.cos(z.yaw + view);
      g.teleportPlayer(x + sx * dist, 0, tz + sz * dist);
      g.lookAt(x, tz, y);
      let blocker: any = null;
      const bx = x + sx * gap, bz = tz + sz * gap;
      if (block === 'wall') g.level.colliders.push({ minX: bx - 0.1, maxX: bx + 0.1, minY: 0, maxY: 3, minZ: bz - 0.1, maxZ: bz + 0.1 });
      if (block === 'walker') blocker = g.spawnZombie('walker', bx, bz);
      const hp = z.hp, blockerHp = blocker?.hp;
      z.hp += 100; // survive, so damage reads in full
      g.hits = g.headshots = 0;
      if (!g.attack()) throw Error('Did not fire');
      return { damage: hp + 100 - z.hp, hits: g.hits, headshots: g.headshots, blocked: blocker ? blockerHp - blocker.hp : 0 };
    });
  }, shots);
}

const HEAD = { damage: 80, hits: 1, headshots: 1, blocked: 0 };
const BODY = { damage: 40, hits: 1, headshots: 0, blocked: 0 };
const MISS = { damage: 0, hits: 0, headshots: 0, blocked: 0 };

test('runner head-centre shots are headshots during a strike, front-on and side-on', async ({ page }) => {
  const shots = [FRONT, SIDE, OTHER_SIDE].flatMap(view => [1.2, 3, 7].map(dist => ({ pose: 'strike' as const, view, dist })));
  expect(await fire(page, shots)).toEqual(shots.map(() => HEAD));
});

test('running runner headshots still work from every side', async ({ page }) => {
  const shots = [FRONT, SIDE, OTHER_SIDE, BACK].flatMap(view => [1.2, 3, 7].map(dist => ({ view, dist })));
  expect(await fire(page, shots)).toEqual(shots.map(() => HEAD));
});

test('runner torso shots stay body hits', async ({ page }) => {
  const shots: Shot[] = [
    { aim: 'torso', view: FRONT }, { aim: 'torso', view: SIDE }, { aim: 'torso', view: BACK },
    { aim: 'torso', view: FRONT, pose: 'strike' }, { aim: 'torso', view: BACK, pose: 'strike' },
  ];
  expect(await fire(page, shots)).toEqual(shots.map(() => BODY));
});

test('a wall or a nearer enemy blocks a runner headshot', async ({ page }) => {
  const poses = [{ pose: 'run' as const, view: FRONT }, { pose: 'strike' as const, view: FRONT }, { pose: 'strike' as const, view: SIDE }];
  const walls = await fire(page, poses.map(p => ({ ...p, block: 'wall' as const })));
  expect(walls).toEqual(poses.map(() => MISS));
  for (const shot of await fire(page, poses.map(p => ({ ...p, block: 'walker' as const })))) {
    expect(shot.damage).toBe(0);
    expect(shot.hits).toBe(1);
    expect(shot.blocked).toBeGreaterThan(0);
  }
});

test('the head hitbox is runner-only: a side-on walker strike is unchanged', async ({ page }) => {
  expect(await fire(page, [{ type: 'walker', pose: 'strike', view: SIDE }])).toEqual([MISS]);
});
