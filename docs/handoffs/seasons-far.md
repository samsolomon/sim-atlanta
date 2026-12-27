# City far crowns · #1306

Codex owns integration on `samsolomon/seasons-far`, code `d0859823d` from `f1fd6dc1e`. Lead pushes. Run the normal release `pnpm data:bake` and web rebuild after R79. The downtown transport fingerprint includes all site sources. No new data format, paid calls, worker changes or strip changes.

- The shared helper takes the mapped crown seed from world coordinates and City's scenery day. Its scale multiplies the source radius. The canvas painter uses the existing managed-green mask so lawn dormancy leaves evergreens green.
- All 12 maps cover 9,829 dominant trees, 117,948 bytes of packed positions and radii, plus 562 ground rail points. Each row admits at most 2,048 crowns, 512 rail points and one 512 KiB PNG. One decoded base at a time, at most 560,000 bytes Low or 2,240,000 High on this board. No refetch. Refused snapshots leave the initial paint in place. A failed decode keeps the previous paint until the next different day.
- The existing east and R16 canvas uploads together cost about 3.96 MB Low or 15.84 MB High before mips. The season pass marks each changed texture once. Auto changes ten times a year. Days 349–70 use 15, 71–86 use 80, 87–101 use 93, 102–127 use 111, 128–159 use 145, 160–273 use 195, 274–300 use 290, 301–318 use 312, 319–332 use 326 and 333–348 use 340. Presets land on their exact City dates.
- Separate weather estimate (1.5–3 hours). Far land and masses lack the near wet darkening. Add a wet setter for east and R16, initialise late meshes and check matched dry and rainy swaps. Out of scope here.
- Proof and logs live in the coordinator's reports/seasons-far directory. No GO requested.

## Untimed evidence

- The 12 PNGs measured 596,388 bytes Low and 1,517,867 High. The largest was 210,455 bytes. See [January](../log/seasons-far/01-winter.webp) and [April leaf-out](../log/seasons-far/02-seasons.webp). The winter swap retains dark green crowns in place. Detailed buildings, shadows and the denser High canopy still arrive together.
- The L3 wet-material hypothesis did not reproduce. In dev rain on Low and High with Show full board (13 mounted areas), DowntownWorld had 45 cached entries and 59 vertex-coloured Lambert mesh references. Both sets contained the same 44 distinct materials. Across 80 World instances per tier, including terrain scenery, no material was missing by identity, on the board or after zooming downtown. No late dry material identified. See `after-{low,high}-wet-{rain,close}.json`. This check excludes the independently drawn east far meshes.
- Type check and production app build passed. Full build produced 253 share entries before the final calendar adjustment. All 47 focused tests and 31 worker tests passed. Removing the held refresh in a disposable copy failed the regression test at the first expected decode. The release run passed Rust and pipeline checks, then reported four web failures. Three port collisions passed on dedicated ports. The remaining follow-north test saw one early R16 request instead of zero, also reproduced on unmodified main with the same staged data. See `release.log`, `browser.log`, `main-follow.log`, `final-tests.log` and `revert.log`.

## Elapsed builder time · 27 December 2026, Atlanta

Original estimate 7–12 hours. Setup, implementation and first tests ran 10:26–10:30. Release checks, calendar refinement and proof preparation ran 10:30–10:37, including the Studio queue. Browser evidence and validation ran 10:37–10:41. The L3 read-only check took 10:38–10:39 within that interval (15 minutes estimated). These are elapsed minutes, rounded. The timing window is separate. See `reports/seasons-far/index.html` for 48 captioned captures and `TIMING.md` for the commands.

## Timed window · 27 December 2026, Atlanta

Queued at 10:42:40. CDP ran 10:44:38–10:47:20 and Low east-far ran 10:47:20–10:49:43 on `45e56bfcf`. Total 5 min 5 s exclusive (12–18 min estimated). No observed interruption or retry. The staged downtown bake was stale, so City built streets in the browser. No thresholds changed.

**Strict parity missed twice.** The 4× return maximum rose from 69 to 75 ms and the 6× season maximum from 87 to 89 ms. There was one main sample per throttle, so no repeat spread is available. Counts held steady. The only season task at each rate started within 3 ms of the pick. These page-level timings cannot assign the difference to a function.

Ordered Low CDP runs, 384 × 692, throttled after boot. Each run changed summer to winter at S3 with two far forms held, then returned to R16 (three held). Durations and frame gaps are ms, nearest-rank p95. Heap columns are MiB. Peak is frame-sampled `performance.memory`, GC is CDP `Runtime.getHeapUsage.usedSize` after collection and excludes backing storage. These dev-server figures use a different route and accounting from the production gate.

