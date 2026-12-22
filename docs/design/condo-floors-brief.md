# Layout brief: Marrow Court, floors 2 to 4

For the layout author (Codex). Deliver a plan only: **do not edit `src/` or `tests/`**, and do not
touch `main` or any `feat/*` branch. Work on your own branch, for example `codex/condo-floors`.
The game code that loads the plan is built separately on `feat/act-2-awake`.

## Deliver
1. `docs/design/condo-floors.json`, in the format below. This is the file the game work uses.
2. One drawing per floor, `docs/design/floor-plans/C-2.svg`, `C-3.svg`, `C-4.svg`.

## Coordinates
One unit is one metre. x grows east, z grows north. Every floor uses the **same x and z as the
ground floor** and its own floor is y = 0. Rectangles are `[minX, minZ, maxX, maxZ]`.
Walls are given by centre line and are 0.2 m thick. Walls are 3 m high, doors 2.2 m.

## Fixed on every floor
- **Outline:** x 2 to 38, z 8 to 34, plus the projection x 26 to 38, z 4 to 8.
- **Corridor:** x 2 to 38, z 18 to 22. Keep it clear from end to end; lane at least 1.6 m beside anything in it.
- **Stair core:** `[34.1, 4, 38, 11.2]`. Nothing else goes inside it. Its only opening faces north at
  z = 11.2: the west lane (x 34.3 to 36) goes up, the east lane (x 36.2 to 37.9) goes down.
  Keep `[34.1, 11.2, 38, 13.2]` empty.
- **Stair hall:** the core must reach the corridor through a clear lane at least 2 m wide, with an
  opening at x = 32, z = 18, 2 m wide and without a door.
- **Windows** must match the outside of the tower. Use any of these, and no others:
  north wall z = 34 at x 6.5, 15.5, 24.5, 33.5; south wall z = 8 at x 6, 14, 22; west wall x = 2 at z 12, 28.
- Outside walls have no doors. There are no balconies to walk on.

Room walls inside the outline are free. The ground floor's room lines (x 11, 20, 29 north of the
corridor and x 10, 18, 26 south of it) are a good start, but floors should not all be the same plan.

## Rules the owner has approved
- **No doors or openings between rooms or flats.** Every flat opens only onto the corridor or the
  stair hall. An open-plan flat may have partitions, or a bathroom reached from inside that flat.
- Furniture is aligned to walls. Nothing overlaps, floats, blocks a door or covers a window.
- Clear lanes of at least 1.0 m to every door, item and person, and 1.2 m in front of each door.
- No tight dead ends: each flat needs room to move around an attacker.
- Each room has one dominant idea and one memorable object. Do not repeat a room from the ground floor.

## The floors
| Floor | Character | Must contain |
|---|---|---|
| 2 | Ordinary homes, left in a hurry | 4 or 5 flats; one locked flat; ammo and health spots |
| 3 | The floor the survivors held | 4 or 5 flats; one large safe flat for three survivors, with one door; the shotgun in a different flat |
| 4 | The Super's own floor | His flat, the building's radio room with an outside window, a storage flat, and one open area of at least 9 x 9 m for a fight |

Story order: the player climbs from the ground floor to 2, 3 and 4, then comes back down.
The stairs above floor 4 are blocked.

## Format
```json
{
  "floors": [
    {
      "level": 2,
      "rooms": [{ "id": "2A", "name": "Piano teacher's flat", "rect": [2, 22, 11, 34], "floor": "planks", "idea": "...", "object": "..." }],
      "walls": [{ "axis": "x", "at": 22, "from": 2, "to": 38, "gaps": [{ "center": 6.5, "width": 1.4 }] }],
      "doors": [{ "id": "2A", "axis": "x", "x": 6.5, "z": 22, "width": 1.4, "state": "closed" }],
      "windows": [{ "wall": "north", "at": 6.5 }],
      "furniture": [{ "room": "2A", "kind": "upright piano", "rect": [2.1, 26, 2.8, 27.5], "height": 1.3, "faces": "+x", "solid": true, "note": "stool in front" }],
      "zombies": [{ "type": "walker", "x": 6.5, "z": 28 }],
      "items": [{ "type": "ammo", "x": 9.8, "z": 32.5 }],
      "people": [{ "id": "nurse", "x": 14, "z": 30, "faces": "-z" }],
      "notes": [{ "id": "2A-note", "x": 2.45, "y": 1.3, "z": 26.7, "subject": "..." }]
    }
  ]
}
```
- `axis` is the direction the wall or door runs along. `state` is `open`, `closed` or `locked`.
- `faces` is `+x`, `-x`, `+z` or `-z`: the side a person uses. `rect` is the real footprint after turning.
- Zombie `type` is `walker`, `runner` or `brute`. At most 10 a floor, none within 6 m of the stair core.
- Item `type` is `ammo`, `health`, `board`, `shells`, `shotgun` or `key`.
- `people` go on floor 3 only: `nurse`, `student` and `groundskeeper`, each with 1.5 m clear in front.
- List furniture down to about 0.3 m. Smaller things (books, cups, papers) are added when it is built.

## Check before handing over
Every room is reachable from the stair core by a 0.7 m wide person, no two solid rectangles
overlap, no furniture crosses a wall, and every door has its gap in a wall.
