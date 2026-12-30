# Buckhead traffic PR 5

Keep turns and signal posts in the High ground traffic camera test. Use the same directed roads and mapped signals as the six ground approaches, and let Midtown’s controller run both straight and turning trips. Check that splitting a movement conserves traffic volume and that a car actually gets a turning route. Leave Low and the host fleet alone.

**Architecture review, 29 December 2026.** Reuse the route objects so a coordinate match alone cannot connect unrelated streets. Keep deck limits, the Peachtree slip and the board join out. Size trips for all mapped stops, then publish only the loaded approaches. Check the fleet with a replacement layer in memory and count signal draws in both views.

**Design review, 29 December 2026.** Sample each post at its foot. Omit the post and its stop when either cell is missing. Check day and night at a mapped turn, and describe the invented timing and turns in Key and About.

## High camera test

Refs #1309. Rebuild the web app. No new strip input or pin. Use a camera-test build with `?view=city&east=1&groundTraffic=1&q=high&clean&cam=1865,-9996,32,52,170`. Leave production and Low strip traffic off. No change to Midtown's deal. No PR 6 extensions or freeway slots in these PR 5 readings.

The pinned six corridors yield 37 through courses plus 18 turns at six mapped controllers. All 18 receive slots. At a qualifying junction the through approach keeps 85% of its flow. The remaining 15% is shared among qualifying turns from that course. Exclude semis from turns. Reported HPMS volumes guide density. Cars, turns, generic 84-second timing and queues are illustrative. Key and About say so in the experiment.

A post five metres to the right could land in a crossing lane at Piedmont. Search to the right and back from the stop line and require four metres of clearance from every modelled driving path, including each curve. This estimates clearance from moving cars, without a survey of curbs or utilities. Every stop found a position. The 58 mapped controllers share 110 posts after approach reuse. Each loaded post costs 24 triangles across two batches for the whole strip. A missing stop or foot drops the wait until the cell returns. The activation test unloads the foot while the stop stays present.

[Morning turn](../log/buckhead-traffic-pr5/piedmont-high-rush.webp) · [Day](../log/buckhead-traffic-pr5/piedmont-high-day.webp) · [Night](../log/buckhead-traffic-pr5/piedmont-high-night.webp). Bake 2 road pin `9972984e`, look `a99724ae`, 1920 × 1080, clear, 29 December 2026 at 07:05:50, 12:09:05 and 21:00 Atlanta. The morning turn from Piedmont is at (1874.8, −9984.3) on the controller at (1869, −9988).

## Cost

Adding red-light delays takes the High deal from 96 to 302 slots, including trips waiting offstage. Use two passenger shapes at both distances, retain trucks, and page the street profiles in 64 m runs. The 20-target flat fixture holds peak weekday demand for an hour, sampling every five seconds without frustum or pixel culling. Maxima are independent. Include 2,640 signal triangles and two draws.

| Target | Cars | Triangles | Draws |
|---|---:|---:|---:|
| R16 (1000, −6400) | 12 | 8,498 | 6 |
| East (2000, −6900) | 20 | 29,386 | 9 |
| Lindbergh (2031, −7615) | 28 | 31,614 | 9 |
| Piedmont (1865, −9996) | 61 | 58,874 | 9 |
| Lenox (2611, −10468) | 51 | 51,014 | 9 |
| Phipps (2690, −11020) | 35 | 41,626 | 9 |
| Mid-strip (2970, −9000) | 35 | 26,770 | 8 |

The east approach exceeds the old 18,000 join ticket. Reserve 72,000 through the return with the original 10 join draws and 40 near draws. The largest added geometry was 481,934 B without a host. Count resident CPU and GPU plus a cold CPU replacement, 55,275 B of sampled profile pages and 25% headroom for 1,876,347 B within 2 MiB. This counts typed geometry and profiles and excludes JS objects and driver overhead. Check the combined freeway and board extensions separately.

## Verification

On the Bake 2 packet, High R16 peaked at 198,926,888 B, 2,521,300 triangles, 218 draws and 98 programs across spring day and winter night. East S1/S2 peaked at 179,948,270 B, 1,954,948 triangles, 186 draws and 97 programs. These include admission tickets. Adding three draws to R16 without another change would exceed 220. Test the joint fleet before publication. The two passenger shapes omit pickups in the compact deal, leaving at most four through batches in addition to the nine ground batches.

41 focused tests and one local price fixture passed. The web type check and strip-off scan passed with 44 outputs and zero leaks. The grade check passed. The local bake passed six tests and skipped the optional tile bake. No phone or frame-time claim. Rechecked the 15 ground cuts and four freeway paths against both lane tables, original `779078cd` and revised `4aea48be`. The revised Lenox ramp joins and merge belong to PR 7.
