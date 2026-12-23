# Marrow Court | Continuity and script ledger

**Editorial decision.** Make the keys a sound the residents once welcomed. The player should understand why Mr. Pruitt locked the door before they have to open it. At the ferry, Ines counts the people left. The player can supply the missing names.

This ledger audits **3422a3b**. The canon below directs revisions. The shipped text and scenes still differ where identified. Evidence is a source read of the ten notes, all conversation tables and their selection rules, the nine film sequences, all 25 story steps and their event paths. No timing here is a measured playthrough. The rundown and Heimdall critique supplied leads. Runtime state and line selection settle what actually plays.

## The clock we will use

The dates are story time. The clock in the save measures play. Do not tie these together or put a deadline on exploration.

| Local time | What happened | What the player can establish |
|---|---|---|
| Before Monday | Grace went to visit her sister. Okafor and Pruitt played cards on Sundays. Ines knew Pruitt as the man who repaired her sink. Theo borrowed the cutters. | These are ordinary relationships. Keep the sister's address vague and Grace's fate unknown. |
| Monday, 18:10 | Dom sold the last batteries. Emergency warnings are circulating. | The shop book is evidence of what Dom saw. Nobody can date the first infection. |
| Monday, 18:40 | The street attack, crash and district blackout. Pruitt has been bitten that evening. While lucid he leaves the generator warning, enters the stair enclosure and stays inside. | Treat the opening as edited events, not proof that the crash caused the outbreak. The tenant from 2D calls from the entrance and hears keys. No confirmed kill at this door. |
| Monday, 19:05 and 19:20 | One stranger by the pumps, then four. Dom shuts up shop and goes to look for his key. Ines leaves her laundry message. | Dom's story ends here. Never confirm whose shape is at the pumps. |
| Monday night through Wednesday | The fire station goes unanswered Monday. Tuesday brings a hospital recording, Theo's missed exam and the last watch in 3C. Wednesday brings contact with transit. On the third night Okafor chains the shed. | Footsteps, bent flowers and a sound like keys are observations. Nobody has seen Pruitt outside confinement. Watchers themselves can move before the blocked route is sealed. Leave the exact barricade builder unknown. |
| Thursday, before 22:40 | The 4A transmitter battery dies. The family in 2B has a spare key to 2C. The watch stays together in 3B. | The hand receiver can still listen. A dead transmitter does not silence every radio. |
| Thursday, 22:40 | The unnamed player returns to the building. Power is still out. The generator releases the stair lock. | A proposed silent motive is a familiar chore. On the inside of the resident notice, add “If you're back from nights, please check on 3B.” A folded duplicate in the opening foreground connects the player to the building. No family tree, player voice, new quest or mandatory note. |
| Overnight, Thursday into Friday | The building wakes, the group gets through to transit, Pruitt dies in the lobby. Theo drives from transit to the depot. Nena was waiting there. Ben is already bitten. Carlo is bitten at the depot. Both turn. Okafor is bitten during the gate defence. | Nena takes the wheel for the second leg. Actors can disagree about risk, never about who was there. Avoid day-relative words such as “this morning” after midnight. |
| Friday, before dawn through first light | The road ends at the harbour. Okafor can make a request before turning. After the signal and the Undertow, Ines, Theo, Nena, Joy and the player escape. | The ferry leaves. No flash forward, answer about the cause, confirmed reunion, or explanation for the figure. |

## Corrections by evidence

| Priority | Release evidence and effect | Decision and acceptance |
|---|---|---|
| 1 | `acts.ts` → `watchTurning`, `bothDown`, `hulkComes`. Carlo speaks on dive two after progression required his death. | Give dive two to Nena, dive one to Theo. Assert labels during real submersions, including after a boss checkpoint. Never give this line to Okafor. |
| 2 | `scenes.ts` → `depot` establishes Theo at the wheel and Nena greeting him. `talk-later.ts` → driver meet and gate imply Nena drove in. | Nena asks about her bus and explains the exit from the perspective of someone already inside. Check both lines without the film. Keep her eleven years on route 9. In the radio log distinguish a bus at transit from a driver at the depot. |
| 3 | `scenes.ts` → opening gives 18:40 and a four-hour cut. `story.ts` → shopbook gives 9:40, log reaches Thursday. | In a single chronology pass use Monday evening and Thursday 22:40, correct the four ledger times, retain the day names. Check every date below with films on and skipped. |
| 4 | The opening puts a giant at the front entrance. The warning, park account, 3B watch and 4B ledger imply incompatible places after lockdown. | Move the last opening beat to a frightened tenant waiting for help at the glass. Keys somewhere inside, the tenant stops knocking. Cut before an answer. Remove the visible attack, roar and blood from that beat together. Preserve `doorBack` on skip. Rewrite the witness lines below in the same release. |
| 5 | The woman in the opening rises within the sequence. Carlo's bite caption and start of turning are 2.5 simulation seconds apart. Ines reports an hour to a day from four cases. | Those are her observations, not a biological rule. Before Carlo, “One took an hour. I stayed with another one all day. Neither came back.” Afterward, “With Carlo I barely had time to turn round.” Do not claim a cure or explain variable timing. |
| 6 | `talk.ts` → `Conversation.menu`, `scriptOf` and `acts.ts` → `BUSY` hide the best callbacks. | Move the Sunday game to Pruitt's final approach and the repaired sink to a later quiet exchange. Check that neither requires a conversation during combat. Keep old flag names accepted. |

