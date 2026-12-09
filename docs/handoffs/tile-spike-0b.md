# Tile spike 0b (scaling plan v3, §6 increment 0b)

Branch `samsolomon/tile-spike` (throwaway; nothing merges), continuing from `ec556112f`. Owner: the
tile-spike agent. Plan: `docs/scaling-plan-v3.md` at `a31ad7e12` on `samsolomon/stream-plan`, §6 0b.
Evidence: `docs/log/tile-spike/0b/`. Increment 0's report is `docs/handoffs/tile-spike.md`.

Status: **in progress (paused for usage, 2026-12-09 ~11:00).** §1c capped-level prototype: High holds at 1×, Low does not. Item 2 (route bench) and part one of item 1 are done. Part two (the K sweep) ran and goes to Sam: no K passes Low's budgets (§1b). Clean stills at every rung, memory at 3 km and 10 km, and items 3, 4 and 5 are open.

## Sam's decisions (plan §8)

Decided by Sam on 2026-12-08, relayed by the coordinator:

- **Decision 3: yes.** Detail behind the camera may drop to a coarser coloured form.
  *Clarified the same evening (about 22:00):* on a full budget, detail behind the camera softens to a
  coarser coloured form and never disappears or goes white. On desktop, with a larger budget, that should
  be rare. Prefer keeping loaded detail over freeing memory early.
- **Decision 6: yes.** The current budgets stay.
  *Amended the same evening (about 22:00), replacing the morning answer:* Low's budgets stay (the A16 is
  the floor). High's memory budget does not stay. It will be re-set from a desktop headroom measurement
  (a separate agent, desktop-headroom) and scaled by device (`core/device-tier.ts` already reads memory and
  cores). High's draw and program ceilings are unchanged for now. This report treats High's tile budget
  and cache size as a parameter, not as the fixed 300 MB geometry and 460 MB heap, and reports looks and
  costs at 1×, 2× and 4× today's High budget where that is cheap to add.

Waiting on this report's stills and numbers: decisions 2, 5 and 7, and the re-pack threshold.
Safari (item 5): Sam runs the iPhone check later. The one-page list is kept ready and doesn't
block the other items.

## 1a. The look, part one: every tile in view at level 0, against release 35

**Inside today's footprint, the all-level-0 tiles differ from the live release 35 bundle in 0.1–3.8%
of pixels across the three opening shots and Show full board, both tiers, day and night. The repeat
floors are 0.0% for release 35 against itself and for this branch without tiles, and 0.0–0.5% for
tiles against tiles.** High's close shots are 0.1–1.1% by day and 0.1–0.4% at night. Low by day is
1.5–3.7%, mostly house detail near the camera: City swaps a house's form by distance, and a tile
holds one form. On Low and on the full board most of the rest is the board's far edge, where release
35 draws its pale placeholder and tiles draw content. A few tower faces on Low still differ (open). Night is 0.1–0.9%.
The threshold is Sam's call.

**The first cut was 2.3–6.2% by day, and it wasn't window grids** (as first reported). Landmark
batches with lit walls draw by day with a plain twin material and swap to the facade program at
night (`materials/landmark-batch.ts`). The export ran at 22:00, so their draws carry the facade
program's key, which windowed generic buildings share; plain or windowed is a uniform, not code.
The tiles then drew skins with a windowed instance, and with no window styles the shader read style
0 and painted generic windows over the skins' modelled ones. A style-id map rendered over City and
over the tiles showed it (skins untouched without tiles, style 0 with them), and Int16 normals
changed no diff. Fix (fc1f9d4f6): a facade draw without window styles takes a plain instance
(`?facfix=3` keeps the old behaviour). High BofA by day went from 6.2% to 0.2%.

Stills (`docs/log/tile-spike/0b/part1/`, re-shot with the fix): each composite is release 35 |
tiles | difference ×4 inside the footprint, with the floors in the caption. `part1.tsv` has the table
and `cams/` the camera matrices. Cameras are matched by City's own opening shots (`?open=`), clock
pinned to 1 Dec at 13:00 and 22:00, `speed=0.001`, `nopass=grade`. Low is the A16 viewport
(384 × 692) and High is desktop.

