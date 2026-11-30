# Streaming plan: load and unload City by area

Draft for review, 2026-11-29. This note designs streaming and changes no code. It covers which
areas are resident for a camera, what eviction frees, the load order and per-frame budget, how
the near, far and white forms switch, how a new board registers, and how today's board streams
with no visible change. It builds on [scaling-plan.md](scaling-plan.md) (v2, branch
`samsolomon/scaling-plan-v2`), §3.2 and §4.2 of [perf-architecture-plan.md](perf-architecture-plan.md),
[white-placeholder.md](white-placeholder.md), and the held prototype #435.

Numbers are tagged. **M** means measured, with its source. **E** means an estimate. Code
references are to main `289d25247` (release 24 packaging).

## 0. Summary

1. **There are three tiers per area.** *Full* is today's build. *Far* keeps the area mounted,
   with its ground, decks, trees and landmark far versions, and frees the building detail it
   doesn't draw past the far switch. *White* is the baked placeholder only: the area is unmounted
   and its memory freed. Every area always draws at least white. Unloading steps down one tier
   at a time, and loading starts from the tier already drawn.
2. **Today's look sets the rules, not a new LOD.** An area may drop a tier only where that tier
   already draws the same pixels today: past the far switch (15 km, eye to box), past the live
   fog's full strength (outside the shadow box too), or never loaded (R16). #435's fog cull is
   the precedent; it passed the blink test. The only transition anyone sees is the existing 1 s
   stipple dissolve.
3. **The constraint, stated plainly: at a phone opener, today's rules free nothing.** The phone
   opener orbit is up to 3 × 1,287 = 3,861 m, so fog reaches full strength at about 11.6 km.
   Every area on today's 21 km² board lies inside both that and the 15 km switch. Streaming meets
   "at or below today's" at the openers by being equal there. The savings come at close views
   (the memory peak) and at the full board.
4. **Far alone can't carry growth.** Far keeps about 3.2 MB/km² of Low geometry (E). That is
   about 270 MB over the 85 km² BeltLine board, against 165 MB usable. Unmounting to white
   (0.17 MB/km², M) is on the critical path, and so is a decision on what a phone sees inside
   15 km on a large board (§9).
5. **Row 1 fits without that decision.** `summerhill-north` is white at every opener and on the
   full board, and mounts only near the camera, as R16 does today. Increment 4 can land it under
   today's rules.
6. **Increments**, each a small PR behind `?stream=1` until increment 3: 1a frees detail
   (full ↔ far), 1b unmounts (far ↔ white) with the undo paths, 2 adds the scheduler and frame
   budget, 3 turns it on, and 4 adds the manifest and a new board (§8).

## 1. What we start from

### 1.1 The areas

There are 13 boards in `square-board/sections.ts`: `downtown`, `king`, `auburn`, `north-band`,
`north-corner`, `south-corner`, `south-band`, five Midtown rows and `r16`. The load unit is a
**section**. North and south each load a band and a corner together. Each Midtown row and R16 is
its own section. `SquareMosaic.approach()` decides what to load. Nothing unloads.
`SquareMosaic.dispose()` runs only at City teardown, so no unload path has ever run in a session.

At every `test:perf` view, 12 areas are mounted. R16 loads only when the camera looks north
within 5 km, a destination lies inside it, a followed vehicle is within 600 m of it, or Show full
board asks for it. Until then it draws white.

### 1.2 Distances City already switches at