## Ten papers, in reading groups

IDs follow `src/story.ts` → `NOTES`. Authoring order is independent of discovery order. A sheet may be skipped, read after an event, or revisited on a reload. Never rely on seeing it to understand an objective.

| ID | Writer, placement and time | Editorial instruction |
|---|---|---|
| `residents` | Management, front entrance, after the outage | Keep the three sources and lock explanation. Make the 3B check a personal request rather than a fourth errand. |
| `laundry` | Ines to Dom, room 4, Monday evening | Keep the shirt, key and irritation. She can leave the note after he departs. She cannot confirm where he ended up. |
| `student` | Theo, room 5, before the shed is chained | Keep a promise to return the cutters that night. A dated scrap makes the missed obligation legible. “Tonight” belongs to the paper. |
| `shopbook` | Dom, kiosk, Monday | Shift all four times together. The last two menacing observations stay after the outage. Key in the laundry and locked kiosk agree. |
| `groundskeeper` | Okafor, shed, Wednesday | Preserve “Third night.” Replace the claim of a giant outside with “The beds were flattened again. I heard keys across the water. I called out. Nobody answered.” Do not identify a second monster. |
| `super` | Pruitt, generator, Monday | Keep the arm, the warning and his embarrassment. Add a small duty if space permits, “Somebody check the woman in 3B. I can't go up.” Leave the internal ID alone. |
| `fishkey` | Fish keeper to the family, 2B, after Monday's outage | Keep cake, Sunday deadline and pump battery. Sunday is still ahead. An empty tank and stale water need no exposition. |
| `watch` | The refuge, 3B, after Tuesday | Keep the abandoned watch and shotgun location. Change Pruitt trying every door to a precaution about keys below. Make clear the last watch in 3C ended Tuesday. |
| `log` | Operator, 4A, Monday through Thursday | Keep four dated attempts. Wednesday, “Transit answered. Bus outside the office. Driver stuck at depot.” Thursday refers to the transmitter, not Theo's receiver. |
| `ledger` | Pruitt, 4B, before confinement | Keep repeated 3B as an unfinished check. Replace the complaint about furniture on his stairs with “3B. Knock louder. They won't hear the bell.” This avoids placing him upstairs after lockdown. |

## Film and event ledger

Read `src/scenes.ts` alongside `src/cutscene.ts` → `play`, `skip`, `finish`. Actors in the opening borrow tinted survivor models. They are extras. The woman is not Joy and the tenant is not Carlo. No necessary fact may depend on a shot that can be skipped. `Game.advanceStory` records a checkpoint before playing a film. `restore` rebuilds the step without replaying its film.

