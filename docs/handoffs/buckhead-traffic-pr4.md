# Buckhead ground traffic · 29 December 2026

Refs #1309, #1244. Traffic owns `samsolomon/traffic-pr4` from `9a2a39f4a`. The coordinator owns cross-review and publication. The lane-table input is `639e62a21`. The current strip pin has no GA 400 deck overlay.

## Plan and review

Reuse Midtown's directed arterial joins for the six ground corridors. Split reported HPMS facility-2 totals once per direction. An inferred 3% are trucks. Position, paint, 9 m/s speed and 84-second signals are illustrative. No turns or live traffic. Keep the strip experimental until the Lenox swap and publication work are tested.

**Architect review, 29 December.** A direct strip landing may have zero Midtown rows. Build traffic on successful strip opening even then, and include the empty-host body copies in the peak. A layer constructed before the cover is admitted must not get a street plan. Confirm the street draw charge before publishing. The handover gate belongs after the swap.

**Design review, 29 December.** The moving perimeter cuts off northern cars. Keep clipping the host, use strip heights for street heads and carry the car fade into light pools. At a break in the tread, dissolve the approach. Keep the Peachtree slip ending at a junction out of the plan. Defer turns and controllers to PR 5, cross-board paths to PR 6, deck travel to PR 7 and freeways to PR 8.

## Reference floors registered before viewing the candidate

Use every 800 m strip band from z = −6500 to −11300, separately northward and southward by the sign of travel along z. Ground arterials only. For each row and direction multiply the coefficient below by its length-weighted directional vehicles per day and its slot sampling ratio. The result is moving cars per eligible lane-km. A zero result on an eligible movement fails. For ordinary views use the second coefficient on exposed lengths, excluding occluded pavement. These reference values do not establish candidate compliance.

| Tier | Atlanta time | Whole row | 300 m reference window |
|---|---|---:|---:|
| Low | 07:00 | 0.001291238 | 0.001257258 |
| Low | 12:00 | 0.001284047 | 0.001257258 |
| Low | 17:00 | 0.000960425 | 0.001006101 |
| High | 07:00 | 0.001312759 | 0.001302423 |
| High | 12:00 | 0.001263225 | 0.001257258 |
| High | 17:00 | 0.000948575 | 0.000961602 |

Midtown South through R16, six rows × two directions, 29 December 2026. At each start time sample 120 pairs five seconds apart for ten minutes. Count a moving placement when it travels 0.1–4 m along the same course in 250 ms. Use the second-smallest of twelve normalized values for each tier and time. Normalize by the sum of directed km × course flow × sampling weight × allocation. The Midtown ratios were 0.02152856 Low and 0.05382139 High. The central 300 m window is a path-length reference. It excludes no buildings by raycast. Studio report `traffic-pr4` holds the baseline inputs and counts.

## Ground approaches

Run `python3 pipeline/scripts/traffic_limits.py --check` with the lane table in place. Before its merge, use `--lanes` with the file from the lane branch. Regenerate without `--check` if the packed road changes. The small table records excluded chainage on 15 source parts. It covers the street decks, slip lane 925043141/0, and unresolved overlaps with the freeway and ramps. For each part, leave a lane width around the inferred treads, omit short islands between them, and back off three metres at the ends. No car uses the deck height yet. Keep only mutually unique forward connections on the same named corridor. The shared route builder drops isolated paths shorter than 20 m.

The 37 directed courses span 38.826 km. The 3% Low and 8% High allocations give 36 and 96 slots at the 0.05774 weekday peak. Every corridor receives stock, but 18 courses receive no individual Low slot. This is no claim of complete movement coverage. In the camera-test build only, use `&east=1&groundTraffic=1` on a City URL. Normal builds stay off. This needs a rebuild, with no new strip pin, feed or per-visitor calls.

Stage 1 at `d0c97562b` passed 32 tests, the type check and the strip-off scan (45 outputs). An active WebGL test drew 8,132 car pixels at z = −8000 on either side of a host-plane change. At z = −6000 the same car went from 8,132 pixels to zero when clipped. The isolated fixture imported two copies of Three.js. Four route tests check HPMS shares, direction, the slip exclusion and tier allocation.

