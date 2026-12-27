# Seasonal far trees · #1306 · PR #1312

**Visitor release note**
Faraway trees follow the season. Distant areas look wet in rain.

Codex owns the tree change on `samsolomon/seasons-far`. The lead handles the push and merge decision. Main `523fee763` includes #1313 and the #1319 revert. The approved implementation is `5e4794e3c`. The web patch ID stayed `54d318a208918cbee23b17b296936db41c021296` through the rebase. Run `pnpm data:bake` and rebuild the web app for release because the transport fingerprint covers site sources. No worker, format, paid calls, shader, texture or draw additions. The strip remains off.

## Approved look

- [Four seasons in Ansley Park](../log/seasons-far/02-seasons.webp) and [January comparison](../log/seasons-far/01-winter.webp). The baseline is the live painter on main. The old draft's bare radius of 35% left 12.25% of a circle's area. It also changed the order of overlaps and marked every crown as managed turf. Those changes made the canopy appear sparse. No tree records were lost.
- Each row still uses its original `treeLowCount` prefix. Counting the actual canvas arcs as a multiset of x, z and radius preserves duplicates. R16 and S1–S11 total 9,829 per tier. All four picks matched main exactly, including each radius. Packing radii in decimetres preserves mapped tenths in the existing 117,948 bytes. The test includes a 6.3 m circle.
- For #1307, call `farCrown(cellRandom(x, z), farCrownDay(sceneryDay(clockDay)), mappedIndex)` with the original row index. Preserve full radii. The four autumn passes use the live colours and overlap order. Spring has a few muted blossoms. Winter's grey-brown `#875c5d` goes on at **50% on both tiers** in a single nonzero fill, so overlaps cannot darken it. Solid muted evergreens use the existing managed-green mask in winter. Species are illustrative. No visitor control for strength.
- [Full board](../log/seasons-far/05-board.webp), [night](../log/seasons-far/04-night.webp) and [rain](../log/seasons-far/08-rain.webp). Wet distant ground and buildings come from #1313. Clear shots use 15 January 2027, 14:00 EST, night 22:00 EST. City desktop Chrome at 1440 × 900, DPR 1. All 12 far forms requested. The Ansley lens is 3× at `1350,-4550,0,35,6000`, shifted 1,300 m east.
- A pick updates visible, hidden and incoming rows. Auto selects ten calendar samples. Each retained row allows 2,048 crowns, 512 ground rail points and a 512 KiB PNG snapshot. Decode one at a time. A refused snapshot leaves the first paint. A refused decode keeps that row's last paint until a different day. No refetch. Mark each changed texture once after the pass.

## Browser checks

[Summer to Winter](../log/seasons-far/06-fade.webp) showed no visible snap on either tier. The last of twelve bitmap draws began at +28.4 ms Low and +58.8 ms High. High's near trees led by one frame under a 96.7% opaque overlay. By 227–246 ms the near and far halves agreed within one percentage point. The overlay disappeared at +1,524 and +1,532 ms. No change in crown width or late switch in the frames two seconds later. Camera via `__setView(0,25,6000,1350,-4550,5)` with lens shifted 450 m east. Labels are screenshot request starts. Bitmap calls measure canvas work, not GPU presentation.

[Winter swap](../log/seasons-far/03-swap.webp) at `2650,-4550,0,48,850`. The same wooded crop (x 320–999, y 690–823) measured 133.2 far and 143.7 near on Low, 131.8 far and 114.5 near on High, using weighted sRGB luma on a 0–255 scale. High still gets darker as more trees, limbs and shadows arrive. The near and far cameras share x, z and orbit parameters. The ground sample changes by 1.35 m when detail mounts.

[Low S6/S7](../log/seasons-far/07-seam.webp) at `2650,-1930,0,0,1500` from full board. A faint band above the road already exists on main. No new continuous seam after picking Summer then Winter. City clamps the tilt to 20°.

## Low timings after #1319

Private desktop Chrome at 384 × 692, DPR 1. Throttling started after boot. Each run began on S3 with two far maps, changed Summer to Winter, then returned to R16 with three maps. Checked all 16 records. Fixed clock, clear weather, local Vite and no live worker. Both builds used the same staged data and rebuilt stale downtown streets in-browser. These measurements cover the entire page. They cannot attribute a task to the painter or predict an iPhone result.

