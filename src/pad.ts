import type { Game } from './game';

let held = 0, connected = false;
const axis = (v: number) => Math.sign(v) * Math.max(0, (Math.abs(v) - 0.18) / 0.82);
export function pollPad(g: Game, dt: number) {
  const pad = navigator.getGamepads?.()[0];
  const p = g.player;
  if (!pad || pad.mapping !== 'standard' || g.phase !== 'playing') {
    if (connected) {
      p.stick.x = p.stick.y = 0; p.wantBack = false;
      if (held & 1) g.interactRelease();
      held = 0; connected = false;
    }
    return;
  }
  connected = true;
  if (g.talk) {
    // Up and down choose, A answers, Start still pauses. Buttons already down when it opened do not count.
    p.stick.x = p.stick.y = 0;
    let down = 0;
    for (let i = 0; i < pad.buttons.length; i++) if (pad.buttons[i].pressed) down |= 1 << i;
    if (pad.axes[1] < -0.6) down |= 1 << 12; else if (pad.axes[1] > 0.6) down |= 1 << 13;
    const pressed = down & ~held;
    held = down;
    if (pressed & 1 << 12) g.talk.move(-1);
    if (pressed & 1 << 13) g.talk.move(1);
    if (pressed & 1) g.interactPress(); else if (!(down & 1)) g.interactRelease();
    if (pressed & 512) g.pause();
    return;
  }
  if (g.cinema.on) {
    let down = 0; for (let i = 0; i < pad.buttons.length; i++) if (pad.buttons[i].pressed) down |= 1 << i;
    p.stick.x = p.stick.y = 0;
    if (down & ~held & 512) g.pause(); else if (down & ~held & 3) g.cinema.skip();
    held = down; return;
  }
  if (g.bag) {
    let down = 0; for (let i = 0; i < pad.buttons.length; i++) if (pad.buttons[i].pressed) down |= 1 << i;
    p.stick.x = p.stick.y = 0;
    if (down & ~held & (1 | 2 | 256)) g.toggleBag();
    held = down; return;
  }
  p.stick.x = axis(pad.axes[0]); p.stick.y = -axis(pad.axes[1]);
  p.look(axis(pad.axes[2]) * dt * 1150, axis(pad.axes[3]) * dt * 850);
  let down = 0;
  for (let i = 0; i < pad.buttons.length; i++) if (pad.buttons[i].pressed) down |= 1 << i;
  const pressed = down & ~held;
  p.wantBack = !!(down & (1 << 6 | 1 << 11));   // the left trigger, or the right stick pushed in
  if (pressed & 1) g.interactPress();
  if (held & ~down & 1) g.interactRelease();
  if (pressed & 4) g.reload();
  if (pressed & 8) g.cycleWeapon();
  if (pressed & 128) g.wantFire = true;
  if (pressed & 512) g.pause();
  if (pressed & 256) g.toggleBag();
  // B dodges, the right bumper kicks, the left one throws, and down on the pad is for a bandage.
  if (pressed & 2) g.moves.dodge();
  if (pressed & 32) g.moves.kick();
  if (pressed & 16) g.moves.throwBottle();
  if (pressed & 1 << 13) g.moves.bandage();
  // Up is a grenade, left a medkit, and right makes one.
  if (pressed & 1 << 12) g.moves.grenade();
  if (pressed & 1 << 14) g.moves.useKit();
  if (pressed & 1 << 15) g.moves.craftKit();
  if (pressed & 1 << 10) g.moves.ring();   // the left stick pushed in
  held = down;
}
