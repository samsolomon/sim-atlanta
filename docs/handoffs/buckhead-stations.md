# Buckhead and Lenox stations for City · 28 December 2026 · Refs #1309 and #1228

Branch `samsolomon/buckhead-stations` from `94eece258`. City does not import the builders, so nothing visitors see changes. The track owner calls them when the rails land. No bake, deploy or service change.

**Built, flag off.** Sam chose the survey layouts on 28 December 2026. `drawStation` now draws both whole stations, and the Lab draws them through the same function, so Lab and map cannot differ. It waits for the track and the corrected ground before any City still.

[Buckhead, day and night](../log/buckhead-stations/buckhead-final.jpg) · [Lenox, day and night](../log/buckhead-stations/lenox-final.jpg) · [Night beside Lindbergh](../log/buckhead-stations/station-night.jpg). These are Lab renders on High. Ground, roads and rails in them are stand-ins.

The choice was made from these sheets, old Lab model on the left and survey layout on the right: [Buckhead](../log/buckhead-stations/buckhead-sheet.jpg), [Lenox](../log/buckhead-stations/lenox-sheet.jpg).

## Where the old Lab models and the real place differed

| Station | Old Lab model | Aerial, OSM and lidar |
| --- | --- | --- |
| Buckhead platform | One 90 m shelter in the middle, yellow edge stripe | Short white vault at the north stairs, 50 m of open platform, then four pyramid roofs over the southern 80 m. Pale edges and pink and grey bands in the 2018 photos |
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
- `stationForm(distance, previous)` switches at 800 m going in and 900 m going out. `station-swap.ts` does the swap. See [Near and far, and the season](#near-and-far-and-the-season).
- `stationYields(id, railSection)` follows the bed at Buckhead. At Lenox it holds ground under the plaza to the bus level (283.1), under the flat roof, the street hall and portico, the covered walk and the northeast vault. None of these reaches the bore. Two more open the ground at the portals, below. Applying them to the packed leaves needs the one shared strip rebake. The ground audit and City stills follow it.
- **Batch allowance.** Vertices, Low / High: Buckhead 3,076 / 6,264 and Lenox 1,548 / 3,308. The North Line batch throws past `wayTriangles`, so raise it by the near triangles in the price table.
- **Generic shells to leave out.** Lenox 276210dc, Buckhead 0290f672 and 4fb86057, as listed in the [Resurgens handoff](resurgens.md). I did not check the ids against the current strip.
- Stations own their trench walls and lids. The Lenox portals sit on the agreed mouths, z −10054 / −10048 and −10339 / −10327.
- `lenoxGhost(railSection, referenceY)` is a record for City's existing underground outline. It is not registered yet.

Checked against `railSection` at `a0ab9aad3`: both stations build and the heads match the table.

## Price

| Form, measured | Buckhead Low / High | Lenox Low / High |
| --- | ---: | ---: |
| Far | 114 / 114 | 68 / 68 |
| Near | 1,538 / 3,132 | 774 / 1,654 |
| Approved near price | 1,570 / 3,180 | 776 / 1,662 |

**Far forms count against the Low handover ledger:** 234 triangles for both stations, 154 at Buckhead and 80 at Lenox. That is 52 more than #1399, for the night light described below. Buckhead was 74 until 29 December 2026, when the coordinator approved its five pyramid roofs in the far form. Half of the added 40 have no area, because a slope is stored as a four-cornered face, but they count. The pyramids stand where the [aerial of 23 October 2025](https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/20/419404/278547) shows them. Their glass bands and slope heights are estimated. No draw is added. [Before and after at 1,050 m](../log/buckhead-stations/buckhead-far.webp).

| View | Triangles, Low / High |
| --- | ---: |
| Join, Lindbergh, strip-wide | 234 / 234 |
| Buckhead station | 1,618 / 3,212 |
| Lenox | 928 / 1,808 |
| Phipps and GA 400 mid-strip, both near | 2,312 / 4,786 |

A test holds both stations to the approved price. The pooled light had taken Buckhead 64 / 180 over it. The saving came from mullion faces pressed against opaque glass and doubled triangles on flat vault ends, so nothing visible was removed.

The design adds 0 draws, programs and textures because it joins the North Line batch. That is not measured in City. One indexed copy is about 48 B per triangle. Both near forms together come to about 0.11 MiB Low and 0.22 MiB High, twice that with the upload copy.

## Lenox portals, 29 December 2026

The first City stills showed the ground rising through both openings, so each portal looked like a free-standing frame. Each now has a ground cut, a dark face 2.5 m in, wing walls that slope to the ground and a lid over the cut. Sizes are estimated. I have no photograph of either portal.

- **What stands over them**, from [Esri World Imagery at the southwest mouth](https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/20/419411/278584) and the [northeast mouth](https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/20/419419/278571) (Nearmap, 23 October 2025), and Street View [beside the drive](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=33.844440,-84.360309&heading=125&pitch=-8&fov=60) and [by the tower](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=33.847094,-84.355161&heading=215&pitch=0&fov=80) (no capture date shown). All viewed 29 December 2026. Neither place has an exposed roof.
- **Southwest: planted.** A thin headwall, an evergreen hedge bed, then a concrete drive at street level. The lid now carries a planted bed level with the ground, with a hedge on High only. The bed wears the strip's lawn paint and turns with the lawns and snow. The hedge is evergreen, as in the winter Street View picture. The bed ends before the painted drive. The headwall runs on 3 m past the wing wall to meet higher ground on the west.
- **Northeast: under a tower.** Resurgens Plaza stands over the tracks right up to the mouth, so the lid stays concrete and runs into it.
- **Lamp strip removed.** No photograph shows a light on either portal.
- **Ground cut.** `stationYields('lenox', rail)` now holds the ground 0.2 m under the bed from 2 m outside each mouth to 3.5 m inside. These are `GroundYield` records for `GroundSurface.carve`, not a lift.
- **The strip bake does not read them.** It needs the changes below.
- **The bend at the southwest mouth** came from the joints of OSM's straight segments. The track owner has rounded it in `4a652447a`. On those rails the tracks move at most 0.27 m at the mouth, and every train still clears both stations.

### What bake 2 must carry

All three are on the local branch `samsolomon/lenox-bake2-inputs`, with tests:

1. **Four `cap` runs** inside the mouths, the GA 400 owner's commit from `samsolomon/lenox-portal-caps`.
2. **One `fill` run that puts the real ground back** behind the southwest mouth. The bake's `westPortal` rule digs out up to 6 m of hill there. `fill` is a new kind of run: it only raises ground, and every road and track wins over it. A `set` run would have failed the audit where the tracks cut through it.
3. **Resurgens Plaza trimmed 3 m inside the northeast mouth, not 10 m.** Its wall then stands half a metre behind the dark face.

Run through the bake's own `correct` on the archived ground, the bed hides none of the painted drive, and its west and rear edges tuck under the ground. At the rear east corner about 2 m of the edge stands up to 0.24 m clear.

[Before and after, City, High and Low, January, July and night](../log/buckhead-stations/portals.webp). Before is the strip ground on main now. After is a trial bake with all three changes, on which the strip audit and its tests pass. Both use a review-only hook, the track owner's rounded rails and stand-in ballast, and neither is the packet that will ship.

The Lab sheets still show the old portals. The closed Lenox Lab views, `form=far` and `before`, draw their own dark faces again, with a test. Full checks, rebased on main `b6860ca42`: the whole web suite ran at `a17aa8c96` with 3,834 passed and 4 browser tests stopped by a port another process held. Those four pass at `4b82731b5`, which adds only the far pyramids, as do the City tile tests, rail-kit (145), both type checks and the strip-off build (0 leaks). The train test caught my first lid, which was straight and cut through the curved track.

## Near and far, and the season

`station-swap.ts`, agreed with the track owner on 29 December 2026. They wire it into `north-way.ts`.

- The far form stays in the North Line batch. The near form is a mesh of its own that loads with the detail squares.
- Each frame, `stationSwap(id, index, first, count).update(camera, ready)` returns the form to aim for: near inside 800 m, far past 900 m. Attach the near form, then call `commit()` in the same frame. That hides the far form by collapsing its triangles in place, so the R16 draw range does not change.
- `update` brings the far form back at once when the near one is evicted, fails to load, or the camera leaves. Take the near form off the scene after that call, not before.
- `stationLawn(colours)` finds the planted bed by its paint and returns a function to call each frame. Call it after `night()`, which clears waiting colour uploads.
- It has tests on index and colour arrays only. Nobody has seen the swap in City.

## Night light

`drawPlatform` lights the Buckhead paving from 18 points in `sites.buckhead.lights`, using the existing vertex-colour lamps. Each pool peaks at 2.1 under its lamp and falls to about 0.25 halfway across an 8 m gap. The first version was one even strip at up to 3.2, brighter than its surroundings. The paving now splits under each lamp and halfway to the next, as at Lindbergh. Low keeps its edge strips at an even 0.5 to save triangles. The Buckhead vault glows at 1.2, because at 5 it outshone the platform from 150 m.

The Lenox plaza has a weaker pool, 1.6, under each of its lamps. All Lenox night light is illustrative. The [comparison with Lindbergh](../log/buckhead-stations/station-night.jpg) uses City's own Lindbergh geometry and night formula, drawn in the Lab.

**Far forms at night.** The far Buckhead form had no light and Lenox almost none, so crossing 800 to 900 m would have switched the stations off. Now the platform, the pyramid light bands, the north hall and both walks glow at Buckhead. At Lenox it is both vaults, the street doors and one small bright face under each of the five plaza lamps, in the plaza's own paint so they do not show by day. Low's near form has three of those lamps, so two more points appear past the swap there. The rest use the near form's paint, except the Buckhead platform, which is one averaged colour warmed toward its lamps. All use the batch's own vertex lamps, so there is no new draw, program or texture. Most of it is existing faces. The new triangles are 40 for the pyramid bands, 10 for the plaza lights and 2 for the doors. In City at 850 m the far form adds 88% (High) and 100% (Low) of the light the near one does at Buckhead, and 178% and 121% in the Lenox plaza view, where a one-pixel point has to be brighter than a pool to be seen. Lindbergh has one form at every distance, always lit, so it needed nothing.

Night at 850 m: [near beside far, both tiers](../log/buckhead-stations/far-night-pair.webp). With the old far form, and day below: [Buckhead](../log/buckhead-stations/buckhead-far-night.webp), [Lenox](../log/buckhead-stations/lenox-far-night.webp). They come from a review-only hook on a trial bake, with each form forced. The swap itself is not wired yet.

The orange dashes on the Buckhead trench walls, High only, stand for the station name strips in the 2018 photos. They carry no lettering, and their spacing is estimated.

## The Lab

`kit=buckhead` and `kit=lenox` use `station-study.ts`. `&form=far`, `&section` (opens Lenox), `&before` (hides the station), `q=low` and `night=1` work. The old geometry, its adjustable road approaches and its forecourt study are gone, with their tests. That retires three files from before this branch, still in git history: `station-forms.ts`, `station-forms.test.ts` and `lenox.test.ts`. The rail-kit suite goes from 162 tests to 144. The older `kit=fit&site=buckhead` and `site=lenox` links open the same study. The doorway test moved to the City geometry. Until the track lands the Lab reads mapped rails from a fixture, level at Lenox, where the real track climbs to both portals.

## Checks, 28 December 2026

- On the final code: rail-kit tests 144 of 144, City strip, outline and scan tests 157 passed and 8 skipped (they need strip data), both type checks clean, `CHECK_STRIP_OFF=1` build passed with 45 outputs and 0 leaks.
- New tests: no part of either station, near or far, enters the train envelope. Both walks clear every lane of the highway by 6.3 m or more, measured from the drawn walks to the road owner's treads. The test fails below 6 m. Lab and City geometry match corner by corner.
- Lock jobs, all untimed: earlier check runs took 27 to 31 s. Render jobs ran under two minutes each.

## Codex review, round 1

- **Batched normals.** The North Line batch reads a normal from a face's first three corners. Pyramid slopes repeat their tip, so the pyramids at both stations had none. `out` now starts each face at a corner that spans an area. The new test also caught both sides of Buckhead's Low north stair. It failed on the reviewed head with 21 faces on Buckhead Low, before any change to the winding. The Lab now uses the batch's rule, so it can no longer hide this.
- **Fit links** for both stations work again, with a test.
- **Closed Lenox.** Both approaches run in the open to their portals and nothing is laid inside the bore, with a test. The southwest track curves too far off the axis for `railLocator` past about u −290, so the Lab follows it by z there.

Triangle prices did not change. The station footbridge over GA 400 near z −10690 is the north hall and its two walks, already in the build and the Buckhead price.

**Round 2.** In the section view one Lenox rail had a 16 cm gap at the southwest portal, because the bore ended on the station's section and the approach started square to its track. Both now share the same corners at both portals, held by a test. This is Lab context only, so nothing City draws changed.

- Rebased on main `e52403336` after review round 2, no code changes. On main `9059b0c39`, the full web suite passed 3,896 with 3 failures from a busy test port, rail-kit tests, types and the strip-off build (45 outputs, 0 leaks) passed. The three were rerun alone. On this head: City tile and rail-kit tests and types.

## Not checked

- City stills come from a scratch pack, a review-only hook and stand-in ballast. No ground audit or `test:perf`. Nothing is wired in, and the yields need the shared strip rebake. Draws, programs and heap in City are design figures.
- The full test suite was not run. CI runs it on the PR.
- The near and far swap is written but not wired in or seen.
- Rain, fog and storm at both stations.
- The measured cost with stations, trains and roads all on. It has to wait for bake 2 and the wiring.
- Lenox rail height is estimated. Its street stairs are inside opaque halls and are not modelled.
- The Lenox plaza paving is now several flat sheets meeting edge to edge. Look for rows of ink dots along the joins in the City stills.
- Low leaves out the columns under the Buckhead pyramid roofs, which shows only from platform level.
- Thin ribs on the Lenox vaults break into dots at some distances. Raising them made a worse outline at the front.
- **Before bake 2 is pinned (acceptance checks, both required):** the repeat bake, and City's ground audit (`pnpm audit:ground`) on the new bake.
- The live swap at 800 to 900 m, day and night, once the track owner has wired it.

## Next

1. Draft PR, flag off, on the Lab stills. The coordinator gives the merge go.
2. The track owner supplies final rail heights before bake 2, then wires `drawStation`, the berths, the yields and the Lenox outline. If the heights differ from the provisional ones, the yields move with them.
3. After bake 2: ground audit, then City stills day and night at both stations. Those stay the opening gate and are not done.
