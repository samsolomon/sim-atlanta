# GA 400 and the Red Line: one centreline, two heights

28 December 2026 · Refs #1244, #1309 · GA 400 road owner, branch samsolomon/ga400-road from `94eece258`
Status: **separate heights and one shared rebake agreed by the coordinator. Both owners have signed, every owner has agreed the rebake list, and the coordinator has approved the ground with the edits below.** Measurements only, no road code.

## What to agree

1. **One reference line: the midline between the two Red tracks.** Both carriageways are offsets from it. The highway's own midline stays within 2.4 m of the rail midline from z −9366 to the strip edge (median 0.13 m), so neither side needs moving.
2. **Two heights, not one.** The brief asked for one deck height. The survey rules that out: the rail bed runs from 7.7 m above the road to 1.3 m below it. The road and rail share a datum (NAVD88; City y is that minus 323.8) and a station number, and each keeps its own measured level.
3. **The numbers live in [median.csv](../../pipeline/prototypes/ga400/median.csv)**, every 10 m. `design_bed` is the shared bed for both tracks. `sb_y` and `nb_y` are the road treads. Offsets are metres east (+) or west (−) of the midline, square to the tangent `tx, tz`.
4. **Nobody takes these heights from the baked strip ground.** It is up to 5.7 m too low under the rail and up to 6.2 m too high on the road (see below).

South of the median the highway runs alone, on its own two axes: [carriageways.csv](../../pipeline/prototypes/ga400/carriageways.csv). South of station 780 the two tracks keep separate levels, in `w_bed` and `e_bed`. The approved Canterbury table supplies them up to about station 740.

## The levels

Station 0 is at the Canterbury split. Metres, NAVD88. Offsets are west road / west track / east track / east road.

| Station | x, z | Offsets | West road | Rail bed | East road | What is there |
|---:|---|---|---:|---:|---:|---|
| 700 | 2956, −9286 | −3.7 / −3.2 / 3.2 / 25.6 | 274.45 | 284.6 | 274.47 | Red deck crossing the west carriageway |
| 780 | 2961, −9366 | −14.1 / −2.9 / 2.9 / 17.4 | 274.45 | 282.12 | 274.49 | Median entry |
| 900 | 2955, −9486 | −16.9 / −2.8 / 2.8 / 15.8 | 272.88 | 278.72 | 273.42 | Deck gives way to a walled bank |
| 1100 | 2902, −9678 | −16.3 / −3.1 / 3.1 / 16.6 | 268.91 | 272.70 | 269.46 | Bank |
| 1300 | 2799, −9848 | −16.7 / −3.8 / 3.8 / 16.2 | 269.10 | 270.89 | 269.63 | Under the Gold Line and NS bridges |
| 1500 | 2652, −9983 | −15.9 / −2.3 / 2.3 / 17.0 | 275.09 | 276.36 | 275.44 | North of the Bynum footbridge |
| 1840 | 2380, −10187 | −16.4 / −2.7 / 2.7 / 15.6 | 286.24 | 286.52 | 285.51 | Financial Center, south mouth |
| 2040 | 2259, −10345 | −15.7 / −3.6 / 3.6 / 16.2 | 291.97 | 291.87 | 291.36 | Financial Center, north mouth |
| 2110 | 2225, −10406 | −17.7 / −4.9 / 4.9 / 17.7 | 292.84 | 292.21 | 292.46 | Under Peachtree |
| 2310 | 2138, −10587 | −19.6 / −5.9 / 5.9 / 19.0 | 292.11 | **291.00** | 292.06 | Buckhead platform centre. **Working level for the station** |
| 2600 | 2027, −10854 | −19.1 / −2.9 / 2.9 / 17.7 | 284.88 | 286.28 | 284.29 | South of Lenox Road |
| 3040 | 2025, −11292 | −14.8 / −2.3 / 2.3 / 15.7 | 280.53 | 281.73 | 280.49 | Strip edge |

**Buckhead berth.** One grade for both tracks from station 2230 to 2390 (z −10514 to −10659): bed 291.00 at (2138.31, −10586.68), tangent (−0.4324, −0.9017), falling 0.863% northbound, with 20 m blends. The measured beds stay within 0.07 m of it. The track owner has accepted it. It is the station owner's working level unless lidar at the platform says otherwise. The bed is 1.1 m below the road here. It replaces the planner's provisional 292.86 rail base, and rules out a railhead near 287.5: of 1,098 returns in the trench, one is below 290 m, and the island top shows at 292.0 to 292.2.

