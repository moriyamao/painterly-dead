# Painterly Dead · Campaign pacing

**Decision** — Give each act a different question to answer. The three defences currently ask the player to survive **248 seconds** in total. Keep those clocks for the first comparison. Change what the player watches, listens for and chooses. Prototype the lobby alone before committing to a second encounter.

This is a source audit of `3422a3b`. Step names follow [STEPS](../../src/story.ts). Seconds and counts below are authored values or arithmetic, never session measurements. “Risk” and “direction” are design judgments. Neither the old campaign length target nor a scripted traversal predicts a first playthrough.

## Tension score for the next cut

Read each row left to right. Columns are dramatic beats of unequal duration. **1** gives permission to stop and listen, **2** invites investigation, **3** suggests danger, **4** forces a choice under pressure and **5** threatens immediate loss. A quiet goodbye can carry tremendous grief at low physical danger.

| Act | Arrival | Search | Change | Reconsider | Crisis | Release |
|---|---|---|---|---|---|---|
| I · Blackout | 3 doorway | 2 laundry | 4 shed chain | 2 return to a familiar hall | 5 first charge | 3 flight upstairs |
| II · The building wakes up | 3 landing | 1 meet 3B | 4 pump falls quiet | 2 listen at 4A | 5 Pruitt doubles back | 2 distant bus |
| III · The last bus | 2 collect the others | 3 descend | 4 first breach | 3 choose a flank | 5 last keys | 2 stillness, then 4 street sprint |
| IV · The depot | 1 warm canteen | 2 doubtful story | 4 Ben and Carlo | 2 vacant places | 4 open gate and bite | 2 ride |
| V · The harbour | 3 exposed yard | 2 find the flare | 1 say goodbye, then 4 turn | 3 listen at the rail | 5 Undertow, two troughs at 3 | 1 count the living |

The first two rows assume a clue-led route. A player can cut the chain first or carry the battery into 3B. In that case protect a lull **after** the pursuit instead of delaying progression to manufacture the chart. Record the order people actually take. Preserve skipped films, optional conversation and fast returns.

## I · Who lived here?

**Opening → fuel → boss.** Start on the street at (−10,20) facing the condo. The notice gives three destinations. Room 3 contains a pink Walker and fuel, room 4 has Dom's key, room 5 has Theo's borrowed cutters. The kiosk and park shed lead back to the generator. The case for taking a risk is the possibility that someone upstairs needs light. Put that possibility in a human signal from the building, audible and visible from the starting position, before the first long instruction. Let the player stay silent.

**Current pressure.** [Level.SPAWNS](../../src/level.ts) gives ten Walkers and three Runners. [Game.unlock, turnPowerOn and rouse](../../src/game.ts) make cutting the chain a loud two-second commitment, alert out to 30 m and add two Walkers and a Runner. Power attempts seven returns including a Brute. Attempts inside 7 m or unobstructed inside 20 m are discarded. These are population counts, not simultaneous fights. A quiet kiosk unlock already contrasts with the chain. Keep it quiet.

**Risk and direction.** Showing the entire doorway killing before the first encounter spends the silhouette too early. Let the man from 2D hear the keys and react. Preserve a clear distinction between his encounter and the caretaker's later confinement, as specified in the [timeline](narrative-audit.md). Use Ines's laundry reminder and the shop ledger to connect two sides of the street. On the return, let an existing lamp reveal the empty key hook. Change sound or light on an existing surface, never move furniture or close a player-opened route.

Offer a landmark-first hint mode as an option. Keep precise help available immediately, including for players who skip the notice, and retain the current default until tested. A clue should point from Dom's glass to the laundry, then back to the pumps. Keep partial fuel deliveries. Change “Kill him” to “Get him away from the stairs” because the first encounter ends in flight. Test both key-first and door-first, a one-can deposit, and the player who never reads.

## II · Who am I coming back for?

**climb → refuge → battery → radio → hunt.** Power unlocks the red door. It takes Mr. Pruitt's retreat to clear the stair obstruction. The player now knows a man was trying to contain himself. A second trip through these halls should make the risk to 3B tangible.

