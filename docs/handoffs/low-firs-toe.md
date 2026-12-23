# Low yard firs at the toe camera

Studio lead owns any follow-up. This branch records a fixed-camera investigation of R72 (`b9d194e6b`) and #1217 (`4e0f9452a`). The four variants live in a Vite probe that runs only with the study configuration. [Reproduction](../../scripts/low-firs-toe/README.md)

## Toe results

All runs used Low, orbit 150 m, `cam=-662,48,6,39,150`, 14 December 2026 at 13:00 and 22:00 ET, and `speed=0.001`. The phone viewport was 384 × 692 with touch emulation. Desktop was 1440 × 900. The main and post counts come from one settled frame through `__perf.captureDraws()`, the same pass accounting as the previous yard-fir study. Program and geometry counts come from `__perf.report()` and `__perf.inventory()`. Both captures used device scale factor 1. The screenshot runner fixed film-grain phase and seeded ambient occlusion. The 20 paired raw toe PNG comparisons against #1217 each changed zero RGB pixels. The release data matched across 108 files. Each checkout adopted its own fingerprinted downtown bake, and both tiers' aligned bake payloads matched byte for byte across revisions.

| Low toe, both viewports and clocks | Fir crowns in frame / in near tiles | Bulbs / spiral triangles submitted | All triangles | Draws | Programs |
| --- | ---: | ---: | ---: | ---: | ---: |
| R72 | 0 / 0 | 0 / 0 | 1,184,476 | 63 | 82 |
| #1217 | 0 / 0 | 0 / 0 | 1,184,476 | 63 | 82 |
| Half the bulbs, same turns | 0 / 0 | 0 / 0 | 1,184,476 | 63 | 82 |
| 225 m from camera to crown | 0 / 0 | 0 / 0 | 1,184,476 | 63 | 82 |
| Build only while lit | 0 / 0 | 0 / 0 | 1,184,476 | 63 | 82 |
| Separate merged spiral mesh per tile | 0 / 0 | 0 / 0 | 1,184,476 | 63 | 82 |

[Phone day](../log/low-firs-toe/toe-phone-day.jpg) · [Phone night](../log/low-firs-toe/toe-phone-night.jpg) · [Desktop day](../log/low-firs-toe/toe-desktop-day.jpg) · [Desktop night](../log/low-firs-toe/toe-desktop-night.jpg)

Scene geometry held at 135.7 MiB by day and 135.3 MiB at night for every toe run, with 66.4 MiB in the buildings bucket. The renderer reported 520–522 uploaded geometries by day and 524–525 by night across the runs. Those small counts varied with frame and viewport. No spiral geometry existed in any resident toe tile.

Low loads near house detail by distance to an 800 m house tile's bounds, with a 900 m entry and 1,100 m exit threshold. The toe view opened four near tiles with 26, 1, 22 and 17 houses. Those 66 houses produced zero eligible standing-fir spirals, including everything off frame. The road deck in the stills is consistent with that result. In the occupied tiles, the revised per-house loop had no firs to process. The first-fir lookup in #1217 preserves the previous eave-light budget choice. The near-house finish accumulates all eligible Low spirals into the existing house mesh, so the stock implementation already has zero incremental draws and zero incremental programs.

Every Low chip bulb is one triangle. R72 limits its 1.6-turn spiral to 12 bulbs and the remaining thinned-eave budget. #1217 uses `max(3, round(4.91 × scale / 1.2))` turns and `round(turns × 2π × 0.8 × scale / 0.7)` bulbs per fir. The holiday window controls construction. The night uniform scales emissive colour and leaves geometry in the draw during daylight. At the toe, the day cost is zero triangles and zero draws.

## Ansley Park phone control

The same clocks and 150 m Low orbit at `cam=866.5,-4718.5,0,56,150` show what happens when a decorated fir is in frame. Stock #1217 built 46 spirals with 7,928 bulbs in resident near tiles. The spirals used 44–562 bulbs each. One crown with 562 bulbs intersected the camera frustum by crown bounds. The renderer submitted 6,106 bulbs across 32 firs in both the day and night frames. In the Midtown control, zero crowns intersected the frustum, yet the tile draw submitted 350 bulb triangles from two firs. The tile mesh is the unit of culling.

| Ansley Low phone | Spiral triangles submitted, day / night | Scene triangles, day / night | Draws | Programs | Changed RGB pixels vs #1217, day / night |
| --- | ---: | ---: | ---: | ---: | ---: |
| R72 | 366 / 366 | 1,876,542 / 1,876,542 | 77 | 82 | 3,134 / 2,864 |
| #1217 | 6,106 / 6,106 | 1,882,282 / 1,882,282 | 77 | 82 | 0 / 0 |
| Half the bulbs | 3,059 / 3,059 | 1,879,235 / 1,879,235 | 77 | 82 | 3,714 / 3,413 |
| 225 m from camera | 1,872 / 1,872 | 1,878,048 / 1,878,048 | 77 | 82 | 0 / 0 |
| Build only while lit | 0 / 6,106 | 1,876,176 / 1,882,282 | 77 | 82 | 3,102 / 0 |
| Separate merged mesh per tile | 4,095 / 4,095 | 1,880,271 / 1,880,271 | 79 | 82 | 0 / 0 |

The range variant built 1,872 bulbs across seven firs, down from 7,928 across 46. The separate batch kept all 7,928 bulbs resident. Its smaller bounds let the renderer cull more of the off-frame geometry at the cost of two extra draws. The day gate removes the unlit bulb chips visible in the stock scene and saves 6,106 triangles by day at Ansley. The nighttime image matches stock exactly.

[Ansley phone day](../log/low-firs-toe/ansley-phone-day.jpg) · [Ansley phone night](../log/low-firs-toe/ansley-phone-night.jpg)

## Recommendation

Keep #1217 for the toe. Each variant saves zero work at this camera. For a separate fir optimization, the 225 m prototype is the strongest result here. It saved 4,234 submitted triangles in both Ansley frames, kept the 562-bulb spiral in frame, and preserved both images pixel for pixel at 77 draws. The fixed-camera range prototype needs a camera-motion strategy before shipping. The settled Studio counts do not explain the reported A16 frame-rate change. A paired on-device trace at the same clock and camera is the remaining check if the difference persists. This study measured draw counts, geometry and stills.

The Vite application build and nine holiday-light tests passed. The branch contains the probe, its instructions and the stills. The nested R72 checkout and the study listeners were removed.