| Run | CPU | Build | Step | Tasks | Max | p95 | Gap max | Gap p95 | Peak | GC |
|---|---|---|---|---:|---:|---:|---:|---:|---:|---:|
| 1 | 4× | main | season | 1 | 59 | 59 | 66.6 | 16.8 | 331.6 | 111.8 |
| 1 | 4× | main | return | 1 | 69 | 69 | 66.7 | 16.8 | 768.3 | 123.0 |
| 2 | 4× | after | season | 1 | 57 | 57 | 50.1 | 16.7 | 333.2 | 111.9 |
| 2 | 4× | after | return | 1 | 75 | 75 | 66.7 | 16.8 | 763.0 | 123.1 |
| 3 | 6× | main | season | 1 | 87 | 87 | 100.0 | 16.8 | 333.6 | 112.0 |
| 3 | 6× | main | return | 3 | 95 | 95 | 99.9 | 16.8 | 737.3 | 123.0 |
| 4 | 6× | after | season | 1 | 89 | 89 | 83.3 | 16.7 | 332.2 | 112.0 |
| 4 | 6× | after | return | 3 | 93 | 93 | 100.0 | 16.8 | 745.0 | 123.1 |

Production Low east-far passed with all 12 maps, geometry 141.6 MB steady and peak (210), heap 356 MB after GC (370) and peak (400). Program sweeps peaked at 82 Low and 97 High, zero late compiles. Raw results in `cdp.log`, `gate.log`, `window.log` and the eight per-step JSON files.

## Review

Claude round one on `d0859823d` found stale study transform anchors. Updated the diagnostic scripts only, including the sharp texture return and day argument. Five replacement tests and the candidate camera build passed. The release bake instruction was corrected in the handoff. Low and High desktop Chrome stills checked. No iPhone verification. Composites and study corrections ran 10:49–10:51. See [winter](../log/seasons-far/01-winter.webp), [season ladder](../log/seasons-far/02-seasons.webp), [detail swap](../log/seasons-far/03-swap.webp), [night](../log/seasons-far/04-night.webp) and [board](../log/seasons-far/05-board.webp).

## PR #1312 follow-up · 27 December 2026

Codex checked candidate `d2c7269ca` against main `4e86dc17e` before the lead rebased onto `415e905d2` after #1313. The season web patch ID matches on `48f1daea3`. The combined wet and seasonal tree was not retimed. The lead owns the push. Both visual checks used a private desktop Chrome at 1440 × 900, DPR 1, clear weather and a fixed 14:00 Atlanta clock on 15 January 2027. We requested all 12 far maps from full board and verified that east detail stayed unmounted.

- [Summer → Winter frames](../log/seasons-far/06-fade.webp). No visible snap on Low or High. The last bitmap draw began 37 ms after the pick on Low and 55 ms on High. High's near trees started one frame earlier, while the Summer overlay was still 96.7% opaque. At about 200 ms both halves retained 65% of Summer, and at 734–737 ms both retained about 23%. The overlay disappeared at 1,527 ms Low and 1,529 ms High. The dots stayed put two seconds later. These are canvas and overlay observations. CDP labels give capture request times. Camera via `__setView(0,25,6000,1350,-4550,5)` with the lens shifted 450 m east across the edge of Ansley Park.
- [S6/S7 at full size](../log/seasons-far/07-seam.webp). A faint green band above the road appears on main, on fresh Winter and after Summer → Winter. No additional continuous seam appeared after repaint. A few individual crown pixels differ. Low, `cam=2650,-1930,0,0,1500` from full board, before either detail row mounted. City clamps tilt to 20°. The first main launch lacked staged files and was discarded. The control shown used the same staged data as the candidate.

Visual checks and setup took about four minutes, 11:20–11:24 ET, including cleanup. No separate visual estimate was supplied. Both checks leave the implementation unchanged.

### Low repeats

Queued at 11:24:45 ET. Exclusive run 11:25:19–11:30:39, 5 min 20 s against 6–8 min estimated. The lock was released. All eight runs completed on the same dev route as above. Each began with S3 mounted and S2/S3 far maps held, then added R16 on return. No live worker was running. The fixed clock and clear weather were intentional.

**Neither earlier miss fits the main spread.** The original 4× return went from 69 to 75 ms (+6), versus 64–68 on the two new main runs (4 ms spread). The original 6× season went from 87 to 89 ms (+2), versus 86 both times (0 ms spread). Even including the older main sample, those spreads are 5 ms and 1 ms. The 4× return miss did not recur consistently. Both new 6× returns were slower by 6 and 9 ms respectively, with a 100 ms maximum frame gap on both sides. The first PR return at 6× also had an extra 50 ms task. Both season changes were slower on the PR at each throttle. Strict parity remains unmet. Two repeats per side cannot establish a cause.

Run order, with longest season / return tasks in ms, was main 4× (56 / 64), PR 4× (61 / 65), main 6× (86 / 92), PR 6× (87 / 98), main 4× (57 / 68), PR 4× (59 / 64), main 6× (86 / 91), PR 6× (87 / 100).

Each cell gives minimum / median / maximum across the two new runs per side. Task durations and frame gaps are ms. The p95 columns summarize each run's nearest-rank p95. Heap follows the dev sampling method above.

