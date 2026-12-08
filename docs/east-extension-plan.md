# East strip plan

For Sam, 2026-12-04. Plan only, no code. It replaces the
[2026-11-27 draft](https://github.com/samsolomon/sim-atlanta/blob/ba050db82f0ec4e228d460f56e651cae5a23c867/docs/east-extension-plan.md) (east to x 5400). The strip runs from today's east edge to the BeltLine, so the board can later grow
straight north to Buckhead.

Numbers are tagged **M** (measured, with source) or **E** (estimate). "r30" is the `test:perf`
and high-water run of release 30 (`43d4a916`). The streaming rules are in
[streaming-plan.md](streaming-plan.md).

## Decisions (Sam, 2026-12-05)

All five recommendations below were accepted as written. The agreed order is 1a first, then row S6
behind `?east=1`. The white PR tries to find the 2.3 MB `low-row1-stay` needs; if 1a hasn't
landed, the coordinator may re-base that target to 193 for that PR only, when asked.

**1a was then measured and does not clear the gate** (§3, "What memory could be freed"). How to
free the memory was then decided by the coordinator (2026-12-05): **store today's geometry
smaller first** ("packing"), which fits the rule you accepted, no phone rows until memory is freed
from today's board, with budgets unchanged. It covers every layer, decks and embedded rails
included, with same values only and no visible change. 1a and D1 are built only if heap is still
over 340 MB after packing, and D1 comes back to you first because people would see it.

## What was decided

1. **A white band beside the board.** East rows draw white until you go to them. At an opening
   view that is 13.6 km² of white, 1.2–1.5 km east of the opening targets. Recommendation: yes.
2. **White boards may go white again at any distance.** On a phone, loading an east row first
   sends every other east row, R16 and row 1 back to white, unless something needs it. That
   includes the row next door, and row 1 from about 1.8 km on the BofA opening view. Today an
   unwanted board goes white in view only past 5 km. Recommendation: yes.
3. **The edge is x 3500**, so Inman Park/Reynoldstown station (platforms x 3558–3701, M, OSM) sits
   wholly outside and comes with a later step east. The other choice is x 3750, which takes it in.
   Recommendation: 3500.
4. **No row opens on phones until memory is freed from today's board** (increment 1a). The budgets
   don't move (§3). Recommendation: yes.
5. **Rows, not tiles by neighbourhood.** On 2026-11-27 you chose tiles underneath and
   neighbourhoods on top, each neighbourhood filling in together. This plan uses rows that match
   today's board, so a neighbourhood fills in a row at a time. Recommendation: rows.

## 1. Extent and rows

**x 1800 … 3500, z −6500 … 1500: 13.6 km²** (lon −84.372 … −84.354). Today's board plus row 1
is x −1000 … 1800.

![The strip and its rows](log/east-extension/extent.svg)

Rows keep today's z edges, so each row meets today's board along x 1800 at edges that already
exist. This replaces the draft's 800 m tile grid (decision 5): 13.6 km² doesn't need the tile
manager (#435). If the first row measures too heavy, rows split at x 2650.

| Row | z | km² | Meets (west) | Neighbourhoods (City layer, M) | Buildings /km² (Overture, M) | Wave |
|---|---|---:|---|---|---:|:---:|
| S1 | −6500 … −5700 | 1.36 | R16 | Morningside, Piedmont Heights | 394 | E |
| S2 | −5700 … −4900 | 1.36 | Brookwood Station | Morningside, Piedmont Heights | 683 | E |
| S3 | −4900 … −4100 | 1.36 | Brookwood South | Morningside | 799 | E |
| S4 | −4100 … −3300 | 1.36 | Midtown upper | Virginia-Highland, Morningside | 1,072 | B |
| S5 | −3300 … −2500 | 1.36 | Midtown central | Virginia-Highland, Midtown | 1,050 | B |
| **S6** | −2500 … −1700 | 1.36 | Midtown south | Poncey-Highland, Old Fourth Ward; **Ponce City Market** | 753 | **A** |
| S7 | −1700 … −1300 | 0.68 | North band | Old Fourth Ward, Poncey-Highland | 637 (S7+S8) | C |
| S8 | −1300 … −520 | 1.33 | North corner | Old Fourth Ward, Inman Park; Freedom Parkway | " | C |
| S9 | −520 … 280 | 1.36 | Sweet Auburn | Inman Park; **Krog Street tunnel**, MARTA, CSX | 799 | D |
| S10 | 280 … 1100 | 1.39 | King, south corner, south band | Reynoldstown, Cabbagetown, Grant Park; I-20 | 1,000 | D |
| S11 | 1100 … 1500 | 0.68 | Row 1 | Grant Park, Ormewood Park | 700 | F |

Building figures were counted over x 1800–3600. The western boards beside these rows have
220–530 buildings per km² (M), so the strip has about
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

**Left out by the 3500 edge:** the Moreland I-20 ramps (x 3378–4300 are cut), Freedom Parkway past
x 3500 (it runs to 3941), Little Five Points, and both Inman Park/Reynoldstown and
Edgewood/Candler Park stations. A train card can name a station that isn't on the board.

**S1 and S11** meet boards that are themselves unloadable (R16, row 1), so loading one needs two
white-floor boards at once. They open only once two rows can be resident (§3). S2–S10 stand on today's
always-loaded boards, and a link straight into one asks for that parent first.

**Gate for every row:** `pnpm lint:roads` and the crossing check pass, and you approve a matched
still sheet, day and night, Low and High, every camera saved. For the strip it covers I-20 at
Boulevard, the MARTA viaduct over Hulsey yard, the Krog Street tunnel, the trail at Ponce City
Market, Freedom Parkway at x 1800, and a followed train from King Memorial to the east edge. S9
and S10 also need the viaduct, CSX and I-20 surveyed first. The per-row checklist is
[expansion-checklist.md](expansion-checklist.md).

**Changed 2026-12-07:** S6 and S7 now meet at z −1930, just north of North Avenue, not at z −1700
where their western boards meet. S6 is −2500 to −1930 and S7 is −1930 to −1300, so Historic Fourth
Ward Park is whole in S7 and Ponce City Market whole in S6. S7 stands on the north band and also joins
Midtown south. The tables and counts above and below that were made before this use the old seam.

## 2. Streaming decisions (D2, D3, the far form)

**What the strip does** with rules City already has:

- East rows are **white-floor** boards, like row 1: white until wanted, and unloaded to white.
- A row is wanted when the camera target is on it or within 300 m, when a destination, camera
  link or search result lands in it, or when a followed vehicle is within 600 m.
- **Show full board leaves the east white**, as it leaves row 1 white today.
- The white file is one fetch of about 180 KB gz (E: 13 KiB/km², M). It is a static file, so
  there is no per-visitor server cost.

| Question | Recommendation | Why |
|---|---|---|
| **D2. A closer far switch on Low** | **Not for the strip.** Revisit for the 56 km² Buckhead board | The strip doesn't load by distance, so a switch changes nothing in it. It would only change how today's board looks |
| **D3. Which areas get detail, which stay white** | The row under the target is full; every other east row is white. Two candidates: nearest the target first. No in-between tier for east rows | Loading by distance can't fit: from the phone's BofA view, 9 of 11 rows are within 5 km and 6 within 2.5 km (M, geometry). Room is for one or two (§3) |
| **Coloured far form** | **Don't build one now** | A coloured far form exists (`whitefar=off`), and you chose white on 2026-11-28. Boxes for the strip would be resident memory the budget doesn't have. The far-LOD owner owns it |

**What you would see.** The strip is white from every opening view until you go there. From the
Centennial shot, which looks south-east, it is likely in frame in the distance; the white PR's
stills will show it. Pan east and the row you reach dissolves into colour over 1 s. On a phone,
with one resident row, crossing into the next row sends the one behind back to white first, so for a
few seconds both are white while the new one builds. The first PR times one row filling in on a
throttled phone profile; the white PR's walk times the swap once there are two rows. With reduced motion the changes happen at once, without the dissolve.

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

**The white strip is not free.** 13.6 km² at 0.17 MB/km² (M) is **+2.3 MB geometry and about
+3 MB heap on every view** (E), plus about 110k triangles (1.41M → 1.52M of 2.06M).

| Entry (r30, M) | Geometry now | With the white strip (E) | Limit |
|---|---:|---:|---|
| `low` (opening view) | 163.4 | 165.7 | ceiling 190 |
| `low-board` | 141.5 | 143.8 | ceiling 190, reserve 25 |
| `low-row1-visit` | 184.9 | 187.2 | ceiling 190 |
| `low-row1-stay` | **189.9** | **192.2** | target 190, no ceiling |
| `low` heap after GC | 304 | 307 | ceiling 340 |

`low-row1-stay` goes over its target. It has no ceiling, but the PR that adds the white must either
find 2.3 MB or have the coordinator re-base the target. I haven't found the 2.3 MB yet. The opening
view also passes the streaming driver's 165 MB trigger. Nothing is unloadable there, so nothing
churns, but visited white boards will then unload as soon as the rules allow.

**One east row** (about 1.36 km²): **12 MB geometry and 25 MB heap** (E; likely 9–15 and 12–32). The
basis is row 1 (4.5 and 8 MB/km², M) and R16 (7.2 and 19, M). Both have fewer buildings per km² than
most east rows, so treat the low end as unlikely. The first row's measurement replaces this.

| At the opening view | Geometry (190) | Heap (340) |
|---|---:|---:|
| Today + white (E) | 165.7 | 307 |
| + 1 row (E) | **177.7** | **332** |
| + 2 rows (E) | 189.7 | **357, over** |

**Away from the openers it doesn't fit** (r30 views with no east row, plus the white and one row,
E):

| View | Today (M) | With one east row (E) | Limit |
|---|---|---|---|
| 900 m orbit after a visit (`low-row1-visit`) | 184.9 / 327 | **199 / 355** | 190 / 340 |
| Street view near z −3300 (high-water tour) | 193.7 / 333 | **208 / 361**, at least | 190 / 340 |

The street figure is a floor: it leaves out the new row's own near houses. No budget entry holds a
close view today.

**At the strip's edge, loaded fresh** (main `a003e134`, 2026-12-04; 600 m orbit on x 1750, north
up, 50° tilt, 14:00; phone readings at the A16 viewport; geometry / heap after GC, MB). The
"with one row" column adds the white and one row to the Low reading (E):

