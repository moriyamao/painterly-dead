import { test, expect } from '@playwright/test';

/** Every act keeps the player busy the way the opening does, and a save from before the new jobs still loads. */
test('no act is only a walk from one end to the other, and every old checkpoint still exists', async ({ page }) => {
  await page.goto('/?test=1&preset=low'); await page.waitForFunction(() => !!window.__game);
  const r = await page.evaluate(async () => {
    const { STEPS } = await import('/src/story.ts' as string); const acts: Record<string, number> = {};
    for (const k of STEPS) acts[k.act] = (acts[k.act] ?? 0) + 1;
    return { acts, ids: STEPS.map((k: any) => k.id), twice: STEPS.length - new Set(STEPS.map((k: any) => k.id)).size };
  });
  for (const act of ['The building wakes up', 'The last bus', 'The depot', 'The harbour']) expect(r.acts[act], act).toBeGreaterThanOrEqual(7);
  expect(r.twice).toBe(0);
  for (const id of ['drop', 'card', 'cover', 'breaker', 'ward', 'valve', 'court', 'fuel', 'climb', 'refuge', 'battery', 'radio', 'hunt', 'gather', 'down', 'siege', 'final', 'run', 'depot', 'fuse', 'turned', 'gate', 'hold', 'leave', 'harbour', 'goodbye', 'beacon', 'signal', 'hulk', 'ferry', 'done']) expect(r.ids).toContain(id);
});

test('the barriers and the dock gate stand only while they should, also after a reload', async ({ page }) => {
  test.setTimeout(300_000);
  await page.goto('/?test=1&preset=low'); await page.waitForFunction(() => !!window.__game);
  await page.evaluate(() => { const g = window.__game; g.start(); g.setGodMode(true); });
  const look = () => page.evaluate(() => { const b = window.__game.walls().boxes, at = (x: number, z: number, h: number) => b.filter((k: any) => k.minX < x && k.maxX > x && k.minZ < z && k.maxZ > z && k.maxY > h).length; return [at(32, 15.8, 0.8), at(34.6, 12.6, 0.8), at(223, -10.2, 2)]; });
  const want: [string, number[]][] = [['down', [0, 0, 1]], ['brace', [0, 0, 1]], ['flash', [1, 1, 1]], ['siege', [1, 1, 1]], ['final', [0, 0, 1]], ['run', [0, 0, 1]], ['depot', [0, 0, 1]], ['dockgate', [0, 0, 1]], ['beacon', [0, 0, 0]], ['ferry', [0, 0, 0]]];
  const tied = () => page.evaluate(() => window.__game.tied());
  for (const [step, there] of want) {
    await page.evaluate((step) => { const g = window.__game; for (let i = 0; i < 90 && g.getState().objective.step !== step; i++) { g.completeObjectiveStep(); g.advance(0.1); } }, step);
    expect(await look(), step).toEqual(there);
    await page.reload(); await page.waitForFunction(() => !!window.__game); await page.click('#continueBtn'); await page.evaluate(() => { window.__game.setGodMode(true); window.__game.advance(0.1); });
    expect(await look(), `${step}, continued`).toEqual(there); expect(await tied(), step).toBe(false);
  }
});
