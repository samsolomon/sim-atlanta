# Buckhead rail integration · 29 December 2026

Refs #1309. Track owner on `samsolomon/buckhead-rail-integration`. The current local join combines main `cafa2cc26`, Red contract `129b5127c`, Canterbury `0a198049f` and Gold with Norfolk Southern `185d15f05` at `cb85ff056`.

The [join test](../../web/src/city/tiles/buckhead-join.test.ts) compares opposite triangle edges after float32 rounding at z −9372. The worst Gold running surface mismatch was 0 m across twelve Low and High endpoints per tier and four far endpoints. Each span occurred once on either side. The [route sweep](../../web/src/city/route-interval.test.ts) advanced six cars at one metre intervals in both directions on staged Gold paths. Every car crossed in sequence within 1 mm of its signed track in x. Both tiers passed the Canterbury envelope sweeps for both routes. All 40 tests in the join, Canterbury, Gold, NS and route interval suites passed, as did the web type check.

Check the transition from vertical formation sides to inset girder webs against bake 2. The join test compares the rails and ballast only. Red still needs its northern mesh. The mounted City replay, matched still and Follow checks await the North Line integration. The staged sweep tests path placement independently of renderer admission.

The switch returns add 332 triangles per view with near Canterbury on either tier. The [bores and Canterbury totals](buckhead-bores.md) already include that charge at 4,140 Low and 11,958 High. Far remains 404 on both tiers. The return feet passed the sloped study surface check from z −8640 to −8750. Repeat that check on the integrated bake when available.

Use this Gold head for the 16:00 join check and paired day and night City views on both tiers. It includes the full skewed abutment footprint check and outward winding on both southern abutments.

## High freight candidate

The 16:00 integration takes the continuous freight line from `d43d08a79` and the seated common deck from `69219127c` at `ebaf32f94`. High draws the two continuous Norfolk Southern tracks in the North Line mesh. The 9,000 triangle reservation costs 864,000 bytes for CPU and GPU buffers together with no added draws, programs or textures. The active sleeper range changes with the target, independently of the R16 suffix. Footings use the staged coarse triangles, full near road indices before upload, and a 2.2 m reserve around each passenger alignment. Recheck on sharp ground and bake 2. Low still waits for the paint recipient. Leave the optional paint switch off for bake 2.

At z −6500, freight east and west have ballast tops at 257.1636 and 257.1834 m NAVD88. The 4.76 m x separation is measured on the fixed z plane. The closest Red/Gold centre is 28.21 m east and its bed is 2.4764 m higher. Each continuation inherits its own R16 section. Freight uses 3.6 m ballast and a 0.20 m rail lift, while the passenger kit uses 3.2 m and 0.07 m. Both use 1.435 m gauge.

The High R16 mesh check caught a 35.89 mm gap at the western cut. The archived triangles run along the other diagonal there. The first point of each chain now carries the R16 crest at full precision, including the 0.12 m ballast lift. All twelve rail and ballast endpoints match exactly in float32. With all possible supports admitted, the indexed High draw uses 64,165 vertices including the sleeper slots. Keep the 65,535 vertex limit in mind before adding other spans. The test covers target changes and both R16 ownership states. A mounted City replay remains separate.

[29 December whole-route plan](../log/buckhead-rail-integration/route-20261229.svg) · [Traffic PR 7 crossing levels and road pack hashes](rail-traffic-pr7.md)

The 16:42 verification used `b50f8ada1` with the Low crest fit from `858b3fd04` staged behind the paint gate. All 125 tests across 11 suites passed. TypeScript and the strip-off build passed with Atlantic rollback selected, 36 outputs and zero leaks. The local build lacks release assets and is for verification only. The two afternoon suite tickets reached Vitest after 21 min 15 s and 29 min 34 s. The final Low fit, mounted terrain and City captures remain to check with the matching pins.

## Pinned bore and switch mount · 29 December

Integrated the fitted returns from `5f803a934` and the station adapter from `41e77ca20`. The North Line mesh now draws the bores and Canterbury in the same material. A 404-triangle far form remains on both tiers. Near forms replace those indices when their terrain is published and their reservation fits. The near buffer leaves on reclaim, R16 ownership or overview. The R16 mesh and the moving yard keep their identity. The High near geometry needs 32-bit indices.

The direct geometry test on bake 2 road pin `9972984e`, look `a99724ae`, measured 4,382 Low and 12,200 High triangles with both pieces near. Those totals include the extra 242 fitted return triangles. The far reservation is 38,784 bytes. Allowing every freight support, the replacement buffer costs an additional 1,876,998 bytes Low or 4,786,578 High across CPU and GPU. The geometry uses the existing draw and material. Actual City counters await capture.

The focused run passed the terrain counts, both published berth directions, Canterbury clearance and TypeScript. Its two hood assertions included wall and roof vertices on the same plane. The revised test limits the check to rail and ballast elevations. The phone hold interrupted the queue before its rerun. Repeat the seven suites including `north-detail.test.ts`, then refresh local grade and bake in order and check the strip-off build and mounted City against the pinned packet. The new station adapter is present for the berth checks. Station rendering and the train and Follow extension are still pending.

## Far ribbon at the R16 return · 29 December

On `samsolomon/buckhead-far-chord` the open ribbon merges survey spans up to 70 m instead of 50 m. Both endpoints, the switch, the near meshes and the 0.22 m lateral and 0.12 m vertical limits stay fixed. Individual survey spans can already exceed 70 m. The signed rings give 58 triangles at the bores and 332 through Canterbury on either tier. The shared ticket adds 390 triangles and 37,440 bytes with no additional draw, program or texture. This supersedes the 404-triangle estimate above.

At road pin `9972984e`, the separate Low road index change on `samsolomon/low-road-index` would save 125,652 bytes. Together the changes project a net decrease of 88,212 bytes, leaving 85,948 bytes west after reserve. Verify the matched return after the phone gate. Compare both mouths on the parent and candidate at identical daylight cameras with the far form active, then run the focused geometry suites and strip-off check.
