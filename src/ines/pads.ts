import type { Chapter } from './chapter';
import { thumbs } from './keys';

const CSS = `
#iPads { position:absolute; inset:0; pointer-events:auto; touch-action:none; } #iPads.off { display:none; } #iPads.scene .ib { display:none; }
.ib { position:absolute; display:flex; align-items:center; justify-content:center; width:10.5cqh; height:10.5cqh; border-radius:50%; background:#0a0a0c6b; border:2px solid #e8dcc080; color:var(--bone); font-style:italic; font-size:1.9cqh; text-shadow:1px 1px 0 #000; touch-action:none; user-select:none; }
.ib.on { background:#b3261e99; } .ib.big { width:15cqh; height:15cqh; font-size:2.6cqh; border-color:#b3261ee6; }
#iStick { position:absolute; width:18cqh; height:18cqh; margin:-9cqh; border-radius:50%; border:2px solid #e8dcc073; background:#0a0a0c40; pointer-events:none; } #iStick.off { display:none; } #iStick i { position:absolute; left:50%; top:50%; width:8cqh; height:8cqh; margin:-4cqh; border-radius:50%; background:#e8dcc08c; }
body.touch #iState { left:50%; transform:translateX(-50%); bottom:2.5cqh; } body.touch #iAmmo { right:auto; left:60%; bottom:2.5cqh; } body.touch #iFeed { right:auto; left:2.5cqw; bottom:auto; top:26cqh; justify-items:start; } body.touch #iPrompt { top:54%; } body.touch #iHold { top:61%; } body.touch #iHear { top:65%; }
body.touch #iPick button, body.touch #iMenu button { min-height:9cqh; }
`;
/** [name, key it stands for, right, bottom, big] in parts of the frame. */
const PADS: [string, string, number, number, boolean?][] = [
  ['Use', 'KeyE', 4, 7, true], ['Aim', 'aim', 14.5, 5], ['Fire', 'fire', 14.5, 18], ['Crouch', 'KeyC', 4, 26], ['Light', 'KeyF', 4, 39], ['Reload', 'KeyR', 21.5, 5], ['Bottle', 'KeyG', 21.5, 18], ['Bandage', 'KeyH', 13.5, 31], ['Turn', 'KeyQ', 4, 52],
  ['Pockets', 'KeyI', 4, 76], ['Map', 'KeyM', 11.5, 76], ['Pause', 'pause', 19, 76],
];

/** Thumbs for Ines's chapter: the left one walks, the right one looks, and there is a button for everything else. */
export class Pads {
  private root = document.createElement('div'); private style = document.createElement('style'); private stick!: HTMLElement; private knob!: HTMLElement; private walk = -1; private look = -1; private at = [0, 0, 0, 0]; private aim!: HTMLElement; private seen = '';
  constructor(private c: Chapter, frame: HTMLElement) {
    this.style.textContent = CSS; document.head.append(this.style); this.root.id = 'iPads'; this.root.className = 'off'; this.root.innerHTML = '<div id="iStick" class="off"><i></i></div>';
    this.stick = this.root.firstElementChild as HTMLElement; this.knob = this.stick.firstElementChild as HTMLElement;
    for (const [name, code, right, bottom, big] of PADS) {
      const b = document.createElement('div'); b.className = 'ib' + (big ? ' big' : ''); b.textContent = name; b.style.right = right + 'cqw'; b.style.bottom = bottom + 'cqh'; if (code === 'aim') this.aim = b; this.root.append(b);
      b.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); b.setPointerCapture?.(e.pointerId); if (code === 'aim') { c.sights(b.classList.toggle('on')); return; } b.classList.add('on'); c.thumb(code, true); });
      const up = () => { if (code === 'aim') return; b.classList.remove('on'); c.thumb(code, false); }; b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up);
    }
    // Without this the browser would send a click after every touch, and that click would shoot.
    this.root.addEventListener('touchstart', (e) => e.preventDefault(), { passive: false });
    this.root.addEventListener('pointerdown', (e) => {
      e.preventDefault(); const r = this.root.getBoundingClientRect(); if (c.watching) { c.press(); return; }
      if ((e.clientX - r.left) / r.width < 0.45 && this.walk < 0) { this.walk = e.pointerId; this.at[0] = e.clientX; this.at[1] = e.clientY; this.stick.style.left = e.clientX - r.left + 'px'; this.stick.style.top = e.clientY - r.top + 'px'; this.knob.style.transform = ''; this.stick.classList.remove('off'); }
      else if (this.look < 0) { this.look = e.pointerId; this.at[2] = e.clientX; this.at[3] = e.clientY; }
    });
    this.root.addEventListener('pointermove', (e) => {
      if (e.pointerId === this.walk) { const R = this.stick.offsetWidth / 2 || 60; let x = (e.clientX - this.at[0]) / R, y = (e.clientY - this.at[1]) / R; const m = Math.hypot(x, y); if (m > 1) { x /= m; y /= m; } this.knob.style.transform = `translate(${x * R}px,${y * R}px)`; c.steer(x, -y); }
      else if (e.pointerId === this.look) { c.turn((e.clientX - this.at[2]) * 2.2, (e.clientY - this.at[3]) * 2.2); this.at[2] = e.clientX; this.at[3] = e.clientY; }
    });
    const end = (e: PointerEvent) => { if (e.pointerId === this.walk) this.stop(); if (e.pointerId === this.look) this.look = -1; }; this.root.addEventListener('pointerup', end); this.root.addEventListener('pointercancel', end);
    frame.append(this.root);
  }
  private stop() { this.walk = -1; this.stick.classList.add('off'); this.c.steer(0, 0); }
  /** Out of the way of a menu or a choice, and only a place to tap while a scene plays. */
  update(open: boolean) {
    const s = !thumbs() || open ? 'off' : this.c.watching ? 'scene' : ''; if (s === this.seen) return; this.seen = s; this.root.className = s; if (s) { this.stop(); this.look = -1; this.aim.classList.remove('on'); this.c.sights(false); }
  }
  dispose() { this.root.remove(); this.style.remove(); }
}
