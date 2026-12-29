# Buckhead on Low · 29 December 2026 · #1309

Codex owns this comparison on `samsolomon/strip-low-squares`, based on `01130a896`. The Studio lead owns the opening decision. The Studio archive at `strip-low-squares/review1/pricing` holds the original comparison stills. The matched final set is [in the road report](strip-low-squares.md). The visitor flag stays off.

**Keep the opening blocked.** Pursue B with a matching cut in the overview terrain. Keep the two sharp squares while it loads. A fallback for sharp ground and small objects is still needed. A with smaller textures deserves a separate moving test. C alone makes holes in the road.

## Where it breaks

Original camera (`base-low-day-wall.jpg`) at `2180,-10480,60,60,240`. Closer to the same corner (`base-low-day-corner.jpg`) at `2197,-10498,60,60,240`. The road runs out below the red building. The target is 3 m west of x 2200 and 2 m south of z −10500. Distances to SW, NW, SE and NE are 0, 2, 3 and 3.61 m. The runtime ranks distance to each rectangle within 400 m, then key on ties. Low keeps SW 40/27 and NW 40/26. The prefix is `0/` throughout. High takes all four with Low detail in slots three and four. A straight edge with just two eligible squares already works.

The local camera-test build used the bridge/deck comparison pack `66abb8bb8d56180dbe45c622d09476f9a8f9e056642315db9f19a444bcce2928` and its bank reader. Main alone lacks those bank packets. This is a snapshot before the next repin. Desktop Chrome, 1280 × 800, DPR 1, clear, east on, 8 January 2027 at 14:04 or 21:11 EST, speed .001. The first inventory and mixed road shots used cached City data with stale downtown street bakes. Fresh measurements and forced overview shots used a new `pnpm data:bake`. Some captures show a ground-colour warning. No phone or release test.

| Layer | Low daylight witness and ownership |
|---|---|
| GA 400, median, retaining faces, banks, decks and piers | Corner (`base-low-day-corner.jpg`). Detail only. SE 41/27 holds 3,286 road triangles and 356 bank/bed triangles, NE 41/26 another 33 road triangles. Both are baked and missing. The Financial Center lid belongs to the landmark. |
| Southern crossing and I-85 | Approach (`base-low-day-south.jpg`) at `2998,-8103,160,56,400`. 41/29 and 42/29 win at 0 and 2 m. Across z −8100, 41/30 and 42/30 lose at 3 and 3.61 m with 4,250 and 479 GA 400 triangles. I-85 itself has ground paint in this pack, no separate I-85 tread in the road packet. Bridge over painted I-85 (`probe-base-low-day-bridge.jpg`) at `3002,-7900,270,53,360` loads 42/30 and 41/30. Reverse side of the cut (`probe-base-low-day-deck.jpg`) at `2998,-8097,190,65,600` keeps the same two. |
| MARTA | Track on coarse ground (`probe-base-low-day-rail.jpg`) at `2203,-7302,330,52,860`, 41/31 + 41/30. Lindbergh approach (`probe-base-low-day-station.jpg`) at `2020,-7302,0,40,1050`, 40/31 + 40/30. Track and Lindbergh are built together in the shared North Line mesh (`north-way.ts`), independent of children. The station is at the upper edge of the approach view. No Buckhead or Lenox station mesh in this kit. Missing track at the Financial Center is a coverage gap. |
| Landmarks | Lenox Square (`base-low-day-lenox.jpg`) 41/27 + 41/26, Phipps (`base-low-day-phipps.jpg`) 40/26 + 41/26, Financial Center (`base-low-day-fc.jpg`) 41/27 + 40/27. Each owns a shared far form and separately admitted near form in `bridge.ts`. The square swap affects surroundings. |
| Parked cars and lamps | Lenox lots (`base-low-day-lenox.jpg`) at `2611,-10498,209,60,330`. Painted stalls remain. No parked-car layer in the 36 source leaves or this detail encoder. A separate parked-car candidate was not tested. Lot lamps are detail mesh tails, up to 12 per Low square, 432 across the pack. SE 41/27 loses all 12 at the road corner. Station lamps stay with the station. |
| Trees, shells, roofs and ground | Residential edge (`base-low-day-trees.jpg`) at `1398,-8903,45,52,320` loads 39/28 + 40/28. Densest corner (`base-low-day-heavy.jpg`) at `1397,-8098,60,60,240` loads 39/29 + 39/30. Missing 40/29 and 40/30 lose 959 Low trees and 82 roof records. 44 of their 689 shells meet the 12 m skyline threshold. Across the strip 649 of 8,273 survive that filter. Seasonal circles and coarse terrain remain. Sharp 5 m ground and 800 px paint become a coarser mesh with 96 px paint per 800 m here, 192 px on the southern join. |

