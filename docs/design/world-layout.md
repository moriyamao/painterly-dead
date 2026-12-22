# Marrow Court | District field guide

**Design decision** — Keep the 120 m block and all of its gameplay geometry. Make the gas station, garden and condo read as three stages of a disrupted evacuation. A family left the apartment mid-meal, tried to collect fuel, then joined a queue under the spire. The same washed teal turns up on a laundry shutter, a park direction mark and the shed. Only the red cans and emergency fixtures should command immediate attention.

[00 Current survey](world-current.svg) · [01 District plan](world-map.svg) · [02 Marrow Court](floor-plans/C-ground.svg) · [03 Gas & Go](floor-plans/K-ground.svg) · [04 Tool shed](floor-plans/S-ground.svg) · [Coordinate register](world-layout.json) · [Build order](implementation-roadmap.md)

## A · Existing conditions

Survey baseline is local main **b3ca3b4**. The Walker branch at 22d2bfe changes only zombies.ts relative to that base. This survey excludes work in progress in other worktrees. Room titles and district codes are planning labels. Only the listed door names are runtime identifiers. Sheet 00 retains suggested walking lines over existing geometry to compare with 01. Violet marks on the other sheets are proposals. X1 is reserved and inaccessible.

### Datum and limits

One Three.js unit is one metre. X grows right/east, Z grows up the page/north, Y grows vertically. North follows the cross-street comment in [level.ts](../../src/level.ts), not the default camera. A yaw of zero looks toward −Z. Start P = (−10, 20), yaw −π/2, looks east to the canopy. Starting eye height 1.65 m, radius 0.35 m, walk 5 m/s and sprint 8 m/s per [player.ts](../../src/player.ts). All plan pairs are (x,z). Rectangles run SW to NE. Where four values occur they are [minX,minZ,maxX,maxZ]. Wall centre dimensions include half a wall on each side. Subtract 0.20 m for nominal internal width or depth.

| Limit | Extent on both axes | Meaning |
|---|---|---|
| Ground / grid | −40 to 80 | 120 × 120 m, 14,400 m² before obstacles. 240² cells at 0.5 m. |
| Perimeter | −39.4…−39 and 79…79.4 | 0.4 m thick fence, 2.6 m tall. 118 m clear span, player centre approximately −38.65…78.65 before other collision. |
| Navigation | −38.5…78.5 | 117 m nominal span. Outlying cell centres excluded. This is not an extra fence. |

**C** has a 36 × 26 m plate from (2,8) to (38,34) plus a 12 × 4 m lobby projection from (26,4) to (38,8). Only ground is playable. Floor y=0, wall top 3, ceiling slab to 3.2, nine implied upper levels to 30, roof to 30.6, plant to 33. West balcony bands, the canopy and the large sign at (1.8,4.3,20) identify home. Nothing climbs to another floor. C0 spans z18–22 even though the tiled floor extends from 16 to 24. The stairs occupy [36,5.2,37.9,11.2] as a single solid.

**K** is the kiosk inside the station precinct. Its roof reaches 3.25 m. The GS pump canopy stands separately over [−32,13,−24,27] from y4.2 to 4.6. Four supports centred at x −31.5/−24.5 and z 13.5/26.5 frame pumps at (−28,17.5) and (−28,22.5). No separate shop behind the counter.

**S** is a 4 m square timber enclosure on grass. No separate raised floor. Shingles cap a flat slab ending at y3.2. The forecourt and park remain open. No other structure has an accessible floor.

### Room and portal schedule

| Space | SW → NE | m | Threshold IDs | Markers |
|---|---|---|---|---|
| C0 · Common hall | 2, 18 → 38, 22 | 36 × 4 | room1, room2, room3, generator, room4, room5, room6, exit, front | — |
| C1 · Bedroom | 2, 22 → 11, 34 | 9 × 12 | room1, link12 | A1, W1 |
| C2 · Living room | 11, 22 → 20, 34 | 9 × 12 | room2, link12, link23 | H1, B1, W2 |
| C3 · Fuel flat | 20, 22 → 29, 34 | 9 × 12 | room3, link23 | F1, B2, W3 |
| CG · Generator | 29, 22 → 38, 34 | 9 × 12 | generator | R1, G |
| C4 · Storage | 2, 8 → 10, 18 | 8 × 10 | room4, link45 | H2 |
| C5 · Dining flat | 10, 8 → 18, 18 | 8 × 10 | room5, link45, link56 | W4 |
| C6 · End flat | 18, 8 → 26, 18 | 8 × 10 | room6, link56 | A2, W5 |
| CL · Stair lobby | 26, 4 → 38, 18 | 12 × 14 | exit | T |
| K1 · Kiosk | -38, 16 → -33, 24 | 5 × 8 | K-in | F2 |
| S1 · Tool shed | 66, 30 → 70, 34 | 4 × 4 | S-in | F3 |

