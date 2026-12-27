// A player for tests/armor.spec.ts: walks, turns, sees and shoots like a person, with a person's delay and a hand that is not quite steady.
/** The clinic, with nobody in it but the player and him, who comes out of ward 4. */
window.clinic = (Game, up, CITY, at = [112, 47]) => {
  const g = window.ward ??= (() => { const g = new Game(); g.start(); g.city.begin(); for (let i = 0; i < 9 && g.getState().objective.step !== 'ward'; i++) { g.completeObjectiveStep(); g.advance(0.1); } return g; })();
  for (const z of g.zombies) g.scene.remove(z.group); for (const l of [g.zombies, g.moves.fires, g.moves.flasks]) l.length = 0; g.city.late = []; g.moves.stop(); g.phase = 'playing'; g.boss = g.talk = g.note = null; g.dread.update = () => {};
  Object.assign(g.player, { weapon: 'm16', rifleMag: 30, rifleReserve: 60, mag: 12, reserve: 24, grenades: 2, bottles: 0, burst: 0, fireCd: 0, reloadT: 0, dodgeT: 0, dodgeCd: 0, stamina: 100, exhausted: false, health: 1e5, maxHealth: 1e5, dead: false, god: false, keys: {}, vx: 0, vz: 0, act: null });
  const p = up(CITY, ...at), q = up(CITY, 121, 55.4), s = g.level.nav.randomNear(q.x, q.z, 1.5, () => 0.5) ?? q; g.teleportPlayer(p.x, 0, p.z);
  const z = g.boss = g.spawnZombie('armor', s.x, s.z); z.investigate(p.x, p.z); return { g, z, p: g.player };
};
window.fight = ({ g, z, p }, seed = 1, hz = 60, limit = 240, look = () => {}) => {
  let s = seed * 7919 + 1; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647, wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  g.rnd = rnd; z.dice = rnd; const seen = [], out = { time: 0, lost: 0, hits: 0, states: {}, shots: 0 }, start = p.health, side0 = rnd() < 0.5 ? 1 : -1; let side = side0, ex = 0, ey = 0, wait = 0, half = 0, nade = 1.5, last = '';
  for (let i = 0; i < limit * hz && z.state !== 'dead'; i++) {
    const dt = 1 / hz, dx = z.x - p.x, dz = z.z - p.z, d = Math.hypot(dx, dz), off = wrap(Math.atan2(-dx, -dz) - z.yaw);
    seen.push([z.state, off, z.stateT]); if (seen.length > 0.22 * hz) seen.shift(); const [state, was] = seen[0], back = Math.abs(was) > 2.05 && Math.abs(off) > 1.75, clear = !g.sightBlocked(p.x, p.z, z.x, z.z);
    if (state !== last) { last = state; if (state === 'brace') side = rnd() < 0.5 ? 1 : -1; } out.states[z.state] = (out.states[z.state] ?? 0) + dt; if (!half && z.phase === 2) half = out.time = i / hz;
    // the hand: it follows, and wanders
    if ((wait -= dt) <= 0) { wait = 0.25; ex = (rnd() - 0.5) * 0.09; ey = (rnd() - 0.5) * 0.07; } const want = Math.atan2(-dx, -dz) + ex, turn = wrap(want - p.yaw); p.yaw += Math.max(-7 * dt, Math.min(7 * dt, turn)); p.pitch = Math.atan2(1.85 - p.eyeY, d) + ey;
    // the legs
    const ux = dx / d, uz = dz / d, open = ['stuck', 'spent', 'reel', 'heed', 'shed'].includes(state); let mx = 0, mz = 0; const go = (a, b) => { mx += a; mz += b; };
    const round = (k) => go(-uz * k, ux * k), around = off > 0 ? -1 : 1;   // the way that leads behind him
    if (state === 'brace' || state === 'rush') round(side); else if ((state === 'bash' || state === 'wild') && d < 3.6) { go(-ux, -uz); round(0.5 * around); }
    else if (back) { round(around * 0.35); go(ux * (d - 3.6), uz * (d - 3.6)); } else if (open || d < 5) { round(around); go(ux * (d - 3) * 0.6, uz * (d - 3) * 0.6); } else if (d < 7) { go(-ux * 0.8, -uz * 0.8); round(0.6 * around); }
    const m = Math.hypot(mx, mz); p.keys = {};
    if (m > 0.25) { let a = Math.atan2(mx, mz), t = { x: 0, z: 0 }; for (const o of [0, 0.7, -0.7, 1.4, -1.4, 2.2, -2.2]) { const x = p.x + Math.sin(a + o) * 0.9, y = p.z + Math.cos(a + o) * 0.9; g.collide(x, y, 0.35, t); if (Math.hypot(t.x - x, t.z - y) < 0.05) { a += o; break; } }
      const k = wrap(a - p.yaw - Math.PI); if (Math.abs(k) < 1.2) p.keys.KeyW = true; if (Math.abs(k) > 1.95) p.keys.KeyS = true; if (k > 0.4 && k < 2.75) p.keys.KeyA = true; if (k < -0.4 && k > -2.75) p.keys.KeyD = true; if (p.keys.KeyW && !back && p.stamina > 25) p.keys.ShiftLeft = true; }
    // the trigger
    const left = p.rifleMag + p.rifleReserve; if (left === 0 && p.weapon === 'm16') g.switchWeapon('pistol');
    if (p.weapon === 'm16' && p.rifleMag <= (back ? 0 : 12) && p.reloadT <= 0 && left > p.rifleMag) g.reload(); if (p.weapon === 'pistol' && p.mag <= (back ? 0 : 5) && p.reloadT <= 0) g.reload(); if (p.weapon === 'pistol' && p.mag + p.reserve === 0) g.switchWeapon('knife');
    if (back && clear && Math.abs(turn) < 0.12 && (p.weapon !== 'knife' || d < 1.9)) g.attack();
    if ((nade -= dt) <= 0 && p.grenades && clear && !back && d > 5 && d < 9 && state === 'chase' && Math.abs(turn) < 0.05) { p.pitch = 0.02; if (g.moves.grenade()) nade = 12; }
    g.update(dt); look(i / hz); out.time = (i + 1) / hz;
  }
  p.keys = {}; return Object.assign(out, { half, lost: Math.round(start - p.health), dead: z.state === 'dead', rifle: p.rifleMag + p.rifleReserve, pistol: p.mag + p.reserve, grenades: p.grenades, hp: Math.round(z.hp), states: Object.fromEntries(Object.entries(out.states).map(([k, v]) => [k, Math.round(v * 10) / 10])) });
};
