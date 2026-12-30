# East S1 distant I-85 supports · 30 December 2026

Refs #1462. Branch `samsolomon/far-east-s1-portals` starts at `cb90292ff175525b63a1f687516384cbf27a2ae7` on the main-based near change. The coordinator owns the PR and Claude review after 11:00 Eastern. Regenerate the ground and transport fingerprints with `pnpm data:bake` and rebuild the web app. No strip pack or lane-table change.

## Scope and reference

See the [Armour Drive photo survey and near station audit](i85-straddle-bents.md#reference-check) for three February 2026 views, estimated dimensions and the night reference gap. The 15 distant portals follow the **accepted** near positions. Each uses a flat cap and two flat posts in the existing double-sided mass mesh. At the two three-column northbound stations the distant version keeps the two outer posts. A blocked edge at any other station stays empty. The apparent width of a flat post diminishes when seen edge-on. The coarse floor and the detailed road paint, trees and shadows still change at handover.

| Direction | Stations along the mapped axis in m | Rounded x in m |
|---|---|---|
| NB | 40, 80, 120, 169, 209, 249, 289, 318 | 1837, 1874, 1911, 1956, 1992, 2029, 2065, 2091 |
| SB | 40, 80, 120, 160, 200, 235, 275 | 2029, 1992, 1955, 1918, 1881, 1849, 1812 |

The cap heights come from the near support matrices in scene metres converted to NAVD88. The regression checks all 30 foot centres against near posts within 1 cm. Both bottom corners of each post sample the drawn far ground independently. A late rim update resamples all 60 corners against the new triangles. No lane footprints move. The distant version leaves zero of the 15 near stations unsupported.

## Price

The live East S1 far form is part of City. Its mass buffer grew from 538,098 to 542,958 bytes in the single-row draw. The extra 180 welded vertices cost 21 bytes each and 270 additional indices cost four bytes each. The retained source row uses 18 bytes per vertex plus indices, another 4,320 bytes. The row and its merged copy add 9,180 bytes together, excluding allocation slack and temporary build buffers. No separately fetched geometry, texture, program or draw was added. The original 3,349 deck triangles remain intact. Fifteen portals add 90.

City's [east walk budgets](../../web/src/core/perf-budget.json) limit geometry to 300 MiB High and 210 MiB Low, including peaks. Neither the walk nor the Low east-far entry sets a separate triangle, byte or draw limit for this mesh. The opening [strip selection limits](../../web/src/city/tiles/selection.ts) are 208 MiB (218,103,808 B), 5,500,000 triangles and 220 draws High, and 98 MiB (102,760,448 B), 1,500,000 and 220 Low. That ledger charges the strip and admitted near rows. The far City mesh lives outside it. Its ledger delta is zero. There is no need to cut any strip geometry or raise a ceiling. Both tiers have room at the sampled cameras. These are settled frame measurements, not a new whole-board peak sweep.

| View | Tier | Triangles before → after | Draws | Programs | Geometry MiB before and after |
|---|---|---:|---:|---:|---:|
| Sam day | High | 2,594,899 → 2,594,989 | 72 | 98 | 267.7 |
| Sam night | High | 2,602,564 → 2,602,654 | 87 | 98 | 267.7 |
| Same bearing at 1.7 km | High | 2,928,442 → 2,928,532 | 90 | 98 | 264.4 |
| North at 1.7 km | High | 3,499,166 → 3,499,256 | 134 | 98 | 254.6 |
| Sam day | Low | 616,908 → 616,998 | 36 | 83 | 166.8 |
| Sam night | Low | 616,520 → 616,610 | 35 | 83 | 166.8 |
| Same bearing at 1.7 km | Low | 819,184 → 819,274 | 49 | 83 | 165.1 |
| North at 1.7 km | Low | 855,349 → 855,439 | 84 | 83 | 163.2 |

## East S1 performance

I ran `PERF_ONLY=low-east-far,low-east-walk,high-east-walk pnpm test:perf` after baking each revision. Base `cb90292ff` and code head `79b19409f` passed with zero retries and zero late program compiles. The table shows base → head in MiB for memory. The walks end beyond S1. The Low all-far view keeps its distant mesh visible.

| View | Geometry end | Geometry peak | Heap after GC | Heap peak | Triangles | Calls | Programs | FPS |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Low east far | 139.9 → 139.9 | 139.9 → 139.9 | 352 → 353 | 353 → 353 | 1,750,650 → 1,750,740 | 420 → 421 | 83 → 83 | 58.8 → 57.6 |
| Low east walk | 187.2 → 187.2 | 187.6 → 187.6 | 340 → 340 | 348 → 346 | 410,132 → 410,132 | 31 → 31 | 82 → 82 | 59.1 → 59.3 |
| High east walk | 283.4 → 283.4 | 285.6 → 285.6 | 431 → 430 | 436 → 437 | 3,151,031 → 3,151,031 | 85 → 85 | 97 → 97 | 58.6 → 58.7 |

The smaller Low margins across the two cases were 22.4 MiB of peak geometry, 17 MiB after GC and 47 MiB of peak heap. The Low all-far sample reported one more whole-scene call. Its source is unconfirmed. The portals append triangles to the same indexed bridge geometry, which merges into the existing mass mesh without a new material or group. Calls matched in the fixed camera comparisons above.

## Reproduction

[All 28 WebPs](../log/far-east-s1-portals/) were checked at full size (1120 × 700, 1,759,026 bytes combined). Day is 14:00 and night 22:00 Eastern, 29 December 2026. At `1800,-6370,60,55,500` the deck hides most of the columns from above. The original [day comparison before shade tuning](../log/far-east-s1-portals/after-high-14.webp) shows little change. The additional day samples used `1800,-6370,60,55,1700` and `1750,-6010,0,53,1700`.

Start with the side camera `2050,-6400,0,75,400` at [14:00 before](../log/far-east-s1-portals/side-high-14-before.webp) and [after](../log/far-east-s1-portals/side-high-14-after.webp). These development frames catch the far row before streaming brings in the near street. Low and the 22:00 frames are alongside. At this oblique angle some one-pixel columns become intermittent near the left edge.

The near boxes receive deck shadows. The merged far draw does not. Both use `PAL.concreteDark`. Only sheltered far posts carry a static vertex tint. Caps and exposed outer NB posts use the unmodified concrete colour. At seven fixed column patches on the daylight High inward pair, mean displayed RGB changed from (144,132,120) to (76,73,83), against (75,73,80) near. This is an approximation for other sun angles. At the 80 m NB station the cap and post now need distinct colours at their shared corner. This adds one vertex over the earlier tinted-cap version, 21 bytes merged and 18 retained. Compare the night [far](../log/far-east-s1-portals/night-high-1-far.webp) and [near](../log/far-east-s1-portals/night-high-2-near.webp) pair.

For the inward sequence, move from the west to `1845,-6388.45,48,84,98` in development with the tilt limit relaxed. Compare [far](../log/far-east-s1-portals/in-high-1-far.webp) with [near](../log/far-east-s1-portals/in-high-2-near.webp) as the row mounts. For the outward sequence the normal westward move kept the near row resident. Use the diagnostic `eastcap=1` setting, start at `1845,-6385,48,84,98`, move toward S2 to evict S1, then immediately revisit the same camera before the near row rebuilds. Compare [near](../log/far-east-s1-portals/out-high-1-near.webp) with [far](../log/far-east-s1-portals/out-high-2-far.webp). These are paired frames across the change of residency. The camera log confirmed 47 near instances or the far row on each side. The corresponding Low frames use the same file names with `low`.

I sampled the foreground cap at pixels x 500–579 and y 90–98 inclusive in the inward WebPs. At 14:00 the High mean RGB moved from (42,43,62) on the previous far cap to (134,123,113) against (136,125,114) near. Low moved from (49,49,67) to (142,132,119) against (142,131,119) near. At 22:00 the same patch read (0,1,43) far and (1,1,44) near on High, (0,1,46) far and (1,0,46) near on Low. Compare the [Low far](../log/far-east-s1-portals/in-low-1-far.webp) and [Low near](../log/far-east-s1-portals/in-low-2-near.webp) caps and the [night far](../log/far-east-s1-portals/night-low-1-far.webp) and [night near](../log/far-east-s1-portals/night-low-2-near.webp) pair.

The East S1 recovery test checks that the row loader supplies a ground function. Temporarily removing the third argument from the loader produced one failure and 40 passes in east-far.test.ts. The recovered module received undefined. Restoring the argument passed all 41.

Focused checks cover East far, rim, transport, piers, I-85 bents and viaduct. Providing the pinned strip root enables the real rim test, for 72 passing tests. The full web suite skips that optional check without a pin. The GA 400 lane test exists only on the separate strip branch.

## Build log

30 December 2026. Looking straight down the road hid the reason the supports vanished. At 500 m City was drawing an entirely different deck from the one it built up close. We carried all 15 near stations into the distant model with three flat rectangles each. Watching the row change under the bridge now shows the columns picking up depth and shadow as the detailed road arrives. The cost was 90 triangles and no extra draw.