| ID | Connection | Centre | Runs along | Width m | Initial state |
|---|---|---|---|---|---|
| room1 | C0 ↔ C1 | 6.5, 22 | x | 1.4 | closed |
| room2 | C0 ↔ C2 | 15.5, 22 | x | 1.4 | open |
| room3 | C0 ↔ C3 | 24.5, 22 | x | 1.4 | closed |
| generator | C0 ↔ CG | 33.5, 22 | x | 1.4 | closed |
| room4 | C0 ↔ C4 | 6, 18 | x | 1.4 | closed |
| room5 | C0 ↔ C5 | 14, 18 | x | 1.4 | open |
| room6 | C0 ↔ C6 | 22, 18 | x | 1.4 | closed |
| exit | C0 ↔ CL | 32, 18 | x | 2 | power lock |
| link12 | C1 ↔ C2 | 11, 28 | z | 1.4 | open |
| link23 | C2 ↔ C3 | 20, 28 | z | 1.4 | closed |
| link45 | C4 ↔ C5 | 10, 13 | z | 1.4 | open |
| link56 | C5 ↔ C6 | 18, 13 | z | 1.4 | closed |
| front | AP ↔ C0 | 2, 20 | z | 2 | closed |
| K-in | GS ↔ K1 | -33, 20 | z | 1.6 | permanent gap |
| S-in | PA ↔ S1 | 66, 32 | z | 1.4 | permanent gap |

All gaps have 2.2 m head clearance. Door numbers in JSON preserve creation order from zero. For X-aligned leaves the hinge is at minimum x and swing is toward −Z. For Z-aligned leaves it is at minimum z and swing is toward +X. The dotted leaf shows the open projection. Collision uses the closed slab through half-open travel. K-in and S-in never swing. Windows are luminous panels over unbroken walls. No east exit through the park and no north exit behind the generator.

### Furniture and collision schedule

Ground-level collision envelopes from Level.build, grouped by centre. Exact y ranges, wall segments including lintels, the 160 static colliders, and door dimensions are indexed separately in the JSON. Painted textiles, glazing, flames, tree crowns, low trim, open vehicle doors and upper crate layers add no independent movement barrier.

**C0** — crate [11.65, 18.25, 12.35, 18.950000000000003] · crate [26.65, 21.049999999999997, 27.35, 21.75] · crate [17.3, 21.15, 17.900000000000002, 21.75] · cabinet [36.5, 20.9, 37.8, 21.8]

**C1** — bed [3.2, 32.7, 5.2, 33.7] · shelf [2.15, 24, 2.55, 25.6] · crate [9.2, 32.2, 10, 33]

**C2** — table [14.8, 29.6, 16.2, 30.4] · shelf [17, 33.45, 18.6, 33.85] · chair [11.6, 22.8, 12.4, 23.599999999999998] · sofa [13, 32.8, 15, 33.8]

**C3** — bed [26.6, 22.5, 28.6, 23.5] · table [21.8, 31.1, 23.2, 31.9] · crate [27.6, 30.1, 28.4, 30.9]

**CG** — buildGenerator [34.6, 31.6, 36.6, 32.800000000000004] · crate [29.55, 32.55, 30.45, 33.45] · shelf [37.45, 23.5, 37.85, 25.1]

**C4** — shelf [2.15, 10.5, 2.55, 12.1] · shelf [2.15, 13.5, 2.55, 15.1] · crate [8.4, 8.7, 9.200000000000001, 9.5] · crate [7.3999999999999995, 8.6, 8.2, 9.4]

**C5** — table [13.3, 11.1, 14.7, 11.9] · crate [16.400000000000002, 8.799999999999999, 17.2, 9.6] · shelf [11, 8.15, 12.6, 8.55] · bed [10.3, 14.6, 11.3, 16.6]

