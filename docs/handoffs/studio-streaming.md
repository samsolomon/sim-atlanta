# Studio streaming handoff (2026-11-30)

Owner: the streaming agent on the Mac Studio (worktree `streaming`). It moves to Sonnet at this
point (coordinator, usage). Coordinator: the Air City-view Claude. Plan of record:
`docs/streaming-plan.md`. Order: 1b → 4 → 2 → 3 → 1a.

## Now (2026-12-06): streaming for the east strip

- **C (`samsolomon/east-white-strip`), split with east-s6:** east-s6 owns `square_board.py`,
  `EAST_ROWS`/`eastRowTable` and the staged inputs for the other ten rows (a data PR); I own the bake
  loop (`placeholder.node.ts` already loops `eastRows`), white-file sizing (report line flags over
  150 KB gz), `MARK_RECTS` and draw calls. This PR is the render side, tested on S6 and synthetic
  rows: `placeholder.addBatch` merges the east rows into one mesh per ~4 km of z (int16 range), each
  row keeping its own state and dissolve (the mesh's index is recomposed from the rows' drawn
  ranges); `rects()` shares one ink box across abutting batched rows. Web rebuild only, behind
  `?east=1`. Still to measure once the rows land: white file size (gz), extra `pnpm data` and
  `data:bake` time, draw calls and the +2.3 MB. A master copy of each batch's index is kept (counted
  in `bytes`).

