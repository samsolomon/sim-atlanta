# Tile spike (scaling plan v3, increment 0)

Branch `samsolomon/tile-spike` (throwaway; nothing merges). Owner: the tile-spike agent. Plan:
`docs/scaling-plan-v3.md` on `samsolomon/stream-plan`, §6 increment 0. Evidence is in
`docs/log/tile-spike/` (stills, contact sheets, raw JSONL and the A16 notes).

## Verdict: four stop rows tripped, plus the gap row

1. **Frame rate on the east walk (stop, by 2 points, not like-for-like).** The first reading,
   22–27 fps against 85–86 (df13c6460), came from the harness: the `eastwalk` route presses Show
   full board, which made today's board build areas the tiles then stripped, and the walk never
   ran (see Open). On `route:spikeeast`, the same path without that press (f0176c987, 3 pairs),
   early tiles run at 58.7, 66.1 and 61.0 fps (mean 61.9). The same build and route without
   tiles run at 84.9, 85.2 and 85.5 (mean 85.2). Tiles reach 73% of today's board, 27% under, so
   the more-than-25% stop trips; the rate stays above 30 fps. Steady frames are equal: p50 11.1 ms
   in both, with render and update no slower. The loss is periodic spikes, p95 33 ms against
   22. But the views differ: tiles draw 35–43k triangles (A16 p50) against today's 998k, and
   at the walk's end 222k against 1.36M on the Studio. The cause of the thinner scene isn't
   known; the east end of the walk is also sample copies, since the east rows weren't in the
   export. **The row trips, but it doesn't
   test the tile draw path; it tests this harness's spikes over a thinner scene.**
2. **First coloured frame and coarse to fine on the A16 (two rows, both stop at 8 s).** From tile start to the first tile frame
   takes 7.3–9.5 s on the routes and 12.4–14.8 s at the park and 1 km cameras. From
   navigation it is 17.9–25.5 s, because the harness builds today's board first to take its
   materials. Even the tile part alone passes 8 s at the cameras. These A16 times are to the
   first *cut-level* tile (`firstColourMs`, levels 0–4). On the Studio at 6× the levels 5–6
   relief draws 0.8–2.0 s earlier (+1.3–1.5 s after tile start, against +2.3–3.3 s for the
   cut), so the A16's first coloured frame of any tile is somewhat earlier than shown, and
   wasn't measured there. Navigation to any tile can't come before tile start, which is 9.4–10.9 s
   on the A16: that is the engine's own start including today's board, which the stop clause
   asks for. **Coarse to fine trips with it**
   (stop at 8 s): p95 11.9–13.9 s at the cameras and 9.6–10.2 s on the zoom. Both come from one
   cause: the Worker builds level 0 tiles one after another at 1.4–3.3 s p95 each on the A16,
   with 8–18 queued, and the first visible tile waits behind the queue.

3. **The opener test (stop).** On Low by day every opening shot differs at a glance:
   33–48% of pixels change. At BofA, Low's budget draws one level 0 tile, and a dark level 3
   slab stands where today's board shows Midtown's blocks (`opener/low-1300-bofa.jpg`). High's
   three close shots are near (2–6% by day). At night 14–16% differs, mostly the lit-window
   pattern. Show full board differs on both tiers by design (the square is filled around the
   board), but it also shows the black holes and brown slabs listed under Stills. **This isn't
   yet a clean reading of K.** At BofA the cut used 40 of Low's 220 draws and 4 of 100 MB, so the
   budget didn't bind. A rerun at K = 2.5 (`opener-K/`) gave the identical cut, one level 0 tile
   and one level 3 tile, so K didn't bind either. The likely limit is the fog-range test in
   `select()`, which counts tiles beyond 3× the orbit as out of view, together with the level 3
   tile's dark ground. Fix those two first, then rerun the opener test to price K, as §6
   intends. Draws per tile (revised §3.3, item 7) limit the 3 km rung, not these shots.

The worst gaps after first colour are also at or over the 400 ms stop in early-start mode: pan
289–433 ms and zoom 422–600 ms. With a late start the pan reads 111–122 ms, so most of that is
the harness's board still mounting under the route.

Every memory, draw, triangle, program and long-task row passes on the Studio, including Low
at 6×. The phone's failure modes (frame spikes, start-up) are the ones the throttle can't show.
The opener test fails on the Studio itself.

## Builds

