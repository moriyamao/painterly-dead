import type { Game, Phase } from './game';
import type { Painter } from './painter';
import { OVER_RADIO } from './talk';
import { settings, binding } from './settings';
import { loadSave, BIG, BIGGER, STEPS, NOTES } from './story';
import { ending } from './fates';
import { AXE } from './moves';
import { weapons } from './player';

const $ = (id: string) => document.getElementById(id)!;

/** Best run, kept in this browser only. */
export interface Record_ { time: number; kills: number; accuracy: number; waves?: number }
const REC_KEY = 'pd.best', WAVE_KEY = 'pd.bestWaves';
export function loadRecord(key = REC_KEY): Record_ | null {
  try {
    const r = JSON.parse(localStorage.getItem(key) || 'null');
    if (!r || !Number.isFinite(r.time) || r.time < 0 || !Number.isSafeInteger(r.kills) || r.kills < 0 ||
        !Number.isInteger(r.accuracy) || r.accuracy < 0 || r.accuracy > 100) return null;
    if (key === WAVE_KEY && (!Number.isInteger(r.waves) || r.waves < 0 || r.waves > 10)) return null;
    return r;
  } catch { return null; }
}
function saveRecord(r: Record_, key = REC_KEY) { try { localStorage.setItem(key, JSON.stringify(r)); } catch { /* storage refused */ } }
export const clock = (t: number) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;

const DEATH_LINES = ['The floor keeps you.', 'Marrow Court claims another tenant.', 'The paint dries over you.', 'Lights out. For good.', 'Somebody will try your door tonight.'];

/** DOM HUD + screens. Values are cached so the DOM is only touched when something changes. */
export class UI {
  private last: Record<string, string | number> = {};
  private lastFlash = 0;

  /** Paint fresh blood splats near the screen edges (called on each new hit). */
  private splatter() {
    const r = Math.random;
    let out = '';
    for (let c = 0; c < 2 + Math.floor(r() * 2); c++) {
      const side = Math.floor(r() * 4);
      const x = side === 0 ? r() * 30 : side === 1 ? 130 + r() * 30 : 10 + r() * 140;
      const y = side === 2 ? r() * 18 : side === 3 ? 72 + r() * 18 : 10 + r() * 70;
      const R = 5 + r() * 9;
      out += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${R.toFixed(1)}" opacity="0.85"/>`;
      for (let i = 0; i < 12; i++) {
        const a = r() * 6.283, d = R * (0.9 + r() * 1.6), s = 0.4 + r() * 1.8;
        out += `<circle cx="${(x + Math.cos(a) * d).toFixed(1)}" cy="${(y + Math.sin(a) * d).toFixed(1)}" r="${s.toFixed(1)}" opacity="${(0.5 + r() * 0.5).toFixed(2)}"/>`;
      }
      // a drip running down
      const dx = x + (r() - 0.5) * R, len = 6 + r() * 16;
      out += `<path d="M${(dx - 0.8).toFixed(1)} ${y.toFixed(1)} L${(dx + 0.8).toFixed(1)} ${y.toFixed(1)} L${(dx + 0.5).toFixed(1)} ${(y + len).toFixed(1)} Q${dx.toFixed(1)} ${(y + len + 2).toFixed(1)} ${(dx - 0.5).toFixed(1)} ${(y + len).toFixed(1)} Z" opacity="0.8"/>`;
    }
    this.el.splatG.innerHTML = out;
  }
  private el = {
    hud: $('hud'), title: $('title'), pause: $('pause'), death: $('death'), win: $('win'),
    hp: $('hpFill'), st: $('stFill'), ammoMain: $('ammoMain'), ammoSub: $('ammoSub'), objective: $('objective'), inv: $('inv'),
    prompt: $('prompt'), hold: $('hold'), holdFill: $('holdFill'), msg: $('msg'),
    vignette: $('vignette'), fps: $('fps'), winStats: $('winStats'), bench: $('bench'),
    crosshair: $('crosshair'), way: $('way'), wayMark: $('wayMark'), wayTxt: $('wayTxt'), winBest: $('winBest'),
    splat: $('splat'), splatG: $('splatG'), deathStats: $('deathStats'), deathLine: $('deathLine'), titleBest: $('titleBest'), pauseObj: $('pauseObj'), touch: $('touch'),
  };

  private set(key: string, v: string | number, apply: (v: any) => void) {
    if (this.last[key] === v) return;
    this.last[key] = v;
    apply(v);
  }

