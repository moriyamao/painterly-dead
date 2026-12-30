// A player for tests/armor.spec.ts: walks, turns, sees and shoots like a person, with a person's delay and a hand that is not quite steady.
/** The clinic, with nobody in it but the player and him, who comes out of ward 4. */
window.clinic = (Game, up, CITY, at = [112, 47]) => {
  const g = window.ward ??= (() => { const g = new Game(); g.start(); g.city.begin(); for (let i = 0; i < 9 && g.getState().objective.step !== 'ward'; i++) { g.completeObjectiveStep(); g.advance(0.1); }
    // Only what stands near the clinic: the rest of the world is a long way off, and testing it takes all the time.
    const near = g.level.colliders.filter((b) => b.maxX > 290 + 80 && b.minX < 290 + 160); g.level.colliders.length = 0; for (const b of near) g.level.colliders.push(b); return g; })();
  for (const z of g.zombies) g.scene.remove(z.group); for (const l of [g.zombies, g.moves.fires, g.moves.flasks]) l.length = 0; g.city.late = []; g.moves.stop(); g.phase = 'playing'; g.boss = g.talk = g.note = null; g.dread.update = () => {};
  Object.assign(g.player, { weapon: 'm16', rifleMag: 30, rifleReserve: 60, mag: 12, reserve: 24, grenades: 2, bottles: 0, burst: 0, fireCd: 0, reloadT: 0, dodgeT: 0, dodgeCd: 0, stamina: 100, exhausted: false, health: 1e5, maxHealth: 1e5, dead: false, god: false, keys: {}, vx: 0, vz: 0, act: null });
  const p = up(CITY, ...at), q = up(CITY, 121, 55.4), s = g.level.nav.randomNear(q.x, q.z, 1.5, () => 0.5) ?? q; g.teleportPlayer(p.x, 0, p.z);
  const z = g.boss = g.spawnZombie('armor', s.x, s.z); z.investigate(p.x, p.z); return { g, z, p: g.player };
};
window.fight = ({ g, z, p }, seed = 1, hz = 60, limit = 240, look = () => {}, who = {}) => {
  // `delay` is how late things are seen, `hand` how far the aim wanders, `late` how long a run-up is watched before stepping aside, `waste` the share of shots at the plates, `asleep` the share of run-ups not noticed at all.
  const { delay, hand, late, waste, asleep } = { delay: 0.22, hand: 0.09, late: 0.55, waste: 0, asleep: 0, ...who };
  let s = seed * 7919 + 1; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647, wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  g.rnd = rnd; z.dice = rnd; const seen = [], out = { time: 0, states: {} }, start = p.health, t0 = { x: 0, z: 0 }, dt = 1 / hz;
  let ex = 0, ey = 0, wait = 0, half = 0, dull = false, nade = 1.5, think = 0, way = null, sprint = false, doze = false, before = '';
  const free = (x, y) => { g.collide(x, y, 0.4, t0); return Math.hypot(t0.x - x, t0.z - y) < 0.05; };
  for (let i = 0; i < limit * hz && z.state !== 'dead'; i++) {
    const dx = z.x - p.x, dz = z.z - p.z, d = Math.hypot(dx, dz), off = wrap(Math.atan2(-dx, -dz) - z.yaw);
    seen.push([z.state, off, z.stateT]); if (seen.length > delay * hz) seen.shift(); const [state, was, since] = seen[0], back = Math.abs(was) > 1.95 && Math.abs(off) > 1.85, clear = !g.sightBlocked(p.x, p.z, z.x, z.z);
    if (z.state === 'brace' && before !== 'brace') doze = rnd() < asleep; before = z.state;
    out.states[z.state] = (out.states[z.state] ?? 0) + dt; if (!half && z.phase === 2) half = i / hz;
    // the hand: it follows, and wanders
    if ((wait -= dt) <= 0) { wait = 0.25; ex = (rnd() - 0.5) * hand; ey = (rnd() - 0.5) * hand * 0.8; dull = rnd() < waste; }
    const want = Math.atan2(-dx, -dz) + ex, turn = wrap(want - p.yaw); p.yaw += Math.max(-7 * dt, Math.min(7 * dt, turn)); p.pitch = Math.atan2(1.85 - p.eyeY, d) + ey;
    // the legs: ten times a second, the best of sixteen ways to go, or none
    if ((think -= dt) <= 0) {
      think = 0.1; const open = ['stuck', 'spent', 'reel', 'heed', 'shed'].includes(state), run = !doze && (state === 'rush' || (state === 'brace' && since > late)); let best = -1e9; way = null; sprint = run || (!back && (open || d < 4)) || d < 2.6;
      for (let k = -1; k < 16; k++) {
        const a = k * Math.PI / 8, step = k < 0 ? 0 : 1; if (step && (!free(p.x + Math.sin(a) * 0.5, p.z + Math.cos(a) * 0.5) || !free(p.x + Math.sin(a), p.z + Math.cos(a)))) continue;
        const reach = step && free(p.x + Math.sin(a) * 2, p.z + Math.cos(a) * 2) ? 2 : step, x = p.x + Math.sin(a) * reach, y = p.z + Math.cos(a) * reach, qx = x - z.x, qz = y - z.z, q = Math.hypot(qx, qz), face = Math.abs(wrap(Math.atan2(qx, qz) - z.yaw));
        let score = -0.3 * +!!step + 0.4 * reach + (g.sightBlocked(x, y, z.x, z.z) ? -2 : 0) - (q < 2.7 ? (2.7 - q) * 5 : 0);
        if (run) score += Math.min(2.2, Math.abs(qx * Math.cos(z.yaw) - qz * Math.sin(z.yaw))) * 4;   // out of his line
        else if (open || back) score += face * 2.4 - Math.abs(q - 4) * 0.8; else score += -Math.abs(q - 7) + face * 0.5;
        if (score > best) { best = score; way = step ? a : null; }
      }
    }
    p.keys = {};
    if (way !== null) { const k = wrap(way - p.yaw - Math.PI); if (sprint && p.stamina > 15 && Math.abs(k) > 0.5) { p.yaw += Math.max(-9 * dt, Math.min(9 * dt, k)); } if (Math.abs(k) < 1.2) p.keys.KeyW = true; if (Math.abs(k) > 1.95) p.keys.KeyS = true; if (k > 0.4 && k < 2.75) p.keys.KeyA = true; if (k < -0.4 && k > -2.75) p.keys.KeyD = true; if (sprint && p.keys.KeyW) p.keys.ShiftLeft = true; }
    // the trigger
    const left = p.rifleMag + p.rifleReserve, m = p.weapon; if (left === 0 && m === 'm16') g.switchWeapon('pistol');
    if (m === 'm16' && p.rifleMag <= (back ? 0 : 14) && p.reloadT <= 0 && left > p.rifleMag) g.reload(); if (m === 'pistol' && p.mag <= (back ? 0 : 6) && p.reloadT <= 0) g.reload(); if (m === 'pistol' && p.mag + p.reserve === 0) g.switchWeapon('knife');
    if ((back || dull) && clear && Math.abs(turn) < 0.12 && (m !== 'knife' || d < 1.9)) g.attack();
    if ((nade -= dt) <= 0 && p.grenades && clear && !back && d > 5 && d < 9 && state === 'chase' && Math.abs(turn) < 0.05) { p.pitch = 0.02; if (g.moves.grenade()) nade = 14; }
    g.update(dt); look(i / hz); out.time = (i + 1) / hz;
  }
  p.keys = {}; return Object.assign(out, { half, lost: Math.round(start - p.health), dead: z.state === 'dead', rifle: p.rifleMag + p.rifleReserve, pistol: p.mag + p.reserve, grenades: p.grenades, hp: Math.round(z.hp), states: Object.fromEntries(Object.entries(out.states).map(([k, v]) => [k, Math.round(v * 10) / 10])) });
};