**C6** — bed [23.6, 8.3, 25.6, 9.3] · crate [18.6, 8.6, 19.4, 9.4] · crate [18.75, 9.85, 19.450000000000003, 10.549999999999999] · table [21.6, 14.799999999999999, 23, 15.6]

**CL** — stairs [36, 5.2, 37.9, 11.2] · crate [36.15, 11.350000000000001, 37.050000000000004, 12.25] · crate [36.949999999999996, 11.35, 37.65, 12.049999999999999] · pillar [29.2, 12.2, 29.8, 12.8] · pillar [33.2, 7.2, 33.8, 7.8] · crate [26.6, 4.6, 27.4, 5.4] · crate [26.700000000000003, 16.5, 27.5, 17.299999999999997] · crate [36.75, 16.35, 37.650000000000006, 17.25]

**K1** — counter [-37.8, 17, -37.2, 23]

**S1** — chest [69.3, 30.4, 69.8, 31.6]

C2 also contains a rug pair, curtain strips, indoor tree, pendant cluster, cove and fluting. Keep the two paths beside the stone table. **H1 is only 0.4 m east of the shelf’s edge** in plan. The exact pickup has room south of the shelf. Preserve that approach. C3 fuel has 0.9 m to the finished north and west walls. Approach along x21. C4 and C6 stack extra boxes above their bases. Coordinates for upper boxes are in visualOnly.

### Streets, landscape and sealed fabric

The actual paved extents and open gaps follow. PA, LN, LE, LS, LW, NG, SG, NE and SE are analytical areas over continuous ground, sometimes overlapping. They are not separate meshes or named alleys. The balance inside the fence is continuous grass interrupted by the listed obstacles. Street ends stop at the fence. There is no traffic system, usable vehicle, designated evacuation exit or functioning shop on a shell.

| ID | Area | SW → NE | m |
|---|---|---|---|
| ST | Main street | -18, -40 → -6, 80 | 12 × 120 |
| CT | Cross street | -40, 44 → 80, 54 | 120 × 10 |
| EW | East walk | -6, -40 → -3, 44 | 3 × 84 |
| WW | West walk | -21, -40 → -18, 44 | 3 × 84 |
| NW | North walk | -3, 41 → 80, 44 | 83 × 3 |
| AP | Arrival apron | -3, 16.5 → 1.9, 23.5 | 4.9 × 7 |
| PK | Resident lot | -3, -24 → 30, 3.5 | 33 × 27.5 |
| GS | Fuel court | -33, 11 → -23, 29 | 10 × 18 |
| PA | Park study area | 42, -8 → 78, 41 | 36 × 49 |
| PX | Park traverse | 42, 19 → 78, 21 | 36 × 2 |
| PZ | Park spine | 59, -8 → 61, 41 | 2 × 49 |
| PW | Pond | 48, 26 → 56, 34 | 8 × 8 |
| LN | North garden gap | 2, 34 → 38, 41 | 36 × 7 |
| LE | East service gap | 38, 4 → 42, 34 | 4 × 30 |
| LS | South cut | -3, 3.5 → 38, 7.9 | 41 × 4.4 |
| LW | Station verge | -38, -6 → -21, 32 | 17 × 38 |
| NG | North slot | 30, 58 → 36, 76 | 6 × 18 |
| SG | South slot | 30, -38 → 40, -14 | 10 × 24 |
| NE | North verge | -38, 54 → 78, 58 | 116 × 4 |
| SE | South grass | 30, -14 → 78, 3.5 | 48 × 17.5 |

| ID | Sealed SW → NE | Base m | Width × depth | Existing finish | Roof |
|---|---|---|---|---|---|
| D1 | -2, 58 → 30, 76 | 18 | 32 × 18 | limestone | Deco spire |
| D2 | 36, 58 → 76, 76 | 12 | 40 × 18 | glass | tank |
| D3 | -38, 58 → -22, 76 | 15 | 16 × 18 | limestone | tank |
| D4 | -38, -36 → -22, -6 | 15 | 16 × 30 | glass | setback |
| D5 | -38, 32 → -22, 42 | 7 | 16 × 10 | limestone | tank |
| D6 | 0, -38 → 30, -29 | 9 | 30 × 9 | limestone | tank |
| D7 | 40, -38 → 76, -14 | 21 | 36 × 24 | glass | setback |

