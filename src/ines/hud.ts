import { ITEMS, type ItemId, type Stack } from './items';
import { DOORS, HALLS, ROOMS, OX, OZ } from './plan';
import type { HDoor } from './hospital';

const CSS = `
#ines { position:absolute; inset:0; font-style:italic; text-shadow:2px 2px 0 #000; }
#ines .off { display:none !important; }
#iGoal { position:absolute; left:2.5cqw; top:3cqh; max-width:40cqw; font-size:2.3cqh; } #iGoal small { display:block; font-size:1.7cqh; letter-spacing:.16em; color:#e9b44c; margin-bottom:.4cqh; }
#iFeed { position:absolute; right:2.5cqw; bottom:24cqh; display:grid; justify-items:end; gap:.6cqh; } #iFeed div { padding:.5cqh 1cqw; font-size:2.1cqh; background:#0b0d10b8; border-right:.35cqh solid #e9b44c; }
#iState { position:absolute; left:2.5cqw; bottom:3.5cqh; padding:1.1cqh 1.3cqw; background:#0b0d10c8; border-radius:2px 12px 3px 9px; font-size:2.6cqh; border-left:.5cqh solid var(--c,#7d8f52); } #iState small { display:block; font-size:1.5cqh; opacity:.75; }
#iAmmo { position:absolute; right:2.5cqw; bottom:3.5cqh; padding:1.1cqh 1.3cqw; background:#0b0d10c8; border-radius:12px 2px 9px 3px; text-align:right; font-size:4cqh; line-height:1; } #iAmmo small { display:block; font-size:1.7cqh; opacity:.8; margin-top:.5cqh; }
#iPrompt { position:absolute; left:0; right:0; top:62%; width:fit-content; margin:0 auto; padding:.7cqh 1.4cqw; text-align:center; font-size:2.5cqh; background:#0b0d10b0; border-radius:3px; } #iPrompt:empty { background:none; } #iPrompt b, #iTip b, #iMenu b.k { color:#e9b44c; font-weight:normal; }
#iTip { position:absolute; left:28cqw; right:28cqw; top:14cqh; text-align:center; font-size:2.2cqh; line-height:1.35; color:#f1e3b8; width:fit-content; margin:0 auto; padding:.8cqh 1.4cqw; background:#0b0d10a6; border-radius:3px; } #iTip:empty, #iGoal:empty { background:none; }
#iHear { position:absolute; left:0; right:0; top:71%; text-align:center; font-size:1.9cqh; opacity:.85; color:#cbd3d4; }
#iHold { position:absolute; left:43%; right:43%; top:67%; height:.8cqh; background:#0009; border:1px solid #e8dcc088; } #iHold i { display:block; height:100%; background:#e9b44c; }
#iDot { position:absolute; left:50%; top:50%; width:4px; height:4px; margin:-2px; border-radius:50%; background:#fff6de; box-shadow:0 0 0 1.5px #0008; }
#iSay { position:absolute; left:20cqw; right:20cqw; bottom:4.5cqh; padding:1.8cqh 2.2cqw; background:#0b0d10d6; border-left:.5cqh solid var(--blood); border-radius:2px 14px 4px 11px; font-style:normal; } #iSay b { display:block; font-weight:normal; font-size:1.9cqh; letter-spacing:.1em; color:#e9b44c; margin-bottom:.5cqh; } #iSay p { margin:0; font-size:2.8cqh; line-height:1.35; min-height:3.8cqh; } #iSay i { display:block; text-align:right; font-size:1.6cqh; opacity:.6; }
#ines.scene::before, #ines.scene::after { content:''; position:absolute; left:0; right:0; height:8.5cqh; background:#000; } #ines.scene::before { top:0; } #ines.scene::after { bottom:0; } #ines.scene #iSay { background:#0b0d10b0; border:0; border-radius:3px; bottom:9.5cqh; padding:1cqh 1.8cqw; width:fit-content; margin:0 auto; text-align:center; }
#ines.scene #iGoal, #ines.scene #iState, #ines.scene #iAmmo, #ines.scene #iPrompt, #ines.scene #iTip, #ines.scene #iHear, #ines.scene #iHold, #ines.scene #iDot { visibility:hidden; }
#iPick { position:absolute; inset:0; display:grid; grid-template-columns:repeat(2,34cqw); gap:2cqw; place-content:center; background:#06070ac4; pointer-events:auto; } #iPick h3 { grid-column:1/-1; margin:0 0 1cqh; text-align:center; font-weight:normal; font-size:3cqh; } #iPick button { display:block; margin:0; padding:2.6cqh 2cqw; text-align:left; white-space:normal; background:#14181bf2; color:var(--bone); border:1px solid #e8dcc055; box-shadow:none; font-size:2.4cqh; line-height:1.4; text-shadow:none; } #iPick button:hover, #iPick button.on { border-color:#e9b44c; background:#22282cf2; } #iPick button b { display:block; margin-top:1.8cqh; color:#e9b44c; font-weight:normal; }
#iBlack { position:absolute; inset:0; background:#000; opacity:0; } #iCard { position:absolute; inset:0; display:grid; place-content:center; text-align:center; opacity:0; transition:opacity .6s; } #iCard.on { opacity:1; } #iCard div:first-child { font-size:2.4cqh; color:#b8ab8c; letter-spacing:.12em; } #iCard div:nth-child(2) { font-size:7cqh; } #iCard div:nth-child(3) { font-size:2.5cqh; color:#b8ab8c; max-width:60cqw; line-height:1.45; }
#iMenu { position:absolute; inset:0; display:grid; place-content:center; justify-items:center; background:#06070ad8; pointer-events:auto; font-style:italic; } #iMenu h3 { margin:0 0 1.6cqh; font-size:4cqh; font-weight:normal; }
#iMenu .grid { display:grid; grid-template-columns:repeat(4,15cqw); gap:.9cqw; } #iMenu .slot { min-height:14.5cqh; cursor:pointer; text-shadow:none; pointer-events:auto; } #iMenu .slot svg { width:6cqh; height:6cqh; } #iMenu .slot.no { opacity:.28; cursor:default; } #iMenu .cols { display:grid; grid-template-columns:auto auto; gap:3cqw; } #iMenu .cols .grid { grid-template-columns:repeat(2,14cqw); }
#iInfo { width:62cqw; min-height:9cqh; margin-top:1.6cqh; text-align:center; font-size:2.2cqh; line-height:1.4; } #iMenu button { font-size:2.2cqh; padding:.8cqh 2cqw; margin:.6cqh; } #iMenu button.plain { background:none; color:var(--bone); box-shadow:none; opacity:.75; }
#iMap { width:62cqw; height:66cqh; } #iMap text { font:italic 1.05px Georgia,serif; fill:#e8dcc0; text-anchor:middle; }
#iKeys { display:grid; grid-template-columns:repeat(3,8cqh); gap:1cqh; } #iKeys button { margin:0; padding:0; height:8cqh; font-size:3.6cqh; font-style:normal; box-shadow:none; background:#2a3134; color:#e8dcc0; } #iCode { font:5.4cqh monospace; letter-spacing:.35em; margin:0 0 2cqh .35em; color:#e9b44c; font-style:normal; }
#iPaper { width:44cqw; padding:4.2cqh 3cqw 2.6cqh; background:#ded4b8; color:#2b2620; text-shadow:none; font-size:2.6cqh; line-height:1.5; transform:rotate(-.7deg); font-style:normal; } #iPaper h3 { font-size:3.2cqh; color:#7c1f17; font-style:italic; } #iPaper p { margin:0 0 1.3cqh; } #iPaper small { color:#6d6350; font-style:italic; }
#iRed { position:absolute; inset:0; background:radial-gradient(ellipse at center,rgba(120,0,0,0) 42%,rgba(140,6,3,.85) 100%); opacity:0; }
`;
const svg = (id: ItemId) => `<svg viewBox="0 0 60 60">${ITEMS[id].icon}</svg>`;
export interface Use { label: string; go: () => void }

