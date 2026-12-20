# King Memorial east guideway and Decatur Street

The rail-kink worktree owns #1180. The reference reconstruction is
`cam=1788,351.1,-121.89,70.84,384.7`. The two 150 m cameras are
`cam=1790,348,-125.5,67,150` down the guideway and
`cam=1793,332,29,58,150` across it. Captures use High with the timetable
pinned to December 18, 2026 at 08:19:10 EST or 22:19:10 EST and
`speed=0.001`. The 150 m daylight views show a scheduled westbound train
passing the join. [Approach](../log/king-memorial-kink/approach-day.jpg) ·
[Across the tracks](../log/king-memorial-kink/across-day.jpg) ·
[Reference reconstruction](../log/king-memorial-kink/reference-day.jpg) ·
[Night approach](../log/king-memorial-kink/approach-night.jpg) ·
[Night across the tracks](../log/king-memorial-kink/across-night.jpg)

The King deck's GTFS-derived end face met Hulsey's clipped, OSM-derived
axes across a 14–16 m chord and about 1.7 m of lateral difference. The
guideway edge produced the apparent jog beside Decatur Street, whose
centreline already matched across the row edge. The shared track fit now
takes about 95 m to meet the mapped lines. [Source comparison](../king-memorial-corridor.md#hulsey-guideway-handoff-2026-12-20)

| Site | Scene x, z (m) | R65 offset | Fitted alignment |
| --- | --- | --- | --- |
| MARTA westbound | 1791.71, 317.37 | 1.27 m | 0 hits |
| MARTA eastbound | 1792.48, 321.56 | 1.32 m | 0 hits |
| Decatur Street | 1800, 305.79 | 0 hits | 0 hits |

Both site readings are identical in High and Low. The assembled road
lint passed on all 13 boards per tier with zero hits in the King site.
It returned 238 hits elsewhere per tier, covering 237 distinct reported
locations. The supplemental pass over staged board and east-row axes
found 388 distinct candidates. The CSVs list each location, kind, route
where available and measured offset. Road intersections, loops and rail
turnouts are candidates for visual triage. [Assembled follow-up list](king-memorial-alignment-assembled.csv) ·
[Staged-axis follow-up list](king-memorial-alignment-staged.csv)

Run `pnpm data:bake` and rebuild `web/dist` for the changed bake
fingerprints. The source packets, route IDs and timetable retain their
existing data, so a full `pnpm data` refresh is unnecessary for this fix.

The Studio pair used main `2c42ab416` and draft `17ec97e4b`. High east walk
peak and after-GC heap were 450/425 → 440/424 MiB. Draws stayed at 85 and
programs stayed at 97. Low east seams peaked at 196.8 MB geometry. High
R16 measured 287.1 MB geometry and 442 MiB after GC. April and July walks
measured 358/328 and 359/329 MiB peak/after GC. High visit used 98 of 100
programs. Low Christmas Midtown drew 1,526,581 triangles. Row 1's return
topped out at 86 ms. The eight selected budget runs and both shader
sweeps passed without retries or late compiles. The bake, full web build
and 253 share entries passed on the same head, as did 41 focused tests,
GitHub CI and the Sonnet code review.
