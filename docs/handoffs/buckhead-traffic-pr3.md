# Buckhead traffic slots · 29 December 2026

Refs #1309, #1244. Traffic foundation owns `samsolomon/traffic-pr3` from `82d834c36`. The coordinator handles review and publication. Independent of the first two branches. Rebuild the app with the [existing strip pin](strip-repin.md). No new bake of the strip, feed or server calls. PR 4 supplies the first road plans.

## Allocation

The bridge holds optional Midtown and Connector plans. Each layer finishes its existing allocation and paint deal before appending strip slots in its own meshes. The strip uses independent seeds and the [plan's estimated ratios](../plans/buckhead-traffic-people.md), stable across row loads. Flow is a reported corridor AADT times an inferred direction and lane share. Positions and paint are illustrative. Strip slots skip electric substitutions. Pickups and semis already have a single traffic geometry.

Pass the PR 2 height accessor through the plan's height and revision callbacks. A revision change invalidates the lane profiles. The 80 m fade ends 800 m from the target on Low and 1,200 m on High. Trucks ignore that limit. The body switch uses distance to the camera itself.

## Stills gate

**High changes to the Low body past 450 m from the camera and returns at 400 m or closer.** Each slot keeps its current body in between. Low has no switch. The same thresholds apply across the strip.

At 2×, compare the [frame before](../log/buckhead-traffic-pr3/2x-450-before.webp) at 449.959 m with the [frame after](../log/buckhead-traffic-pr3/2x-450-after.webp) at 450.041 m. The white sedan keeps its overall shape and colour, but I can see a small change at the rear lamp and glass edge. The visual gate needs the coordinator's judgment. This High daytime test placed a single moving strip slot on the Connector for visibility. The car travelled at 10 m/s for one 60 Hz step, without braking. Camera and lighting stayed fixed at bearing 35°, tilt 40°, clear at 14:00 Atlanta time on 20 November. The 1600 × 1000 desktop window produced 3200 × 2000 frames. Studio report `buckhead-traffic-pr3-450` includes full frames and the harness.

The earlier 500 m trial also showed small detail changes at [1× before](../log/buckhead-traffic-pr3/1x-500-before.webp) and [after](../log/buckhead-traffic-pr3/1x-500-after.webp), and [2× before](../log/buckhead-traffic-pr3/2x-500-before.webp) and [after](../log/buckhead-traffic-pr3/2x-500-after.webp). Studio report `buckhead-traffic-pr3-500` includes the same-pose controls.

The [native-size crops](../log/buckhead-traffic-pr3/) are 640 × 140. Full 2560 × 1440 PNGs, camera log and temporary capture harness are in Studio report `buckhead-traffic-pr3-82d834c36`. High City, DPR 1, clear, clock paused on 20 November 2026 at 14:00 and 23:00 Atlanta time. Bearing 75°, tilt 35°, sedan at (59.781, −38.575, −2726.609) on the Connector. The camera-test fixture holds a sedan, compact SUV, hatchback and box truck in the same poses and paint, swapping only the body geometry. The actual lamp material uses darkness 0 and 1. These stills test detail changes. They do not test moving strip cars, surface contact, light pool capacity, timings or a phone.

| Camera | Day High | Day Low | Night High | Night Low |
|---|---|---|---|---|
| 400 m | [day-high](../log/buckhead-traffic-pr3/day-400-high.webp) | [day-low](../log/buckhead-traffic-pr3/day-400-low.webp) | [night-high](../log/buckhead-traffic-pr3/night-400-high.webp) | [night-low](../log/buckhead-traffic-pr3/night-400-low.webp) |
| 500 m | [day-high](../log/buckhead-traffic-pr3/day-500-high.webp) | [day-low](../log/buckhead-traffic-pr3/day-500-low.webp) | [night-high](../log/buckhead-traffic-pr3/night-500-high.webp) | [night-low](../log/buckhead-traffic-pr3/night-500-low.webp) |
| 600 m | [day-high](../log/buckhead-traffic-pr3/day-600-high.webp) | [day-low](../log/buckhead-traffic-pr3/day-600-low.webp) | [night-high](../log/buckhead-traffic-pr3/night-600-high.webp) | [night-low](../log/buckhead-traffic-pr3/night-600-low.webp) |
| 800 m | [day-high](../log/buckhead-traffic-pr3/day-800-high.webp) | [day-low](../log/buckhead-traffic-pr3/day-800-low.webp) | [night-high](../log/buckhead-traffic-pr3/night-800-high.webp) | [night-low](../log/buckhead-traffic-pr3/night-800-low.webp) |
| 1000 m | [day-high](../log/buckhead-traffic-pr3/day-1000-high.webp) | [day-low](../log/buckhead-traffic-pr3/day-1000-low.webp) | [night-high](../log/buckhead-traffic-pr3/night-1000-high.webp) | [night-low](../log/buckhead-traffic-pr3/night-1000-low.webp) |
| 1200 m | [day-high](../log/buckhead-traffic-pr3/day-1200-high.webp) | [day-low](../log/buckhead-traffic-pr3/day-1200-low.webp) | [night-high](../log/buckhead-traffic-pr3/night-1200-high.webp) | [night-low](../log/buckhead-traffic-pr3/night-1200-low.webp) |
| 1500 m | [day-high](../log/buckhead-traffic-pr3/day-1500-high.webp) | [day-low](../log/buckhead-traffic-pr3/day-1500-low.webp) | [night-high](../log/buckhead-traffic-pr3/night-1500-high.webp) | [night-low](../log/buckhead-traffic-pr3/night-1500-low.webp) |

## Revised price

**Every estimate fits 72,000 High triangles.** Phipps has just 157 left. At 500 m it exceeded the target by 1,590. Parking and density are unchanged. Check actual counts before launch.

| View | Target x, z | High bodies | Low bodies | People | Parked | Estimated High triangles | Margin |
|---|---|---:|---:|---:|---:|---:|---:|
| Join | −62, −6500 | 4 | 2 | 0 | 0 | 9,286 | 62,714 |
| Lindbergh | 2031, −7615 | 7 | 31 | 100 | 0 | 44,383 | 27,617 |
| Buckhead | 2206, −10448 | 10 | 28 | 100 | 0 | 49,624 | 22,376 |
| Lenox | 2611, −10468 | 7 | 21 | 100 | 12 | 69,713 | 2,287 |
| Phipps | 2690, −11020 | 8 | 21 | 100 | 12 | 71,843 | 157 |
| GA 400 mid-strip | 2970, −9000 | 8 | 25 | 20 | 0 | 30,135 | 41,865 |

These are estimates for the combined plan. I held its per-view moving counts fixed. To split them by detail I sampled PR 1's matched lines every 5 m or less inside the 1,200 m target radius. Weight each sample by represented length × daily flow × sampling ratio ÷ speed. Halve two-way volumes on separated carriageways. Use 8% and 9 m/s on arterials, 4% and 18 m/s on freeways. For each target use the highest weighted share within 450 m of the eye at tilt 53°, orbit 150, 300 or 540 m and bearings every 45°. Round the High count up, including the entire hysteresis band. This assumes level ground and no occlusion. A moving High body averages 2,130 triangles, a Low body 383, a parked High car 2,430 and a person 176. Actual standalone pickups, semis, distant trucks, missing roads and the malls' own parking can change the result.

### Street ledger

| Tier and state | Triangles | Draws | Bytes |
|---|---:|---:|---:|
| Low at join | 4,000 | 5 | 1,048,576 |
| Low before sharp admission | 15,000 | 12 | 1,048,576 |
| Of that Low allowance, 36 arterial cars if all drawn | 13,788 | ≤6 | 376,560–388,656 |
| High at join | 18,000 | 10 | 2,097,152 |
| High before sharp admission | 72,000 | 40 | 2,097,152 |

The 36-car row is a strip-wide stress estimate, included once. Six distinct Low Midtown bodies can share existing draws. Profiles for the six named roads require about 370,512 bytes including per-part padding and vertex heights. Each slot needs 84 bytes per CPU or GPU copy for matrix, paint, brake and fade. That adds 6,048 bytes, or up to 18,144 with capacity repeated across all three SUV batches. These numbers exclude JS objects, geometry and the path file. The 800 m Low fade limits simultaneous visibility. At the join the plan expects two Low cars, about 766 triangles. The largest combined Low view remains Phipps at 14,544, leaving 456 triangles.

With no courses the bridge charges zero. Once routes are supplied, the `street` charge upgrades before sharp admission and drops back at reclaim. The High reservation falls from 110,000 to 72,000. Draw allowances stay at 40 and 12 pending a census with real routes. Retry probes for R16 and committed east S2 include the drop to the join charge. Both regression tests failed before the fix and passed after it.

## PR 4 inputs and estimate

Get a lane table from the GA 400 owner for every carriageway and ramp. Include stable lane IDs, directed lane polylines, predecessor and successor joins, drawn tread heights along each lane, and the limits of every cut, deck and portal. Distinguish road levels at crossings. End or fade ground paths before those limits until a deck sampler is available. Check clipping planes and register the expansion checklist's per-class density floors before viewing the result.

PR 1 at `9f2b1f5a6` gives 27.08 km of matched ground line. Assuming one travel position per allowed direction gives 39.68 km of profiles, about 337 KB at 8.5 bytes/m. Using 9 m/s, peak share 0.05774, half of each facility-2 total per direction and the 3% and 8% estimates gives the following stock before clipping cuts, joining paths, adding offstage time or rounding. These are strip-wide estimates, not visible car counts.

| Corridor | Low | High |
|---|---:|---:|
| Peachtree | 12.26 | 32.69 |
| Piedmont | 11.01 | 29.35 |
| Roswell | 2.28 | 6.08 |
| West Paces Ferry | 2.41 | 6.43 |
| Lenox | 6.91 | 18.43 |
| Sidney Marcus | 1.17 | 3.11 |
| Total | 36.03 | 96.09 |

About 13,800 Low or 205,000 High triangles if the whole fleet were drawn at full detail. Allow 6–10 working hours for PR 4 after the lane and grade handoff, excluding review and Studio queue time. No PR 4 routes were built.

## Checks

153 focused tests passed, including hashes of every host slot's road geometry, phase, body, paint and variant with and without strip stock on both tiers. The existing partial-board Peachtree test printed its 19-run drift warning. The ground bake passed six checks and skipped the optional tile bake.

The strip-off build found zero leaks in 45 outputs. With no routes, the camera-test build matched base `82d834c36` at both requested cameras. The 1440 × 900 desktop checks used `?view=city&clean&east=1&weather=clear&q=low&t=2026-12-25T01:03:23Z&cam=2000,-6900,0,53,540`, then varied x and quality. These are paired ledger readings. Both builds loaded identical cells and neither loaded near landmarks or parked cars at those positions. Active landmark and lot admission remains unverified.

| Tier | x | Detailed trees base / branch | Bytes each | Triangles each | Draws each |
|---|---:|---:|---:|---:|---:|
| Low | 2000 | 150 / 150 | 63,805,346 | 816,477 | 112 |
| Low | 1000 | 176 / 176 | 57,050,906 | 766,150 | 110 |
| High | 2000 | 429 / 429 | 105,860,842 | 1,041,270 | 112 |
| High | 1000 | 644 / 644 | 91,534,156 | 989,544 | 110 |

No `street` charge was active in the join runs. All eight combined join checks passed. R16 peaked at 207 draws on both tiers, leaving 13. The future High join reservation would use ten of those draws.

| Tier | UTC month | Route | Peak bytes | Triangles | Draws |
|---|---|---|---:|---:|---:|
| low | 2027-03 | R16 | 100,240,954 | 1,474,648 | 207 |
| low | 2027-03 | S1/S2 | 93,487,083 | 1,480,281 | 186 |
| low | 2026-12 | R16 | 100,240,954 | 1,474,648 | 207 |
| low | 2026-12 | S1/S2 | 93,463,979 | 1,443,429 | 185 |
| high | 2027-03 | R16 | 194,851,642 | 2,424,199 | 207 |
| high | 2027-03 | S1/S2 | 180,138,983 | 1,835,868 | 149 |
| high | 2026-12 | R16 | 194,851,642 | 2,279,279 | 207 |
| high | 2026-12 | S1/S2 | 180,077,575 | 1,829,279 | 149 |

Keep at least 145,791,677 bytes for High spring S1/S2 even if the overlap did not recur.
