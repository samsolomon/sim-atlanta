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
