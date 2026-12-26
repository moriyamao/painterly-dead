import type { Player } from './player';

/** `ammo` is the share of every round found, and `saves` how often the story keeps your place: at each checkpoint, or only where a part begins. */
export const difficulty = {
  easy: { health: 0.8, spawnRate: 0.8, damage: 0.7, ammo: 1, saves: 'often' },
  normal: { health: 1, spawnRate: 1, damage: 1, ammo: 1, saves: 'often' },
  hard: { health: 1.25, spawnRate: 1.25, damage: 1.3, ammo: 1, saves: 'often' },
  nightmare: { health: 1.25, spawnRate: 1.25, damage: 1.5, ammo: 0.5, saves: 'rarely' },
} as const;
/** Steps at which even a nightmare is kept: the start of each part, and the two big fights. */
export const RARE = new Set(['ward', 'fuel', 'boss', 'climb', 'radio', 'gather', 'final', 'depot', 'gate', 'harbour', 'beacon', 'hulk']);
export function newRun(mode: keyof typeof difficulty) {
  return { ...(difficulty[mode] as { health: number; spawnRate: number; damage: number; ammo: number; saves: string }), credits: 0, picks: 0 };
}
export const upgrades = [
  { label: 'Heavy hits +20%', apply(p: Player) { p.damageScale *= 1.2; } },
  { label: 'Reload time −15%', apply(p: Player) { p.reloadTime *= 0.85; } },
  { label: 'Max health +25', apply(p: Player) { p.maxHealth += 25; p.health += 25; } },
  { label: 'Stamina recovery +25%', apply(p: Player) { p.regen *= 1.25; } },
  { label: 'Magazine +4', apply(p: Player) { p.magSize += 4; } },
  { label: 'Move speed +10%', apply(p: Player) { p.speedScale *= 1.1; } },
];

