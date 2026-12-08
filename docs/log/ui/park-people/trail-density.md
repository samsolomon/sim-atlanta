# Eastside Trail density (2026-12-08)

The comparison uses merge base `f04f6fdeb` and code head `756539e85` on the same data.
Both show the Ponce de Leon crossing at 15:00 on Saturday, November 21, with `east=1`.

| Tier | Merge base | Trail density |
| --- | --- | --- |
| High | ![High before, eight figures in the camera frustum](trail-density-high-base.jpg) | ![High after, 22 figures in the camera frustum](trail-density-high-head.jpg) |
| Low | ![Low before, three figures in the camera frustum](trail-density-low-base.jpg) | ![Low after, ten figures in the camera frustum](trail-density-low-head.jpg) |

The 300 m trail camera was identical between each pair. [High](http://127.0.0.1:5301/?view=city&east=1&q=high&t=2026-11-21T15:00:00-05:00&speed=0&dev&slice=0&cam=2518,-2130,13,50,300) · [Low](http://127.0.0.1:5301/?view=city&east=1&q=low&t=2026-11-21T15:00:00-05:00&speed=0&dev&slice=0&cam=2518,-2130,13,50,300)

The Orca preview stalled before the first native animation frame. For these stills and counts only,
a temporary Vite middleware used a timer to drive the same scene renderer. The stills are 1440×900
canvas readbacks after East S6 mounted. The High canvas includes the glass backing for the HTML controls.

## Figures at 15:00

Counted on the 583.9 m East S6 route in the mounted scene. Eligibility applies the clock and sky
threshold of 0.789 before frustum culling. In-frame counts are the figures submitted to draw from the
matched camera. Buildings and trees may cover some of them.

| Tier | Eligible, base → head | Metres per figure, base → head | In frame, base → head | Head cyclists on S6 |
| --- | ---: | ---: | ---: | ---: |
| High | 23 → 60 | 25.4 → 9.7 | 8 → 22 | 18 of 60 |
| Low | 11 → 30 | 53.1 → 19.5 | 3 → 10 | 13 of 30 |

The 150/300 figure cap still applies. On High, the 420 m Historic Fourth Ward Park view had 60 park
figures on each revision. The 1,500 m view with East S7 detailed had 61 on each revision, while
the trail figures in that frame went from 28 to 67. Both views stayed below the cap. The earlier
pre-rebase checks reported 44 → 43 park figures in a park-only view and about 80 → 58 in a wide
view that reached the shared cap. [Park camera](http://127.0.0.1:5301/?view=city&east=1&q=high&t=2026-11-21T15:00:00-05:00&speed=0&dev&slice=0&cam=2454,-1595,0,55,420) · [Wide camera](http://127.0.0.1:5301/?view=city&east=1&q=high&t=2026-11-21T15:00:00-05:00&speed=0&dev&slice=0&cam=2500,-1910,0,50,1500)

## Studio frame time

Two fresh headless Chrome passes per camera, motion, tier and revision with `scripts/perf-run.mjs`.
Both started at Saturday 15:00 with the clock advancing at 1×. Low was 384×692 at DPR 1 with
6× CPU throttle. High was 1440×900 at DPR 2. Each sample ran for ten seconds with native browser
scheduling. The moving pass used `motion=pan`. The park and trail runs mounted East S7 and S6
respectively, with the cameras above and the usual production scheduling.

All 32 passes held 60.0 fps. Frame p95 was 16.7–16.8 ms across both revisions, a 0.1 ms observed
spread. Low geometry matched in all eight pairings.

| Tier and view | Frame p95 ms, base → head | Update p50 ms, base → head | Geometry MB, base → head |
| --- | --- | --- | --- |
| Low park still | 16.8/16.7 → 16.8/16.8 | 1.3/1.1 → 1.1/1.2 | 154.3/154.3 → 154.3/154.3 |
| Low park pan | 16.7/16.7 → 16.7/16.7 | 1.7/1.5 → 1.6/1.5 | 154.3/154.3 → 154.3/154.3 |
| Low trail still | 16.7/16.8 → 16.8/16.7 | 1.4/1.0 → 1.0/1.0 | 159.6/159.6 → 159.6/159.6 |
| Low trail pan | 16.8/16.7 → 16.8/16.7 | 1.6/1.5 → 1.6/1.6 | 161.3/161.3 → 161.3/161.3 |
| High park still | 16.7/16.8 → 16.8/16.8 | 0.9/0.8 → 0.9/0.9 | 230.0/230.0 → 230.0/230.0 |
| High park pan | 16.7/16.8 → 16.8/16.7 | 1.1/1.0 → 1.0/0.9 | 230.0/230.0 → 230.0/230.0 |
| High trail still | 16.7/16.7 → 16.7/16.8 | 0.9/0.9 → 0.8/1.0 | 234.3/234.3 → 234.3/234.3 |
| High trail pan | 16.7/16.7 → 16.7/16.8 | 0.9/1.1 → 1.1/1.0 | 236.8/236.8 → 236.8/236.8 |

## East performance budgets

Both production builds ran the two named entries with `east=1` using
`PERF_ONLY=high-night-board,low-east-walk PERF_QUERY='&east=1' pnpm test:perf --no-build`.
The Low heap peak uses the harness's forced-GC samples throughout the east walk.

| Metric | Base | Head | Ceiling |
| --- | ---: | ---: | ---: |
| Low east-walk peak heap (MB) | 348 | 348 | 355 |
| Low east-walk peak geometry (MB) | 173.6 | 173.6 | 190 |
| Low east-walk final geometry (MB) | 172.7 | 172.7 | 190 |
| Low close trail geometry, higher of still and pan (MB) | 161.3 | 161.3 | 190 |
| High night full-board draw calls | 486 | 486 | 495 |
| High night full-board programs | 94 | 94 | 100 |

The full `pnpm test:perf` suite on the code head passed all 26 entries and both program sweeps
with zero retries. The largest Low geometry reading in that suite was 184.5 MB on the R16 view.
