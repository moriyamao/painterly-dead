# Blueprint brief: bigger depot, bigger harbour, and a boss on the bus

The owner wants Acts 4 and 5 to be larger places, and a new boss fight on the drive between them. GPT draws the blueprint. Claude builds it. Please write design files only, no game code.

## Work here
- Base: the tip of local branch `feat/pacing`, which holds this brief. Use a new worktree and a new branch, `codex/act4-5-blueprint`. Leave `feat/pacing` and its worktree alone. No push, no merge.
- Read first: `src/areas/spots.ts`, `src/areas/depot*.ts`, `src/areas/harbour*.ts`, `src/chores.ts`, `src/story.ts`, `src/interiors/bus.ts`, `docs/interiors/INVENTORY.md`.

## What to deliver
1. `docs/design/depot-expansion.json`, `docs/design/harbour-expansion.json` and `docs/design/bus-ride.json`
2. One top-down SVG per place, drawn from the same numbers
3. `docs/design/act4-5-expansion.md`: one page on the route, the scares and the boss

Use the format of `docs/design/condo-floors.json`: metres, `rect` is `[x0, z0, x1, z1]`, coordinates local to each place. For every area give rooms or zones, walls with gaps, doors, windows, furniture with `rect`, `height`, `faces` and `solid`, zombies, items, lights and notes.

## Depot (Act 4)
Today: x 2..38, z 4..34. One hall, z 4..20, and four rooms south of it. Keep all of it exactly where it is, and add to it.
- Hard limits for everything in the depot: x -8..44. Grow north (z down to -40) and south (z up to 75).
- Ideas to improve on: an outdoor bus yard with parked buses to walk between, a service tunnel under or beside the pit, an office floor's worth of rooms at ground level, a ticket hall.
- Steps today, in order: talk to Nena, get the fuel can, fill it at the pump, pour it into the bus, get the fuse, Ben and Carlo turn, fit the fuse, unlock the gate, hold the bus for 64 seconds, get on. Say which of these should move into the new areas.

## Harbour (Act 5)
Today: x 0..40, z -10..36, and a jetty x 18..28, z -34..-10. Keep the jetty, the shed and the container yard where they are.
- Hard limits for everything in the harbour: x -4..60. Grow east (x 40..60, water today), south (z up to 80) and along the water north of z -10.
- Ideas to improve on: a fish market, a ferry terminal with a waiting room, a dry dock with a ship up on blocks, a second pier.
- Steps today, in order: flare gun in the shed, Mr. Okafor's goodbye, a flare by the upturned boat, the key on the forklift, open the dock gate, fire the flare from the tower, hold the dock, the big boss, tie the ferry's rope, get on.

## The bus ride and its boss (new, between the two)
Nena drives from the depot to the harbour at night. Something climbs onto the roof. The player is inside with everybody else.
- Give: who or what it is, how it looks, its size in metres, how it moves on the roof and gets an arm or its head inside, its phases, each attack with its warning and timing in seconds, where the player can stand, what hurts it, and how the fight ends.
- Bus inside: the body is 6.2 m long, 2.2 m wide and 2.5 m high outside (`src/interiors/bus.ts`), and has no inside yet. Eight people have to fit, so say if the inside should be drawn larger than the outside. The street scrolls past, so the bus itself stays still in the world.
- It must be scary and not easy. No health bar. It must not look or behave like Mr. Pruitt or the harbour boss.
- The bus must arrive with Nena, Ines, Theo, Joy, Mr. Okafor and sometimes Carlo alive. Mr. Okafor has already been bitten.

## Rules the owner set
- Furniture sits flush to a wall, or is centred on a window, door, rug or lamp. Rooms are full, with one clear purpose, and nothing blocks a route.
- Routes are at least 1.4 m wide, doors 1.4 m or wider, and every item can be reached.
- People talk in plain everyday sentences. No clipped one-line fragments, and no word the player hasn't had explained.
- 60 fps on a laptop with built-in graphics: no new lights beyond what each place has, no downloads, no imported models.