| Pixels differing by > 24/255, in today's footprint | Low day | Low night | High day | High night |
|---|---|---|---|---|
| BofA | 1.5% | 0.3% | 0.2% | 0.1% |
| Ansley | 2.7% | 0.4% | 0.1% | 0.4% |
| Centennial | 2.9% | 0.9% | 1.1% | 0.4% |
| Show full board (footprint only) | 3.7% | 0.3% | 3.8% | 0.2% |

**What the all-level-0 view costs.** Part one is a look test, not a budget test: forced tiles skip K
and the budget. Selected tiles, against today's board at the same shot (renderer triangles and draws):

| Shot | Low tiles: MB, triangles, draws | Low today: triangles, draws | High tiles: MB, triangles, draws | High today: triangles, draws |
|---|---|---|---|---|
| BofA | 153, 3.6M, 382 | 1.5M, 121 | 73, 2.7M, 209 | 5.0M, 145 |
| Ansley | 228, 5.2M, 380 | 1.5M, 119 | 79, 3.0M, 224 | 6.1M, 176 |
| Centennial | 211, 5.2M, 500 | 1.8M, 162 | 245, 7.4M, 459 | 4.0M, 192 |
| Show full board | 533, 13.2M, 1,444 | 1.7M, 338 | 1,512, 43.4M, 2,297 | 7.3M, 428 |

Low's tile budget is 100 MB, 1.5M triangles and 220 draws, so every Low view here is over it. That is
the gap part two's K has to close.

**Harness faults fixed on the way (none of them a property of tiles):**

- *Holes outside the footprint.* An offline check (`spike/coverage.ts`, ground coverage per leaf in
  100 m cells) found the gaps. Today's board ground ends at z 1100, not 1500, so leaf row 41's south
  half was empty, and so was the "mixed" sample (38,41) wherever it was copied. Column 40 had nothing
  east of x 1800 at j 37–41 (east rows S6–S11 weren't exported), and column 42 nothing east of x 3500.
  `spike/fill.ts` fills each gap from that leaf's pattern sample, clipped to the gap. The mixed sample
  is now 39,40. Only two real one-cell ponds remain. The footprint mask now ends at z 1100.
- *R16.* No export had R16 (`stream=0` never builds it). A streaming session exports it, and 40,32 is
  spliced at x 1800 from R16 and S1 (`spike/splice.ts`, clipped maps). R16's materials were added to
  the signature map, which now has no misses.
- *Night "tan boxes"* (increment 0, unverified there). Facade materials carry per-instance uniforms
  that the signature ignores: plain walls, the night uniform and a landmark batch's glow ranges, which
  are vertex ids. On the main facade program the kit held a landmark batch's instance (plain, 16 glow
  ranges), so ordinary buildings lit whole at night from its ranges and drew no windows. Found by
  hiding material keys one at a time (`spike/bisect.mjs`). Now a draw with window styles takes a
  windowed, glow-free instance under the same key (72 such, 47 landmark ones), and a draw without its
  own glow gets no ranges. Low BofA at night went from 30% to 0.3%; day is unchanged.
- The pale band over R16 at Show full board is City's white placeholder. Release 35 draws it too, so it
  stays (hiding it was tried and reverted).

## 1b. The look, part two: the K sweep (goes to Sam)

**No K passes on Low inside §3.3's budgets, so by §6 0b the sweep goes to Sam. But the reading is
limited by the harness's levels 1 and 2, which are far over the plan's own caps** (§3.1: at most
5 MB per tile on Low and 8 MB on High at levels 1–6, each level about four times cheaper per km²).

| Baked tiles (`index.json`) | Low: MB avg (max), triangles, draws | High: MB avg (max), triangles, draws |
|---|---|---|
| Level 1 (1.6 km, 484 tiles) | 20.8 (27.4), 460k, 30 | 30.5 (35.6), 757k, 31 |
| Level 2 (3.2 km, 121 tiles) | 75.9 (85.4), 1.64M, 44 | 99.2 (113.1), 2.14M, 45 |

