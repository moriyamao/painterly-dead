# Story: five acts

Target length 25 to 35 minutes (estimate, to be checked by playtests). Before this work the
story could be walked in about 70 seconds without fighting. Each stage below ships as its own
pull request and is played before the next one starts.

| Stage | Adds | Status |
|---|---|---|
| 0. Foundations | Story step list (`src/story.ts`), checkpoints, continue after death | done |
| 1. Blackout | Chained park shed (needs the bolt cutters missing from its pegboard), locked kiosk (needs a key from the laundry room), six notes to read | done |
| 2. The building wakes up | Power-on repopulates cleared rooms, Brutes in the story, Mr. Pruitt hunts and then retreats, floors 2 to 4, survivors to talk to, shotgun | done |
| 3. Last night | Radio call, lobby siege, final boss fight, run across the changed street to the bus | done |
| 4. The depot | Bus depot, four new people, two of whom turn, a fuse, a gate to hold | done |
| 5. The harbour | Container yard, a flare, Mr. Okafor's goodbye, the jetty, a last boss, the ferry | done |
| Scenes and monsters | An opening, a scene between the acts, four new monsters, a bigger siege | this change |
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
- **Power on:** Walkers, a Runner and a Brute return to the ground floor, always out of sight. Mr. Pruitt backs off at
  60 % health and breaks the barricade on the stairs. Enemies upstairs appear only then.
- **Floors:** the plan is `docs/design/condo-floors.json`; `src/level.ts` builds walls, doors and hit boxes from it and
  `src/condo/floor2.ts` to `floor4.ts` draw the furniture. Each storey has its own patch of the map
  (`src/floors.ts`), and crossing the middle of a stair landing moves the walker to the next one.
- **Quiet climb:** the enemies on the second and third floors (storeys 1 and 2) are held back until the survivors send the player on the errand,
  the spare key or the battery is taken, or 150 seconds pass (`QUIET_STOREYS`, `QUIET_CLIMB` in `src/game.ts`). The way up to 3B belongs to the dark and to `src/dread.ts`.
- **Errand:** survivors in 3B, spare key in 2B, battery in 2C, radio in 4A. Taking the battery brings Mr. Pruitt down:
  he hunts for up to 40 seconds (`CHASE`), or until he is at 40 %. His keys jingle wherever he walks, and he mutters what a caretaker says (`MUTTERS`). This is the meeting to get away from, not to win. Using the radio sends him up to his own floor to wait; there is no fight there.
- One boss exists at a time. `superStage` says where he is in the story, and `least` is the health at which he leaves.

## Act 3
- **The last bus:** after the radio call, walk into 3B and the three survivors come along; they follow over the stairs.
- **Lobby:** the siege starts when everybody is down, or after 14 seconds at most. 15 seconds to board up, then five
  pushes from the corridor and the stairs, until 110 seconds have passed (`SIEGE` in `src/story.ts`). At most 22 are alive at once.
- **The survivors fight** wherever they are, from Act 2 on (`ARMS` in `src/game.ts`): Mr. Okafor with the spade, Ines with a pistol,
  Theo with a slingshot. They only take on zombies that already know about the player, and leave the last blow at Mr. Pruitt to them.
- **In the lobby** Ines gives 30 health when the player is below 45 (once in
  28 seconds), Theo calls out each push. They cannot be hurt. Nobody talks to the player during this part.
- **Last fight:** Mr. Pruitt comes down once more and stays until he is dead. Then the sky warms, the street is
  open and the survivors run for the bus. Reaching it leads to Act 4.
- `superStage` 5 means he has gone up to wait after the radio call, and 6 is the last fight. A save from the old `hunt` step continues at `gather`.

## Acts 4 and 5
- Both live in `src/acts.ts`; the steps are in `STEPS`, the coordinates in `src/areas/spots.ts`, the lines in `src/talk-later.ts`.
  Each place is its own patch of the map (`src/floors.ts`), and a scene covers the ride between them (a title card when scenes are off).
