# Painterly Dead

By **Morish Macayan** — [portfolio](https://moriyamao.github.io/morish-portfolio/) · [play in the browser](https://moriyamao.github.io/painterly-dead/)

A first-person zombie survival game that runs in a browser tab and is drawn entirely with brush strokes.
Vite + TypeScript + Three.js (WebGL2). No image, audio or model assets: textures are generated on a canvas,
sound is synthesised with WebAudio, and everything is built from boxes and cylinders.

![Corridor](docs/shot-2-corridor.png)
![Zombies in the flashlight](docs/shot-3-zombies.png)
![The Super in the stairwell lobby](docs/shot-5-boss-lobby.png)
![Blood spray on a kill](docs/vfx-2-kill.png)

## Run

```bash
npm install
npm run dev
```

Open the printed URL (Chrome or Edge recommended) and click **Begin**.

```bash
npm run build      # typecheck + production build into dist/
npm test           # Playwright suite (first time: npx playwright install chromium)
```

## Play

![The condo from the street](docs/world-condo-street.png)

The power is out at Marrow Court Condominiums. You start on the street in a small open block (120 x 120 m): the condo tower,
its parking lot, a gas station across the road and a park behind. Find **3 fuel cans** (one in a condo unit, one in the gas
station kiosk, one in the park shed), carry them to the **generator** inside the condo (last door on the left of the corridor),
then kill **The Super** in the stairwell lobby behind the red door at the far end of the corridor.

| Key | Action |
|---|---|
| WASD / mouse | move / look. Click the game once to capture the mouse |
| Arrow keys, or drag on the game | turn / look when the mouse is not captured |
| Shift | sprint (drains stamina) |
| Left click or Space | attack: pipe swing or pistol shot |
| 1 / 2 | pipe / pistol |
| R | reload |
| E | open or close a door, pour fuel. **Hold E for 3 s** at a door to barricade it (needs a board) |
| F | flashlight |
| Esc / P | pause and settings |
| F2 | toggle the plain (un-painted) renderer |
| F3 | benchmark: 5 s per paint preset, then picks the best one for this machine |
| Enter | start; restart from the death or win screen |

**Touch (phones and tablets, landscape):** left thumb anywhere on the left side is a floating move stick (push it to the rim to sprint),
right thumb drags to look, and on-screen buttons fire, use (hold at a door to barricade), reload, swap weapon, toggle the light and pause.

Health kits, ammo, boards and fuel cans are picked up by walking over them. A waypoint strip under the boss bar points at the
nearest fuel can, then the generator, then The Super, with the distance in metres. Your best escape time is kept in this browser
(`localStorage`, key `pd.best`), as are sensitivity, volume and paint boil.

## Effects

All effects are scene geometry, so they go through the G-buffer and come out as brush strokes like everything else
(`src/vfx.ts`, fixed-size instanced pools, no per-frame allocation):

- **Blood**: streaked sprays thrown along the bullet or the pipe swing, a short mist, drops that land and leave small pools, a big
  burst and a spreading pool when something dies, and drips off zombies below half health. Pools persist (ring buffer of 140).
- **Gunfire**: a hot muzzle star at the barrel, a tracer to the hit point, and sparks plus grit where a round hits a wall.
- **Camera shake** (trauma-style, squared): gunshots, pipe hits, taking damage, barricades crashing in, The Super's charge and death.
- **World**: rain around the player outdoors (none under the condo roof), embers rising from the barrel fires, splinters off
  barricades being pounded, dust when The Super slams into a wall, sparks when the generator catches, glints on pickups.
- **Screen**: painted blood splats at the screen edges on each hit, on top of the existing red vignette; a hit marker on the
  crosshair (red for headshots) and a pulse on kills.

## Paint quality and performance

The renderer is designed for **Intel Iris Xe class integrated GPUs first**:

- The canvas is always 1280x720 (devicePixelRatio pinned to 1) and scaled up with CSS. No MSAA, no post effects.
- The 3D scene goes into a 480x270 G-buffer (colour + normal/depth, one MRT pass).
- Strokes are instanced quads, one draw call per layer (underpaint, detail, edge/highlight). All per-stroke work is in the vertex shader.
- Stroke size comes from a fixed overdraw budget, so fewer strokes means bigger strokes and the number of blended pixels per frame stays about the same on every preset.

| Preset | Strokes | G-buffer |
|---|---|---|
| Low | ~80k | 480x270 |
| Medium (default) | ~250k | 480x270 |
| High | ~600k | 640x360 |
| Ultra (discrete GPUs) | 1.1M | 960x540 |

While you play, the stroke count adapts between 60k and the preset maximum to hold 45-60 fps. If it is still slow at 60k
strokes the G-buffer shrinks (down to 320x180). Press **F3** on your own machine to benchmark all four presets; the result
is logged to the console, stored in `window.__perf.benchmark`, and the recommended preset becomes the default.

`window.__perf = { fps, strokeCount, preset, quality, gBuffer, benchmark, ... }`

Review shots at the two default-range presets: [Low corridor](docs/review-low-corridor.png), [Low lit room](docs/review-low-lit-room.png),
[Low dark room](docs/review-low-dark-room.png), [Medium corridor](docs/review-medium-corridor.png),
[Medium lit room](docs/review-medium-lit-room.png), [Medium dark room](docs/review-medium-dark-room.png).

## Debug API

`window.__game`: `getState()`, `teleportPlayer(x, y, z)`, `spawnZombie(type, x, z)`, `setGodMode(bool)`, `giveItem(name)`,
`completeObjectiveStep()`, `killAllZombies()`, plus test helpers (`start`, `advance(seconds)`, `lookAt`, `attack`, `interact`,
`holdInteract`, `botWalkTo`, `barricadeDoor`, ...).

URL flags: `?preset=low|medium|high|ultra`, `?test=1` (simulation only advances through `__game.advance`, drawing on demand).

## Layout

```
src/painter.ts    painterly renderer, presets, adaptation rule
src/level.ts      floor plan, doors, props, lights
src/nav.ts        0.5 m grid + A* with door/barricade costs
src/zombies.ts    walker / runner / boss AI
src/game.ts       rules, combat, objective, debug API
src/player.ts     first-person controller, view models
src/audio.ts      WebAudio synth
src/ui.ts         HUD and screens
tests/            Playwright specs
```

See [NOTES.md](NOTES.md) for design decisions and [PROGRESS.md](PROGRESS.md) for status and known issues.
