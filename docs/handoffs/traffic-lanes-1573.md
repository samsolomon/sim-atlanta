# Street car placement · #1573

Traffic owns this change on #1562 at `4a4cfeaef`, including #1566. Keep the draft for review until R87 is live.
Rebuild with `pnpm data:bake` and `pnpm build`. The strip archive and pin stay unchanged.

## What moved

Illustrative arterial cars travel a quarter of the drawn width to the right of the axis in driving order on both one-way and two-way streets. An 11 m secondary therefore uses 2.75 m. Explicit street profiles take precedence, with a through lane preferred over a turn pocket. Buckhead, Midtown and downtown share the rule. The old reference path still determines traffic timing, signals and the seeded fleet. Both axles, road heights and streetcar queues use the travelled points.

Before the bus change, I checked the rendered vehicle centres at 1920 × 1080, High, clear, 29 December 2026, Atlanta time. Each pair uses the same traffic instant and camera at bearing 0°, tilt 12°, range 150 m. Pink marks the rendered vehicle centre. Cyan marks the target lane on straight sections. Both images in each pair came from separate builds.

| View and target | #1562 | #1573 | Reading |
| --- | --- | --- | --- |
| Spring, 218.07, −3607.17, 12:09:18 | [Before](../log/traffic-1573/spring-before.jpg) | [After](../log/traffic-1573/spring-after.jpg) | Silver pickup moved from the stripe to 2.750 m right |
| Peachtree, 695.44, −3051.71, 12:10:32 | [Before](../log/traffic-1573/peachtree-before.jpg) | [After](../log/traffic-1573/peachtree-after.jpg) | Red pickup moved from 1.999 m to 2.750 m right |
| Turn, 839, −3102, 12:12:40.250 | [Before](../log/traffic-1573/turn-before.jpg) | [After](../log/traffic-1573/turn-after.jpg) | Same SUV turns at controller 842,−3097, with its nose following the shifted approach |

On the mounted road data I compared each segment's perpendicular offset to its lane centre at both ends. Downtown errors round to 0.000 m. Where widths or lane counts change, a shared vertex splits the difference to avoid a sideways jump. The two peaks over 0.5 m are Spring (0.775 m at the three/four-lane transition) and 10th NW (0.600 m at a profile boundary). West Peachtree reaches 0.500 m.

## Interactions

- With all six Midtown rows mounted, both builds give 50 courses including 20 turns, 327 signal assignments and 148 High slots. Signal and turn stop distances agree within 0.000001 m. The rigid box truck sweep samples real vertices every 5 cm through a right turn. A longer curve tangent keeps the truck inside the curb. Semis remain on through courses.
- Buses use the same `travelLaneOffset` as cars for snaps and joined legs. This replaces the old 2.5 m cap. The feed, bus identity, schedule and streetcar track are unchanged.
- Edgewood Avenue Northeast is still the downtown course that shares the scheduled streetcar route in a level-height projection of the shipped paths. Tests check heights, direction, the adjacent lane and conversion back to signal distances.

## Route 23 replay after #1566

The [original follow test](../log/buckhead-live-buses/README.md) supplied two synthetic GPS reports from Midtown into Buckhead. The bus card says Live because the fixture uses the live client. These screenshots show a replay. The camera follows the same bus at noon, so the background moves with the corrected position. The frames are taken as the bus passes z −6530.

| North on Peachtree Road | Before | After | Distance right of axis | Programs |
| --- | --- | --- | ---: | ---: |
| Low | [Before](../log/traffic-1573/bus-low-before.webp) | [After](../log/traffic-1573/bus-low-after.webp) | 2.50 → 3.50 m | 82 → 82 |
| High | [Before](../log/traffic-1573/bus-high-before.webp) | [After](../log/traffic-1573/bus-high-after.webp) | 2.50 → 3.50 m | 97 → 97 |

I projected the bus centre onto the Peachtree segment from (−70.34, −6523.84) to (−74.46, −6536.45). Both tiers now place it in the middle of the right half of the 14 m tread. Each south, seam and north sample had one bus. The exact north fix and both directions on an 11 m secondary fail the new tests with the old cap. The downtown #1152 bus crossing check returned the same list before and after.

## Capacity

Spring return in the camera build, using the R16 and S1/S2 routes in `web/scripts/tiles/join-budget.mjs`. The [#1562 readings](buckhead-traffic-low.md) and this rerun agree in every column. These are strip ledger peaks and program counts.

| Route | Triangles | Draws | Programs | Bytes |
| --- | ---: | ---: | ---: | ---: |
| Low R16 | 1,493,549 | 214 | 83 | 102,466,029 |
| Low S1/S2 | 1,494,710 | 193 | 82 | 91,372,814 |
| High R16 | 2,533,977 | 218 | 98 | 201,050,732 |
| High S1/S2 | 1,969,325 | 186 | 97 | 180,427,907 |

Low retains at least 5,290 triangles and six draws across these two views. R16 has no program headroom. No textures, materials or programs were added. No phone run.

The original car-only production checks used `CHECK_STRIP_OFF=1 PERF_ONLY=low,low-christmas-midtown,high,high-night pnpm test:perf` on #1562 and the lane change. Both scans found zero leaks in 46 outputs. These untimed runs compare counts only. TypeScript and 223 focused tests passed.

| Production view | Triangles before → after | Calls before → after | Programs before → after |
| --- | ---: | ---: | ---: |
| Low | 1,057,344 → 1,057,344 | 158 → 158 | 82 → 82 |
| Low Christmas Midtown | 839,007 → 839,007 | 48 → 48 | 82 → 82 |
| High | 2,850,387 → 2,850,113 | 218 → 217 | 97 → 97 |
| High night | 2,848,113 → 2,847,737 | 242 → 242 | 97 → 97 |

TypeScript and 275 focused tests passed on the bus revision `69bb5904c`. The strip-off scan had zero strip leaks in 47 outputs. Both Low production rows retained the counts above. High measured 2,850,185 / 218 / 97 by day and 2,848,113 / 242 / 97 by night.

Claude reviewed `7f91ef45f` and returned MERGEABLE. The remaining P3 is visual. A 70 m Spring view did not capture a truck passing a mast. At 12:08 on 29 December the scheduled streetcar was visible on Edgewood, but no car queued behind it in the sampled frames. The route and queue checks do not establish minimum truck clearance at every mast.