- **The depot** is quiet on arrival: nobody hostile is there until Nena has said what she needs. Nena explains the gate, the fuse is in the workshop. Taking it makes Ben turn, in front of the player.
  Carlo is not bitten: he runs out through the broken gate and is not seen again. The fuse goes in the control-room panel; then a 26-second scramble (`HOLD`) while the gate goes up, and a dash to the bus.
  Mr. Okafor is bitten 17 seconds in. Only one bite is a slow reveal in the game: his.
- **The harbour:** quiet on arrival. Its crowd (`HARBOUR_ZOMBIES`) shows itself when the flare is found, or after 90 seconds (`QUIET_HARBOUR`). The flare is in the customs shed. Mr. Okafor then says goodbye and turns; without a visit he turns after 40 seconds.
  Fire the flare on the jetty. The Drowned climb out (`HARBOUR_CLIMBS`), and 40 seconds in (`SIGNAL`) The Undertow comes up in the middle of the stand, with the last of the crowd still on the jetty. Kill it and board the ferry. That is the ending.
- A run continued from a checkpoint enters its step again: `Acts.enter` puts the right people in the right place.

## The two bosses
- **Mr. Pruitt** (`boss`) was the caretaker. Acts 1 to 3 are about him; people speak of him as he.
- **The Undertow** (`hulk`) comes out of the harbour at the end of Act 5. He takes about 25 to 30 shotgun shells. At three quarters and at one quarter of his health he goes under: the torch dies, it is quiet, and he comes up behind the player. At half his arm tears open, and after a slam it is his weak spot. Each time somebody finds more ammunition. No boss has a health bar.

## Scenes
- `src/cutscene.ts` plays them, `src/scenes.ts` holds the shots. A scene has its own actors, so the run stands still and is
  exactly as it was when it ends. `advanceStory` looks for a scene named after the step that begins; `opening` belongs to a new run.
- They can be skipped, are not repeated when a checkpoint is continued, and are off under `?test` unless `&scenes=1` is given.

## Talking
- Spoken lines and the talk box are at the bottom of the screen. A question that has been asked is not offered again.

## Voices
Every line in `src/talk.ts`, `src/talk-later.ts`, `src/scenes.ts`, the barks in `src/game.ts` and `src/acts.ts`, and the step text in `STEPS` follows these.

- **Show the feeling, never name it.** People do something, notice something, or change the subject. Nobody says "I'm scared" or "I don't want to talk about it".
- **One concrete thing per line:** a sink, a mop, a fan belt, a peephole, a dog called Biscuit.
- **Nobody reads out directions** the waypoint, a note or a locked door already gives.
- **No stock lines:** "only a scratch", "I'm fine" from somebody bitten, "thank you, my friend", "end of the road", "what is THAT". At most one trailing ellipsis per person per act.
- **No praise for kills.** People can be uneasy about the player instead.
- **The step text says where, not what happens.** Events come from sound, barks and people.

| Person | Tone | Habits | Feeling through the game |
|---|---|---|---|
| Ines, nurse | Short orders, clinical | Checks you over while she talks; counts things | Holds it together on no sleep; the cracks show after Ben and Okafor, and she keeps walking |
| Theo, sound engineering student | Fast, jokes when scared, says too much | Hears everything: keys, echoes, the fridge hum | A frightened kid who leans on Mr. Okafor, and loses him |
| Mr. Okafor, gardener | Slow, warm, formal, few words | Gardens and weather; offers you a seat | Misses Grace every quiet minute; meets his end with dignity and a last request |
| Nena, driver | Dry, bossy, sarcastic | Calls it her bus; traffic talk | Hides grief for Ben and Carlo in work; relief only when her cousin's ferry shows |
| Joy, cleaner | Warm, mothering, "dear" | Mops, tea, asks if you've eaten | Worry, then guilt she shows by cleaning the same floor twice; holds on for her boys |
| Ben, mechanic | Terse, gruff | Gives his things away; sits apart | Knows he is bitten and quietly settles his affairs; no hints in words |
| Carlo, ticket seller | Chatty, nervous, upbeat | Shows everybody photos of his dog | Cheerful denial until the last second |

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