  showPhase(p: Phase, g: Game) {
    const e = this.el;
    if (p === 'playing' || p === 'paused') g.audio.setPaused(p === 'paused');
    if (p === 'dead' || p === 'won') {
      g.audio.setBoss(false);
      g.audio.update(0, 0, false);
    }
    e.title.classList.toggle('hidden', p !== 'title');
    e.pause.classList.toggle('hidden', p !== 'paused');
    e.death.classList.toggle('hidden', p !== 'dead');
    e.win.classList.toggle('hidden', p !== 'won');
    e.hud.classList.toggle('hidden', p === 'title' || p === 'won');
    e.touch.classList.toggle('hidden', p !== 'playing' || !document.body.classList.contains('touch'));
    const st = g.stats();
    const cell = (v: string | number, l: string) => `<div><b>${v}</b><span>${l}</span></div>`;
    for (const id of ['pauseCheckpoint', 'deathCheckpoint']) $(id).classList.toggle('hidden', !g.checkpoint);
    $('retryBtn').textContent = g.checkpoint ? 'Start over' : 'Try again';
    if (p === 'title') {
      const save = loadSave();
      $('continueBtn').classList.toggle('hidden', !save);
      $('startBtn').textContent = save ? 'New game' : 'Play';
      if (save) $('continueBtn').textContent = `Continue  ·  ${STEPS.find(k => k.id === save.step)!.act}  ·  ${clock(save.time)}`;
      const r = loadRecord();
      const wave = loadRecord(WAVE_KEY);
      e.titleBest.textContent = [r && `Best escape ${clock(r.time)}  ·  ${r.kills} put to rest`,
        wave && `Best siege  ·  ${wave.waves} waves  ·  ${wave.kills} kills`].filter(Boolean).join('   /   ');
    }
    if (p === 'paused') e.pauseObj.innerHTML = g.objectiveText();
    const waves = g.director.completed;
    if (g.waveMode && (p === 'dead' || p === 'won')) {
      const best = loadRecord(WAVE_KEY);
      if (!best || waves > best.waves! || (waves === best.waves && st.kills > best.kills)) {
        saveRecord({ time: st.time, kills: st.kills, accuracy: st.accuracy, waves }, WAVE_KEY);
        e.winBest.textContent = 'New best siege.';
      } else e.winBest.textContent = `Best siege  ·  ${best.waves} waves  ·  ${best.kills} kills`;
    }
    if (p === 'dead') {
      e.deathLine.textContent = DEATH_LINES[Math.floor(g.time) % DEATH_LINES.length];
      e.deathStats.innerHTML = cell(st.clock, 'Survived') + cell(st.kills, 'Put to rest') + (g.waveMode ? cell(waves, 'Waves survived') : STEPS[g.step]?.id === 'fuel' ? cell(`${st.fuel}/3`, 'Fuel poured') : '') + cell(st.accuracy + '%', 'Accuracy');
    }
    if (p === 'won') {
      $('winText').replaceChildren(...(g.waveMode ? ['The tenth wave has fallen. Marrow Court stands.'] : ending(g)).flatMap((l, i) => i ? [document.createElement('br'), l] : [l]));
      e.winStats.innerHTML = cell(st.clock, 'Time') + cell(st.kills, 'Put to rest') + cell(st.accuracy + '%', 'Accuracy') + (g.waveMode ? cell(waves, 'Waves survived') : cell(st.health, 'Health left') + cell(st.notes, 'Notes read'));
      if (g.waveMode) return;
      const r = loadRecord();
      if (g.skipped) e.winBest.textContent = r ? `Best time ${clock(r.time)}.` : 'Play from the beginning to set a best time.';
      else if (!r || st.time < r.time) {
        saveRecord({ time: st.time, kills: st.kills, accuracy: st.accuracy });
        e.winBest.textContent = r ? `New best time. Previous ${clock(r.time)}.` : 'First escape recorded.';
      } else e.winBest.textContent = `Best time ${clock(r.time)}.`;
    }
  }

