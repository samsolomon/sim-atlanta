# How far should a parapet run?

Refs #1244. [Matched City views](pairs.jpg) · [base digests](before.json) · [candidate digests](after.json) · [13-board cross-check](boards.json)

A lane probe can reach a road on the other side of a narrow gap. That used to end the guard even where the two decks could not share pavement. The kit now checks both ends of each segment against the neighboring lane edges and their shoulder widths, allowing for 2 cm of tread overlap. A fitted or explicitly fused viaduct keeps its own shared surface rules.

The following deltas are from the downtown and south-band transport study against fc41c6239. Each row identifies the new wall material by its approximate plan bounds in City metres. Side 0 is the inner edge and side 1 is the outer edge. Lengths are estimates from the added footprint area divided by the 0.28 m wall thickness. Low and High agree.

| View | Ribbon | Side | x limits | z limits | Added m | Neighbor |
|---|---:|---:|---:|---:|---:|---:|
| I-20 |39160885|1|−129.7…−126.8|870.6…872.0|3.00|38964629|
| North |1450813223|1|123.3…123.7|−1273.3…−1271.3|1.89|1450813225|
| North |1450813223|0|115.8…116.2|−1288.4…−1284.3|4.10|435407240|
| North |1450813223|1|123.7…124.5|−1291.6…−1279.1|12.41|1450813225|
| North |1450813225|0|124.0…126.4|−1293.5…−1279.9|13.73|1450813223|
| North |435407240|0|115.6…115.9|−1288.0…−1285.1|2.99|1450813223|
| North |435407240|0|115.4…115.7|−1266.1…−1264.1|1.98|1450813223|
| South |755543580|1|556.7…559.4|587.4…589.9|3.27|44698161|
| South |44698161|0|557.2…559.2|587.1…587.8|1.99|755543580|

On I-20 the one-lane ramp reaches the two-lane section at its end. The next section's lane used to open the parapet about three metres early. The new wall meets the next cross-section at its boundary. North, the side-by-side ramps gain guards between their separate slabs. South, the guards start closer to the point where the two ramps part. A plan check of the unrounded station strips against the two travel polygons in each row found zero added intersection area. The nearest North separation was about 0.10 m. The I-20 endpoint touches its neighbor. This checks model geometry only.

The fresh study records downtown wall runs increasing from 199 to 200 in both tiers. Deck and embedded rail triangles rise by 60 from 74,971 Low and 75,037 High. I-20 retains 104 Low and 100 High wall runs with the end of one run extended, at 28,370 and 28,190 triangles respectively. The owner snapshot, paint operations and pier matrices match. Mesh and wall digests change on both boards in both tiers. No new materials, textures, draw groups or programs.

## All-board check

Rebuilding the 13 boards in the ramp landings audit with their landings applied found three more guard extensions in Sweet Auburn. The viaduct carries adjacent ways on a common fitted surface. An early version put guards inside that surface. Keeping its shared edges leaves these three changes on the separate ramps. Lengths here use the wall log rounded to 0.1 m. The nearest of the paired lane edges is 0.56 m from the added lines.

| View | Ribbon | Side | x limits | z limits | Added m | Neighbor |
|---|---:|---:|---:|---:|---:|---:|
| Sweet Auburn |38970423|0|1180.6…1182.9|−308.1…−300.8|7.65|39169024|
| Sweet Auburn |39169024|0|1198.5…1200.4|−348.9…−334.9|14.13|39169049|
| Sweet Auburn |39169024|1|1181.9…1182.8|−309.0…−300.8|8.25|38970423|

For this wider check, use the board list and preparation from `ramp-landings-audit.test.ts`, then apply ramp landings, collect the transport group, pier instances and paint operations in board order and record `__wallRuns` separately. The board report uses SHA-256 of compact JSON for each wall log. All 26 paint and pier comparisons match. Only downtown, south-band and Sweet Auburn differ in mesh and wall log. The Midtown merges match in both tiers, including a visual check at `81,-2409,0,55,300`. The camera pairs include normal render noise and moving traffic.

## Reproduce

Use identical staged inputs for the base and head. Run the same `web/scripts/tiles/roads/legacy.study.ts` harness in both checkouts, copying just that test to the base. From each web directory run `ROAD_CONTROL=1 ROAD_PARITY=/tmp/road-BASE.json pnpm exec vitest run --config scripts/tiles/roads/config.ts` with a distinct output name. Diff each component separately. Without ROAD_CONTROL the test compares against the specified file. Never use two runs on the same revision as evidence of cross-revision parity.

Run `pnpm data:bake` and rebuild after terrain changes. With the matching bake, use `?view=city&dev&clean&perf=1&stream=0&open=board&slice=0&q=low&t=2026-12-14T14:00:00-05:00&speed=0&cam=-138,1018,24,34,150`. Repeat with high and at 22:00. Show the full board, wait for prewarm and hide the HUD. In the dev console use `__setView(24,34,150,x,z,zoom)` at 1280 × 720.

| Site | x | z | Zoom |
|---|---:|---:|---:|
| I-20 |−128|871|3|
| North |121|−1279|1.4|
| South |558|588|3|
| Sweet Auburn |1190|−325|1.25|
