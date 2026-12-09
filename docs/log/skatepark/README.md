# Fourth Ward park details

City High in Orca, at 14:00 and 22:00 EST on November 20, 2026. Each pair uses a 150 m orbit. The camera values are x, z, bearing, tilt and orbit distance. [Open the recorded cameras](../../landmarks/skatepark.md#review-cameras)

| Still | View and camera |
| --- | --- |
| [Skatepark from the field](skate-field.jpg) | S8, both bowl transitions, the street banks and pools from the four fixtures. `2883,-1204,20,54,150` |
| [Skatepark from the trail](skate-trail.jpg) | S8, the concrete footprint and pale coping in daylight, with the deep bowl and banks visible in the lit areas at night. `2883,-1204,270,48,150` |
| [North Avenue from the street](north-street.jpg) | S7, the eastern row of bollards and the park panel under a tree. `2449,-1885,180,53,150` |
| [North Avenue from the park path](north-path.jpg) | S7, the spacing of the bollards along the approaches. The panel and bollards are silhouettes in the existing night light. `2449,-1885,300,53,150` |
| [Skatepark before and after](before-after.jpg) | S8 trail approach in daylight. The existing pitch outline becomes concrete. `2883,-1204,270,48,150` |
| [North Avenue before and after](north-before-after.jpg) | S7 street approach in daylight. The paths stay open and the fixtures sit beside them. `2449,-1885,180,53,150` |

## Production counters

Matched `scripts/perf-run.mjs` runs used current main `3a5c552ae` and model `5f725f82a`. High used the desktop preset. Low used 384 × 692 CSS pixels at DPR 1. The full-board camera drew the same 12 mounted core rows on both revisions. The close frames mounted their subject row.

| View | Draws base → head | Programs base → head | Triangles base → head | Geometry MB base → head | Texture MB base → head |
| --- | ---: | ---: | ---: | ---: | ---: |
| High default, day | 193 → 193 | 99 → 99 | 3,784,652 → 3,784,652 | 208.9 → 208.9 | 772 → 772 |
| High default, night | 222 → 222 | 99 → 99 | 3,796,213 → 3,796,213 | 208.9 → 208.9 | 772 → 772 |
| High board with east enabled, day | 435 → 435 | 94 → 94 | 6,734,444 → 6,734,444 | 212 → 212 | 772 → 772 |
| High board with east enabled, night | 486 → 486 | 94 → 94 | 7,135,706 → 7,135,706 | 212 → 212 | 772 → 772 |
| High S8 close, night | 86 → 86 | 98 → 98 | 2,819,046 → 2,821,158 | 232.6 → 232.7 | 817.6 → 817.6 |
| High S7 close, night | 68 → 68 | 97 → 97 | 1,730,177 → 1,730,405 | 233 → 233 | 812.2 → 812.2 |
| Low S8 close | 49 → 49 | 80 → 80 | 840,399 → 840,399 | 154.6 → 154.6 | 112.8 → 112.8 |
| Low S7 close | 31 → 31 | 83 → 83 | 416,501 → 416,501 | 158.6 → 158.6 | 112.1 → 112.1 |

The High night close frames submit 2,112 additional triangles in S8 and 228 in S7. The S8 High fixture pools use one instance of the existing 2048 × 940 light atlas. The listed texture counters are the renderer inventory.
