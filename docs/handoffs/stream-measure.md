# City streaming: measured facts (stream-measure, 2026-12-07/08)

Measurement only: no product code changed. For the planner of the new scaling approach.
Measured on `origin/main` = `fedf2a479` (what release 35 shipped), with `?east=1`.

## Read this first

- **An east row is cheap; the 12 pinned boards are the bill.** At a settled downtown view, with every
  unloadable board white, City holds **285 MB heap / 135 MB geometry / 105 MB textures on Low** and
  **351 / 212 / 772 on High**. One east row adds 6–23 MB heap on Low (9–37 on High). R16 adds about 46 (54), plus 16 (24) of
  Brookwood house geometry that showed up with it (see §1).
- **Nothing here fits 1,239 km² at full detail.** At the east rows' median density the square is about
  **14.5 GB heap and 3.3 GB of textures on Low** (22 GB and 26 GB on High). Only the part in view can
  be resident, and a whole-square view needs a form at least ~50 times cheaper than today's full detail.
- **Today's unit is the wrong size at both ends.** A 300 m view on a phone shows about 0.013 km²
  (a row is 1.4 km²). A 10 km view shows 15 km² on Low and 42 km² on High (11 and 31 rows).
- **Unmounting frees the board.** Geometry and typed arrays return, and GPU object counts are flat after
  the first cycle. The JS object heap creeps: about +3 MB (Low) and +4 MB (High) over 14 cycles of one
  row, slowing to ~0.1 MB a cycle but not flat. With many small tiles, check it again.
- **A row turns coloured in seconds, not a minute, from a settled foreground tab:** 2.2–3.5 s on Low at
  6× CPU (R16 13.8 s), 1 s of that the dissolve. Boot is the slow part: on Low at 6× the first colour is at
  6.9 s and the **last pinned board at 27.5 s**.
- **The long wait is the queue.** A cold link straight to a row on Low at 6× turns it coloured at
  **19–23 s** (R16 **41 s**), because the pinned areas it stands on build first, one at a time.
- **The Studio understates phone stalls.** The same east walk the coordinator ran on the A16, run here at
  6× CPU, draws the same scene (55 draws, 173.4 MB geometry), yet its longest task is **109–126 ms** and its
  worst frame **33–50 ms** (266–330 ms tasks while still loading after ready). The A16 saw **0.6–1.5 s**.
  Ready: ~7 s here, ~10 s there. I can't say what the phone spends that time on.
- **Wire and hosting are not the constraint yet**: ~155 KB/km² compressed, 3 files per board.

## Method

- **Build.** `pnpm data:square-board`, the `--midtown` staging, `data:ansley-tees` and `data:bake` on
  `fedf2a479` (other inputs copied from the `merge-batches` worktree); `boards.contract`, `ground-bake`
  and placeholder tests pass. `vite build`, served by `vite preview` from a frozen directory.
- **Instrumentation shim, uncommitted** (appendix): `window.__m` (camera, mosaic, forced unmount) and a
  read of the white placeholder's state. It changes no behaviour unless called. Counts come from
  `__perf.inventory()` and a scene traverse that matches it to 0.1 MB.
- **Tiers.** Low: `q=low`, 384×692 at DPR 1 (the A16 canvas), 6× CPU for timing only. High: `q=high`,
  1440×900 at DPR 2, no throttle. Clock held: `t=2026-11-20T14:00:00-05:00&speed=0.001`.
- **Headless Chrome on the Studio** (Apple GPU), a fresh browser per board, `visibilityState: visible`
  and 60 Hz frames throughout. The screen was locked, so no headed run.
- **Home view** `cam=0,0,270,50,900` (downtown, looking west): all 12 pinned boards mount, no unloadable
  board does. **Board view**: the board's centre, bearing 0, tilt 50, 900 m.
- **Per board:** measure at home → go to the board → back home → force the unmount. "Δ" is home with the
  board minus home without it, so the camera is the same on both sides.
- **Heap** is `performance.memory` after a forced GC (what `test:perf` gates). It includes typed-array
  backing stores. "Live peak" samples it after a GC about every 0.5 s during the mount (the `--peak`
  convention); "high-water" is the same without the GC, so it includes garbage.
- **Texture and geometry MB are estimates from the scene** (docs/perf.md), not driver readings.
- **Timing runs** force no GC and walk no scene. *Cold* = fresh profile, first visit to the board.
  *Remount* = same page after an unmount. *Reload* = page reloaded in the same profile. The server is
  local, so none of these include network latency: add the wire bytes at the visitor's bandwidth.
- Browser runs and snapshot parsing held `~/Developer/perf.lock`. east-zoom reported overlapping work at
  23:27–23:30; those four High timings were rerun and matched within 0.2 s.
