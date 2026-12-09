# Desktop headroom: how many east rows can High keep built?

2026-12-09. Owner: the desktop-headroom agent (branch `desktop-headroom`, off `7fdfe9931`).
A measurement job. The only code changes are dev-only switches and a tour that exist under `?perf`
(below). Product behaviour is unchanged. Raw results: `~/Developer/streaming-evidence/desktop-headroom/`
on the Studio (`runs/` Studio, `air-results/` Air, `analyze.py` makes every table here).

## The answer in five lines

1. **Nothing broke at any cap, up to every east row plus R16 and row 1.** 0 context losses in all runs;
   the heap peaked at 679 MB (live peak, forced GC every second) against a 4192 MB V8 limit; no crash, no hang.
2. **What gets worse first is frame time in the wide views, not memory.** On the Air (M5, 16 GB) the
   full board falls from 54 fps (today) to 43.6 (4 rows), 41.5 (6) and 37.9 (all). The Studio holds 60
   at every cap, so a strong GPU never sees it. Full-board draws pass the 475/495 ceilings at 4 rows.
3. **More rows built also means fewer hitches.** On the Air the worst moving gap goes 167 → 100 ms,
   gaps over 50 ms 17 → 11, longest task 141 → 85 ms, row builds in the tour 36 → 12. So the choice
   is hitches against wide-view frame rate, until wide views stop drawing built rows (point 4).
4. **Built-but-far would recover the full board.** With every row built and hidden, the full board
   falls back to 431–435 draws and 6.60–6.74M triangles at every cap, the same as today's. Memory stays
   (geometry, textures, heap, GPU process all unchanged). Measured on the Studio; the Air's frame rate
   for it is inferred (it ran a build without that stop).
5. **Recommendation:** don't raise the cap by itself. Raise High to 4 rows with built rows drawing
   their far form in wide views (budgets below). Keep 8 GB-class laptops at 2 until someone measures one.

## What was built (all dev-only, read only under `?perf`)

| Switch | Does |
| --- | --- |
| `&eastcap=N` or `all` | Cap on east rows High keeps built (default 2). `parseEastCap` is unit tested. |
| `&eastfree=1` | Turns off the 20 MB heavy-row rule, the R16 hold and the "wait under budget" rule, so the cap is the only rule. Needed for "all": `streamhold=1` alone is not enough. |
| `?perf=run&motion=tour:east` | The tour: S1–S10 (hold 6 s each), R16, row 1, back to S8, S5, S3, S1, along the strip, strip-wide, Show full board (still and turning), a **full-board stop with every built row hidden**, then S5 again. |

Code: `web/src/city/stream/stream-city.ts` (`eastFree`, `eastRules`), `web/src/core/perf.ts`,
`web/src/core/perf-tour.ts`, `web/src/city/city.ts`. Tests: 3 in `stream-city.test.ts`, `parseEastCap`
in `perf.test.ts`, `perf-tour.test.ts`; the whole web suite passes (434 files, 2292 tests).
The runner is `scripts/headroom-run.mjs` (`--serve` prints by-hand URLs, `--headed`, `--mode time|peak`,
`--uncapped`). Memory (forced GC every second, "live peak") and timing runs are kept apart, because
forced GC distorts frame times.

## How it was measured

- **Studio:** Mac17,15, M5 Ultra, 96 GB, headless Chrome 158, 1440×900 at DPR 2, vsync on (60 Hz
  cap). Day (2026-11-20 14:00) and night (22:00), clock held (`&speed=0.001`). Perf lock, `--timed`.
  An extra `--uncapped` run per cap shows frame time with vsync off.
- **Air:** Mac17,4, M5, 16 GB, AC, headed Chrome, `ba32768a7` frozen build, 3 runs per cap, day.
  **Caveats the Air reported:** swap already 8.2 of 9.2 GB used, memory pressure level 2, two idle City
  tabs open. These make its numbers pessimistic, not optimistic. The night set ran on the same machine
  the same evening, 3 runs per cap.
- Draws and triangles are `renderer.info` for the held view. Geometry and texture MB are the app's
  own estimate (texture = RGBA8 with mips, ×4/3). GPU and renderer process memory are macOS
  `footprint` figures from `SystemInfo.getProcessInfo`.
- Runs per table: Studio day frames 3 per cap; Studio night frames 1 per cap; Studio heap live peak
  2 per cap; Studio uncapped 1 per cap; Air day and night frames 3 per cap.
  Where a cell shows `a (b–c)`, a is the median and b–c the range.