| View | Low (M) | Low with one row (E) | High (M) |
|---|---:|---:|---:|
| Beside S6, Ponce City Market (z −2100) | 173.0 / 308 | 187 / 336 | 260.1 / 395 |
| Beside S4, Virginia-Highland (z −3700) | 179.1 / 313 | **193 / 341** | 266.6 / 402 |
| Beside S9, Inman Park (z −100) | 160.0 / 306 | 174 / 334 | 256.3 / 391 |
| Centennial opening, same viewports | 169.1 / 303 | 183 / 331 | 253.0 / 388 |

A visitor who arrives straight at S6 or S9 would fit, S6 by only 3 MB and 4 MB. S4 doesn't, and
neither do the views after travel above. These readings have only today's houses, not the row's.

**So the budgets stay, and rows wait for 1a.** The margins that do exist are smaller than the
uncertainty in a row's size (9–15 MB, 12–32 MB). No east row opens on phones until increment 1a has
landed and a measured close view with the row mounted reads under 190 MB geometry and 340 MB heap.
Raising a ceiling instead would be your call, and I don't recommend it.

**What unmounts.** R16, row 1 and the east rows can. Today's 12 areas can't: only 1a, which frees
their detail where it isn't seen, gets memory from them.

**R16 after Show full board.** City never clears that request, so with the north included R16 stays
mounted for the session. An east row then would read about 376 MB of heap (r30's 351 with R16 held,
plus 25, E). So the full-board hold ends when an east row is wanted, and R16 can be freed.

