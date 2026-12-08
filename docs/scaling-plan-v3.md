# City scaling plan, v3: one tile tree, sized by the screen

Draft for Sam, 2026-12-07. This is a plan and changes no code. It answers Sam's request of
2026-12-07 for a design that keeps City usable and good-looking at the full square around I-285
and the airport (about 1,239 km²), with people visible when zoomed in.

It replaces the direction of [streaming-plan.md](streaming-plan.md) and
[east-extension-plan.md](east-extension-plan.md) §2–3, and takes over from scaling plan v2
(branch `samsolomon/scaling-plan-v2`) and the performance architecture plan (branch
`samsolomon/perf-architecture`). Their measurements still stand and are quoted here.

Every number is tagged. **M** is measured, with its source. **E** is an estimate. **C** is
computed from the camera's geometry by the script described in §3.3. Every E in a budget has a
pass or stop threshold in the spike (§6, increment 0), because the point of the spike is to
replace the estimates before anything real is built.

**The spike has run** (2026-12-08). §0 opens with its outcome, and §6 has the detail.
Sections 1–5 and 7 were written before it. Where they say what the spike "will" measure or
decide, the current word is §6's outcome and the "after the spike" notes in §3.1, §3.3, §3.6
and §4.

**Measurements.** A separate agent measured each board's heap, geometry, draws, bytes and
white-to-colour time. Its report is `docs/handoffs/stream-measure.md` on branch
`samsolomon/stream-measure` (final at `bf749d319`, 2026-12-08), with the raw files in
`~/Developer/streaming-evidence/stream-measure/` on the Studio. Figures tagged
"M, stream-measure" come from it, and §9 says what each reading settled.

Words used below:

- **Tile**: one square of ground in the tree, with everything on it.
- **Level**: how big a tile is. Level 0 is 800 m; each level up doubles the side.
- **Form**: how simply a level draws its contents (full detail at level 0, down to a painted
  relief at the top).
- **Pack**: a tile's file: buffers ready to hand to the graphics card.
- **Rung**: a camera distance used for budgets: 300 m, 1 km, 3 km, 10 km and the whole square.

## 0. Summary

