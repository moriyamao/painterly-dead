import { expect, type Page } from '@playwright/test';

/** What `tools` puts in the page. Points are in the drawing's own metres, as in docs/design. */
declare global { interface Window { T: any; __ines: any } }
export const STEPS = ['tray', 'bites', 'dose1', 'night', 'turn1', 'sleep', 'greeting', 'fuses', 'dose2', 'bites2', 'dose2give', 'tess', 'key', 'leave', 'laundry'];

function tools() {
  const OX = 40, OZ = -46, w = window as any;
  const code = (type: string, c: string) => window.dispatchEvent(new KeyboardEvent(type, { code: c, key: c, bubbles: true, cancelable: true }));
  const T: any = w.T = { lit: new Set<number>(),
    /** Frames go by. Stops early once `f` holds and tells after how many; -1 if it never did. */
    until(f: ((c: any) => unknown) | null, max = 1200) { for (let i = 0; i < max; i++) { const c = w.__ines; if (f?.(c)) return i; c.update(1 / 60); } return f?.(w.__ines) ? max : -1; },
    step(n: number) { T.until(null, n); },
    down(c: string) { if (!w.__ines.keys[c]) code('keydown', c); }, up(c: string) { code('keyup', c); }, tap(c: string) { code('keydown', c); code('keyup', c); },
    /** Lets a scene play. Answers what is asked; unless told to `read`, it skips. */
    settle(o: { first?: string; second?: string; tess?: number; read?: boolean } = {}, max = 1200) {
      return T.until((c: any) => {
        if (!c.act || c.hud.menu === 'end') return true; if (c.hud.menu) c.hud.close();
        const b = [...document.querySelectorAll<HTMLButtonElement>('#iPick:not(.off) button')];
        if (b.length) { const q = document.querySelector('#iPick h3')!.textContent!, i = /Tess/.test(q) ? o.tess ?? 0 : b.findIndex((e) => [o.first, o.second].some((n) => n && e.querySelector('b')!.textContent!.toLowerCase().includes(n))); b[Math.max(0, i)].click(); }
        else if (!o.read && c.frozen) c.skip(); return false;
      }, max);
    },
    place(x: number, z: number, yaw = 0) { w.__ines.place(x, z, yaw); w.__ines.update(1 / 60); },
    where() { const m = w.__ines.me; return { x: m.x - OX, z: m.z - OZ }; },
    room(x: number, z: number) { return T.plan.roomAt(x, z)?.id ?? ''; },
    /** Presses E on something, if that is what is offered. */
    use(id: string) { const c = w.__ines; c.find(); if (c.near?.id !== id) return `offered ${c.near?.id}`; if (!c.near.hold) { T.tap('KeyE'); return ''; } const d = c.near.hold; T.down('KeyE'); T.step(Math.ceil(d * 60) + 3); T.up('KeyE'); return ''; },
    /** Turns to a thing by its name from where she stands and presses E on it. */
    useAt(id: string) { const c = w.__ines, s = c.spots.find((q: any) => q.id === id) ?? c.loot.find((q: any) => q.id === id) ?? c.hosp.doors.find((q: any) => q.id === id) ?? c.hides.find((q: any) => 'hide' + q.id === id); c.cam.yaw = Math.atan2(s.x - c.me.x, s.z - c.me.z); return T.use(id); },
    hunt(x: number, z: number, mode = 'patrol', yaw = 0) { w.__ines.hunter.put(x + OX, z + OZ, mode, yaw); }, quiet() { w.__ines.hunter.off(); w.__ines.foes = []; },
    noise(x: number, z: number, r: number) { w.__ines.noise(x + OX, z + OZ, r); },
    door(id: string) { const d = w.__ines.hosp.door(id); return { lock: d.lock, open: d.open }; }, open(id: string, on = true) { const c = w.__ines, d = c.hosp.door(id); d.lock = ''; d.open = on; d.openAmt = on ? 1 : 0; c.hosp.touch(); },
    text(id: string) { return document.getElementById(id)?.textContent ?? ''; },
    lights() { let n = 0; w.__ines.scene.traverse((o: any) => { if (o.isLight) n++; }); return n; },
    clear() { const c = w.__ines; c.bag.fill(null); c.box.fill(null); c.loaded = 0; },
    /** Everything of one kind: in the pockets, in the locker and lying about. */
    all(id: string) { const c = w.__ines, n = (l: any[]) => l.reduce((a, s) => a + (s && (s.item ?? s.id) === id ? s.n : 0), 0); return n(c.bag) + n(c.box) + n(c.loot); },
    /** Aims over the shoulder at something, `y` metres up, and shoots once. */
    shoot(at: () => { x: number; z: number }, y: number) {
      const c = w.__ines, turn = () => { const p = c.camera.position, q = at(); c.cam.yaw = Math.atan2(q.x - p.x, q.z - p.z); c.cam.pitch = Math.atan2(y - p.y, Math.hypot(q.x - p.x, q.z - p.z)); };
      for (let i = 0; i < 40; i++) { c.hold('aim', true); turn(); c.update(1 / 60); } turn(); c.fire = true; c.update(1 / 60); c.hold('aim', false);
    },
    /** Which rooms somebody has been in while time went by, and for how much of it they were walking. */
    follow(who: (c: any) => { x: number; z: number }, secs: number, each?: (c: any) => void) { const c = w.__ines, been = new Set<string>(); let went = 0; for (let i = 0; i < secs * 60; i++) { const a = who(c), x = a.x, z = a.z; each?.(c); c.update(1 / 60); const b = who(c); if (Math.hypot(b.x - x, b.z - z) > 0.004) went++; been.add(T.room(b.x, b.z)); } return { been: [...been].filter(Boolean), walking: went / (secs * 60) }; },
    screen: (c: any) => ({ x: c.hunter.x, z: c.hunter.zz }),
  };

  // ---- plays on foot, with the keys ------------------------------------------------------------
  let path: any = null, i = 0, key = '', think = 0, wait = 0, flee: any = null;
  const pass = (c: any, d: any) => { const inside = T.room(c.me.x, c.me.z) === d.room; return d.open ? 0 : d.lock === '' || (d.lock === 'bolt' && inside) || (d.lock === 'key' && c.count(d.room === 'A' ? 'greenkey' : 'seckey')) || (d.lock === 'code' && c.flags.has('note')) ? 0.6 : Infinity; };
  /** One frame on the way to `g`, using it on arrival. */
  T.toward = (g: any) => {
    const c = w.__ines, m = c.me, face = (x: number, z: number) => { c.cam.yaw = Math.atan2(x - m.x, z - m.z); }; let walk = true; wait--;
    const d = Math.hypot(g.x - m.x, g.z - m.z), k = g.id + Math.round(g.x * 2) + ',' + Math.round(g.z * 2); let to = g;
    if (g.x > OX) {   // the laundry is a room without doors
      if (k !== key || !path || --think <= 0) { key = k; think = 60; i = 0; path = c.grid.path(m.x, m.z, g.x, g.z, (n: number) => pass(c, c.hosp.doors[n])); }
      if (path && d > 0.9) { while (i < path.length - 1 && Math.hypot(path[i].x - m.x, path[i].z - m.z) < 0.28) i++; if (i < path.length - 1 || Math.hypot(path[i].x - m.x, path[i].z - m.z) > 0.3) to = path[i]; }
    }
    face(to.x, to.z); const nx = m.x + Math.sin(c.cam.yaw) * 0.7, nz = m.z + Math.cos(c.cam.yaw) * 0.7, door = c.hosp.doors.find((e: any) => !e.open && nx > e.box.minX - 0.25 && nx < e.box.maxX + 0.25 && Math.abs(nz - e.z) < 0.5 && Math.abs(m.z - e.z) < 1.2);
    if (door && door.id !== g.id) { face(Math.max(door.box.minX, Math.min(door.box.maxX, m.x)), door.z); c.find(); walk = false; if (c.near?.id === door.id && wait <= 0) { T.tap('KeyE'); wait = 30; } }
    else if (g.id && d < 1.75) { face(g.x, g.z); c.find(); if (c.near?.id === g.id) { walk = false; if (c.near.hold) T.down('KeyE'); else if (wait <= 0) { T.tap('KeyE'); wait = 20; } } }
    if (walk) { T.down('KeyW'); if (g.slow) T.up('ShiftLeft'); else T.down('ShiftLeft'); } else { T.up('KeyW'); T.up('ShiftLeft'); }
    c.update(1 / 60);
  };
  const spot = (id: string) => { const s = w.__ines.spots.find((q: any) => q.id === id); return { id, x: s.x, z: s.z }; }, who = (id: string) => { const f = w.__ines.cast.get(id).feet; return { id, x: f.x, z: f.z }; }, thing = (id: string) => { const l = w.__ines.loot.find((q: any) => q.id === id && q.when()); return l && { id, x: l.x, z: l.z }; };
  /** What there is to do now. */
  const goal = (c: any, o: any): any => {
    const s = c.story, has = (f: string) => c.flags.has(f), p = (x: number, z: number) => ({ id: '', x: x + OX, z: z + OZ });
    switch (s.at) {
      case 'tray': return has('trayed') ? spot('tray') : who('tess'); case 'bites': { const d = c.hosp.door('BS'); return { id: 'BS', x: d.x, z: d.z + 0.6 }; } case 'dose1': return c.count('dose') ? who('ruel') : thing('dose1');
      case 'night': return c.took.has('greenkey') ? spot('trolley') : thing('greenkey'); case 'turn1': return spot('glass'); case 'sleep': return spot('rest'); case 'greeting': return has('asked') ? spot('record') : who('dely');
      case 'fuses': return thing('fuse1') || thing('fuse2') || spot('fuses'); case 'dose2': return thing('dose2') || p(20, 12); case 'dose2give': return who('dely'); case 'key': return thing('backkey');
      case 'tess': case 'leave': { const e = s.escort; if (e) { if (e.stuck) return spot('wheel'); const t = who('tess'), far = Math.hypot(t.x - c.me.x, t.z - c.me.z) > 3.6; return { id: '', x: far ? t.x : e.to.x, z: far ? t.z : e.to.z, slow: 1 }; } return s.at === 'leave' && !has('tesshere') && o.fetch ? who('tess') : spot('out'); }
      case 'laundry': { const g = !has('l1') ? spot('washer') : !has('l2') ? spot('shirt') : spot('table'), m = c.me; if (g.id === 'washer') return m.z > 12.2 && m.x > 4.3 ? { id: '', x: 4, z: 14 } : m.z > 12.2 ? { id: '', x: 4, z: 11.8 } : { ...g, z: Math.max(g.z, 8.7) }; return g; }
    }
  };
  /**
   * Plays on until the step is `end`, or the end card. Tells how it went: the step, or 'keys' while a code is being looked at.
   * It never gets hurt for good, and hides or runs like anybody would when the screen comes.
   */
  T.play = (end: string, o: any, frames = 900) => {
    for (let n = 0; n < frames; n++) {
      const c = w.__ines, s = c.story; if (c.hud.menu === 'end') return 'end'; if (n === 0) T.lit.add(T.lights()); if (s.at === end) return end; c.me.hp = 100;
      if (c.hud.menu === 'keys') return 'keys'; if (c.act && c.frozen) { T.settle(o, 1); continue; } if (c.hud.menu) c.hud.close();
      const h = c.hunter, m = c.me, hd = Math.hypot(h.x - m.x, h.zz - m.z); let g = goal(c, o);
      if (s.at === 'tess' && (h.after || (flee && hd < 9))) { flee = { id: '', x: 10 + OX, z: 29.5 + OZ }; if (Math.hypot(flee.x - m.x, flee.z - m.z) > 0.8) g = flee; else { T.up('KeyW'); c.update(1 / 60); continue; } }   // it never comes into the staff room
      else if (s.at === 'tess') flee = null;
      if (s.at === 'night' && c.flags.has('trolley')) {
        if (c.hide) { if (hd > 8 && !['go', 'chase', 'pull'].includes(h.mode)) T.tap('KeyE'); c.update(1 / 60); continue; }
        if (h.after) { const l = [[8, 1.6], [32, 1.6], [14.1, 7], [26.5, 7], [6, 12], [35, 12], [15.5, 18.5], [24.5, 18.5], [6, 25], [35, 25]].map(([x, z]) => ({ id: '', x: x + OX, z: z + OZ })); if (!flee || Math.hypot(flee.x - m.x, flee.z - m.z) < 1.2) flee = l.filter((q) => Math.hypot(q.x - m.x, q.z - m.z) > 6).sort((a, b) => Math.hypot(b.x - h.x, b.z - h.zz) - Math.hypot(a.x - h.x, a.z - h.zz))[0]; g = flee; }
        else { flee = null; if (hd < 6.5 || h.mode === 'go') { const q = c.hides.find((e: any) => e.id === 'A'); g = { id: 'hideA', x: q.x, z: q.z }; } }
      }
      if (g) T.toward(g); else c.update(1 / 60);
    }
    return w.__ines.story.at === end ? end : 'on';
  };
}

