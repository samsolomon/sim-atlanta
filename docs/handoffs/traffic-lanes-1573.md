# Street car placement · #1573

Traffic owns this change on top of #1562. Keep the draft for review until R87 is live.
Rebuild with `pnpm data:bake` and `pnpm build`. The strip archive and pin stay unchanged.

## What moved

Illustrative arterial cars travel a quarter of the drawn width to the right of the axis in driving order on both one-way and two-way streets. An 11 m secondary therefore uses 2.75 m. Explicit street profiles take precedence, with a through lane preferred over a turn pocket. Buckhead, Midtown and downtown share the rule. The old reference path still determines traffic timing, signals and the seeded fleet. Both axles, road heights and streetcar queues use the travelled points.

I checked the rendered vehicle centres at 1920 × 1080, High, clear, 29 December 2026, Atlanta time. Each pair uses the same traffic instant and camera at bearing 0°, tilt 12°, range 150 m. Pink marks the rendered vehicle centre. Cyan marks the target lane on straight sections. Both images in each pair came from separate builds.

| View and target | #1562 | #1573 | Reading |
| --- | --- | --- | --- |
| Spring, 218.07, −3607.17, 12:09:18 | [Before](../log/traffic-1573/spring-before.jpg) | [After](../log/traffic-1573/spring-after.jpg) | Silver pickup moved from the stripe to 2.750 m right |
| Peachtree, 695.44, −3051.71, 12:10:32 | [Before](../log/traffic-1573/peachtree-before.jpg) | [After](../log/traffic-1573/peachtree-after.jpg) | Red pickup moved from 1.999 m to 2.750 m right |
| Turn, 839, −3102, 12:12:40.250 | [Before](../log/traffic-1573/turn-before.jpg) | [After](../log/traffic-1573/turn-after.jpg) | Same SUV turns at controller 842,−3097, with its nose following the shifted approach |

On the mounted road data I compared each segment's perpendicular offset to its lane centre at both ends. Downtown errors round to 0.000 m. Where widths or lane counts change, a shared vertex splits the difference to avoid a sideways jump. The two peaks over 0.5 m are Spring (0.775 m at the three/four-lane transition) and 10th NW (0.600 m at a profile boundary). West Peachtree reaches 0.500 m.

## Interactions

- With all six Midtown rows mounted, both builds give 50 courses including 20 turns, 327 signal assignments and 148 High slots. Signal and turn stop distances agree within 0.000001 m. The rigid box truck sweep samples real vertices every 5 cm through a right turn. A longer curve tangent keeps the truck inside the curb. Semis remain on through courses.
- The bus owner requested the existing 2.5 m cap for integration. I merged #1566 at `fa36e077c` into a disposable checkout. All 42 bus and ground tests passed. The added and removed source lines matched the original bus patch byte for byte. No bus source or streetcar track moved.
- Edgewood Avenue Northeast is still the downtown course that shares the scheduled streetcar route in a level-height projection of the shipped paths. Tests check heights, direction, the adjacent lane and conversion back to signal distances.

## Capacity

Spring return in the camera build, using the R16 and S1/S2 routes in `web/scripts/tiles/join-budget.mjs`. The [#1562 readings](buckhead-traffic-low.md) and this rerun agree in every column. These are strip ledger peaks and program counts.

| Route | Triangles | Draws | Programs | Bytes |
| --- | ---: | ---: | ---: | ---: |
| Low R16 | 1,493,549 | 214 | 83 | 102,466,029 |
| Low S1/S2 | 1,494,710 | 193 | 82 | 91,372,814 |
| High R16 | 2,533,977 | 218 | 98 | 201,050,732 |
| High S1/S2 | 1,969,325 | 186 | 97 | 180,427,907 |

Low retains at least 5,290 triangles and six draws across these two views. R16 has no program headroom. No textures, materials or programs were added. No phone run.

The separate production checks used `CHECK_STRIP_OFF=1 PERF_ONLY=low,low-christmas-midtown,high,high-night pnpm test:perf` on #1562 and the lane change. Both scans found zero leaks in 46 outputs. These untimed runs compare counts only. TypeScript and 223 focused tests passed.

| Production view | Triangles before → after | Calls before → after | Programs before → after |
| --- | ---: | ---: | ---: |
| Low | 1,057,344 → 1,057,344 | 158 → 158 | 82 → 82 |
| Low Christmas Midtown | 839,007 → 839,007 | 48 → 48 | 82 → 82 |
| High | 2,850,387 → 2,850,113 | 218 → 217 | 97 → 97 |
| High night | 2,848,113 → 2,847,737 | 242 → 242 | 97 → 97 |

Claude reviewed `7f91ef45f` and returned MERGEABLE. The remaining P3 is visual. A 70 m Spring view did not capture a truck passing a mast. At 12:08 on 29 December the scheduled streetcar was visible on Edgewood, but no car queued behind it in the sampled frames. The route and queue checks do not establish minimum truck clearance at every mast.
