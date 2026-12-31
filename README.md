# Painterly Dead

By **Morish Macayan** — [portfolio](https://moriyamao.github.io/morish-portfolio/) · [play in the browser](https://moriyamao.github.io/painterly-dead/)

A first-person zombie survival game that runs in a browser tab and is drawn entirely with brush strokes.
Vite + TypeScript + Three.js (WebGL2). No image or model assets: textures are generated on a canvas and everything is
built from boxes and cylinders. Sound is synthesised with WebAudio, with about 50 free-licensed recordings laid over it ([credits](#sound-credits)).

![Corridor](docs/shot-2-corridor.png)
![Zombies in the flashlight](docs/shot-3-zombies.png)
![Mr. Pruitt in the stairwell lobby](docs/shot-5-boss-lobby.png)
![Blood spray on a kill](docs/vfx-2-kill.png)

## Run

```bash
npm install
npm run dev
```

Open the printed URL (Chrome or Edge recommended) and select Story or Waves, choose Easy, Normal or Hard, then click **Play**.

```bash
npm run build      # typecheck + production build into dist/
npm test           # Playwright suite (first time: npx playwright install chromium)
```

## Play

**Waves** ends after ten waves. The waypoint leads to the generator, where E trades three kill credits for 12 rounds and 30 health. Choose a stackable upgrade after waves 3, 6 and 9. If the spawn area is blocked, turn away from the open street or move out of the corner.

**Story** opens with a short film of the first evening and a flight over the burning city, then runs from the landing to Marrow Court and runs through the whole building in acts, with checkpoints and a scene between the acts. Not everything that falls is dead: some Walkers get up again, and one that grabs you has to be shaken off (E or V, quickly).

**You are a soldier** with an M16, a pistol and a Swiss knife, two bandages and one grenade. A bandage gives back a quarter of your health. Three bandages mixed together (B) make a **medkit**, which gives back all of it.

**The way in** is about 40 % of Bonifacio Global City, Taguig: big towers on a grid of wide avenues, many of them burning, some of them coming down while you are there. The helicopter drops you in the park on 11th Avenue. Get to the checkpoint, find a gate card at the hotel, switch on the substation, hold the clinic gate, put out the fuel truck on High Street and walk down 28th Street to Marrow Court.

**When nothing is happening**, the night does things by itself: steps that are not yours, knocking, doors you had shut, lamps and a torch that fail, somebody standing where nobody was. Hold **X** to look behind you while you keep running. It helps.

![The condo from the street](docs/world-condo-street.png)

The power is out at Marrow Court Condominiums. It stands in a small open block (120 x 120 m): the condo tower,
its parking lot, a gas station across the road and a park behind. Find **3 fuel cans** (one in a condo unit, one in the gas
station kiosk, one in the park shed; the kiosk is locked and the shed is chained, so look for what opens them), carry them to the **generator** inside the condo (last door on the left of the corridor),
then face **Mr. Pruitt**, the caretaker, in the stairwell lobby behind the red door at the far end of the corridor. Hurt him enough and he breaks
through the blocked stairs. Follow him up through three more floors, find the **survivors in flat 3B** and talk to them, and get the
radio on the fourth floor working. Then bring everybody down, hold the lobby until the bus is ready, finish it and run for it.

The bus takes you to the **depot**, where the gate is stuck and one of the people hiding there has a bite they are not telling you about, and
then to the **harbour**, where a ferry only comes in if somebody gives it a signal, and **The Undertow** is waiting in the water.

| Key | Action |
|---|---|
| WASD / mouse | move / look. Click the game once to capture the mouse |
| Arrow keys, or drag on the game | turn / look when the mouse is not captured |
| Shift | sprint (drains stamina; below half, the dark closes in until you have your breath back) |
| C | hold to crouch and walk at half speed |
| X | hold to look behind you. Your legs keep going the way they were; you cannot attack meanwhile |
| Left click or Space | attack: pipe or axe swing, pistol or shotgun shot |
| 1 / 2 / 3 / 4 / 5 | Swiss knife / pistol / shotgun / fire axe / M16 (shotgun and axe once found). The M16 fires three rounds at a time |
| V | kick: throws back whoever is in front, and opens a shut door |
| Q | dodge the way you are moving, or backwards |
| G | throw a fire bottle (carry up to 4) |
| T | throw a grenade (carry up to 3) |
| H | put on a bandage: 2.2 s, a quarter of your health, a hit breaks it off (carry up to 6) |
| B | mix three bandages into a medkit |
| J | use a medkit: full health |
| N | ring the little brass bell from 4C. It is loud. Mr. Pruitt stops for it, once |
| R | reload. Shotgun shells go in one at a time; firing breaks off loading |
| E | talk to a survivor (then 1 to 4, or a click, to answer), open or close a door, pour fuel, read a note, use the kiosk key. Hold E to cut the shed chain. **Hold E for 3 s** at a door to barricade it (needs a board). Behind a Walker or Runner that has not noticed you, E takes it down quietly |
| F | flashlight |
| I | inventory: weapons, supplies and story items |
| Space / Enter / E | skip a scene |
| Esc / P | pause and settings |
| Backtick | toggle fps, frame time, draw calls, triangles, textures, enemies and JS heap when available |
| F2 | toggle the plain (un-painted) renderer |
| F3 | benchmark: 5 s per paint preset, then picks the best one for this machine |
| Enter | start; continue from the checkpoint (or restart) on the death screen; restart on the win screen |

**Standard gamepad** uses the left stick to move (full forward sprints) and right stick to look. Use RT to attack, A to interact, X to reload, Y to swap, B to dodge, RB to kick, LB to throw a bottle, LT (or the right stick pressed in) to look behind, D-pad down for a bandage, the left stick pressed in to ring the bell, Back for the inventory, Start to pause. Settings include keyboard remapping, sensitivity, Y inversion, motion, shake, hit strength, outlines, volume buses and mute.

**Touch (phones and tablets, landscape):** left thumb anywhere on the left side is a floating move stick (push it to the rim to sprint),
right thumb drags to look, and on-screen buttons fire, use (hold at a door to barricade), reload, swap weapon, kick, dodge, throw a bottle, put on a bandage, look behind (hold), toggle the light and pause. The bell gets a button while Mr. Pruitt is near enough to hear it.

Health kits, ammo, boards and fuel cans are picked up by walking over them, and named for a moment at the side of the screen. In the story, zombies sometimes drop ammo. Bosses have no health bar: watch how they move and bleed. A waypoint strip points at the
nearest fuel can, then the generator, then Mr. Pruitt, with the distance in metres. Your best escape time is kept in this browser
(`localStorage`, key `pd.best`), with separate wave records in `pd.bestWaves`, settings in `pd.settings` and tier in `pd.preset`.
Parts of the story the player has reached are kept in `pd.parts`, and the furthest one in `pd.far`; the title offers them under "Start from" (`src/replay.ts`). A run that skipped ahead sets no best time.

## Effects

All effects are scene geometry, so they go through the G-buffer and come out as brush strokes like everything else
(`src/vfx.ts`, fixed-size instanced pools, no per-frame allocation):

- **Blood**: streaked sprays thrown along the bullet or the pipe swing, a short mist, drops that land and leave small pools, a big
  burst and a spreading pool when something dies, and drips off zombies below half health. Pools persist (ring buffer of 140).
- **Gunfire**: a hot muzzle star at the barrel, a tracer to the hit point, and sparks plus grit where a round hits a wall.
- **Camera shake** (trauma-style, squared): gunshots, pipe hits, taking damage, barricades crashing in, the boss's charge and death.
- **World**: rain around the player outdoors (none under the condo roof), embers rising from the barrel fires, splinters off
  barricades being pounded, dust when the boss slams into a wall, sparks when the generator catches, glints on pickups.
- **Screen**: painted blood splats at the screen edges on each hit, on top of the existing red vignette; a hit marker on the
  crosshair (red for headshots) and a pulse on kills.

## Paint quality and performance

The renderer is designed for **Intel Iris Xe class integrated GPUs first**:

- The 1280×720 base uses capped DPR (1 Low/Medium, 1.25 High/Ultra). A one-second average above 20 ms drops scale by 10 percentage points down to 60%. Three consecutive seconds at 58 fps or better recover one step up to the selected limit.
- The 3D scene goes into a tier-sized G-buffer (colour + normal/depth, one MRT pass).
- Strokes are instanced quads, one draw call per layer (underpaint, detail, edge/highlight). Low skips the underpaint layer. Screen-space anchors keep the canvas grain fixed under rotation. Surface details still move through this grain.
- Stroke size comes from a fixed overdraw budget, so fewer strokes means bigger strokes and the number of blended pixels per frame stays about the same on every preset.

| Preset | Strokes | G-buffer |
|---|---|---|
| Low | ~80k | 480x270 |
| Medium | ~250k | 480x270 |
| High | ~600k | 640x360 |
| Ultra (discrete GPUs) | 1.1M | 960x540 |

First launch samples the title scene unless you start immediately or select a preset. The Low/Medium/High live caps are 30/40/50 enemies. The corresponding moon maps are off/1024/2048, brush widths 32/48/64 and far planes 80/110/160. Ultra is retained for older preferences and benchmarking. WebGL 2 is required. Missing float attachments fall back to RGBA8.

While you play, the stroke count adapts between 60k and the preset maximum. High and Ultra also trim density at 50–57 fps and require six healthy seconds to restore detail. If it is still slow at 60k
strokes the G-buffer shrinks (down to 320x180). Press **F3** on your own machine to benchmark all four presets; the result
is logged to the console, stored in `window.__perf.benchmark`, and the recommended preset becomes the default.

**Painted** (in Settings, off at first) puts big brush strokes into the textures themselves instead of laying small ones over the picture. They stay on the walls when you turn, and stay big at every quality. Paint quality then sets how sharp the picture is:

| Preset | Picture | At its slowest |
|---|---|---|
| Low | 640x360 | 480x270 |
| Medium | 960x540 | 640x360 |
| High, Ultra | 1280x720 | 960x540 |

The first time takes a few seconds, sheet by sheet, while the game goes on.

`window.__perf = { fps, strokeCount, preset, quality, gBuffer, benchmark, ... }`

Review shots at the two default-range presets: [Low corridor](docs/review-low-corridor.png), [Low lit room](docs/review-low-lit-room.png),
[Low dark room](docs/review-low-dark-room.png), [Medium corridor](docs/review-medium-corridor.png),
[Medium lit room](docs/review-medium-lit-room.png), [Medium dark room](docs/review-medium-dark-room.png).

## Tuning and QA

[Iris Xe results, limitations and before/after screenshots](docs/qa/results.md)

- Edit `weapons` in `src/player.ts`. Ideal time from input to a 100 HP walker kill is 0.44 s for pistol body hits or 2.02 s for pipe swings before frame rounding. Update the reference times when changing damage or cooldown.
- Edit `Z_STATS` in `src/zombies.ts` for health, speed, windup, period and colors. Wave timing and type selection live in `src/director.ts`.
- Edit `upgrades` and `difficulty` in `src/progression.ts`. Graphics budgets live in `src/quality.ts` and paint counts in `src/painter.ts`.
- Every sound is synthesized first (`recipes` in `src/audio.ts`). The recordings in `public/sfx` (mono MP3) lie over them: `RECORDED` says how many takes there are of each, `UNDER` which sound they join, `LOOPS` which place they belong to. The game is complete without them. Tests load them only with `&sfx=1`.
- People speak in subtitles only. `phrases` in `src/people.ts` cuts a line into breaths, and the mouth follows them.
- What Walkers wear is in `src/outfits.ts`: `OUTFITS` for the clothes, `crowdAt` for who died where. The queue at the ferry's ticket window is `HARBOUR_QUEUE` in `src/areas/harbour.ts`.
- How long Mr. Pruitt listens to the bell, from how far, and what the blow that wakes him is worth: `BELL` in `src/zombies.ts`.
- The quiet frights live in `src/dread.ts`. They are off in tests (`HORROR.dread`) until `__game.haunted(true)`, and use their own random numbers.
- The Undertow's numbers are `HULK` and `Z_STATS.hulk` in `src/zombies.ts`: `thick` is the most one shotgun blast takes off him, `cap` the same while his torn arm lies open after a slam.
- See [the baseline audit](docs/audit.md). The Playwright suite includes two-wave smoke and ten-wave simulation checks. `tools/profile.mjs` takes a screenshot prefix, local Vite port and seconds per tier. It requires Edge and captures the same static 30-enemy scene for comparisons. `tools/stress.mjs` uses port 5184 for moving crowds and effects.

## Sound credits

- [Horror Sound Effects Library](https://opengameart.org/content/horror-sound-effects-library) by Little Robot Sound Factory (www.littlerobotsoundfactory.com), [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/). Cut, mixed to mono and levelled.
- [Sound effects from the game Monster RPG 2](https://opengameart.org/content/sound-effects-from-monster-rpg-2) by Nooskewl Games, shared by troutsneeze, CC0.
- [Horror Hit Soundpack 1](https://opengameart.org/content/horror-hit-soundpack-1) by psychhead_, CC0.

Which file comes from where is in [public/sfx/CREDITS.txt](public/sfx/CREDITS.txt). The same credits are on the credits screen.

## Debug API

`window.__game`: `getState()`, `teleportPlayer(x, y, z)`, `spawnZombie(type, x, z)`, `setGodMode(bool)`, `giveItem(name)`,
`completeObjectiveStep()`, `killAllZombies()`, plus test helpers (`start`, `advance(seconds)`, `lookAt`, `attack`, `interact`,
`holdInteract`, `botWalkTo`, `barricadeDoor`, ...).

URL flags: `?preset=low|medium|high|ultra`, `?test=1` (simulation only advances through `__game.advance`, drawing on demand).

## Layout

```
src/paint.ts      the Painted look: brush strokes laid into the textures
src/painter.ts    painterly renderer, presets, adaptation rule
src/level.ts      floor plan, doors, props, lights
src/interiors/    furniture kit, one module per interior, and streets.ts for the outdoors
src/nav.ts        0.5 m grid + A* with door/barricade costs
src/zombies.ts    walker / runner / boss AI
src/outfits.ts    what the Walkers died in, by place
src/game.ts       rules, combat, objective, debug API
src/player.ts     first-person controller, view models
src/audio.ts      WebAudio synth
src/replay.ts     starting again from a part already reached
src/tiles.ts      cuts big meshes into tiles, so what is out of sight is not drawn
src/ui.ts         HUD and screens
tests/            Playwright specs
```

See [NOTES.md](NOTES.md) for design decisions and [PROGRESS.md](PROGRESS.md) for status and known issues.