**Steepest grade over any 100 m**, measured along the track or road:

| Line | Grade | Where |
|---|---:|---|
| Red and Gold, shared approach north of the bores | 3.11% | z −8058 to −8152 |
| Red Line in the median | 3.05% | z −9535 to −9631 |
| GA 400 west road beside the rail | 3.35% | z −10044 to −10102 |
| GA 400 east road beside the rail | 3.24% | z −10037 to −10094 |

No rail grade reaches 4%. The steepest single piece of track is 3.20%. The track owner computed the rail figures separately and got the same result.

## Section: the ground before and after

[![Section along the Red Line and GA 400 with the strip ground now and corrected](../log/ga400-road/section.png)](../log/ga400-road/section.png)

*Along the Red Line from the North Line bores to the Buckhead strip edge. Brown is the baked ground now. Dashed green is the corrected ground, computed on the bake's own 5 m grid. It has not been baked. Both are read from the two triangles City draws in each cell. Heights are stretched 31 times. Numbers every 10 m: [section.csv](../log/ga400-road/section.csv).*

- **The bank cannot come from the ground.** It stands up to 5.7 m above the road, with its walls 1 to 3 m from the road edge, and the grid has a node every 5 m. Raising the grid there pushes ground through the road, so the track owner builds the bank as a mesh and the ground stays at road level. They have agreed to own its top, walls, shared barrier and the exposed ballast sides.
- **The other errors can be corrected.** The corrected ground stays below both roads across their full width.
- **The ground under the rail is now smooth.** The first version jumped by up to 1.4 m, because grid nodes alternated between bed and road level. In the median the ground now follows the lower road, and changes against the bed by at most 0.23 m in 10 m. Trains follow the bed, never the ground.
- **The track sides have to reach further down as a result:** up to 2.8 m at station 1200, easing to about 1.8 m by 1340 and staying within that to the Financial Center. North of Buckhead station it is up to 2.4 m. The track owner accepted 2.7 m and 2.3 m, at no change in price. They later accepted 2.8 m and 2.4 m, with no change in triangles. It is 1.8 m at the end of the short bridge at station −610.

[![Ground under the rail before and after smoothing](../log/ga400-road/smoothing.png)](../log/ga400-road/smoothing.png)

*Corrected ground before and after smoothing, in the two stretches the coordinator picked out. Drawn from the first version of the rule. The section above uses the bake's own code.*

Rebuild with `python pipeline/prototypes/ga400/section.py WORLD TRACK OUT`.

## How sure each number is

