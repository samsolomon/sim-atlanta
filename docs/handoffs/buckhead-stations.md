# Buckhead and Lenox stations for City · 28 December 2026 · Refs #1309 and #1228

Branch `samsolomon/buckhead-stations` from `94eece258`. City does not import the builders, so nothing visitors see changes. The track owner calls them when the rails land. No bake, deploy or service change.

**Waiting on Sam.** The approved Lab layouts disagree with the aerial and lidar. Until Sam has seen the comparison, `drawStation` provides only what both agree on. The proposed layout is a review mock in `web/scripts/rail-kit/station-proposal.ts`, and City cannot reach it.

[Buckhead sheet](../log/buckhead-stations/buckhead-sheet.jpg) · [Lenox sheet](../log/buckhead-stations/lenox-sheet.jpg). Lab model on the left, proposed layout on the right. Each pair uses one camera, except the two Lenox entrance rows: the entrances stand in different places, so each model has its own. Ground, roads and grass beside the proposed layout are stand-ins.

## Where the Lab and the real place differ

| Station | Approved Lab model | Aerial, OSM and lidar |
| --- | --- | --- |
| Buckhead platform | One 90 m shelter in the middle | Short white vault at the north stairs, 50 m of open platform, then four pyramid roofs over the southern 80 m |
| Buckhead walks | Two equal 27 m arms | 33 m west arm and a skewed 52 m east arm ending in a landing hall by the garage |
| Buckhead to Peachtree | Two small street halls on a deck 6.1 m above the rails | Flat-roofed concourse about 83 m long, then one pavilion with a pyramid roof on Peachtree |
| Lenox entrances | Two matching vaults at 12 m and −149 m along the platform axis | Street hall with a vault across the tracks at −116 m, and a glass vault along them at +102 m |
| Lenox surface | Neutral block above the tunnel | Paved plaza from −70 to +28 m with dark glazed roofs on both sides, about 6 m above the bus level |

Lenox distances are from the island centre, positive to the northeast.