**Why today's rules aren't enough.** An unwanted board dissolves to white in view only past 5 km
(D5). At the openers, 7–11 of the 11 rows are within 5 km of the eye (M, geometry), so a visited
row would stay for the rest of the session. And the session trigger reads geometry only, so
nothing watches heap.

**Proposed rule:**

- **One east row at a time on phones** (two once 1a has been measured with two), and one on High.
- **Evict, then build.** Before a row builds, every other east row, R16 and row 1 that nothing
  needs dissolves to white and is freed, however close (decision 2). The peak never holds one extra.
- **Seam views show one side white** with one row. The row under the target wins, with hysteresis
  so a wobble at an edge doesn't swap them.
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

**The expected peak** with that rule at the opening views is the "+ 1 row" line: about 178 MB and
332 MB heap.

### What memory could be freed

An earlier version of this section estimated that 1a would free 20–40 MB at a close view. That was
wrong. Measured on 2026-12-05 (main `a8cc95ae`, Low, A16 viewport, fresh loads, 600 m orbit on
x 1750 unless said), the building layers of today's areas by what a rule lets go:

| View | 1a as designed: past 1.5 × the fog | Also everything out of frame (D1) | Short by, with one row (E): geometry / heap |
|---|---:|---:|---:|
| Beside S4 | 1.6 MB | 31 MB | 3 / 1 |
| Beside S6 | 4.2 MB | 28 MB | fits |
| Beside S9 | 21 MB (29 with landmark cells) | 30 MB | fits |
| 900 m after a visit (z −4500) | 1.6 MB | not measured | 9 / 15 |
| Street view (z −3300) | 7.5 MB | 20 MB | 18 / 21, at least |
| Opening views | 0 | not measured | fit |