## Table per cap: memory (day, MB)

| | today (2 rows) | 4 | 6 | all (10) |
| --- | ---: | ---: | ---: | ---: |
| Heap, live peak, whole tour (Studio) | 543 (525–561) | 614 (578–649) | 660 (641–679) | 651 (649–653) |
| Heap, live peak, S1–S10 walk | 483 (475–491) | 508 | 516 (505–528) | 538 (536–539) |
| Heap after GC, most at any stop | 495 (458–505) | 532 | 557 | 617 |
| Heap after GC, full board | 362 | 490 | 511 | 561 |
| Geometry, most at any stop | 291 | 354 | 373 | 421 |
| Geometry peak while moving | 308 | 383 | 404 | 453 |
| Textures and targets, estimate | 848 | 979 | 1029 | 1139 |
| Renderer process at a stop: Studio / Air | 746 / 794 | 744 / 911 | 767 / 884 | 832 / 916 |
| **GPU process at a stop: Studio** | 3789 | 4648 | 5064 | 5450 |
| **GPU process at a stop: Air** | 2811 | 3254 | 3439 | 3666 |
| GPU process, lifetime peak: Studio / Air | 4148 / 3024 | 4859 / 3345 | 5091 / 3479 | 5670 / 3688 |

Reading it:

- The heap is the smallest memory cost. The GPU process is 5–6 times the JS heap at every cap.
- The 460 MB ceiling is not a wall. This tour reads over 460 even at today's cap (495 after GC at the
  worst stop, 543 live peak), because it visits R16 and row 1, which `test:perf`'s walk doesn't.
  **460 came from #765** (`perf-budget.json`, `_heap`): after builders released their vertex arrays,
  High's ceiling moved 570 → 460, "about 10% over the heaviest opener". It is a regression guard
  sized to what was measured then, not a measured limit. Nothing here shows a failure near it.
- The Studio's GPU process is 1.5× the Air's at the same content (5.4 vs 3.7 GB at "all"). I didn't
  find why. Inferred only: the Air was under memory pressure and macOS may have compressed or
  purged GPU memory; the Studio has room to keep it resident. Don't read the Studio's figure as a
  requirement.
- The GPU process also jumps at the wide views (Studio "all": 3.9 GB at row 1, 5.4 GB at the full
  board), and stays there when the rows are hidden. Inferred: buffers upload on first draw and stay.
  Built-but-never-drawn rows would therefore cost less GPU memory than built-and-drawn ones; this is
  not measured.

## Table per cap: draws and triangles (day; night in brackets for the full board)

| View | today | 4 | 6 | all | Ceiling |
| --- | ---: | ---: | ---: | ---: | ---: |
| **Close view** (S5 from the back), draws (Studio) | 55 | 63 | 63 | 79 | n/a |
| Close view, triangles | 2.15M | 2.59M | 2.56M | 3.85M | |
| Along the strip, draws (median / most) | 164 / 281 | 195 / 337 | 229 / 397 | 287 / 492 | |
| Along the strip, triangles | 5.69M | 6.98M | 7.94M | 9.66M | |
| Strip-wide, draws | 198 | 241 | 260 | 290 | |
| Strip-wide, triangles | 6.90M | 9.07M | 9.56M | 10.57M | |
| **Full board, draws** | 435 (486) | 578 (630) | 610 (662) | 669 (721) | 475 day, 495 night |
| **Full board, triangles** | 6.73M (7.14M) | 10.60M (11.00M) | 11.40M (11.80M) | 13.09M (13.49M) | 6.85M day, 7.5M night |
| Full board, hidden rows (draws / tris) | 435 / 6.74M | 433 / 6.67M | 433 / 6.65M | 431 / 6.60M | |

Close-view draws barely move: off-screen built rows cost 0–4 draws each. The full board is where
every built row is drawn. **At any cap above today's, the full board passes 495** (day 578+, night
630+). The increase is R16 and row 1 (about 84 draws together, R16 alone 64) plus 14–18 draws and
about 0.65M triangles per east row. Counts came from the same build, so they repeat exactly.

## Table per cap: frame rate and hitches

Air (headed, vsync, 3 runs each):