| CPU | Step | Build | Tasks | Longest | Task p95 | Gap max | Gap p95 | Peak MiB | GC MiB |
|---|---|---|---:|---:|---:|---:|---:|---:|---:|
| 4× | season | main | 1 / 1 / 1 | 56 / 56.5 / 57 | 56 / 56.5 / 57 | 49.9 / 58.2 / 66.6 | 16.8 / 16.8 / 16.8 | 333.3 / 333.4 / 333.4 | 112.0 / 112.0 / 112.1 |
| 4× | season | PR | 1 / 1 / 1 | 59 / 60 / 61 | 59 / 60 / 61 | 66.6 / 66.6 / 66.6 | 16.7 / 16.8 / 16.8 | 331.9 / 332.7 / 333.4 | 112.0 / 112.0 / 112.0 |
| 4× | return | main | 1 / 1 / 1 | 64 / 66 / 68 | 64 / 66 / 68 | 66.7 / 66.8 / 66.8 | 16.8 / 16.8 / 16.8 | 752.6 / 752.7 / 752.8 | 123.0 / 123.1 / 123.1 |
| 4× | return | PR | 1 / 1 / 1 | 64 / 64.5 / 65 | 64 / 64.5 / 65 | 66.6 / 66.7 / 66.7 | 16.8 / 16.8 / 16.8 | 672.8 / 715.0 / 757.2 | 123.0 / 123.1 / 123.2 |
| 6× | season | main | 1 / 1 / 1 | 86 / 86 / 86 | 86 / 86 / 86 | 83.3 / 83.4 / 83.4 | 16.8 / 16.8 / 16.8 | 332.9 / 333.2 / 333.5 | 112.0 / 112.0 / 112.0 |
| 6× | season | PR | 1 / 1 / 1 | 87 / 87 / 87 | 87 / 87 / 87 | 83.3 / 83.3 / 83.4 | 16.7 / 16.8 / 16.8 | 331.7 / 332.7 / 333.6 | 111.9 / 112.0 / 112.2 |
| 6× | return | main | 2 / 2 / 2 | 91 / 91.5 / 92 | 91 / 91.5 / 92 | 100.0 / 100.0 / 100.0 | 16.8 / 16.8 / 16.8 | 753.9 / 755.9 / 757.8 | 122.9 / 123.0 / 123.0 |
| 6× | return | PR | 2 / 2.5 / 3 | 98 / 99 / 100 | 98 / 99 / 100 | 100.0 / 100.0 / 100.0 | 16.8 / 16.8 / 16.8 | 738.0 / 744.6 / 751.1 | 123.1 / 123.2 / 123.4 |

For context, the same summaries including the first four runs above (three observations per side). This combines two revisions of each build across the rebase. Raw logs, captures, repeat.sh and stats.py are in the coordinator's reports/seasons-far/p3 directory.

| CPU | Step | Build | Tasks | Longest | Task p95 | Gap max | Gap p95 | Peak MiB | GC MiB |
|---|---|---|---:|---:|---:|---:|---:|---:|---:|
| 4× | season | main | 1 / 1 / 1 | 56 / 57 / 59 | 56 / 57 / 59 | 49.9 / 66.6 / 66.6 | 16.8 / 16.8 / 16.8 | 331.6 / 333.3 / 333.4 | 111.8 / 112.0 / 112.1 |
| 4× | season | PR | 1 / 1 / 1 | 57 / 59 / 61 | 57 / 59 / 61 | 50.1 / 66.6 / 66.6 | 16.7 / 16.7 / 16.8 | 331.9 / 333.2 / 333.4 | 111.9 / 112.0 / 112.0 |
| 4× | return | main | 1 / 1 / 1 | 64 / 68 / 69 | 64 / 68 / 69 | 66.7 / 66.7 / 66.8 | 16.8 / 16.8 / 16.8 | 752.6 / 752.8 / 768.3 | 123.0 / 123.0 / 123.1 |
| 4× | return | PR | 1 / 1 / 1 | 64 / 65 / 75 | 64 / 65 / 75 | 66.6 / 66.7 / 66.7 | 16.8 / 16.8 / 16.8 | 672.8 / 757.2 / 763.0 | 123.0 / 123.1 / 123.2 |
| 6× | season | main | 1 / 1 / 1 | 86 / 86 / 87 | 86 / 86 / 87 | 83.3 / 83.4 / 100.0 | 16.8 / 16.8 / 16.8 | 332.9 / 333.5 / 333.6 | 112.0 / 112.0 / 112.0 |
| 6× | season | PR | 1 / 1 / 1 | 87 / 87 / 89 | 87 / 87 / 89 | 83.3 / 83.3 / 83.4 | 16.7 / 16.7 / 16.8 | 331.7 / 332.2 / 333.6 | 111.9 / 112.0 / 112.2 |
| 6× | return | main | 2 / 2 / 3 | 91 / 92 / 95 | 91 / 92 / 95 | 99.9 / 100.0 / 100.0 | 16.8 / 16.8 / 16.8 | 737.3 / 753.9 / 757.8 | 122.9 / 123.0 / 123.0 |
| 6× | return | PR | 2 / 3 / 3 | 93 / 98 / 100 | 93 / 98 / 100 | 100.0 / 100.0 / 100.0 | 16.8 / 16.8 / 16.8 | 738.0 / 745.0 / 751.1 | 123.1 / 123.1 / 123.4 |