The level 1 and 2 forms are City's own far versions as exported (§3.1 says level 1 "already
exists in City"). Per leaf they keep 81% (level 1) and 77% (level 2) of level 0's triangles on Low,
85% and 60% on High (`bake-report.tsv`), because Low keeps generic buildings at full detail to 15 km.
Levels 3–5 drop to about 1,300 triangles per leaf. The cut refines a tile only if its children fit
(`select()`). One Low level 2 tile holds more triangles than Low's whole frame budget (1.5M), so on
Low the cut can never leave level 3 inside the budget. **So this is also a plan finding: City's far
forms are not the four-times-cheaper rungs §3.1 assumes, and no K can be read on Low until levels 1
and 2 meet their caps.** Building those forms is bake work beyond 0b's brief; it is Sam's call whether
0b builds them before K is read again.

Method: each K's stills against part one's all-level-0 tiles from the same build, footprint mask,
floor from a repeat load (0.0% everywhere). Budget lifted (`tbudget=100000&ttris=1e9&tdraws=1e6`) so
K alone sets the look and its cost is read off; then today's K at today's budget, and High at 2× and
4×. Build serve-0b2, before the plain-walls fix; both sides of each diff carry it, so the K
differences stand. Tables: `docs/log/tile-spike/0b/part2/` (`ksweep.tsv`, `today-budget.tsv`,
`high-budget.tsv`). Composites are in the scratchpad, to be re-shot on the fixed build for Sam.

| Low, day (night) | K 1.25 (today) | K 2.5 | K 5 | K 10 | K 20 |
|---|---|---|---|---|---|
| BofA | 0.5% (0.4) | 0.2% (0.0) | 0.0% | 0.0% | 0.0% |
| Ansley | 0.7% (0.2) | 0.0% | 0.0% | 0.0% | 0.0% |
| Centennial | 3.9% (1.5) | 0.2% (0.0) | 0.0% | 0.0% | 0.0% |
| Show full board | 32.7% (2.4) | 41.9% (2.7) | 2.1% (1.3) | 0.2% (0.1) | 0.0% |

**Cost of no difference on Low** (lifted budget; selected MB; renderer triangles and draws, which
include City's non-tile layers). The shots at K 10: 98–125 MB, 2.5–3.5M triangles, 418–517 draws,
all level 0. Today's board draws the same shots in 1.5–1.8M triangles and 119–162 draws. Against
Low's 100 MB, 1.5M and 220: memory about at budget, triangles and draws about twice over. The board
at K 10 is 624 MB, 15.7M, 1,070.

**At today's budget** (today's K): Low falls to level 3 at every shot, 49–62% different by day and
8–12% at night; the board 33% (2.4). High: Ansley 0.0%, Centennial 8.7% (1.2), BofA 45.9% (8.7; one
level 3 tile), board 58.0% (4.4).

**High's budget as a parameter** (decision 6 amended):

| High | BofA day (night) | Centennial | Ansley | Board |
|---|---|---|---|---|
| 1× (210 MB, 5.5M, 380 draws) | 45.9% (8.7) | 8.7% (1.2) | 0.0% | 58.0% (4.4) |
| 2× or 4× memory only | 15.5% (6.3) | 8.7% (1.2) | 0.0% | 58.0% (4.4) |
| 2× all limits | 0.0% | 0.0% | 0.0% | 58.0% (4.4) |
| 4× all limits | 0.0% | 0.0% | 0.0% | 58.0% (4.4) |

The opening shots at level 0 fit 1× on their own (63–102 MB, 2.7–4.4M triangles; draws 237–414
renderer, near the 380). What fails is the path: to reach level 0 the cut passes through level 2,
at 99 MB and 2.1M triangles a tile. At 1× bytes trip on the level 2 children; past 2× bytes,
triangles trip. So 2× and 4× buy the close shots only because they let the cut through the
oversized level 2. With level 1 and 2 at their caps, 1× would likely hold them. No budget up to 4×
moves the full board off level 3; it needs about 64M triangles at level 0.

## 1c. Capped level 1 and 2 prototype (coordinator, 2026-12-09)

