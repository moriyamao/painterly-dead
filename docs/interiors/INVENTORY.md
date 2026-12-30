# Interior inventory

> Historical survey of the original ground floor. The current campaign also enters [floors 2–4](../design/condo-floors.json), the depot and the harbour. The scope and counts below describe the survey date.

The map as rebuilt on 22 December 2026. Hit boxes are read from the running level by script. Coordinates are metres; x runs west to east, z increases northward.
Bounds are wall centre lines (walls are 0.2 thick). Heights: walls 3.0, doors 2.2.

## What can be entered

Nine walled spaces in the condo ground floor, plus two outbuildings. Nothing else in the world has an interior.

**Facade only (solid colliders, no inside):** the seven city shells at x/z -2..30/58..76, 36..76/58..76, -38..-22/58..76, -38..-22/-36..-6, -38..-22/32..42, 0..30/-38..-29 and 40..76/-38..-14; all condo storeys above the ground floor; the distant infill beyond the fence.
**Open structures, not interiors:** gas pump canopy, condo entrance canopy.

## Shared behaviour

- **Power.** Off at the start. Each room below with a ceiling light goes from 0 to its base intensity when the generator runs, and the fixture material's emissive follows. A prop that reuses that fixture material lights up with it, at no light cost.
- **Emergency lights** (red, steady, on without power): (9,20), (20,20), (31,20), (32,12), (33,27).
- **Moon windows** (point light, distance 9, always on): south wall z=34 at x 6.5, 15.5, 24.5, 33.5; north wall z=8 at x 6, 14, 22; west wall x=2 at z 12, 28; east wall x=38 at z 14. Panes are 1.6 wide, y 1.0 to 2.3.
- **Nav** is a 0.5 m grid inflated by 0.3 m from the collider list. Visual meshes do not affect it, so anything solid-looking outside a collider becomes a walk-through prop. Keep those flat, wall-mounted or above head height.

## Doors

Every condo room opens only onto the corridor or the lobby. The four doors between rooms (link12, link23, link45, link56) were removed.

| Door | Position | Start state |
|---|---|---|
| room1 | 6.5, 22 | closed |
| room2 | 15.5, 22 | open |
| room3 | 24.5, 22 | closed |
| generator | 33.5, 22 | closed |
| room4 | 6, 18 | closed |
| room5 | 14, 18 | open |
| room6 | 22, 18 | closed |
| exit | 32, 18 (2 wide) | locked, red |
| front | 2, 20 (2 wide) | closed |

The kiosk (x=-33, z=20, 1.6 wide) and park shed (x=66, z=32, 1.4 wide) have open doorways with no door.

## Placement rules

- Furniture is flush to its wall, or centred on a window, door, rug or lamp. No unexplained gap to a wall.
- Every spawn, pickup and doorway stays clear, and every floor area stays reachable on the nav grid.
- No furniture adds a light, a texture or a render pass.

## Rooms

### Room 1, main bedroom (`room1.ts`)
- **Bounds** x 2..11, z 22..34. Floor covered 14 %, 7,900 triangles.
- **Contents** king bed centred on the east wall, wardrobe, dresser, tallboy, bookcase, reading corner, sewing table.
- **Look** walnut and sage; broad headboard.
- **Hit boxes (18), x then z:** 8.70..10.90 x 27.00..29.00, h 0.62; 10.42..10.90 x 26.37..26.99, h 0.56; 10.42..10.90 x 29.01..29.63, h 0.56; 8.20..8.70 x 27.20..28.80, h 0.48; 8.15..10.25 x 33.38..33.90, h 0.88; 10.30..10.90 x 33.30..33.90, h 0.74; 10.40..10.90 x 30.95..32.15, h 1.24; 5.82..7.18 x 33.42..33.90, h 0.54; 2.10..2.50 x 33.50..33.90, h 1.75; 2.52..3.04 x 33.38..33.90, h 0.56; 3.06..4.04 x 32.95..33.90, h 0.92; 3.25..3.85 x 32.35..32.80, h 0.42; 2.10..2.46 x 29.75..31.65, h 2.07; 2.10..2.26 x 27.30..28.70, h 0.74; 2.10..2.74 x 22.10..24.70, h 2.20; 10.24..10.90 x 23.10..24.70, h 0.80; 9.70..10.18 x 23.65..24.15, h 0.95; 10.40..10.90 x 22.10..22.60, h 1.60.