D1–D7 are solid. D1 is the northern stepped landmark. D2 and D3 carry tanks facing the cross street. D4 and D7 have setback tops. D5 separates the kiosk from CT and D6 faces the resident lot. Fourteen more silhouette blocks sit beyond the north and south fence, z81–96 and −58…−42. See visualOnly.skyline for exact widths and heights. No future connection is implied by a narrow gap behind a shell.

PK stripes at 3 m intervals define two rows of nine painted spaces between x0 and 27. Seven vehicles occupy the lot, including the pickup across its middle. Six more wrecks/cars interrupt road surfaces. The register records all 13 vehicle centres and orientations. Keep original 4.2 × 1.8 m envelopes. Twenty-one tree trunks are solid. Three benches sit at (57.5,17.5), (63,23.5), (50,24.5). The pond lies at y−0.01 above grass at −0.04, with no swimming, slowdown or blocking collision. Shore lights are visual only.

### Resources, pressure and light

| Class | Actual coordinates |
|---|---|
| start | P (-10, 20) |
| fuel | F1 (21, 33) · F2 (-35.5, 20) · F3 (68, 32) |
| machine | G (35.6, 32.2) |
| ammo | A1 (6.5, 31) · A2 (25, 16.5) · A3 (-27, 17.5) · A4 (52, 10) |
| health | H1 (19, 33) · H2 (8.8, 16.5) · H3 (20, -20) |
| board | B1 (12.5, 31) · B2 (28, 25.5) · B3 (-4.5, 14) · B4 (6, -4) |
| walkers | W1 (7, 29) · W2 (17, 31) · W3 (24, 29) · W4 (13, 14) · W5 (21, 11) · W6 (12, -14) · W7 (60, 22) · W8 (-12, 64) |
| runners | R1 (32, 27) · R2 (-12, -24) · R3 (66, 6) |
| Super | T (32, 9) |

Story mode places eight Walkers and three Runners at start. T is deferred. Ammo grants six reserve rounds, health up to 40 when below maximum, boards one each. These and fuel use a 1.15 m proximity test in [game.ts](../../src/game.ts). Keep distances measured to the marker, even where the visible prop bobs. G accepts all carried fuel within 2.6 m, including partial deliveries. The door interaction limit is below 2.3 m with a facing test beyond 0.9 m. Tap E to toggle, hold 3 s to board or 1.5 s to reclaim. The exit cannot be boarded. An attacked barricade takes 8 s to break.

[NavGrid](../../src/nav.ts) uses eight-way A* with a diagonal corner check, 0.3 m inflation and door tags. Locked costs infinity, barricaded adds 25, closed 2 and open 0 for enemies. The collision radius exceeds this grid inflation for the player, Walker and Brute. [Collision](../../src/physics.ts) remains authoritative. The two three-room chains have lateral escapes; the generator, shop, shed and stair lobby each have one way out. A closed door can redirect pursuit. Do not count on furniture to block line of sight simply because it blocks walking.

Before power, blue atmospheric fog, cool hemispheric fill and the single static moon shadow set exterior values. Eleven lamp posts are props. Fires at (−4.4,25.5) and (14,−9) flicker. The bank glow uses the existing shader. Inside C, ten window fills, five emergency pools and eleven powered ceiling sources provide the local hierarchy. The emergency pools dim after power and the overhead lights start with a flicker. K and S have no condo power circuit. The indoor finish direction below relies on surface colour under these sources.

## B · Proposed plan

### What changes

| Existing condition | Design response | Protected feature |
|---|---|---|
| Repeated sealed ground floors | Give the seven shells different jobs through shallow shutter, blind and sign treatments | Wall boxes, height, sightlines and sealed status |
| Long grass crossing between park and west entrance | Make two legible traces, north foot traffic out and a worn service track home | Continuous open terrain and alternate southern return |
| Two thinly furnished single-entry fuel stops | A till abandoned mid-shift and missing park tools communicate hurried departure | Can centres, entrances, counter and chest |
| Similar corridor doors and distant power machine | Broken amber service line and separate stair symbol at the fork | Original exit lock, power sequence and boss sightlines |
| Weakly differentiated edge spaces | Repeat the laundry and garage marks at delivery faces; give dead ends visible closures | No invisible shortcuts, loot or new entrances |

### Story circuit · suggested, never scripted