`CAP=1` in `spike/bake.ts` replaces the level 1 and 2 forms with `spike/capform.ts`, built per leaf from the far export:
- **Buildings:** one oriented prism per connected piece, with baked wall and roof colour. Generic buildings keep their window style; landmarks are plain.
- **Houses:** merged into occupancy blocks, one per 25 m cell at level 1 and 50 m at level 2.
- **Ground:** a 32 × 32 grid per leaf at level 1 and 16 × 16 at level 2.
- **Trees:** kept (every other one at level 2, 1.3× larger).
- **Dropped:** transport decks and track, scenery, rooftop instances, window geometry, and the glow of lit landmark walls at night.

The whole bake takes 46 s, at 20–190 ms per leaf.

The same commit (5b0bd05c2) fixes a harness bug: the bake's coarsen clamped raw float positions at −1, which flattened levels 3–5. The K sweep's level 3 looks in §1b came from those flattened forms.

| Per tile (`index.json`) | Before | Capped: MB avg (max), triangles avg, draws |
|---|---|---|
| Low level 1 (cap 5 MB) | 20.8 MB | 1.22 (2.00), 43k, 10 |
| Low level 2 (cap 5 MB) | 75.9 MB | 3.08 (4.10), 63k, 11 |
| High level 1 (cap 8 MB) | 30.5 MB | 2.17 (7.78), 129k, 11 |
| High level 2 (cap 8 MB) | 99.2 MB | 6.33 (9.28: the east house tile 2/10/8, over), 162k, 12 |

The three tiles named, Low / High:
- BofA: 1/19/18 is 0.87 / 1.46 MB, 2/9/9 is 2.64 / 3.57 MB.
- East house tile: 1/20/17 is 1.46 / 3.06 MB, 2/10/8 is 3.93 / 9.28 MB.
- Board edge: 1/18/20 is 0.88 / 1.24 MB, 2/9/10 is 4.10 / 6.83 MB.

