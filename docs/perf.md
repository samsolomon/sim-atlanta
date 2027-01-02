# Phone performance

The reference device is a Galaxy A16 (Android 16, Chrome 157, 1080x2340, DPR 2.625, 411x891 CSS px).
The targets at `q=low` are 30 fps sustained and ready in 8 s or less.

## Instrumentation (`web/src/core/perf.ts`)

The module is always loaded, and it is cheap. It stores one timestamp per frame and keeps a list of load phases.
Everything else runs on demand.

- `__perf.report()` in the console returns:
  - fps over 1 s and 10 s, and frame-time p50, p95 and max
  - CPU ms per frame, split into the scene update and the `composer.render()` submit
  - draw calls, triangles and programs
  - memory by category
  - JS heap
  - load phases
  - mounted areas
  - device facts
- `__perf.top(25)` returns the heaviest meshes by triangles, with their category and ancestry.
- `?perf` adds:
  - an on-screen overlay, refreshed every 0.5 s (memory every 15 s; tap to refresh)
  - one `PERF_PHASE name ms heapMB` console line per phase
  - a crash trail in localStorage (`perf-trail`). The next `?perf` load reports a run that never reached `ready`.
- `?perf=run` waits for `ready`, then for area mounts to stay quiet for 5 s, then samples 10 s. It writes the result three ways:
  - a `PERF_RESULT {json}` console line
  - a green on-screen box
  - localStorage `perf-result`

  Then it sets `document.title = 'PERF_DONE'`.

**Ready** means colour is revealed and a frame has been drawn. Without the white model, the reveal happens before the first frame,
so the gap between `city:renderer` and `city:first-frame` is shader compilation.

**Memory** is estimated from the scene, not read from the driver:

- **Textures:** width x height x bytes per texel, plus a third for mipmaps.
- **Geometry:** attribute and index array bytes, including instance matrices and colours.
- **Post:** the shadow map plus every composer and pass render target.
- **cpuMB:** what the page still holds after upload (attribute arrays, canvas backing stores).

Textures that were uploaded but are no longer referenced by any scene material are not counted. The ground-contact
agent's upload meter (`scripts/gpu-meter.mjs`, from #282) counts them.

Categories come from the roots that `city.ts` holds: area boards (terrain), area scenery, surface transport,
vehicle layers, and downtown landmarks (buildings). An object's `userData.perf` overrides its root's category.

### A/B switches (only with `?perf`)

| Param | Effect |
| --- | --- |
| `pr=0.6` | Pixel ratio override |
| `shadow=off` or `shadow=512` | No shadow map, or another map size |
| `nopass=ink,grade,tilt,bloom,gtao` | Disable post passes (`ink` also drops the foliage mask) |
| `post=off` | Render straight to the canvas, with no composer |
| `release=off` | City's geometry builders keep their vertex arrays after `geometry()` (heap only, #765) |

## Device protocol

1. Build and serve a **frozen copy** of `web/dist`, so a rebuild never swaps assets under a running test.
   Use a distinct copy for each candidate build.
2. The device gate runs each URL in a fresh Chrome process on the A16 over adb reverse.
   Chrome opened by intent shows its URL bar, so the A16's canvas is **384x692**. That size is the baseline,
   and every result's `summary.drawingBuffer` should match it. Run each URL **twice** and report the median.
   Rerun any result with `summary.areas` below 12.
3. Keep the clock pinned (`t=2026-12-14T14:00:00-05:00`), which also means timetable data and clear weather.
   It was `2026-11-20` until 2026-12-12: MARTA's new feed starts that day, so earlier clocks draw no MARTA
   trains. City draws winter from 12-01, so compare with a control run on
   the same clock, never with a November result.
   A staged feed that starts later has no MARTA trains on that date either: with the one that starts
   2026-12-26, use `t=2026-12-28T14:00:00-05:00`, the same Monday timetable. `test:perf` picks the date from
   the feed itself (`scripts/feed-clock.mjs`) and stops if no MARTA trains run.
   The tree season follows that date, so a feed that starts in spring moves the budget scene into spring:
   re-measure the ceilings then, because `test:perf` could pass without anyone noticing.
   Use `q=low` and the default UI (no `ui=next`). Use the same four cameras every time:

| # | View | Query, after `?view=city&q=low&t=2026-12-14T14:00:00-05:00&perf=run` |
| --- | --- | --- |
| 1 | Default open | (none): a `?perf` run opens on the first landmark shot, BofA Plaza. Add `&open=centennial` or `&open=ansley` for the others, or `&open=board` for the full-board frame |
| 2 | Downtown skyline | `&cam=150,500,0,66,1900` |
| 3 | Midtown street level | `&cam=640,-3150,250,68,220` |
| 4 | Brookwood | `&cam=-92,-5054,40,58,420` |