/** Everything drawn on top of the chapter. Knows nothing of the rules: the chapter tells it what to show. */
export class Hud {
  root = document.createElement('div'); private style = document.createElement('style'); private el: Record<string, HTMLElement> = {}; private last: Record<string, string> = {};
  menu: '' | 'bag' | 'store' | 'map' | 'keys' | 'paper' | 'pause' | 'dead' | 'end' = ''; onClose = () => {};
  constructor(frame: HTMLElement) {
    this.style.textContent = CSS; document.head.append(this.style); this.root.id = 'ines'; this.root.className = 'layer';
    this.root.innerHTML = '<div id="iRed"></div><div id="iDot"></div><div id="iGoal"></div><div id="iTip"></div><div id="iFeed"></div><div id="iState"></div><div id="iAmmo" class="off"></div><div id="iPrompt"></div><div id="iHold" class="off"><i></i></div><div id="iHear"></div><div id="iBlack"></div><div id="iCard"><div></div><div></div><div></div></div><div id="iSay" class="off"></div><div id="iPick" class="off"></div><div id="iMenu" class="off"></div>';
    frame.append(this.root); for (const e of this.root.querySelectorAll<HTMLElement>('[id]')) this.el[e.id] = e;
  }
  dispose() { this.root.remove(); this.style.remove(); }
  private set(id: string, html: string) { if (this.last[id] === html) return; this.last[id] = html; this.el[id].innerHTML = html; }
  private show(id: string, on: boolean) { this.el[id].classList.toggle('off', !on); }