### Room 2, living room (`room2.ts`)
- **Bounds** x 11..20, z 22..34. Floor covered 16 %, 9,932 triangles.
- **Contents** sofa, kilim and pendants on the window axis, kitchen run, dining table for four, TV wall, piano.
- **Look** walnut, teal, tan leather; fluted window wall.
- **Hit boxes (19), x then z:** 14.20..16.80 x 32.90..33.90, h 0.86; 14.80..16.20 x 31.65..32.45, h 0.48; 13.25..14.15 x 31.61..32.49, h 0.86; 16.85..17.75 x 31.61..32.49, h 0.86; 12.95..13.45 x 33.40..33.90, h 1.90; 17.58..17.98 x 33.50..33.90, h 1.75; 11.10..12.90 x 33.50..33.90, h 2.24; 11.10..11.78 x 22.10..22.80, h 1.84; 11.10..11.72 x 22.80..26.80, h 0.92; 13.10..14.00 x 24.20..25.80, h 0.78; 12.64..13.10 x 24.37..24.83, h 0.92; 12.64..13.10 x 25.17..25.63, h 0.92; 14.00..14.46 x 24.37..24.83, h 0.92; 14.00..14.46 x 25.17..25.63, h 0.92; 17.10..19.90 x 22.10..22.54, h 2.40; 19.28..19.90 x 23.95..25.55, h 1.24; 18.70..19.06 x 24.40..25.10, h 0.50; 19.46..19.90 x 29.40..32.00, h 0.76; 11.10..11.50 x 29.40..32.00, h 0.50.

### Room 3, guest bedroom and study (`bedrooms.ts`)
- **Bounds** x 20..29, z 22..34. Floor covered 14 %, 5,964 triangles.
- **Contents** double bed with trunk, wardrobe, desk centred on the window, daybed, reading corner.
- **Look** slate blue, grey wood, ivory; desk at the window.
- **Hit boxes (16), x then z:** 26.75..28.90 x 27.10..28.90, h 0.60; 28.45..28.90 x 26.59..27.09, h 0.56; 28.45..28.90 x 28.91..29.41, h 0.56; 26.10..26.72 x 27.30..28.70, h 0.72; 27.00..28.90 x 22.10..22.72, h 2.15; 26.04..26.98 x 22.10..22.60, h 1.12; 21.05..22.85 x 22.10..22.60, h 0.86; 20.10..21.02 x 23.95..26.05, h 0.62; 20.10..20.23 x 26.98..28.38, h 0.76; 20.10..20.50 x 29.30..31.50, h 0.98; 23.60..25.40 x 33.12..33.90, h 0.80; 24.27..24.73 x 32.32..32.82, h 0.92; 27.10..28.90 x 33.50..33.90, h 2.12; 27.98..28.90 x 31.28..32.22, h 0.86; 26.92..27.40 x 31.47..32.03, h 0.42; 28.40..28.90 x 30.73..31.23, h 0.56.

### Generator room (`common.ts`)
- **Bounds** x 29..38, z 22..34. Floor covered 16 %, 5,970 triangles.
- **Contents** boiler, shelving, drum rack, workbench, lockers, spare engine on a chain hoist.
- **Look** rust, soot, industrial blue; the generator.
- **Hit boxes (11), x then z:** 34.60..36.60 x 31.60..32.80, h 1.20; 34.95..36.25 x 25.35..26.65, h 0.95; 29.10..30.00 x 22.10..23.00, h 1.80; 29.10..29.60 x 24.35..27.25, h 1.90; 29.10..30.03 x 29.10..31.70, h 1.42; 29.10..30.00 x 33.00..33.90, h 0.90; 30.00..32.20 x 33.40..33.90, h 1.90; 35.90..37.90 x 22.10..22.90, h 0.62; 37.40..37.90 x 22.95..25.65, h 1.90; 37.20..37.90 x 25.75..28.65, h 0.92; 37.36..37.90 x 28.75..29.75, h 0.96.