### Device gate commands

From the repository root, prepare the build and the test URLs. Repeat or alternate URLs to match the test plan.

```sh
pnpm build
device_dist=$(mktemp -d)
cp -R web/dist/. "$device_dist/"
phone_run='/?view=city&q=low&t=2026-12-14T14:00:00-05:00&perf=run&open=bofa'
phone_pan="$phone_run&motion=pan"
```

**Galaxy A16.** Enable USB debugging, authorize the computer on the phone and use the adb from
Android Platform Tools. Open Chrome on the phone before starting the runner. The runner sets up temporary adb
forward and reverse port mappings and opens a DevTools tab per run, closing it when the run ends. Supply `--adb /path/to/adb` or `--serial SERIAL` as needed.
Chrome 159 on the A16 returns HTTP 500 for `PUT /json/new`. Runners must use
`Target.createTarget` over the browser WebSocket from `/json/version`. The device gate and
memory sweep verify that their target IDs disappear from `Target.getTargets` and, when
available, `/json/list`. They retry a lingering close once before reporting cleanup failure.
Keep Chrome in the foreground. Earlier A16 gates force-stopped Chrome before each URL.
This gate opens a fresh tab in the running browser, so shared process warmth and other tabs
can change ready time, FPS and frame gaps. Re-measure the A16 baseline with this runner
before comparing gate results.

```sh
adb devices
python3 tools/perf-lock.py run --timed --name "device gate A16" -- \
  node tools/device-gate.mjs --mode android --dist "$device_dist" --port 5306 \
  --output /tmp/sim-atlanta-a16.jsonl "$phone_run" "$phone_pan" "$phone_run" "$phone_pan"
```

**iPhone.** Connect Safari's device and the serving computer to the same Tailscale network.
Set `studio_ip` to the server's Tailscale IPv4 address. Paste each URL printed by the tool into
a fresh Safari tab as it appears, and keep it in the foreground until its result arrives. Close
the tab after each run, including on timeout, error or interruption.

```sh
studio_ip=$(/Applications/Tailscale.app/Contents/MacOS/Tailscale ip -4)
python3 tools/perf-lock.py run --timed --name "device gate iPhone" -- \
  node tools/device-gate.mjs --mode manual --dist "$device_dist" --bind "$studio_ip" \
  --host "$studio_ip" --port 5306 --output /tmp/sim-atlanta-iphone.jsonl \
  "$phone_run" "$phone_pan" "$phone_run" "$phone_pan"
```

The server accepts unauthenticated POSTs. Use it on a trusted network. `--bind` controls where it
listens and `--host` controls the address printed for manual runs. The default run timeout is
600 s per URL. Pass `--timeout SECONDS` to change it. A timeout still prints a summary from the
latest received phase checkpoint and makes the command exit nonzero.

Stdout contains one JSON line per URL with FPS, ready time in ms, the phase trail, and the three
worst requestAnimationFrame gaps of at least 100 ms per phase. Each gap belongs to the last
phase that had started when the gap began. `navigation` covers gaps before the first recorded
phase. The optional JSONL file also preserves the raw report and gap list. Safari lacks a
Long Task observer, so use these frame gaps for Safari comparisons. On plain HTTP where
`crypto.subtle` is missing, the test server adds a JavaScript SHA-256 fallback. It runs on the
page's main thread, so compare timings collected with the same origin and browser setup.

### Studio performance lock

Use the queue on the Studio for timed runs and Chrome work. The command names are unchanged.

```sh
python3 tools/perf-lock.py list
python3 tools/perf-lock.py run --timed --name "my worktree low east walk" -- \
  env PERF_ONLY=low-east-walk pnpm test:perf
python3 tools/perf-lock.py run --name "my worktree desktop dry run" -- \
  node scripts/perf-run.mjs --out /tmp/sim-atlanta-perf --viewport 384x692@1 "$served_url"
```

`list` shows each holder and waiter with its kind, registration time and elapsed seconds
(`age=…s` for holders, `wait=…s` for waiters). A missing registration time displays
`unknown`. Pass `--timed` for an exclusive run. Untimed runs share up to three slots
and each kind keeps registration order. A waiting timed ticket normally blocks new
untimed starts. Once an untimed ticket from the aging-aware wrapper has waited more than
20 minutes, it goes before later timed tickets running that wrapper. Older timed tickets keep their place. Use untimed
mode for screenshots, counts and builds that do not report timings.

