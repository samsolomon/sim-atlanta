# R89 · Lane centring, camera-row-first and the refused east row

Live 31 December 2026 at 22:22 Atlanta time. The release coordinator reported
1,044 matching live assets, 25 trains and 132 buses, all with a route.
Worker `d7ed7698-3deb-4a07-9c54-87c203e83fa3`, rollback R88
`a9f74ef1-8010-4259-9577-46935c240636`.

**Candidate verified.** Source `ccc7e3472da262310c051789576f231438f7190f`.
The candidate had 1,046 entries, all matching manifest SHA-256
`b6ef462366da29f21e74f8eb503722546f9f67f17af05383d0474055c63b0dd7`.
Release timetable `60cc648f`, road pin `c6285d53`, marker `lenox-v1`. The
timetable and GTFS feeds are unchanged from R88, so `pipeline/feeds.json` needs
no change.

## What shipped

| PR | Main commit | Change |
|---|---|---|
| [#1577](https://github.com/samsolomon/sim-atlanta/pull/1577) | `13ede8a7e` | Arterial cars sit on the painted lanes through downtown and Midtown. |
| [#1581](https://github.com/samsolomon/sim-atlanta/pull/1581) | `29a07512c` | City starts with the camera row's existing dependencies. |
| [#1576](https://github.com/samsolomon/sim-atlanta/pull/1576) | `ccc7e3472` | A refused Low east row loads under a manual camera. |

## A16 Low

Frozen production preview of the candidate on the A16 at Low. Cold tabs with
cache disabled. The static preview has no live rail or weather endpoints.
Route 23 used synthetic GPS reports in the tab.

| Row | Result |
|---|---|
| Spring | Ready 7.578 s, Upper 22.268 s. Pickup clear of the stripe. |
| Edgewood | Ready 7.193 s. Three streetcar sections at x 577.12, 584.29 and 591.46. |
| Brookwood cold open | Ready 6.641 s, Station 28.017 s, R16 38.129 s, King 39.772 s. The previous build took 40.72 s to R16. |
| Lenox | Ready 6.726 s, cover 9.484 s, children 10.201 s. |
| Downtown | Ready 6.828 s, King 8.660 s. |
| S4 to S5 stop | Stop at z −3098.90. S5 mounted 2.20 s after release, with ground adjustment 0.247 m in ten steps, largest 0.056 m. |
| Route 23 out and back | One bus and continuous Follow on 12,104/12,104 frames. Outbound max z step 1.391 m, return 0.426 m. |
| 10th Street lane | The eastbound sedan sat 2.7500, 2.7501 and 2.7499 m right of the road axis at x 528.57, 609.72 and 616.66. The short bend at x 521.26 measured 3.266 m against a single segment. |

A first Route 23 return fixture reversed heading and crossed the join in one
observation, causing a 62.43 m snap. That was a fixture error. The repeat
reports the southbound heading before the crossing and passed. The first
10th Street viewpoint was blocked by a building.

## Still open

`low-r16` mounted 12 of 13 in the fly-over check on both `1180f1717` and
`1d385fa82` ([#1584](https://github.com/samsolomon/sim-atlanta/issues/1584)),
so it predates R89. The phone mounts R16 at the stay and visit samples. The
[#1550](https://github.com/samsolomon/sim-atlanta/issues/1550) target of R16
under 20 s remains open.