The five legs below total **372.1 m** along their centre lines to a lobby fighting position, excluding combat, detours and door pauses. The HUD selects the nearest remaining can by direct distance. After the kiosk it can send the player toward C3 before the shed. Both orders work conceptually. Do not change target selection to force this route.

1. **supply · P → F2.** Start facing the apartment sign. Turn west and cross the pump gap at z20. The lit station sign frames the fuel. One look back covers the only escape. Sidestep south to A3 before leaving.
2. **garden · F2 → F3.** Retrace to x−10. Turn north between the wrecks. Keep the spire ahead until z42, then follow NW east. Turn south at x60 and east at z32. The pond lights sit to the right on the southbound leg. The exposed sprint ends in a shed small enough to check from the threshold.
3. **home · F3 → F1.** Return to PZ, north to z39.8, west past the garden trees, then south at x−7 to the red canopy. Open front. Enter room3 at x24.5, turn west at z28, then north at x21. Double back through room3 or open link23 to recover supplies in C2.
4. **power · F1 → G.** Go east along C0. Enter generator at x33.5. Clear R1 before committing to the corner. Approach (35.6,30.5), 1.7 m from G, then use E. Three delivered cans unlock exit and spawn T immediately. There is no separate key.
5. **finale · G → CL.** Return south through generator then exit at x32. Stop at z14 and read the charge. Dodge around the west pillar toward x28.2 or peel east to x35 below the stair. The Super stays within x26.7–37.5 and z4.4–15.5. Defeat him to win. The stairs are scenery.

### Optional routes and pacing

- **north / links** — A1 in C1, B1 and H1 in C2. Loop via link12, take the open room2 exit or risk link23. A boarded link should cost a choice, never strand a collectible.
- **south / dining** — From room4 take H2 then use link45 and link56 for A2. The table interrupts the direct line to room6. Pass north of it at z17. The short room5 route allows withdrawal without finishing the chain.
- **lot** — B3 → B4 → H3 → A4. Cross south of the tilted pickup along z−7. Stay east of the south row at x32 to turn north. Cut east on z0 before turning north at x52. This exposed supply run reaches the same shed approach via PZ. Reverse it to return without using LN.
- **court / shop / shed** — The first reaches A3. The latter two test circulation around existing fixtures and add no rewards. **dodge** is an optional lobby movement drill.
- W1–W5 put slow pressure on the two apartment loops. W6 and R2 punish a straight lot sprint. W7 guards the park junction and R3 can approach the grass from the south. W8 gives the northern street extension a cost. R1 compresses reaction time in CG. These are starting positions, not guaranteed ambushes. The 12 m default sight range and 25 m gunshot radius make a shot in the corridor consequential across several rooms.
- In CL keep both 0.6 m pillars at (29.5,12.5) and (33.5,7.5). The Super needs sight and a separation above 3.5 and below 13 m to initiate the 1.2 s warning when ready. He aims on release. Move laterally at release. Preserve the 0.9 s recovery and two Walker reinforcements near half health.
- **Waves** replaces story pickups of fuel, the scripted starting enemies and the power finale. Existing supplies remain. G exchanges three credits for 12 rounds and up to 30 health. Upgrades follow waves 3, 6 and 9; ten cleared waves win. [Director](../../src/director.ts) samples 9–18 m outside the view cone plus a 0.12 rad margin, rejecting blocked cells, doors, failed collision, crowding and missing paths. Runners enter from wave 2 and Brutes from wave 3. Preserve the long ST, CT and PK flanks for Brutes. Never promise a fixed wave spawn in a room.

### Area briefs · design intent on existing footprints

**C0 · Common hall** — Cold tile / three red pools. Preserve the west-to-east sightline past the three crates and metal cabinet. The left turn at the far end leads to power, right to the locked lobby.

**C1 · Bedroom** — Bed against north wall, west shelf, crate NE. Ammo by bed. A fallen slipper painted against the skirting points toward the open lateral escape. Two windows, warm ochre bedding.

**C2 · Living room** — Three-way refuge. Chair SW, central rug and stone table, north sofa and ceramics. Cross east–west below the rug centre. Board west, health east. Preserve the cool window and powered pendants.

**C3 · Fuel flat** — Fuel tucked NW beyond the table. Bed at SE, stacked crates east. Scuffed amber paint on table edge leads around its west side. Leave link23 as a second retreat.

**CG · Generator** — Single approach. Exposed shelf east, crate NW and machine NE. Keep the south face visible from the red emergency pool. Green indicator means return to C0. Runner starts inside.

