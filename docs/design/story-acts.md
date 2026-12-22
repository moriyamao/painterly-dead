# Story: three acts

Target length 25 to 35 minutes (estimate, to be checked by playtests). Before this work the
story could be walked in about 70 seconds without fighting. Each stage below ships as its own
pull request and is played before the next one starts.

| Stage | Adds | Status |
|---|---|---|
| 0. Foundations | Story step list (`src/story.ts`), checkpoints, continue after death | done |
| 1. Blackout | Chained park shed (needs the bolt cutters missing from its pegboard), locked kiosk (needs a key from the laundry room), six notes to read | this change |
| 2. The building wakes up | Power-on repopulates cleared rooms, Brutes in the story, The Super hunts and then retreats, second floor with 4 or 5 rooms, shotgun | |
| 3. Last night | Radio call, lobby siege, final Super fight, run across the changed street to the transit office | |
| Waves | Endless option after wave 10 | |

## Rules for every stage
- **Placement:** the approved object standard holds. Aligned to walls, nothing overlapping or
  floating, clear walking lanes, a hit box on everything solid, no doors between rooms.
- **Speed:** 60 fps on Medium at 1280x720 on Intel Iris Xe. No new passes, no extra lights
  beyond the existing budget, no external assets.
- **No dead ends:** a key item is never placed behind the lock it opens, and the autopilot test
  finishes the story in every order the player can choose.
- **Steps:** a new objective is an entry in `STEPS`, with its text, its waypoint and its finish
  condition. Rules stay in `src/game.ts`.

## Act 1
- **Kiosk:** key on the folding table in room 4, the laundry. **Shed:** bolt cutters beside the bicycle
  in room 5; hold E for 2 s. Trying a door tells the player where its item is, and the waypoint follows.
- Either item can be found before its door is tried, and the three cans can be fetched in any order.
- Cutting the chain is loud: it alerts zombies within 30 m and brings two Walkers and a Runner.
- Two more Walkers (room 4, gas station), one ammo box in the kiosk and one health kit in the shed.
- Walking time alone, start to stairwell: 70 s before, 93 to 154 s now, depending on the route.
- Notes: `NOTES` in `src/story.ts`. The world waits while one is up. Waves mode has no locks or notes.

## Checkpoints
- Saved when fuel is poured, when the key or the cutters are picked up, and when a step marked `checkpoint` begins. One save, in this
  browser (`pd.save`). A new run replaces it only when it reaches its own first checkpoint.
- Continuing gives at least 50 health and 12 rounds. Living zombies keep their place and
  health, but any within 10 m of the player starts from a far spawn point instead.
- The run clock keeps the time spent after a checkpoint, so dying, quitting or going back cannot improve a best time.
- Winning clears the save. Waves mode has no checkpoints.
