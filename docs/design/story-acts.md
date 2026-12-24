# Story: five acts

[Five-act review and polish order](polish-roadmap.md) · [Timeline and script audit](narrative-audit.md)

Original planning target for length 25 to 35 minutes (estimate, to be checked by playtests). Before this work the
story could be walked in about 70 seconds without fighting. The table records the original milestones.

| Stage | Adds | Status |
|---|---|---|
| 0. Foundations | Story step list (`src/story.ts`), checkpoints, continue after death | done |
| 1. Blackout | Chained park shed (needs the bolt cutters missing from its pegboard), locked kiosk (needs a key from the laundry room), six notes to read | done |
| 2. The building wakes up | Power-on repopulates cleared rooms, Brutes in the story, Mr. Pruitt hunts and then retreats, floors 2 to 4, survivors to talk to, shotgun | done |
| 3. The last bus | Radio call, lobby siege, final fight with Mr. Pruitt, run across the changed street to the bus | done |
| 4. The depot | Bus depot, four new people, two of whom turn, a fuse, a gate to hold | done |
| 5. The harbour | Container yard, a flare, Mr. Okafor's goodbye, the jetty, a last boss, the ferry | done |
| Scenes and monsters | An opening, a scene between the acts, four new monsters, a bigger siege | done |
| Waves | Endless option after wave 10 | Deferred. Waves ends after ten. |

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
- **Power on:** Walkers, a Runner and a Brute return to the ground floor, always out of sight. Mr. Pruitt backs off at
  60 % health and breaks the barricade on the stairs. Enemies upstairs appear only then.
- **Floors:** the plan is `docs/design/condo-floors.json`; `src/level.ts` builds walls, doors and hit boxes from it and
  `src/condo/floor2.ts` to `floor4.ts` draw the furniture. Each storey has its own patch of the map
  (`src/floors.ts`), and crossing the middle of a stair landing moves the walker to the next one.
- **Errand:** survivors in 3B, spare key in 2B, battery in 2C, radio in 4A. Taking the battery brings Mr. Pruitt down:
  he hunts for up to a minute, or until he is at 40 %. Using the radio starts the fight on his own floor.
- One boss exists at a time. `superStage` says where he is in the story, and `least` is the health at which he leaves.

## Act 3
- **The last bus:** at 25 % health Mr. Pruitt leaves the fourth floor. Walk into 3B and the three survivors come along; they follow over the stairs.
- **Lobby:** the siege starts when everybody is down, or after 14 seconds at most. 15 seconds to prepare for the corridor and stairs, then five
  pushes from the corridor and the stairs, until 110 seconds have passed (`SIEGE` in `src/story.ts`). At most 22 are alive at once.
- **The survivors fight** wherever they are, from Act 2 on (`ARMS` in `src/game.ts`): Mr. Okafor with the spade, Ines with a pistol,
  Theo with a slingshot. They only take on zombies that already know about the player, and leave the last blow at Mr. Pruitt to them.
- **In the lobby** Ines gives 30 health when the player is below 45 (once in
  28 seconds), the three survivors call out the pushes. They cannot be hurt. Nobody talks to the player during this part.
- **Last fight:** Mr. Pruitt comes down once more and stays until he is dead. Then the sky warms, the street is
  open and the survivors run for the bus. Reaching it leads to Act 4.
- **Quiet stretches:** the enemies on storeys 1 and 2 stay away until the errand starts, the spare key or battery is taken, or 150 seconds pass; the harbour's until the flare is found, or 90 seconds (`QUIET` in `src/game.ts`).
  They only appear out of the player's sight. `quiet` in a save says they have not come yet.
- **Nena** is the voice on the radio. She waited at the transit office with her bus, stands at its door during the run (`NENA_AT`), and drives to the depot, her base.
- `superStage` 5 is his flight from the fourth floor and 6 the last fight.

## Acts 4 and 5
- Both live in `src/acts.ts`; the steps are in `STEPS`, the coordinates in `src/areas/spots.ts`, the lines in `src/talk-later.ts`.
  Each place is its own patch of the map (`src/floors.ts`), and a scene covers the ride between them (a title card when scenes are off).
- **The depot** is quiet on arrival: nobody hostile is there until Nena has said what she needs. Nena explains the gate, the fuse is in the workshop. Taking it makes Ben turn, in front of the player, and he bites Carlo,
  who turns as well. The fuse goes in the control-room panel; then hold the bus for 64 seconds (`HOLD`) while the gate opens.
  Mr. Okafor is bitten 50 seconds in.
- **The harbour:** the flare is in the customs shed. Mr. Okafor then says goodbye and turns; without a visit he turns after 40 seconds.
  Fire the flare on the jetty, hold for 74 seconds (`SIGNAL`) while the Drowned climb onto the jetty (`HARBOUR_CLIMBS`), kill The Undertow, and board the ferry. That is the ending.
- A run continued from a checkpoint enters its step again: `Acts.enter` puts the right people in the right place.

## The two bosses
- **Mr. Pruitt** (`boss`) was the caretaker. Acts 1 to 3 are about him; people speak of him as he.
- **The Undertow** (`hulk`) comes out of the harbour at the end of Act 5. At full health on Normal, 30 capped closed-arm shotgun hits would deal 2,100 damage. Actual shell use depends on range, aim, exposed-arm hits and other damage. At three quarters and at one quarter of his health he goes under: the torch dies, it is quiet, and he comes up behind the player. At half his arm tears open, and after a slam it is his weak spot. Each time somebody finds more ammunition. No boss has a health bar.

## Scenes
- `src/cutscene.ts` plays them, `src/scenes.ts` holds the shots. A scene has its own actors, so the run stands still and is
  exactly as it was when it ends. `advanceStory` looks for a scene named after the step that begins; `opening` belongs to a new run.
- They can be skipped, are not repeated when a checkpoint is continued, and are off under `?test` unless `&scenes=1` is given.

## Talking
- Spoken lines and the talk box are at the bottom of the screen. A question that has been asked is not offered again.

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