* [Floor plan](condo-floors.json) and `Game.populateFloors` place 6, 7 and 8 planned threats, plus a Listener on floor 4. On the usual route Theo's request attempts two more Walkers and a Brute on floor 2. Preserve the option of obtaining the battery first. Reaching 3B with it can satisfy the refuge step without asking him.
* The family table in 2B, the spare key and the aquarium in 2C already tell a story. Make the pump's last uneven ticks stop when the battery leaves. Caption the loss and stop an existing visual rhythm too. Let this explain why the neighbour hesitated. Do not add a second switch. Treat this as a proposal, pending audio and room review.
* Let Ines notice the caretaker note, Theo identify a sound from downstairs and Okafor offer one ordinary memory of Grace before anybody is bitten. An early battery holder needs a short acknowledgement, never a repeated job. The watch list leads to the optional shotgun in 3C. Keep the extra trip a choice.
* Battery pickup starts a pursuit from floor 2. The player may evade for about 60 seconds or hurt him. Using the radio in 4A can replace the pursuer with the encounter in the cleared hall at (20,13) on floor 4. Keep its fighting space empty. The radio log and the repeated 3B in the ledger in 4B should explain why the next trip is back to the people.

**Risk and direction.** Three consecutive key, power and radio targets can play as errands. Test first with the sound change and recognition in 3B. If players still describe only fetches, prototype having Theo diagnose the dead transmitter while the player chooses between escorting him verbally through the repair or searching 3C for ammunition. Keep the same battery, radio use, route and save identifiers. Defer any moving escort until there is evidence that dialogue alone fails. Test an immediate return, an early battery, no shotgun and a continued pursuit checkpoint. `Game.restore` intentionally clears a stage-2 hunter on resume.

## III · Which entrance can I leave unwatched?

**gather → down → siege → final → run.** The objective changes from being alone to getting the other three through a place they know. Entering 3B gathers them. In the lobby `Game.updateEscape` waits for the party or a 14-second fallback. They fight independently. Keep Ines's healing, Theo's slingshot and Okafor's spade. They cannot die in regular combat. Never invent a rescue failure to motivate a countdown.

**Confirmed at baseline.** The siege asks the player to board the lobby door. The red door at (32,18) has `isExit` set, `Game.barricade` rejects it and the cleared stair obstruction is skipped by targeting. The front door shown breaking in [SCENES.siege](../../src/scenes.ts) is at the opposite end of the corridor. The first hallway group originates **inside** that entrance near (7,20). No board is needed. Correct the instruction to watch both approaches. Preserve the exit lock and all collision.

**First encounter prototype.** Use the existing approach groups in `Game.updateSiege`. Keep 15 seconds to prepare and 110 seconds total. In the comparison build, choose a leading side in each push, defer the smaller answering group by three seconds, and announce the actual side with sound and plain captions. Start corridor-first, then stairs-first. On subsequent pushes favour the side least watched over the previous five seconds, alternating on ties. Use facing and position sampled once per second, never camera control. If a side has no legal spawn, give no false warning. Recheck caps on the deferred group, consume it once and clear it on step exit or restart. Do not let this change checkpoint format, collision or Waves.

| Start in seconds | Corridor + stairs scheduled | Intended read |
|---|---|---|
| 15 | 4 + 2 | Learn the distance from broken glass to the red doorway |
| 32 | 5 + 3 | Low dogs demand a change of aim |
| 50 | 5 + 4 | Decide when to reload during Okafor's supply handoff |
| 68 | 6 + 3 | Interrupt the Screamer or keep the corridor covered |
| 86 | 6 + 5 | Preserve a side lane for the last charge |

Total 43 attempts, gate of 22 living on the first two storeys. Add no enemies. Keep the timer available as assistance. The first comparison should change approach timing and truthful warnings only. Check whether players can identify the threatened side without watching the counter, including muted and reduced-motion runs. Reject it if it traps a player at a checkpoint, makes one stationary position dominant or forces a camera turn to interpret an audio-only cue.