- **Agreement with the existing gates:** R16 mounted reads 347 MB (the east walk's R16 leg: 347–348), S6
  mounted 297 (handoff: 293). The comment in `city/stream/stream-city.ts` saying R16 frees 15.7 MB of
  heap is from 2026-11-30 and out of date.
- **Main has moved** since `fedf2a479`: #888, #890, #891, #893 and **#892, a coloured far form for up to
  two east neighbour rows**, are not in these measurements. #892's own handoff reports 3 far rows =
  0.79 MB geometry, +4 draws, no new programs, 11 files of ~235 KiB in all (not re-measured).
- Raw JSON, CPU profiles and heap snapshots: `~/Developer/streaming-evidence/stream-measure/` (Studio).

## 1. Memory and draw cost per board

### The fixed floor (every unloadable board white, home view)

Low:

| Category | geometry MB | texture MB (GPU) | triangles held |
|---|---:|---:|---:|
| buildings | 65.5 | 20.9 | 2157k |
| roads/rail/decks | 25.0 | 1.1 | 487k |
| ground | 22.2 | 50.8 | 698k |
| white placeholder | 6.7 | 0.0 | 293k |
| trees | 5.5 | 0.0 | 895k |
| trains+buses | 5.0 | 14.2 | 76k |
| landscape/yards | 3.2 | 0.0 | 62k |
| road traffic | 0.6 | 0.0 | 7k |
| other scenery | 0.6 | 0.0 | 51k |
| other | 0.4 | 0.0 | 53k |
| people | 0.4 | 0.0 | 1k |
| post + shadow targets | – | 17.9 | – |
| **total** | 135.1 | 104.9 | – |

heap after GC 286 MB = V8 97 + typed arrays 188 (scene geometry 135 of that); calls 68, triangles 1.20M, programs 81; park people {'routes': 195, 'people': 502, 'typedB': 110848, 'objects': 1883}
High:

| Category | geometry MB | texture MB (GPU) | triangles held |
|---|---:|---:|---:|
| buildings | 71.8 | 20.9 | 2340k |
| ground | 49.5 | 406.4 | 1667k |
| roads/rail/decks | 34.7 | 1.1 | 619k |
| landscape/yards | 23.1 | 0.0 | 466k |
| trees | 18.4 | 0.0 | 2759k |
| white placeholder | 6.4 | 0.0 | 277k |
| trains+buses | 5.0 | 14.2 | 79k |
| road traffic | 1.2 | 0.0 | 16k |
| other | 0.6 | 0.0 | 53k |
| other scenery | 0.6 | 0.0 | 58k |
| people | 0.5 | 0.0 | 9k |
| post + shadow targets | – | 329.5 | – |
| **total** | 211.8 | 772.0 | – |

heap after GC 351 MB = V8 102 + typed arrays 249 (scene geometry 212 of that); calls 99, triangles 2.90M, programs 97; park people {'routes': 195, 'people': 1002, 'typedB': 110848, 'objects': 2383}
What each pinned board is worth, from boots with its data blocked (a section's boards load together):

Low:

| Pinned board | km² | heap MB | geometry MB | texture MB | areas removed |
|---|---:|---:|---:|---:|---:|
| Brookwood station | 2.24 | 24.2 | 11.2 | 6.0 | 1 |
| Brookwood south | 2.24 | 28.1 | 13.3 | 20.2 | 1 |
| Midtown upper | 2.24 | 29.2 | 11.4 | 11.6 | 1 |
| Midtown central | 2.24 | 26.1 | 12.4 | 8.6 | 1 |
| Midtown south | 2.24 | 20.5 | 13.1 | 6.0 | 1 |
| North band + north corner | 1.74 | 13.6 | 7.3 | 4.6 | 2 |
| South band + south corner | 1.17 | 8.6 | 5.7 | 3.1 | 2 |
| King + Auburn (Auburn stands on King) | 0.93 | 13.8 | 8.3 | 3.5 | 2 |
| Auburn alone | 0.64 | 8.7 | 5.5 | 2.7 | 1 |

| Boot state | heap after GC | live peak in boot | high-water | geometry | texture | draws | triangles | areas |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| all 12 pinned boards, every unloadable board white | 285 | 324 | 380 | 135.1 | 105 | 68 | 1.20M | 12 |
| downtown only (the rest blocked) | 118 | 129 | 158 | 52.5 | 41 | 48 | 0.91M | 1 |
High:

| Pinned board | km² | heap MB | geometry MB | texture MB | areas removed |
|---|---:|---:|---:|---:|---:|
| Brookwood station | 2.24 | 31.4 | 23.4 | 47.8 | 1 |
| Brookwood south | 2.24 | 37.8 | 26.5 | 62.0 | 1 |
| Midtown upper | 2.24 | 38.3 | 22.6 | 53.5 | 1 |
| Midtown central | 2.24 | 34.6 | 24.1 | 50.4 | 1 |
| Midtown south | 2.24 | 28.9 | 20.1 | 47.8 | 1 |
| North band + north corner | 1.74 | 17.1 | 11.4 | 37.2 | 2 |
| South band + south corner | 1.17 | 11.9 | 8.5 | 24.9 | 2 |
| King + Auburn (Auburn stands on King) | 0.93 | 17.3 | 12.3 | 20.8 | 2 |
| Auburn alone | 0.64 | 9.9 | 6.6 | 14.6 | 1 |

| Boot state | heap after GC | live peak in boot | high-water | geometry | texture | draws | triangles | areas |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| all 12 pinned boards, every unloadable board white | 351 | 355 | 464 | 211.8 | 772 | 99 | 2.90M | 12 |
| downtown only (the rest blocked) | 130 | 139 | 156 | 62.8 | 428 | 71 | 1.37M | 1 |
Downtown alone is 118 MB heap on Low; the other 11 pinned areas add ~167 MB.

### Each unloadable board (MB)

Draws, triangles and programs are for the whole frame at that board's view.

Low:

| Board | km² | heap Δ | heap with it | live peak | high-water | geometry Δ | texture Δ | geometry at its view | draws | triangles | programs |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| R16 | 2.24 | 61.5 | 347 | 377 | 435 | 33.4 | 6.3 | 179 | 67 | 1.43M | 82 |
| row 1 | 1.12 | 12.2 | 298 | 299 | 348 | 8.5 | 3.3 | 139 | 83 | 1.16M | 81 |
| S1 | 1.36 | 9.7 | 295 | 295 | 334 | 5.4 | 3.6 | 140 | 23 | 0.29M | 81 |
| S2 | 1.36 | 18.8 | 305 | 304 | 406 | 13.3 | 3.6 | 155 | 26 | 0.45M | 81 |
| S3 | 1.36 | 18.5 | 304 | 303 | 409 | 12.8 | 3.6 | 156 | 25 | 0.42M | 81 |
| S4 | 1.36 | 23.0 | 309 | 309 | 418 | 17.2 | 3.6 | 167 | 28 | 0.49M | 81 |
| S5 | 1.36 | 20.4 | 306 | 310 | 406 | 15.2 | 3.6 | 161 | 26 | 0.46M | 81 |
| S6 | 0.97 | 10.7 | 297 | 296 | 342 | 7.5 | 2.6 | 150 | 27 | 0.35M | 81 |
| S7 | 1.07 | 10.2 | 296 | 295 | 322 | 6.3 | 2.9 | 145 | 29 | 0.36M | 81 |
| S8 | 1.33 | 14.9 | 300 | 300 | 327 | 11.1 | 3.6 | 146 | 27 | 0.41M | 81 |
| S9 | 1.36 | 16.0 | 302 | 301 | 373 | 12.5 | 3.6 | 144 | 28 | 0.42M | 81 |
| S10 | 1.39 | 17.5 | 304 | 303 | 320 | 13.6 | 3.7 | 144 | 30 | 0.50M | 81 |
| S11 | 0.68 | 5.6 | 292 | 291 | 321 | 4.3 | 1.8 | 134 | 25 | 0.27M | 81 |
High:

| Board | km² | heap Δ | heap with it | live peak | high-water | geometry Δ | texture Δ | geometry at its view | draws | triangles | programs |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| R16 | 2.24 | 78.4 | 430 | 479 | 553 | 58.2 | 48.8 | 270 | 98 | 3.46M | 98 |
| row 1 | 1.12 | 17.9 | 369 | 369 | 457 | 13.4 | 24.9 | 225 | 120 | 3.57M | 97 |
| S1 | 1.36 | 14.4 | 366 | 366 | 414 | 11.4 | 29.1 | 223 | 33 | 0.84M | 97 |
| S2 | 1.36 | 28.7 | 380 | 391 | 523 | 24.4 | 29.1 | 236 | 36 | 1.11M | 97 |
| S3 | 1.36 | 29.7 | 382 | 408 | 488 | 25.7 | 29.1 | 238 | 38 | 1.48M | 97 |
| S4 | 1.36 | 37.4 | 389 | 418 | 556 | 32.9 | 29.1 | 245 | 41 | 1.69M | 97 |
| S5 | 1.36 | 33.3 | 385 | 395 | 539 | 28.9 | 29.1 | 241 | 58 | 2.39M | 97 |
| S6 | 0.97 | 15.8 | 367 | 367 | 429 | 12.7 | 20.7 | 224 | 64 | 2.49M | 97 |
| S7 | 1.07 | 14.1 | 366 | 366 | 420 | 10.2 | 22.9 | 222 | 62 | 2.46M | 97 |
| S8 | 1.33 | 22.6 | 374 | 374 | 444 | 19.0 | 28.3 | 231 | 58 | 2.49M | 97 |
| S9 | 1.36 | 24.7 | 376 | 377 | 478 | 20.6 | 29.1 | 232 | 62 | 2.48M | 97 |
| S10 | 1.39 | 26.5 | 378 | 379 | 467 | 22.7 | 29.8 | 234 | 60 | 2.37M | 97 |
| S11 | 0.68 | 9.2 | 361 | 360 | 405 | 7.5 | 14.6 | 219 | 52 | 1.57M | 97 |
### What fills a board

Columns up to "geometry outside the board group" are geometry arrays by scene category; these plus "typed arrays outside the
scene" and "JS objects" add up to the heap Δ. Roads on the ground are paint in the ground texture;
"roads/rail/decks" is only the 3D structures.

**R16's "outside the board group" is not R16.** It is house geometry on **Brookwood station (8.4 MB Low,
12.8 High) and Brookwood south (7.2, 11.3)**, plus 0.6 of freight and seam buildings. It is present at
the home view after a visit to R16 and gone in the reading after the unmount. I did not trace why
(near-detail house builds from the visit are my guess). Taking it out, R16 itself is about 46 MB heap on
Low and 54 on High. The R16 totals in the tables include it.

Low:

| Board | buildings | ground | trees | roads/rail/decks | landscape/yards | geometry outside the board group | typed arrays outside the scene | JS objects (V8) | heap Δ | ground texture (GPU) | triangles held | park people |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| R16 | 7.0 | 1.1 | 0.9 | 7.4 | 0.9 | 16.1 | 17.5 | 11.6 | 61.5 | 6.1 | 504k | 9 |
| row 1 | 5.1 | 1.8 | 0.3 | 1.1 | 0.3 | -0.1 | 0.9 | 3.5 | 12.2 | 3.2 | 257k | 28 |
| S1 | 4.2 | 0.3 | 0.5 | 0.1 | 0.2 | -0.1 | 2.5 | 2.5 | 9.7 | 3.6 | 177k | 39 |
| S2 | 11.4 | 0.4 | 0.7 | 0.0 | 0.8 | 0.0 | 2.7 | 2.9 | 18.8 | 3.6 | 433k | 8 |
| S3 | 10.5 | 0.4 | 0.7 | 0.1 | 1.1 | -0.0 | 2.7 | 3.1 | 18.5 | 3.6 | 344k | 45 |
| S4 | 14.6 | 0.4 | 0.7 | 0.1 | 1.4 | -0.0 | 2.7 | 4.0 | 23.0 | 3.6 | 494k | 83 |
| S5 | 13.0 | 0.5 | 0.6 | 0.0 | 1.1 | -0.1 | 2.5 | 3.7 | 20.4 | 3.6 | 439k | 43 |
| S6 | 5.2 | 1.4 | 0.3 | 0.1 | 0.5 | -0.1 | 0.7 | 2.6 | 10.7 | 2.6 | 219k | 14 |
| S7 | 3.2 | 1.6 | 0.4 | 0.8 | 0.3 | -0.0 | 1.2 | 2.8 | 10.2 | 2.9 | 231k | 87 |
| S8 | 7.8 | 1.9 | 0.5 | 0.4 | 0.5 | -0.0 | 0.8 | 3.1 | 14.9 | 3.5 | 354k | 75 |
| S9 | 9.6 | 1.8 | 0.4 | 0.2 | 0.6 | -0.0 | 0.8 | 3.1 | 16.0 | 3.6 | 315k | 26 |
| S10 | 10.7 | 1.9 | 0.4 | 0.0 | 0.6 | -0.0 | 0.7 | 3.3 | 17.5 | 3.7 | 399k | 16 |
| S11 | 2.7 | 1.0 | 0.2 | 0.2 | 0.2 | -0.0 | 0.4 | 1.6 | 5.6 | 1.8 | 132k | 7 |
High:

| Board | buildings | ground | trees | roads/rail/decks | landscape/yards | geometry outside the board group | typed arrays outside the scene | JS objects (V8) | heap Δ | ground texture (GPU) | triangles held | park people |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| R16 | 8.3 | 10.4 | 3.8 | 7.5 | 3.3 | 24.9 | 9.4 | 10.8 | 78.4 | 48.3 | 1209k | 22 |
| row 1 | 6.6 | 2.5 | 1.0 | 1.1 | 2.3 | 0.0 | 0.8 | 3.9 | 17.9 | 24.4 | 447k | 56 |
| S1 | 5.5 | 2.5 | 2.2 | 0.1 | 1.1 | 0.0 | 0.5 | 2.8 | 14.4 | 29.0 | 540k | 77 |
| S2 | 14.7 | 2.5 | 3.0 | 0.0 | 4.2 | 0.0 | 0.8 | 3.6 | 28.7 | 29.0 | 958k | 17 |
| S3 | 13.4 | 2.5 | 2.6 | 0.1 | 7.0 | 0.0 | 0.9 | 3.3 | 29.7 | 29.0 | 876k | 91 |
| S4 | 18.8 | 2.5 | 2.8 | 0.1 | 8.6 | 0.0 | 0.9 | 3.8 | 37.4 | 29.0 | 1082k | 165 |
| S5 | 16.8 | 2.7 | 2.2 | 0.0 | 7.2 | 0.1 | 0.9 | 3.7 | 33.3 | 29.0 | 934k | 83 |
| S6 | 6.5 | 1.8 | 1.2 | 0.1 | 3.0 | 0.1 | 0.6 | 2.7 | 15.8 | 20.7 | 429k | 29 |
| S7 | 3.7 | 2.0 | 1.5 | 0.8 | 2.0 | 0.1 | 1.1 | 2.9 | 14.1 | 22.9 | 443k | 174 |
| S8 | 10.0 | 2.4 | 1.9 | 0.4 | 4.1 | 0.0 | 0.8 | 3.0 | 22.6 | 28.3 | 681k | 142 |
| S9 | 12.3 | 2.5 | 1.2 | 0.2 | 4.4 | 0.0 | 0.9 | 3.3 | 24.7 | 29.0 | 580k | 52 |
| S10 | 13.4 | 2.6 | 1.5 | 0.0 | 5.1 | 0.1 | 0.6 | 3.4 | 26.5 | 29.8 | 716k | 29 |
| S11 | 3.4 | 1.3 | 0.9 | 0.2 | 1.7 | 0.1 | 0.1 | 1.8 | 9.2 | 14.5 | 276k | 14 |
Park people routes are negligible (under 20 KB of typed arrays per row, a few hundred objects), and so
is traffic (0.6 MB of geometry on Low for the whole board, 1.2 on High). East rows add no road traffic.

### Retained non-scene data (heap snapshots)

The unminified build, snapshot at home before and after the mount; each object is attributed by the
shortest path that retains it (names, not dominators), so read the split as approximate. Code and
source are inflated by not minifying.

Low (MB):

| What retains it | whole floor (all pinned boards) | + R16 | + row 1 | + S5 |
|---|---:|---:|---:|---:|
| geometry arrays (three.js attributes) | 149.3 | 46.4 | 8.7 | 17.1 |
| code and JS source (unminified build) | 29.6 | -0.7 | 0.2 | 0.1 |
| decks, bridges, track: sampling copies and indexes | 16.9 | 0.5 | 0.6 | 0.2 |
| ground: heights and sampling indexes | 12.9 | 1.7 | 0.3 | 0.4 |
| buildings: copies kept for far form, night and picking | 25.1 | 3.0 | 1.1 | 1.5 |
| parsed source data (context.json: footprints, roads, trees, ground) | 13.4 | 0.9 | 0.5 | 0.9 |
| traffic, trains, people | 6.3 | 0.2 | 0.1 | 0.0 |
| unattributed typed arrays | 1.7 | 1.6 | 0.0 | 0.0 |
| unattributed objects | 43.5 | 7.6 | 1.0 | 0.7 |
| **total in snapshot** | 299 | 61.2 | 12.5 | 21.0 |

High (MB):

| What retains it | whole floor (all pinned boards) | + R16 | + row 1 | + S5 |
|---|---:|---:|---:|---:|
| geometry arrays (three.js attributes) | 207.5 | 55.5 | 13.4 | 28.8 |
| code and JS source (unminified build) | 29.2 | -0.5 | 0.0 | -0.1 |
| decks, bridges, track: sampling copies and indexes | 16.9 | 0.5 | 0.6 | 0.2 |
| ground: heights and sampling indexes | 12.9 | 1.7 | 0.3 | 0.4 |
| buildings: copies kept for far form, night and picking | 30.7 | 3.7 | 1.3 | 1.6 |
| parsed source data (context.json: footprints, roads, trees, ground) | 13.7 | 0.9 | 0.6 | 0.9 |
| traffic, trains, people | 7.5 | 0.2 | 0.4 | 0.0 |
| unattributed typed arrays | 1.7 | 9.0 | 0.0 | 0.3 |
| unattributed objects | 44.5 | 7.7 | 1.1 | 1.0 |
| **total in snapshot** | 365 | 78.8 | 17.7 | 33.2 |

- On the floor, about 120 MB is **not** geometry or code: building copies kept for the far form, night
  and picking (25–31), deck and track sampling indexes (17), parsed `context.json` (14), ground height
  indexes (13), traffic and trains (6–8), and ~45 unattributed.
- A new board is mostly geometry arrays (70–87%). The white placeholder's own geometry (6.7 MB for the
  whole board) is inside the first line.