| Switch | Value | Metric | Code |
|---|---|---|---|
| Far form (buildings → white masses on Low, coloured boxes on High) | out at 15 km, in at 13.5 km | eye to the area's 3D box | `FAR_BUILDINGS_M`, `terrain/model.ts` `update()` |
| Fog, full strength | orbit × (3.0 − 1.25 f), f = max(fog, rain/2) | view depth | `city.ts` ~2260 |
| Landmark batch cells, far version | Low out 3.5 km, in 3.1 km. High 7.0 / 6.3 km | eye to cell box | `LANDMARK_LOD`, `materials/landmark-batch.ts` |
| Near houses freed (2c, #752) | hidden and past `FREE_AT × SWITCH_M` for `FREE_AFTER_MS` | per tile | `city/house-lod.ts` |
| Shadow box | ±520 m Low, ±700 m High around the target, 4 km deep | light space | `city.ts` ~1194 |

### 1.3 Memory today

`perf-budget.json` ceilings: Low geometry 190 MB (reserve 25 at the board), Low heap after GC
460, High geometry 300, High heap after GC 570, High programs 100 (reserve 10 at the board).

| View | Low geometry | High geometry | High heap after GC | Source |
|---|---:|---:|---:|---|
| Opening (Centennial or BofA) | ≈165 | 262.5 (BofA) | ≈555 (E) | south-band plan, from #753 and #756 |
| Full board | ≈143 | — | — | #752, plus #756 |
| Midtown street (close) | 209.5 | 319.1 | — | perf-architecture §2.2 (older base) |

The close view is the memory peak, and it is over the Low ceiling. Near houses (2c) and the near
ground re-cut already swap there.

Geometry by layer at the opening view on Low (perf-architecture §2.2, 148.9 MB on 19 km², older
base): ground 14.0, houses 9.3, generic buildings 28.5, surface decks and rails 25.1, other
transport 16.1, yards and ground cover 8.0, landmark batches about 37, trees and other about 11.

## 2. The tiers

| Tier | What draws | What is resident | Low geometry per km² |
|---|---|---|---:|
| **Full** | Today's area, with its own near and far switches (houses, landmark cells, the far form) | Everything today's build holds | 7.6–7.9 (M, R16 pair) |
| **Far** | Exactly what the area draws past 15 km today: real ground and ground map, decks, rails, yards, trees, the landmark batches' far versions, and white masses on Low or coloured far boxes on High | Today's build minus generic buildings, roof clutter, house tiles and the near landmark geometry | ≈3.2 (E: 14 + 25.1 + 8 + ~6 + ~8 of far versions, over 19 km²) |
| **White** | The baked placeholder: paper ground, skirt, white masses | One placeholder mesh. The area is unmounted | 0.17 (M, white-placeholder.md) |

Far is not a new LOD. It is the far form City already draws past the switch, with the hidden near
detail freed instead of hidden. On Low, white masses are the far form (Sam's option B,
2026-11-28). Increment 1a measures far's real cost. Until then, the 3.2 is an estimate.

What the arithmetic means (Low geometry, MB; 165 usable):

| Board | All full | All far | All white |
|---|---:|---:|---:|
| Today, 21.2 km² | 165 (M) | ≈68 | 3.6 |
| With row 1, 22.3 km² | ≈174 | ≈71 | 3.8 |
| BeltLine square, ~85 km² | ≈660 | ≈270 | 14.5 |

Today's board fits all far, so the full board keeps today's look with detail freed. The BeltLine
board fits neither all full nor all far. Most of it is white at any one time. That is the
look decision in §9.

## 3. Residency: which tier each area needs

A pure function (`city/stream/residency.ts`, unit tested) returns each area's desired tier from:

- `eye`: the eye's distance to the area's 3D box. This is the metric the far switch already uses,
  so the two can't disagree.
- `fogFar`: the live `fog.far` read each frame. Weather shrinks it, and a stale value would
  unload an area that rain is about to show.
- `shadow`: whether the area's box meets the shadow camera's box. A tower past the fog can still
  cast a shadow into view at low sun.
- `needed`: a camera link or `cam=` target, a followed vehicle (the existing `seek` margin), a
  search destination, or Show full board.
- `floor`: the lowest tier the area may rest at. That is far for today's 12 areas, which are
  always mounted today, and white for R16 and every new board.
- `pinned`: downtown, which is built at boot before any frame, has no baked placeholder, and is
  every seam's anchor. It stays full through increment 3.
- the current tier and how long it has held.

The rules, in order:

1. Pinned or needed → full.
2. Visible means `eye < fogFar` or `shadow`.
3. Visible and `eye < 13.5 km` (the far switch's in-distance) → full.
4. Visible and `eye ≥ 15 km` → far. City draws the far form there today. Between 13.5 and
   15 km, the area keeps its tier, as the far switch does.
5. Not visible → the floor.
6. **Hysteresis.** Promote at the in-distances, plus a prefetch margin: `eye < 1.25 × fogFar`,
   or within reach of the camera's zoom and pan velocity over the next second. Demote only past
   the out-distances (15 km, `1.5 × fogFar`) and after a 5 s dwell, as #435's rings and 2c's
   house timer do. A camera that wobbles across a boundary never reloads an area.
7. **Budget.** If the resident set's measured cost exceeds the tier budget (Low 165 MB of
   geometry, High 300 MB of geometry and 570 MB of heap, each less its reserve), demote the
   least recently visible areas that are **not visible**, full → far first, then far → white.
   If that isn't enough, log it in dev and in the perf summary, and draw what's there. Through
   increment 3, streaming never demotes a visible area to save memory. That is §9's decision.

For today's board, rule 7 never fires (it all fits), and rules 3 to 5 reproduce today's pixels.
The frustum isn't an input. A rotation must never find a demoted area (§9, D1).

Where the rules save memory on today's board (E, measured in 1a):

| View | Areas that drop | Why |
|---|---|---|
| Phone openers | none | Fog is at ~11.6 km and the switch at 15 km. Everything is visible and near |
| Desktop openers (orbit 1,287 m, fog 3.9 km) | R16 only, which isn't loaded anyway | BofA's eye sits near (1105, −1396). Brookwood Station is about 3.5 km away, inside the fog |
| Close and street views (orbit 150–600 m, fog 0.45–1.8 km) | most areas, down to far | The memory peak (Low 209 MB). Only the areas near the target stay full |
| Full board (21–25 km) | every area except downtown, down to far | Past 15 km. The far form already draws there today |

## 4. Eviction: what each step frees

**Full → far (increment 1a)** frees the area's building detail: generic buildings and roof
clutter, every house tile (near and far), and the boxed landmarks' groups. The landmark batches'
near cells are freed too, **if** 1a measures a sliced rebuild that fits the long-task gate. Their
rebuild re-runs the landmark builders, which take about 1.2 s at 6× for downtown at boot (M,
scaling plan §1). If it doesn't fit, they stay resident and the saving is smaller. 1a reports
which. The area stays mounted: its ground, joins, seams, decks, trees and registries don't change,
so this step undoes nothing on its neighbours.

**Far → white (increment 1b)** unmounts the area. It frees all its geometry, its ground map
texture (21.8 MB/km² on High, M) and its parsed context, and shows the placeholder with
`show(id)` (§5). This is the step with undo paths. Scaling plan §3.2 lists them, and they are
still missing on 289d2524:

| Mount effect | Undo needed |
|---|---|
| Seam cut in a neighbour's ground (`holdGround`, then `release()` at commit; `revert()` is a no-op after `release()`) | Keep the hold's snapshot until unload. `release()` shows the carved ground but keeps the pre-carve arrays, and unload calls `revert()`. If a third area carved the neighbour since, rebuild the neighbour as a sliced mount and log it. Cost: one copy of the neighbour's near ground arrays per mounted seam, 1–2 MB on Low (E), counted in the budget |
| `connect()` → `openJoin` on both sides | `closeJoin` on the neighbour, and removal from `mosaic.areas` |
| `northLine.extend(rails)` | `retract`: trains stop at the loaded end and draw on the coarse level past it |
| `mountNorthFreight` (freight edge and height function) | Restore both |
| `commitTrees` and the City-wide tree batch | Unregister the area's crowns |
| Connector traffic boards, Midtown arterials | Rebuild them without the area (`extendConnectorTraffic` and `extendMidtownArterials` grow only today) |
| Brookwood structures and `replaced`, station fragments, the north ghost | Their existing dispose paths, run at unload |
| Plinth and the perimeter clip planes (`mosaicBase()`) | Recompute from the mounted set. `mosaicBase()` rewrites the shared planes in place, so check that clipped materials keep their program |
| Follow bounds, `pointOnBoard`, camera ground sampling, area notes, the ink's white rects | Read from the mounted set, verified by the unload test |

**Eviction order.** An area whose seam layers stand on a neighbour unloads before that neighbour.
R16 stands on Brookwood Station. The manifest names that dependency as `parent` (§7).

**What eviction never frees:**

- **Programs.** High has none to spare, and a recompile is a long task. A freed layer's materials
  stay alive in a per-area cache until the area goes white, and rebuilt meshes take the same
  material objects. A rebuilt layer gets its clip planes (`clipScenery`) and shadow side before
  its first draw. A swapped material that misses the clip planes mints a new program key. The
  1a test diffs `__perf.programs()` cache keys across a full → far → full cycle, on both tiers,
  by day and at night.
- **Shared textures** (landmark facades and signs, inside `materials/budget.ts`).
- **City-wide layers**: rail and road polylines, vehicles, the statewide data, and the
  placeholder itself.

**Heap, not just GPU.** three.js keeps every attribute array after upload, and closures keep
build scopes alive. #752's `takeSurface` fix was this exact trap. Every freed layer drops its
references, and 1a's measure is heap after GC from a heap snapshot diff, not `geometryMB` alone.

## 5. Switching forms without a pop

Every transition reuses a dissolve Sam has already approved. Nothing new is drawn:

- **Full → far** is today's far switch. `FarForm.toFar()` dissolves the white masses in over the
  buildings, and they hide once covered. Streaming then frees them, at least one dissolve later.
  The area is forced to far until it is full again.
- **Far → full**: build the detail hidden (sliced, §6), then `hideNear(false)` and `toNear()`,
  the existing dissolve out of white. Until the detail is built, the area draws far, which is
  Sam's "far first, detail streams in". On High, the far form is coloured boxes, so this reads
  as today's far switch.
- **Far → white**: `placeholder.appear(id)` dissolves the paper ground and masses in over the
  area, which is unmounted once covered. The white masses match the far form's on Low, so on
  Low only the ground changes, and only behind the dissolve.
- **White → far or full**: today's `reveal(id)`, unchanged.
- **Reversal mid-dissolve** starts from the range drawn now, as the far switch already does.

**Blink criteria.** At every settled camera, a stream-on frame matches stream-off, up to film
grain (compare with `nopass=grade`). During motion, the only allowed difference is the 1 s
dissolve, and the harness counts frames where an area inside 15 km and inside the fog draws its
far form while stream-off draws full ("far-near frames"). That count must be 0 at settle and is
reported for dolly and zoom.

**Gaps that already exist** and that white inherits: City-wide trees and rail float over white
areas (white-placeholder.md, known gaps), and 13 buildings have no baked mass (Ebenezer and
Heritage Sanctuary, The Brookwood and its station structures, some R16 seam buildings). Downtown
has no baked placeholder. It is pinned, so it never goes white.

## 6. Load order and per-frame budget

There is one scheduler (`city/stream/scheduler.ts`). It replaces the load half of
`SquareMosaic.approach()`, and `approach()`'s R16 rules become `needed` and `floor` inputs.

- **Priority**: (1) needed, (2) visible promotions, nearest first, (3) prefetch from velocity,
  (4) demotions.
- **One build at a time** on the main thread, through `runBudgeted` with `sliceBudget()`, as
  sliced section mounts run today. Fetches run ahead of it in parallel.
- **Demotions are sliced too**: a few disposals per frame, up to about 2 ms. Freeing a whole row's
  geometry in one frame is a long task of its own.
- **The opener hold stays.** While `areasHeld` (the white-to-colour reveal) holds, only needed
  jobs run.
- **No new compiles.** Promotions mount already-warm materials. Prewarm runs on mount as today.
- **Gates**: no task after ready longer than today's worst. The ceilings are `low-north` 650 ms,
  `low-r16` 500, and `low-zoomout` 500, on the A16 viewport at 6×. Add a `low-dolly-stream`
  entry: a dolly from the street view out to the board. Boot is untouched, because streaming
  starts after ready.

**Re-fetch on white → far.** The area's files come again from the browser cache, as static
assets. Nothing runs on the Worker: no new routes, and `run_worker_first` isn't widened. So
streaming adds no per-visitor server cost. The host sends `.i16` uncompressed, so a re-fetch costs
bandwidth, not money. Decoded bytes are not kept after unload.

## 7. The board manifest

A board registers with one record:

```ts
interface BoardEntry {
  id: string;                      // stable, e.g. 'summerhill-north'
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
  neighbors: string[];             // skirt order (sections.ts `neighbors` today)
  section: string;                 // load unit; 'north' loads north-band + north-corner
  parent?: string;                 // seam dependency; unloads first (r16 → brookwood-station)
  floor: 'far' | 'white';          // today's 12: far; r16 and new boards: white
  pinned?: boolean;                // downtown
  files: { ground: string; context: string; bake?: string };
  placeholder: boolean;            // has baked masses in placeholder/board.bin.gz
  cost?: { low: TierCost; high: TierCost }; // measured MB per tier, written by the bake
}
```

- **Through increment 3**, `city/stream/boards.ts` builds these records from `sections.ts`'s
  tables (`bounds`, `neighbors`, `midtown-rows.json`). No data change, no `pnpm data`.
- **In increment 4**, the pipeline writes `web/public/data/scene/boards.json`. The type goes in
  `web/src/model/types.ts` with a `*.contract.test.ts`, and `sections.ts` reads it. That
  increment needs `pnpm data`, a `web/dist` rebuild and a redeploy, and its PR says so.
- **Per-board build code stays in code**, keyed by id: today's `id === 'r16'` branches in
  `addSection`. The manifest says where a board is and how it joins. Code says what's special
  about it.
- **The expansion checklist's "Streaming, seams, cache and delivery" row** reads from the same
  manifest: cold start on the adjacent row, Show full board, cross-row features, and a warm cache
  from the last shipped build.

## 8. Increments

Each is one PR from main, behind `?stream=1` (any build) until increment 3.

| # | What | Done when | Deploy |
|---|---|---|---|
| **1a** | **Free detail** (full ↔ far) for today's 12 areas, using the residency function's visibility and far rules. Downtown pinned | Residency unit tests. A fingerprint test: build → free → rebuild matches a never-freed area (meshes, materials, program keys, clip planes, layers). `test:perf` A/B, both tiers, at the close view, the openers and the board: geometry and heap after GC. A blink pair at the openers and the board | Rebuild |
| **1b** | **Unmount** (far ↔ white), R16 first, with §4's undo paths and the kept seam snapshot | Mount R16, commit, unload, then fingerprint Brookwood Station against one that never had R16: ground, joins, fragments, freight edge, North Line extent, tree registries, traffic boards. Add a seam yard to the fixture, so dropping the snapshot fails the test. The growth check (`route:north` out and back): geometry and heap within +10% | Rebuild |
| **2** | **Scheduler**: priorities, prefetch, sliced demotion, budget eviction (rule 7) | Long-task gates (§6), including `low-dolly-stream`. A 6× headless A/B against release 24 for ready and section build work (the merge-batches gate harness) | Rebuild |
| **3** | **On by default** | Blink at the default camera, the three openers, wide, the board and a dolly, at 14:00 and 22:00 on both tiers. `test:perf` at or below today's on both tiers. The coordinator's A16 gate | Rebuild, redeploy |
| **4** | **Manifest and a new board**: a fake row in tests, then `summerhill-north` | The fake row loads and unloads cleanly in Node (fingerprints). Row 1 cold-starts and runs Show full board per the checklist row | `pnpm data`, rebuild, redeploy |

`test:perf` keeps failing below 12 mounted areas. Far areas are mounted, so the count holds. The
summary gains `tiers` (areas per tier) and `streamFreedMB`.

**Reused from #435:** the ring hysteresis and dwell (`rings.ts`), the fog-margin cull, and the
`stream-compare.mjs` blink and leak harness, ported to today's openers. **Its three failed
designs, and why they don't recur here:**

1. Synchronous area builds (a 533 ms pan frame). Builds are sliced now, and full ↔ far rebuilds
   only the detail layers.
2. A Worker-built LOD changed the look. No new LOD here: every form is one Sam has approved.
3. The fog cull passed. It is now the visibility rule.

## 9. Decisions for Sam

None of these block increments 1a to 4. They decide how far streaming takes City past row 1.

- **D1. Areas behind the camera.** Should an area outside the frustum (after a dwell) drop to far,
  so the phone openers gain headroom? A rotation would then show far first and dissolve to full
  over a second or two. Recommendation: not by default. Use it only under budget pressure, after
  the blink harness has measured it.
- **D2. A closer far switch on Low.** On an 85 km² board a phone opener needs everything within
  15 km at full, about 660 MB. Only a closer switch fixes that, with a far form that holds up at
  that distance: coloured, matched to the near palette, as in scaling plan §3.3 L1. That belongs
  to the far-LOD owner, and streaming takes the distance as a parameter.
- **D3. The full board on a large board.** Which areas get far (real ground and coloured
  landmarks) and which stay white, within the budget? Recommendation: nearest the target first.
- **D4. Zooming out from a close view.** Areas refill from far over a few seconds on a phone. Is
  that "far first, detail streams in", or a visible change? The prefetch margin (rule 6) shortens
  it, and the harness reports it.

## 10. Risks

- **Rebuilding building layers in place (1a).** Building builders have side effects: footprint
  carves already in the ground, far boxes and white mass indices, night-window registration,
  `replaced` lists (The Brookwood), seam buildings, `separateBuilding`, skin footprint audits and
  ghost overlays that borrow programs. The rebuild must re-apply what reads the meshes and never
  re-carve. 1a starts with an audit of every reference into the building layers.
- **Shared code.** The kept seam snapshot is in `terrain/model.ts`'s hold. Carve code belongs to
  road-kit-bridges, so 1b goes through the coordinator before touching it.
- **Truth tiers.** Unchanged. Vehicles simulate from live or timetable data whatever is loaded,
  and cards read the same fields. A train over a white area draws at the coarse height, as City-wide
  rail does today.
- **Perf runs.** Every timed run holds `~/Developer/perf.lock`, and windows stay short.