## Camera build at c7ca8c5e8

The archive order missed nine of 72 whole-row reference floors. Six geographic or demand orderings were compared with the same seed and totals. Grouping by midpoint row and direction before cumulative rounding passed 72 of 72 on flat ground. These are calibration windows. They establish neither held-out accuracy nor coverage of unoccluded 300 m views. The new Low deal serves 19 courses over 33.113 km.

The Lenox camera is `cam=2611,-10468,209,72,170` at 1920 × 1080 in clear weather on 29 December, noon and 21:00 Atlanta time. Both tiers admitted the near landmark, parking and street reservations. The close camera looks into the frontage lot. No moving arterial centre projected inside it at either clock. A [wider daytime view](../log/buckhead-traffic-pr4/peachtree-high-day.webp) at `1700,-9890,35,44,550` had two projected traffic centres on each tier. Projection does not test occlusion.

| Tier | Lenox stills | Parked submitted / projected | Selection bytes | Triangles | Draws |
|---|---|---:|---:|---:|---:|
| Low | [Day](../log/buckhead-traffic-pr4/lenox-low-day.webp) · [Night](../log/buckhead-traffic-pr4/lenox-low-night.webp) | 323 / 61 | 66,323,478 | 844,265 | 117 |
| High | [Day](../log/buckhead-traffic-pr4/lenox-high-day.webp) · [Night](../log/buckhead-traffic-pr4/lenox-high-night.webp) | 809 / 156 | 116,374,022 | 1,080,800 | 153 |

These selection totals still include the original reservations. The High night car at (−83, −6569) stayed present [at the edge](../log/buckhead-traffic-pr4/high-edge.webp) and [after R16 released](../log/buckhead-traffic-pr4/high-north.webp). The road height changed by 0.24 m as the terrain changed. The peak was 98 programs with and without traffic, falling to 97 after release. A separate two-head fixture kept three programs with either host heads alone or host and strip heads. The real ground plan has no controllers yet. On Low the reverse trip from the strip left R16 pending at the edge, so that trip cannot verify host release.

## Low profile reading

Keep all 36 Low cars. Cache 32 steps of 2 m and their shared endpoint only after the distance and view tests. A 64 m page uses 825 B across five arrays. Drop untouched pages each update and reset on terrain changes. The host and High retain full profiles. On the pinned coarse and sharp surfaces, paged Float64 agreed exactly with the full profile at 264,887 valid points per pass, sampled every 0.125 m. Both methods returned no height at 22 samples per pass. Float32 saved another 5,016 B at the peak pose but changed some results by up to 5.42 mm. Keep Float64 and the original step.

The morning sweep samples each second from 06:00 to 09:00 Atlanta time on 29 December. Test car positions and intersections of their 800 m reach circles, including horizontal cuts at the join. No frustum or building occlusion. These are sampled maxima, not continuous bounds. Peak profile pose (1111.282, −10272.371) at 08:39:53 used 19 pages. The peak for triangles can occur at another clock.

| Host at that pose | Eager peak B | Resident B | Replacement B | Paged peak B | With 25% B | With Float32 and 25% B |
|---|---:|---:|---:|---:|---:|---:|
| Empty | 822,145 | 169,761 | 77,043 | 246,804 | 308,505 | 302,235 |
| R16 | 600,376 | 21,915 | 3,120 | 25,035 | 31,294 | 25,024 |
| Brookwood Station and R16 | 613,180 | 30,451 | 7,388 | 37,839 | 47,299 | 41,029 |
| Six rows | 612,184 | 29,787 | 7,056 | 36,843 | 46,054 | 39,784 |

Use **308,505 B** for admission pending the Low owner’s integration. The empty-host fixture measures 74,019 B of body geometry plus 3,024 B of instance arrays, 84 B per slot, no separate Low copies. Count resident CPU and GPU geometry, CPU profiles and the replacement’s cold CPU geometry before disposal. This counts typed buffers, excluding JS objects, garbage awaiting collection and driver overhead. No 4 m experiment was needed. The fixture test replays the peak with no host.

