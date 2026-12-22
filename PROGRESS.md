# Progress

| Milestone | Status |
|---|---|
| 1. Scaffold, level blockout, first-person controller | done |
| 2. Painterly renderer + self-review loop | done (retuned for Iris Xe after the clarification) |
| 3. Zombies (walker), combat, health/stamina | done |
| 4. Runner, barricades, pickups, doors | done |
| 5. Objective flow, generator, boss | done |
| 6. Audio, UI screens, settings | done |
| 7. Polish, tests, README | done |

| 8. Open world around a condo tower, capture-free controls | done |
| 9. Finishing pass: VFX, waypoint, touch controls, end-screen stats and best time, boss leash, saved settings | done |

Tests: 22 Playwright tests, all passing (`npm test`, about 2.5 minutes headless).

## Self-review of the painterly look (Low and Medium)

| Criterion | Result |
|---|---|
| Visible brush direction | pass: strokes run vertically on walls, across floors and ceilings, and follow value edges |
| Readable silhouettes | pass: dark contour strokes on depth edges; strokes are clipped at silhouettes |
| No noisy flicker | pass: consecutive frames inside a boil step are pixel-identical (diff 0); a boil step changes the image by 2.4-4.9 / 255 on average |
| Dark scenes readable | pass: flashlight view of an unlit room has a mean level of about 39 / 255 with shapes and furniture legible |

## Known issues / not verified

- **Real-GPU performance is not measured.** This environment only has a software rasteriser (SwiftShader) and a headed browser
  could not be launched, so no fps numbers exist for Iris Xe or any real GPU. The fill-rate budget is designed for it, but
  the F3 benchmark on the target laptop is the actual check.
- **Not hand-played.** Mouse look, pointer lock, audio and the feel of combat were only exercised through the debug API and
  screenshots, never by a person with a mouse and speakers.
- Strokes are anchored in screen space, so textures "swim" slightly when the camera turns (the usual shower-door effect).
- Point lights have no shadows; a red emergency light can glow faintly through a thin wall.
- Zombies and the player do not block each other hard: a crowd can push through a doorway together.
- Restart reloads the page.

### Keep Lambert and weather the pine boards and shed roof

Removed uncommitted PBR trial. Reusable tools/room2-bench.mjs runs Edge at 720p Medium for 240 static frames, scale 1, no enemies. Shed before/after 60.00 / 59.75 fps, both median 16.7 ms. Knots subtle at distance. Build passed. Chromium timed out on Quit (29/30), full npm test passed 30/30 using temporary Edge channel override. Next pond and atmosphere.

### Soften moon shadows and add bank light, mist and rippling reflections

Medium pond before/after 60/60 fps (16.67 ms mean), build and Edge 30/30. Tunable low mist, soft PCF, bank contact shade, simulated scattering and halos. Reflections limited to two fixtures. First net-like pattern replaced. Low freezes water and omits shafts. Next living room.

### Furnish room2 within the original furniture footprints

Build and Edge 30/30. Lit Medium 60 fps both, 16.7 ms median, scene 2.08 to 2.22 ms. Shared powered trim, baked and analytic fill, displaced cushions, painted chrome and cloth. Fine loops subtle. Chair outside capture. Next skyline.

### Step the skyline and add rooftop tanks and a Deco spire

Medium city before and skyline 60 fps, median 16.7 ms. Build, boot, open world and flicker passed on Edge. Infill beyond perimeter. Next glass and cladding.

### Paint limestone courses and varied curtain wall interiors

Build and three Edge checks passed. Close facade 60 fps, 16.7 ms. Static simulated rooms with 16 variations, no parallax. Next cars.

### Add damaged cabs, wagons and pickups inside existing car bounds

Build and three Edge checks passed. Medium cars 60 fps both, median 16.7 ms. Recessed doors read as slightly ajar. Next foliage and full suite.

### Cut out painted leaf sprays and vary tree crowns

Exterior complete. Medium city 60 fps and 16.7 ms median before and after, 49 to 58 draws. Alpha test avoids blended depth. Build and full Edge tests 30/30. Next Runner pose comparison.

### Distinguish the Runner with a forward lean and wider stride

Used existing thin Runner design as no separate plan was found. Two-enemy comparison 60 fps both, 16.7 ms median, 79 draws and 514044 triangles. Build and Edge 30/30 including 10 waves. All visual steps complete. Next check headshot alignment and motion by hand and profile sustained cap gameplay. All numbers here are static 240-frame samples, not stress tests.

### Redesign the enterable interiors inside their original footprints

Rooms 1, 3 to 6, corridor, generator room, lobby, kiosk and shed. Room 2 unchanged. Shared furniture kit merges each finish into one mesh. Colliders, doors, spawns, lights and nav identical. Autopilot route identical over 36 stops. Medium 60 fps before and after in a gameplay walk and 11 fixed views, 16.7 ms median, about 21k more triangles. Build and Edge 30/30. See docs/interiors/RESULTS.md. Next play by hand and combine with the zombie branches.

### Realign and furnish the whole map, finish streets and park

Room-to-room doors removed. All eleven interiors refurnished and aligned, placement check 29 problems to 0. Shop fronts, pond bank, condo front and street alignment follow docs/design. Tested together with feat/zombie-sfx and the Runner headshot fix: 40/40, both routes win, seeded matches identical, build passes. Medium 60 fps before and after, also with 40 enemies. About 76k more triangles per view. See docs/interiors/RESULTS.md. Next play by hand, judge the sounds by ear, then commit and merge the branches.
