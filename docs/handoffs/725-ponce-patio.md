# 725 Ponce trail-level patio

The Ford Factory worker owns `ponce-725-patio`. The measured model is `60fa2edd8` against main `45a3d9cf9`. The coordinator owns the visual decision and merge. [Branch PR](https://github.com/samsolomon/sim-atlanta/pull/933) · [Estimates, sources and cameras](../landmarks/725-ponce-patio.md)

The review camera previously showed treads around a fixed plinth. A jointed paved route now connects the eastern trail edge to the colonnade between six seat-wall beds. Three planted trees and three benches share the existing scenery batches. The lobby lighting and trail lamps remain visible after dark. At the parking-side corner the graded floor follows the glazing for 18 m and meets the existing ground.

[58 m trail-to-lobby route](../log/725-ponce-patio/trail-close.jpg) · [Requested 220 m Ford approach](../log/725-ponce-patio/plaza.jpg) · [220 m trail-side approach](../log/725-ponce-patio/trail-orbit.jpg) · [48 m parking-side floor and lamp](../log/725-ponce-patio/parking-junction.jpg)

The 48 m parking view exposed three pinholes through the graded ground. One also appeared in each 220 m view. The graded bank now shares intermediate edge vertices across adjacent DEM triangles. Three camera rays test the parking slope, and reverting the edge fix makes the first ray miss the terrain entirely. The joint width was increased for the normal orbit. With the same repaired terrain and S6 model builder, the 6.5 cm joints produced 12,490 patio triangles and the 26 cm joints produced 12,362, a reduction of 128. Both use the same existing batch. The eight final After panels were checked at native pixels and zoomed around the slope. A full-frame search for the original cross-shaped ink signature found zero matches.

## Budget

| View | Programs, base → head | Draws, base → head | Triangles, base → head | Added triangles | Geometry MB, base → head |
|---|---:|---:|---:|---:|---:|
| High default | 95 → 95 | 193 → 193 | 3,851,804 → 3,851,804 | +0 | 208.8 → 208.8 |
| High night default | 95 → 95 | 222 → 222 | 3,861,581 → 3,861,581 | +0 | 208.8 → 208.8 |
| High board | 93 → 93 | 427 → 427 | 6,630,521 → 6,630,521 | +0 | 208.6 → 208.6 |
| High night board | 93 → 93 | 478 → 478 | 7,032,185 → 7,032,145 | -40 | 208.6 → 208.6 |
| Low S6 close | 80 → 80 | 79 → 79 | 1,298,978 → 1,298,978 | +0 | 157.3 → 157.3 |
| High night S6 close | 95 → 95 | 106 → 106 | 3,157,268 → 3,171,009 | +13,741 | 231.7 → 232.5 |

Low S6 close added +0.0 MB of geometry. Low east-walk peak heap was [351, 351, 351] MB on base and [353, 350, 350] MB on head. The medians were 351 → 350 MB (-1 MB).

The controls and model used matching production builds, staged row packs and camera URLs. The two default High views used 95 programs on this main.

## Checks and release

Review: Claude only (Sonnet); Grok unavailable (spending limit).

The original Sonnet review flagged the ground visible through the lobby glazing and the local Python environment. The cut now continues 0.25 m behind the glass. A separate paving junction exposed four green pixels in the 58 m daylight view. A continuous face 2 cm under the joints covers them. A regression follows the reported camera ray and fails when the backing is removed. The representative pixel changed from green (135, 146, 95) to paving (207, 189, 156). The Python environment was local to verification.

Full local Rust, pipeline, web and Worker tests passed. The production build generated 253 share entries. The full-board ground audit and a separate S6 audit used a 0.5 m step. S6 ground layers had 667 penetrating samples at 49 sites on High and 656 at 47 sites on Low. The largest penetration on either tier was 27 cm at the sidewalk near x 2493, z −2082, outside the patio. Section-level counts include streets, paths and landscaping beyond this patio. The final plaza-specific regression passed twenty trail-to-lobby ground samples and the oblique rays across the paving and the graded bank on High.

Rebased on the merged windows PR #931 and retained the mitred glazing and structural columns in ford-factory.ts. The new graded floor continues around the corner, and the light beside the parking entrance uses the drawn floor beneath it. The rebase, plaza furniture, paving and trees are the scope approved by the coordinator. The existing Sonnet review stands. The coordinator waived another review for these additions.

Run `pnpm data:bake`, rebuild `web/dist`, and redeploy the static assets. This feature uses the existing S6 data. It requires no upstream `pnpm data` run. The rail changes already on main retain their own data staging requirements.

The 0.6% crossfall, 4–5 m return banks, bed sizes and seat heights are estimates. The mapped wall is 54.8 m long. Across the five transects, the regression checks the drawn ground within 10 cm of its design elevation and a cross-plaza rise under 25 cm. The 3.4 m paving grid, 5.2 m tree heights and 1.8 m crown radii are estimates. The bench positions and species are illustrative.
