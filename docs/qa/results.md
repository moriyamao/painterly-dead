# Iris Xe QA · 15 December 2026

**The sustained 60 fps target remains open.** Edge reported Intel Iris Xe 0x46A8 via ANGLE D3D11. Measurements are browser frame intervals at 1280×720. Other desktop and QA activity was present during portions of the stress test. They are not isolated GPU timings.

## Final adaptive runs, five minutes each

| Tier | Enemies | Frames | Mean fps | Mean ms | p95 ms | Frames over 33.34 ms | Mean draws | Mean triangles | Textures | JS heap start → end (peak), MB |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---|
| Low | 30 | 17,994 | 59.98 | 16.67 | 16.90 | 3 | 63.33 | 181,491 | 9 | 35.34 → 32.46 (40.28) |
| High | 50 | 17,825 | 59.42 | 16.83 | 17.00 | 75 | 64.33 | 656,713 | 11 | 38.07 → 31.87 (40.40) |

Low maintained 80,000 strokes and full scale. High initially dipped to 29.51 fps and 90% scale, returning to full resolution by second four. Detail dropped to 60,000 strokes around second 172 and ended at 405,600. Average performance is close to 60 but the 30 fps floor was breached. Neither run ended with a larger JS heap. That does not exclude retained allocations or GPU leaks.

With the optimized shader but earlier recovery logic, adaptive High averaged 55.80 fps, 33.30 ms p95 and 666 slow frames over five minutes. High and Ultra now trim strokes at 50–57 fps, preserving resolution, and wait for six healthy seconds before adding detail. The Low run preceded this High-specific adjustment.

## Five minutes per tier before the final shader optimization

The stress harness held a stationary invulnerable player, active enemies, damage feedback, rain and repeated VFX bursts. Adaptive scaling was disabled for these runs. The table uses decimal MB for heap. A slow frame exceeded 33.34 ms.

| Tier | Enemies | Frames | Mean fps | Mean ms | p95 ms | Slow frames | Mean draws | Mean triangles | Textures | JS heap start → end (peak) |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---|
| [Low](stress-low.png) | 30 | 17,908 | 59.69 | 16.75 | 17.10 | 25 | 63.28 | 181,519 | 9 | 33.56 → 32.04 (40.39) |
| [High](stress-high.png) | 50 | 11,892 | 39.64 | 25.23 | 33.60 | 2,677 | 64.34 | 1,236,831 | 11 | 34.63 → 43.27 (44.69) |

High heap sampled at minutes 1–4 was 34.8, 33.3, 37.7 and 34.9 MB. Neither a leak nor a stable retained heap can be established without comparable post-GC samples. High is an artificial overload case. The current wave director queues at most 33 enemies in wave ten.

## Gameplay coverage

A stationary bot aimed at visible enemies, fired the pistol and reloaded using the game code. It completed ten waves in 212.62 simulated seconds with 195 kills and no survivors. Invulnerability and 999 reserve rounds bypassed survivability and the economy. A separate forced-kill run exercised spawn validity, wave caps and transient voice limits. Neither test judges feel, difficulty or sound quality.

The original code and its measured baseline are described in [the audit](../audit.md).

## Matched render comparison

Four seconds per tier with the same 30-enemy formation, one simulation tick, 1280×720, scale 1, adaptive quality disabled. The camera looks north along the street. These runs include asynchronous GPU timer queries and their overhead. Draws cover both renderer calls. Each link opens the corresponding screenshot.

| Tier | FPS before → after | Frame ms | Draws | Triangles | Textures | Heap at sample start, MB |
|---|---|---|---|---|---|---|
| Low | [60.00](before-low.png) → [60.00](after-low.png) | 16.67 → 16.67 | 424 → 58 | 171306 → 171762 | 12 → 10 | 43.53 → 35.13 |
| Medium | [59.00](before-medium.png) → [60.00](after-medium.png) | 16.95 → 16.67 | 424 → 59 | 511306 → 511762 | 12 → 13 | 41.96 → 38.77 |
| High | [54.75](before-high.png) → [58.25](after-high.png) | 18.27 → 17.17 | 424 → 59 | 1211306 → 1211762 | 12 → 14 | 42.21 → 39.61 |

Mean GPU timings from EXT_disjoint_timer_query_webgl2, in milliseconds. Scene and paint show original → final. The last four columns are independent median measurements of the final layers, 35 queries per stage. Different GPU load and query instrumentation mean these times cannot be added to reproduce the whole-pass measurements.

| Tier | Scene before → after | Paint before → after | Wash | Underpaint | Detail | Contour |
|---|---|---|---:|---:|---:|---:|
| Low | 2.27 → 2.41 | 2.96 → 3.41 | 0.21 | off | 2.72 | 0.32 |
| Medium | 2.39 → 1.88 | 6.34 → 6.02 | 0.21 | 1.81 | 5.77 | 0.93 |
| High | 2.82 → 1.74 | 13.06 → 8.03 | 0.24 | 3.35 | 12.89 | 2.20 |

Batching reduced draws about 86%. The detail layer supplies most visible brush marks, including the surface direction, color variation and silhouette clipping. Removing it would leave the wash and accents. Low retains detail while dropping underpaint. Medium and High keep the full layer stack, with adaptive density and resolution. Reusing random seed values, specializing shaders per layer and sampling only one stroke endpoint per vertex cut High paint from 14.01 ms in the intermediate build to 8.03 ms. For the measured machine Low is the safest choice.

Before the final shader optimization, a 30-second High run with 50 enemies and adaptation averaged 18.17 ms (55.03 fps), p95 was 33.30 ms and 73 frames exceeded 33.34 ms. Scale fell to 70% and finished at 90% with 340,800 strokes.

The final 30-second adaptive checks averaged 59.67 fps on Low and 57.20 fps on High. High p95 was 17.40 ms. Its separate instrumented scene sample took 3.78 ms. The scene supplies color, normals, depth and threat masks in one geometry pass. The 3.35 ms High underpaint provides broad strokes beneath the fine detail. Low omits it to protect the integrated GPU budget.

## Browser checks and limits

After the 29-test suite, the final recovery change passed all eight renderer tests, including one new regression for the 55 fps case. The production build passed again. This covers 30 distinct tests across the two runs.

- Production build and 29 Playwright tests passed using installed Edge. The ten-wave test logged 195 kills, minimum spawn distance 9.003 m, zero wall or cone violations, peak 30 enemies, 362 ticks at cap, 0.30 ms p95 simulation time at cap, and 24 of 24 transient voices. Continuous ambience and music are separate.
- Tested title → play → death → retry without reload → pause → settings → quit, pause → resume with lock, credits, resize, tab switching, minimize and restore, mid-game reload, corrupt data, remapping, reduced color-buffer features, context loss → pause → restore → quit, wave upgrade choice and supply purchase.
- The first context recovery check produced stale WebGL resource warnings on quit. Disposing resources on loss cleared those warnings on retest. The initial headed automation missed the minimized state because the browser reported visible. The rerun checked native window bounds and the game phase. The Playwright runner emitted a Node color-environment warning. No crash, floor escape or permanent blockage was observed on the tested paths.
- A physical controller, a ten-minute human play session, audio quality and exhaustive interior navigation remain unverified. Controller checks used synthetic standard gamepad input. All sounds are procedural placeholders.