**Lenox is covered.** It is on the Gold Line, not in the GA 400 median. OSM tags both tracks `tunnel=yes` ([83179427](https://www.openstreetmap.org/way/83179427), [38985801](https://www.openstreetmap.org/way/38985801)). In lidar the open tracks stop at two portals 516 m apart, with roof, plaza or ground returns between them.

## Sources

- Esri World Imagery, captured 23 October 2025 (Nearmap, from the service's identify data at both stations), viewed 28 December 2026: [Buckhead](https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/export?bbox=-84.36997,33.84738,-84.36672,33.85035&bboxSR=4326&imageSR=3857&size=1260,1386&format=jpg&f=image) and [Lenox](https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/export?bbox=-84.35958,33.84419,-84.35591,33.84689&bboxSR=4326&imageSR=3857&size=1428,1260&format=jpg&f=image).
- Buckhead by day: [platform looking south](https://www.flickr.com/photos/198398620@N04/53027174812/) and [under the vault](https://www.flickr.com/photos/198398620@N04/53027763021/), MARTA, summer 2018. [Bridge from the air](https://www.buckheadcid.com/projects/marta-bridge/), Buckhead CID, May 2014.
- Buckhead by night: [Steven Steinman](https://www.stevesteinmanfineart.com/buckhead-marta-station), an undated long exposure that shows older trains. Lamp strength and colour cannot be read from it.
- Lenox by day: [street entrance](https://www.flickr.com/photos/nabobswims/16595316244), April 2015, and [twin lamps](https://commons.wikimedia.org/wiki/File:Marta_lenox.jpg), uploaded 12 March 2007; the day it was taken is not given.
- Lenox by night: no reliable photograph of the finished entrances found. All night lighting there is illustrative.

No photograph or aerial is in git.

## Levels

NAVD88 metres. Scene y is this less 323.8.

| Level | Value | Evidence |
| --- | ---: | --- |
| Buckhead railhead at the island centre | 291.07 | Measured by the GA 400 owner: open track 290.94 and 290.93, island surface 292.19. The 1.25 m step matches the 1.19 m in the kit. Falls 0.863 percent northbound. |
| Lenox railhead across the island | 277.2 | Estimated. Lidar beds fall into both portals, 277.89 southwest and 281.02 northeast. The bus level above the tracks measures 282.8, which caps the railhead near 277.3 after an assumed 0.6 m slab and 4.9 m clearance. Carrying the northeast grade on reaches about 277.0. |
| Buckhead roofs | 296.5 bays, 303.3 concourse, 307.2 pavilion, 301.6 to 304.6 north hall | Lidar building returns |
| Lenox plaza, flat roof, southwest vault crown | 289.55, 288.05, 301.7 | Lidar building returns |
| Buckhead north walk floor | 296.8 | Estimated in the GA 400 register, roof less 4 m |

I first read Buckhead as a trench with its rails near 287.5. That was a wrong reading of the photographs and is withdrawn. The walls rise above the highway, which lidar puts about 1.1 m above the track bed at the island centre, 0.5 m at the north end and 1.2 m at the south end. My own bed samples 20 and 55 m north of the centre read about 0.2 m below the agreed grade.

## Interface for the track owner

- `drawStation(face, id, railSection, form, high)` in `web/src/city/tiles/buckhead-stations.ts` writes through the same face callback as `drawLindbergh`. Platform edges and heights come only from `railSection`.
- `berth(id)` gives the island centre, stops and six-car half length. The GTFS stop points are far from the island centres, so map stop distances onto the berth as `stationBerths` does.
- `stationForm(distance, previous)` switches at 800 m going in and 900 m going out. Swapping forms inside the batch still has to be written.
- `stationYields(id, railSection)` follows the bed at Buckhead and the roof undersides at Lenox. Applying these to the packed leaves needs the one shared strip rebake, planned for after the skip list is final. The ground audit and City stills follow it.
- `lenoxGhost(railSection, referenceY)` is a record for City's existing underground outline. It is not registered yet.

Checked against `railSection` at `a0ab9aad3`: both stations build and the heads match the table.

## Price

| Form | Buckhead Low / High | Lenox Low / High |
| --- | ---: | ---: |
| Far, measured | 74 / 74 | 84 / 84 |
| Near now, measured | 228 / 504 | 0 / 0, drawn by the underground outline |
| Near after Sam's answer, cap | 1,750 / 3,900 | 1,400 / 3,000 |

| View | Triangles at the caps, Low / High |
| --- | ---: |
| Join, Lindbergh, strip-wide | 158 / 158 |
| Buckhead station | 1,834 / 3,984 |
| Lenox | 1,474 / 3,074 |
| Phipps and GA 400 mid-strip, both near | 3,150 / 6,900 |

Lenox far is 84, not the 60 first quoted, and still under the 100 limit. The design adds 0 draws, programs and textures because it joins the North Line batch. That is not measured in City. One indexed copy is about 48 B per triangle. The caps plus both far forms come to about 0.30 MiB Low and 0.65 MiB High with the upload copy.

The review mocks of the full layouts measure 1,634 / 3,360 at Buckhead and 776 / 1,662 at Lenox, inside the caps.

## Night light

`drawPlatform` lights the Buckhead paving from 18 points in `sites.buckhead.lights`, using the existing vertex-colour lamps. Each pool peaks at 2.1 under its lamp and falls to about 0.25 halfway across an 8 m gap. The first version was one even strip at up to 3.2, brighter than its surroundings. The paving now splits under each lamp and halfway to the next, as at Lindbergh. Low keeps its edge strips at an even 0.5 to save triangles. The points follow the survey layout, so they move if Sam picks the Lab layout.

[Beside City's Lindbergh platform](../log/buckhead-stations/buckhead-lindbergh-night.jpg), High, same cameras and night light. Both are drawn in the Lab, not in City. Canopy undersides, the vault and lamp rims are lit in the review mock only. The vault was turned down from 5 to 1.2 because it outshone the platform from 150 m.

## Checks, 28 December 2026

- These ran again after the pooled night light, 28 December 2026.
- Station tests 10 of 10, rail-kit tests 162 of 162, both type checks clean.
- `CHECK_STRIP_OFF=1` build passed: 45 outputs, 0 leaks. The last run took 30 s in the lock with the tests, 19:17:43 to 19:18:13 EST, untimed. Only test tolerances changed after it. The other lock jobs were one earlier check run (27 s) and four further untimed render jobs, the first of which failed on Lenox. Their durations were not logged.

## Not checked

- No City view, ground audit or `test:perf`: nothing is wired in, and the yields need the shared strip rebake.
- The ground audit and a City view wait for the track.
- Lenox was not rendered again after the shared lamp heads gained lit rims.
- The full test suite was not run. The strip-bundle, ghost-station and North Line tests passed before the night light change.
- Draws, programs and heap in City are design figures, not measurements.
- Lenox rail height is estimated. The near and far swap inside the batch is not written.

## Next

1. Sam picks a layout for each station.
2. Build the canopies, halls, walks, stairs, vaults, portals and lamps in City form, then correct the Lab models to match.
3. The track owner wires `drawStation`, the berths, the yields and the Lenox outline.
