# 725 Ponce office glazing and north terrace

The Ford Factory worker owns `ponce-725-windows`. The measured model is `3ec1559b3` against main `8ead53979`. The coordinator owns the visual decision and merge. [Branch PR](https://github.com/samsolomon/sim-atlanta/pulls?q=is%3Apr+head%3Aponce-725-windows) · [Estimates, sources and cameras](../landmarks/725-ponce-windows.md)

The neutral smoke-grey panes sit 0.32 m behind a pale concrete frame. At the requested 220 m daylight orbit the wider piers and spandrels outline the bays on the shaded north side. The 150 m view shows the projecting glass room beside the open terrace. At night the same pairs of office rooms use the board’s warm interior light.

[Requested 220 m Ford approach](../log/725-ponce-windows/office.jpg) · [180 m sunlit trail frontage](../log/725-ponce-windows/trail.jpg) · [150 m north corner](../log/725-ponce-windows/north-150.jpg)

## Budget

| View | Programs, base → head | Draws, base → head | Triangles, base → head | Added triangles | Geometry MB, base → head |
|---|---:|---:|---:|---:|---:|
| High default | 95 → 95 | 193 → 193 | 3,851,804 → 3,851,804 | +0 | 208.8 → 208.8 |
| High night default | 95 → 95 | 222 → 222 | 3,861,581 → 3,861,581 | +0 | 208.8 → 208.8 |
| High board | 93 → 93 | 427 → 427 | 6,630,521 → 6,630,521 | +0 | 208.6 → 208.6 |
| High night board | 93 → 93 | 478 → 478 | 7,032,185 → 7,032,577 | +392 | 208.6 → 208.6 |
| Low S6 close | 80 → 80 | 79 → 79 | 1,298,978 → 1,298,978 | +0 | 157.3 → 157.3 |
| High night S6 close | 95 → 95 | 106 → 106 | 3,152,682 → 3,157,268 | +4,586 | 231.4 → 231.7 |

Low S6 close added +0.0 MB of geometry. Low east-walk peak heap was [350, 351, 351] MB on base and [351, 350, 350] MB on head. The medians were 351 → 350 MB (-1 MB).

The controls and model used matching production builds, staged row packs and camera URLs. The two default High views used 95 programs on this main.

## Checks and release

Review: Claude only (Sonnet); Grok unavailable (spending limit).

Sonnet found no blocking or significant code issue. It identified stale budget data and flagged navy glass in the previous stills. The new measurements replace that data. In the new captures the concrete reads pale grey in shadow at 220 m and cream-white in sun at 180 m. The recessed glass reads nearly black in shadow and charcoal in sun. At 150 m the roof and slab outline the dark projecting room. The final zoom check covered both faces of the 180 m trail view, the shaded 220 m office view, and the 150 m corner. At 6× magnification all three reported black crosses are gone, as is a fourth at the podium joint. Low uses the continuous baked facade, with no separate pier or spandrel edges. The old yellow-green lobby patches remain in the windows-only comparison. The patio cut in [#933](https://github.com/samsolomon/sim-atlanta/pull/933) clears the ground behind that glass.

Full local Rust, pipeline, web and Worker tests passed. The production build generated 253 share entries. The earlier lobby check sampled 407 points under the parking-side opening. The highest ground lay 0.15 m below its floor. The colour round retains that floor elevation.

Sonnet reviewed the glazing depth and change to the existing warm interior batch. The subsequent frame-seam repair shares coordinates across the concrete grid and its returns. A regression checks each interior edge has exactly two incident faces. The coordinator waived a second review for the seam repair. The stand-alone windows change includes no terrain edits.

Run `pnpm data:bake`, rebuild `web/dist`, and redeploy the static assets. This feature uses the existing S6 data. It requires no upstream `pnpm data` run. The rail changes already on main retain their own data staging requirements.

The 6 m bays, 1.22 m piers, 1.09 m spandrels, 0.32 m reveals, 5 m lobby setback, 18 m parking-side opening, 6 m upper terrace depth and 2 m projection are estimates. The suite locations illustrate after-hours occupancy.