**Last encounter.** Use the existing key sequence before the roar for Okafor to recognize his Sunday card partner. Leave the 1.2-second charge tell clear. After death, let the keys end once. Defer the bus call briefly while keeping the route open immediately. Never freeze a player among living enemies. `Game.updateRun` already attempts 18 off-route placements and adds pursuit outdoors. The objective is escape, so avoid another room-clear requirement. The warming street should still read as night light before the depot.

## IV · Whose explanation do I believe?

**depot → fuse → turned → gate → hold → leave.** [Acts.enter and watchTurning](../../src/acts.ts) give us a precious quiet arrival. Nena's gate conversation starts seven enemies, including a Listener. The workshop fuse triggers the turn sequence. Ben starts changing in clear sight within 14 m or after 25 seconds. At +4.5 seconds Carlo is marked bitten and at +7 he starts turning. The two must be dealt with. The quiet arrival is the best time to notice Ben, hear Joy's doubts and meet Carlo as someone covering a shift.

**Risk and direction.** A hand on the fuse should not feel like a supernatural detonator. Establish Ben's decline on arrival. Let him ask whether the bus will wait for anyone who is sick. If his arm was discussed, Joy addresses the player afterward. Otherwise she addresses Ines. Use a known conversation flag. Preserve both deaths, never offer a fake cure. Time the bite visibly against Ben's movement and check that the existing stage transition is legible even on the timeout path.

**Coordination prototype, after the lobby.** At the panel near (34,33.2) the player is far from the bus entrance at (17.65,12.9). Currently all four pushes originate near the west breach (4,11), and elapsed time alone opens the east gate. Use the visible shutter as progress. Let Nena call for clear space at the bus door while Joy checks the boarding line. At seconds 16 and 30, sample whether a living hostile is within 3 m of the boarding point. A clear lane lets Joy relay an early warning for the next push. A blocked lane costs that advance warning, never the actual attack tell. Provide equivalent caption and visual warning. No extra resource grant, casualty roll or fail state. Derive the advantage inside the current stand and reset it on retry. Keep the 64-second fallback, the bite at 50 and board interaction. Make the bite visible as part of helping someone aboard, with a call for players facing away. Do not imply that flawless defence could have saved him.

Current push times are 2, 16, 30 and 44 seconds, scheduling 4, 4, 4 and 5 attackers against a local limit of 14. The first comparison must prove players return from the panel and understand the boarding lane without chasing a new marker. Test staying at the panel, abandoning the lane, a completely clear lane and resuming at `hold`. Preserve the axe in the lockers and the canteen's recovery supplies.

## V · What is moving below us?

**harbour → goodbye → beacon → signal → hulk → ferry → done.** The new area begins with 17 enemies. The customs shed offers the flare and a nearby shell pickup. Retrieving it starts the goodbye. Talking or waiting more than 40 seconds initiates Okafor's turn. The party must deal with him before the tower. A rushed player may miss the request entirely. Give Theo's warning space, suspend optional scares here and defer competing chatter. Never infer that a timed-out player made a promise.

**Exposure prototype.** The jetty is 10 m wide. At present `Acts.stand` shares the depot timer logic. Its four pushes at 4, 20, 36 and 52 seconds schedule 6, 7, 8 and 9 enemies. Ten of those 30 attempts are Drowned. Surface positions already require at least 5 m player separation and 1.2 m from a living enemy. Drowned get first claim below 17 living, others below 14. Preserve these checks.

Separate the water attacks from the inland rhythm. Reserve the same 2, 2, 3 and 3 climb attempts per push. Telegraph a legal section of rail with wet metal and a broad painted splash 1.5 seconds before emergence. Stagger the second and third climbers, revalidate the warned spots, cancel unsafe arrivals instead of moving them underfoot. Include one extra false wash with no attacker between pushes. Never use the real chain cue for a false alarm. Suppress distant background contrast only if the walkable edge, threat silhouette and accessible cue remain legible on Low. Keep tower, 74-second fallback, ammo, actual attack windups and the existing dive blackout. Test every edge and the tip, flashlight off, captions only, and population at cap. Ask the player to indicate which rail is threatened before the climb.

