# GA 13 at the Buckhead strip edges · 30 December 2026

Refs #1309, #1244. GA 13 helper, `samsolomon/opening-ga13-join`, [draft #1498](https://github.com/samsolomon/sim-atlanta/pull/1498). The road integrator picked up `7e98ef7a0` as `d3c26cbe9`, `5ce8192c8` as `e58a5d533` and `dcec3f7cd` as `a0f8297de` on `samsolomon/opening-road-joins`. Keep the strip switch off. The integrated bake, pin, web rebuild and lead review are outstanding.

## What the meshes cover

High uses the survey and kit export from `1f8325d22`. The protected southern rim reaches 259.00 m at x 2185. The southbound shoulder at x 2189.175 and its fascia needed two 25 mm steps to clear that rim by 50 mm. A single step left the interpolated tread 3.6 mm short. Main already includes the bank from `e9236b49a` and extends its bounds. Keep the newer ground table.

The plain packet follows both directions from z −6500 to Sidney Marcus. It replaces the old Lindbergh-only packet. Both tiers use it when detail is absent. The centre of the northbound road lands on a square corner. Code 18 carries that interior vertex through the three-lane shader. All other lane marks use the I-85 kit. The dashes repeat every 12 m. Lane tapers, the bisected median shoulder and the chords between surveyed rows are estimates. The CSV has 337 measured rows and 24 interpolated rows. The plain surface is within 0.27 m of the fitted tread plus kit lift along both axes in the 2 m check. Lindbergh keeps nine posts, sides and soffits. The other plain spans have top surfaces only. High has the detailed structures.

## Cost against road core 7c9445ec7

| Square | Plain triangles | Extra far ground triangles | Deepest coarse cut (m) | High detail triangles | High detail vertices added |
| --- | ---: | ---: | ---: | ---: | ---: |
| 0/40/31 | 3 | 0 | 0 | 64 | 104 |
| 0/41/31 | 71 | 0 | 3.10 | 2,940 | 4,460 |
| 0/41/30 | 132 | 0 | 0.025 | 870 | 1,313 |
| 0/42/30 | 42 | 26 | 3.95 | 1,269 | 2,168 |
| Total | 248 | 26 | | 5,143 | 8,045 |

GA 13 alone adds 496 vertices to the road pool (44,459 to 44,955) and 744 indices to each of the near and far lists. That is 26,784 B in the road reservation on either tier. The 13 terrain nodes add 327 B including alignment. Low uses 248 road triangles and 26 extra terrain triangles. High uses the same distant geometry and replaces the plain portion in each covered square with its detailed mesh. The largest combined High mesh has 61,514 vertices. No new draw or texture is required.

The road integrator priced the combined Low change at 773 triangles. The ends add 152, I-85 adds 472, the guard saves 154, GA 13 adds 274 and the links add 29. This is 141 over the available allowance. The separate Low paint trial saves 528, leaving 387. Compare the [full marks study](../log/opening-ga13/full-low-day.jpg) on the earlier `59c66609` bake before the nine northern samples with the [paint trial](../log/opening-ga13/join-low-day.jpg) on the integrated bake. The lead owns that decision. No ceiling increase or reserve has been assumed.

The original ground pass added 376 nodes because two samples at (3005.65, −7491.13) had insufficient weight on movable nodes. The integrator's sparse pass in `754d59f48` refines only those cells, then solves all heights. Four new nodes replace 376 for this cut, saving 744 triangles. The identical sharp and coarse intersection check passes, including the bare western square. The [eight-triangle study](../log/opening-ga13/short-low-day.jpg) stops visibly at Piedmont.

At Sidney Marcus, the coarse triangulation also bridged a slope below the road end. In both transitions to the second pass of `strip_road.cut`, retain `ga13_terminal(x, z, cols)` before lowering the ground. This adds nine vertices, 18 triangles and 227 B. Comparing emitted packets `59c66609` and `bc54a677` at 41 evenly spaced points across each carriageway, the largest gap fell from 4.162 to 0.936 m. The sharp ground gives 0.925 m. The final coarse centre gaps are 0.161 and 0.492 m. The road still stands above the ground at both outer edges.

