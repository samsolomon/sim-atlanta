# New Realm Brewing, Eastside Trail

The brewery occupies a bay of the former Western Electric warehouse at 550 Somerset Terrace NE. The brewery architect’s elevated trail photograph shows the two grain silos at the far end of the warehouse, the painted industrial piers, a setback rooftop bar and the beer garden along the trail. The street-level evening photograph looks into the entrance below the projecting wood fascia. Downlights wash the piers, pale letters glow against wood, warm light fills the ground-floor glazing and bulb strings trace the terrace. The rooftop photograph shows the spacing and colour of the bulbs from inside the terrace. [Elevated trail approach](https://ai3online.com/wp-content/uploads/2019/05/DVPhotoVideo2018_1103_174111_0012_DVP-e1558472379281-1293x970.jpg) · [Evening entrance](https://ai3online.com/wp-content/uploads/2019/05/DVPhotoVideo2018_1103_190351_5401_DVP-e1558463437741.jpg) · [View from the terrace](https://ai3online.com/wp-content/uploads/2019/05/DVPhotoVideo2018_1103_184202_5287_DVP-e1558472499265-1455x970.jpg) · [Architect’s project](https://ai3online.com/project/new-realm-brewing/) · [Builder’s project description](https://www.choateco.com/project/new-realm-brewery/) · [Venue](https://newrealmbrewing.com/atlanta/)

The aerial shows a pale rectangular roof with an exposed terrace on the trail end and continuous industrial roofing on either side. The silos and lower beer garden extend beyond the named footprint. The model concentrates on the public entrance, projecting fascia and rooftop venue within this bay. [World Imagery aerial](https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/export?bbox=-84.3625,33.7687,-84.3615,33.7694&bboxSR=4326&size=650,540&format=jpg&f=image) · [Evening exterior and rooftop photographs, p. 50](https://www.aim-ahead.net/media/1gtmaqn0/westin-peachtree-plaza-restaurant-deck-2023.pdf#page=50)

## Footprint and estimates

The named ring measures 14.9 m across the frontage and 28.0 m deep. Its overlap with the mapped 8 m warehouse accounts for 396.51 m² of the bay’s 418.28 m². Only S7 applies a render-time override. The warehouse keeps its original footing ring and height. Its drawn part follows the two intersection points and the back corners of the brewery. Triangulation closes the remaining roof, and extrusion closes the cut faces. The shared edge with Two Urban Licks runs from (2777.26, −1620.76) to (2811.71, −1650.39). [Brewery footprint](https://www.openstreetmap.org/way/961282227) · [Common Ground warehouse](https://www.openstreetmap.org/way/211747264)

The entrance recess of 2.2 m, table positions, clerestory proportions, rooftop counter, small plant enclosure and standing seams are estimated. The deck takes the host’s nominal 8 m wall height. The pavilion roof sits another 3.84 m above it. The photographed letters are represented by flat luminous faces. The canopy edge carries warm lamps to suggest the terrace bulbs. The existing City building shader supplies all evening light. Material colours come from the painted brick, precast, cedar and bronze glass library swatches.

At the two trail-side corners, the S7 bare-earth grid samples −32.64 and −32.66 m in scene coordinates. The venue and host footings both round down to −34 m. The inset doorway threshold is estimated at −32.55 m. The pale roof membrane reaches the surrounding factory at −26 m, and the timber deck ends inside the membrane edge.

The 40 m review camera showed ground through the two outer doorways. A render-time ground cut caps the earth beneath the 2.25 m-deep slab at −32.63 m. Both terrain tiers now have a regression check at 15 points under the porch. The factory job owns the surrounding warehouse, including the closing faces around this cut in its building mass.

## Review cameras

The paired views use the 150 m minimum orbit at High quality on 20 November 2026. Each link opens City at the recorded time and camera.

| View | Daylight at 14:00 EST | Full night at 22:00 EST |
|---|---|---|
| Eastside Trail entrance | [Still](../log/new-realm-brewing/trail-day.png) · [Camera](http://localhost:5302/?view=city&east=1&q=high&cam=2740,-1682,75,62,150&t=2026-11-20T14:00:00-05:00) | [Still](../log/new-realm-brewing/trail-night.png) · [Camera](http://localhost:5302/?view=city&east=1&q=high&cam=2740,-1682,75,62,150&t=2026-11-20T22:00:00-05:00) |
| Common Ground roof junction | [Still](../log/new-realm-brewing/roof-day.png) · [Camera](http://localhost:5302/?view=city&east=1&q=high&cam=2740,-1682,-125,42,150&t=2026-11-20T14:00:00-05:00) | [Still](../log/new-realm-brewing/roof-night.png) · [Camera](http://localhost:5302/?view=city&east=1&q=high&cam=2740,-1682,-125,42,150&t=2026-11-20T22:00:00-05:00) |

[Trail comparison](../log/new-realm-brewing/trail-comparison.jpg) · [Roof comparison](../log/new-realm-brewing/roof-comparison.jpg)

## Budgets

| Measurement | Merge base `f04f6fdeb` | Source head `cbace159c` | Limit |
|---|---:|---:|---:|
| Low east-walk peak heap | 351 MB | 348 MB | 355 MB |
| Low east-walk peak geometry | 173.6 MB | 173.6 MB | 190 MB |
| Low east-walk final geometry | 172.7 MB | 172.7 MB | 190 MB |
| Low close-view geometry | 150.7 MB | 150.8 MB | 190 MB |
| Low close-view draws / programs | 30 / 82 | 30 / 82 | Zero increase |
| High night full-board draws | 486 | 486 | 495 |
| High night full-board programs | 94 | 94 | 100, zero increase |

Both revisions used the same staged data, Chrome viewport and pinned clock. Low close used `cam=2740,-1682,110,62,150`, 384 × 692 at DPR 1 and 14:00 EST. Both runs mounted 13 areas. The head close view drew 440,614 triangles versus 439,430 at base. The targeted commands were `PERF_ONLY=low-east-walk pnpm test:perf --no-build`, `PERF_ONLY=high-night-board PERF_QUERY='&east=1' pnpm test:perf --no-build` and the Low close camera through `scripts/perf-run.mjs`. The telephone factory job owns the full performance suite on the combined head.