**Ending.** The player knows what happened to the caretaker. Nobody should know what the harbour has made. Seed one low vibration at the yard, repeat it under the jetty, then leave a gap before the first surfacing. After the kill, `Acts.boarding` currently attempts more enemies every five seconds below 12 living, including a water climb. Boarding requires over nine seconds and a distance under 1.9 m. Prototype stopping new reinforcements on death. Keep existing stragglers, movement, ferry arrival and the reload path. Compare whether the player can stop long enough to count heads. The existing eight-second departure and seven-second city shot already carry the right final question. Give the survivors small actions, honour the actual Grace conversation and keep the answer last. Leave the city without a stinger.

## Mechanic introduction schedule

This is an order for contextual teaching. It does not remove starting controls or override remaps. Acknowledge earlier successful use and suppress later instruction. Never stack two tutorials over a threat or a line of dialogue.

| First useful moment | Available system and trade | What to teach or withhold |
|---|---|---|
| Street and notice | Look, move, flashlight, interact, read | Let the door and notice teach interaction. Leave detailed controls in help. |
| First hallway | Pipe, pistol, sprint, crouch, quiet takedown | One clue about noise. Let the first rear approach reveal the quiet option. |
| Closing distance | Kick costs 20 stamina. Dodge costs 25 with 0.22 s safety. A grab allows five pushes in 1.6 s or a kick. | Offer the kick alternative early. Keep all prompts input-aware. Teach sidestepping separately before the charge. |
| First wound or pickup | Bandage heals 35 and can be interrupted. Carry three. Fire bottles last six seconds and can hurt the player. Carry four. | Show one contextual hint on acquisition. Use the bag for details. |
| Shed return | Looking back trades offence for awareness. A board spends time and a resource. | Reveal the glance after hearing pursuit. Teach boards at an eligible door only. |
| Refuge and night watch | Optional conversation, watch list, pump shotgun, shell-by-shell reload | Leave the first room to the people. Demonstrate the weapon in 3C, never require it to progress. |
| Floor 4 then lobby | Listener follows noise. Dogs circle. Screamer can be interrupted during a 1.3 s windup. | Telegraph clicks in a quiet hall, then use the lobby's changing approach heights to teach target priority. |
| Depot | Optional axe hits up to two, costs 22 stamina. Allies already fight. | Give players a way to notice the locker case without a new errand. Use the bus to teach coordination. |
| Harbour | Bilge sludge, Drowned arm, kick at rail, chain and slam | Establish the difference between a low wet warning and the tall asymmetric reach before combining them. Keep the final weak-arm cue exclusive to the boss. |

## Resource and boss audit

**Supply map.** Counts come from `SPAWNS`, the floor JSON, [depot](../../src/areas/depot.ts), [harbour](../../src/areas/harbour.ts) and `Game.updatePickups`. They describe availability, not what anyone collects. Fixed rounds and shells exclude the shotgun itself, drops and scripted grants.

| Area | Pistol rounds | Shells | Health kits | Boards |
|---|---:|---:|---:|---:|
| Ground and district | 30 | 0 | 4 | 4 |
| Floor 2 | 12 | 0 | 2 | 1 |
| Floor 3 | 6 | 8 | 2 | 1 |
| Floor 4 | 12 | 8 | 1 | 1 |
| Depot | 18 | 4 | 2 | 2 |
| Harbour | 24 | 4 | 2 | 1 |

Start with 12 pistol rounds loaded and 24 spare. The optional shotgun adds five loaded and five spare. Health kits restore up to 40. Entering either new district on a fresh ride floors health at 60. Continue guarantees at least 50 health and 12 pistol rounds in total. Ines gives 30 below 45 within 7 m with visibility and a 28-second cooldown during busy steps. Do not budget that as guaranteed. A missed recharge or a masked injury matters more than another crate.

`Game.maybeDrop` doubles per-type odds below 12 weighted rounds, counting owned shotgun ammunition twice. The ninth eligible dry roll forces a drop. With a shotgun, 35% of drops are two shells instead of four rounds. Only eight unclaimed drops persist and saves omit them. Keep the approved rates. Separate fixed pickups, allied aid, random drops and remaining inventory in the playtest log.

