# Krog district PR 3 · Junction, Studioplex and SPX Alley

The Krog district worker owns branch `krog-district-studioplex`. Model revision `d342aacd9` builds on main `26ba92e23`. The lead owns the merge decision. [Photo evidence and estimates](../landmarks/krog-district-studioplex.md) · [Comparisons and repeatable camera URLs](../log/krog-district-studioplex/README.md)

All six mapped outlines and the eleven courtyard holes are preserved. Both tiers get the wall and roof colours, parking aisle and pedestrian surfaces. High uses the same wall and night-window batches for the porch and terraces, warehouse bays and balconies, townhouse storefronts and the five-level deck. The two #929 follow-ups close the Stove Works roof ends and bring the Butler entrance panels in front of the floor band.

## Matched production measurements

Values are main → branch. The default and board views use the desktop preset. Close checks use a 384 × 692 phone viewport, the High photographic comparisons use 1300 × 683, and the three Low east walks use the peak sampler. Both builds restaged S9 and Midtown and regenerated the baked packs before rendering.

| View | Draws | Triangles | Programs | Geometry MB | Post-GC heap MB |
| --- | ---: | ---: | ---: | ---: | ---: |
| Default High day | 197 → 197 | 3,881,376 → 3,881,192 | 95 → 95 | 209.2 → 209.2 | 342 → 342 |
| Default High night | 222 → 222 | 3,885,847 → 3,885,847 | 95 → 95 | 208.5 → 208.5 | 341 → 341 |
| High board day | 432 → 432 | 6,692,383 → 6,692,383 | 93 → 93 | 209 → 209 | 342 → 341 |
| High board night | 478 → 478 | 7,082,543 → 7,082,543 | 93 → 93 | 208.3 → 208.3 | 341 → 340 |
| Low Junction, 190 m day | 31 → 31 | 482,381 → 482,131 | 80 → 80 | 153.6 → 153.6 | 299 → 299 |
| Low Junction, 190 m night | 31 → 31 | 482,205 → 481,955 | 80 → 80 | 152.5 → 152.5 | 297 → 297 |
| High Junction, 190 m night, phone viewport | 54 → 54 | 1,630,301 → 1,635,365 | 95 → 95 | 237.7 → 238 | 376 → 376 |
| High district, 596 m day | 100 → 100 | 2,464,813 → 2,469,877 | 94 → 94 | 239.9 → 240.3 | 379 → 379 |
| High district, 596 m night | 115 → 115 | 2,488,090 → 2,493,154 | 94 → 94 | 238.8 → 239.2 | 378 → 378 |
| High SPX Alley, 190 m day | 145 → 145 | 4,672,468 → 4,677,532 | 94 → 94 | 241.4 → 241.7 | 380 → 380 |
| High SPX Alley, 190 m night | 161 → 161 | 4,689,113 → 4,694,177 | 94 → 94 | 240.3 → 240.6 | 379 → 380 |

[PR #932](https://github.com/samsolomon/sim-atlanta/pull/932) records the paired Low east-walk peaks. Median daytime Low district heap was 299 → 299 MB.

Night revision `d342aacd9` adds 5,064 High triangles from the district camera. New upright detail is High only. The [district](../log/krog-district-studioplex/district.jpg) and [SPX storefront](../log/krog-district-studioplex/shopfronts.jpg) stills compare against main at the same two times. Individual occupied suites are estimated. The 15 skylight faces that previously emitted warm light now use the ordinary roof surface batch. The updated district comparison shows the corrected roof and the lit windows behind the courtyard frame. Claude Sonnet's previous minor finding concerned warm slivers between the residential bays. This update masks the front wall behind those bays. The rear and end walls keep their residential windows. The lead waived another review for this lighting and masking change.

Full local tests passed (20 Rust, 41 Python, 2,363 web, 10 Worker, two web skips). The build generated 253 static share entries. The lead owns the merge decision. Deploy with `pnpm data:bake`, a rebuild of `web/dist` and a Worker asset redeploy. No source data download is needed.