- The geometry line is larger than the scene count in the floor table because it also holds arrays that
  are kept but not in the scene.

## 2. Bytes on the wire

Measured against the live site (release 35, same commit) with `Accept-Encoding: gzip, br, zstd`.
Cloudflare sends JSON as zstd; **`ground.i16` goes out uncompressed** (gzip would roughly halve it).
KB = 1,000 bytes.

| Board | km² | files | raw KB | wire KB | wire KB/km² |
|---|---:|---:|---:|---:|---:|
| downtown | 4.00 | 7 | 1932 | 677 | 169 |
| king | 0.29 | 4 | 145 | 48 | 166 |
| auburn | 0.64 | 3 | 231 | 93 | 146 |
| midtown-south | 2.24 | 3 | 994 | 366 | 163 |
| midtown-central | 2.24 | 3 | 1030 | 382 | 171 |
| midtown-upper | 2.24 | 3 | 1050 | 380 | 170 |
| brookwood-south | 2.24 | 3 | 891 | 351 | 157 |
| brookwood-station | 2.24 | 3 | 841 | 352 | 157 |
| r16 | 2.24 | 3 | 658 | 303 | 135 |
| summerhill-north | 1.12 | 3 | 356 | 154 | 137 |
| east-s1 | 1.36 | 3 | 403 | 183 | 134 |
| east-s2 | 1.36 | 3 | 468 | 204 | 150 |
| east-s3 | 1.36 | 3 | 475 | 200 | 147 |
| east-s4 | 1.36 | 3 | 537 | 216 | 158 |
| east-s5 | 1.36 | 3 | 603 | 226 | 166 |
| east-s6 | 0.97 | 3 | 424 | 156 | 161 |
| east-s7 | 1.07 | 3 | 388 | 159 | 149 |
| east-s8 | 1.33 | 3 | 468 | 195 | 147 |
| east-s9 | 1.36 | 3 | 492 | 199 | 146 |
| east-s10 | 1.39 | 3 | 570 | 218 | 156 |
| east-s11 | 0.68 | 3 | 230 | 97 | 143 |
| north-band | 1.12 | 3 | 454 | 177 | 158 |
| north-corner | 0.62 | 3 | 186 | 85 | 136 |
| south-corner | 0.05 | 3 | 19 | 9 | 179 |
| south-band | 1.12 | 3 | 360 | 152 | 136 |
| **all 25 boards** | 36.0 | 80 | 14204 | 5582 | 155 |
Five files in the staged data are not on the live site (`downtown/{buildings,roads,track}.bin`, two
`ground-bake-*.bin.gz`); a City boot requests none of them, so they are left out.

