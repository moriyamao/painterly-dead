# Map, objects and zombies: results

Measured on 22 December 2026 on an Intel Iris Xe laptop in Edge at 1280x720, against `main` at `b3ca3b4`.
Tested as one combined build (snapshot `de9e35cf5c54`): this branch, plus the zombies and sounds on `feat/zombie-sfx`, plus the Runner headshot fix on `fix/runner-head-hitbox`.
See [INVENTORY.md](INVENTORY.md) for each space's bounds, contents and hit boxes.

![Rooms, before and after](gallery.jpg)
![Streets and park, before and after](streets.jpg)
![Attack poses](zombies-attacks.jpg)

## What changed

- **Rooms.** All eleven interiors are furnished and squared up. Furniture is flush to its wall or centred on a window, door or rug. The four doors between rooms are gone: every room opens onto the corridor or lobby.
- **Outdoors.** Seven closed shop fronts, base courses, window frames, condo entrance, pump islands, natural pond bank, benches, hedges and faint ground traces, after the plan in `docs/design`. Lamps, lanes, cars, kerbs and tower windows were realigned.
- **Zombies.** Runner, Brute and The Super rebuilt to the Walker's standard, with planted feet, wind-ups, flinches and settled deaths. Rules are unchanged.
- **Sounds.** Separate voices, footsteps, hits and wind-up cues for each enemy.

## Checks

| Check | Result |
|---|---|
| Placement script: wall gaps, reach, clear doors, spawns and pickups | 0 problems (29 before) |
| Tests | 40/40: 17 game and feel, 13 render, session and waves, 5 headshot, 5 sound |
| Full route, both fuel delivery orders | 78 and 79 stops, all reached, both end in a win, no errors |
| Seeded matches, old zombies against new | identical in 4 of 4 |
| Typecheck and production build | pass |

`tests/game.spec.ts` was edited: the door-cost test used the removed doors, so it now builds its own two-door grid. It also asserts that no room-to-room door exists.

## Performance (60 Hz cap, old and new alternating in one page)

| View | fps old / new | p95 ms | GPU ms | draws | triangles |
|---|---|---|---|---|---|
| **Gameplay** walk, Medium, no enemies | 60 / 60 | 17.0 / 17.0 | 9.1 / 9.1 | 81 / 86 | 515k / 591k |
| **Gameplay** walk, Low, no enemies | 60 / 60 | 17.0 / 17.0 | 5.8 / 7.1 | 80 / 85 | 173k / 249k |
| Street, 40 enemies, Medium | 60 / 60 | 16.9 / 16.9 | 6.5 / 8.8 | 152 / 138 | 523k / 631k |
| Corridor, 40 enemies, Medium | 60 / 60 | 16.9 / 16.9 | 9.6 / 9.3 | 137 / 124 | 523k / 630k |
| Lobby, 40 enemies, Medium | 60 / 60 | 17.1 / 17.0 | 8.8 / 9.5 | 74 / 74 | 519k / 628k |

Ten more fixed Medium views without enemies (street, north, arcade, park, station, lot, pond, Rooms 1 and 2, generator) all held 60 fps; highest GPU time 11.1 ms.
The enemy mix is half Walkers, a quarter Runners and a quarter Brutes. Frame rate is capped at 60, so GPU time shows the real headroom; it swings by about 2 ms between runs.
Real play from a fresh page, three runs with sounds and three without: 59.8 to 60 fps. One 50 ms frame in the first 0.1 s of the first run, none after.

## Known limits

- Not played by hand. Sounds were checked by measurement, never by ear.
- The merged meshes are not culled room by room, so every view submits about 76k more triangles than before.
- In deep lunges the heads of the Walker, Brute and Super can lean outside their unchanged hit boxes.
- Room 3's curtains and Room 6's towel stick out about 0.17 m without a hit box; shoes and slippers are walk-through.
- With the power off, the emergency light tints pale items red.
- The README screenshots still show the old map.
