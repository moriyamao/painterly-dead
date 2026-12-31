# Notes: decisions where the spec was open or I deviated

## Process
- **Milestones 3-6 are one commit.** Combat, doors, pickups, objective, audio and UI share one game module; they were written
  and tested together rather than as four separate commits. Milestones 1 and 2 have their own commits.
- **The reference prompt for the "Oil Paint" game was not available** (only a link to a video on X, which was not opened). The renderer follows the design in the brief.
- The mid-task clarification (Iris Xe first) replaced the original stroke targets; see below.

## Open world + condo (requested after the first build)
- The original brief said one 40 x 40 m apartment floor. That was replaced on request: the floor is now the ground floor of a
  ten-storey condo tower in a fenced 120 x 120 m block with a street, parking lot, gas station and park. At this milestone the upper storeys were facade only. Act 2 opened floors 2–4.
- Two of the three fuel cans, and about half of the zombies and pickups, are outdoors. The player starts on the street.
- Moonlight is one directional light with a shadow map that is rendered once (static geometry), so the interior stays dark at no per-frame shadow cost. Zombies and doors do not cast moon shadows.
- The nav grid grew from 80 x 80 to 240 x 240 cells.
- Controls no longer depend on mouse capture: dragging on the game looks around, arrow keys turn, Space attacks, and a click fires even when capture is refused (embedded previews often refuse it). Arrow left/right used to strafe; they now turn.
- Outdoor performance on an integrated GPU is as unmeasured as the rest.

## Renderer
- Stroke length/width are not the fixed 6-20 px / 2-6 px of the first brief. They are derived from an overdraw budget
  (about 2.6 layers of underpaint + 2.6-4.2 layers of detail per pixel), so stroke size grows as the count drops. At Low, detail strokes are roughly 9-17 x 2-4 px on the 720p canvas.
- A plain blit of the G-buffer colour goes down first as a wash so there are never holes between strokes. It is the only full-screen pass.
- Stroke anchors are an R2 low-discrepancy sequence: any prefix of the buffer is evenly spread, so adapting the count is
  only a change of `instanceCount` (no buffer rebuilds, no per-frame allocation).
- The brush footprint (bristle streaks, ragged dry ends, ridge slope) is a small generated texture array rather than per-fragment noise: one texture fetch per fragment is cheaper on an iGPU.
- "Boil" re-jitters stroke positions/angles at 12 fps by a fraction of a stroke; seeds are otherwise fixed. It can be switched off in settings.
- Adaptation: below 45 fps cut strokes (a large cut below 30), at the 60k floor shrink the G-buffer; above 56 fps restore the G-buffer first, then strokes. With vsync at 60 Hz, "above 56" is the only available sign of headroom, so the count probes upward slowly.
- First load uses Medium (Low when a software rasteriser is detected). The chosen/benchmarked preset is kept in `localStorage`, as are settings, best runs and the story checkpoint (`pd.save`).
- More strokes means smaller strokes, so at 1M+ each is about 1.3 x 5 pixels and the picture stops looking painted. The Painted setting (`src/paint.ts`) answers that: every generated texture is painted over once with broad strokes that stop at boards, tiles and windows. Things of one plain colour share one stroke sheet, laid on by their own size in metres.
- Painted keeps the outline strokes (with the high contrast setting) and leaves out the other two layers. The strokes are written straight into pixels: drawing them on a canvas took three times as long and stopped the game for up to a second.
- F2 "plain" shows the G-buffer colour without strokes (same tone curve).
- The canvas is fixed 16:9 and letterboxed in other window shapes.

## Game rules
- Pickups (including fuel cans) are collected by walking over them; E is for doors, notes and the generator.
- Health kits are left on the floor when health is full.
- Headshots with the pistol do double damage (body 40, head 80).
- Walker/runner melee is applied in half-second ticks (5 / 4 damage), i.e. 10 / 8 per second. The boss does 15 per second up close (not specified) plus the 35-damage charge.
- The boss charge: 1.2 s telegraph (hunches, eyes flare, roar), then a straight dash committed to the direction it had at the end of the telegraph. Sidestep it.
- Zombies open ordinary closed doors after a short push. Barricades cost them 8 s; if another route is not much longer they go around instead.
- Several zombies on one barricade do not break it faster.
- The exit door cannot be barricaded. Holding E for 1.5 s on your own barricade removes it and returns the board.
- Barricade break progress does not reset if the zombies wander off.
- Noise: walking is heard at 3.5 m, sprinting at 9 m, a pipe hit at 8 m, gunshots at 25 m (ordinary sounds are capped by the 15 m hearing range).
- The player starts with both the pipe and the pistol (12 + 24 rounds).
- **Pump shotgun** (`SHOTGUN` in `src/player.ts`): 8 pellets of 14 in a cone of 3.2 degrees, heads x1.6, full damage to 8 m, then a straight fade to 0 at 18 m. 0.85 s a shot, tube of 5, 0.55 s a shell, heard at 32 m.
  - At 2 m a body shot does 112: one shell for a Walker (100) or a Runner (60) on Normal. On Hard a Walker has 125 and takes a head pellet or a second shell.
  - A Brute (205) would fall in two, so his bulk lets only 45% through: 50 a shell, five shells, about the same count as the pistol. The Super loses at most 90 a shell whatever the upgrades, so seven at best.
  - A shell is one shot and at most one hit and one headshot (more than half the pellets in the head), but every enemy it kills counts.
  - Within 4 m it pushes anyone but The Super back 0.4 m, in 8 cm steps through `collide` so no thin door is ever crossed.
  - Shells load after the pump, one by one, and firing breaks off loading. An empty tube loads itself. The reload upgrade speeds shells up too; Magazine +4 is for the pistol only.
  - Shells can be collected before the gun. Saves hold `player.shotgun` once it is owned, and `player.shells` for loose shells before that. Both are optional.
  - Waves: given once when wave 3 is cleared; the supply trade then adds 4 shells.