White placeholder (stored gzipped, fetched at boot): `board` 231 KB, `south` 13 KB, `east` 207 KB:
**451 KB for 32 km², ~14 KB/km²**.

A cold City visit makes ~85 requests. The built `web/` is 188 files / 69 MB before share previews
(music is the large part); release 35 deployed 469 assets. Largest data file: `freight.geojson`, 2.75 MB.

## 3. White to coloured, and hitches

Time from the camera move to the end of the dissolve (the dissolve is the last 1.0 s). Long tasks and
frame gaps cover the move until 3 s after colour.

Low, 6× CPU:

| Board | cold s | remount s | reload s | mounted at s (cold) | long tasks (cold) | longest ms | total ms | worst frame gap ms (cold/remount/reload) |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| R16 | 13.8 | 13.8 | 13.6 | 13.0 | 10 | 142 | 787 | 133 / 117 / 150 |
| row 1 | 2.7 | 2.8 | 2.8 | 1.7 | 1 | 58 | 58 | 67 / 67 / 67 |
| S1 | 2.4 | 2.4 | 2.3 | 1.4 | 0 | 0 | 0 | 33 / 33 / 50 |
| S2 | 3.0 | 3.1 | 3.0 | 2.0 | 0 | 0 | 0 | 33 / 100 / 50 |
| S3 | 3.2 | 3.3 | 3.2 | 2.2 | 0 | 0 | 0 | 67 / 167 / 50 |
| S4 | 3.5 | 3.6 | 3.5 | 2.5 | 0 | 0 | 0 | 33 / 100 / 33 |
| S5 | 3.3 | 3.4 | 3.3 | 2.3 | 0 | 0 | 0 | 33 / 100 / 50 |
| S6 | 2.6 | 2.6 | 2.5 | 1.6 | 0 | 0 | 0 | 33 / 83 / 50 |
| S7 | 2.5 | 2.5 | 2.5 | 1.5 | 2 | 76 | 151 | 117 / 50 / 67 |
| S8 | 2.8 | 2.7 | 2.7 | 1.8 | 0 | 0 | 0 | 33 / 83 / 33 |
| S9 | 2.8 | 2.8 | 2.7 | 1.8 | 0 | 0 | 0 | 33 / 100 / 33 |
| S10 | 3.0 | 3.0 | 2.8 | 1.9 | 0 | 0 | 0 | 33 / 100 / 33 |
| S11 | 2.2 | 2.2 | 2.2 | 1.2 | 0 | 0 | 0 | 17 / 17 / 17 |
High:

