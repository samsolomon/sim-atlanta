# East strip plan

For Sam, 2026-12-04. Plan only, no code. It replaces the 2026-11-27 draft (east to x 5400, in git
history). The strip runs from today's east edge to the BeltLine, so the board can later grow
straight north to Buckhead.

Numbers are tagged **M** (measured, with source) or **E** (estimate). "r30" is the `test:perf`
and high-water run of release 30 (`43d4a916`). The streaming rules are in
[streaming-plan.md](streaming-plan.md).

## What you're asked to decide

1. **A white band beside the board.** East rows draw white until you go to them. At an opening
   view that is 14.4 km² of white, 1.2–1.5 km east of the opening targets. Recommendation: yes.
2. **Unwanted white boards may dissolve to white closer than 5 km** to make room for an east row.
   Without this a visited row never unloads, and a phone runs out of memory (§3). It covers R16 and
   row 1 too. Recommendation: yes.
3. **Inman Park/Reynoldstown station** sits on the edge (stop points x 3562–3591). Recommendation:
   leave it out until the board goes further east, rather than cut it.
4. **One row at a time on phones at first.** A second needs memory freed from today's board first
   (§3). Recommendation: accept one, then free detail (increment 1a) to get two.

## 1. Extent and rows

**x 1800 … 3600, z −6500 … 1500: 14.4 km²** (lon −84.372 … −84.353). Today's board plus row 1
is x −1000 … 1800.

![The strip and its rows](log/east-extension/extent.svg)