## A · Admit up to four within 250 m of an edge

Use the second rectangle's distance as the trigger and take up to four of the existing candidates. The extra slots already use 512 px paint. No ceiling changed. The separate strip ledger allows 102,760,448 B including staging.

* Road corner refusal (`fresh-a-low-day-corner.jpg`). Even after retries, 49,548,652 + 53,601,965 B exceeds the limit by 390,169 B. Zero detail squares publish.
* Largest four-square triangle sum (`fresh-a-low-day-heavy.jpg`) among 25 interior corners, 274,442 baked Low triangles. 47,764,844 + 64,264,927 B exceeds the limit by 9,269,323 B. Again zero. The low frame counts here are the failure.
* Southern success (`fresh-a-low-day-south.jpg`). 100,313,321 B fits. Using 512 px in all four slots (`fresh-a-low-day-compact.jpg`) cuts the road corner request to 43,242,696 B and restores both roads. Dense corner at 512 (`probe-a-low-day-dense.jpg`) fits by only 920,486 B after releasing the old group. With the old group in place the request was 118,737,722 B. The trace records four → zero → four, so this still pops. These are jumps between cameras, not a continuous follow. The existing two-square control also dropped to zero during the same long jump.

## B · Keep one road mesh with the strip

Simplified the nine road packets separately with meshoptimizer 1.3.0, targeting 28% with permissive collapse and pruning. Included bank tops and deck beds with plain colour. 16,974 road plus 536 bank/bed triangles became **4,898 triangles, 8,412 vertices, one draw** with the existing masses material. Float positions, byte normals, colours and style, short base and 16-bit indices total 206,040 B per copy. Allow 412,080 B for CPU and GPU plus staging. A single index buffer skips any square already sharp. The mixed Low corner submits 4,106 triangles. A typical High corner has sharp road in all four, so the 3,078 submitted far triangles there are elsewhere. No I-85 or rail geometry is included in that price.

Mixed Low day (`b-low-day-corner.jpg`) · night (`b-low-night-corner.jpg`) · south (`b-low-day-south.jpg`). The median extends and the southern approach improves. Coarse ground still covers asphalt and cuts through the wall. The overview must preserve the road trench and deck clearances before this is acceptable. Lane paint thins out and the night road is dark. The test injected a diagnostic JSON mesh after loading, updated the index at each stop and did not charge the ledger. Shipping needs a compact baked packet, an admission charge, edge constraints and an atomic swap. No motion, weather, staging peak or continuous seam proof for B.

With sharp squares deliberately released to make the far form visible at the same corner on both tiers.

| Tier | 150 m | 240 m | 400 m |
|---|---|---|---|
| Low | day (`fresh-b-low-day-close.jpg`) · night (`fresh-b-low-night-close.jpg`) | day (`fresh-b-low-day-corner.jpg`) · night (`fresh-b-low-night-corner.jpg`) | day (`fresh-b-low-day-wide.jpg`) · night (`fresh-b-low-night-wide.jpg`) |
| High | day (`fresh-b-high-day-close.jpg`) · night (`fresh-b-high-night-close.jpg`) | day (`fresh-b-high-day-corner.jpg`) · night (`fresh-b-high-night-corner.jpg`) | day (`fresh-b-high-day-wide.jpg`) · night (`fresh-b-high-night-wide.jpg`) |


## C · Rank two by visible ground

425 rays (25 × 17) intersect a horizontal plane at orbit target height and vote among the same four candidates. At most 1,700 box tests per ranking, no additional mesh or texture. A shared picker touches both `Bridge.selection` and `StripRuntime.select`. Rotation needs a third change in `strip-camera.ts`, which now only reselects on translation or overview change. Terrain, buildings and occlusion are absent from this estimate.

60° (`fresh-c-low-day-corner.jpg`) picks SW + NE, 128 + 116 votes (57.4% versus 51.5% for SW + NW). It drops both road-heavy quadrants. Rotate to 150° (`fresh-c-low-day-rotate.jpg`) and NW + SE win 124 + 119 but the old pair stays. Move 10 cm (`fresh-c-low-day-nudge.jpg`) and both change together. That is a visible pop. Repeated flicker was not measured. A score margin and dwell would reduce churn but cannot cover four visible quadrants.


