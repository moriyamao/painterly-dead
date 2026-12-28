import type { Game } from './game';
import type { PersonId } from './people';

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
  const lost = ['Ben', ...(benTold(g) ? [] : ['Carlo']), 'Mr. Okafor', ...(joyBitten(g) ? ['Joy'] : [])], grace = forGrace(g);
  return [`You made it onto the ferry. ${NUMBER[aboard(g).length + 1]} of you. It's getting light.`,
    ...(grace ? [grace] : []), ...(g.items.has('bell') ? ['You still have the little brass bell. Mr. Pruitt only wanted somebody to look after it.'] : []), ...(joyBitten(g) ? ['Joy\'s two boys are waiting on the island. Somebody has to tell them.'] : []),
    `You left ${lost.slice(0, -1).join(', ')} and ${lost.at(-1)} behind.`];
}
