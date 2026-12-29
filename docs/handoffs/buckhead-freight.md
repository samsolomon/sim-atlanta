# Continuous Buckhead freight · 29 December 2026

Refs #1309. The two mains continue from the existing R16 Norcross seam to the x 3500 board edge. The new route keeps the archived OSM way identifiers and all ten bridge intervals. The Greenville and Norcross names change around the connecting turnouts, so the source chain follows shared OSM nodes across that name change. Each main uses 13 ways and covers about 4.79 km inside the board.

## Source and ownership

- The mounted R16 Norcross ways 144485854 and 874902949 reach (1395.94, −6500) and (1391.18, −6500). The local seam inherits the R16 terminal tangents, 3.6 m ballast tops, 1.435 m gauge, 2.5 m ties, and the same terminal crest sample plus 0.12 m. Ballast tops are 257.164 and 257.148 m NAVD88 in the archived R16 grid. Old strips north of the seam served the local Armour yard. The previous Norfolk Southern bridge model covered the two GA 400 ways and four short bank pieces. The remaining through route had no dedicated mesh. The strip paint path passes no rail ways to the ground painter, and its civil reservations cover MARTA and the Armour lead rather than the two freight mains.
- The GA 400 pair follows 38985794 and 197137408. Normal centre spacing is about 3.7–3.9 m. Three archived B3 class-17 slices at (2807.6, −9812), (2814.4, −9832) and (2822.9, −9854) give 2nd-to-98th percentile transverse widths of 12.67, 12.66 and 11.74 m. They include the outer deck returns, so the model uses an inferred 11.8 m slab width below the continuous ballast. The rails keep their mapped separation across both banks. Daylight shows one deck and a broad ballast surface. Night references show dark girders under ambient road and vehicle light. [USGS NAIP crossing](https://imagery.nationalmap.gov/arcgis/rest/services/USGSNAIPImagery/ImageServer/exportImage?bbox=-84.36229800985392%2C33.841376954899054%2C-84.36002653774956%2C33.84326552902559&bboxSR=4326&imageSR=4326&size=800%2C800&format=jpg&bandIds=0%2C1%2C2&f=image) · [GA 400 at night](https://www.youtube.com/watch?v=uwXZUnzn9_U&t=549s)
- Open grades are inferred from the drawn terrain on the joins scratch pin `62c5a2bf`. The profile keeps the signed GA 400 top at 278.92 m NAVD88, limits grades to 2.4%, and protects the R16 seam. Other spans use fitted bank interpolation. The revised grade cleared all 9,626 sampled ground points across the track treads within a 5 cm tolerance on that pin. Recheck clearances and terrain contact in the combined bake. There is no new moving freight service.

## Geometry and paint

High always draws the full two-track route and its formation and structures. Sleepers use nearby detail. Low carries one continuous coarse ribbon with plain slab sides. Its detailed rail and tie overlay reads the same Low ribbon heights, so eviction preserves a continuous bed, and it should stay out of the dual-east reservation. The integration owner shares the existing batch and can supply its own atlas surface sink for the Low top faces.

With `--ns-freight-paint`, the bake stamps the two ground treads into the existing sheets at their signed widths and colours. Its supersampled tie and rail strokes follow the same cadence and gauge as the geometry. It leaves the lower roads clear below raised bridges. The Low top ribbon needs its paint integration before enabling it in the opening candidate. Bake 2 uses the default. The paint switch is for bake 3.

## Price

The approved retained Low price is 294 triangles, 28,224 B CPU and GPU in the indexed shared format, and zero added draws or shader programs with the existing batch. The final chord-fit generator currently emits 290 triangles. Charging all 294 replaces the earlier 108 and gives a spring east projected reservation of 1,499,538, with 462 triangles left before other additions. This projection uses the measured spring baseline. The dual-east view carries the whole resident ribbon and no local freight overlay. A separate City replay must prove actual admission.

The standalone geometry counts at the GA 400 camera before placing footings are 7,082 High triangles and 1,366 Low detail triangles in addition to the 290-triangle Low resident ribbon. The corresponding unindexed vertex payloads at 54 B per triangle are 382,428 B and 89,424 B for High and Low with detail. Existing batch integration targets zero added draws and programs. Provisional totals for the High models remain well under the 9,000-triangle allowance. Recheck the captured renderer and the integrated batch before allocating the remaining memory. The Low detail accompanies ordinary local viewing and needs its own admission.

## Integration

Mount `drawBuckheadNsLine` on High and retain `drawBuckheadNsFar` on Low behind the paint gate. Use `drawBuckheadNsLowDetail` only when the local ticket fits. The original isolated bridge renderer remains available for older studies. Supply live road, Red and Gold footprint exclusions for structural supports and actual terrain for pier toes. Use the City's existing rail material and keep the preview fixtures outside the shipping bundle.

At the east edge the render crosses the vertical x = 3500 plane with its gauge intact. The south seam borrows the actual R16 board, so a standalone study of the new strip can show the endpoints of its local geometry. Caption those boundary views accordingly.