> **Status, 2026-12-08: the spike has run, and it tripped stop rows.** Its report is
> `docs/handoffs/tile-spike.md` on branch `samsolomon/tile-spike` (`ec556112f`). In short:
>
> - **What held, on the Studio:** memory follows the screen. With the square filled, the phone
>   tier's heap stays at 199–206 MB at every distance and peaks at 216–293 MB on the routes
>   (gate 355). Desktop night draws stay under 350 (ceiling 495). No new shader programs. No
>   task over 79 ms at 6×. Releasing arrays after upload works in Chrome and is now required.
> - **What tripped:** the look test at the opening views on the phone tier (33–48% of pixels
>   differ by day); on the A16, the time to a first coloured tile (7–15 s after tiles start)
>   and from coarse to fine (10–14 s); the A16 frame rate on the east walk (73% of today's);
>   and the worst gaps after first colour (up to 0.6 s).
> - **Why none of those is yet a verdict on the design:** in the look test neither the budget
>   nor K was the limit; the spike's report gives two likely causes in its own selection, both
>   unverified. The timing rows measured a single Worker unpacking baked tiles one at a time
>   behind a queue. The frame-rate run drew a far thinner scene than today's, so it compares
>   nothing like for like, in either direction.
> - **What changes in the plan:** how level 0 tiles reach a phone is open again (§6). Baked
>   packs are this plan's route for everything that exists today, and they are heavy: the
>   spike's phone-tier start pulled 31 MB, against 5.6 MB for all of today's boards. Draws
>   limit the view from 3 km out, and the desktop's 3 km view no longer fits its draw ceiling
>   as tabled (§3.3). The memory result holds for the views the spike drew, which from 3 km
>   out were coarser than this plan's tables.
> - **Recommended next step:** a short follow-up on the same throwaway branch (increment 0b,
>   20–30 h) to turn the tripped rows into real readings, with the start-up work (increment 1b)
>   beside it because it depends on none of them. §6 lists what Sam would be waiving if the
>   build started now instead, and §8 says which of his decisions are ready.

1. **All six things Sam saw have one cause.** Today's 12 areas are always loaded at full detail.
   On a phone at the opening view they alone use 163 of 190 MB of geometry and 304 of 340 MB of
   heap after GC (M, release 30, east plan §3). With one east row added, the walk reads 173 MB,
   326 after GC and a peak of 354 against a gate of 355 (M, `low-east-walk`, bd33aa9b8). Every
   new row has to fit in what the pinned board leaves, which is room for one. The rules written since (one east row at a time, evict before
   build, R16 goes white for an east row, rows that follow the view) are ways of sharing that
   last slot. They can't be tuned into something that feels right, because the cost of the board
   grows with its area and the phone's memory doesn't.
2. **The fix is to make cost follow the screen.** The whole square becomes one tree of square
   tiles. Each level up covers four times the ground with about the same number of triangles and
   bytes. The camera picks, for each part of the screen, the level whose detail is about a pixel
   or two, and stops refining when the tier's budget is reached. Across 3,000 sampled camera
   positions per rung, a phone never had more than 13 tiles in view and a desktop never more
   than 34 (C, §3.3), whether the board is 21 km² or 1,239.
3. **Nothing is ever empty, and "not loaded yet" stops being white.** The top two levels of the
   tree (the whole square as a painted relief with a skyline) are always in memory, a few MB. A
   tile that hasn't arrived is drawn by its parent at coarser detail, in the look that belongs
   to its distance: colour up close, whatever is loaded. Whether far views are drawn as the
   white study model or in colour is Sam's choice (§3.7); the plan works either way, and the
   spike makes stills of both.
4. **No building work on the main thread.** Tiles arrive as packs. A pack is either baked by
   `pnpm data` or built in a Web Worker by the same builder code. The page only uploads them, a
   few per frame. (After the spike: which of the two serves level 0 on a phone is open; §6.) This is what turns "most of a minute from white to colour" into a target of
   about a second per tile on a desktop and three on the A16 (§3.6). On the A16 itself, 4.3 s
   of today's 10 s start is terrain and streets being built on the main thread (M); that part
   can move first, on its own (§6, increment 1b).
5. **No hand-placed seams.** The tile grid is uniform. Buildings, trees and bridge spans belong
   to one tile each and may overhang it. Ground and paint are cut on the grid from one source,
   so both sides of an edge agree. Landmarks are not tile content at close range: they are their
   own layer, chosen by their size on screen. A park that spans two tiles is whole whenever both
   tiles are on screen, which the budget allows by construction (§3.4).
6. **People, cars and trains are placed around the camera with fixed caps.** People appear
   where a person is at least 3 px tall, which is within about 1 km on the A16 (C). Cars appear
   within about 2.7 km. Trains and buses are never spawned: their positions always come from the
   live feed or the timetable for the whole network, and the camera only decides which get a
   full model (§3.5).
7. **The hand-built board is kept, but it moves into the bake.** Today's builders, landmarks,
   road kit and materials run in Node at `pnpm data` time and their output is cut into tiles.
   The per-board code stays there. What is retired is the run-time machinery that mounts,
   joins, unmounts and rations boards (§5).
8. **First, a spike** (done; see the status note above). Before any real build: fill the whole square with copies of tiles cut
   from today's board, drive the camera through the five rungs on Low and High, and measure.
   The spike has stop thresholds. If heap, draws or hitches miss them, this plan changes before
   it costs anything (§6).
9. **Until the spike reports, stop extending the row system.** The far-form PR in flight can
   finish. No new residency rules, row heuristics or seam moves: each one is work the tile tree
   deletes.

## 1. What Sam saw, and why

| What Sam saw | Cause in today's design | What removes it |
|---|---|---|
| East rows appear only when close and vanish on zoom-out (#885) | A row loaded by the orbit target's distance (300 m), later by its share of the screen, because only one may be loaded | Detail is chosen per tile by size on screen. A tile leaving full detail drops one level, in colour, not to white |
| A park split across two rows, half white (#889) | Hand-placed rows, and a cap of one row, so the two halves can't both be loaded. The fix moved the seam by hand | A uniform grid with a budget that always holds every tile on screen at some level (§3.4) |
| One east row at a time | The row budget is what today's pinned board leaves: Low heap peak 354 of 355, after GC 326 of 340 (M) | Nothing is pinned at full. Today's board becomes tiles like the rest |
| R16 goes white beside an east row | "Evict, then build": R16 and row 1 are the only things allowed to give memory back | Same as above |
| Most of a minute from white to colour | One area builds at a time on the main thread, and the 12 pinned areas go first. Alone, a row is quick: 2.2–3.6 s on the phone tier at 6× and 1.6–2.4 s on the desktop tier, about 1 s of it the dissolve and the rest the build; R16 takes 13.8 s and 3.8 s (M, stream-measure). But after the page opens, the pinned areas build one after another until 27.5 s at 6× and 5.8 s on a desktop (M). A row asked for in that time waits its turn: opened from a link at 6×, east rows S5 and S6 turn coloured 23 s and 19 s after navigation, behind six or seven pinned areas, and R16 at 41 s, behind all of them (5 s, 4 s and 9 s on a desktop) (M, stream-measure, cold-link run). The A16 is slower than the 6× stand-in by about half again to ready, so there the same wait is most of a minute (E). An eviction's 1 s dissolve comes first when memory is short | Packs arrive ready to upload from a Worker. Several load at once, and nothing queues behind a pinned board (§3.6) |
| Low east walk at 354 of 355 MB | The fixed cost of the pinned board is the whole budget | The fixed cost becomes the top two levels plus the city-wide layers (§3.3) |

Two measured facts show that the pinned board, not the east strip, is the problem. The Low walk
without `?east=1` peaks at 347 MB while R16 is up, against 351 with it (M, studio-streaming
handoff). And freeing detail from today's areas "where it isn't seen" under today's rules frees
1.6–21 MB at close views, when a row needs about 12 MB of geometry and 25 MB of heap (M and E,
east plan §3).

**What the A16 itself says** (M, coordinator, release 35, Low, Android Chrome, six runs of the
east walk; raw file `r35n.txt` in the release gate folder on the Air):

| | East rows on | East rows off |
|---|---|---|
| Frame rate | 78–79 fps | 82–86 fps |
| Time to ready | 9.6–10.6 s | 9.9–10.2 s |
| Worst gaps between frames after ready | 733, 978 and 1,511 ms, then about 320–380 ms | 611–756 ms |
| Geometry | 173.4 MB | 180.7 MB |
| Draw calls | 55 | 50 |

Three things follow.

- **Frame rate was not what failed on this walk.** It ran at 78–86 fps, and the downtown view
  below at 56–57. Earlier phone work found triangles move the A16's frame rate (§2), when it
  ran near 24 fps. So the Low table in §3.3 keeps its triangle caps, and the spike's
  frame-rate gate is set against this run at the same cameras, not against the old 24 (§6). The run counts
  50–55 draw calls, and the same walk on the Studio counts the same (M, stream-measure).
  Other views of the same board count 80–342 by distance (table in §3.3), so draws depend on
  the view, and the Low draws column in §3.3 is for the spike to read on the phone.
- **The phone's problems are time and stalls:** about 10 s to ready, and the main thread
  stopping for 0.6–1.5 s while rows swap. The stalls are there with the east rows off as well,
  so they are not peculiar to the east strip. The 6× stand-in doesn't show them: the same walk run
  on the Studio at 6× draws the same scene, and its longest task is 109–126 ms during the
  walk and 266–330 ms while still loading after ready (M, stream-measure).
  On the phone the trail puts the gaps at level-of-detail swaps and at each pinned area
  mounting, from 12 s to past 16 s (M, coordinator; §3.6).
  This is why building moves off the main thread
  before anything else (§3.6), and why the spike's phone gates are the time to the first
  coloured frame and the worst gap between frames (§6).
- **People cost nothing measurable at this scale.** At a downtown park camera at 500 m, people on and off read
  the same frame rate (56–57 fps) and the same geometry (137.3 MB), one draw call apart.

## 2. What the earlier plans got right and wrong

**Right, and kept:**

- Memory per km² is the wall: 7.6–7.9 MB of Low geometry and about 25 MB of heap per km² at
  full detail (M, v2 §3.1). About 20 km² fits. The square is 60 times that. The new
  measurements agree: the east rows run 7–17 MB of Low heap per km² (median 11.7) and R16
  about 20, so the whole square at full detail would be about 14.5 GB of heap on a phone and
  22 GB on a desktop (M, stream-measure §5).
- Far forms that sit beside near forms add memory (+9 MB for #613, +18 MB for the merged
  landmark far meshes; M, v2). A tile here holds one form at a time.
- Triangles move phone frame rate; draw calls barely do (−143 calls gave +1.5 fps; M, v2).
- Colours must come from the near form's own functions, or the far form looks different
  (`ce1aed44` failed on this; M, #435).
- Int16 positions over a 3 km area step by 5 cm and z-fight (M, v2). Cubes of about 500 m or
  less are safe.
- The host sends `.bin` and `.i16` uncompressed, so files ship as `.gz` (M).
- A request for a file that doesn't exist reaches the Worker and counts against the free daily
  limit, so the page may only fetch files listed in an index (#435 §2).

**Wrong, or not enough:**

- **Rows as the unit** (east plan decision 5). Sam had chosen "tiles underneath" on 2026-11-27.
  Rows were cheaper for 13.6 km², and they are what produced the seam and one-row problems.
- **Three tiers per board: full, far, white** (streaming plan). The step from full to white is
  too big, and "far" on today's board still keeps about 3.2 MB/km² (E). Nothing sits between a
  loaded row and a white one, so every budget decision is visible.
- **Today's 12 areas never unmount** (streaming plan §4). That put the fixed cost at about 90%
  of the phone budget and left streaming to manage the last 10%.
- **Demotion by distance and fog rules** (v1, v2, streaming plan). Rules say what may be
  dropped; they don't guarantee the total fits. Here the budget is the rule (§3.2).
- **"Baking isn't the lever"** (v2 §0.4). True for ground alone on today's map, where it saved
  0.6 s of 7.2 s. It isn't true of the whole build. If every mesh arrives built, the page never
  runs a builder, and the long tasks v2 set out to slice go away. v1's objection to baking
  everything was download size, and that is real: §4 handles it by letting ordinary tiles be
  built in a Worker from compact source data instead.
- **Simulation that grows with the board.** Traffic rebuilds across all mounted boards on every
  mount, and each frame steps every lane (`city/road-traffic.ts`). People exist only on 21
  hard-coded boards (`PARK_BOARDS`).

## 3. The architecture

### 3.1 The tile tree

The square is 35.2 km on a side, which is 44 tiles of 800 m. The tree's root is 51.2 km
(64 tiles), placed on #435's lattice, which today's board edges already sit on (anchor
x −1,000, z −5,700). Tiles outside the square don't exist.

| Level | Tile side | Tiles in the square | Form | Phone shows it at eye distance | Desktop |
|---:|---:|---:|---|---|---|
| 0 | 800 m | 1,936 | **Street.** Today's full build: buildings with facades, houses, trees with limbs, decks, street furniture, paths for people and lanes for cars. Its closest detail is a separate *street pack* (near houses, limbs, furniture, paths) loaded inside about 1 km | under 2 km | under 4 km |
| 1 | 1.6 km | 484 | **Neighbourhood.** The far versions City already switches to at 0.7–3.5 km: merged house blocks, crowns without limbs, far ground, simplified decks | 2–4 km | 4–8 km |
| 2 | 3.2 km | 121 | **District.** Roofed boxes for houses, simplified footprints, canopy clumps, roads as paint | 4–8 km | 8–16 km |
| 3 | 6.4 km | 36 | **City.** Today's far-board boxes and canopy masses on the very-far ground | 8–16 km | 16–32 km |
| 4 | 12.8 km | 9 | **Blocks.** Merged block masses on a 40 m ground (the white placeholder's format) | 16–32 km | 32–64 km |
| 5 | 25.6 km | 4 | **Region.** A painted relief with the tall buildings only. Always in memory | 32–64 km | 64–128 km |
| 6 | 51.2 km | 1 | **Square.** The same, coarser. Always in memory | past 64 km | past 128 km |

That is 2,591 tiles in all. The forms at levels 1, 3 and 4 already exist in City as far
versions (`city/house-lod.ts`, `city/far-board.ts`, `terrain/model.ts` far and very-far ground,
`city/placeholder.ts`). Level 2 and levels 5–6 are new forms.

**Every tile has the same cap, whatever its level.** This is the rule that bounds memory.
Each level covers four times the ground, so each form must be about four times cheaper per km².
The measured costs of today's forms already fall that way: 7.6–7.9 MB/km² at full detail on
today's board, 0.43 MB/km² for the far-board boxes, 0.17 MB/km² for the white placeholder (M,
v2 and white-placeholder.md).

Level 0 gets a higher cap, set by the densest ground measured so far (M, stream-measure,
per-board tables). East row S4 (Virginia-Highland, 1.36 km² of houses) adds 17.2 MB of Low
geometry and 23.0 MB of heap, and 32.9 MB and 37.4 MB on High. Seen close, with near forms,
the Low scene holds 32 MB more than without it. Per 800 m tile that is 8 MB, 15 MB and
15.5 MB. Buildings are most of a house row: 14.6 of S4's 17.2 MB of Low geometry. R16's own
figures are lower than its mount suggests. Mounting it adds 33.4 MB on Low and 58.2 MB on
High, but 16 and 24 MB of that is house geometry that appears on the two Brookwood rows
during the visit (the report did not trace why). R16 itself is about 7.9 MB per km² on Low
and 15.2 on High: 5 and 10 MB per tile. Today's own board averages less still: 135 MB on Low
and 212 MB on High over 19 km², about 4.5 and 7 MB per tile, city-wide layers included. So
the caps below hold today's densest rows, with nothing to spare on High for the densest house
row.

| Per tile, at most (E, as corrected by the spike's findings below) | Low | High |
|---|---:|---:|
| Triangles | no per-tile cap (see below) | no per-tile cap |
| Geometry, level 0 | 8 MB, plus 7 MB for the street pack | 16 MB |
| Geometry, levels 1 to 6 | 5 MB | 8 MB |
| Draws | target after merging in the bake: about 20 at level 0, 12 above (E). Measured unmerged: 20 at level 0, about 100 at level 2 | the same |
| Ground map | 512 px square (1.4 MB) | 1,024 px (5.6 MB); 2,048 px (22 MB) only with the street pack |
| New shader programs | 0 | 0 |

**What the spike found about these caps** (M, tile-spike, 43 real level 0 tiles cut from
today's board; `docs/handoffs/tile-spike.md`):

- **The geometry caps hold, because of quantizing.** Every tile is under 16 MB on High with
  Int16 positions and Int8 normals. The largest is downtown at 13.9 MB, and the Brookwood tile
  with the Connector is 12.5 MB. As raw three.js arrays the same tiles reach 17 MB. No R16
  tile was cut. At the 1 km view a level 0 tile averaged 4 MB on Low and 6 MB on High.
- **A per-tile triangle cap is the wrong tool, and it is withdrawn.** The busiest tile holds
  1.03 million triangles, and an average one about 100,000 on Low and 220,000 on High, which
  is already the old cap. Triangles are held by the view's budget in §3.2 instead: at most
  1.5M in a frame on Low and 6.85M on High, as today.
- **The draw caps (12 and 4) were wrong, and draws are what limit the view.** A level 0 tile
  costs about 20 draws on either tier, and a level 2 tile about 100, because instanced trees
  and the night glow on facades don't merge across a tile's four children. The fix belongs to
  the bake: merge instances that share geometry across leaves, and draw no glow at levels 2–5.
  Until then the draw budget cuts views from 3 km out (§3.3).
- **Packs must carry what an attribute means, not only its array type.** A half-float
  attribute exported as "Uint16" painted facades white and bloomed the night frame.

The bake fails a tile that is over its caps, so the bound can't drift (§4). For scale, today's
rows hold 2.6 MB of ground map per km² on Low and 21 MB on High (M, stream-measure): 1.7 and
14 MB per tile, which sits between the two High sizes above.

Positions are Int16 inside each tile. At level 0 the bake stores them per 400 m quarter, which
keeps the step at 0.6 cm, inside the 500 m rule from §2. The quarters are also the unit a
parent hands over to a child (§3.2). Levels 1 and up tolerate coarser steps, because their
forms are simpler than a few centimetres anyway.

### 3.2 Choosing what to draw

Each frame, starting from the root:

1. **Skip** a tile that is outside the view, or wholly past the fog's full strength (view depth
   3 × the orbit distance today).
2. **Refine** a tile into its four children while the eye is nearer to it than K × its side.
   K starts at 1.25 on Low and 2.5 on High (E). That is the "pixel or two" rule: on the A16
   canvas a level 1 tile takes over at 2 km, where a pixel is 1.1 m, about the size of what
   level 1 leaves out (C). **K is not chosen, it is set by a test:** the opening views and Show
   full board must match today's stills (§6). Today Low keeps generic buildings at full detail
   out to 15 km, so the phone's opening view (3.7 km out) is the hardest case: under K = 1.25
   most of it is drawn by levels 1 and 2. If those forms don't hold today's look there, K rises,
   and §3.3 shows what that costs.
3. **Stop refining when the budget is full.** Candidates are refined in order of how large
   their error is on screen. When the next refinement would pass the tier's geometry,
   triangle, texture or draw budget, the rest stay one level coarser. The picture gets a
   little softer far from the centre; memory and draws never go over. This replaces every
   residency rule in `city/stream/`.
4. **Draw the deepest tile that is ready.** A tile that is wanted but not loaded is drawn by
   its nearest loaded ancestor. Levels 5 and 6 are always loaded, so every point of the square
   always has something to draw. That is Sam's "never empty squares" as an invariant of the
   data structure, not a rule to keep.
5. **Load from the top down.** A wanted tile's missing ancestors load first, coarsest first.
   They are small (about 0.25 MB each), so after a jump the view sharpens in steps and never
   goes straight from the square-wide relief to street detail on one half of the screen.

**Handing over.** A parent's index buffer is baked in four quarter groups. When a child is
ready, it fades in with the stipple dissolve City already uses (no blending, so it is the same
on every tier), and the parent stops drawing that quarter. A quarter at a time means at most
one extra tile is held during a change, not four.

**Keeping and dropping.** Tiles that leave the view stay in a cache while there is budget, and
are dropped oldest-first when there isn't. Ancestors of drawn tiles are cache too, apart from
levels 5 and 6. Switch distances have a 10% band and a short dwell so a wobbling camera doesn't
reload a tile, as today's far switches do.

**Turning the camera.** Detail behind the camera is cache, so on a full budget a quick turn
shows the coarser parent first and refines within the load targets of §3.6. Sam's earlier
answer (D1, 2026-11-29) was that areas behind the camera are not dropped by default. That
answer was about dropping to the white model. Here the drop is to a coloured coarser form, and
only under budget pressure. It is still a change to that decision, so it is listed for Sam
(§8).

**Per-frame cost.** The walk visits at most a few hundred tiles and does a box test on each.
It doesn't grow with the square.

**The camera has to change for the whole-square view.** Today the orbit stops at 32 km and the
far plane is the orbit plus 4 km (`city.ts`). Fitting all four corners of the square in the
view, at Show full board's 35° tilt and 15° bearing with an 8% margin, needs an orbit of about
110 km on a desktop, 225 km on the A16 canvas and 270 km on a taller phone (C). The orbit must
come from the corners, not from scaling today's rule up: a first estimate of 90 km clipped the
near corner. The far corner is then many kilometres deeper than the target, so the far plane
must reach it, or it clips the board. The near plane scales with
the orbit to keep depth precision, and the studio table (40 km today) grows to sit under the
whole square. Fog keeps its rule (3 × orbit), which at these distances fogs nothing on the
board.

### 3.3 Budgets

**The identity every rung must satisfy:**

> fixed floor + tiles in view + landmarks in view + agents + packs in flight + cache ≤ gate − reserve

The cache is whatever is left, so the left side is always within the gate. The other terms
must fit without it. **Packs in flight** are arrays that have been inflated or built but not
yet uploaded, on the page and in the Worker together. They have one shared limit in bytes, not
a count of tiles: 10 MB on Low and 16 MB on High (E). A pack's inflated size is in the index,
and the loader reserves that many bytes *before* it inflates or builds. If the reservation
doesn't fit, the pack waits as a compressed file. So four packs landing together after a jump
can't stack up, and the limit holds across both threads (§3.6). The Worker's scratch space
while building is extra, and the spike measures it.

**The fixed floor** is what is in memory with no tile at level 0–4: the engine, the shell, the
city-wide layers (rail and road centre lines, the timetable, vehicle models, the material kit)
and levels 5–6. Target: at most 40 MB of geometry on Low (E). The nearest measurement is a
start with only downtown loaded and every other area white (M, stream-measure, leave-out
boots):

| Loaded | Low geometry | Low heap after GC (objects + arrays) | Low textures | High geometry | High heap |
|---|---:|---:|---:|---:|---:|
| Downtown only | 52.5 MB | 118 MB (49 + 68) | 41 MB | 62.8 MB | 130 MB |
| All 12 pinned areas | 135.1 MB | 285 MB (97 + 188) | 105 MB | 211.8 MB | 351 MB |

Downtown's own 4 km² at full detail is inside the first row, so the floor proper is below it.
Downtown can't be left out today, so the engine alone is still unmeasured. On the whole board
buildings are 65.5 MB of the 135 MB, roads, rail and decks 25 MB, and ground 22 MB (M). A
40 MB floor therefore asks the city-wide layers and levels 5–6 to fit in what downtown-only
holds once downtown's buildings and ground have left for tiles: plausible, not shown.

What each pinned area holds, by leaving it out (M; Low geometry / Low heap): Brookwood Station
11.2 / 24.3 MB, Brookwood South 13.3 / 28.0, Midtown upper 11.4 / 29.3, Midtown central
12.4 / 26.0, Midtown south 13.1 / 20.5, the north band and corner 7.3 / 13.6, and the south
band and corner, King and Sweet Auburn 13.9 / 25.7 together.

**Heap is the tight gate and can't be worked out from geometry.** Per area it runs from 1.3
to 2.6 MB of heap for each MB of geometry: 1.3–1.8 for the east rows, 1.6–2.6 for the
hand-built northern areas (M, stream-measure). The rest is JavaScript objects (1.6–4 MB for a
row; 48 MB for the eleven pinned areas beyond downtown) and typed arrays outside the scene
(53 MB with the whole board loaded). Two things in this design lower heap per MB of geometry.
Packs carry no parsed JSON and no builder closures onto the main thread. And a tile's arrays
can be released after upload, because nothing on the page reads them: ground height comes from
a small height grid per tile, and a lost graphics context reloads from the browser cache.
Today three.js keeps every array: of the phone tier's 285 MB with the board loaded, 188 MB is
arrays and 97 MB is objects (M). Heap snapshots name what is kept besides scene geometry and
code, about 120 MB on the floor: copies of buildings kept for the far form, night and picking
(25–31 MB), sampling copies and indexes for decks, bridges and track (17), parsed
`context.json` (14), ground heights and their indexes (13), traffic and trains (6–8), and
about 45 MB unattributed (M, stream-measure; approximate). Packs drop the parsed source and
the far-form copies outright. The rest are the run-time readers listed in §7, and each needs
a small per-tile stand-in that the tile's budget counts.

Building on the main thread is the other cost. Mounting a dense east row on Low leaves 18–23 MB
behind but pushes the heap's high-water mark 100–110 MB over where it settles (S2–S5: 406–418
against 304–309); on High the mark reaches 556 MB (M). A swap from one row to the next reads
the same: 394 MB high-water against 308 live on Low for S4 to S5, and 531 against 396 on High
(M, swap runs). That garbage is made by the builder, so it moves to the Worker with it, and
the in-flight limit above only has to cover finished buffers.

Do the heap targets hold if arrays can't be released? It is borderline. Dense rows run 1.3
to 1.45 MB of heap per MB of geometry. At those ratios the worst Low row in the table below
(1 km, every tile at its cap) needs 138–154 MB of heap for its tiles and landmarks, 10 MB in
flight and 25–28 MB of cache. That leaves 108–127 MB for the floor under a 300 MB peak.
Today's downtown-only start is 118 MB after a collection and 129 MB at its live peak, with
downtown still in it (M). So with arrays kept the plan fits only if the floor comes in well
under today's downtown-only start, or the cache shrinks. With arrays released the same row
has well over 100 MB to spare (E). The spike measures both ways, and the heap cells below stay
targets until it has.

**Tiles in view** come from a script that builds the tree, places City's camera (22° lens,
tilt 35–70° from vertical, fog at 3 × orbit) at 3,000 random positions and headings per rung,
and counts the tiles step 2 selects. "Worst" below is the largest count among those samples,
not a proven maximum: the reviewer's own exact check found one more tile at one Low rung than
this script did, and that count is the one in the table. The run-time budget, not this count,
is what caps memory. The worst case is
nearly always the 70° tilt. The script and its output are in
`docs/log/scaling-plan-v3/rungs.py`.

**Low** (A16 canvas, 384 × 692, K = 1.25). Gates: geometry 190 MB (reserve 25), live heap peak
355 MB, triangles 2.06M.

| Rung | Ground in view (C) | Tiles in view, worst (mean) (C) | Tile geometry at the caps (E) | Triangles at the caps (E) | Draws by day (E) | Geometry total with floor and landmarks (E) | Heap peak target (E) |
|---|---|---|---:|---:|---:|---:|---:|
| 300 m | 0.01–0.04 km² | 4 (1.7), level 0, all with street packs | 60 MB | 0.4M | 160 | 120 MB | ≤ 280 MB |
| 1 km | 0.1–0.5 km² | 8 (3.6): 6 at level 0 (4 with street packs), 2 at level 1 | 86 MB | 0.8M | 195 | 146 MB | ≤ 300 MB |
| 3 km | 1–4 km² | 12 (5.9): 6 at level 0, 3 at level 1, 3 at level 2 | 78 MB | 1.2M | 210 | 138 MB | ≤ 300 MB |
| **Opening view** (3.7 km, 67–70° tilt) | 4.7–6.6 km² | 13 (7.2): 4 at level 0, 6 at level 1, 3 at level 2 | 77 MB | 1.3M | 200 | 137 MB | ≤ 300 MB |
| 10 km | 11–48 km² | 12 (5.8), levels 1–3 | 60 MB | 1.2M | 115 | 120 MB | ≤ 300 MB |
| **Show full board today** (23 km, 35° tilt) | 56 km² | 4 (3.8), level 4 | 20 MB | 0.4M | 80 | 80 MB | ≤ 280 MB |
| Whole square (orbit about 225 km) | all 1,239 km² | 1 at level 6, with level 5 loaded | 10 MB | 0.2M | 60 | 60 MB | ≤ 250 MB |

"Total" adds the 40 MB floor and 20 MB of landmarks in view (today's landmark batches for the
whole board are about 37 MB on Low; M, v1 §2.2). The worst row, with every tile at its cap,
leaves 19 MB under the 165 MB that Low may use, which is the cache. At the mean tile counts
and today's average density the same rows are 80–100 MB. Street packs load on at most four
tiles, those within about 1 km of the eye. Draws are the tile caps plus 40 for landmarks, 20
for agents, 5 for post passes and a shadow draw for each draw of up to four level 0 tiles;
today's opening view is 338 (M, white-placeholder.md). Programs stay at or under today's 80,
because tiles add none.

For comparison, today's board on the Studio with the twelve pinned areas loaded and everything
else white (M, stream-measure, zoom run; Low, then High):

| Distance | 300 m | 1 km | 3 km | 10 km | 25 km |
|---|---:|---:|---:|---:|---:|
| Low geometry held | 153 MB | 145 MB | 132 MB | 121 MB | 119 MB |
| Low triangles drawn | 2.06M | 1.93M | 1.81M | 2.12M | 1.84M |
| Low draws | 80 | 94 | 137 | 337 | 342 |
| High geometry held | 224 MB | 216 MB | 212 MB | 212 MB | 212 MB |
| High triangles drawn | 4.41M | 5.27M | 5.77M | 6.66M | 6.73M |
| High draws | 99 | 141 | 207 | 413 | 435 |

Against these, the Low table above, with every tile at its cap, holds about the same geometry
from 1 km to 10 km (within 6 MB) and less at both ends, and draws fewer triangles at every
rung. Its draw counts are the exception: 160–210
at the three near rungs, where today's merged board needs 80–137. Tiles batch per tile, not
per board. What that costs on the phone is not known. The one reading is that 143 fewer draws
bought 1.5 fps on the A16 (M, v2), with no baseline recorded. If it was taken near the 24 fps
the A16 ran at then, a draw is about 17 µs, and 100 more draws are 1.7 ms a frame: about 5 fps
off today's 56, and about 10 off today's 86 (E). That is affordable but not free, so the
spike reads frame rate against release 35 at matched cameras (§6), and if the loss is more
than its gate allows, level 0 tiles merge their quarters into fewer draws (§7).

**If the opening view needs K = 2.5 on Low** to match today's look, it has 18 tiles in view
(11 at level 0, 7 at level 1; C): 123 MB at the caps and 183 MB in total, which is over 165.
At today's average density it is about 115 MB and fits. In dense house neighbourhoods the
budget would hold the furthest tiles a level coarser, and a turn of the camera would reload.
That is the price the opener test in §6 is there to find out.

**High** (1,440 × 900 at DPR 2, K = 2.5). Gates: geometry 300 MB (reserve 25), heap 460 MB,
triangles 6.85M, 475 draws by day and 495 at night on the full board, 100 programs, 890 MB of
texture.

| Rung | Ground in view (C) | Tiles in view, worst (mean) (C) | Tile geometry at the caps (E) | Triangles at the caps (E) | Draws, day / night (E) | Ground maps (E) |
|---|---|---|---:|---:|---|---:|
| 300 m | 0.03–0.12 km² | 4 (2.0), level 0 | 64 MB | 0.8M | 205 / 245 | 88 MB |
| 1 km | 0.3–1.4 km² | 10 (5.4), level 0 | 160 MB | 2.0M | 275 / 315 | 122 MB |
| **Opening view** (1.3 km, 67–70° tilt) | 1.6–2.3 km² | 12 (8.8), level 0 | 192 MB | 2.4M | 300 / 340 | 133 MB |
| 3 km | 3–12 km² | 29 (17.6): 22 at level 0, 7 at level 1 | 408 MB | 5.8M | 445 / 485 | 162 MB |
| 10 km | 31–138 km² | 34 (19.9), levels 1–3 | 272 MB | 6.8M | 245 / 285 | 190 MB |
| **Show full board today** (20 km, 35° tilt) | 123 km² | 12 (8.5), level 3 | 96 MB | 2.4M | 155 / 195 | 67 MB |
| Whole square (orbit about 110 km) | all 1,239 km² | 4 at level 5, with level 6 | 32 MB | 0.8M | 125 / 165 | 22 MB |

The heap target on High is a live peak of 400 MB or less at every row (E; the gate is 460, and
today's east walk peaks at 437; M).

- **High at 3 km is the tightest case in the plan, and K = 2.5 is probably too generous
  there.** With the floor (40 MB) and landmarks in view (25 MB) added, the 3 km rung at its
  caps would be 473 MB and the 10 km rung 337 MB, against the 275 MB the tier may use. The
  opening view would be 257 MB. The 10 km rung would also sit at the triangle ceiling, and the
  3 km rung within 10 draws of the night ceiling. Step 3 of §3.2 holds every one of these: the
  tiles furthest from the centre stay a level coarser. In a dense house neighbourhood, High can
  hold about 12 level 0 tiles at once (7.7 km²), against 3–12 km² of ground in view at 3 km.
  So over dense ground the far half of a 3 km view on High would be level 1, which is the
  merged house blocks City already draws past 1 km. At today's board's average density
  (6.5 MB per tile) the mean view is about 180 MB and fits. The spike had to show how often
  the budget bites on High and what that looks like. (It bites from 3 km out on both tiers,
  on draws; see "After the spike" below.) If it bites in ordinary views, High's K
  comes down from 2.5 toward 2, which is 23 tiles at worst in place of 29 (C).
- Draws are the tile caps, plus 60 for landmarks, 30 for agents, 17 for post passes, and a
  shadow draw for each draw of the level 0 tiles that meet the shadow box (at most four tiles).
  Night adds 40 for lamps and lit panes; lit windows ride the wall draw, as they have since
  #721.
- Ground maps today are 406 MB on High for 21 km² (M, v1 §2.2). Here they are sized per tile:
  2,048 px where the street pack is loaded (at most four tiles, within about 1 km of the eye)
  and 1,024 px elsewhere, so the worst row is 190 MB whatever the board's size.
- **High's full-board view changes form.** Today High draws full detail at every distance. At
  20 km it would draw level 3. That is inside the pixel rule (a device pixel there is 4.3 m),
  and it is one of the stills the opener test compares.
- Programs: tiles use the existing material kit and add none. A tile form that needs a new
  program fails the bake's check.

#### After the spike: what was measured, and the rules it adds

The two tables above are the plan's estimates at the caps, for the worst camera. The spike
measured one camera per rung over downtown, on the Studio, with the square filled (M,
tile-spike, build g; `docs/log/tile-spike/data/rungs-g.jsonl` on its branch). "Held" is all
geometry in memory: tiles in view, the cache and the floor.

**Low** (tile budget 100 MB, 220 draws):

| Rung | Cut in the table above (worst camera) | Cut the spike drew | Tile geometry in view | Triangles in frame | Draws in frame | Geometry held | Heap peak / after GC |
|---|---|---|---:|---:|---:|---:|---:|
| 300 m | 4 at level 0 | 2 at level 0 | 8 MB | 0.22M | 52 | 112 MB | 206 / 199 MB |
| 1 km | 8: 6 at level 0, 2 at level 1 | 4 at level 0 | 17 MB | 0.44M | 100 | 74 MB | 199 / 199 |
| 3 km | 12: 6 at level 0, 3 at level 1, 3 at level 2 | **1 at level 3** | 2 MB | 0.08M | 44 | 82 MB | 199 / 199 |
| 10 km | 12 at levels 1–3 | 5: 1 at level 2, 4 at level 3 | 24 MB | 0.98M | 205 | 112 MB | 201 / 200 |
| Whole square | 1 at level 6 | 1 at level 6 | 14 MB | 0.52M | 54 | 112 MB | 201 / 201 |

**High** (tile budget 210 MB):

| Rung | Cut in the table above (worst camera) | Cut the spike drew | Tile geometry in view | Triangles in frame | Draws, day / night | Geometry held | Heap |
|---|---|---|---:|---:|---|---:|---:|
| 300 m | 4 at level 0 | 3 at level 0 | 19 MB | 0.77M | 83 / 98 | 187 MB | 252 MB |
| 1 km | 10 at level 0 | 5 at level 0 | 29 MB | 1.23M | 141 / 156 | 187 MB | 252 |
| 3 km | 29: 22 at level 0, 7 at level 1 | **11: 9 at level 0, 1 at level 1, 1 at level 2** | 103 MB | 4.13M | 332 / 349 | 237 MB | 253 |
| 10 km | 34 at levels 1–3 | 8: 4 at level 1, 4 at level 3 | 55 MB | 3.32M | 315 / 340 | 213 MB | 252 |
| Whole square | 4 at level 5 | 4 at level 5 | 14 MB | 0.41M | 81 / 103 | 213 MB | 253 |

On the routes Low's heap peaks at 216–293 MB and its geometry at 122–132 MB; High's geometry
reads 231–258 MB.

**Read these with three cautions.**

- **Every memory gate passed, for the cuts the spike drew.** At 300 m and 1 km those are the
  planned cuts for an ordinary camera. From 3 km out the draw budget cut the view short: Low
  at 3 km drew a single level 3 tile where the table has twelve tiles at levels 0–2, and High
  at 3 km drew 11 where it has 29. Memory at the planned cuts is untested until draws are
  merged in the bake.
- **One camera, on the Studio.** The A16 can't report heap, so Low's heap is a Studio figure.
- **High's textures were not measured for the tile world.** The harness still held today's
  board maps and post targets (772 MB). The tiles' own maps were 62 MB in view and 175–266 MB
  with the cache.

**The draw columns in the first two tables are superseded.** They assumed 12 draws for a
level 0 tile. The spike measured about 20, and a level 0 tile is a single leaf, so merging
across leaves can't lower that. Recomputed at 20 for level 0 (M), 12 for each tile above it
once the bake merges instances (E), and 20–30 for everything outside tiles, with 15–20 more
on High at night (M: the spike's frames read 17–40 over their tiles, and 15–25 more at
night), for the worst camera's cut:

| Rung | Low draws | High draws, day / night | Fits? |
|---|---:|---|---|
| 300 m | 100 | 110 / 125 | Yes |
| 1 km | 170 | 230 / 250 | Yes |
| Opening view | 210 | 270 / 290 | Yes |
| 3 km | 220 | **555 / 575** | Low: at the spike's 220 budget. **High: no; the ceilings are 475 and 495** |
| 10 km | 165 | 440 / 460 | High: within 35 of both ceilings |
| Show full board | 70 | 175 / 195 | Yes |
| Whole square | 40 | 80 / 100 | Yes |

What gives on High at 3 km: the draw budget holds the view to about 12 level 0 tiles with the
other 17 at level 1 (12 × 20 + 17 × 12 + 30 = 474 by day; 11 at night). That is the same dozen tiles the
geometry budget already allowed over dense ground (the first bullet under the High table), so
the far half of a 3 km desktop view is level 1 for two reasons now. Unmerged, as the spike
ran, a single level 2 tile costs 100 draws and the cut is coarser still: its 3 km view drew 9
tiles at level 0 and used 332–349. On Low the 3 km view sits at the budget the spike used
(220); nobody has set that number against the A16's frame rate (§6).

**Rules the spike adds** (its nine findings; all are adopted):

1. **The cache is what is left under the tile budget, with nothing on top.** Tiles in view
   plus cache are capped at the tier's tile budget, for geometry and for textures: 100 MB on
   Low and 210 MB on High. A tier's geometry total is therefore tile budget + floor +
   landmarks, and it sits there whenever the cache is warm: at most 160 MB on Low (usable
   165) and 275 MB on High (usable 275). The spike's "go" line of 250 MB for High was wrong
   and is withdrawn; its stop line of 275 stands and leaves High no room. With 15–40 MB of
   headroom on the cache, High reached 298 MB.
2. **An ancestor stays loaded only while it covers something**: while a tile under it is still
   loading or dissolving in. Level 5 is always loaded, so a cover always exists. Keeping every
   ancestor of the view was most of that 298 MB. The price is refetching: about 10% more
   bytes on a route.
3. **The in-flight limit must be a hard wait.** The spike reserved bytes but did not block,
   and the reservation peaked at 45 MB on Low and 49 MB on High against limits of 10 and 16.
   The heap rows passed anyway. Increment 2 enforces it.
4. **The floor is under 40 MB.** Geometry outside tiles reads 14–28 MB on Low and about 28 MB
   on High, and that still includes leftovers of today's board. The 40 MB target stands as an
   upper bound.
5. **Arrays must be released after upload on Low.** The same pan peaks at 233 MB with arrays
   released and 364 MB with them kept, which is over the 355 gate. The "borderline" case above
   is settled: kept arrays don't fit. Release is proven in Chrome on the Studio and the A16.
   **Safari is untested**, and a lost graphics context then has to reload its tiles, which
   took 2.8 s on the Studio and 10.4 s on the A16.
6. **Heap with release** is 201–206 MB after GC on Low for 122–132 MB of geometry, and does
   not grow across one load's five rungs. Growth over many cache turnovers was not isolated.
7. **Draws need merging across leaves in the bake** (§3.1). Until then the tile counts in the
   first two tables are not reachable from 3 km out.
8. **The material kit is keyed by the program a real frame links**, not by what
   `renderer.compile` reports, which never matched (759 misses). A draw into a 1×1 target with
   the lights on gives the right key, and tiles then add no program.
9. **Packs carry attribute meaning** (§3.1), and zero-length normals in today's draws are
   replaced in the bake.

**Still unproven after the spike:** memory at the planned cuts; K, on both tiers (the look
test did not reach it; §6); heap on a real phone; texture memory for a tile-only scene; and
everything on Safari.

**Spike thresholds** for these tables are in §6.

### 3.4 Things that cross tiles

One rule per kind of thing, applied by the bake. Nothing is joined or cut at run time.

| Thing | Rule |
|---|---|
| **Ground** | Heights come from one elevation grid with shared nodes on tile edges, so both sides agree exactly (today's `verifySeam` holds this). A coarser level's edge uses a subset of the finer level's nodes, and every tile has a short skirt, so two levels can meet without a crack |
| **Ground paint** (roads at grade, parks, lawns, water, land use) | Painted per tile from the same source shapes, so a park or a road continues across an edge with nothing to line up |
| **Buildings and houses** | Owned whole by the tile that holds their centre. They may overhang the edge. Never clipped |
| **Overhangs and what is in view** | Each tile's entry in the index carries the bounds of its *contents*, overhangs included, and a parent's bounds contain its children's. The view test in §3.2 uses those bounds, not the tile's square. So a bridge whose midpoint tile is off screen is still drawn when its end is in view, and its ground cut never shows without it |
| **Trees and planting** | Owned by the tile that holds the trunk |
| **Bridges, decks, viaducts, tunnel portals** | Each span is one object owned by the tile that holds its midpoint, overhang allowed. Ribbons split only at span joints. The bake carves the ground under a span in every tile it crosses, from the same span |
| **Rail and road centre lines** | A city-wide layer, always loaded, for the whole square. Trains and cars take their position and height from it, so a train never depends on which tiles are loaded. Track and road *geometry* (ballast, rails, lanes) is tile content |
| **Landmarks** | Their own layer with an index for the whole square: position, height, and files for a near, a far and a mass version. Each is chosen by its own size on screen, so a tower stays a real tower from far further than its tile stays at level 0. At levels 0–2 the tile leaves the landmark out; at levels 3 and up its mass is baked into the tile's skyline. The ground a landmark shapes is baked into the tiles under it. Landmarks keep today's 500 m batch cells and near and far versions (`materials/landmark-batch.ts`) |
| **Parks** | Ground paint, plus trees, plus paths for people, each by its own rule above. The park is whole whenever its tiles are on screen, and the budget always holds on-screen tiles at some level. No seam is moved by hand again |
| **Two levels side by side** | The switch distance is where the difference between the forms is a pixel or two, and the hand-over is the dissolve. Roads are paint on the coarser side and geometry on the finer at the same place. The spike's stills at each rung are the check that this reads as one surface |

### 3.5 People, cars and trains

**Truth first.** Trains, buses and the streetcar are never spawned. Their positions come from
the live feed or the timetable for the whole network, as today, and the card and the
scene-wide word (`Live`, `Timetable`, `Inferred`) don't depend on what is drawn. The camera
decides only which vehicles get a full model. Cars and people stay `illustrative`, as today.

Size on the A16 canvas decides the reach (C; the lens gives 1,780 px per unit of size over
distance):

| Thing | Size on the A16 at 300 m / 1 km / 3 km / 10 km | Drawn within (≥ 3 px) | Cap, Low / High | Where they come from |
|---|---|---|---|---|
| People (1.7 m) | 10 / 3 / 1 / 0.3 px | about 1 km of the eye | 150 / 300 (today's `PARK_CAP`) | Paths in the street pack of loaded level 0 tiles: sidewalks, park paths, platforms, trails |
| Cars (4.5 m) | 27 / 8 / 2.7 / 0.8 px | about 2.7 km | 72 / 180 (today's Connector plus arterial caps) | Lanes in loaded level 0 and 1 tiles |
| Buses | larger than cars | about 6 km | 64 (today's `MAX`), nearest the target first | Live fixes, city-wide |
| Train cars (23 m) | 137 / 41 / 14 / 4 px | about 14 km as models; past that a small marker of constant screen size riding the centre line | every train in service (the network bounds it) | Live or timetable, city-wide |

- **People and cars are placed by a rule, not kept in a list.** A person's place on a path is a
  function of the path, a slot number and the clock. Leaving and coming back shows the same
  crowd, and nothing needs remembering for tiles that aren't loaded. `park-people.ts` already
  works this way: one fixed mesh, a reach test, and even thinning over the cap (gate: 1 ms on
  the A16 at 150).
- **Per-frame work is bounded by the caps and the loaded tiles.** Traffic steps only the lanes
  of loaded tiles within reach, and never rebuilds because a tile arrived.
- **Past the reach they are simply not drawn.** At the 10 km rung a car is under a pixel.
- **Caps rise only by a measured A/B** on the A16, like any budget. The first reading is in:
  today's park people cost nothing measurable on the A16 at 500 m (M, §1).

### 3.6 Loading

| Target (E; the spike measures each) | Desktop (High) | A16 (Low) |
|---|---|---|
| First coloured frame, cold cache | ≤ 2.5 s | ≤ 5 s |
| Opening view settled at its final detail | ≤ 8 s | ≤ 15 s |
| A tile from coarse to fine, once the camera rests | ≤ 1 s | ≤ 3 s |
| A whole new view settled after a jump | ≤ 5 s | ≤ 10 s |
| Longest main-thread task after the first frame | ≤ 50 ms | ≤ 100 ms at 6× CPU throttle |
| Longest frame while panning at the 1 km rung, once its tiles are loaded | ≤ 33 ms | ≤ 50 ms (the bar #435 proposed) |
| Longest gap between frames on the device while tiles are arriving (a pan into new ground, a zoom or a jump) | ≤ 50 ms | ≤ 150 ms on the A16 itself |
| Bytes before the first coloured frame | ≤ 1.5 MB | ≤ 1.5 MB |

Today's figures for comparison (M; A16 from the coordinator's release 35 run, the rest from
stream-measure on the Studio, from local files):

| Today | Desktop tier | Phone tier at 6× | A16 itself |
|---|---:|---:|---:|
| Ready | 1.5 s | 6.9 s cold, 6.2 s warm | 9.6–10.6 s |
| Downtown built and renderer created / first frame (the `city:renderer` and `city:first-frame` marks; raw files, my reading) | 1.0 s / 1.3 s | 5.1 s / 6.6 s | 7.7 s / 9.4 s |
| Longest tasks before ready | 0.42 s | 2.4 s, 1.2 s, 1.0 s and 0.5 s | 2.8 s (terrain), 1.3 s (streets and freight), about 1 s twice |
| Last pinned area built | 5.8 s | 27.5 s | past 16.4 s (the last one in the trail) |
| Longest task or gap after ready | under 0.1 s | 177 ms at the home view; on the east walk 266–330 ms while loading, 109–126 ms in the walk | 0.6–1.5 s, settling to 320–380 ms |
| One east row alone, white to colour | 1.6–2.4 s | 2.2–3.6 s | not read |
| R16 alone | 3.8 s | 13.8 s | not read |

Sam reports most of a minute for a row; the task doesn't say on which device. §1 gives the
likely cause.

Two cautions come out of this table. **The 6× throttle under-reads the phone.** It reads 6.9 s
to ready where the A16 reads about 10 s, and at most 330 ms for the worst stall after ready, on the same east walk, where the
A16 reads 0.6–1.5 s. It slows JavaScript only, not the graphics card, so it can't show what an
upload or a compile costs on the phone. The network differs, so these are not ratios, and nobody has traced what the phone spends
the extra time on. Phone
targets here are judged on the A16, and the 6× run is for catching a regression between phone
runs. **Where the A16's 10 s goes** (M, coordinator, release 35's phase trail, median of six runs;
milliseconds from navigation):

| Phase reached | At | Step | Note |
|---|---:|---:|---|
| Page booted, City opened, data in | 1,720 | | 1.7 s before any building |
| Alignments | 2,100 | +380 | |
| **Terrain** | 5,100 | **+3,000** | one 2.8 s gap on the main thread |
| Sidewalks and trails | 5,250 | +150 | |
| **Streets and freight** | 6,600 | **+1,350** | a 1.3 s gap |
| Streetcar, MARTA, lights; renderer created | 7,650 | +1,050 | |
| City built | 8,650 | +1,000 | a gap of about 1 s |
| First frame | 9,400 | +750 | |
| Areas released; ready | 9,600–10,600 | +200–1,200 | another gap of about 1 s |

After ready, level-of-detail swaps and the pinned areas mounting (King at 12.1 s, the far
boards at 15.5 s, the north band at 15.7 s, Sweet Auburn at 16.4 s) make the gaps of
0.3–1.5 s.

So 4.3 s of the phone's 10 s is two stages, terrain and streets, built on the main thread
before any area work. The engine's own share is small: 1.7 s pass before building starts.
**That makes ≤ 5 s to a first coloured frame reachable, and says what reaches it:** taking
those two stages off the main thread brings today's 9.4 s to about 5 s with nothing else
changed (E), and packs for downtown's buildings take the next second. It also means the
first-colour win doesn't have to wait for the tile tree: §6 pulls it forward as increment 1b.

**The spike did not confirm the tile targets on the phone** (M, tile-spike, A16). From the
moment tiles start, the first tile from levels 0–4 showed after 7.3–9.5 s on the routes and
12.4–14.8 s at the two fixed cameras, and coarse to fine took 10–14 s at p95, against targets
of 5 s and 3 s and stops of 8 s. The cause was one Worker unpacking baked tiles in turn, at
1.4–3.3 s each, with 8–18 waiting. The relief from levels 5–6 draws sooner (0.8–2.0 s sooner
on the Studio at 6×), but its time on the A16 was not recorded, and neither was any time from
navigation without today's board being built first. So two rows of the table above are
restated for the phone, and neither has been met: **a coloured frame from the always-loaded
levels within 5 s of navigation**, and **the first level 0 tile in view within 3 s of the
camera coming to rest, nearest first, with the whole view settled within 10 s**. The second is
looser than the row it replaces, which asked for every tile within 3 s; with several tiles
to fill and seconds per tile on the phone, that was never going to hold. §6 says how each
gets tested.

How:

- **The first frame needs only levels 5 and 6** and the opening view's coarse tiles. Detail
  never holds up the first picture.
- **A Worker does the work.** It fetches the pack, inflates it and hands back typed arrays as
  transferables. For tiles built on the device (§4) the Worker also runs the builder. The main
  thread creates buffers and uploads them, at most about 4 ms of upload per frame.
- **Several tiles load at once, under one limit on bytes in flight** (§3.3). Fetches run in
  parallel, because compressed files are small. Inflating and building start only once the pack's
  inflated size has been reserved under that limit. Order: tiles needed by a link, a search or a followed
  vehicle; then by error on screen; then where the camera is heading (`ahead()` and
  `zoomAhead()` in today's scheduler).
- **No compiles while moving.** The tile kit's programs are warmed at boot, as `prewarm.ts`
  does today.
- **Only listed files are fetched**, from `tiles/index.json`, so a missing tile never reaches
  the Worker on the server.
- **Tile files are cached for good.** Today's data is served `max-age=0, must-revalidate` (M,
  stream-measure), so every file is checked with the host on every visit. Tile files
  are named by their content hash (§4), so a static `_headers` rule can mark them `immutable`. The ground files are also served uncompressed today (`.i16`), which
  packs fix by shipping `.gz`.

**Download to settle a cold view** (E, from the tile counts in §3.3, 0.1 MB for an ordinary
level 0 tile built on the device, 1–2 MB for a baked hand-built one, and 0.25 MB for a tile at
levels 1–4):

| Rung | Low, ordinary ground | Low, hand-built ground | High, ordinary | High, hand-built |
|---|---:|---:|---:|---:|
| 300 m and 1 km | 0.4–0.7 MB | 3–14 MB | 0.4–1 MB | 6–30 MB |
| 3 km | about 2 MB | 6–10 MB | about 3.5 MB | 20–40 MB |
| 10 km | about 3 MB | about 3 MB | about 8 MB | about 8 MB |
| Whole square | under 1.5 MB | under 1.5 MB | about 2 MB | about 2 MB |

The hand-built columns are the worst case over downtown and Midtown, where every tile in view
is a baked pack. They are the same order as today's whole-board download (about 18 MB), paid
only by a visitor who goes there. If the spike measures baked packs at the high end, hand-built
tiles get the same split as ordinary ones: a small source file for the generic part and a baked
file for the landmarks and decks.

### 3.7 The far look: white or colour

The white study model was Sam's choice for far views and for anything not yet loaded
(2026-11-27 and 2026-11-28). Today white means two things: "this is far away" and "this hasn't
loaded". The second is the one that reads as broken.

In the tile tree the two meanings separate, with one rule: **white is decided by distance
from the eye, never by which tile happens to be loaded.** Every pack, at every level, carries
a colour per building mass and a painted ground, so any tile can be drawn either way. A close
tile that is still waiting for its detail is drawn by its ancestor *in colour*, coarsely. Two
halves of a park at the same distance can differ in sharpness for a moment, but never in
white against colour. Where white begins is then a pure art choice, one switch at run time,
and costs no data either way.

| Option | Far views | What it means |
|---|---|---|
| **A. White past a distance** (recommended) | Ground further from the eye than the level 2 to 3 switch (about 8 km on a phone, 16 km on a desktop) draws as the white study model with ink, on both tiers. Nearer ground is always colour, whichever level is drawing it | Keeps Sam's choice for the full board. White begins as a band across the view, never as a patch beside colour. On High this changes today's full-board view, which is in colour |
| B. Colour at every level | White only in the opening | The whole square reads as a painted model. Needs the far colours to match the near ones (the lesson of `ce1aed44`) |
| C. White wherever full detail isn't loaded | As today's rows | Cheapest to make, but mid zoom shows white beside colour, which is what Sam has been seeing |

The spike renders A and B at every rung, day and night, so Sam can choose from pictures.

## 4. The pipeline: how `pnpm data` makes tiles

**One builder, two hosts.** `buildTile(source) → pack` is today's builder code (ground,
generic buildings, houses, trees, road kit, landmarks), arranged to take one tile's source
data plus a margin and return packed buffers. It runs in Node during `pnpm data`, and the same
code can run in a Web Worker on the device.

**What is proven and what isn't.** The white placeholder bake already builds 12 of today's
areas in Node, landmarks included, and the sliced-build tests build downtown's ground there
(`placeholder.node.ts`, `terrain/sliced-build.test.ts`). Downtown's own buildings and
landmarks have never been built outside a browser: the placeholder bake skips downtown, and
landmark facades and signs are drawn on a canvas. So the spike must build its downtown sample
headless (§6). There is a fallback that always works: the bake opens today's City in headless
Chrome, as `perf-run.mjs` does, lets it build, and exports the buffers it made. That is slower
and only suits hand-built areas, which is where it would be needed.

**Ground maps.** Every tile has a painted ground map (§3.1). Today each board's map is painted
on a 2D canvas on the main thread (`terrain/ground-map.ts`), and Node has no canvas. In the
tile tree:

- Levels 0 and 1 are painted on the device, in the Worker, on an `OffscreenCanvas`, from the
  road and land-use shapes that are already in the pack. No extra file. Where a browser has no
  canvas in Workers, the page paints it in slices, as today.
- Levels 2 to 6 ship the map as a small image inside the pack (at most about 150 KB each; E),
  because the shapes for 10 km² and more are heavier than the picture. The bake needs a canvas
  for that: a Node canvas package as a new dev dependency, or the headless Chrome step above.
  The spike picks one and checks its output against the browser's.
- Either way the map stays inside the tile's own pack, so the file count in the table below
  doesn't change.

**Stages** (`pnpm data:tiles`, run by `pnpm data`):

1. **Sources for the square.** Overture buildings, OpenStreetMap roads, rail and land use, the
   elevation grid, canopy, traffic volumes. All are open data the pipeline already uses for
   today's board. No paid feed.
2. **Hand-built areas.** The bake builds today's areas with their own code, all joined, as
   City does after everything has mounted. A cutter then assigns every mesh to a tile by the
   rules in §3.4 and writes level 0 packs. Landmarks go to the landmark layer.
3. **Ordinary tiles.** The generic builders run per tile, seeded by the tile's index, on
   source data for the tile plus a margin, so the result at an edge is the same from both
   sides.
4. **Coarser levels.** Each level is made from the one below by the far-form functions City
   already has (house blocks, far-board boxes, canopy masses, decimated ground), then the
   painted relief for levels 5–6. Colours come from the level 0 functions.
5. **Checks.** Per-tile caps (§3.1), no new programs, edge agreement, road lint, and a
   contract test that holds `tiles/index.json` to `web/src/model/types.ts`.
6. **Index.** `tiles/index.json` lists every tile: bounds, height range, files with bytes and
   hash, and its measured cost per tier, which the run-time budget reads.

**Only changed tiles rebuild.** A tile's pack is a function of its source data and the builder
code's hash (the ground bake's hash of builder sources already works this way,
`web/ground-bake-code.ts`). The first full bake is long: today's browser build costs about
0.26 s per km² at 1×, and up to 1.8 s for heavy highway ground (M, v1 §3), so the square is
roughly 5–40 minutes of single-thread work for level 0 (E), and it parallelises by tile. CI
doesn't bake the square. It runs the contract tests on a small fixture set, as it does today
with cached data.

**Baked or built on the device?** Download size decides, per tile:

| | Baked pack | Built in a Worker from source |
|---|---|---|
| File holds | Finished buffers | Footprints, heights, tree points, road shapes, ground heights |
| Size per level 0 tile on the wire | 1–2 MB on Low, more on High (E) | about 0.1 MB: today's rows are 0.14–0.17 MB/km² as served, e.g. east S5 is 115 KB of context and 110 KB of ground for 1.36 km² (M, stream-measure `wire.tsv`, live release 35; all 25 boards are 5.6 MB on the wire in 80 files for 36 km², 155 KB per km²) |
| Device work | Inflate and upload | The builder, off the main thread: about 0.2 s per tile at 1× (E, from 0.26 s/km²) |
| Use for | Hand-built areas, landmarks, and every level above 0 | Ordinary level 0 tiles across the square |

Baking all 1,936 level 0 tiles for both tiers would be several GB to host and 5–10 MB to
visit one neighbourhood on a phone (E). So the plan is: **levels 1–6 everywhere and level 0 for
hand-built areas are baked; ordinary level 0 tiles are built in a Worker**, unless the spike
measures real packs small enough to bake everything (threshold in §6). Either way the page
receives the same pack.

**After the spike** (M, tile-spike): real level 0 packs are 0.41–3.99 MB gz on Low (tower
1.15, house 1.86, mixed 0.41, landmark 3.99, park 1.04). That is the high end of this
section's estimate, and it lands on this plan's own route, not only on the "bake everything"
option: baked packs are what the table above assigns to hand-built areas, and what increment 3
assigns to the east rows, so they are the route for everything that exists today. The cost,
as the spike ran it on the phone tier: 31 MB fetched at start and 11 MB for one 1 km view,
against 5.6 MB for all 25 of today's boards and this plan's own target of 1.5 MB before the
first coloured frame (§3.6). High's 3 km view fetched 54 MB. The A16's unpacking times (§6)
are for the same route, slowed by a single Worker and by merges a real bake does ahead.
Building from source in a Worker, which this section keeps for ordinary ground outside today's
board, has no phone reading at all. Increment 0b benches both. If building from source works
in a Worker for the generic builders, the east rows move to it and increment 3 changes; the
hand-built areas can't, so their packs have to get smaller or arrive in pieces, and that is
unsolved. Two other results: downtown does not build in Node, because landmarks and the
ground map create canvases, so hand-built areas bake through headless Chrome (about 110 s to
build the board, then about 3 s per form). And the ground map painted in a Worker matches the
page pixel for pixel in Chrome, at 18 ms a leaf on the Studio and 333 ms on the A16; Safari is
untested.

**Hosting** (Cloudflare free plan: 20,000 files per version, 25 MiB per file, static assets
free and unmetered; #435 §2):

| | Count or size (E) |
|---|---:|
| Tiles | 2,591 |
| Files: level 0 at up to 3 per tile (Low, High, street pack), others at 2 | about 7,100 |
| Landmark files and today's other assets | about 1,000 |
| **Total files** | **about 8,100 of 20,000** (the bake fails at 17,000, which leaves room for the previous release's changed tiles) |
| Largest file | under 5 MB (limit 25 MiB) |
| Hosted bytes, with ordinary level 0 built on the device | about 0.8 GB |
| Opening view download to settle | 8–12 MB (today about 18 MB; M, v1 §3) |

No documented cap on total asset bytes was found in #435's check; that is a risk (§7). Nothing
here runs on the server per visitor, and `run_worker_first` stays `/api/*` only.

**Deploy.** Any change to tiles needs `pnpm data`, a rebuild of `web/dist` and a redeploy, and
its PR says so.

**Rebakes and open tabs.** Tile files are named by the hash of their contents, and each
release has its own index. A rebake then adds files only for the tiles that changed. A tab
opened on the last release keeps working because the files its index names are still there:
the deploy keeps every file named by the current index or the one before it, and prunes older
ones. A tab older than that can ask for a file that is gone. That request misses, reaches the
Worker and counts against the daily limit, so the page treats the first miss as "the city has
been updated": it stops asking for tiles from its old index, keeps drawing what it has, and
shows the existing reload notice.

## 5. What is reused and what is retired

**Reused as it is:**

- All the art: landmark builders, the materials library, the road kit, vehicle models, trees,
  generic buildings and houses. They move to run at bake time (or in the Worker); the look
  doesn't change.
- The far forms that become levels 1, 3 and 4: `city/house-lod.ts` blocks, `city/far-board.ts`
  boxes, far and very-far ground in `terrain/model.ts`, `trees/far-canopy.ts`, landmark near
  and far cells, and the white placeholder's format, bake and reader.
- The stipple dissolve and the white opening.
- The packing work of #575 and #837–#842 (Int16 positions, byte normals and colours).
- The bake runner (`vite.bake.config.ts`), `.gz` with `DecompressionStream`, and the builder
  hash for staleness.
- From `city/stream/`: `ahead()` and `zoomAhead()`, the priority order, and the fog-edge
  geometry. From `park-people.ts`: the fixed mesh, reach test and thinning. From
  `road-traffic.ts`: the cap model.
- The 800 m lattice from #435, which the house tiles already use.
- The harness: `perf-run.mjs` with `&peak=1`, `perf-budget.json`, the blink and pixel-compare
  scripts, `audit:ground`, road lint, the perf lock.

**Retired from the run time** (some of it lives on inside the bake):

- `SquareMosaic`'s load rules, `StreamCity`, `Residency` and its full, far and white tiers,
  `east-view.ts`, the one-east-row rule, evict-then-build, the 5 km in-view rule, and the
  special cases for R16, row 1 and Show full board.
- Run-time seam work: opening and closing joins, the kept seam snapshot, seam buildings, the
  ground-map join, `healEastSeam`, extending and retracting the North Line and the freight
  edge, and rebuilding traffic on every mount.
- Boards and rows as load units: the tables in `square-board/sections.ts`, `PARK_BOARDS`, and
  the branches on a board's id (19 comparisons against `'r16'` alone today). The bake still uses them.
- Area builds on the main thread: `BuildTurns` and the slicing of area builds.
- Per-board white files (`board.bin.gz`, `south.bin.gz`, `east.bin.gz`) and per-board ground
  maps sized by a board's bounds.
- The parked ground bake for brookwood-south.
- Perf entries tied to rows (`low-east-walk`, `low-row1-*`, `low-r16-*`). Rung entries replace
  them.

## 6. Increments

Each ships on its own and leaves City working. Sizes are agent-hours (E).

**Order after the spike:** 0 (done) → **0b** (close the spike's open rows) with **1b**
(start-up) beside it → 1 → 2 → 3 → 4, with 5 beside 2–4 and 6 after. The numbers are kept so
earlier references still point at the right step. 1b moves to the front because it is the
only step that attacks the phone's measured problem (4.3 s of its 10 s start) without
depending on any row the spike tripped.

### 0. The spike (20–30 h; no product code, nothing merges to `main` except its report)

**Question:** does the tile tree hold the Low and High gates at every rung with the whole
square filled, and does it look right?

**Build**, on a branch that is thrown away:

1. **Cut real tiles.** Build today's whole board and the east rows headless (in Node; in
   headless Chrome where a builder needs a canvas) and cut the result into 800 m tiles with the
   §3.4 rules: about 55 tiles. Write them as packs, with a street pack each. Five of them are
   the samples for step 3: a tower tile (Midtown central), a house tile (east S5), a mixed tile
   (row 1), a landmark-dense tile (downtown) and a park tile (Piedmont or Historic Fourth
   Ward). The rest stay in their true places, so the opening views can be compared with
   today's.
2. **Make the coarser levels** from City's existing far forms: house blocks and far ground for
   level 1, far-board boxes for levels 2–3, the white placeholder's masses for level 4, and a
   painted relief for levels 5–6. Rough is fine.
3. **Fill the square.** Give each of the other tiles, about 1,880 of them, one of the samples
   by a seeded choice (mostly houses, some mixed, few towers), moved into place. Each loaded tile gets **its own
   copy** of the buffers. Sharing them would hide the memory cost the spike exists to measure.
4. **A minimal run time** behind a dev-only switch: the selection of §3.2 with its budget, a
   Worker loader, upload per frame, release after upload, and the dissolve. Today's board is
   not mounted. A second mode keeps it mounted with the tree around it, to price the migration.
5. **Agents at their caps:** people on made-up paths and cars on made-up lanes placed by the
   §3.5 rules, with the real train network on top.
6. **Camera:** raise the maximum orbit to frame the square, fitted to its four corners (about
   110 km on a desktop, about 225 km on the A16 canvas; C), with the far plane out to the
   square's far corner and the near plane scaled to the distance (§3.2).

**Measure**, Low (A16 canvas at 6×, then the A16 itself through the coordinator) and High, by
day and at 22:00, at each of the five rungs and on two routes (a 10 km pan at the 1 km rung,
and a zoom from 300 m to the whole square and back):

- geometry, live heap peak and heap after GC, textures, triangles, draws, programs. Heap
  comes from the Studio or from DevTools attached to the phone: Android Chrome's own heap
  figure reads a flat 10 MB on the A16 (M, coordinator);
- frame rate on the device, the longest task and the longest frame;
- on the A16 itself, by the coordinator's release 35 method (six runs of a walk): the time to
  the first coloured frame and to ready, and the worst gaps between frames after it, on the
  pan route and on release 35's east walk so the two can be compared;
- time to the first coloured frame, time for a tile to go coarse to fine, time to settle;
- the phase trail of the start, from navigation to the first coloured frame, at 6× and on
  the A16, laid beside release 35's (§3.6: terrain 3.0 s, streets and freight 1.35 s);
- heap with tile arrays kept and with them released, since the targets only just hold with
  them kept (§3.3), and heap across the whole of each route, to see whether the 3–4 MB that
  fourteen mount cycles of one row leave behind today (§9) grows faster as many tiles turn
  over in the cache;
- bytes fetched per rung, and the gz size of each sample pack;
- stills at every rung, day and night, in looks A and B (§3.7);
- **the opener test:** stills at today's three opening shots and at Show full board, on both
  tiers, day and night, from the same cameras as release 35, laid side by side and
  pixel-compared with the grade pass off.

| The plan goes ahead if | The plan stops and changes if |
|---|---|
| **The opener test:** at the three opening shots and Show full board, the built board shows no difference from release 35 that the coordinator can see in a blink comparison, on both tiers | A difference shows at K = 1.25 on Low or 2.5 on High. Then K rises or the level 1 and 2 forms keep more, the tables in §3.3 are redone at the K that passes, and the plan goes ahead only if those still fit |
| Low live heap peak ≤ 300 MB at every rung and on both routes | It passes 330 MB (the gate is 355) |
| Low geometry ≤ 150 MB without the cache | It passes 165 MB |
| Low triangles ≤ 1.5M, and on the A16 the frame rate at release 35's two cameras (the east walk, 78–86 fps; the downtown park view at 500 m, 56–57 fps), over the real tiles cut from today's board, is within 10% of release 35 | It is more than 25% under release 35 at either camera, or under 30 fps at any rung |
| High draws at night ≤ 470 at every rung | They pass 495 |
| High geometry ≤ 250 MB and textures ≤ 750 MB | Geometry passes 275 MB or textures 890 MB |
| No new programs | Any |
| Longest task ≤ 100 ms at 6× on both routes | A task passes 250 ms |
| On the A16 itself, the worst gap between frames is ≤ 150 ms on the pan route and on release 35's east walk, run over the same ground | It passes 400 ms. Release 35 reads 320–380 ms once settled and 0.6–1.5 s at worst on the east walk |
| The first coloured frame on the A16 comes in ≤ 5 s | It takes more than 8 s. Then the spike reports what the engine's own start costs with no tile at all, and the target is reset from that. Release 35 is ready at about 10 s |
| A tile goes coarse to fine in ≤ 3 s on the A16 | It takes more than 8 s |
| Release after upload works on Safari and Chrome, and a lost context recovers | It can't be done; then heap is re-budgeted with arrays kept |
| Level 0 sample packs are ≤ 0.4 MB gz on Low: bake everything | Larger: ordinary level 0 tiles are built in a Worker (§4), and the spike times that build on the A16 |
| Downtown's sample builds headless in Node | It needs a browser. Then hand-built areas bake through headless Chrome (§4), and the spike reports how long that takes |
| The ground map paints in a Worker in Chrome and Safari, and the bake's canvas matches the browser's | It doesn't. Then maps are painted on the page in slices as today, and the long-task row above is re-measured with that |

**What the spike doesn't prove:** real variety (the airport, Spaghetti Junction), how real
roads look where two levels meet, landmark far versions, the bake's running time, and live
MARTA. Those belong to increments 1–3.

**Output:** `docs/handoffs/tile-spike.md` with the tables above filled in, the stills, and a
revised §3.3.

#### What the spike found (2026-12-08)

Report: `docs/handoffs/tile-spike.md` on `samsolomon/tile-spike` at `ec556112f`, with stills
and raw data under `docs/log/tile-spike/`. The spike's run time is frozen at `f0176c987`.
A16 runs were made by the coordinator.

**Rows that passed** (Studio; Low at 6×): Low heap peak 199–206 MB at the rungs and 216–293
on the routes (go ≤ 300); Low geometry 74–112 MB with the cache (go ≤ 150); Low triangles
≤ 0.98M; High night draws ≤ 349 (go ≤ 470); High geometry 180–237 at the rungs and 231–258 on
the routes (stop 275); no new programs, within one at the full-board view; longest task
0–79 ms at 6×; release after upload and a lost context in Chrome; the ground map in a Worker
in Chrome. §3.3 gives the cautions: these hold for the cuts the spike drew.

**Rows that tripped or were never really tested.** The last column is what Sam accepts
unproven if real building starts before the row is read properly.

| Row | Result | Is it a clean reading? | Where it can be read properly | Waived if building starts now |
|---|---|---|---|---|
| **Opener test** (the look at the three opening shots and Show full board) | **Stop on Low:** 33–48% of pixels differ by day, 8–13% at night. High's close shots 2–6% by day, 14–16% at night; High's full board 89% | No. At the BofA shot the cut used 40 of 220 draws and 4 of 100 MB, and a rerun at K = 2.5 gave the same cut, so neither the budget nor K was the limit. The likely causes are in the spike: its selection treats tiles past the fog distance as off screen, and its level 3 ground is dark. The baseline was this branch without tiles, not the live release 35 bundle | 0b, cheaply | **Yes: whether the phone's opening view can match today's at any K that fits the budget.** This is the plan's main look claim |
| **A16 first coloured frame** | **Stop:** 7.3–14.8 s from tile start to the first tile of levels 0–4 (stop 8 s); 17.9–25.5 s from navigation | Partly. The time from navigation includes building today's board for its materials, which is harness. The first frame from levels 5–6 was not recorded on the A16 | Tile-side queueing: 0b. From navigation: only with a material kit that doesn't need today's board built, which is increment 1 | **Yes: that a phone shows colour within 5 s** |
| **A16 coarse to fine** | **Stop:** p95 11.9–13.9 s at the cameras, 9.6–10.2 s on the zoom, 1.8–3.1 s on the pan (stop 8 s) | Yes for what it ran: one Worker unpacking baked tiles in turn at 1.4–3.3 s each, 8–18 queued. That figure mixes single level 0 packs with coarse tiles the harness merged from leaves at run time, which a real bake does ahead | 0b (the route bench below) | **Yes: that detail fills in within seconds on a phone**, which is the complaint this plan started from |
| **A16 frame rate at release 35's cameras** | **Stop on the east walk:** 61.9 fps against 85.2, which is 73%. Park camera 74 against 52 | No, in either direction. On the walk tiles drew 35–43k triangles against today's 998k, and at the park 626k against 2.0M. So tiles ran slower while drawing a twentieth of the scene, with regular spikes (p95 33 ms against 22) that a profile did not attribute; and the park camera's gain is not a pass. Steady frames were equal (p50 11.1 ms both) | Partly in 0b (east rows exported, triangle counts matched, forced uploads off). Fully only with a production loader: increment 2's gate | **Yes: that tiles cost no frame rate on the phone. The one sign there is points the wrong way** |
| **A16 worst gap after first colour** | **At or over the stop** with tiles starting early: pan 289–455 ms, zoom 422–600, east walk 356–422 (stop 400). With a late start the pan reads 111–122 | No. Most of it is today's board still mounting under the route. One build also had a single 3.1–3.5 s gap before colour, which fits tile programs compiling at first upload; production would prewarm | Increment 2's gate, where no board mounts underneath | **Yes: that tiles end the 0.6–1.5 s stalls** |
| Safari | Not tested: release after upload, the Worker ground map, a lost context | — | 0b, with an iPhone or a Mac | **Yes, and release after upload is now required on Low** (§3.3) |
| Memory at the planned cuts | Not tested from 3 km out (§3.3) | — | 0b, once the bake merges draws | Yes: the budget tables beyond 1 km |
| Heap on a phone | Not measurable on the A16 from the page | — | DevTools attached to the phone, any step | Yes: Low heap is a Studio figure |
| Texture memory of a tile-only scene | Not measurable in the harness | — | Increment 2 | Yes, on High |
| Level 0 packs ≤ 0.4 MB gz | Larger: 0.41–3.99 MB | Yes | The route bench in 0b | **Yes: the download. Everything that exists today is baked in this plan, so a phone's start is tens of MB where today's whole board is 5.6 MB** |
| Downtown builds in Node | Needs a browser | Yes | — | No: the bake uses headless Chrome (§4) |

**The level 0 route is open.** The spike ran baked packs for every tile. That is this plan's
own route for everything that exists today: §4 bakes level 0 for hand-built areas, and
increment 3 bakes the east rows. So the size row and the timing rows bear on increments 3 and
4 directly. What is confounded is only how slow: one Worker, and coarse tiles merged at run
time.

| Route | A phone downloads | Measured | Not measured |
|---|---|---|---|
| **A. Baked packs** (the spike; this plan for hand-built areas and the east rows) | 0.41–3.99 MB gz a tile on Low. The spike's phone-tier start fetched 31 MB, and one 1 km view 11 MB. All 25 of today's boards are 5.6 MB | Unpack in one Worker: p95 0.17–0.33 s on the Studio, 1.4–3.3 s on the A16, mixed with run-time merges | A single pre-merged pack on its own on the A16; two Workers; nearest tile first; a pack split by quarter |
| **B. Built from source in a Worker** (this plan for ordinary ground outside today's board) | about 0.1 MB a tile | On the Studio's main thread at 6×, the section build of an east row is 0.56–0.93 s, about 0.3–0.45 s a tile; R16 is about 2 s a tile (M, stream-measure). The ground map paints in a Worker in 333 ms a leaf on the A16 | Any time on the A16; whether the generic builders run in a Worker at all. Downtown's don't: they need a document |

Either route can hand over a tile one 400 m quarter at a time, nearest first, which is what
the first-tile target needs. If route B works for the generic builders, the east rows should
move to it, which changes increment 3. The hand-built areas have only route A, so their
download is a cost of this plan as written, and Sam's to weigh (§8).

**Recommendation:** run 0b before any tile-tree building, and start 1b now. 0b costs less
than half of increments 1–2, and three of the rows it reads decide their design: K sets every
budget, the route sets the loader and the bake, and merged draws set the tables. The rows 0b
can't read are written into the gates of increments 1 and 2 below, each with a stop.

### 0b. Close the spike's open rows (20–30 h; same throwaway branch; no product code)

1. **The look, in two parts, and K.** First fix what the spike's report suspects (tiles past
   the fog distance counted as off screen; the dark level 3 ground), and pre-merge levels 1–2
   in the spike's bake, with instances merged across leaves and no glow at levels 2–5.
   - **Part one, the re-cut:** every tile in view forced to level 0, against the live release
     35 bundle, at the three opening shots. This is the difference re-packing makes on its
     own; the spike's desktop shots, which were all level 0, read 2–6% by day and 14–16% at
     night. There is no pass line yet: the stills go to Sam, who sets the threshold (§8,
     item 4).
   - **Part two, K:** tiles at K against the all-level-0 stills from part one, blink-compared.
     Raise K from 1.25 on Low and 2.5 on High until no difference shows, and read what that K
     costs in tiles, memory and draws.
   - Show full board is compared only inside today's footprint; outside it the square is
     meant to differ.
   - Go: a K passes part two on each tier with the §3.3 gates still holding.
   - **Stop: none does. Then the K sweep goes to Sam as it is (what shows at each K and what
     each costs) and nothing is built until he has seen it.**
   - Also from this step: clean stills at every rung in looks A and B for §8, and memory at
     the planned cuts at 3 km and 10 km.
2. **The level 0 route, on the A16.** One page that does nothing but load the five sample
   tiles by route A (one pre-merged pack each; one Worker and two; nearest first; whole and by
   quarter) and by route B (the east S5 and row 1 builders run in a Worker from today's
   `context.json`), six runs each, reporting time per tile, time to the first tile and bytes.
   Porting the builders to a Worker is new work: it is time-boxed to 6 h, and "they don't run
   in a Worker without a document" is a result to report, not a reason to keep going.
   - Go: a route gives the first tile within 3 s and all five within 10 s.
   - Stop: neither does. Then the options are level 0 by quarter only, or level 1 carrying
     the phone at 1 km with level 0 kept for closer views; each needs §3.3 redone, and the
     choice goes to Sam with the bench.
3. **Frame rate like for like.** Export the east rows, so the walk's tiles are real. Match
   triangle counts within 20% of today's at the same cameras, and say why the spike's scene
   was thinner. Run the walk with the forced uploads off to see whether the spikes go.
   - Go: within 10% of the same build without tiles. Stop: more than 25% under with matched
     triangles and the cause not found.
4. **The first frame from levels 5–6 on the A16**, from the moment tiles start.
5. **Safari:** release after upload, the Worker ground map and a lost context, on the
   coordinator's iPhone 15 Pro, which ran v2's phone tests, or on a Mac.

**What 0b cannot read**, and where it goes instead: the time from navigation to colour
without today's board (increment 1's gate), and stalls and frame rate with a production
loader over real tiles (increment 2's gate).

### 1. The whole square at far zoom (25–35 h)

The pack format, the cutter, the reader, `tiles/index.json` and its contract test. Bake levels
3–6 for all 1,239 km² from open data. City draws them outside today's board, in place of the
studio table and the white strip, and the camera can pull back to the whole square.

- **Sam sees:** the whole city from far out; nothing empty anywhere.
- **Low:** levels 5–6 only, at most 3 MB of geometry and 3 MB of heap (E). The `low` gate runs
  the Centennial shot and lets geometry reach 185 MB (190 less its 5 MB reserve). That shot
  read 163.4 MB at the phone viewport and 169.1 MB at the A16 viewport on 2026-12-04 (M, east
  plan §3). The note in `perf-budget.json` still says 184.6 MB, from before the packing work,
  so the increment's first job is to re-measure it. If the shot has less than 3 MB of room
  under 185, Low loads levels 5–6 only once the camera pulls back past today's board, where
  `low-board` reads 141.5 MB (M). Until today's board is gone (increment 4), the board itself
  and the studio table are what Low draws at the opening view, so nothing is empty either way.
- **High:** levels 3–4 as well, at most 20 MB (E), inside the room High has at the opening
  views (253–263 of 300 MB; M, east plan §3).
- **From the spike:** the bake runs hand-built areas through headless Chrome (§4). The pack
  format records what each attribute means (§3.3, rule 9). The material kit is made from the
  material library directly and keyed by the programs a real frame links (rule 8), so tiles
  can draw without today's board being built first.
- **Gate carried over from the spike, on the A16:** with a dev-only switch that starts City
  on the kit and levels 5–6 alone, a coloured frame within 5 s of navigation. **Stop: more
  than 8 s.** Then the engine's own start is the cost, tiles can't shorten it, and start-up
  gets its own step before increment 2.
- **Needs:** `pnpm data`, a rebuild and a redeploy.

### 1b. Start-up: downtown's terrain and streets leave the main thread (15–25 h, E; first, beside 0b)

The phone's trail (§3.6) names two stages that cost 4.3 s of its 10 s before the first frame:
terrain (3.0 s) and streets and freight (1.35 s). This step produces both ahead of time, in
the bake where they depend only on data, or in a Worker where they don't, and the page
uploads the result. They are written by today's `data:bake`, beside the ground bake it already makes, so this step
needs nothing from the tile tree and can go first. When downtown moves into tiles (increment
4), the cutter takes the same baked ground and street layer as its source.

- **Sam sees:** the phone shows the city about four seconds sooner.
- **Gate, on the A16:** first frame at 6 s or less (it is 9.4 s), and no gap over 1 s before
  ready (there are four).
- **Risk:** downtown's landmark builders read ground heights while they build, so the baked
  ground must give the heights the run-time build gave. `data:bake` already ties its ground
  bake to the terrain module by hash; a pixel comparison at the openers is the check.
- **Needs:** `pnpm data` with `data:bake`, a rebuild and a redeploy.

### 2. Tile selection and loading; coloured neighbours (30–40 h)

The run time of §3.2 and §3.6 for real, drawing tiles around today's board, which stays
mounted. Levels 1–2 are baked for the east strip and a ring around the board. Rows that aren't
the loaded one draw as coloured tiles in place of white.

- **Sam sees:** stepping away from an east row drops it to a simpler coloured form. The park's
  two halves are both in colour.
- **Low:** level 2 tiles only, replacing the white strip like for like. The strip's white is
  2.3 MB today (M); its level 2 tiles may use at most 5 MB (E), and the east walk's gates stay
  as they are (geometry 190, heap peak 355). Level 1 neighbours don't fit on a phone until
  increment 3 gives memory back. One east row at full detail at a time is still true on Low.
- **High:** levels 1–2, inside the room increment 1 left.
- **From the spike, built in:** the level 0 route 0b chose; the in-flight limit as a hard
  wait, the ancestor rule and the cache rule (§3.3, rules 1–3); tiles requested nearest first,
  coarse levels before fine; tile programs prewarmed through `core/prewarm.ts` so nothing
  compiles at first upload; levels 1–2 baked with instances merged across leaves.
- **Gates carried over from the spike, on the A16, over real east-row tiles with no board
  mounting underneath:**

  | Gate | Go | Stop |
  |---|---|---|
  | Worst gap between frames after first colour, east walk and pan | ≤ 150 ms | > 400 ms |
  | Frame rate against the same build without tiles, triangle counts within 20% | within 10% | more than 25% under |
  | First level 0 tile in view after the camera rests; whole view settled | ≤ 3 s; ≤ 10 s | first tile > 8 s |
  | Tile ground maps on High, in view plus cache | inside the texture budget | over it |

  **If a stop trips, the tile run time does not ship.** Today's rows stay as they are, the
  far levels from increment 1 and the start-up gain from 1b are kept, and this plan is
  rewritten from what tripped.

### 3. The north end becomes packs: the east rows, R16, row 1 and three of today's rows (45–65 h)

The bake builds the east rows, R16 and row 1, **and Brookwood Station, Brookwood South and
Midtown upper**, and cuts them into level 0 tiles. They load as packs through the Worker and
stop being mounted by `SquareMosaic`. The one-row rule, `east-view.ts` and the evictions go.

- **Why three of today's rows are in this step:** converting only the rows that can already
  unload would make them load faster, and a phone would still have room for one. R16,
  which is the size of one of today's Midtown rows, adds 61.5 MB of heap on Low when it mounts
  (about 46 MB its own, the rest house geometry that appears on the Brookwood rows with it),
  and takes the live peak to 377 MB (M, stream-measure). The three
  rows named here hold 35.9 MB of geometry and 81.6 MB of heap on Low, and 72.5 MB and
  107.5 MB on High (M, leave-out boots: 285 MB of Low heap with all twelve areas, 204 MB
  without these three). Whatever of that a level 1 or 2 form doesn't need comes back when
  they are far or off screen. That is the room for several rows at full detail (a dense east
  row is 18–23 MB of Low heap; M) and for level 1 neighbours on a phone.
- **Sam sees:** rows fill in within seconds, several at once, on a phone too.
- **Low gate:** the east walk's heap peak falls to 320 MB or less (it is 354), with at least
  three east rows at full detail in view at once.
- **Look gate:** a pixel comparison of each converted row against today's run-time build, day
  and night, and the opener test again, because the Brookwood rows are in the Midtown openers.
- **The edge between the two systems** sits on one existing row edge at a time (here the south
  edge of Midtown upper). The run-time side builds its edge as if its neighbour were mounted,
  since the tile beside it was baked from the joined board.

### 4. The rest of today's board becomes packs, one section at a time (50–80 h)

Midtown central and south, the bands and corners, King and Sweet Auburn, and downtown last.
Each section ships on its own with the same two gates, and each one lowers the phone's fixed
cost by about its own size. When downtown has moved, `SquareMosaic` and `city/stream/` are
deleted.

- **This is the riskiest step** (§7). It is ordered so the simpler sections teach the cutter
  before downtown's landmarks, decks and undercroft need it.
- **Sam sees:** nothing at the opening view, by design. Memory headroom, faster loading, and
  no long tasks.
- **Low at the end:** the budgets of §3.3.

### 5. People and cars around the camera (15–20 h; can run beside 2–4)

The placement rules of §3.5 over whatever is loaded: people on every loaded sidewalk and path,
not only the 21 listed boards, and traffic that no longer rebuilds on a mount.

- **Sam sees:** people wherever he zooms in.

### 6. Filling the square (per wave)

Level 0–2 tiles for new ground come from the pipeline with no run-time code: data, plus any
landmarks. Waves in the order Sam chooses (§8). The Worker builder ships with the first wave if
the spike said to build on the device.

**Order.** 0 first, and nothing else starts until it reports. Then 1 and 5 can run together,
then 2, 3, 4. Increment 6 can begin after 3 for ground beyond today's board: phones have the
room increment 3 freed, and get the rest after 4.

**Owners.** One integration owner for increments 1–4 (the tile run time and the cutter), one
for the bake and pipeline, one for agents (5). The spike's owner should be the tile owner.

## 7. Risks

- **Moving the hand-built board into packs (increment 4).** Several systems read built meshes
  at run time: night windows, far-form draw ranges, ghost overlays that borrow programs,
  traffic lanes taken from deck geometry, ground height sampling, picking, follow bounds. Each
  must be turned into data in the pack. An audit of every reader comes first, section by
  section, and the pixel comparison is the gate.
- **Seasons, night and weather on fixed buffers.** A pack can't be recoloured on the CPU once
  its arrays are released. Night already works by attributes and uniforms. Season colours for
  trees must come from a palette at draw time, without adding a program. If they can't, tree
  buffers keep their arrays, and the heap budget carries them.
- **The look where two levels meet.** A pixel-or-two rule is sound in principle, and City's
  ink lines and flat colours are less forgiving than a photo-real scene. The spike's stills
  and a blink test at each switch are the check. If a switch shows, its K rises and the budget
  pays.
- **New forms at levels 2, 5 and 6.** They are art, not just data. Sam should see them early.
- **The 6× throttle is not the phone.** It may under-read the time to ready (§3.6; the two
  readings are from different releases and networks), and it can't
  show a stall from an upload or a collection on the phone's own graphics driver. Every phone
  gate in the spike and in each increment is read on the A16 itself, by the method of the
  coordinator's release 35 run.
- **Heap is still not predictable from geometry.** The spike measures it with real buffers at
  every rung. If release after upload fails, the Low tile caps come down.
- **Worker memory.** A Worker's heap isn't in the page's heap figure, but the phone counts it.
  The spike records process memory as well as the page heap, and Safari's own figure where it
  can be read.
- **Draws on High.** After the spike, the 3 km view as first tabled would need 555 by day
  and 575 at night against ceilings of 475 and 495, so the draw budget in §3.2 holds it to
  about 12 level 0 tiles with the rest at level 1, and the 10 km view sits within 35 of both
  ceilings (§3.3). The way back to more level 0 tiles is fewer draws in each one (merge
  quarters for materials that don't need the precision); the spike measured about 20 and did
  not try for fewer.
- **Hosting size.** No documented limit on total static bytes was found. At about 0.8 GB the
  plan is far beyond today's 80 MB `web/dist`. Check the limit and the deploy time with a
  dummy upload during increment 1. The fallback is building more on the device.
- **File count** is at about 40% of the cap. Keeping the previous release's files adds only
  the tiles that changed, because names are content hashes. A rebake that changes every tile
  (a new pack format) would double the count for one release, to about 16,000 of 20,000, so
  format changes need the older set pruned in the same deploy and are rare by design.
- **Two systems during the migration.** Until increment 4 ends, today's board and the tree
  live together. Increments 1 and 2 are sized to fit the little room Low has, and increment 3
  is where phones get memory back. The edge between run-time sections and tiles moves one row
  edge at a time. Today a mounted section changes its neighbour (joins, seam ground, seam
  buildings), so each move needs the run-time side to build its joined edge without the
  neighbour being there. That is new code per edge, and it is thrown away at the end.
- **Truth tiers.** Unchanged: positions never depend on loaded tiles, cars and people stay
  `illustrative`, and a far marker for a train is the same train. A reviewer should check the
  train marker and the bus cap against the data model before they ship.
- **The spike might say no.** Then the likely changes are fewer, larger tiles in view on Low
  (a higher switch distance), or a smaller close-range form. The thresholds in §6 exist so
  that answer arrives in days.

## 8. Decisions that are Sam's

Updated after the spike. "Ready" means Sam has what he needs to decide now.

1. **What happens next.** Ready.
   - **(a) Recommended: run 0b, and start 1b.** 0b is 20–30 h on the throwaway branch and
     reads the look test, the level 0 route, memory at the planned views and Safari before
     anything real is built. 1b is the first product code (15–25 h) and gives the phone its
     city about four seconds sooner whatever happens to the tile tree. New work on the row
     system stays paused meanwhile.
   - **(b) Start building the tile tree now** (increments 1 and 2, 55–75 h). Sam then accepts
     unproven everything in the last column of §6's table. The heaviest are that the phone's
     opening view can match today's, that detail fills in within seconds on a phone, and that
     tiles cost no frame rate. Increment 2's gates would catch a failure, after the hours are
     spent.
   - **(c) Stop the tile tree** and keep improving rows. The spike gives no reason to: memory
     is why rows can't scale, and it is the part that held, for the views the spike drew, on
     the Studio.
2. **The far look** (§3.7): A, white past about 8 km on a phone and 16 km on a desktop; B,
   colour everywhere; or C. **Not ready.** The spike made stills of both
   (`docs/log/tile-spike/sheet-A.jpg` and `sheet-B.jpg` on its branch), and look A's white
   model shows as intended, but the 10 km stills carry black squares and brown slabs from
   harness faults. 0b remakes them clean. Recommended then: A. This is the one place the plan
   could change the white study model Sam chose.
3. **Detail behind the camera may drop to a coarser coloured form when memory is full**, and
   refine again when turned to. This revisits D1. **Ready**, and the spike adds its price: a
   tile dropped and wanted again is fetched again, about 10% more download on a long route.
   Recommended: yes; it is what lets memory follow the screen.
4. **Today's board is re-cut into tiles**, with the pixel comparison as the gate. **Ready in
   principle; the threshold is not.** On the desktop tier the spike's close shots differ from
   today's by 2–6% of pixels by day and 14–16% at night, mostly the lit-window pattern and a
   small shift of window grids from packed positions. Whether that is acceptable is Sam's,
   from 0b's side-by-side stills. Recommended: yes to the re-cut.
5. **A whole-square view.** Should the camera pull back until the square fits (about 110 km on
   a desktop, 225–270 km on a portrait phone, where the square is about 280 px wide)? Or
   should the phone stop at a closer limit? **Ready to look at:** the last column of the
   spike's contact sheets is this view. Recommended: allow it on both.
6. **Budgets stay where they are** (Low 190 MB geometry and 355 MB heap peak; High 495 night
   draws and 100 programs). **Ready.** The spike fits inside them on the Studio and the plan
   asks for no increase. High's geometry has no spare room once the cache is warm (§3.3,
   rule 1).
7. **How much a phone visitor downloads.** New, and **not ready until 0b's bench.** Hosting
   stays free either way. As this plan is written, everything that exists today arrives as
   baked packs, and the spike's phone-tier start pulled 31 MB, with 11 MB more for a 1 km
   view. All of today's boards are 5.6 MB. Building ordinary neighbourhoods on the phone from
   source would be about a tenth of that for them, and may be slower to appear; downtown and
   the other hand-built areas have no such option yet. If total hosted bytes ever become the
   problem, a second free static host has monthly caps and needs Sam's say; not needed now.
8. **The re-pack threshold** for item 4, from 0b's part-one stills. Not ready until they
   exist.
9. **Which ground first** once the tree works (increment 6): finish the east strip to the
   BeltLine, north to Buckhead, or south to the airport. Not needed yet.

## 9. What the measurements settled, and what is still open

From the measurement agent's evidence and draft tables (see the note at the top). None of it
changed the design. It moved the level 0 caps up (§3.1), put real numbers under the heap
argument (§3.3), and showed where the phone's time goes (§3.6).

| Question | Used in | Answer (M, stream-measure) |
|---|---|---|
| The fixed floor, and what the 12 pinned areas hold | §3.3, §6 | Downtown alone: 52.5 MB of Low geometry, 118 MB of heap. All twelve: 135 MB and 285 MB. Each northern row holds 11–13 MB of geometry and 20–29 MB of heap on Low. **Still open:** the engine with no area at all, which today's page can't start |
| White-to-colour time for one row, and where it goes | §1, §3.6 | Alone at 6×: 2.2–3.6 s for an east row. For S5, 2.4 s pass before it is mounted: 0.93 s of section build, which is the part that can move off the main thread, 0.35 s of other JavaScript, 0.9 s idle between build slices, under 0.1 s waiting for a turn, 13 ms of fetch from local files, 1 ms of upload calls and no shader compile; then the 1 s dissolve. R16 takes 13.8 s, 7.3 s of it section build, mostly grading ramps and decks, which is work the bake does in this plan. No task over 160 ms. So a row's own time is not the minute. The cold-link run is (report §3): opened from a link at 6×, S5 colours 23.2 s after navigation, S6 at 19.3 s and R16 at 40.7 s, each after waiting for the pinned areas ahead of it (High: 5.2 s, 4.1 s and 8.8 s). Settled |
| Peak during a row swap against settled heap | §3.3 | High-water runs 43–86 MB over the live peak on Low and up to 135 MB on High, all of it builder garbage. A 10 MB (Low) and 16 MB (High) in-flight limit is enough once building is in the Worker |
| Cost by layer for a house row | §3.1 | Buildings are about 80–85% of a dense row's geometry (S4: 14.6 of 17.2 MB on Low). Per km², the east rows hold 4.0–12.7 MB of geometry on Low (median 9.2) and 8.4–24.2 MB on High (median 15.2). **Still open:** a tower tile cut from downtown, which is the spike's downtown sample |
| Bytes and files per board | §4 | 135–179 KB per km² on the wire, three files a board; all 25 boards are 5.6 MB in 80 files |
| Where the start-up time goes | §3.6 | At 6×: data at 0.7 s, downtown built and the renderer created at 5.1 s (from the raw files; the report's table doesn't carry that column), first frame at 6.6 s, ready at 6.9 s, last pinned area at 27.5 s. On the A16 (M, coordinator's phase trail): terrain takes 3.0 s and streets and freight 1.35 s of the 9.4 s to a first frame, and only 1.7 s pass before building starts. Settled |

One thing in the report is outside this plan and worth knowing. Unmounting a board returns
its geometry and typed arrays, but the JavaScript object heap creeps: about 3 MB on Low and
4 MB on High over fourteen mount cycles of one row, slowing to about 0.1 MB a cycle without
going flat. What holds it was not traced. The tile cache will cycle far more often and over
many tiles, so the spike's routes watch it (§6).

The floor, swap and timing-split readings were not in the measurement task as written. I asked
the measurement agent for them directly on 2026-12-07. This session could not open a message
to the coordinator's Run (the pairing to the Air is refused); it can only reply to one.

## Review record

`pnpm review` with Codex (`gpt-6.2-sol`, medium) on `596430d48`, 2026-12-07. Four findings, all
folded in:

- **Significant, fixed (§3.2, §6):** raising the maximum orbit with today's far plane (orbit
  plus 4 km) would clip the square's far edge, which is 10 km deeper than the target at a 35°
  tilt. The plan now says what the camera needs: far plane, near plane and the table.
- **Significant, fixed (§3.3, §3.6):** "one tile in flight" didn't bound memory, because four
  8 MB packs can finish inflating together after a jump. It is now one shared limit in bytes,
  with the Worker holding packs back.
- **Significant, fixed (§3.2, §3.7):** with far levels drawn white, a close tile waiting for
  its detail would have been drawn by a white ancestor beside a coloured neighbour, which is
  the split park again. White is now decided by distance from the eye, not by which tile is
  loaded, and missing ancestors load coarsest first.
- **Minor, fixed (§0, §3.3):** the tile counts were the largest of 160 seeded samples, and the
  reviewer found cameras with one or two more. They are now the largest of 3,000 samples per
  rung, said to be sampled, and the budget, not the count, is named as the cap.

Not reviewed by Codex: whether the new forms will look right, and every estimate marked E.
Those are the spike's job.

After that round I added the opening-view and full-board rows and the opener test (§3.2, §3.3,
§6), a Low memory line for each increment and the three northern rows in increment 3 (§6), and
ground maps and the headless-build caveat (§4).

**Second round** on `80b077d00`, same reviewer. Six findings, all significant, five folded in
and one answered:

- **Fixed (§3.2, §6, §8):** the 90 km desktop orbit clipped the square's near corner at Show
  full board's pose. The orbit is now fitted to the four corners: about 110 km on a desktop and
  225–270 km on a phone.
- **Fixed (`rungs.py`, §3.3):** the script's tile test sampled points and could miss a tile
  that only crosses the view's edge. It is now an exact polygon test. The reviewer's count for
  the Low 10 km rung (12, one more than the script finds) is the one in the table.
- **Fixed (§3.3, §3.6):** the in-flight limit let a pack start inflating whenever the page was
  under the limit, so the total could pass it. Bytes are now reserved before inflating or
  building, from the size recorded in the index.
- **Fixed (§4, §7):** pruning a tile version would strand a tab still using its index. Files
  are now named by content hash, the previous release's files are kept, and a first miss tells
  the page to stop and offer a reload.
- **Fixed (§3.4):** an overhanging bridge could be skipped while its ground cut was drawn.
  View tests now use content bounds that include overhangs, carried up the tree.
- **Answered (§6, increment 1):** the reviewer read 184.6 MB for the Low opener from the note
  in `perf-budget.json`, which would leave 0.4 MB of room. That note predates the packing work;
  the same shot read 163.4 and 169.1 MB on 2026-12-04. The increment now says to re-measure
  first and what Low does if the room isn't there.

The second round's fixes have not been reviewed again: the review charter allows two rounds.

After the second round the coordinator sent readings from the A16 itself (release 35). They are
in §1, and they added the phone rows to §3.6, §6 and §7. They change no part of the design;
they move the phone's emphasis from frame rate to time to ready and stalls. Not reviewed by
Codex.

On 2026-12-08 the measurement agent's report (`b8b7903f7`) was folded in: §1, §3.1, §3.3,
§3.6, §6 and §9. The per-tile caps and the budget tables did not change. What changed is the
evidence under them, three extra readings for the spike (a start-up profile, heap with arrays
kept and released, heap across each route), and the phone's frame-rate gate, which is now set
against release 35 at matched cameras. Not reviewed by Codex.

Later the same day the coordinator sent the A16's phase trail for release 35's start (§3.6).
It settled the last start-up question and added increment 1b. Not reviewed by Codex.

**After the spike** (2026-12-08, `docs/handoffs/tile-spike.md` at `ec556112f`): §0 carries a
status note; §3.1 withdraws the per-tile triangle cap and restates the draw caps; §3.3 gains
the measured cuts beside the planned ones and the spike's nine rules; §3.6 restates two phone
targets; §4 records the pack sizes and the headless Chrome bake; §6 gains the spike's outcome,
the table of what would be waived, the open level 0 route, increment 0b and the new order,
with the unread rows written into the gates of increments 1 and 2; §8 is rewritten with
readiness. This revision has not been reviewed by Codex: the charter's two rounds are used.
