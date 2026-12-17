# East at night · 17 December 2026

East-night-build owns implementation 157f236c2 on 92f1e7ed0. City coordinator
owns the A16 comparison and merge decision. [Matched views](../log/east-night/summary.jpg)
and [Ansley detail](../log/east-night/ansley-detail.jpg) show R54 then the change.
The High trip from Poncey to [R16](../log/east-night/poncey-main-high-2200-r16.jpg),
[board](../log/east-night/poncey-main-high-2200-board.jpg) and
[back](../log/east-night/poncey-main-high-2200-return.jpg) held seven rows at 97 programs.

Studio evidence lives in ~/Developer/ref/codex-batch/reports/east-night-build/
(tests.log, snow.log, rebake.log, build.log, shots.log, review.log, perf.log).
The web suite passed after rerunning the occupied-port snow test on 5414.
Run pnpm data:bake before rebuilding and deploying web/dist because downtown
transport fingerprints include site sources. No file format or Worker change.

## Device gate

Serve the R54 source fb206fe7e plus this patch from
~/Developer/ref/codex-batch/reports/east-night-build/r54/web/dist.
Use the same origin and cache state for each build. Replace the loopback
host with the Studio host when testing over LAN. Compare cold ready and
settle, sustained night p50/p95 and dropped frames across row replacements.
Repeat the walk and zoom out and back, watching for a tab reload, a blackout
or new occupancy in the same view. Hold for any repeatable regression, with
8 seconds ready and 30 fps as device targets.

- [Cold ready](http://127.0.0.1:5410/?view=city&q=low&t=2026-12-17T22:00:00-05:00&perf=run)
- [Night board](http://127.0.0.1:5410/?view=city&q=low&t=2026-12-17T22:00:00-05:00&perf=run&open=board)
- [Night east walk](http://127.0.0.1:5410/?view=city&q=low&t=2026-12-17T22:00:00-05:00&perf=run&motion=route:eastwalk&east=1)
- [Twilight swaps](http://127.0.0.1:5410/?view=city&q=low&t=2026-12-17T17:50:00-05:00&perf=run&motion=route:eastwalk&east=1)
- [Poncey-Highland](http://127.0.0.1:5410/?view=city&q=high&clean&t=2026-12-17T22:00:00-05:00&cam=2900,-1550,0,58,2300)
- [Ansley Park](http://127.0.0.1:5410/?view=city&q=low&clean&t=2026-12-17T22:00:00-05:00&cam=880,-4600,-30,55,1800)
