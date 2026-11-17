# Painterly Dead

A first-person zombie survival game that runs in a browser tab and is drawn entirely with brush strokes.
Vite + TypeScript + Three.js (WebGL2). No image, audio or model assets: textures are generated on a canvas,
sound is synthesised with WebAudio, and everything is built from boxes and cylinders.

![Corridor](docs/shot-2-corridor.png)
![Zombies in the flashlight](docs/shot-3-zombies.png)
![The Super in the stairwell lobby](docs/shot-5-boss-lobby.png)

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

The power is out on a ruined apartment floor. Find **3 fuel cans**, carry them to the **generator** (north-east room),
then kill **The Super** in the stairwell lobby behind the red door at the east end of the corridor.

| Key | Action |
|---|---|
| WASD / mouse | move / look |
| Shift | sprint (drains stamina) |
| Left click | attack: pipe swing or pistol shot |
| 1 / 2 | pipe / pistol |
| R | reload |
| E | open or close a door, pour fuel. **Hold E for 3 s** at a door to barricade it (needs a board) |
| F | flashlight |
| Esc / P | pause and settings |
| F2 | toggle the plain (un-painted) renderer |
| F3 | benchmark: 5 s per paint preset, then picks the best one for this machine |

Health kits, ammo, boards and fuel cans are picked up by walking over them.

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