  /** One or more spoken lines, each under its speaker's name, or plain words when nobody is speaking. */
  private subtitle(text: string) {
    const box = this.el.msg, said = [...text.matchAll(/([A-Z][A-Za-z. ]*): "([^"]*)"/g)];
    box.classList.toggle('speech', said.length > 0);
    if (!said.length) { box.textContent = text.replace(/\bE\b/g, binding('KeyE')); return; }
    box.replaceChildren(...said.map(([, who, line]) => { const p = document.createElement('p'), b = document.createElement('b'); b.textContent = who; p.append(b, line); return p; }));
  }
  private fillBag(g: Game) {
    const touch = document.body.classList.contains('touch');
    $('bagGrid').replaceChildren(...g.bagItems().map((i) => {
      const card = document.createElement('div'); card.className = `slot${i.on ? ' on' : ''}${i.mix ? ' mix' : ''}`;
      card.innerHTML = `<svg viewBox="0 0 48 48">${i.icon}</svg>`;
      const name = document.createElement('b'), n = document.createElement('i'), text = document.createElement('span');
      name.textContent = i.name; n.textContent = i.count ?? ''; text.textContent = i.text + (i.key && !touch ? ` (${binding(i.key)})` : '');
      card.append(n, name, text); return card;
    }));
    $('bagClose').textContent = touch ? 'Tap to close' : `${binding('KeyI')} to close`;
  }

  bench(text: string) { this.el.bench.textContent = text; this.el.bench.classList.toggle('hidden', !text); }

