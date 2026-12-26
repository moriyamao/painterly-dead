# Ines's hospital: what to change in the second pass

Review of `e98ec9f` on `codex/ines-hospital`. The story stays: the recorded voice, the screen, the people and the four bite times all fit the game. Everything in the plan can be reached and nothing overlaps.

## New from the owner: the hospital is in BGC
- Say so clearly in the story and on the signs. Not only "Taguig".
- Place it on a street that fits the BGC map in the game (`src/areas/city.ts`, `src/areas/bgc/`, `src/areas/spots.ts`).
- Street signs, the views from the windows and Ines's walk home match that map.
- It stays a made-up hospital, and is not the army field clinic.

## The building needs redrawing
All nine rooms are the same 16 x 18 m box with the same six pieces in the same places. About 6% of each floor is furnished and the halls are empty. The owner's rule is that rooms are full and each has its own clear purpose.

1. **Sizes that suit each room.** Security, linen and the staff room about 25 to 50 m2. Admissions, the nurses' station and receiving about 60 to 100 m2. The wards about 120 to 150 m2. The ambulance bay large. A believable building, not a grid, with at least two loops so the screen can be avoided. Corridors 2.4 to 3.5 m wide.
2. **Full rooms.** Wards get 6 to 8 beds each, in rows, with a curtain, a locker and a chair per bed, and a sink. Every other room gets what its job needs: 12 to 25 pieces, flush to walls or centred on something, covering about 20 to 35% of the floor.
3. **Corridors with things along the walls:** trolleys, a row of chairs, notice boards, a drinks machine, an oxygen stand. At least 1.8 m stays clear.
4. **Places that break the pattern:** a small waiting room, a toilet, a treatment room, a medicine store, a broken lift. Pick a few, each with a use in the chapter.
5. **Hiding places:** 6 to 8, including under a bed and behind a curtain, spread along the hunter's route.
6. **Three more quiet scares** that use the new layout. Say exactly where the player stands and looks.
7. **Keep the room IDs and names.** Update every coordinate that moves in the chapter, people and lore files.

Same limits as the first brief: x 0..60, z -36..76, routes 1.4 m, doors 1.4 m or wider, design files only.
