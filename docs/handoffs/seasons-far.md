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