Coordinator order (`msg_b50b4c0982b2`, approved): A residency rule, B camera on east white, C the
full white strip (11 rows, one or two batches), D `low-east-walk`/`high-east-walk` plus a peak
figure. All behind `?east=1`; east-s6 owns the row data. Packing is done: #842 merged `950a7c50`.
- **A (`samsolomon/east-residency`):** one east row resident on every tier. The mosaic asks
  `StreamCity.mayBuildEast` before requesting an east row; it waits until R16, row 1 and the other
  east rows (unless needed or wanted, or City can't unmount them) are white, which `tick` does with
  no dwell and no budget. The row under the target keeps the build within 150 m of it (`eastRowUnder`).
  Web rebuild only. For D: the walk must gate the peak at 340 heap with R16 in the route (east-s6,
  the high-water tour's R16 leg reads 342).

- **B (`samsolomon/east-white-camera`):** the orbit target may stand on an east row's white
  (`SquareMosaic.whiteStands`, filled when the east white file arrives) at the white file's ground
  (`placeholder.groundAt`, over the rendered triangles). Behind `?east=1`; web rebuild only. A
  mounted row resamples the target height; a glide onto white follows the ground. Next, per the
  coordinator: a small PR releasing the full-board hold on R16 when an east row is wanted (and
  keeping R16 from reloading while the row is resident), then C and D, with a Show-full-board-then-
  walk-east case in D. A (#847) merged as `472f11c5`.

- **Full-board release (`samsolomon/east-full-board`):** an east row wanted ends Show full board's
  hold on R16 (`SquareMosaic.releaseFullNorth`, called from `mayBuildEast`), R16 evicts even while a
  look north wants it, and while an east row is resident R16 isn't requested by Show full board or a
  look north (`northBarred`); walking into R16 or following a vehicle there still loads it. Web
  rebuild only, behind `?east=1`. D's walk gets a Show full board then walk east case.

## 2026-12-05: packing today's geometry

- **East strip plan merged:** #835 (`a8cc95ae`). Sam accepted all five recommendations. Order given:
  1a, then row S6 behind `?east=1`. No merge without the coordinator's go.
- **Now: packing** (coordinator, `msg_8b1d181b6a25`, 2026-12-05), instead of 1a first. One layer
  family per PR: non-road, then rails and track, then decks (road-kit files named in each PR,
  same values only; no road-kit agent is active). Each PR: pixel diffs against main on the release
  openers plus the I-20 and Gulch views, day and night, under 0.1% changed or explained; every
  reader of each packed array grepped (`getX`, `.array`, raycasts, ground sampling, lint and audit
  scripts); full strict suite 5 of 5 under the lock including `ground-steps`, plus `test:perf`;
  geometry and heap freed at the openers, the 900 m view and the street view. Find the 9 large
  unnamed meshes first. No merge without the go.
- 1a and D1 only if heap is still over 340 after packing; D1 goes back to Sam.
- **Packing PR 5 (`samsolomon/pack-decks`): decks, 17th Street Bridge and freight track**
  (`terrain/transport.ts`). Low −15.4 MB geometry, −16 MB heap; High −22 MB. Positions stay float.
  The release needs `data:bake` and a web rebuild.
- #840 (rails) merged as `6997b11c`.
- **Phone gate** (coordinator, `msg_b2017cf87199`): east-s6 read 190.5 MB / 332 at the Low street view
  with S6 mounted; this PR frees well over the shortfall, so 1a and D1 are off unless that changes.
- **Packing PR 4 (`samsolomon/pack-rails`): MARTA, North Line and streetcar track.** −6.5 MB
  geometry, −6 to −7 MB heap, both tiers. `colourDrop`/`RailTops` now match byte colours. No
  road-kit files except `terrain/far-form.ts`; the release needs `data:bake` and a web rebuild.
  Still to pack: freight track and decks (`terrain/transport.ts`, road-kit).
- #839 (ground cover) merged as `add5b4ce`.
- **After rails and decks** (coordinator): re-measure street, 900 m and S4 with white plus one row,
  report the shortfall, then decide 1a or D1.
- **Packing PR 3 (`samsolomon/pack-nonroad`): ground-cover normals and cover indices.** High −7.0 MB
  geometry, −7 MB heap; Low −0.8 MB. No road-kit files; web rebuild only.
- #838 (yard colours) merged as `78ae43ed`.
- **Later, if cheap** (coordinator, `msg_c165f65720a7`): record when near houses arrive in perf results.
- **Packing PR 2 (`samsolomon/pack-landscape`): yard and planting-bed colours** (`landscapeMesh`).
  High −8.0 MB geometry, about −8 MB heap; Low −1.7 MB, −1 to −2 MB heap. No road-kit files, no
  rebake; the release needs a web rebuild. Evidence `~/Developer/streaming-evidence/pack-landscape/`.
- #837 (Brookwood) merged as `70a8b1a9`; its release needs `data:bake` and a rebuild.
- **Packing PR 1 (`samsolomon/pack-brookwood`): Brookwood structures, lamps and lit platform.**
  −2.7 MB geometry, −2 to −3 MB heap at all five views on both tiers; no road-kit files. Deploy
  needs `data:bake` and a rebuild (`city/brookwood.ts` is a bake-hash root). Scripts: scratchpad
  `pack/`; evidence `~/Developer/streaming-evidence/pack-brookwood/`.
- **Scripts:** the session's scratchpad `free/` (`potential.mjs`, `layers.mjs`, `run*.sh`);
  results in `~/Developer/streaming-evidence/1a/`.
- **White PR, when it comes:** try to find 2.3 MB; ask before relying on a re-base of
  `low-row1-stay` to 193.
- **Merged earlier:** #821, #823, #826, #828, #829 (release 30), and the ground-step fix #833
  (`f3a880fc`), whose release needs `data:bake` and a rebuild.
- **Still owed elsewhere:** the coordinator's A16 checks of #828 and #829.

Notes written before #816 say `?stream=1`: streaming is now on by default, and `?stream=0` turns it
off (`south.bin.gz`, the z 1100 join and the south rows' loading all follow that).

## Merged

| PR | What |
|---|---|
| #763 | The plan (increment 0), with Sam's decisions D1, D4 and D5 recorded in §9 |
| #773 | 1b: R16 unmounts to white behind `?stream=1` (`city/stream/residency.ts`, `stream-city.ts`; seam snapshot `keep()`; `closeJoin`/`disconnect`/`SquareMosaic.unmount`; North Line `retract`; `unmountNorthFreight`; growth check `low-r16-stay`/`low-r16-visit`, re-timed: −16.9 MB geometry, −44 MB heap) |
| #782 | The white placeholder at night takes the ground's albedo `#b5bd97` with no emissive, instead of glowing blue |
| #786, #798, #803 | Increment 4: row 1 mounts, draws white and unloads; `scene/boards.json` |
| #806 | Increment 2: the scheduler |
| #808, #810 | Increment 3's carried items and the blink check |
| #813, #814 | The phone gate: traffic rebuild sliced; zoom prefetch clamp |
| #816 | Streaming on by default |

## Increment 4

### Merged: #786, row 1 mounts under `?stream=1`

Registration (`sections.ts` south rows), loading (`SquareMosaic(…, south)`: within 300 m of the
target, a destination or a followed vehicle), the seam ground blend, the seam buildings
(`seamBuildings`), `disconnect` refusing to unmount a row another stands on, and the Node
mount/unmount test. The south band builds its z 1100 join only under `?stream=1` (`addSection`
option `southRows`), so Low's ground without it is today's.

### Merged: #798, row 1 draws white and unloads

- **`south.bin.gz`** (12.5 KiB gz): row 1's 442 white masses (286 of 286 footprints over 150 m²
  covered) and 16 white flyover decks, baked after the board's own file, so `board.bin.gz` is
  byte-identical to main's bake (decompressed hash compared, 2026-12-01). City fetches it only
  under `?stream=1`, beside the board's file and never waited for with it. Without `?stream`
  nothing is fetched or drawn.
- **Decks** (`placeholder-deck-bake.ts`, WPH2 sections): each road bridge's drawn tread sampled
  from the row's built `deckAt` (exposed on the area), at most 10 m apart and simplified to 0.1 m,
  one width per stretch probed sideways. **The seam gate** compares the row's deck ends at z 1100
  with the south band's, across the whole width, within 0.1 m; at least one pair must be found,
  and on failure the row gets no decks (the bake prints why, and `placeholder.test.ts` fails).
  2026-12-01: 6 pairs, worst 0.061 m. Ends on an area edge are cut flush with it; bends are mitred.
- **Unload.** `unmountArea` now finds row 1's white, so the stream driver can unload it (budget
  pressure, or `?stream=eager`): in view past 5 km it dissolves first (D5). The driver's `wanted`
  uses the load rule (`SquareMosaic.reaches`), so it never unloads a row it would reload from the
  same view (held 40 s at 200 m north of the seam, 6 km out: no changes). Growth entries:
  `low-row1-stay` and `low-row1-visit` (route `row1visit`).
- **Manifest.** `city/stream/boards.ts` builds `BoardEntry` records from `sections.ts`; City's
  driver reads its boards from it; row 1 is white-floor, parented on the south band.
- **`scene/boards.json`** is its own PR (`samsolomon/streaming-4-boards-json`): the bake writes it, the contract test holds it. Nothing reads it yet (see plan §7).
- **Review.** Codex `gpt-6.2-sol` medium, two rounds: 4 findings in round 1, 2 in round 2 (one
  not a defect: with `board.bin.gz` missing there is no white, so row 1 stays mounted, the
  designed fallback). The round 2 fix (flush deck ends) is unreviewed.
- **Checks and stills** are in the PR. Scripts: the 2026-12-01/02 session's scratchpad `inc4/`
  (`bake.sh`, `window1.sh`, `perf.sh`; poll for the lock every few seconds, check `pbpaste` first).

**After road kit's #793 (row 1 Connector paint) lands:** re-shoot `cam=354,1080,0,55,150`; drop or
narrow the 8 m ground fade if it smears the painted lanes.

**Still open, not mine:** the Capitol Avenue deck ending at z 1100 and the ramp deck jog at
`cam=41.8,1100,0,60,100` were road kit's (#789 took them up); check them with row 1 loaded.

## Increment 2: the scheduler (#806)

- `city/stream/scheduler.ts`: `BuildTurns` (one build at a time, ranked when a turn is handed out:
  needed, then nearest, then speculative) and `ahead()` (the pan 1 s on, capped at 600 m).
- `SquareMosaic` only under `south` (`?stream=1`): `addSection` takes `turn`, awaited between fetch
  and build (R16's ramp study too). A south row or R16 the camera is heading for loads early and is
  held for 3 s; a speculative build nobody heads for by its turn is dropped; a failed one shows no
  notice. Nothing is prefetched during the opening hold.
- Demotions are not sliced: at 6x CPU (A16 viewport, dev server) an unmount shows one 88 ms task
  (row 1) or 88 + 128 ms (R16).
- Gates (2026-12-03, against main 32f9dac5 in one window): default entries identical; low-north
  195/195, low-r16 348/341, low-zoomout 0/0, low-dolly-stream 222/230 ms; dolly heap Low 317/318,
  High 412/412 MB. New entries `low-dolly-stream`, `high-dolly-stream` require row 1 to mount while
  they sample (`mounts`). The job script is the session's scratchpad `sched/job.sh`.
- Review: Codex `gpt-6.2-sol` medium, two rounds, seven findings fixed; round 2's fixes unreviewed.
  Untested by unit tests: the follow-up when a parent mounts, dropping a stale prefetch, and a
  failed prefetch.

## Increment 3: done (2026-12-03)

- **Carried items** (`samsolomon/streaming-3-carried`): the unmount's long task was the Connector
  traffic rebuild (99 ms row 1, 79 ms R16 at 6x; disposing is 3-5 ms). Its cars and headlight pools
  are clipped at once and the rebuild waits for a still camera (at most 15 s). It was deferred there, not
  sliced (#813 sliced it later). Tests for the three prefetch paths
  (`square-mosaic.prefetch.test.ts`); a failed prefetch waits 30 s.
- **Blink check** (`scripts/stream-blink.mjs`): 36 of 36 views match outside row 1 (settled frames
  only; `dolly-900` on High reads up to 0.05% from re-seated Connector cars, accepted).
- **Phone gate** (coordinator): streaming's own per-frame work under 100 ms, never stacked with a
  near-house build in one task, no route's long task over the `?stream=0` control's worst in the
  same phase. Passed on the A16 (third run, build of `9fbad0ef`) after #813 (traffic rebuild sliced)
  and #814 (zoom prefetch clamp).
- **Streaming is on by default: #816 merged `ced8d9b6` (2026-12-03), in release 29.** `test:perf`
  passed at `9b3d45d8`. Low's default opening is 165.1 MB (164.9 with `?stream=0`) against the
  165 MB session budget; nothing demotes there, as no white-floor board is mounted at the opening.
- **Next increment must check:** the z 1100 seam while row 1 dissolves at night
  (`/?view=city&q=low&t=2026-11-20T22:00:00-05:00&perf=run&motion=route:dollystream`, return leg).
- **Low priority:** the phone's return-leg stall ([the old next steps](https://github.com/samsolomon/sim-atlanta/blob/d65aa46ed1ab402ffd945ee9b7065d720bea15b2/docs/next-steps.md), 3c).

## Next

- **Increment 1a:** free detail on today's 12 areas (plan §8).
- **Later:** read `scene/boards.json` (async `sections.ts`) when the first board with no code of its
  own arrives.

## Decisions (Sam, 2026-11-29; plan §9)

- **D5 yes.** In-view unmount of a white-floor board that is unwanted, more than 5 km away and
  over budget, with the 1 s dissolve. It's on by default in the stream path.
- **D1.** Not by default: areas behind the camera aren't demoted.
- **D4.** Refilling from far after a zoom-out is accepted as "far first, detail streams in".
- **Open, for the east strip and beyond:** D2 and D3 (a closer far switch and a coloured far form).
  Not needed for row 1.

## Row 1 looks after release 29 (2026-12-03)

- **I-20 streaks:** fixed in `city/north-seam-texture.ts` (median edge step, not per-column mean).
- **Cherokee Ave night glow:** the city-wide underpass pavement lights
  (`terrain/underpass-lights.ts`). Row 1's mesh uses its own map and bounds, so it isn't a mount
  bug. The pools are 22 m long along travel and show past a narrow deck. Unchanged; changing it
  touches `terrain/` (bake) and every underpass.
- **Hill St bridge ends:** stair-stepped ground paint (about 0.49 m a texel) where the crisp deck
  meets the ground. Same with the seam blend off. A downtown bridge end looks similar but milder.
  Road geometry, so road-kit's if wanted.

- **Row 1 held in memory (2026-12-04):** Low `low-row1-stay` geometry 191.5 → 189.6 MB (target
  190) by storing the flat-shaded landscape meshes' normals as bytes. The margin is 0.4 MB. Next
  candidates if it's needed: `Decks and embedded rails` in row 1 (float normals and colours,
  about 1 MB), and unlit meshes that carry normals (about 0.5 MB).

## After release 29's follow-ups (2026-12-04)

- **z 1100 night dissolve seam:** closed by the coordinator. Evidence:
  `~/Developer/streaming-evidence/z1100-night/` on the Studio. This replaces the "next increment
  must check" line above.
- **Return-leg stall (3c) and 3b:** the coordinator assigned `city/house-lod.ts` for this change.
  Near builds are sliced ([the old next steps](https://github.com/samsolomon/sim-atlanta/blob/d65aa46ed1ab402ffd945ee9b7065d720bea15b2/docs/next-steps.md), 3b). The coordinator does the A16 check when the
  phone is free. No bake needed: `house-lod.ts` is outside the bake hash roots.
- **Owed:** the stacked `low-row1-stay` figure once #822 and #825 merge.

## Gotchas

- **Messaging.** `orca orchestration send --on air` fails (stale pairing). Use
  `orca orchestration reply --id <the coordinator's latest msg id> --from orca_session_id:$ORCA_AGENT_SESSION_ID`.
  Never type a hash from its short form: paste `git rev-parse` output. I have sent a wrong head once
  and a made-up full merge sha once, and had to correct both.
- **Perf lock.** Timed runs take `~/Developer/perf.lock` (a mkdir lock with an owner file). The
  lock-guarded script pattern is in this session's scratchpad (`b1/growth.sh`): bash with
  `trap … EXIT INT TERM`. `PERF_ONLY=a,b node scripts/perf-budget.mjs` runs only those entries.
  Don't start a lock waiter when merge-batches has announced a window; it could grab the lock
  first.
- **Browsers.** Launch your own Chrome via `scripts/chrome-cdp.mjs` `launchChrome`, and your own
  vite on a fixed port with `--strictPort` (I used 5417). Kill only the PIDs you recorded.
- **Session heap.** The trigger reads geometry only. Heap isn't a fixed multiple of geometry
  (R16: 29 MB of geometry against 16 MB of heap), and there's no in-session heap reading on
  Safari. The heap drift seen before #771 was train-car pools plus JIT warm-up, not a leak.
- **Images.** There's no PIL or ImageMagick on the Studio. Compose before/after sheets as HTML in
  your own headless Chrome (pattern in the scratchpad `night/sheet.mjs`).
- **Data.** `web/public/data` in this worktree was rsynced from road-kit-bridges, and
  `node scripts/stage-square-board.mjs` staged summerhill-north.
- **Console.** The `THREE.Color: Unknown color #000NaN` warning is on main too, not ours.

## 2026-12-06 — S1/S11 stand free

`standsFree` (sections.ts) marks east rows whose parent is evictable. The mosaic waits for `stem(id)`; `StreamCity` never evicts R16 or row 1 from under the orbit target (`standsOn`) and keeps the one-row rule while an east row is resident. Open: with the south white file missing (404), S11 can mount beside an empty row 1 tile. Next: white-retention PR, High-night draw count, PR D.

## 2026-12-07 — East walk perf entries (PR D)

`low-east-walk` and `high-east-walk` click Show full board, walk R16 → S1 → S2 → S3 and gate geometry and live-heap peaks (`&peak=1`, `perf-run.mjs --peak`), the resident row and the unmounts.

Behaviour behind `?east=1` that Sam must accept before the flag comes off:
- on an east row, Show full board leaves R16 white;
- an east row stays white until the orbit target leaves R16 or row 1, even when the view is already on it.

Measured at a79c6069 (one run each): High geometry 263/300, heap peak 434/460. Low geometry 172/190, heap after GC 324/340, heap peak 351 against 340. The same Low walk without `?east=1` peaks at 347 while R16 is up, so the excess is R16 with the full board, not the east rows. The Low peak ceiling is waiting on the coordinator.

**Fix before east becomes the default:** an east row stays white while the orbit target is on R16 or row 1 (accepted behind the flag by the coordinator, 2026-12-07). With the row's white file missing it doesn't wait, and builds beside R16. [The crossing](../log/east-walk/seam-crossing.jpg).

Low walk, 3 runs each at the same build: heap peak 351/351/351 with `?east=1` and 347/347/347 without; heap after GC 323/324/323 and 345/345/345; geometry peak 172.3 and 181.8 (every run). The peak gate is 355 (coordinator, 2026-12-07), replacing "waiting on the coordinator" above.

## 2026-12-07: the east strip follows the view (`samsolomon/east-view-residency`)

Sam: "I have to get close for it to appear and the second I step away it disappears." Behind `?east=1`; web rebuild only, no data or bake.

- **Cause.** A row loaded only with the orbit target within 300 m, was dropped once the target was 150 m into a neighbour, and zooming out from the cursor walked the target back west.
- **`city/stream/east-view.ts`.** 160 rays measure each row's share of the screen. A row loads at 8% (orbit up to 5 km, and no smaller share than R16 or row 1). The mounted row keeps its place down to 3% unless another covers 1.5 times as much; the row under the target has the next claim. Past 5 km the view starts nothing and keeps a mounted row. A pending destination uses the old target rule. With no row up, the view starts none while R16 or row 1 is on screen or held by Show full board, so after Show full board a row loads only by the target going to it, as before.
- **Zoom out** with the target on the strip pulls straight back (`holdOnZoomOut` in `map-gestures.ts`).
- **Still one east row at a time**, so the neighbours of the mounted row are white even when on screen. D5 is unchanged: past 5 km and over budget an unwanted row still dissolves.
- **Not the same cause, so still open:** the row stays white while the target is on R16 or row 1, and Show full board leaves R16 white on an east row (both are the heap rule, unchanged); S11 can mount beside an empty row 1 tile when the south white file 404s.

- **Measured at `ba38bc54`** (one run): `pnpm test` passes; the full `test:perf` passed at `be7a8be4`, before the R16 guard. Low east walk geometry peak 173.1/190, heap after GC 324/340, heap peak 352/355. High east walk 266.1/300, 409/460, 434/460. High night full board with `?east=1` 484 draws/495. Low with S6 mounted: 124.8 MB geometry and 293 MB heap at 9 km; 146.5 and 293 seen from the board at 2.5 km (read at `be7a8be4`).
- **Owed:** an A16 run of the east walk, and a phone pinch over the strip (the zoom hold is tested on the wheel and in a unit test, not on a touch screen).

## 2026-12-07: the S6/S7 seam moved to z −1930 (`samsolomon/east-park-row`)

Sam could not see the whole of Historic Fourth Ward Park: it straddled the old seam at z −1700, and
only one east row is mounted at a time. The rows now meet just north of North Avenue.

- Data: cut from the archived OSM maps and canopy; nothing fetched. S6 + S7 have the same 1,135
  buildings, road metres and ground areas as before. `square_board.py` `ASSEMBLED` records it; drop a
  row's entry when `fetch_east_osm.py` archives it again.
- Code: `neighbors['east-s7']` is `[north-band, midtown-south]`. The first is still what it stands on.
  `healEastSeam` paints only the shared stretch (it also stretched S10's strip over King before).
  `bridgeOf` allows 0.25 m: the seam cuts 0.18 m off North Avenue's west trail bridge.
- Seen from S6 (Ponce City Market), North Avenue and its trail bridges are now white.
- S7 waits for Midtown south as well as the north band, so a building across x 1800 matches both.
- Deploy: `pnpm data:square-board`, `pnpm data:bake`, rebuild `web/dist`. Behind `?east=1`.
- Gates (bd33aa9b8, with #886): Low east walk heap peak 354/355 and after GC 326/340, High 437/460,
  High night board 486/495 draws (main 485; the extra one is Midtown south's second east wall).
  A walk on to S7 (temporary route) peaks at 354 heap and 184.8 geometry on Low (355 and 190); the
  geometry peak is at S5, not S7. Road lint passes.
- Next: the coloured far form for on-screen neighbour rows (coordinator, 2026-12-07).

## 2026-12-07: east neighbours draw in colour (`samsolomon/east-far-form`)

Only one east row is built, so its on-screen neighbours stood white. Up to two of them now draw a
coloured far form (`web/src/city/east-far.ts`): the white's 40 m ground grid and masses, City's
ground painter at 0.25 (Low) or 0.5 (High) texels per metre with trees as dots, and one wall and one
roof colour per mass. It reuses the ground and Lambert programs. None past a 5 km orbit, on the full
board, or while R16 is mounted. A missing file leaves the white, with one console warning and no retry.

- **Data:** `pnpm data:bake` writes `scene/placeholder/far/<row>.bin.gz` (11 files, about 235 KiB;
  a visitor fetches at most the built row and two neighbours, plus their `context.json`). The three
  white files are byte-identical to main's.
- **Measured at 512b597f** (with #890 merged): Low east walk heap peak 352 and 349 MB over two runs
  (355), after GC 321 (340), geometry peak 173.6 MB (190). High walk 429 (460), 405 (460), 266.9
  (300). High night board 486 draws (495), 94 programs. The far rows add 4 draws and no program on
  either tier, and three of them hold 0.79 MB of geometry. #889's head read 354 / 326 / 173.5 on the
  Low walk, so heap differences of a few MB are run-to-run noise; Low has little room at the peak.
- **Bridges:** most east rows' white has no decks, so the far map paints bridge roads on the ground.
  A far file whose bounds differ from its `context.json` is refused, and the white stays.
- **Limits:** far rows have no lit windows, trees or shadows of their own. A landmark is a block in
  its area-weighted colour (Ponce City Market reads as a plain mass). Landmarks that straddle a seam
  keep the sliver the white already had at S7/S8. At Freedom Parkway the built S7 deck ends as a
  small dark tab at that seam ([still](../log/east-far/freedom-parkway-seam.jpg)).
- On a phone at 700 m the far ground is visibly soft (4 m a texel); it reads well from 1,700 m.
- **Held:** keeping R16/row 1 mounted beside an east row on High waits for the new streaming plan
  (coordinator, 2026-12-07). If it goes ahead, the "none while R16 is mounted" rule has to change
  with it, or High loses the far form.

[Before and after](../log/east-far/before-after.jpg), [zoom, pan and a missing file](../log/east-far/motion.jpg).