The shortfalls are the earlier tables' readings (r30 for the last two travelled views). The out of
frame figures test each area's box against the view's frustum offline (E). D1 would also turn
buildings white behind the camera and rebuild them on every rotation, and Sam allowed it only under
budget pressure after the blink check has measured it. The heap that demotion frees can't be read
until it is built.

**Storing today's geometry smaller** needs no rule or look change and no rebuilding:

- **Heap moves with geometry bytes.** With `?perf&pack=off`, which stores building normals and
  colours as floats, `low` reads +15.2 MB geometry and +15 MB heap (M), and `low-board` +15.3 and
  +15.
- **About 54 MB of normals and colours are still floats** at the Centennial opening (M). As bytes
  they would take a quarter of that: **up to about 40 MB** of geometry and heap (E, upper bound:
  some may have to stay float).
- **Where they are** (normals + colours, M): decks and embedded rails 17.8 MB (road-kit's); 9 large
  meshes not yet identified 10 MB; streetcar, North Line, freight and MARTA track about 9 MB; yards,
  joins, landmarks and the rest.
- **The care it needs** is #826's: byte arrays read through `getX` slow down, readers of those
  arrays must be checked, and a pixel A/B must show no change.

**High** (E): white +2.3 MB. A row costs about 31 MB of ground texture (21.8 MB/km², M) and
25–45 MB of geometry (no clean per-board figure on High). Opening: 253 → 255 of 300 geometry,
389 of 460 heap, 772 of 890 texture (M). One row fits at most, and only if it measures at the low
end. Close views are already near the limit (287 MB at the same tour point, M). High has one
program of headroom, so the strip adds none.

**The tests that guard it:**

| Test | Holds |
|---|---|
| `low-east-stay` / `low-east-visit` (new) | The row mounts, unmounts, and `frees` its memory. Report-only until 1a, then ceilings **190 geometry and 340 heap** with the row mounted and after |
| `low-east-walk` (new) | A walk down three rows ends with only the allowed row resident, under both ceilings. Needs a new check of the resident row ids: `areas` is only a minimum |
| `high-east-walk` (new) | The same at 300 and 460 |
| `residency.test.ts` | The cap, evict-before-build, and the seam hysteresis |
| A peak figure in the perf summary (new) | Geometry sampled all through each build, not only at mount, so an old row still held while the new one allocates shows. Entries report only the end of a route today |

## 4. First PR after this plan: row S6 behind `?east=1`

Its job is to replace the estimates in §3 with measurements.

- **Data:** a pinned pack for S6 as row 1 has (OSM extract, Overture heights), ground baked against
  Midtown south's edge, and its white file.
- **City:** S6 in the section tables as a white-floor board, as row 1 is. (The streaming plan §7
  expected the strip to be the first to load `boards.json` at run time. That change is left until
  wave B, so it doesn't hold up the measurement.) the western board's edge at x 1800
  built as a join only under `?east=1` (the way the south band does at z 1100); the 300 m load rule.
- **Not in it:** the cap, the other rows' white, landmark work, new materials or programs. With one
  row, today's camera clamp works as it does at row 1.
- **Also:** `core/carry.ts` `CITY_AREA` stops at x 1800, so a 2D view east of it can't carry into
  City until the row widens it, under the flag, to the built row's own footprint, not the whole
  strip.
- **Done when:** with the flag off, today's board is unchanged (no new fetch, same ground); the row
  mounts, unmounts and leaves no trace (the Node test row 1 has); `low-east-stay` and
  `low-east-visit` report geometry and heap on Low and High, plus the close view over Ponce City
  Market; road lint opens S6 under the flag, lists it in its results and passes (today it opens the
  full board, which leaves white-floor rows out, so a clean run could miss it); stills from the
  three openers and the row, day and night.
- **Needs:** road-kit's say on S6's decks and carve, which it owns.
- **Open to check in it:** where east trees come from (row 1's pack has none), and what the x 1800
  seam costs (the snapshot kept for unloading is 1–2 MB, E).
- **Deploy:** `pnpm data`, `data:bake`, rebuild `web/dist`, redeploy.

### What PR 1 measured (2026-12-05)

S6 behind `?east=1`, Low and High, A16 viewport (384×692), fresh loads, 14:00. Geometry / heap
after GC, MB; "off" is without the flag.

| View | Low off | Low on | High off | High on |
|---|---:|---:|---:|---:|
| Centennial opening | 163.8 / 298 | 164.1 / 299 | 235.0 / 370 | 235.3 / 371 |
| BofA opening | 149.1 / 298 | 149.4 / 298 | 235.0 / 370 | 235.3 / 371 |
| 600 m on x 1750, z −2100 | 167.8 / 303 | 177.3 / 316 | 242.3 / 378 | 258.6 / 397 |
| 600 m over Ponce City Market | not read | 174.7 / 317 | not read | 260.5 / 399 |
| 900 m on x 1750, z −2100 | 162.6 / 302 | 169.9 / 312 | 240.5 / 376 | 253.5 / 392 |
| 900 m over Ponce City Market | not read | 169.7 / 312 | not read | 253.1 / 392 |

- **One row costs** about +9.5 MB geometry and +13 MB heap on Low at the 600 m view, against 12
  and 25 estimated in §3. High: +16.3 geometry, +19 heap and +29 texture.
- **S6's white** is 22 KB gzipped (891 masses) and +0.3 MB geometry. The other ten rows aren't
  built, so the strip's +2.3 MB is still an estimate.
- **Build work** for S6: 69–91 ms on Low, 111–146 ms on High, unthrottled; 592 ms at 6× CPU. The
  6× `eastvisit` run had no long task in its sample (163 ms during load).
- **PR 2, the row's look** (2026-12-05): the Eastside Trail is in (OSM tags it `railway=abandoned`,
which the bake dropped), the x 1800 seam carries both boards' road ink, and each area clips its own
scenery. Ponce City Market is generic massing. The readings above predate the trail.

**The travelled views** weren't read for PR 1. They were read afterwards, below.
- **Trees:** the same canopy bake as row 1 (`expanded_canopy.py --east-row`) with the western
  row's crowns along the seam: 1,775 crowns, 732 on Low. Crown centres and sizes are inferred.

**The travelled views** (2026-12-05, main `cc76242b`, which has the track packing but not the deck packing; A16 viewport on
Low, 1440×900 at 2× on High; one session each; geometry / heap after GC, MB). Only S6's white
exists, so the other rows' white (about +2 MB geometry, estimated) is not in these.

| View | Low without | Low with S6 | High without | High with S6 |
|---|---:|---:|---:|---:|
| 900 m at z −4500 after a row 1 visit | 173.1 / 315 | 178.8 / 325 | 259.8 / 397 | 271.1 / 412 |
| Street view at z −3300 (high-water tour) | 182.0 / 320 | 190.5 / 332 | 263.0 / 402 | 276.6 / 419 |

- **How:** the `row1visit` route with `stream=eager`, and release 30's tour script up to its
  z −3300 stop. With S6, the session visits it first, and it is still mounted at the reading.
- **Low unloads S6 by itself** during the tour. The street figure with S6 comes from visiting it
  again and returning to the same camera (two runs, both 190.5 / 332). High kept it mounted.
- **Against §3's estimates** (199 / 355 and 208 / 361): on Low the 900 m view fits, and the
  street view is 0.5 MB over the 190 geometry target with 8 MB of heap to spare. With the full
  white strip it would be about 2.5 MB over (estimated). 1a alone was read as freeing 7.5 MB at a
  street view, before the packing, so these don't call for D1.
- The R16 leg of the same tour reads 195.4 / 359 on Low with or without the flag.

Then, in order: the white strip with the cap; 1a; wave A opens; wave B. Waves can be built behind
the flag before 1a, but none opens on phones.

Landmarks (Ponce City Market first) follow the AGENTS.md photo, dimension and night rules, as
their own PRs, and add no programs.

## 5. The other ten rows' data (2026-12-06)

S1–S5 and S7–S11 are staged like S6 (`square_board.py --section east-rows`): ground baked from the
USGS 1 m tiles, OSM archived in `source-east/`, Overture heights frozen in `overture/`, crowns in
`expanded-canopy/`. Ids are `east-s<N>`; parents are the "Meets" column above, and S10 stands on
`king` (it also meets the south corner and south band). Nothing a visitor sees changes without
`?east=1`: the new files are fetched only by rows that load under the flag, and `SquareMosaic.joins`
drops a parent's join to an east row unless the mosaic has east on.

| Row | Buildings | Roads | Crowns | context gz | ground gz | crowns gz | OSM archive | Overture |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| S1 | 474 | 607 | 2,194 | 55 KB | 52 KB | 13 KB | 214 KB | 4 KB |
| S2 | 813 | 306 | 2,988 | 70 KB | 58 KB | 18 KB | 209 KB | 6 KB |
| S3 | 897 | 428 | 2,654 | 69 KB | 59 KB | 16 KB | 240 KB | 8 KB |
| S4 | 1,167 | 407 | 2,768 | 82 KB | 59 KB | 17 KB | 276 KB | 10 KB |
| S5 | 1,172 | 836 | 2,176 | 96 KB | 52 KB | 13 KB | 322 KB | 10 KB |
| S6 | 890 | 1,087 | 1,775 | 88 KB | 53 KB | 11 KB | 337 KB | 8 KB |
| S7 | 269 | 452 | 983 | 37 KB | 28 KB | 6 KB | 161 KB | 3 KB |
| S8 | 794 | 687 | 1,930 | 71 KB | 48 KB | 12 KB | 269 KB | 7 KB |
| S9 | 981 | 885 | 1,176 | 77 KB | 43 KB | 7 KB | 298 KB | 8 KB |
| S10 | 1,210 | 1,061 | 1,530 | 91 KB | 48 KB | 10 KB | 318 KB | 8 KB |
| S11 | 382 | 372 | 869 | 33 KB | 24 KB | 6 KB | 157 KB | 4 KB |

The archive is the pipeline's input and never ships. A row costs a visitor its context, ground and
crowns (70–160 KB gz a row). The white file for all eleven rows is 207,164 bytes gz
(S6 alone was 22,449). Every row's DEM has 0 NoData nodes, and every seam passes `verifySeam`
against its parent. S1 and S11 load only with R16 or Summerhill north resident, which City does
not offer under `?east=1` alone yet.

Landmarks seen in the OSM names, for later: S1 Morningside Nature Preserve; S2 Wildwood Park, Rock
Spring Presbyterian; S3 Piedmont Park, the Atlanta Botanical Garden, Haygood Memorial Methodist;
S4 Piedmont Park, Orme Park; S5 Piedmont Park, Midtown High
School, Park Tavern, Midtown Promenade; S7 Carter Presidential Library, Freedom Park, Historic
Fourth Ward Park; S8 Springvale Park, Inman Park–Moreland; S9 MLK Birth Home, Freedom Hall, the
fire station, the MARTA East Line; S10 Trees Atlanta Kendeda Center, Cabbagetown, the Abernathy
Freeway; S11 Grant Park. Odd: S9 and S10 show the CSX/MARTA corridor as bare grass with road ink
across it, and S8 has one bridge run ending at x 1800 (Freedom Parkway).

## Risks

- **A row is heavier than 25 MB of heap.** Rows split at x 2650, or phones keep the east white
  at close views. The first PR tells us.
- **The seam to today's board.** The south band gained a join on its south edge for row 1. A
  join added on an east edge is untried. Several boards along one edge already work (downtown's
  east side).
- **Chains.** A seam between two east rows only matters once two can be resident.
- **Camera over white** is new behaviour: height, picking and follow over an unloaded row all need
  checking in the white PR.
- **1a is the riskiest increment** (rebuilding building layers in place;
  [streaming-plan.md](streaming-plan.md) §10), and as designed it frees too little at the views
  that fail (§3).

## How these numbers were made

- Memory: r30's `test:perf` log and high-water tour
  (`~/Developer/releases/sim-atlanta-release-43d4a916-evidence/` on the Studio). The edge views are
  `scripts/perf-run.mjs` runs under the perf lock
  (`~/Developer/streaming-evidence/east-plan/`).
- The 2026-12-05 figures: `~/Developer/streaming-evidence/1a/` (dev server for the per-area and
  per-layer bytes, `perf-budget.mjs` for `pack=off`), under the perf lock.
- Buildings: Overture `2026-11-18.0` building centroids and footprints per row.
- Distances: eye to row box for the three opening shots (`city/opening-shots.ts`) at 1.6:1 and
  A16 portrait, with the eye at the shot's tilt and distance and the ground at y 0.
- Neighbourhoods: `data/ga/neighborhoods.json` on a 50 m raster
  ([tool](log/east-extension/tools/nb.py)).

## Reviews

**Architect review, 2026-12-04.** Added: the camera clamp over white (a one-row limit would otherwise
trap the camera), S1 and S11 waiting for two resident rows, the cap covering R16 and row 1, R16 held after
Show full board, draw calls and the 16-box ink limit for the white, and `CITY_AREA`. Not folded in:
splitting rows at x 2650 now, since the first row's measurement should decide it.

**Product design review, 2026-12-04.** Added: what a phone shows while swapping rows (the earlier
text said the old row stayed, which a cap of 1 makes untrue), the Key line, display names for
failed rows, search and link behaviour, and what Show full board frames. Not folded in: a loading
indicator on the white row. Row 1 has none, and the first PR's timing says whether one is needed.