  goal(when: string, text: string) { this.set('iGoal', text ? `<small>${when}</small>${text}` : ''); }
  tip(t: string) { this.set('iTip', t); }
  prompt(t: string) { this.set('iPrompt', t); }
  hear(t: string) { this.set('iHear', t); }
  hold(k: number) { this.show('iHold', k > 0); (this.el.iHold.firstChild as HTMLElement).style.width = Math.min(100, k * 100) + '%'; }
  dot(on: boolean, big: boolean) { this.el.iDot.style.opacity = on ? '0.95' : '0'; this.el.iDot.style.transform = big ? 'scale(1.8)' : ''; }
  state(hp: number) { const s = hp > 66 ? ['Fine', '#7d8f52'] : hp > 33 ? ['Hurt', '#c99a3a'] : ['Badly hurt', '#c0281c']; this.el.iState.style.setProperty('--c', s[1]); this.set('iState', `${s[0]}<small>Ines</small>`); }
  ammo(on: boolean, loaded: number, spare: number, bottles: number) { this.show('iAmmo', on || bottles > 0); this.set('iAmmo', (on ? `${loaded} / ${spare}` : '') + (bottles ? `<small>Bottles: ${bottles}</small>` : '')); }
  red(k: number) { this.el.iRed.style.opacity = String(k); }
  black(k: number) { this.el.iBlack.style.opacity = String(k); }
  scene(on: boolean) { this.root.classList.toggle('scene', on); }
  card(a: string, b: string, c = '') { const e = this.el.iCard; if (a || b || c) { [a, b, c].forEach((t, i) => { e.children[i].textContent = t; }); } e.classList.toggle('on', !!(a || b || c)); }
  feed(t: string) { const d = document.createElement('div'); d.textContent = t; this.el.iFeed.append(d); setTimeout(() => d.remove(), 3600); }
  say(name: string, text: string, more = '') { this.show('iSay', !!text); if (text) this.set('iSay', `<b>${name}</b><p>${text}</p>${more ? `<i>${more}</i>` : ''}`); }

  /** Two offers are on the screen. */
  get choosing() { return !this.el.iPick.classList.contains('off'); }
  pick(title: string, list: { line: string; button: string }[], done: (i: number) => void) {
    this.show('iPick', true); this.el.iPick.innerHTML = `<h3>${title}</h3>` + list.map((o, i) => `<button value="${i}">${o.line}<b>${i + 1}. ${o.button}</b></button>`).join('');
    this.el.iPick.onclick = (e) => { const b = (e.target as HTMLElement).closest('button'); if (b) done(Number(b.value)); };
  }
  picked() { this.show('iPick', false); this.el.iPick.innerHTML = ''; }