## City comparisons

Each pair shows the original strip `9972984e` on the left and the integrated roads `bc54a677` from `b45a67146` on the right. These are whole-road comparisons, including I-85 and the compact links. Low has the camera-only lane paint trial enabled on the right. The camera test used 1600 × 1000, east enabled, clear weather, 8 January 2027 at 14:04 and 21:11 Eastern. Each view settled with no missed or failed loads.

| Target and camera | Low day | Low night | High day | High night |
| --- | --- | --- | --- | --- |
| South edge `2200,-6500,22,47,480` | [low day](../log/opening-ga13/join-low-day.jpg) | [low night](../log/opening-ga13/join-low-night.jpg) | [high day](../log/opening-ga13/join-high-day.jpg) | [high night](../log/opening-ga13/join-high-night.jpg) |
| Lindbergh `2970,-7425,340,49,330` | [low day](../log/opening-ga13/bridge-low-day.jpg) | [low night](../log/opening-ga13/bridge-low-night.jpg) | [high day](../log/opening-ga13/bridge-high-day.jpg) | [high night](../log/opening-ga13/bridge-high-night.jpg) |
| Sidney Marcus `3260,-7780,39,49,320` | [low day](../log/opening-ga13/north-low-day.jpg) | [low night](../log/opening-ga13/north-low-night.jpg) | [high day](../log/opening-ga13/north-high-day.jpg) | [high night](../log/opening-ga13/north-high-night.jpg) |

The settled Low ledger grew by 245 triangles at all three views with the paint trial. High grew by 773 at the south edge, 5,918 at Lindbergh and 2,912 at Sidney Marcus. These are whole-scene differences at the listed cameras. The 274-triangle GA 13 cost above is the isolated distant geometry.

The south camera releases all detail squares, which exercises the explicit continuation. The S1 approach immediately south of the seam still has a grass notch and wider dashes. The S1 owner needs to check that side. At Sidney Marcus the crisp road meets a softer painted junction. Night markings are faint.

## Regeneration and integration

Use the integration branch for shared dependencies. In `pipeline/prototypes/ga400`, run `ga13.py ARCHIVE` for the survey and `ga13_plain.py` for the plain packet. For High use `ga13.py study WORLD input.json`, the kit study with `GA400_MAINLINE=ga13`, then `ga13.py piers kit-piers.json piers.json` and `mainline_pack.py kit-low.json piers.json input.json ga13`. Finish with `ga13.py seat` to correct the protected rim. The High packet here uses the existing export. Run the study again on the final ground.

The integrator’s `ea13c8e64` appends the GA 13 High mesh before I-85 and the mainline in `addHighways`. Merge plain indices with per-square offsets and concatenate both clean lists before paint removal. Pass both road forms to the seating and clearance checks. Include 0/40/31 even without a mainline prefix. Both ramp links use I-85 shoulders. The ramp helper confirmed neither ties to GA 13.

The old outer image keeps GA 13 paint underneath I-85. Copying from that sheet alone would put the same paint back. With `bc241bc41`, supply `--ramp-links` to the strip bake so `cleanByWay` is applied before drawing all three sheets. Preserve the original grade during masking as in `ac7a6ea43`. On the pinned Overture 2026-11-18.0 archive the seven feature masks removed 22 intervals totalling 3,426.31 m inside the strip. All 7,684 other records matched the original input exactly. The two ramp masks apply to fallback only.

Fourteen focused GA 13 tests passed with the shared kit, plus three GA 13 ground tests. On the emitted triangles in `bc54a677`, all 108 High post corners extend at least 0.591 m into sharp ground. The 36 plain corners extend at least 1.146 m into sharp and 2.188 m into coarse ground. Pairing High posts with coarse terrain would report a 1.636 m gap near (2287, −6570), a combination the runtime never draws. Recheck rail clearance and the shared budget on the final opening bake before enabling it.
