# New Realm Brewing, Eastside Trail

The brewery occupies a bay of the former Western Electric warehouse at 550 Somerset Terrace NE. The brewery architect’s elevated trail photograph shows the two grain silos at the far end of the warehouse, the painted industrial piers, a setback rooftop bar and the beer garden along the trail. The street-level evening photograph looks into the entrance below the projecting wood fascia. Downlights wash the piers, pale letters glow against wood, warm light fills the ground-floor glazing and bulb strings trace the terrace. The rooftop photograph shows the spacing and colour of the bulbs from inside the terrace. [Elevated trail approach](https://ai3online.com/wp-content/uploads/2019/05/DVPhotoVideo2018_1103_174111_0012_DVP-e1558472379281-1293x970.jpg) · [Evening entrance](https://ai3online.com/wp-content/uploads/2019/05/DVPhotoVideo2018_1103_190351_5401_DVP-e1558463437741.jpg) · [View from the terrace](https://ai3online.com/wp-content/uploads/2019/05/DVPhotoVideo2018_1103_184202_5287_DVP-e1558472499265-1455x970.jpg) · [Architect’s project](https://ai3online.com/project/new-realm-brewing/) · [Builder’s project description](https://www.choateco.com/project/new-realm-brewery/) · [Venue](https://newrealmbrewing.com/atlanta/)

The aerial shows a pale rectangular roof with an exposed terrace on the trail end and continuous industrial roofing on either side. The silos and lower beer garden extend beyond the named footprint. The two plain grain silos stand in the loading yard, beyond the mapped bay. I located their centres on the aerial at approximately (2718.2, −1708.0) and (2720.6, −1704.2) in City metres. The retaining wall follows the east side of the trail, with its terrace, tables and rail on the brewery side. [World Imagery aerial](https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/export?bbox=-84.3625,33.7687,-84.3615,33.7694&bboxSR=4326&size=650,540&format=jpg&f=image) · [Evening exterior and rooftop photographs, p. 50](https://www.aim-ahead.net/media/1gtmaqn0/westin-peachtree-plaza-restaurant-deck-2023.pdf#page=50)

## Footprint and estimates

The named ring measures 14.9 m across the frontage and 28.0 m deep. Its overlap with the mapped 8 m warehouse accounts for 396.51 m² of the bay’s 418.28 m². Only S7 applies a render-time override. The warehouse keeps its original footing ring and height. Its drawn part follows the two intersection points and the back corners of the brewery. Triangulation closes the remaining roof, and extrusion closes the cut faces. The shared edge with Two Urban Licks runs from (2777.26, −1620.76) to (2811.71, −1650.39). [Brewery footprint](https://www.openstreetmap.org/way/961282227) · [Common Ground warehouse](https://www.openstreetmap.org/way/211747264)

The 2.2 m entrance recess, 2.9 m fascia projection, vertical boards, dark planter panels and clerestory divisions are estimated from the entrance photograph. The 8 m deck meets the factory at the seam. A dark brown enclosed bar occupies the back of the terrace. Its serving windows and counter face the string lights over the open deck. Tables, umbrellas and edge planters follow the elevated photograph. The charcoal and navy umbrellas are unbranded. Table count and spacing are illustrative.

The two plain charcoal-grey grain bins have an estimated 3.9 m diameter and 12 m height including hopper, supports and cap. The raised garden is approximately 31 × 9 m, with a pale retaining wall, dark rails, tables and a short stair at the brewery end. The table layouts, levels, and line of the retaining wall are estimated. The garden stays east of the trail centreline. The model adds no other factory wall.

At full night, three rows of suspended bulbs trace a sag between posts, with additional bulbs around the terrace sides. Each bulb has upward and outward luminous faces. Table lanterns and shielded planter lights keep the seating visible between bulb strings. Their exact type and placement are inferred from the photographs’ warm light at table height. The serving windows, counter edge, gridded clerestories, pier washes and flat name lettering share the existing City building shader. An authored face style maps vertex colour to night brightness. Ivory lettering is brightest, followed by amber bulbs and the clerestory. The canopy soffit, rooftop deck and tables reflect warm light. The raised lawn takes ambient light, with warmth confined to the garden tables and lanterns. It uses the existing style attribute and night uniform. Painted brick, precast, cedar and bronze glass come from the materials library. Galvanized grain bins, timber boards and textile parasols use vertex colours in that same draw.

At the two trail-side corners, the S7 bare-earth grid samples −32.64 and −32.66 m in scene coordinates. The venue and host footings both round down to −34 m. The inset doorway threshold is estimated at −32.55 m. The pale roof membrane reaches the surrounding factory at −26 m, and the timber deck ends inside the membrane edge.

The 40 m review camera showed ground through the two outer doorways. A render-time ground cut caps the earth beneath the 2.25 m-deep slab at −32.63 m. Both terrain tiers now have a regression check at 15 points under the porch. The factory job owns the surrounding warehouse, including the closing faces around this cut in its building mass.

## Review cameras

The paired views use the 150 m minimum orbit at High quality on 20 November 2026. Each link opens City at the recorded time and camera. Comparing the night stills with the architect’s entrance and terrace photographs, the glowing bulb rows, bar windows and occupied deck remain distinct. Individual suspension wires and the smaller “Brewing Company” lettering disappear at this distance in the ink pass. The model keeps the bulb spacing and the larger “New Realm” name. The moonlit tanks remain silhouettes after dark. The stills hide the City controls for the crop.

| View | Daylight at 14:00 EST | Full night at 22:00 EST |
|---|---|---|
| Eastside Trail entrance | [Still](../log/new-realm-brewing/trail-day.png) · [Camera](http://localhost:5302/?view=city&east=1&q=high&cam=2724,-1684,32,75,150&t=2026-11-20T14:00:00-05:00) | [Still](../log/new-realm-brewing/trail-night.png) · [Camera](http://localhost:5302/?view=city&east=1&q=high&cam=2724,-1684,32,75,150&t=2026-11-20T22:00:00-05:00) |
| Elevated trail beside the grain yard | [Still](../log/new-realm-brewing/roof-day.png) · [Camera](http://localhost:5302/?view=city&east=1&q=high&cam=2722,-1688,106,66,150&t=2026-11-20T14:00:00-05:00) | [Still](../log/new-realm-brewing/roof-night.png) · [Camera](http://localhost:5302/?view=city&east=1&q=high&cam=2722,-1688,106,66,150&t=2026-11-20T22:00:00-05:00) |

[Trail comparison](../log/new-realm-brewing/trail-comparison.jpg) · [Elevated trail comparison](../log/new-realm-brewing/roof-comparison.jpg)

## Budgets

| Studio measurement | Merge base `f04f6fdeb` | First model `cbace159c` | Revised model `8b20cd1e3` | Limit |
|---|---:|---:|---:|---:|
| Low east-walk peak heap | 351 MB | 348 MB | 348 MB | 355 MB |
| Low east-walk peak geometry | 173.6 MB | 173.6 MB | 173.6 MB | 190 MB |
| Low east-walk final geometry | 172.7 MB | 172.7 MB | 172.7 MB | 190 MB |
| Low S7 close geometry | 150.7 MB | 150.8 MB | 151.1 MB | 190 MB |
| Low S7 close draws / programs | 30 / 82 | 30 / 82 | 30 / 82 | Zero increase |
| High night full-board draws | 486 | 486 | 486 | 495 |
| High night full-board programs | 94 | 94 | 94 | 100, zero increase |

All three revisions used the same staged data, pinned clocks and viewports. The Low close case used `cam=2740,-1682,110,62,150` at 14:00 EST, 384 × 692 at DPR 1, and mounted 13 areas. It drew 445,918 triangles at the revised head and 439,430 at the merge base. Both targeted perf cases passed with zero retries. The commands were `PERF_ONLY=low-east-walk pnpm test:perf --no-build`, `PERF_ONLY=high-night-board PERF_QUERY='&east=1' pnpm test:perf --no-build` and the Low close camera through `scripts/perf-run.mjs`. The telephone factory owns the full suite on the combined head.

The garden lighting revision `5ec36ea38` removes emission from the existing turf faces. The repeated geometry audit matched all 6,400 oriented triangles, including duplicates, against the approved `b55009921` model. Both returned SHA-256 `2a7466e03876f548faa729077faa5da7d6c7a8c44a9c65c5b37aceb0422cf8d3`. The material batches into the same S7 draw and uses the same shader program. The performance table retains the measured results from `8b20cd1e3`.
