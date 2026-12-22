# Story: three acts

Target length 25 to 35 minutes (estimate, to be checked by playtests). Before this work the
story could be walked in about 70 seconds without fighting. Each stage below ships as its own
pull request and is played before the next one starts.

| Stage | Adds | Status |
|---|---|---|
| 0. Foundations | Story step list (`src/story.ts`), checkpoints, continue after death | done |
| 1. Blackout | Chained park shed (needs the bolt cutters missing from its pegboard), locked kiosk (needs a key from the laundry room), six notes to read | done |
| 2. The building wakes up | Power-on repopulates cleared rooms, Brutes in the story, The Super hunts and then retreats, floors 2 to 4, survivors to talk to, shotgun | this change |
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

## Act 2
- **Power on:** Walkers, a Runner and a Brute return to the ground floor, always out of sight. The Super backs off at
  60 % health and breaks the barricade on the stairs. Enemies upstairs appear only then.
- **Floors:** the plan is `docs/design/condo-floors.json`; `src/level.ts` builds walls, doors and hit boxes from it and
  `src/condo/floor2.ts` to `floor4.ts` draw the furniture. Each storey has its own patch of the map
  (`src/floors.ts`), and crossing the middle of a stair landing moves the walker to the next one.
- **Errand:** survivors in 3B, spare key in 2B, battery in 2C, radio in 4A. Taking the battery brings The Super down:
  he hunts for up to a minute, or until he is at 40 %. Using the radio starts the fight on his own floor.
- One Super exists at a time. `superStage` says where he is in the story, and `least` is the health at which he leaves.

## Act 3
- **The last bus:** at 25 % health The Super leaves the fourth floor. Walk into 3B and the three survivors come along; they follow over the stairs.
- **Lobby:** the siege starts when everybody is down, or after 14 seconds at most. 15 seconds to board up, then three
  pushes from the corridor and the stairs, until 88 seconds have passed (`SIEGE` in `src/story.ts`).
- **The survivors fight** wherever they are, from Act 2 on (`ARMS` in `src/game.ts`): Mr. Okafor with the spade, Ines with a pistol,
  Theo with a slingshot. They only take on zombies that already know about the player, and leave the last blow at The Super to them.
- **In the lobby** Ines gives 30 health when the player is below 45 (once in
  28 seconds), Theo calls out each push. They cannot be hurt. Nobody talks to the player during this part.
- **Last fight:** The Super comes down once more and stays until he is dead. Then the sky warms, the street is
  open and the survivors run for the bus. Reaching it wins.
- `superStage` 5 is his flight from the fourth floor and 6 the last fight.

## Ammunition
- Besides the boxes in the rooms, zombies in the story may drop 4 rounds or 2 shells (`DROPS`): Walkers 12 %, Runners 16 %, Brutes 50 %,
  doubled when the player is nearly out, and at the latest on the ninth kill without any. At most 8 lie around, and saves do not keep them.

## Checkpoints
- Saved when fuel is poured, when the key or the cutters are picked up, and when a step marked `checkpoint` begins. One save, in this
  browser (`pd.save`). A new run replaces it only when it reaches its own first checkpoint.
- Continuing gives at least 50 health and 12 rounds. Living zombies keep their place and
  health, but any within 10 m of the player starts from a far spawn point instead.
- The run clock keeps the time spent after a checkpoint, so dying, quitting or going back cannot improve a best time.
- Winning clears the save. Waves mode has no checkpoints.
