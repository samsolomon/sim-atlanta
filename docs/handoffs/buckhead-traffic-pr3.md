# Buckhead traffic slots · 29 December 2026

Refs #1309, #1244. Traffic foundation owns `samsolomon/traffic-pr3` from `82d834c36`. The coordinator handles review and publication. Independent of the first two branches. Rebuild the app with the [existing strip pin](strip-repin.md). No new bake of the strip, feed or server calls. PR 4 supplies the first road plans.

## Allocation

The bridge holds optional Midtown and Connector plans. Each layer finishes its existing allocation and paint deal before appending strip slots in its own meshes. The strip uses independent seeds and the [plan's estimated ratios](../plans/buckhead-traffic-people.md), stable across row loads. Flow is a reported corridor AADT times an inferred direction and lane share. Positions and paint are illustrative. Strip slots skip electric substitutions. Pickups and semis already have a single traffic geometry.

Pass the PR 2 height accessor through the plan's height and revision callbacks. A revision change invalidates the lane profiles. The 80 m fade ends 800 m from the target on Low and 1,200 m on High. Trucks ignore that limit. The body switch uses distance to the camera itself.

## Stills gate

**I would use 1,500 m.** At 400 m the blue SUV loses bright trim and the white sedan changes its windows. I could still see differences at 600 m. I tried 800, 1,000, 1,200 and 1,500 m. At 1,500 m I could not pick out the change at native size in either light. A few pixels can still differ. The coordinator should confirm the comparison before merge.

The [native-size crops](../log/buckhead-traffic-pr3/) are 640 × 140. Full 2560 × 1440 PNGs, camera log and temporary capture harness are in Studio report `buckhead-traffic-pr3-82d834c36`. High City, DPR 1, clear, clock paused on 20 November 2026 at 14:00 and 23:00 Atlanta time. Bearing 75°, tilt 35°, sedan at (59.781, −38.575, −2726.609) on the Connector. The camera-test fixture holds a sedan, compact SUV, hatchback and box truck in the same poses and paint, swapping only the body geometry. The actual lamp material uses darkness 0 and 1. These stills test detail changes. They do not test moving strip cars, surface contact, light pool capacity, timings or a phone.

| Camera | Day High | Day Low | Night High | Night Low |
|---|---|---|---|---|
| 400 m | [day-high](../log/buckhead-traffic-pr3/day-400-high.png) | [day-low](../log/buckhead-traffic-pr3/day-400-low.png) | [night-high](../log/buckhead-traffic-pr3/night-400-high.png) | [night-low](../log/buckhead-traffic-pr3/night-400-low.png) |
| 500 m | [day-high](../log/buckhead-traffic-pr3/day-500-high.png) | [day-low](../log/buckhead-traffic-pr3/day-500-low.png) | [night-high](../log/buckhead-traffic-pr3/night-500-high.png) | [night-low](../log/buckhead-traffic-pr3/night-500-low.png) |
| 600 m | [day-high](../log/buckhead-traffic-pr3/day-600-high.png) | [day-low](../log/buckhead-traffic-pr3/day-600-low.png) | [night-high](../log/buckhead-traffic-pr3/night-600-high.png) | [night-low](../log/buckhead-traffic-pr3/night-600-low.png) |
| 800 m | [day-high](../log/buckhead-traffic-pr3/day-800-high.png) | [day-low](../log/buckhead-traffic-pr3/day-800-low.png) | [night-high](../log/buckhead-traffic-pr3/night-800-high.png) | [night-low](../log/buckhead-traffic-pr3/night-800-low.png) |
| 1000 m | [day-high](../log/buckhead-traffic-pr3/day-1000-high.png) | [day-low](../log/buckhead-traffic-pr3/day-1000-low.png) | [night-high](../log/buckhead-traffic-pr3/night-1000-high.png) | [night-low](../log/buckhead-traffic-pr3/night-1000-low.png) |
| 1200 m | [day-high](../log/buckhead-traffic-pr3/day-1200-high.png) | [day-low](../log/buckhead-traffic-pr3/day-1200-low.png) | [night-high](../log/buckhead-traffic-pr3/night-1200-high.png) | [night-low](../log/buckhead-traffic-pr3/night-1200-low.png) |
| 1500 m | [day-high](../log/buckhead-traffic-pr3/day-1500-high.png) | [day-low](../log/buckhead-traffic-pr3/day-1500-low.png) | [night-high](../log/buckhead-traffic-pr3/night-1500-high.png) | [night-low](../log/buckhead-traffic-pr3/night-1500-low.png) |

## Revised price

Keeping all near cars at High detail gives these conservative estimates from the plan's vehicle counts. Each moving car averages 2,130 triangles, parked cars 2,430 and people 176. These are future combined estimates. The planned 72,000 High target is exceeded. Revisit parking and people with the coordinator if that target still applies. Do not cut road density.

| View | High triangles |
|---|---:|
| Join | 12,780 |
| Lindbergh or Buckhead | 98,540 |
| Lenox | 106,400 |
| Phipps | 108,530 |
| GA 400 mid-strip | 73,810 |

The `street` charge holds 1 MiB Low and 2 MiB High for the lifetime of the backing. At the join it reserves 4,000 triangles and 5 draws Low, 18,000 and 10 High, including some room for distant trucks. Before sharp admission it increases to 15,000 and 12 Low, 110,000 and 40 High. It drops back when yielding to R16. These allowances need validation with actual traffic, especially the extra body batches and trucks. The join check measures the reservation with no PR 4 paths active.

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

106 focused tests passed, including hashes of every host slot's road geometry, phase, body, paint and variant with and without strip stock on both tiers. The existing partial-board Peachtree test printed its 19-run drift warning. The ground bake passed six checks and skipped the optional tile bake.

The strip-off build found zero leaks in 45 outputs. The eight combined join checks passed on code at `e21a23ab2`. The tightest draw margin is three on High R16.

| Tier | UTC month | Route | Peak bytes | Triangles | Draws |
|---|---|---|---:|---:|---:|
| low | 2027-03 | R16 | 101,289,530 | 1,478,648 | 212 |
| low | 2027-03 | S1/S2 | 94,535,659 | 1,484,281 | 191 |
| low | 2026-12 | R16 | 101,289,530 | 1,478,648 | 212 |
| low | 2026-12 | S1/S2 | 94,512,555 | 1,447,429 | 190 |
| high | 2027-03 | R16 | 196,948,794 | 2,442,199 | 217 |
| high | 2027-03 | S1/S2 | 182,236,135 | 1,940,069 | 184 |
| high | 2026-12 | R16 | 196,948,794 | 2,297,279 | 217 |
| high | 2026-12 | S1/S2 | 182,174,727 | 1,847,279 | 183 |

Keep at least 145,791,677 bytes for High spring S1/S2 even if the overlap did not recur.
