import type { Game } from './game';
import type { PersonId } from './people';
import { dizonGot, ordered } from './talk-squad';

/** What Ines did in her own chapter, if it was ever played to the end on this computer. */
export interface Night { first: string; second: string; tess: boolean }
export const NIGHT: Record<string, string> = { ruel: 'our security guard', cora: 'a woman who only came in about her wrist', dely: 'Dely from the front desk', lito: 'Lito, who worked with me' };
export function night(): Night | null {
  try { const n = JSON.parse(localStorage.getItem('pd.ines.done') ?? 'null') as Night | null; return n && Object.hasOwn(NIGHT, n.first) && Object.hasOwn(NIGHT, n.second) ? { first: n.first, second: n.second, tess: n.tess === true } : null; } catch { return null; }
}
export function nightTold(): string[] {
  const n = night(); if (!n) return ['Yeah. I don\'t want to talk about it.'];
  return ['I was on the night shift. Two people came in bitten on Sunday, and I only had enough medicine for one of them.', `I gave it to ${NIGHT[n.first]}. Then it happened again the next day, and I gave it to ${NIGHT[n.second]}.`,
    n.tess ? 'I got one patient out of there, an old lady called Tess. One, out of the whole place.' : 'There was an old lady called Tess, too. I left her in the staff room and told her to keep the door shut.'];
}
/** Who lives. It follows from what was said and done, which is kept in `game.said` with everything else. */
/** Ben owned up to the bite in time, so Carlo was nowhere near him. */
export const benTold = (g: Game) => g.said.has('mechanic:tell');
/** Nobody got the thing off Joy on the jetty. */
export const joyBitten = (g: Game) => g.said.has('cleaner:bitten');

/** On the ferry, besides the player. */
export function aboard(g: Game): PersonId[] {
  return ['nurse', 'student', 'driver', ...(joyBitten(g) ? [] : ['cleaner' as const]), ...(benTold(g) ? ['conductor' as const] : [])];
}
/** What Mr. Okafor was told last. Nothing if nobody came to him. */
export function forGrace(g: Game): string {
  return g.said.has('groundskeeper:promise') ? 'For Grace. He was thinking of you.' : g.said.has('groundskeeper:sorry') ? 'Mr. Okafor asked you to go on without him.' : '';
}
const NUMBER = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six'];
/** The last screen, a paragraph each. */
export function ending(g: Game): string[] {
  const n = g.squad.carried, had = dizonGot(g), squad = [
    n.length ? `You brought back ${n.length === 1 ? n[0] + '\'s dog tags' : `the dog tags of ${n.slice(0, -1).join(', ')} and ${n.at(-1)}`}.` : 'Nobody found out what happened to the first team.',
    had === 'medkit' ? 'Dizon is in a hospital bed on the island, complaining about the food.' : had === 'ammo' ? 'Nobody went back for Dizon.' : had === 'stay' ? 'Dizon wasn\'t alone.' : g.said.has('corporal:met') ? 'Dizon waited in the clinic for somebody to come back.' : ''].filter(Boolean);
  if (g.squad.flown) return ['You got into the helicopter, and nobody in it said anything on the way back.', 'The others made it to the ferry without you. Ines counted them twice.', ...squad];
  return [...boat(g), ...squad, ...(ordered(g) === 'no' ? ['You disobeyed an order. Nobody has asked you about it yet.'] : ordered(g) === 'yes' ? ['The seat in the helicopter was empty.'] : [])];
}
function boat(g: Game): string[] {
  const lost = ['Ben', ...(benTold(g) ? [] : ['Carlo']), 'Mr. Okafor', ...(joyBitten(g) ? ['Joy'] : [])], grace = forGrace(g);
  return [`You made it onto the ferry. ${NUMBER[aboard(g).length + 1]} of you. It's getting light.`,
    ...(grace ? [grace] : []), ...(g.items.has('bell') ? ['You still have the little brass bell. Mr. Pruitt only wanted somebody to look after it.'] : []), ...(joyBitten(g) ? ['Joy\'s two boys are waiting on the island. Somebody has to tell them.'] : []),
    `You left ${lost.slice(0, -1).join(', ')} and ${lost.at(-1)} behind.`];
}
