# Five-act polish | Production order

Read [direction](creative-direction.md), [story ledger](narrative-audit.md), [pacing](campaign-pacing.md) and [ranked decisions](feature-audit.md) together. Baseline is fetched origin/main at `3422a3b`. The decision is to repair trust first, test the value of withholding a scare second and redesign one defence third. Do not start a sixth act.

## Release contract

Each card gets an isolated branch from the last accepted head. Codex owns direction, review and acceptance. Claude is the proposed implementation owner where named below. These are assignments for scheduling, not evidence of work already started. Never have two writers in game.ts, acts.ts, talk scripts, scenes.ts or the same test file. Return each file to the integration owner before another card uses it. Compare the diff and confirm no changes to save keys, flags, control mappings, door topology, actor IDs, layouts, assets, pass count or Waves unless explicitly called out. Morish alone approves merge and publication.

For each card log base and head, reason, build, exact tests, matched evidence, outstanding manual judgment and a rollback decision. Run `npm run build` and the named Playwright specs under tests/ in isolation. Run the full suite at phase exit. Use a fresh port with reuse disabled or verify the existing server really serves the worktree. Preserve tracked reference shots separately. Test skip and Continue as well as fresh entry. A focused test is not a campaign completion.

## 0 · Correct what the game explicitly tells the player

**0A · Record the baseline. Codex, S.** No prerequisite. Compare the rundown and critique with story.ts, acts.ts, game.ts, scenes.ts, talk*.ts and the actual suites. Keep historical measurements dated and their map scope explicit. Update story-acts.md, NOTES.md and the ground-floor inventory. Deliver the four linked audits and this file. Verify links, actor count and the 25 step IDs. The supplied 134-pass result belongs to the release author until independently rerun.

**0B · Living speakers and actionable prompts. Codex, S.** After 0A. In acts.ts keep Theo on dive one and use Nena on dive two. In talk-later.ts make the driver welcome the arrivals and take over at the depot. Correct references to the arrival gate and the living mechanic after his death. In story.ts fix the transit log and replace the impossible exit barricade command with a warning about the two approaches. Preserve the timer and unboardable exit. Prove both dives in dread.spec.ts, actor populations in later.spec.ts, lobby timing in act3.spec.ts and dialogue paths in people.spec.ts. Compare identical lines before and after. No loot or difficulty changes.

**0C · One continuous night of play. Codex, M.** After 0B, separate editorial diff. Apply Monday 18:40 and Thursday 22:40 together with the four shop times. In scenes.ts keep the tenant, six knocks and keys. Remove the giant, explicit kill and their associated effects from the last entrance shot. Hold the tenant in frame. Keep duration, skip cleanup and title transitions. In story.ts and talk.ts replace post-lock sightings with ambiguous sound, distinguish a pre-lock ledger from the later watch and keep Pruitt inside until power. Compare the same entrance camera before and after, normal, skipped and muted. Run scenes, story, people, act2. Reject any loss of control, clipped captions or exposure of the boss before gameplay. Ask viewers who they think is behind the door. They need a question, not certainty.

**0D · State-dependent dialogue. Claude, M.** After 0C. In talk.ts only consume a remark when shown. Preserve topic keys and offer Nena's harbour guidance via a location-specific remark instead of reusing driver:gate. Test a startled greeting followed by a calmer one, an unvisited 3B, an early battery, optional topics in both orders, post-bite and missed-goodbye saves. Check the maximum four visible replies and the exit option. In game.ts pair each siege speaker ID with its text. Tie enemy warnings to successful spawns there and in Acts.stand. Test a full cap, partial push and normal five pushes, including gestures. Use people, later, act3, story and turning specs. Keep accepted old flags.

## 1 · One experiment in quiet

**1A · Blackout return. Claude, M.** Depends on 0D. Branch only dread.ts and dread.spec.ts. Compare the unchanged baseline with a fuel-step-only recovery policy. Use the existing hunted scan. After eight continuous seconds of nearby alert, protect the first 18 calm seconds from authored frights. Start over when real danger resumes. Do not clear a scripted boss blackout, cut real proximity cues, mute audio buses or delay enemies. Suppress new random selections, behind-you rolls, pending glimpses and trailing echoes together. Update the look-back edge latch even while suppressed. A stationary failed tread selection must leave no armed sequence. On expiry discard the missed roll and resume ordinary eligibility, never a guaranteed payoff. All numbers are trial parameters. No saved state.

Run paired routes from the shed to the west turn to the entrance with identical movement, stops, light and seeded events. Include stealth, a long chase, combat re-entry, repeated X, a dark crossing, turning back, pause, retry, Low and reduced motion. Use explicit horror enablement since test mode normally disables it. Record actual event times and kinds, sound overlap and control response. Pass if no false events during protection, warnings remain detectable, cadence outside the pilot is unchanged and performance passes the gate below. Ask which sound was expected, where the player stopped and why. Discard if it simply reads as a broken soundtrack.