### Corridor (`common.ts`)
- **Bounds** x 2..38, z 18..22. Floor covered 5 %, 5,204 triangles.
- **Contents** benches, letterboxes, radiators, notice boards; worn route paint with stair and bolt marks at the fork.
- **Look** teal-grey and cream.
- **Hit boxes (12), x then z:** 2.90..4.50 x 18.10..18.25, h 0.80; 9.08..10.92 x 18.10..18.52, h 0.50; 17.20..18.80 x 18.10..18.25, h 0.80; 25.95..27.65 x 18.10..18.54, h 0.74; 34.68..36.52 x 18.10..18.52, h 0.50; 2.98..4.92 x 21.50..21.90, h 0.80; 10.24..11.76 x 21.49..21.90, h 0.86; 19.08..20.92 x 21.48..21.90, h 0.50; 28.20..29.80 x 21.75..21.90, h 0.80; 35.34..36.86 x 21.49..21.90, h 0.86; 37.46..37.90 x 18.10..18.54, h 0.55; 37.46..37.90 x 21.46..21.90, h 0.55.

### Room 4, laundry and housekeeping store (`storage.ts`)
- **Bounds** x 2..10, z 8..18. Floor covered 18 %, 6,768 triangles.
- **Contents** folding table under a drying rack, washer, sink and dryer run, linen shelves, supply cupboard.
- **Look** grey-green metal, dirty beige; hanging laundry.
- **Hit boxes (11), x then z:** 2.10..2.55 x 8.10..11.00, h 2.03; 2.10..2.55 x 11.00..13.00, h 0.86; 2.10..2.55 x 13.00..15.90, h 2.03; 4.55..7.45 x 8.10..8.84, h 0.90; 9.10..9.90 x 8.10..8.90, h 0.80; 9.20..9.90 x 9.65..11.15, h 1.02; 9.40..9.90 x 11.90..14.10, h 2.10; 7.45..9.25 x 17.50..17.90, h 0.46; 2.10..2.90 x 17.10..17.90, h 1.95; 2.95..4.45 x 17.20..17.90, h 0.72; 4.80..7.20 x 12.45..13.55, h 0.88.

### Room 5, student room (`bedrooms.ts`)
- **Bounds** x 10..18, z 8..18. Floor covered 18 %, 5,836 triangles.
- **Contents** desk with a pinboard round the window, corner bed, sofa and rug facing a dead TV, clothes rail, bicycle.
- **Look** moss, ochre, plywood; pinboard.
- **Hit boxes (14), x then z:** 12.30..15.70 x 8.10..8.90, h 0.80; 13.77..14.23 x 9.22..9.72, h 0.92; 10.10..12.28 x 8.10..8.52, h 2.05; 15.72..17.90 x 8.10..8.52, h 0.84; 10.10..11.54 x 15.80..17.90, h 0.60; 11.55..12.05 x 17.48..17.90, h 0.50; 16.98..17.90 x 11.95..14.05, h 0.74; 15.50..16.10 x 12.70..13.30, h 0.36; 15.52..16.08 x 10.97..11.53, h 0.33; 15.52..16.08 x 14.47..15.03, h 0.33; 10.10..10.52 x 12.15..13.85, h 0.46; 17.40..17.90 x 9.55..11.15, h 1.62; 10.10..10.52 x 9.49..11.21, h 0.98; 16.36..17.90 x 17.40..17.90, h 0.88.

