import type { Player } from './player';

export const difficulty = {
  easy: { health: 0.8, spawnRate: 0.8, damage: 0.7 },
  normal: { health: 1, spawnRate: 1, damage: 1 },
  hard: { health: 1.25, spawnRate: 1.25, damage: 1.3 },
};
export function newRun(mode: keyof typeof difficulty) {
  return { ...difficulty[mode], credits: 0, picks: 0 };
}
export const upgrades = [
  { label: 'Heavy hits +20%', apply(p: Player) { p.damageScale *= 1.2; } },
  { label: 'Reload time −15%', apply(p: Player) { p.reloadTime *= 0.85; } },
  { label: 'Max health +25', apply(p: Player) { p.maxHealth += 25; p.health += 25; } },
  { label: 'Stamina recovery +25%', apply(p: Player) { p.regen *= 1.25; } },
  { label: 'Magazine +4', apply(p: Player) { p.magSize += 4; } },
  { label: 'Move speed +10%', apply(p: Player) { p.speedScale *= 1.1; } },
];

