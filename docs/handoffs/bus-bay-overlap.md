# Lindbergh timetable bay clearance

R92 hold, Refs #1152. The City sampler gives the selected or followed service first claim and gives published movement and calls priority over inferred waits. It uses the 12.5 m by 2.6 m bus body on the snapped street. Each inferred wait gets its longest continuous opening, computed from timetable movement and other admitted waits. At Bay F the inferred wait ends at exactly 22:30:00 ET, so the arriving trip has no report at that instant and the outgoing trip owns the bay.

## One-second sweep of the R92 timetable

The scan covers the strip bus streets. Overlap counts are pair-seconds and use oriented body rectangles. Delayed waits are inferred waits that appeared after their original start, with maximum delay in parentheses. Hidden minutes include all suppression at the station, including time lost at the end of an inferred wait.

| Atlanta service date | Bay overlap pair-seconds before → after | Elsewhere pair-seconds before → after | Hidden bus-min before → after | Trips hidden before → after | Delayed waits before → after |
| --- | ---: | ---: | ---: | ---: | ---: |
| Fri Jan 8 | 2,617 → 0 | 405 → 405 | 44.6 → 609.6 | 40 → 143 | 16 (360 s) → 72 (900 s) |
| Sat Jan 9 | 1,717 → 0 | 216 → 216 | 34.4 → 541.5 | 24 → 109 | 10 (300 s) → 63 (689 s) |
| Sun Jan 10 | 1,728 → 0 | 586 → 586 | 34.4 → 553.0 | 24 → 114 | 10 (300 s) → 63 (689 s) |

Initial delay total before and after was 2,640 → 19,481 seconds on Friday, 2,040 → 16,231 on Saturday, and 2,040 → 15,412 on Sunday. One Sunday inferred wait was entirely suppressed. The sampled inferred waits never reappeared after being drawn and then suppressed. The remaining shared-road overlaps are outside the bay arbitration.

With no priority bus, when two published bodies overlap at the bays, City keeps the earlier one in admission order. This suppressed 38 / 20 / 21 distinct published trips for 211 / 100 / 135 bus-seconds on Friday, Saturday and Sunday, with a longest interval of 16 seconds. The ordinary-priority regression verifies that a published approach or departure takes precedence over an inferred wait.

| Day | Drawn bus-minutes before → after | Hidden share before → after |
| --- | ---: | ---: |
| Friday | 1,892.4 → 1,325.4 | 2.30% → 31.50% |
| Saturday | 1,822.25 → 1,312.7 | 1.85% → 29.20% |
| Sunday | 1,908.0 → 1,386.9 | 1.77% → 28.51% |

Hidden bus-minutes by bay, expressed as R92 → candidate. A standing bus uses its GTFS bay. A moving bus uses the nearest snapped bay.

| Day | A | C | D | E | F |
| --- | ---: | ---: | ---: | ---: | ---: |
| Friday | 0.0 → 1.6 | 0.0 → 35.6 | 0.0 → 0.1 | 44.5 → 330.0 | 0.1 → 242.3 |
| Saturday | 0.0 → 0.2 | 0.0 → 53.0 | 0.0 → 0.6 | 34.4 → 341.6 | 0.0 → 146.1 |
| Sunday | 0.0 → 0.0 | 0.0 → 69.5 | 0.0 → 0.9 | 34.4 → 321.3 | 0.0 → 161.3 |

The R92 decision accepts this visibility trade-off. The Bay E passing-width survey and any standing offset are tracked for R94 or later in [#1624](https://github.com/samsolomon/sim-atlanta/issues/1624).

No new feed, data artifact, material, geometry, budget ceiling or server change is required. A release needs a rebuilt web app and regenerated downtown street bakes because their fingerprint covers web source code. The full web suite and typecheck passed at `467b10ac3`, with 4,457 tests passed and 32 skipped. The strip production build used the R92 road pin and the regenerated downtown bakes.

## Desktop

Matched 1440 × 900 views at `cam=2036,-7720,40,54,200` showed four buses in frame on both tiers at 17:00. The 22:30 views showed two on both tiers, including one body at Bay F. At 17:15:10 the departure passed Bay E with one body at the berth. [Bay E, High](../log/bus-bay-overlap/bay-e-high.png)

The 1× Follow from 22:29:40 to 22:30:20 first showed the inferred Route 5 layover and then showed “Follow ended · timetable bus no longer shown” on the first observed transition at 22:30:00.415 ET. A subsequent wheel input moved the camera. The visual runs recorded zero console or request errors.

At least one standing bus was drawn for 11.86 hours on Friday, 12.79 hours on Saturday and 13.84 hours on Sunday. The scan sampled at one-second intervals.

At the matched Low Lindbergh pose, 180 warm frames per build measured combined timetable sampling, visibility, update and instance submission at 0.041 → 0.049 ms mean and 0.300 → 0.300 ms p95. The maximum warm sample was 0.400 ms on both builds against the 0.5 ms budget. Bus layer update and instance submission alone averaged 0.011 → 0.016 ms. Both builds submitted five bus instances with 70 linked programs. The snapshot's whole-frame counters were 31 → 30 draws and 221,179 → 226,009 triangles, so they do not establish unchanged scene-wide counts. No budget file or mesh changed.

A 30× run starting at 17:14:55 sampled 121 rendered frames across about 60 simulated seconds. No in-frame bus bodies overlapped.

At code head `a07be0842`, BayWindows starts when the timetable arrives if the strip is mounted. A 6 ms device-clock budget spreads path, pattern and trip work across paints. Published buses continue during initial preparation and the previous plan remains available during a service-day change. Day scrubs and City disposal cancel obsolete work. The Fri–Sun sweeps checked sliced against synchronous IDs each second and found zero bay overlaps.

The desktop probe measured at most 6.0 ms of planner CPU in a frame in each tier. No long task overlapped active planner work. The midnight rebuild used 22.3 ms Low and 19.0 ms High across seven frames each. The High startup gap was exactly 150.0 ms, containing a 2.8 ms planner slice between two separate Chrome tasks.

At the final code tip, the paused 22:29:40 bare Lindbergh link omitted the Route 5 wait in both tiers, even after plan completion, because its chosen display interval excludes that instant. With that trip selected, it first drew 1.162 s after Low navigation and 1.534 s after High navigation. After switching tiers while following, it drew 1.366 s after High → Low and 1.717 s after Low → High, measured from the Graphics choice. The loading overlay was hidden at these first draws. Follow resumed with the inferred position label on both tiers. The test is desktop-only. The A16 retest was requested separately.
