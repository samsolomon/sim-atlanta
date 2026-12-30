# Buckhead Gold crossing · 30 December 2026

Refs #1309. Branch `samsolomon/rail-2-gold` adds the Gold geometry, seam tests, timetable sweep and a browser replay script. City mounting, train clipping, Follow and admission are still pending. The visitor strip remains off.

Gold uses the signed track fixture and the common North Line sweep. It meets the bores on z −9372 at beds of 284.99 m NAVD88. Both rails and the ballast share the same six cross-section edges in near detail. Far keeps the same ballast edges. The east board cuts both running strips on x 3500. The two physical approaches carry into the portal shadows and the station remains under cover. The bridge uses paired concrete crossheads on the approach and a wider cap at the oblique highway crossing. Its dimensions and support stations are inferred.

## Clearance and source notes

The repin2 road overlay gave 7.88 m below the Gold centreline. The newer joins scratch pack gave 7.41 m minimum below the girder across the sampled width. All 40 Gold support footprints cleared the packed pavement polygons. Repeat these probes on the combined bake.

Northbound and southbound daytime approaches show simple girder bands, straight concrete walls and no prominent deck lighting. The daylight panoramas leave the rail-bearing detail unclear. Deck section depths, footing, bearing sizes and support positions are estimates. At 9:09–9:14 in the 2025 night drive, vehicle beams and sky reflection pick out the transverse concrete caps. No dedicated fixtures are visible on those faces, and the railway sides are too dark to read. The model uses the existing roadway lighting and scene sky. [Northbound approach](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=33.84192,-84.36133&heading=5&pitch=14&fov=70) · [Southbound approach, March 2014](https://alpsroads.net/roads/ga/ga_400/s.jpg) · [GA 400 at night](https://www.youtube.com/watch?v=uwXZUnzn9_U&t=549s)

The Lenox southwest headwall and driveway share a planted lid edge. Bake 2 includes a ground correction behind the headwall. On repin2, mapped drive 83179430 reaches 282.73 m at (2922.59, −10067.57), about 0.77 m below the nominal lid top. At the original deepest dip (2925.93, −10060.63), USGS B3 class 2 points within 0.8 m are 283.57–283.60 m NAVD88, above the existing 283.489 m lid at that point. The adjusted west cap in the second scratch bake passes 2,962 full-width sharp ground samples, with 0 failures and a minimum clearance of 0.087 m at (2917.310, −10069.599). The coarse diagonal still puts 414 samples below the lid, to −1.399 m at (2923.472, −10063.483). The road owner has the two witnesses. The lid, rail bed and portal geometry remain on their signed positions. The four visible track mouths have at least 0.16 m between the signed tread and the sharp terrain from the front to the station model’s dark face. [Drive reference](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=33.844440,-84.360309&heading=125&pitch=-8&fov=60) · [Bake 2 inputs](lenox-bake2-inputs.md)

## Architect review · 29 December

Use the shared rail sweep and the seam contract from the track owner. Clip the east mesh on the board's x plane. Keep the moving train and track-grade owner in the track integration. Candidate detail fetch failure must have a retained fallback at the same grade, and the six-car acceptance run must follow all cars across the seam in both directions.

## Product design review · 29 December

Use Lenox's existing outline-ghost view under the recorded portal interval and preserve the surfaced trains at either mouth. Take matched day and full-night views at both tiers from the same approach so a terrain cap or road overhang is visible at ordinary orbit distance.

## Integration and evidence

The join test checks directed float32 edges at Canterbury on both near tiers and far. The Gold tests cover both east exits, portal overlap, grade and High sleeper spacing. The staged timetable sweep checks six cars in each direction across the seam.

For the six-car browser replay, the December 29 timetable has northbound `marta:trip:11-48960-20261229` through the join near 14:05:46 EST and southbound `marta:trip:13-49620-20261229` near 13:58:14 EST. Both positions are scheduled. They reach the freeway crossing near 14:06:05 and 13:57:54, respectively. The combined branch needs the track owner's route, Follow and clipping wiring to render them. Reject one detail packet near the seam, keep the failure through the full consist and reverse the camera/load path to confirm recovery. Check all six car poses and their published identity across the write and the retry on Low and High. The checked-in replay drives those two trips against a strip-enabled City started with the Vite candidate config in camera-test mode. Use the mounted road and Red envelopes for the support exclusion callback. [Gold replay](../../web/src/city/tiles/buckhead-gold.replay.mjs)

The mounted day and night checks at `cam=2795,-9825,150,60,230`, admission and renderer counts need the combined bake.

## Build log

The two Gold tracks meet Canterbury on a skew section at z −9372. All twelve near rail and ballast edges matched, yet Gold dropped two sleepers in every three. Removing the extra filter keeps the shared one-metre spacing on High. The test measures both tracks over the first ten metres north of the seam. The last sleeper still has to fit entirely inside the east edge.