  update(g: Game, painter: Painter, _fps?: number) {
    const e = this.el, p = g.player;
    this.set('hp', Math.round(100 * p.health / p.maxHealth), (v) => { e.hp.style.width = v + '%'; });
    this.set('st', Math.round(p.stamina), (v) => { e.st.style.width = v + '%'; });
    const perch = g.cover.on && !!p.perch, pistol = p.weapon === 'pistol', shotgun = p.weapon === 'shotgun', axe = p.weapon === 'axe', rifle = p.weapon === 'm16', knife = p.weapon === 'knife';
    this.set('ammo', perch ? g.cover.ammo[0] : shotgun ? `${p.tube} / ${p.shells}` : pistol ? `${p.mag} / ${p.reserve}` : rifle ? `${p.rifleMag} / ${p.rifleReserve}` : axe ? 'Axe' : knife ? 'Knife' : 'Pipe', (v) => { e.ammoMain.textContent = v; });
    this.set('ammoSub', perch ? g.cover.ammo[1] : shotgun ? (p.reloadT > 0 ? 'Loading shells...' : p.tube === 0 ? (p.shells ? `Empty. ${binding('KeyR')} to load` : 'Out of shells') : 'Shotgun') : pistol ? (p.reloadT > 0 ? 'Reloading...' : p.mag === 0 ? `Empty. ${binding('KeyR')} to reload` : `Pistol  ${p.magSize}-round`) : rifle ? (p.reloadT > 0 ? 'Reloading...' : p.rifleMag === 0 ? (p.rifleReserve ? `Empty. ${binding('KeyR')} to reload` : 'Out of rifle ammo') : 'M16') : knife ? (p.stamina < weapons.knife.cost ? 'Too tired to swing' : 'Swiss knife') : axe ? (p.stamina < AXE.cost && p.swingT <= 0 ? 'Too tired to swing' : 'Fire axe') : (p.stamina < 15 ? 'Too tired to swing' : 'Lead pipe'), (v) => { e.ammoSub.textContent = v; });
    // Up on the balcony: the scope is a black sheet with a round hole in it, and there are fewer buttons.
    this.set('perch', perch ? 1 : 0, (v) => { document.body.classList.toggle('perch', !!v); $('tSwap').textContent = v ? 'Scope' : 'Swap'; });
    this.set('scope', perch && g.cover.k > 0.72 ? 1 : 0, (v) => { $('scope').classList.toggle('hidden', !v); e.crosshair.classList.toggle('hidden', !!v); });
    this.set('jolt', perch ? Math.round(g.cover.jolt * 20) / 20 : 0, (v) => { $('scope').style.transform = v ? `translateY(${-2.2 * v}cqh) scale(${1 + 0.06 * v})` : ''; });
    this.set('fade', Math.round(g.cover.black * 50) / 50, (v) => { $('fade').style.opacity = String(v); });
    const touch = document.body.classList.contains('touch'), key = (k: string) => touch ? '' : `${binding(k)}  `;
    this.set('kit', perch ? '' : [p.grenades && `${key('KeyT')}Grenades ${p.grenades}`, p.bottles && `${key('KeyG')}Bottles ${p.bottles}`, p.medkits && `${key('KeyJ')}Medkits ${p.medkits}`, p.bandages && `${key('KeyH')}Bandages ${p.bandages}`].filter(Boolean).join('   ·   '), (v) => { $('kit').textContent = v; });
    this.set('kitTouch', `${p.bottles}|${p.bandages}|${p.grenades}|${p.medkits}`, () => { $('tGrenade').classList.toggle('none', !p.grenades); $('tKit').classList.toggle('none', !p.medkits); $('tBottle').classList.toggle('none', !p.bottles); $('tBandage').classList.toggle('none', !p.bandages); });
    this.set('obj', g.objectiveText(), (v) => { e.objective.innerHTML = v; });
    this.set('inv', g.waveMode ? `Wave ${g.director.wave}/10 · ${g.director.remaining} incoming · ${g.progress.credits} credits` : `${key('KeyI')}Inventory`, (v) => { e.inv.textContent = v; });
    const bell = !g.prompt && !!g.bellHearer && !p.act;   // only while there is somebody to hear it
    this.set('prompt', bell ? 'bell' : g.prompt, (v) => { e.prompt.textContent = bell ? `${key('KeyN')}Ring the bell` : v.replace(/\bE\b/g, binding('KeyE')); });
    this.set('ringTouch', bell ? 1 : 0, (v) => { $('tRing').classList.toggle('hidden', !v); });
    this.set('note', g.note && g.phase === 'playing' ? g.note.id : '', (v) => {
      $('note').classList.toggle('hidden', !v);
      const n = NOTES.find((k) => k.id === v);
      if (!n) return;
      $('noteTitle').textContent = n.title;
      $('noteText').replaceChildren(...n.text.map((t) => { const line = document.createElement('p'); line.textContent = t; return line; }));
      $('noteClose').textContent = document.body.classList.contains('touch') ? 'Use to put it down' : `${binding('KeyE')} or click to put it down`;
    });
    const talk = g.phase === 'playing' ? g.talk : null;
    /* The answers wait until both have their hands free again. */ const asks = !!talk?.asking && !g.handsBusy;
    this.set('talk', talk ? `${talk.who}|${talk.node}|${talk.line}|${asks}` : '', (v) => {
      $('talk').classList.toggle('hidden', !v);
      e.hud.classList.toggle('talking', !!v);
      if (!talk) return;
      this.last.reply = -1;
      $('talkName').textContent = talk.name;
      $('talkLine').textContent = talk.lines[talk.line];
      $('talkReplies').replaceChildren(...(asks ? talk.replies : []).map((r, i) => {
        const b = document.createElement('button'), n = document.createElement('i');
        b.value = String(i); b.tabIndex = -1; n.textContent = String(i + 1);
        b.append(n, r.text);
        b.onpointermove = () => { if (g.talk) g.talk.picked = i; };
        return b;
      }));
      $('talkMore').textContent = talk.asking ? '' : document.body.classList.contains('touch') ? 'Tap to go on' : `${binding('KeyE')} or click to go on`;
    });
    if (asks && talk) this.set('reply', talk.picked, (v) => { [...$('talkReplies').children].forEach((b, i) => b.classList.toggle('picked', i === v)); });
    const hold = Math.round(Math.min(1, g.holdFrac) * 50) * 2;
    this.set('hold', hold, (v) => { e.hold.classList.toggle('hidden', v <= 0); e.holdFill.style.width = v + '%'; });
    this.set('msg', g.messageT > 0 && !g.talk ? g.message : '', (v) => { if (OVER_RADIO.test(v) && !g.cinema.on) g.audio.radio(); this.subtitle(v); });
    this.set('banner', g.banner?.name ?? '', (v) => {
      const at = $('banner'); at.classList.toggle('on', !!v); if (!v) return;
      const { act, name, when } = g.banner!; at.replaceChildren(...[act, name, when].map((s) => { const d = document.createElement('div'); d.textContent = s; return d; }));
    });
    const cine = g.cinema;
    this.set('cine', cine.on ? 1 : 0, (v) => { $('cine').classList.toggle('hidden', !v); $('hud').classList.toggle('cut', !!v); if (v) $('cineSkip').textContent = document.body.classList.contains('touch') ? 'Skip' : 'Space  ·  skip'; });
    if (cine.on) {
      this.set('black', Math.round(Math.min(1, cine.black) * 50) / 50, (v) => { $('cineBlack').style.opacity = String(v); });
      this.set('cineTitle', cine.title?.name ?? '', (v) => {
        const at = $('cineTitle'); at.classList.toggle('on', !!v); if (!v) return;
        const { act = '', name, when = '' } = cine.title!; at.replaceChildren(...[act, name, when].map((s) => { const d = document.createElement('div'); d.textContent = s; return d; }));
      });
    }
    this.set('feed', g.feed.map((f) => f.id).join(), () => {
      $('feed').replaceChildren(...g.feed.map((f) => { const d = document.createElement('div'); d.textContent = f.text; if (f.text === 'Checkpoint') d.className = 'save'; return d; }));
    });
    this.set('bag', g.bag && g.phase === 'playing' ? 1 + p.bandages + p.medkits * 10 : 0, (v) => { $('bag').classList.toggle('hidden', !v); if (v) this.fillBag(g); });
    const card = g.acts.card;
    this.set('card', card ? card.name : '', (v) => {
      const c = $('card'); c.classList.toggle('show', !!v);
      if (card) { $('cardAct').textContent = card.act; $('cardName').textContent = card.name; $('cardWhen').textContent = card.when; }
    });
    const strength = settings.feedback;
    const arrow = $('damageDirection');
    this.set('direction', p.damageFlash > 0 ? p.damageAngle : '', v => { if (v !== '') arrow.style.transform = `rotate(${v}rad)`; });
    this.set('directionAlpha', Math.round(p.damageFlash * strength * 20), v => { arrow.style.opacity = String(v / 20); });
    if (strength && painter.preset !== 'low' && p.damageFlash > this.lastFlash + 0.4 && p.damageFlash > 0.9) this.splatter();
    this.lastFlash = p.damageFlash;
    const sp = painter.preset === 'low' ? 0 : strength * Math.round(Math.min(1, p.damageFlash * 1.1 + (p.dead ? 0.6 : 0)) * 20) / 20;
    this.set('splat', sp, (v) => { e.splat.style.opacity = String(v); });
    const low = p.health < 30 && !p.dead ? (1 - p.health / 30) * (0.35 + (settings.reducedMotion ? 0 : 0.15 * Math.sin(g.time * 6))) : 0;
    const vig = strength * Math.round(Math.min(1, p.damageFlash * 0.9 + low + (p.dead ? 0.8 : 0)) * 20) / 20;
    this.set('vig', vig, (v) => { e.vignette.style.opacity = String(v); });
    // Out of breath: the dark closes in from the edges, and lets go as the breath comes back.
    const spent = p.dead ? 0 : Math.max(0, 1 - p.stamina / 50);
    this.set('tired', Math.round(spent * (2 - spent) * 20) / 20, (v) => { $('tired').style.opacity = String(v); });
    this.set('hit', g.hitT > 0 ? (g.hitHead ? 2 : 1) : 0, (v) => { e.crosshair.classList.toggle('hit', v > 0); e.crosshair.classList.toggle('head', v === 2); });
    this.set('kill', g.killT > 0 ? 1 : 0, (v) => { e.crosshair.classList.toggle('kill', v > 0); });
    // objective waypoint on a strip across the top: bearing relative to where you look
    const t = g.objectiveTarget();
    if (!t) this.set('way', '', () => { e.way.classList.add('hidden'); });
    else {
      const dx = t.x - p.x, dz = t.z - p.z;
      const fwd = -Math.sin(p.yaw) * dx - Math.cos(p.yaw) * dz, right = Math.cos(p.yaw) * dx - Math.sin(p.yaw) * dz;
      const rel = Math.atan2(right, fwd), half = 0.9;
      const edge = Math.abs(rel) > half ? (rel > 0 ? 1 : -1) : 0;
      const pos = Math.round(50 + Math.max(-1, Math.min(1, rel / half)) * 46);
      const dist = Math.round(Math.hypot(dx, dz));
      const key = `${t.label}|${pos}|${edge}|${dist}`;
      this.set('way', key, () => {
        e.way.classList.remove('hidden');
        e.wayMark.style.left = pos + '%';
        e.wayMark.classList.toggle('edge', edge !== 0);
        e.wayMark.classList.toggle('boss', t.label === BIG || t.label === BIGGER);
        (e.wayMark.firstElementChild as HTMLElement).textContent = edge < 0 ? '‹' : edge > 0 ? '›' : '';
        e.wayTxt.textContent = `${t.label}  ${dist} m`;
      });
    }
  }
}
