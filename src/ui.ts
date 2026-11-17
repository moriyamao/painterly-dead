import type { Game, Phase } from './game';
import type { Painter } from './painter';
import { MAG } from './player';

const $ = (id: string) => document.getElementById(id)!;

/** DOM HUD + screens. Values are cached so the DOM is only touched when something changes. */
export class UI {
  private last: Record<string, string | number> = {};
  private el = {
    hud: $('hud'), title: $('title'), pause: $('pause'), death: $('death'), win: $('win'),
    hp: $('hpFill'), st: $('stFill'), ammoMain: $('ammoMain'), ammoSub: $('ammoSub'), objective: $('objective'), inv: $('inv'),
    prompt: $('prompt'), hold: $('hold'), holdFill: $('holdFill'), msg: $('msg'), boss: $('boss'), bossFill: $('bossFill'),
    vignette: $('vignette'), fps: $('fps'), winStats: $('winStats'), bench: $('bench'),
  };

  private set(key: string, v: string | number, apply: (v: any) => void) {
    if (this.last[key] === v) return;
    this.last[key] = v;
    apply(v);
  }

  showPhase(p: Phase, g: Game) {
    const e = this.el;
    e.title.classList.toggle('hidden', p !== 'title');
    e.pause.classList.toggle('hidden', p !== 'paused');
    e.death.classList.toggle('hidden', p !== 'dead');
    e.win.classList.toggle('hidden', p !== 'won');
    e.hud.classList.toggle('hidden', p === 'title' || p === 'won');
    if (p === 'won') {
      const m = Math.floor(g.time / 60), s = Math.floor(g.time % 60);
      e.winStats.textContent = `The Super is down and the stairwell is clear. Time ${m}:${String(s).padStart(2, '0')}, ${g.kills} put to rest, ${Math.round(g.player.health)} health left.`;
    }
  }

  bench(text: string) { this.el.bench.textContent = text; this.el.bench.classList.toggle('hidden', !text); }

  update(g: Game, painter: Painter, fps: number) {
    const e = this.el, p = g.player;
    this.set('hp', Math.round(p.health), (v) => { e.hp.style.width = v + '%'; });
    this.set('st', Math.round(p.stamina), (v) => { e.st.style.width = v + '%'; });
    const pistol = p.weapon === 'pistol';
    this.set('ammo', pistol ? `${p.mag} / ${p.reserve}` : 'Pipe', (v) => { e.ammoMain.textContent = v; });
    this.set('ammoSub', pistol ? (p.reloadT > 0 ? 'Reloading...' : p.mag === 0 ? 'Empty. R to reload' : `Pistol  ${MAG}-round`) : (p.stamina < 15 ? 'Too tired to swing' : 'Lead pipe'), (v) => { e.ammoSub.textContent = v; });
    this.set('obj', g.objectiveText(), (v) => { e.objective.innerHTML = v; });
    this.set('inv', `Boards ${p.boards}   Fuel ${p.fuel}`, (v) => { e.inv.textContent = v; });
    this.set('prompt', g.prompt, (v) => { e.prompt.textContent = v; });
    const hold = Math.round(Math.min(1, g.holdFrac) * 50) * 2;
    this.set('hold', hold, (v) => { e.hold.classList.toggle('hidden', v <= 0); e.holdFill.style.width = v + '%'; });
    this.set('msg', g.messageT > 0 ? g.message : '', (v) => { e.msg.textContent = v; });
    const boss = g.boss && !g.bossDead ? Math.max(1, Math.round((g.boss.hp / g.boss.maxHp) * 100)) : 0;
    this.set('boss', boss, (v) => { e.boss.classList.toggle('hidden', v <= 0); e.bossFill.style.width = v + '%'; });
    const low = p.health < 30 && !p.dead ? (1 - p.health / 30) * (0.35 + 0.15 * Math.sin(g.time * 6)) : 0;
    const vig = Math.round(Math.min(1, p.damageFlash * 0.9 + low + (p.dead ? 0.8 : 0)) * 20) / 20;
    this.set('vig', vig, (v) => { e.vignette.style.opacity = String(v); });
    this.set('fps', `${Math.round(fps)} fps  ${Math.round(painter.strokeCount / 1000)}k strokes  ${painter.preset}${painter.plain ? '  plain' : ''}`, (v) => { e.fps.textContent = v; });
  }
}
