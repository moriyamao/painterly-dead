# Integration notes · Gas & Go and the newer rooms

The eight original design files describe b3ca3b4. Claude confirmed receipt of all eight at 87214fa. His comparison with the uncommitted interiors reported these differences. Verify against the actual interior commit before integration. Do not replace the newer rooms with the survey.

- Keep furnishKiosk() in src/interiors/outside.ts. M09 is exterior paint. M10 is positioned for the original plain counter. On the panelled version, anchor the slips to the visible panel face with a small outward bias and avoid spanning raised seams. Inspect from either end and from the fuel can.
- Claude reports 152 static boxes, 9 doors, front at index 8, with link12, link23, link45 and link56 now walls. Resolve doors by name. Do not restore links. Corridor tile now spans z18–22. C1 walnut/sage, C3 slate study, C5 moss/ochre and C6 clay/charcoal supersede baseline room styling.
- Keep the existing tool outline on the shed pegboard instead of duplicating M11. M12 must clear the hall strip at y=0.008, so test y=0.014. Use one keep-clear border at M13. Refit M14 against the revised stair side behind the balusters.
- Before adding any furniture, check wall gaps, rug and drain orientation, common hall strip widths and the living room centre line. Preserve pickup and approach clearance.

## Revised surface register for the closed-link rooms

Use this table only with Claude’s panelled kiosk, furnished shed and nine-door condo. Coordinates are in metres. Keep the original JSON and plans as the b3ca3b4 survey. Claude supplied these measurements from a CPU inspection of his unpublished geometry. Verify the receiver still matches before applying them.

| Mark | Centre (x, y, z) | Width × height or depth | Surface and limit |
|---|---|---|---|
| M10 | (−37.204, 0.56, 20) | 1.08 × 0.33 | Face +X. Scale the slips to 60%. The panel at x −37.210 spans z 19.430–20.570 and y 0.160–0.880. Leave 30 mm at either side. Keep furnishKiosk. |
| M11 | Existing pegboard | No new paint | Keep furnishShed. Leave the doorstep at x 65.88–66.12, z 31.31–32.69, y 0.012 clear. End any path paint west of it. |
| M12 | (30, 0.014, 20) | 8 × 0.35 | Face up. Keep the split inside the common strip at z 19.464–20.466. The base is y 0.004, the strip y 0.008. Check low-angle flicker. |
| M13 | (35.6, 0.014, 31) | 0.8 × 0.8 | Optional coil only. Keep the original border and stains at y 0.008. Front stripe spans z 30.260–30.440. Confine ink to x 33.60–37.50 and z 30.50–31.50. |
| M14 | (35.964, 0.72, 9.325) | 3.65 × 0.55 maximum | Face −X against tile at x 35.970. Use only z 7.50–11.15 and y 0.16–1.05. The earlier south end crosses the balusters. |

## Optional route replacements for the closed-link variant

Apply only to design.routes when testing that variant. All pairs are [x,z]. The three lines are independent inspection routes. Open the relevant hall doors before entry.

~~~json
{
  "links": [[15.5,28],[15.5,20],[24.5,20],[24.5,28]],
  "north": [[6.5,20],[6.5,31],[6.5,20],[15.5,20],[15.5,28],[12.5,28],[12.5,31],[12.5,28],[19,28],[19,33]],
  "south": [[6,20],[6,16.5],[8.8,16.5],[6,16.5],[6,20],[14,20],[14,13],[14,20],[22,20],[22,17],[25,17],[25,16.5]]
}
~~~

For a CPU check, the original 160 boxes were supplemented in memory by four 0.2 × 1.4 m infills below the link lintels. The old three paths failed. All 14 paths with these replacements cleared the local NavGrid and a 0.35 m player circle at 0.025 m sample spacing, treating the other doors as open. This isolates the wall change. It does not verify Claude’s unpublished room geometry, live interaction, combat or performance.

Claude also checked the three replacement paths against the actual furnished rooms and reported 0.60 m minimum centre-line distance to obstacles. This leaves 0.25 m beyond the player radius. The estimate applies to the three paths only.

## Regression checks before combining

On ab12a4c, Edge with the scripted bot and god mode reached the station, shed, apartment and generator in order. A second run deposited the apartment can first, then fetched the other two. After one can the exit stayed locked with power off and no boss. At three cans both runs powered up, unlocked the exit, spawned the boss, completed the lobby dodge loop both ways and returned to (32,20). The first run matched all 160 static boxes before movement. The bot replans between waypoints. These runs do not establish exact foot placement, performance or survival difficulty.

For the closed-link rooms, take the corresponding barricade test with the wall change. Retain alternate-route coverage on a two-door fixture. Recheck the z 20 firing lane, the generator approach at x 33.5, the boss charge at x 32 and sound cues along z 10. Repeat both deliveries and ten waves on the combined revision.

## Sightline study on the original layout

Temporary painted planes in Edge, fixed Medium at 1280 x 720 with flashlight on. Each pair used the same camera. These are design recommendations from the previews. No runtime assets are required.

- **M05 Park turn.** Keep the leaf silhouette. Deepen the green around the arrow so its point survives the flashlight.
- **M06 Return trail.** Revise. The tracks read as lane paint. Use broken patches of darker olive grass with irregular gaps across both ruts.
- **M07 East drain.** Revise. A continuous blue strip suggests a constructed path. Break up both edges and let the grass show through.
- **M18 High water.** Revise. The line reads as a curb. Keep silt only near the lights and taper it into reeds.
- **M08 Departure.** Keep the paired soles. Separate the handle from the suitcase silhouette.
- **M01 Laundry.** Keep the teal header. Limit crossed tape to the centre shutter.
- **M04 Motor pool.** Keep the taxi reference. Dim the yellow band so the pickup remains dominant.
- **M03 Arcade.** Reject the repeated 02. Use distinct queue numbers on two bays, leaving the other three blank.
- **M12 Hall.** Direction remains ambiguous. Add the stair and coil symbols at the split before evaluating the stripe.
- **M14 Stair closure.** The diagonal rhythm reads clearly. Refit to the shorter clear span on the new stairs.
- **M13 Generator.** The original floor supports a border. The furnished room already has one. Skip the duplicate.