### Room 6, spare and box room (`bedrooms.ts`)
- **Bounds** x 18..26, z 8..18. Floor covered 16 %, 3,800 triangles.
- **Contents** stripped bed, wardrobe, ironing table, stacked boxes, spare mattress, shelves.
- **Look** clay, charcoal, dark timber; striped mattress.
- **Hit boxes (16), x then z:** 24.70..25.90 x 8.10..10.20, h 0.60; 18.10..20.00 x 8.10..8.72, h 2.12; 20.10..21.06 x 8.10..8.70, h 0.78; 21.15..22.85 x 8.10..8.80, h 0.78; 21.77..22.23 x 8.92..9.42, h 0.92; 22.89..24.69 x 8.10..8.60, h 0.92; 21.05..22.95 x 12.55..13.45, h 0.80; 18.10..18.76 x 10.32..10.96, h 1.50; 18.10..18.76 x 10.96..11.60, h 1.50; 18.10..18.76 x 11.60..12.24, h 1.00; 18.10..18.76 x 12.24..12.88, h 0.50; 18.10..18.46 x 14.35..14.85, h 0.96; 18.10..20.30 x 17.45..17.90, h 2.00; 25.64..25.90 x 12.20..14.20, h 1.36; 25.32..25.90 x 14.50..15.70, h 0.50; 23.10..24.30 x 17.77..17.90, h 0.76.

### Stairwell lobby, The Super's arena (`common.ts`)
- **Bounds** x 26..38, z 4..18. Floor covered 15 %, 5,270 triangles.
- **Contents** reception desk, seating, planters, radiators round the edge; the middle stays open for the fight.
- **Look** olive tile and bone; tiled stair with warning bands.
- **Hit boxes (17), x then z:** 36.00..37.90 x 5.20..11.20, h 2.40; 29.20..29.80 x 12.20..12.80, h 3.00; 33.20..33.80 x 7.20..7.80, h 3.00; 26.10..26.82 x 9.18..12.02, h 1.09; 29.34..30.26 x 4.10..4.94, h 0.90; 31.74..32.66 x 4.10..4.94, h 0.90; 30.40..31.60 x 4.10..4.76, h 0.48; 26.10..26.58 x 5.80..8.20, h 0.50; 27.40..29.80 x 17.42..17.90, h 0.50; 34.20..36.60 x 17.42..17.90, h 0.50; 37.75..37.90 x 13.20..14.80, h 0.80; 26.10..26.25 x 13.80..15.40, h 0.80; 36.98..37.90 x 11.24..12.88, h 0.86; 26.10..26.82 x 4.10..4.82, h 0.55; 26.10..26.82 x 17.18..17.90, h 0.55; 37.18..37.90 x 17.18..17.90, h 0.55; 37.37..37.90 x 15.40..16.60, h 0.95.

### Gas station kiosk (`outside.ts`)
- **Bounds** x -38..-33, z 16..24. Floor covered 27 %, 2,448 triangles.
- **Contents** counter with till and ledger, drinks cabinet (unlit), end shelves, two low gondolas.
- **Look** off-white, dusty teal, dull red; till.
- **Hit boxes (7), x then z:** -37.90..-37.20 x 17.00..23.00, h 1.00; -37.90..-37.20 x 16.10..17.00, h 1.06; -37.90..-37.20 x 23.00..23.90, h 0.84; -36.45..-33.85 x 16.10..16.70, h 2.20; -36.45..-33.85 x 23.30..23.90, h 2.05; -35.90..-34.40 x 18.00..18.50, h 1.20; -35.90..-34.40 x 21.50..22.00, h 1.20.

### Park tool shed (`outside.ts`)
- **Bounds** x 66..70, z 30..34. Floor covered 27 %, 2,146 triangles.
- **Contents** workbench and pegboard, tool locker, shelves, mower.
- **Look** deep green, tan wood; pegboard with one missing tool.
- **Hit boxes (5), x then z:** 69.34..69.90 x 31.10..32.90, h 0.98; 69.34..69.90 x 30.10..31.10, h 1.90; 69.34..69.90 x 32.90..33.45, h 0.86; 67.00..69.90 x 33.46..33.90, h 1.72; 67.05..68.35 x 30.10..30.72, h 0.62.