/** The errors of a page, from its first moment. */
export function listen(page: Page) {
  const errors: string[] = []; page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); }); page.on('pageerror', (e) => errors.push(String(e.stack ?? e))); return errors;
}
export const ready = async (page: Page) => { await page.waitForFunction(() => !!window.__ines); await page.evaluate(async () => { window.T.plan = await import('/src/ines/plan.ts' as string); }); };
/** Opens the chapter at a step, e.g. `night,ruel,dely`, and by default lets its first scene go by. */
export async function open(page: Page, at: string, settle = true) {
  const errors = listen(page); await page.addInitScript(tools); await page.goto(`/?test=1&preset=low&ines=${at}`); await ready(page);
  if (settle) expect(await page.evaluate(() => window.T.settle({}, 1200)), 'the first scene ends').toBeGreaterThan(-1); return errors;
}
/** Another step in the page that is already open, by way of a save and "Go on". */
export async function again(page: Page, at: string, settle = true) {
  await page.evaluate(async (at) => { const m = await import('/src/ines/chapter.ts' as string); localStorage.setItem('pd.ines', JSON.stringify(m.sample(at))); (window as any).__was = window.__ines; document.getElementById('inesOn')!.click(); }, at);
  await page.waitForFunction(() => window.__ines !== (window as any).__was); if (settle) expect(await page.evaluate(() => window.T.settle({}, 1200)), 'the first scene ends').toBeGreaterThan(-1);
}
/** The title, with nothing running. */
export async function title(page: Page) { const errors = listen(page); await page.addInitScript(tools); await page.goto('/?test=1&preset=low'); await page.waitForFunction(() => !!window.__game); return errors; }
/** Plays from here to a step, typing the door code when a door asks for it. */
export async function playTo(page: Page, end: string, o: { first?: string; second?: string; tess?: number; fetch?: boolean }, secs = 300) {
  let was = ''; for (let f = 0; f < secs * 60; f += 900) {
    was = await page.evaluate(([end, o]) => window.T.play(end, o), [end, o] as const); if (was === end) return was;
    if (was === 'keys') { for (const n of '356') await page.keyboard.press(`Digit${n}`); await page.waitForFunction(() => window.__ines.hud.menu !== 'keys'); }
  }
  return page.evaluate(() => { const c = window.__ines, p = window.T.where(); return `stuck in ${c.story.at} at ${p.x.toFixed(1)},${p.z.toFixed(1)}, offered ${c.near?.id}, screen ${c.hunter.mode}, goal ${window.T.text('iGoal')}`; });
}
