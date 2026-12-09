# 725 Ponce office glazing and north terrace

The Ford Factory worker owns `ponce-725-windows`. Compared model `d681b91d2` with main `ee5f142dd`. The coordinator owns visual acceptance and the merge decision. [Branch PR](https://github.com/samsolomon/sim-atlanta/pulls?q=is%3Apr+head%3Aponce-725-windows) · [Sources, estimated dimensions and cameras](../landmarks/725-ponce-windows.md)

From the requested 220 m camera, the grey-white beams now frame uniformly dark glass. The daylight checkerboard disappears. The recessed upper corner casts a deep shadow around the projecting two-storey room. At 22:00 the after-hours rooms read in pairs across three office rows.

[office](../log/725-ponce-windows/office.jpg) · [trail](../log/725-ponce-windows/trail.jpg)

## Measurements

| View | Programs, base → head | Draws, base → head | Triangles, base → head | Added triangles | Geometry MB, base → head |
|---|---:|---:|---:|---:|---:|
| High default | 95 → 95 | 193 → 193 | 3,800,301 → 3,800,301 | +0 | 209.1 → 209.1 |
| High night default | 95 → 95 | 222 → 222 | 3,810,078 → 3,810,078 | +0 | 209.1 → 209.1 |
| High board | 93 → 93 | 431 → 431 | 6,615,981 → 6,615,981 | +0 | 208.8 → 208.8 |
| High night board | 93 → 93 | 482 → 482 | 7,018,037 → 7,018,037 | +0 | 208.8 → 208.8 |
| Low S6 close | 80 → 80 | 79 → 79 | 1,291,318 → 1,291,318 | +0 | 157.1 → 157.1 |
| High night S6 close | 95 → 95 | 106 → 106 | 3,126,249 → 3,124,813 | -1,436 | 231.6 → 231.5 |

Low S6 close added +0.0 MB of geometry. Low east-walk peak heap was [349, 350, 350] MB on base and [349, 349, 349] MB on head. The medians were 350 → 349 MB (-1 MB).

The rebased tree on 2c2c99946 has the same feature patch. Its final paired measurements are in progress.

## Checks and release

Claude Sonnet identified a cap closing the parking-side lobby and a missing floor. The corner now has one mitered glazing joint, a continuous floor and a concrete edge down to grade. Drawn terrain sampled every 0.5 m across the 18 × 5 m recess ranges from −45.07 to −42.95 m, below the −42.8 m parking-side floor.

Review: Claude only (Sonnet); Grok unavailable (spending limit).
Final model head d681b91d2 had no blocking or significant findings. The remaining P3 asked for a ground-contact check. The 0.5 m sampling and close render confirmed clearance. Earlier passes also identified the lobby miter and the first lamp, now seated on the glass beyond the miter.

The full local `pnpm test` and `pnpm build` passed. Rebuild web/dist and run `pnpm data:bake` for release assets. Source feeds and DEM inputs are unchanged, so `pnpm data` is unnecessary.

The 6 m bays, 1 m columns, 5 m lobby setback, 18 m parking-side opening, upper terrace depth and 2 m projection are estimates. The photograph documents after-hours occupancy, but its suite pattern is illustrative.
