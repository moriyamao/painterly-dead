# Painterly Dead · baseline 03ef8c1

This audit describes the original checkout before implementation. The reference run used headless Edge, ANGLE D3D11 on Intel Iris Xe 0x46A8, 1280×720, one warm-up simulation tick and a stationary camera at (−10, 20) looking down the street at 30 walkers/runners. All 30 are in the camera cone, with some mutual occlusion. Over four seconds each, Low, Medium and High each averaged 16.67 ms, 424 draw calls and 12 textures. Triangle counts were 171,306, 511,306 and 1,211,306 respectively. These are measured render-only results with manual tiers, excluding startup, AI and input. They do not establish sustained performance.

## Original code and playability

All source paths below are under src/. Ratings describe the implementation visible in the original code. The original browser run verified boot and rendering, not every interaction. Later tests exercise the changed build.

| Area | Original status | Evidence |
|---|---|---|
| Boot and loop | Working | index.html mounts main.ts. frame requests the next animation frame, clamps delta to 50 ms, calls Game.update, Painter.render and UI.update. The test URL freezes simulation and exposes manual steps. |
| State | Working | game.ts Game owns scene, phase, player, enemies, pickups, objective, statistics and audio. setPhase notifies the DOM. Game.advance is a separate 60 Hz test clock. |
| Movement | Partial | player.ts Player.update normalizes input, spends stamina, delays recovery and calls physics.ts collideCircle. Speed changes instantly. Circle push-out handles walls and doors in two sweeps. No gravity or vertical floor simulation. |
| Camera | Partial | main.ts lock and mousemove, Player.look and syncCamera provide capture, drag, pitch limits, recoil, shake and bob. No motion settings or invert. |
| Weapons | Working | Game.attack, hitscan, meleeHit and reload implement nearest hit with rayBox, headshots, magazine, reserve, delayed pipe impact and stamina. No motion spread. |
| Enemies | Partial | zombies.ts Zombie.update, hit and animate implement pursuit, melee, stagger and a charging boss. nav.ts NavGrid.findPath handles doors and barricade costs. Wave director, brute and ordinary attack tells missing. |
| World and outcomes | Working | level.ts Level and SPAWNS build the block, doors, navigation and pickups. Game.deposit, turnPowerOn, hurtZombie and damagePlayer implement fuel, boss, death and victory. |
| Menus | Partial | ui.ts UI.showPhase and main.ts event handlers cover title, pause, death and victory. Restart reloads the page. No credits or clean quit. |
| Audio | Partial | audio.ts AudioSys.init synthesizes ambience and effects after start. No independently adjustable buses or transient cap. |
| Save | Partial | ui.ts loadRecord and main.ts storedPreset read a best escape and limited preferences. Input validation incomplete. No mid-run save. |
| Waves, progression, gamepad | Missing | Original Game constructor spawns a fixed roster. No wave, upgrade or gamepad paths. |

## Rendering and risks

materials.ts generates canvas surfaces, patches Lambert materials to emit normal/depth and caches box geometries. painter.ts Painter.render first draws the world to two half-float RGBA attachments plus depth. Low/Medium use 480×270, High 640×360, Ultra 960×540. The second scene draws a wash and three instanced layers of textured quads at 1280×720, fixed DPR 1. Screen-space seed positions follow local value changes and surface orientation. The optional 12 Hz jitter creates the moving paint effect. HTML overlays stay outside both passes. The moon adds a single initial 2048² shadow render. vfx.ts Vfx uses reusable pools for rain, tracers, blood and impact effects.

- Estimated MRT color storage alone is 1.98 MiB at 480×270 and 3.52 MiB at 640×360, excluding depth. A 2048² shadow attachment at four bytes per texel is 16 MiB. These are storage calculations, not measured VRAM.
- The original paint budgets are 80k, 250k, 600k and 1.1M quads. Blending and texture reads compete for integrated memory bandwidth. Repeated props and articulated enemies add submission cost even when the triangles are cheap.
- Game.separate checks 435 pairs at 30 enemies and 1,225 at 50. Collision and visibility scan collider arrays. Synchronized path searches and visibility checks can create spikes. Game.findTarget, objectiveTarget and rzSwing allocate short-lived objects.
- Reading defects in main.ts showed inherited keys such as constructor passed preset membership checks, blur cleared only keyboard state, retry reloaded the document, and frame timing in test mode counted callbacks even when no render ran. Game.separate skipped coincident centers. A failed navigation search could repeat immediately. A constant screen-space grain can slide over scenery during camera turns.

## Ranked work from the audit

| Rank | Change | Size |
|---|---|---|
| 1 | Measure all passes and avoid resolution spikes | M |
| 2 | Batch static objects and enemy parts | L |
| 3 | Stabilize movement, input and focus transitions | M |
| 4 | Telegraph attacks and bound navigation work | L |
| 5 | Add a capped wave objective and recovery periods | L |
| 6 | Retry in place and validate saved preferences | M |
| 7 | Improve threat contrast and reduced-motion controls | M |
| 8 | Centralize weapon stats and confirm hits | S |
| 9 | Add directional cues and cap audio voices | M |
| 10 | Add supply purchases and upgrade choices | M |

