# Brief: Ines's chapter, in the hospital

The owner wants a playable chapter with Ines, the nurse, set in the hospital where she works. GPT writes her story and draws the hospital. Claude builds it. Design files only, please, no game code.

## Work here
- Base: the tip of local branch `feat/ines`, which holds this brief. It equals `main` plus this file. Use a new worktree and a new branch, `codex/ines-hospital`. Leave `feat/ines` and its worktree alone. No push, no merge.
- Read first: `src/talk.ts` and `src/talk-later.ts` (everything Ines says), `NOTES` in `src/story.ts`, `docs/design/narrative-audit.md` (the timeline), `docs/interiors/INVENTORY.md`, `docs/design/depot-expansion.json` (the format), `src/areas/bgc/clinic*.ts` (medical furniture that exists).

## What to deliver
1. `docs/design/ines-lore.md`: who Ines is, her shift hour by hour, how the hospital fell, and what she never told the others.
2. `docs/design/ines-people.md`: everybody in the hospital: name, job or illness, looks (clothes, hair, colours, so they can be told apart in the dark), where they stand, what they want, how they can live or die, and sample lines.
3. `docs/design/ines-hospital.json` and one top-down SVG per floor, from the same numbers.
4. `docs/design/ines-chapter.md`: the chapter step by step, with the choices, the scares, the threats and every note's full text.

## What the game already says, and must stay true
- **Monday, about 19:20:** Ines leaves a note in the laundry (room 4) of Marrow Court: "I am going up to see what the shouting is about." The building shuts that night. So the hospital has to happen **before** that: Sunday night into Monday.
- **Monday night:** she is in the condo with the others while Mr. Pruitt tries the doors. She says he was bitten on "the first night".
- **Tuesday:** Theo calls the hospital and gets a recording.
- She has "seen four people get bitten. One of them turned within an hour, and the slowest took about a day." None got better.
- She says "I haven't slept since Monday, but I'm fine", and "My flat's downstairs. I keep thinking I left the stove on."
- She carries a pistol later and is not happy about it. Nobody knows where she got it, so this chapter may say.
- She has not told anybody in 3B what she saw at work.
- Never explain where the sickness comes from.

A suggestion to improve on: she is in the laundry on Monday evening because she is washing blood out of her uniform. The chapter could end there, with her writing that note.

## How it should play
- About 20 to 25 minutes, with 12 to 16 tasks, so there is always something small to do between the frights.
- She is not a fighter. She starts with no gun, and gets one late with a few rounds. The player hides, keeps quiet, shuts doors, and lures things away with noise.
- What the engine has: crouching (slower and quieter), things that hear noise and go to it, a blind one that hunts by ear, ones that lie as if dead and wake, throwing a bottle, shutting and blocking doors, notes, items, talking with choices, people who follow and can be bitten and turn. Hiding inside a cupboard or under a bed is new and would have to be built; use it in a few chosen places.
- **The medicine:** there is not enough for everybody. At least two hard choices about who gets it. Say what each one changes in this chapter, and what Ines could say about it later in the main game.
- One threat that belongs to this hospital and hunts through most of the chapter. It must not look or behave like Mr. Pruitt, the harbour boss, or the thing on the bus roof. No health bar. Say how it looks, its size in metres, what it hears or sees, its warning signs and timings, and how the player gets away from it. She does not have to kill it.
- As frightening as possible, and mostly through quiet, waiting and things being slightly wrong. No gore for its own sake, and no harm to children shown.

## The hospital
- Coordinates in metres, local to the place. At most two floors, each inside x 0..60 and z -36..76, joined by one stairwell. One floor is fine if it is better.
- Every room has one clear job. Patient rooms and offices open onto a corridor, not into each other.
- Furniture sits flush to a wall, or is centred on a window, door, rug or lamp. Rooms are full, and nothing blocks a route.
- Routes at least 1.4 m wide, doors 1.4 m or wider, wards wide enough for a bed to be pushed through. Every item can be reached. No dead end where the hunting threat cannot be escaped, unless there is a hiding place in it.
- `rect` is `[x0, z0, x1, z1]`. For each room give walls with gaps, doors, windows, furniture with `rect`, `height`, `faces` and `solid`, hiding places, people, zombies, items, lights and notes.
- 60 fps on a laptop with built-in graphics: at most 8 real lights near the player, at most 12 zombies awake at once, no downloads, no imported models.

## Words
- People talk in plain everyday sentences, the way tired people at work talk. No rows of clipped one-line fragments, and nothing that sounds like a trailer.
- No term the player has not had explained. Say "the medicine that slows it down", not a drug name or a hospital code.
- Do not use a real hospital's name or a real person's.
- The scenes avoid rows of short dramatic lines. If a line could be cut without losing anything, cut it.
