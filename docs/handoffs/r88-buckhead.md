# R88 · Buckhead streets, stations and through trains

Live 31 December 2026 at 20:48 Atlanta time. The release coordinator reported
1,039 matching live files, Worker `a9f74ef1-8010-4259-9577-46935c240636`,
rollback R87 `f4231c3e`. Live checks found 26 trains and 144 buses, all with
a route. Live buses were visible on Peachtree in Buckhead.

**Candidate verified.** Source `3a2f94fef699b16592c46065d3777b7cc7ea82c7`.
The two production builds matched across 1,041 files. Candidate manifest SHA-256
`b7f3dbb683d81f8032c3dc4d415b5bbef4182e4328e8c0923feae06e3dc3bde6`.
The served pack passed the `lenox-v1` marker and road pin `c6285d53` checks.

## What shipped

| PR | Main commit | Change |
|---|---|---|
| [#1569](https://github.com/samsolomon/sim-atlanta/pull/1569) | `81c5476fb` | City station search shows the station name and scheduled lines. |
| [#1566](https://github.com/samsolomon/sim-atlanta/pull/1566) | `1180f1717` | Live MARTA buses continue through Midtown and Buckhead. |
| [#1564](https://github.com/samsolomon/sim-atlanta/pull/1564) | `cf5e5f45d` | Illustrative people appear in Buckhead. |
| [#1562](https://github.com/samsolomon/sim-atlanta/pull/1562) | `ce3d00936` | Low street traffic runs on six Buckhead corridors. |
| [#1567](https://github.com/samsolomon/sim-atlanta/pull/1567) | `68d4e55ef` | Warmer station lighting in the strip. |
| [#1563](https://github.com/samsolomon/sim-atlanta/pull/1563) | `5d1e72ce2` | The scheduled Crescent and illustrative Norcross freight continue through Buckhead. |
| [#1559](https://github.com/samsolomon/sim-atlanta/pull/1559) | `3a2f94fef` | GA 13 deck markings blend into the S1 paint at the oblique cut. |

## A16 Low

The coordinator accepted all six rows. Each used a fresh Chrome tab at
384 × 692 CSS px with cache disabled. These were untimed checks on the frozen
preview. Live rail and weather endpoints were absent as expected. No renderer
context loss was reported.

| Row | Result |
|---|---|
| 1 · West | From `1000,-6900,0,53,540` to z −6400, R16 mounted after 18.70 s. 1,924 frames, 62.7 fps, 133 ms maximum gap, 83 programs, peak 1,304,121 triangles. |
| 2 · Brookwood cold open | At `1300,-6000,0,55,370`, Downtown was ready in 6.33 s and R16 in 40.72 s. Settled over 1,076 frames at 89.6 fps, 33 ms maximum gap, 83 programs, peak 669,125 triangles. The [#1550](https://github.com/samsolomon/sim-atlanta/issues/1550) goal of under 20 s remains open. |
| 3 · GA 13 | At `2200,-6500,22,45,150`, S1 mounted in 31.74 s. The oblique blend matched the approved view. The change in ground resolution remained visible. 759 frames, 63.3 fps, 111 ms maximum gap, 82 programs. |
| 4 · Crescent crossing | At `1394,-6500,-64,51,245`, the same nine cars stayed visible for 1,426/1,426 frames over 16.19 s. The lead moved from z −6569.03 to −6449.25 across −6499.50. Maximum steps were 0.0181 m vertically and 1.31 m along z. |
| 5 · Cold Crescent slot | Normal and 12 s delayed timetable reads completed at 0.74 and 12.86 s. City was ready at 6.32 and 18.20 s respectively. No Norcross freight appeared in 912 / 908 pre-passage frames or 1,426 / 1,422 crossing frames. Both crossings showed nine cars throughout. The unreserved 29 December control showed 18 freight cars in 305/305 and 309/309 frames. |
| 6 · Bus Follow | Two injected Peachtree fixes at x −64 kept one bus and Follow active for 2,008/2,008 frames, z −6468.03 to −6530.12. Maximum vertical step 0.0283 m. The raw Route 23 repeat held for 6,698/6,698 frames, maximum 0.068 m moving and 0.386 m including the stationary mount. |

Both bus fixtures showed “Route unavailable”. The first supplied a short name
and the repeat bypassed the Worker's route mapping. These checks establish
Follow continuity. The live route check above used the deployed service.

**Desktop and outstanding comparison.** The coordinator's browser checks passed
across 20 views at 60 fps with a 31 ms gap. Separately, `low-r16` mounted
12/13 in the reported check on `4a4cfeaef`. The comparison of `1180f1717`
and `3a2f94fef` was pending at release. No cause established.

## Timetable and feeds

The release builder's input and the candidate agree on the SHA-256 of
`data/ga/timetable.json`,
`60cc648f1155401c94fe7fd637dffe1ff1b774a74d47058cda5db7e41e81645f`.
The coordinator's Amtrak note (`d7a29273`) concerns train 20, whose first
service date in the shipped timetable is 1 January 2027. The phone replay
used southbound 19, trip `amtrak:trip:0-50400-20261229`. On 30 December it
opened at 13:16:40 UTC and advanced within the 13:15–13:40 UTC slot for the
13:30:39.715 crossing.

The release feed record keeps MARTA unchanged. The Amtrak archive covers
27 December 2026 through 27 December 2027 with 21 Crescent trips across
train numbers 19 and 20.