The queue takes the same `~/Developer/perf.lock` directory and writes its `owner` file. Old
exclusive wrapper copies count as timed. Copies without aging continue to use their old
priority rules so an existing untimed waiter can still drain behind timed tickets. Legacy mkdir users still exclude queue users and **can still
jump the queue** until they switch. A legacy lock with unknown liveness requires manual
coordination. Queue leases survive pauses without looking up PIDs. A queue waiter or
`list` reclaims a killed holder once its workload stops. Interrupt or terminate the
wrapper to stop its command and release the lock. Keep the workload in the foreground of
the wrapped command.

On an older branch, export the single wrapper file from a branch that contains it (after
merge, use `origin/main`), then invoke that file from your older worktree.

```sh
git fetch origin main
studio_lock=$(mktemp /tmp/sim-atlanta-perf-lock.XXXXXX)
git show origin/main:tools/perf-lock.py > "$studio_lock"
python3 "$studio_lock" run --timed --name "older branch" -- pnpm test:perf
```

Use one wrapper per batch. A wrapped command can start other benchmark commands directly
inside the same lease. Use `--path` or `PERF_LOCK_PATH` for isolated tests of the queue.
Run both tools' CI checks locally with `node --test tools/*.test.mjs`.

### Before a release

A builder's brief gets lost, so the release gate lives here. Run every item on the
release head under the lock above, and stop the cut on any miss. A ceiling never rises
to let a release through.

1. Main CI is green on the exact head being staged. Run `pnpm data:bake` before the
   production build, and record the manifest hash.
2. Run the full `pnpm test:perf` once with `--timed`. Read every row and never tail the
   output. Any row over its ceiling stops the release, including `high-night-board`
   (ceiling 495). Rerun on the final head, not an earlier one.
3. Draw ledger at High West: count both states, 17:30 with the sun up and 18:00 with the sun
   at zero, as the highest of three runs each, against 220 draws. Record Low and High
   triangles and programs against their caps too. Count the triangles really drawn in each
   frame and report the highest frame, not only the planned ledger total: R97 and R98 kept
   the ledger at 1,494,623 on Low West while a few sun-up frames drew up to 1.59 million.
4. Phone rows from the Device protocol above on the frozen build, Low, with each pair
   inside 0.5 °C. Forced High on the phone runs only when the coordinator asks for it.
5. Write the live Worker version id into the release record before deploy, so a
   rollback has a name.

### A16 memory ceiling

Run the sweep on the **MacBook Air** from this repository's root. Prepare the usual local
data and run `pnpm build`, then copy the output to a fresh directory so the run sees a
frozen build. Connect one authorized A16 over USB, keep it awake and in portrait, and open
Chrome in the foreground. The Air does not use the Studio lock.

```sh
pnpm build
memory_dist=$(mktemp -d)
cp -R web/dist/. "$memory_dist/"
adb devices
node tools/a16-memory.mjs --dist "$memory_dist" --port 5306 \
  --axes geometry,texture,pixels --steps-mib 0,32,64,96,128,160,192,224,256 \
  --pixel-ratios 1,1.125,1.25,1.375,1.5,1.625,1.75,1.875,2 --repeats 3 \
  --output /tmp/sim-atlanta-a16-memory.jsonl \
  '/?view=city&q=low&t=2026-12-14T14:00:00-05:00&perf=silent&open=bofa'
```

Use a new output filename for each sweep. Budget about **60 minutes**, with about
40–80 minutes expected depending on where the cliffs fall and how the phone settles.
The 81-step maximum can run longer when the phone repeatedly approaches the 200 s
timeout. Keep Chrome in the foreground and the phone at the same orientation and
brightness across the run. The runner creates and closes only its own Chrome targets.
It opens an adb reverse mapping to its local collector and forwards Chrome's existing
USB debugging socket for the duration of the run.

Each axis starts with a fresh baseline for each of three repeats. A later step ends
the repeat if its ten-second FPS falls below half the baseline, or its worst post-ready
gap exceeds both twice the baseline gap and 1,000 ms. Set `--gap-ms` or `A16_GAP_MS`
to change the absolute floor. A measurable baseline over that floor is recorded as
unstable and the staircase continues against it. The relative check accounts for stalls
already present while Low loads. The raw JSONL records startup gaps separately, verified storage, the City's own
geometry and texture counters, actual backing-store pixel count, and timestamped system
and Chrome memory samples. Missing PID attribution appears in the raw output. If the
starting viewport is 384×692, the pixel axis covers roughly 266,000 to 1,063,000 pixels.
The pixels axis changes the production renderer's existing `pr` override while leaving
quality at Low. Each axis reports its own boundary and margin. If no cliff appears,
the highest commonly passing step is a lower bound on the cliff.

