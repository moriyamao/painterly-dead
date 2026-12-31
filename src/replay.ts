import { Game } from './game';
import { checked, loadSave, STEPS, up, type Save } from './story';
import { loadRecord } from './ui';
import { CITY, HARBOUR } from './floors';

/**
 * Starting again from any part of the story that has been reached. The first save of each part is kept beside the one `Continue` uses.
 * A part reached before these were kept is played through unseen up to its door, and given what a careful player would be carrying there.
 */
export const PARTS: Record<string, string> = {
  card: 'The city', cover: 'The hotel balcony', bautista: 'The clinic gate', fuel: 'Marrow Court', boss: 'The caretaker', climb: 'Upstairs', gather: 'Getting them down', siege: 'The siege',
  depot: 'The depot', hold: 'The depot gate', leave: 'The bus ride', harbour: 'The harbour', hulk: 'The last fight',
};
/** Where that part finds the player, and what they are looking at. The others put the player down themselves. */
const STAND: Record<string, [floor: number, x: number, z: number, lookX: number, lookZ: number]> = {
  card: [CITY, 140, 22, 160, 47], cover: [CITY, 173.6, 62.4, 169.8, 54.35], bautista: [CITY, 104, 47, 121, 51], boss: [0, 33.5, 23.6, 32.6, 12], climb: [0, 30, 14, 30, 5],
  gather: [3, 4.6, 24.8, 9, 24.8], siege: [0, 29.5, 10.5, 36, 14], hulk: [HARBOUR, 23, -17, 23, -1],
};
const KEY = 'pd.parts', FAR = 'pd.far', place = (id: string) => STEPS.findIndex((k) => k.id === id);

function kept(): Record<string, Save> {
  try {
    const all = JSON.parse(localStorage.getItem(KEY) ?? 'null') ?? {}, out: Record<string, Save> = {};
    for (const id of Object.keys(PARTS)) { const s = checked(all[id]); if (s?.step === id) out[id] = s; }
    return out;
  } catch { return {}; }
}
/** A step has begun: if a part of the story begins with it, keep how the player came to it. */
export function keepPart(s: Save) {
  if (!Object.hasOwn(PARTS, s.step)) return;
  try { localStorage.setItem(KEY, JSON.stringify({ ...kept(), [s.step]: s })); } catch { /* storage refused or full: the list is only shorter */ }
}
/** What can be chosen: everything once the story has been finished, otherwise as far as anybody came on this computer. */
export function reached(): string[] {
  const have = kept(), save = loadSave(); let far = Math.max(-1, save ? place(save.step) : -1, ...Object.keys(have).map(place));
  // Going back to an early part writes over the save, so how far they once came is remembered by itself.
  try { far = Math.max(far, place(localStorage.getItem(FAR) ?? '')); if (far >= 0) localStorage.setItem(FAR, STEPS[far].id); } catch { /* storage refused */ }
  if (loadRecord()) far = Infinity;
  return Object.keys(PARTS).filter((id) => place(id) <= far);
}
/** The save to begin that part with, at the difficulty that is chosen now. */
export function partSave(id: string, mode: Save['mode']): Save | null {
  const s = kept()[id] ?? walk(id, mode); return s && { ...s, mode };
}

/** Do what every step before this one asks, without showing any of it. */
function walk(id: string, mode: Save['mode']): Save | null {
  const g = new Game(false, mode), to = place(id), p = g.player;
  try {
    g.campaign = true; g.cinema.enabled = false; g.phase = 'playing'; g.city.begin(); g.setGodMode(true);
    for (let i = 0; i < 90 && g.step < to; i++) { g.completeObjectiveStep(); if (g.cover.on) g.cover.complete(); g.advance(0.1); }
    if (g.step !== to) return null;
    const s = STAND[id];
    if (s) { const q = up(s[0], s[1], s[2]), to = up(s[0], s[3], s[4]), at = g.level.nav.isBlocked(q.x, q.z) ? g.level.nav.randomNear(q.x, q.z, 1.5, () => 0.5) ?? q : q; g.teleportPlayer(at.x, 0, at.z); g.lookAt(to.x, to.z, 1.5); p.pitch = 0; }
    p.health = p.maxHealth; p.rifleReserve = Math.max(p.rifleReserve, g.ration(90)); p.bandages = Math.max(p.bandages, 2); p.grenades = Math.max(p.grenades, 1); p.reserve = Math.max(p.reserve, g.ration(24)); p.weapon = 'm16';
    if (to >= place('climb')) { p.hasShotgun = true; p.tube = Math.max(p.tube, 5); p.shells = Math.max(p.shells, g.ration(12)); p.medkits = Math.max(p.medkits, 1); }
    if (to >= place('gather')) { p.hasAxe = true; p.bottles = Math.max(p.bottles, 1); }
    g.skipped = true; g.kills = g.shots = g.hits = g.headshots = 0; g.time = 0; g.checkpoint = null; g.saveCheckpoint(false);
    return checked(JSON.parse(JSON.stringify(g.checkpoint)));
  } finally { g.batch.dispose(); }
}