| Build | Commit | What changed |
|---|---|---|
| a | 647a38829 | First A16 build. Board-edge clip planes hid most tile buildings: **its fps readings are invalid** |
| c | bc74b47ea | Keep-all clip planes, tree bounds, lazy forms restripped, no glow at L2–5 |
| f | df13c6460 | `&spikeearly=1` (tile tree starts at City's `ready`); materials drawn once before harvest |
| g | ec0b28fa7 + 933d0ad0c | Ancestors free once a cut tile is faded in; cache capped at the budget; forced upload uses the tiles' own materials; zero normals fixed |
| h | f0176c987 | `aSurface` uploads as half floats; `route:spikeeast` (east walk without Show full board) |

Studio rows below are build g unless marked. Low zoom routes and High day routes were last
run on build f, before the cache cap and forced-upload changes. Build h's rungs repeat build g's numbers to the
megabyte; it changes only the look.

## The go/stop table

| Row | Go if | Stop if | Result | Verdict |
|---|---|---|---|---|
| Opener test | No blink difference at the 3 opening shots + Show full board | A difference at K 1.25 Low / 2.5 High | Pixels differing by more than 24/255 (grade off, h). Low day: BofA 48%, Ansley 37%, Centennial 33%, board 46%. Low night: 8–13%, board 2%. High day: Ansley 2%, Centennial 4%, BofA 6%, board 89%. High night: 14–16%, board 3%. Composites in `opener/` | **Stop on Low** (and High's full board) |
| Low live heap peak | ≤ 300 MB | > 330 | Rungs 199–206 MB; routes 216–293 MB (peak 293: pan, late start, f) | Go |
| Low geometry without cache | ≤ 150 MB | > 165 | 74–112 MB *with* the cache at every rung; routes 122–132 | Go |
| Low triangles | ≤ 1.5M | — | ≤ 0.98M (10 km rung) | Go |
| A16 fps at release 35's cameras | within 10% | > 25% under or < 30 fps | Park cam 73.6–75.1 vs 51.2–51.9 (+44%, f). East walk without the full-board press, matched baseline: 61.9 vs 85.2 (73%, h); with it, 22–27 vs 85–86 (f, harness). Studio Low 6×: 53–54 vs 57.4 (93–94%) | **Stop (27% under), not like-for-like** |
| High draws at night | ≤ 470 | > 495 | ≤ 349 (3 km rung); routes ≤ 176 | Go |
| High geometry | ≤ 250 MB | > 275 | Rungs 180–237; routes 231–258 (g). Build f read 298 on the night zoom (coarse parents pinned + 40 MB cache headroom), fixed in g | Go (target hit on routes only after the fix) |
| High textures | ≤ 750 MB | > 890 | perf's 772 MB counts today's board ground maps (406) and post (330), not tile maps. Tile maps: ≤ 62 MB selected, 175–266 MB held with cache | Go on tiles' own share; perf's total doesn't measure the tile world |
| No new programs | none | any | At the 16 opener views (both tiers, day and night, matched cameras) the tiles link the same number of programs as today's board at 14, and differ by one at two (Low night board 79 vs 80, High night board 94 vs 93). At the 1 km camera every program the tiles link also exists on today's board. Build f added 3–4 (forced-upload override), fixed in g | Go, within one program at the full-board view |
| Longest task at 6× | ≤ 100 ms | > 250 | Routes 0–79 ms (f, g); settled rungs 0. The one-time strip of today's board is 361–662 ms at 6× (harness) | Go for tiles; strip is harness cost |
| A16 worst gap, pan and east walk | ≤ 150 ms | > 400 | Pan early 289–433 (f) and 344–455 (g), late 111–122 (f; c: 122–200). Zoom early 422/600 (f). East walk on `spikeeast` 356–422 (h) | **At/over the stop in early mode**; go-ish in late mode |
| A16 first coloured frame | ≤ 5 s | > 8 s | Nav→colour 17.9–25.5 s; tile start→colour 7.3–14.8 s | **Stop** |
| A16 coarse to fine | ≤ 3 s | > 8 s | A16 p95 (f): pan 1.8–3.1 s; park and 1 km cameras 11.9–13.9 s; zoom 9.6–10.2 s. Studio p95 0.7–1.9 s Low, 2.8–3.1 s High | **Stop** at the cameras and on the zoom (serial Worker builds, 1.4–3.3 s p95 each) |
| Release after upload; lost context | works on Safari and Chrome | can't | Chrome: 100% of arrays released (Studio and A16). Lost context recovers: 2.8 s Studio, 10.4 s A16. **Safari not tested** | Go on Chrome |
| L0 sample packs ≤ 0.4 MB gz on Low | bake all | larger | Tower 1.15, house 1.86, mixed 0.41, landmark 3.99, park 1.04 MB | Larger: L0 tiles build in a Worker |
| Downtown builds headless in Node | yes | needs a browser | Needs a browser (landmarks and the ground map use `document.createElement('canvas')`). Headless Chrome: board build about 110 s, then about 3 s per form for 40 leaves; bake 9 s | Needs a browser |
| Ground map in a Worker | Chrome and Safari match | doesn't | Chrome: Worker paint identical to the page pixel for pixel; 18 ms per leaf Studio, 333 ms on the A16. Safari not tested | Go on Chrome |

### Other measurements asked for

- **Bytes fetched per rung** (Low, one load, rung after rung): 300 m 1.1 MB, 1 km 11.1, 3 km
  1.2, 10 km 4.8, square 0. High: 0, 0, 53.9, 28.1, 0 (High's start had already loaded the near
  rungs). Wire total per route 317–362 MB on High, mostly refetches after eviction.
- **Time to settle** after a rung jump: 2.05–2.15 s at every rung, both tiers.
- **Interchange tiles** (asked by the planner): max High L0 merged 13.9 MB; leaf 39,34 is
  12.45 MB, under the 16 MB level 0 cap.
- **Phase trail** (Low 6×, Studio, build f/g early): ready about 6.5 s, tile start 6.6 s, first
  tile colour +2.1–2.5 s. Neither terrain nor street paint is baked into a new path: tiles carry
  today's ground maps as webp per leaf, painted by City's own painter.
- **Heap kept vs released:** Low pan, 364/350 MB (peak/after GC) kept against 233/204 released; see revised §3.3, item 5. The A16 can't read heap (it reports a flat 10 MB).
- **Agents** at their caps: people 150/300 and cars 72/180 (Low/High) within 1 and 2.7 km on
  Low, 2.5 and 6 km on High, on made-up paths over drawn L0 tiles.

## Stills

`docs/log/tile-spike/sheet-B.jpg` and `sheet-A.jpg` are contact sheets: rows are Low day,
Low night, High day and High night; columns are 300 m, 1 km, 3 km, 10 km and the whole square.
The full stills are in `stills-B/` and `stills-A/`.

The stills are from build h (f0176c987). Faults found in them, and what happened:

- **High night was blown out to white from 1 km out** (builds a–g; `cmp-old-new.jpg`).
  Cause: the material library's `aSurface` attribute is half floats. The export recorded only
  "Uint16", so tiles uploaded the raw bits (1.0 arrived as 15,360), and at night the lit-window
  term saturated and the bloom spread it. Found by hiding tile materials one key at a time with
  `material.visible`. Earlier bisects set `mesh.visible`, which the dissolve resets every frame,
  so they proved nothing. Fixed: `night1km-base.jpg` (today's board) against
  `night1km-fixed.jpg` (tiles). The same fault painted day facades white and drew the white
  boxes at Low 3 km; both are gone in build h.
- **Tan boxes that stay unlit at night** remain in the tiles at 1 km (`night1km-fixed.jpg`,
  upper left). Probably materials matched through the loose kit key, which ignores colour and
  opacity, taking a day variant. Unverified.
- **Black squares and brown slabs at 10 km** (both tiers) remain. The black squares are probably
  dissolve holes: a refined parent treats children beyond the fog distance as off screen and
  hides their quarters (`draw()` in runtime.ts, `cc = inCut ? walk(c) : true`). The brown
  slabs are level 1 tiles, probably with a missing or dark ground map. Both are unverified, and
  neither changes a measured row.
- Look A's white model at level ≥ 3 shows as intended in `sheet-A.jpg`.
- Still missing everywhere: street furniture, and some window-grid shift from quantised
  positions.

## Revised §3.3 (what the spike changes)

The identity stands:

> fixed floor + tiles in view + landmarks in view + agents + packs in flight + cache ≤ gate − reserve

It holds only when the run time keeps it literally. These changes come from the spike:

1. **The cache is what is left under the budget, with no headroom on top.** Selection plus
   cache, for geometry and for textures, is each capped at the tier's budget (Low 100 MB, High
   210 MB of tile geometry). Build f added 15/40 MB of headroom per cap, and High total geometry
   then reached 271–298 MB against the 275 stop. With the cap at the budget it reads 231–258.
   At the end of a zoom the selection itself is only 17–25 MB on High, so the cache is nearly
   all of it. That is correct, but it means **the High total sits at its target whenever the
   cache is warm**. A per-tier geometry target therefore has to be budget + floor + landmarks,
   not budget + cache.
2. **Ancestors are wanted only while they cover something.** A parent stays pinned only while
   a selected tile under it is still loading or dissolving in. Pinning every ancestor of the cut
   kept the far view's coarse parents through a zoom back in, and was most of the 298 MB.
   Level 5 stays loaded, so a cover always exists. The cost is refetching: wire per High route
   rose about 10% (317–330 to 342–377 MB).
3. **Packs in flight were not held to 10/16 MB.** The measured peak of reserved bytes is
   44.6 MB on Low and 48.8 MB on High (the queue reaches 11 on Low and 38 on High). The
   spike's loader reserved bytes but didn't block on the limit. Increment 2 needs the limit as
   a hard wait. The heap rows above passed even with it unenforced.
4. **The floor measures under 40 MB.** Geometry outside tiles reads 14–28 MB on Low and about
   28 MB on High. That is the leftovers of today's board in this harness: transport, vehicles,
   trains and the levels 5–6 relief. It is an upper bound for the engine-only floor.
5. **Heap: release after upload is required on Low, not optional.** The Low pan peaks at
   233 MB, 204 after GC, with arrays released, and at 364 MB, 350 after GC, with them kept
   (`&keep=1`, same build and route). Kept arrays cost about 130–145 MB and pass the 330 MB
   stop. The "borderline" paragraph of §3.3 resolves to: arrays must go.
6. **Heap per MB of geometry** with release: Low 201–206 MB after GC for 122–132 MB of
   geometry, which includes today's engine, materials and agents. Heap across a route didn't
   grow over one load's five rungs: heap after GC is 199–206 MB on Low at every rung. Growth
   over many cache turnovers (the 3–4 MB per mount cycle of §9) wasn't isolated; heap after GC
   at the end of the routes is 201–206 MB on Low and 254–256 MB on High.
7. **Draws per tile need merging across leaves.** The budget's draw count bites from 3 km:
   level 2 tiles cost about 100 draws (instanced and glow passes don't merge), so Low at 3 km
   draws one level 3 tile where the table expects a mix of levels 0–2. Views stay inside every
   gate but coarser than the plan's table. The bake has to merge instances across leaves before
   the tables' tile counts are reachable.
8. **The material kit must be keyed by what a real frame compiles.** `renderer.compile`
   skips per-material clipping and compiles for the screen with tone mapping, so its programs
   never match a frame drawn into the post target (759 misses). Keys come from the program a
   real draw links, with `#define` lines removed (stable between dev and production builds).
   A draw into a 1×1 target on a scratch layer, lights included, is how the spike forces that.
   Tiles then add no program. A forced upload through an override material added 3–4.
9. **Exports must carry attribute semantics, not just the array type.** The material
   library's half-float `aSurface` came through as `Uint16` and painted facades white and, at
   night, bloomed the High frame white. Zero-length normals in some of today's draws need
   replacing in the bake. Both are fixed in the spike (f0176c987, 933d0ad0c).

## Open

- **East walk:** the first 22–27 fps came from the harness. The `eastwalk` route presses Show
  full board, which in tiles mode makes today's board build every area only for the tile tree to
  strip it. The camera sat at the full-board frame (18 km up, 11 level 3 tiles) for most of the
  150 s settle. With a late start, tiles never began, and the A16 runs had no frame window.
  `route:spikeeast` is the same path without that press. Studio, Low 6×: early tiles 54.1 fps,
  late 53.2, today's board on `eastwalk` 57.4. A16: 61.9 against 85.2. The spikes show on the
  Studio too: p95 33.3 ms on `spikeeast` against 16.8 for today's board and for the tile pan.
  The restrip isn't the cause, since its count is cumulative and stops growing after the start.
  The forced uploads drawn through the scene (upload p95 22–27 ms on the A16) are a candidate.
  A 25 s CPU profile of `spikeeast` at 6× (`profile.mjs`) shows 27% idle and the rest spread
  across three.js rendering, matrix updates, timetable sampling and paint, with no tile-path
  function standing out, so the spikes stay unattributed. The scene is thinner too: at the
  walk's end camera tiles draw 222k triangles in 29 calls against today's 1.36M in 64 (Low),
  with two level 0 tiles selected at 8 MB. Not explained. The real test is east-row tiles cut from a full export,
  measured with a production loader (increments 1–2). Raw data: the coordinator's
  `gate/spikedf1`, `spikedf1b`, `spikeec0` and `spikef01` on the Air.
- **Gap before colour on ec0b28fa7:** a single 3.1–3.5 s gap in every A16 pan run. It fits the
  forced upload compiling tile programs on the main thread at first upload. A production run
  time would prewarm (`core/prewarm.ts`).
- **First colour:** the Worker builds L0 tiles at 1.4–3.3 s p95 each on the A16, with 8–18
  queued at start, so the first visible tile waits behind a serial queue. Coarse to fine at
  the cameras is 12–14 s on the A16 (Studio: under 3 s). Increment 1b's start work has to put
  the in-view coarse levels first and build L0 in parallel or bake it.
- **Opener base:** "today's board" is this branch's own build without tiles, release 35's tree plus the merges since. It isn't the live release 35 bundle.
- **Safari:** release after upload and the Worker ground map are untested.

## Next action

The coordinator takes this report to Sam with the plan, and the planner revises §3.3 and §6
from it. The spike's runtime is frozen at f0176c987 (served builds f, g and h were frozen
`vite build` copies in the agent's scratchpad, now stopped). Nothing here merges to `main`.