The geometry and texture pressure comes from a second WebGL context in the same renderer
and may differ from pressure from other tabs. Physical GPU residency is driver-managed,
so these are application-level bounds. The allocation code is outside the production
bundle and runs only on the collector's tagged experiment page. The collector accepts
unauthenticated POSTs and binds to loopback for the Air run.

## Budgets (`pnpm test:perf`)

`web/src/core/perf-budget.json` holds two levels per tier, for the default open view with all 12 areas loaded:

Most entries are pinned to 14 December. `high-board` and `low-east-walk` also run on 3 April and 14 July (`-april`, `-july`, with the same ceilings), so a spring or summer change is measured too.

The sampler waits for prewarm and sliced builds to finish, five seconds without a load phase,
and nine matching checks of the GL geometry count and mounted area IDs. It polls every 250 ms and
only counts checks on distinct rendered frames. After settling, still entries with a frozen clock
reject changes to either reading during their sample. The settle wait
fails after 150 seconds. A settle failure or a ceiling miss prints `PERF_DRAWS` with the sample's
start and end load state and a subsequent frame's draws and triangles by pass and scene category.
The triangle ceiling applies to the sample median. Shadow-depth triangles count only on frames that redraw the shadow map and have no separate gate.
The diagnostic frame can differ from the sample median.

**Programs released, 2026-12-14.** Sam released the High program reserve for the see-through winter crowns: a normal High visit (default view, then Show full board) may hold 98 of 100. The release is for that figure only, and the ceiling stays 100. The `high-board` entries still print `IN RESERVE`.

**The opener changed on 2026-11-28.** City now opens on a curated landmark shot (`web/src/city/opening-shots.ts`). The three shots are BofA Plaza, Ansley Park and Centennial Park. Each fresh visit picks one at random. On a phone held upright, a shot backs off to about 3.7 km so its landmark stays framed. **Since 2026-11-29 phones rotate between BofA and Centennial only.** Ansley is wide-window only (`wideOnly`), and `?open=ansley` still pins it on any device. High opens Ansley at 1287 m, which fits with 2c's packing and near-house freeing (283 MB, ceiling 300). Low keeps a 2400 m minimum for it (`minDist.low`). Sam approved re-basing the default-view budget on the opener. The `low`, `high` and `high-night` entries run the heaviest shot (`query: '&open=centennial'`); `high-bofa` and `high-ansley` check the other two shots (Ansley is High's geometry maximum since #753). The `*-board` entries (`&open=board`) keep the full-board frame measured under its original ceilings and reserves.

| At open (frozen 2695332f) | BofA | Ansley | Centennial | Full board |
| --- | ---: | ---: | ---: | ---: |
| Low geometry MB (A16 viewport) | 168.5 | 167.8 | **184.6** | 157.1 |
| Low programs / calls | 81 / 125 | 83 / 120 | 81 / 168 | 80 / 349 |
| Low ready at 6× CPU, mean of 2 (ms) | 7346 | 7373 | 7548 | 7587 |
| High geometry MB | **287.2** | 277.0 | 277.1 | 276.6 |
| High programs | 97 | 97 | **100** | 94 |
| High calls, day / night | 148 / 167 | 230 / 254 | 196 / 225 | 435 / 485 |

- The 190 MB Low and 300 MB High geometry ceilings, and High's 100 programs, stay hard.
- Low's geometry reserve is re-based to the per-shot maximum: room ends at 185.
- **High programs have zero headroom at open.** Centennial shows exactly 100. These are existing programs, compiled today when you zoom in, but any new program needs an offset.

### Heap after GC (#765, 2026-11-30)

#753 opened Ansley at 1287 m on High and it read 572-576 MB, over the 570 ceiling, while `test:perf` passed:
`high-ansley` had no heap ceiling. A heap snapshot showed 489 geometry builders (`vignette/geom.ts` `Builder`)
still alive after boot, held by closures such as a landmark's `setNight`, with about 157 MB of `pos` and `col`
number arrays that `geometry()` had already copied into typed arrays. `geometry()` now releases them.

Studio, High, desktop viewport, three alternating runs each, main 991b7dd79 against the release
(2026-11-20 14:00, 12 areas):

| Opener | Heap after GC before, MB | After, MB | Geometry MB (both) |
| --- | --- | --- | --- |
| `?open=ansley` | 575 / 575 / 575 | **418 / 419 / 419** | 284.3 |
| `?open=bofa` | 555 / 554 / 554 | **398 / 398 / 398** | 264.2 |
| `?open=centennial` | 550 / 550 / 551 | **394 / 394 / 393** | 259.1 |
| `?open=board` | 551 / 550 / 550 | **393 / 394 / 393** | 258.9 |