**1B · Only if 1A earns its place. Codex, M.** Trial one persistent memory in the same route. On a return with the shed open, use the existing lock state to withhold a previously audible incidental cue. Let runs of sprinting bias one plausible trailing footfall. Two recent rear checks suppress the next apparition opportunity, even when the player stops looking. Allow an empty draw. Torch off favours sound but never guarantees a threat. Track only bounded scalars, never a second breadcrumb trail. Compare one change at a time. Do not apply to other acts before a blind paired listen. Keep the follower's eight-point consequence in the control.

## 2 · Make a person matter twice

**2A · Sunday and the ferry. Codex, M.** After 0D and 1A review. Use talk.ts and talk-later.ts for one ordinary Grace memory and a credible reason Ben conceals the injury. Give the Sunday game to Okafor in scenes.ts final before the charge, with a readable equivalent in Game.lastFight when scenes are off. Avoid duplicate speech, forced stillness in gameplay or masking the charge cue. Give Ines a task checking hands, Theo the dead transmitter and Joy a moment with Carlo's empty ticket place. Use existing posts and props. Verify all nine films, subtitles, interrupted conversations, no dialogue path and checkpoint restart. Test recall of an ordinary detail without prompting.

**2B · A promise kept. Claude, M.** Depends on 2A. Existing goodbye flags prove only that the topic opened. In talk.ts whitelist exactly the two nested destinations for groundskeeper, mutually exclusive. Preserve old v3 saves with neither and all existing IDs. Check story.ts validation and Continue through beacon, signal, hulk and ferry. In scenes.ts done, only an explicit promise can cue Theo adding Grace to his list. Give sorry, timeout and unknown saves a neutral beat. Preserve the last exchange, allow skipping, and never claim she received a message. Test three routes and legacy saves in later, turning, story and scenes. Review save compatibility separately before shipping. Reject a full relationship meter.

## 3 · One defence at a time

The [encounter sheets](campaign-pacing.md) specify positions and beats. Keep the control versions, caps, timer fallbacks, checkpoint IDs, protected survivors, entrance clearances and approved supplies. No extra failure state.

| Order and owner | Scope and dependency | Build the smallest comparison | Acceptance |
|---|---|---|---|
| 3A · Claude, M | game.ts updateSiege, story.ts SIEGE, act3.spec.ts after 1A and 2A | Alternate leading entrances then sample the least watched approach once per second. Stagger the answer by three seconds. Mark actual directions with paired captions and sounds. | Count all five pushes at cap and below. No deferred group after restart. Keep 15/110 timing. Participants describe a flank decision. Stop before 3B for review. |
| 3B · Claude, M | acts.ts stand, people.ts and later.spec.ts after accepted 3A | At gate seconds 16 and 30 let a clear boarding lane earn Joy's early warning. Nena watches the shutter. Preserve the actual attack tell in both conditions. | Hold ends at 64 with the bite at 50. Test both lane states, death and reload. Do players understand why Okafor moved? |
| 3C · Claude, M | acts.ts stand, areas/harbour.ts, audio.ts and later.spec.ts after 3B | Select only valid existing water entries. Announce the water side by sound and a visual cue before surfacing. Keep a quiet opportunity without threatening the escape trigger. | Keep 74 seconds, all separation checks, boarding and the two dives. Repeat muted. Players can anticipate a side without counting down. |
| 3D · Codex, M | acts.ts hulkComes, game.ts restore, zombies.ts, dread and monsters specs after 3C | Compare fresh and restored ammunition. Decide whether the duplicate grant is intended retry help. Separately test a clearer torn-arm posture before any HP changes. | Same thresholds and recoverable dives under sustained fire. Record hits, weak-arm hits, available ammo, dry periods, deaths and retries on all difficulties with and without the shotgun. |

## 4 · Paint, sound and restraint

**4A · One colour comparison. Codex, M.** After 2A. Start with Game.updateRun, setDawn and Acts.setScene. Compare first light with a restrained blue street, not a change to fog distance. Preserve the bus silhouette. Capture the same doorway, post, bus and horizon in Low, Medium, High and plain, lights both ways, then decide whether to extend the palette sheet. Keep final warmth at sea. Leave the brush shader alone unless colour fails. Any later Painter trial uses the existing pass, reduced-motion opt-out and real timer queries. Reject loss of reticle clarity, perceived shimmer or a new pass.

**4B · Motifs and silhouettes. Claude, M.** After 3D and 4A. Audit audio.ts keys, monster cues and quieten with scenes.ts, dread.ts and Game.hulkUnder. Keep other motifs out of the key register. Use existing spatial sources, one low water precursor and no extra simultaneous voice budget. Check voice saturation, overlapping fades and recovery after dive and scene skip. Isolate shoulder, gait and outline adjustments for each failing silhouette in zombies.ts or monsters/ only after low-light identification tests. Run sfx, monsters, headshot, dread and render. Ask for enemy and reaction before naming it. Do not touch hitboxes in a visual pass.