  // ---- full screens --------------------------------------------------------------------
  private open(kind: Hud['menu'], html: string) { this.menu = kind; const m = this.el.iMenu; m.innerHTML = html; this.show('iMenu', true); return m; }
  close() { if (!this.menu) return; this.menu = ''; this.show('iMenu', false); this.el.iMenu.innerHTML = ''; this.onClose(); }
  private slots(bag: (Stack | null)[], most: number, on: number) { return `<div class="grid">${bag.map((s, i) => i >= most ? '<div class="slot no"></div>' : `<div class="slot${i === on ? ' on' : ''}" data-i="${i}">${s ? `${svg(s.id)}<b>${ITEMS[s.id].name}</b>${s.n > 1 ? `<i>${s.n}</i>` : ''}` : ''}</div>`).join('')}</div>`; }
  bag(bag: (Stack | null)[], most: number, uses: (i: number) => Use[], on = -1) {
    const s = on >= 0 ? bag[on] : null, list = s ? uses(on) : [];
    const m = this.open('bag', `<h3>Pockets</h3>${this.slots(bag, most, on)}<div id="iInfo">${s ? ITEMS[s.id].text : 'Pick something to use it, or to put it together with something else.'}<br>${list.map((u, i) => `<button data-u="${i}">${u.label}</button>`).join('')}</div><button class="plain" data-x="1">Close</button>`);
    m.onclick = (e) => { const t = e.target as HTMLElement, q = t.closest<HTMLElement>('.slot'), b = t.closest('button'); if (b?.dataset.x) this.close(); else if (b?.dataset.u) { list[+b.dataset.u].go(); if (this.menu === 'bag') this.bag(bag, most, uses, -1); } else if (q?.dataset.i) this.bag(bag, most, uses, +q.dataset.i); };
  }
  store(bag: (Stack | null)[], most: number, box: (Stack | null)[], move: (from: 'bag' | 'box', i: number) => void) {
    const m = this.open('store', `<h3>Locker</h3><div class="cols"><div><p>In your pockets</p>${this.slots(bag, most, -1)}</div><div data-box="1"><p>In the locker</p>${this.slots(box, box.length, -1)}</div></div><div id="iInfo">Click something to move it to the other side. It is safe here.</div><button class="plain" data-x="1">Close</button>`);
    m.onclick = (e) => { const t = e.target as HTMLElement, q = t.closest<HTMLElement>('.slot'); if (t.closest('button')) this.close(); else if (q?.dataset.i) { move(q.closest('[data-box]') ? 'box' : 'bag', +q.dataset.i); this.store(bag, most, box, move); } };
  }
  map(state: (id: string) => 'red' | 'blue' | '', doors: HDoor[], me: { x: number; z: number; yaw: number }, to: { x: number; z: number } | null) {
    const col = { red: '#7a2b24', blue: '#2f4f66', '': '#2a2d2c' }, r = ROOMS.map((o) => { const [a, b, c, d] = o.rect.map((v, i) => v - (i % 2 ? OZ : OX)); return `<rect x="${a}" y="${b}" width="${c - a}" height="${d - b}" fill="${HALLS.has(o.id) ? '#3c413d' : col[state(o.id)]}" stroke="#d8ccb0" stroke-width="${HALLS.has(o.id) ? 0 : 0.14}"/>${HALLS.has(o.id) ? '' : o.name.split(' ').map((w, i, all) => `<text x="${(a + c) / 2}" y="${(b + d) / 2 + 0.35 + (i - (all.length - 1) / 2) * 1.2}">${w}</text>`).join('')}`; }).join('');
    const ds = DOORS.map((d) => { const o = doors.find((q) => q.id === d.id)!, x = d.x - OX, z = d.z - OZ; return `<rect x="${x - d.width / 2}" y="${z - 0.2}" width="${d.width}" height="0.4" fill="${o.lock === '' ? '#7fae7a' : o.lock === 'bolt' ? '#d8a23a' : '#c0281c'}"/>`; }).join('');
    const goal = to ? `<circle cx="${to.x - OX}" cy="${to.z - OZ}" r="0.9" fill="none" stroke="#ffd76a" stroke-width="0.3"/>` : '';
    this.open('map', `<h3>Sampaguita Bend, ground floor</h3><svg id="iMap" viewBox="1 -1 38 38">${r}${ds}${goal}<path d="M0 .9L.55-.6 0-.25-.55-.6z" fill="#fff" transform="translate(${me.x - OX} ${me.z - OZ}) rotate(${-me.yaw * 180 / Math.PI})"/></svg><div id="iInfo" style="min-height:0">Red: there is still something in there. Blue: nothing left. Yellow ring: where to go.<br>Doors: green opens, yellow is bolted from inside, red is locked.</div><button class="plain" data-x="1">Close</button>`).onclick = (e) => { if ((e.target as HTMLElement).closest('button')) this.close(); };
  }
  keys(done: (code: string) => boolean) {
    let code = ''; const m = this.open('keys', `<h3>Treatment room</h3><div id="iCode">___</div><div id="iKeys">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => `<button data-n="${n}">${n}</button>`).join('')}</div><button class="plain" data-x="1">Leave it</button>`), out = m.querySelector('#iCode')!;
    const press = (n: string) => { if (code.length > 2) return; code += n; out.textContent = code.padEnd(3, '_'); if (code.length === 3) setTimeout(() => { if (this.menu !== 'keys') return; if (done(code)) this.close(); else { code = ''; out.textContent = '___'; } }, 260); };
    this.press = press; m.onclick = (e) => { const b = (e.target as HTMLElement).closest('button'); if (b?.dataset.x) this.close(); else if (b?.dataset.n) press(b.dataset.n); };
  }
  press = (_n: string) => {};
  paper(title: string, text: string[]) { this.open('paper', `<div id="iPaper"><h3>${title}</h3>${text.map((t) => `<p>${t}</p>`).join('')}<small>E: put it back</small></div>`).onclick = () => this.close(); }
  pause(list: Use[], title = 'Paused', kind: 'pause' | 'dead' | 'end' = 'pause', under = '') {
    this.open(kind, `<h3 style="font-size:7cqh">${title}</h3><div>${list.map((u, i) => `<button data-u="${i}">${u.label}</button>`).join('')}</div><div id="iInfo" style="width:72cqw">${under}</div>`).onclick = (e) => { const b = (e.target as HTMLElement).closest('button'); if (b) list[+b.dataset.u!].go(); };
  }
}