## Outdoors (`streets.ts`, `level.ts`)

Seven closed shop fronts on sealed blocks, with no way in: laundry (-30, 32), dispensary (-29, 58), arcade (14, 58), transit office (60, 58), taxi garage (12, -29), delivery bays (-22, -18), depot (60, -14).
Base courses, condo window frames, entrance and canopy, pump islands, kiosk trim, pond bank, hedges, barriers and a bus shelter. Ground traces (park turn, return trail, drain, departure marks, high-water silt) are faint on purpose.
The plan they follow is in [docs/design](../design/world-layout.md). Arcade, transit office, depot and garage moved a few metres to line up with the building, paths and parking bays behind them.

## The side stories upstairs (`flats.ts`)

Three optional flats. No furniture was moved and nothing solid was added; coordinates are those of the plan, `docs/design/condo-floors.json`.

- **2E, home cinema.** Locked. The key and a note lie on the kneading bench in 2D (7.55, 12.2 and 8.8, 12.24). Walter stands at (17.7, 12.65), facing the screen. The film is a flat picture 1 cm in front of the screen, and the room's own ceiling light stands in for its glow. Note on the rewind table (18.4, 8.55), shells by the film chest, bottles by the rewind table.
- **3E, sewing circle.** Locked. The key and a note lie on the ration desk in 3D (14.45, 12.45 and 13.7, 12.45). Mrs. Petrie sits on the sewing stool (19.4, 12.3) and gets up to (20.15, 12.3), so keep that spot clear. Note on the cutting table (23.2, 13.9), bandages by the bandage chest, health by the basket.
- **4C, salvage store.** Closed, with a string from the door to the lift bell. Notes flush on the west wall of 4D (z 9.6) and the east wall of 4C (z 14.6), between the fuse cabinet and the hand truck. Rifle rounds and a grenade by the hand truck, shells and pistol ammo by the fuse cabinet.
- A small card is fixed to the corridor side of each of the three doors.

## The depot (`areas/depot*.ts`, map patch at x 150)

- **Hall** x 2..38, z 2..20: two buses, tyre stacks, benches, route map, gates at both ends. The drive lane between the gates stays clear.
- **Workshop** x 2..11: bench with the fuse, tool wall, engine on a stand. **Canteen** x 11..22: tables, counter with fire bottles, camp beds.
- **Lockers** x 22..30: the fire axe, first-aid couch with a bandage. **Control room** x 30..38: desk, screens, gate panel. The army's field radio stands on the bench at (31.75, 33.6); stand at (31.75, 32) to answer it. All z 20..34, each opening only onto the hall, except the control room, whose side door leads to the offices.
- **Bus yard** x -7.5..37, z -28..4, open to the sky, through the door beside the pump (21.6, 4): six parked coaches in marked bays, wash lane, bike cage, skips. The lanes x 18.5..24.7 and z -14.5..-10.5 stay clear. The loose sheet on the roof of the coach at (15.6, -9) dips once, when the can is carried back.
- **Fuel store** x -7.5..37, z -39.5..-28: the diesel can on the bench on the axis of the way in (21.6, -35.2), with a note beside it; the big tank on two saddles, barrels along the back wall, pallets of tins, tool counters under the windows.
- **Service run** x 37..43.5, z -39.5..4: shelves, hose reels, oil bench. It joins the fuel store and the yard at both ends.
- **Staff link** x 38..43.5, z 20..34 and **staff corridor** x 2..43.5, z 34..40: coats, drinking water, time cards, lockers, the roster with a bench under it. Two painted lines on the floor lead to dispatch.
- **Lost property** x 2..14, **payroll** x 14..26, **route office** x 26..37, all z 40..52, and the **public entry** x 37..43.5 behind them. A note on the west wall of lost property (2.14, 45.05).
- **Ticket hall** x 14..43.5, z 52..74.5: seats in rows between four pillars, ticket counter, departure board, closed street doors. **Dispatch** x 2..14, z 52..74.5: radio desks, and the gate key on the desk at the far end (8, 68.5).
- Between these rooms there is nothing to stand on: `DEPOT_ROOMS` in `areas/spots.ts` lists them, and the walking map is cut to that list. A new room must be added there.
- The yard and the offices are drawn only when they can be seen (`Level.showWings`), and they borrow the lamps of rooms that cannot (`WING_LAMPS` in `areas/depot.ts`). Add no lights of their own.
- Both ways out are shut while the bus is being defended, so the fight stays in the hall.

