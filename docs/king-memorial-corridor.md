# King Memorial corridor: the first extension east of the board (study, 2026-11-22)

**Question:** what would it take to extend City from the downtown board's east edge along the
MARTA Blue/Green alignment to King Memorial station? The aim is to learn how to add the next
neighbourhood toward the regional board without making every visitor load the whole region.

**Status:** this is milestone 1, the corridor and its terrain. It is an isolated prototype:
- a ground-strip bake;
- an evidence pack;
- a dev-only preview page (`/corridor.html`, not in the production build).

Downtown's default data, its bake and City are unchanged. The station's boarding layout is
milestone 2.

## Current coverage

The downtown board ends at x = 1000 (about −84.3808). King Memorial station (OSM
[node 4172458489](https://www.openstreetmap.org/node/4172458489)) is at x ≈ 1493, so it is
**512 m along the track beyond the board edge**.

| Path (MARTA GTFS) | Board edge s | City profile s | King Memorial s |
|---|---|---|---|
| 155177 Blue eastbound | 8541.6 | 5950–8900 | 9053.6 |
| 155181 Blue eastbound | 1281.6 | 0–1640 | 1793.6 |
| 155185 Blue westbound | 15622.4 | 15270–16840 | 15110.5 |
| 155214 Green eastbound, terminating at King Memorial | 5974.6 | 3380–6330 | 6486.6 |

`corridor.json` lists all ten through paths.

**Coverage findings:**
- City's baked profile and the `connector-viaduct` span end at s 8900 on 155177, **154 m short of
  the station**.
- 305 Green trips a day terminate at King Memorial: path 155214 arrives and 155221 departs.
  - Their trips end and begin at the King Memorial stop.
  - Their shapes do not stop there: each carries a single straight 799 m chord from mid-platform
    (x 1439) to x 2192, east of the crossover. The chord cuts across Hulsey yard, so it is a shape
    artefact, not track. City should not draw a train along it.
  - The turnback move itself is unscheduled. It uses the OSM *King Memorial Crossover* (ways
    78090745 and 78380740, layer 3), 110–170 m east of the platforms, or track beyond it; GTFS
    doesn't say which.

## Evidence and method

| Source | Use |
|---|---|
| USGS 3DEP 1 m DEM, the same pinned tile as downtown (`x74y374`, `GA_Statewide_2018_B18_DRRA`) | Ground strip, x 1000–1800 and z 280–640 at 5 m (161 × 73 nodes) |
| **USGS 3DEP lidar, EPT `GA_Statewide_B2_2018`** (`s3://usgs-lidar-public`) | Guideway-top, roof and ground profile in 5 m bins along 155177 (370,772 points within 25 m of the path) |
| OSM API (cached in `data/raw/osm_king_memorial.json`) | Track ways and tags, platforms, the crossover, crossing roads and rail |
| Staged MARTA GTFS | Paths, the stop and the Green terminal pattern |
| Wikimedia Commons: *King Memorial.JPG* (Keizers, 2012, CC BY-SA 3.0); *MARTA King Memorial Station.JPG* and *Looking Westbound from MARTA King Memorial Station.JPG* (Gman197002, 2015, CC BY-SA 4.0). Linked, not committed. | An elevated station on columns with stair towers. Two side platforms with both tracks under one deep trussed roof. An open double-track viaduct with parapets to the west. |

**Datum check:**
- The lidar's GPS times put the flight in April 2019, inside the DEM's acquisition window.
- Its ground returns (class 2) match the pinned DEM at 2,945 points near the board edge: median
  +0.01 m, p10 −0.04, p90 +0.06.
- So the point cloud's Z is NAVD88 and comparable to the DEM.

**Guideway top:**
- The lowest dense horizontal surface 2.5 m or more above ground, within 4.5 m of the path. The
  lidar classifies it as building (class 6).
- A continuity walk accepts a 5 m bin only within 0.6 m of the last accepted value, widening at 4 %
  across unresolved bins. A surface 4 m or more above, or continuing a known roof, is recorded as
  roof.
- Nothing is interpolated: a bin without an accepted value has no guideway height.
- **This is the top of the structure as seen from above.** Rail top and deck surface are not
  separated, and deck depth and clearance are unknown.

**Ground strip:**
- `downtown_terrain.py --box king-memorial` reads the same pinned tile over HTTP range requests.
- The tile's SHA-256 can't be checked that way. Instead the bake must reproduce the SHA-pinned
  downtown grid node for node on the shared x = 1000 column (73 nodes); the web test checks this
  too.
- A downtown rebake through the same path reproduces `497158…` byte for byte.
- Scene zero (323.8 m) comes from downtown.

## Profile

![Guideway, roof and ground along 155177](log/ui/king-memorial/profile.svg)

| Stretch (s on 155177) | Length | Status |
|---|---|---|
| 8090–8130, beside the Floyd SE face | 40 m | Unresolved: tower returns, too close to tell |
| 8130–8935, Floyd to Grant St | 805 m | **Measured** (one 5 m gap at s 8190), rising from 316.4 to a 325.5 m crest near s 8500, then 324.2 |
| 8945–9135, King Memorial | 190 m | **Under the canopy roof**: roof measured at 330.2–330.8 (a raised section to 333.4), deck unknown |
| 9135–9450, the crossover and east | 315 m | **Measured**, 323.4 to 322.3 (the last 5 m bin is a gap) |

In total: 1,120 m measured, 190 m under the roof, and 55 m unknown.

**Preview** (`/corridor.html`, dev only). It shows the two ground meshes joined at the x = 1000
seam, the measured guideway (blue), the canopy roof (purple), red marks where nothing was measured, and the
OSM platform plans as grey dashes on the ground, because their height is unknown:

![Overview](log/ui/king-memorial/preview-overview.jpg)
![King Memorial](log/ui/king-memorial/preview-king-memorial.jpg)

## Crossings under the alignment

The guideway top is measured. "Above ground" is the guideway top minus the median ground
under the line; it is **not** a clearance.

| s | Feature | OSM | Tags | Guideway top / ground (NAVD88 m) | Above ground |
|---|---|---|---|---|---|
| 8104 | Jesse Hill Jr Dr SE | way 278887740 | — | unresolved / 307.5 | — |
| 8226–8337 | Downtown Connector and both ramps | ways 9236952, 316454382, 119686423, 9235923 | — | 318.8–322.2 / 304.0–314.1 | 15.5 m over the main carriageways |
| 8385–8519 | Six CSX tracks: Hulsey yard 1–3 and 6, the Atlanta Terminal Subdivision | ways 539939595, 539939602, 539939596, 905879528, 973262182, 973262183 | — | 323.8–325.4 / 312.9–314.3 | 9.6–12.6 m |
| 8655 | Hill St SE, in an underpass | way 367768991 | `tunnel=yes`, layer −1 | 325.1 / 308.7 | 16.4 m |
| 8935 | Grant St SE | way 9262397 | — | 324.2 / 307.6 | 16.5 m |
| 8978–9117 | Station service drives | ways 1279442785, 1279442782, 1279442783 | layer −1 on two | under roof | — |

## Station facts (input to milestone 2)

- **Platforms:** two side platforms, OSM ways 319512574 and 319512585, `covered=yes`, level and
  layer 3. They are drawn as lines, not areas, about 178 m long (s 8951–9129). They lie at lateral
  +7.8 m (south) and −6.2 m (north) of the GTFS line.
- **Tracks:** ER (eastbound) is about +3.9 m and EL about −0.5 m from the GTFS line. So **GTFS runs
  on the EL side, about 2.2 m north of the axis between the two tracks**, as it does at Georgia
  State.
- **Stops:** GTFS stops 908436 and 908693 (KING MEMORIAL STATION), and OSM stop positions
  493182803 and 3259302133.
- **Heights:** the roof height is measured. The platform and deck heights are **unknown** (under the
  roof).

## Discrepancies and unknowns

1. **City's schematic guideway is up to 3.9 m low past the Connector.**
   - City's rails (`GSU_CHAIN` +7 m, plus 0.55 m) are within 0.13 m of the measured top at s 8132
     and 0.8 m low at s 8257.
   - Past the last anchor (s 8364), City holds flat at 321.5 m while the real guideway climbs. City
     is 3.9 m low at the board edge (s 8542) and 2.9 m low at s 8892.
   - **Corrected** in a follow-up PR (`samsolomon/gsu-measured-anchors`). East of the Floyd face,
     `GSU_CHAIN` now carries eight lidar anchors with absolute NAVD88 beds (`navd88`; the bed is
     0.55 m below the guideway top). They fit every measured bin within 0.25 m (RMS 0.10 m).
   - City uses the absolute bed whenever it has the ground grid's scene zero, so the ground under
     the viaduct no longer moves it.
   - The 42 m from the Floyd face stays schematic.
   - There is no anchor under the King Memorial canopy, so City's bed there is an estimate.
   - **Release:** `scene.json` is gitignored, so this needs `cargo run --release --manifest-path
     pipeline/Cargo.toml -- scene` (or `pnpm data:scene`) before `pnpm build` and a deploy. Only the
     `rail` section changes, and the `.bin` files are byte-identical.

![Before / after at the Connector (top) and the board edge (bottom)](log/ui/king-memorial/measured-anchors-before-after.jpg)
2. **Deck under the station canopy (190 m): unknown.** The values either side are 324.13 (s 8942)
   and 323.38 (s 9137). They are not joined.
3. **40 m beside the Floyd SE face, including the Jesse Hill Jr Dr crossing: unresolved.**
4. **Clearances are unknown everywhere.** Only the guideway top is measured. No deck depth or
   underside was found; FHWA NBI does not list MARTA's structures.
5. **OSM tags tracks 905944414 and 905944415 (s 8114–8213) with neither `bridge` nor `layer`.**
   Lidar shows the guideway 6–9 m above the ground there.
6. **GTFS runs about 2.2 m north of the track axis.** Lateral offsets matter for platforms, as at
   Georgia State.
7. **Platform height and canopy edges:** the canopy plan extent comes only from OSM platform lines
   and the roof footprint in the lidar.
8. **Vintage:** the lidar and DEM date from April 2019. Changes since then (for example around
   Hulsey yard) are not captured.

## Data size

| File | Bytes | gzip -9 |
|---|---|---|
| `king-memorial/ground/ground.i16`, 0.288 km² | 23,506 | 9,895 |
| `king-memorial/ground/ground.json` | 1,743 | 934 |
| `king-memorial/corridor.json`, evidence and profile | 56,720 | 8,237 |
| Downtown pack today, 4.0 km² (all 10 files) | 5,123,297 | 1,444,686 |

- **Ground alone** costs about 82 KB raw (34 KB gzipped) per km².
- **A full downtown-style pack** (buildings, roads, trees, traffic, ground) costs about 1.28 MB raw
  (0.36 MB gzipped) per km² at downtown density. A neighbourhood like King Memorial would be
  smaller, because it is less built up.

## Integration options

City today assumes one pack:
- `city.ts` fetches `scene/downtown/*`;
- `terrain/model.ts` throws unless the City and ground extents match;
- the board's edge walls are built on min/max X and Z;
- the rail profile and spans are baked only inside the board.

Three ways forward:

1. **Grow the downtown box.** It's the simplest code change, but every visitor pays for the new
   area. That is fine for one corridor and does not scale to the region.
2. **Adjacent packs, loaded on demand (recommended).** Each neighbourhood is its own
   `scene/<name>/` pack, sharing the 5 m lattice, scene zero and NAVD88. They join on shared edge
   columns, verified node for node as here. City would:
   - load a pack when the camera or a followed train nears its bounds;
   - skip plinth walls on shared edges;
   - extend the rail profile from the pack's own `rail` spans and measured anchors.

   Visitors who stay downtown load nothing more.
3. **Corridor-only strips.** A thin terrain-and-guideway strip along the line, without buildings,
   joining packs. It is cheap, but it reads as a gap unless styled as such.

**Recommended next steps:**
- Adopt option 2, starting with this pack.
- First, swap the `GSU_CHAIN` placeholder for measured anchors (discrepancy 1), so the existing
  viaduct is right before it is extended.

## Reproduce

```sh
.venv/bin/pip install "laspy[lazrs]"   # once, for the lidar reader
.venv/bin/python pipeline/scripts/downtown_terrain.py \
  https://prd-tnm.s3.us-west-2.amazonaws.com/StagedProducts/Elevation/1m/Projects/GA_Statewide_2018_B18_DRRA/TIFF/USGS_1M_16_x74y374_GA_Statewide_2018_B18_DRRA.tif \
  --box king-memorial
pnpm data:corridor   # evidence pack and profile, then stage for /corridor.html
pnpm dev             # open http://localhost:5173/corridor.html
```

## Milestone 2: King Memorial in City (opt-in, `?east=king-memorial`)

Marlin's east board mounts when the camera nears the seam (#79). Its mount then calls
`attachEastRail` in `city.ts` (Rail's hook). That fetches `scene/king-memorial/corridor.json` and
dynamically imports `web/src/city/east-rail.ts`. **Without the flag, nothing here is fetched,
built or changed.**

| Piece | How | Tier |
|---|---|---|
| Guideway east of x 1000 | The measured `GSU_CHAIN` anchors (#80), drawn as a deck on City's drawn tracks, with piers every 26 m clear of the mapped crossings | Bed **measured**; deck depth and piers **illustrative** |
| Rail spans | `extendRail` copies the manifest and splits `connector-viaduct` into measured viaduct → `king-memorial-canopy` (`roofed`, `schematic`) → measured viaduct, per path and direction | — |
| Deck and bed under the canopy (s 8945–9135) | Interpolated between the measured anchors either side | **Estimated**: not measured (the lidar sees only the roof) |
| Canopy roof | Lidar roof height per 5 m, plan from lidar laterals (−8.8 to +13.0 m from the GTFS line), with the raised centre section | **Measured** |
| Platforms | Two side platforms, s 8951–9129 (OSM length). Lips fitted to City's drawn tracks with the 75 mm level-boarding gap; outer edges just inside the roof; floor at car-floor level on the estimated bed | Plan **inferred**; height **estimated** |
| Station columns, roof posts, stair towers | At the OSM subway entrances toward Decatur St SE (nodes 11877267661 and 11877267665); the photos show columns and open stair towers | **Illustrative** |
| Trains | `martaAlignments` rebuilt on the joined bounds with a composite ground sampler, then swapped into `CityTrains` (`setTracks`). Trains get their own copy of the board clip planes; only that copy's east plane moves to x 1800. Georgia State's `visibleInStation` carries over, and cars stay visible under the open-sided King Memorial canopy. Follow uses the joined bounds and rail. | Scheduled (timetable) |

**Downtown is unchanged west of the seam.**
- A test rebuilds 155177 both ways. On observed spans, line and bed match within 1 cm.
- On legacy schematic stretches the bed differs by up to 4 cm. `alignment()` indexes the legacy
  profile by one ratio over the whole smoothed line, and a longer line shifts it slightly.

**Reproducible frames** (Fri 2026-11-20, `?view=city&east=king-memorial&q=high&speed=0`):
- **The trip:** pattern 4 on path 155177, Blue to Indian Creek. It departs Georgia State at 14:00:00,
  crosses the seam (x 1000, s 8542) at 14:01:01, and stops at King Memorial at 14:02:00.
- **The seam crossing,** at 14:01:01:
  `__city.lookAt(1060, 520, { bearing: 330, metresPerPixel: 0.18, tilt: 66 })`.

  ![Seam](log/ui/king-memorial/city-seam-140101.jpg)
- **Approach, stop and departure** (14:01:45, 14:02:00, 14:02:15), plus the Decatur St view.
  - Platform view: `lookAt(1480, 445, { bearing: 330, metresPerPixel: 0.09, tilt: 62 })`.
  - Decatur St pedestrian view: `lookAt(1455, 440, { bearing: 200, metresPerPixel: 0.035, tilt: 82 })`.

  ![Station](log/ui/king-memorial/city-station-approach-stop-depart.jpg)
- **Follow across the seam:** `&follow=1&controls=1`, starting at 14:00:50. Tap the train at the
  Connector, choose **Follow train**, then **1×**. The card keeps the same Blue Line trip,
  "Scheduled · not live". Following stays active across x 1000 and into the station, and the next
  stop advances to Inman Park–Reynoldstown.

  ![Follow](log/ui/king-memorial/city-follow-across-seam.jpg)

**Evidence gaps:**
- **Zero dwell:** the timetable gives arrival = departure at King Memorial, so the "stop" is the
  easing curve's momentary halt.
- **Deck and platform heights under the canopy** are estimated.
- **Columns, posts and stair towers** are illustrative.
- **The station has no lighting at night.** It reads as an unlit silhouette; the trains' windows are lit. ![Night](log/ui/king-memorial/city-station-night.jpg)
- **City draws both tracks about 2.2 m north of the real axis**, as at Georgia State.
- **Green terminators** (155214 arriving, 155221 departing): their trips end and begin at the King
  Memorial stop, and the schedule never advances them past it. So no position falls on the 799 m
  chord. I have not checked a terminating train visually.

### Station correction: the street-level building (2026-11-22)

| Reference | What it shows |
|---|---|
| MARTA *King Memorial Station TOD profile* (rev. 2017-11-03), [PDF](https://itsmarta.com/uploadedFiles/More/Transit_Oriented_Development/Station%20Profile%20Rev%202017-11-03%20King%20Memorial.pdf) | "The only station entrance can be accessed from Decatur Street." Its entrance photo shows a concrete stair tower at the Decatur St corner. Its aerial outlines the station building beneath and along the platforms. |
| Commons *King Memorial.JPG* (Keizers, 2012, CC BY-SA 3.0) | Elevated platforms on columns above an enclosed street-level building, with a stair tower and the sculpture at the corner. |
| OSM [way 270494115](https://www.openstreetmap.org/way/270494115) (v7, 2025-11-15) | `building=train_station`, a 26-vertex footprint from x 1389 to 1573 under and north of the tracks. |

**The most visible gap.** City drew open ground and columns under the platforms. Marlin's
context deliberately leaves out this OSM building, so the real enclosure was missing from every
street and Decatur St view.

**The correction:** `east-rail.ts` now draws the building on its OSM footprint.
- **Walls** run from the lowest perimeter ground up to 0.3 m below the platform underside, with a
  darker band at the top.
- **Footprint:** sourced (OSM).
- **Wall height:** inferred (ground to the platform underside).
- **Stair towers:** still illustrative.
- **Lighting:** none at night (no station lighting yet).

![Decatur St before (open), after by day, after at night](log/ui/king-memorial/city-station-building.jpg)

### When the joined board could become the default

Measured in Orca on desktop, at the same station camera, at 14:01:30 on 2026-11-20. "Mounted" is
after the camera reaches the station and the east area and rail attach.

| | High tier | Low tier |
|---|---|---|
| Draw calls at the station camera, downtown only → with east mounted | 79 → 95 (+16) | 36 → 48 (+12) |
| Triangles in view, same comparison | 2.03 M → 2.19 M (+0.16 M) | 0.68 M → 0.75 M (+0.07 M) |
| Time from the camera reaching the area to rail attached | 0.25 s | 0.26 s |
| JS heap after mount (noisy) | +19 MB | +35 MB |

The fps readings came from a background tab and are not measurements.

**Bytes for the east area:**
- **Data:** 143,755 raw and 32,467 gzipped, across `ground.i16`, `ground.json`, `context.json` and
  `corridor.json`.
- **Code:** two lazy chunks, `king-memorial-board` (2.9 KB gzipped) and `east-rail` (3.1 KB gzipped).
- **For comparison:** downtown's data is 1.44 MB gzipped, so the east area adds about 2.2 % plus about
  6 KB of code. It loads only near the seam.

**Recommendation:**
- **Ready for the default, kept lazy.** The cost is small and is paid only by visitors who pan or
  follow a train toward x 1000. No change is needed to the initial download.
- **Before switching:**
  1. Merge #86 and this station building.
  2. Light the station: it is an unlit silhouette at night.
  3. Check a phone (low tier) on a real device. These numbers are desktop Orca.
  4. Keep the opening camera and bounds on downtown. The east area should mount on approach and
     never change the first frame.
  5. Make follow trigger the east mount as well as the camera target. Today a followed train mounts
     it because the camera follows, but a "Train out of view" state off the board could leave it
     unmounted.
- **Don't:** add an illustrative dwell to the timetable. King Memorial's zero dwell is the published
  schedule.

### Following a train into King Memorial (2026-11-22)

A followed train now loads the King Memorial area itself: City passes the followed trip's position
to `approachEast` every frame. While the area or its rail is loading, follow uses the joined bounds,
so the trip is kept and the card says "Train out of view · following the route above ground". If
the pack is missing or fails, follow falls back to downtown and ends at the edge, and the area note
says "King Memorial could not load. Downtown is available."

Checked in Orca with no manual pan, following the 1:50 Blue Line trip from 14:00:30 (top row) and
with the east pack delayed by 8 s or missing (bottom row):

| Run | Result |
|---|---|
| Normal | The camera target runs from x 668 to x 1473 and stays on "Following train" through the station at 14:02. |
| Pack delayed 8 s | "Train out of view" for about one sample at x 1112, then "Following train" to x 1473. |
| Pack missing (404) | "Follow ended · train left downtown" at x 998, with the "could not load" note. Downtown keeps working. |

![Follow: normal (top), delayed and missing pack (bottom)](log/ui/king-memorial/follow-into-king-fallbacks.jpg)

### Platform lighting (2026-11-22)

**Evidence:** the 2015 Commons platform photo,
[MARTA King Memorial Station.JPG](https://commons.wikimedia.org/wiki/File:MARTA_King_Memorial_Station.JPG)
(Gman197002, CC BY-SA 4.0), shows rows of round pendant downlights hung from the roof trusses along
both platforms. No night photo of King Memorial turned up on Commons.

**Model:** `east-rail.ts` adds, after dark only:
- two rows of lamp discs under the roof on each platform, every 6 m;
- a soft warm pool on the platform under each lamp, using additive blending and following City's
  darkness.

Lamp positions and brightness are **illustrative**. The street-level building stays unlit.

![Night before (top left) and after (top right); day unchanged (bottom left); Decatur St at night (bottom right)](log/ui/king-memorial/city-station-lights.jpg)

### Train berthing at King Memorial (2026-11-23)

City centres each drawn consist on its timetable position. A six-car CQ400 set is 141.9 m long;
the platforms share about 177 m (OSM rings projected onto each path).

| Path, stop (timetable) | Platform (path s) | Six cars at the stop, before | After |
|---|---|---|---|
| 155177 eastbound, 9031.4 (Sam's 14:02:00 still) | 8951.3–9128.4 | 8959.9–9102.2: **fits** | unchanged |
| 155188 westbound, 15086.6 (14:08:00) | 14958.6–15136.2 | 15015.7–**15158.2**: the nose is **22 m past** the platform end | 14994.8–15136.3 |
| 155221 and 155223 westbound | as for 155188 | about 21 m over | inside |
| 155214 Green, terminating eastbound | 6383–6561 | fits | unchanged |

**Cause:** the westbound GTFS stop distance sits about 21 m west of a centred berth. The timetable's
pattern distance for 155188 (15086.6) also differs by 30 m from the stop *coordinate* projected onto
the path (15056.1). Berths therefore use the timetable's own stop distances (`Schedule.stopDistances`),
which is where scheduled trains actually stop.

**Fix** (`berthShift` in `trains.ts`, opt-in through the east attach):
- **Scheduled positions only:** a consist is drawn forward or back so it fits the platform at the stop,
  and only as far as needed. Live positions are drawn as reported.
- **Smooth:** the shift eases in and out with distance (a smoothstep over 200 m either side of the
  stop), so there are no jumps, no early stop and no reversal. A test steps through every 0.5 m.
- **Too long:** a consist longer than the platform is centred on it.
- **Low confidence:** no berth is created unless both platform rings lie within 15 m of the path and
  a timetable stop falls within 60 m of the platform.
- **Unchanged:** the timetable, the card's tier and the stop's time.

The renderer test builds the real `CityTrains` and `Schedule` at 14:02 and 14:08 and checks every drawn
car against the platform ends.

![West end at 14:08: before (top left), after (top right); 14:02 eastbound (bottom)](log/ui/king-memorial/berthing-before-after.jpg)

### Exterior: the zigzag stair and the Decatur St entry canopy (2026-11-23)

**References:**
- Sam's three photos (not committed):
  - the Grant St corner with the open zigzag stair tower and its rounded landings;
  - the Decatur St frontage with the long white entry canopy;
  - an elevated view of the deck, columns and stair.
- Google Street View, Dec 2025, at 375–377 Decatur St SE. Pano IyOLr4MeUbTilypkCjNWJg, heading 160,
  shows the white entry and bus canopy on round columns, with recessed downlights.

**Model:** in `east-rail.ts`, replacing the two illustrative box stair towers.

| Piece | Placement | Source | Dimensions |
|---|---|---|---|
| Zigzag stair | West end, next to the deck, north of the north platform | Sam's corner photo and Street View at Grant St (±8 m) | Four flights on two alternating lanes, 0.6 m slabs, 1.1 m solid parapets, rounded landings, six round columns, a bridge to the platform. **Estimated** |
| Entry canopy | In front of the building's recessed entrance (OSM 270494115, subway entrance 11877267661), out toward the curb | Pano IyOLr4MeUbTilypkCjNWJg; Sam's Decatur photo | 58 × 12.5 m, underside 4.6 m, 1.6 m fascia, rounded ends, columns every 10.5 m. **Estimated** |
| Canopy downlights | Two rows, every 6 m | The pano shows recessed downlights | Positions **illustrative**. They face down, so from raised City cameras the lit pools sit under the canopy. |

The real stair hugs the deck more tightly and has rounded parapet ends. At City scale it reads as a
switchback with rounded landings. The sculpture and plaza planters are not modelled.

![Sam's references (left) against City by day and night (middle, right): stair (top), canopy (bottom)](log/ui/king-memorial/exterior-vs-references.jpg)

### Opening the street level under the station (2026-11-23)

**This supersedes "Station correction: the street-level building" above.** OSM way 270494115 outlines
the whole station, and the busway (OSM 287316287) and kiss-ride drive run through it at street level.
Extruding that footprint from the ground to the platforms drew a solid wall where the real station
stands open on columns.

**References** (consulted in an Orca tab on 2026-11-23):

| Reference | What it shows |
|---|---|
| Sam's photos (not committed): an elevated view from the CSX side; the Decatur St frontage; the Grant St corner | Large round column bents with transverse caps carry the deck over an open drive loop. A beige mass with a dark ribbon window band is lifted above the white entry canopy, with a glazed stair lobby at street level beneath it. The open zigzag stair stands at the Grant St end. |
| Google Street View, 377 Decatur St SE, Dec 2025, pano IyOLr4MeUbTilypkCjNWJg | Under the canopy: parked cars and the kiss-ride drive under the station on round columns, with porthole windows in the band above. |
| Commons [King Memorial.JPG](https://commons.wikimedia.org/wiki/File:King_Memorial.JPG) (Keizers, 2012, CC BY-SA 3.0) | The same frontage from the Grant St corner: the zigzag stair, the beige mass, and open columns east of the stair. |
| OSM node [11877267661](https://www.openstreetmap.org/node/11877267661) (`railway=subway_entrance`) | x 1468, z 434: at the west end of the entry canopy, inside the lobby. |

**Night imagery: there is a gap.** No night photograph of the station's exterior or undercroft turned up on
Commons or in Street View. Every night light below is illustrative.

**Model** (`ENCLOSURES` in `east-rail.ts`). s is along 155177, and v is metres right of eastbound travel.

| Piece | Extent | Height | Tier |
|---|---|---|---|
| Glazed lobby | s 9010–9046, v −24 to −12, centred on the subway entrance | 4.7 m, from 0.5 m below the lowest ground under it | Estimated |
| Lifted mezzanine with a ribbon window band | s 9010–9094, v −13 to +14 | Its soffit is 6.5 m above the Decatur-side ground (and at least 4 m above the south side). Under the platforms its top meets the platform fascia, making it 6.5 m deep. Under the track deck it stops at the deck soffit. | Estimated |
| Open undercroft | All other ground under the platforms | — | — |
| Crossheads | One under each column row outside the mezzanine, 1.4 m thick, from 2 m below the deck top. Under the platforms they rise to the platform underside. Between the platforms they stop at the deck soffit, so nothing enters the trackway. | — | Illustrative |
| Soffits under the deck and platforms | Close the slabs, so they don't read as hollow trays from below | — | Illustrative |
| Second zigzag stair at the Borders Dr end (s 9108) | Three flights, 13.7 m rise. The west stair has four flights and a 16.6 m rise. | — | Estimated |
| Undercroft downlights | Every 9 m in two rows, under the mezzanine soffit or the deck | — | Illustrative |

**Trackway check:**
- The first version ran the mezzanine top and the crossheads up to the platform underside across the full
  width, which put them 0.3 m above the rail top between the platforms.
- A test now probes straight down both drawn tracks every 2 m from s 8945 to 9135. The first thing it hits
  must be rail or deck. It failed at s 9017 before the fix.
- At 14:01, with no train berthed: `lookAt(1480, 445, { bearing: 330, metresPerPixel: 0.09, tilt: 62 })`.

![Empty tracks through the station at 14:01](log/ui/king-memorial/open-under-trackway-1401.jpg)

**Stair check:**
- **East stair side.** Street View at 420 Decatur St SE (Nov 2025, heading about 190) shows the open zigzag
  stair on the Decatur (north) side at the Borders Dr end, east of the beige mass. That is where City puts it.
- Under each stair, the ground varies by at most 1 m, so each stair column now stands on its own sampled
  ground.
- The top landing's rounded parapet crossed half the bridge to the north platform. Its platform-side
  quarter is now open.
- The bridge overlaps the platform's outer edge by 0.3 m at floor level.

**Night:**
- The undercroft pools now rest on the highest ground under them. On the slope they had been drawn as
  half-moons.
- The lobby's Decatur St glass has a dim illustrative glow after dark. The station is open at 23:00. From
  City's raised cameras the canopy hides most of the glass.

**Matched frames:** Fri 2026-11-20 at 14:02 and 23:00, `?view=city&east=king-memorial&q=high&speed=0`,
viewport 1296 × 726.
- Low: `__city.lookAt(1505, 420, { bearing: 195, metresPerPixel: 0.03, tilt: 85 })`. City clamps the tilt
  and distance, so this is the lowest camera it allows.
- Oblique: `__city.lookAt(1475, 425, { bearing: 145, metresPerPixel: 0.1, tilt: 55 })`.
- "Before" is `main`'s `east-rail.ts` at the same cameras.

![Before (left) and after (right): day and night, low and oblique](log/ui/king-memorial/open-under-before-after.jpg)

**Release:** this is a web rebuild only. No data or `pnpm data` change is needed, and the King Memorial
area still loads only with `?east=king-memorial` or the square board.

### Freight past King Memorial (2026-11-23)

Sam spotted an empty grass strip south-east of the East Line where the CSX tracks should run. The cause was simple: the board's context (`king_memorial_context.py`) bakes `rail: []` and no `terrainTransport`, and `loadEast` never built surface transport. Downtown's six freight tracks stopped dead at x = 1000. The data was never the problem: `freight.geojson` holds the CSXT NARN arcs 454399, 454402, 455784, 463493, 463496 and 464140–464144 across the board.

`pipeline/scripts/king_memorial_rail.py` archives every surface `railway=rail` way inside the board from OSM (Overpass, cached in `data/raw/osm_king_memorial_rail.json`) into `web/src/city/fixtures/king-rail.json`, the same pattern as `midtown_rail.py`. `loadEast` draws it with the shared surface transport: ground ballast with graded cuttings, like the rest of the freight. The fixture holds 11 runs:
- **Two main tracks**: the CSX Atlanta Terminal Subdivision (the old Georgia Railroad corridor), as OSM ways 973262182 and 973262183, continuing as 539939093 and 144595771 past x 1328. NARN agrees: `tracks: 2` on the M arcs.
- **Seven Hulsey Yard tracks**: four yard leads from downtown (539939595, 539939596, 539939602, 905879528), plus 539939594, 539939598 and the Fuel Pad track 973262184.

At x = 1000 the fixture meets downtown's terrain-transport ends node for node, at z 556.47, 561.99, 566.02, 575.72, 580.15 and 584.87. The tracks run at grade beside the MARTA viaduct and station, clear of its piers and canopy. There are no freight trains on this stretch yet. Any that are added stay `illustrative`.

Tests in `king-rail.test.ts`:
- the six-track handoff at x = 1000;
- drawn ballast under every fixture run;
- a mount through `loadEast` that must carry a freight mesh;
- with `pnpm data`, drawn track within 12 m of every CSX/NS NARN arc in the board.

Crowns from older context packs that would stand on the ballast are dropped at mount. The current pack has none. The MARTA piers near the seam stand clear of the nearest freight track: I checked this in a browser, but no test holds it. Release: web rebuild only, because the fixture ships in `web/src`. No `pnpm data` change.

[Before and after](log/ui/freight/king-csx.jpg) · camera `/?view=city&cam=1350,480,45,55,550`

## Hulsey guideway handoff (2026-12-20)

At the east end of the King deck, City's GTFS-derived axis sits 1.65 m and
1.80 m north of the two physical MARTA track axes extrapolated back from
the adjacent row. R65 joined those axes to the King end face at the first
row clip, only 14–16 m away. The resulting reverse bend showed up in the
rails, in the viaduct edge and in the visible strip between the viaduct and
Decatur Street. The staged Decatur Street centreline continues straight
through its x = 1800 split at z = 305.79. The raw and staged NARN freight arcs
454402 and 455784 run separately to the south of the guideway here.
The pinned MARTA feed's eastbound shape 157932 becomes City path 155177.
Raw points 5281–5283 project to (1753.15, 333.70), (1781.62, 323.02)
and (1810.10, 312.24) in scene metres. The rounded and thinned pipeline
points follow the same line through this stretch.

The new approach keeps the common end face and its height. It fits the two
track axes to the King tangent at that face and blends back to the mapped
axes at x = 1880, before either track reaches the next row boundary. The
two transitions are about 95 m long in x. The fitted samples have plan
radii above 400 m through this stretch. The outside shoulder eases from
the King deck width over the first 30 m. The far deck, near deck and
passenger train placement use the same fitted axes. The timetable route
shape and the Decatur Street centreline retain their source coordinates.
[MARTA GTFS](https://itsmarta.com/google_transit_feed/google_transit.zip) ·
[MARTA eastbound track](https://www.openstreetmap.org/way/905879530) ·
[MARTA westbound track](https://www.openstreetmap.org/way/905879533) ·
[BTS/FRA rail network](https://geodata.bts.gov/datasets/usdot::north-american-rail-network-lines/about)

[150 m comparison](log/king-memorial-kink/approach-day.jpg) ·
[Across the tracks](log/king-memorial-kink/across-day.jpg) ·
[Wider reference reconstruction](log/king-memorial-kink/reference-day.jpg)
