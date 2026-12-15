# Midtown shadow bands · 2026-12-14

Shadow-bands worker owns implementation 5b3e35849. The coordinator owns merge approval. Run `pnpm data:bake` before rebuilding and deploying the web app. The downtown street cache key includes all site code. Source data and worker stay unchanged.

## Matched High views

Drag across Midtown, then reset to each camera below. Chrome at 1080 × 500 CSS pixels, 2× rendering, 2026-12-14 13:16 EST, simulated full cloud. Start with `/?view=city&dev&clean&q=high&perf=silent&pr=2&t=2026-12-14T13:16:00-05:00&cam=1200,-3300,0,72,1500` and call `__scene({conditions:{cloud:1,rain:0,snow:0,fog:0}})` after load. Use `__setView(0,60,1500,750,-3350)` for the second view.

| Camera | Main 1198beb2b | With fade | Main contact shading, amplified 6× |
| --- | --- | --- | --- |
| Piedmont Park, 72° tilt. Look across the diamonds and lake. | ![Horizontal bands on field](../log/shadow-bands/park-before.png) | ![Even grass](../log/shadow-bands/park-after.png) | ![Bands cross the field and blocks](../log/shadow-bands/park-ao.png) |
| Midtown, 60° tilt. Look at the towers and lower roofs. | ![Dark patches](../log/shadow-bands/towers-before.png) | ![Lighter roofs and façades](../log/shadow-bands/towers-after.png) | ![Contact shading on façades and streets](../log/shadow-bands/towers-ao.png) |

The last column shows 235 minus six times the grayscale difference between a matched `&nopass=gtao` frame and the original. Moving vehicles and film grain also contribute. On the first field, x 655–765, rows 155–159 and 195–199 darkened by 2.3 and 9.3 levels out of 255. With `&shadow=off` those values were 2.3 and 9.4. With the fix both were within 0.1 of zero.

Three reconstructs a sample at a fractional screen position using the nearest depth texel. With too few pixels along a ray, those positions disagree enough to make flat surfaces occlude themselves. Similar view depths cross the same sampling thresholds together. The effect was clearest at 2×, where High runs GTAO at CSS resolution over device-resolution depth. A 3,000 m orbit at 1,000 px height showed the same pattern. The sun map already snaps to texels and fades at its edges.

The existing GTAO output now fades per surface before denoising. The 7–14 CSS pixel interval trades distant contact detail for stable shading. Close surfaces above 14 px retain the original strength. Sun shadows stay on. Low skips GTAO and was checked at both cameras.

CI-mode release tests, the bake and the web build passed. The full timed run at 7a0586241 passed without retries. High visit used 98 of 100 programs. The sweeps stayed at 81 on Low and 97 on High with no late compiles.