**C4 · Storage** — Two west racks and a stack SE. Medical dressing visible by hall wall. Cool teal shelves, faded linen against twin moon washes. Retreat east into C5.

**C5 · Dining flat** — Central table breaks pursuit. South shelving, bed west, crate SE. An interrupted meal in warm clay hues marks the open route back to the hall. Walker near west side.

**C6 · End flat** — Ammo NE, bed SE, crates SW and table north. Use a folded evacuation plan on the table as a false lead to the adjacent lobby. No opening through the east wall.

**CL · Stair lobby** — Two offset pillars split charge lines. Blocked east stair and debris leave a central dodge lane. North entry is the only retreat. Cold emergency light gives way to powered overhead light.

**K1 · Kiosk** — East opening faces both pumps. Narrow west counter backs the fuel. Paint a half-counted till and a torn closing notice on its face. Dim reflected blue, no new lamp.

**S1 · Tool shed** — West opening aligns with fuel. Metal chest SE, chipped timber and rust shingles. Use a pale tool silhouette on the back wall. No second exit or hidden stock.

**ST · Main street** — 12 m asphalt canyon. The spawn faces the condo across the east walk. Wrecks split the lanes. Keep the north and south fence ends legible as dead ends.

**CT · Cross street** — 10 m exposed transverse road, two wrecks east. North blocks and spire orient the return from the park. North verge is open ground, no formal sidewalk.

**EW · East walk** — Trees, posts and burning drum. Board south of canopy. Retain the lit fire as the return beacon from the cross street.

**WW · West walk** — Kiosk-side pavement. Posts alternate with trees. Keep a clear break facing the forecourt; silhouettes cross before a Runner can close.

**NW · North walk** — Three posts along the south lip of CT. Follow it east past the last condo bay to the park spine.

**AP · Arrival apron** — Canopy and paired supports frame front. Retain the luminous condo sign. Escape straight across to K1.

**PK · Resident lot** — Two striped parking rows, seven vehicles, a fire and dumpster. Pick up a board at the north row and medicine by the south row. Dodge around the pickup; long north–south gaps suit Runners.

**GS · Fuel court** — Open apron on three sides with an 8 × 14 m canopy, four posts and two pumps. Ammo east of south pump. The lit fascia reads from ST. K1 has the only enclosed shop floor.

**PA · Park study area** — Open grass, eleven park trees and three benches. Design envelope only. South ammo diversion trades a quiet pocket for Runner exposure. Blue shore lights orient the return.

**PX · Park traverse** — Two-metre tiled walk. West end stops short of the condo; there is no east condo door.

**PZ · Park spine** — From NW to southern grass. Walker north of junction. Turn east at z32 for S1.

**PW · Pond** — Square, visually wet and physically traversable. Two pale bank lights to north. No collision lip. Use as an open flanking space.

**LN · North garden gap** — Unpaved gap behind C, three trees. A return lane from park to front, with no rear door.

**LE · East service gap** — Two trees between blank east wall and park. Withdraw south past lobby to lot. No gate.

**LS · South cut** — Open grade south of units. East end pinches at the projecting lobby; stay south of z3 there.

**LW · Station verge** — Unpaved space around GS between sealed shells. Use the outer court edges to bypass pumps. The strip behind K1 is too narrow for a reliable horde path.

**NG · North slot** — Six-metre gap between sealed blocks. End fence leaves little turning space. No reward; mark as a dead end.

**SG · South slot** — Open strip between southern shells. Faces the lot, no playable back doors.

**NE · North verge** — Unmarked buffer north of CT. Bypass the wrecks or turn into NG.

**SE · South grass** — Southern cross-lot bypass into PA. Keep the mixed tree line open and expose the Runner approach.

### Surface placement register · proposed only

