import { test, expect, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';

/** Ines's chapter, played in parts by a bot that walks, hides, shoots and presses E as a player would. */
const rooms = (JSON.parse(readFileSync('src/ines/hospital.json', 'utf8')) as { rooms: { id: string; rect: number[] }[] }).rooms.map((r) => [r.id, ...r.rect]);
interface Way { first: string; second: string; tess: 0 | 1; fetch: 0 | 1; god: boolean }

async function play(page: Page, from: string, until: string, way: Way) {
  const errors: string[] = []; page.on('pageerror', (e) => errors.push(String(e))); page.on('console', (m) => { if (m.type() === 'error' && !/404/.test(m.text())) errors.push(m.text()); });
  await page.goto(`/?test=1&preset=low&ines=${from}`); await page.waitForFunction(() => !!(window as any).__ines, null, { timeout: 60_000 });
  await page.addScriptTag({ content: readFileSync('tests/ines-bot.js', 'utf8') });
  let state = 'on'; await page.evaluate((r) => { (window as any).B.rooms = r; }, rooms);
  const until_ = Date.now() + 150_000;
  while (Date.now() < until_ && state !== 'stuck' && state !== 'end' && state !== 'there') {
    state = await page.evaluate(([way, until]) => { const w = window as any; for (let i = 0; i < 6; i++) { const r = w.bot(60, { ...way as object, skip: true, gun: 1, creep: 1 }); if (r !== 'on') return r; if (w.__ines.story.at === until) return 'there'; } return 'on'; }, [way, until] as const);
    if (state === 'keys') await page.waitForTimeout(350);
    if (state === 'dead') await page.waitForFunction(() => { const w = window as any; return w.__ines && w.__ines !== w.B.c && w.__ines.hud.menu !== 'dead'; }, null, { timeout: 30_000 });
  }
  const end = await page.evaluate(() => { const w = window as any; return { log: w.B.log as string[], text: document.querySelector('#iMenu #iInfo')?.textContent ?? '', done: localStorage.getItem('pd.ines.done'), kept: localStorage.getItem('pd.ines') }; });
  expect(errors).toEqual([]);
  return { state, ...end };
}
test.describe.configure({ timeout: 200_000 });

test('the evening: from Tess\'s crackers to the bed in the staff room', async ({ page }) => {
  const r = await play(page, 'tray', 'greeting', { first: 'Ruel', second: 'Dely', tess: 0, fetch: 0, god: true });
  expect(r.state, r.log.join('\n')).toBe('there');
});
test('the morning: the message, the two fuses, the door code and the packet in the bay', async ({ page }) => {
  const r = await play(page, 'greeting,cora', 'dose2give', { first: 'Cora', second: 'Lito', tess: 0, fetch: 0, god: true });
  expect(r.state, r.log.join('\n')).toBe('there');
});
for (const [first, second, tess, fetch] of [['Ruel', 'Dely', 0, 0], ['Cora', 'Lito', 1, 1], ['Cora', 'Dely', 1, 0]] as const) {
  test(`the way out: ${first} and ${second}, Tess ${!tess ? 'to the back door' : fetch ? 'waits and is fetched' : 'is left in the staff room'}`, async ({ page }) => {
    const r = await play(page, `dose2give,${first.toLowerCase()}`, '', { first, second, tess, fetch, god: true });
    expect(r.state, r.log.join('\n')).toBe('end');
    expect(JSON.parse(r.done!)).toEqual({ first: first.toLowerCase(), second: second.toLowerCase(), tess: !tess || !!fetch });
    expect(r.text).toContain(!tess || fetch ? 'Tess got out with her' : 'Tess is still in the staff room'); expect(r.kept).toBeNull();
  });
}
test('it can be won with everything able to hurt her', async ({ page }) => {
  const r = await play(page, 'key,ruel,dely', '', { first: 'Ruel', second: 'Dely', tess: 0, fetch: 0, god: false });
  expect(r.state, r.log.join('\n')).toBe('end');
});