- **Kick, dodge, fire bottles, bandages, fire axe, quiet takedown**: rules in `src/moves.ts`, arms and poses in `src/hands.ts`. The numbers are the constants at the top of each.
  - The leg and the axe are drawn at about 0.6 of full size and nearer the eye: past the flashlight, which sits 0.75 m ahead, they would burn white.
  - A fire adds no light. The muzzle flash's lamp stands in the flames while nobody is firing.
  - Zombies no longer sense the player right behind their backs at close range, and crouched steps make no noise. Otherwise nobody could be taken down quietly.
  - Saves hold `player.bottles`, `player.bandages` and `player.axe` only when there are any. At this milestone the axe had no spawn. Act 4 added it in the depot locker room at local (26, 33).

- **The bell**: `ringBell` in `src/game.ts`, the `heed` state in `src/zombies.ts`. He stands still and unarmed for `BELL.time`, the others hold their fire, and the first hit counts `BELL.open` times and ends it.
  - It works once each time he appears (`Zombie.called`, not saved: a checkpoint gives it back). The HUD offers it only while `bellHearer` finds him.
  - The queue at the ticket window (`Zombie.post`) does not count towards the harbour's crowd until somebody disturbs it, so the pushes there are as big as before.

- The street, the city and the harbour are each a few very large meshes, and one mesh is drawn whole if any corner of it is in view. `src/tiles.ts` cuts them
  into 40 m squares once, when the level is built. The picture is the same; the triangles drawn fall by up to half, for some more draw calls.

## Tests
- In `?test=1` the simulation only advances through `__game.advance(seconds)` at a fixed 60 Hz, so game tests are deterministic
  and independent of headless frame rate. Drawing is on demand (`__perf.draw()`), because software GL takes seconds per frame.
- Renderer tests check the adaptation rule, preset budgets, preset switching, a shortened benchmark run, frame-to-frame stability and screenshot sanity. They do not assert fps.

## Finishing pass
- **The Super waits in the stairwell lobby until he sees or hears you, then hunts you anywhere** and never loses track.
  He bends under door frames, turns a shoulder where a gap is narrower than he is, opens doors and breaks barricades.
- **Effects are ordinary geometry**, not post effects: the stroke pass paints them, which keeps the look consistent and costs
  three instanced draw calls (lit particles, glowing particles, blood pools) plus rain. Unlit blood glowed in the dark scene, so
  blood, grit, dust and splinters are lit Lambert; only sparks, embers, glints, tracers and the muzzle flash are unlit.
- Blood is drawn as velocity-stretched slivers rather than cubes: small cubes turn into flat blotches at 480x270.
- Touch controls appear on coarse-pointer devices or after the first touch. Portrait phones get a "turn sideways" card.
- Restart builds a new run in the same page. Story steps and checkpoints: `src/story.ts`, `docs/design/story-acts.md`.

## People
- Ines, Theo and Mr. Okafor stand where the plan puts them (`people` in `docs/design/condo-floors.json`). `src/people.ts` builds, moves and draws them:
  three instanced draws for all three, none from another storey. They are not marked as enemies, so they get no red outline.
- `src/talk.ts` holds every line. What has been said is kept as flags such as `nurse:met`, and saved as `said`; a save with an unknown flag is refused.
- A talk offers at most one passing remark, what to do next, one or two other topics, and a way out. Ines treats a wound once per story step.
- The world waits during a talk. The mouse is let go so replies can be clicked, the weapon goes down, and the flashlight dims so faces do not wash out.
- The player is stopped by a person, but after 0.7 s of pushing may walk through, so nobody can be trapped. Followers are not saved: after continuing, everybody is back in 3B.
- Nobody is heard to speak: lines are subtitles only, and the mouth follows `phrases()`. A murmur under them was tried and taken out, because it did not fit. Coughs, chokes and screams stay.
- A line stays up for at least 0.7 s plus one second for every 15 letters (`Game.say`), however short a time the caller asks for.
- Bautista's front plates stop bullets. After ten blocked hits without one to the back Reyes says that his back is bare (`src/squad.ts`), since nothing else on screen says so.