## 5 · Release gate and evidence

**Codex runs QA, Morish judges the cut.** Pin Edge, head, power mode and machine. One GPU owner at a time. Use 1280×720 fixed Medium on Iris Xe, then adaptive separately. Record five minutes at cap with tools/stress.mjs on its own verified server and matched campaign routes at the lobby, depot and jetty. The stress tool alone cannot certify story scenes. Record mean, median and p95 intervals, 1-second lows, frames over 33.34 ms, scale, strokes, calls, triangles, textures and heap trend. Supplement aggregate output with a frame trace for missing percentiles. Use timer queries for scene and paint where supported. Target 16.67 ms, investigate sustained intervals above 22.22 ms and every 30 fps breach. Reject regressions before adding another variable.

Run the complete build and browser suite on the candidate head. Play Easy, Normal and Hard without god mode or jump commands, including restored boss checkpoints, a missed goodbye, no shotgun, a quiet return and an early battery. Record ammunition before and after each act, optional conversations, deaths, confusions and where a player looked before a cue. Run a remapped keyboard, standard pad, touch, low contrast conditions, reduced motion and muted audio. For each failure record the earliest reproducing step, input and save. A tester must be able to explain who drove each leg, who is gone and why one defence felt different. Keep the performance trace separate from that judgment.

## Decisions still open

- Keep accidental retry ammunition until fresh and continued runs establish whether removing it can strand a low-ammo player.
- Keep reinforcements until boarding for the control. The alternate ending test in the pacing sheet can remove new arrivals separately. No expansion beyond the ferry.
- Reject compulsory personal-item collection. Validate a tiny remembered choice before introducing any additional saved variable.
- Defer production voice work and true per-object brush freezing. Human tests decide whether the quieter cut, the withheld doorway reveal and the final pause read as intended.

## Local review log

The audits describe the release at `3422a3b`. This log records subsequent work on `codex/campaign-direction`. Cards 0B and 0C are separate local commits in the isolated review worktree. Neither is approved for release.

| Review | Change | Evidence and decision |
|---|---|---|
| 0A · 3422a3b → 4d754a3 | Set direction and catalogue the release before editing gameplay. | Build passed. Checked the five documents, 22 local links, table structure and 25 story steps. Historical design references retained. |
| 0B · 4d754a3 → 51a7e72 | Carlo → Nena on dive two. Theo arrives driving and hands off to Nena. (Changed afterwards: Nena drives from the start.) Correct stale post-turn advice and change the lobby prompt from barricading the exit to watching the corridor and stairs. | Build passed. Edge passed 22 tests in act3, dread, later and people. The added regression forces both dives and asserts Theo then Nena. Keep for review. No balance changes. |
| 0C · 51a7e72 → 3d32602 | Replace the four-hour cut with Monday evening to Thursday night. Update shop times and witness accounts. Hold on the tenant hearing keys instead of showing a kill. | Build passed. Edge passed 23 tests in act2, people, scenes and story. Five people tests repeat from 0B. All nine films complete and skip in the suite. A separate muted skip 7.2 seconds into the entrance shot showed the key caption and one actor, then returned to playing with the front door shut. Retain as a comparison cut until tested with viewers. |

Used a temporary Edge config on isolated localhost port 5392 with one worker. The first config failed to load because Node refused TypeScript inside node_modules. The JavaScript runner loaded. Vite still warns about a large bundle. No full suite or unassisted campaign run in this review.

**Matched entrance sample.** Edge on Intel Iris Xe D3D11, Medium 1280×720, test mode with films enabled, brush boil off. On the penultimate opening shot advance 7.2 seconds, warm 15 draws, then advance one 60 Hz tick and draw per animation frame for 72 frames. At 8.417 seconds compare the same camera. Local captures are pd-entrance-before.png and pd-entrance-after.png beside the worktree.

| Shot | Mean interval | Median | p95 | Last draw calls | Last triangles | Staged actors |
|---|---:|---:|---:|---:|---:|---:|
| Release | 16.669 ms | 16.7 ms | 16.8 ms | 205 | 598,209 | 2 |
| Closed door | 16.668 ms | 16.7 ms | 16.8 ms | 202 | 597,057 | 1 |

Frame intervals are refresh limited here. No meaningful speed difference is established. Test sustained play separately. The revised caption fits at 720p. The tenant has his back to us and still uses the conductor model. Ask first-time viewers if they confuse him with Carlo, whether the hold feels stalled and what they heard. If confusion persists, trial a small change in pose or wardrobe before approving the shot. Keep the textual chronology if the staging needs revision. Next work is 0D, followed by the single Blackout route in 1A.