| | today | 4 | 6 | all |
| --- | ---: | ---: | ---: | ---: |
| fps, close view | 60.0 | 59.3 | 58.8 | 58.2 |
| fps, along the strip | 51.0 | 47.6 | 42.1 | 38.2 |
| fps, strip-wide | 45.1 | 39.9 | 38.4 | 36.4 |
| fps, full board | 54.0 (52–58) | 43.6 (42–46) | 41.5 (41–42) | 37.9 (38–42) |
| Worst p95 at any stop, ms | 34.3 | 35.0 | 35.1 | 35.2 |
| Worst gap held, ms | 52 | 51 | 52 | 50 |
| Worst gap moving or building, ms | 167 | 182 | 117 | 100 |
| Gaps over 50 ms while moving | 17 | 9 | 9 | 11 |
| Longest main-thread task, ms | 141 | 149 | 93 | 85 |
| Row builds in the tour | 36 | 20 | 16 | 12 |
| Return stops already built (of 4) | 1 | 1 | 2 | 4 |
| Mean time to reach a return stop, s | 7.6 | 7.6 | 7.2 | 5.9 |

Air at night (headed, vsync, 3 runs each; the lit windows and lamps add draws):

| | today | 4 | 6 | all |
| --- | ---: | ---: | ---: | ---: |
| fps, close view | 58.8 | 57.1 | 57.8 | 53.8 |
| fps, along the strip | 48.5 | 43.9 | 41.5 | 35.8 |
| fps, strip-wide | 41.1 | 38.5 | 37.3 | 35.5 |
| fps, full board | 49.5 (49–50) | 41.8 (41–43) | 39.7 (40) | 36.0 (30–37) |
| Worst gap moving or building, ms | 200 | 184 | 115 | 167 |
| Gaps over 50 ms while moving | 28 | 20 | 11 | 14 |
| Longest main-thread task, ms | 146 | 161 | 85 | 90 |
| Row builds in the tour | 35 | 20 | 16 | 12 |
| GPU process at a stop, MB | 2834 | 3243 | 3452 | 3625 |

Night repeats the day's shape, about 5 fps lower: the hitch count falls most between 2 and 6 rows
(28 → 11), and "all" is slightly worse than 6 (14 gaps, 30 fps in the worst run, one 50 ms p95), so
more built rows do not keep helping past 6. Night draws and triangles are the Studio figures above.

Studio (headless, vsync, 3 runs): 60.0 fps and p95 16.7–16.8 ms at every stop at every cap, day
and night; worst gap 17 ms held and 50 ms moving; 0–1 gaps over 50 ms; no long task. With vsync
off (1 run each) the full board's median frame time goes 3.0 → 3.8 → 3.9 → 4.3 ms (p95 3.3 → 4.6),
so the strong GPU has about 12 ms spare at "all". Render CPU p50 in the vsync runs: 2.3 → 2.8 → 3.0 → 3.2 ms.

Frame time on the Air follows triangles: the full board costs about 1.2 ms per extra million
triangles (6.73M at 18.5 ms to 13.09M at 26.4 ms). That slope is inferred from four points on one
machine; treat it as a rule of thumb, not a model.

## The first limit that bites

On the 16 GB Air, in order: (1) wide-view frame rate, from today's cap already (45 fps at strip-wide
with 2 rows) and 10 fps lower at 4 rows; (2) the 475/495 draw ceilings at the full board, at 4 rows;
(3) the 6.85M triangle ceiling at the full board, at 4 rows; (4) GPU process memory, 3.3–3.7 GB
at 4–all on a machine already swapping, with no failure seen; (5) the geometry 300 MB and heap 460 MB
guards, already brushed at today's cap (308 MB geometry peak while moving, 495 heap) and well over at 4 rows
(383, 532), with no effect I could see. On the Studio nothing
bites: it runs 60 fps with 13M triangles. I could not measure an 8 GB machine, so its first limit is
unknown. Inferred only: it would be GPU process memory, because 2.8–3.0 GB at today's cap is already
more than a third of 8 GB.

## Finding: R16 churns at today's cap

