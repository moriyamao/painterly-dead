# Painterly Dead | Who is missing?

**Direction for the five-act cut.** Audit baseline `3422a3b`. This document sets intent. [Continuity](narrative-audit.md), [pacing](campaign-pacing.md), [feature decisions](feature-audit.md) and the [production order](polish-roadmap.md) separate current behavior from proposed work.

## What the player should carry away

At first you need someone to let you in. By the ferry you are the one checking whether everybody is aboard. Marrow Court should feel like a place where people still expect to get back a borrowed tool. The most important horror beat is discovering why its most helpful resident asked you to leave a door locked.

The opening question is “Who has the keys?” The last question is already in the game. Keep Nena asking “Is that everybody?” and Ines answering “That's everybody.” The intervening hours must change what counting means. If a tester remembers three timers and cannot tell us one thing the gardener used to do, the cut has failed.

## Five commitments

| Pillar | Rule for accepting a change | First proof |
|---|---|---|
| Human tragedy | Show competence or a daily habit before putting it at risk. A person gets to want something unrelated to the objective. | Before the lobby, hear about Sunday cards even on a route that skips optional topics. Later, recognize whose keys went quiet. |
| Psychological horror | Teach a reliable sound, change its meaning once, then withdraw it. Protect intervals when no scare pays off. | Return to the lobby after a fight. A quiet crossing must remain a valid outcome. No fake key sound after Pruitt dies. |
| Survival tension | Let a useful tool cost position, time or noise. Telegraph danger while there is still a way out. | A player can say why they kept the last shell or broke a grab instead of firing. Keep existing ally and drop tuning as the control. |
| Living painting | Spend contrast on a face, a threat or a navigational landmark. Change large shapes before texture detail. | At the same dark camera on Low and Medium, identify which enemy is advancing and which door is usable. |
| Memorable progression | Give each act a different player responsibility and a distinct sound of progress. | Recall the acts as letting yourself in, finding people, getting them downstairs, taking over a bus and accounting for the missing. |

## Editorial choices

- **The player.** Keep the silent, unnamed player. Proposed context for one cheap trial is a familiar front-door notice, “If you're back from nights, please check on 3B.” Let two knocks answer from within after the power starts. No biography, voice, objective flag or required reading. Test whether the player feels expected. Drop it if it falsely promises an interactive knock.
- **Pruitt.** His flaw was continuing to do rounds when he should have asked for help. A spare key returned to the wrong hook, the warning in his own hand and the key ring at the stairwell carry more weight than another kill in the film. A single hesitation may interrupt a patrol, never a committed charge. Keep the 2D tenant's fate uncertain.
- **The survivors.** Ines counts and checks hands. Theo hears a relay stop before anyone sees the lights go. Okafor notices trampled soil and calls Grace even without a signal. Ben wants a seat on the bus. Joy knows what he is hiding. Carlo is working somebody else's shift. Nena knows what a loaded bus sounds like. Give each person one observation another could not make. Avoid speeches during aim or evasive movement.
- **The promise.** Use the existing goodbye choice. If the player promised, let Theo quietly enter Grace's name in his radio list before the final exchange. If the player declined or missed the goodbye, leave the pencil still. Show no received message. Do not add an inventory quest or claim Grace is alive. Inspect how the reply persists before authoring a branch.
- **The unknown.** The figure may be a mistake in the paint. Never name it, give it a journal taxonomy or show a reliable reward for seeking it out. The Undertow belongs to the water beyond the neighbourhood. Its chain, displaced water and suddenly missing bass are enough history.
- **Last image.** Keep the dangerous boarding run. Once aboard, let the engine settle, let Ines count, let Joy face the island. Hold on the shrinking shoreline. The warmest colour belongs here. Test cutting the explanatory “You got out” subtitle while retaining the title, outcome and accessible end screen. No sting, island teaser or sixth act.

## The visual and sound score

These are proposed colour relationships, not new textures or a requirement to tint every pixel. Preserve existing danger accents, UI and readable skin values. Anchor room memories in the existing furniture. No collision, window, door or pickup changes.

| Act | Dominant relationship | Human anchor | What changes on return |
|---|---|---|---|
| Blackout | Extinguished amber against cold blue glass | Dom's work shirt and the empty counter | A brief transmission at the pumps has stopped on the way out. Leave rain and threats audible. |
| The building wakes up | Faint green fluorescence, one warm patch in 3B | Quilt and watch list, the battery that kept the fish alive | The aquarium falls quiet when its battery goes. Check whether a hum actually exists before authoring the loss. |
| The last bus | Cold street blue and the warm rectangle of the bus | The three posts in the lobby | The same stair flight loses its jingle. Keep headlamps legible and save full dawn for the ferry. |
| The depot | Sodium orange on metal, cool faces | Carlo's ticket position and Joy's cleaning station | A vacant post and the gate motor mark progress. Cut the idle chatter of the two dead men. |
| The harbour | Low-chroma grey, interrupted reflections, one signal light | Theo's radio list | Let the chain disappear into the water. A restrained peach horizon arrives only after boarding. |

**Renderer constraints.** `Painter.render` draws scene data then composites the wash and instanced strokes. Keep screen-fixed anchors. Start with existing material colours, moon, fog and sky in `Game.setDawn`. Audit the Act 3 run reaching full dawn in 25 seconds before the depot resets night. Do not spend the accessibility contrast setting as a fear dial. For a later isolated trial vary only the existing boil rotation amplitude briefly outside the reticle, and only if the current shader can confine it safely. Keep reduced motion stable. Do not add vignette stacking to low stamina. A still figure can first be tested with a held pose against the animated paint. True per-object frozen strokes would need reliable masking and are deferred. Keep plain rendering, Low and the existing reduced-buffer fallback usable.

**Sound constraints.** Use existing licensed sounds and synthesis. Retain positional warnings even at the quietest story beat. A missing ambient layer must never swallow an attack, dialogue text, interaction cue or the player's own breathing. Restore the bed after pause, scene skip, checkpoint load, death and interruption. Use an existing text or visual equivalent for every clue required to progress.

## Decision record

Source and tests outrank the supplied rundown for what ships. The critique sets questions, not measured player sentiment. The five acts already exist. Keep the ten-wave side mode independent. Reject a new morality score, companion permadeath, mandatory escort health bars, extra fetch chains, projected photographs requiring new assets and a global post-process for fear. Each expands failure states or obscures the existing signal. Preserve v3 saves, stable identifiers, all control paths and approved prop placements. If a prototype changes any of these, stop at its review branch and document migration or rollback first.

**Creative review.** Ask separately what a participant noticed, what they inferred and what made them act. Never ask “Did the music make you scared?” Replay the moment without the new cue. A change earns its place if the player makes a clearer decision or remembers a person for a reason other than a quest, without losing their bearings.