## Low measurements

[Camera samples](../log/strip-low-squares/samples.jsonl). Geometry is the scene inventory at capture. GC is live JS heap after collection. Live max is cumulative within each browser, sampled about twice per stop after collection. Raw max is the frame-sampled high since navigation including garbage. All memory columns are MiB. Triangles and draws here are renderer frames, distinct from the reservations below.

| Stop | Geometry | GC | Live max | Raw max | Triangles | Draws |
|---|---:|---:|---:|---:|---:|---:|
| BASE corner | 115.9 | 297.2 | 297.2 | 463.5 | 144,366 | 22 |
| BASE heavy | 127.5 | 296.2 | 297.2 | 463.5 | 189,991 | 25 |
| BASE south | 126.9 | 296.8 | 297.2 | 463.5 | 157,297 | 23 |
| A corner refused | 125.8 | 296.5 | 296.5 | 578.6 | 23,206 | 18 |
| A heavy refused | 125 | 295.7 | 296.5 | 578.6 | 39,221 | 19 |
| A south | 128 | 299.4 | 299.4 | 578.6 | 242,848 | 25 |
| A compact | 128.9 | 300.3 | 300.3 | 578.6 | 262,241 | 26 |
| C corner | 127.3 | 295.6 | 295.6 | 485.9 | 136,522 | 24 |
| C rotate | 127.3 | 296.8 | 296.8 | 485.9 | 149,743 | 26 |
| C nudge | 127.7 | 298.4 | 298.4 | 485.9 | 162,598 | 26 |
| B corner forced overview | 130.1 | 300.9 | 300.9 | 451.7 | 26,724 | 19 |
| A compact 512 px repeat | 128.9 | 299.6 | 299.6 | 628.7 | 262,241 | 26 |
| A dense 512 px repeat | 129.3 | 300.3 | 300.3 | 628.7 | 310,976 | 26 |

The samples fit 210 geometry, 370 after GC and 400 live peak. **Raw peaks exceed 400 even in the control.** The repository's 400 ceiling uses forced collection during sampling in `scripts/perf-run.mjs`. These stops do not certify that gate or a geometry peak between frames. Cold load, streaming and GC timing vary. A low count with no children is a failure.

### Handover

[Eight raw rows](../log/strip-low-squares/combined.jsonl) from `web/scripts/tiles/join-budget.mjs` with only the A query added. Fresh bake and camera-test build, 1440 × 900. R16 at x 1000 and S1/S2 return at x 2000, 540 m. All admissions, validations and returns passed. These paths do not reproduce the four-way corner. The script checks ledger bounds and reports raw heap peaks. It does not enforce the live heap or geometry gates.

| Tier, UTC date | Route | Peak B | Reserved tris | Draws | Frame tris | GC MiB | Raw peak MiB |
|---|---|---:|---:|---:|---:|---:|---:|
| low 2027-03-30 | R16 | 100,193,644 | 1,474,693 | 207 | 1,401,997 | 340.8 | 635.2 |
| low 2027-03-30 | S1/S2 | 93,930,077 | 1,480,326 | 186 | 1,407,630 | 309.5 | 642.3 |
| low 2026-12-25 | R16 | 100,193,644 | 1,474,693 | 207 | 1,401,997 | 341.1 | 644.9 |
| low 2026-12-25 | S1/S2 | 93,906,973 | 1,443,474 | 185 | 1,370,778 | 309.2 | 673.7 |
| high 2027-03-30 | R16 | 194,804,332 | 2,424,244 | 207 | 2,351,548 | 425.8 | 822.6 |
| high 2027-03-30 | S1/S2 | 180,581,977 | 1,835,913 | 149 | 1,763,217 | 383.9 | 845.3 |
| high 2026-12-25 | R16 | 194,804,332 | 2,279,324 | 207 | 2,206,628 | 430.2 | 897.3 |
| high 2026-12-25 | S1/S2 | 180,520,569 | 1,829,324 | 149 | 1,756,628 | 388.2 | 953.4 |

Worst Low reservations leave 2,566,804 B, 19,674 triangles and 13 draws against 98 MiB, 1.5M and 220 respectively. Adding the entire B buffer pair, 4,898 triangles and one draw arithmetically leaves 2,154,724 B, 14,776 triangles and 12 draws before decoding or terrain changes. This is an estimate across independent maxima. Repeat the combined check with actual charges and moving captures before opening.