**The opening shots at 1× budget with capped tiles** (`docs/log/tile-spike/0b/cap/kread.tsv`, against all level 0 from the fixed build):
- **High holds.** At K 2.5 and 1×, all three shots draw level 0 and match it (0.0%), at 63–89 MB. Before capping, BofA was 45.9%. Extra High budget only paid for passing through the oversized level 2.
- **Low does not hold.** Level 0 for these shots costs 2.5–3.5M triangles against Low's 1.5M, so the cut keeps level 1 near the centre, at 1.1–1.3M triangles and 21–40 MB.
  - At K 1.25 the shots differ from level 0 by 26–39% by day and 14–19% at night.
  - At K 2.5: BofA 38%, Centennial 33%, Ansley 8.6%.
  - The still (`cap/low-1300-bofa-K1.25.jpg`) shows why: bounding prisms lose landmark silhouettes (BofA's spire) and window texture, and house blocks read as slabs.
  - **So the cheapest capped form is not acceptable where Low's cut uses level 1 for an opener.**
- **Open: today's board draws the same Low shots in about 1.5M triangles; all-level-0 tiles need 2.5–3.5M.** Tile-sized culling is suspected; not checked.

**Not finished (usage wind-down):**
- **Per-tile look at the distance where the cut would use each level** (Low 3 km and 6 km, High 6 km and 12 km; the tile forced to level N against level 0, masked to the tile; `cap/look.tsv`, composites in `cap/`). By day:

  | Tile | Low level 1 | Low level 2 | High level 1 | High level 2 |
  |---|---|---|---|---|
  | BofA | 49% | 50% | 38% | 49% |
  | Board edge | 49% | 39% | 35% | 41% |
  | East-row houses | 22% | 35% | 21% | 35% |

  Night is 3.5–22% (the house tiles 3.5–5.8%). No tile kind is acceptable by day in this form. Houses come closest, and only at night. Prisms and solid blocks do not hold today's look at the distances the plan assigns to levels 1 and 2. Holding it needs real simplified models (landmark silhouettes, house roofs) or textured facades, not bounding forms.
- Build serve-0b5 holds this bake; all preview and dev servers are stopped.

## 2. The level 0 route, on the A16: go (route A)

**Go: route A gives the first tile in 0.14–0.64 s and all five in 0.48–0.86 s on the A16. Both
gates are 3 s and 10 s.** Route B builds a whole row in 1.6–2.0 s in a Worker. Its first row
arrives at 3.03–3.13 s, just past 3 s, and both rows arrive by 4.9–5.2 s.

The bench is one page, `/spike-bench.html?suite` (commit `76f4606d7`, build `serve-0b1`). It
loads the five sample tiles nearest first from the phone's Five Points opening target: tower,
park, house, landmark, then mixed. It runs every config six times, with a fresh Worker and
cache-busted fetches on each run. "Loaded" means the tile's geometry and maps are on the GPU and
drawn once into a 1×1 target. The page timestamps each tile when it is posted to the Worker,
when the reply arrives (split into fetch-and-inflate and unpack), and when the upload finishes.

The coordinator ran it on the A16 over adb from the Air (`localhost`), so the network cost is
close to zero. The times below are CPU, plus inflating the gzip in the Worker.

| Config (A16, Low) | First tile, ms (6 runs) | All five, ms | Bytes on the wire |
|---|---|---|---|
| A, whole, 1 Worker | 228–504 (median 375) | 479–858 (median 638) | 8.43 MB |
| **A, whole, 2 Workers** | **137–241 (median 222)** | **478–572 (median 490)** | 8.43 MB |
| A, by quarter, 1 Worker | 354–530 (median 404) | 617–706 (median 655) | 10.27 MB |
| A, by quarter, 2 Workers | 474–638 (median 602) | 631–795 (median 679) | 10.27 MB |
| B (east S5, then row 1) | 3,034–3,129 (median 3,072) | 4,875–5,167 (median 4,959) | 1.22 MB |

- **Per tile on the A16 (route A, whole, 2 Workers, run 3):**
  - Fetch and inflate takes 91–320 ms over adb.
  - Unpack takes 15–50 ms.
  - Upload takes 15–52 ms.
  - The landmark tile (3.99 MB gz, 12.4 MB unpacked) is the slowest, at 439 ms to reply and 52 ms to upload.
- **What this means for the spike's 1.4–3.3 s per tile.** Unpacking a pre-merged level 0 pack isn't
  the cost. The spike's figure mixed in coarse tiles that the Worker merged from up to 64 leaves at
  run time, with up to 18 queued behind one Worker.
- **Quarters don't help on the phone.** Four quarter files arrive later than one whole file in
  every config, and they cost 22% more bytes. Each quarter here carries its leaf's whole ground and
  light maps, which overstates a real quarter cut by 25–170 KB per file.
- **Route B is a row builder, not a tile builder.** Today's builders make a whole row: east S5 is 3
  leaves and row 1 (`summerhill-north`) is 4. They ran in a Worker with only one shim,
  `document.createElement('canvas')` backed by an OffscreenCanvas, which the ground map needs. Two
  stand-ins were needed:
  - A stand-in parent board, so `connect()` is skipped. Seam work isn't timed.
  - The near houses built at once (`globalThis.__spikeHouses`), as the level 0 export had them.

  Its output matches the page export leaf for leaf: 41,36 has the same building draws, 52,010,
  11,825, 3,770 and 4,535 triangles. The only differences are trees: 1,031 instances against 485 in
  one draw, so Low's tree thinning differs. On the A16, building east S5 takes 1,982 ms plus 660 ms
  to cut. Row 1 takes 1,597 ms plus 421 ms. The page waits for each row in turn.
- **Bytes.** Route A sends 8.43 MB for the five tiles and route B 1.22 MB for the two rows' sources,
  about 7× less per km². On a real phone network that gap, not the CPU, is what separates them.
  That bears on §8 item 7 (how much a phone visitor downloads), which this bench doesn't settle.
- **The Studio can't stand in for the phone here.** CDP's CPU throttle slows only the main thread,
  so route B read the same at 6× as unthrottled: 0.29–0.44 s per row. Route A on the Studio at 6×
  takes 34–142 ms to the first tile and 161–286 ms for all five.

Logs: `0b/bench/a16-suite.txt` (the A16 page text) and `0b/bench/studio-6x-suite.txt`.