## The bus on the way to the harbour (`ride-bus.ts`, map patch at x 129)

- **Cabin** x 0..9.6, z 0..3.6, nose to +x, door on the +z side. The aisle between the seats (z 0.8..2.8) stays clear from end to end; it is all the room there is to get out of the way.
- **Seats**, 0.9 m each: at x 1.1, 2.3 and 6.5 on both sides, and the driver's at 8.75. Taken: Mr. Okafor and Ines (driver's side, rear), Theo (driver's side, front), Joy and, if he is alive, Carlo (door side, rear). The other seats stay empty.
- **Solid**: seats, wheel arches at x 4.05, four poles, the parts box at 3.14, the ticket machine at 7.62, the half wall behind the driver, the dashboard. The door is shut and bolted.
- **What moves**: straps, the driver's side rail in two halves, the vent lid at 3.8..5.2 by 1.2..2.4, the bell and its cut wire, the wheel. The middle windows and the back window crack; the middle ones break.
- **The street** is five pieces of 24 m that slide past and are used again. Nothing out there is solid. What is on the roof is `monsters/bellpull.ts`, and `ride.ts` runs it.

## The harbour (`areas/harbour*.ts`, map patch at x 200)

- **Road end and container yard** z 7..36: parked cars, two rows of containers with four routes north, yard crane.
- **Customs shed** x 4..18, z -6..6: one room, one door to the south, the flare on the bench at the back.
- **Quay and jetty**: three low concrete blocks on the open quay, signal tower halfway along the jetty, ferry berth at the end.

East and south of the yard, built from [the blueprint](../design/harbour-expansion.json). Rails 1.1, walls 3.6, every way through 2.7 high and always open. No new lights: what glows is painted.

- **Fish pier** (`harbour-dock.ts`) x 44..56, z -32..-10, planks: orange dinghy on trestles at (50, -27) with the flare beside it, notice about the gate key behind it, hand winch and nets west, crab pots and gutting table east, red battery lamp on each end post.
- **Dry dock** (`harbour-dock.ts`) x 40..59.8, z -10..36, concrete: blue workboat on keel blocks x 47..53, z -3..20, propeller off, hook on a chain at the bow. Sleepers, gas bottles, blaster, propeller cradle, dead lamp and work bench on the east rail; cable reels, oilskins and paint on the west kerb. Two ways in through the kerb, z 7..11 and 25..29.
- **Fish market** (`harbour-halls.ts`) x 32..59.8, z 36..60, tile: ice counter with hanging scale on the north wall, white forklift at (39, 43) with the gate key on its mirror bracket, two islands with awnings (7 and 8), wash trough under the east window, hand carts, aprons, tubs.
- **Ice room** x 32..59.8, z 60..79, concrete: compressor, fans, block of insulated boxes x 43..49, z 64..73, ice chute in the east wall, drain table under the south window, platform scale and barrow. Blue boxes lead to the ammunition at (53, 76).
- **Helicopter** sets down at (25.5, -0.5) on the empty concrete where the dock starts, and only if Reyes promised to come alone. Keep 4 m round it free.
- **Ferry terminal** x 2..32, z 36..60, tile: ticket counter along the west wall (note at the third window), queue posts, bag scale and parcel cages by the yard door, luggage belts in the middle, seats and lost property east, kiosk under the fares south.
- **Waiting room** x 2..32, z 60..79, lino: two double rows of seats on striped rugs facing the south window, long bench under the clock with a folded shirt (note), water and radiators west, lockers and drink machines east, leaflets and a children's corner north. Health at (23, 76).

## Bonifacio Global City (`areas/city.ts`, `areas/city-parts.ts`, `areas/bgc/`, map patch at x 290)

About 40 % of the real district, with the big buildings kept: blocks between 5th, 7th, 9th and 11th Avenue and 26th, 28th and 30th Street. The kerbs, lane lines and buildings all follow that grid. Each district has one purpose, its own files, and one clear way through; every lane, gate, spawn and pickup is kept free.

The army's fence (`bgc/fences.ts`) closes each district until its step. The hotel doors open when the tower falls, the north gate with the key on the card, the south gate with the power, the clinic gate with the card, High Street's far end when the fire is out. `tests/limits.spec.ts` walks the whole map at every step and fails if there is a way round.

- **Park, the evacuation point** (`park*.ts`) x 147..179, z -27..15: landing circle at (163, -6), round walk with hedges and lamps, names tent (151, 5), queue lane between barriers to the crossing (x 160..167), bag heap, bandstand as an aid post (173, -21), sculpture, covered bodies, last bus on 11th Avenue.
- **Hotel, where the doctors slept** (`hotel*.ts`) x 147..179, z 28..66: car lane and helicopter queue in front; lobby (z 40..53) with reception on the axis, lounge and bar to the west, piano and lifts to the east; behind it a corridor, luggage room, staff office, and the doctors' room (x 161..177, z 55..66). The card lies on the crate by Dr. Lim's bed in its far corner, (174.1, 64.9).
- **Checkpoint** (`clinic-checkpoint.ts`) 28th Street, x 127..147: two barriers, search tent, gun position, truck, four covered soldiers. The tower behind it falls and closes the street.
- **9th Avenue north and 26th Street** (`north-street.ts`): a queue of cars at the army gate; a quiet way behind it and a loud one down the open lane; cable trench on 26th.
- **Substation 26** (`north-yard.ts`) x 100..134, z -27..-9: two transformers between blast walls, one burning, under three gantries; keeper's hut, crew van, breaker in the switch room at x 108.
- **9th Avenue south** (`clinic-avenue.ts`): two ambulances in a bay, wall of missing people, bus shelter and the last bus, a dead end behind barriers at z 76.
- **Field clinic** (`clinic-yard.ts`) x 100..134, z 34..60: waiting room and rows of the dead at the entrance, four numbered wards of eight cots facing a clear middle way, roller gate at x 100 with its card reader.
- **7th Avenue** (`north-seventh.ts`, `north-engine.ts`): corner cafe, fire engine at (95.4, -16) with the hydrant key on its tool board, a hose line that stops short of High Street.
- **High Street** (`west-high.ts`) x 50..88, z 38..56: two lines of trees in planters that go from green to burnt, stalls and shops along both sides, fountain at (74.3, 47), the burning fuel truck at x 53..58, the hydrant at (64, 39).
- **5th Avenue and 28th Street west** (`west.ts`): stopped bus and a jam as cover, crash at the crossing, then a quiet street of flats to the stone gateposts of Marrow Court, z 18.8..23.2. City x 0 is street x 79 (`SEAM` in `floors.ts`): the street of the condo is drawn beside the city, and walking through the gate moves the player from one patch to the other without a cut.
- **Hotel balcony** (`bgc/hotel-balcony.ts`, positions in `BALCONY` and `MANALO`) x 146.2..149, z 45..50.2, floor 6 m up on the west face over 9th Avenue: the long rifle at (146.44, 47.9), Private Manalo on their back beside it at (147.35, 49.4), the glass door at z 45.95. Nobody walks here: the player takes the **staff stairs** at the end of the corridor beside the lifts, (169.8, 54.35), and comes back down to the same place. Keep the view west and south-west from the rifle free of anything taller than a car.
- **What the first team left** (`bgc/squad.ts`, positions in `TRACES`): Private Cruz sits with his back to the corner of the building at the checkpoint, (132.9, 28.3), with a recorder beside him; recorders also lie by the wall of the doctors' room (172.9, 63.6), in the switch room (109.5, -12.35) and on the crate at the clinic entrance (100.72, 38.15). Dizon sits on the first bed of ward 1, (113, 40.5). Bautista's tags and lighter lie where he fell, or at (104.5, 47) after a reload. Keep a metre clear in front of each.
- **Out of reach**: blocks on the same grid on all sides (stepped towers, spires, water tanks), low roofs in the old town to the south, and three more towers that fall. Building shapes are in `areas/build.ts`.

## Sampaguita Bend Hospital (`ines/hospital.ts`, `ines/furniture.ts`, plan in `ines/hospital.json`)

Ines's chapter, on 26th Street in Bonifacio Global City. Coordinates are those of the plan; the world is the plan plus (40, -46). Walls 3.2 high, doors 2.3 high and 1.8 to 3.4 wide. x 2..38, z 0..36. The furniture is a list in the plan: a rectangle, a height and the way it faces, and `furnish()` draws it exactly there. Add things to that list, not to the code.

- **Halls**, 3 m wide, running west to east: front hall (z 0..3: broken lift, seats, leaflets, water), visitors' hall (z 10.5..13.5: seats, drinks machine, notices), bed transfer hall (z 23.5..26.5: trolleys, wheelchair, oxygen), loading hall (z 33..36: fuse box at (20.2, 33.2), route board, bench, gear locker). Six cross passages and the lift passage join them, each with a notice frame, seats or a stand flush to one side. Keep the middle 1.4 m clear: the screen walks here.
- **Receiving** x 4.7..12.7, z 3..10.5: sink and phone, exam couch, instrument bench with the loading door key, cot. The gurney at (6.85, 6.75) is the trolley Ines takes.
- **Admissions** x 15.5..25: counter, files along the west wall, switchboard and sign-in along the east one. **Security** x 28..33: camera console, radio rack, key cabinet, desk with the pistol. **Waiting room** x 33..38: seats round the walls, coats, books, a pane to the hall. All z 3..10.5.
- **West ward** x 2..14 and **east ward** x 26..38, z 13.5..23.5: six beds each, three to a side, each with a locker, chair and curtain, a tray sink, and one ward table on the axis. Bed numbers glow faintly on plates over the heads (y 2.24..2.66); beds 3 in the west and 5 and 6 in the east have the red ribbon. The pane at (5.3, 23.5) is 2.2 wide so that the west ward's 3 can be read from the hall; do not narrow it.
- **Nurses' station** x 17..23, z 13.5..23.5: double desk in the middle, medicine cupboard, sink and forms east, charts and shift counter west.
- **Linen room** x 2..7, **staff room** x 7..13 (safe: bench to sleep on, lockers, night book), **treatment room** x 16..21, all z 26.5..33.
- **Ambulance bay** x 24..38, z 26.5..33: the ambulance stands along the north wall, x 29.95..35.65, nose to the east, with 1.4 m left at the nose. Blankets and charger west, tyres, jack, chocks, hose and ramps east, stretchers along the south wall.
- **26th Street** outside the front door (z -14..0): pavement, zebra crossing, parked cars, planted wall with the street sign. **Loading yard** outside the back door (z 36..46): waste bins, van, bollards, shut gate, and the outside of the building up to y 7.4. Nobody walks here except in two scenes. Keep x 26..30, z 36..38.6 free, and x 30..36, z 36..38 low, where two shapes stand at the window.
- **Views**: four painted walls round the block (`OUT`), x -0.2..40.2 and z -14..46, one texture by day and one by night.
- **Doors** slide into the wall. Where there is glass on one side, both leaves go to the other.
- **Lights**: five point lights move between 35 painted tubes. Add none.
