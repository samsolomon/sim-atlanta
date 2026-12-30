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

## Review offset and open City checks · 30 December

Rail 6 includes the [Low road index offset](low-road-index.md) from a97e7143b. At pin `9972984e` the smaller working index saves 125,652 bytes against the full allocation. Subtract the 37,440-byte far approach for a net saving of 88,212 bytes. The pinned north-detail test compares the two road tickets and checks that the difference covers the approach. This is a reservation calculation. The combined Low returns and context restore still need a City replay on the opening pin.

**First mounting work on 31 December, still open.** Use the strip-enabled camera build with `/?view=city&clean&q=low&t=2027-01-08T14:00:00-05:00&cam=2270,-8250,0,55,300`. Repeat with `q=high` and at full night `t=2027-01-08T22:00:00-05:00` on both tiers. Save matched captures with the actual pin and commit.

| Site | cam | Check |
|---|---|---|
| Lindbergh bores | 2270,-8250,0,55,300 | Both hood backs, ballast gaps and far swap |
| Canterbury split | 2840,-9000,0,55,300 | Switch feet, join rings and exposed ends |
| GA 400 freight | 2800,-9825,0,55,300 | High support contact, sleepers and deck clearance. Record Low coverage separately |
| R16 seam | 1400,-6500,0,55,250 | Both ownership states, track gaps and cut-offs |

Also check the #1477 formation returns outside the switches, especially z −8410 to −8510. End-only terrain samples may leave daylight between rings. Request `&dev&mindist=60&cam=2435,-8460,45,75,60` on the dev server and record the effective tilt after clamping. Inspect both tiers and compare the 50 m and 70 m far forms at both mouths. No visual sign-off yet.
