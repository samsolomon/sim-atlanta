# Continuous Buckhead freight · 29 December 2026

Refs #1309. The two mains continue from the existing R16 Norcross seam to the x 3500 board edge. The new route keeps the archived OSM way identifiers and all ten bridge intervals. The Greenville and Norcross names change around the connecting turnouts, so the source chain follows shared OSM nodes across that name change. Each main uses 13 ways and covers about 4.79 km inside the board.

## Source and ownership

- The mounted R16 Norcross ways 144485854 and 874902949 reach (1395.94, −6500) and (1391.18, −6500). The local seam inherits the R16 terminal tangents, 3.6 m ballast tops, 1.435 m gauge, 2.5 m ties, and the same terminal crest sample plus 0.12 m. The archived grid preview used 257.164 and 257.148 m NAVD88. The rendered R16 diagonal puts the west crest 35.89 mm higher. Integration head 5e768f1da uses 257.16360247802737 m east and 257.18344716924213 m west and matches all 12 rendered endpoints. Old strips north of the seam served the local Armour yard. The previous Norfolk Southern bridge model covered the two GA 400 ways and four short bank pieces. The remaining through route had no dedicated mesh. The strip paint path passes no rail ways to the ground painter, and its civil reservations cover MARTA and the Armour lead rather than the two freight mains.
- The GA 400 pair follows 38985794 and 197137408. Normal centre spacing is about 3.7–3.9 m. Three archived B3 class-17 slices at (2807.6, −9812), (2814.4, −9832) and (2822.9, −9854) give 2nd-to-98th percentile transverse widths of 12.67, 12.66 and 11.74 m. They include the outer deck returns, so the model uses an inferred 11.8 m slab width below the continuous ballast. The rails keep their mapped separation across both banks. Daylight shows one deck and a broad ballast surface. Night references show dark girders under ambient road and vehicle light. [USGS NAIP crossing](https://imagery.nationalmap.gov/arcgis/rest/services/USGSNAIPImagery/ImageServer/exportImage?bbox=-84.36229800985392%2C33.841376954899054%2C-84.36002653774956%2C33.84326552902559&bboxSR=4326&imageSR=4326&size=800%2C800&format=jpg&bandIds=0%2C1%2C2&f=image) · [GA 400 at night](https://www.youtube.com/watch?v=uwXZUnzn9_U&t=549s)
- Open grades are inferred from the drawn terrain on the joins scratch pin `62c5a2bf`. The profile keeps the signed GA 400 top at 278.92 m NAVD88, limits grades to 2.4%, and protects the R16 seam. Other spans use fitted bank interpolation. The revised grade cleared all 9,626 sampled ground points across the track treads within a 5 cm tolerance on that pin. Recheck clearances and terrain contact in the combined bake. There is no new moving freight service.

## Geometry and paint

High always draws the full two-track route and its formation and structures. Sleepers use nearby detail. Low carries one continuous coarse ribbon with plain slab sides. Its detailed rail and tie overlay follows the higher of the fitted grade and the Low ribbon height. The bake 3 paint carries the tread through terrain crests above the coarse ribbon when the local overlay is absent. Keep that overlay out of the dual-east reservation. The integration owner shares the existing batch and can supply its own atlas surface sink for the Low top faces.

With `--ns-freight-paint`, the bake stamps the two ground treads into the existing sheets at their signed widths and colours. Its supersampled tie and rail strokes follow the same cadence and gauge as the geometry. It leaves the lower roads clear below raised bridges. The Low top ribbon needs its paint integration before enabling it in the opening candidate. Bake 2 uses the default. The paint switch is for bake 3.

## Price

The approved retained Low price is 294 triangles, 28,224 B CPU and GPU in the indexed shared format, and zero added draws or shader programs with the existing batch. The final chord-fit generator currently emits 290 triangles. Charging all 294 replaces the earlier 108 and gives a spring east projected reservation of 1,499,538, with 462 triangles left before other additions. This projection uses the measured spring baseline. The dual-east view carries the whole resident ribbon and no local freight overlay. A separate City replay must prove actual admission.

The standalone geometry counts at the GA 400 camera before placing footings are 7,082 High triangles and 1,366 Low detail triangles in addition to the 290-triangle Low resident ribbon. The seated Lab crossing measured 7,422 High triangles with footings (400,788 B) and 1,656 Low triangles with detail (89,424 B), both counted as single unindexed payloads. Existing batch integration targets zero added draws and programs. Provisional totals for the High models remain well under the 9,000-triangle allowance. Recheck the captured renderer and the integrated batch before allocating the remaining memory. The Low detail accompanies ordinary local viewing and needs its own admission.

## Integration

Mount `drawBuckheadNsLine` on High and retain `drawBuckheadNsFar` on Low behind the paint gate. Use `drawBuckheadNsLowDetail` only when the local ticket fits. The original isolated bridge renderer remains available for older studies. Supply live road, Red and Gold footprint exclusions for structural supports and actual terrain for pier toes. Use the City's existing rail material and keep the preview fixtures outside the shipping bundle.

At the east edge the render crosses the vertical x = 3500 plane with its gauge intact. The south seam borrows the actual R16 board, so a standalone study of the new strip can show the endpoints of its local geometry. Caption those boundary views accordingly.

## Bake 3 Low surface correction

Six existing Low chord breaks move to the packed terrain crests. Seven local height corrections raise selected rings by at most 7.33 cm. The bridge banks and deck levels keep their fixed controls. The south cross-section sits in the R16 join plane and the east cross-section centres between the two mapped departures at x = 3500. The Low renderer still emits exactly 290 triangles.

The repeated dry probe covers 2,358 at-grade samples on the archived joins pin. Before the refit, 51 exceeded 5 cm of interference and the worst rose 17.77 cm above the ribbon. After the refit, none exceeded 5 cm. A second probe used the emitted top triangles and found a top face for all 2,358 samples with no ground above it. The smallest sampled clearance was 4.69 mm. The estimates were two hours of hands-on work plus the renderer queue. Recheck the fitted surface against the final packed terrain and atlas.

The strip bake now forwards `--ns-freight-paint` into the internal bake. Bake 3 must opt in and use its painted atlas in the mounted Low scene.

## Norfolk Southern crossing study · 30 December

The isolated `buckhead-ns.ts` study follows OSM bridge ways 38985794 and 197137408. Two chords on each bank follow ways 1391143821, 197137411, 1391143822 and 38985919. Near Low and High use the track-bed kit for ties from the deck ring past each bearing wall onto ground. The railhead is inferred from lidar deck controls at 278.88–278.94 m NAVD88. Four fitted bank elevations keep both tiers and the far form on the archived grade when detailed ground is unavailable. Freight movement is illustrative.

On repin2 (`396808886b19aa9dfd07bbfd83cc90ec2712dc4bc8794b4cb4f8169e7990d838`), the sampled minimum road clearance was 5.48 m. The four crossings over Red cleared its 3.92 m car envelope by at least 3.14 m on the centrelines. Sampling every 0.5 m, searching 2.2 m to either side and allowing 1.6 m for the Red half-car gave 3.09 m. Six pier footprints cleared the packed pavement. The piers and abutments cleared the signed passenger corridors with 2.2 m track reserves. Repeat on the combined bake with the continuous model.

The original bridge ends pinched because the shared join already applied the direction sign. Correcting corner order and fitting the bearing walls restored the four tied approaches. `buckhead-ns.test.ts` covers all four rail joins, the footprint and upward winding of all four abutments, and unchanged rail corners when detailed ground is unavailable.

## Review correction · 30 December

A synthetic straight tread centred on pixel 128 landed at 127.52 on both axes. The rasteriser now adds half a pixel after the patch padding, matching the integer centres of the ground sheets. The regression checks both sides of a patch boundary. Regenerate the bake 3 sheets with `--ns-freight-paint`. The Low ribbon sends only ground approaches to the atlas. Raised spans use solid ballast in the existing body draw so a deck cannot sample the road underneath. The ribbon still uses 290 triangles. Verify the painted approaches and deck transitions when Low is mounted.