| Film or step group | Speakers, events and availability | Required review |
|---|---|---|
| `opening` → `fuel` | Emergency broadcaster, woman offering help and crying out, man urging flight, crash, woman rising, tenant from 2D calling twice, time card. No speaking player. | Keep the initial attack. Change the distinct second attack and title as above. Check silhouettes so named survivors do not appear to die twice. |
| `fuel` → `boss` | Kiosk card sends the player to laundry. Shed tag names room 5. Unlocking the shed makes noise. Power releases Pruitt, who retreats instead of dying. | The instruction to kill him promises the wrong outcome. Use “Get past Mr. Pruitt.” Show his shoulders turning toward the stairs at retreat. |
| `climb` → `refuge` → `battery` | Film uses keys, his look back, a roar and waking tenants. In 3B the trio is alive. A player arriving with the battery can bypass the request. | Never require the first conversation in later dialogue. Check 2B and 2C before 3B, then 4A before and after visiting 3B. |
| `radio` → `hunt` | First contact is anonymous. Pruitt pursues after the battery and again after the call. | Use two presses of the transmit switch and a reply acknowledging them. Replace Theo's instruction to start talking. No recorded player line. Test the early radio route and checkpoint reconstruction before adding any dependent bark. |
| `gather` → `down` | Broadcast names transit, lights blink and the street gathers. Theo's automatic surprised reaction conflicts with his optional remark about hearing the call. | Replace the surprise with “I've got the radio. Ines, your bag.” Check on first entry and return to 3B. No assumption that the player spoke to him. |
| `siege` | Theo hears the front door. Glass warning, then Theo warns of two approaches and dogs, Okafor hands over rounds, Ines warns of a Screamer, Theo checks for more. | In `Game.updateSiege` Theo animates for every push. Animate the named speaker. Check the actual spawned roster before naming enemies if caps cut a push short. Distinguish the street entrance from the boardable lobby door. |
| `final` → `run` | Keys, footfalls, Pruitt's title and roar. His return and death captions precede the bus sound and rush outside. The trio can board and leave the live people list. | During the final film replace one explanatory title beat with Okafor saying “You still owe me for Sunday.” On skip, do not repeat during a charge. Stop the key motif after death. The next line should belong to a living person, without implying a voiced player. |
| `depot` → `fuse` | Ines checks passengers, Theo drives, Carlo calls for the gate to shut, Ben insists he is fine, Nena welcomes them. All seven living allies are present. | Nena stayed at the depot. Do not force the player to talk to Ben before finding the fuse. Verify cold and resumed entries. |
| `turned` → `gate` | Carlo asks for help. Proximity or timeout starts Ben's turn. Ines warns Carlo. Carlo reports his bite and turns. Joy says she urged Ben to show his arm. | Both must be dealt with before the gate. Joy could have urged Ben privately and still withheld her suspicion from Ines. Make that distinction explicit. Test a fast kill before the bite caption and a player too distant to see the attack. |
| `hold` → `leave` | Nena calls the breach, Theo names dogs, Screamer and Brute. At 50 seconds Okafor cries out and Ines checks his arm. Nena calls everyone aboard at 64. | Scripted injury can occur without an enemy within reach. Stage a hand at the breach or make the line discovery of a wound previously concealed. Do not silently assign blame for poor defence. Check a cleared yard. |
| `harbour` → `goodbye` | Nena announces the road end. Water stirs. Ines sees the shaking. Theo flags Okafor. At the flare pickup the farewell becomes available. | `Acts.sayGoodbye` also permits turning after 40 simulation seconds without speaking. This is a real missed conversation. Do not play a promise that was never made. |
| `beacon` → `signal` | Ines points everyone toward the tower. Theo warns of climbers and sludge. Ines asks about the ferry and Nena sights it. | Nena can see a distant light before a vessel is rendered. Make that the cue. Gate enemy-specific warnings against actual threats. |
| `hulk` | Chains and water introduce the Undertow. Theo reacts and calls out on dive one. Only Ines, Theo, Nena and Joy can now speak. | Correct dive two. A chain dragged across steel earlier in the yard can recur here. Leave its owner unexplained. |
| `ferry` → `done` | Nena calls the ferry. The live boarding path still spawns pursuers every five seconds below cap. The film stages four passengers, Nena asks the question, Ines answers and the city recedes. | Preserve the last exchange. If easing pursuit, test the gap before boarding separately. Give Grace her moment **before** the exchange, never after it. Remove the explanatory “You got out” if the image already lands. |

## Conversation ledger

The rows below group every introduction, greeting pool, remark, aside, topic and terminal reply by script owner. A greeting is repeatable, whereas remarks and ordinary questions are consumed. A line can be present in the source without being available to the player.

### 3B through the lobby

`src/talk.ts` → `TALKS`. People can be spoken to during the descent. The busy list blocks `siege`, `final` and `run`, and the cast switches to later scripts at `depot`. A fresh normal run cannot obtain their original post-death reactions. The pre-power branches are similarly sandbox material because the stairs open after the first retreat.

| Speaker | Reviewed paths | Direction |
|---|---|---|
| Ines | Meet, injury and kill checks, greetings and exit. Remarks dead, fled, cutters, many. Asides treat, laundry, dom. Topics plan, super, self. | Base a gunfire claim on shots rather than 15 kills. Keep triage, stove worry, Monday fatigue, Dom's repeated mistake and treatment once per step. Replace hearing Pruitt upstairs every night and seeing him try doors with sounds travelling up the core. Move the sink memory to the first calm depot exchange. Don't send a battery carrier back to Theo if 4A is ready. |
| Theo | Meet, room note and injury, greetings and exit. Remarks dead, radio, battery, key, fled, power, hurt. Asides chain, cutters, quiet. Topics plan, super, self. | Keep embarrassment, missed Tuesday exam and distinction between listening and transmitting. Retire “Still nothing on the radio” after contact. A claim about a peephole needs to follow his actual escape. Call a retreat an audible retreat, not a guaranteed upstairs destination. |
| Okafor | Conditional shed introduction, greetings and exit. Remarks dead, fled, chain, many. Asides chain, park, theo. Topics plan, super, self. | Keep the dry joke, gift of six rounds and practical charge advice. Say “Three nights I heard that sound. The second time I called his name. Nothing.” Change the leading park question to “What did you hear in the park?” Bring Grace into the wife topic by name. Avoid telling a shotgun owner to fetch it. |