**Mr. Pruitt.** `Game.callSuper`, `lastFight`, `useRadio` and `Zombie.hit` instantiate different health budgets. On Normal, 600 → 360, 360 → 240 or timeout, 360 → 150, then **300 → 0**. That is up to **870** damage across four meetings before overkill, ignoring other damage during flight. He has recovered between appearances. This is a fact about the code, not evidence players noticed. Keep the tuning. Carry a limp or a displaced key ring through each replacement, distinguish retreat from stun, then show he has stopped trying to leave. Avoid promising a kill before the final stand. The charge deals 35 base damage after 1.2 seconds. Never bury its tell under a callback.

**The Undertow.** [Weapon values](../../src/player.ts), `Game.pellets` damage accumulation, [HULK](../../src/zombies.ts) and [difficulty](../../src/progression.ts) give these idealized costs. Eight pellets × 14 = 112 body damage through 8 m, falling to zero at 18 m. A closed-arm blast caps at 70. During second-phase slam recovery the cap rises to 170 and core hits double. A centered volley can reach that cap for 2.4 seconds of vulnerability. The pistol deals 40 on an ordinary body hit.

| Mode | HP | Shells at 70 each | Pistol body hits at 40 each | Ideal closed first half then 170 per exposed blast |
|---|---:|---:|---:|---:|
| Easy | 1,680 | 24 | 42 | 12 + 5 |
| Normal | 2,100 | 30 | 53 | 15 + 7 |
| Hard | 2,625 | 38 | 66 | 19 + 8 |

These are arithmetic scenarios, not time-to-kill measurements. The last column assumes waiting through as many openings as necessary. Movement, dive timing, misses, range, shell reloads, headshots, melee and allies change the result. Each dive has 0.9 s descent, 3.6 s below and 0.7 s ascent. The 0.9 s return warning sits inside that sequence. Preserve time to react and the fix for interrupted dives.

The lobby grants 12 rounds plus four shells on push three. The signal adds 24 plus eight across pushes two and four. `Acts.hulkBack` adds 12 plus six on entry, two returns and the arm tear, **48 rounds plus 24 shells** if all triggers fire. Shell grants require ownership. A player without the shotgun gets just 12 rounds up front, insufficient to cross the first Normal dive threshold by body shots alone from empty (14 needed). Measure that path before changing health. First test whether newcomers recognize the exposed arm and can spend fewer shells on a repeat attempt.

**Confirmed checkpoint discrepancy.** `Game.advanceStory` enters the boss step before saving. `Game.restore` calls `Acts.enter('hulk', true)`, which invokes the opening grant again. In an isolated browser probe, forced entry with 40 pistol reserve and 10 shells saved 52 and 16. Continue produced **64 and 22**. This shows one duplicate award, not indefinite accumulation. Keep grants unchanged pending a decision on retry assistance. Separately test full crowds. Both siege implementations can announce a type which the population gate declined to spawn.

## Evidence needed to sign off

The baseline suites `act2.spec.ts`, `act3.spec.ts`, `later.spec.ts`, `turning.spec.ts`, `monsters.spec.ts`, `dread.spec.ts` and `scenes.spec.ts` cover branches, timing, routes, revival and scene behavior. Inspect their assertions before using their names as evidence. The Act 3 test still says “three pushes” and checks elapsed time and population, not five individually observed waves. Later-act routes use teleportation, forced kills and step shortcuts. They cannot establish resource sufficiency or whether grief survives the next attack.

For each difficulty, record a continuous fresh run and a continued run near each boss. Include at least one player who declines 3C. At each step capture time in combat and without pursuit, inventory on arrival and exit, heal interrupts, deaths, directions requested, shots into hidden or exposed phases and time to identify the next route. At the ferry ask who is missing and what each stand asked the player to do. Keep player recollection separate from telemetry. Compare one change at a time against the same revision, controls, route and aid settings. The pacing target fails if people can recite the countdowns but cannot distinguish the three defences or remember whom they brought out.