| ID / host | Treatment | Centre x,y,z | Face | Metres | Direction |
|---|---|---|---|---|---|
| M01 / D5 | Laundry shutters | -30, 1.48, 32 | -z | 9 × 2.7 | Three 3 m bays. Blue-green wash below a bleached lintel. Paint a half-lowered shutter, baskets and crossed tape. Read from GS. |
| M02 / D3 | Closed dispensary | -29, 1.48, 58 | -z | 6 × 2.7 | Two shutter bays, cold porcelain blue. A collection queue ends at the west curb. No health icon or implied entry. |
| M03 / D1 | Evacuation arcade | 12, 1.48, 58 | -z | 15 × 2.7 | Five bays under the spire. Bus queue numbers fade into empty shutters. The crown remains the north reference. |
| M04 / D6 | Motor pool | 13, 1.48, -29 | +z | 12 × 2.7 | Four blackened garage bays. Repeat the taxi chequer once at full width. Close the parking sightline. |
| M05 / NW | Park turn | 60, 0.006, 42 | +y | 2.4 × 1.1 | Worn leaf stencil on tile. Arrow points south down PZ. Match the shed paint. |
| M06 / LN | Return trail | 20, -0.034, 39.8 | +y | 40 × 1.6 | Flatten grass into two faded wheel tracks. Lead west past the three trees, ending before the forecourt turn. |
| M07 / LE | Drain strip | 39.3, -0.034, 19 | +y | 1.2 × 28 | A narrow wet runnel follows the wall. Pale drain edges point toward the lot. No trench. |
| M08 / PK | Interrupted departure | 10, -0.014, -16 | +y | 4 × 1.4 | Paint a tipped suitcase shadow and a pair of child-sized sole prints between the pickup and southern stalls. |
| M09 / GS | Queue line | -26, -0.014, 20 | +y | 1.4 × 9 | Broken ivory chevrons point west. Leave the south pump ammunition readable. |
| M10 / K1 | Till ledger | -37.19, 0.56, 20 | +x | 1.8 × 0.55 | Cream till slips and a torn orange shift card on the existing counter face. |
| M11 / S1 | Missing tools | 69.89, 1.48, 32.7 | -x | 1.6 × 1.1 | Broad dark saw and spade outlines with one clean gap. Preserve the red can silhouette. |
| M12 / C0 | Power trace | 30, 0.006, 20 | +y | 8 × 0.35 | Paint a worn amber line. End in a split at the red door and generator approach. Distinguish directions with a stair glyph and a coil. |
| M13 / CG | Service mat | 35.5, 0.006, 30.6 | +y | 2.4 × 1.2 | Broken safety border marks the usable side, never a second interaction prompt. |
| M14 / CL | Stair closure | 35.88, 0.72, 8 | -x | 4 × 0.55 | Faded diagonal bands on the existing stair side. No new obstacle in either pillar lane. |
| M15 / D2 | Transit blinds | 52, 1.48, 58 | -z | 12 × 2.7 | Four smoked bays. A broad interrupted timetable rhythm faces the park crossing. |
| M16 / D4 | Delivery bays | -22, 1.48, -18 | +x | 12 × 2.7 | Four ribbed shutters face ST. Repeat one teal number from the laundry. |
| M17 / D7 | Depot frontage | 54, 1.48, -14 | +z | 12 × 2.7 | Four opaque corrugated bays behind the southern park. Keep the nearest tree silhouette clean. |
| M18 / PW | High water mark | 52, -0.034, 34.7 | +y | 7 × 0.6 | Blue-grey silt line behind the two lights. Break it into reeds at the ends, no raised border. |

Floor patches use width X and depth Z. Wall panels use width along the wall and vertical height. Coordinates are design anchors. Conform to the host plane at implementation, with a 5–10 mm outward bias if separate; on asphalt y−0.02 or grass y−0.04 use that local height. Prefer texture edits to coplanar surfaces. In every case keep alpha opaque or masked and preserve the second render target. No new point lights.

### Future / approval boundary

**X1** at (36.95,11.2) is a reservation beside the existing blocked stair. No upper floor is designed as playable. Opening it, cutting an east door, adding usable storefronts, changing pond traversal, altering collision, moving supplies or spawns, adjusting gates or changing the HUD route requires design approval and a fresh navigation pass. No such change is part of these sheets.

### Verification record

A CPU survey instantiated the local Level with drawing materials stubbed, retained Three.js geometry and collected static colliders, doors, light anchors and spawn constants. It used the local NavGrid and collideCircle. The 14 walking lines were sampled at no more than 0.025 m intervals with a 0.35 m player circle and doors treated as open. No static push-out or blocked grid samples remained. A* from P with normal door costs reached all 14 pickup coordinates before power. CL centre and T failed before unlock and succeeded after it. G itself is solid, so target the standing point. These are spatial checks only. No combat run, automatic interaction sequence, visual performance claim or GPU stress measurement is implied.