### Depot and harbour

`src/talk-later.ts` → `NEWCOMERS` and `LATER`. Dialogue is blocked during `turned`, `hold`, `signal`, `hulk`, `ferry` and `done`. No greeting or reply should address the people who turned as though they can still help.

| Speaker | Reviewed paths | Direction |
|---|---|---|
| Nena | Meet, greetings and exit. Remarks fuse, water. Topics gate, who, self. | Mandatory gate consumes the topic before the harbour, hiding the cousin and flare branch. Fold the cousin into the water remark. Preserve six years with colleagues and eleven driving. Gate advice expires after fitting. |
| Ben | Meet, greetings and exit. Topics arm, fuse, sick. | Fan belt excuse and half-finished workshop story stay. Add “Last bloke with a bite, they made him wait outside. You saw that gate.” This is his account, not a new historical fact. No lines after turning. |
| Carlo | Meet, greetings and exit. Topics ben, loot, self. | Two days of shots fit the revised chronology. Keep the single bag and covering a shift. Seed the dog from Theo's later memory in one optional line. No live speech after the bite reaction. |
| Joy | Meet before or after deaths, greetings and exit. Remark after. Topics ok, out, self. | Keep the cold tea, wet floor, warning and two sons. Change the harbour branch of ok so she does not promise to board a bus already left behind. At the ferry let her search the shore. |
| Ines | Fallback meet, greetings and exit. Remarks ben, okafor, gone. Aside treat. Topics place, bite, after. | Once both die, replace “that mechanic's not well” with the missed opportunity to examine him. Once the flare is taken, stop telling the player to find it. Keep sleep and shower plans. No reliable incubation rule. |
| Theo | Fallback meet, greetings and exit. Remarks ben, gone. Topics radio, scream, sling. | Dog pictures and the fishing lesson work better without exact elapsed minutes. Give him a habit of repeating names from the island broadcast. Keep his grandfather and the broken window. |
| Okafor | Fallback meet, greetings and exit. Remark bite. Aside goodbye, replies promise and sorry. Topics arm, wife, axe. | Before injury, remove the instruction to look at the mechanic after his death. After injury, distinguish his denial from Ines's diagnosis. He can ask after Grace before the flare. Do not wait until the farewell to tell the player whom he misses. |

### What the game remembers

- `Conversation.choose` records a destination only if `knownFlag` accepts it. The goodbye aside qualifies. Its nested **promise** and **sorry** replies do not. Today the two endings cannot be distinguished from saved dialogue state. Do not infer an explicit promise from the aside.
- For a reversible first pass, if the farewell was heard, Theo writes “Grace — Mr. Okafor was thinking of you” on the back of his radio list. If it was missed, leave the list unmarked. Never caption this as the player promising. For a later choice-specific version, explicitly whitelist the two new optional flags, preserve old saves where neither exists and test the pre-beacon reload. No mandatory object pickup.
- A startled survivor can replace a pending remark with a gunfire reaction after the remark was already marked seen. Mark it seen only when shown. Avoid having a one-shot emotional beat depend on the first noisy interaction.
- Keep the player silent. Choices indicate intent and can stay written in the existing menu. Keep prior flags, step IDs, note IDs, treatment cadence and gifts. Do not use an unconditional “you told me” after a bypass.

## Sign-off

The named tests describe coverage in source, not results from this review. `tests/people.spec.ts` exercises synthetic states and walks the original `TALKS` tables. Its line-length test does not exercise `LATER` or prove live reachability. Extend it with actual step transitions, a startled first greeting and untouched topics. `tests/later.spec.ts`, `turning.spec.ts`, `story.spec.ts`, `act2.spec.ts`, `act3.spec.ts` and `scenes.spec.ts` cover different parts of the path. Add specific speaker assertions rather than inferring dialogue correctness from completion.

Before release, capture matched transcripts for films played and skipped, battery first and refuge first, a reader and a non-reader, both responses and the missed farewell. Repeat from pre-turn, gate, goodbye, beacon and boss saves. At each line log the step, actor and current roster, allowing separately staged extras and broadcasts. Fail a live line from a removed or turning person. A person may be remembered after death. They cannot speak. Ask a fresh player who drove each leg, why the door was shut and what they would tell Grace. An inability to name the cause of the outbreak is an intended result.