| Board | cold s | remount s | reload s | mounted at s (cold) | long tasks (cold) | longest ms | total ms | worst frame gap ms (cold/remount/reload) |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| R16 | 3.8 | 3.8 | 3.8 | 2.8 | 0 | 0 | 0 | 33 / 17 / 33 |
| row 1 | 1.9 | 2.1 | 2.0 | 0.9 | 0 | 0 | 0 | 17 / 17 / 17 |
| S1 | 1.7 | 1.8 | 1.9 | 0.7 | 0 | 0 | 0 | 17 / 17 / 17 |
| S2 | 2.1 | 2.2 | 2.1 | 1.1 | 0 | 0 | 0 | 17 / 33 / 17 |
| S3 | 2.2 | 2.3 | 2.3 | 1.2 | 0 | 0 | 0 | 17 / 50 / 17 |
| S4 | 2.3 | 2.4 | 2.3 | 1.3 | 0 | 0 | 0 | 17 / 33 / 17 |
| S5 | 2.3 | 2.3 | 2.3 | 1.3 | 0 | 0 | 0 | 17 / 50 / 17 |
| S6 | 2.1 | 2.1 | 2.0 | 1.1 | 0 | 0 | 0 | 17 / 33 / 17 |
| S7 | 2.0 | 2.1 | 1.9 | 1.0 | 0 | 0 | 0 | 33 / 50 / 17 |
| S8 | 2.1 | 2.2 | 2.1 | 1.1 | 0 | 0 | 0 | 17 / 17 / 17 |
| S9 | 2.1 | 2.2 | 2.1 | 1.1 | 0 | 0 | 0 | 17 / 17 / 17 |
| S10 | 2.2 | 2.2 | 2.2 | 1.2 | 0 | 0 | 0 | 17 / 17 / 17 |
| S11 | 1.6 | 1.8 | 1.8 | 0.6 | 0 | 0 | 0 | 17 / 17 / 17 |
### Where an east row's time goes (CPU profile, camera move to mounted)

