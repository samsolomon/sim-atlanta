# GA 400 and the Red Line: one centreline, two heights

28 December 2026 · Refs #1244, #1309 · GA 400 road owner, branch samsolomon/ga400-road from `94eece258`
Status: **proposed, for the lead and the track owner to agree.** No road code until then.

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

1. **Track owner:** agree the midline, `design_bed`, the wall split and the no-pier stretch. Keep the vertical curve smooth under the Financial Center near station 2010, where the interpolated grade changes by 1.2% in 10 m.
2. **Track owner:** the North Line seam at z −8040 is outside this table. They report 260.35 there implies a 6.3% climb, and are regrading it under cover.
3. **Building owner:** Financial Center opening heights and wall positions are assumptions.
4. **Me, before road code:** ramp levels, bridge depths at Bynum, NS and Lenox Road, and a check of the OSM axes against imagery.
5. **Lead:** one strip rebake for the rail bank and both roads, shared with the track owner. Current totals for each view.

## Signatures

- GA 400 road owner: proposed, 28 December 2026
- Track owner: berth accepted by message; the rest pending
- Lead: pending
