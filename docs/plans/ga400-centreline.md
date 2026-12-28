# GA 400 and the Red Line: one centreline, two heights

28 December 2026 · Refs #1244, #1309 · GA 400 road owner, branch samsolomon/ga400-road from `94eece258`
Status: **proposed, signed by both owners, waiting for the lead.** No road code until then.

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
| 2310 | 2138, −10587 | −19.6 / −5.9 / 5.9 / 19.0 | 292.11 | 291.00 | 292.06 | Buckhead platform centre |
| 2600 | 2027, −10854 | −19.1 / −2.9 / 2.9 / 17.7 | 284.88 | 286.28 | 284.29 | South of Lenox Road |
| 3040 | 2025, −11292 | −14.8 / −2.3 / 2.3 / 15.7 | 280.53 | 281.73 | 280.49 | Strip edge |

**Buckhead berth.** One grade for both tracks from station 2230 to 2390 (z −10514 to −10659): bed 291.00 at (2138.31, −10586.68), tangent (−0.4324, −0.9017), falling 0.863% northbound, with 20 m blends. The measured beds stay within 0.07 m of it. The track owner has accepted it. It replaces the planner's provisional 292.86 rail base, and rules out a railhead near 287.5: of 1,098 returns in the trench, one is below 290 m, and the island top shows at 292.0 to 292.2.

**Shared bed grade:** 3.2% at most.

## How sure each number is