At today's rules (cap 2, heavy-row rule, R16 hold) the tour's R16 stop never settles: R16 mounted
and unmounted 15 times in 45 s, in 3 of 3 Studio runs and 3 of 3 Air runs, so the stop is marked
`missed`, not failed. A dev probe without `?perf` shows the same: R16 mounts, unmounts about a
second later while the camera target is clamped to z −5700, mounts again. The cause is not proven;
the R16 hold and the heavy-row rule both want to evict, and the cap collapses to 1 near R16. It costs
row builds (36–40 in the tour at today's cap vs 12 with all) and is the main source of the Air's
167 ms gaps. It happens on the current main rules, so it may be user-visible near the strip's north end.
Not fixed here (no product changes). Worth its own task.

## What the texture growth is made of

Almost entirely one **terrain ground canvas per row**, because the City's other materials are
procedural. From a dev probe and the tour: an east row's canvas is 3482×1639 and costs 29.0 MB with mips;
the tour's "textures and targets" estimate rises by 29.0 MB for each of S2, S3, S4, S5, S9, by 20.6, 22.9
and 28.3 for S6–S8 (narrower canvases), and by 48.7 and 24.9 for R16 and row 1. The parent boards are
bigger single canvases (Midtown/south 5735×1639 at 47.8 MB, the 4096² board at 85.3 MB) and are
there at every cap. S1 to row 1 takes the estimate from 818 to 1139 MB. Measured by
listing live textures for one row; the per-row figures for the others come from the tour's
increments, not from a listing.

## Built-but-far: would it recover the full board?

**Measured bound (Studio, one run per cap).** The `full-board-hidden` stop hides every built row,
R16 and row 1, with the geometry still in memory. Result: 431–435 draws, 6.60–6.74M triangles,
render p50 2.4 ms, identical across caps and equal to today's full board (435, 6.73M), while the
geometry, textures and heap stayed at the cap's figures. So the cost of a built row at the full board is
the drawing, not the keeping. Today's number already includes the 2 draws of the existing far form.

**Not measured:** the Air's frame rate for it (that run was on `ba32768a7`, before the stop existed).
Inferred: about 54 fps, the Air's reading for today's 6.73M-triangle board. A one-run Air rerun of cap
"all" on the current frozen directory would settle it (about 5 minutes).

**What a built-but-far row would need (described, not built):**

1. A per-row rule that, past a near-detail distance (always at the full board), hides the built
   group and shows the existing far form (`east-far.ts`, about 2 draws for any number of rows),
   with hysteresis so a row doesn't pop at the boundary.
2. R16 and row 1 are 84 of the 234 draws the full board adds at "all", so they need the same rule,
   and a far form if they don't have one. Check this first; it is the biggest part.
3. At night the far form has no lit windows, so the full-board night frame would change for built
   rows (today's far rows already look that way). That is a visible change for Sam to approve.
4. A budget rule that reads draws separately for the close view and the full board, since close-view
   draws barely rise with the cap and the full board is the one that passes 495.
5. Re-measure with the hidden stop replaced by the real far form: the stop is only a lower bound.

## Recommended High memory budget

These are proposals sized the way #765 sized 460: measured maximum plus about 10%.

| | Cap | Heap after GC | Geometry | Textures est. | Full-board draws | Full-board triangles |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| (a) 8 GB-class laptops | 2 (today) | 460 (keep) | 300 (keep) | 890 (keep) | 475 / 495 | 6.85M |
| (b) stronger desktops, 16 GB and up | 4 | 590 | 420 | 1080 | 475 / 495 with far form | 6.85M with far form |

- (b) at 4 rows: measured 532 heap, 383 geometry (peak while moving), 979 textures. The margin is 10%.
  6 rows (557 / 404 / 1029) or all (617 / 453 / 1139) would fit in the Air's memory too, but they
  buy little more: gaps over 50 ms are 9 at 4 and 6 rows, and 11 at all. Choose 4.
- (b) without the far form, 4 rows would cost the Air 10 fps at the full board for fewer hitches,
  and fail `test:perf`'s draw and triangle ceilings. Don't ship that without Sam's decision.
- (a) is unchanged because nothing was measured on 8 GB. Raise it only with a run on one (the
  headroom runner and frozen build work as they are).
- None of this was run against live MARTA traffic: `test:perf` and this tour pin the clock.

## Which `device-tier.ts` signals could choose

| Signal | What I found | Use |
| --- | --- | --- |
| `memoryGB` (`navigator.deviceMemory`) | Studio Chrome 158 headless reported **32**, so the file's "capped at 8" comment is out of date for at least this build. I did not capture it from the Air's headed Chrome. | (b) when ≥ 16. Null or ≤ 8: stay at 2. Check what a real desktop Chrome reports before relying on it. |
| `cores` | Studio 30. The Air was not recorded. | Weak alone. Useful only to rule out a low-core machine. |
| `gpu` string | `ANGLE (Apple, ANGLE Metal Renderer: Apple M5 …)` on both. The Air (16 GB) and an 8 GB MacBook Air would read the same family. | Rules out `WEAK_GPU` only. Doesn't separate 8 from 16 GB. |
| `coarse`, `minScreen` | Already route phones to low. | Unchanged. |

**Safari:** no `deviceMemory`, no `performance.memory`, and the GPU string is masked, so nothing here tells 8
from 16 GB. Default Safari to the conservative cap (2). If more detail is wanted, offer it as a
Graphics menu option, and let `watchSlow` step down if the wide views run slow. That is a recommendation, not something I tested.

## Measured vs inferred

- **Measured:** every figure in the tables (Studio and Air as labelled); the hidden-rows bound; the
  R16 churn counts and the dev probe; the texture canvas sizes for one row; the machine facts.
- **Inferred:** the 8 GB behaviour; why the Studio's GPU process is larger; the buffers-stay-resident
  explanation; the 1.2 ms/M triangle slope; the Air's far-form frame rate; the signal rules.
- **Not measured:** 8 GB machine, discrete or Windows GPUs, Safari or Firefox, battery power, a
  4K display, live MARTA traffic, the Air's `deviceMemory`.

## Not yet in

- Studio night is one run per cap, and the Air has no hidden-rows run (it ran `ba32768a7`).
- The product change (cap 4 on capable desktops, far form for built rows in wide views, the R16
  thrash) is east-zoom's, not part of this branch.

## Harness and frozen-build recipe (for east-zoom and the Air)

Everything is behind `?perf`; production builds ignore the switches. No deploy step. The runner
(`scripts/headroom-run.mjs`, with `scripts/chrome-cdp.mjs`) drives its own Chrome (own profile, debug
port 0), serves a built `dist` itself with no `/api` (City shows the timetable, clock held), and
writes one JSON per run.

**Freeze a build** (do it inside your own perf-lock ticket; it bakes and builds):

```sh
pnpm data:bake                                   # the bake hash covers the code; skipping it warns "stale"
cd web && ./node_modules/.bin/vite build --outDir <evidence>/frozen/dist --emptyOutDir > build.log
grep -i stale build.log && echo "rebuild: bake is stale"   # must print nothing
cp scripts/headroom-run.mjs scripts/chrome-cdp.mjs <evidence>/frozen/ && git rev-parse --short HEAD > <evidence>/frozen/COMMIT
```

Tar `frozen/` (dist, the two scripts, a README) and ship it with a `.sha256`. Needs Node 22+, Chrome,
and macOS for process memory (`footprint`). Run from the frozen folder:

```sh
# frame figures: GC only between stops. Day and night, 3 runs per cap, about 5 minutes each
caffeinate -di node headroom-run.mjs --headed --out results --caps today,all,4,6 --times day,night --runs 3 --minutes 120
# heap: forced GC every second, so frame figures are unusable; keep separate from the above
caffeinate -di node headroom-run.mjs --headed --out results --caps today,all,4,6 --times day --runs 2 --mode peak --minutes 90
# frame time without vsync (the Studio only; headless is fine)
node headroom-run.mjs --out results --caps today,all,4,6 --times day --runs 1 --uncapped
# print the by-hand URLs instead of running (today, 4, 6, all; day, night)
node headroom-run.mjs --serve
# the hidden-rows (far-form bound) check on the Air: ~5 minutes
node headroom-run.mjs --headed --out results --caps all --times day --runs 1
```

A run whose result file exists is skipped, so the same command finishes an interrupted set.
`--minutes` stops starting runs past that budget so a lock ticket ends on time. On the Air: plug it in,
leave the window visible, close other tabs, and record swap and memory pressure (the JSON does).
Tables: `python3 -I scripts/headroom-analyze.py <results dir>` prints every table above (stops, `hold` and
`move` blocks, `peaksAfter`, `machine`) from the JSON files.

By-URL knobs, for east-zoom's checks of the product change: `?perf=run&motion=tour:east&eastcap=4`
(or `all`, `today` is the default) and `&eastfree=1`. At `eastcap=all` without `eastfree=1` the heavy-row
rule and R16 hold still apply.

Evidence on the Studio, `~/Developer/streaming-evidence/desktop-headroom/`: `runs/` (Studio JSON),
`air-results/` (Air JSON, `run-day.log`, `run-night.log`), the frozen tarball for the Air
(`desktop-headroom-frozen-ba32768a7.tar.gz`, `.sha256`), and `frozen/` at `66a873e72` (adds the
hidden-rows stop; its README still says `ba32768a7`).