Source: archived USGS 3DEP returns (B2 and B3, 2018) every 5 m along [OSM axes](https://www.openstreetmap.org/copyright), smoothed as in the Canterbury table. The tier columns say `m` measured, `c` Canterbury, `d` USGS bare-earth grid, `i` interpolated.

- **Measured:** about three quarters of the road rows in the shared table. The fit is within 0.09 m of the returns on the roads. On the tracks it is within 0.25 m, and worse only by the split, where Canterbury's values replace it. My independent track levels matched Canterbury's within 0.12 m from station 100 north.
- **Rail bank, stations 900–1190:** measured, but from returns tagged as vegetation. Where those overlap deck or ground returns they read about 0.25 m high, so the bed here may be up to 0.25 m too high.
- **Bare-earth grid:** everything north of z −11025, plus short gaps on the west road at z −7508 to −7618 and the east road at z −10065 to −10082. On the roads elsewhere it agrees with the returns within 0.04 m at the 95th percentile.
- **Interpolated:** under the Financial Center (about 150 m), Peachtree, Lenox Road, the pedestrian bridges, the Gold Line and NS bridges, and parts of the station roof.
- **Plan position is OpenStreetMap, checked against [USGS NAIP](https://imagery.nationalmap.gov/arcgis/rest/services/USGSNAIPImagery/ImageServer) aerial images** (0.6 m pixels, viewed 28 December 2026, not committed). I averaged the image along each axis and compared the paint lines with it.
  - *Track midline:* the pale pair between the two tracks centres within 0.7 m of it at nine of ten stretches from station 800 to 3035. At Buckhead station the roof hides it. This assumes the pair sits midway between the tracks.
  - *Roads:* the lane lines centre within 1.0 m of both roads in the median, and within about 1.3 m south of it. The west road is painted about 0.9 m nearer the rail than mapped at stations 800 to 1180.
  - *Not settled:* single rails are too fine to see, so the spacing between the two tracks is still OpenStreetMap's. Nothing is visible under the Financial Center, Peachtree or Lenox Road, and tree shadow hides most of the west road at stations 1590 to 1790. I did not check the ramps.

Rebuild both files with the [survey archive](../../pipeline/prototypes/ga400/README.md): `python pipeline/prototypes/ga400/centreline.py ARCHIVE`. Two runs gave identical bytes.

## What the baked ground gets wrong

Checked against the latest archived strip bake (Resurgens). The [change list](#what-the-one-rebake-must-change) says what to do about each.

| Where | Error | Cause |
|---|---|---|
| Rail, stations 900–1190 | 5.7 m low, easing to about 3 m | A walled bank, 13 to 15.5 m wide, is tagged as vegetation in the survey, so the bare-earth grid leaves it out |
| Rail, most other open track | 0.5 to 1.2 m low | The rail reservation lowers its corridor |
| West road under Peachtree | 3.8 m high | The grid bridges the cut |
| East road under the Financial Center | 6.2 m high | Same |
| Both roads at Lenox Road | 1 to 2 m high | Same |
| Both roads at Buckhead station | 0.5 to 0.9 m low | The station cut spreads into the road |

## What the one rebake must change

**Now in code, not baked.** `pipeline/scripts/tile_ground.json` holds the levels and `tile_ground.py` applies them as the last step of `tile_reserves.py`. I applied it in memory to the Resurgens bake and sampled the full-detail surface City draws, two triangles a cell. Ground is now at least 0.07 m below both roads, every track's ballast (1.6 m each side) and the Canterbury and Gold decks. Before, it covered about half of the road samples, by up to 9.6 m. The bake's own `reserve()` step, run in memory from the archived inputs, reproduces the Resurgens ground except at 106 nodes (I left out the trees that shape parking lots), and adds no change in the bake's outer margin. Nothing south of z −8105 changes.

**The far ground clears the tracks too.** City draws a coarse ground on every strip square except the nearest two (Low) or four (High), with one height every 50 m. It stood over the Red tracks for about 20% of their length and the Gold for about 10%, by up to 6.6 m. Seven squares now carry their own far mesh, with extra ground nodes where the shared one covered a track. The remainder is lowered, by at most 2.9 m. Every open metre of both branches, with 1.6 m of ballast each side, is now at least 0.2 m above it.

- **Price:** 2,342 triangles with the whole strip far, on both tiers, and seven small index files. No draws or programs. At the join that leaves about 25,400 of the 27,732 Low triangles.
- **The far road is not fixed.** The far ground still stands up to 7.7 m above the GA 400 levels. The far road is paint on that ground, so nothing is hidden. The near road must be drawn only on full-detail squares.

**The walls come with the opening.** The cuts leave bare steps of up to 9 m at stations 1350 to 1750 and up to 10 m at Lenox Road. The road owner draws walls there in step (c). `tile_ground.json` lists both places as `unwalled`, and a test fails if the strip is switched on while that list has entries.

**Accepted by the track owner and the coordinator on 28 December 2026.** The code differs from the rules below, which the owners agreed earlier:

| | Agreed | In the code | Why |
|---|---|---|---|
| Roads | Nodes within 14.2 m go to road level | Within 7.1 m. Past that, a node drops only as far as needed to keep ground off the road | 14.2 m flattened the banks beside the road |
| Red and Gold tracks | Nodes within 8 m | Within 5 m of each track, and within 8 m of the midline in the median | Tracks spread to 13.5 m apart at Buckhead. 8 m widened the embankments |
| Short bridge, north end | z −8282 | z −8297 | The survey shows the embankment starting there |
| Old corridor and `MEDIAN` rules | Replaced | Still run first, with the new levels on top | They also grade Lindbergh and the yard lead |
| Gold, z −9920 to −10054 | "Cut" to the fitted bed | Also adds up to 6.1 m at z −9925 | The survey shows ground at bed level there |
| Ground added north of the short bridge | 3.6 m under the midline | Up to 4.5 m at the edge of the embankment | Same rule, read at a node, not the midline |
| Track sides reach down | 2.66 m at station 1200, up to 2.3 m north of Buckhead | 2.8 m and 2.4 m | Clearing the road edges lowers some median nodes |

The lead runs it once, at integration. **Agreement:** the track, Phipps and Lenox owners agreed on 28 December 2026, with the track owner's corrections included below.

1. **Ground under both roads**, stations 330 to 3040: every node within 14.2 m of a carriageway centre goes to the road level minus 0.2 m. That is half the road plus one grid diagonal, so no cell under the road keeps an old height.
2. **Ground under the Red Line in the open**, stations −780 to −620, −570 to −20 and 1190 to 3040: nodes within 8 m of the midline go to the bed minus 0.2 m.
3. **Where both claim a node, the lower one wins.** Neither surface can then be buried. In the median, stations 1190 to 3040, the rail claims the lower of its bed and the two roads, minus 0.2 m. This is what keeps the ground smooth.
4. **Leave the ground alone** over the bores, under the Canterbury deck and the short bridge, and along the walled bank (stations 890 to 1190), apart from rule 1. Under a deck, lower it only where it would show through the bed.
   **Bank: excluded from ground, owned by buckhead-track.** The lead decided this on 28 December 2026. The track owner's per-view price has to include it.
5. **Replace two old rules for the Red Line** in `pipeline/scripts/tile_reserves.py`: the `MEDIAN` height list, and the corridor rule, which smooths the ground across the rail and its lower surroundings and then takes off 0.2 m. Apply rules 1 to 3 after the step that restores the neutral ground at the Canterbury split.
   **Gold Line, from the track owner (I have not checked these numbers).** Beds come from `web/src/city/tiles/buckhead-track.json` at `fb24db5a7`. West track first, then east:
   - Open ground within 8 m of each axis goes to the bed minus 0.2 m.
   - From the split to z −9371 / −9373, only lower the ground, never raise it. This keeps the drops beside the bank and clears the flyover.
   - Under the bridge to z −9922 / −9920, leave the ground alone except where it would show through.
   - Then cut to the fitted bed as far as the southwest portals at z −10054 / −10048. Leave the Lenox lid alone. Resume at z −10339 / −10327 and continue to x 3500.
   - Use the fitted bed in place of the old fixed portal grades.
   - Leave Lindbergh, the yard, its lead and the original south approach unchanged.
6. **Buildings to skip**: seven ids for Phipps Plaza and six for Lenox Square, in `pipeline/scripts/tile_strip_skip.json`. The loader and the current Phipps ids are on samsolomon/phipps-city. The copy on samsolomon/lenox-square-city has the Lenox ids but only six for Phipps. Both sets are final, and neither mall needs a ground change. Lenox stills are still queued and could reopen that.
7. **Track data**: the bed heights in rule 2 come from this table and the track owner's `buckhead-track.json`. The track owner confirms that nothing else from the track has to be baked.
8. **Keep the painted road.** It is the free far view of GA 400, including where the real road is on a bridge. Paint left under a bridge may show up close. Decide that from a still, not in this bake.
9. **Order:** one rebake for all four owners (road, track, Phipps, Lenox), once the skip list is final.
10. **Afterwards:** pack, pin and rebuild `web/dist`, then:
    - compare the baked ground with section.csv and run the strip-off scan
    - run the ground audit, `pnpm audit:ground`
    - check the join seam at z −6500
    - compare Lindbergh and Armour Yard stills with today's approved views

The mainline south of station 330 needs no ground change. The mainline cut also lowers the ground under six ramps where they meet or cross it, by up to 6.7 m near z −10850 and −10920. Those ramp ends need a deck or a wall, to settle in the ramp step. They are off by more than 0.7 m only on bridges and at bridge ends, where the deck has to start earlier than OpenStreetMap says.

## Walls and the tunnel lid

The corrected ground cuts up to 6.0 m under the Financial Center and 4.0 m under Peachtree. The real road has walls there, so the GA 400 road owner draws them. This replaces the earlier plan, where the building owner drew the lid.

| Place | Stations | The road owner draws |
|---|---|---|
| Financial Center | about 1850 to 2045 | Tunnel walls, ceiling, both mouths and the lid, over both roads and both tracks |
| Peachtree | about 2065 to 2155 | Retaining walls beside both roads, up to the street deck |
| Lenox Road | about 2550 to 2750 | Walls or abutments beside both roads, up to 10 m. Agreed for step (c) |
| Other banks | about 1350 to 1750 | Steps of up to 9 m beside the east road and 7 m beside the west that the survey does not show. Walls, agreed for step (c) |

- **Handover to landmark placement: the top of the lid, a flat plane at 303.60 m NAVD88.** Everything above it, the three towers, garage and plaza, belongs to landmark placement and stands over the road. Nothing from the building may reach below that plane inside the tunnel outline.
- **Openings:** 6.6 m above the ground at each mouth, so 292.8 to 293.4 at the south end and 298.0 to 298.4 at the north. The outline comes from [afc.json](../../pipeline/prototypes/ga400/afc.json).
- **These are estimates.** The survey does not see under the building. The 303.60 m floor, wall positions and opening heights come from the [first massing study](../log/ga400-register/README.md#atlanta-financial-center--first-massing-review), and need checking against photos before drawing.

## Clashes

**Overhead, above a train.** Train top is bed + 0.07 + 3.92 m. "Deck top" is measured. The last column has to cover the bridge structure and the air gap. It is the tightest station under each deck.

| Crossing | Deck top | Train top | Left for structure and air |
|---|---:|---:|---:|
| NS freight, station 1267 | 278.4 | 274.5 | 3.9 |
| Gold Line, station 1300–1315 | 284.5 | 275.1 | 9.3 |
| Bynum footbridge, station 1485 | 282.5 | 279.9 | 2.6 |
| Financial Center, south mouth | 293.0 (assumed opening) | 290.5 | 2.5 |
| Peachtree, station 2090–2130 | 302.6 | 296.1 | 6.5 |
| Lenox Road, station 2625 | 292.5 | 289.5 | 3.0 |

**Bridge depth.** The lidar shows deck tops and nothing beneath them, so depth comes from the [National Bridge Inventory](https://www.fhwa.dot.gov/bridge/nbi.cfm) where it has the bridge. It lists the lowest clearance over the road.

| Bridge | Inventory | What it means here |
|---|---|---|
| Peachtree, 12107330 | 7.31 m clear, 3 spans, longest 25.9 m, prestressed girders, 1992 | Deck and girders at most 2.8 m. At least 3.7 m free above a train |
| Lenox Road, 12107340 | 5.28 m clear, 3 spans, longest 22.9 m, prestressed girders, 1992 | At most 3.0 m deep near station 2625. That limit alone does not prove clearance. A 1.5 m depth, my estimate for that span, leaves 1.5 m |
| NS freight and Bynum | Not listed | Unknown. To keep the track owner's 0.90 m gap, NS can be up to 3.0 m deep and Bynum up to 1.7 m |

The inventory calls Lenox Road "SR 141 (LOOP-CONN)". Its recorded latitude places it at z −10,896.

**The Red deck over the west carriageway** (stations 660–700): with the 1.45 m girder, 8.7 m clear at the tighter track. No rail pier may stand in the west road between stations 620 and 770, where the tracks cross it at a shallow angle.

**Side to side.** I allow a 14.25 m road (three lanes and shoulders) and a train swept 1.89 m each side of its track.

- Tightest between train and road edge: 2.0 m on the west at station 1970, under the Financial Center, and 3.0 m on the east at station 1230. Usually about 4.3 m. The imagery allows about 1 m of error in these gaps, so the 2.0 m could be 1.0 m.
- Tightest between bank wall and road edge: about 1 m on the east near station 960. The wall and the road barrier should be one structure there.
- **Proposed split:** the track owner draws everything between the bank walls, including the walls. I draw the road, shoulders and barriers. On the pinched stretch the wall is the barrier.

**Lindbergh to Buckhead.**

- GA 400 and the tracks are separate until station 660. The highway passes about 800 m east of Lindbergh station, so the two do not share a structure there.
- The road is on bridges at Sidney Marcus, over I-85 and over Creek Walk. Under them the ground stays.
- The Sidney Marcus and I-85 ramps meet the mainline at z −7950, −8084, −8199 and −8538. The ramps are now measured (below).
- The accepted northbound landing at z −7705 (266.55 m) still fits: this table has 266.5 m there.

## Ramps

[ramps.csv](../../pipeline/prototypes/ga400/ramps.csv) has a level every 5 m on the 54 Lenox and Sidney Marcus ways, from the same survey. Rebuild it with `python pipeline/prototypes/ga400/ramps.py ARCHIVE`. Two runs gave identical bytes. An end with no return of its own takes the level of the way it joins.

| Where a ramp meets the mainline | Ramp | Mainline |
|---|---:|---:|
| Northbound, z −8084 | 269.19 | 269.33 |
| Southbound, z −8199 | 272.87 | 272.76 |
| Southbound, z −8538 | 277.96 | 277.93 |
| Northbound, z −8709 | 275.52 | 275.61 |
| Southbound, z −10440 | 293.21 | 293.22 |
| Northbound, z −10443 | 292.81 | 292.77 |

- **Every ramp agrees with the mainline within 0.14 m**, so the joins need no invented heights.
- **Lenox Road deck:** 292.1 to 293.2, about 8 to 9 m above the baked ground.
- **I-85 to GA 400 north flyover:** the highest ramp, 279.8 at its top and up to 27 m above the ground, with a 6.3% grade.
- **Weakest numbers:** north of z −11025 the Lenox ramps use the bare-earth grid. The two that run to the strip edge have rows past it, which must be clipped.

## Price

GA 400 costs about **4.4 triangles per metre of carriageway**. That is the packed rate from the [first placement](../log/ga400-first/README.md): 20,256 triangles over 4.5 km of bridges with supports, and about 4,230 over 1 km at grade. Applying it to the rest of the corridor is an estimate. Low and High use the same mesh, but Low keeps two detail squares near the camera and High keeps four.

| View | Low triangles near | High triangles near | Far |
|---|---:|---:|---:|
| R16 join, camera target (1000, −6400) | 0 | 0 | 0 |
| Lindbergh | 11,600 | 14,400 | 0 |
| I-85 stack | 17,500 | 20,300 | 0 |
| GA 400 mid-strip (z −8700) | 12,200 | 19,300 | 0 |
| Buckhead station | 17,000 | 27,200 | 0 |
| Lenox station | 9,400 | 9,600 | 0 |
| Phipps | 150 | 150 | 0 |
| Strip-wide | 0 | 0 | 0 |

- **The join has one trap.** If the camera target sits at the join line east of x 1800, square 0/41/31 comes within the 400 m loading range and would add about 2,800 triangles. Its road must wait until R16 has gone. I will add a test for that.
- **Whole strip:** 15.2 km comes to about 67,000 triangles, against the planner's 36,000 Low and 40,000 High. Mine counts every ramp and never loads all at once, so use the per-view rows.
- **Walls and lid are extra:** about 600 triangles near, both tiers, in the Buckhead view. That is a count from the outline at 10 m steps, not a build. They have no far form.
- **Included:** GA 400 and its Lenox and Sidney Marcus ramps. **Not included:** I-85 itself, the Peachtree slab (about 1,900), the Financial Center above the lid, track (the track owner's price includes 560 for the bank), terrain splits at landings (440 for the one tested).
- **Draws:** the target is 0 extra, by merging into each square's existing mesh, as the [landing proof](../log/ga400-proof/README.md) did. Vertex limits allow it on Low. On High, squares 0/40/26 and 0/41/29 would end up close to the 65,535 limit of a small index, so check those two first. If supports cannot merge, allow 1 per loaded square: 2 Low, 4 High.
- **Programs and textures:** 0 and 0.
- **Memory:** about 57 bytes per triangle for both copies, from the packed study. Buckhead station is then about 0.9 MiB Low and 1.5 MiB High. At the planner's more cautious 120 bytes it is 1.9 and 3.1 MiB. Loading needs extra on top, and heap is not measured.
- **Far form:** today's painted road, at no cost. Bridges will read as flat paint until their square loads. That swap needs a look before it ships.
- **Low lean:** Buckhead station and the stack are the two to cut. Straight stretches at grade can use longer steps. My target is 12,000 Low in every view. That is a target, not a result.

**Does it fit?** Yes at every view measured, with wide room north of the join. These are today's totals from the City's own budget ledger, before GA 400, the through rail or the malls are added. The limits are 1,500,000 triangles, 220 draws and 98 MiB on Low, and 5,500,000, 220 and 208 MiB on High.

| View, camera target | Low triangles / draws / MiB | High triangles / draws / MiB |
|---|---:|---:|
| Join west, 1000, −6400 | 1,471,124 / 193 / 93.7 | 2,421,819 / 196 / 178.4 |
| Join west, highest while loading | 1,472,268 / 204 / 95.4 | 2,421,819 / 204 / 185.7 |
| Join east, 2000, −6400 | 987,194 / 123 / 58.3 | 1,465,698 / 126 / 112.4 |
| Join from the strip side, 2000, −6900 | 814,097 / 109 / 60.7 | 1,038,890 / 109 / 100.8 |
| Lindbergh, 2059, −7735 | 775,765 / 99 / 60.4 | 942,433 / 103 / 107.5 |
| Sidney Marcus and I-85 ramps, 2900, −8084 | 775,350 / 99 / 60.4 | 888,722 / 103 / 105.9 |
| GA 400 mid-strip, 2885, −8700 | 759,524 / 99 / 60.8 | 903,765 / 103 / 107.4 |
| Red deck over GA 400, 2935, −9265 | 763,580 / 99 / 61.3 | 911,677 / 103 / 108.4 |
| Median near Bynum, 2640, −9990 | 784,558 / 99 / 61.2 | 864,577 / 101 / 104.1 |
| Buckhead station, 2165, −10530 | 777,503 / 99 / 60.6 | 930,064 / 103 / 106.2 |
| Lenox station, 3084, −10173 | 756,032 / 99 / 60.5 | 886,710 / 103 / 105.7 |
| Phipps, 2724, −10979 | 752,317 / 99 / 60.1 | 779,672 / 99 / 97.8 |
| Strip-wide, 1500, −8600 from 8 km | 656,099 / 94 / 45.4 | 676,899 / 94 / 67.7 |

- **Buckhead station with everything priced so far** (road 17,000 / 27,200, walls and lid 600, track 14,378 / 20,978) comes to about 809,000 Low and 979,000 High.
- **The join is the only tight view.** Low has 27,732 triangles and 2.6 MiB left at its highest point, so GA 400 has to stay at zero there.
- **Programs:** 83 Low and 98 High at the join, 82 and 97 elsewhere. High's limit is 98, so the road can add none.
- **How it was measured:** the strip-on build of main `94eece258`, 1440 × 900, 540 m orbit, bearing 0, tilt 53, clear March afternoon, one run per tier. Each view was held until the ledger stopped changing for 2.5 s. The join figure matches the earlier skyline study exactly.
- **Not measured:** heap, frame time, a phone, night, or a view centred on the I-85 stack itself.

## Open, and who can answer

1. **Track owner:** keep the vertical curve smooth under the Financial Center near station 2010, where the interpolated grade changes by 1.2% in 10 m.
2. **Track owner:** the North Line seam at z −8040 is outside this table. They report 260.35 there implies a 6.3% climb, and are regrading it under cover.
3. **Me, before drawing the tunnel:** Financial Center opening heights, wall positions and lid level against photos.
4. **Lead:** the one rebake, at integration.
5. **Anyone with a source:** structural depth at NS and Bynum.

## Through rail ties · 28 December 2026

Track owns the formation and bank walls, including the shared barrier at the pinch. Road owns shoulders and other barriers. Keep supports out of the west carriageway at median stations 620–770. Stations own their trench walls, platforms and lids. The modelled head is bed + 0.07 m and the car floor is head + 1.12 m. Each ballast strip extends 1.60 m each side. Before curve throw, reserve 1.89 m each side and 3.92 m above head plus 0.90 m free above the roof. Use a 1.45 m girder at Canterbury. These are model dimensions.

Median s = 0 is on the normal near the west turnout. The Canterbury east profile starts about 25 m earlier. Transfer by plan coordinates on each mapped way. Never splice the two tables by row number. Use design_bed at 780 and beyond. At z −10411 the reference is x 2222.43, bed 292.18, head 292.25. Continue the last grade from station 3040 for the remaining 8.24 m to the north boundary.

The table below gives additional controls outside the median in Five Points metres. Each x is the intersection of its own [mapped axis](../../pipeline/prototypes/ga400/axes.json) with the indicated z, west then east. Use linear interpolation along the mapped tracks between height controls. At the split use the [Canterbury profile](../../pipeline/prototypes/canterbury/profile.json) for each separate track. Bed levels are NAVD88. Direction assignments are inferred.

| z | West x | East x | Bed | Evidence |
|---:|---:|---:|---:|---|
| −7761 | 2057.40 | 2069.17 | 259.867 | Existing south hood |
| −7840 | 2075.34 | 2085.42 | 260.12 | Inferred bore |
| −7940 | 2098.06 | 2105.99 | 260.89 | Inferred bore |
| −7990 | 2109.42 | 2116.28 | 261.55 | Inferred bore |
| −8040 | 2120.78 | 2126.56 | 262.59 | Revised bore tie |
| −8075 | 2128.73 | 2133.76 | 263.66 | Inferred bore |
| −8106 | 2139.33 | 2144.61 | 264.69 | USGS 3DEP B2 north mouth |
| −8151 | 2158.47 | 2164.09 | 266.22 | B2 exposed bed |
| −8194 | 2181.29 | 2185.79 | 267.6 | Bare earth fit |
| −8247 | 2219.24 | 2224.97 | 269.62 | Inferred bridge start |
| −8282 | 2250.61 | 2256.80 | 270.94 | Inferred bridge end |
| −8340 | 2311.08 | 2318.24 | 272.05 | Bare earth fit |
| −8410 | 2384.85 | 2392.32 | 272.76 | Bare earth fit |
| −8510 | 2490.83 | 2498.00 | 274.18 | Bare earth fit |
| −8582 | 2567.13 | 2574.09 | 275.48 | Bare earth fit |
| −8658.516 | 2648.66 | 2655.71 | 276.57 | East turnout, west follows its own toe |
| −9372 | 2875.16 | 2880.27 | 284.99 | Gold B3 bridge start |
| −9414 | 2857.22 | 2862.24 | 286.26 | B3 class 17 |
| −9460 | 2837.57 | 2842.49 | 287.76 | B3 class 17 |
| −9506 | 2817.93 | 2822.74 | 289.22 | B3 class 17 |
| −9552 | 2799.35 | 2803.90 | 290.23 | Fitted bridge |
| −9600 | 2784.04 | 2788.43 | 290.44 | Fitted bridge |
| −9649 | 2773.77 | 2778.35 | 290.26 | Fitted bridge |
| −9698 | 2769.32 | 2773.87 | 289.34 | Fitted bridge |
| −9748 | 2770.18 | 2774.41 | 287.94 | Fitted bridge |
| −9798 | 2776.27 | 2780.74 | 286.55 | Fitted bridge |
| −9834 | 2784.14 | 2789.04 | 285.43 | Fitted bridge |
| −9875 | 2796.15 | 2801.14 | 284.11 | Fitted bridge over Red |
| −9920 | 2815.47 | 2820.42 | 282.75 | Fitted bridge end |
| −9963 | 2839.09 | 2845.02 | 281.2 | B3 class 2 |
| −10004 | 2868.05 | 2874.62 | 279.79 | B3 class 2 |
| −10026 | 2886.81 | 2894.62 | 279.08 | B3 southwest approach |
| −10040 | 2900.77 | 2909.46 | 278.45 | B3 southwest approach, fitted |
| −10054 | 2914.93 | 2926.82 | 277.89 | B3 southwest mouth |
| −10070 | 2934.35 | 2948.12 | 277.42 | Inferred sag |
| −10095 | 2964.81 | 2981.41 | 277.13 | Lenox south approach |
| −10268 | 3231.79 | 3258.70 | 277.13 | Lenox north approach |
| −10278 | 3247.96 | 3274.74 | 277.44 | Inferred rise |
| −10341 | 3349.75 | 3374.97 | 281.02 | B3 northeast mouth |
| −10362 | 3383.23 | 3408.31 | 282.06 | B3 northeast approach |
| −10383 | 3416.70 | 3441.66 | 283.07 | B3 northeast approach |
| −10419 | 3474.08 | 3498.82 | 284.56 | Bare earth fit |

The old 260.35 m endpoint at −8040 was inferred inside the bore. It would require a 4.34 m rise over 69 m (6.3%) to reach the first exposed class 2 returns. Keep the old grade through the back of the south hood at −7761, then ease into the north mouth under cover. At Lenox use the west axis controls from −10026 north and transfer their grades east along platform normals. The estimated head is 277.20 m across the island and both 20 m approaches. The station owner's B3 returns place the bus level at 282.80 m, leaving 5.0 m below an assumed 0.60 m slab. The class 6 band on the Gold bridge informs the fitted slope only. It does not establish a measured railhead.

| Edge | West or southbound | East or northbound |
|---|---|---|
| Red, z −11300 | x 2023.114 | x 2027.664 |
| Gold, x 3500 | z −10435.258 | z −10419.744 |

## Signatures

- GA 400 road owner: signed 28 December 2026 on the midline, road levels, `design_bed`, berth, bank wall split and west road exclusion. The through ties outside the median are the track owner's, and I have not checked them
- Track owner: signed 28 December 2026 on the midline, design_bed, berth, bank wall split, west road exclusion and through ties above
- Lead and coordinator: separate heights in one table, and one shared rebake, agreed in principle 28 December 2026. The lead has read the section and decided that the bank is a track mesh