| Reach test | Most cars | Most triangles |
|---|---:|---:|
| z = −6500 | 4 | 1,516 |
| z = −6900 | 5 | 1,864 |
| First 800 m | 7 | 2,628 |
| Whole strip | 14 | 5,292 |

Five draws at peak. A deliberately loose 10 m grid of enlarged course bounds permits 26 cars and 9,816 triangles overall. Repeat the sweep when adding trucks, controllers, deck lanes or ramps. The Studio report includes the probe, logs and camera scripts. This branch leaves the admission constants and opening gate with the Low squares owner for the Lenox swap.

## Final review checks at 817b03b79

The corrected lane table at `8417c08ec` reproduces all 15 limits. The GA 400 pack at `2ea104900` uses the original pin for High and the road overlay for Low. Both show the Peachtree deck. Only High draws I-85 and the two outer High cells on this branch still use Low geometry. The supplied pack expects a different placeholder board (6a565ba86 vs 79709186a locally). The ground-colour warning in these stills remains visible. Do not use this mixed build for publication.

Start at `cam=2234,-10404,0,55,421` on 29 December 2026, 17:00 and 21:00 Atlanta time. Move down Peachtree to z = −6500 and check the ramps and deck approaches. The Studio report has all 88 frames. Selected views follow.

| Tier | Peachtree slip at 17:00 and 21:00 | Corridor |
|---|---|---|
| Low | [Day](../log/buckhead-traffic-pr4/slip-low-day.webp) · [Night](../log/buckhead-traffic-pr4/slip-low-night.webp) | [Approach](../log/buckhead-traffic-pr4/p8397-low-day.webp) · [Edge](../log/buckhead-traffic-pr4/p6500-low-night.webp) |
| High | [Day](../log/buckhead-traffic-pr4/slip-high-day.webp) · [Night](../log/buckhead-traffic-pr4/slip-high-night.webp) | [Approach](../log/buckhead-traffic-pr4/p7145-high-day.webp) · [Headlights](../log/buckhead-traffic-pr4/p9896-high-night.webp) |

All 88 frames held the street reservation. Of 122 submitted strip poses, 71 centres projected into the frame before occlusion. The nearest centre to any lane-table centreline was 31.99 m away, and the nearest to the excluded slip point was 168.19 m away. No tread entry appeared in these samples. The sampled centre height differed from the drawn ground by at most 4.27 mm. The actual body origin uses both axle heights plus 3 cm. Its range relative to the ground at the centre was −2.4 to +6.8 cm. No obvious floating or sinking in the inspected stills. This does not certify every wheel. A controlled replay of the Peachtree cut at (2164.52, −10295.33) on both tiers showed opacities 1, .75, .5, .25 and .008 at 12, 9, 6, 3 and .1 m before the cut, then no car beyond it.

**Low release remains unverified.** Starting at z = −6200 after a fresh bake, both control and active builds held the destination pending through −6500 without mounting R16. Both settled at −6550 and peaked at 82 programs. A Low car stayed at (−74, −6541) through this transition. Repeat with the Low owner after the Lenox swap before publication.

The shader test compiles the clipping hook for host, joined and parked materials. Omitting the joined edge argument in a test build failed on −100000000 instead of −6500. Run `node web/scripts/tiles/traffic-clipping.mjs` under the Studio lock for the WebGL test. The committed probe used a single Three.js instance and returned 8132, 0, 8132, 8132 pixels and 3 programs before and after. The tile and traffic suites passed 264 tests, skipping one optional TILE_INDEX check. The web type check and strip-off scan passed with 45 outputs and zero leaks. The local bake passed six checks and skipped the optional tile bake. No phone timings or publication decision.

The review follow-up checks the joined span endpoints and lengths against four independent chainage intervals on Peachtree and Piedmont. All six ground-traffic tests passed. Substituting an empty limits table failed at the first Peachtree cut with an 83.01 m endpoint error. All 15 cut identifiers must resolve in the archive.
