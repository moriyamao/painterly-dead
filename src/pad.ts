import type { Game } from './game';

let held = 0, connected = false;
const axis = (v: number) => Math.sign(v) * Math.max(0, (Math.abs(v) - 0.18) / 0.82);
export function pollPad(g: Game, dt: number) {
  const pad = navigator.getGamepads?.()[0];
  const p = g.player;
  if (!pad || pad.mapping !== 'standard' || g.phase !== 'playing') {
    if (connected) {
      p.stick.x = p.stick.y = 0;
      if (held & 1) g.interactRelease();
      held = 0; connected = false;
    }
    return;
  }
  connected = true;
  p.stick.x = axis(pad.axes[0]); p.stick.y = -axis(pad.axes[1]);
  p.look(axis(pad.axes[2]) * dt * 1150, axis(pad.axes[3]) * dt * 850);
  let down = 0;
  for (let i = 0; i < pad.buttons.length; i++) if (pad.buttons[i].pressed) down |= 1 << i;
  const pressed = down & ~held;
  if (pressed & 1) g.interactPress();
  if (held & ~down & 1) g.interactRelease();
  if (pressed & 4) g.reload();
  if (pressed & 8) g.switchWeapon(p.weapon === 'pipe' ? 'pistol' : 'pipe');
  if (pressed & 128) g.wantFire = true;
  if (pressed & 512) g.pause();
  held = down;
}