Low falls from 428 to about 304 MB (Centennial, phone viewport). Geometry, triangles, calls and programs do not
change. Every High opener and the pinned Ansley and Centennial shots on Low now carry a `heapAfterGcMB`
ceiling (High 460, Low 340), and `opening-shots.test.ts` fails if a shot has no desktop High entry at or under 460 MB.

When you write a builder: read `pos` and `col`, and finish drawing, before `geometry()`. Afterwards `pos` is
empty and frozen (a late write throws, and so does a second `geometry()`); `vertices` still counts them.

- **Ceiling:** about 10% above the 2026-11-23 measurement (heap: about 10% above 2026-11-30's heaviest opener), enforced as a regression guard.
- **Target:** the goal, reported but not enforced. When a cut reaches a target, lower the ceiling.
- **Reserve** (some entries): headroom under the ceiling that features may not spend (Low geometry 25 MB, High programs 10, High night calls 40; Sam, 2026-11-26). A figure above ceiling − reserve prints `IN RESERVE`. It doesn't fail the check; while a budget is inside its reserve, a PR that adds to it must offset that in the same PR (`docs/review-charter.md`, Budget reserves).
- **`high-visit`** (2026-12-14): opens on the default view, presses Show full board (`&motion=fullboard`) and judges High's programs, with the reserve. `high-board` opens straight on the full board and reads lower, because it never compiles what the opening view does.

`scripts/perf-budget.mjs` builds `web/`, serves it, runs both tiers in headless Chrome, and fails if any ceiling is exceeded.
The JS heap is read after a forced GC (`HeapProfiler.collectGarbage`). Fps and the A16's ready time come only from the device runs.

| Low (phone), main 63d7e332 | Measured | Ceiling | Target |
| --- | --- | --- | --- |
| Triangles | 1.87M with the landmark day LOD (2.17M before; 4.77M on the morning of 2026-11-23) | 2.06M | 2.0M |
| Draw calls | 395 with lit panes in the body batch (414 after landmark batching and house blocks; 541 before) | 435 | 500 |
| Programs | 85 | 90 | 80 |
| Texture MB | 118 | 125 | 100 |
| Geometry MB | 174 | 190 | 200 |
| JS heap after GC | 304 MB since #765 (394 MB at 63d7e332) | 340 MB | 400 MB |
| A16 fps (default view, still / panning), production bc32b09 | 24.8 / 25.1 (12.8 on the morning of 2026-11-23) | | 30 |
| A16 ready, production bc32b09 | 10.6 s, all areas by ~22 s (#359 later cut ~1.85 s from data to ready) | | 8 s |

Low triangle headroom on 2026-11-23: 2.6M − 2.36M = 240k. About 30 building skins due that night add up to
2,400 low triangles each, so at most ~72k, which leaves ~168k. Geometry headroom is 16 MB.

| High (desktop), main 2447d8c0 (after #421) | Measured | Ceiling | Target |
| --- | --- | --- | --- |
| Triangles | 6.22M with the landmark day LOD (6.54M before; 13.90M before #421) | 6.85M | 6.5M |
| Draw calls | 432 with lit panes in the body batch (462 after landmark batching; 597; 1,199 before #421) | 475 | 550 |
| Programs | 89 | 140 | 140 |
| Texture MB | 808 | 890 | 500 |
| Geometry MB | 286 | 300 | 250 |
| JS heap after GC | 394 MB since #765 (510 MB at 2447d8c0) | 460 MB | 500 MB |

#421 halved high draws and triangles: GTAO had re-rendered the whole scene with a normal override.
The draw ceiling leaves room for about ten building skins at +1 to +4 draws each.

`high-night` repeats the high check at 22:00, where lit windows and lamps add draws and programs:
640 calls, 6.82M triangles and 99 programs measured, against a 720-call ceiling; 569 calls after landmark batching
and house blocks, against a 630-call ceiling.
On 2026-11-27 landmark lit panes moved into the wall draw ([facade-night.md](facade-night.md)): 629 → 486 calls with
programs and triangles unchanged, and the ceiling moved down to 535 (target 480).

### Road traffic (`low`, 2026-11-26)

The low entry also bounds traffic at the default view:

- `trafficMean`: the CPU ms per frame that every road-traffic layer spends in `update()`.
- `trafficSamples`: how many road-surface heights those layers sample per frame.
- `connectorMs` and `connectorSamplesPerCar`: the Connector layer on its own.

`?perf=run` also reports `trafficCars` and `trafficLanes`, and `summary.trafficLayers` gives each layer's
per-frame ms split into queue and signal stepping (`queueMs`), axle heights (`heightMs`) and wheel planes
(`planeMs`), with counts.

Release 17 cost the iPhone 7 → 15 ms of traffic per frame, and 53 ms at #682. The cause was `deckAt` in
`terrain/transport.ts`, which scanned every tread triangle of a road run for each sample. Its 8 m tread
index restores the phone to 3.3 ms per frame and 0.009 ms per sample. Ceilings at 1× on the Studio:

| Measure | Ceiling | Measured when added |
|---|---:|---:|
| `trafficMean` | 1.0 ms | 0.57 ms |
| `trafficSamples` | 160 | 117 |
| `connectorMs` | 0.4 ms | 0.21 ms |
| `connectorSamplesPerCar` | 3 | 1.6 |

`trafficMean` was 0.8 ms until 2026-11-26. That afternoon the Studio read it higher for unchanged
code, and release 18's `test:perf` failed on it once at 0.858 ms. Alternating runs, Low default view:

| Build | Runs | `trafficMean`, ms | `connectorMs`, ms |
|---|---:|---:|---:|
| `8678645f` (release 16) | 4 | 0.697–0.708 | not reported |
| `068b32ed` (release 18, first cut) | 5 | 0.665–0.723 | 0.281–0.302 |
| `6c5aa4e6` (release 18) | 19 | 0.667–0.864, five over 0.8 | 0.271–0.348 (15 runs) |
| `6c5aa4e6` with `deckAt` back to the full scan | 4 | 0.847–1.048 | **0.484–0.561** |
| `b80c49f7` (before the tread index) | 4 | 0.843–0.888 | not reported |

`068b32ed` itself had read 0.50 and 0.61 ms that morning; why the machine slowed is unknown. The new
1.0 ms ceiling would pass seven of the eight unindexed runs above (only 1.048 fails it), so
**`connectorMs` is the check that catches this regression** on the Studio: all four full-scan runs
exceed its 0.4 ms. Its own margin over the current
build is small (0.348 at most). If it starts failing on unchanged code, don't raise it past about
0.45 ms without a better check.

On the phone, Connector samples per car reached 3.1. Slower frames meet more untested height steps, so
about 3.5 samples per car is the phone-equivalent bound.

A/B switches: `&wheelplane=0` (no fitted wheel plane), `&sampleweight=1` (no 2× northern US 19 weight) and
`&traffic=legacy` (the pre-2026-11-24 path).

Since 2026-12-14 a road car shorter than 1 CSS px on screen is not posed or drawn (past about 10 km on a
phone or a 900 px desktop window); box trucks and semis always are. A lane with no truck beyond that range
is skipped whole. Moving queues still step every frame, so zooming back in replays nothing.
`&traffic=allsizes` turns the rule off.

### Long tasks while moving (`low-north`, `low-zoomout`)

These two entries run the low tier on the A16 canvas (384x692 at DPR 1) with 6x CPU throttle while the camera flies a route
(`?perf=run&motion=route:<name>`, out and back over a 20 s sample). They fail if any main-thread task
(PerformanceObserver `longtask`) exceeds the ceiling. Every run reports `longestTaskMs` and `longTasksOver100`.

- `route:north`: Five Points to Brookwood at a 700 m orbit. Areas and rings change under the camera.
- `route:zoomout`: a 3 km to 25 km orbit over Midtown. It crosses the 10 km build distance early, which triggers far-level builds and swaps.

Ceilings: `route:north` 650 ms and `route:zoomout` 500 ms, both ratcheting toward 300 ms as swap and build steps are sliced. The target is 150 ms.
`summary.longTasks` lists each task over 100 ms in the sample as `[start, ms]` in page time, for attribution against a CPU profile.
Calibration on the Studio (2026-11-24, load average ~30):

- `route:north`: 920–945 ms with #538's whole-board very-far ground built in one idle task; 268–589 ms over 7 runs after #586 made it opt-in.
- `route:zoomout` to 25 km: 72–190 ms.
- At 1x, nothing exceeded 50 ms.


### Mounting R16 (`low-r16`, `high-r16`)

R16 is the one area the default view leaves unloaded. `route:r16` flies north from z=-5200 to z=-6100 at a 900 m orbit and
back in 40 s and then holds, inside a 100 s sample (at 6x R16 was still building at 87.7 s on frozen R96, so 40 s ended at 12 of 13 areas), after the default view has settled. A run fails unless all 13 areas are mounted and R16 finished
mounting inside the sample (`r16BuiltInSample`). Only `longestTaskMs` is a ceiling. The targets repeat the default view's
ceilings, so each run prints how far R16 takes memory, calls and programs past them; those ceilings are not raised.

### Sliced area builds

King Memorial, Sweet Auburn and the rows beyond downtown (the north and south patches, Midtown, Brookwood and R16) build
in steps, as do Brookwood's rail and the North Line (the last of its row's build); `?slice=0` builds each in one task.
Downtown builds in one task, before the page is ready. Its far-board buildings (low; shown only beyond 15 km, so at
the default view) are left out of that task and built after colour shows, a few ms a frame; until then its buildings
draw as near. Studio, 6x, A16 canvas, Low, alternating, 4 runs each (2026-11-26; not a phone):

| Build | `stage:terrain`, ms (median) | Ready, ms (median) |
| --- | --- | --- |
| `6c5aa4e6`, no far boards | 2,312 | 6,390 |
| `f0c5ef55`, far boards in the boot tasks | 2,753 | 6,873 |
| `ccdde64a`, far boards after ready | 2,312 | 6,388 |

The boxes appear about 0.3 s after ready at 1x and 5 to 6 s at 6x.

While the camera is in use (a gesture held, any movement of the view in the last second, or a followed vehicle) building takes 2 ms a frame. Otherwise each frame
gives it what the rest of the last frame cost, from 4 to 25 ms, split between the builds under way. A run settles only
once no build is under way (`__perf.building`).

Studio, 6x CPU on the A16 canvas, Low, two runs each (2026-11-26; not an A16 or an iPhone). Fill is all 12 areas mounted
with nothing building; frame rate is counted from ready to fill.

| Build | Board filled, s | Frames/s while filling | Longest task after ready, ms |
| --- | --- | --- | --- |
| `8678645f`, nothing sliced | 20.0 / 20.2 | 2.0 / 1.9 | 2,459 / 2,392 |
| `66b8a295`, rows sliced | 36.0 / 35.5 | 35 / 35 | 986 / 972 |
| Boards sliced too, half the rest, cap 24 | 34.3 / 34.6 | 35 / 37 | 328 / 318 |
| The same, the whole rest, cap 50 | 28.3 / 29.3 | 27 / 27 | 335 / 334 |
| The same, twice the rest, cap 80 | 27.2 / 27.1 | 20 / 21 | 332 / 320 |
| **Whole rest, cap 50, the follow-ups in steps too** (three runs) | 30.0 / 29.6 / 30.3 | 27 / 28 / 26 | 185 / 193 / 209 |

The share does not move the longest task; splitting the work does. The whole rest, cap 50, shipped through release 46.

The cap is 25 ms from release 47 (Sam, 2026-12-11), chosen on a Galaxy A16 (384×692, cold load, 8 runs each,
medians). A is cap 50, B is cap 25:

| A16 cold load | A (50) | B (25) |
| --- | ---: | ---: |
| Frame gaps of 100 ms or more | 52 | 38.5 |
| Time in those gaps, s | 6.7 | 4.9 |
| Ready to last area, s | 31.8 | 32.8 |

The Studio figures below were taken at cap 50. At 1x the same build fills in 4.6 s on Low (longest task 91 ms) and 5.7 s on High (65 ms), and R16
mounts at 6x with a longest task of 214 to 217 ms in 11.3 to 11.9 s.

`pnpm test:perf` fails if any task between ready and the sample of `low-north` (6x) passes 300 ms (`loadLongestTaskMs`),
and reports when the last area mounted (`lastAreaMs`). The same run with `&slice=0` read 2,358 ms, and
the sliced build 181 to 237 ms across three runs. At 300 ms the gate catches the North Line going back into the Station's
mount; it does not catch the streetcar, Connector traffic or east-rail deferrals being undone, which each stay under it.

While the camera is moving, building takes 2 ms a frame: on `route:r16`, which flies out and back in its first 40 s and
then holds for the rest of the 100 s sample, R16 built in 15.3 to 15.6 s at 6x when this figure was measured (11.3 to
11.9 s with the camera still). A later replay of frozen R96 at 6x was still building R16 at 87.7 s, which is why the sample is
100 s and not 40 s.

`src/square-board/section-steps.test.ts` mounts the Station (with the North Line) and R16, loads King Memorial and Sweet
Auburn and prepares Brookwood's rail as a page would, and fails if the main thread is held over 32 ms at 1x between two frames, which also catches work moved back
outside the steps.

### Galaxy A16 tree mask sign-off (2026-11-23, #348)

Fresh Chrome with cooldowns, low tier, all 12 areas loaded. Ten-second FPS on the pre-rollout baseline (d1411a9e), candidate (fb699bbb), and candidate with the far mask forced on:

| Camera | Baseline | Candidate | Mask on |
| --- | --- | --- | --- |
| Default | 27.3 | 25.9, 26.2 | 23.0 |
| Pan | 27.0, 25.2 | 24.6, 25.7, 25.6 | 23.0, 22.3, 22.3 |

The coordinator accepted the 3–5% gap to baseline and Sam accepted the far-crown appearance.

## Houses on the low tier: shadows and byte attributes (2026-11-24)

Measured on main at low, Nov 20 14:00, with 3,430 houses at about 41 triangles each in the far form. Every mesh under `houses` was frustum-tested after a forced shadow redraw.

| View | Main pass | Shadow pass per redraw |
|---|---|---|
| Default, houses 18–22 km away | 141k triangles, 22 draws | 100k triangles, 8 draws |
| Ansley 900 m | 157k, 7 draws | 231k, 12 draws |
| Ansley 420 m | 172k, 6 draws | 218k, 15 draws |

- **Shadows.** Past a 9 km orbit (back at about 7.6 km), houses stop casting. An 8 m house shadow is under 2 px on the A16 there; at 2.5 km it is still about 7 px, so the trees' 2.5 km threshold would show. At the default view this takes the shadow pass from 100k triangles and 8 draws to 0. Nearer views are unchanged.
- **Byte attributes.** Far house blocks store colour as normalized `Uint8`, normals as normalized `Int8`, and the facade style id as `Int8`. That cuts 16 bytes per vertex: geometry 186.2 → 177.7 MB, CPU buffers 251.5 → 243.0 MB. The shader programs stay the same, and the low sweep peaks at 86.
- `&perf=1&housefar=0` keeps the old path (float attributes, shadows always on).
- [Matched frames](log/ui/house-far/shadows-bytes.jpg).

### Houses' far-far form past 12 km (PR B)

Past the very-far ground orbit (12 km out, 10.8 km back, measured to the board box exactly as the ground measures it; low tier only), each area's far house blocks and tiles give way to one merged mesh. That mesh draws each house as a single box of 10 triangles: four walls in the wall colour and a top in the roof colour. It reuses the far blocks' own material and attribute layout (byte colours and normals, plain facade style), so no shader program is added. It casts no shadow; houses already stop casting at 9 km. The box is built in `buildHouseLod`, yielding every 200 houses.

I tried flat roof paint in the ground map first. In 4× crops of the default view it read flatter than the old houses: it lost the dark specks that ink outlines and side shading give each house. The boxes keep both.

| View (low tier, Nov 20 13:00) | Calls / triangles, old → box |
|---|---|
| Default (about 20 km) | 373 / 2,084,463 → 361 / 1,977,313 |
| Ansley 14 km | 253 / 1,751,501 → 245 / 1,649,785 |
| Ansley 12 km (boundary) | 205 / 1,538,347 → 203 / 1,487,340 |
| Ansley 10 km | 176 / 1,456,817 → 175 / 1,456,397 |
| Pan at 13 km, 3 targets | 367 / 279 / 333 → 359 / 270 / 325 calls, about −101k triangles each |

Old path: `&perf=1&housefar=0`. Sheets: [default view at 4×, morning / midday / low sun](log/ui/house-far/far-far-default-4x.jpg), [10 / 12 / 14 km boundary and pan strip](log/ui/house-far/far-far-boundary.jpg).

## Draw-call pass (2026-12-06)

High night full board 491 → 481 calls against main at `0ba31b2e1` (Low 385 → 375; Centennial by day 197 → 192 High,
168 → 164 Low; BofA Low −1; Ansley 0), programs, geometry and heap unchanged. Same-material static meshes become one mesh
(`city/draw-merge.ts`, `?perf&merge=off` for A/B). `__perf.captureDraws()` rows now carry `counted`
(calls three.js adds to `renderer.info`; empty instanced draws are not counted) and material ids.
Not merged, on purpose: terrain joining edges (toggled by name), 1180 Peachtree veils (transparent sort),
the five Peachtree Center pane meshes (far-board boxes are fitted per mesh, so one mesh over five towers draws boxes across the gaps), traffic kinds (separate instanced geometry), vehicles and train cars (dynamic).
Of the 490 first captured, 22 were post passes.

**Load cost, fixed 2026-12-07.** The merge itself takes about 3 ms at 6× CPU, but it added about
100 ms to City's terrain stage: with it on, three.js geometry code used later in the stage
(`fromBufferAttribute`, `setXYZ`, `computeVertexNormals`) ran slower. `concatBaked` joins the same
meshes on their raw arrays. Against main at `200f8e4d`, 20 interleaved rounds (Low, A16 canvas,
6× CPU): terrain stage −103 ms (20/20), ready −97 ms, level with `merge=off`. The likely cause,
not proven, is that `clone`, `applyMatrix4` and `mergeGeometries` this early left V8 with less
specialised code for those shared functions. Don't call them from City's load path without timing it.