Run order with the longest season and return tasks in milliseconds

| Run | CPU | Build | Season | Return |
|---|---|---|---:|---:|
| 1 | 4× | main | 59 | 64 |
| 2 | 4× | PR | 59 | 66 |
| 3 | 6× | main | 92 | 93 |
| 4 | 6× | PR | 92 | 95 |
| 5 | 4× | main | 60 | 60 |
| 6 | 4× | PR | 55 | 69 |
| 7 | 6× | main | 88 | 98 |
| 8 | 6× | PR | 85 | 98 |

Cells below show minimum / median / maximum over the two runs on each side. Duration and frame gap columns are milliseconds. Each p95 uses nearest rank within its own run. Peak is frame-sampled JS heap. GC is CDP used heap after collection, excluding backing storage.

| CPU | Step | Build | Tasks | Longest | Task p95 | Gap max | Gap p95 | Peak MiB | GC MiB |
|---|---|---|---:|---:|---:|---:|---:|---:|---:|
| 4× | season | main | 1 / 1 / 1 | 59 / 59.5 / 60 | 59 / 59.5 / 60 | 50.0 / 58.4 / 66.7 | 16.8 / 16.8 / 16.8 | 333.2 / 333.4 / 333.6 | 111.7 / 111.8 / 111.8 |
| 4× | season | PR | 1 / 1 / 1 | 55 / 57 / 59 | 55 / 57 / 59 | 66.6 / 66.6 / 66.6 | 16.8 / 16.8 / 16.8 | 333.3 / 333.5 / 333.6 | 111.7 / 111.8 / 111.9 |
| 4× | return | main | 1 / 1 / 1 | 60 / 62 / 64 | 60 / 62 / 64 | 50.1 / 58.3 / 66.6 | 16.8 / 16.8 / 16.8 | 706.7 / 738.4 / 770.1 | 122.6 / 122.7 / 122.9 |
| 4× | return | PR | 2 / 2 / 2 | 66 / 67.5 / 69 | 66 / 67.5 / 69 | 66.6 / 66.6 / 66.7 | 16.8 / 16.8 / 16.8 | 754.8 / 757.0 / 759.3 | 122.9 / 123.0 / 123.1 |
| 6× | season | main | 1 / 1 / 1 | 88 / 90 / 92 | 88 / 90 / 92 | 83.2 / 99.9 / 116.6 | 16.8 / 16.8 / 16.8 | 333.4 / 333.5 / 333.6 | 111.7 / 111.7 / 111.8 |
| 6× | season | PR | 1 / 1 / 1 | 85 / 88.5 / 92 | 85 / 88.5 / 92 | 83.4 / 91.8 / 100.1 | 16.7 / 16.7 / 16.7 | 333.5 / 333.6 / 333.6 | 111.8 / 111.8 / 111.8 |
| 6× | return | main | 3 / 4 / 5 | 93 / 95.5 / 98 | 93 / 95.5 / 98 | 100.0 / 100.0 / 100.0 | 16.8 / 16.8 / 16.8 | 708.8 / 736.5 / 764.2 | 122.7 / 122.7 / 122.8 |
| 6× | return | PR | 2 / 2.5 / 3 | 95 / 96.5 / 98 | 95 / 96.5 / 98 | 83.3 / 91.6 / 99.9 | 16.8 / 16.8 / 16.8 | 701.1 / 713.4 / 725.7 | 122.6 / 122.7 / 122.8 |

**The 4× return missed parity.** The longest season-change task tied or improved in every pair. The 4× returns took 66 and 69 ms on the PR against 64 and 60 ms on main. Both PR runs had an additional task of 50 or 51 ms around 1.15 seconds into the return. The longest tasks started more than ten seconds in on both sides. At 6× the PR's 95 and 98 ms returns fit within main's 93–98 ms range. No ceiling changed. Two runs per side do not establish a cause.

