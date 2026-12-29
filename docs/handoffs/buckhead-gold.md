# Buckhead Gold and Norfolk Southern · 29 December 2026

Refs #1309. Branch `samsolomon/buckhead-gold`. The Gold owner builds the two crossing models. The track owner integrates the North Line batch, clip and ghost handling and runtime admission. The road owner regenerates terrain against the signed `4a652447a` track input for bake 2.

Gold uses the signed track fixture and the common North Line sweep. It meets the bores on z −9372 at beds of 284.99 m NAVD88. Both rails and the ballast share the same six cross-section edges in near detail. Far keeps the same ballast edges. The east board cuts both running strips on x 3500. The two physical approaches carry into the portal shadows and the station remains under cover. The bridge uses paired concrete crossheads on the approach and a wider cap at the oblique highway crossing. Its dimensions and support stations are inferred.

The two Norfolk Southern spans follow OSM ways 38985794 and 197137408. Their four adjoining chords follow ways 1391143821, 197137411, 1391143822 and 38985919, in that order. The railhead is inferred from the lidar deck controls at 278.88–278.94 m. Four bank elevations were fitted to the archived terrain across the tread. Both tiers and the far form read those same heights through a failed detail request. Near track uses the row track-bed kit throughout, so tie geometry resumes at every bridge end on both tiers. Freight operation is illustrative.

## Clearance and source notes

The road overlay on repin2 (`396808886b19aa9dfd07bbfd83cc90ec2712dc4bc8794b4cb4f8169e7990d838`) gave an initial 5.48 m minimum under NS across sampled deck widths and 7.88 m under the Gold centreline. The four NS centreline crossings over the signed Red profiles had at least 3.14 m above the 3.92 m car envelope. A separate 0.5 m sampling pass with a 2.2 m lateral search on both sides of the NS centreline and a 1.6 m Red half-car width gave 3.09 m. These probes use the archived packed road triangles. Support footprint, full Gold width, full Red envelope and the combined bake remain acceptance checks. I-85 and its ramps are south of these rail models.

Northbound and southbound daytime approaches show simple girder bands, straight concrete walls and no prominent deck lighting. The daylight panoramas leave the rail-bearing detail unclear. Deck section depths, footing, bearing sizes and support positions are estimates. At 9:09–9:14 in the 2025 night drive, vehicle beams and sky reflection pick out the transverse concrete caps. No dedicated fixtures are visible on those faces, and the railway sides are too dark to read. The model uses the existing roadway lighting and scene sky. [Northbound beneath the pair](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=33.84192,-84.36133&heading=5&pitch=14&fov=70) · [Southbound approach, March 2014](https://alpsroads.net/roads/ga/ga_400/s.jpg) · [GA 400 at night](https://www.youtube.com/watch?v=uwXZUnzn9_U&t=549s)

The [Lenox southwest headwall and driveway](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=33.844440,-84.360309&heading=125&pitch=-8&fov=60) share a planted lid edge. The [bake 2 input note](lenox-bake2-inputs.md) records the ground correction behind the headwall. On repin2, mapped drive 83179430 reaches 282.73 m at (2922.59, −10067.57), about 0.77 m below the nominal lid top. The later fill needs to be present for this view. Check that paint remains above the corrected terrain without a station face cutting the drive, and check both portal gaps from the train side.

## Architect review · 29 December

Use the shared rail sweep and the seam contract from the track owner. Clip the east mesh on the board's x plane. Keep the moving train and track-grade owner in the track integration. Candidate detail fetch failure must have a retained fallback at the same grade, and the six-car acceptance run must follow all cars across the seam in both directions.

## Product design review · 29 December

Use Lenox's existing outline-ghost view under the recorded portal interval and preserve the surfaced trains at either mouth. Take matched day and full-night views at both tiers from the same approach so a terrain cap or road overhang is visible at ordinary orbit distance.

## Integration and evidence

Initial tests cover both seam rings, the east exits, all four NS rail joins and the NS deck clearance controls. Use the mounted road and Red envelopes for the support exclusion callback. Run the paired City views, both-tier detail failure and recovery, cost ledger and strip-off scan on the combined candidate. The first render pass uses the preceding repin2 road overlay. Final terrain and the SW drive need the coordinated bake 2 input.
