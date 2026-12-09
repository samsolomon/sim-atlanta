# Krog district PR 3 · Junction, Studioplex and SPX Alley

The Krog district worker owns branch `krog-district-studioplex`. Model revision `b963eb971` builds on main `8ead53979`. The lead owns the merge decision. [Photo evidence and estimates](../landmarks/krog-district-studioplex.md) · [Comparisons and repeatable camera URLs](../log/krog-district-studioplex/README.md)

All six mapped outlines and the eleven courtyard holes are preserved. Both tiers get the wall and roof colours, parking aisle and pedestrian surfaces. High uses the same wall and night-window batches for the porch and terraces, warehouse bays and balconies, townhouse storefronts and the five-level deck. The two #929 follow-ups close the Stove Works roof ends and bring the Butler entrance panels in front of the floor band.

## Matched production measurements

Values are main → branch. The default and board views use the desktop preset. Close checks use a 384 × 692 phone viewport, the High photographic comparisons use 1300 × 683, and the three Low east walks use the peak sampler. Both builds restaged S9 and Midtown and regenerated the baked packs before rendering.

| View | Draws | Triangles | Programs | Geometry MB | Post-GC heap MB |
| --- | ---: | ---: | ---: | ---: | ---: |
| Default High day | 197 → 197 | 3,881,376 → 3,881,192 | 95 → 95 | 209.2 → 209.2 | 342 → 342 |
| Default High night | 222 → 222 | 3,885,847 → 3,885,847 | 95 → 95 | 208.5 → 208.5 | 341 → 341 |
| High board day | 432 → 432 | 6,692,343 → 6,692,383 | 93 → 93 | 209 → 209 | 341 → 342 |
| High board night | 478 → 478 | 7,082,543 → 7,082,543 | 93 → 93 | 208.3 → 208.3 | 340 → 341 |
| Low Junction, 190 m day | 31 → 31 | 469,061 → 468,811 | 80 → 80 | 153.6 → 153.6 | 299 → 299 |
| Low Junction, 190 m night | 31 → 31 | 468,885 → 468,635 | 80 → 80 | 152.5 → 152.5 | 297 → 297 |
| High Junction, 190 m night, phone viewport | 54 → 54 | 1,630,301 → 1,635,271 | 95 → 95 | 237.7 → 238 | 376 → 376 |
| High district, 596 m night | 115 → 115 | 2,488,090 → 2,493,060 | 94 → 94 | 238.8 → 239.2 | 378 → 378 |
| High Junction, 190 m night | 53 → 53 | 1,630,298 → 1,635,268 | 94 → 94 | 238.2 → 238.5 | 377 → 377 |
| High lofts, 235 m night | 49 → 49 | 1,237,849 → 1,242,819 | 94 → 94 | 238.8 → 239.2 | 378 → 378 |
| High SPX Alley, 190 m night | 50 → 50 | 844,537 → 849,507 | 94 → 94 | 238.2 → 238.5 | 377 → 377 |
| High deck, 165 m night | 143 → 143 | 4,074,192 → 4,079,162 | 94 → 94 | 239.8 → 240.2 | 378 → 378 |

Three Low east walks peaked at 348, 348, 349 MB on main and 348, 348, 348 MB on this branch. The median changed by +0 MB. Three daylight Low district samples had post-GC medians of 299 → 299 MB. At 22:00 the same district view used 297 → 297 MB of heap and 152.5 → 152.5 MB of geometry.

The full change adds 4,970 High night triangles from the district camera. The High night board changes by +0 triangles. Each new finish adds zero upright triangles on Low. The local suite passed 20 Rust, 41 Python, 2,361 web and 10 Worker tests. The suite skipped two web tests. The build generated 253 static share entries. The PR records the final review and CI verdict. Deploy by running `pnpm data:bake`, rebuilding `web/dist` and redeploying the Worker assets. The existing source data suffice.

Final model `e6b3e7863` closes the west deck-to-loft link and extends Junction’s paving to the recessed glass. The final 22:00 district check recorded 115 draws, 2,493,060 triangles and 94 programs. The three Low walk peaks were 348, 348 and 349 MB on main and 348, 348 and 348 MB on the branch. [Final bridge view](../log/krog-district-studioplex/bridge.jpg) · [Final porch and district views](../log/krog-district-studioplex/README.md)