The exclusive window ran 12:32:17–12:37:34 ET (5 min 17 s versus 6–8 min estimated). The queue opened at 12:31:14. While still queued, we replaced the two source archives with the rebased pair. The timed harness records their hashes at launch. The two hashes before launch in window.log describe the queue request only. The lock is released. Evidence under the lead's `reports/seasons-far/crowns/final/` includes window.log, all 16 step records, stats.py and the Chrome captures.

## Checks and time

The 60 focused tests passed before rebase. The first broader run crossed the rebase and mixed two versions of the north-row mocks. A clean run resolved those failures and identified two stale staged ground bakes. Ran `pnpm data:bake` locally. The release suite uses CI's browser skip, with separate private Chrome captures above. No phone run.

The clean `pnpm test:release` passed with 32 Rust tests, pipeline checks, 3,253 web tests (30 skipped) and 31 worker tests. `pnpm --filter web build:app` passed TypeScript and Vite. Logs are in the same report directory under bake.log, release.log and build-final.log. The earlier production perf numbers were for the superseded smaller crowns. Only the eight dev timing runs above apply to this revision.

Builder time on 27 December, Atlanta time, rounded to minutes. The first sheet took 5 minutes from 11:48 to 11:53 against 12–20 estimated. The warmer comparison followed at 11:57. The approval hold lasted until 12:28. Final proof, rebase, timed runs, rebake, tests and handoff ran from 12:28 to 12:43, 15 minutes against 8–15 estimated. Total builder time about 0.40 hours, or 0.91 hours elapsed including the hold.

## Seasonal row joins · 27 December 2026 · before R80

Codex owns `samsolomon/seams-refresh` from main `8b0ee2a40`. The lead reviews and pushes. Commit `e9e72894d` brings in the row-cap test from `97a05cbb8`. Implementation and expanded regression are in `1319e90a6`. No changes to #1312. Run `pnpm data:bake` and rebuild the web app before release because the source fingerprint changed.

The Low S6/S7 join at z −1930 used to cut through texel 1142. Desktop Safari cleared 405 of its 425 pixels on a season pick. Every row now rounds both edges relative to the same strip origin. Low S6 owns [1000, 1143) and S7 owns [1143, 1300). High shares edge 2285. Initial ground paint, PNG, copy, clip, crowns and rail use those same dimensions. R16 keeps its separate map. No extra rendering textures, draw calls or programs.

[Desktop Safari Low after the second Winter pick](../log/seasons-far/09-safari-seam.webp) at `2650,-1930,0,0,1500`, 15 January 2027 at 14:00 EST. Both far forms were visible. No dark line in the inspected stills. SafariDriver advanced frame and timer callbacks in its hidden desktop window and captured the rendered canvas. No iPhone or timing claim.

* Fresh Winter and fresh Summer, then Winter → Summer → Winter from that Summer start. All 12 far rows requested at `400,-2700,15,35,22000` with `east=1&eastfar=all`. In desktop Safari 27.3.1 and Chrome on Low and High, all 40 maps (strip and R16) had **zero fully transparent texels**. Both Winter picks matched one another byte for byte.
* Both scanlines at each of the ten joins matched fresh paint exactly in Chrome and within one channel level in Safari. Across each full strip Safari stayed within two levels. Chrome differed by more than two levels at up to 14 Low and 35 High pixels away from joins, consistent with antialiasing at different canvas origins. R16 matched fresh paint exactly.
* 66 focused tests passed, including real staged Low crown counts, ground rail points and all 24 PNG sizes. The Chrome test checks fresh paint, each join and the whole texture after each pick. Injecting main's fractional refresh into the test server made it fail at Low y=1143. Run `pnpm --filter web exec vitest run tests/far-retention.test.ts` with staged data and Chrome. The coordinator has the raw maps, stills and logs under `reports/seasons-far/seams/`.

Local rebake, TypeScript and Vite build passed. This checkout lacks the optional Studio art map, so do not deploy this local build. The release suite passed 32 Rust tests, pipeline checks, 3,267 web tests and 31 worker tests. CI-style browser skip excluded 31 web tests. The dedicated Chrome regression and both desktop browser runs above were separate. No timed benchmark. Builder time was 0.12 hours on 27 December, 13:07–13:15 EST.