| Part, ms | S6 Low 6× | S5 Low 6× | R16 Low 6× | S6 High |
|---|---:|---:|---:|---:|
| waiting for a build turn or eviction (before the build starts) | ~100 | ~75 | ~60 | ~20 |
| fetch (3 files, local server) | 10 | 13 | 14 | 8 |
| section build JavaScript (what could move off the main thread) | 555 | 930 | 7,290 | 130 |
| other JavaScript (City's per-frame update, and build helpers the profile did not name) | 245 | 345 | 2,890 | 85 |
| idle (between build slices and frames) | 690 | 930 | 1,800 | 720 |
| GC | 17 | 31 | 240 | 7 |
| GPU upload calls | 3 | 1 | 10 | 2 |
| frame rendering and browser internals | 110 | 150 | 1,090 | 20 |
| shader compile (programs stay at 81 / 97) | 0 | 1 | 2 | 0 |
| **mounted** | **1,620** | **2,390** | **13,330** | **960** |
| dissolve | 1,000 | 1,000 | 850 | 1,000 |

The profile's lines are sampled self time and overlap the first two (wait and fetch).
JSON parse could not be separated. The second JavaScript line mixes work that stays on the main thread
with unnamed build functions, so the movable share is at least the first line. R16's time is JavaScript: its largest named costs are `lower`,
`footprintContains`, `apartFromFootprint` (ramp and deck grading). `context.json` is fetched a second
time at the end of an east mount (the seam heal), from cache. No eviction was pending in these runs.

### Boot (the pinned boards)

Low, 6× CPU, home view:

| Run | data ms | first frame | revealed | ready | last area coloured | longest task after ready | long tasks after ready | requests |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| cold 1 | 693 | 6644 | 6913 | 6913 | 27505 | 177 | 41 | 85 |
| warm 1 | 707 | 5946 | 6183 | 6183 | 25712 | 160 | 33 | 83 |
| cold 2 | 680 | 6621 | 6904 | 6904 | 27488 | 170 | 42 | 85 |
| warm 2 | 723 | 5988 | 6230 | 6230 | 25962 | 156 | 37 | 83 |

Areas coloured at (ms, cold run 1): king 7850, auburn 10726, north-band+north-corner 10840, south-band+south-corner 12229, midtown-south 14164, midtown-central 16718, midtown-upper 19721, brookwood-south 24245, brookwood-station 27505
High:

| Run | data ms | first frame | revealed | ready | last area coloured | longest task after ready | long tasks after ready | requests |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| cold 1 | 176 | 1306 | 1481 | 1481 | 5830 | 69 | 1 | 84 |
| warm 1 | 128 | 1122 | 1299 | 1299 | 5435 | 59 | 2 | 82 |
| cold 2 | 169 | 1295 | 1487 | 1487 | 5883 | 65 | 2 | 84 |
| warm 2 | 129 | 1132 | 1323 | 1323 | 5436 | 60 | 2 | 82 |

Areas coloured at (ms, cold run 1): king 1559, north-band+north-corner 2094, auburn 2217, south-band+south-corner 2367, midtown-south 2786, midtown-central 3337, midtown-upper 4052, brookwood-south 5169, brookwood-station 5830
### A cold link straight to an unloadable board

A fresh profile opens with the camera already on the board, so the board queues behind the pinned
areas it stands on. Times are from navigation to the end of the dissolve (one run each).

| Board | Low 6×: ready | Low 6×: board coloured | High: ready | High: board coloured |
|---|---:|---:|---:|---:|
| S5 | 6.9 s | **23.2 s** | 1.5 s | 5.2 s |
| S6 | 7.1 s | **19.3 s** | 1.5 s | 4.1 s |
| R16 | 6.7 s | **40.7 s** | 1.4 s | 8.8 s |

This is the long wait: on Low the pinned areas build one at a time for ~2–4.5 s each, and the board
waits for the ones it stands on (S5 after five sections and Midtown upper; R16 after all nine, then
~12 s of its own build). The same rows from a settled view take 2.6–3.3 s (R16 13.8 s). The longest
single task after ready was 205 ms.

### Real A16 (coordinator, release 35, Low, `route:eastwalk&peak=1`, 6 runs)

| | fps | ready | worst frame gaps after ready | geometry | draws |
|---|---:|---:|---:|---:|---:|
| `east=1` | 78–79 | 9.6–10.6 s | 733 / 978 / 1,511 ms, then ~320–380 | 173.4 MB | 55 |
| east off | 82–86 | 9.9–10.2 s | 611–756 ms | 180.7 MB | 50 |

The same route in headless Chrome on the Studio (384×692, 6× CPU, `perf-run.mjs`, two runs each):

| | ready | longest task / worst frame in the walk | longest task after ready, before the walk | geometry | draws | heap after GC |
|---|---:|---:|---:|---:|---:|---:|
| `east=1` | 6.9 / 7.2 s | 117, 109 / 50, 33 ms | 286, 278 ms | 173.4 MB | 55 | 328, 327 MB |
| east off | 7.2 / 6.7 s | 120, 126 / 33, 50 ms | 330, 266 ms | 180.7 MB | 50 | 347, 348 MB |

Park people on vs off (downtown park view, 500 m): same fps (~56–57) and geometry, +1 draw.
Not re-measured by me; raw on the Air, `~/Developer/sim-atlanta-releases/gate/r35n.txt`.

## 4. Mount and unmount

Four forced mount/unmount cycles per board, measured at home after each unmount (18 s later, so the
deferred traffic rebuild has run).

Low:

| Board | heap after GC: start, after each of 4 cycles | geometry MB | GL geometries | GL textures | programs | mounted each time |
|---|---:|---:|---:|---:|---:|---:|
| R16 | 285.8 → 287.5 → 288.4 → 289.1 → 289.2 | 135.1 → 135.4 → 135.4 → 135.4 → 135.4 | 515 → 528 → 528 → 528 → 528 | 83 → 82 → 82 → 82 → 82 | 81 → 81 → 81 → 81 → 81 | True |
| row 1 | 285.6 → 286.4 → 287.3 → 287.6 → 287.8 | 135.1 → 135.1 → 135.1 → 135.1 → 135.1 | 515 → 521 → 521 → 521 → 521 | 83 → 83 → 83 → 83 → 83 | 81 → 81 → 81 → 81 → 81 | True |
| S5 | 286.1 → 286.8 → 286.9 → 287.4 → 287.5 | 135.1 → 135.1 → 135.1 → 135.1 → 135.1 | 507 → 509 → 509 → 509 → 509 | 83 → 83 → 83 → 83 → 83 | 81 → 81 → 81 → 81 → 81 | True |
High:

| Board | heap after GC: start, after each of 4 cycles | geometry MB | GL geometries | GL textures | programs | mounted each time |
|---|---:|---:|---:|---:|---:|---:|
| R16 | 351.4 → 353.1 → 353.4 → 354.3 → 355.2 | 211.8 → 212.2 → 212.2 → 212.2 → 212.2 | 552 → 563 → 563 → 563 → 563 | 100 → 99 → 99 → 99 → 99 | 97 → 97 → 97 → 97 → 97 | True |
| row 1 | 351.3 → 353.0 → 353.0 → 354.0 → 354.7 | 211.8 → 211.8 → 211.8 → 211.8 → 211.8 | 551 → 555 → 555 → 555 → 555 | 100 → 100 → 100 → 100 → 100 | 97 → 97 → 97 → 97 → 97 | True |
| S5 | 351.4 → 352.1 → 352.7 → 354.1 → 354.1 | 211.8 → 211.8 → 211.8 → 211.8 → 211.8 | 551 → 555 → 555 → 555 → 555 | 100 → 100 → 100 → 100 → 100 | 97 → 97 → 97 → 97 → 97 | True |
- Geometry returns to the byte (R16 keeps 0.3–0.4 MB of shared geometry).
- GL geometry count settles after cycle 1 (+2 to +13 shared objects), then stays flat. Programs never change.
- Heap: +0.4 to +1.8 MB after the first cycle, then up to +1 MB per cycle.

**Fourteen cycles of S5** (heap after GC, MB; start, then after each unmount):

- Low: 285.7, 286.2, 286.9, 287.4, 287.4, 287.8, 287.9, 288.0, 288.2, 288.3, 288.3, 288.4, 288.5, 288.6, 288.6
- High: 351.3, 352.9, 353.5, 354.2, 354.0, 354.4, 354.5, 354.8, 354.7, 355.0, 354.9, 355.0, 355.1, 355.3, 355.5

All of the growth is in the V8 object heap; typed-array bytes read the same every time (187.6 Low, 249.2
High). What holds it was not traced.

### Peak during a swap (one row resident, the camera goes to the next)

Low:

| Swap | heap before | live peak | high-water | heap after | unmounted | mounted |
|---|---:|---:|---:|---:|---:|---:|
| east-s4 → east-s5 | 309 | 308 | 394 | 307 | east-s4 | True |
| east-s5 → east-s6 | 306 | 317 | 360 | 297 | east-s5 | True |
| r16 → east-s1 | 347 | 347 | 412 | 302 | r16 | True |
High:

| Swap | heap before | live peak | high-water | heap after | unmounted | mounted |
|---|---:|---:|---:|---:|---:|---:|
| east-s4 → east-s5 | 389 | 396 | 531 | 386 | east-s4 | True |
| east-s5 → east-s6 | 385 | 398 | 454 | 369 | east-s5 | True |
| r16 → east-s1 | 430 | 430 | 431 | 374 | r16 | True |
Eviction runs before the build, so a swap's live peak is at most ~13 MB over the larger of its two ends.
Without a forced collection the heap reads up to 135 MB higher (high-water).

## 5. Per km² and the 1,239 km² square

### Cost per km² of full detail

East rows are the best proxy here for ordinary neighbourhoods (11 rows, 13.6 km²): min / median / max.
R16 (freeway interchange) and Midtown are denser. **No suburban, airport or industrial ground has been
measured**; most of the square is likely sparser than these, so treat the medians as high for it.

| per km² | Low: min / median / max | High: min / median / max | R16 Low / High, without the Brookwood houses |
|---|---:|---:|---:|
| JS heap MB | 7.2 / 11.7 / 16.9 | 10.6 / 18.1 / 27.5 | 20.5 / 24.2 |
| geometry MB | 4.0 / 9.2 / 12.7 | 8.4 / 15.2 / 24.2 | 7.9 / 15.2 |
| texture MB (ground map) | 2.65 / 2.65 / 2.7 | 21.3 / 21.4 / 21.5 | 2.8 / 21.8 |
| triangles held | 130k / 253k / 363k | 397k / 513k / 795k | 225k / 540k |
| wire KB (compressed) | 134 / 150 / 166 | same files | 135 |
| white placeholder: geometry MB | ~0.21 | ~0.20 | |
| white placeholder: wire KB | ~14 | same file | |

Fixed cost that does not scale with area (from the downtown-only boot, which still carries 4 km² of
downtown): at most 118 MB heap / 53 MB geometry / 41 MB texture on Low, 130 / 63 / 428 on High
(~330 MB of High's textures are post-processing and shadow targets at 1440×900 @2).

### Straight extrapolation at each zoom

Ground inside the frustum at tilt 50° (the harness view) and 66°, 22° vertical field of view; City's fog
ends at 3× the orbit distance, past everything listed. Cost = km² × the east median. It leaves out the
fixed floor, anything behind the camera, shadow casters and prefetch, so it is a lower bound on what
must be resident.

| Orbit | Screen | km² in view (50° / 66°) | heap MB | geometry MB | texture MB | triangles | wire MB |
|---|---|---:|---:|---:|---:|---:|---:|
| 300 m | Low (384×692) | 0.013 / 0.028 | 0.15 / 0.33 | 0.12 / 0.26 | 0.03 / 0.08 | 3k / 7k | 0.00 / 0.00 |
| 300 m | High (1440×900) | 0.038 / 0.082 | 0.68 / 1.5 | 0.57 / 1.2 | 0.81 / 1.7 | 19k / 42k | 0.01 / 0.01 |
| 1 km | Low (384×692) | 0.146 / 0.315 | 1.7 / 3.7 | 1.3 / 2.9 | 0.39 / 0.83 | 37k / 80k | 0.02 / 0.05 |
| 1 km | High (1440×900) | 0.420 / 0.908 | 7.6 / 16.4 | 6.4 / 13.8 | 9.0 / 19.4 | 0.22M / 0.47M | 0.06 / 0.14 |
| 3 km | Low (384×692) | 1.3 / 2.8 | 15.3 / 33.1 | 12.1 / 26.1 | 3.5 / 7.5 | 0.33M / 0.72M | 0.20 / 0.42 |
| 3 km | High (1440×900) | 3.8 / 8.2 | 68.4 / 148 | 57.5 / 124 | 80.9 / 175 | 1.94M / 4.19M | 0.57 / 1.2 |
| 10 km | Low (384×692) | 14.6 / 31.5 | 170 / 368 | 134 / 290 | 38.6 / 83.4 | 3.69M / 7.96M | 2.2 / 4.7 |
| 10 km | High (1440×900) | 42.0 / 90.8 | 760 / 1,643 | 639 / 1,379 | 899 / 1,942 | 21.55M / 46.56M | 6.3 / 13.6 |
| whole square | Low (384×692) | 1,239 | 14,496 | 11,399 | 3,283 | 313.47M | 186 |
| whole square | High (1440×900) | 1,239 | 22,426 | 18,833 | 26,515 | 635.61M | 186 |
Rounding up to today's boards changes the near views completely: one 1.36 km² row is already
~16 MB heap on Low and ~25 on High, for a view that needs 1% of it.

For comparison, today's whole frame at these orbits over Midtown (36 km² board, 12 boards in colour,
the rest white):

Low:

| Orbit | heap | geometry | texture | draws | triangles | programs | areas | unloadable boards in |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| 300 m | 294 | 152.8 | 105 | 80 | 2.06M | 81 | 12 | – |
| 1000 m | 289 | 144.5 | 105 | 94 | 1.93M | 81 | 12 | – |
| 3000 m | 286 | 131.9 | 105 | 137 | 1.81M | 81 | 12 | – |
| 10000 m | 286 | 120.7 | 105 | 337 | 2.12M | 81 | 12 | – |
| 25000 m | 287 | 119.0 | 105 | 342 | 1.84M | 81 | 12 | – |
High:

| Orbit | heap | geometry | texture | draws | triangles | programs | areas | unloadable boards in |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| 300 m | 365 | 224.4 | 772 | 99 | 4.41M | 97 | 12 | – |
| 1000 m | 356 | 215.6 | 772 | 141 | 5.27M | 97 | 12 | – |
| 3000 m | 352 | 211.8 | 772 | 207 | 5.77M | 97 | 12 | – |
| 10000 m | 353 | 211.8 | 772 | 413 | 6.66M | 97 | 12 | – |
| 25000 m | 353 | 211.8 | 772 | 435 | 6.73M | 97 | 12 | – |
(25 km is within today's 32 km camera limit. Framing the whole 35 km square, looking straight down,
needs about 90 km on a landscape screen and 160 km on the phone's portrait canvas, and more when
tilted: the planner puts it at about 110 km and 225–270 km at 35°, all four corners in frame.)

### Cloudflare free tier

Workers static assets ([limits](https://developers.cloudflare.com/workers/platform/limits/),
[billing](https://developers.cloudflare.com/workers/static-assets/billing-and-limitations/), read 2026-12-07):
**20,000 files per version**, **25 MiB per file**, static asset requests free and unlimited; only
`/api/*` runs the Worker (100,000 requests/day). Cloudflare's
[compression list](https://developers.cloudflare.com/speed/optimization/content/compression/) does not
include `application/octet-stream`, so binaries must be stored pre-compressed.

| For the whole square, at today's formats and intown density | |
|---|---|
| context + ground data, compressed | ~190 MB (155 KB/km²); ~490 MB raw on disk |
| white placeholder | ~17 MB (14 KB/km²): one file would be close to the 25 MiB limit |
| files, today's tiles (3 per ~1.4 km²) | ~2,700 |
| smallest 3-file tile that stays under 20,000 files | ~0.2 km² (about 440 m square), leaving ~500 for the app |
| 3-file tiles of 500 m / 250 m | ~14,900 (fits) / ~59,500 (does not) |

A visitor downloads only what they look at. A 10 km view is 2–14 MB of today's data before any far form.

## Not measured

- Anything outside the current 36 km²: suburbs, the airport, I-285.
- Night, rain, and live MARTA (the clock is pinned).
- Real-phone memory, GPU upload and compile stalls (only the coordinator's A16 figures above).
- Network latency and slow links (local server).
- What causes the A16's stalls. A long session's heap across many different boards; a swap while an eviction waits on a dissolve.
- GPU memory from the driver.

## Appendix: harness

`window.__m` shim (applied for the builds, then reverted):

```diff
diff --git a/web/src/city/city.ts b/web/src/city/city.ts
index b9271c45f..03678dc30 100644
--- a/web/src/city/city.ts
+++ b/web/src/city/city.ts
@@ -1714,7 +1714,7 @@ export async function createCity(container: HTMLElement, rf: RoutesFile, quality
       // Called off: the rules no longer permit it from the camera now (it came closer, or the board
       // became needed or wanted during the dissolve). The white dissolves back out, and the driver
       // may ask again later.
-      if (stream && !stream.permits(id)) {
+      if (stream && !stream.permits(id) && !(globalThis as any).__force) {
         placeholder?.reveal(id);
         stream?.cancel(id);
         return;
@@ -3172,6 +3172,12 @@ export async function createCity(container: HTMLElement, rf: RoutesFile, quality
     clampTarget();
   };
 
+  (globalThis as any).__m = { scene, camera, renderer, controls, mosaic, stream, parkPeople, figures,
+    view: (x: number, z: number, d: number, b: number, t: number) => { manualCamera(); setView(-b, t, THREE.MathUtils.clamp(d, controls.minDistance, controls.maxDistance), x, z); },
+    unmount: (id: string) => { (globalThis as any).__force = true; try { unmountArea(id, false); } finally { (globalThis as any).__force = false; } },
+    white: (id: string) => (placeholder as any)?.peek(id),
+    objects: () => ({ parkPeople, figures, traffic, arterials, midtownArterials, trains, freight, buses, streetcar, mosaic, placeholder, brookwood, northLine, grid }),
+  };
   if (import.meta.env.DEV) {
     // Dev-only: frame a camera link (bearing, tilt, distance, x, z) without a reload.
     // zoom > 1 narrows the lens from the same position, for close-up evidence shots.
diff --git a/web/src/city/placeholder.ts b/web/src/city/placeholder.ts
index c38ae27f0..f6897d4e6 100644
--- a/web/src/city/placeholder.ts
+++ b/web/src/city/placeholder.ts
@@ -461,6 +461,7 @@ export function createPlaceholder(areas: PlaceholderAreaData[], o: { reducedMoti
     },
     /** The areas the file covers. */
     get ids() { return [...meshes.keys()]; },
+    peek(id: string) { const e = meshes.get(id); return e && { state: e.state, visible: e.visible, fading: fades.has(id) }; },
     /** Show an area's placeholder whole (at boot, or when an area unloads). */
     show(id: string) { const e = meshes.get(id); if (e) settle(id, e, 'full'); },
     /** Hide at once (the area is on screen already). */
```

Scripts (`walk.sh` for the east walk, `long.sh` for the 14 cycles, `m.mjs` modes mem, time, boot, link, prof, cycle, swap, without, zoom, snap; `snap.mjs`,
`tables.py`) are copied beside the raw data in `~/Developer/streaming-evidence/stream-measure/harness/`.
