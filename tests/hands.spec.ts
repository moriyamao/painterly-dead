import { test, expect, type Page } from '@playwright/test';

/** What one person gives another goes from palm to palm: nobody has it before both have reached for it. */
const gaps = (page: Page, step: string, pre: string) => page.evaluate(([, pre]) => {
  const c = (window as any).__ines, out: { apart: number; giver: number; taker: number; near: number }[] = [], V = c.camera.position.clone(), at = c.story.at; let seen: any = null, kept: any = null;
  for (let i = 0; i < 900 && c.act; i++) { c.skip(); c.update(1 / 60); }
  if (pre) (new Function('c', pre))(c);
  for (let i = 0; i < 9000 && c.story.at === at; i++) {
    const b = document.querySelectorAll<HTMLElement>('#iPick:not(.off) button'); if (b.length) b[0].click(); if (c.line && c.line.t > 0.2) c.press(); c.update(1 / 60);
    const t = c.touch; if (t && t !== seen) { seen = t; kept = null; }
    if (t && !kept && t.t >= t.at) { kept = t; const a = t.from.palm(V.clone()), z = t.to.palm(V.clone()); out.push({ apart: a.distanceTo(z), giver: a.distanceTo(t.item.position), taker: z.distanceTo(t.item.position), near: Math.hypot(t.from.x - t.to.x, t.from.z - t.to.z) }); }
    if (!c.act && i > 60) break;
  }
  return out;
}, [step, pre]);

for (const [name, step, pre, n] of [
  ['the crackers and the tray', 'tray', 'c.place(29.3,18.6,-1.57);c.story.talk("tess")', 2],
  ['the medicine and the bandage', 'dose1', 'c.give("dose");c.place(4.6,20,-2.6);c.story.talk("ruel")', 2],
  ['the crackers in the yard', 'leave,ruel,dely', 'c.place(28,34.9,0);c.play(c.story.out())', 1],
] as const) test(`hands: ${name} are given and taken by both`, async ({ page }) => {
  const errors: string[] = []; page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(`/?test=1&preset=low&ines=${step}`); await page.waitForFunction(() => !!(window as any).__ines, null, { timeout: 60_000 });
  const g = await gaps(page, step, pre); expect(g).toHaveLength(n);
  // The tray is wide, and is held at its two ends.
  for (const h of g) { expect(h.apart).toBeLessThan(0.45); expect(Math.min(h.giver, h.taker)).toBeLessThan(0.25); expect(h.near).toBeLessThan(1.5); }
  expect(errors).toEqual([]);
});