Rows keep today's z edges, so each row meets today's board along x 1800 at edges that already
exist. This replaces the draft's 800 m tile grid: 14 km² doesn't need the tile manager (#435).
If the first row measures too heavy, rows split at x 2700.

| Row | z | km² | Meets (west) | Neighbourhoods (City layer, M) | Buildings /km² (Overture, M) | Wave |
|---|---|---:|---|---|---:|:---:|
| S1 | −6500 … −5700 | 1.44 | R16 | Morningside, Piedmont Heights | 394 | E |
| S2 | −5700 … −4900 | 1.44 | Brookwood Station | Morningside, Piedmont Heights | 683 | E |
| S3 | −4900 … −4100 | 1.44 | Brookwood South | Morningside | 799 | E |
| S4 | −4100 … −3300 | 1.44 | Midtown upper | Virginia-Highland, Morningside | 1,072 | B |
| S5 | −3300 … −2500 | 1.44 | Midtown central | Virginia-Highland, Midtown | 1,050 | B |
| **S6** | −2500 … −1700 | 1.44 | Midtown south | Poncey-Highland, Old Fourth Ward; **Ponce City Market** | 753 | **A** |
| S7 | −1700 … −1300 | 0.72 | North band | Old Fourth Ward, Poncey-Highland | 637 (S7+S8) | C |
| S8 | −1300 … −520 | 1.40 | North corner | Old Fourth Ward, Inman Park; Freedom Parkway | " | C |
| S9 | −520 … 280 | 1.44 | Sweet Auburn | Inman Park; **Krog Street tunnel**, MARTA, CSX | 799 | D |
| S10 | 280 … 1100 | 1.44 | King, south corner, south band | Reynoldstown, Cabbagetown, Grant Park; I-20 | 1,000 | D |
| S11 | 1100 … 1500 | 0.72 | Row 1 | Grant Park, Ormewood Park | 700 | F |

The western boards beside these rows have 220–530 buildings per km² (M), so the strip has about
twice as many buildings, mostly houses. Footprint cover is similar (14–25% against 13–33%, M).

**Order (proposed; it depends on road-kit's queue):**

| Wave | Rows | Why here |
|---|---|---|
| A | S6 | Ponce City Market and the trail. No freeway, no MARTA. Its western board is always loaded |
| B | S5, S4 | Houses next to A. The densest rows, so they test the memory figure |
| C | S7, S8 | Freedom Parkway: road work |
| D | S9, S10 | MARTA over the CSX yard, the Krog tunnel, I-20 ramps: road and rail gate |
| E | S3, S2, S1 | The north end, for Buckhead |
| F | S11 | Small, and least to see |

**Left out by the 3600 edge:** the Moreland I-20 ramps (x 3378–4300 are cut), Freedom Parkway past
x 3600 (it runs to 3941), Little Five Points, and Edgewood/Candler Park station. Trains still run
east over white, as the North Line does past R16 today.

**S1 and S11** meet boards that are themselves unloadable (R16, row 1), so loading one needs two
white-floor boards at once. They open only after the cap in §3 is 2. S2–S10 stand on today's
always-loaded boards, and a link straight into one asks for that parent first.

**Gate for every row** (unchanged from the draft): `pnpm lint:roads` and the crossing check pass,
and you approve a matched still sheet, day and night, Low and High. S9 and S10 also need the MARTA
viaduct, CSX and I-20 surveyed first. The checklist is [expansion-checklist.md](expansion-checklist.md).

## 2. Streaming decisions (D2, D3, the far form)

**What the strip does** with rules City already has:

- East rows are **white-floor** boards, like row 1: white until wanted, and unloaded to white.
- A row is wanted when the camera target is on it or within 300 m, when a destination, camera
  link or search result lands in it, or when a followed vehicle is within 600 m.
- **Show full board leaves the east white**, as it leaves row 1 white today.
- The white file is one fetch of about 190 KB gz (E: 13 KiB/km², M). It is a static file, so
  there is no per-visitor server cost.

| Question | Recommendation | Why |
|---|---|---|
| **D2. A closer far switch on Low** | **Not for the strip.** Revisit for the 56 km² Buckhead board | The strip doesn't load by distance, so a switch changes nothing in it. It would only change how today's board looks |
| **D3. Which areas get detail, which stay white** | The row under the target is full; every other east row is white. Two candidates: nearest the target first. No in-between tier for east rows | Loading by distance can't fit: from the phone's BofA view, 9 of 11 rows are within 5 km and 6 within 2.5 km (M, geometry). Room is for one or two (§3) |
| **Coloured far form** | **Don't build one now** | A coloured far form exists (`whitefar=off`), and you chose white on 2026-11-28. Boxes for the strip would be resident memory the budget doesn't have. The far-LOD owner owns it |

**What you would see.** The strip is white from every opening view until you go there. From the
Centennial shot, which looks south-east, it is likely in frame in the distance; the first PR's
stills will show it. Pan east and the row you reach dissolves into colour over 1 s. On a phone,
while the cap is 1, crossing into the next row sends the one behind back to white first, so for a
few seconds both are white while the new one builds. The first PR times that on a throttled phone
profile. With reduced motion the changes happen at once, without the dissolve.

**What the white needs to say and do:**

- **Key** gains one line: "White areas aren't loaded yet. They fill in when you go there."
  Nothing is labelled on the scene.
- **A failed row** uses the existing notice and Retry, with a neighbourhood name ("Could not load
  Virginia-Highland north."). Today the notice prints the internal id, so rows need display names.
- **Search, a shared link or a followed train** into the east moves the camera at once, over white,
  and the row fills in. Cards and the `Live` or `Timetable` word don't depend on what is loaded.
- **Show full board** frames and counts today's board only, as it does with row 1. The east stays
  white at the right-hand side.

## 3. Memory budget (Low)

**The white strip is not free.** 14.4 km² at 0.17 MB/km² (M) is **+2.4 MB geometry and about
+3 MB heap on every view** (E), plus about 120k triangles (1.41M → 1.53M of 2.06M).

| Entry (r30, M) | Geometry now | With the white strip (E) | Limit |
|---|---:|---:|---|
| `low` (opening view) | 163.4 | 165.8 | ceiling 190 |
| `low-board` | 141.5 | 143.9 | ceiling 190, reserve 25 |
| `low-row1-visit` | 184.9 | 187.3 | ceiling 190 |
| `low-row1-stay` | **189.9** | **192.3** | target 190, no ceiling |
| `low` heap after GC | 304 | 307 | ceiling 340 |

`low-row1-stay` goes over its target. It has no ceiling, but the PR that adds the white must either
find 2.4 MB or have the coordinator re-base the target. I haven't found the 2.4 MB yet. The opening
view also passes the streaming driver's 165 MB trigger. Nothing is unloadable there, so nothing
churns, but visited white boards will then unload as soon as the rules allow.

**One east row** (1.44 km²): **12 MB geometry and 25 MB heap** (E; likely 9–15 and 12–32). The
basis is row 1 (4.5 and 8 MB/km², M) and R16 (7.2 and 19, M). Both have fewer buildings per km² than
most east rows, so treat the low end as unlikely. The first row's measurement replaces this.

| At the opening view | Geometry (190) | Heap (340) |
|---|---:|---:|
| Today + white (E) | 165.8 | 307 |
| + 1 row (E) | **177.8** | **332** |
| + 2 rows (E) | 189.8 | **357, over** |

**Close views are tighter.** r30's high-water tour read **193.7 MB and 333 MB heap** at a street
view near z −3300 with no extra board mounted (M). That is already over 190 geometry, and a row on
top would read about 208 and 361. No budget entry holds a close view today.

**What unmounts, in order:**

1. R16 and row 1, when unwanted.
2. Any east row not wanted, least recently targeted first.
3. Today's 12 areas never unmount. Only increment 1a (free their detail where it isn't seen)
   gets memory from them.

R16 stays wanted for the rest of a session once Show full board has run. An east row after that
reads about 376 MB of heap (r30's 351 with R16 held, plus 25, E).

**Why today's rules aren't enough.** An unwanted board dissolves to white in view only past 5 km
(D5). At the openers, 7–11 of the 11 rows are within 5 km of the eye (M, geometry), so a visited
row would stay for the rest of the session. And the session trigger reads geometry only, so
nothing watches heap.

**Proposed rule:**

- **A count cap: one unwanted-or-east white-floor board beyond what is wanted** on Low, so at most
  1 east row (2 after 1a is measured), and 1 on High.
- **Evict, then build.** The old board dissolves to white and is freed before the new one builds, so
  the peak never holds one extra. The dissolve may happen nearer than 5 km (decision 2).
- **Seam views show one side white** while the cap is 1. The row under the target wins, with
  hysteresis so a wobble at an edge doesn't swap them.
- **The camera must be able to stand on white.** Today the orbit target is clamped to mounted
  areas. With a cap of 1 that would pin a visitor to the loaded row, since the next one can't load
  while the target is still on this one. The target may move over east white, at the height in the
  white file's ground.

**The white strip's other costs,** which the white PR must meet:

- **Draw calls.** The white is one mesh per board today. Eleven more meshes add up to 22 calls with
  shadows. High night on the full board reads 490, against 495 before its reserve (M), so the white
  rows must draw in one or two batches.
- **Night ink.** The pass tests 16 white areas at most (`MARK_RECTS`). Today's 13, R16, row 1 and 11
  rows pass that while the opening holds everything white, so neighbouring white rows share one box.

**The expected peak** with that rule is the "+ 1 row" line at the opening views: about 178 MB and
332 MB heap. At close views it is over both limits until 1a lands (E). That is the weakest part of
this plan, and the first PR measures it before any second row is built.

**1a, estimated:** at a 600 m orbit, boards beyond about 2.8 km are past the fog and could drop
their building detail: about 4.5 MB/km² (E: full 7.7, far 3.2), or 20–40 MB at a close view.

**High** (E): white +2.4 MB. A row costs about 31 MB of ground texture (21.8 MB/km², M) and
25–45 MB of geometry (no clean per-board figure on High). Opening: 253 → 255 of 300 geometry,
389 of 460 heap, 772 of 890 texture (M). One row fits at most, and only if it measures at the low
end. Close views are already near the limit (287 MB at the same tour point, M). High has one
program of headroom, so the strip adds none.

**The tests that guard it:**

| Test | Holds |
|---|---|
| `low-east-stay` / `low-east-visit` (new) | The row mounts, unmounts, and `frees` its memory; ceilings **190 geometry and 340 heap** on the visit |
| `low-east-walk` (new) | A walk down three rows ends with only the cap resident (`areas` is exact), under both ceilings |
| `high-east-walk` (new) | The same at 300 and 460 |
| `residency.test.ts` | The cap, evict-before-build, and the seam hysteresis |
| A peak figure in the perf summary (new) | Geometry sampled at each mount, so a swap that overlaps shows. Entries report only the end of a route today |

## 4. First PR after this plan: row S6 behind `?east=1`

Its job is to replace the estimates in §3 with measurements.

- **Data:** a pinned pack for S6 as row 1 has (OSM extract, Overture heights), ground baked against
  Midtown south's edge, and its white file.
- **City:** S6 in the section tables as a white-floor board; the western board's edge at x 1800
  built as a join only under `?east=1` (the way the south band does at z 1100); the 300 m load rule.
- **Not in it:** the cap, the other rows' white, landmark work, new materials or programs. With one
  row, today's camera clamp works as it does at row 1.
- **Also:** `core/carry.ts` `CITY_AREA` stops at x 1800, so a 2D view east of it can't carry into
  City until the row widens it.
- **Done when:** with the flag off, today's board is unchanged (no new fetch, same ground); the row
  mounts, unmounts and leaves no trace (the Node test row 1 has); `low-east-stay` and
  `low-east-visit` report geometry and heap on Low and High, plus the close view over Ponce City
  Market; road lint passes on the row; stills from the three openers and the row, day and night.
- **Needs:** road-kit's say on S6's decks and carve, which it owns.
- **Open to check in it:** where east trees come from (row 1's pack has none), and what the x 1800
  seam costs (the snapshot kept for unloading is 1–2 MB, E).
- **Deploy:** `pnpm data`, `data:bake`, rebuild `web/dist`, redeploy.

Then, in order: the white strip with the cap; wave A opens; 1a; wave B.

Landmarks (Ponce City Market first) follow the AGENTS.md photo, dimension and night rules, as
their own PRs, and add no programs.

## Risks

- **A row is heavier than 25 MB of heap.** Rows split at x 2700, or phones keep the east white
  at close views. The first PR tells us.
- **The seam to today's board.** The south band gained a join on its south edge for row 1. A
  join added on an east edge is untried. Several boards along one edge already work (downtown's
  east side).
- **Chains.** A seam between two east rows only matters while the cap is 2.
- **Camera over white** is new behaviour: height, picking and follow over an unloaded row all need
  checking in the white PR.
- **1a is the riskiest increment** (rebuilding building layers in place;
  [streaming-plan.md](streaming-plan.md) §10), and the second row waits on it.

## How these numbers were made

- Memory: r30's `test:perf` log and high-water tour
  (`~/Developer/releases/sim-atlanta-release-43d4a916-evidence/` on the Studio).
- Buildings: Overture `2026-11-18.0` building centroids and footprints per row.
- Distances: eye to row box for the three opening shots (`city/opening-shots.ts`) at 1.6:1 and
  A16 portrait, with the eye at the shot's tilt and distance and the ground at y 0.
- Neighbourhoods: `data/ga/neighborhoods.json` on a 50 m raster
  ([tool](log/east-extension/tools/nb.py)).

## Reviews

**Architect review, 2026-12-04.** Added: the camera clamp over white (a cap of 1 would otherwise
trap the camera), S1 and S11 waiting for a cap of 2, the cap covering R16 and row 1, R16 held after
Show full board, draw calls and the 16-box ink limit for the white, and `CITY_AREA`. Not folded in:
splitting rows at x 2700 now, since the first row's measurement should decide it.

**Product design review, 2026-12-04.** Added: what a phone shows while swapping rows (the earlier
text said the old row stayed, which a cap of 1 makes untrue), the Key line, display names for
failed rows, search and link behaviour, and what Show full board frames. Not folded in: a loading
indicator on the white row. Row 1 has none, and the first PR's timing says whether one is needed.