Source: archived USGS 3DEP returns (B2 and B3, 2018) every 5 m along [OSM axes](https://www.openstreetmap.org/copyright), smoothed as in the Canterbury table. The tier columns say `m` measured, `c` Canterbury, `d` USGS bare-earth grid, `i` interpolated.

- **Measured:** about three quarters of the road rows in the shared table. The fit is within 0.09 m of the returns on the roads. On the tracks it is within 0.25 m, and worse only by the split, where Canterbury's values replace it. My independent track levels matched Canterbury's within 0.12 m from station 100 north.
- **Rail bank, stations 900–1190:** measured, but from returns tagged as vegetation. Where those overlap deck or ground returns they read about 0.25 m high, so the bed here may be up to 0.25 m too high.
- **Bare-earth grid:** everything north of z −11025, plus short gaps on the west road at z −7508 to −7618 and the east road at z −10065 to −10082. On the roads elsewhere it agrees with the returns within 0.04 m at the 95th percentile.
- **Interpolated:** under the Financial Center (about 150 m), Peachtree, Lenox Road, the pedestrian bridges, the Gold Line and NS bridges, and parts of the station roof.
- **Plan position is OSM only.** I have not checked it against imagery. The lidar shows heights, not track centres.

Rebuild both files with the [survey archive](../../pipeline/prototypes/ga400/README.md): `python pipeline/prototypes/ga400/centreline.py ARCHIVE`. Two runs gave identical bytes.

## What the baked ground gets wrong

Checked against the latest archived strip bake (Resurgens). Phase 2 needs one strip rebake, with a matching pack, pin and rebuild.

| Where | Error | Cause |
|---|---|---|
| Rail, stations 900–1190 | 5.7 m low, easing to about 3 m | A walled bank, 13 to 15.5 m wide, is tagged as vegetation in the survey, so the bare-earth grid leaves it out |
| Rail, most other open track | 0.5 to 1.2 m low | The rail reservation lowers its corridor |
| West road under Peachtree | 3.8 m high | The grid bridges the cut |
| East road under the Financial Center | 6.2 m high | Same |
| Both roads at Lenox Road | 1 to 2 m high | Same |
| Both roads at Buckhead station | 0.5 to 0.9 m low | The station cut spreads into the road |

## Clashes

**Overhead, above a train.** Train top is bed + 0.07 + 3.92 m. "Deck top" is measured. Structural depth is not, so the last column still has to cover it.

| Crossing | Deck top | Train top | Left for structure and air |
|---|---:|---:|---:|
| NS freight, station 1280 | 278.5 | 274.6 | 3.9 |
| Gold Line, station 1300–1320 | 284.2 | 275.2 | 9.0 |
| Bynum footbridge, station 1480 | 282.7 | 279.8 | 2.9 |
| Financial Center, south mouth | 293.0 (assumed opening) | 290.5 | 2.5 |
| Peachtree, station 2100–2120 | 302.8 | 296.2 | 6.6 |
| Lenox Road, station 2640 | 292.7 | 289.2 | 3.5 |

Bynum is the tightest measured crossing: a 1 m deck would leave about 1.9 m, against the 0.90 m minimum the track owner uses.

**The Red deck over the west carriageway** (stations 660–700): with the 1.45 m girder, 8.7 m clear at the tighter track. No rail pier may stand in the west road between stations 620 and 770, where the tracks cross it at a shallow angle.

**Side to side.** I allow a 14.25 m road (three lanes and shoulders) and a train swept 1.89 m each side of its track.

- Tightest between train and road edge: 2.0 m on the west at station 1970, under the Financial Center, and 3.0 m on the east at station 1230. Usually about 4.3 m.
- Tightest between bank wall and road edge: about 1 m on the east near station 960. The wall and the road barrier should be one structure there.
- **Proposed split:** the track owner draws everything between the bank walls, including the walls. I draw the road, shoulders and barriers. On the pinched stretch the wall is the barrier.

**Lindbergh to Buckhead.**

- GA 400 and the tracks are separate until station 660. The highway passes about 800 m east of Lindbergh station, so the two do not share a structure there.
- The road is on bridges at Sidney Marcus, over I-85 and over Creek Walk. Under them the ground stays. The old road paint must go.
- The Sidney Marcus and I-85 ramps meet the mainline at z −7950, −8084, −8199 and −8538. I have measured the mainline there, not the ramps.
- The accepted northbound landing at z −7705 (266.55 m) still fits: this table has 266.5 m there.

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
- **Included:** GA 400 and its Lenox and Sidney Marcus ramps. **Not included:** I-85 itself, the Peachtree slab (about 1,900), Financial Center shell (5,800, building owner), track, terrain splits at landings (440 for the one tested).
- **Draws:** the target is 0 extra, by merging into each square's existing mesh, as the [landing proof](../log/ga400-proof/README.md) did. Vertex limits allow it on Low. On High, squares 0/40/26 and 0/41/29 would end up close to the 65,535 limit of a small index, so check those two first. If supports cannot merge, allow 1 per loaded square: 2 Low, 4 High.
- **Programs and textures:** 0 and 0.
- **Memory:** about 57 bytes per triangle for both copies, from the packed study. Buckhead station is then about 0.9 MiB Low and 1.5 MiB High. At the planner's more cautious 120 bytes it is 1.9 and 3.1 MiB. Loading needs extra on top, and heap is not measured.
- **Far form:** today's painted road, at no cost. Bridges will read as flat paint until their square loads. That swap needs a look before it ships.
- **Low lean:** Buckhead station and the stack are the two to cut. Straight stretches at grade can use longer steps. My target is 12,000 Low in every view. That is a target, not a result.

**Does it fit?** The join is unaffected if the squares load as above. The stack had room on 27 December: the [overlap study](../handoffs/ga400-overlap.md) recorded 759,566 Low triangles and 102 draws there without the road. I found no current totals for the other views. They should be measured before the first road PR.

## Open, and who can answer

1. **Track owner:** keep the vertical curve smooth under the Financial Center near station 2010, where the interpolated grade changes by 1.2% in 10 m.
2. **Track owner:** the North Line seam at z −8040 is outside this table. They report 260.35 there implies a 6.3% climb, and are regrading it under cover.
3. **Building owner:** Financial Center opening heights and wall positions are assumptions.
4. **Me, before road code:** ramp levels, bridge depths at Bynum, NS and Lenox Road, and a check of the OSM axes against imagery.
5. **Lead:** one strip rebake for the rail bank and both roads, shared with the track owner. Current totals for each view.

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
- Lead: pending
