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

Nine to ten hidden bus-hours per day is substantial. The smallest physical change to recover display time would be a surveyed standing offset in the busiest marked bay that gives a bus body room to pass on the existing lane. Measure Bay E first and rerun the sweep and visual checks before applying an offset to other bays.

No new feed, data artifact, material, geometry, budget ceiling or server change is required. A release needs a rebuilt web app and regenerated downtown street bakes because their fingerprint covers web source code. The full web suite and typecheck passed at code head `fa94c4eb6`. The strip production build used the R92 road pin and the regenerated downtown bakes.

## Desktop

Matched 1440 × 900 views at `cam=2036,-7720,40,54,200` showed four buses in frame on both tiers at 17:00. The 22:30 views showed two on both tiers, including one body at Bay F. At 17:15:10 the departure passed Bay E with one body at the berth. [Bay E, High](../log/bus-bay-overlap/bay-e-high.png)

The 1× Follow from 22:29:40 to 22:30:20 first showed the inferred Route 5 layover and then showed “Follow ended · timetable bus no longer shown” on the first observed transition at 22:30:00.415 ET. A subsequent wheel input moved the camera. The visual runs recorded zero console or request errors.

At least one standing bus was drawn for 11.86 hours on Friday, 12.79 hours on Saturday and 13.84 hours on Sunday. The scan sampled at one-second intervals.

At the matched Low Lindbergh pose, 180 warm frames per build measured combined timetable sampling, visibility, update and instance submission at 0.041 → 0.049 ms mean and 0.300 → 0.300 ms p95. The maximum warm sample was 0.400 ms on both builds against the 0.5 ms budget. Bus layer update and instance submission alone averaged 0.011 → 0.016 ms. Both builds submitted five bus instances with 70 linked programs. The snapshot's whole-frame counters were 31 → 30 draws and 221,179 → 226,009 triangles, so they do not establish unchanged scene-wide counts. No budget file or mesh changed.

A 30× run starting at 17:14:55 sampled 121 rendered frames across about 60 simulated seconds. No in-frame bus bodies overlapped.
