# 725 Ponce office glazing and north terrace

The Ford Factory worker owns `ponce-725-windows`. The measured model is `e1b21c89a` against main `8a1ab8b32`. The coordinator owns the visual decision and merge. [Branch PR](https://github.com/samsolomon/sim-atlanta/pulls?q=is%3Apr+head%3Aponce-725-windows) · [Estimates, sources and cameras](../landmarks/725-ponce-windows.md)

The charcoal panes brighten toward the upper edge of each window and sit 0.32 m behind a pale concrete frame. At the requested 220 m daylight orbit the wider piers and spandrels outline the bays on the shaded north side. The 150 m view shows the projecting glass room beside the open terrace. At night the same pairs of office rooms use the board’s warm interior light.

[Requested 220 m Ford approach](../log/725-ponce-windows/office.jpg) · [180 m sunlit trail frontage](../log/725-ponce-windows/trail.jpg) · [150 m north corner](../log/725-ponce-windows/north-150.jpg)

## Budget

| View | Programs, base → head | Draws, base → head | Triangles, base → head | Added triangles | Geometry MB, base → head |
|---|---:|---:|---:|---:|---:|
| High default | 95 → 95 | 193 → 193 | 3,851,804 → 3,851,804 | +0 | 208.8 → 208.8 |
| High night default | 95 → 95 | 222 → 222 | 3,861,581 → 3,861,581 | +0 | 208.8 → 208.8 |
| High board | 93 → 93 | 427 → 427 | 6,630,521 → 6,630,521 | +0 | 208.6 → 208.6 |
| High night board | 93 → 93 | 478 → 478 | 7,032,577 → 7,032,577 | +0 | 208.6 → 208.6 |
| Low S6 close | 80 → 80 | 79 → 79 | 1,298,978 → 1,298,978 | +0 | 157.3 → 157.3 |
| High night S6 close | 95 → 95 | 106 → 106 | 3,152,682 → 3,157,268 | +4,586 | 231.4 → 231.7 |

Low S6 close added +0.0 MB of geometry. Low east-walk peak heap was [351, 350, 350] MB on base and [350, 351, 351] MB on head. The first three medians were 350 → 351 MB (+1 MB).

Four additional matched Low east-walk pairs ran in the fixed order base/head, head/base, head/base, base/head. The four base peaks were [351, 351, 351, 351] MB and head peaks were [350, 351, 351, 351] MB. Across all seven readings per build, both medians are 351 MB (+0 MB); the maximum is 351 MB.

The controls and model used matching production builds, staged row packs and camera URLs. The two default High views used 95 programs on this main.

## Checks and release

Review: Claude only (Sonnet); Grok unavailable (spending limit).

Sonnet reviewed the frame geometry, returns and warm office batch. The coordinator waived another review for the shared-edge repair and the subsequent colour adjustment. The refreshed images and budgets replace the evidence flagged in review. A 6× inspection of the sunlit grid clears the three reported crosses and the podium joint. The shaded grid at 220 m and the projecting box at 150 m are clear. The existing lobby speckles are addressed by the separate patio grade in #933. Rendered daylight 5 × 5 pixel medians give (203, 206, 205) on the sunlit concrete, (108, 108, 107) on the shaded frame and (79, 86, 90) to (89, 96, 101) from the bottom to the top of a sunlit pane.

Full local Rust, pipeline, web and Worker tests passed. The production build generated 253 share entries. The earlier lobby check sampled 407 points under the parking-side opening. The highest ground lay 0.15 m below its floor. The colour round retains that floor elevation.

Sonnet reviewed the glazing depth and change to the existing warm interior batch. The subsequent frame-seam repair shares coordinates across the concrete grid and its returns. A regression checks each interior edge has exactly two incident faces. The coordinator waived another review for the seam repair and for the final colour adjustment, which changes only the colours on existing vertices. The stand-alone windows change includes no terrain edits.

Run `pnpm data:bake`, rebuild `web/dist`, and redeploy the static assets. This feature uses the existing S6 data. It requires no upstream `pnpm data` run. The rail changes already on main retain their own data staging requirements.

The 6 m bays, 1.22 m piers, 1.09 m spandrels, 0.32 m reveals, 5 m lobby setback, 18 m parking-side opening, 6 m upper terrace depth and 2 m projection are estimates. The suite locations illustrate after-hours occupancy.
