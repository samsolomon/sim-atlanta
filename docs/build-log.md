# Build log

A running record of how this was built, kept so it can become a blog post later. It
captures the decisions, the numbers, and the mistakes, and it explains why things changed.
Newest entries go at the bottom. Screenshots live in `docs/log/`.

---

## 2026-11-20: Where the idea came from

As a kid I'd drive around town with my dad trying to guess where we might catch a train.
The idea is to give someone else that experience: something like Flightradar24 for trains,
with a model railroad you can zoom into. A parent opens it on a Saturday and asks, "Where
nearby might we see a train, and what should we look for?"

Constraints: free for visitors, no paid data feeds, modest hosting. It must always be clear
what is **live**, what is **scheduled**, and what is **illustrative**.

## Data reality check (same day)

The first brainstorm considered Denver, because its transit agency (RTD) publishes live
vehicle positions under a license that allows redistribution. I checked the feed directly:

- 54 rail vehicles were reporting, all with a trip, a heading and a timestamp.
- 44 of the 54 moved more than 50 m in 90 seconds.

Atlanta is home, though, so we switched. What Atlanta actually offers:

| Rail | Source | What we can honestly show |
|---|---|---|
| MARTA subway | Rail REST API (free key) | Live |
| Atlanta Streetcar | Timetable only (absent from both live feeds) | Scheduled |
| Amtrak Crescent | Static GTFS, no realtime feed | Scheduled |
| Freight (NS, CSX) | FRA crossing inventory: railroad-reported trains/day | Reported average |

There is **no free live freight data in the US.** That single fact shapes the whole project.

The busiest reported crossings in metro Atlanta: Sawtell Ave in south Atlanta (51 trains a
day), Mableton/Austell (43) and Gainesville (44). Metro Denver's busiest freight crossing
reports only 28.

## Four truth tiers

Every fact on the map carries one of these labels: `live`, `scheduled`, `reported`,
`inferred` or `illustrative`. The label is stored per attribute, not per train. A train's
position can be live while its car count is illustrative. Later research showed the Swiss
geOps live maps use nearly the same ladder (planned → delay-adjusted → GPS), which was
reassuring.

## Stack: fast and nearly free

- **Rust** for an offline pipeline that turns the big public datasets into small static files.
- **TypeScript + Vite + MapLibre GL** for the map, on **OpenFreeMap** tiles (no API key).
- **One Cloudflare Worker** for anything that needs a secret.

Speed comes from small payloads and from the browser animating trains on the GPU, not from
the choice of language. Scheduled trains are computed *in the browser* from the
timetables, so they cost zero server requests.

The core data-model choice: **a train's position is "metres along a path", not a lat/lon.**
That makes smooth animation and on-track rendering easy. It also gives the future diorama
a natural coordinate system.

## The pipeline, by the numbers

- MARTA: 5,341 rail and streetcar trips collapse into 29 stopping patterns.
- Amtrak: the Crescent only, with 35 trips.
- Freight: 5,043 track segments from the North American Rail Network and 6,041 open public crossings.
- Total output: about 1.2 MB gzipped.

Gotchas worth writing about:

- MARTA's GTFS pads times with spaces (`" 8:17:00"`), and GTFS allows times like `25:30:00`.
- The crossing data says `CSX` where the rail network says `CSXT`. Every other railroad code matched.
- **I misread the rail network's `NET` codes.** I guessed `T` meant transit. The official
  list says `T` is a *rail-trail*, and `Z` is transit/museum.
- **Main-line counts were leaking into yards.** Traffic was "inferred" outward from crossings
  along the same railroad's track. Busy main-line numbers spread onto yards and industrial
  spurs: about 1,800 such segments inherited 40–50 trains a day. Restricting inference to
  main line and passing sidings cut the inferred segments from 3,040 to 1,007.
- A sanity check that looked like a bug: only 24 MARTA trains were scheduled at 2 pm on a
  Friday. That's right. Midday headways are about 15 minutes and trips run 9–46 minutes end to end.
- Four Crescents on the map at once is also right. The trip takes about 30 hours, so
  yesterday's and today's trains overlap in both directions.

![First map](log/2026-11-20-01-first-map.png)

## UI lessons

- Trains drawn in their line's colour vanish into the line. They needed a dark halo and a soft shadow.
- Bridges and underpasses drawn as white dots looked exactly like stations. Grade-separated
  crossings became small grey dots; street-level crossings, the ones you can watch from, stay prominent.
- MapLibre doesn't hit-test symbols drawn with `icon-ignore-placement`, so taps on trains
  did nothing. The fix was to find the nearest train in screen space ourselves.

![Crossing card](log/2026-11-20-03-crossing-card.png)

## Colour has to mean the same thing everywhere

MARTA's Red/Gold/Blue/Green look great. But colour-by-agency doesn't scale: New York has
dozens of route colours, and freight railroads have none. The new rule:

- **Colour = kind of service:** city rail blue, intercity violet, freight rust. Freight
  width and glow scale with trains per day.
- **Style = how we know:** a solid train is live, an outlined train is scheduled.
- Agency colours appear as an accent only: in cards, and as a tint once you zoom into a city.

![Mode colours](log/2026-11-20-04-mode-colors.png)

## Live MARTA

The MARTA rail API returns one row per *(train, upcoming station)* prediction, with a
latitude/longitude on each row. The open question was whether those are real GPS positions
or just station coordinates. Three snapshots 25 s apart answered it:

- Half the trains were 400–900 m from any station.
- 17 of 24 moved between snapshots, at up to about 1 km in 43 s (~55 mph).

So they're real positions, updated every 30–60 s. The Worker groups rows per train and
caches the result for 10 s. The browser snaps each fix onto the line: all 27 trains landed
within 55 m, most within 15 m. It then glides each train toward its latest fix over 8 s.

The key lives in 1Password. Locally it's written to a gitignored `.dev.vars`; in production
it's a Worker secret. It never appears in a response or a log, and I checked.

Two small bugs:
- The "don't poll more than every 5 s" guard started at `0`, which blocked the first poll during the page's first 5 seconds.
- Vite doesn't restart when you *create* a config file, so the API proxy silently served `index.html`.

![Live MARTA](log/2026-11-20-05-live-marta.png)

## Can we know where freight trains are?

No free source gives positions or individual schedules. What *does* exist, enough to
simulate plausible trains honestly:

- **EIA-923 fuel receipts:** Plant Scherer gets about 4.7M tons a year of Wyoming coal and
  Plant Bowen about 4.8M tons from the Midwest and Appalachia, all by rail. That's roughly
  one loaded coal train a day into each plant, plus the empty one going back.
- **STB Public Use Waybill Sample:** the commodity and car-type mix between regions.
- **Norfolk Southern intermodal schedules:** cut-off and pickup times at Inman and Austell (Whitaker).
- **Ports:** Savannah's Mason Mega Rail handles about 42 trains a week; Brunswick autos run 5–10 a week.
- **STB weekly data:** average train speeds by type. **AAR:** a median Class I train of about 5,300 ft.

No public project turns crossing counts into a synthetic timetable, so that part would be
new ground. The idea: fixed flows first (coal, ports, intermodal), then split each segment's
remaining count by the waybill mix, using a published random seed so every viewer sees the same "day".

## Change of direction: an art project

Mini Tokyo 3D (a timetable-driven 3D Tokyo, open source) is the closest thing to the original
vision. Two visual references:

1. **Isometric pixel city** (yadongxie.com). Google Photorealistic 3D Tiles are rendered
   orthographically, then an image model (Qwen-Image + a style LoRA) redraws each 512 m tile
   as pixel art. That takes about 1.5–2 GPU-hours per 16k×10k block, and the result is
   served as a ~320 MB Deep Zoom pyramid. Cars, birds, trees and water are animated in
   overlays. It's gorgeous, but it's frozen in time, and it depends on Google tiles with restrictive terms.
2. **A low-poly, ink-outlined 3D train scene** with time-of-day ("blue hour") and a cab HUD
   ("54 s early", speed against the limit).

Decision: build a **real-time** low-poly 3D Atlanta from open data. Pixel art becomes a
*render style* of the same scene (render at low resolution, upscale with nearest-neighbour,
limit the palette) instead of an offline AI pipeline. Time of day follows the real sun, and
weather could too.

Scope: start at downtown (Five Points and the Gulch, where all four MARTA lines, the
streetcar, buses and freight meet). Grow toward the I-285 perimeter.

## Building heights: Atlanta is unusually well mapped

Before committing to a 3D skyline, I needed to know how many Atlanta buildings actually
have a height. I queried Overture Maps (release 2026-11-18) with DuckDB straight from its
public S3 bucket, using a bounding box around I-285. The download took 94 s and produced
a 60 MB parquet file. (The OpenStreetMap query service was unreachable, but Overture
carries OSM buildings and records the source of each.)

| Area | Buildings | Have a height | Large (>1,000 m²) with height or floors |
|---|---|---|---|
| Downtown 2×2 km (Five Points) | 822 | 78% (91% incl. floor counts) | 93% |
| Midtown core | 1,680 | 90% | 99% |
| I-285 box | 381,680 | 82% | 91% |

- 95% of the buildings come from OpenStreetMap. The rest are Microsoft's ML footprints,
  which come with a height. Esri adds a few dozen.
- **The heights look measured, not defaulted.** 97% are fractional (e.g. 5.3 m, 5.1 m), and
  small houses spread smoothly around 5–6 m. That points to a LiDAR-derived import, not a
  "one floor = 3 m" guess.
- Spot check: the tallest values match the real skyline: Bank of America Plaza (312 m),
  Truist/SunTrust Plaza (265 m), One Atlantic Center (250 m), and 191 Peachtree (235 m).
- Roof shapes are almost never tagged (0.9%). Roofs will have to be procedural: flat for
  large buildings, pitched for houses, chosen by footprint size.
- Mind the license: OSM-derived buildings are ODbL, which requires attribution and share-alike
  for the derived database.

Scale check: 381k buildings is a lot for a browser, but it's fine if they're split into tiles,
merged per tile and streamed by distance. The detailed downtown slice is only 822 buildings.

## Rail levels: tunnels and viaducts are in the open data

GTFS route shapes are flat 2D lines, so a 3D scene can't tell from them where MARTA runs
underground. Overture's transportation theme can, through its rail flags. In the downtown box
it has 59 rail segments:

- **12 subway tunnel segments** at level −1 or −3. (At Five Points itself the two lines sit
  on −1 and −2; see below.)
- **4 subway bridge segments** at level 3.
- Standard-gauge track flagged `is_freight`, tram (streetcar) track, and abandoned or
  disused spurs.

Plan: match GTFS path distance ranges to these segments to get a vertical profile for each
path, so trains dive into portals and ride the viaducts at the right places.

## A second opinion: Codex (gpt-6.2-astra)

Before building the 3D slice, I asked OpenAI's Codex CLI (`gpt-6.2-astra`, high reasoning,
read-only on the repo) for an independent plan. One gotcha: `codex exec` waits for stdin when
it isn't attached to a terminal, so it hung until rerun with `< /dev/null`.

Its main points:

- A Three.js scene inside the existing Vite app, opened from an "Explore in 3D" button.
  Orthographic camera with a fixed tilt and bounded pan and zoom, which suits a diorama and a
  later pixel mode. MapLibre stays as the regional map.
- **One transit model for both views:** pull the clock and the live-vs-scheduled selection
  out of `main.ts`, and give 3D a path sampler keyed by `(pathId, s)`.
- **Coordinates:** project to UTM 16N offline, subtract a Five Points origin, and emit local
  metres. Rust bakes one `.glb` for downtown plus a JSON manifest.
- **The first test isn't the skyline.** It's "watch a train enter Five Points and understand
  which level it's on." It flagged Five Points' stacked platforms as the riskiest geometry.
- **Free-tier maths:** every poll invokes the Worker even when its cache answers. Polling
  every 60 s, 100k requests/day covers about 69 continuously open tabs. Our 15 s poll covers
  about 17.
- **Honesty details:** a live fix that can't be snapped to track should show in 2D but not as
  an on-track 3D model. Freshness should follow the observation time, not the fetch time.

## 3D slice, step 1: do the route shapes line up with the subway data?

This was the riskiest assumption in the 3D plan. Train positions live on GTFS route shapes;
tunnel and viaduct levels live on Overture's rail segments. If the two didn't line up, the
level matching would pick the wrong track at Five Points, where two subway corridors cross on
different levels.

The matching rule:
- `class = subway` segments only. Freight track runs alongside and has no level.
- Within 15 m.
- Bearing within 30° of the route, so the crossing corridor is never picked.
- The level read *at that point* along the segment. Some Overture segments carry ten or more
  `between` ranges, e.g. `-3` for 0–16%, `1` for 17–20%, and so on.

Result: **every downtown sample on every MARTA path matched (100%), with a median offset of
about 1 m.** At Five Points itself, the east–west line (Blue/Green) is on level −1 and the
north–south line (Red/Gold) is on level −2 below it. I first wrote this the wrong way round
from a quick read of the spans, and caught it only when the 3D depth tint looked "wrong". The
east–west line reaches level −3 elsewhere downtown. The elevated runs are a ~770 m viaduct on
the east–west line **east** of downtown (toward King Memorial) and a ~810 m one on the
north–south line to the **southwest** (toward West End). I first wrote "a viaduct over the
Gulch", which was wrong; a review caught it. The hand-written fallback table wasn't needed.

One cleanup: short 70–130 m gaps between tunnel ranges come back as "level 0, no flags",
which would pop trains to the surface between tunnels. Gaps of 150 m or less between two
underground spans take the shallower depth.

Overture levels are stacking order, not depth, so heights are schematic:
−1 → −10 m, −2 → −16 m, −3 → −22 m, any bridge → +7 m.

## 3D slice, step 2: a miniature downtown that runs live

The downtown diorama is now a Three.js view inside the same app. It loads only when you
press "Explore downtown in 3D" (or open `?view=3d`), as a separate ~124 KB gzipped chunk.

**Data.** `pipeline/scripts/extract_overture.py` pulls downtown from Overture's S3 bucket with
DuckDB: 2,280 buildings, 73 rail segments and 7,940 road segments in under a minute. A new
`railprep scene` command (Rust) bakes:

- **Buildings:** footprints triangulated with `earcutr` (holes kept), then extruded.
  1,871 heights are measured, 165 come from floor counts × 3.5 m, and 211 fall back to 6 m.
- **Roads and static freight/streetcar track:** flat ribbons.
- **An elevation profile per MARTA path:** one value every 10 m (schematic).
- **Size:** 960 KB gzipped in total, assuming the host compresses `.bin` files (not verified until deploy). Footways and service alleys were dropped first; they
  were 1.7 MB of road geometry that adds nothing at diorama scale.

**Rendering.**
- An orthographic camera with a fixed 38° tilt, rotatable in 90° steps.
- About 10 draw calls and ~137k triangles. The CPU side of each frame takes well under a
  millisecond on a laptop. GPU time and real phones are not measured yet.
- Trains are two `InstancedMesh`es of boxes, one for surface cars and one for cars underground.
- Each car is placed by sampling the train's path at `s − i·(carLength + gap)`, so a six-car
  train bends round curves and dips into a portal one car at a time.
- Underground track and cars draw in a translucent "cutaway" pass with no depth test, tinted
  darker the deeper they are.

**Things that went wrong on the way**, all visible in the first screenshot:

![First attempt](log/2026-11-20-06-3d-first-attempt.png)

1. **Hollow buildings.** Overture rings come in both windings, so back-face culling removed
   roofs and walls at random. The fix was a double-sided material.
2. **Track that vanished.** Ribbon winding depends on travel direction, so half the MARTA
   track faced downward and was culled from above. Same fix.
3. **Invisible trains.** A real MARTA car is 3 m wide, about 3 px at this zoom. Like Mini
   Tokyo 3D, trains are now drawn up to 3× wide/tall when zoomed out and true size up close.
   Length stays true, because length is what positions the cars.
4. **I had the Five Points levels backwards.** The depth tint showed the east–west line
   *above* the north–south line, the opposite of what I'd written in this log. The data
   was right (east–west −1, north–south −2) and my reading was wrong.
5. **Taps that did nothing,** for two reasons. A synthetic pointer made `setPointerCapture`
   throw before the tap start was recorded. And `InstancedMesh` raycasting culls against a
   cached bounding sphere computed when there were zero cars, so it needs recomputing every
   time the trains move.

![Tunnels as a cutaway](log/2026-11-20-07-3d-tunnels-cutaway.png)

**The headline test passed.** At 4:32 pm on a Friday, live Blue Line train #108 was "arriving"
at Five Points on the east–west level. A Red/Gold train crossed on the deeper level below it.
Tapping the train opened its live card ("reported 26 s ago by MARTA").

![Live at Five Points](log/2026-11-20-09-3d-five-points-live-card.png)

Also in this step:
- The live feed now polls every 30 s: one open tab uses ~2,900 of the free tier's 100k
  Worker requests a day.
- Trains expire by when MARTA *observed* them, and the Worker reports a missing observation
  time as `null` instead of quietly substituting the fetch time.
- Live fixes that can't be snapped to track are left out of the 3D view.

**Review fixes before calling it done:**
- **Trains popped up at the scene edges.** Profiles end at the scene boundary and returned 0
  beyond it, while cars draw a little past the edge. Profiles now hold their end value.
- **A level-0 "tunnel" is a covered cut at street level,** not a −6 m dip, so it's at grade.
- **A ~120 m "bridge" between two tunnels on Red/Gold** (a span over something inside the cut)
  would have surfaced trains for a block. Short positive spans between tunnels now stay
  underground at the shallower depth.
- **Removed the disclaimer footer** at Sam's request; it added noise. "Unofficial" now leads
  the small attribution line instead.

Known limitations in this slice:
- Scheduled vs live, and tunnel depth, are both shown as lightness, and there's no key in 3D yet.
- No nose taper on lead cars.
- Underground trains draw on top of towers by design (the cutaway). A fade near the
  selected train is an option if it reads as confusing.

## 2026-11-20 · Finding the look: colour isn't style

**First attempt: six "looks" on the same scene** (`?look=` / the `L` key in 3D): architect's
model, golden hour, night with procedural lit windows, toy town, pixel and the baseline.
Screenshots in `docs/log/looks/`. Sam's verdict: *these are colour treatments, not artwork.*
Correct. The references (the isometric pixel city, the low-poly train video) are made of
**detail and form**: modelled trains, trees, curbs, rooftop clutter, a ground with depth.
Recolouring grey boxes can't get there. (The looks code stays, since shadows and night
windows will be useful.)

**Second attempt: one small block, modelled properly.** Instead of styling all of downtown,
pick one 850 × 500 m patch and give it real detail: the **MARTA east portal** by Georgia
State, where the east–west line climbs out of its tunnel beside the freight main and
crosses the Downtown Connector on a viaduct.

- `pipeline/scripts/vignette.py` crops the Overture extract to the patch (64 buildings,
  streets with overpass flags, freight and subway track) → `vignette.json` (66 KB).
- `web/vignette.html` + `src/vignette/` build everything in the browser:
  - **A diorama board**: heightfield top, the cut edges showing topsoil → **Georgia red clay**
    → rock, on a walnut plinth.
  - **The Downtown Connector sunk into a trench** (it really runs below street level here);
    overpass streets keep their level and get concrete fascias.
  - **MARTA**: ballast, concrete ties, rails, third rail; an open cut with a portal
    headwall; a box-girder viaduct on piers over the highway. Elevations come from the same
    baked profile the main 3D view uses (−10 m → +7 m).
  - **Freight**: wooden ties, rusty rails, through-girder bridges over the trench.
  - **Buildings**: brick / stone / glass by height, with storefront glass at street level,
    punched, ribbon or curtain-wall windows (shader), parapets, rooftop HVAC and stair
    penthouses, white, gravel and green roofs.
  - **~1,500 trees** along streets and through open ground. It's November, so some oaks
    and maples are turning.
  - **A MARTA train after the CQ400**: stainless body, window band, line-colour stripe, and
    cab ends whose destination sign and light bar glow in the line colour (from the art
    backlog).
  - **Traffic**: instanced cars looping along lanes of the real streets and the Connector.
  - **Studio lighting**: soft shadows, GTAO ambient occlusion, a narrow-FOV camera and a
    **tilt-shift blur**. That last one does most of the "miniature" work.

Trains and traffic here run on an illustrative loop; this is a look study, not live data.

![Board](log/vignette/board.jpg)
![Viaduct](log/vignette/viaduct.jpg)
![Trackside](log/vignette/side.jpg)
![Portal](log/vignette/portal.jpg)

**Lessons:** a small patch you can afford to detail beats a big one you can only colour.
Most of the miniature feel came from three cheap things: tilt-shift, trees and visible cut
edges on the board.

## 2026-11-20 · Atlanta's clock: real traffic, sun and seasons

**Traffic from free federal data** (`pipeline/scripts/vignette_traffic.py` → `traffic.json`):
- **How busy each road is:** FHWA's national road inventory (HPMS) gives daily volume,
  truck volume, lanes and speed limit per segment. The Connector here carries 307k–372k
  vehicles a day on 12–13 lanes, about 9% of them trucks; Boulevard has 17,300 and Auburn
  Ave 4,400. 80 of 159 drivable runs matched by distance and bearing; the rest (alleys,
  service roads) get class defaults.
- **The shape of the day:** FHWA's 2023 hourly counts from Georgia station 000009, on the
  Connector just north of the board. On weekdays, 5.8% of the day's traffic passes in the
  7 am hour and 1.0% in the 3 am hour. Weekends are nearly as busy, just later.
- **The model:** vehicles per lane per hour = daily volume × the hour's share ÷ directions
  ÷ lanes; a curve slows traffic as a lane nears capacity; how many cars are on the lane =
  flow ÷ speed. Cars hold evenly spread slots and switch on or off only as they leave the
  board, so traffic thickens without popping. Trucks appear in proportion to each road's
  truck share. Labelled "typical for this hour", not live.
- **Caveat:** counts flatten when the Connector jams, because a jam lowers throughput.
  Live speeds from Georgia 511 (key pending) would show the real crawl.

**Sun and seasons:**
- Sun position is computed from the date, time and Atlanta's latitude. It drives the light
  colour, shadows and sky: golden at 4:55 pm in November, blue hour after 5:30.
- At night: lit windows (about a third of offices, most shopfronts), street lamps with
  pools of light, glowing head and tail lights, and lit MARTA windows.
- **Trees by date:** about a quarter evergreen (loblolly pines as stacked cones, magnolias).
  The rest turn by species (maple red, sweetgum burgundy, oak russet, poplar gold), each
  on its own few-week schedule, drop their leaves to bare branches by mid-December, and
  leaf out light green in early April.

![4:55 pm](log/vignette/day-1655.jpg)
![November](log/vignette/season-nov.jpg)
![January](log/vignette/season-jan.jpg)

Not yet: live weather (Open-Meteo, so it needs no key). The published artifact can't call
outside services, so live weather will only work in the real app; the artifact would need a
weather picker.

## 2026-11-20 · Weather, real trees, smoother trains

- **Wobbly trains fixed.** The GTFS route shape is rounded to about 1 m with uneven point
  spacing, so cars twitched at every vertex. The alignment is now resampled every 2 m and
  smoothed (±24 m moving average, twice), elevation too. The largest heading change is now
  0.11° per half-metre of travel, and the largest height change 5 cm.
- **Weather** from Open-Meteo (free, no key): WMO code, cloud cover, rain, visibility and
  temperature, refreshed every 10 minutes. Clouds flatten the sun and soften shadows; rain
  draws shader-animated streaks (one draw call) and darkens wet surfaces; fog is relative to
  camera distance so the far side fades and the foreground stays crisp; storms flash.
  The published artifact can't call outside services, so it has a weather picker instead.
- **Real trees** from the Meta + WRI 1 m canopy height map (CC BY 4.0),
  `pipeline/scripts/vignette_trees.py`: crowns as local maxima ≥ 4 m tall, at least 5 m
  apart, with crown radius from the surrounding canopy area; roofs masked out. This patch
  has only **76 trees and about 4% canopy**: it really is highway, campus and parking. The
  imagery is probably about 2018, and small street trees are likely under-counted.

![Rain](log/vignette/wx-rain.jpg)
![Fog](log/vignette/wx-fog.jpg)
![Real trees](log/vignette/trees-real.jpg)
![Old random scatter, for comparison](log/vignette/trees-scatter.jpg)

**Next truth gap:** the ground. Everything not a building or road is drawn as grass, but
downtown is mostly parking lots and plazas. Overture's land use and land cover layers (or
OSM `amenity=parking` / `landuse`) would fix that.

## 2026-11-20 · The ground is mostly parking

Everything that wasn't a building or a road used to be lawn. Overture's base theme knows
better: in this block there are **18 mapped parking lots**, 7 plazas, 5 sports pitches,
2 construction sites, **130 crosswalks** and **10 traffic signals**. Downtown-wide, the
infrastructure layer has 164 parking areas covering about 380,000 m².

- Lots are drawn as asphalt with **stalls laid out by rule** (2.6 × 5.4 m stalls either
  side of 6.5 m aisles, along the lot's longest edge) and filled with parked cars.
- **Occupancy follows a rule of thumb** for downtown commuter lots (illustrative): nearly
  full in weekday working hours, about a third in the evening, a few overnight, about
  half on weekend afternoons.
- **Unmapped lots are inferred:** Overture labels 220 service roads downtown as
  `parking_aisle`. Where an aisle isn't inside a mapped lot, stalls are paved and striped
  along both sides of it.
- Plazas get paving, pitches turf with touchlines, construction sites dirt, and every
  mapped crossing gets zebra stripes laid across the road it sits on.

![Lots and crossings](log/vignette/ground-lots.jpg)
![Board](log/vignette/ground-board.jpg)

## 2026-11-20 · Cars that drive the street network, and better models

**Traffic is now a simulation on the real streets** instead of cars looping along each road:
- **The network:** Overture road runs join into a graph at shared vertices. In this block
  that's 68 intersections, 110 directed road edges and 28 board-edge entries, with 8 of
  the 10 mapped traffic signals matched to an intersection.
- **How many:** vehicles enter at the board edges at the hourly rate the federal counts
  give for that road.
- **Where they go:** at each intersection a vehicle picks an outgoing road weighted by that
  road's volume, with a mild preference for going straight. Nobody can know a given car's
  turn, but the mix matches the real volumes.
- **How they move:** the Intelligent Driver Model keeps gaps and speeds; turns curve along
  Bézier paths; vehicles stop on red and amber (signal timing is a guess, 84 s cycles);
  merging vehicles yield to whoever is closer to the merge.
- **Result:** about 55 vehicles flowing at 52 mph at 3 am, about 250 at 27–32 mph at 1 pm,
  and stop-and-go at 17–22 mph in the 8 am peak, which is what the Connector actually does.

**Bugs with lessons:**
- **Ramps matched the main line's HPMS record** because they run side by side, so they
  poured a whole highway's traffic into every merge. Ramps now get one lane and ramp-scale
  volume.
- **Some main-line segments matched ramp records instead**, so one direction of the
  Connector was nearly empty. Main-line segments under 150k a day fall back to the
  Connector's median.
- **Lane-index mapping** sent the ramp into the busiest left lane. Vehicles now continue
  into the geometrically nearest lane, or the emptier of the two nearest at a merge.
- **Turn paths capped speed even on straight-through joins**, making a bottleneck at the
  peak flow. Only real turns slow down now.

**Vehicle kit:** each model is a side profile extruded across its width, so hoods,
windscreens and roofs slope: sedans, hatchbacks, SUVs, pickups (with beds), vans, box
trucks, and **articulated semis** whose trailers swing behind the tractor through turns.
Trucks follow each road's truck share. Parked cars use the same kit.

**Train:** a CQ400-style car with a rounded roof, a raked cab and big windscreen,
individual windows between three door pairs a side, bogie side frames and axle boxes,
underfloor equipment, roof HVAC pods and gangway bellows. The line-colour light bar and
destination sign still glow.

![Train on the viaduct](log/vignette/trainside-v2.jpg)
![CQ400-style cab](log/vignette/train-v2.jpg)

## 2026-11-20 · Sam's feedback pass: lanes, turns, night, focus

Sam's notes after driving around: cars "drive in the middle of the lanes", are "a little
jumpy in intersections", night needs "more realistic lighting", and the tilt-shift blur is
"a little strong… hard to see what I'm trying to look at".

- **Lanes:** the painted dashes came from a road-class rule while the cars' lanes came from
  HPMS lane counts, so cars sat on the dashes. The traffic model now draws the dashes
  between its own lanes.
- **Turns:** a car's heading came from one point on its path, and a car straddling a lane
  and a turn path snapped onto the turn. Cars are now placed by their front and rear axles,
  looked up across the previous path segment too, so the body pivots through the turn.
- **Night:** the lamps' additive white discs are replaced by a baked **light map**: warm
  (~3000 K) pools from every street lamp and a faint shopfront spill, added to the ground,
  street and lot materials in proportion to darkness. The Connector gets high-mast lights
  every 50 m. Headlight beams lie on the road ahead of moving cars. Bloom (night only)
  makes lamps, windows and headlights glow; window brightness varies per window.
- **Tilt-shift:** three.js's shader ramps blur linearly from one focus line. A custom pass
  keeps a sharp band (±16% of the screen) and ramps softly to the edges, at a lower default
  strength. Double-click glides the camera's focus to that spot.
- A side note on GPU hashing: `fract(sin(dot(p, k)) * 43758.5)` with world coordinates in
  the hundreds turns into noise, which showed up as speckled walls. Hash the window cell
  index instead.

![Night street](log/vignette/night-street.jpg)
![Night viaduct](log/vignette/night-viaduct.jpg)
![Lanes](log/vignette/day-lanes.jpg)

## 2026-11-20 — Live MARTA buses reach the map

At 7:28 p.m. Eastern, MARTA sent 163 bus positions in 13,319 bytes. Every
vehicle had an observation time and matched one of the 81 published bus routes,
but one fix was already over three minutes old and only 98 included speed.
The teal dots use the GPS coordinates directly. Tapping a bus shows its route
and the age of its position. Moving the clock away from the present clears them.

Repeating the source and observation time on each attribute turned those 13 KB
into 73,327 bytes of JSON. Sending the source once and the timestamp once per
bus brought the same snapshot down to 19,528 bytes. Local decoding and
normalization averaged 0.33 ms over 100 runs. The static short-name lookup is
1,081 bytes. Two consecutive local Worker requests with different query strings
returned the identical cached snapshot.

![MARTA buses across Atlanta, with a live Route A position selected](log/2026-11-20-live-buses.png)

## 2026-11-20 · Painting the East Portal without moving the track

The viaduct over the Downtown Connector gave us a registration test. A six-car train has to round the curve on the rails, while a box truck underneath it disappears behind the deck. We baked the East Portal three ways through one orthographic camera. In the comparison, the roofs, the road crossing and the red-clay edge occupy the same pixels in every column. The Three.js column uses the scene's materials and lights with the comparison camera. The [ordinary vignette screenshot](log/art/studio-baseline.jpg) shows its regular perspective and tilt-shift.

![Same East Portal view in Three.js, Blender and the illustrative SDXL redraw, with the viaduct enlarged below](log/art/comparison.jpg)

The Studio rebuilt 64 buildings, 384 road runs, 13 rail runs and 76 canopy trees. At 0.25 m per image-plane pixel, the 850 × 500 m board needs a 4,352 × 2,560 canvas at this angle. The static GLB weighed 47.3 MB. Blender 5.3 took **3 minutes 12 seconds** with 12 Cycles samples on Metal. A warm sun casts the viaduct's shadow into the trench. A fine ink edge, derived from depth and surface normals, separates its concrete from the road below. Simple window panes stand in for the browser's facade shader. All 32 colours fit into a 623 KB full-resolution PNG.

The first SDXL redraw took **9.06 seconds** for a 1,024 px crop. At denoise 0.38, the model turned lane dashes into dark blocks and added what looks like a canopy to a low building. At 0.54, part of the highway started to look like another railway. We baked the board at **0.26**, with Pixel Art XL at 0.85, guidance 5.5 and 28 requested Euler steps. The foliage gained uneven edges and the bridge kept its curve. Individual lane dashes and parking stalls still softened. This is an **illustrative** base. At full scale, 11.9% of pixels inside the board changed by at least 32 levels in one RGB channel. The geometry mask preserved every pixel outside the board. [First redraw](log/art/first-redraw.jpg)

The full run took **54.29 seconds** on the M5 Ultra. Its 18 overlapping windows took a median **2.69 seconds** each after model load. We blended them across a nominal 256 px overlap and cut each base into 69 tiles across five zoom levels. The Blender pyramid weighs 0.94 MB and the SDXL pyramid 8.02 MB. They share a 1.04 MB surface-height PNG and five sprite models with 32 headings apiece, each rendered by day and by night. The viewer clips individual sprite pixels against the surface height. A truck can pass beneath the same bridge that carries the train without asking a server to draw either.

The experiment leaves an art decision. At a distance the two baked boards read almost alike. Up close, the redraw softens the geometry fastest exactly where a railway map needs precision. Keeping the aligned Blender base in the viewer makes that trade easy to inspect. [Factory settings, licences and build instructions](../pipeline/scripts/art/README.md)

![Art-map viewer with the six-car train on the east viaduct and road vehicles in the trench](log/art/sprite-viewer.jpg)

## 2026-11-20 · Ink, lighter bridges and the first real buses

After the art spike (PR #5), Sam compared full-resolution crops and preferred the live 3D
over both the Blender illustration and the SDXL redraw, which invented a red freight train
out of the board's clay edge. So the lessons go back into the 3D:

- **Ink outlines**, "outline once, after compositing": one screen-space pass reads the scene's
  depth and colour, draws silhouettes where depth jumps (using a second difference, so smooth
  slopes like roofs and lawns stay clean) and creases where colour steps, and fades with
  distance. On by default; `?ink=0` or `__v.setInk(false)` turns it off. One gotcha:
  EffectComposer gives each ping-pong target its own cloned depth texture, so the pass must
  read the *current read buffer's* depth, or every other frame uses stale depth.
- **Freight bridges** over the Connector were tall solid girder walls on each of the parallel
  tracks, which merged into one dark slab. They're now a slim deck with a girder underneath
  and a low railing, so you can see the individual tracks cross.
- **Real MARTA buses** from `/api/marta/bus` (PR #2's Worker endpoint): fixes on the board
  are snapped to the nearest street within 25 m, turned to the street direction nearest the
  reported bearing, kept in the right-hand lane, and glide between 30-second reports. They
  show only when the clock is the real present, and the readout says how many are live and
  how fresh they are. On the first try: 3 buses (routes 20, 42, 55) near Decatur St.

![Ink on](log/vignette/ink-on.jpg)
![Ink off](log/vignette/ink-off.jpg)
![Lighter freight bridges](log/vignette/girders.jpg)
![A live MARTA bus at night](log/vignette/live-bus.jpg)

**Same day, Sam's next notes:** the headlights "look backwards" and cars "just go through
that bus".
- The headlight-beam texture was flipped one time too many, so the beam was brightest at its
  far end. Now it starts bright at the bumper and fades ahead.
- Live buses are now **obstacles** for the simulation: cars on the same lane brake and queue
  behind them. On multi-lane roads, a held-up car **changes lanes** when the next lane has a
  safe gap (a simple MOBIL-style rule), sliding across over about two seconds instead of
  jumping.
- Review catch: a bus snapped to the Decatur St bridge was drawn below the deck. Buses on
  overpasses now keep the bridge height, like the rest of the traffic.

![Cars queued behind a live bus on the Decatur St bridge, headlights fixed](log/vignette/beams.jpg)

**Speckled, shimmering windows** (Sam, with a screenshot): the facade shader worked out each
wall's direction from screen-space derivatives of world position. At city-scale coordinates
(hundreds of metres) those derivatives are noisy, so neighbouring pixels disagreed about
which window they were in, and whether it was lit. That gave salt-and-pepper speckle that
shimmered as the camera moved, by day as well as night. Fixes: use the wall's real per-face
normal, swap the `sin`-based hash for a precision-safe one (Dave Hoskins' `hash12`), and fade
the window pattern to its average where windows get smaller than about 2 px.

![Windows at night, after the fix](log/vignette/windows-night.jpg)

## 2026-11-20 · Adapting to a reference: a low-poly ravine railway

Sam found a much closer reference: a real-time low-poly railway through an autumn ravine
(a train-driving toy with its own Hour, Ink, Flora and Forest panels). Stills, pulled
from the video with ffmpeg because I can't watch video directly, show what gives it its look:
- **Foliage as clusters of small faceted leaf clumps,** each tinted slightly differently,
  plus tall tiered conifers. Our trees were one or two big gem-like blobs.
- **Thin dark ink, mostly on silhouettes**, not inside shapes.
- **Punchy light**: warm sun, cool blue-grey shade, saturated colour.
- **Film grain** over everything, so it never looks digitally clean.
- A perspective chase camera with a painted sky (parked for later: Sam wants more pieces
  in place before the ride-along camera).

What changed:
- **Trees:** each deciduous canopy is now ten dodecahedron clumps on a rounded crown,
  lighter on top and darker underneath, with per-clump hue, saturation and lightness
  jitter. Leaf drop removes clumps one by one. Loblolly pines have four narrowing tiers.
- **Ink:** silhouettes only, with colour creases at a fifth of the weight, a darker ink and
  1 px lines.
- **Grade and grain pass** (last, in display space): +12% contrast, +14% saturation, cool
  shadows and warm highlights, a soft vignette, and fine animated grain that's stronger in
  shadow. `?grade=0` turns it off.

![Reference](log/vignette/reference-ravine.jpg)
![Our trees after the pass](log/vignette/style-trees.jpg)
![Viaduct after the pass](log/vignette/style-viaduct.jpg)

## 2026-11-21 · Modelling the CQ400 from photos

MARTA's new Stadler CQ400s start rolling out next year, so the diorama skips the old fleet
and models only the new train. The method: a **model lab** (`/models.html`) that shows the
model large in studio light, switches line colour, lead, tail or coupled lighting, and day
or night, and can lay a reference photo over the view. Sam critiqued it round by round from
photos; I adjusted the code. No Blender; the model is built in TypeScript
(`web/src/vignette/cq400.ts`).

What the photos taught, in roughly the order Sam caught it:
- **Matte grey, not champagne.** It only looks warm in sun.
- **The front is one dark mask** framed by grey that wraps the corners. The line colour is a
  **flush light**, not a raised rail: down both mask edges and in to a V under the
  windscreen, thicker toward the point. Simplified to one shield windscreen (no end door).
- **The nose is a straight rake,** upright at the bottom, not a rounded bullet. Its grey
  side panel has a triangular window, then one rectangular cab window, then the first door.
- **Bumpers are flush grey corners with vents,** not stuck-on boxes. The coupler is dark,
  since the "red" in photos is the tail sign reflecting.
- **Tail lights:** a red bar where the wordmark sits (we show no logos, only light), small
  red lights at the ends of the destination display and red under each corner cluster.
- **The livery:** short blue, yellow and orange chevrons on the nose side, then **every car**
  carries blue, yellow and orange from the end facing the cab, all slanting the same way.
- **Smooth roof:** only slight bumps over the roof equipment.

Bugs with lessons:
- **Floating features:** the mask was a flat fill between outline points while the lights
  sat on the curved surface, so they floated off it. The nose is now one continuous surface
  `z = F(x, y)`, and every feature is placed on that same function.
- **Ragged seams:** the nose surface wasn't sampled at the body section's chamfer heights,
  so its edge stepped across them. Sampling now includes those exact heights.
- **The chevron's notch at the point:** the two halves of its path never shared the centre
  point (one half was appended backwards). It's now one mitred ribbon, with each quad's
  winding fixed to face forward.

Consists: CQ400s run as fixed 4-car sets with open gangways. Green Line trains are drawn as one
set (4 cars) and Blue Line as two (8), with the inner cabs dark. MARTA's live feed doesn't say
which fleet a train is or how long it is, so lengths are typical for the line.

![CQ400 in the model lab](log/vignette/cq400-lab-1.jpg)
![Tail end at night](log/vignette/cq400-lab-3.jpg)
![8-car Blue Line train on the viaduct](log/vignette/cq-viaduct.jpg)

## 2026-11-21 · The MARTA bus, built to spec

The first bus was eyeballed from photos, and it showed: the wheels weren't even round. So the
second pass started from numbers instead. New Flyer publishes the Xcelsior 40-foot's
dimensions and a side elevation in its brochure: 12.24 m over the body (12.50 m over
bumpers), 2.6 m wide, 3.38 m over the CNG roof tanks, a 7.2 m wheelbase and 305/70R22.5
tyres (about 1 m across). Those set the body, the axle positions and the overhangs (about
2.2 m at the front and 2.9 m at the back). Photos then filled in what the drawing doesn't say.

- **Wheels:** arches are cut into the extruded side profile, so they are actually round.
  Tyres are an open tread band with ring sidewalls, so a dished steel rim with a dark hub can
  sit inside them. Duals at the rear.
- **The window line came from photos, not the drawing.** The brochure suggested a 1.42 m
  belt. In photos of MARTA's buses the windows are one continuous dark band, roughly
  1.2–2.3 m off the ground, which leaves the tall white strip that carries the livery.
- **Livery:** white, with three blue slashes that run up over the roof edge onto the CNG
  housing. The third flows into a long blue line, with yellow and orange dashes beneath it,
  their ends cut at the same angle. The giant slanted "marta" lettering at the rear becomes
  a plain light-grey band, darker where it crosses the glass. No wordmark, no fleet numbers.

Bugs with lessons:
- **A stray half-drum hid half of each wheel.** The wheel-well lining was a half-cylinder
  rotated the wrong way, so it filled the back half of the arch instead of the top, and its
  end caps covered the wheel. Now it's an open half-tube along the arch roof.
- **Decals under panels:** the side panels are thin 2 cm boxes, so their outer faces sit
  1 cm proud of their nominal offset. The grey band was drawn "above" the grille and the
  glass but actually sat under both, until its offset accounted for the box thickness.
- **Stripes that bent at the roof edge:** leaning the slashes by distance along the surface
  made them kink horizontally across the flat roof strip. Leaning them by true height keeps
  each slash a straight band when seen from the side.
- **Fine stripes all over the roof** were shadow acne: the model lab's sun had no shadow
  bias. The diorama already had one.

The live MARTA buses in the diorama now use this model. They were the only users of the old
generic bus, which is gone.

![The Xcelsior in the model lab](log/vignette/marta-bus-lab.jpg)
![A live MARTA bus on the East Portal block](log/vignette/marta-bus-diorama.jpg)

## 2026-11-21 · One shell over Map and City

Until today the site was three products that didn't know about each other: a grey dashboard
over a 2D map, a grey 3D downtown behind a button, and the East Portal diorama on its own
page. The direction now is "just a little model of Atlanta": City first, Map one tap away, and
both working back from the diorama's look.

- **Glass instead of panels.** The dashboard panel is gone. What's left is a status widget
  (neighbourhood, temperature with a weather icon, condition, date and time, and a live dot),
  a menu button and a Map · City switch. All three are frosted glass with a Liquid Glass-style
  lit edge: the rim is bright at two corners and fades between. On cream paper a white rim
  vanishes, so a 0.5 px dark hairline sits outside it to make the highlight read.
- **The glass picked up colour.** With `saturate(1.7)` in the backdrop filter, an orange
  freight line under the widget turned the whole card peach on the phone. 1.15 keeps the glass
  neutral.
- **The basemap is recoloured, not replaced.** OpenFreeMap's positron style is fetched at load
  and repainted to the diorama palette (cream land, sage parks, soft water, thin brown roads),
  so tile and glyph URLs stay current. Rail lines get a thin ink outline, as in the diorama.
- **The streetcar was pure #0000FF** in MARTA's GTFS. Next to the Blue Line (#0075B2) it read
  as a different hue entirely; it's now a softer cornflower, #5a86d6.
- **Neighbourhoods:** 248 City of Atlanta neighbourhood polygons (315 KB) name the place under
  the middle of the view; outside the city it says "Metro Atlanta" or "Georgia".
- **Weather now goes through the worker.** On the A16 the direct call to Open-Meteo timed out
  and the diorama said "live weather unavailable here". `/api/weather` makes one upstream call
  per edge location every 10 minutes, whoever's asking.
- **Keyboard:** WASD and the arrows move the camera in both views, `M`/`C` switch, `+`/`−`
  zoom. A key tap always nudges, because the first frame now counts from the key press (in a
  throttled tab that painted twice a second, the first frame's zero-length step was the only
  one).
- Phosphor icons (MIT), imported as raw SVG so only the 14 used ship. The system font, no web
  font. The time slider and 1×/30× are hidden, not deleted: `?controls=1`.

On the A16 in portrait, the Map runs at 58 fps with the glass over it. City is still the old
grey 3D until the diorama-style downtown replaces it.

![Map view with the glass widget](log/ui/shell-map.jpg)
![City on the Galaxy A16, portrait](log/ui/shell-a16-city.jpg)

## 2026-11-21 · Weather and time of day on the Map

Time of day and weather aren't modes; a rainy dusk is both. So there's one atmosphere state
(sun elevation and azimuth from the clock, cloud/rain/snow/fog from Open-Meteo) and the Map
reads it in layers:

- **Time of day** blends the basemap continuously between four keyframe palettes by sun
  elevation (night −12°, dusk −4°, golden +3°, day +14°), in linear RGB with smoothstep, so
  there are no hard switches. A WebGL sky layer adds a warm wash on the sun's side and soft
  shade opposite; at 8 AM it sits bottom-right, at 4 PM bottom-left. At night: cool moonlight
  and a warm glow over downtown.
- **Weather** transforms whatever time of day gives. Cloud greys and flattens it (capped, so
  cloud + rain + fog can't stack into mud: Atlanta is overcast a lot, and that has to look
  pleasant), with cloud shadows anchored to the ground. Rain is fine slanted streaks plus a
  cool, wet tint; snow is drifting flakes and a paler ground.
- **Fog was the lesson.** As a colour wash it just made the map look faded. What reads as fog
  is the diorama's trick: a real blur toward the edges with a cloudy haze in it, and a sharp
  centre. That's a `backdrop-filter` layer over the map with a radial mask.
- Every effect is drawn above the basemap's fills and below our rail, stations and labels, and
  Atlanta's weather fades out as you zoom out to the state or pan away from the metro.
- After dusk the glass goes dark, like an OS night mode, and truth-tier chips get lifted
  colours for contrast.

**On the A16** the first cut cost almost half the frame rate: 58 → 34 fps on an ordinary
overcast day. Two fixes got it back above where it started. The shader only computes noise when
there's cloud or fog to draw (3 octaves, not 4). And the map's pixel ratio is capped at 2: the
phone reports 2.81, which meant 1.97× as many pixels for no visible gain. Clear day 74 fps,
overcast 65, rain with fog 40. Clouds don't drift on phones, to avoid constant repaints.

`?tune` is the playground: a Live switch, a time slider and cloud/rain/snow/fog sliders that
combine freely, plus the palette presets and pickers.

![Dusk with rain](log/ui/atm-duskrain.jpg)
![Night with snow](log/ui/atm-nightsnow.jpg)
![Morning fog: sharp centre, blurred edges](log/ui/fog2.jpg)

## 2026-11-21 · Downtown fits on the table

City now opens far enough back to read the Gulch, Five Points and the Peachtree Center
skyline together. The southwest camera moved from 3,000 to 5,500 scene metres; tilt-shift
strength dropped from 1.6 to 0.65 so the towers stay legible. Four Overture streetcar runs
now have embedded rails, and the city's buildings and streets stop cleanly at the walnut
board. A high-DPI bug had been making the canvas twice as large as its CSS container,
showing only its upper-left quarter; explicitly sizing both fixed that crop.

The surprise was startup, not polygons. A timed desktop load spent **33,481 ms** on ground
placement out of **35,984 ms** of construction. Parking stalls checked every building;
crosswalks checked every street. A conservative 64 m spatial grid now narrows those searches,
while the exact intersection tests still make the decisions. A fresh low-tier run built in
**730 ms** (ground 363 ms, streets 162 ms, rail 139 ms); high-tier runs under concurrent
browser/build load ranged around **2.4–2.7 s**. Those are CPU construction measurements,
not first-paint times or phone results. The broad-phase tests compare exact hits against
brute-force searches, including negative coordinates and cell boundaries.

The loading plate reports each build stage and yields between stages, so returning to Map
cancels the load. A held data request followed by Map left **zero canvases** behind; a forced
404 returned to Map with the recovery note. Switching views preserved the target at
**−84.392033, 33.756238**. The clock and neighbourhood widget now update independently of
remote basemap tiles. City has snow flurries as well as rain, and fog softens the edges.

The old `scene3d` renderer is gone. Shared rail profiles remain in `scene.json`; builds omit
its three unused binary meshes, saving **3.2 MB** of deployed static assets. No data rebuild
is needed for this refinement if the M2a City JSON already exists; a web rebuild is required.
A fresh checkout still needs the data commands. East Portal was checked in Orca after the
shared-world changes and still renders its viaduct, train and traffic.

Performance is deliberately **not signed off**. Orca's desktop animation callbacks were
throttled to about 1–2 fps, even with the City renderer disposed; that is not a useful GPU
benchmark. Sam asked us to leave the Galaxy A16 untouched. The ≥30 fps low-tier phone gate,
City as the default, and M2b motion remain pending. The baked western MARTA profiles also
stay below the daylight threshold by Dome/GWCC; the handoff's expected open track there
needs a source/profile audit, not guessed surface rails.

![Downtown framed from the southwest](log/ui/2026-11-21-city-framed.png)
![Cancellable City loading plate](log/ui/2026-11-21-city-loading.png)
![East Portal after the shared-engine changes](log/ui/2026-11-21-city-east-portal-check.png)

Claude's first review caught the fresh-checkout deployment hole: `pnpm data` did not build
City's new JSON. It now includes `data:city`, and the README calls out both fresh and existing
checkout instructions. The portal-at-board-edge concern did not reproduce in either supplied
board: all threshold crossings were inside the board (east x≈376–379, z≈289–291; south
x≈−373…−366, z≈554–564). It remains a possible case if future board bounds cut a shallow ramp.
Final warm high-tier construction also measured 704 ms; the slower 2.4–2.7 s runs above were
under concurrent load. The full suite passes: 16 Rust, 23 web and 5 Worker tests.

![Synthetic night and snow preview, low tier](log/ui/2026-11-21-city-snow-preview.png)

The final desktop check resolved the throttling: selecting the tab was insufficient; the
worktree itself had to be foregrounded. With one City tab at **1446×876 CSS pixels**, five-second
animation-frame samples measured **18.1 fps high** (render DPR 2, 63 draw calls, 2,795,709
triangles across all passes) and **32.4 fps low** (render DPR 1, 32 draw calls, 1,268,831
triangles). These are desktop results only; high-tier rendering still needs optimization,
and the A16 gate remains pending. Claude's second and final review reported no new findings.

## 2026-11-21 · Keep your bearings

Sam's first navigation check exposed a sign mismatch: the shell describes a content drag,
while City's camera API describes camera movement. The adapter now reverses that offset,
so A/D move left/right and W/S move forward/back relative to the viewing direction. A second
surprise was that a quick key tap could finish between animation frames and move nothing.
Each fresh press now nudges immediately, then held keys continue at the existing speed.
Keyboard movement also cancels any place-search glide.

Map and City now exchange their centre, clockwise bearing and horizontal ground scale in
CSS pixels. Map stays flat; City remembers its tilt. The conversion uses MapLibre's actual
Mercator scale at the current latitude, so a high-DPI canvas does not change the framing.
City still clamps to its downtown coverage and camera-distance limits. This makes the
remaining perspective change easier to read without adding a transition animation yet.

In Orca at high quality, the opening view survived a round-trip at **28°**, **2.44085 m/px**,
and target **(−40, −260) m**, with sub-millimetre numerical drift. Two more round-trips at
**−70° and 118°**, zoom **16**, retained their centre and a custom **40°** City tilt. All
**24** WASD/arrow direction checks passed across four quarter-turn headings, and an actual
Orca A keypress moved the camera left. A Map view outside downtown clamped to the northwest
board corner and showed the coverage note. The full suite passes **48 tests** (16 Rust,
27 web, 5 Worker), including four comparisons against MapLibre's own Mercator conversion;
the production build passes. This follow-up needs a web rebuild, with no new data bake.

![Map at the same heading and ground scale](log/ui/2026-11-21-navigation-map.png)
![City after returning from Map, high tier](log/ui/2026-11-21-navigation-city.png)

Navigation follow-up review (Claude, one round): no findings.

## 2026-11-21 · Rotation cadence and rendering are separate

Sam noticed Q/E felt choppy even after the direction fix. Held rotation was still driven
by OS keyboard repeat, applying a 3° jump each time. It now shares the WASD animation-frame
loop at 60°/s, with a 1° immediate tap and a 50 ms frame-delta cap. Auto-repeat adds no extra
step; opposing keys cancel, and releasing either resumes the other. Releasing the last key
or leaving the window stops the motion.

At Sam's closer camera pose, two six-second foreground Orca samples on high tier measured
**22.5 and 24.8 fps**, with **34 ms median** intervals and **83/67 ms p95** intervals. The
viewport was 1446×876 at DPR 2, with 63 draw calls and 2,795,709 triangles across all passes.
A separate system snapshot showed 66% CPU idle. These observations confirm uneven frame
delivery, but do not isolate GPU time, browser overhead or competing system work. No render
quality change was made, and the small difference between samples is not an optimization gain.

The Orca held-key check delivered 31 updates and 57.5° over about one second. Taps, repeat
suppression, keyup, blur, opposite keys, typing guards and simultaneous pan/turn all passed.
The original camera pose and high tier were restored. All 48 tests and the production build
pass. This change needs a web rebuild, with no data bake or server changes.

![High-tier close view after held-rotation checks](log/ui/2026-11-21-city-held-rotation.png)

Held-rotation review (Claude, one round): no findings.

## 2026-11-21 · Merge readiness

Integrated main's project rename and deploy-command fix. The sole conflict was the README
deploy paragraph: it now retains City's data requirements and uses `pnpm run deploy`.
The combined branch passes all 48 tests, the production build and an Orca high-tier render
check. Claude's focused integration review found no issues. City remains optional; the A16
gate still controls making it the default and starting M2b.

## 2026-11-21 · Softer shading costs fewer pixels

On this Mac, City draws a 1446×876 Orca viewport into a 2892×1752 canvas. The soft
contact shadows around buildings also covered all five million pixels. Turning just
that effect off briefly took the opening view from 23.5 to 37.4 fps. Keeping it on and
rendering it at 1446×876 leaves the ink, façades and final image at display resolution.

At the same opening pose on high tier, alternating the two shading resolutions gave
22.3–23.5 fps before and 31.9–33.7 fps after. The 95th-percentile frame interval fell
from 83–84 ms to about 50 ms. These were 4.4-second foreground Orca samples on the
Nov 21 afternoon timetable. The scene still drew 63 calls and 2.80 million triangles.

Holding E for three seconds from the closer downtown pose gave a smaller gain. Two
samples at each resolution measured 20.1–22.3 fps before and 24.4–26.6 fps after.
The 95th-percentile interval stayed around 84 ms, so some turns still hitch. The
browser resize check confirmed a 2256-pixel canvas with 1128-pixel contact shading
at the narrower width. This is a desktop measurement. Shipping needs a web rebuild.

![High-tier downtown close-up with contact shading rendered at CSS resolution](log/ui/2026-11-21-city-contact-shading.png)

## 2026-11-21 · Drawing the turn we just asked for

City and the keyboard both had animation-frame callbacks. During a close-up turn the
renderer usually ran first, so it drew the previous camera angle. In a 4.5-second held-E
sample in Orca, the camera update waited a median **16.5 ms**, and **82.3 ms at the
95th percentile**, before the renderer submitted a draw with that angle.

City now advances the held keys before drawing. Both callbacks use the browser's frame
timestamp, so the second one sees zero elapsed time. At the same close-up pose on high
tier (1446×876, DPR 2), the update-to-draw delay measured **0.1 ms median and 0.2 ms
at the 95th percentile**. These measurements end at draw submission. The 95th-percentile
interval between frames was still **83 ms**. In a separate held turn, JavaScript spent
1.7 ms at the 95th percentile submitting the scene, and the WebGL GPU timer measured
19.3 ms at the 95th percentile. Neither measures the browser's final presentation.
In two alternating pairs of 3.2-second turns, even drawing just the final fullscreen
triangle gave 84 ms at the 95th percentile, against 83–84 ms for the full scene.
A separate 5.5-second run in the same focused Orca tab, drawing a moving square on
a plain 2D canvas, measured 35.8 fps and a 49.5 ms 95th-percentile interval.

Rain revealed a second cost. The weather timer could repaint the covered 2D Map about
30 times a second. City now suspends that timer, and Map picks up the latest weather on
return. Orca checks covered direct entry, switching, cancellation and failed loading.
The high-tier check also covered quick taps, repeat, opposing keys, simultaneous pan
and rotation, and release on blur. This change ships with a web rebuild.

![Close-up downtown view after a keyboard turn in Orca](log/ui/2026-11-21-city-turn.png)

## 2026-11-21 · The first half-minute on the Galaxy A16

The A16 can sustain the low-tier opening, but the first two visits fell just short of
30 fps. We ran the shipped City build (`1586558`) on a physical Galaxy A16 5G
(SM-S166V, Android 16) in mobile Chrome, in portrait with the real clock and overcast
Atlanta weather. At the untouched opening camera, a 384×692 CSS viewport used a
384×692 drawing buffer. The phone's device pixel ratio was 2.8125.

The phone loaded the release assets over USB from a local server. A page timing probe
waited for the City loading plate to clear and a further 4.5 seconds, then counted
animation-frame intervals in three consecutive eight-second windows. Combined fps is
total frames divided by elapsed time. The page stayed visible and focused throughout
the samples. These are browser frame callbacks; readiness includes loading from the
local server and cannot predict a public-network download time.

| Configuration, in test order | Window 1 (fps) | Window 2 | Window 3 | Combined fps |
| --- | ---: | ---: | ---: | ---: |
| Shipped 2048 px shadows, first visit | 25.00 | 29.37 | 32.62 | 29.00 |
| Shipped 2048 px shadows, second visit | 25.12 | 29.58 | 33.86 | 29.53 |
| Diagnostic, shadows off | 38.37 | 44.00 | 44.37 | 42.25 |
| Shipped 2048 px shadows, warm reload | 28.13 | 36.02 | 37.34 | 33.83 |
| Diagnostic, 1024 px shadows | 34.87 | 35.37 | 38.00 | 36.08 |
| Diagnostic, 1024 px shadows, fresh origin | 32.28 | 35.27 | 34.75 | 34.10 |
| Shipped 2048 px shadows, fresh origin | 28.84 | 34.25 | 34.23 | 32.43 |

The warm production reload reached **37.60 fps** over a further uninterrupted 24 seconds,
with a 55.6 ms 95th-percentile interval. On the first visit, scene construction took
2.44 seconds, including 1.28 seconds for ground, and the first ready frame arrived at
6.64 seconds. Startup and sustained rendering tell different stories on this phone.

Halving the shadow-map dimensions preserved visible building shadows. To check the
order effect, we returned the phone to Home and repeated the comparison with the
1024 px variant first. Each page used a fresh browser origin to avoid reusing the
previous origin's asset cache. Chrome and the phone were already warm.
The 1024 px setting cleared 30 fps in all six measured windows across its two visits.
Both diagnostic changes were confined to the local test server.

[Shipped opening](log/ui/2026-11-21-city-a16-low.png) · [1024 px shadow comparison](log/ui/2026-11-21-city-a16-shadow-1024.png)

City now uses the tested 1024 px shadow map on low tier. The six A16 samples ranged
from 32.28 to 38.00 fps, clearing the 30 fps gate for the static opening. This change
ships with a web rebuild.

## 2026-11-21 — A Blue Line train through Five Points

At 2:10:35 p.m. on the Friday timetable, an eastbound Blue Line train is in daylight in
the Gulch. At 2:11 it reaches Five Points underground. Twenty-five seconds later its cars
are visible again in the open cut between Peachtree and Pryor. We replayed the same trip
in Orca on high quality, combining the City motion branch with the rail accuracy agent’s
two corrected cuts. The building on the south side of the Gulch hides most of the
western cut from a low angle. Looking back from the north makes the passage legible.

![Scheduled Blue train in the western open cut at 2:10:35](log/ui/2026-11-21-city-blue-west-cut.jpg)
![The same train emerging in the eastern cut at 2:11:25](log/ui/2026-11-21-city-blue-east-cut.jpg)

The Map and City read the same train positions. In City each car takes the direction and
height of the rendered track beneath it. A car stays in the scene until both ends have
passed under cover, so the front can disappear while the tail is still in daylight.
The timetable and live feed both use illustrative car counts and the CQ400-style model.
In Orca the real clock supplied 19 live heavy-rail positions across the system. Scrubbing
ten minutes back switched the City source to scheduled positions, and Now restored live
positions. The first check happened to have no cars in daylight on the downtown board.

Marlin’s ground-grid sample near the east cut was 311.15 m above NAVD88, compared with
319.52 m fifty metres north and 319.09 m fifty metres south. That supports a depression
there. It does not measure a railhead or the cover underneath Five Points. The trains
use the same schematic profile as the rendered rails.

On the Galaxy A16, the production build with motion and the previously shipped profiles
averaged 34.0 fps as the train moved east from Georgia State. With the two cuts included,
the Five Points replay at 2× averaged 31.9 fps (33.8, 33.3 and 28.8 across three
eight-second windows). The Georgia State run at 1× averaged 35.9 fps (36.1, 36.2 and
35.4). Both combined runs used a foreground 384 × 692 low-tier canvas at the opening
camera pose, with 4.5 seconds to warm up after the board appeared.

A repeat of the cut replay with temporary timing probes averaged 33.2 fps. Across the
three windows, looking up positions took at most 1.2 ms at the 95th percentile and placing
the cars took at most 0.7 ms. Between zero and eight cars were eligible to draw.

## 2026-11-21 · Where MARTA actually sees the sky downtown

The City handoff expected MARTA track to surface "by the Dome/GWCC". It doesn't. Before I
changed any geometry, I checked each stretch of the Blue/Green line from Vine City to Georgia
State against three primary sources: OSM way tags and edit history, USGS NAIP imagery
(2023-10-08, 0.6 m, public domain) and Vantor WorldView-2 imagery (2026-02-02, 0.5 m,
leaf-off) through Esri.

- **SEC District (Dome/GWCC) is covered.** MARTA's roof-replacement page says the station
  "sits underneath the Centennial Olympic Park Drive bridge overpass", and debris from the
  bridge was falling onto the station's own roof. The open slot you can see beside it in the
  imagery holds the Norfolk Southern freight tracks. MARTA tunnels under them at OSM layer −3.
- **The Gulch trench is open.** Just west of Five Points, OSM has left two short ways (111 m and
  141 m) without a tunnel tag since 2019. The leaf-off 2026 image shows a walled trench with a
  footbridge across it, and its ends sit within a few metres of the OSM ways.
- **So is a cut east of Five Points.** It runs beside a car park between Peachtree St and Pryor St,
  and the rails are visible in both images.
- **Vine City's open cut is real but off the board.** It sits at x ≈ −1,300 to −1,140 m, and
  the board's edge is at −1,000.

Two bugs had buried both open cuts. The first was in the profile builder. It fills untagged
gaps of 150 m or less between tunnels, a rule I wrote on day one because most gaps are mapping
seams. These two weren't. Even unfilled, its 150 m moving average blends a short gap with the
deep tunnels on either side, so its depth comes out of the smoothing, not the survey. The fix is an explicit `VERIFIED_OPEN` table
in `scene.rs`. It is keyed by the OSM ways' geometry, not by feed-generated path ids, and it pins
those samples at a schematic −4 m before and after the cleanup. Regenerating `scene.json` without
the change reproduced the old file byte for byte. With it, 249 samples are pinned, and 529
samples changed on 12 Blue/Green paths. All of them sit in or next to the two cuts, where the
ramps were re-smoothed. Nothing else moved, East Portal's ramp included.

The second bug was in City. Its flat board had never carved the ground for MARTA, so the first
render showed two portal headwalls with lawn between them. The board now leaves a slot over
every below-grade open stretch: 1 m sub-cells merged into row runs near a cut, then a concrete
floor and wall-top coping. The ground mesh grows from 60,000 to 64,914 vertices, and in Node the
board stage takes about 20–30 ms more (16–36 ms without cuts, 40–56 ms with them). Browser timings swung between 90 and 320 ms
from run to run, so I'm not quoting them.

A contract test runs the real `alignment()` smoothing and the portal threshold on every
Blue/Green path. It requires exactly these open runs near Five Points, each ending within 25 m of
the surveyed ends. With the fix the ends land 7–23 m away, and the old profiles fail the test.

What surprised me: the honest answer to "where's the open track by the Dome?" was "the trench
you'd walk past in the Gulch", and the evidence that settled it was the bare February trees, not
the leafy 2023 summer image. Centennial Yards plans to deck over the Gulch, so this entry carries
a re-check date.

![City: the Gulch trench between Five Points and Ted Turner Dr](log/rail/2026-11-21-city-gulch-trench.jpg)
![USGS NAIP 2023: the same trench, walled, with a footbridge](log/rail/2026-11-21-naip-2023-gulch-trench.jpg)
![City: the open cut east of Five Points beside the car park](log/rail/2026-11-21-city-five-points-east-cut.jpg)
![USGS NAIP 2023: rails visible in the east cut](log/rail/2026-11-21-naip-2023-five-points-east-cut.jpg)

Sam also asked whether City should have an underground view, since tunnels hide most trains.
It's in the art backlog's Cutaway section. Deploying this needs `pnpm data:scene` (or
`pnpm data`) and a web rebuild.
## 2026-11-21 — What the ground can tell us at Five Points

The ground on the Blue/Green alignment about 200 m east of Five Points sits roughly eight metres below both sides of the corridor. A 5 m grid keeps that depression in a downtown board that takes 122.4 KiB gzipped, including its vertical reference. The surprise came farther east. Follow those heights across the Downtown Connector and the train would descend toward the freeway because the public bare-earth DEM removes bridge decks. At Five Points the grid gives us 323.8 m NAVD88 at the scene origin, while the station's stacked tracks remain a separate measurement. The pipeline prototype includes 18 GTFS ground checks and a 101-point test across the cut. [Terrain findings and reproduction](downtown-ground.md) · [Ground map and sections](log/2026-11-21-downtown-ground.png)

## 2026-11-21 — A static terrain pass before the trains

A camera at street-block scale makes the east cut easier to read than the skyline view. Two-metre contours climb both banks, about eight metres above the sampled alignment. Across the Connector, the same drawing follows the freeway floor at 303.9 m NAVD88 and climbs to 314.1 m on the eastern bank. We can now orbit either section in the desktop terrain preview, then bring the City buildings and trees back for context. The JavaScript decoder matches all 54 centre and flank readings in the pipeline CSV. The City data build copies the checked terrain assets without downloading the 318 MB source tile. [East cut in Orca](log/ui/2026-11-21-ground-preview-cut.jpg) · [Connector in Orca](log/ui/2026-11-21-ground-preview-connector.jpg)

## 2026-11-21 — A train stays level over the Downtown Connector

In the local terrain preview, the Blue Line crosses a freeway floor that sits about
10 m below the east bank. The 5 m USGS ground grid shapes the freeway and sets the
foot of each schematic pier. For this study we anchored the structural model once at
the east bank (314.1 m NAVD88), then used City's existing rail profile 7 m above that
anchor. The mapped order puts MARTA above the street and freight bridges. Their
clearances, the railhead elevation and the pier locations remain schematic.

[Replay the crossing on the local City server](http://localhost:5317/terrain-preview.html?at=crossing).
It opens on a scheduled Blue train at 2:12:49 p.m. Eastern on November 20. Replay
covers 28 seconds around that moment. The first render tipped the cars toward the sky:
the cars were aiming at a world-space target computed in track-local coordinates.
After the fix, the Orca replay measured zero pitch on the level span as the cars
crossed the freeway. A regression test translates the train group down 9.7 m and
checks the cab still points horizontally east.

The Galaxy A16 averaged 54.4 fps across three foreground eight-second windows during
the replay (54.0, 54.1 and 55.1 fps, 384 × 692 CSS pixels, render DPR 2). This is a
standalone crossing scene. Full City with its weather and post-processing needs a
separate measurement when the terrain reaches that renderer.

![Eastbound Blue Line train above the Downtown Connector](log/ui/2026-11-21-connector-crossing.jpg)

## 2026-11-21 — Ground through Georgia State, measured on the triangles

We sampled the eastbound Blue Line at 184 locations from Five Points through Georgia State and onto the Connector crossing. Over the 55 path metres between the west approach and freeway floor, the native 1 m DEM drops from 312.01 to 303.76 m NAVD88 (8.25 m). The 5 m grid interpolates 312.02 to 303.86 m (8.16 m). On the actual terrain triangles, both low and high detail give 312.05 to 303.77 m (8.28 m). Trees now use those same triangles and a street painted across a bank follows the slope. Rail beds and bridge decks still need structural heights.

Before clipping any rail slots, low detail used 98,390 vertices and 195,700 triangles on top of the board, versus 160,801 and 320,000 at high detail. Position, normal, UV and index buffers were 5,496,880 and 8,985,632 bytes respectively. The ground texture was 2048² versus 4096², with the same 122.4 KiB gzipped terrain payload. The two isolated desktop Orca views each went from 63 allocated geometries and one texture to zero after a season/night/wet change, disposal and an empty-scene draw. Control owns measurement with the open slots, trains and full City renderer. [Low detail in Orca](log/ui/2026-11-21-georgia-state-low.jpg) · [High detail in Orca](log/ui/2026-11-21-georgia-state-high.jpg) · [Section, costs and City interface](georgia-state-ground.md)

### 2026-11-21 — Putting freight across the Connector

The first freight span crosses the western freeway carriageway at 304.1 m of bare-earth elevation. The schematic deck passes overhead at 312.3 m. The surprising part was the length of the bridge. Overture marks only 10.8% of one railway feature as a bridge. Applying the flag to the whole railway lifted its approach too. Splitting the original way before cropping gives us six freight spans here, with the freeway still visible below. Downtown's transport adds two colour-pass draws and one more with directional shadows. The steep banks still show where a ground endpoint is a poor proxy for a surveyed abutment. [Connector](log/ui/2026-11-21-transport-connector.jpg) · [Embedded streetcar rails](log/ui/2026-11-21-transport-streetcar.jpg) · [Measurements and City attachment](terrain-transport.md)

## 2026-11-21 — Road, freight and Blue Line in the same crossing replay

At 2:12:49 p.m. Eastern on November 20, the scheduled eastbound Blue Line crosses the Downtown Connector. The replay now uses the same terrain triangles for the scenery and the lower surface transport. Overture's bridge limits split the elevated sections from their ground approaches. This replaces the earlier study's single bank height for every lower bridge. At one western carriageway, the ground reads 304.08 m NAVD88 and the model places the freight deck at 312.30 m. The scheduled train crosses on a separate MARTA structure about 25 m away in plan. The deck heights are illustrative. [Combined crossing in Orca](log/ui/2026-11-21-connector-scoped-crossing.jpg)


## 2026-11-21 · Cover is not depth: a rail contract for terrain

Real ground is coming to City: USGS 1 m bare earth, baked by the terrain agent. With it, a single
height number per 10 m of track stops being enough. The track's cover (sky, a street, a station
roof, a building) and its height relative to the ground are separate facts. Our old profile
blended them: deeper than −5.5 m meant "tunnel".

**Georgia State was the first fixture, and the old notes were wrong.** I had written that its
two untagged gaps "stay filled as tunnel". In fact the profile ramps from −10 m at the
Washington St portal to +7 m by −84.3859, so a flat-board renderer would draw the line climbing
through the platform canopies and straight through the Floyd "Twin Towers". Imagery from
2022-09-27 (Esri, 15 cm), 2023 (NAIP) and 2026-02-02 (WV02), together with OSM, gives four
honest stretches, eastbound:

- about 62 m open at grade beside the CSX/NS tracks;
- 73 m under the side-platform canopies (roofed, not a tunnel). The tracks between the two
  canopy roofs may be partly visible from above; none of the three images resolves it;
- 131 m under the Floyd Building (OSM `tunnel=building_passage`);
- then open, elevated structure, continuous into the layer-3 viaduct over the Connector. The
  second "gap" was only a seam between OSM ways.

**The contract.** `scene.json` gains an optional `rail` key and keeps `profiles` byte-identical.
Each path carries sorted, half-open spans in path metres, each with:

- cover: `open`, `covered` or `roofed`;
- form;
- a height base: local ground + rel, or hung from identified anchors;
- `height: schematic`;
- an evidence id with sources and edge precision.

Gaps mean unknown, so the old profile still applies there. The bake projects 6 lon/lat fixtures
onto all 12 Blue/Green paths in both directions. Span lengths agree within 15 m across paths, and
the westbound order is the exact reverse of the eastbound.

**A seam the coordinating agent caught.** Bedding the Floyd Building span on local ground while
hanging the viaduct from the east face + 7 m would make a car jump up to 7 m at the seam. The
canopy, building and viaduct spans now share one anchor chain:

- canopy west end, +0 m;
- station east face, +7 m;
- Connector east bank, +7 m.

A contract test samples ±1 cm either side of every seam with a synthetic ground surface, in both
directions. It measured a 2.65 m step with the old layout and passes with the chain. The 7 m
clearance remains a placeholder: no public record gives the MARTA deck height over the
freeway.

**What's still uncertain, with sources.** Edges are ±10–15 m along the path. They come from:

- OSM ways 702258813/816 (the tunnel ends at the Washington St bridge, 9245544);
- 78090747/742 (open, `level=2`);
- 539937961/962 (platforms);
- 702258821/822 (`building_passage`);
- 905944412–415 and 78090750/78380741 (structure and viaduct).

The imagery checks were Esri World Imagery 15 cm (Vantor, 2022-09-27) and WV02 (2026-02-02),
viewed only, and USGS NAIP `m_3308413_se_16_060_20231008` (2023-10-08, public domain, in
`docs/log/rail/`). In NAIP, tall-building lean hides the track under the towers, so the
building-cover edges rest on OSM and the 2026 imagery. Platform level relative to the bare-earth
surface inside the Floyd Building is unknown: the bed ramps from 0 to +7 m across the station
schematically. The deck clearance over the Connector is unknown; I checked FHWA NBI Georgia
2024/2025 and GDOT's public GIS.

![NAIP 2023: Georgia State](log/rail/2026-11-21-naip-2023-georgia-state.jpg)

The integrated City release uses both `pnpm data:scene` and `pnpm data:city` (or the full
`pnpm data`), followed by a web build and Worker deployment.

## 2026-11-21 — The frame we saved before changing Georgia State

Freeze Friday, November 20 at 2:12:29 p.m. Eastern. The timetable puts the centre of an eastbound Blue Line train at 8,108 m along its route, about eight metres beyond the Floyd building’s east face. Map gives us the train’s position. Switch to City without moving the camera target and the question changes. Which cars should a person above the station actually see? The baseline City frame uses the flat board and the old elevation profile. In the 2023 aerial photograph, you can follow the open approach up to the white station canopies, then lose the tracks under the building. How much of the track between those canopies is visible remains uncertain.

[Map at the scheduled passage](log/ui/2026-11-21-georgia-state-map.jpg) · [City before the rail-cover change](log/ui/2026-11-21-georgia-state-before-cover.jpg) · [2023 USGS aerial photograph](log/rail/2026-11-21-naip-2023-georgia-state.jpg)

To recreate the pair, [open the paused Map](http://localhost:5317/?q=high&t=2026-11-20T14%3A12%3A29-05%3A00&speed=0#17.8/33.7497/-84.38526/-22), then select City. Both captures face 22° west of north. City tilts 57° and the view is centred on the building’s east face. The scheduled time and the camera are fixed for a later comparison with the terrain and rail-cover renderer.

Farther east, review caught another place where the ground could mislead us. Eleven road or pedestrian bridge runs meet the edge of the board. At one motorway ramp, the board cuts across the span where the ground lies 7.58 m below the support inside the scene. Making that crop point a support bent the deck down toward the freeway. The model now carries the in-board support height to the edge. [Ramp after the fix](log/ui/2026-11-21-transport-edge.jpg)

Two photographs by Bill Mahan for the *Atlanta Journal-Constitution* put a train back into the Georgia State reference material. On October 7, 1979 he photographed a train crossing the Downtown Connector on the east approach. On October 31 he photographed a train passing through the station with the skyline behind it. Georgia State University Library holds both prints. They document the railway in its opening year. Sam identified the dusk frame from @city_surreal as another angle looking into Georgia State Station. The illuminated entrance and the line of warm windows along the train give us a reference for how the approach reads after sunset. [October 7 approach photograph](https://dlg.usg.edu/record/gsu_planatl_10448) · [October 31 station photograph](https://dlg.usg.edu/record/gsu_planatl_10513)

Sam also shared *Waning Winter* by @br3nn3nfoto, taken during a rare Atlanta snowfall. The Georgia Capitol dome puts the sweeping rail curve in context. A red steel girder crosses below the MARTA deck, and the highway is visible beneath both. Snow picks out the edges of the deck and the curve of the car roofs. That makes the frame a useful check on the winter scene and on how the three levels read from a distance. The station is outside the frame. The two photographer-credited screenshots are kept with the local source references under `data/raw/photo-references/`.

Looking along the Downtown Connector in *Fast Lanes* by @4cn.shon, the order is easy to see. MARTA crosses at the top of the frame, two CSX locomotives occupy the red girder bridge below, and traffic fills several lanes beneath both trains. Sam pointed out that our preview reads as two skinny roads. We put the roadway footprint and traffic behaviour into the M2b traffic pass. The highway-level photograph gives us a repeatable visual comparison for that work. Local reference: `data/raw/photo-references/connector-fast-lanes.png`.

Rail Accuracy checked the photograph against the mapped bridges. OpenStreetMap assigns layer 1 to the Atlanta Terminal Subdivision freight crossing and layer 3 to the MARTA viaduct above it. These layer numbers describe the order of the decks. Their clearances remain unmeasured. [Freight bridge](https://www.openstreetmap.org/way/539939597) · [MARTA viaduct](https://www.openstreetmap.org/way/78090750)

For the post, the October 7 archive title identifies the Connector crossing. The catalog coordinates point to Georgia at large, and the clipping text on the back concerns energy policy. The October 31 print has a caption on the back that explicitly names Georgia State Station. Both records credit Bill Mahan and carry the rights label *In Copyright – Educational Use Permitted*. [October 7 catalog record](https://dlg.usg.edu/record/gsu_planatl_10448) · [October 31 catalog record](https://dlg.usg.edu/record/gsu_planatl_10513)

### 2026-11-21 — One set of downtown buildings, from daylight to dusk

Downtown's foundations span 39 whole-metre elevations. Each elevation used to require its own facade mesh and rooftop-equipment batch. Building the walls and roofs at their individual foundations brings those 78 batches down to two. Every wall still carries the elevation of its own ground floor, so the illuminated windows and shopfronts start at the right height on a slope.

In an Orca desktop view of the whole low-detail board, terrain, buildings and trees fell from 79 colour-pass draws and 508,434 submitted triangles to eight draws and 461,457 triangles at the same camera and season. Low detail keeps up to three rooftop units and three leaf clumps per canopy. The 195,700 ground triangles still resolve the 8.28 m descent into the Connector. Road markings, crossings, striped parking lots and mapped parks and facilities use the existing 2048² ground texture. In the integrated City dusk view, the street lights warm that same pavement beneath the lit facades. These counts cover the terrain and scenery layer. City's lights, transport, shadows and post-processing have their own costs. [Full City at noon](log/ui/2026-11-21-terrain-city-day.jpg) · [Full City at dusk](log/ui/2026-11-21-terrain-city-night.jpg)

At street-block range the first zebra stripes blended together on the low-detail texture. One texel covers 0.98 m. Giving stripe width and spacing a minimum in texels separated the crossing marks while keeping the same board memory and draw count. Parking dividers still soften at grazing angles. [Low-detail street markings near Five Points](log/ui/2026-11-21-terrain-city-paint.jpg)

## 2026-11-21 — The train disappears under the Floyd building

At 2:12:10 p.m. Eastern on November 20, the flat-board City renderer placed six cars beside Georgia State’s platform. In the same scheduled passage on the measured board, all six are under cover. At 2:12:29 four cars are visible as the train emerges at the Floyd building’s east face. Twenty seconds later all six are on the Connector viaduct. We held the Map centre, zoom, bearing, City tilt and timetable instant from the earlier photograph comparison. In Orca we also checked the train in the open Five Points east cut and followed it across the lower bridges. The shapes of the hills come from the USGS grid. The track-bed height through the station and over the freeway remains schematic.

[Flat-board station passage](log/ui/2026-11-21-georgia-state-before-cover.jpg) · [Same passage on terrain](log/ui/2026-11-21-georgia-state-after-cover.jpg) · [East cut](log/ui/2026-11-21-city-terrain-east-cut.jpg) · [Connector crossing](log/ui/2026-11-21-city-terrain-connector.jpg)

On the Galaxy A16 the low-tier production build drew the opening view at **51.26 fps** over three consecutive eight-second foreground windows (49.43, 52.37 and 51.98 fps). The board, rail, lights and surface transport took 1.13 seconds to construct. The ready frame appeared 3.44 seconds after navigation on local USB. The viewport and draw buffer were 384 × 692. The timetable ran at normal speed from 2:11:58 p.m. The flat-board fallback still opened when we tested with an older manifest, and current City and East Portal both rendered in Orca. [A16 opening frame](log/ui/2026-11-21-city-terrain-a16.jpg)

## 2026-11-21 — Reading a locomotive number from the highway

The clue in Sam’s Georgia State crossing photo was the four digits under the cab window. Number 7257 identifies a CM44AC, rebuilt from GE AC4400CW number 381. The long hood has room for a side walkway. Its flared radiator, low yellow nose and two three-axle trucks give the locomotive a different outline from a passenger car, even from above. The scale study pairs it with a ribbed boxcar. The boxcar and its paint are illustrative. [Photographs of 7257](https://rrpicturearchives.net/modelthumbs.aspx?Page=51&id=CSX&mid=1546) · [Wabtec on the CSX rebuilds](https://www.wabteccorp.com/newsroom/press-releases/wabtec-and-csx-extend-deal-to-modernize-over-200-locomotives) · [Model lab screenshot](log/ui/2026-11-21-cm44ac-model-lab.jpg)

The three lab selectors now name the vehicle you’re looking at. The bus is the 40-foot CNG variant, New Flyer Xcelsior XN40, with tanks on the roof and a 12.50 m length over the bumpers. The passenger train is the Stadler CQ400. Each selection has a shareable model-specific URL. [New Flyer dimensions](https://www.newflyer.com/site-content/uploads/2021/01/Xcelsior_CNG_Brochure.pdf) · [MARTA’s CQ400](https://itsmarta.com/newCQ400railcars.aspx)

### 2026-11-21 — How wide is the Connector beneath Georgia State?

City gives each side of the Downtown Connector a 14 m strip. On the county aerial, the striped lanes alone take about 24–25 m in each direction on both sides of the rail crossing. South of the MARTA deck, two northbound feeder lanes join a five-lane mainline. Treating both as painted centreline ribbons makes them overlap just where the traffic model needs distinct lanes. GDOT's nearest mainline record gives 253,000 vehicles a day in 2024 and a calculated 237,000 in 2025, counted across both directions. The dated aerial sections, ramp records and separate source of the lane count give M2b a way to check its lane geometry before animating traffic. [Two aerial cross-sections](log/2026-11-21-connector-footprint.png) · [Measurements and traffic records](connector-road-footprint.md)

## 2026-11-21 — A boxcar found the freeway floor

At 2:12:49 p.m. Eastern in our November 20 replay, two illustrative freight locomotives pass beneath the scheduled Blue Line. In the first render, a boxcar tipped nose-down at the Connector. At the two ends of the mapped freight bridge, the bare-earth grid read 308.8 and 306.9 m NAVD88. Along the intact track on either bank it read about 314 m. A still image of the empty track had let that mistake slip by. [First crossing](log/ui/2026-11-21-freight-bank-before.jpg) · [Same instant with the corrected grade](log/ui/2026-11-21-freight-bank-after.jpg)

The City model now follows that grade across three rail-over-road crossings. The same rendered track carries both trucks of each locomotive and boxcar. Four Overture source segments trace 2,634 m of the Atlanta Terminal main, from the east edge through the Gulch to the north edge. The clock drives an illustrative loop of two locomotives and five boxcars. Its timing, consist and structural heights are schematic. At the Five Points east cut, a conflict with the MARTA terrain opening leaves too little supported freight track to animate.

With moving freight, the Galaxy A16 opening view averaged **51.32 fps** across three eight-second windows on low quality (52.67, 52.62 and 48.68 fps) at 384 × 692. The two highway carriageways still look narrow in these screenshots. The separate roadway study measures what to change. [Connector cross-sections](connector-road-footprint.md)

Checking the two decks from the highway side turned up one more collision. Two of the regularly spaced MARTA support columns crossed the freight loading envelope near the east board edge. We tested column positions against the mapped lower tracks and moved or skipped conflicting supports. In the rendered model, rays from the locomotive roof to the deck above now measure 1.07–1.16 m at ten points across the crossing. These are model clearances. [Locomotive under the MARTA deck](log/ui/2026-11-21-freight-under-marta.jpg)

## 2026-11-21 · The freight line that runs under Five Points

For an illustrative freight train in City, I traced one continuous freight route through the
board, starting from the bridges over the Downtown Connector by Georgia State. It's the CSXT
Atlanta Terminal Subdivision. It enters from Hulsey Yard and crosses the Connector. It shares the
Five Points east cut with MARTA, then dives under Five Points. It surfaces in the Gulch and leaves
at the north edge beside Norfolk Southern.

The shipped bake already holds it as four Overture segments. They join end to end, giving 2,630 m
with no gaps. Railroads report train counts at a dozen grade-separated FRA crossings along it, and
those land on the route in order: 6 trains a day east of Georgia State, 13 under downtown, 14 at
Ivan Allen Blvd. They are averages for different stretches, not one number for the route.

What surprised me is how much of it is hidden: four covered stretches add up to 736 m. A
branch that looked important on the map, the Circle Connection through the Gulch, has no
reported traffic at all. Its count is inferred.

The cover for this route comes from OSM and Overture tunnel tags. Unlike MARTA's cuts, I haven't
checked it against imagery yet.

![CSXT through the City board](log/rail/2026-11-21-freight-route.jpg)

## 2026-11-21 — Seven lanes under the Georgia State approach

The aerial put about 24–25 m between the inside and outside stripes of each carriageway. City had allowed 14 m for each mainline. We painted the two measured sections 153 m apart, joined their edges under the bridges and tapered the pavement back into the mapped roads over 60 m at each end. Seven inferred lane centres per direction now give the pavement markings and future traffic a common set of coordinates. The two northbound feeder lanes peel away from the through lanes at the south end of the comparison. [Aerial and lane evidence](connector-road-footprint.md) · [Before](log/ui/2026-11-21-connector-before.jpg) · [After at the same instant](log/ui/2026-11-21-connector-after.jpg)

From above, the crossing looked ready. From 2.2 m above the northbound pavement, the new stripes ran straight into a MARTA bridge column. We checked the footprint of each schematic support against the travel lanes and found six street lights still standing on the old shoulders inside the new roadway. Keeping the old 26 m spacing would have left 103 m between piers. Searching along the deck found two clear sites, including the median, and reduced the longest of those three spans to about 42 m. These are distances in the model. This view records the geometry before the traffic animation. [South taper and feeder](log/ui/2026-11-21-connector-south-taper.jpg) · [View from the highway](log/ui/2026-11-21-connector-road-view.jpg)

The low-quality opening view on a physical Galaxy A16 averaged **50.18 fps** across three consecutive eight-second foreground windows (52.42, 48.25 and 49.86 fps) at 384 × 692. Both quality tiers use the same lane coordinates, painted into the existing ground texture when City opens.

## 2026-11-21 · Live buses in City

City now shows real MARTA buses, only at the real present and tagged `live`. They come from the
same 30 s cached feed the Map uses, through one shared `LiveBuses`. A new heartbeat runs outside
MapLibre's readiness, so City gets buses even when basemap tiles never load. It polls no more
often than before (once per 30 s; a fake-timer test checks this).

A sample of the live feed this evening explains the design:

- **Few buses are on the board.** Only 3–7 of about 150 fresh fixes fell inside it. Each new report
  is snapped once, through a spatial index; reports that can't be snapped (off the board, or away
  from a bus street) are cached by id and report time. That stops the frame loop re-snapping about
  144 rejected fixes every frame.
- **The first index accepted no fixes.** It used only the scoped terrain intervals. Ordinary
  at-grade streets come from `vd.roads`, and adding them accepted all three on-board fixes in
  Control's sample: route 49 on Courtland St NE at 18.0 m, route 20 on Decatur St SE at 2.7 m, and
  route A on MLK Jr Dr SW at 1.8 m. A test on the shipped data now fails without them.
- **Heights:** buses stand on the drawn surface. At-grade streets are painted onto the terrain,
  and street bridges use transport's exact tread sampler. An analytic deck I wrote first was off
  by up to 0.73 m at twisted abutments.
- **Crossings:** where a street passes under a bridge, the reported bearing picks the right level.
- **Glides:** a bus glides only along the same street, for under 150 m. A report that turned a
  corner is placed on its new street, never driven through a block.
- **Car traffic:** illustrative cars can ask `occupies()` to keep clear of buses, level by level.

In Orca at 7:55 pm in a drizzle, bus 4691 sat in its right-hand lane at a downtown intersection,
at 60 fps on the high tier.

Control's device and Orca gate ran on the PR build (5b16705):

- **Galaxy A16**, standalone bus build at the real present in drizzle: an average of 52.46 fps over
  three 8-second foreground windows (52.80, 52.42, 52.17) at 384 × 692.
- **Direct City entry in Orca:** one initial bus request, and two real buses drawn.
- **Timetable (time-shifted) City:** zero bus requests and zero buses.
- **Final street-glide fix (7670caf)**, on the A16 in drizzle: an average of 50.76 fps.

![A live MARTA bus in City at night](log/ui/2026-11-21-city-live-bus-night.jpg)

### 2026-11-21 — Four tracks between Pryor and Central

The freight track east of Five Points had almost disappeared in City. Near the middle of the opening, the passenger track drawn from the timetable geometry sits about 1.8 m from the mapped CSX centre. The two mapped centrelines are 5.4 m apart. Plotting all four ways also corrected the name of the block: Pryor Street to Shirley Clarke Franklin Boulevard, called Central Avenue in the bridge records. The Interline goes under cover about 10 m earlier than freight at the eastern end. A local four-track study recovered 102 m of drawable freight tread using the same City camera and clock. Its common bed is illustrative. The lidar resolves two banks around a trench but puts the CSX trace on a slope, where even a three-metre sideways shift changes the ground sample substantially. [Current City](log/rail/2026-11-21-east-trench-current.jpg) · [Mapped-track study](log/rail/2026-11-21-east-trench-mapped.jpg) · [Measurements and source dates](five-points-east-trench.md)

### 2026-11-21 — Cars follow the stripes below Georgia State

At 2:12:49 p.m. on the replay clock, the same scheduled Blue Line train and illustrative freight consist pass above both views of the Connector. The traffic prototype placed 92 illustrative road vehicles across the high-detail board and 40 on low. Five seconds later the vehicles had travelled about 90 m along their own lanes. The northbound feeder supplies the two outside positions at the crossing. The southbound option lane can continue or take I‑20. At the northern edge, one clipped tunnel way starts 43 m inside the board in the older road extract. Its scoped ground interval supplies the missing approach to the edge. A car can now disappear through that tunnel and resume on the same road without jumping to the neighbouring ramp. [High-detail crossing](log/ui/2026-11-21-connector-traffic-high-49.jpg) · [Five seconds later](log/ui/2026-11-21-connector-traffic-high-54.jpg) · [Low-detail crossing](log/ui/2026-11-21-connector-traffic-low-49.jpg) · [Traffic sources and integration](connector-traffic.md)

At road level, the same replay shows all three layers moving through the Georgia State crossing. The Blue Line is on the upper deck, freight is below it, and opposing streams of cars pass underneath. The measured road edges anchor the lane positions. The model uses the 2025 GDOT estimate of 237,000 vehicles a day across both directions, a typical hourly pattern from a different Atlanta counter and an illustrative speed of 18 m/s. At this instant City draws 92 road vehicles across the full high-tier board and 40 on low. The first A16 run with traffic and freight, before adding live buses, averaged **51.86 fps** at 384 × 692. [From the northbound lanes](log/ui/2026-11-21-connector-traffic-road-view.jpg) · [Traffic assumptions](connector-traffic.md)

The bridge approaches exposed a second problem. An arithmetic reconstruction of the road surface missed the rendered pavement by more than half a metre at 12 of 668 sample points. The worst error was 73 cm. One banked end of a deck twists relative to the other. The renderer divides that surface along a diagonal, and a vehicle using a different interpolation can visibly float. Buses and cars can now sample their own road's two rendered triangles. A vertical ray at each of the 668 points agreed to within a millimetre.

With live buses and illustrative traffic together, a real-time City opening in drizzle averaged **51.36 fps** on the A16 (51.50, 51.92 and 50.67 fps). The phone screenshot exposed a problem with the legend after dusk. Pale lettering on the daytime attribution panel was almost invisible, and the first-visit gesture hint sat on top of it. The attribution now uses the night palette and clears the hint. [A16 in drizzle](log/ui/2026-11-21-connector-traffic-a16.jpg)

### 2026-11-21 — The trains pick a side at Five Points

The ten scheduled Blue and Green shapes through the east cut trace almost the same line. The mapped route memberships put the five eastbound shapes on the southern rail and the five westbound shapes on the northern passenger rail. In the same-camera study a five-car test train could enter and leave either mouth with two full cars and half the middle car showing. Taking away one shape’s cut observation also took away the reconstructed bed. The supported freight tread fell from 106.23 m to 4.01 m and the locomotive stayed out of view. [Scheduled passenger](log/rail/2026-11-21-mapped-timetable.jpg) · [Illustrative freight](log/rail/2026-11-21-mapped-freight.jpg) · [Evidence and integration](five-points-east-trench.md#integration-and-verification)

The combined City build passed 133 tests. On the Galaxy A16 at 384 × 692 the same low-tier opening averaged **51.11 fps** in the daytime replay and **51.47 fps** at the real present in drizzle. Each run measured three eight-second foreground windows with the passenger, freight and Connector layers enabled. Regenerating the scene manifest changed two evidence strings naming the bridges. All 12 rail paths retained their geometry. [Passenger train between the two road bridges in City](log/ui/2026-11-21-five-points-mapped-city.jpg)

### 2026-11-21 — Cars on the downtown street grid

The first arterial bake matched 155 of 233 candidate road segments to FHWA’s 2024 highway inventory. Sixteen corridors passed the name, direction and geometry checks, including 21 drawn bridge runs. The renderer found 31 directed paths. It joins runs at unambiguous continuations and fades a trip at an interior endpoint where the evidence stops.

At 2:12:49 p.m. the high tier drew 42 arterial vehicles alongside 92 on the Connector. Low drew 17 and 40 respectively. At Decatur Street a white car approaches the bridge while the two freeway streams pass below it. Sampling 698 lane points on 34 primary and secondary bridge sections matched the deck triangles at every point. The hourly pattern comes from a separate freeway counter. Each car and its timing are illustrative. [Decatur Street bridge](log/ui/2026-11-21-decatur-arterial-bridge.jpg) · [Downtown streets](log/ui/2026-11-21-arterial-streets.jpg) · [Source and direction checks](arterials.md)

On the Galaxy A16 the combined opening averaged **52.29 fps** in daytime replay and **51.80 fps** at the real present in drizzle. Both runs used low tier at 384 × 692 and measured three eight-second foreground windows.

### 2026-11-21 — Tapping the train above the highway

At Georgia State, one tap on the upper viaduct opened the scheduled Blue Line to Indian Creek. A tap on the lower viaduct opened the illustrative freight loop. Both were visible at the same replay instant. The selector follows the drawn length of each car and trims it at the same portal planes as the renderer. The 24-pixel margin uses CSS pixels, so the phone’s lower render resolution keeps the same touch target. In the live scene, Route 55 bus 2360 showed the age of its MARTA report and identified the New Flyer Xcelsior XN40 body as illustrative. [Scheduled Blue Line](log/ui/2026-11-21-city-train-card.jpg) · [Live Route 49 bus on a later check](log/ui/2026-11-21-city-bus-card.jpg)

On the A16 the first card was readable over pale pavement but lost contrast against the freight deck in shadow. The card now uses the same light or dark surface as the attribution. The 44 × 44 px close control and view switch stayed accessible at 384 × 692 and 360 × 560. With arterial traffic and picking together, the low-tier opening averaged 47.39 fps over three foreground windows in live drizzle. [Blue Line card on the Galaxy A16](log/ui/2026-11-21-city-train-card-a16.jpg)

At 9:52 p.m. the Blue Line crossed the same viaduct with its windows lit. In the open card, the blue schedule label identifies the timetable and the violet model label identifies the illustrative consist. [Night crossing and train card](log/ui/2026-11-21-city-train-card-night.jpg)

## 2026-11-22 · Georgia State against Sam's three photographs

I put City's Georgia State beside three Instagram frames Sam found: @city_surreal's dusk approach,
@br3nn3nfoto's *Waning Winter* and @4cn.shon's *Fast Lanes*. I matched each with a pinned clock
and camera. The track plan, cover and three-level stack hold up:

- Freight runs 7.8–10 m above the Connector's floor, and MARTA 4.0–6.7 m above the freight.
- Freight and MARTA cross on separate parallel bridges 15–25 m apart. *Fast Lanes* only looks
  stacked because a telephoto lens compresses the distance.
- A moment of doubt about the westbound train's track turned out to be a trick of the oblique
  camera. Overheads confirm right-hand running, and a test now pins it.

Two things are wrong, and both are structures:

- **The Floyd building, the station's "Twin Towers", is drawn as a 25 m block.** The state calls
  it a 20-storey building. No published height in metres turned up, so any metre figure would be
  an estimate.
- **The station itself is missing.** The canopies aren't drawn, and the track under them is hidden.

The study recommends modelling those before refining track heights. Details:
[georgia-state-station-study.md](georgia-state-station-study.md)

![City's dusk approach at Georgia State](log/ui/georgia-state-study/2026-11-22-gss-dusk-approach.jpg)

### 2026-11-22 — City gets the front door

The downtown scene used to wait for the regional basemap style before it could show its loading message. City now paints that message first and creates the MapLibre map when someone opens Map. A bookmarked map coordinate still opens the regional view. Switching a 134° camera into Map and back kept its bearing, centre and 0.30 metres per pixel in Orca.

On the Galaxy A16, a fresh-origin visit to the previous build first painted text at 1.90 seconds and showed the city at 5.38 seconds. Two fresh origins on the new production build painted text at 0.78 and 0.38 seconds and showed the city at 4.92 and 2.85 seconds. These were local USB-served runs at the real clock in overcast weather. The new build averaged 52.00 and 50.80 fps across three eight-second foreground windows per visit. [Phone opening](log/ui/2026-11-22-city-default-a16.jpg) · [Desktop opening](log/ui/2026-11-22-city-default-desktop.jpg)

Using Wi-Fi on the A16, a screen recording of a returning visit to the public root showed downtown about 3.5 seconds after navigation.

Disabling only the City graphics context brought up the interactive regional map. Disabling both renderers revealed a shared dependency: MapLibre also needs WebGL. The fallback now draws the published MARTA rail shapes directly and labels seven stations. In Orca the labels cleared one another on both a 1446 × 876 desktop and a 360 × 560 phone viewport. Cancelling during either the timetable download or scene construction kept Map active after the late data arrived. [Rail overview with both graphics contexts unavailable](log/ui/2026-11-22-city-webgl-fallback.jpg)

### 2026-11-22 — Riding a Blue Line train from above

At 2:11:25 on the Friday timetable, a six-car eastbound Blue Line train fills the cut east of Five Points. Selecting it in the follow preview keeps the same trip in frame for the ride to Georgia State. At 2:12:02 the roof hides the whole consist. The card says “Under cover” while the streets move past, and by 2:12:32 the train has reappeared on the viaduct. In reduced motion the viewer decides when to recenter. [East cut](log/ui/2026-11-22-follow-east-cut.jpg) · [Under cover](log/ui/2026-11-22-follow-covered.jpg) · [Back in daylight](log/ui/2026-11-22-follow-viaduct.jpg) · [Replay the trip](blue-line-follow.md)

### 2026-11-22 — Making room for replay in portrait

At 384 × 692, tapping the middle of Now in a paused replay opened Map. The view switch intercepted all nine points we checked on Now and the left side of 1×. At 360 × 560, the icon-only switch still caught the edge of Now and part of the time slider. In the optional playback view, the switch now sits beside the time panel with an 8 px gap. Both groups stay within reach while following the night train. On a Galaxy A16, a rider could tap the Blue Line train, choose Follow train, then tap 1× to start the replay. [Galaxy A16](log/ui/2026-11-22-portrait-replay-a16.jpg) · [City at 384 × 692 in Orca](log/ui/2026-11-22-portrait-replay.jpg) · [Map at 360 × 560 in Orca](log/ui/2026-11-22-portrait-replay-map.jpg)

### 2026-11-22 — The roof that moved the station

Georgia State's platforms run under the 20-storey Floyd Building, so the station model needs the
building's openings to be in the right place. In imagery, the station's east end had looked like
a roof edge. Overlaying OSM on NAIP 2023 showed the error: the towers lean 10–25 m in aerial
photos, and their bases sit exactly on the OSM outline. Covered track had been running 10 m past
the building's real SE face.

The cover edges now come from the surveyed faces:
- 69 m open approach;
- 71 m under the canopies;
- 116 m under the building, down from 131 m.

A test walks all ten East Line paths in both directions and checks that each change of cover
lands within 1 m of the surveyed line.

The survey also found a lateral offset: the GTFS line runs 2.3 m north of the real track centre
through the station. That is half a track spacing, enough for a car to clip a platform. City will
ease its drawn line onto the surveyed axis inside the station. OSM also draws the platform edges
0.7 m from the rails, closer than half a car's width, so only the outer walls are taken from it.
[Survey](georgia-state-geometry.md)

![NAIP 2023 with OSM outlines: the old edge (red) sits past the SE face](log/ui/georgia-state-geometry/2026-11-22-floyd-se-face-naip.jpg)

![City at 14:12:31: the eastbound train leaves the building at the surveyed SE face](log/ui/georgia-state-geometry/2026-11-22-city-se-face-emerging.jpg)

### 2026-11-22 — The pair of towers above Georgia State

From the plaza, the Floyd Building has three window bays across the face of each tower. From the street corner, eight bays turn along the side. Both towers rise from the same low roof, with about 53 m of sky between them. In the old City frame, a single 25.2 m block occupied the whole footprint. In the integrated City preview, the train enters an 18 m model opening at the northeast edge of the base and passes beneath both towers. The twenty storeys are documented. The 78.4 m height is an unverified map tag, and the soffit is schematic. [Plaza before](log/ui/floyd/plaza-before.jpg) · [Plaza after](log/ui/floyd/plaza-after.jpg) · [Dusk approach](log/ui/floyd/dusk-after.jpg) · [Photographs, dimensions and camera comparisons](floyd-towers.md)

### 2026-11-22 — A train can enter Georgia State

In the old dusk view, six Blue Line cars headed for what looked like a solid office wall. A photograph taken on the platform gave us three details the aerial view couldn’t supply. The floor is red-brown brick, the boarding edge is pale, and recessed lights punctuate a low ceiling. From the opposite angle in Sam’s dusk photo, the same station reads as a warm rectangle above the viaduct. [Platform photograph by Gman197002](https://commons.wikimedia.org/wiki/File:MARTA_Georgia_State_Station.JPG) · [Before](log/ui/georgia-state-study/2026-11-22-gss-dusk-approach.jpg) · [After](log/ui/georgia-state-station/dusk-approach.jpg)

We brought the City track about two metres sideways onto the mapped passage and kept the timetable distances on their original vertices. That lets the train run along the brick platform, pass between the jambs and disappear behind the lit entrance bays. The opening uses the same track bed and ceiling height as the towers. The 12-metre view into each end and the lighting are artistic estimates. [Daylight arrival](log/ui/georgia-state-station/day-platform.jpg) · [Dusk entrance](log/ui/georgia-state-station/dusk-entrance.jpg)

On the physical Galaxy A16, the default low-tier opening averaged 51 fps. A moving dusk arrival averaged 60 fps in the closer station view, compared with 67 fps at the same camera on the previous release. Each measurement combines three foreground eight-second samples. [A16 at the station](log/ui/georgia-state-station/a16-dusk.jpg)

### 2026-11-22: Four tracks, two islands, and a timetable that won't say which track

Avondale is the second test case for the shared platform model. It has two island platforms and
four tracks:
- the Blue Line's two main tracks outside;
- two centre tracks between the islands, which lead to the yard.

The timetable says which platform a train calls at, since each island has its own GTFS stop id.
It never says which of that island's two tracks the train uses.

So the fixture keeps three things apart:
- the physical edges (tracks facing platforms);
- the scheduled platform;
- the track, which is a candidate set with a "usually the main" that is only inferred.

The Green Line turnbacks that OSM still maps on the centre tracks are absent from the current
feed and from MARTA's station page. They are kept as reported history, not as service.
[Layout and sources](avondale-layout.md)

### 2026-11-22 — Daylight on a night train

Sam wanted to see detail in a dark station while watching the same arrival. The place and weather widget now opens a scene preview with separate lighting and weather choices. A paused 8:41 pm Atlanta timetable frame stays at 8:41 pm while the user switches on daylight. The view keeps the same train positions. The widget labels the preview, and the report below it still describes the observed Atlanta weather when the clock is live. We checked City and Map, returning to automatic conditions and fitting the panel inside a 360 × 640 phone frame. [Night view](log/ui/scene-conditions/dusk.jpg) · [Same moment in daylight](log/ui/scene-conditions/daylight.jpg) · [Lighting chooser on the Galaxy A16](log/ui/scene-conditions/a16-lighting.jpg)

### 2026-11-22 — Which side faces the platform?

An eastbound Blue train at Georgia State has its south platform on the right. At Avondale the timetable can name the south island but still leave the door side open. From the main track the island is on the left. From the centre track it is on the right. City now models one physical slab with a boarding edge for each track it serves. At Georgia State the refactor reproduced all 2,664 triangles of the brick platforms, canopies, lit entrances and fittings. The timetable puts the eastbound train at the stop at 14:12:00 and gives it zero seconds of dwell. [Georgia State in Orca](log/ui/2026-11-22-platform-primitive.jpg) · [Platform model and schedule semantics](data-model.md#station-platforms-and-boarding-edges)

### 2026-11-22 — The stadium was in the data and missing from the scene

The downtown bake contains a Mercedes-Benz Stadium footprint about 300 m across. The camera showed an empty field. Its westernmost point is 5.5 m outside the terrain board, and the generic building renderer skips a foundation when even one sample falls outside. That changes the stadium modeling job. First give the part on the board a valid foundation, then add the eight roof petals. The Capitol and Westin are the first two skyline studies. [Stadium before](log/ui/downtown-landmarks/stadium-before.jpg) · [Six landmarks, references and camera notes](art-backlog.md#downtown-landmarks-from-the-train)

### 2026-11-22 — More room for downtown

City’s long source note crossed the whole bottom of the scene. We moved it into a 44 px info button in the lower-right corner. OpenStreetMap also gets a linked credit while downtown loads. The panel reads the mounted scene to say whether its terrain is measured and which traffic is illustrative. At 360 × 640, the button and open note both fit above the optional replay controls. [City at rest](log/ui/city-info/closed.jpg) · [Credits expanded](log/ui/city-info/open.jpg)

## 2026-11-22 — Finding the Westin inside its block

The old skyline gave all 125 metres of the Westin's hotel block the same 220-metre roof. The surprise was that the missing circle was already mapped separately. Its 39-metre glass drum sits on the west end of the seven-story podium, with a second, much smaller circle for the exterior elevator. Portman's park and oblique photographs showed where to put the dark Sun Dial band and where to let the neighbouring skyline break up the glass. The replacement takes two meshes. From the Gulch you can see the towers that the old slab hid. [Skyline before](log/ui/westin/gulch-before.jpg) · [Skyline after](log/ui/westin/gulch-after.jpg) · [Close night view](log/ui/westin/night-after.jpg) · [Source notes and camera poses](westin-peachtree-plaza.md)

### 2026-11-22 — What the Westin’s glass was reflecting

Sam spotted a second skyline stuck to the lower half of the hotel. We had copied a neighbouring tower’s reflection from a photograph into the window texture. The panes now share one silver finish, and the scene sun and camera supply the highlight. A broadcaster’s rooftop visit gave us a 113 ft mast to add above the Sun Dial. A night photo supplied the other detail we had missed in daylight, a row of amber-white lights around the crown. The mast shares the trim mesh and the lights share the window material, so the hotel still draws in two meshes. [Daylight](log/ui/westin/glass-day.jpg) · [The same view at night](log/ui/westin/glass-night.jpg) · [Reference notes](westin-peachtree-plaza.md)

### 2026-11-22 — Glass you can see by moving around it

The first silver finish on the Westin caught the sun, but next to the masonry towers it still looked like the same material. We kept the panes uniform and gave them something to reflect. A 128 × 64 panorama of nearby mapped walls takes 32 KiB before mipmaps. Orbit the hotel at the same afternoon time and the pale sky and darker rooflines slide across the shaft. At night the reflection cools and dims beneath the lit windows. The hotel still uses two meshes. [Before](log/ui/westin/glass-day.jpg) · [Same daylight camera](log/ui/westin/reflection-day.jpg) · [Around the corner](log/ui/westin/reflection-orbit.jpg)

### 2026-11-22 — Five metres hid a stadium

One corner of Mercedes-Benz Stadium extended 5.48 m beyond our terrain board. Losing the ground under that corner made the whole 300 m footprint disappear. Cutting the apron at the board produced a 46.78 m west face that we could bed into the measured ground. From across the Gulch the glass now sits between the silver folds of the shell. From above, the eight pale roof petals occupy only the middle of the much larger fixed roof. Each has its own overlap and cushion direction. [Gulch before](log/ui/stadium/gulch-before.jpg) · [Gulch after](log/ui/stadium/gulch-after.jpg) · [Roof and sources](mercedes-benz-stadium.md)

### 2026-11-22 — One curtain wall, three tints

We held the hotel, sunlight and camera fixed and changed one material colour. Silver, blue and bronze all picked up the same rooflines, while the adjacent masonry kept its own colour. The Westin uses silver. Future apartment towers can use the same glass with their own window spacing and interior lights. [Three matched Orca views](log/ui/westin/glass-tints.jpg)

### 2026-11-22 — The stadium looked long from above

Sam spotted an oblong roof in the City view. We checked its east–west span against its north–south span in Fulton County’s aerial. The ratio was about 1.12 in the photograph and 1.13 in the model. The part we had missed was the turn in the eave between each pair of main corners. Tracing those turns and the eight curved petals preserved the scale of the block. From the Gulch, the east glass now sits behind the silver folds, with a recessed entrance beneath it. [Roof in Orca](log/ui/stadium/refined-roof.jpg) · [East window](log/ui/stadium/refined-window.jpg) · [County aerial and architect’s photographs](mercedes-benz-stadium.md)

Sam also chose the public name **Sim Atlanta**. The city menu, About page and browser titles now use it.

### 2026-11-22 — Thirteen exhibit spaces under one map outline

The Congress Center appears in the bake as one 597 m footprint with one height. The floor plans put twelve numbered exhibit halls and the BC connector inside it, all within our board. From the tracks, the easiest way to read the campus is through its gaps. The railway passes between A and B and under their southern lobby; a 10,827 m² loading court runs between B and C. The new roof tiers follow the two original courtyard holes. Building C’s mapped footprint clears the west edge of the miniature by 10.9 m. [Across the tracks before](log/ui/congress-center/tracks-before.jpg) · [After](log/ui/congress-center/tracks-after.jpg) · [Daylight cameras and sources](georgia-world-congress-center.md)

### 2026-11-22: The gold dome, by the numbers

The Georgia State Capitol had been a 29 m beige extrusion. Seen from a Blue Line train, it was the
one downtown landmark that should catch the light, and it didn't.

The Historic American Buildings Survey drew the building in 1995–96: 52 public-domain sheets at
1:128. The dome section puts the top of Miss Freedom's torch at 259'-7" (79.1 m) above the lowest
grade, and the dome crown at 195'-9" (59.7 m).

One small trap: the height labels sit in the sheet's margin, not beside the features they mark.
Scaling the drawing put every label on a distinct feature. The 10.1 m rise from spring to crown
then matched a hemisphere almost exactly the size of the gold dome OSM had already mapped (19.8 m).

The model was placed from the footprint, not from aerial photos:
- the crossing of the cross plan lands 0.6 m from OSM's dome part, while the dome in the aerial
  imagery sits 15 m away;
- the portico faces Washington St, and a test fails if it's flipped;
- about 3,500 triangles in all.

At dusk the gilding is floodlit.

![The Capitol from the train side](log/ui/capitol/2026-11-22-capitol-train-after.jpg)

### 2026-11-22: A track bed fighting the floor

Sam saw the track bed under the Model Lab's CQ400 flicker at the default three-quarter view and
while orbiting. The ballast was a box whose top face sat exactly at y = 0, the same plane as the
ground disc, so the two surfaces z-fought for every pixel:
- the grey bed tore into stripes;
- the ink pass, which finds edges in the depth buffer, drew broken dashes along the sleepers.

Over four frames, nudging the camera 0.02° each time, 1,200 to 37,000 track-bed pixels changed
between consecutive frames. After the fix, about 120 did.

The fix moves the ballast top to 3 cm above the ground, still 2 cm below the sleepers, and sinks
its bottom below the ground. A test now fails if any track face lies within 2 cm of the ground
plane.

![Before: stripes where the ballast meets the ground. After: a solid bed](log/ui/model-lab/2026-11-22-railbed-zfight-before-after.jpg)

### 2026-11-22 — Walking to Georgia State

At 2:12:45 on the Friday timetable, two jacketed walkers pass one another on a sidewalk near Georgia State. Across town a helmeted rider pedals past a walker on the Westside Beltline Connector. The bake has nine pieces bearing that trail name, including a 242 m bridge. Three complete ground sections support seven illustrative walkers and seven cyclists. From the 390 px City opening, 103 visible walkers fit in a single draw. Zooming in reveals swinging arms, backpacks, handlebars and wheels. [Georgia State, the trail and the opening camera](log/ui/street-life/README.md)

### 2026-11-22 — Street figures on the inspection bench

The cyclists on the Westside Beltline Connector were only a few pixels tall in the opening view. Sam wanted to see what he was looking at. The Model Lab now holds the same cyclist and walker still while their limbs move through a full cycle. A test compares the lab model’s geometry, colours and local transforms with the City batches at four poses. On desktop, a fixed library separates the three vehicles from the two people and leaves the full canvas free for orbiting. At 390 × 844, the model stays visible above the controls while a grouped picker replaces the list. [Cyclist at quarter cycle](log/ui/model-lab/cyclist-library.jpg) · [Phone layout](log/ui/model-lab/cyclist-phone.jpg)

### 2026-11-22 — Whose backpack is that?

Pause the Model Lab walker mid-stride and select **Next look**. A mustard jacket and green daypack give way to a blue jacket with bare shoulders. On the cyclist, the same change trades an orange frame for a green one. Both figures keep their pose and camera. The Lab remembers a separate look for each figure while you switch between them. [Walker](log/ui/street-looks/walker-0.jpg) · [Next walker look](log/ui/street-looks/walker-1.jpg) · [Cyclist](log/ui/street-looks/cyclist-0.jpg) · [Next cyclist look](log/ui/street-looks/cyclist-1.jpg)

City assigns each illustrative traveller a stable choice from the same 64 looks. Skin, jacket, trousers, pack presence, pack colour and bicycle paint have independent draws. At 2:12:45 p.m. on the Friday timetable, four of the seven Westside Connector cyclists carried a bag and four frame colours appeared. At the 390 px opening, 103 distant walkers still took one draw and 4,120 triangles. A 1,536-byte colour texture lets a batch wear many outfits. The Lab and City share that palette and the models. A web rebuild and deployment pick up the change with the existing downtown bake. [Georgia State sidewalks](log/ui/street-looks/sidewalk.jpg) · [Connector trail](log/ui/street-looks/trail.jpg) · [Opening view](log/ui/street-looks/opening.jpg)

### 2026-11-22 — Grass beside a Connector cyclist

A local photograph of the Westside Beltline Connector showed long stretches of short turf between tufts. Our first attempt at the 36 m verge near Mangum Street looked like a row of dark pegs. Fourteen clumps in uneven groups read better beside a passing cyclist. Their feet stay on the ground while the tips bend up to 8.6 cm. On low quality the close view costs one draw and 181 triangles. From the matched overhead camera the grass costs zero draws. The study stays on this one ground section for inspection. [Before and after, motion and the trail photograph](log/ui/trail-planting/README.md)

### 2026-11-22 — Give the Connector its sidewalk

At walking height the first Mangum study put the cyclist beside what looked like one broad street. Looking back at Mangum in April 2026 Street View showed a planted strip with a curb ramp through it at each crossing. A north-up aerial put the concrete at about 2.9–3.3 m wide. City had used 2 m for the path and 11 m for each half of the boulevard. The revised 3.2 m concrete walk has transverse joints and the grass sits between the walk and traffic. Both sets of crosswalks still meet the trail. All 218 low-quality and 330 high-quality figures keep the same routes and poses. [Walking-height and overview comparisons with local photos](log/ui/trail-planting/path/README.md)

### 2026-11-22 — Two different drops at Mangum

With the little grass models gone, the pale sidewalk and green curb strip still separate the people from traffic. The ground north of the trail falls 4.0 m over 90 m toward the parking lot. Looking east along Ivan Allen reveals a different problem. The model follows bare earth down nearly 6 m in the last 10 m before its existing bridge deck, while an April 2026 photograph shows a smooth road onto the span. We kept the bridge geometry pending better height evidence. [Numbered City view, ground samples and west landing photograph](log/ui/mangum-ground/README.md)

### 2026-11-22 — Grady above the curve

From across the Connector, Grady used to look about as tall as its parking deck. Its 165 × 202 m footprint was right, but one 20.7 m extrusion hid the shape of the hospital. The lidar told the story in three steps. Both sets of wards reach roughly 376 m NAVD88, the inner setbacks reach 381 m, and the E-wing penthouse reaches 391 m. The ground underneath is around 304 m. From Jesse Hill, the street wall has a different rhythm again, with two roof pads above its pale facade and a curved glass lobby at the Gilmer end. Correll and the parking deck still have their own outlines. [Connector before](log/ui/downtown-landmarks/grady-before.jpg) · [Connector daylight](log/ui/grady/connector-day.jpg) · [Jesse Hill at dusk](log/ui/grady/jesse-dusk.jpg) · [Sources, dimensions and cameras](grady.md)

### 2026-11-22 — Two crowns beside the Westin

At the normal City opening, downtown’s second distinctive roof fits into about fourteen pixels between its crown centers. The old 191 Peachtree extrusion raised a whole block, entrance included, to 234.7 m. Mapped building parts place two square roof structures 39.5 m apart over a much narrower, recessed shaft. From the north, the granite piers lead up to two little open lanterns. At dusk a warm wash catches the stone and leaves the arched gaps dark. [Matched opening, daylight and dusk with the architectural photographs](log/ui/peachtree-191/README.md)

### 2026-11-22 — Which side of the stack?

The Corey Tower was already on the board. Its base clears the southern edge by 68.5 m, but City drew its whole 91.4 m height as a round office block. Lidar puts the shaft radius near 5.3 m at the foot and about 4 m at the rim. There’s one bright face. The sign company calls its 25 × 80 ft display north-facing. In the returns, the two edges point the panel about 40° east of north, straight into the curve. The Georgia State tracks swing from nearly edge-on west of the stack to a clear view of the letters on the eastern approach. Cross to the south and the tall white shaft is blank. [Connector daylight](log/ui/corey-tower/connector-day.jpg) · [Eastern tracks at dusk](log/ui/corey-tower/east-rail-dusk.jpg) · [Reverse view](log/ui/corey-tower/reverse-day.jpg) · [Photo references, dimensions and camera positions](corey-tower.md)

### 2026-11-22: A platform to check the train against

The Model Lab can now stop the CQ400 at an island or at two side platforms. Both layouts are built
from the same platform primitive City uses, at the car's own floor height, with a pale zone on the
platform beside each of the train's six door pairs.

The edge sits 75 mm from the car side, just inside the federal 3-inch level-boarding limit for
rapid rail. The panel reports the gap and the step, so a change to the car model that pushed a
door off its zone, or the body into the platform, would show at a glance. Tests fail on the same
conditions.

The layouts are illustrative. Only the 4.86 m side-platform track spacing comes from a surveyed
station (Georgia State). [Notes](model-lab-platforms.md)

![The CQ400 at an illustrative island platform](log/ui/model-lab/2026-11-22-platform-island-side.jpg)

### 2026-11-22 — Two garages on Decatur Street

From the Connector, the broad roof beside Grady belongs to Butler. The deck across Decatur, next to the Georgia State rail approach, is Pete Hackney. At street level, Hackney’s lighter concrete piers frame five rows of dark openings. Across the street, Butler has wider-spaced floor bands and a storefront on Jesse Hill. Look down from the tracks and two ramp slots cut through Hackney’s roof while Butler’s pale parking surface stretches almost a block. The first deck models added 17,480 submitted triangles at the City opening and held at 141 draws. [Labeled view from the board edge](log/ui/parking-decks/edge-key.jpg) · [On Decatur before](log/ui/parking-decks/decatur-before.jpg) · [On Decatur after](log/ui/parking-decks/decatur-after.jpg) · [Photographs, measurements and cameras](parking-decks.md)

### 2026-11-22 — A roof to stand on

The first cars on Butler looked half-buried from across the Connector. At roof level the reason was visible. The body floated 13 cm above the pavement, and the whole car stood only 1.06 m tall. The parking decks now use the moving sedan’s 32 cm sill and 1.42 m roof. A flat patch on each of four tires meets the concrete. Step outside Butler’s 1.10 m parapet and the wheels disappear behind it while the upper glass still shows. All 174 parked cars fit in the existing building draw. With the finished decks, the City opening submits 2.26% more triangles than the two original extrusions and stays at 141 draws. [Old stance](log/ui/parking-decks/cars-close-before.jpg) · [Same aisle with tires](log/ui/parking-decks/cars-close-after.jpg) · [From outside the parapet](log/ui/parking-decks/cars-parapet-after.jpg) · [Connector view](log/ui/parking-decks/connector-after.jpg)

### 2026-11-22 — The arena roof turns across the block

From the station, the old State Farm Arena looked like an extension of The CTR. The aerial showed why the buildings should read differently. The arena’s silver roof runs diagonally across its 156 m footprint, leaving pale lower roofs at the corners. The model gives it the shallow curved span, a glazed station-side elevation and the structural ATLANTA letters. Across the plaza, a row of deep windows breaks up the masonry. The heights between the mapped base and roof are estimates from exterior photographs. [Matched City views and sources](log/ui/state-farm-arena/README.md)

### 2026-11-22 — What fits in a phone opening?

At 2:12:45 p.m. on the Friday timetable, a MARTA train rounds the curve southeast of Georgia State. In the downtown overview I can pick out the skyline and the edge of the board, but I lose the train. At 0.60 metres per pixel the light car roofs stand out on the outside curve. At 2:20 p.m. the track is empty. It still leads the eye from the Connector to the station beneath the Floyd towers, with a parking deck alongside it. I’d try this camera for a railway-first portrait opening. Sam is choosing between the two views. [During the scheduled passage](log/ui/phone-opening/passing.jpg) · [Between trains](log/ui/phone-opening/between.jpg)

Both pairs were captured in Orca at 390 × 844 CSS pixels on the low tier, on the build with the Butler and Pete Hackney decks. The November 20, 2026 clock is paused at the same local time within each pair. The overview uses the ordinary opening at (−40, −260), bearing 28°, tilt 57°, 2.53 metres per pixel. The station camera uses (467, 407), bearing 289°, tilt 72°. These are desktop browser captures at phone dimensions.

### 2026-11-22 — Looking through Breuer’s concrete

At Atlanta Central Library the revealing detail was a patch of sky high in the Forsyth Street wall. It belongs to the fifth-floor terrace. The mapped 60.5 m street face gave us a scale for the renovation photograph, and the state survey explained the two upper floors that recede behind the big concrete facade. The model opens the slot into the terrace, recesses the glass at the entrance and adds the rooflight visible from above. The library reads best from Margaret Mitchell Square, where the nearby towers leave the front in view. [Two sides of the library, sources and estimates](log/ui/central-library/README.md)

### 2026-11-22 — Two sides of Piedmont Avenue

Stand at the Grady parking deck on Armstrong and you see metal screens two floors tall behind the concrete piers. Cross to Georgia State’s M Deck and the floor edges make long pale slots around a glazed corner. The roof returns put the Grady parking surface about 28 m above its low edge and M’s about 22 m. City had the taller garage on the opposite side. The aerial shows Piedmont busy and M mostly empty. We put 26 parked sedans on one and six on the other. Together they add 0.53% to the opening’s submitted triangles and keep its 141 draws. [Across Piedmont before](log/ui/campus-decks/piedmont-before.jpg) · [Across Piedmont after](log/ui/campus-decks/piedmont-after.jpg) · [Street photographs, lidar elevations and cameras](campus-decks.md)

### 2026-11-22 — Three roofs share one entrance on Gilmer

Georgia State gives drivers one address for S, K and N. A look down from Jesse Hill finds three separate steel frames. On S the two sides of the parking roof slope away from each other. On K and N the high point is in the middle, where a driver can look down into the lower ramps on opposite corners. In the lidar those drops measure about 2.6 and 2.7 m. At roof level on N, the tires follow the grade while the next row of cars rises into view. Sixteen parked cars and three steel frames add 0.60% to the City opening’s submitted triangles at the same 145 draws. [Three roofs before](log/ui/gsu-steel-decks/roofs-before.jpg) · [After](log/ui/gsu-steel-decks/roofs-after.jpg) · [From a sloping aisle](log/ui/gsu-steel-decks/slope.jpg) · [Photographs, lidar and City cameras](gsu-steel-decks.md)

### 2026-11-22 — The steps above Truist Plaza

The old extrusion carried the entrance arms to the roof. Portman’s photographs put them at the plaza, below a square glass shaft whose projecting office bays end at different heights. The Council’s measurements separate the 264.3 m architectural top from the 275 m tip. At dusk the model picks out the lips of the stepped glass crown. [Matched City openings, both approaches and source photographs](log/ui/truist-plaza/README.md)

### 2026-11-22 — Four missing pieces of the Georgia-Pacific skyline

The bake put a 50 m block at 133 Peachtree and a 207 m sliver against its north wall. The stepped tower was hiding in four mapped upper building parts. Across one row of lidar samples its terraces rise from 386 to 430 to 474 m above sea level, then reach a narrow shoulder below the main roof at 530 m. From the southeast the pink granite steps read across the window rows. Swing around to the east and the dark slots between the blades come into view. The north footprint survives as a low volume whose precise roof height is still uncertain. [Matched City cameras, source photos and repeatable lidar probes](log/ui/georgia-pacific/README.md)

### 2026-11-22 — Two ends of the Flatiron

From Luckie Street the Flatiron is one window wide. From Woodruff Park you can follow five projecting stacks of windows along Peachtree to the glass that wraps around Poplar. Both ends were already in the City footprint, down to the 4.37 m face at the tip. The old horizontal office bands made them hard to tell apart. The new model picks out the two-story entrance and the heavy cornice below the two-story cap. The measured roof sits about 44 m above the low sidewalk. At night the street lamps pick out the base, as they do in the park’s 2017 photograph. [Woodruff Park before](log/ui/flatiron/facade-before.jpg) · [After](log/ui/flatiron/facade-after.jpg) · [Same camera after dark](log/ui/flatiron/woodruff-night-after.jpg) · [Street photographs, measurements and cameras](log/ui/flatiron/README.md)

### 2026-11-22 — Light on the Georgia-Pacific terraces

From the Jackson Street Bridge the Georgia-Pacific Tower reads as two broad white faces with a dark grille between them. Our first night model showed six amber lines. Sam’s dusk photograph put the brightest patches at the terrace edges, where the light begins its climb up the stone. The revised model brings back the grille’s horizontal bars and gives the short crown its own pool of light. At full night the opening adds 2,656 submitted triangles on the existing draw calls. [Jackson Street photograph beside both models](log/ui/georgia-pacific/uplighting/reference-and-model.jpg) · [Day, dusk and full-night comparisons](log/ui/georgia-pacific/uplighting/README.md)

### 2026-11-22 — Where the Flatiron catches the light

The shadow across the Flatiron’s upper stories runs straight across five projecting window bays. Two stories higher, the parapet follows each bay out and back. That difference was easy to miss in our first model. A park photograph and Sam’s street details also showed how much pale stone sits between the paired sashes. The revised model sets the glass about 20 cm behind the jambs, a depth estimated from those photographs. From across Peachtree, morning sun catches the round entrance columns a full metre in front of the dark glazing. The park frame gains 1.70% in submitted triangles at the same 65 draws. [Photograph and matched City views](log/ui/flatiron-relief/comparison.jpg) · [Street detail](log/ui/flatiron-relief/street-revised.jpg) · [Sources, dimensions and night comparison](log/ui/flatiron-relief/README.md)

### 2026-11-22: Measuring the viaduct instead of guessing it

The first extension east of the board runs 512 m along the MARTA viaduct to King Memorial. We had
no published deck heights, so the plan was to draw ground only and leave the guideway as an
unknown.

Then the USGS lidar turned out to be the same April 2019 flight as our terrain model: its ground
returns match the bare-earth grid to a 1 cm median. Its returns off the top of the structure give
the guideway itself, in 5 m steps:
- 316 m beside the Floyd Building;
- 15.5 m above the Downtown Connector's lanes;
- a 325.5 m crest over the CSX yard;
- under King Memorial's roof, where the lidar can't see the deck and the study says so.

The measurement also showed our old 7 m placeholder running up to 3.9 m low east of the Connector.

The new ground strip shares the downtown grid's edge column node for node. It costs 9.9 KB
gzipped, against 1.44 MB for all of downtown.
[Study](king-memorial-corridor.md)

![Guideway, roof and ground along the corridor](log/ui/king-memorial/profile.svg)

### 2026-11-22 — Six shop doors across from Woodruff Park

Five narrow footprints on Peachtree contain six street elevations. The giveaway is at Poplar, where the white shop turns the corner but its neighbor’s four red arches stop at a higher, darker cornice. A 2025 leasing plan puts two doors inside that single baked lot. Down the row, a shop with two tall arches faces the same park as a shop with a black canvas awning and two broad bands of glass. The model gives all six recessed glass in the existing building draw. At the daylight opening that adds 5,972 submitted triangles, about 0.27%. [Full block before and after](log/ui/woodruff-shopfronts/row-day.jpg) · [Wider park view](log/ui/woodruff-shopfronts/district-day.jpg) · [Night, sources and camera settings](log/ui/woodruff-shopfronts/README.md)

### 2026-11-22 — The narrow tower on Forsyth

The Healey parcel already had the right sixteen stories. City had given them to the low roofs behind the tower, too. The Forsyth edge measures 62.56 m long, but the tall slab runs only about 19 m back from the street. Its roof sits around 385.2 m above sea level. The rotunda roof behind it sits around 332.9 m. With that space open again, the Woodruff Park view picks out the narrow masonry tower, ten paired bays and the lift house with two stacks rising between the lower buildings. From below, the stonework continues above the straight window heads in a row of shallow carved arches. Small brackets cast separate shadows beneath the larger coping. [Photographs and matched cornice views](log/ui/healey/cornice-comparison.jpg) · [Photograph and matched models](log/ui/healey/comparison.jpg) · [Street views, point-cloud measurements and night comparison](log/ui/healey/README.md)

### 2026-11-22 — A second piece of Atlanta’s board

East of the Connector the old walnut edge cut across Decatur Street. The opt-in King Memorial board opens 360 m of that wall and carries the street onto another 800 m of measured ground. All 73 edge heights agree, even on the low-detail mesh. Downtown visitors fetched zero east data files at opening on either tier. Crossing the edge fetched 86,963 bytes of static terrain and neighborhood context. South of the station, the 2019 survey predates Marchon. An October 2023 aerial and November 2025 street photograph place five stories of apartments and street-level shops on the former parking lot. Two separate OSM ways had to be joined to recover the main building outline. [Before](log/ui/king-memorial-board/before.jpg) · [After](log/ui/king-memorial-board/after.jpg) · [Marchon aerial and City comparison](log/ui/king-memorial-board/marchon-comparison.jpg) · [Evidence, limits and cameras](log/ui/king-memorial-board/README.md)

### 2026-11-22: Replacing the 7 m placeholder with the measured viaduct

City had hung the viaduct east of Georgia State from a guess: 7 m above the ground at the station
face and at the Connector's east bank, then flat beyond. The lidar profile showed the guess was
nearly right at the station, 0.8 m low over the Connector, and 3.9 m low by the board edge, where
the real structure keeps climbing over the CSX yard.

Eight measured anchors now replace the guess, and they fit the 5 m lidar profile within 0.25 m.
They carry absolute NAVD88 heights rather than "metres above the ground here", because the ground
under a viaduct can drop 10 m in a few metres across the Connector.

![Before / after: the Connector (top) and the board edge (bottom)](log/ui/king-memorial/measured-anchors-before-after.jpg)

### 2026-11-22 — Around the corner at Marchon

From Grant Street, Marchon reads as apartments over shops. Around the corner on Oakland Avenue, the nearest four-story wing meets the sidewalk with paired windows in dark masonry. The March 2025 street photograph gave City a second ground-floor treatment for the same building family. Three mapped apartment masses now share one facade layout, with palette, balcony spacing and ground-floor use chosen for each elevation. The five-story courtyard block and both four-story wings keep their recorded floor counts. City can reuse this style for identified four-to-six-story apartments and add another when a nearby example calls for one. In the matched desktop view, City gained 13,856 triangles and stayed at 67 draw calls. [Matched Oakland view before](log/ui/king-memorial-board/oakland-before.jpg) · [After](log/ui/king-memorial-board/oakland-after.jpg) · [Street photograph, courtyard evidence and camera](log/ui/king-memorial-board/README.md#marchon-from-oakland-avenue)

### 2026-11-22 — Parked cars on the Marchon roof

The rail-side rectangle at Marchon had picked up the same rooftop equipment as the apartments next door. The October 2023 aerial shows parking stripes and a driving aisle there. The turquoise shape farther south is a roughly 115 m² pool with a short bend at one end. City now shows seven illustrative cars on the garage and the traced waterline in its own courtyard. The completed-building obliques hide the deck behind the residential wrap, so the parking surface gets a schematic 3 m lift to 11 m above its foundation. The tires, stripes and parapet take their elevation from that same surface. [Matched rail-side before](log/ui/king-memorial-board/parking-before.jpg) · [After](log/ui/king-memorial-board/parking-after.jpg) · [Overhead](log/ui/king-memorial-board/parking-overhead.jpg) · [Aerial and height evidence](log/ui/king-memorial-board/README.md#garage-roof-and-courtyard-pool)

### 2026-11-22 — One tower above Five Points

Two Peachtree had a twin in City. Across a 63.4 m shared edge, the 2018 laser survey drops from a 484 m roof elevation to two station-side roofs at 328 and 330 m. What looked like a second skyscraper in the bake was a few metres of building above Broad Street. The 1966 tower now rises alone, with its silver ribs, dark mechanical belt and a recessed rooftop plant court. The neighboring seven-story building at 14 Marietta keeps its own footprint. The daylight opening gained four draw calls. [Matched opening and station comparison](log/ui/two-peachtree/comparison.jpg) · [Measured heights, dated photographs and night views](log/ui/two-peachtree/README.md)

### 2026-11-22 — A square of Sweet Auburn

The ground north of King Memorial extends for 800 m through Edgewood and Auburn avenues to Irwin Street. At its southwest corner three separate bakes meet at 305.4 m NAVD88. Keeping each of the 321 distinct shared samples on both rendering tiers let the walnut edge open in two directions. The King strip can still stand on its own. The second preview brings in 179 building footprints and 693 road and path runs for 56,809 compressed bytes of data on approach. From Hilliard, the March 2025 photographs explain the change in building type along Edgewood: shop windows at the street, a brick loft conversion behind them. [Seam and corner views](log/ui/sweet-auburn/joins.jpg) · [Street-eye view](log/ui/sweet-auburn/edgewood-street-eye.jpg) · [Aerial, photographs and integration notes](log/ui/sweet-auburn/README.md)

### 2026-11-22 — The two faces of Centennial Tower

From the Gulch, 101 Marietta looks like a flat-roofed glass tower with a silver V folded into its face. The other long wall has a second V, and the two spans differ by nearly 13 m. The 2018 lidar puts the roof deck at 457.8 m NAVD88, about 135 m above the sidewalk. That brought the 164 m generic tower down into the surrounding skyline. A night photograph from Centennial Olympic Park supplied the warm red fins and pale roof edge. The daylight opening gained six draw calls and 16,232 triangles. [Opening and Gulch comparison](log/ui/centennial-tower/comparison.jpg) · [Park and rail views, night photographs and survey notes](log/ui/centennial-tower/README.md)

### 2026-11-22: The first train to leave the board

At 2:01:01 p.m. on the Friday timetable, the 1:50 Blue Line train to Indian Creek crosses x = 1000,
the edge City had stopped at since the first downtown diorama. It keeps going on the measured
viaduct, past the Hulsey yard tracks, and stops under King Memorial's canopy at 2:02.

Only the roof under the canopy is measured; the deck and platform heights there are estimated, and
the study says so. The follow camera stays with the train across the seam.

![The Blue Line crossing into the King Memorial area](log/ui/king-memorial/city-seam-140101.jpg)

### 2026-11-22 · Three porches on Irwin Street

Sweet Auburn had 32 mapped house footprints. Three on the south side of Irwin Street shared a raised porch, but the November 2024 street photographs showed three different rooflines. One porch fits beneath a gable with a small paired attic window, another sits under a broad shed roof, and the third has a hipped roof and a low red dormer. We matched their order and spacing to the October 2023 aerial before replacing their 8 m fallback envelopes. The middle lot explained a visual error on the first pass. Its street edge reaches 2.07 m above the level City uses for the building foundation, enough to bury part of a porch drawn from the rear grade. The final porch clears the drawn ground on both terrain quality settings. The opt-in block now has three readable fronts and twelve inspectable elevations. Side and rear openings remain illustrative. [Matched street and City views](log/ui/irwin-houses/comparison.jpg) · [Elevation sheet](log/ui/irwin-houses/elevations.jpg) · [Sources and footprint register](log/ui/irwin-houses/README.md)

### 2026-11-22 — The mast over Civic Center

On the northbound trip toward Civic Center, Twelve Centennial Park reads as stacked balconies. From the North Avenue bridge, the narrow mast stands out against Truist. The 2018 survey put the broad apartment roof at 429.2 m NAVD88, the pointed crown at 445.1 m and the east strip of podium at just 314.6 m. One 150 m extrusion had lifted all three surfaces together. City now draws the individual balcony bows and keeps the adjoining hotel separate. [Opening and Ivan Allen comparison](log/ui/twelve-centennial/comparison.jpg) · [Civic Center, night photographs and measured elevations](log/ui/twelve-centennial/README.md)

### 2026-11-22 — Looking up from Woodruff Park

The baked height at 100 Peachtree was already within about a metre of the laser survey. What gave the tower away from the park was the shape of its frame. Deep horizontal girders cross the dark glass, the columns continue past the recessed lobby, and the crown carries two 174-foot displays facing opposite streets. The historic Equitable letters appear in the earlier park photograph. The new model uses the blue Georgia’s Own treatment documented after the 2018–19 sign installation. A fixed pattern of illuminated offices and a shared sign texture add eight draw calls at the daylight opening. [Opening and park-level comparison](log/ui/100-peachtree/comparison.jpg) · [Survey, sources and night views](log/ui/100-peachtree/README.md)

### 2026-11-22 · Recovering a tower on Auburn Avenue

At 375 Auburn Avenue a missing height had turned a fourteen-story apartment tower into an 8 m block. The April 2019 lidar held 1,940 building-class returns inside the footprint. Their median put the main roof at 343.05 m NAVD88, with two distinct rooftop masses another 3.07 m and 5.69 m above it. From the street the surprise was how little glass shows on the end facing Auburn. A narrow stack of windows cuts a broad pale wall. Walking east brings the long grid of concrete and apartment windows into view. The two City terrain meshes now place both roof wings at the measured elevation and leave the entrance court open. [City and street comparison](log/ui/wheat-street-towers/comparison.jpg) · [Photographs and measurements](log/ui/wheat-street-towers/README.md)

## 2026-11-22 — The missing hotel behind Marquis One and Two

The downtown map gave the Marriott Marquis a three-story footprint. Its ballroom roof was present, but the guest-room tower was missing from the skyline. The 2018 lidar resolves an 85 × 32 m upper roof at 466.9 m NAVD88. Close to the podium the hotel swells another 18–19 m on each broad side to enclose the atrium. Look in from Courtland to see that curve, then around to Baker to see the long run of pale concrete fins. The two office towers still frame the separate entrance terrace. [Daylight before](log/ui/marriott-marquis/courtland-day-before.jpg) · [Daylight after](log/ui/marriott-marquis/courtland-day-after.jpg) · [Baker at dusk](log/ui/marriott-marquis/baker-dusk-after.jpg) · [Photographs, dimensions and camera settings](log/ui/marriott-marquis/)

## 2026-11-22 — 34 Peachtree from Woodruff Park

The aluminum spandrels on the former National Bank of Georgia tower catch more light than its windows. From Woodruff Park they make a stack of blue-gray bands. Around the Walton corner a single bronze-gray strip interrupts them from the lobby to the crown. The surprise is on top. The pale crown hides a roughly 7 m-deep equipment well at the street corner, while the surveyed penthouse rises another 10 m on the southwest half. [Woodruff daylight before](log/ui/34-peachtree/woodruff-day-before.jpg) · [Daylight after](log/ui/34-peachtree/woodruff-day-after.jpg) · [Walton at dusk](log/ui/34-peachtree/walton-dusk-after.jpg) · [Photo references, measurements and cameras](log/ui/34-peachtree/)

## 2026-11-22 — The parking deck that borrowed a skyscraper’s height

The eight-level garage against the south wall of 191 Peachtree was rendering as a 198.3 m glass tower. Of 2,593 USGS lidar returns in its footprint, the median was 351.2 m NAVD88. All 216 returns above 370 m fell within a 2.4 m strip next to the tower. The City foundation sits at 319.6 m, so the replacement puts the parking surface 31.6 m above it. Two distinct structures now read against one another in the skyline. The aerial shows short rows of parked cars on the open roof and the approach from the east shows a pale screen of vertical openings. The shared garage model draws both in the existing building batch. The number of parked cars, rooftop housing dimensions and bay spacing are illustrative. The source footprint and the tower retain their own identities. [Day before](log/ui/191-garage/day-before.jpg) · [Day after](log/ui/191-garage/day-after.jpg) · [Night before](log/ui/191-garage/night-before.jpg) · [Night after](log/ui/191-garage/night-after.jpg) · [Aerial](https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/export?bbox=-9393942.6551,3996373.4201,-9393782.6551,3996513.4201&bboxSR=3857&imageSR=3857&size=850,740&format=jpg&f=image) · [Street approach](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=33.7585765,-84.3859105&heading=280.12&pitch=8&fov=88) · [USGS 2018 Georgia point cloud](https://s3-us-west-2.amazonaws.com/usgs-lidar-public/GA_Statewide_B2_2018/ept.json)

### 2026-11-22 — Two church silhouettes on Auburn Avenue

From Auburn and Jackson, Ebenezer's paired brick towers and projecting neon sign identify the historic sanctuary long before its name is legible. At the other end of the Sweet Auburn board, Big Bethel's spire reaches 336.84 m NAVD88 in the 2019 lidar. All five returns in the tip sample fell outside the building class. A building-only pass would have lost the very part of the church you can see from blocks away. The two facades now follow their photographed street elevations. After dark, the pale Ebenezer sign picks out the entrance and Big Bethel's blue lettering sits above its warmly lit stone tower. The intensity and hours are illustrative. [Before and after](log/ui/sweet-auburn-churches/comparison.jpg) · [Day and night](log/ui/sweet-auburn-churches/night.jpg) · [Sources, survey and camera poses](log/ui/sweet-auburn-churches/README.md)

### 2026-11-22 — Four office towers, two rooflines

Look across the Peachtree Center promenade and the concrete fins line up, but the roofs step in different directions. North and South put their taller slabs along the courtyard. Harris and International put theirs between two lower wings. In 37,179 returns from the 2018 laser survey, the raised rims of the first pair reach about 417.7 m NAVD88 and the second pair reaches 431.5 m. Even the floor counts tell two stories. The district survey gives North and South 27 stories apiece, while the lender describes two 24-story office buildings and accounts for part of their ground floors in the mall. City now fits the panel rhythm to each pair and lets the survey set its silhouette. [Daylight before](log/ui/peachtree-center/promenade-day-before.jpg) · [Daylight after](log/ui/peachtree-center/promenade-day-after.jpg) · [Full night](log/ui/peachtree-center/baker-night-after.jpg) · [Photographs, footprint register and camera settings](log/ui/peachtree-center/README.md)

## 2026-11-22 — Polaris rises over the Hyatt again

One 8 m map extrusion had swallowed three generations of hotel buildings. The 2018 lidar separates the original Hyatt’s balcony wings from the rectangular International Tower and the bronze Radius drum. Above the central skylights the returns trace a 27.6 m saucer. Its blue dome reaches 417.2 m NAVD88, nearly 23 m above the atrium roof. From Baker Street it clears the surrounding roofs just far enough for its blue rings to show up at night. [Daylight before](log/ui/hyatt-polaris/baker-day-before.jpg) · [Daylight after](log/ui/hyatt-polaris/baker-day-after.jpg) · [Polaris at night](log/ui/hyatt-polaris/baker-night-after.jpg) · [Reference photographs, dimensions and cameras](log/ui/hyatt-polaris/)

## 2026-11-22 — Two roofs at the head of Woodruff Park

From the streetcar tracks, the Candler Building’s pale marble shaft ends in a row of arches and a deep, bracketed cornice. From the park, the narrow light court between its wings is almost as distinctive. The map had filled much of that view with a 65.4 m extrusion for the two-story building next door. Its median roof return is just 10 m above the street. The March 2025 photograph gives that shop a name at the curb, Rising Roll at 113 Peachtree, and three green-framed openings below its five upper windows. [Park before](log/ui/candler-hotel/park-day-before.jpg) · [Park after](log/ui/candler-hotel/park-day-after.jpg) · [Night](log/ui/candler-hotel/park-night-after.jpg) · [Photographs, independent measurements and cameras](log/ui/candler-hotel/)

### 2026-11-22 — Recovering the Odd Fellows tower at Bell Street

City had drawn the Odd Fellows office tower and its auditorium as a single low silhouette on Auburn Avenue. The surprise was in the names. The footprint labelled “Odd Fellows Hall” contains the six-story tower at Bell Street. Its Auburn-side roof measures 320.02 m NAVD88, over 17 m above the old City roof. Walk west and the storefront roof falls to 304.07 m, with the auditorium ridge tucked nearly 6 m higher behind it. The two mapped outlines now carry those roof changes and their own street fronts, from the tower's terracotta diamonds to the auditorium's projecting awning. [Before and after](log/ui/odd-fellows/comparison.jpg) · [At night](log/ui/odd-fellows/night.jpg) · [Measurements and photographs](log/ui/odd-fellows/README.md)

### 2026-11-22 — The leaning glass wall at Georgia Power

At the eastern edge of the board, a 100.2 m extrusion stood where Georgia Power’s low annex belongs. Its neighbor, the 24-story headquarters, had inherited the 11.7 m height of its curved base. The 2018 laser survey separated the three roofs at 301.7, 306.1 and 395.0 m NAVD88. The step on the south face came from a different source. Each floor projects 15 inches beyond the one below it, shading the glass. In City you can now look along the silver tubes from the southwest, then turn the corner to see the flat glass, low annex and brick section at the edge of the board. [Daylight before](log/ui/georgia-power/south-day-before.jpg) · [Daylight after](log/ui/georgia-power/south-day-after.jpg) · [Full night](log/ui/georgia-power/south-night-after.jpg) · [Survey, photographs and cameras](log/ui/georgia-power/README.md)

## November 22, 2026 — An evening walking from Five Points to Auburn Avenue

[Open the evening gallery](log/ui/evening-build/index.html) to revisit 16 locations and groups of buildings. At 191 Peachtree the parking garage had borrowed the height of its neighbor. At Georgia Power the error ran both ways. The source gave the big curved footprint only 11.7 metres of height and assigned 100.2 metres to the small east annex. The lidar separated the office roof, podium and annex at 395.0, 306.1 and 301.7 m NAVD88. Putting the tall mass back in the correct place changed the skyline before any glass was drawn. Around the Peachtree Center promenade the opposite lesson held. The four offices really do share one panel system, and their two mirrored plans give them different silhouettes.

East of downtown, a scheduled train can now carry the camera into King Memorial without a manual pan. The timetable gives the train the same arrival and departure time, so the captured sequence shows it reach the platform and continue. The station lamps, porch-front houses on Irwin and two Auburn Avenue church signs make different parts of the same journey legible at night and at street level. The extended board remains a preview. [King Memorial approach, stop and departure](log/ui/king-memorial/city-station-approach-stop-depart.jpg) · [Auburn Avenue at night](log/ui/sweet-auburn-churches/night.jpg)

## 2026-11-22 — Above the old Terminal Station tracks

On the Russell Building’s rail side, the office windows cross each floor in long rows. At night they pick out the tower against the parkway lights. On the opposite side, a curved white pavilion sits below those bands, only about 15 m above the plaza. Both sat inside one 116.7 m extrusion. The 14,991 lidar returns separated the pavilion roof near 339 m NAVD88 from the tower roof at 426.5 m and its recessed end terraces at 421.8 m. [From the tracks](log/ui/russell-building/tracks-day-after.jpg) · [Plaza side at dusk](log/ui/russell-building/spring-dusk-after.jpg) · [Reference photographs and cameras](log/ui/russell-building/)

### 2026-11-22 — Three hotel wings above Courtland Street

The old City model gave the low buildings beside Hilton Atlanta a 64 m wall. From Courtland Street it hid the point where the hotel’s three wings meet. In the 2018 lidar, the wings share a roof at 395.6 m NAVD88, the central roof reaches 411.8 m and the lowest eastern deck sits at 306.8 m. At night the concrete end wall catches light from the street while scattered rooms pick out the guest floors. Farther north, a different measurement settled a boundary question. Peachtree Summit extends 31.04 m past the current board. Its complete model awaits the north cap. [Courtland before](log/ui/hilton-atlanta/courtland-day-before.jpg) · [After](log/ui/hilton-atlanta/courtland-day-after.jpg) · [Full night](log/ui/hilton-atlanta/courtland-night-after.jpg) · [Footprints, photographs, heights and cameras](log/ui/hilton-atlanta/README.md)

## 2026-11-22 — The concrete ribbons at 40 Marietta

From the Forsyth sidewalk, the rounded floor bands of Five Points Plaza turn the corner and run straight into the columns. From above, the back of the building looks almost blank. A 1967 photograph shows the rear spine rising beside the inset roof, leaving a pale strip all around the main block. The 2,700 lidar returns put that strip at about 387.8 m NAVD88 and the inset roof at 392.3 m. Six pentagonal columns carry the frame around the recessed glass, a detail the old 72.8 m extrusion lost when seen from the square. [From Marietta](log/ui/five-points-plaza/marietta-day-after.jpg) · [Forsyth sidewalk at dusk](log/ui/five-points-plaza/corner-dusk-after.jpg) · [Photographs, dimensions and City cameras](log/ui/five-points-plaza/)

### 2026-11-22 — The rotunda above the museum entrance

From the Centennial Park sidewalk, the opening cut in the College Football Hall of Fame looks almost square. Step to one side and a different shape appears around it. The copper skin swells outward and turns back toward the field hall, leaving the forked concrete support visible below. The original City footprint stood 24 m high everywhere. The 2018 lidar separates the field roof near 330 m NAVD88 from the higher copper rim near 337 m. After sunset, the long strip of translucent glass and the name above the entrance are the easiest parts to pick out. [Before and after](log/ui/football-hall/comparison.jpg) · [Photographs, measurements and cameras](log/ui/football-hall/)

### 2026-11-22 — Where the tower ends on Baker Street

At 270 Peachtree, one baked height carried a 97-metre office building all the way across its attached garage. The lidar puts the garage roof near 328 metres NAVD88 and the tower roof near 405. Bringing the garage down opens the view of the pale, deep-set window bays from Baker. Next door at 260, the glass climbs almost continuously from the lobby lintel to the roof, another 24 metres higher. [Reference photographs and matched City views](log/ui/peachtree-offices/README.md)

### 2026-11-23 — Daylight between the Hurt Building wings

The round entrance is the first thing you see coming from Woodruff Park. From Hurt Park you can see something the old solid wedge hid completely: sky between two wings. At the inner end, the court drops more than 60 metres below the office roof. The model now follows that cut, the stepped lower roofs and the shallow dome over the western doors. [Street photographs, roof survey and matched City views](log/ui/hurt-building/README.md)

### 2026-11-22 — The steps between the arena and The Center

The former CNN Center looked like one tall wall from the Gulch. On the arena side the roof actually climbs in roughly 4.6 m steps. Inside the same footprint, 30,187 lidar returns pick out the office roofs at 375.4 m NAVD88 and the dark atrium roof at 382.6 m. From the opposite corner the steps disappear behind the offices, but the clerestory glass still catches the light above them. [Before and after](log/ui/the-center/comparison.jpg) · [Photographs, dimensions and City cameras](log/ui/the-center/)

### 2026-11-22 — A missing hotel above the fountain

City gave the Omni’s entire footprint a height of nine metres. From Centennial Olympic Park that erased the 27-story north tower. Its park-side guest wing rises above a low convention podium, with separate roof levels at 402.1, 407.4 and 409.2 m NAVD88. One small piece of the footprint needed the opposite treatment. The narrow strip across Marietta is a glazed bridge, and a view under it should still reach the other side of the street. [Before and after](log/ui/omni-atlanta/comparison.jpg) · [Survey, exterior photographs and cameras](log/ui/omni-atlanta/)

### 2026-11-22 — Counting bridges above Ted Turner Drive

From a map, the narrow shapes between the Gift and Merchandise marts look like separate walkways at one height. Looking north from the street tells a different story. One alignment has roof returns near 347, 357, 367 and 388 metres NAVD88. City now lets you see beneath all four. Across the road the Gift Mart's west wing drops 28.3 metres, while the Apparel Mart's fan-shaped skylight rises above a much quieter precast facade. [Photographs, measurements and three matched City views](log/ui/americasmart/README.md)

### 2026-11-22 — The three-metre ledge at 250 Piedmont

Altitude’s roof ends before its mapped footprint does. Along Piedmont, the 2018 laser returns fall from 387.85 m NAVD88 on the apartment slab to 306.8 m on a strip roughly 3.4 m wide. In the street photograph that strip is the lip of the low deck. From the Baker corner you can see the red-brown panels on the narrow end and the long pale grid turning south. At night, the building’s name lights up on both sides of the corner. [Baker before](log/ui/altitude-apartments/baker-day-before.jpg) · [After](log/ui/altitude-apartments/baker-day-after.jpg) · [Full night](log/ui/altitude-apartments/baker-night-after.jpg) · [Measurements, photographs and camera settings](log/ui/altitude-apartments/README.md)

## 2026-11-22 — Four buildings across Forsyth

The Sam Nunn tower looks like three frames of glass from across the Gulch. Walk around to the other end and the frames turn into two pale blades. The bake gave the rest of the campus a single 22.4 m extrusion, though the 2018 survey puts the Rich’s roof at 351.3 m NAVD88, the Forsyth bridge at 356.2 m and the glass mid-rise at 364.9 m. Separating them opened the street underneath the bridge and gave the old store its punched windows back. [Across the Gulch](log/ui/sam-nunn/gulch-day-after.jpg) · [Forsyth at dusk](log/ui/sam-nunn/forsyth-dusk-after.jpg) · [Photographs, heights and matched cameras](log/ui/sam-nunn/)

## November 22, 2026 — The last sixty metres south of King Memorial

King Memorial and Sweet Auburn brought the board to 2.8 km wide. Its northeast corner still needed 780 metres of ground, while just 60 metres were missing south of King. Filling those gaps and taking 400 metres at each end makes a square without losing a street already on the board. North adds about 157 KiB gzipped and south adds 96 KiB. The 401 heights across the old northern edge match exactly. Near the Connector, the street data tells a different story: the new map records a second carriageway 61 metres along the seam from the one named in both sources. The preview keeps that detail visible for the road artist. [Footprint diagram](log/ui/square-board/bounds.png) · [Before and after](log/ui/square-board/overview.jpg) · [Samples, sources and how to open the preview](log/ui/square-board/README.md)

### 2026-11-22 · Following a lane from Georgia State toward Midtown

Georgia State’s original 153 m strip had seven positions on each side. Following one northbound lane past the rail bridges showed where a blanket freeway width broke down. A separate entrance makes eight near Decatur. At Piedmont the managed lane leaves on the left. At Freedom an entrance brings six lanes back to seven. On the opposite carriageway at Edgewood, the HOV re-entry and a later right entrance occupy different sides of the road. The survey now has 88 additional transects and the cars follow the same stripes as the pavement. With the two east boards attached, that covers 2.19 km northbound and 2.29 km southbound before counting ramps. [Daylight driving view](log/ui/connector-corridor/driving-high.jpg) · [Northern approach](log/ui/connector-corridor/overview-high.jpg) · [Georgia State overview](log/ui/connector-corridor/georgia-state-high.jpg)

The surprise at Auburn Avenue was vertical. The old model put the southbound freeway almost level with the street. The lidar finds its deck about ten metres above the bare earth. Under the girders at Edgewood, the westbound left-turn pocket stays on the street and the illustrative cars cross above it. [Auburn in daylight](log/ui/connector-corridor/auburn-overview-day-high.jpg) · [Same view at night](log/ui/connector-corridor/auburn-overview-night-high.jpg) · [Lane measurements and sources](connector-traffic.md)

### 2026-11-22 — Following the Connector beneath Civic Center

With all seven boards attached, a car can follow the Connector for about 3.75 km in either direction. At Civic Center, the first overview showed a hill rising through the freeway. The lidar put the overhead structure at about 307.5 m NAVD88 and the exposed mainlines on either side at 293–296 m. Interpolating the lower grade between those openings keeps the upper street separate and lets traffic pass beneath it. The closed Capitol Gateway section farther south still hides vehicles until they emerge. [Northern survey](connector-north-survey.md) · [High detail](log/ui/connector-corridor/square-north-high.jpg) · [Low detail](log/ui/connector-corridor/square-north-low.jpg)

At I-20, a gap in the first square-board frame followed an internal map boundary right across a continuous bridge. The eastbound tread there is 311.1 m NAVD88 while the DEM below it is about 294 m. Measuring the upper roadway separately kept it continuous and preserved the curved ramp on its own lower deck. [Before](log/ui/connector-corridor/square-south-before.jpg) · [After at high detail](log/ui/connector-corridor/square-south-high.jpg) · [After at low detail](log/ui/connector-corridor/square-south-low.jpg) · [Southern survey](connector-south-survey.md)

### 2026-11-22 — A train on the square board

The seven pieces of the 2.8 km square now fit under the live City camera. Pan from Five Points toward the northern or southern edge and the next two terrain tiles arrive together. At King Memorial the 14:02 scheduled Blue train sits under the platform canopy with the downtown skyline still on the same board. One deliberately missing south tile left five areas open, including the station. A retry filled the gap without reopening City. The downtown opening made seven scene requests, and the complete square took 26. [Matched desktop overview](log/ui/city-square/board.jpg) · [King Memorial at 14:02](log/ui/city-square/station.jpg) · [Opening the preview](log/ui/square-board/README.md#orbit-the-square-in-city)

### 2026-11-23 — The roof behind the William-Oliver facade

From Five Points the William-Oliver reads as two uninterrupted walls of paired windows and pale brick. Its roof tells another story. Behind the street fronts, the lidar falls from about 379 to 327 metres NAVD88. One narrow bay rises through the low rear court and the rooftop pavilion reaches 387 metres. The returns above 430 metres belong to 34 Peachtree next door. [Photographs, roof measurements and matched City views](log/ui/william-oliver/README.md)

### 2026-11-23 — Two skylines at Atlanta City Hall

From Trinity Avenue, the foreground roof belongs to the 1989 annex. The bake had lifted it to the same height as the Gothic tower on Mitchell. In the 2018 lidar, the atrium ridges reach about 337 m NAVD88 and the 1930 crown reaches 376 m. Restoring that 39 m difference makes the glazed ridges visible from above and the marble porch legible from the sidewalk. At night an amber-and-cream wash follows the tall piers seen in the city’s lighting photograph. [Sources and matched City views](log/ui/atlanta-city-hall/README.md)

### 2026-11-23 — Six columns on Pryor Street

The courthouse looked like one 52.8 m building in the bake. It took two street corners to understand the footprint. The 1914 Slaton facade has six stone columns rising five stories above a banded base. Around the corner, the Justice Center Tower has reflective glass and pale end piers. Lidar picked out the historic U-shaped high roof and two narrow links across the gap to the modern tower. The 25.1 m Carnes building keeps its own footprint alongside them. [Photographs, roof elevations and matched City views](log/ui/fulton-courthouse/README.md)

### 2026-11-23 — The second roof at 25 Park Place

From Woodruff Park, the former Trust Company tower reads as a white grid. Turn toward Edgewood and its narrow end rises behind a three-floor pavilion. One 115 m extrusion had erased that view. The lidar put the tower rim at about 433 m NAVD88 and the pavilion terrace at 332 m. Restoring the 101 m step also exposed the space between the deep lobby piers. In the night photograph the warm light catches the projecting stone fins, leaving much of the glass dark. [Photographs, measurements and matched City views](log/ui/park-place-tower/README.md)

### 2026-11-23 — The two atriums at 55 Park Place

The broad western face used to read as one banded block. A photograph taken after the office lights came on showed what the bands had hidden. Two glazed halls sit one above the other between matching three-bay wings. The roof above them climbs in four steps of about four metres apiece. Across the same footprint, the eastern service block rises another six metres above the office roof. From Auburn, its mostly blank wall gives the building a different profile. [Reference photographs, elevations and matched City views](log/ui/55-park-place/README.md)

### 2026-11-23 — The last four metres of 55 Marietta

The 1955 opening photograph gives the former Fulton National Bank a height of 295 feet. City already had the height within a tenth of a metre. What was missing from Five Points was the step across its long face. In 7,773 lidar returns the two roofs separate by about 8.5 m, and the upper one stops roughly 4 m short of Forsyth. From street level that leaves a thin strip of lower roof beyond the last tall window band. From above, the same strip distinguishes the end of the tower from the neighboring block.

The period bank advertisement shows four red neon signs. Current photographs show a plain crown above the ribbons of glass, so the signs belong to the archive view. Today’s scene leaves a few windows lit after dark. [Photographs, measurements and nine matched City views](log/ui/55-marietta/README.md) · [Daylight and dusk comparison](log/ui/55-marietta/comparison.jpg)

### 2026-11-23 — Below the twin crowns on Ellis Street

In the hotel’s own dusk photograph, two brightly lit crowns rise over The Ritz-Carlton, Atlanta. Both belong to the office tower behind it. The hotel ends at a much lower flat roof. Inside its footprint, 4,017 lidar returns put the main roof at about 397 m NAVD88, roughly 68 m above Peachtree. The previous City block stood 94 m tall.

The hotel is easiest to recognize from the corner. Its window bands fold toward the street, the dining terrace projects over the Peachtree sidewalk and the Ellis driveway disappears underneath the guest rooms. At night the occupied rooms and entrance sign carry the light. [Reference photographs, roof measurements and camera positions](log/ui/ritz-carlton-atlanta/README.md) · [Matched daylight, dusk and night](log/ui/ritz-carlton-atlanta/comparison.jpg)

### 2026-11-23 — One footprint, three heights on Auburn Avenue

Southern Bell’s 1961 photographs show a limestone building with stepped shoulders. By the 1978 National Register survey, a narrow tower stood over its southwest corner. Both views explain what the old 78 m City block hid. The limestone roof is only about 66 m above the west sidewalk. The mast reaches roughly 127 m above it, while most of the thin eastern wing stands only a few metres above the lower ground there.

At street level the building gives its height back gradually: the middle steps away from the two limestone wings, down to a two-story corbelled entrance on Peachtree Center Avenue. From the railway the blue-white roundel is a more useful clue. It appears below 191 Peachtree’s twin crowns in a published dusk train photograph. [Source photographs, terrain comparison and City cameras](log/ui/southern-bell/README.md) · [Matched before and after](log/ui/southern-bell/comparison.jpg)

### 2026-11-23 — Three gables at Rhodes-Haverty

From the Peachtree sidewalk, four pairs of windows rise between projecting brick piers and end in four arches. Walk around the 1929 tower and the same gable appears on Williams and Forsyth. The roof behind those gables is flat. Its 392.1 m lidar elevation puts it about 68 m above the Peachtree side and nearly 70 m above Forsyth. A smaller roof at the north end rises another 4.6 m. [Landmark photographs and roof study](log/ui/rhodes-haverty/README.md)

The biggest change to the night view came from a shop next door. The bake gave it a height of 73.6 m. The street photograph shows a single blue storefront, and the lidar puts its roof about 5 m above the sidewalk. Bringing it down to that height uncovered Rhodes-Haverty’s north wall, where the operator documents a 30.43 × 11.71 m illuminated print. From Margaret Mitchell Square the sign now appears beneath the lit roof trim, with Hillyer Trust still in the foreground. [Daylight, sidewalk, dusk and night comparison](log/ui/rhodes-haverty/comparison.jpg)

### 2026-11-23 — Nine floors behind the Commerce Building’s grilles

Approach 34 Broad Street from Five Points and the pale corner looks almost blank until you reach the row of offices high above the sidewalk. The 1960 Commerce Building put nine levels of parking behind that wall. From Marietta Street you see seven tall grilles. Turn onto Broad and three grilles mark the garage entrance, leaving room for a metal relief above the blue shop canopy. The same arrangement appears in a Lane Brothers photograph taken the month the building opened. [Street photographs and matched City approaches](log/ui/commerce-building/README.md)

The 2,532 sampled lidar returns put the main roof at 383.2 m NAVD88 and the rooftop drum at 389.6 m, about 69 m above the sidewalk. Commerce’s main roof stands about 22 m above the main roof of W. D. Grant next door on Broad. Across the street, the upper volumes of the Robinson College building reach nearly the same elevation as Commerce. That difference is easy to miss from the sidewalk. [Daylight, dusk and night comparison](log/ui/commerce-building/comparison.jpg)

### 2026-11-23 — Seven bays on the sidewalk, twenty-one over Hurt Park

At 100 Edgewood Avenue, the window grid changes scale just above the sidewalk. Georgia State’s photograph shows 21 narrow bays across the office floors and only seven openings at the entrance. From Hurt Park, the piers frame the stair and recessed lobby. The top row of glass is nearly twice as tall as the rows below. An October 2016 nighttime panorama from the southwest corner picks out a handful of lit offices behind the trees. [Day and night references and matched street views](log/ui/100-edgewood/README.md)

From above, the lidar reveals an unexpected drop inside the roof. The western equipment well sits about 1.5 m below the 376.3 m roof deck. Two fans rise from it behind a narrow screen. Right alongside, a 381.8 m housing carries three low ridged covers. The parking deck north of the building has its own roof near 325.8 m, more than 50 m below the main office roof. [Park approach, entrance and rooftop comparison](log/ui/100-edgewood/comparison.jpg)

### 2026-11-23 — A roof court behind the M at Five Points

At 20 Marietta, the cream M sign hangs where shoppers coming up Broad first meet the dark condominium tower. The named footprint looked like a simple 62.7 m extrusion. In 2,139 lidar returns the street wing rose to 386 m NAVD88, but one rear corner stopped at 342 m. A single roof would have filled 44 vertical metres of open space. City now follows that cutout, the higher equipment shelf, and the turn from the shorter Marietta storefront to the longer Broad Street face. [Street photographs, roof measurements and matched City views](log/ui/metropolitan/README.md) · [Day, dusk and night comparison](log/ui/metropolitan/comparison.jpg)

### 2026-11-23 — The tower that belonged to the next roof

At Five Points an unnamed 72.7 m extrusion stood between two historic buildings. From across Marietta the photographs showed a low shopfront. Of 104 laser returns in a narrow strip along the shared Metropolitan wall, 87 were above 375 m NAVD88. Moving the sample inside the footprint dropped the median to 332.3 m, about 13 m above the sidewalk. The correction restores the view over the shops while keeping the higher rear service roof and the three neighboring footprints separate. [Street photographs, survey and Five Points comparisons](log/ui/marietta-backdrop/README.md)

### 2026-11-23 — Two courtyards at different heights

The two One12 Courtland footprints looked like a pair of flat extrusions. The architect’s photographs explained why the lidar gave three roof levels. An older eight-story building surrounds a court at street grade, while the sixteen-story Courtland tower steps back around a pool on the garage roof. That terrace sits near 333.6 m NAVD88, nearly 30 m below the taller roof. City now follows the five folded canopies along Dobbs, the louvered garage entrance, the Courtland corner and the string lights over the pool. [Architect’s photographs, lidar measurements and matched City views](log/ui/one12-courtland/README.md)

### 2026-11-23 — The narrow office slab above the old Citizens Trust lobby

From Auburn Avenue the pale fins at 75 Piedmont carry the eye up to the university lettering. At the front door, the same building reads as a low portico set back from the sidewalk. The former bank’s footprint spans about 51 × 74 m, but the tall slab uses only 19 × 68 m of it. The 2018 lidar puts the main roof 51–52 m above Piedmont and the east podium about 42 m below that roof. Modeling the two heights separately opens the view from Dobbs toward J Deck. [Street photographs, measurements and 15 matched City views](log/ui/citizens-trust/README.md) · [Comparison sheet](log/ui/citizens-trust/comparison.jpg)

### 2026-11-23 — Following four glass gables across the Government Center

The landmark at 141 Pryor looks different from each street. MLK Jr. Drive has a nearly 97 m office ridge. Pryor has a small signed portico and a plaza beneath four much larger glass gables. Only two of those glass ridges continue all the way to the Peachtree side. In 23,462 lidar returns across the two named footprints, the tower peaked near 366 m NAVD88 while the smallest roof group reached only 327.5 m. Giving each wing its own height opens up the view from Mitchell to the lettered bridge and the courthouse across Pryor. [Street photographs, lidar and eight matched City cameras](log/ui/fulton-government-center/README.md) · [Day, dusk and night comparison](log/ui/fulton-government-center/comparison.jpg)

### 2026-11-23 — Five tracks across the Castleberry Hill seam

The north and south additions met downtown at exactly the same ground height. In Castleberry Hill, five freight tracks still ended on a ruler-straight line in grass. The south-band map already had every continuation. Three Griffin District tracks and two Atlanta South District tracks meet the downtown endpoints to the centimetre and run another 343–381 m before leaving the board. Drawing those five centerlines adds 370 compressed bytes to the south section. All 2,011 ground comparisons across the square's eleven shared edges matched. [Before and after in City](log/ui/square-board/freight-seam.jpg) · [Seam measurements and rebuild instructions](log/ui/square-board/README.md#castleberry-hill-freight-crossing)

### 2026-11-23 — The trees between the low roofs

The apartment blocks around Renaissance Way looked bare from the skyline camera. In a 280 m square of the City’s 2023 canopy map, crowns cover 38.4% of that block. An equally sized sample around Grant and Woodward covers 23.8%, mostly in smaller pockets around houses. Those differences now show up across the expanded board. The bake places 3,225 inferred crowns on high detail, with a 1,578-crown subset on low. The six existing neighborhood requests cost another 21,030 compressed bytes together. [Skyline before and after](log/ui/expanded-canopy/skyline.jpg) · [Aerial comparisons, coverage and rendering cost](log/ui/expanded-canopy/README.md)

### 2026-11-23 — Counting the leaves from Old Fourth Ward

On the Studio skyline camera, changing each deciduous leaf clump from 36 triangles to eight took 1.44 million triangles out of a high-detail frame. The apartment blocks still have a belt of trees. At low detail the saving was smaller, about 132,000 triangles, and the individual crowns along the cemetery paths looked more pointed. The sleeping display made even a seven-second timing window misleading, so we also timed the GPU work for City’s render passes directly. [Matched Studio views and timings](log/ui/expanded-canopy/README.md#mac-studio-results)

### 2026-11-23 — Two bows at Georgia Aquarium

The 2018 lidar puts the Luckie Street hall at about 331 m NAVD88, but part of the current aquarium footprint looked like bare plaza. The building changed in between surveys. In 2020 a lower blue bow wrapped the old glass lantern, bringing the entrance and a silver wave wall out toward Pemberton Place. The 2024 county aerial locates that new edge and the large painted fish on the older roof. City now follows both bows, the window and portholes on Luckie, and the screen turning the Baker corner. The L-shaped parking deck still occupies its own footprint. [Photographs, 64,028 lidar returns and matched City views](log/ui/georgia-aquarium/README.md) · [Day, dusk and night comparison](log/ui/georgia-aquarium/comparison.jpg)

## 2026-11-23 — The first letter on the Georgia Aquarium entrance

At sidewalk height the G in “Georgia Aquarium” straddled the fold between the curved blue entrance wall and its Baker Street return. The angle from above had hidden the distortion. We moved the name inward, aligned its lettering to 19 consecutive facade panels and reduced the gap between the letters and the cladding from 34 cm to 4 cm. The same Orca sidewalk view now shows blue on both sides of the G. We also checked it from across the plaza and after dark. [Matched sidewalk views](log/ui/georgia-aquarium/entrance-wordmark.jpg)

### 2026-11-23 — A bottle across Pemberton Place

Looking north from Baker Street, you can now read the plaza from both ends of the frame. The aquarium's blue bow is on the left. On the right, the museum's glass tower carries a green bottle through a silver canopy. The 2018 lidar picks out its rectangular cap at 329.1 m NAVD88 and the downward sweep of the canopy toward Baker. From the other side of the block the landmark almost disappears behind its brick service wall. One detail changed between references. The reflecting pool in the designer's night photograph had become lawn and a curved walk by the county's 2024 aerial. [Both landmarks from Baker](log/ui/world-of-coca-cola/both-day-after.webp) · [Night from the plaza](log/ui/world-of-coca-cola/pemberton-night-after.webp) · [Photographs, survey and matched City views](log/ui/world-of-coca-cola/README.md)

### 2026-11-23 — Across North Avenue

The first Midtown row adds 800 metres of City north of the old square. Peachtree Street crosses the join at x = 591.09 m on both sides. All 19 other named street crossings match too. The surprise came below the streets. Downtown's elevation raster runs out diagonally partway through this row, leaving 48,018 of its 90,321 nodes empty. The neighboring USGS tile fills them, and all 561 nodes against the existing board still match to the decimetre. The new section includes the Fox Theatre and Bank of America Plaza footprints. [North Avenue camera](log/ui/midtown-board/north-avenue.jpg) · [Measured route to Brookwood](midtown-board.md)

### 2026-11-23 — From North Avenue to the Peachtree Station approach

Four more 800 m rows carry the City board through Midtown and past the Amtrak stop. All 82 named street crossings match across the four new joins. The ground at the low end of the station row is 239.9 m NAVD88, almost 84 m below Five Points. The downtown tabletop would have poked through Brookwood. Lowering the base for this view to 234 m keeps the original street relief all the way north. At the depot, the generic building and Peachtree Street bridge each have their own handle for the rail model to replace. [Station camera](log/ui/midtown-board/station-ground.jpg) · [Downtown to Brookwood](log/ui/midtown-board/brookwood-overview.jpg)

### 2026-11-23 — The glass block above Centennial Olympic Park

From the park lawn, 250 Williams looks like a single mirror. From the curb you can see through the notch in its lower edge, past the balcony rail to a second wall of glass. The roof has a similar trick of perspective. Its four corners sit roughly 4.4 m below the main field, and two crossing skylights lift the center almost 9 m above it. The bake still calls the block the American Cancer Society Center. Current property listings use 250 Williams, and the Society lists a different Atlanta address. City now shows the lower corners, park balcony and sheltered Williams frontage on the original 14,418 m² footprint. [Photographs and measured roof sections](log/ui/250-williams/README.md)

From the Williams Street drop-off, the canopy hides most of the glass above. At full night its ceiling and round columns pick up a little light from the entrance, while short runs of office windows glow much higher on the block. We gave the sheltered concrete its own dimmer wash so the columns remain legible against those windows. The seven cameras follow the same November afternoon from 13:45 through dusk at 17:22 to full night at 20:30. [Williams Street at night](log/ui/250-williams/williams-night-after.webp) · [All 21 before-and-after pairs](log/ui/250-williams/comparison.jpg)

### 2026-11-23 — Closing the air gaps beside Decatur Street

In the Georgia State overview you could see the freeway between the Decatur Street roadway and its sidewalks. Four source ways describe the street and walking routes, but the county aerial shows one 22 m bridge. Its ends are skewed, so the two sidewalk curbs meet the bank at different places. Rebuilding the shared deck from its outline and the 2019 lidar also resolved the same gap on MLK, Peachtree, Ted Turner and Capitol. The nearby independent footbridge keeps its own tread. [Before](log/ui/connector-bridge-sidewalks/decatur-before.jpg) · [After](log/ui/connector-bridge-sidewalks/decatur-after.jpg) · [Sources and other crossings](connector-bridge-sidewalks.md)

### 2026-11-23 — Where a bridge meets bare earth

At Ted Turner Drive, the ground grid beside one sidewalk drops roughly 10 m below the surveyed deck corner. Sampling the ground again just inside the span bent the sidewalk toward the freeway. The five bridges now take their approach heights at the abutments. A check against the staged City geometry found seven road pieces and twelve sidewalk pieces across three boards, including both halves of Peachtree. [Ted Turner in daylight](log/ui/connector-bridge-sidewalks/ted-turner-day.jpg) · [Capitol at the south edge](log/ui/connector-bridge-sidewalks/capitol-day.jpg)

### 2026-11-23 · Two Midtown buildings, three street views

The first Midtown row caught Bank of America Plaza and the Fox Theatre in full. The Bank occupies just 1,961 m² at its feet. The Fox takes up 6,104 m², more than three times the area, and its two most recognizable entrances face different streets. The mapped one-story tag tells almost nothing about the fly tower, Ponce dome or Peachtree minarets. We built those silhouettes from exterior photographs on the surveyed perimeter and checked them at 11:30 a.m. and 11:30 p.m. From across the intersection, the surrounding towers hide much of the low theatre. A second camera looking along Peachtree catches the vertical FOX letters and the readerboard. [Source inventory and three matched camera pairs](midtown-landmarks.md) · [Daylight Plaza](log/ui/midtown-landmarks/plaza-day.jpg) · [Fox marquee at night](log/ui/midtown-landmarks/marquee-night.jpg)

### 2026-11-23 · Where the Plaza's steel crown meets the roof

A square lattice base cut across the recesses in the tower and made the roof look as if it extended inside the cage. The revised rim follows the same 20-corner plan as the roof beneath it. Short supports leave 3.75 m between the coping and rim, enough to see the joint from a lower angle. The daylight close-up also revealed that the wide office faces have continuous strips of dark glass, while the small square windows belong on the outer piers. Daylight and full-night views now show the same rose steelwork and faceted 26.6 m obelisk under two lighting conditions. All intermediate heights are estimated from photographs. [Daylight roof joint](log/ui/midtown-landmarks/plaza-crown-day.jpg) · [Full-night roof joint](log/ui/midtown-landmarks/plaza-crown-night.jpg) · [Matched skyline views and camera positions](midtown-landmarks.md)
### 2026-11-23 — King Memorial stands on its columns again

City had drawn King Memorial station as one solid block. It extruded the OSM station outline, 184 m long, from the ground to the platforms. That outline also contains the busway and the kiss-ride drive. Sam's photos and a December 2025 Street View panorama under the Decatur St canopy show the opposite: parked cars and a drive loop under the platforms, round column bents with deep caps, and only two enclosed pieces. One is a glazed street-level lobby at the subway entrance. The other is a beige mass with a dark ribbon window band, lifted about 6.5 m clear of the street. City now draws just those two pieces, plus a crosshead under each open column row so the deck visibly rests on something. Opening the street level also exposed two smaller errors. A stair's top landing parapet blocked half its bridge to the platform, and on the slope the lamp pools were half-buried and showed as half-moons. No night photograph of the undercroft exists, so every light there is marked illustrative. [Day and night, before and after, from matched low and oblique cameras](log/ui/king-memorial/open-under-before-after.jpg)

### 2026-11-23 · The eight little domes on 191 Peachtree

From the skyline I had read each crown as a single shallow dome. In the close photograph the highest points are actually stone balls. Four smaller pale hemispheres sit a stage lower on each crown, framing two arched windows on each face. We rebuilt those shoulders and kept the mapped 234.7 m tip height. The same photograph explained why the office floors looked too busy. Four vertically grouped bays carry several floors of glass between slender piers, while the central recess has plain stacks of square windows. A pair of 216 × 552 textures handles the entire shaft, keeping the landmark at three meshes. [Daylight, full night, skyline and saved cameras](log/ui/peachtree-191/README.md)

The mapped roof-part centres put four inner footing corners past the notches in the office shaft. We moved the west crown 2.7 m west and the east crown 2.5 m east, and brought the corner pavilions 1.05 m closer to their own centreline. The 6 m footings now span 29.5 m across each wing. A raycast checks every crown vertex against the roof below. [Sam’s daylight angle](log/ui/peachtree-191/polish-day.jpg) · [Opposite notch](log/ui/peachtree-191/footings-reverse.jpg)

### 2026-11-23 · Brookwood, from the street down to the Crescent

The island at Peachtree Station stretches 368 metres southwest of the waiting room. We joined 1,311 metres of Norfolk Southern Main 1 through the station and traced the second main, Steel Lead and siding separately. The one-metre lidar surface steps up roughly eight metres beneath the depot, then drops some twelve metres under the railway bridge to the southwest. Anchoring the rails on open ground at either side keeps the train at platform level through both crossings. At 08:50 the timetable puts the southbound Crescent beside the island. At 23:10 the locomotive is at the other end. The car count and berth are modeled. [Survey and camera](brookwood-rail.md) · [Day](log/ui/brookwood/station-day.jpg) · [Night](log/ui/brookwood/station-night.jpg)

## 2026-11-23 — Seven lanes at the Midtown edge

The Williams Street exit starts just 1.8 metres beyond the square. A car approaching from Midtown had seven mapped lanes available, yet the model began its trip at the fork. One archived 326.30 m road connected that approach to six continuing lanes and the two-lane exit. The count works because the sixth lane offers both movements. We also found the northbound route already in the model, running beneath a generic road texture. Both carriageways now carry their painted lanes through the tile edge, and the bridge models can look up a cross-section by metres of travel from Georgia State. [Route evidence, grade and matched gallery](connector-traffic.md#midtown-boundary-at-williams-street)

## 2026-11-23 — Carrying the sidewalk across the Connector

At the end of Peachtree Street’s bridge, the bare-earth grid put one corner about 10.5 metres below the surveyed deck. What looked like a sag in the span came from blending the bridge down to that corner. The road and its two sidewalks now hold their grade to the abutment, then meet the bank on the land side. We checked the rendered seam in 51 places across 17 abutments, including the Capitol approach where a connecting ramp descends beside the through-freeway. [Peachtree before](log/ui/connector-junctions/peachtree-before.jpg) · [After](log/ui/connector-junctions/peachtree-after.jpg)

Baker and Piedmont share a single 9,113-square-metre deck. Its 14,961 accepted lidar returns gave us the slope. The aerial and street-level photograph supplied the two slip lanes and the scale of the black-and-white diamonds on the Quilt Tradition plaza. The second screenshot turned out to be the other Folk Art Park intersection at Courtland and Ralph McGill. Both structures now follow their mapped outlines, with the Connector visible underneath. [Baker overhead](log/ui/connector-junctions/baker-overhead.jpg) · [Quilt Tradition](log/ui/connector-junctions/quilt.jpg) · [Courtland](log/ui/connector-junctions/courtland-after.jpg) · [Sources and cameras](connector-junctions.md)
### November 23, 2026 — The hump in the yellow bridge

The yellow 17th Street Bridge fits inside Midtown with just 27 metres to spare at the closest sidewalk corner. Seen from the Connector it looks almost level, but the lidar puts the middle more than four metres above either end. Thirty-seven sections follow that rise across the freeway. At street scale the two walks tell different stories. A pale canopy curls over benches along the south edge, while the north promenade has open sky and a line of planters. [Survey and matched City views](seventeenth-street.md) · [Daylight broadside](log/ui/seventeenth-street/skyline-day.jpg) · [Full night](log/ui/seventeenth-street/skyline-night.jpg)

### 2026-11-23 · Driving beneath Folk Art Park

At driver height the Baker overpass looked like a wall. The two lower carriageways and both ramps had disappeared, and the terrain came within 3.24 m of the upper road at one northbound sample. The fix used 24 pairs of exposed pavement windows across seven crossings to infer the lower grade between the portals. An 18 m model vehicle also found a sidewalk ribbon hanging into Courtland and terrain intruding into the Decatur ramps. It now clears the structures in 1,779 lane poses on each terrain tier.

At night, two rows of fixtures pick out the underside of the wider decks and cast short pools across the lane markings. Up top, the first 40 m of Baker’s west approach once reached a 29.8% centre-line grade. The new curve peaks at 6.3% there. [Baker night drives and daylight profile](log/ui/underpasses/baker.jpg) · [All seven crossings, profiles and sources](connector-underpasses.md)

## November 23, 2026 — Where the exits meet 17th Street

Two dark strips seemed to end in the middle of the yellow bridge. They were drawn to the correct routing nodes, but an aerial showed a single concrete turning surface at each node. The two ramp openings measure 18.37 and 18.77 metres along the bridge edge. Following the east ramp back from that edge exposed a second problem. At a split in the road data, the deck sits 11 metres above the bare-earth grid. The new ramp sections carry the measured grade through that split and the adjacent tile. Drivers arriving at either end now see two left arrows and one right arrow before the sidewalk crossing. [Both abutments](log/ui/seventeenth-street/ramp-joints-overview-day.jpg) · [West arrival](log/ui/seventeenth-street/west-ramp-day.jpg) · [East arrival](log/ui/seventeenth-street/east-ramp-day.jpg)

## November 23, 2026 — Tracing eight experiments into the City

Eight November 21–22 experiments looked stranded in Git. All eight could be traced into the City running at `81e715f`. The road-deck sampler arrived with the live bus work in #27, complete with a test that puts two bridges beside one another and checks which tread a vehicle can sample. The measured Connector lanes and moving traffic shipped in #28, the four Five Points tracks in #29, and the arterial lane data and street traffic in #30. The Capitol’s two entrances and highlighted gold dome shipped in #53. Even the terrain prototype’s last adjustment, widening the crossing marks enough to resolve them on the low-detail texture, was already present in #20.

The release smoke check matched all 90 public assets to production. At the same downtown opening camera, City showed timetable service at both pinned times. [Downtown at 2 p.m.](log/ui/integration-sweep/production-day.jpg) · [Downtown at 11:30 p.m.](log/ui/integration-sweep/production-night.jpg)

### 2026-11-23 — Opening City on the full square

Seven pieces make a 2.8 km square around Five Points. At the opening camera the curve of the Downtown Connector runs nearly the length of the board. Zoom in at Castleberry Hill and five freight tracks cross the southern join. We also tried taking away King Memorial’s ground grid. Downtown and both outer bands still opened, and one retry brought the station and Sweet Auburn back without resetting the scene. [Day and night views, cameras and clamp checks](log/ui/square-board/README.md#default-board-candidate-november-23)

The MacBook Air measured the production bundles in a focused Orca tab at 1438 × 726 CSS pixels and DPR 2. Each row used a cold navigation, two seconds of settling and three consecutive two-second frame-rate windows. The square used a localhost proxy. The downtown baseline used the LAN IP. Through localhost, baseline first-ready times were 4,018–5,805 ms and its frame windows did not complete.

| Detail and clock | Downtown ready (ms) | Downtown fps windows | Square first ready (ms) | All seven ready (ms) | Square fps windows |
|---|---:|---|---:|---:|---|
| High, day | 5935 | 20.5 / 22.6 / 25.0 | 4999 | 6395 | 26.5 / 18.5 / 27.5 |
| High, night | 3868 | 4.0 / 1.7 / 1.7 | 5162 | 6276 | 19.5 / 15.4 / 18.0 |
| Low, day | 5417 | 32.5 / 40 / 49 | 18838 | 19827 | 53.5 / 30.7 / 19.5 |
| Low, night | 5770 | 60 / 60 / 60 | 5071 | 6446 | 3.2 / 6.6 / 3.8 |

Three square openings finished in 6.28–6.45 seconds. Low daylight took 19.83 seconds with a slow cold fetch. Frame rates varied under concurrent Orca and agent work. The measurements do not establish a sustained 30 fps. Sam approved shipping with performance verification and the physical phone check deferred.

Use HTTPS or a localhost proxy for smoke testing. On plain HTTP at a LAN IP, the browser withholds Web Crypto’s SHA-256 digest. Area verification then fails and City displays the available downtown board. Production uses HTTPS.

### November 23, 2026 — Walking the rectangle from Five Points to Brookwood

We photographed all 12 City areas from the same cameras at noon and 11 p.m. The five northern rows already contained 4,629 building pieces, yet just three had bespoke replacements and none had trees. The abrupt change at North Avenue survived a check of every shared ground edge. All 16 joins matched at 2.5 m intervals. The more revealing height problems lay inside the blocks. At Arts Center, one corner of the generic station roof sat 3.3 m below the uphill ground. The inventory gives the five detail teams matched views and a camera for each elevation measurement. [Upper Midtown in daylight](log/rectangle-detail/midtown-upper-day.jpg) · [Same camera at night](log/rectangle-detail/midtown-upper-night.jpg) · [Rectangle detail plan](rectangle-detail-plan.md)


## 2026-11-23 — One board from Five Points to Brookwood

City opens on 19.04 km². The camera looks at (400, −2300), bearing 15°, tilt 35°. Twelve areas mount on open, in connected sections. The north edge lies 636 m beyond the Amtrak stop. The header follows the camera’s mapped neighborhood. Square and downtown remain available by URL. [Previous and new opening, day and night](log/ui/city-rectangle/opening.jpg)

On the Studio desktop, Chrome at 1280 × 753, DPR 1, loaded a production build over localhost with the browser cache disabled. Each entry below is one cold navigation, in seconds from navigation to the first usable City and to all twelve areas mounted. The progressive study initially fetched zero northern row contexts. We then clicked “Show full board” after a 500 ms observation pause. Its second number includes that pause and polling latency. First-ready times were close enough to choose eager loading for the whole-board opening. Physical iPhone/A16 checks are deferred.

| Detail | All rows on open, first / full | Progressive, first / full after request |
|---|---:|---:|
| High | 0.72 / 1.95 | 0.71 / 2.47 |
| Low | 0.73 / 1.85 | 0.69 / 2.38 |

The 5 m grid at Five Points is 323.8 m NAVD88. The inferred rail bed at Brookwood is about 264.5 m, a fall of about 59 m. The four DEM corner heights clockwise from southwest are 320.6, 264.6, 273.8 and 313.5 m. Each outer wall runs from the rendered terrain to one plinth at 234 m. The lowest ground node is 239.9 m. USGS 3DEP supplies the bare-earth observations. Resampling to decimetres, triangle interiors and the local Brookwood rail cut are inferred. [3DEP manifest](../pipeline/prototypes/square-board/brookwood-station/ground.json) · [Brookwood rail survey](brookwood-rail.md)

The table gives the **maximum absolute height difference for each shared edge**. We sampled every 5 m, including both endpoints, and required exact agreement of the encoded elevations. The high/low terrain regression also compares rendered edges every 2.5 m to four decimal places. The Brookwood test repeats the 5 m check after the track cut.

| Edges (each independently sampled) | Samples per edge | Max difference on each |
|---|---:|---:|
| Downtown to King Memorial / Sweet Auburn / north band / north corner / south band / south corner | 73 / 161 / 401 / 157 / 401 / 13 | 0.0 m |
| King Memorial to Sweet Auburn / south corner | 161 / 161 | 0.0 m |
| Sweet Auburn to north corner | 161 | 0.0 m |
| North band to north corner, south band to south corner | 161 each | 0.0 m |
| North band → Midtown south → Midtown central → Midtown upper → Brookwood south → station | 561 per join | 0.0 m |

At 08:50 and 23:10 Eastern on November 23 we inspected the row joins, north end, station and scheduled Crescent at both quality settings. The platform marker and consist remain inferred and illustrative respectively. Panning beyond all four corners stopped at the mounted perimeter. Blocking central Midtown’s elevation file stopped a station jump at z = −2500. Restoring the file and choosing “Show full board” recovered all twelve areas and the overview. [High seams](log/ui/city-rectangle/seams-high.jpg) · [Low seams](log/ui/city-rectangle/seams-low.jpg) · [Station at both tiers](log/ui/city-rectangle/brookwood.jpg)

The old endpoint chord put the Kendeda Canopy Walk 4.18 m below terrain and a campus footway 2.59 m below. Generic bridge treads now sample the terrain across their width and length. Mapped surface crossings without a measured deck use inferred clearance allowances of 2.5 m over a path, 5 m over a roadway and 7 m over rail, plus room for the fascia. Surveyed decks retain their own profiles. At 17th Street the measured lidar profile crests near 280.5 m NAVD88. The modeled underside clears the sampled lower carriageway by over 12 m. Peachtree’s recorded 10.05 m clearance applies to the highway. Clearance over the station rails remains inferred. The five-row tread regression sampled 1,215 rendered road centerline points per tier at 5 m intervals with zero intersections. [Decks, approaches and four corners](log/ui/city-rectangle/elevation.jpg) · [17th Street survey](seventeenth-street.md)

The archived OSM extracts contribute 24 surface rail runs. Mapped tunnels stay hidden, and the station retains its hand-built track. The generic rows use DEM-based foundations and tree placement. The inventory identified 59 buried generic roofs on slopes. The coordinator assigned these to parks after the board merge, with the named Connector decks and MARTA portals also following in detail PRs. All 52 public data files match the 794cbcb release byte-for-byte. Production needs only a web rebuild using that data. On an older checkout missing the five Midtown row directories, run `pnpm data:midtown` before `pnpm build`. The 6,615-byte rail fixture ships in the web bundle. Visitors fetch static assets.

Cross-review identified a short unsurveyed span where propagating a clearance all the way to the bank could raise the abutment. The approach now returns to each bank. A 36 m regression span checks both endpoints and 5 m of clear roadway beneath the crossing. [Square and downtown bridges at both tiers](log/ui/city-rectangle/square-bridges.jpg)

A second review pointed out a distinction in the mapped street geometry. A side path ends on the campus bridge at (−933.90, −2643.57). The bridge now meets the path at that shared vertex. A regression uses the archived campus geometry to keep the junction at the approach height.
## November 23, 2026 — From 10th Street to the lake

Midtown's five rows had 11.2 km² of terrain and zero tree crowns. Atlanta's 2023 canopy classification and the Meta/WRI height map now supply 14,293 inferred crowns, with 5,897 in low detail. The classified fraction nearly doubles from North Avenue to Brookwood station, from 19.9% to 37.4%. Oak Hill finally has a lawn between the trees. The first daylight pass put a tree in Lake Clara Meer, where leaf cover extended past the bank. Using the mapped waterline as a crown exclusion keeps the lake open through both rows. Plazas and lawns are painted on the same 3DEP triangles that support the trunks. Publishing requires staging the Midtown data and rebuilding the web bundle. [Matched park and plaza views, sources and cameras](log/ui/midtown-landscape/README.md)

## November 23, 2026 — The uphill side of a roof

At Sage Parking in the Botanical Garden, the 3DEP grid varies from 271.9 to 287.2 m NAVD88 under one mapped footprint. An 8 m generic mass started at the downhill foundation, leaving the hillside above the roof. The rectangle audit found 59 northern footprints with at least 25 cm of burial at ring vertices. Sampling the perimeter against the terrain triangles, plus every ground node inside each footprint, produced 78 building IDs at risk, including a 40 cm allowance for the low-detail mesh. The fitted buildings keep the downhill footing and their existing height above an inferred finished floor. Parts clipped by a row boundary share one floor. The two-tier regression inspects rendered roof triangles across the five rows. [Sage Parking and Arts Center, day and night](log/ui/midtown-foundations/README.md)

### 2026-11-23 — North Avenue comes above ground

The low concrete building at North Avenue hides a surprisingly long roof. Its diagonal ends span almost 59 m north to south, enough for two rows of six skylights. The plaza now follows the row's 3DEP triangles past four planters to the performance stage. One block north, the three mapped entrances to Tower Square needed separate ground samples. Their nearby DEM nodes differ by almost five metres. We checked the same camera in daylight and full night at both City quality settings. [Sources, estimates and matched views](midtown-marta.md) · [Daylight](log/ui/midtown-marta/north-avenue-high-day.jpg) · [Night](log/ui/midtown-marta/north-avenue-high-night.jpg)

### 2026-11-23 — Midtown's missing pavilion

Two stair houses survived the row extraction, but the 66 × 43 m station between 10th Street and Peachtree Place disappeared. Its mapped outline was tagged as a transit station. We recovered that outline and the two paved plazas from the archived extract. The new open pavilion exposes the coffer ends above the street and keeps the concrete piers separate from the glazed entrance. Nearby ground nodes sit within 0.7 m of each other. [Station notes](midtown-marta.md#midtown-station) · [Daylight](log/ui/midtown-marta/midtown-high-day.jpg) · [Night](log/ui/midtown-marta/midtown-high-night.jpg)

### 2026-11-23 — Share a City camera by URL

A five-number camera link can open the same ground target, bearing, tilt and distance on a production build. The museum test jumped nearly four kilometres north of Five Points and retained its 421 m orbit distance as the Midtown terrain arrived. A malformed camera still opened the Williams preset, and an off-board target stopped at the edge of the loaded terrain. Requires a web rebuild. [Low-tier camera-link check](log/ui/city-camera-query.jpg)

### 2026-11-23 — The Crescent at Peachtree Station

At 08:50 the red cab cheeks of a Charger lead the southbound Crescent away from the depot. At 23:10 the northbound has its headlights at the other end of the island. The same nine vehicles occupy 224.59 m of Main 1 in both views. The timetable supplies the position, the berth is inferred, and the equipment is illustrative. Atlanta sightings turned up a detail that changed the silhouette of the last car. The baggage-dorm has a row of crew-room windows at one end. At night those rooms can stay lit behind the sleepers, with two red markers on the end wall. [Equipment, measurements and dated photographs](crescent-stock.md)

The lab now has eight individual equipment studies and a full formation. Brookwood reuses seven shapes and one material for the train. Its 8,232 triangles take at most nine draws in the main pass, including the windows and lamps. Each body follows the grade and heading between its own truck centres. The following views use localhost, a stopped clock on November 23, and the same City camera at x −176 m, z −4,963 m, bearing −45°, tilt 65°, distance 338 m. This stock change needs only a web rebuild with `pnpm build` against the staged rectangle data.

| Gallery | High quality | Low quality |
|---|---|---|
| Model Lab | [Day](log/crescent/lab-high-day.jpg) · [Night](log/crescent/lab-high-night.jpg) | [Day](log/crescent/lab-low-day.jpg) · [Night](log/crescent/lab-low-night.jpg) |
| Brookwood | [08:50 southbound](log/crescent/brookwood-high-day.jpg) · [23:10 northbound](log/crescent/brookwood-high-night.jpg) | [08:50 southbound](log/crescent/brookwood-low-day.jpg) · [23:10 northbound](log/crescent/brookwood-low-night.jpg) |

### 2026-11-23 — The High and Memorial Arts Building

Across Sifly Piazza, Meier's atrium and Piano's rows of daylight scoops now read as two different buildings. Their roofs share one 126-vertex map outline. Walking its perimeter on the 3DEP grid revealed 7.8 m of relief, enough to expose a basement on the service side. Both museum wings rise from the piazza grade while the foundation drops to the hillside. Across the square, the Memorial Arts Building's illuminated lobby sits behind the tall Peachtree piers. Uses the existing Midtown tile and requires a web rebuild. [Daylight, full night, camera and survey](arts-campus.md)

### 2026-11-23 — One Atlantic Center, West Peachtree at 14th

One Atlantic Center fits a 250 m tower on a footprint barely 52 m across. Its upper Midtown ground samples span only 1.5 m, but its skyline depends on the last 49 m above the shaft. The owner's night photograph shows a dark copper face between illuminated ridges. City now draws those ridges, the collar, pinnacles and finial separately. The shaft follows the mapped footprint down to the local 3DEP grade. [Photographs, dimensions and matched City views on both tiers](midtown-skyline.md#one-atlantic-center)

### 2026-11-23 — Arts Center's two street levels

At Arts Center the lower bus loop and the east entrance look like a single low station on a plan. The nearest ground nodes around its main footprint span 7.2 m. Building the roof from the low end had buried it by 3.3 m at the east entrance. The model now brings a mezzanine out to the plaza, with separate pier lengths down to bus level. A ray through the audited point clears the ground by more than three metres on both terrain meshes. [Sources and elevations](midtown-marta.md#arts-center) · [Daylight](log/ui/midtown-marta/arts-center-high-day.jpg) · [Night](log/ui/midtown-marta/arts-center-high-night.jpg)

### 2026-11-23 — Two Promenade addresses

A 2001 letterhead settled which building was Promenade I. The 36.2 m office at 1200 Peachtree now has its stepped plaza entrance and canopy. Next door, the 211 m tower at 1230 rises through five setbacks to a pale lantern. The low building crosses 9.2 m of terrain relief, nearly twice the variation around the tower. Both foundations now reach the lowest sampled edge. [Promenade evidence and day/night views](midtown-skyline.md#promenade-i-and-ii)

### 2026-11-23 — A gap in the Symphony Tower crown

The 126 m outline at 1180 Peachtree contains both a lower curved wing and a narrower office tower. The architect's 120-foot veil dimension accounts for more than a sixth of the 200 m height. Two bowed glass screens now rise above an exposed flat roof, with separately batched luminous panels and visible truss members between them. The night photograph makes the opening between the screens as legible as the glass. [Architect's photographs, dimensions and four City captures](midtown-skyline.md#1180-peachtree)

### 2026-11-23 — From North Avenue to the Flats

The west stand at Bobby Dodd climbs a 17.7 m grade difference. One generic roof had disappeared 5.65 m into the hillside. Its replacement has two seating decks above the field with a press box at the high side. Across the campus path, the 40-vertex Evans Administration Building now carries the four illuminated TECH signs under a slate spire. [Terrain readings, references and eight City views](tech-campus.md)

## 2026-11-23 — The shadow beyond the west edge

At 08:50 Eastern the Midtown skyline appeared a second time outside the west edge. The studio table was receiving the directional shadow map, leaving dark shapes detached from the buildings that cast them. Turning off shadow reception on the table cleared the silhouettes while retaining shadows on the terrain and plinth. The new canopy also had three sampled pixels of foliage beyond the plinth. Scenery now clips to the four outer edges of the mosaic, allowing crowns to cross interior row joins. The clip follows the rows that have actually mounted, so with the northmost row missing it closes at z = −4900 instead of −5700, and no crowns hang over the table. [Production and corrected morning camera](log/ui/city-perimeter/morning.jpg)

The browser regression renders the full scene from overhead and compares the exterior to the table alone. At 2 m per pixel, the 200 m band around all four edges had 26,737 affected pixels in the original shadow comparison. The staged detail batch returned zero at both tiers. With Chrome and the staged Midtown data present, the test runs under `pnpm test`. The production review camera is `/?view=city&q=high&t=2026-11-23T08:50:00-05:00&speed=0`. This renderer change requires a web rebuild. The accompanying canopy release also requires `pnpm data:midtown`.

### 2026-11-23 — Lifting the Kendeda Canopy Walk out of the hill

The Botanical Garden's canopy walk crosses the seam between two Midtown rows, and City had buried it about 4 m under the hillside as a generic footbridge. USGS 3DEP returned 721 lidar points along the mapped walk but no classified bridge-deck points. The deck appeared instead as a continuous band that descends 6.3 m through the trees, between the canopy above and the bare earth below. I picked the band out of the cross-sections by eye, and the returns confirm a continuous surface along it, so the deck profile is inferred rather than measured. Two published numbers check the pick: the drawn walk is 178.9 m long against the Garden's 600 ft (182.9 m), and it peaks 11.4 m above the ground against "nearly 40 feet". The two row halves now meet on the seam to within 0.1 mm. The surprise was that the walk carries no permanent lights at all. At night it is a dark ribbon among trunks that the Garden wraps in lights each winter. [References, truth tiers and matched day and night views at both tiers](log/ui/kendeda-walk/README.md)

### 2026-11-23 — Two generations of the Georgian Terrace

A single 19-storey extrusion had hidden the original scale of the hotel across from the Fox. Inside the archived source, two building-part ways trace the ten-storey street wing and the 19-storey addition, down to their shared curve. City follows those boundaries and uses the taller glass cylinder to mark the joint. The lowest and highest bare-earth perimeter samples differ by 5.0 m. [Hotel evidence and matched City views](midtown-skyline.md#the-georgian-terrace)

The surprise came from the parts list. Two parts became fifteen once I searched by geometry (any `building:part` whose centroid falls inside the parent) rather than by neighbouring way ids. A newer, finer mapping overlaps the older one, and seven of the fifteen define distinct masses. What looked like an open courtyard on Peachtree is a mapped two-storey infill. Three "rooms" turned out to be canopies on posts over drives. The terrain was the second lesson: the Peachtree sidewalk is 2.5 m above the site-centre grade, so every fixed ground-floor height buried the terrace. The landmark builders now receive a local ground sampler, and the Georgian Terrace seats its deck on the highest Peachtree sample. [Podium view](log/ui/midtown-skyline/terrace-podium-high-day.jpg)

### 2026-11-23 — Two street levels at the Crescent Apartments

The ground beneath Margaret Mitchell House falls almost 3 m from the lawn toward Crescent Avenue. The Peachtree porch meets the high lawn while two separate balconies step up the Crescent elevation. The bay beneath the half-timbered gable and the brick chimney are visible above both. [Eight City views, survey and exterior photographs](margaret-mitchell-house.md)

### 2026-11-23 — Red and Gold come up for air at Brookwood

Between Arts Center and the board's north edge the North Line is visible for only 560 m. It leaves its tunnel in a walled cut beside the Brookwood interchange. The 3DEP grid shows 10 m of earth over the tunnel 20 m behind the mouth, which is why no train should appear south of it. City now runs Red and Gold consists along both mapped mains with each train's own tier and identity, and clips every car at a concrete portal face. The assignment of direction to track is inferred. The portal is illustrative, because the only imagery we could find was aerial. Requires a web rebuild only. [Portal notes and four City views](midtown-marta.md#north-line-portal-and-open-guideway) · [Daylight](log/ui/midtown-marta/north-line-high-day.jpg) · [Night](log/ui/midtown-marta/north-line-low-night.jpg)

### 2026-11-23 — Following the Connector through the Brookwood split

At Peachtree Street the interstate ramp appeared to climb toward the depot. Lidar returns from the open pavement on either side put it at about 260.5 m NAVD88. The road deck overhead measured 273.2 m. Restoring the lower grade there and under the Brookwood flyovers corrected 145 ground nodes. Another surprise came from the nine-lane southbound merge. An I‑75 driver who kept exactly the same lane through Midtown always reached an exit. A single illustrative lane change now carries through traffic all the way downtown. Both branches connect to the existing traffic graph through 103 additional mapped ways. Review caught one seam a test could not: the 25.6 m 10th Street deck kept its full width to the end of each approach, then dropped to an 11 m street. Each approach now tapers along its own lidar blend weight. [Survey and matched renders](midtown-connector.md) · [10th Street before](log/ui/midtown-connector/tenth-before-day.jpg) · [after](log/ui/midtown-connector/tenth-high-day.jpg) · [Brookwood by day](log/ui/midtown-connector/split-high-day.jpg) · [Brookwood at night](log/ui/midtown-connector/split-high-night.jpg)

### 2026-11-23 — A painted fan house on Peachtree Walk

The building City drew as a two-storey office with rows of windows is in fact a windowless MARTA concrete box over the North Line tunnel. Since 2024 it has been one of Midtown's loudest walls. Recolouring the generic box would not have read as the mural, so each painted face now carries its own canvas of hard-edged arcs, discs, triangles and crescents. The canvases use eleven colours sampled by eye from two daytime photographs. The 5.5 m shaft mapped at its south-east corner turned out to be the low striped box in the foreground of the Midtown Alliance photograph. The 3DEP corners differ by 2.0 m, so the parapet stays level and the footings follow the low corner. No night photograph of the finished mural turned up. At night only the small wall packs glow. Requires a web rebuild only. [Sources, estimates and four City views](midtown-marta.md#electric-saturation-fan-house) · [Daylight](log/ui/midtown-marta/electric-saturation-high-day.jpg) · [Night](log/ui/midtown-marta/electric-saturation-high-night.jpg)

### 2026-11-23 — Nothing below ground, anywhere in the rectangle

The elevation inventory listed 8 legacy downtown roofs below the 3DEP surface. Rendering all 12 boards at both quality tiers found 12 genuine cases, and the worst was a small downtown structure sunk 4.82 m into a slope. The first probe flagged far more: porches, steps, a courtyard parking court and the intermediate slabs of parking decks all draw as flat surfaces. Attributing each flat triangle to the footprint under its centroid, and keeping only that footprint's highest surface, separated roofs from finish details. King and Sweet Auburn turned out clean. The fix extends the Midtown floor-datum bake to downtown and the north band, then moves its registration into the one terrain constructor every board shares. With that line removed, the test lists every buried roof by board and id. [Sites, grades, cameras and 44 day and night captures](log/ui/rectangle-roofs/README.md)

### 2026-11-23 — One Atlantic and 191 Peachtree share their stone

Two Johnson/Burgee towers stand 3.1 km apart on Peachtree, and City had drawn them in different languages. One Atlantic had dark blue glass strips, and 191 had a granite atlas with grouped, light-framed windows. Side-by-side photographs show one vocabulary: flamed granite ashlar, light mullion grids and glass grouped over several floors between granite bands. Only the colour, the band module and the crowns differ. The atlas and the ashlar shader moved out of the 191 module into a shared `johnson-burgee.ts`. One Atlantic now wears the same atlas in pink granite, banded every third floor. To prove the refactor left 191 alone, I hashed its geometry, both 216 × 552 textures, its shader source and its night response before and after. The hashes match. The surprise was colour: the pink granite looked brick-red under the City grade at full strength, and ashlar joints at 191's 13% read as brick. One Atlantic uses a paler tone and 8% joints. [Close facade](log/ui/midtown-skyline/one-atlantic-facade-high-day.jpg) · [Notes and sources](midtown-skyline.md#shared-johnsonburgee-facade-2026-11-23)

### 2026-11-23 — Neon on North Avenue

City drew the Varsity as a flat beige box. The rebuild works from Jules Gray's façade grammar: a 28.7 m cream tile front with a wavy maroon parapet, a porthole, and a marquee under a 15 m tapered blade. Each side wall carries 34 accordion panels, every one with a maroon triangle at top and bottom. Across the service lane, a 44 m curb-service canopy follows a 2 m fall in the lot, and the highway "V" faces the Connector. The surprise came from the aerial: the canopy runs parallel to the building, not out toward the street. At night a second emissive mesh lights the red neon apart from the warm storefront, so one building carries two light colours. [Sources, estimates and eight City views](varsity.md)

### 2026-11-23 — A garden wall is not a building

The tallest downhill wall left by the roof fix belonged to a "building" 1.44 m tall, on a footprint with 6.3 m of 3DEP relief. Zoom-20 aerials show a planted terrace behind a retaining wall along the sidewalk, which explains the Overture height. Structures shorter than a door now tuck their uphill side into the slope, with the roof flush with the high ground, so the wall drops from 7.7 m to 6.3 m. The roof test still holds everywhere. No flat-roofed box can be shorter than the slope it sits on, though. The honest next step is to draw this footprint as landscape. [Aerials, rule and before/after views](log/ui/small-structure-floors/README.md)

### 2026-11-23 — The Norcross mains reach the edge of the board

Brookwood's railway used to stop being a model 575 m west and 410 m east of the station. The mapped track continued as thin generic ribbons, and the change of style showed as a step at each seam. Now both mains and the siding carry the same ballast, ties and rails to the edge of the board. That adds 2.3 km of track, with 30 grade anchors from 3DEP bare earth. The surprise was how little structure was needed. No mapped bridge or tunnel crosses either continuation, and the line climbs only about 1.3% toward the west edge. The work turned out to be ground contact. A 5 m grid can leave a flat ballast ribbon floating over a dip, so dips under the track are filled as well as high ground trimmed. The rendered ground now stays 0.11–0.28 m below bed at every 2 m sample on both tiers. [Corridor survey](brookwood-rail.md#corridor-to-the-board-edges) · [West by day](log/ui/brookwood-corridor/west-high-day.jpg) · [Seam before](log/ui/brookwood-corridor/seam-west-before.jpg) · [after](log/ui/brookwood-corridor/seam-west-high-day.jpg)

### 2026-11-23 — Promenade's crown turns cool white

Sam looked at Promenade II at night and spotted what the model had wrong: the stepped crown is drawn in cool white neon, not lamplight. White lines trace every setback corner and frame the faces between them. The lantern and spire glow the same colour, while the offices below stay warm. The fix is a fourth mesh on the landmark. It is unlit, hidden by day, and holds 0.9 m bands on five setbacks, 0.5 m bars on 32 corner fins, and the lantern and spire faces. My first pass used 0.4 m bands, which disappeared completely at the skyline camera's 0.85 m per pixel. A line on a miniature has to be at least a pixel wide. [Close crown at night](log/ui/midtown-skyline/promenade-crown-high-night.jpg)

### 2026-11-23 — The concrete frame at Tower Square

From across the block the 206 m tower reads as rows of dark slots. From the foot of the building the concrete returns extend beyond the glazing and catch new violet and blue light. City now draws the recessed windows and their projecting slab edges on all four banks above the local 304.5 m grade. [Tower Square sources and City views](midtown-skyline.md#tower-square)

### 2026-11-23 — Letting the map say "this is a garden"

Overture marked a 48 × 14 m footprint downtown as a 1.44 m building. The aerials show a retaining wall along the sidewalk, with 6 m of planted slope falling away behind it. City now keeps a short curated list of footprints like this, each with its evidence. For each one it draws a wall and a planted bed draped on the 3DEP surface, in place of the box. A sweep of all 12 boards found no other structure shorter than half its own grade relief, so the list starts with one entry. Before adding entries, it needs an aerial check, not a bigger search. [Mechanism, evidence and day and night views](log/ui/landscape-curation/README.md)

### 2026-11-23 — Grass through the North Line

The Connector agent spotted terrain poking through the North Line north of Brookwood. A tread-versus-terrain sweep, every metre at nine offsets across both mains, found 1,605 breakthroughs, up to 0.71 m. The cause was geometric rather than a bad height. The 3DEP crest the tracks ride is narrower than the 4.2 m tread, and a two-vertex cross-section can only see its edges. MARTA ground sections now level onto the highest rendered ground across their width, and new ballast faces close the raised sides. The first fix lifted the bed right up to each bridge abutment, which would have put a step in the track, so the lift now fades out over 6 m before every in-board end. The sweep finds no breakthrough away from those fades, and at most 0.19 m inside them. Requires a web rebuild only. [Numbers and views](midtown-marta.md#north-line-bed-between-the-portal-and-the-north-edge) · [Daylight](log/ui/midtown-marta/north-bed-high-day.jpg)

### 2026-11-23 — A freight that waits for the Crescent

The Crescent now crosses the whole board on the joined Main 1, and an illustrative Norfolk Southern freight shares the corridor on Main 2. The coordinator set one rule: the freight must never seem to contest the Crescent's berth. A train two tracks over is no real conflict, but at model scale it reads like one. The first version decided once per 20-minute slot, when the slot opened, so a passage could finish smoothly. The browser check and the review then found three ways around it. Before the timetable loads, the train list is empty, so a slot could open "clear" a second before the Crescent appeared. Scrubbing back within a slot reused a stale decision. And a slow device could time out the wait. The final rule is stateless: no freight is visible anywhere on the corridor while a scheduled Crescent is on it. At most twice a day a passage under way disappears when the Crescent enters at an edge, and that is the price of never seeming to contest the berth. [Trains across the corridor](brookwood-rail.md#trains-across-the-corridor) · [Crescent on the west stretch](log/ui/brookwood-corridor/d-crescent-high.jpg) · [Freight past the island](log/ui/brookwood-corridor/d-freight-high.jpg)

### 2026-11-23 — Three vents with no photographs

The North Line breathes through four mapped shafts in Midtown, and not one of them has a findable street-level photograph. Aerial imagery had to do the work. The one-storey fan house off 12th Street shows three round fans in a band along its north edge and a lighter annex on its south step. The row data had dropped it entirely, so City showed an empty lot. A dark low box against the Nine15 garage had been drawn as a generic building. The 5th Street shaft is a flush grate that casts no shadow. The fourth is now inside the Ascent Midtown podium, by its architects' account, so City leaves it out. All three new forms are marked illustrative in the notes. Requires a web rebuild only. [Evidence and views](midtown-marta.md#corridor-vents-from-aerial-evidence) · [Fan house](log/ui/midtown-marta/fan-house-high-day.jpg)

### 2026-11-23 — A ginkgo, and a lab for every tree that follows

Every crown in City has been the same faceted clump tree. Ginkgo comes first because it is Atlanta's showiest November tree. It is also the first species the lab builds from size classes instead of one fixed mesh. Each species takes sapling, young, mature or specimen; a height, spread and trunk calliper from sourced ranges; a seed; and a season driven by the clock's date. The generic tree now sits beside it as the baseline, and it set the budget: 196 triangles per tree at high detail and 156 at low, counted from the meshes City really builds. A ginkgo costs 179–191 and 81. The surprise was the evidence for timing. Articles put Atlanta's peak "into early November", but dated photographs show the High Museum's tree full gold on 27 November 2017 and Carter Center trees still dropping their last leaves on 8 December 2016. The model keeps the trees butter-yellow through 27 November, drops them in three days and leaves a gold carpet into mid-December. OpenStreetMap tags no ginkgos among 1,421 trees and woods on the board. Inventories from the City, Georgia Tech and Trees Atlanta list 338. One of them is the High Museum tree: Atlanta's champion ginkgo, measured at 27.5 m in 2012. Lab changes need only a web rebuild. [All sizes on 23 November](log/ui/tree-species/lab-ginkgo-nov23.jpg) · [Summer](log/ui/tree-species/lab-ginkgo-summer.jpg) · [The drop](log/ui/tree-species/lab-ginkgo-drop.jpg) · [Winter](log/ui/tree-species/lab-ginkgo-winter.jpg) · [Night](log/ui/tree-species/lab-ginkgo-night.jpg) · [Low detail](log/ui/tree-species/lab-ginkgo-low.jpg) · [Generic baseline](log/ui/tree-species/lab-generic-summer.jpg) · [Species notes](tree-species.md)

### 2026-11-23 — Meier's grid and the ramp that pointed the wrong way

Sam's review flagged the High as plain white boxes with a thin grey strip for a ramp. The panel joints were the easy half: a 1.5 m enamel module on every Meier volume. Placing the ramp took more work. The old model aimed it north-east, but OSM maps it as a footway running diagonally to Peachtree, 48 m long. A mapped stair at its head drops about 6 m back to the lawn, which fixes the entry terrace height without a survey. The atrium now reads as a white frame with glass between, not a blue-grey drum. Finding the ginkgo for the tree agent produced a lesson: leaf-off aerials show bare trees mostly as shadows. My first trunk sat at the shadow's root, 4–5 m off. Trees Atlanta's champion register settled it at 27.5 m tall. [Sources, estimates and City views](arts-campus.md)

### 2026-11-23 — A gazebo that was standing in the lake

At Lake Clara Meer, City had drawn the restored gazebo as an 8 m brick box rising out of the water, beside a generic footbridge. The park's own 2002 dock wasn't there at all. 3DEP's hydro-flattened lake gives a measured water surface, 267.4 m NAVD88, at both quality tiers. That fixes the bottom of everything, while the rest comes from photographs. The bridge is now granite, with an arch near each end, square piers, black rails and amber acorn lamps on the approaches. The white-columned gazebo sits on its round platform and glows warm at dusk, as in the photos. The Dockside pier has its four stone posts. No published dimensions exist for any of it, so every height above the water is labelled as an estimate. [References, tiers and day and night views](log/ui/clara-meer/README.md)

### 2026-11-23 — Granite at the park gates

Piedmont Park's two Piedmont Avenue entrances now stand at their OSM gate nodes. At 14th Street, tall rough-granite piers with stepped pyramid caps frame black iron leaves, and low walls sweep out to smaller end piers. At 12th Street, shorter slab-capped piers carry the cut-out PIEDMONT PARK beam, with acorn lamps just inside. Nobody seems to have photographed either gate at night, so the only lights drawn are the documented path lamps. Every dimension is an estimate scaled from the people in the photographs. [References, estimates and day and night views](log/ui/piedmont-gates/README.md)

### 2026-11-23 — Paving Sifly Piazza, minus the lawn

The piazza had been one beige slab. It now has 1.5 × 3 m white concrete slabs with dark joints, café tables along the Memorial and a curb round the lawn. The surprise was the lawn itself. The old slab covered a 330 m² grass plot that OSM maps and the aerial shows tan with dormant turf. The model had paved over it. A mapped stair also leaves the piazza northward and drops 3 m. 3DEP confirms the fall, although the skybridge overhead hides most of the stair. [Sources and City views](arts-campus.md)

### 2026-11-23 — Turning on Midtown's street lights

From above at 10 pm, Midtown looked like downtown with the streets switched off. Its towers already glowed as brightly, but the roads between them were the same blue as the ground. The fix borrowed downtown's own street lights, the same lamps and baked warm pools, with two limits. Street lamps go only on the nine arterials, and pedestrian lamps go only where OSM says a path is lit. That second rule found 404 lit paths, mostly on the Tech campus, and none in Piedmont Park, so the park stays dark, as it should. The 1,712 lamps cost 8 draw calls, and baking them takes 4–6 ms per row. Review moved a few: out of landmark footprints, off the carriageway when a lit sidewalk ran beside it, and back from the row seams, where one row's pool would otherwise stop in a straight line. [Midtown at night](midtown-night.md) · [Before and after](log/ui/midtown-night/compare-wide-night.jpg)

### 2026-11-23 — Atlanta's champion ginkgo turns gold on the Peachtree lawn

The first named tree in City is the High Museum's ginkgo, the city's champion. Trees Atlanta's champion record supplies the trunk position, 1.1 m from an untagged OpenStreetMap tree and on the lawn south of the entry ramp, not in the piazza. The record's size was harder to use. In 2012 the tree measured 27.5 m tall and 26.2 m across. Photographs suggested 17 m by 15 m, and the canopy height map had independently drawn a 17 m crown, 15 m across, 2.8 m from the trunk. Sam split the difference at 20 m by 18 m, marked `inferred`. The tree takes the forked form its photographs show, and the calliper follows its spread to 1.03 m. It replaces the two canopy-map crowns it stands in. Every other generic tree keeps its colour because the skip happens after each crown's seed is drawn. This one tree costs three draws: limbs, leaves and carpet. It goes gold on 15 November, drops its leaves from 28 November and is bare by mid-December. It needs only a web rebuild. [Before and after, captioned](log/ui/tree-species/city-ginkgo-review.jpg) · [Close, 23 Nov](log/ui/tree-species/city-ginkgo-nov23-high.jpg) · [Context](log/ui/tree-species/city-ginkgo-context-day.jpg) · [Night](log/ui/tree-species/city-ginkgo-night-high.jpg) · [Low detail](log/ui/tree-species/city-ginkgo-nov23-low.jpg) · [Summer](log/ui/tree-species/city-ginkgo-summer-high.jpg)

### 2026-11-23 — A truth-tier note that ran under the clock

At Brookwood station two area notes combine into one pill: "Scheduled Crescent · Inferred berth · Illustrative consist & freight · Inferred MARTA track". At 999 px wide the pill ran under the clock card, so its last tier words were hidden, and the light glass let "Inferred berth" fade over the dark road. The pill now measures itself against the menu button and the status card. When it doesn't fit between them, it drops below the top row and wraps, and denser glass keeps every word readable by day and night. Checked at 1440, 999, 768 and 390 px. [999 px before and after](log/ui/area-note/compare-999.jpg) · [Phone](log/ui/area-note/compare-390.jpg)

### 2026-11-23 — A cornice for the Georgian Terrace

The 1911 hotel had the right massing and none of its manners. Its street photographs show a limestone base, a belt cornice, a string course under the top storey, and a deep crowning cornice on modillions that wraps the round corner bay. These are bands under a metre deep, but together they make the wing read as a 1911 building and the 1991 addition as a modern one. The old bands scaled the plan about its centroid, so walls facing into the notches got no cornice at all. The new ones offset each wall along its own normal with mitred corners. [Before and after](log/ui/midtown-skyline/terrace-ornament-compare-day.jpg)

### 2026-11-23 — The back of the house

Sam's review called out the Woodruff's blank stage house and fly tower. The only usable photograph shows the piazza side: precast fins at a steady bay, high slot windows and a plain fly tower above. City now carries that skin round the back, with two louvred screens on the roof. The surprise was how little coverage a performing-arts center's service side gets. I found no photo of the loading dock, and the theatre's technical-specifications PDF is gone. The dock and signage stay out until someone finds a reference. [Sources, gaps and City views](arts-campus.md) · [Before and after](log/ui/culture-review/README.md)

### 2026-11-23 — Turning 3,349 office boxes into houses

Ansley Park, Home Park and the Midtown side streets had been drawn as office parks: flat roofs, parapets and storefront glass on every footprint. City now treats every small house footprint in the rectangle the same way, with no hand placement: 3,349 footprints, from 77 in the north band to 794 in Brookwood south. OSM tags only 116 roof shapes and 115 wall materials. The rest come from the footprint itself. Long rectangles gable, squares turn pyramidal and irregular plans hip, with every eave edge rising to the nearest point on the ridge. Lowering the walls to the eave buried three hillside houses in the roof test, which is how I learned the pass has to run against the rendered ground, not the raw DEM. [Before and after views, per-row counts and tiers](log/ui/residential/README.md)

### 2026-11-23 — One profile for the North Line

A track built from road-style strips takes its height wherever the terrain grid happens to sample. Near Brookwood that meant the North Line dipped 4 m at the foot of each bridge, because 3DEP nodes fell on the abutment walls. The span over I-85 also undulated with every ramp beneath it. City now draws the line from one designed profile from the portal to the north edge, shared by both tracks. It rides the ground crest on the embankment and stays at least 6.9 m above the ground under each span. A 3.5% grade-limited envelope joins the two, and trains read their height from the same numbers. Getting a 1 m zigzag out of the second track took two attempts. The tracks' bridge ends are staggered, so projecting onto the kinked centreline made the height flip at every joint. Mapping each metre of the second track to the matching distance along the first removed it. Requires a web rebuild only. [Before and after over the Connector](log/ui/midtown-marta/guideway-connector-before-after.jpg) · [Notes](midtown-marta.md#north-line-guideway-and-spans)

### 2026-11-23 — A hole at the front door

From above, Sam spotted a dark void exactly where the High's ramp arrives. The notch between the atrium drum and the two entry volumes lies just outside the mapped footprint. City had dropped it to the bare-earth lawn, 6 m below the entry level. A deck at entry level now fills it. The lesson: a model can be right in every elevation photo and still have a hole that only a top-down view reveals. [Before and after](log/ui/culture-review/README.md)

### 2026-11-23 — Moving Atlanta's champion ginkgo six metres

The champion record placed the High Museum's ginkgo by Peachtree Street. Sam saw it there and knew it was wrong. Two Street View panoramas, from the Peachtree sidewalk in December 2025 and from a café terrace in September 2024, settled it. Each was calibrated on Rodin's *The Shade* and then sighted on the forked grey trunk. Their sight lines cross 5.7 m west-southwest of the record point, 6 m from where a little lawn path dead-ends. The surprise was the calibration: both panoramas read 7–11° short of the sculpture's true bearing, which at 22 m would have moved the tree another 4 m. Street View from November 2019 shows the same upright, forked tree. The position is now `inferred`, citing both panoramas. The ramp-clearance test still passes. The orange crown south of the tree stays, because the panoramas show a real oak beside the steps. Only the web needs a rebuild. [Before and after, top-down and from Peachtree](log/ui/tree-species/city-ginkgo-position.jpg) · [Lawn landscaping notes](arts-campus.md#the-ginkgo-lawn-on-peachtree-street-view)

### 2026-11-23 — The towers that were only parts

Upper Midtown was missing several high-rises. ICON Midtown stood two storeys tall over its Whole Foods. The Mayfair Renaissance was a one-storey garage, and 1280 West's twin 37-storey towers were a five-storey block. OpenStreetMap had all of them. It just recorded them as `building:part` ways inside a low parent outline, and the extractor skipped any way without a `building` tag. Teaching it to read parts redrew 254 outlines from their parts and added 11 standalone parts across nine boards. 56 buildings moved by more than 10 m. The first attempt also turned up two lessons about OSM. When a parent's level count describes only its podium, dividing its height by its levels gave Southern Company Gas a 1,008 m tower. And when a single entrance part decided the podium height, Lilli Midtown dropped from 86 m to 3 m. The fixes: scale the tallest part to the parent's reported height, and let only substantial parts cap the remainder. The roof-under-terrain test used to look at each footprint's highest roof, so a buried podium could hide beside its tower. It now checks every part. [Before and after](log/ui/part-towers/README.md)

### 2026-11-23 — Tier notes that follow the trains

The "Inferred MARTA track" note used to appear only when the camera's target sat within 60 m of the North Line guideway. A wider view could show a North Line train with no note at all. The North Line and Brookwood notes now also appear whenever any of their cars is inside the camera frustum, on the kept side of its clip planes, so a train still behind the portal doesn't count. One surprise: the wide Brookwood split camera I first proposed for the test doesn't frame the guideway at all through City's narrow 22° lens. [Before and after](log/ui/area-note/compare-north-line-note.jpg)

### 2026-11-23 — Piers that find the gores

A 235 m concrete box girder carries the North Line over six carriageways at Brookwood. The only two photographs of it show plain single-column piers standing in the gores. City now places piers by searching each span for footprints clear of every rendered lane and mapped road, preferring the longest reach under 45 m. With nothing but lane geometry to go on, it put three piers under Bridge A within a few metres of the gores the photographs suggest: 114, 156 and 206 m against roughly 119–129, 159–169 and 204–219 m. A fourth went at 270 m. Pipe railings, cast abutment walls and one small deck lamp complete the spans. Requires a web rebuild only. [From the photo's angle, before and after](log/ui/midtown-marta/spans-i85-before-after.jpg)

### 2026-11-23 — A garden kit in one draw call

The lawns around landmarks were flat green paint. City now has a small kit of landscape pieces: flower beds with curbs and seasonal colour, clipped hedges, shrub rows, retaining edges, seat walls, stair runs and stepped terraces. They share one vertex-coloured mesh, so a whole garden is a single draw. The demo garden on a 2.4 m bank costs 1,912 triangles at high and 1,184 at low. Two things came from the first consumers before anything shipped. The High Museum team needed stairs between surveyed landings (290.4 m to 296.4 m), not just between whatever ground lay at each end. The ginkgo's Street View survey showed a raised mulch mound. [The API, triangle counts and lab views](log/ui/landscape-primitives/README.md)

### 2026-11-23 — Downtown's parts come from Overture

Downtown's generic buildings come from Overture, not straight from OpenStreetMap, and Overture keeps building parts in a separate `building_part` table linked by `building_id`. The downtown box holds 581 parts under 123 parents, 71 of them on the staged board. The surprise was how many of the worst cases had already been fixed by hand. Georgia-Pacific was drawn 50 m tall against 212 m of mapped parts, and the Marriott Marquis 20 m against 169 m. But those, and the Hyatt, Omni, Sam Nunn, Georgia Power, Floyd and Grady, are all custom landmarks that replace their footprint. The generic buildings that change most are Peachtree Towers (31 m to 83 m) and The Mix (22 m to 86 m). Overture parts sometimes carry no height at all. Copying the parent's height into them would have stacked a second 212 m tower beside Georgia-Pacific's real one, so a data-less part inherits the parent's height only when no other part already reports it. [Downtown before and after](log/ui/part-towers/README.md#downtown-overture)

### 2026-11-23 — Three agents, one lawn

The High's Peachtree lawn shows how the studio now splits work. The tree agent placed the champion ginkgo from Street View and wrote up what grows round it. The parks agent shipped reusable primitives for beds, hedges and stairs. This change composes them: a mulch mound under the ginkgo, shrubs along the ramp and the granite Peachtree steps, in one 1-draw mesh. Ownership turned out to be the subtle part. The oak beside the steps is a generic canopy crown and the lamp belongs to the street-light layer, so drawing either again here would double it. [Before and after](log/ui/culture-review/README.md)

### 2026-11-23 — The ginkgo goes where the path ends

The second move was smaller than it should have been. I had triangulated the High Museum ginkgo from two Street View panoramas. Sam, who knows the lawn, saw it still crowding the ramp and pointed to where the little lawn path dead-ends. Re-measuring explained the gap. The Peachtree panorama, measured against Rodin's *The Shade* in the same frame, agrees with Sam to within about 2 m. The second panorama's "trunk" belongs to a glossy-leaved tree by the café, probably a magnolia. The trunk now stands 1.2 m past the path end, 14 m from the ramp centreline. The nearest leaves are 2.6 m outside the ramp in plan and at least 9.5 m up. The lesson: one panorama calibrated on a landmark is a check. Two panoramas that each might be sighting a different tree are not a triangulation. Web rebuild only. [Before, after and the Street View check](log/ui/tree-species/city-ginkgo-path-end.jpg)

### 2026-11-23 — The Charger gets its real face

Sam's review of the Crescent said the locomotive's front was missing its detail and its stripes looked wrong. Checking it against dated Crescent photos found three errors in the model itself. Its truck centres were 14.0 m; the Siemens data sheet gives 12.44. The cab door sat 4.4 m behind the nose instead of 2.5. The white side stripe ran from just behind the cab, about 5 m ahead of its real position. The new ALC-42 wears Phase VII, the scheme on about 93% of the fleet, including #359 leading train 20 at Gilbert, Virginia, in May 2025. It has a black windscreen band with two panes, a centre post and parked wipers, blank number boards, twin LED headlights, lamp "eyes" with ditch lights, and a red cab cap edged by a white arc that runs over the cab door to the roof. Sam's "#1405" turned out to be a frame from a promotional render, since no Amtrak unit carries that number. Phase VI still leads some Crescents (#305 in Atlanta, May 2025), so the lab keeps it as a variant. The Charger costs 1,610 triangles, and the nine-unit train rises from 8,232 to 8,622. It still uses one material. Only a web rebuild is needed. [Front: photo, before, after](log/crescent/charger/charger-front.jpg) · [Three-quarter](log/crescent/charger/charger-side.jpg) · [Elevation, both schemes](log/crescent/charger/charger-elevation.jpg) · [Night](log/crescent/charger/charger-night.jpg) · [Livery notes](crescent-stock.md#charger-liveries)
### 2026-11-23 — A2c, step 1: four glass places

Sam approved the A2c interface today, and step 1 is now behind `?ui=next`. It puts every control in one of four fixed places, each 8 px from the edges. The subject card sits top-left with the place, the time and a confidence line. The app bar sits bottom-left with Menu · Map · City · Models. The camera column sits bottom-right with the compass and zoom, and the detail panel sits on the right. "Sim Atlanta" no longer appears on screen. The confidence line follows one tested rule: it reads Live only at the real present with the MARTA feed up. A shifted clock reads "Timetable · illustrative sky · Now", and Now is a button that also strips `?t` from the URL so a reload stays live. The OpenStreetMap credit is now a 12 px line with a halo instead of a MapLibre box. It fades after 5 s on screen, and City's loading plate doesn't count toward that, or on the first pan. After that it lives in the menu. The hint now matches the view: on Map it says "Drag to move · scroll to zoom", not the City "WASD" line. The surprise came in the Orca browser. Any emulated viewport taller than the window, about 776 px, captured a duplicated strip at the bottom, so desktop checks ran at 1440×760. The old UI is unchanged without the flag. [City before and after](log/ui/a2c/step1-city-compare.jpg) · [Phone](log/ui/a2c/step1-phone-compare.jpg) · [Board vs build, Map](log/ui/a2c/step1-board-map.jpg) · [Board vs build, night](log/ui/a2c/step1-board-night.jpg)

### 2026-11-23 — Houses that stop looking like offices

Pitched roofs weren't enough: under them, every house still wore an office facade, a regular grid of small windows on flat paint. Street View of Ansley Park's Westminster Drive and Home Park's State Street set the brief. City's houses now have clapboard, brick, cedar-shingle and stucco walls with a masonry foundation band, paired double-hung windows in white trim, some with shutters, and a front door facing the street on a stoop or porch. Ansley defaults to two storeys and Home Park's small bungalows to one. Long footprints that read as barns get side gables, and the tall gables facing the street get dormers. All of it adds about 100 triangles a house, with no extra draws. [Before and after views, references and the budget](log/ui/residential-v2/README.md)

### 2026-11-23 — Cars north of North Avenue

Downtown's arterials had traffic and Midtown's had none. Midtown now reuses downtown's engine and its HPMS rules, so the two read alike: 204 Midtown road pieces matched to federal traffic counts. Two surprises came from HPMS naming. Peachtree's records are filed under "ALPHARETTA HIGHWAY;PEACHTREE STREET", and Spring Street's under "9SO", so a matcher that read only the first name lost almost half of each. The fix reads every listed name and trusts a route ID only when it names a single street. That rule correctly refuses SR 9's "Roswell Road", which spans three Midtown streets. [Before and after](log/ui/midtown-traffic/compare-peachtree-traffic.jpg)

### 2026-11-23 — Four ways to draw a ginkgo

The faceted clump that suits an oak makes a ginkgo look like balloons on sticks. Ginkgo foliage runs along the limbs in upswept sprays. The lab now lays the same sprays along one shared limb skeleton and dresses them four ways: faceted sleeves, three-triangle fan chips on spur shoots, alpha-cut leaf cards, and storybook flame facets. The surprise was the ink pass. With the outlines switched off, the leaf cards make the leafiest crown of the four. With them on, every cutout leaf gets its own black edge and the gold turns to soot. Sleeves and flames cost 185 triangles a tree and cards 145, all under the generic tree's 196. Fan chips cost 1,265 up close but swap to sleeves beyond 60 m, so 300 distant trees cost the same as sleeves. Sam picks before anything reaches City. Lab only, web rebuild. [Sapling](log/ui/tree-species/variants-sapling.jpg) · [Young](log/ui/tree-species/variants-young.jpg) · [Mature](log/ui/tree-species/variants-mature.jpg) · [Specimen](log/ui/tree-species/variants-specimen.jpg)
### 2026-11-23 — A2c: the Map keeps its credit

Sam overrode the brief on one point from step 1. On the 2D Map, the "© OpenStreetMap contributors · OpenMapTiles" line now stays put and never fades. City still fades it after the first move or 5 s, and switching back to Map brings it back at once. Both names now link to their sources. At night the line uses the night secondary ink with a dark halo, because the day halo turned into a pale smudge on the dark basemap. [Map, day and night](log/ui/a2c/credit-map-persistent.jpg)

### 2026-11-23 — A tunnel you cannot see through

Sam's note was blunt: you could see the hillside straight through the North Line portal. The 2026-11-23 hood was a roof on two walls with a dark panel 6.7 m back, and from above it read as a canopy. The fix is a headwall set into the slope, its height taken from the rendered ground behind the mouth, with wing walls down the cut. Earth now closes over the box, and the tube runs 60 m into the hill, fading to black over its first 18 m. Trains are now clipped 5 m inside the mouth, so they enter the dark before they disappear. Two crown lamps and a faint warm glow just inside mark it at night; with no photograph to go on, both are illustrative. The earth cap first z-fought with the terrain in zig-zag stripes. Drawing only the parts that stand 0.2 m clear of the ground cured it. Requires a web rebuild only. [Before and after](log/ui/midtown-marta/portal-mouth-before-after.jpg)
### 2026-11-23 — A2c, step 3: Time & weather in the subject card

Under `?ui=next`, tapping the time now grows the subject card into Time & weather; on a phone it opens as a bottom sheet. The panel has a date button and a slider marked −12 h · Now · +12 h, filled from Now to the chosen time. Speed offers Pause, 1× and 30×, and Weather offers Auto, Clear, Rain, Fog and Storm, followed by a quiet Back to now. A link can open at another speed, such as `?speed=600`, and that speed then shows as the selected segment. When you drag the slider on a phone, the sheet shrinks to just the time and the slider, pinned under your finger, so the city stays visible. A tap doesn't collapse it. The card also stopped saying "Midtown" over the whole 15 km board: once the view is more than 6 km across, it reads "Metro Atlanta". An illustrative sky now names its condition ("Clear") without a temperature. At the present, a failed weather fetch shows no condition at all, never a guessed "Clear" in the observed slot. Review caught the surprise: the first date picker added 24-hour days, so jumping across a DST change, or from 11:30 PM, landed on the wrong day. It now keeps the Atlanta wall-clock time. [Board vs build](log/ui/a2c/step3-board-time.jpg) · [Phone](log/ui/a2c/step3-phone-time.jpg) · [Metro Atlanta](log/ui/a2c/step3-metro.jpg)


### 2026-11-23 — The napkin holder curves in

1180 Peachtree's crown is the one Midtown shape people name, and we had it backwards. Our two glass fins flared outward. Seen end-on in the owner's aerial, the real veils lean about 7.8 m in toward each other over their 36.6 m, leaving the tips about 15 m apart over a 30 m-wide roof. The fix needed more segments than a flat billboard: 8 rows by 10 columns per veil is enough for the curve to read at both quality tiers. The first pass used 20 by 10 and drowned the crown in black ink, because every mullion drew its own outline. The tower body lost its random tile shades for one curtain-wall texture. The wing gained the roof garden Sam remembered: an oval lawn around a white pavilion, 68 m up. [Crown before and after](log/ui/midtown-skyline/napkin-crown-compare-day.jpg)

### 2026-11-23 — Why the Crescent's cars aren't the same height

Sam's second note was that the cars looked like different heights and should match. They shouldn't. Amfleet II stands 12 ft 8 in and Viewliner 14 ft, and a June 2026 photograph of train 20 at Elizabeth shows the same 0.41 m step where the coaches meet the diner. What does line up on the real train is everything below the roof. The lower window rows share 2.48–3.10 m, and the red sill lines run along the foot of the fluting at about 1.45 m. The model had both wrong. The Amfleet's red stripe ran *under* a navy band that sat too high, when Phase VI puts red/white/red pinstripes *above* a blue band that runs 0.4 m below the windows. The sill line sat 0.4 m too high on a side that tucked in too early. The Viewliners wore thin red and blue lines with silver between, a stand-in for Phase IIIB's three equal red, white and blue bands. Repaints made it a mix. Two of the three coaches on train 20 on 24 May 2025 were already Phase VII, so the formation now runs two Phase VII coaches and one Phase VI, and the lab gains a Phase VII coach. The nine-unit train rises from 8,622 to 8,914 triangles, with no new draws. Only a web rebuild is needed. [Roof step: photo and labelled lab](log/crescent/cars/roof-step.jpg) · [Full consist](log/crescent/cars/consist.jpg) · [Side elevation](log/crescent/cars/consist-side.jpg) · [Notes](crescent-stock.md#car-liveries-and-the-roof-step)


### 2026-11-23 — Piers that miss the lanes

Sam noticed that the Midtown bridges over the Connector floated: no deck from the survey had a single support. The North Line spans had just gained piers with a footprint test that avoids every rendered lane, road and railway, so the street and freeway decks now share it. At first it found no room at all on North Avenue or 10th Street. The culprit was the mapped freeway centreline, which the test widened to a generic 14 m road and so buried the 5 m median. The rendered lanes already describe the freeway exactly, so the centreline was dropped from the obstacle list, and both bridges now stand on a median pier. Requires a web rebuild only. [10th Street before and after](log/ui/midtown-piers/compare-10th-street.jpg)


### 2026-11-23 — The hill was inside the tunnel

The first portal fix added a headwall and a dark tube, and Sam still saw green in the mouth. He also preferred the old twin hoods. The green was never sky behind the hood. A 5 m terrain grid blends the hillside over the tunnel into the cut floor, so the ground mesh climbed about a metre inside the tube. No amount of interior geometry can hide terrain that sits in front of it. The fix cuts a 10 m opening in the terrain under the hood, down to just below the rail. The twin hoods return as a closed, double-sided tube that fades to black. The crown lamps stay. Requires a web rebuild only. [Before and after, cropped](log/ui/midtown-marta/portal-hoods-oblique-before-after.jpg)

### 2026-11-23 — An Airo coach for a train that isn't coming to Atlanta (yet)

Sam's photos of the new Airo trainset showed dark-blue cars with lighter blue panels between white diagonal swooshes. They prompted the whole Crescent review, but Airo doesn't run on the Crescent. Its routes are corridor services from the Northeast Regional to the Cascades. So the Airo coach got its own lab entry instead of a place in the train. The envelope comes from the Siemens data sheet: 25.9 m long and 4.44 m over the HVAC, slightly taller than a Viewliner. The scheme came from Amtrak's promotional renders, and the surprise was its logic. The midnight blue isn't the body colour; it marks the door zones at each end. Two white diagonals that lean the same way hand over to lighter blue panels above and below one continuous window strip, and at night that strip glows as a single ribbon. No free photograph of an east-coast Airo car exists yet, so the renders stay out of the repository and the Seattle Cascades delivery checks proportions. Lab only, so only a web rebuild is needed. [Lab views](log/crescent/airo/airo-lab.jpg) · [Proportions](log/crescent/airo/airo-proportions.jpg)


### 2026-11-23 — Ink that leaves the gold alone

The leaf cards Sam liked lost their colour to the ink pass. That pass outlines any depth jump, and every cut-out leaf is a depth jump against the sky behind it. The fix borrows a spare channel. Foliage now writes a small code into the colour buffer's alpha, which every opaque surface sets to 1, and the ink pass reads it. Between two foliage pixels it draws nothing. At a foliage edge it draws only if the outside stays clear 4 and 8 pixels further out, so a gap between leaves no longer counts as a silhouette. Warm ochre replaces near-black ink on the crown. Buildings take the old code path untouched. The guardrails held. In a 20-tree grove with the camera standing among the trunks, cards draw 3,000 triangles in 4 calls. The fan-tip hybrid draws 5,400 on its 8 nearest trees, and no fans at all on the low tier. Leaf overdraw fell from 3.0 layers per covered pixel for the clump ginkgo to 1.5 for cards. The first measurement had undercounted green crowns, which a self-review caught. City's ink skips the foliage test entirely until a marked species arrives. Lab only, web rebuild. [Compare sheet](log/ui/tree-species/variants-c-family.jpg)

### 2026-11-23 — Pocket nature

The first garden kit was honest about its cost but not much to look at: diamond flowers, brown mulch, conical shrubs and flat green. The flowers are now blade tufts with blooms on top, in drifts of two or three colours. Beds are dark, crumbly and mounded behind a spade-cut edge. Shrubs are rounded, leafy masses, and hedges have soft tops. A new set of ground covers (mown turf, meadow, worn earth, mulch, pine straw and leaf litter) shares one shader, so a garden is still two draws. The bug that surprised me: a 32 m turf patch's outline fill was one flat triangle across a 2.4 m bank, hiding a seat wall under a floating lawn. Every patch now drapes its own triangulation. [Before and after at the same lab camera, both tiers, and the High lawn](log/ui/garden-polish/README.md)

### 2026-11-23 — Follow anything that moves, and say when it is underground

Follow used to be a Blue Line prototype behind `?follow=1`, and it ended at the downtown edge even on the 2.8 × 6.8 km board. It is now on by default (`?follow=0` turns it off) for every MARTA rail line, the scheduled Crescent and live MARTA buses. It runs to the edge of whatever rows have mounted. The hard part was Red and Gold under Midtown: City draws no train there, and "no car drawn" is not evidence of a tunnel, since a train is equally undrawn when its row is still loading. The archived OSM extracts settled it. Twenty North Line ways tagged `tunnel=yes` run from z −1300 to the Brookwood portal at z −5140, and the follow card says "Underground · mapped tunnel" only within 20 m of them. Over the open north-band bridge it says "out of view" instead. Downtown Red and Gold also stay "out of view", because the baked downtown rail cover only covers Blue and Green and there is no downtown OSM extract yet.

Two bugs only showed up in the browser. A stationary train lost the camera when a Midtown row finished loading and recentred on the remembered link point. Follow had compared against its own last focus instead of the real camera target. A review link also picked a downtown train, because the nearest Red train's row had not mounted yet. Links now choose within the full board and wait up to 20 s for that row. Live checks went through production's cached `/api` endpoints, not a local key, and covered a live Red train at North Avenue and bus 3733 downtown. Night live remains unchecked. After #226 moved the portal clip 5 m inside the mouth, a car now counts as drawn while any of its length is on the kept side of its clip planes. The card therefore switches at the exact moment the last car vanishes: southbound Gold 46740 at 13:14 flipped when its source position was 73 m inside the mouth, which is half a consist plus the 5 m vanish depth. [Review sheets](log/ui/follow/README.md)
### 2026-11-23 — A2c, step 4: one detail panel, and tiers only where they count

Under `?ui=next`, the right side of the screen is now a single detail panel. On a phone it becomes a bottom sheet, and the app bar steps aside. The panel holds the selected train, the Key, or About & credits, and it is only as tall as its content. About fills the height above the camera column and scrolls inside. The newer content replaces the older one, and a back row ("‹ To Doraville", or "‹ Key") returns to it. Escape steps back the same way. The panel adopts the page's existing card, so Follow keeps working without changes. Sam's new tier rule (#231) arrived midway through, so the step changed course. The corner now says only Live or Timetable, and "illustrative sky" is gone. Away from the present the sky is an icon, with no words. Brookwood and North Line tier notes stay off screen, while load failures still show. Every selected train, bus and freight train shows a chip on each fact instead: next stop Live, cars Illustrative, and a scheduled position marked "Timetable; delays not shown". The lesson came from a near-miss. A squash-and-reset onto a main that had moved quietly reverted another agent's overpass piers, and only the code review caught it. The branch is now rebuilt from a patch of the UI files alone. [Train card vs board](log/ui/a2c/step4-board-train.jpg) · [Key with back row](log/ui/a2c/step4-board-key.jpg) · [About](log/ui/a2c/step4-board-about.jpg) · [Phone sheet](log/ui/a2c/step4-phone.jpg)


### 2026-11-23 — The Biltmore gets its letters back

The 1924 Biltmore had been drawn as a 65 m blue glass box. It is now brick on a limestone base with the Georgian Terrace's cornice kit, which moved into a shared module so other historic buildings can use it. The two WSB masts on its roof, 95 m apart, spell BILTMORE down each side in red neon. The first night render showed a huge black rectangle over the building: the horizontal mast bars were widened along their own length, so their triangles had zero area and NaN normals, and the bloom pass smeared those NaNs into a square. A test now rejects NaN normals. [Before and after](log/ui/midtown-skyline/biltmore-front-compare-day.jpg)

### 2026-11-23 — Tiers move from the scene to the cards

Sam's new rule (#231) takes truth-tier words out of the scene. The ambient notes at Brookwood ("Scheduled Crescent · Inferred berth · …") and on the North Line ("Inferred MARTA track") are gone, and the cards carry their content. The Crescent card, in both the current and A2c UIs, gains a "Brookwood berth · inferred berth" row, and any car tapped on the North Line's open cut shows "inferred track". The freight card already said illustrative. Checking the old note's screenshot turned up a mislabel: the consist I had circled as a North Line train was the illustrative freight on Main 2. Tapping it in the browser settled the question, and the caption is corrected. Requires a web rebuild only. [Before and after](log/ui/area-note/compare-tiers-on-cards.jpg)

### 2026-11-23 — 1180's garden and its lit crown

Sam's third note on 1180 Peachtree moved from shape to life. The 68 m garden gained mounded beds, ornamental grasses, a louvred drum and a row of crape myrtles. The trees are stand-ins tagged for the tree lab's species model, which Sam hasn't approved yet. Inside the crown, a white lattice now sits behind the veil glass. At night the crown glows cool white-green and the lattice shows through, which also tamed the earlier blown-out white wedges. A thin light line climbs each veil's curved edge. [Night before and after](log/ui/midtown-skyline/garden2-sam-compare-night.jpg)



### 2026-11-23 — Turning the ground down

The new ground covers were a hit, but Sam found them "almost strenuous to look at". The fix was to measure them: the default lawn's luminance spread was 4 % of its value, and the earth and pine straw ran over 15 %. Now every cover is lighter, in the board ground's own colour family, and the everyday lawn varies by about 1.6 %. Mow stripes moved to a separate "manicured" turf, kept for the few lawns that really are striped. The lesson: ground texture should be felt, not seen. Buildings, trains and trees carry the picture. [Measurements and before/after views](log/ui/ground-calm/README.md)
### 2026-11-23 — A2c, step 2: City moves like a map

Under `?ui=next`, City's camera now behaves like Apple or Google Maps instead of a 3D viewer. Drag pans. Right-drag, or Ctrl-drag, turns and tilts. Scroll and double-click zoom toward the cursor, and in a test double-click took the scale from 167 to 77 mm per pixel. On touch, one finger pans, pinch zooms, two fingers dragged up or down tilt, and twisting two fingers turns the view. A 30° clockwise twist moved the bearing down by exactly 30°, so the map turns with the fingers. OrbitControls already handled most of this: changing its button map and switching on `zoomToCursor` covered the mouse, and its own Ctrl-plus-pan path supplies Ctrl-drag rotation. Only the twist and the double tap needed new code, about 80 lines. Every gesture still runs through City's `manualCamera()`, so any touch ends Follow (#238), as agreed with the Follow agent. The surprise was in testing. A background browser tab draws no frames, and OrbitControls applies input in its frame update, so synthetic drags appeared to do nothing until a screenshot forced a frame. Review then caught a real-device bug that the synthetic test missed: OrbitControls ends its touch state after our tap handler runs, so double-tap now zooms on the next tick. It needs only a web rebuild. [Before and after](log/ui/a2c/step2-gestures.jpg)


### 2026-11-23 — A temple on West Peachtree

The 1941 Academy of Medicine is small, a single tall storey on a raised base, so its generic brick extrusion hid it among the towers. It now reads from above the way it does from the sidewalk: a cream portico, green copper hips, and the lantern with its half-round windows. The mapped outline already traced the portico bump and the rounded rear, so the shared ornament kit and a few hip roofs were enough to bring it back. [Before and after](log/ui/midtown-skyline/academy-compare-day.jpg)

### 2026-11-23 — A2c, step 5: share exactly what you see

Under `?ui=next`, the camera column has a Share button. It opens "Share this view", a small panel beside the column on desktop and a sheet on phones. A **Live** link carries no time, so it opens at the viewer's present. **Freeze this moment** adds `t=…&speed=0` for the moment the panel opened. If the clock is already shifted, Freeze is preselected. City links reuse #166's `cam=x,z,bearing,tilt,distance` format, through a new formatter that round-trips its parser; Map links carry MapLibre's own hash. A link from a moved camera (200, −1500, bearing 25°, tilt 50°, 600 m, 9:30 PM) reopened on exactly those five numbers and the same paused minute. Two review catches were subtle. The frozen time was being re-read at the moment of copying, so at 30× the link drifted about 10 minutes from the time the panel showed. And while City was still loading, Share would have handed out a Map link. Weather choices are not in the link yet. It needs only a web rebuild. [Desktop, phone and column](log/ui/a2c/step5-share.jpg)

### 2026-11-23 — The Woman's Club gets its turrets

The Wimbish House is one of the last Gilded Age mansions on Peachtree, and City had it as a flat two-storey slab, because OSM records a single height for the house and the club's later ballroom wing. The building parts separated them. The 1898 house now rises to its slate hip roof with a turret, a drum bay, twin dormers and the arched loggia, and the wing stays plain behind it. [Before and after](log/ui/midtown-skyline/wimbish-compare-day.jpg)

### 2026-11-23 — The Ponce was there all along

The Ponce de Leon Apartments seemed to be missing from the map until a search for the old name turned up a building mapped as "Ponce Condominium", which keeps the 1913 name in `old_name`. Its curved front, colonnade and the two belvederes across Ponce from the Georgian Terrace now frame the Fox corner from both sides with period buildings. [Before and after](log/ui/midtown-skyline/ponce-compare-day.jpg)

### 2026-11-23 — A2c, step 6: the menu, and Graphics you can change mid-flight

Under `?ui=next`, the menu now matches the approved board. It opens upward from the app bar with no title block, and on phones it is a sheet. It holds Key and About & credits, then Graphics (Auto, High, Low, with the caption "Low draws at standard resolution with simpler shadows, fewer leaves and less rain. Good for older phones"), then "Built by Sam Solomon ↗", X and Instagram, then the map-data credit in small print. The menu button turns into × while it's open. Graphics maps onto City's existing `low` path, which used to be reachable only through `?q=` or a phone check. Choosing Low disposes City and rebuilds it on the low tier at the exact camera: 565, −3965, −101°, 55°, 421 m before and after. The choice is remembered per viewer in browser storage, and a menu choice replaces a `?q=` from the link. The old "About this City view" popover row is gone, because About now explains what is illustrative. It needs only a web rebuild. [Board vs build, and phone](log/ui/a2c/step6-menu.jpg)


### 2026-11-23 — Composing a house front

Sam's verdict on the textured houses was "a dormitory": every wall carried the same evenly spaced windows. A shader can tile a wall, but it can't tell a front from a side. So windows became a few quads per wall, laid out by style. Colonials get a centred door between symmetric pairs, Craftsman houses an off-centre door under a porch beside a ribbon of lights, and Tudors a door beside a steep front gable. Side walls get one or two windows, rears fewer and smaller, and gable ends an attic light. Storeys finally read: eaves sit at 3.2, 6.2 and 9.2 m with a trim belt at each floor. The cost is about 90 triangles a house, still in the existing building draw. [Lab grid, swatch sheet and before/after views](log/ui/residential-v2c/README.md)

### 2026-11-23 — Handing a timetable trip to the live train

MARTA's live rail feed names vehicles (`marta:train:407`), not trips. So when live data replaced the timetable, a followed trip simply vanished, and Follow ended with "trip unavailable". It now hands off to the nearest train of the other tier on the same route, within 60° of its heading and 2.5 km of its last position. Red trains in one direction run about 10 km apart, so that radius absorbs a minute or two of timetable drift without reaching the next train. In a real-clock test with the feed held back 25 s, a southbound timetable trip handed to live #407, 450 m north of it, and skipped a northbound live train only slightly farther away. Because nothing in the feed proves it is the same train, the card says "matched to the nearest live train" with an Inferred chip. [Review sheet](log/ui/follow/live-handoff.jpg)

### 2026-11-23 — Black soil that isn't a hole

Formal beds want freshly composted, almost black soil, and almost black is exactly what reads as a missing triangle from across the board. The new `rich-black` soil keeps a calm crumble up close, uses a slightly lifted set on the low tier, and lifts only the darkest colours toward a dark grey-brown with distance. [Near, far and both tiers](log/ui/rich-black-soil/README.md)

### 2026-11-23 — The streetcar's sweeps, and a car that bends

The Atlanta Streetcar joins the lab as a Siemens S70, built from Siemens's Atlanta data sheet (24.11 m, 2.65 m wide, 3.84 m with the pantograph down) and dated photos from 2016 to 2020. The data-sheet drawing settled what the photos couldn't: three body sections, two long end sections and a short 4.3 m centre section under the pantograph, with all four doors a side in the end sections. The livery took three passes. The first two drew the violet, teal and lime as thin stripes, but in the 2020 broadside they are bold shapes anchored to the mid-section door. Teal drops through the door, a lime wedge tapers from the roof, and three bands fall to the cab's bottom corner. Another agent is bringing streetcars into City, so the car is also exported as three section geometries, each with two pivots on the track, so it can bend round Edgewood and Auburn corners instead of cutting across them. No free photograph from 2021–2026 or at night exists. The relaunch press photo in January 2026 shows the same livery, and night lighting is inferred. It's lab only, so only a web rebuild is needed. [Front three-quarter](log/streetcar/s70-front34.jpg) · [Side](log/streetcar/s70-side.jpg) · [Night](log/streetcar/s70-rear-night.jpg) · [Notes](atlanta-streetcar.md)


### 2026-11-23 — Card tiers that follow the train

Review found two ways #239's card rows could overstate a tier. Every tapped Crescent car claimed the inferred Brookwood berth, even out on a continuation, because the flag was attached to the whole Brookwood model. And both rows were captured once at tap time, so "inferred track" stayed on a North Line card after the train had gone back underground, and never appeared for a link follow. City now reports per train, on every card refresh, whether a car is drawn on the North Line open cut, and whether a Crescent consist is berthed within 3 m of its island berth. Requires a web rebuild only. [Crescent card on the stretch and at the island](log/ui/area-note/compare-crescent-berth-card.jpg)

### 2026-11-23 — Two oaks, and why a tree needs branches before leaves

The willow oak and water oak are Atlanta's two most common oaks, so they are the first species after the ginkgo to reach the model lab. Each comes in three renderings for Sam to choose from.

My first pass filled each species' crown outline with evenly spaced leaf cards. It looked tidy, and every tree looked the same. Sam's ginkgo review put the reason plainly: you recognise a species by how its leaves hang from the branches, not by its colour or outline. The oaks now carry their foliage the way the branches do. Each scaffold limb ends in a rounded mass of small leaf clusters, lit on top and shaded beneath, with sky between the masses. The skeleton is built from those masses, so every limb ends inside one.

**The leaves still fit the budget.** Every option costs 191–193 triangles at high detail and 81–105 at low, against the generic tree's 196/156. The leading option uses the ginkgo's chosen technique: leaf cards with warm, silhouette-only ink, plus leaf tips on the eight nearest trees.

**Leaves fall one at a time.** Each painted leaf in the atlas stores its own drop order in its alpha. A card throws away the leaves above its tree's leaf share, so a crown thins evenly instead of losing whole clumps. That matters for the water oak, which is semi-evergreen this far south. USA-NPN puts its crown at about 37% in December, and the lab shows that thin, see-through crown on 20 December.

**The numbers are real.** Sizes come from NC State, Clemson and UF, from 478 willow oaks and 446 water oaks measured on the Georgia Tech campus, and from Trees Atlanta's champions. One "champion" willow oak is listed at 41.9 m, far above every other record, and is probably an error.

**Some evidence is missing.** Commons has no full-tree photograph of either oak taken in Georgia, so the sheets compare against Mississippi, Arlington and Virginia trees, and the Atlanta calendar is inferred from North Carolina and Alabama phenology. [Willow oak sheet](log/ui/tree-species/options-willow-oak.jpg) · [Water oak sheet](log/ui/tree-species/options-water-oak.jpg) · [All species, 20 Nov](log/ui/tree-species/lineup-oaks-fall.jpg)

### 2026-11-23 — Checking what the Academy is made of

Sam asked whether the Academy of Medicine was stucco, painted brick or stone, and the paperwork didn't say. The National Register nomination lists the metal roof, the cupola, the Tuscan columns and the caduceus, but never the walls. The answer came from zooming a 4592-pixel Wikimedia photograph to a wall in raking light: smooth stucco, no brick coursing anywhere. With that settled, the pass went into the parts people see. The teal roofs became aged copper with seams. The dark arches became sashes with surrounds, muntins and keystones. And the bare lawn became the formal 1941 garden that Georgia Tech's preservation plan says survives: boxwood, a brick walk and black-soil beds. [Close before and after](log/ui/midtown-skyline/academy2-close-compare-day.jpg)



### 2026-11-23 — Beds that are mostly plants

The flower beds looked like dark holes, and the fix wasn't the soil. Real beds are mostly foliage, with the soil showing at the edges. Beds now fill about 80 % with mounded mid-green planting, with bloom clusters in drifts on top. They borrow the tree work's silhouette-only ink, so outlines stop chopping the colour into confetti. On the low tier a bed is a single mounded mass with drift patches. [Before and after, both tiers](log/ui/bed-fill/README.md)

### 2026-11-23 — Streetcar track that reaches King

City's streetcar rails came from OSM tram ways in the downtown vignette, and they ended at the board edge. East of the Connector, Edgewood and Auburn had no track at all. The track now comes from the GTFS shapes the vehicles will run on: three paths merged into one network, laid as two grooved rails on a concrete slab. A contact wire 5.8 m up follows the curves, and curb-side poles with cantilever arms stand about every 32 m wherever the sidewalk is clear of roads, buildings and junctions. One surprise: the Connector is a viaduct over Auburn and Edgewood. The first height lookup took the nearest road and would have lifted the track onto the motorway deck right under it, so motorways no longer count. Requires a web rebuild only. [Edgewood before and after](log/ui/streetcar/track-edgewood-before-after.jpg) · [Notes](streetcar-city.md)
### 2026-11-23 — A2c, step 7: the Model lab becomes the Models view

Under `?ui=next`, Models is now the third segment of the view switch, not a separate page. The lab runs inside the app with the same four places: a model card top-left (name ⌄ to browse, ‹ › through its category, one line, "Vehicles · 1 of 16"), the lab's own controls re-homed in a right-hand Details panel, a browser with search and category chips (All 31, Vehicles 16, People 2, Trees 2, Landscape 9, Houses 2), and reset, zoom and share in the camera column. "Compare with a photo" appears only with `?dev`. It took a seam with the four agents who build lab entries. The lab's markup moved into one shared module, its CSS was scoped under `.lab` (it used to restyle every `body`, `h2` and `fieldset` on the page), and its frame loop now pauses while the view is hidden (#265). Nothing copies the catalogue: the browser reads the lab's own buttons, so the in-app count equals `/models.html`'s 31, and all 31 select with no console errors. City is disposed on the way into Models, so two 3D scenes never run at once. Review caught a framing bug: the lab measured its stage before the app's layout class arrived, so the Crescent opened at landscape scale on phones. It needs only a web rebuild. [Board vs build](log/ui/a2c/step7-board-models.jpg) · [Browser](log/ui/a2c/step7-board-browser.jpg) · [Phone](log/ui/a2c/step7-phone.jpg)

### 2026-11-23 — The streetcar, second pass: a colour the grade kept eating

Sam's review of the S70 called the first pass a bright royal blue with blocky stickers. The real car is a deep, violet-leaning indigo, with long sweeps that read as motion. The colour was the lesson. Our first indigo came out of the grade as pure saturated navy, #000068 with red and green crushed to zero, while the photograph's body sits near #2f3060. A sweep of input colours against a fixed sample on the lit nose found that #5a5694 in renders as #28217b out. The grade is steep enough in dark blues that the input has to be much lighter than the target. The sweeps are now cubic Béziers sampled into 24-segment strips that follow the rounded eave, so they flow from the roof by the mid-section door down to the cab's bottom corner. Glazing became one light band with thin pillars. The nose, eaves, skirt and roof fairings were rounded off. Lab only, so only a web rebuild is needed. [Matched side](log/streetcar/s70-pass2-side.jpg) · [Lab before and after](log/streetcar/s70-pass2-lab.jpg)

### 2026-11-23 — The Fed turns white

City had drawn the Federal Reserve Bank's block at Peachtree and 10th in the generic palette, which landed on red brick: a warehouse where a marble temple of money stands. It is now white ashlar marble, stepping back in tiers to a flat crown, with a two-storey loggia on Peachtree and the salvaged Corinthian columns of the old Fed standing free in the forecourt. [Before and after](log/ui/midtown-skyline/fed-compare-day.jpg)

### 2026-11-23 — A2c, step 8: a radio with nothing on it yet

The app bar under `?ui=next` now ends with a note icon, as on the approved night board. It stays off until tapped, because browsers block autoplay. While playing, it shows pause and the track title. The music doesn't exist yet: the plan is about 10 calm, original SimCity-style tracks, around 30 minutes in all. So the radio runs on a stub playlist of 10 titles totalling 31.7 minutes, and each entry without an audio file advances silently on its own length, keeping its place across a pause. Review's sharpest point was about honesty, not code. A silent player that showed a pause icon and "Peachtree Drift" was claiming music that wasn't there. The stub now reads "Peachtree Drift · no audio yet" and never tells the phone's Media Session it is playing. Adding a track later is one `src` field per entry, a static file with no server work. It needs only a web rebuild. [Board vs build](log/ui/a2c/step8-radio.jpg)

### 2026-11-23 — The streetcar, third pass: daylight, and bands that run parallel

Sam's sunlit shots of the streetcar showed a car much brighter than the overcast 2020 frame we had matched, a vivid blue-violet. The input that reaches it under the grade is #6660d8, which renders near #3329c0. The sweeps had drifted into scattered shapes. In the photos they are two disciplined fans of three parallel bands (lime, teal, violet) on each cab section, mirrored, with the centre section plain. The build lesson was clipping. The first fan squashed its violet band flat into the skirt, because each vertex was clamped into range independently. Clipping each strip segment against the skirt and the window sill as a polygon gives the clean cuts the real vinyl has, and the same clip draws a tinted copy wherever a band crosses the glass. Lab only, so only a web rebuild is needed. [Three-quarter](log/streetcar/s70-pass3-34-1003.jpg) · [Lab before and after](log/streetcar/s70-pass3-lab.jpg)

### 2026-11-23 — Eaves

Sam's note on the houses was "something feels funny", and the single biggest cause was the roof edge. The roofs stopped exactly at the walls, with no overhang and no shadow. Now eaves and rakes overhang by 0.3–0.6 m with a fascia and soffit, so every wall carries a shadow line, the strongest "house" cue there is. The same pass made roofs lighter and front-gabled Craftsman houses, gave windows real size and spacing with sky-toned glass, and added deep porches with columns and steps. Long footprints became period apartments rather than giant houses. [Before and after views, the lab and the budget](log/ui/residential-v2d/README.md)


### 2026-11-23 — Trains under downtown, accounted for

Following a Blue Line train under downtown used to end in a shrug: "Train out of view". The Midtown North Line had OSM tunnel ways, and downtown had nothing. Downtown now has all 60 of its mapped subway ways, classed as tunnel, building passage, bridge or open, and Follow reads the mapped cover of the train's own line. That last detail matters at Five Points, where the north–south and east–west tunnels cross on different levels. The surprise was the unnamed pieces: two platform tracks beside the West Line took its name from the same layer, but three connector tracks a metre above the South Line correctly stayed off it. Requires a web rebuild only. [Before and after](log/ui/follow-downtown/compare-blue-underground.jpg)

### 2026-11-23 — Measuring the Fed instead of guessing

My first Federal Reserve made the long slab the tallest part and stepped it toward a crown. Sam's photographs said the corner tower at Peachtree and 10th rises above everything else. Rather than trade one guess for another, I pulled 160,000 USGS lidar returns over the block. The corner tower's crown sits at 360.2 m NAVD88, 61.9 m above the site, and steps once at 357.2 m. The slab tops out at a 47.5 m cornice with a 53.7 m recessed top floor. Those numbers rebuilt the massing. Then came the entrance Sam asked for: a portico with the eagle column on a granite plaza, lawn terraces down the Peachtree front, and a crown floodlit white at night. [Aerial before and after](log/ui/midtown-skyline/fed2-aerial-compare-day.jpg)

### 2026-11-23 — Pines, poplars, and getting the colour back

Sam picked option A, leaf cards hung on branch masses, for the oaks and for broadleaves in general. He had one complaint: the cards "lose a lot of colour" next to today's low-poly canopy.

**Measuring it.** A new lab call, `__lab.crownStats()`, renders a frame through ink and grade, masks the visible foliage, and averages its luminance and saturation. The willow oak's cards came out 29% darker than the generic tree (0.18 against 0.25) and nearly fully saturated (0.999 against 0.81).

**Most of the darkness was lighting.** Each card was lit by its own flat normal. Three.js also flips the normal on a double-sided card's back face, so half of every card faced away from the sun. Now every card is lit by the crown's outward normal, 80% of the way, so the crown shades like one solid blob and keeps its ragged edge. Turning off self-shadowing on the cards cleared the blotchy interior. The atlas now sets only which leaves exist, and the season sets the colour.

**The saturation was the palette.** Moving the summer greens toward the generic tree's bluer `#5f8f4e` family fixed it. Every broadleaf option A now lands within 4% of the low-poly tree's luminance at both detail levels.

**Two new species.** The loblolly pine carries flat needle tufts at the ends of bare twigs, high on a long clear trunk, over pine straw all year. Its inner needles brown in early November. The tulip poplar is a column of trunk under a narrow oval crown of big square-tipped leaves, gold by mid-October and bare by mid-November. Atlanta's tallest tree on record is a 50.6 m tulip poplar at Bitsy Grant Tennis Center. [Loblolly sheet](log/ui/tree-species/options-loblolly-pine.jpg) · [Tulip poplar sheet](log/ui/tree-species/options-tulip-poplar.jpg) · [All species, 5 Nov](log/ui/tree-species/lineup-fall.jpg)

### 2026-11-23 — Streetcars that bend

The Atlanta Streetcar now runs in City on the published timetable: one three-section Siemens S70 per trip, on the track built from the same GTFS shapes. Placing a rigid 24 m car on a 20 m-radius corner would have cut across the sidewalk. Each car is instead placed the way the real one rides. The short centre section sits between its own axles, and each end section hangs from a joint on it and swings to its power truck. A test holds every joint closed and every truck within 5 cm of the rail through the tightest curve. One check came back empty: MARTA's bus feed, which the worker already caches, has no streetcar positions, so the cars are scheduled and say so on the card. Requires a web rebuild only. [Auburn before and after](log/ui/streetcar/cars-auburn-before-after.jpg)

### 2026-11-23 — Yards without parcels

We have no lot lines, so every yard comes from one fact: which wall of the house faces the nearest street. From there it's rules. A walk runs from each door toward the street, a driveway runs along the side away from the door, and shrubs sit on a pine-straw strip under the front windows. Some houses get a small bed or a clipped hedge near the sidewalk. Anything that would cross another building is dropped. The yards cost about 18 triangles a house on the low tier, and they stay quiet from above, which is the point. [Before and after views](log/ui/yards/README.md)

### 2026-11-23 — Three stripes are enough

The third streetcar pass tried to reproduce every flourish on the car as two fans of curved bands. Sam's verdict was that it read as more complicated than the car, and the brighter body colour was worse than the deep indigo before it. His markup of a side photo reduced the graphic to its gesture: three broad parallel stripes, lime, light cyan and violet, rising across each cab section from the low front to the roof line behind the first door. Straight stripes, each 0.7 m wide, now do exactly that, mirrored at the other end. The detail work moved to the edges. A flat polygon laid over the curved eave came out ragged, so the stripes now stop where the side meets the eave, which reads as the roof line from the side. They also run over the doors, as the vinyl does, and turn into tinted film where they cross the windows. Lab only; web rebuild. [Car 1003 compare](log/streetcar/s70-stripes-1003.jpg) · [Lab before and after](log/streetcar/s70-stripes-lab.jpg)

### 2026-11-23 — The fall-colour pair

**Red maple** is a rounded crown on ascending limbs, scarlet to orange by late October. It reddens a second time in late winter, when its flowers fill the bare crown. The lab draws that red haze with the leaf-thinning machinery the oaks use for leaf drop. In February a red maple's crown is about 16% "in leaf", and every visible leaf is a red flower.

**Sweetgum** colours last and keeps its leaves into December. Its trick is that one tree shows purple, red, orange and yellow at once. Each tree carries two seasonal tones, yellow-orange and purple. Every leaf cluster mixes them in its own proportion, so the colours scatter through the crown with no extra triangles.

Both options A came in within 5% of the generic canopy's brightness. Their summer greens were tuned with `__lab.crownStats()`, the same way as the first two pairs. [Red maple sheet](log/ui/tree-species/options-red-maple.jpg) · [Sweetgum sheet](log/ui/tree-species/options-sweetgum.jpg) · [All species, 15 Nov](log/ui/tree-species/lineup-15nov.jpg)

### 2026-11-23 — Do buildings need textures? A material library, and an honest answer

Sam kept asking whether buildings needed textures. To answer, we first measured what the scene already held. Walking every material in the City found 64 textures, about 464 MB of estimated GPU memory. About 420 MB of that turned out to be terrain ground maps, not buildings. Every landmark facade, sign and lettering together came to about 35 MB, and 15 MB of that was Brookwood station's painted masonry. The building materials now live in one shared library, `web/src/materials/`. It holds 13 surfaces: brick in four bonds and five colours, stucco, limestone, precast, pink and grey granite, curtain glass, aged copper, slate, terracotta, clapboard, shingle, concrete and asphalt roofing. All of them are shader patterns, so they cost 0 texture bytes. Each one keeps the landmark's own colour as its average and fades detail with distance.

The surprise came from the proof sheets. The City camera never orbits closer than 150 m, through a 22° lens, so one pixel covers 6 to 15 cm, and a brick course is 7.5 cm. From the City's orbit, brick texture is mathematically invisible, and the first, calm pass looked identical to flat colour on all four test buildings. A gain study showed what does read: copper streaks and stucco mottle at 2.5× the first strength. At 4× they turned noisy. So copper and stucco were retuned, and brick stays plain in the City on purpose. The scene pass measured 0.5 to 0.95 ms at 1600×1000 on the Studio. The library changed it by less than the ±0.4 ms run-to-run noise, with 0 new texture bytes. A budget test now lists every file in `web/src` that makes a texture, and holds landmarks to 40 MiB. It caught its first undeclared texture, a new leaf atlas, before the branch even merged. Requires a web rebuild only. [Crops, FLAT vs LIBRARY](log/ui/materials/materials-proof-crops.jpg) · [Academy, both tiers, day and night](log/ui/materials/materials-proof-academy.jpg) · [Gain study](log/ui/materials/materials-gain-study.jpg) · [Notes](materials.md)
### 2026-11-23 — A2c, step 9: City arrives as a white model

Under `?ui=next`, opening City no longer shows the "Atlanta, in miniature" plate. The frame appears over paper with "Building the city…" and a grey dot that never says Live. The scene then arrives as a white study model of the exact camera: the real geometry, sun shadows and ink, all in paper white with no colour. Colour fades in over it. Only then do Live, the credit timer and the vehicles start. Three surprises, each measured. First, the brief's one-liner, `RenderPass.overrideMaterial`, didn't hold up. It reaches only the first pass, and against the other passes the frame sometimes came out cropped, so the white material is swapped onto each mesh for those few frames instead. Second, the board's clipping planes culled every mesh under the white material, leaving only ink lines on paper. Third, `compileAsync` sometimes never resolved, so colour now waits at most 2.5 s for it. Moving the render start before the build stages was measured and deferred: the whole build is 0.59 s on this desktop, and buildings come out of the 0.27 s terrain stage, so it waits for Galaxy A16 numbers. Needs only a web rebuild. [White model vs reference](log/ui/a2c/step9-white-model.jpg) · [Loading frame](log/ui/a2c/step9-frame.jpg)

### 2026-11-23 — Material swatches in the model lab

The material library now has its own page in the model lab: Materials > Library swatches. All 18 catalogue materials appear as small gabled blocks, drawn through the same shader City uses, with the high tier on the left and the low tier on the right. That's 2 draws and 0 texture bytes. Close-ups are where the difference shows: brick courses, clapboard laps and slate exist only on the high tier, and the low tier keeps the half-metre structure (ashlar, panels, mullions, copper streaks). A third view copies the City's 22° lens from about 200 m, and there every block fades towards its flat colour, which is the point of the library. One detail mattered: the first swatch roofs were pitched at exactly 45°, right on the shader's wall/roof cutoff, so they now sit at 36°. Requires a web rebuild only. [Swatches, day and night](log/ui/materials/materials-lab-swatches.jpg)

### 2026-11-23 — Red lights

The arterial cars now stop at the city's mapped traffic lights and queue behind each other. The hard part was keeping every car's position a pure function of the clock, so a scrubbed timeline still matches a fresh load. Each trip walks its signals in order, and cars that reach the same red form a queue. Three bugs surfaced along the way. A diagonal street paired with the wrong cross street, so axes are now chosen per intersection. A follower could tail-gate a car that had been released but not yet cleared the line. And the safe delay budget had halved the number of cars on the street, until the cap was applied to expected visible cars rather than to slots. Requires a web rebuild only. [Queue on 10th Street](log/ui/traffic-signals/compare-10th-queue.jpg)
### 2026-11-23 — A2c: All stops, Share on the card, and a camera that makes room

These are the three step-4 items from the approved board, under `?ui=next`. **All stops ›** on a train card opens the stops still ahead, with a back row to the train. For a timetable train each stop shows its scheduled minutes, labelled Scheduled, and the list counts down while it's open. A live MARTA train gets the stop names in timetable order with no times, because the feed predicts only the next stop. **Share** now sits on the card beside Follow, the one dark button. A **new selection moves the camera** so the vehicle lands in the middle of the open area beside the panel. In City a Gold Line train landed 187 px left of centre, against 188 px intended; on a phone the offset allows for the tilt. Review caught the bug a unit test had hidden: live trains name their next stop ("FIVE POINTS STATION") rather than giving its id, so every live train's All stops did nothing until the list matched stations by name. It needs only a web rebuild. [City, card and stops](log/ui/a2c/step4b-panel-extras.jpg)

### 2026-11-23 — The Active Oval gets its fields back

In City, Piedmont Park's Active Oval was four dark-green rectangles. OpenStreetMap tags two of them as softball and two as soccer, but a tag isn't evidence for any hardware. The aerials and ground photos settled it: skinned clay infields, round domed backstops beside the central tree circle, full-size goals, and red-bordered volleyball nets over blue tapes. A parks listing settled the question I most wanted to get right: the fields have no lights. So nothing here glows at night. Home plate comes from the mapped outline, where its two longest edges meet. Every field's foul lines came out square to within five degrees. All the flat detail (clay, sand and chalk) is painted into the ground texture the board already carries, so the low tier gets the infields for nothing. The standing hardware is 1,666 triangles in two draws on high only. Requires a web rebuild only. [Before and after](log/ui/active-oval/README.md)

### 2026-11-23 — Twelve stops, one shelter

Before modelling, we looked at every Atlanta Streetcar stop in Street View, expecting several designs. There is one: a single-slope glass canopy over a raised curb platform with a red tactile edge, a ticket machine, a bench and a backlit map panel. The stops differ in where they stand rather than how they are built. Centennial Olympic Park is a free-standing island, and Dobbs Plaza waits under the Connector beside a sepia mural of old Sweet Auburn. Placing the platforms by road centrelines put one on the wrong side of the track, so the side observed in Street View now decides. Requires a web rebuild only. [All 12 stops, day](log/ui/streetcar/stops-gallery-day.jpg) · [Night](log/ui/streetcar/stops-gallery-night.jpg)
### 2026-11-23 — A2c becomes the interface

Sam decided the A2c interface replaces the old one ("this is the new style moving forward"). After nine steps behind a flag, the flag flips: every visitor now gets the four glass places, the white-model arrival, the Models view and the rest by default. Old `?ui=next` links still work, and share links stop carrying them. `?ui=classic` brings back the previous shell for one release as an escape hatch. In the release after this one, delete it along with `web/src/ui/shell.ts`, its stylesheet and the classic-only markup in `index.html`. It needs only a web rebuild.
### 2026-11-23 — Ground that stays under the stone

Sam kept seeing the lawn poke through the High's granite steps, and terrain through ballast and decks closer in. A new audit (`pnpm audit:ground`, `web/src/terrain/ground-audit.ts`) drives headless Chrome over the full board and samples every upward, ground-hugging triangle on a 0.5 m lattice against the terrain triangles that are actually drawn at that tier. Its first finding changed the plan. Streets, sidewalks, crosswalks and parking on the terrain boards are painted into the ground texture, so they cannot show terrain through them. The real exposure was the geometric layers: freight ballast had 12,555 penetrating samples (worst 121 cm on the Gulch bank), the High's stair treads 188 (28 cm), and curated beds 36 (22 cm). The two tiers agreed within 1%, because every layer samples its own tier's ground, and so the fault lay between samples, not between tiers. There are two fixes, one per kind of surface. Ground-following layers now drape: `terrain/drape.ts` splits each surface triangle along every drawn terrain edge beneath it and raises each piece to at least terrain + lift, so no crease can hide between two samples. Ballast, the new lawn turf and curated beds go through it. Hard surfaces carve instead: `stairRun` returns its footprint, and `GroundSurface.carve` lowers the drawn terrain, never raises it, to a plane one riser under the nosings, with a skirt hidden inside cheek walls that now rise to grade. The surprise was a rebuild bug that took the whole Midtown-upper lawn with it: `computeVertexNormals` quietly reuses a normal buffer of the old length. After the fix, treads, turf and curated beds are at 0 on both tiers. Ballast fell from 12,555 samples to 5,831 (249 sites to 65). The rest sits in three graded cuts where the track runs below its bank on purpose (the Gulch at 98 cm, plus Midtown and the south band), so the drape stops at 25 cm, trains keep their grade, and those banks go to the rail owner for a carve. Street decks (32.7k samples) and bridge approaches (19.2k) follow surveyed profiles, so they went to their owner rather than being draped. The orbit near plane now scales with distance (20 m at 150 m, 1.6 km at 8 km), which cuts depth steps at the full-board view from about 0.4 m to a few millimetres. Web rebuild only; no `pnpm data`. [Steps](log/ground-contact/ground-contact-stairs.jpg) · [Ballast crease](log/ground-contact/ground-contact-crease.jpg) · [Gulch cut](log/ground-contact/ground-contact-ballast.jpg) · [Sidewalk](log/ground-contact/ground-contact-sidewalk.jpg) · [Crosswalk](log/ground-contact/ground-contact-crosswalk.jpg)

### 2026-11-23 — Cars give way to the streetcar

The streetcar shares Edgewood Avenue and Centennial Olympic Park Drive with the illustrative arterial cars, and the two layers never knew about each other, so a car would occasionally drive straight through an S70. Each frame the streetcar now publishes the footprints of the sections it drew, and the car layers (arterial, Connector, Midtown) skip any car whose centre or either bumper comes within the car's 1 m half width of one, as they already did for live buses. A car in the next lane, about 3.3 m away, stays drawn. The surprise was height: the first version ignored it, and the I-75/85 Connector crosses over Edgewood, so a freeway car would have vanished whenever a streetcar passed underneath. The check now ignores streetcars 2.5 m or more above or below the car. Over about 2.5 minutes of a 5× evening in a throttled background tab, 4 sampled frames skipped a car, all on Edgewood. A skip is still a car that vanishes; real queueing behind the streetcar is a later step. Requires a web rebuild only. [Edgewood, BEFORE vs AFTER](log/ui/streetcar-yield/edgewood-yield.jpg)

### 2026-11-23 — Benches that face their paths

OpenStreetMap has 57 pieces of furniture inside Piedmont Park's outline on our two park boards: 24 benches, 18 drinking fountains, 8 bins, 6 grills and a picnic site. Most were traced from imagery, so a bench point often lands on the path it sits beside. Each piece now stands 0.6 m clear of the nearest paving and turns to face it. A test checks that for every point, which is the only reason 57 boxes look placed rather than scattered. The more visible change is the 10th Street entrance at Charles Allen Drive. Street View shows the same rough-granite piers and stepped pyramid caps as 14th Street, so the gate module took a direction into the park and gained a third entrance instead of a copy. Furniture costs 3,284 triangles on the high tier and nothing on low. Requires a web rebuild only. [Before and after](log/ui/piedmont-details/README.md)

### 2026-11-23 — Map to City without a cut

Switching from Map to City used to swap one view for another behind a loading plate. Now it follows Sam's option B. The map tilts in MapLibre to City's angle over about a second while City downloads, with MapLibre's field of view set to City's 22° so the two cameras match. City's buildings arrive in paper white on a transparent background, standing on the tilted map's streets. Then the full coloured scene, ground included, cross-fades over the map in 1.4 s. Nothing zooms. A blend of the two frames shows the City streets and rail registered on the map's, around Five Points and the arena. Two details took the most time. A render target holds linear colour, bottom row first, so the white still needed an sRGB pass and a flip before it looked like paper. And without the board's ground, the buildings read grey until a temporary ambient lift (1.4) brought them to the reference. Going back reverses it: the map takes City's exact view, the colour fades off it, then the map flattens. A second open in the same session skips the white stage. The white model's fade over paper is now 1.2 s ease-in-out, because Sam found 300 ms abrupt. It needs only a web rebuild. [Reference, map, white on map, colour](log/ui/a2c/step9b-map-to-city.jpg)

### 2026-11-23 — A2c on short screens

The first production smoke test caught one thing. At 999×600, while following a train, the detail card cut off the bottom of "Stop following". The card was 18 px taller than its 390 px slot, and the follow status was squeezed into half a column beside Share. Now the card's facts scroll inside it, the status runs full width, and the Follow · Share row stays pinned at the bottom. A sweep at 600 and 700 px tall (Time & weather, menu, About, share) and a phone at 390×640 found nothing else clipped. It needs only a web rebuild. [Before and after](log/ui/a2c/short-viewport.jpg)
### 2026-11-23 — Half the ground for phones

A Galaxy A16 seemed to crash on newer builds. It turned out to be a stale-tab artefact, but chasing it produced a meter worth keeping. `pnpm measure:gpu` wraps WebGL2 uploads in headless Chrome and adds up live texture, renderbuffer and buffer bytes for any build, with no app hooks. At q=low on an A16-sized viewport, main held about 440 MB of estimated GPU memory, 179 MB of it textures. Terrain ground maps were the largest share, about 135 MB painted at 1 m texels. That is three times finer than a screen pixel at the phone's default full-board view, where one pixel covers about 4 m. The low tier now paints 1.4 m texels, with lot stripes and zebra bars kept at their old proportions, and the downtown night light map drops from 2048² to 1024² on low. Low textures fell from 179 MB to 113 MB, and the rectangle's ground maps from 101.7 MB to 50.8 MB, which a test now pins. A self-review caught the meter counting mipmaps twice (three allocates levels with texStorage2D and then calls generateMipmap), which had inflated the first figures by a third. Two cheaper-looking options didn't pan out. 565 and RGB formats have no sized sRGB path in three r180, and freeing each 2D canvas after upload didn't move peak memory. At a 600 m orbit the road edges soften slightly while centrelines stay legible, which is why the coordinator chose 1.4 m texels over 2 m (which would have saved 34 MB more). Web rebuild only. [600 m compare](log/phone/low-ground-maps-600.jpg)

### 2026-11-23 — Houses you can't see in detail don't need it

The phone target is 30 fps on a Galaxy A16, and the default wide view managed 13. The GPU is bound by triangles, and Midtown's houses were 637k of the 4.74M in that view. Each carried its eaves, porch, windows and chimney, which at that distance cover less than a pixel. Now every house also has a far version: the same walls, colours and roof planes, at 16 triangles instead of about 154. City swaps between them in 800 m tiles at 1 km from the camera. That is about where a half-metre eave shrinks to a pixel, so nobody sees the swap. The full house isn't built until a camera first comes near its tile, which matters as much as the triangles: the A16 runs out of memory before it runs out of fill. The default view drops 503k triangles on low and 1.64M on high, and side by side the before and after are indistinguishable. Requires a web rebuild only. [Before and after](log/ui/house-lod/README.md)

### 2026-11-23 — Flowers, tiers, and trees that close at the top

Sam's reviews came in species by species. The fixes went into the shared code, so every tree gained from them.

**Crown tops.** The tulip poplar and sweetgum ended in a bare spike. Their top foliage mass sat off-axis at a random angle, so the leader ran up past it. Every crown now has a crowning tuft centred over the leader, and the leader ends inside it, tapered. Two more of Sam's notes went in at the same time. Cards seen exactly edge-on, which showed as horizontal streaks, now fade out by view angle. Leaves floating outside the silhouette are now pulled back inside the crown outline.

**The loblolly, rebuilt as tiers.** Sam wanted "less dense, more layered": separate needle tufts at the ends of bare limbs, in loose horizontal layers with sky between. Option A now has four tiers spaced evenly in height, eleven tufts on their own visible limbs, and yellow-green sunlit tops over a deeper green. The two closest Commons references are both Georgia lawn pines: Augusta's Eisenhower Tree and the Waycross Moon Tree, grown from a seed that flew around the Moon on Apollo 14.

**Bloom.** The southern magnolia and crape myrtle brought flowers. Small chips on the outer clusters open a few at a time from each species' calendar, and they ignore the leaves, so dogwood bracts will be able to open on bare twigs. A crape myrtle in July is more flower than leaf, and the chips alone barely registered. Mixing the bloom colour into the leaf tone turned the crown brown. What worked was switching the highest-toned leaf clusters wholly to the bloom colour. Each tree's crown then breaks into patches of crimson, pink, white or lavender, with one colour per tree by its seed, at no extra triangles.

**A measuring mistake.** The edge-on fade made every card crown measure 20–30% brighter overnight. That was the measurement, not the trees. The fade ran only in the colour pass, so the crown mask still counted faded cards, and through them the bright background. I had darkened palettes to compensate before the code review caught the mismatch. The fix moves the fade into the shared visibility patch, so the colour pass, the ink mask and the measurement agree.

**A pyramid that isn't a column.** The magnolia's first crown came out as a column. My tiers were spaced by the crown's egg shape, and its upper half is twice as tall as the lower, so the tiers bunched low. Spacing them evenly in height, and letting the masses shrink toward the top, gave the dense pyramid branched to the ground that UF describes. [Magnolia sheet](log/ui/tree-species/options-southern-magnolia.jpg) · [Crape myrtle sheet](log/ui/tree-species/options-crape-myrtle.jpg) · [Loblolly rework](log/ui/tree-species/options-loblolly-pine-tiers.jpg) · [Crown fixes, before and after](log/ui/tree-species/fix-sweetgum-before-after.jpg)

### 2026-11-23 — Cutting the bank back from the freight track

The ground audit from #282 left three places where the drawn terrain still stood over the freight ballast: the Gulch by 98 cm, the south band by 47 cm and midtown-south by 57 cm. The terrain is a 5 m grid and the ballast is 4.2 m wide, so a single bank node beside the track can tilt a whole terrain triangle over the bed. The drape lifts ballast by at most 25 cm, which isn't enough.

The fix grades a cutting. Wherever terrain stands more than 3 cm over a ballast quad, the board is carved with triangles: a bed 5 cm under the ballast, plus side slopes rising at 1:1.5 for 3 m on each side. A skirt closes an edge only where nothing beyond it is carved, so a run of triangles carves one smooth cutting instead of a row of fins. Two things surprised me:
- **Overlap opens slits.** Where tracks run side by side, one track's side slope reached over its neighbour's bed. A terrain face on one side of an edge was split where the face across it wasn't, and lowering opened a slit at that T-junction. Side slopes now give way to anything already carved, and each vertex takes the lowest floor of every yield containing it. A synthetic test sweeps height profiles across two tracks and fails on any step with no skirt.
- **The Gulch was hidden by my own grade gate.** One ballast edge drops 1.1 m onto the foot of the deck wall while the other edge stays level, so the centre-line grade read 29%. The gate now uses the smoother edge.

Results, high tier: penetrating ballast samples fell from 5,831 to 1,222, and every one left is at midtown-south (below). The Gulch and the south band went to zero. Low tier: 12,627 to 2,480. Quads that get a bed are drawn flat instead of draped, so they don't float over the carved ground. That decision needs the whole run, so ballast now draws after its run is complete. My first try at the deferral captured the loop's station variable, which stretched one texel of sleeper texture over every quad. A test now holds each ballast triangle to one station's span. The cost is about 22k terrain triangles at each tier (+1.4% on high, +2.0% on low), and the carve takes 92 ms on downtown, 39 ms on the south band and 30 ms on Brookwood.

Midtown-south is not a cutting. There the ballast drops about 6 m over 6 m of track, where the DEM dips to a road that passes under the tracks. My first cut graded the level track either side of the pit and scarred the bank with pale slopes. Now no quad steeper than 20% is graded, and nothing within 10 m of a quad steeper than 50% is graded either. The site stays a named exception for whoever owns rail structures.

![The Gulch before and after](log/ground-contact/cutting-gulch.jpg)
### 2026-11-23 — Measuring City on a $150 phone

The reference phone is a Galaxy A16 (Mali GPU, 411×891 CSS px). Low quality on its default view ran at 12.8 fps against a 30 fps target, and took 20 s to be ready. The first reports said main crashed the tab. That turned out to be the test method: a reused, already-crashed tab with 50 others open. With a fresh Chrome process per run, every build loads. To see where the time goes, City gained an instrument panel (`?perf`, `?perf=run`, docs/perf.md). It also has switches that turn off passes, shadows, pixel ratio or whole categories, so a single build can answer many questions on the phone.

The answers surprised us. With a still camera, post-processing (ink, grade, tilt-shift) and the shadow map barely mattered: turning them off gained 0.2 to 1.6 fps, and a lower pixel ratio gained nothing. A Chrome trace confirmed it is GPU-bound. Swap and queue-submit waits took 3.8 s of every 5 s, while the main thread averaged 19 ms and GC took 151 ms in total. The "hitches" of 120–230 ms were the GPU queue draining, and the p50 of 22.2 ms is exactly two 90 Hz vsyncs. The bill was triangles: the default view draws the whole 12-area board. Hiding one category at a time showed the ground is worth the most (+7 fps), then trees (+4), then landmarks and transport (+3). The cheapest win was inside the trees. Every generic tree carried a bare-branch skeleton of 112 triangles, 0.94M in total. They were drawn under full leaf, inside evergreens, and from 2 km away, where a tree is three pixels across. Tree-species now packs them down to thinning broadleaves (#304, #306), and low drops them beyond 800 m of orbit. On the A16 that took the default view from 12.6 to 18.1 fps (p95 from 222 to 67 ms) and the skyline from 18.4 to 25.7 fps, with no visible change even just past the threshold. Houses by distance (#315) and leaner ground maps (#308) landed alongside, so the default low view now draws 3.33M triangles, down from 4.77M. The ground mesh is next. It needs only a web rebuild. [At the threshold](log/perf/far-trees-threshold.jpg) · [Skyline](log/perf/far-trees-skyline.jpg)

### 2026-11-23 — Shadows that wait for the camera

A still camera hid the next cost. City redrew its shadow map whenever the orbit target moved more than a metre, so dragging the board re-rendered every caster in a ±520 m box on almost every frame. That was 579 of 600 frames in a 10 s pan, each adding 1.8M triangles. On the A16, panning with shadows off ran 6.5 fps faster at the default view and 10.5 fps faster at the skyline. Now, on low, the shadow camera moves on an 80 m grid, at most four times a second, with a little hysteresis so it can't flip at a cell edge. The sun sits over the snapped point, so shadows never slide between redraws. A pan now redraws 38 times instead of 579. Panning the skyline went from 16.0 to 23.4 fps, and the default view from 12.5 to 14.8 fps, level with a still camera. A matched still frame is unchanged. It needs only a web rebuild. [Still camera, before and after](log/perf/shadow-step-static.jpg)

### 2026-11-23 — Gloss for the magnolia, colour for the yards

Sam liked the magnolia's shape but missed its gloss: the way a waxy leaf catches the sky. Three variants test three ways to get it, none adding a triangle. A specular sheen comes from each card's true face normal, so glints scatter card by card and move as the camera does. Baked silver glints sit on a tenth of the sunlit cards. A third variant adds rusty-bronze undersides in the shade. My first sheen had its half vector backwards, so it lit the cards facing away from the sun; the code review caught it. Fixed, all three variants still read at 300 m through ink and grade: the sheen as a pale silvery patch on the sun side, the baked glints as flecks.

The red Japanese maple is Sam's addition from his walk through Ansley Park, where maples are the scarlet accents of every front yard and traffic island. Each tree draws one colourway by its seed: scarlet-crimson for most, Bloodgood burgundy, or orange-red. Twenty in a cluster look like a planted street rather than one tree copied. At 135 triangles it is the cheapest species so far. [Japanese maple sheet](log/ui/tree-species/options-japanese-maple.jpg) · [Magnolia gloss sheet](log/ui/tree-species/options-magnolia-gloss.jpg)

### 2026-11-23 — Auto graphics that notices a slow device

Graphics › Auto used to settle on a tier once, from the screen and pointer type, and never reconsider. Now, when Auto opens City at High, the phone-perf agent's `perf.watchSlow` waits for City to be ready and its areas to go quiet, then samples 10 s of frames. Under 20 fps, City rebuilds at Low at the exact camera (565, −3965, −101°, 55°, 421 m before and after), shows "Switched to lighter graphics" for a few seconds, and the menu reads **Auto (Low)** with High still on offer. The step-down lasts for the session only (sessionStorage), so a better moment can try High again. A manual Graphics choice cancels the watch. Testing it was awkward because a background browser tab draws next to nothing, so the sampler rightly discarded those samples. A dev-only `?slowfps=60` raised the bar instead. It needs only a web rebuild. [Menu after the step-down](log/ui/a2c/auto-low-menu.png)

### 2026-11-23 — A vase and a festival

The American elm and the flowering dogwood are pair 5. The elm is the old street vase: a short trunk forking into erect limbs that arch out like a fountain. The proposal is for City's street mixes to map Atlanta's actual street elms, lacebark elm and zelkova, to it once Sam picks an option; City draws none of it yet.

The dogwood was the harder one. Its identity is a crown of white bracts on bare twigs in early April, the week of the Atlanta Dogwood Festival. On the lab's first pass the leaves were still mostly dropped on that date, so the flower chips sat in an empty crown and barely registered. A dogwood in bloom reads as a white crown, so during bloom the leaf clusters now stay present and turn white, with a little early green between, then go back to leaves as the bracts fall. Its lower branches grow in level layers, drawn as three horizontal tiers of flat masses. [Elm sheet](log/ui/tree-species/options-american-elm.jpg) · [Dogwood sheet](log/ui/tree-species/options-flowering-dogwood.jpg)

### 2026-11-23 — Far ground for wide views

The phone's slow views are the wide ones, and on the A16 hiding the terrain was worth 7 fps there. My first attempt coarsened the low-tier mesh itself. A 20 m merge at the old 0.2 m tolerance saved only 3%, because 3DEP ground is rarely that flat. Looser tolerances saved up to 64% but broke placement other owners rely on, such as ballast seating, deck clearance and roofs above the ground. Phone-perf suggested the better shape: leave the near mesh alone and draw a separate far mesh past 2.5 km. `GroundSurface.farGeometry` is a quadtree of 5–160 m cells, each accepted if every DEM node inside lies within 2 m. It keeps every rim node, so it meets a neighbour's near or far mesh without a crack, and it clips openings like the near mesh. Across the committed boards it is 115k triangles against 1.10M, for 2.9 MB. Drawn triangles fall from 3.76M to 2.76M at the default view and from 3.07M to 2.20M at the skyline, and the two look the same. Placement, the ground audit and every seam keep sampling the near triangles. Web rebuild only. [Default and skyline compare](log/phone/far-ground-far.jpg)

### 2026-11-24 · 201 17th Street, an honest plain box

201 17th Street is a light-blue glass office slab, and the photos agree that the glass is ordinary. Under the coordinator's recognition rule, the skin does not push its colour. It is recognisable for what the photos actually show: a double-height colonnade of white round columns along 17th Street, crisp pale floor lines, and a central spine that the lidar puts 4.5 m above the slab. The lidar matched the mapped heights to within a metre. The skin costs 606 triangles. [Before and after](log/ui/201-seventeenth/compare.jpg)

### 2026-12-09 · 201 17th Street on the current board

The restored skin kept High night at 482 full-board draws and the default High views at 99 programs. The full board adds 240 triangles by day and 496 by night. On Low, replacing the generic shell removed 74 triangles from the close view, and measured geometry stayed at 147.4 MB. The night reference shows more lit offices than our late-night estimate, but the warm panes stay individually defined. [Original rebase views and final evidence](handoffs/201-seventeenth.md)

### 2026-12-09 · Visible lights at 201 17th Street

The night photo shows warm rooms across the curtain wall and a bright rooftop canopy. The model now uses separate office panes and short fixtures on the spine, both in the existing lamp mesh. The two end canopies also overlap the recessed lobby by about 0.2 m. The matched City counters and renders are in the handoff. [Day](log/ui/201-seventeenth/revival-day.jpg) · [Full night](log/ui/201-seventeenth/revival-night.jpg)

### 2026-11-24 — When emissive means "white"

Sam flagged 1180 Peachtree's crown glowing like a light box in production. Three.js adds emissive light on top of the lit colour, so a near-white emissive at intensity 1.8 is white no matter what the glass looks like, and bloom then spreads it past the silhouette. The architect's own night photograph shows a soft grey-green wash with the steel lattice just a little brighter. A grey-green emissive below 1.0 gets there, and a test now refuses any crown material that could saturate a channel. [Before and after](log/ui/midtown-skyline/napkin-night-aerial-compare-high.jpg)


### 2026-11-23 — Ansley's streets are wide

Sam walked Ansley Park and said the first thing a visitor notices: the streets are unusually wide. City had drawn every one at 7 m, because OpenStreetMap tags them all as plain residential streets with no width. On the satellite view, Peachtree Circle by Winn Park and the two Prados measure 12–13 m curb to curb with parking, and 15th and 17th Streets about 10 m. The side drives really are about 7 m. The widths are a small, inferred table, keyed by street name and limited to Ansley. A test confirms the wider carriageways clear every house wall and mapped tree trunk. It found none in the way, which says how much room these 1900s streets were given. The first attempt missed Peachtree Circle entirely, because it runs just west of the box I had drawn around Ansley for house styles. Requires a web rebuild only. [Before and after](log/ui/ansley-widths/winn-compare.jpg) · [Method](ansley-street-widths.md)

### 2026-11-23 — Gloss is a speck, not a card

Round 1 of the magnolia gloss lit whole leaf cards, and it read as frost: pale blue-grey blotches lifting the crown 30%. The fix came from scale. A card carries a dozen painted leaves, and real gloss is one leaf at a time catching the sun. So the shader now picks single painted leaves by a hash of the leaf's atlas value and a half-metre cell of tree space, then flashes only the picked leaves whose card faces the sun's half vector on the sun side of the crown. At one leaf in six the crown brightens 8% (0.201 to 0.218), not 30%. It costs no draws and no triangles, and night turns it off.

The first try showed nothing at all. A debug pass that painted the pick, side and sun terms as RGB showed that the card normals sit 0.5 to 0.8 from the half vector; the round-1 exponent of 28 had only ever lit the rare card that was nearly a mirror. A broad lobe with a near-binary step made the points visible.

The crown also became a cone: a new `cone` habit option straightens the envelope above its widest point, and the outline clamp and leader follow it. [Sheet](log/ui/tree-species/options-magnolia-gloss-2.jpg).

### 2026-11-23 — The freight line that stopped at the board edge

Sam drew a red line along an empty grass strip past King Memorial: "missing freight tracks." The data had them all along. The NARN arcs for CSX's Atlanta Terminal Subdivision cross the King board, and so do the OSM tracks. The board's context simply baked `rail: []`, and its loader never built surface transport, so downtown's six freight tracks ended in a clean cut at x = 1000.

The fix archives the board's OSM track into a fixture: 11 runs, made up of 2 CSX mains and 7 Hulsey Yard tracks. Those runs meet downtown's six track ends at the edge to the centimetre, and the board draws them with the same ballast and graded cuttings as everywhere else. On the high tier the ground audit finds no ballast under terrain on the board. On the low tier, which has no drape, the worst is 5 cm. The new test is the part I care about most: with the generated data present, every CSX or NS arc inside the board must have drawn track within 12 m. So the next time a board silently drops a railroad, a test will say so, not Sam. Release: web rebuild only; no `pnpm data` change.

![CSX past King Memorial, before and after](log/ui/freight/king-csx.jpg)

### 2026-11-23 — The loading dock was next door

The Woodruff's "missing" service side was a research gap, not a modelling one. Street View along Arts Center Way found the dock with its sign, "LOADING [DOCK] … use intercom to call dock". It isn't on the Memorial Arts Building at all. It sits in the base of the Piano wing, inside the High's mapped footprint, and serves the whole campus. It also hid twice in City. The podium wall stands on the mapped footprint edge, 3 m in front of the modelled gallery face, so the first dock was drawn behind it. From 15th Street the Memorial shows a different skin from the piazza side: slim ribs about 1.4 m apart over a dark ground loggia. [Panoramas, estimates and gaps](arts-campus.md) · [Before and after](log/ui/culture-review/README.md)

## 2026-11-23 — Classic removal checked for the next release

The retired interface cleanup (#310) is rebased onto `64bc952c`, but stays
unmerged for the release after shipped `bc32b09`. The hidden City button host
stays because the menu and board audit still use it. Cross-model review caught
a subtle leftover: calling `hidePopover()` on that now-plain div throws even
with optional chaining, because the browser still supplies the method. Removing
the call keeps full-board framing free of that exception.

Fresh tests pass: 912 web tests, 5 worker tests and 20 Rust tests (one web test
skipped; pipeline checks skipped without `.venv`). The production build passes.
Performance stays within enforced ceilings: Low 2.324M triangles / 530 calls,
High 13.266M / 1,130 calls; several aspirational targets remain unmet.

Browser checks cover Map, City, Models, full-board framing, and day/night cards.
The 390×640 night card keeps its truth chips and Follow/Share buttons visible.
The day capture has camera `1799.793,-5699.709,-101,55,421`, at
`2026-11-20T14:00:00-05:00`, Low quality; selection reframed the original Five
Points URL toward the train. The night captures use 22:00 on the same date.

![Day card](log/ui/remove-classic/day-card.png)
![Night card](log/ui/remove-classic/night-card.png)
![Phone night card](log/ui/remove-classic/phone-night-card.png)
### 2026-11-23 — Dogwood round 2, review draft

The dogwood's floating crown came from two different scales: bloom chips sat more than a cluster radius outside the foliage, and the near leaf tips stayed upright when the crown cards were flattened. The early draft removed those tips, pulled the chips inward, and spent saved geometry on horizontal twigs above a 1.25 m fork; the final pass below removes separate chips entirely. The mature illustrative tree is 6 m tall and 9 m wide. It costs 193 triangles at high detail and 149 at low, including the carpet. Summer eye-level luminance is 0.248. The surprising part was that flattening cluster centres alone never made flat tiers: the crossed cards also needed their vertical extent reduced. [Seasonal review sheet](log/ui/tree-species/options-flowering-dogwood-round-2.jpg). The warm daylight grade and winter twig density remain visual review items.

Sam kept the layered habit and fall colour, but asked for a fuller dome and fewer main limbs. The next pass uses three jointed scaffold limbs above a 45 cm mature trunk, larger overlapping leaf masses, and paired twig forks. It still costs 193 / 149 triangles. White bracts needed daylight-only diffuse fill as well as white paint: their measured saturation fell to 0.018, while the fill switches off at night. The summer crown is 0.236 luminance / 0.842 saturation. The matching camera and Atlanta reference remain on the sheet.

## 2026-11-23 — Four tree species share a City-wide batch

The first City rollout brings Sam's A choices for crape myrtle, loblolly pine,
sweetgum and Japanese maple into the canopy. Ansley keeps its larger specimen
crowns, facing street pairs and planted islands. The roof garden at 1180 Peachtree
now uses the same crape model as the lab. Counting the actual planting loop turned
up eight trees, correcting the handoff's seven.

Batching matters more than the number of board rows: against current main, the low
view adds nine calls and 44,752 triangles; the moving pan adds nine and 46,744.
After bringing in main's far-ground reduction, the default total is 2.379M triangles,
not the earlier 3.397M. Both performance tiers pass. Cross-review also found that
the separate square-board preview removed generic crowns without mounting their
replacements; it now mounts and updates the species batch too.

Phone-perf accepted the bounded winter-limb exception. Sam approved the Ansley
canopy and 1180 garden, and the coordinator authorized merge after the A16 check.
The A16 averaged 22.0 fps at default and 22.7 while panning, versus production's
24.9 and 26.0. The roughly 12% reduction needs attribution: the tested b4993131 did not include
several main changes initially cited in the comparison. The coordinator approved
merge while phone-perf prepares a frozen d1411a9e/b4993131 comparison; release
packaging waits for that result. Full run values are recorded in PR #336.

[1180 before/after](log/ui/tree-species/rollout/1180-day-sheet.jpg) ·
[The Prado before/after](log/ui/tree-species/rollout/prado-day-sheet.jpg) ·
[Winter far-detail comparison](log/ui/tree-species/rollout/winter-sheet.jpg).
The winter species limbs cost 13,974 submitted triangles across three instanced
meshes, with shadows disabled. They preserve the otherwise missing bare silhouettes.

### 2026-11-23 — Arterial cars turn on their incoming green

The illustrative arterial fleet can now turn between permitted directed roads at
mapped signal junctions. Midtown supplies 20 eligible turn courses. A cubic curve
joins the lanes, and each turn keeps the incoming signal phase rather than choosing
one from the curve's tangent. Spring stays southbound and West Peachtree northbound.
The turning courses reuse approach signal heads and the original route endpoints.

Cross-review caught a useful mistake: slowing an entire turn course to 6 m/s made
through cars catch it well before the junction, where overlap suppression hid one
of them. Turns now keep their approach speed and exclude exits differing by more
than 0.1 m/s. They take an illustrative 15% of incoming flow, divided among available
turns, rather than scaling demand by the parent route's length. Separate queues can
still overlap; the existing footprint guard hides conflicting cars. Protected left
phases and shared queues remain future work.

The frozen Spring/10th comparison uses `cam=222,-3075,0,45,110`, high tier,
`t=2026-11-20T19:02:49.250Z&speed=0&dev&mindist=20`. The downtown check is Washington
at Trinity: `cam=122,670,0,45,110`, high tier, `t=2026-11-20T19:01:51Z&speed=0`.
Screenshots are in [arterial-turns](log/ui/arterial-turns/). A clock-seek regression
also removed an hourly-demand cache that retained the first visited time within a
minute. This needs a web rebuild only, with no new data or server work.

The second review also found a signal-location edge case: at 17th Street the turn
stop was 11.95 m beyond the through stop. Turns now stop no later than their through
course, and one ambiguous twin-controller junction is excluded. All 20 remaining
Midtown courses have a shared controller, ordered stops and no second stop within
30 m. [Spring/10th before and after](log/ui/arterial-turns/compare-spring-10th.jpg).
### 2026-11-23 — Arts Center entrance slab clears the plaza

The east wing floor now gives terrain a yield boundary at entry + 0.03 m,
5 cm below its 0.08 m slab top. The earlier audit found 491 intruding samples,
up to 25 cm above the floor; this uses the shared carve mechanism without
raising the station. A separate surprise during verification: the Ansley tree
rollout failure was stale generated Midtown data. Restaging the Midtown rows
made all 10 rollout tests pass.

Matched daylight camera: `445,-3930,250,50,150`, at `2026-11-20T14:00:00-05:00`.
Web rebuild only; no pipeline change.

![Arts Center entrance before and after](log/2026-11-23-arts-center-slab.jpg)

Edge verification at the same camera with lens zoom 2.5: [day](log/2026-11-23-arts-center-edge-day.png)
and [night](log/2026-11-23-arts-center-edge-night.png). The targeted audit at 0.25 m
spacing finds zero penetrations among 11,342 samples on the two slab-top triangles.
Station-wide hits include other paving and must not be mistaken for this slab.
### 2026-11-23 — A GE freight engine, properly

The old freight locomotive was a long box with a yellow nose and an EMD-like cab, which no GE has. The detail pass rebuilds it as the AC4400CW family from published dimensions (22.3 m, 16.15 m truck centres) and dated photos of CSX 69, 7216 and 7232. It now has the CM44AC's raked cab front, roof number boards, stacked headlights and corner ditch lights, a louvred cabinet behind the cab, and the radiator wings overhanging the walkways. The surprise was colour again. The grade turned CSX's blue-grey into navy and the trucks into pure black. Sampling the photos (hood near #415155, running gear a weathered brown-grey) and feeding lighter inputs fixed both. The same body in an NS-like black with white nose stripes now leads the Brookwood passage, and the card names the scheme, still illustrative. 2,608 triangles per locomotive; draws unchanged. Web rebuild only. [Front three-quarter](log/freight/cm44ac-front34.jpg) · [Night](log/freight/cm44ac-night.jpg) · [Notes](freight-stock.md)

### 2026-11-23 — Freight takeover verification

The freight locomotive branch now passes the full test command with Python checks enabled: 20 Rust, 11 Python, 918 web and 5 worker tests. The missing routes contract fixture was an incomplete local data copy. Both City performance ceilings pass (533 low-tier draw calls, 1,136 high). A fresh Claude cross-review found no in-scope issues. The inherited Brookwood camera hid the engines behind the station; moving the frozen clock back 20 seconds exposed them. [Day and night captures with cameras](freight-stock.md#codex-takeover-verification--2026-11-23). Coordinator approval remains pending because the Air pairing token is rejected.

### 2026-11-23 — 1180 crown colour trials

Compared three pale-green emission colours at 92%, 97%, and 100% veil opacity, holding emission strength at 0.82. Six captures use the same Midtown aerial at 23:30 across both quality tiers. The paler panels brighten, but a mottled appearance remains even at full opacity: opacity alone does not recreate the smooth wash in the Kendall/Heaton night photograph. These are review trials, not a selected production change. [Comparison sheet](log/ui/midtown-skyline/napkin-night-colour-trials.jpg).

### 2026-11-23 — The veil needed depth

A controlled render changed only depthWrite to true while retaining the old colour and 88% opacity: the large mottled patches disappeared. The ink pass had been reading depth from objects behind the veil. The new night study writes veil depth, reaches 100% opacity at full night, and applies one procedural emissive wash rising from 72% at the base to 100% at the crest. No texture or geometry was added. Three silver-white colours at 0.82 strength are shown on both tiers in the [smooth-wash sheet](log/ui/midtown-skyline/napkin-night-smooth-steps.jpg); B (#d5dfdc) is provisional pending Sam's choice. The [matched daytime camera](log/ui/midtown-skyline/napkin-smooth-day-high.png) remains at 88% opacity.

Full tests, the 15 skyline tests including the new depth/opacity guard, and performance budgets pass. Cross-review confirmed the depth explanation and flagged daytime near/far veil sorting and oblique edge-light occlusion as plausible risks to check before merge. The earlier colour-only sheet is superseded. This needs a web rebuild on eventual release; nothing is deployed.

### 2026-11-23 — Sam chose the silver-white B wash

Sam selected B: #d5dfdc at 0.82 emission, with the 0.72–1 crest gradient and full-night opacity of 1. Its peak linear emission is about 0.605, so the veil-specific regression ceiling is now 0.61 (the lattice keeps 0.7). Transparent sorting exposed another concrete issue: both veils had the same object origin. Their geometry now has separate x/z origins without changing its world position or height gradient. The edge light draws after the glass but still respects depth. No new geometry, texture, or server work is involved. Release needs only a web rebuild, by the coordinator.

Final captures checked north/south daylight (`713,-3672,0,50,1150` and `713,-3672,180,50,1150`), the oblique night edge (`1268,-3672,90,72,950`), and matched aerial day/night on both tiers (`800,-3710,70,50,1021`). Both veil faces remain present; the light line is visible from the oblique night view. Orca's review tab stopped advancing animation frames, so final evidence uses the repository's headless Chrome/CDP capture setup. Full tests pass (931 web tests, one skipped), and performance ceilings pass on both tiers; high-tier ready time was 4.6 s against a nonblocking 3 s target. [Matched pair, high](log/ui/midtown-skyline/napkin-b-daynight-high.jpg) · [Matched pair, low](log/ui/midtown-skyline/napkin-b-daynight-low.jpg) · [Alternate angles](log/ui/midtown-skyline/napkin-b-angle-checks.jpg).

Final Claude review requested the oblique camera in daylight on both tiers. The [additional captures](log/ui/midtown-skyline/napkin-b-oblique-day.jpg) show both curved faces and end lattices without a missing section at that camera. The visual risk is dismissed for the requested view; no universal claim about arbitrary transparent overlaps is implied. Two review rounds completed; stale documentation and shared-origin/light ordering were addressed, and no blocking findings remain.

### 2026-11-23 — The tree cost was a second drawing of the leaves

The A16 probes recovered about5fps by disabling the species foliage mask, much more
than switching off crown shadows. The mask drew the alpha-tested cards again and
activated extra full-screen ink samples. Removing it everywhere made the nearby
crape crowns visibly darker inside, so low quality now keeps the mask in close views
and unregisters it beyond600m, restoring it below500m. High quality stays unchanged.

The distance is to the orbit target, not each tree. The whole-board phone view was
21,084m away, a surprise after discussion had assumed roughly400m. All962 registered
species instances lose their extra mask draw in that view; the approved420m Prado
and350m terrace views keep it. Tests cover far/near transitions, new areas mounting
while far, and removing/reopening rows without stale mask state. The final frozen
phone default/pan comparison still gates release.

[Why the near mask stays](log/ui/tree-species/mask-clawback/1180-day-sheet.jpg) ·
[Measurement and validation notes](tree-mask-clawback.md).
## 2026-11-23 — Freight joins Follow (initial checks)

The downtown seven-car and Norcross ten-car illustrative consists now carry separate stable ids through picking and the existing Follow control. Their positions update before the camera lookup. Follow uses cars surviving their material clip planes and ends when none remain; it makes no tunnel claim. Both cards retain Illustrative labels.

The easy-to-miss detail was update order: freight previously moved after the camera had already resolved its target. Initial browser checks picked and followed both consists. [Downtown capture](log/ui/follow/freight-downtown.jpg): 2026-11-20 14:12:35 ET, starting camera `900,545,0,35,300`; [Norcross capture](log/ui/follow/freight-norcross.jpg): 14:20:50 ET, starting camera `-790,-4385,0,35,300`. Follow then applies its standard bearing -148°, tilt 26°, distance 300 m.

Validation: 20 Rust, 11 pipeline, 914 web tests (one skipped), five worker tests; production build and both performance tiers passed. Cross-model review found no blocking code issue. Initial captures are retained below; final replay checks and the review sheet are recorded in the completion entry. Web rebuild required; no data rebuild.

## 2026-11-23 — Freight Follow replay checks complete

Both illustrative consists passed day and full-night browser replays. The camera moved with the drawn cars through the downtown sections, then stopped when no cars remained drawn. Norcross followed to the mounted board edge and reported “train left the board” in both runs. Downtown ends with “freight no longer drawn”; it does not invent an underground location or a timetable trip. The selected card and active Follow position remain Illustrative.

[Before Follow / after Follow / exit review sheet](log/ui/follow/freight-review.jpg). These compare interaction states, not two software versions. The browser advanced the pinned clock in 2-second steps, with camera and status samples saved in the four `*-check.json` files alongside the sheet. Cameras at the start of Follow:

| Consist | Pinned time | Camera |
| --- | --- | --- |
| Downtown day | 2026-11-20T14:12:35-05:00 | `921,549,-148,26,300` |
| Downtown night | 2026-11-20T22:12:35-05:00 | `-505,-900,-148,26,300` |
| Norcross day | 2026-11-20T14:21:25-05:00 | `-654,-4519,-148,26,300` |
| Norcross night | 2026-11-20T22:21:25-05:00 | `-654,-4519,-148,26,300` |

Rebased validation: 20 Rust, 11 pipeline, 931 web tests (one skipped), five worker tests; build and type check passed. Perf Low: 2,382,511 triangles / 540 calls; High: 13,783,617 / 1,169, both below ceilings. Claude's second review found no code defect; its remaining visual finding is dismissed by these replays and screenshots. No live-feed night check is claimed: freight has no live feed. Web rebuild only; no data rebuild or worker change.

### 2026-11-23 — Ansley gets more than a colour change

Ansley's house mix now includes two-storey Foursquares with broad white-railed porches, alongside newer limestone and white-brick houses with dark slate roofs and black window frames. The forms follow Sam's neighbourhood observations without copying addresses. The surprising cost was small: across nine boards, the extra house detail is 7,580 triangles on high and 1,037 on low. Balusters and dormers belong to high; low keeps the porch rails. Cross-review caught a 12 × 8 m Foursquare whose dormer could poke through its shallow ridge. Keeping the established 2.7 m minimum rise fixed it, and a geometry test fails when that guard is removed. Painted shingles also needed a geographic guard so adding Ansley colours did not recolour Home Park. Requires a web rebuild, with deployment left to the coordinator. [Day comparison](log/ui/ansley-houses/sam-high-day-compare.jpg) · [Night comparison](log/ui/ansley-houses/sam-high-night-compare.jpg) · [Cameras and measurements](log/ui/ansley-houses/README.md)
### 2026-11-23 — Rhodes Hall's open porch

Rhodes Hall replaces one generic Brookwood South footprint with a granite tower,
rounded bay, steep roof and three open porch arches. The tower reaches an estimated
22.65 m, and a 3.5 m stair uses the shared terrain carve. The night reference was the
surprise: most windows are dark while floodlights pick out the rough tower and porch.
A stone-only shader wash reproduces that distinction without point lights or texture
bytes. Low tier stays within its ceilings at 2.38 million triangles, 543 calls and
432 MB post-GC heap. [Daylight](log/ui/rhodes-hall/high-day.png) ·
[Full night](log/ui/rhodes-hall/high-night.png) · [Sources and estimates](rhodes-hall.md).
### 2026-11-23 — A timetable test outlives its timetable

A fresh Amtrak download broke both Brookwood corridor tests without changing a single path vertex. The new feed began its service calendars on November 22; the tests asked for November 20. Zero trains was the correct answer. A 15 KB recorded fixture now keeps the historical geometry, calendar and timetable together, so the edge-to-edge and freight-yield regressions also run without generated data. The same two checks pass on November 23 with the fresh feed. Regenerating production data will remove the old November 20 Crescent from demo links; it does not require a berth or consist fix. [Investigation and fixture provenance](brookwood-gtfs-regression.md).

### 2026-11-23 — Magnolia A3 selected

Sam picked the dense leaf specks on the dark cone, with a tidier lower edge and whiter gloss. Pulling only the leaf masses upward did not stop their cards and near tips from hanging downward, so both now share a lower-edge shaping step. The subtlety budget mattered most at low detail: fewer, larger cards pushed the first pass to +15% luminance. Reducing low-detail speck density brought A3 to +6.2% over A (0.222 versus 0.209); high detail is +7.9% (0.219 versus 0.203). Geometry remains 193 / 113 triangles. [Matched comparison sheet](log/ui/tree-species/options-magnolia-a3-pick.jpg).

### 2026-11-23 — A car stays behind the streetcar

The previous overlap guard made cars disappear when they met the S70. Three
same-direction downtown arterial courses now replay their illustrative cars against
the streetcar timetable. Cars wait behind its rear with a 2 m bumper gap, then
follow when it moves. Each delayed car checks the traffic light again; it cannot
borrow a green it missed while waiting. Adjacent lanes, crossing roads and bridges
keep the occupancy guard. The streetcar's timetable motion is unchanged.

The awkward part was time. A snapshot clamp can move a car backwards when a tram
enters its lane, and an ordinary frame simulation cannot reproduce a clock seek.
The queue uses half-second checkpoints and interpolates between them. A regression
caught a 3 m backwards jump between fractional frames before that interpolation.
Cross-review caught another trap: caching every frame's fractional timestamp
would evict the replay history after about 40 s. Only grid samples are cached now,
and the cache retains a complete course period, bounded at 7,200 samples. In a
10,800-frame browser probe, updates took 0.3 ms at the median and 0.6 ms at the 99th
percentile. The largest warm frame was 4.3 ms; the initial time jump took 45 ms.

The Edgewood frame uses `cam=588,-65,0,50,100`, high tier,
`t=2026-11-20T17:08:23Z&speed=0&dev&mindist=20`. It shows the car held behind the
streetcar instead of absent. [Queue model and limits](streetcar-traffic-queues.md).
Web rebuild only; no `pnpm data`, new requests or worker change.

[Edgewood BEFORE | AFTER](log/ui/streetcar-queues/edgewood-compare.jpg) ·
[Low-tier night](log/ui/streetcar-queues/edgewood-low-night.jpg).

### 2026-11-23 — Dogwood A approved, wood tucked inside bloom

Sam approved the fuller layered dome and white bloom, with two last changes: no dark sticks above the bracts and finer winter branches. Shorter upper scaffolds now stay inside the crown. Three tapered twigs replace each blunt fork; a pointed three-sided twig costs three triangles, fewer than a two-sided strip with a blunt end. That geometry saving, plus dropping separate bloom chips in favour of the existing white crown wash, keeps the finished model at 195 high / 146 low triangles. [Bloom and winter before/after](log/ui/tree-species/options-dogwood-final-tidy.jpg).

### 2026-11-23 — A buried slab is not a blocked pavement

The ground audit's 83 cm hit at 14th Street and 28 cm hit at the central Midtown footbridge were their buried undersides. Both tops already cleared the ground by 12 cm. Local winding can turn an underside upward, so winding alone cannot identify a walking surface. Transport now marks its slab-bottom triangle offsets for the development audit; production builds allocate no metadata and the geometry stays unchanged. Both-tier browser audits remove those two false alarms while retaining the real 8.8 cm intrusion at the south footbridge (370, −1870). A generated-deck regression reverses underside winding and also checks that 8 cm of ground above the exposed top still fails. The full suite passed 20 Rust, 950 web and 5 worker tests; Python checks skipped without `.venv`. [14th Street top](log/ground-audit/14th-street-top.jpg), daylight camera `125,-3641,30,55,45` with `dev&mindist=20`. The south footbridge remains a separate geometry issue; no surveyed deck height changed.

### 2026-11-23 — Winn Park under the canopy

The western ravine now reads as leaf litter and low planting instead of uninterrupted lawn. A narrow earth walk meets a stone terrace, a bench, a channel edge and a small pond. Ground paint carries the idea on both tiers; high adds just 1,263 triangles, while low adds none. The pond and terrace cut the terrain instead of floating above it. Ground-contact checked 4,149 exposed-face samples and 4,036 water samples without a penetration. The surprise was above the ground: the tree rollout's flat leaf carpets crossed the water like orange lids. Winn already paints its litter, so we agreed with the tree owners to omit only the overlapping discs and leave every tree intact. Requires a web rebuild. [Day comparison](log/ui/winn-park/ravine-high-day-compare.jpg) · [Night comparison](log/ui/winn-park/ravine-high-night-compare.jpg) · [References and checks](winn-park.md)

### 2026-11-23 — SCAD's stepped academic block

SCAD Atlanta's 1600 Peachtree building now follows 17 mapped building parts, from the
northern parking decks to the 23.1 m inferred academic roof. Deep charcoal piers and
recessed windows follow the newer exterior photos; an older night photograph supplies
only the warm lobby lighting, because the building was still pale then. The first render
caught clockwise source rings hiding the facade details inside the walls. Normalizing
the rings fixed that without moving their geometry. The low tier stays within budget at
546 draws and 433 MB post-GC heap. [Day](log/ui/scad-atlanta/high-day.png) ·
[Night](log/ui/scad-atlanta/high-night.png) · [Sources](scad-atlanta.md).

### 2026-11-23 — White oak joins the Model lab

White oak's four illustrative size classes run from a 4.7 × 2.4 m sapling to a 30 × 35.7 m specimen based on the Atlanta champion measurements. Two options compare rounded-lobed leaf cards against faceted clusters, with pale spreading limbs, April leaf-out, wine/russet autumn colour and a small brown early-winter residue. A costs 193 / 81 triangles; C costs 191 / 111. A's summer luminance is 0.255 high and 0.258 low against the generic 0.248. The cored trial was dropped after measuring too bright. A texture-accounting surprise: the existing atlas budget counted pixels, not RGBA bytes. Activating the eighth leaf shape adds one 1.33 MiB atlas; the declared total now correctly includes four bytes per pixel and mipmaps. [Options, references and calendar](log/ui/tree-species/options-white-oak.jpg). Sam selected A because its lobed leaves match the other trees; A is now the lab default. Winter residue remains crown-wide, a documented limit of the shared renderer. City rollout remains separate.

### 2026-11-23 — Freight gets three silhouettes

The lab now has the Evolution-series GE road engine in NS-like and CSX-like paint, an NS-like SD70ACe, and a shorter CSX-like GP38-2. The SD has brow headlights, a broad clipped-corner nose and three radiator fans; the GP has a narrow short hood, four axles and two rear fans. The surprise was a published GP38-2 truck-spacing disagreement: a secondary sheet said 43 ft, while GATX says 34 ft between bolster centres. The model uses GATX. All four are merged vertex-coloured geometry, at 2,708–3,836 triangles each. The new NS inputs needed lifting through the grade so black panels still read; the approved CM44ACs stay unchanged. Lab-only selection for now; City consists are the next freight integration step after the car library. Web rebuild only. [Matched daylight](log/freight/variety/day.jpg) · [Night](log/freight/variety/night.jpg) · [Photo comparison](log/freight/variety/references.jpg) · [Sources and estimates](freight-variety.md).

Cross-review found an unexpected coupling: City's terrain-opening cutoff used the shortest truck spacing in the whole library, so a lab-only switcher lowered it. Computing the cutoff from the actual City consist keeps the 12 m threshold. An 11 m test sliver catches the regression with that one-line fix reverted.

### 2026-11-23 — Navy paint and distinct cooling silhouettes

Sam found the CSX studies too pale. The ES44AH now wears navy with its yellow nose and frame stripe, while the GP38-2 pairs a stronger blue cab with the grey YN2 hood. The GE radiator was still a box despite its underside detail: replacing its outer faces with angled wings makes the shape read from the matched lab camera. The SD instead has a flat-sided radiator and taller, squarer nose. The revised models use 2,684–3,828 triangles. [Day lineup](log/freight/variety/day.jpg) · [Reference comparison](log/freight/variety/references.jpg). Web rebuild only.

### 2026-11-23 — One CSX family in the freight lab

The GP38-2 now shares the ES44AH navy instead of its earlier grey YN2 hood. Mark Levisay’s November 10, 2014 photo of GP38-2 2513 supplies the YN3 colour reference: navy cab and hood, yellow nose and frame stripe. Same geometry, 3,036 triangles; matched day/night sheets were reshot. [Reference comparison](log/freight/variety/references.jpg). Web rebuild only.

### 2026-11-23 — Where a front walk meets the Ansley steps

A level tread can meet the middle of a walk and still miss its corners by 15.6 cm on a cross-slope. We seated both corners and cut the terrain beneath the approach. A neighbouring walk crossed the proposed stairs on one lot, so the shared-frontage check leaves that yard open. The high board now has 33 terraced yards, with 66 matching corners and 4.04 cm minimum sampled walk clearance. Low adds no terraces. [Day and night comparisons](log/ui/ansley-terraces/README.md).


### 2026-11-23 — A final vertex is not another road segment

At 21:00, a streetcar nose could project onto the exact end of a traffic course.
The path returned its final vertex index, but the road-owner array has one entry
per segment: the lookup ran one past its end and stopped City's render loop.
Clamp to the final carrying segment, and return no surface for an absent owner.
The exact 60 m endpoint regression and an arterial update sweep every five minutes
through 24 hours both reproduce the old `undefined.bridge` exception with the fix
removed. Clock seeks are covered too. The repaired 21:00 low-tier view renders
118 calls; this was a path-boundary bug, not missing terrain or nighttime lighting.

![City rendering again at 21:00](log/ui/streetcar-endpoint/2100-fixed.jpg)
Camera: `cam=588,-65,0,50,180&t=2026-11-20T21:00:00-05:00&speed=0&q=low`.

### 2026-11-23 — Redbud starts with the leaves

After Sam picked white oak A, the next tree is eastern redbud: one explicit Winn Park Street View observation, 4.6% of the recorded Trees Atlanta plantings and 6.1% in street strips and wells. The first lab pass adds heart-shaped A-style cards, four illustrative sizes, a low vase and yellow fall colour. It costs 185 high-tier triangles, with one new 1.33 MiB atlas. The reference revealed the hard part immediately: flowers trace bare wood, while our existing bloom wash makes large pink leaves. That was conspicuous on the first-pass comparison. Web rebuild needed when eventually released; no data or deployment change.

### 2026-11-23 — Redbud blooms along bare wood

The early rendering painted big pink hearts across the crown. Now one tapered card follows each branch or twig, carrying a trail of magenta clusters in a spare part of the leaf atlas. The surprise was how much the extra lateral twigs mattered: even small flowers read as a crown once the bare wood spreads outward. Leaves start after the March bloom. The mature tree costs 193 / 91 triangles at high / low detail, including leaf litter, with summer luminance at 0.236 / 0.259 against the generic tree’s 0.248. Lab study awaiting review. Web rebuild only.

### 2026-11-23 — Redbud gets a wider fork and a denser bloom

At Sam’s review the March tree still read as bare from a distance. Four spreading boughs at high detail and three at low now carry paired cards with the same branch pattern in spring and winter. At eye level the crown mask covers about 64,200 pixels in March, up from about 3,100. At 300 m the big surprise is how little is left on screen: 156 masked pixels at high detail and 94 at low, with pink visible in each. April’s first leaves are reddish-purple and turn green before summer. The tree costs 193 / 138 triangles, with the same heart-shaped summer cards, yellow fall and four sizes. [Eye level, photo reference, 100 m, 300 m and seasons](log/ui/tree-species/options-eastern-redbud.jpg). Web rebuild only.
### 2026-11-23 — A quieter Rhodes Hall tower

Sam wanted the floodlit tower a little less bright. Its stone wash is now 25% lower,
while the porch lighting and dark windows stay as they were. It is a one-coefficient
calibration, with no geometry or texture cost. Matched 21:00 frames use the same
`301,-4675,340,60,160` camera at both tiers.
[High before/after](log/ui/rhodes-tower-dim/compare-high-night.jpg) ·
[Low before/after](log/ui/rhodes-tower-dim/compare-low-night.jpg).

### 2026-11-23 — Two purple buses for the A-Line

The purple bus photographed at the Phase One launch has two axles and a CNG roof pod. The 60-foot electric bought for the line has three axles and a folding joint. The Model Lab now puts the two silhouettes side by side in the vehicle list. Turning the electric trailer through 35° keeps both ends of the silver bellows attached. Its low-detail model uses 1,190 triangles across three meshes. [See the photographs and matched day/night studies](marta-rapid-buses.md#review-views).

### 2026-11-23 — The Midtown South footbridge

A green patch on a 10.25 m footbridge came from the terrain between deck stations. At the original hit, the bank stood 8.8 cm above the pavement. Cutting the terrain inside each tread quad gives the bridge back its continuous walking surface. [Daylight view](log/ground-audit/south-footbridge.jpg), City camera `370,-1870,30,55,45`.

### 2026-11-23 — Use the terrain itself as the roof over North Avenue

From above, the active rail cover used to have a notch on each side of the
railway. The separate roof and the bank were trying to describe the same piece
of ground. We restored the upper formation to the terrain grid and cut out just
the intervals where the lidar sees daylight. The tracks follow that surface
across North Avenue. Marietta's pavement continues across on its own ground triangles. The three
western strips initially read as grass. A muted gravel bed, weeds and a pair
of rusty edge rails on each strip now distinguish the disused crossing from
the active railway. [Close view of the three old bridges](log/north-ave/disused-bridges.jpg),
`cam=-862,-1830,220,50,120`.

Below them, two carriageways, sidewalks and a median run through the whole
213 m cut. Marietta's 4.69 m clearance comes from its bridge inventory. The
4.5 m railway clearance and the night lighting are inferred. On low, the
structure and changed board mesh add 3,478 triangles and one draw with the
existing ground texture. The two height queries at Marietta put a driver on
the appropriate street even where both streets share the same map coordinates.

| Camera | Day | Night |
| --- | --- | --- |
| Overview, `cam=-783,-1860,235,55,350` | [14:00](log/north-ave/shared-overview-day.jpg) | [23:00](log/north-ave/shared-overview-night.jpg) |
| Under Marietta, eye `-762.5,-25.5,-1881.5`, target `-797,-25,-1860`, zoom 0.75, near 0.05 | [14:00](log/north-ave/shared-bore-day.jpg) | [23:00](log/north-ave/shared-bore-night.jpg) |

Both views use 20 November 2026, Eastern time, at low quality. [Same cameras at high quality](log/north-ave/shared-high.jpg).

On the warehouse bank two mapped sidewalks kept going across the surface above
their own tunnel. Following their direction through the cut placed that paint
on the lower level. At the nearby fixed-grade building, all 472 perimeter
samples matched the original ground at both tiers. The production board passed
`pnpm test:perf` at both qualities. [Bank close-ups at low and high](log/north-ave/shared-banks.jpg).

### 2026-11-23 — The paths across The Prado

At The Prado circle the mapped pedestrian ways run across several road legs and the verge in between. The ground painter now follows those ways but clips the white bars to the carriageways. Across two Ansley boards, 33 crossing ways join 83 mapped sidewalk ways. The phone gets the warm paver colour, while the high board carries hex joints and four small yield signs in its existing landscape mesh. [Circle, fork and crossing comparisons](log/ui/ansley-street-edge/README.md).


### 2026-11-23 — Rhodes Hall at 21:00

At a 160 m orbit, the earlier 25% reduction still made the tower read as one lit
block. Two studies put the brightest stone at the 0.5 m base and fade the wash
to zero at 20 m. The porch beam and rounded bay overlap the tower's old lighting
region in plan, so the falloff follows the tower's own masonry vertices.
[Compare both strengths at both quality tiers](log/ui/rhodes-uplight/choice.jpg).

### 2026-11-23 — Rapid bus glazing at night

At the same lab camera, the lit windshield had made the XN40 cab as bright as the passenger compartment. The revised Rapid studies keep the windshield dark and show the amber destination sign above it. Both buses now use the XN40 purple and cooler passenger lighting, with the emission multiplier reduced from 0.6 to 0.4. On the XE60, individual panes sit inside a dark frame. [Compare the matched day and night views](marta-rapid-buses.md#review-views).

### 2026-11-23 — XE60 roof fairings

The photograph of 9001 shows a rounded purple roofline above the windshield. The lab’s exposed grey blocks broke that silhouette. Each section now carries a shallow fairing in the XN40 Rapid purple. The front and rear covers stop 10 cm and 18 cm short of the bellows, respectively, leaving the joint clear at ±35°. The crown height and end tapers are estimates from the street-level photograph. At low detail the covers add 160 triangles, bringing the bus to 1,350 of its 1,500-triangle budget. [Matched straight and bent views with the reference](marta-rapid-buses.md#review-views).

### 2026-11-23 — Callery pear starts with a white March bloom

The first Model Lab study follows the oval Bradford form. Four sizes share an upright grey skeleton, white flowers on fine twig cards, glossy green A cards and late burgundy fall foliage. The first test with detached flower chips left white flecks hanging above bare wood. Reusing the paired redbud twig cards put every cluster back on a branch, using space in the existing oval atlas. At 193 / 138 triangles the mature tree still fits both budgets. [Seasonal and distance sheet](log/ui/tree-species/options-callery-pear.jpg). Lab study only. Web rebuild required for release.

### 2026-11-23 — Callery pear fills out below the fork

The first pear looked like white twigs above a long pole. The larger trees now fork at about 2 m, and a broad teardrop holds both the summer leaf cards and the March flower mass. Separate petal cards made the biggest difference at distance. The 300 m high-detail crown mask grew from 181 to 1,638 pixels, and the white mass reads on the ordinary Lab backdrop. A small late cluster can remain at leaf-out after the large flower cards have fallen. The mature tree costs 195 / 141 triangles, and July Front luminance is 0.242 / 0.250 against the generic canopy’s 0.248. [Side-by-side sheet with distance, winter and summer](log/ui/tree-species/options-callery-pear.jpg).

### 2026-11-23 — Callery pear bloom gets texture and shade

The full white silhouette worked at 300 m, but close up the bloom looked like sheets of cotton. Twenty small crown cards at high detail and thirteen at low now carry clusters of opaque petals, with small openings for the wood. The surprise was how much light contributed to the fluffy look. Restoring the atlas greys and the darker underside brought out detail without sacrificing the distant bloom. Spring and July use the same crown centers, with the lowest foliage around the 2 m fork in the mature tree. The cost is 195 / 135 triangles. [Matched eye-level and distance sheet](log/ui/tree-species/options-callery-pear.jpg).
### 2026-11-23 — A common roof profile for the Rapid buses

The first rounded XE60 covers still looked flatter than the XN40 pod at the same camera. Both models now use the XN40’s 36 cm crown, curved ends and shoulder bevel. A short strip of exposed roof ahead of the XE60 cover makes the front curve visible. The electric bus keeps its 3.30 m roof height and carries one shroud on each side of the joint. Sampling the same curves at low detail brings the XE60 to 1,286 triangles. [XE60 and XN40 at the same scale, day and night](log/rapid-buses/roof-profiles.jpg).

### 2026-11-23 — Three footprints at Tech Square

Coda's 118.9 m tower shares its block with a five-floor computing center and
the retained Crum & Forster building. The archive supplies three separate
footprints. Putting a solid base under the tower would close the 19.2 m arcade,
so the west podium stops short and the soffit spans the opening. A ray from
pedestrian height crosses the passage and a second ray hits the soffit overhead.
[High daylight comparison](log/ui/coda/high-day.jpg) · [High night comparison](log/ui/coda/high-night.jpg).

At the 840 m review camera, the first glass treatment hid the floor grid. The
revision gives the two wings separate upper setbacks and silver mullions around
blue-grey panes. Down at the plaza, a 25.2 m glazed gallery reaches the retained
building and eight suspended globes trace the approach to the lobby.
[Day revision](log/ui/coda/revision-day.jpg) · [Night revision](log/ui/coda/revision-night.jpg).

### 2026-11-24 — The interface, settled after about 110 boards

The first frosted-glass interface put everything in two corners: an app bar at bottom
left with a Map · City · Models switch, and a tall camera column at bottom right. Over one
long design session on a private canvas it went through eight layouts: a title bar, a
dock, a quiet mode that hid the controls, a camera dial, and a version where the Model lab
opened as an overlay. About 110 boards in all.

What stuck was giving each part of the screen one job in every view. The top left is what
you are looking at: the place and time, or the model. The top right is the camera:
compass, zoom, and a 3D button that turns the flat map into the city. The right edge holds
the detail for whatever you selected. A single dock at the bottom centre is the app: menu,
Map | Models, search, radio and share. Tilting had been in the dock for a round and felt
wrong; it moved to the camera group. A back button for the Model lab felt wrong too, and
the fix was to make Models its own page beside Map, so there is nothing to go back from.

An automated critique scored the layout 26 out of 40. Its most useful finding was about
honesty rather than looks. The night boards said "Live" on a clock shifted to 9:30 PM,
and one green dot was vouching for the time, the weather and the trains at once. The
card now names what each tier covers ("Live trains · weather reported"), a shifted clock
reads "Timetable · illustrative sky" with a grey dot (blue already means city rail), and
the train panel splits its live arrival time from its inferred position. The critique
also caught that half the audience had no designs: eight phone boards were missing.

The last fix was framing in the Model lab. Its views were fixed camera positions, so on a
portrait phone the three-quarter view kept the height and lost the width, cutting off the
cab. Views now fit a focus region (the cab end of the leading car on a portrait screen) to
whatever space the panels leave clear.
[City on first visit](log/ui/final-layout/F01-city.jpg) ·
[Models on a wide screen](log/ui/final-layout/F09-models.jpg) ·
[A selected train on a phone](log/ui/final-layout/G02-card.jpg) ·
[Model lab framing before and after](ui-a2c/final/framing-phone-before-after.jpg).

### 2026-11-24 — The dock stays put when the map tilts

Map and City now share one tab. The 3D button and tilt control use the existing white-model arrival. On a 390 × 760 phone, moving Share to the dock leaves just two camera controls over the scene. The desktop and phone captures show the same shifted clock and Midtown camera, `565,-3965,-101,55,421`. [Desktop](log/ui/final-dock/city.jpg) · [Phone](log/ui/final-dock/phone.jpg).

### 2026-11-24 — Fit the cab between the controls

At 390 × 760 the lab fits the leading 35% of the cab car. At 1440 × 900 it fits the two-car train between the catalogue and Details. Both use the same eight box corners and a 12% margin. Returning from Models to the frozen Midtown Low camera took 1.69 s on the Studio, timed from tapping Map to City's completed reveal. [Phone cab](log/ui/final-models/phone.jpg) · [Wide catalogue](log/ui/final-models/wide.jpg).
### 2026-11-23 — The second copy of the bridge

With all 12 areas loaded, three fresh Chrome runs held 571 MB after garbage collection on High. Deck and ballast builders still held their original JavaScript arrays after Three.js copied the same positions, colours and track UVs into mesh attributes. Emptying those scratch arrays once construction finishes brought High to 495 MB and Low to 389 MB. The deck-height queries still read the mesh positions, and the 17th Street Bridge still lights its piers at night. Camera `-28,-4184,12,65,540`. [Day](log/phone/transport-heap-day.jpg) · [Night](log/phone/transport-heap-night.jpg)

### 2026-11-23 — Six more species in Midtown and Ansley

The first 300 replacements include 89 willow oaks, 83 water oaks, 51 southern magnolias, 41 white oaks, 19 flowering dogwoods and 17 American elms. The Beverly Road island has a specimen elm. On November 20 the elm is bare. Its leaf carpet crossed the island curb, so we removed the carpet for this planting at both tiers. At low detail the integrated all-12-area default view adds 8 draw calls and 1,117 submitted triangles. The pan adds 9 calls and 1,701 triangles. Both comparisons use the same 384 × 692 drawing buffer.

[The Prado by day](log/ui/tree-species/round-two/prado-day.jpg) and [at night](log/ui/tree-species/round-two/prado-night.jpg) use camera 1194,-4352,20,50,420. [Beverly by day](log/ui/tree-species/round-two/beverly-day.jpg) and [at night](log/ui/tree-species/round-two/beverly-night.jpg) use 1306,-4827,20,50,160. These are illustrative replacements at the existing canopy positions.

On the Galaxy A16 the default view measured 23.2 fps for the baseline and 23.9 fps for the frozen tranche. Pan runs ranged from 11.9 to 25.6 fps across the three configurations and the harness lost its CDP connection during testing. The coordinator accepted the default result and deferred the pan comparison to the next release candidate.

### 2026-11-23 — Grant Street runs beneath the CSX yard

The bare-earth DEM put eight freight tracks at road level. April 2019 lidar still sees the deck at 313.67 m NAVD88, about six metres above the Grant Street approaches. Restoring the yard formation let us keep the original ballast and sleepers continuous across a single skewed opening. A separate road slab left a visible lip. Painting the asphalt, centreline and sidewalks straight through on the graded terrain removed it. The low and high checks each found continuous ground at 12,561 points, with at least 4.21 m of headroom under the girders. [Matched daylight and night views, camera and survey](king-freight-crossings.md).

### 2026-11-24 — A selection that leaves room for the train

At 390 × 760, the first tap now leaves the dock visible below a compact card with the next stop, its confidence and Follow. More and a swipe reveal the complete selection. Both sizes use the same live-updating card, so expanding it keeps the trip and Follow state. A feed arrival carries its own Live chip while a position drawn between track fixes reads Inferred. [Compact](log/ui/final-selection/compact.jpg) · [Expanded](log/ui/final-selection/expanded.jpg).

### 2026-11-23 — Lacebark elm starts with the bark

The first lacebark elm pairs small, fine leaf cards with long arched boughs and mottled olive, tan and cinnamon bark. The surprise came when pulling back from the trunk: the bark patches stop reading before the overall silhouette does. The shader now fades them out once they are too small on screen. The mature tree costs 194 / 102 triangles with no new texture allocation. July Front luminance is 0.248 / 0.259 against the generic canopy’s 0.248. The first crown is more open and the bark smoother than in the photos. [Seasonal sheet, 100–300 m, and bark comparison](log/ui/tree-species/options-lacebark-elm.jpg). Lab study. Web rebuild only.

### 2026-11-23 — Colour before the whole board

On the Studio with 6× CPU throttling, City reached colour in 6.6 seconds, down from 9.07. The first frame was already on screen for much of the old wait. Building distant neighbourhoods occupied the main thread while the white model needed frames to settle. Starting those neighbourhoods after the reveal lets the player move sooner. On the phone-sized default view, a pan can expose the unfinished edge as the next strips arrive. A direct camera link requests its target immediately. [Daytime pan during the reveal](log/phone/load-reveal-day.jpg)

On the Galaxy A16, two runs per build measured 7.30 and 7.35 seconds from data to ready with staging, versus 9.20 and 9.11 seconds on production. The candidate used a proxy, so the comparison excludes the initial download. Sam approved the staged fill. [Night pan](log/phone/load-reveal-night.jpg) · [Brookwood at night](log/phone/load-reveal-brookwood-night.jpg)

The first Galaxy A16 runs changed the return design. Rebuilding a warm City took 12.8 and 15.2 s there, compared with 16.8 and 15.7 s for the first City build in a fresh document. Models now pauses the completed City's frame loop and keeps its WebGL context. The Studio warm run fell to 0.38 s. The two legs of the device probe share a frozen camera and a warm HTTP cache.

The wide lab now centres the projected silhouette of the train between the panels. The eight box corners are tested in screen space, so the far end no longer leaves a large empty margin. [Desktop](log/ui/final-models/desktop-final.jpg) · [Phone](log/ui/final-models/phone-final.jpg).

The repeated A16 probe returned in 278 ms and 569 ms with City paused. Cold builds took 16.1 s and 10.9 s. Both warm runs met the 1 s target on the 4 GB phone.


### 2026-11-23 — River birch starts with three stems and peeling bark

River birch’s first A study pairs salmon-and-cream stems with an open crown of small green leaf cards. The bark first rendered as broad, regular stripes. Finer broken layers, a raised-looking edge and darker bases on large trees made it read closer to the papery reference. The mature clump uses 190 / 134 triangles with no new texture allocation. July Front luminance is 0.245 / 0.240 against the generic canopy’s 0.248. [Seasonal sheet, bark detail and 100–300 m views](log/ui/tree-species/options-river-birch.jpg). Lab study. Web rebuild only.

### 2026-11-23 — A frame spent twenty minutes in traffic

At 14:00:44.6 in the downtown simulation, one car slot started its next trip.
Its lane then replayed 2,352 half-second steps in one draw. With 64 synthetic
timetable buses on the board, that frame took 56.6 ms in desktop Chrome. The
streetcar queue on main reproduced the same behavior with no buses at all.

A lane now processes up to 64 historical steps per draw during catch-up.
Surviving cars hold position briefly. In three repeats with the 64 timetable
buses, the worst queue frame fell to 6.2 ms and p95 was 0.9 ms. With the
published timetable the worst was 0.5 ms. A regression checks the bound on
every frame and compares the final positions with a fresh seek.

[The Edgewood queue at 12:08](log/ui/streetcar-queues/edgewood-rollover.jpg)

### 2026-11-23 — The cream block on The Prado

A 469 m² footprint was enough to push a 1905 Craftsman past the 450 m² limit for generated houses. Checking the address against the historic district survey and two street views gave us the missing silhouette: a broad side gable, a shingled front porch gable and an open bay over the drive. The gold shape in the foreground turned out to be a tree. [The original view, matched day and night, and the porch](log/ui/145-the-prado/README.md).

### 2026-11-23 — Finding the walls under the Prado roof

The street panorama put the porch posts and the five lower windows in the same frame. Rebuilding from the front grade gave the porch a visible floor and four steps, while one low side gable could span the stepped footprint. Across the twelve boards, 442 large footprints had a residential tag or sat in mapped residential land use. Only 85 qualified for these house finishes, including the Prado itself. [Street elevation, house comparisons and tower control](log/ui/145-the-prado/README.md).

### 2026-11-24 — Radio in the dock

The first radio player followed boards F07 and G13. Sam wanted more of the city to stay visible. The revised player fits the track and two 44 px touch targets in one 64 px row. On the 390 px phone, the card is 374 px wide and sits 12 px above the dock. Silent placeholder tracks read “No audio yet”. [Desktop before](log/ui/final-radio/desktop.jpg) · [After](log/ui/final-radio/desktop-compact.jpg) · [Phone before](log/ui/final-radio/phone.jpg) · [After](log/ui/final-radio/phone-compact.jpg).

### 2026-11-23 — Freight enters the board without a draw for every car

At 14:00 the high-tier board took 1,229 draws. Holding the same camera and advancing the clock 65 seconds pushed it to 1,277, past the 1,250 ceiling. The illustrative freight cars now draw together by shape and clipping material. Each car keeps its own selectable position. Downtown also batches the plain bodies of neighbouring landmarks in 500 m cells. Together those changes brought the same two frames to 1,171 and 1,201 draws with identical submitted triangle counts. A close night view gained 0.75% in submitted triangles as neighbouring shells began sharing a culling bound.

Most of the shader headroom came from the first colour frame. City had precompiled the entire scene for the canvas while the white model was on screen, then drawn through the composer with different render-target and clipping settings. Warming the actual colour frame behind the still brought the later sample from 153 resident programs to 105. The high program ceiling drops to 140. [Downtown at night, camera 400,-650,15,60,1150](log/perf/landmark-batches-night.jpg)

**2026-11-23 — 230 Peachtree.** Across Peachtree Street from the four promenade offices, the original Portman tower has three staggered slabs. The lidar puts the lower roofs at 419 m NAVD88 and the central equipment near 430 m. At the sidewalk the white awning joins two illuminated entrances behind a faceted silver figure. Reusing the promenade's window material kept the replacement to 2,081 extra triangles and three draws in the low-tier comparison. [Day and night from the street and above](log/ui/230-peachtree/README.md)

**2026-11-23 — Davison’s on Peachtree.** The store’s 44.5 m baked height hid a 10 m step behind the main trading floors. The lower addition follows Carnegie Way’s chamfer. On the other side, the brick arches continue around Ellis, with two illuminated marquees on Peachtree. The roof camera gained 1,120 triangles and two draws on low. [Matched street and roof photographs in City](log/ui/200-peachtree/README.md)

### 2026-11-23 · Marquis One

Marquis One's glass sits behind 26 rows of precast spandrels. Crossing continuous strips make the 1.55 m window rhythm legible with geometry that scales with the sum of the rows and columns. From Peachtree Center Avenue, the surprise was how much the deep shadow of the double-height lobby separates the tower from the street. The matched night view keeps the crown dark and lights a sparse set of interior panes. The 12-area City budget held at 90 programs on low and 105 on high. [Camera, photographs and captures](log/ui/marquis-one/README.md)

### 2026-11-23 — One freight vehicle per lab entry

Two of the six freight locomotive studies had a boxcar attached. The Model Lab now centers all six locomotives on the same camera presets and gives the existing 50-foot-class boxcar its own entry. [Before](log/freight/standalone/before.jpg) · [After](log/freight/standalone/after.jpg) · [Car library and consist plan](freight-consists.md).

### 2026-11-23 — A grain hopper and the ninety-first shader

The first car in the freight kit is a three-bay covered grain hopper, sized from Greenbrier's 5,400 ft³ data sheet: 17.88 m over couplers and 3.25 m wide. It shares the boxcar's trucks and costs 660 triangles on phones and 1,000 on desktop. Three of them now follow the NS-like locomotives through Brookwood. The first build passed on desktop but pushed phones to 91 shader programs against a ceiling of 90. The car's geometry wasn't the cause. The WIP had switched the Brookwood train to instancing on phones, and an instanced, clipped Lambert is a different program from a plain one. Separate meshes on low tier brought it back to 90 with 567 draws, and a test now pins that choice. A second test caught the hexagonal phone wheels floating 2.4 cm above the rail because they rested on a flat edge. Turning every freight wheel a quarter-step puts a vertex on the rail. [Lab and City, day and night, both tiers](log/freight/grain-hopper/comparison.jpg)

### 2026-11-23 · Marquis Two, and a crown the lidar found

Marquis Two is the 1988 near-clone of Marquis One. Before modelling it I sampled 10,508 USGS 2018 lidar returns over its roof, and they disagreed with the One that had merged an hour earlier. Each tower's centre bar reaches 427.8–428.0 m NAVD88, but the side bays stop at 418.9 m. One had been drawn flat at the crown height, which left both side bays about 8 m too tall. The narrow-end photographs had shown the step all along. A shared `marquisTower` builder now gives both towers the stepped massing, plus one more window course and a slotted precast crown on the centre bar. Two's north wall gets the survey's "elongated V" of double-width panes as three Vs rising from the lobby. No public photograph of that wall surfaced, so the count is an estimate. The bay layout now merges collinear wall runs, so mapping nodes on the long walls no longer restart the window rhythm. [Peachtree Center Avenue pair](log/ui/marquis-two/pca-day.jpg) · [One before and after](log/ui/marquis-two/one-compare-day.jpg)

### 2026-11-23 — Three paints for one boxcar

The freight kit's boxcar now comes in its original oxide, a sun-bleached brown with darker painted-out patches, and a CSX-family navy. All three share one shape and one material. Each paint is a separate vertex-coloured geometry of 800 triangles, and the patches add 12. The first navy, input `#3f5d84`, rendered as a bright royal blue in the Lab. Halving its saturation to `#34465e` landed on the photo's navy, and on Sam's review a little grime (`#3b4859`) sat it beside the weathered oxide. The faded car went pink when lightened, so bleached rust needed less red, not more white. Downtown now runs three navy cars and two oxide; Brookwood runs three hoppers, three faded cars and two oxide. [Lab and City, day and night](log/freight/boxcar-variants/comparison.jpg)

**2026-11-23 — The Empire Building on Broad.** A 14-floor count had supplied the old extrusion. Roof returns put the buff masonry shaft near 375 m NAVD88, with two courts opening down to 345 and 335 m behind it. The public door sits in the southern arch of the central three. The roof camera gained 2,258 triangles and two draws on low. [Broad Street and the surrounding block by day and night](log/ui/empire-building/README.md)

### 2026-11-23 — Five shader programs back on the phone board

Low held 90 programs after all twelve areas loaded. The same streetcar shelters and arterial vehicles had compiled with four clipping planes downtown and zero on adjoining boards. Using the moving outer perimeter lets both use the same programs and keeps the interior seam open. City also releases the white reveal material once the still owns its pixels. With the 200 and 230 Peachtree buildings included, Low measured 85 programs and 538 draws. The plain downtown landmark bodies now share the same 500 m batches on both tiers. [Sweet Auburn streetcar and shelter, camera 1536,-182,190,48,180](log/perf/low-streetcar-shelter.jpg).

### 2026-11-23 — Lunch at the High

Sifly Piazza already had six café tables and eighteen red chairs. At 13:00 on
Friday, six visitors sit facing their tables while eight walkers cross the
paving, climb the entry ramp and follow the lawn path. The ramp needed its own
height calculation because the deck rises away from the ground beneath it.
At 23:00 the tables and paths are quiet.

Sam couldn't find the tables at his usual 260 m orbit. They sat in the Woodruff
shadow, tucked against a wall. A leaf-on aerial showed where the real café sits:
in a gridded tree grove in the open square, beside four pale squares that turned
out to be open umbrellas. The tables now stand there, twelve in three rows of four,
with warm pale tops and cream umbrellas. No November photograph shows the
umbrellas, so they started furled. At 260 m the furled ones read only as a dark
smudge, so Sam picked them open. Ten visitors sit at lunch. The grove adds about 1,100 triangles
to the existing shell batch, with no new draw or material.
[Before and after](log/ui/high-visitors/compare-lunch.jpg) ·
[café grove close-up](log/ui/high-visitors/tables.jpg) ·
[day and night](log/ui/high-visitors/day-night.jpg) ·
[furled or open umbrellas](log/ui/high-visitors/umbrella-options.jpg).

**2026-11-23 — The Marriott Marquis stops smearing.** Sam asked whether a cream band down the hotel's curved face was texture or reality. It was neither. An ellipse of one-sided stone wedges filled up to 64% of each window mid-bulge, and at 0.3 m per pixel the slivers of glass left over aliased into vertical streaks. Photographs show the real piers splaying symmetrically into V fins that are widest at the terrace and gone about a dozen floors up. Rebuilding the flare that way keeps every bay a centred dark pane. A raycast test samples 168 bay centres on the lower bulge and fails on the old wedges (bay 6, floor 8 hit stone). No new material. [Before and after](log/ui/marriott-marquis/day-before-after.jpg)

### 2026-11-23 — A highway coach for the express lanes

Atlanta's Xpress commuter coaches are 45-foot MCI highway coaches. SRTA's 2019 order added 77 D4500s and 15 D45 CRT LEs to a fleet that ATL counted at 165 in 2023. The Model Lab now has a logo-free look-alike of the CRT LE, taken from Xpress 2113 on Peachtree in September 2024. It has a one-piece windshield, a front door and a 32-inch mid-coach ramp door, a tag axle behind the drives, and the silver, black and navy-triangle scheme. It costs 4,124 triangles on desktop and 814 on phones, against 6,140 for the city XN40. It shares the bus material, so it adds no shader program. The first render had no windshield: the glass sat inside the bevelled front face, so it now lies on the raked surface. At City distance the side windows z-fought because 2 cm-thick panels overlapped. Thin panels, spaced 1.5–2 cm apart, fixed it. [Lab, day and night, both tiers](log/xpress-coach/comparison.jpg) · [Sources and dimensions](xpress-coach.md)

### 2026-11-23 — The coach that looked like a city bus

The first Xpress coach followed the newest type and got the proportions of a transit bus. Its windows sat low, its windshield stood upright, and a mid door suggested a back entrance. Sam pointed out that coaches have no back doors. The coordinator noted that the roof is most of what City shows from orbit. Pass 2 switched to the D4500, which makes up most of the fleet, and used MCI's own overhangs (1.93 m front, 2.68 m rear). Those left exactly 1.15 m for the tag axle. Raising the window belt from 1.78 to 2.02 m did more for "coach" than any detail. The night hatching Sam saw in the windows wasn't in the model: the Lab's 0.1 m near plane couldn't separate layers 1.5 cm apart from 150 m away. The XN40 showed it too. City orbits use a 20 m near plane. The Lab now uses a fifth of the orbit distance beyond 60 m, and both buses render clean. 4,100 triangles on desktop and 986 on phones. [Pass 2 sheet](log/xpress-coach/comparison.jpg) · [Beside the XN40](log/xpress-coach/scale-vs-xn40.jpg)

### 2026-11-23 — Where North Avenue meets its tunnel

Sam kept seeing a dark band where North Avenue drops under the railway. The paint wasn't causing it. The open ramp at each mouth took its height from the board at only six points across 22.6 m, and the outer two sat on the bank. At the west mouth the lanes rose 1.3 m to meet a bank that had climbed onto the painted road. The east step was 0.3 m. The shadowed faces of those steps were the band. Vehicles followed the same function, so they ran up to 1.38 m away from the drawn pavement.

The fix starts on the board. The site's existing DEM regrade now levels the road for 10 m beyond each mouth and eases back into the terrain by 30 m. The ramp follows the board at 1 m intervals across, then descends to the surveyed floor over 20 m. Its strips keep a fixed vertex count, so neighbouring rows share every vertex, and a 0.4 m apron tucks under the board to close the seam. A new test compares the board and the drawn pavement across both mouths on both tiers. At baseline it found a 1.40 m step, 1.38 m vehicle error and 4.6 m cross-fall. After the fix those are 0.04 m, 0.01 m and 0.05 m.

Markings were the second seam. The board paints one yellow line down each mapped carriageway. At the mouths those lines are 1–1.7 m from the pale dashes the cut drew. The cut now carries the board's own line from mouth to mouth, and the median nose and kerbs grow from zero width over 12 m. The low tier spends 921 more triangles on the underpass, which now totals 4,399 against a 5,000 cap. It adds no shader program; low holds 85 of 90 after rebasing on main.

[West mouth, before and after](log/underpass-road-joins/join-compare-na-west-a-high-14.jpg) · [East mouth](log/underpass-road-joins/join-compare-na-east-a-high-14.jpg) · [West at night](log/underpass-road-joins/join-compare-na-west-a-high-23.jpg)

### 2026-11-23 · 171 Seventeenth at the bridge

From the Connector, the 71 × 36 m office tower reads as three shapes. The stone-framed west wing steps down 9 m from the ribbon-glazed shaft, and the crown rises 8 m above it. In the night photograph the brightest surface was the broad glass crown itself. The City model gives that surface a warm glow and shares its window lighting with the scattered panes below. The skin uses 3,848 triangles across two meshes and keeps the low tier at 90 shader programs. [Matched day and night views](log/ui/171-seventeenth/README.md)

### 2026-11-23 · The garage screen at 903 Peachtree

The 24.4 m base under 903 Peachtree’s glazed shaft contains six parking levels above streetfront retail. In the close-up, the panels read as one large opening framed in aluminum, with staggered bronze and charcoal strips inside it. The screen and eighth-floor terrace give the broad podium a different scale from the apartment floors above. City draws the skin in 4,523 triangles using its two existing landmark materials. [Day, night and close views](log/ui/903-peachtree/README.md)

### 2026-11-23 · 1100 Peachtree and a 200 m tower that was 96 m

The top-40 building-skin survey went through two checks before anyone built from it. First, a throwaway probe in the generic building builder logged every footprint City still draws: 6,171 across 12 areas. That showed three "candidates" were already modelled, including Twelve Downtown, which no name search would have caught. Second, lidar: the April 2019 3DEP returns put the Campanile at 96 m, not the mapped 200. They also confirmed 171 Seventeenth's 89/98/106 m parts, but only after the ground reference moved from "lowest nearby return" to the median of a ring 3 to 20 m around each footprint. On the slope down to the Connector, the old reference added 14 m. Rank 2 turned out to be the unnamed 60-floor outline at West Peachtree and 12th, which is 1072 West Peachtree, topped out in November 2025 and absent from the 2019 point cloud.

The first skin is 1100 Peachtree. It is a notched 47 m square on the diagonal grid: cream stone ribbons, a dark glass slot up each face, a loggia under the cornice and a nine-tread pyramid. Lidar sets the cornice at 409.8 m NAVD88 and the apex at 428.6 m. The first pass read almost black: the photos' reflective glass sits on light sky, so the ribbon colour had to rise to about #6c7f92 and the glass share fall to 44% of each floor. At night only the loggia is lit, as on the owner's dusk cover, and 8% of office panes. The body is 2,300 triangles in one existing material. [Research, cameras and captures](log/ui/1100-peachtree/README.md)

**2026-11-23 — One Coca-Cola Plaza.** The North Avenue tower's eggcrate grid is 13 deep bays a face between solid corner shafts. Drawing it as crossing precast strips over a recessed glass box costs 542 body triangles, where a quad per window would have cost about 2,900. Lidar split the roof into three heights: the deck at 116 m, the penthouse at 122.8 m and the corner shafts at 125 m. Those shafts are what make the silhouette read from the Connector. The red script signs are logos, so the blank band stays blank. [Day, night, crown and lobby captures](log/ui/one-coca-cola-plaza/README.md)

**2026-11-23 — Robinson's pediments step down.** A close SAH photograph showed the Empire Building's arch pediments are three-quarter-width crowns on window and door aedicules, entirely below the springline. The model had stretched them across the full arch and straddled the springline. Moving them 0.9 m down and adding an impost band and rusticated jambs fixed it. The geometry is a few dozen triangles, with the same materials. The close look turned up a bigger gap: the board's base sage shows wherever a building line sits more than 2.5 m beyond the kerb, which a separate ground PR takes on. [Before and after](log/ui/empire-building/arches-day-before-after.jpg)

### 2026-11-23 · The glass spine of 999 Peachtree

Each face of 999 Peachtree has the same design: a full-height blue curtain wall between two pale stone wings that step back at the 54.6 m shoulder. On the first pass, the curtain wall was invisible, because its glass sat 0.35 m behind the tower's own wall. Bringing the glass out to the wall plane and moving the stone wings 0.6 m in front of it fixed the depth without carving the mapped footprint. Faces inside a taller adjoining part are now skipped, and the tower uses only the two existing landmark materials. No full-night photograph was available, so the crown gets no lighting. [Day, night and entrance views](log/ui/999-peachtree/README.md)

### 2026-11-23 · ViewPoint on a 600-triangle budget

ViewPoint is the first skin built to the new per-building ceiling: 600 low-tier triangles for a 36-floor balcony tower. Every pane and railing is out of reach at that budget, so the library surfaces do the fine work. Curtain glass gives the blue wall its mullions and floor lines. A silver variant with a band at every floor turns twelve plain boxes into slatted balcony stacks. Precast panels cover the garage. The geometry is only what reads at the orbit: pilasters, stacks, a stepped Peachtree end and the crown screen. The lidar corrected the map again. The tower roof is at 119.9 m, not the mapped 150 m, and the garage is 36–38 m, not 50 m. Eight 8 m bins trace the crown's 10.3 m sweep toward Peachtree. At night a lit pane spans the pilaster in front of it, so one quad shows as two windows. That halved the cost of a noticeably lit residential tower. [Three-quarter view](log/ui/viewpoint/day.jpg) · [Night](log/ui/viewpoint/night.jpg)

### 2026-11-23 · 77 12th Street drops ten metres

The OSM outline for 77 12th Street tagged the whole 91 × 59 m lot as a 90 m apartment tower, so City drew a solid block twice the size of the real slab. Its three mapped parts and the 2019 lidar tell a different story. The glass slab along 12th Street stands 78.4 m to the roof and 80.8 m to the white parapet. Behind it, a 19.7 m garage carries the pool deck, and a 9.5 m frontage runs along Crescent Avenue. A lidar profile down the slab's length came out flat, which settled a misreading of the photographs: the "lower east wing" is just perspective across a notch in the plan. On the phone tier the skin costs 530 triangles and two draws, with no new shader program. [Before/after, day and night](log/ui/77-twelfth/README.md)

### 2026-11-23 — Every freight is a different train now

City's two freights used to repeat one consist each. Now each passage is drawn from a seed of line and slot: a manifest in blocks of like cars, a grain unit train, or, on the NS-like Norcross line, a double-stack intermodal of up to 30 new 53-foot well cars. Power is one to three units by trailing length (180 m and 400 m thresholds), and the lead always faces forward. Downtown gets no double stacks until someone verifies the clearance through the cut. The phone budget set the architecture. A train costs one instanced draw per car kind, so a 31-unit intermodal is 3 draws on low, and the planner caps kinds per recipe to keep it that way. Instancing on phones costs two shader programs. The measurement also showed that a swept night clock already reaches 91 programs without any freight change, one over a ceiling the stock perf clock never sees. [Lab and City, day and night](log/freight/consists/comparison.jpg)

### 2026-11-24 · The Campanile, drawn as it stands

The table listed the Campanile at 200 m. The 2019 lidar says 95.4 m. The bigger question was which Campanile to draw. Dewberry stripped the 1987 BellSouth tower's stone and glass before the 2020 lockdowns, and AJC photos from 19 May 2026 still show a bare frame behind construction fencing, posted as unsafe. City now draws that frame, with 21 open slabs, exposed columns, orange guard rails and the hoist mast, and leaves it dark at night, because nothing shows a lit site. It is the first building on the board modelled to a stated reference date rather than to its finished design. If work restarts, the README says what to change. The frame costs 1,904 triangles, fewer than the glass box it replaces needed to look wrong. [Sources, dimensions and captures](log/ui/campanile/README.md)

**2026-11-23 — Emmi Midtown.** The 2019 lidar shows a 5 m lot where this 31-floor tower now stands, so its height is the survey's 102.3 m estimate. The L footprint splits cleanly. The Spring Street wing takes a 3.0 m mullion module in pale glass, and the 18th Street wing a 2.4 m module in darker glass. That matches the two tones in the distant photograph. The dark panels the architects arranged to echo the building's name became stylised two- and three-floor runs on alternate modules. The first pass put a run in every module, and at 650 m it read as camouflage. At night about a quarter of the units glow, more than the office towers around it. The skin is 796 body and 390 lamp triangles. [Day, night, wide and lobby captures](log/ui/emmi-midtown/README.md)

## 2026-11-23: Midtown Union stands on its columns

Midtown Union's 26-storey office tower at Spring and 17th was a generic striped box. It is now a reflective glass shaft on raking V-shaped columns, with the optical-art garage running along 17th Street under a planted deck. The surprise was the compass. City's z axis points south, so 17th Street lies *north* of the footprint, not south, and that flips which face carries the garage art. Read the photos against the street signs first. The second surprise was grade: the street falls toward West Peachtree, which buried the first storefront band, so each garage face now samples its own ground. The skin is 1,360 triangles and 2 draw calls (lamps included), with no new shader program: low tier 543/600 calls, 85/90 programs.
[Before and after](log/ui/midtown-union/compare.jpg) · [day and night](log/ui/midtown-union/daynight.jpg) · [garage close](log/ui/midtown-union/close.jpg)
### 2026-11-23 — The Four Seasons' pyramid


### 2026-11-24 · The glass was the frame rate

On the M5 Air, City ran at 44 fps with its UI and 59 without, and the 3D scene wasn't the difference. Chrome traces showed why. With any CSS `backdrop-filter` over the WebGL canvas, the display compositor ran two full-screen render passes every frame and blurred the canvas behind each panel. Without one, it ran none and handed the canvas straight to macOS as a CALayer overlay. The dock, place card and camera buttons cover 7.5% of the desktop screen, but the cost scales with the whole screen. On a Galaxy A16 the blur put 26.9 ms per frame on Android's compositor GPU thread. Without it, 3.9 ms.

On Low, the panels now drop the blur and use a denser tint, and long-text sheets go denser still so roofs don't show behind running text. The A16 went from 25.8 to about 31.5 fps (p95 89 to 56–67 ms), within 2 fps of no UI at all. The rest of the gap appears only while the camera turns. The compass needle rotated by rewriting an SVG attribute every frame, which repainted and re-rastered it. It now turns on its own compositor layer, with 0 paints per frame where there were 0.5. High keeps the frosted look, which City's final pass will draw itself ("in-canvas glass"). A second surprise was the Android trace: the canvas is never promoted to an overlay on that phone, even with no DOM at all, so no layout change could ever have bought that back. [390 px before and after](log/ui/low-flat-glass/phone-dock-card.jpg)

The 186 m Four Seasons Hotel was a plain extruded box. It now steps back like the
photographs: a rose-granite hotel base to the 19th floor, office and residential
shafts with notched corners, crown tiers, a gold-latticed attic and a grey-green
standing-seam pyramid. It rises 14 m to 190 m, under the 193 m lidar maximum, because a
10 m cap got lost against the tower behind it. A 12-storey glazed arch rises over the 14th Street
porte-cochère. The first draft gave every window on every floor its own quad,
5,679 triangles. One glass strip per bay column, with a stone spandrel at each
floor, gives the same grid in 1,587 triangles, inside the 2,400 allowed for a
landmark. Only the windows lit at night get their own quads, in the lamp mesh.
After 23:00 the hotel floors are the busiest, and the crown floors never light,
so the top doesn't speckle. The attic and corner piers are floodlit, as in the
only full-night photograph I found. [Before and after](log/ui/four-seasons/compare-day.jpg) ·
[night](log/ui/four-seasons/compare-night.jpg) · [crown, day and night](log/ui/four-seasons/day-night.jpg) ·
[sources and estimates](four-seasons.md)


### 2026-11-23 — Every tree a species, for one look

Sam looked at Ansley Park from 150 m and worried that the few converted species trees read as dithered fuzz beside the faceted generic crowns. Before rolling out more species, we wanted to see the whole city converted. `?trees=all-species` keeps every ordinary placement, then gives each remaining canopy crown one of the ten wired species, drawn from its street, yard or park mix and checked against its size. Across the nine canopy rows, species trees rise from 2,513 to 16,715 at high detail and from 1,254 to 7,053 at low. Only 255 crowns fit no species.

The surprise was the cost. Species trees are instanced per look, so draw calls barely moved: low went from 541 to 538, and high from 1,197 to 1,202. Low stayed at 85 shader programs. Triangles carry the bill: Sam's Ansley view goes from 1.25 M to 1.76 M at low and from 5.96 M to 10.36 M at high. The look is the real finding. Up close and from overhead, the converted canopy loses the bold faceted masses and becomes small, speckled crowns. In November and January, every crown also gets a leaf-litter disc. From the far skyline, the converted bands thin out to wisps. [Ansley sheet](log/ui/tree-species/all-species/all-species-ansley.jpg).

### 2026-11-24 — Back to the low-poly canopy

The all-species sheets settled it. At City's orbit, detailed species trees read as speckle beside the faceted clumps, so Sam chose the generic low-poly tree everywhere for now. The species work stays behind `?trees=species`. Each of the 2,513 planned species trees goes back to being a generic crown on the same trunk, at the same size. Ansley's enlarged crowns, its paired street trees and its island planting all stay. 1180 Peachtree's eight terrace crapes now stand on the roof as generic crowns. The High Museum ginkgo stays a faceted species clump. The surprise was how much the species looks cost in draws alone. At Sam's Ansley view, high detail drops from 241 to 159 calls and low from 100 to 69. Low shader programs fall from 85 to 79, under their 80 target for the first time. [Before and after](log/ui/tree-species/generic-default/generic-ansley.jpg).

### 2026-11-23 · An open deck on Pine Street

The garage at 25 Pine Street NE was a brick block with a green roof, an odd thing to see beside the Connector. It is actually a ten-tier concrete deck, and the 2019 lidar puts its roof at 32.4 m. A 2 m raster of the returns found all three stair towers, including the 38.5 m West Peachtree tower that the OSM outline records only as a 3 m bump. Pine Street gets the deep cantilevered spandrels from the corner photograph. The other faces are an open frame with dark decks that glow dimly at night. Because the deck is mostly holes, it is cheap: 204 triangles and two draws on the phone tier. [Before/after, day and night](log/ui/25-pine/README.md)

**2026-11-23 — Half the desktop draw calls came from ambient occlusion.** On the high tier, three.js's `GTAOPass` with no G-buffer re-renders every mesh a second time with a normal-override material, just to get normals and depth for contact shading. That second pass was half the frame: 1,215 draw calls and 13.9 million triangles at the default camera became 631 and 7.1 million once AO read the scene pass's own depth texture and rebuilt normals from it, which suits a flat-shaded scene. Render CPU per frame fell from 4.9 to 2.8 ms on the Studio. The surprise was that the expensive pass was also the ugly one: the blotches on the Coca-Cola USA roof, and smudges on flat roofs and lawns all over Midtown, came from its override normals and vanished with it. Depth-rebuilt normals had one failure of their own. On the paper table far behind the board, hyperbolic depth has no precision left, and the rebuilt normals banded in stripes; a 32-bit float depth buffer did not help, so AO is now clipped to the board's box. [Coca-Cola roof before and after](log/perf-gtao/cocacola-roof-day.jpg) · [Midtown 10th Street, 1:1](log/perf-gtao/midtown-10th-day-crop.jpg) · [Marquis while orbiting](log/perf-gtao/marquis-orbit-strip.jpg)

### 2026-11-23 · 10 10th, taller than its map

The mapped parts said 10 10th was about 46 m tall. The 2019 lidar measures 64.6 m to the main roof, which is 14 storeys at roughly 4.5 m each above a 10.8 m podium. The skin follows the lidar: a brick shaft with punched windows, a silver ribbon bay wrapping the southeast corner over the MARTA plaza, two silver top floors and a penthouse, all in the existing landmark materials. The survey camera looks between two taller neighbours, so the review views come from the plaza side. [Day, night and corner views](log/ui/10-10th/README.md)

### 2026-11-23 · The Atlantic across a board seam

The Atlantic's mapped outline straddles two City rows. The row survey only saw the midtown-upper clip, a 94 × 43 m outline whose lidar p95 was 24.6 m, because that clip is mostly the parking podium. The 176 m tower sits almost entirely in brookwood-south. One module now claims the site in both rows. It moves the seam vertices 3 m out to the tower's real south face, so neither row keeps a generic box. Lidar on 4 m cells drew the crown. The perimeter roof is at 431 m NAVD88, the corners step down through 418 and 405 m, and a ring at 440 m surrounds a lower interior, so the Deco lattice screen is open above a penthouse. A 2016 Commons night photo closed the evidence gap: scattered warm units and floodlit crown fins. An empty lamp mesh on the podium still cost a draw call, so the module hides it, and the skin lands at three low-tier draws and about 2,050 triangles. [Before and after, day](log/ui/the-atlantic/day-before-after.jpg) · [night](log/ui/the-atlantic/night-before-after.jpg)

### 2026-11-23 · 1075 Peachtree's "podium" was 140 m of tower

The mapped outline for 1075 Peachtree breaks the site into seven parts. The tallest, 156.7 m, is the part with a curved north face. North of it, a part the pipeline calls `podium` (18.8 m, inferred) runs out to 12th Street. A 2.5 m raster of the April 2019 lidar disagreed: that "podium" has its roof at 433.1 m NAVD88, about 140 m up, the same as the curved part. The brochure's aerial cover and a Commons photo from 12th Street confirm it: a flat-topped glass block stands in front of the crowned one. The reported 18.8 m podium is really 35 m of precast parking deck. Inside the crowned block the median roof also sits at 433 m, while the 95th percentile reaches 445 m. That makes the thin cantilevered brim an open ring around a lower mechanical roof, not a lid. The louvred band under the brim is lit as one even glow, offices are about 5% lit at 23:30, and the entrance at Peachtree and 12th stays lit. The two tile fragments cost 1,745 low-tier triangles and three meshes, with no new shader program. [Research, lidar table and captures](log/ui/1075-peachtree/README.md)

### 2026-11-24 — Black tank cars, and a black that isn't

The freight kit's fourth car is a general-service tank in the DOT-117 family, sized from Greenbrier's 30,600-gallon ethanol car: 18.24 m over pulling faces and 14.21 m between trucks. It costs 1,392 triangles on desktop and 636 on phones. Painted true black, it rendered as a cut-out silhouette, because the City grade crushes near-black just as it does dark navy. A `#45484d` input brings back the curve of the shell and the head shields. At night nothing brings it back: an unlit black tank train on the Norcross line is almost invisible from orbit, which is also how it looks at the lineside. Unit trains now draw grain or tanks. Bumping `CONSIST_VERSION` re-deals every slot, so a seeded train never changes silently. [Lab and City, day and night](log/freight/tank-car/comparison.jpg)

### 2026-11-24 — A gondola full of scrap

The fifth car is an open mill gondola from Greenbrier's 52-foot design: 17.61 m over couplers, with a 1.68 m-deep tub. It runs empty or with a scrap load. The first load was a few flat boxes lying on the floor, invisible from any City camera. The second was a seeded heap of tilted slabs, crested along the centreline. Rotated slabs poked through the side sheets by 20 cm until their size and spread were capped so every rotation stays inside. Empty costs 872 triangles on desktop and 656 on phones; scrap costs 1,232 and 776. [Lab and City](log/freight/gondola/comparison.jpg)

### 2026-11-24 — A centerbeam full of lumber

The sixth car is a 73-foot centerbeam, sized from Greenbrier's riserless-deck car: 24.56 m over couplers and 4.72 m to the top chord. It needed a borrowed number, because Greenbrier publishes no truck centres; CN's sheet for its own 73-foot cars gives 60 ft. Empty, it is all truss: twelve bays of posts and alternating diagonals between full-height bulkheads. Loaded, it carries wrapped bundles that step in toward the beam, as real loads do so the car clears the loading gauge. On phones each side's load becomes a single block, so the loaded car costs 548 triangles against 1,772 on desktop. From City distance, a lumber train reads as a pale stripe through the downtown cut. [Lab and City](log/freight/centerbeam/comparison.jpg)

### 2026-11-24 · 712 West Peachtree, 250 triangles

The 2021 office tower postdates the lidar, so for once the mapped heights stand: an 88 m shaft, a 60 m core and a 25 m deck. The skin is nearly all material. Library curtain glass in deep blue gives it a 1.5 m mullion and a 3.83 m floor line. Two paler floors sit under the roof, a thin dark reveal runs 4 m in from each corner, and the deck has an open band per level. At 23:30 it is a dark office among lit apartment towers. The first skin was 250 triangles of flat navy; review sent it back as a recolour, and the second carries spandrels, fins, a cap and a penthouse in about 600. One trap: a scene z axis that points south put the deck's open bands against the tower wall on the first try. [Day](log/ui/712-west-peachtree/day.jpg) · [Night](log/ui/712-west-peachtree/night.jpg)

### 2026-11-23 · Nomia, a tower newer than the lidar

Nomia opened in late 2023, so the 2019 point cloud shows a construction site and the mapped parts guess 111.6 m. The skin uses the reported 33 storeys: a 70 × 20 m slab, rotated 29° off the board axis, in a near-black green frame with full-height glass. It adds stacked end balconies, a lighter amenity floor and a pale penthouse. The first attempt returned nothing, because one of the shell's footprint probes sat 3 m outside the slab's rotated frame. The fixes were moving that probe and a north-facing review camera that put the whole face in shadow. Treated as residential, it keeps about 30% of its units lit at 23:30. [Day, night and close views](log/ui/nomia/README.md)

### 2026-11-23 — Atlanta's newest tallest tower

The unnamed 60-floor outline at West Peachtree and 12th is 1072 West Peachtree,
which topped out in November 2025. The 2019 lidar still shows an empty lot, so
the developer's floor-stack diagram supplies the heights.
- A 36 m base holds nine parking levels and the glazed Commons.
- A 72 m precast office block covers floors 11 to 18.
- The blue-grey glass tower stops at a 219 m roof, a parapet steps up to 223.4 m,
  and the middle of the broad faces reaches the reported 749 ft (228 m).

A full-height balcony slot is recessed into each face. The slots are offset like a
pinwheel, matching the published floor plan. At night the residences light one unit
at a time, and the podium and office roof edges glow. The crown stays dark, as it
was in August 2026. Its announced lighting hasn't appeared yet. The body is 1,950
triangles. [Before and after](log/ui/1072-west-peachtree/compare-day.jpg) ·
[night](log/ui/1072-west-peachtree/compare-night.jpg) ·
[crown](log/ui/1072-west-peachtree/crown-day-night.jpg) ·
[sources](1072-west-peachtree.md)

### 2026-11-23 · Ascent Midtown finds its L

Ascent Midtown had been one generic 82 m block over its whole 103 × 43 m lot. The 2019 lidar shows something else: an L-shaped tower whose roof is at 88.5 m, standing along the north edge and down West Peachtree, over a 20 m podium with a pool deck. Ascent shares that podium with the Hilton Canopy, which is already mapped as its own building. Pairing floors into one pane row on the phone tier kept the skin to 275 triangles and two draws there. [Before/after, day and night](log/ui/ascent-midtown/README.md)

## 2026-11-23: Metropolis, and the lamp that ignored the shade

Metropolis's two 21-storey condominium towers now stand on Peachtree as glass shafts with silver slab edges and stacked corner balconies. Between them, a garage podium carries a pool deck. At 23:30 about a third of the apartment runs are lit, as residential towers should be. The lesson was in the daylight. Lit windows live in a separate lamp mesh, and that mesh didn't receive shadows, so on the shaded west face every future-lit window showed at noon as a pale pane. Turning on shadow receiving for the lamps fixed it with no new shader program. A colour blended in sRGB had also drifted from the linear blend of the wall behind it. Both towers together cost 2,094 triangles and two draws.
[Before and after](log/ui/metropolis/compare.jpg) · [day and night](log/ui/metropolis/daynight.jpg) · [podium close](log/ui/metropolis/close.jpg)

**2026-11-23 — The hospital deck that crosses a seam.** Emory University Hospital Midtown's staff deck is one OSM way, but City's rows cut it at z = −1700, so two areas each load a fragment with the same id. Each row now builds its own physical half: the deck south of the seam and the low wing in one, the rest and the glass stair tower in the other. Both halves share one NAVD88 base, and the fins sit on a 2 m world grid, so the halves meet without a step whichever row mounts first. That matters because the block falls 8 m from West Peachtree to Spring. The white pleated screen became alternating fins 0.75 m proud of the deck edge, and the dusk photograph justified lighting every level as one even plane behind it. The skin is 754 triangles across both rows. [Day, night, seam close-ups at both tiers](log/ui/euhm-staff-deck/README.md)

### 2026-11-23 · The Proscenium's blue crown

The Proscenium's mapped outline has no parts, so its character had to come from the photographs. A pale granite grid with square windows runs up to a crown of five floors of continuous blue ribbon glass, and a narrow glazed slot climbs the middle of each long face to meet it. The faceted Peachtree bay keeps its ribbons for the full height and rises 6 m above the roof to the 104.9 m reported by CTBUH. It's built in one landmark shell with vertex colours only, so the batcher can merge it. [Day, night and Peachtree bay](log/ui/proscenium/README.md)

### 2026-11-23 · 1010 Midtown's ribbons

1010 Midtown is defined by the white balcony ribbon on every floor of its curve toward Peachtree. Drawing one band per floor and per curve facet put the skin at about 3,000 triangles. Merging each slab edge and its rail into a single band, and simplifying the mapped curve to 0.3 m, brought it to about 2,320. On a convex curve, the bands 1.9 m proud of neighbouring facets leave slits where the facets meet, so each band runs 0.6 m past its corners. The flat glass faces carry a white frame grid in front of the night panes. Like the Atlantic, the outline crosses a board seam, and each row draws its own parts. [Before and after](log/ui/1010-midtown/day-before-after.jpg) · [ribbons up close](log/ui/1010-midtown/ribbons-day.jpg)

## 2026-11-24: NCR's sliced tower

The NCR headquarters by the Connector was two generic boxes at floor-count heights of 68 and 43 m. The 2019 lidar measures the roofs at 85.6 and 54.3 m, with plant screens rising to about 95 and 59 m, so the old skyline was short by a quarter. The tower's signature is a sloping glass facet. It is cheap to build as a chamfered corner rather than a leaning wall: one sloped triangle plus two trapezoids that stay in their own face planes. Every floor joint and lit bay then sits on a true plane. The garage base's roof is the sky garden.
[Before and after](log/ui/ncr-hq/compare.jpg) · [day and night](log/ui/ncr-hq/daynight.jpg) · [close views](log/ui/ncr-hq/close.jpg)


**2026-11-24 — The glass moves into the canvas.** The frosted panels over City were CSS `backdrop-filter: blur(22px) saturate(1.35)`, and that alone cost about 15 fps on a cool M5 Air: with any backdrop filter over the canvas, Chrome composites the canvas through an extra full-screen pass every frame instead of handing it straight to the display. On High the renderer now draws the backings itself. A no-swap pass just before the colour grade copies grade's input to quarter resolution and blurs it there (a 4-tap box downsample, then a 16-tap separable Gaussian at sigma 22 CSS px). After the composer, one draw lays up to 24 rounded-rect quads onto the canvas, each graded with the same GLSL as the scene and then saturated as CSS would. The DOM panels keep their tint, rim and shadow and drop the filter. It adds 4 draws, 3 shader programs (High only) and 5 MB of render targets. Low draws flat glass and builds none of it. The surprise was how little had to match: the grade's vignette and contrast are smooth enough that blurring before grading looks the same as blurring after, and the only thing that had to go was the film grain, which a real blur would have averaged away. [Dock and hint, night](log/in-canvas-glass/glass-dock-22.jpg) · [Subject card](log/in-canvas-glass/glass-subject-14.jpg) · [Controls at night](log/in-canvas-glass/glass-controls-22.jpg)

**2026-11-24 — 100 Colony Square, registered by its own roof.** The map gave the tower's low northeast part returns at 94.5 m, which reads like a tower standing on a podium. Plotting only the returns more than 88 m above ground answered it: they form a clean 45° square about 1.5 m wider than the mapped shaft, so the "tall" returns in the low part are the tower's own edge. The model draws that square, the 89.3 m main roof and the 96.3 m core from the histogram, and leaves the low parts at their mapped 8.7 m. The punched grid is 16 piers and 21 spandrels a face over a recessed glass box: 456 body triangles for about 1,300 windows. [Captures and evidence](log/ui/100-colony-square/README.md)

### 2026-11-24 · 1105 West Peachtree's blue exoskeleton

City drew the whole 1105 West Peachtree block as one 129 m box: the Google office tower, the Epicurean hotel, a condominium and the parking podium. The skin keeps the mapped parts. The 31-storey tower gets green glass and a 125 m silver steel exoskeleton on its south and north faces. The frame stands 1.4 m off the glass, with two X-braced bays either side of the narrow recess the OSM outline already traced, and eight belt modules. The hotel and condominium stand on the lawn-topped deck. Lidar could not help, because the April 2019 survey shows an empty lot, so the heights come from the published 410 ft frame and floor counts. The first test found a missing podium. The deck part is the one polygon in the block with holes, and the shared helper pattern of skipping multi-ring parts had silently dropped it. A SKYDB photo from an ordinary August 2026 weeknight shows the frame lit solid cobalt. That became the night state, in a second lit material that shares the lamp program, while the programmable event colours stay unmodelled. The block costs about 2,380 triangles and three meshes. [Before and after, day and night](log/ui/1105-west-peachtree/compare-south.jpg)

### 2026-11-24 · Amli Arts Center in its white frames

Amli Arts Center was a generic block filling an L-shaped lot at 15th and Spring. The lidar splits the lot cleanly: a 29-storey tower along 15th Street with its roof at 89.9 m, and a 19.7 m precast garage running up Spring Street with the pool deck on top. The returns climb to 96.5 m over the roof, and the aerial photograph explains why. The thick white frames around the dark glass rise past the roof into an open crown. On the phone tier the tower costs 416 triangles and two draws. [Before/after, day and night](log/ui/amli-arts-center/README.md)
### 2026-11-24 · Lit windows ride the wall's draw by day

On the A16, hiding buildings alone took the default view from 26 to 41 fps, and an inventory of every building draw found why: 333 draws for 992k triangles, with 138 of them lit-window and lamp meshes averaging 450 triangles each. Merging them is awkward because every landmark lights its windows in its own colour and strength, so a plain merge per 500 m cell left 65 meshes alone. The fix was to notice that by day all those lamps look exactly like their walls. The batcher now probes each landmark's own night switch at night 1, 0.5 and 0, bakes constant material colours into the vertex colours, and lays each cell's meshes into one buffer sorted by look. By day the whole cell draws as one range; at night the same buffer is drawn as one range per distinct look, so nothing is stored twice. Far house tiles got the same treatment in 3×3 blocks. At the default view, low-tier calls fell from 558 to 414 and high from 605 to 462, with the same triangles, programs and heap. The surprise was the heap: the first version cost 49 MB, because the `sync()` closure kept the batcher's bookkeeping map alive, and that map held every original geometry. [Default view, high, before and after](log/perf-buildings/01-default-day-high.jpg) · [Four Seasons and 1100 Peachtree at night](log/perf-buildings/03-four-seasons-1100-night.jpg)

### 2026-11-23 — Where the decks come down

After North Avenue, the same bug turned up everywhere a structure meets the board. The 21 bridge approaches (the Connector crossings, 17th Street, Capitol and two link ramps) joined the land through five points across a 20–30 m road. Road decks that land on the board used their two edges. Between those samples the board either poked through or the deck hovered. The ground audit counted 8,856 penetrating samples on the 17th Street approaches, the worst 143 cm deep.

The first fix added a column every 1.25 m. It worked, but cost 134,000 triangles on the phone tier, which is triangle-bound. The final fix keeps a column only where the board would otherwise stray more than 12 cm from a straight line, or 6 cm in the row where a deck lands. The audit's penetrating samples fell 59–93% on every board that had them, and low now pays 4,922 triangles (+0.2%) and two draws.

The landings Sam noticed weren't DEM humps. Ellis Street held 3.3 m above the street and then dropped 58% in its last six metres. A Connector ramp passes under the deck there, but its clearance was measured from the bank under each nearby station, which is 1.7 m higher than the ramp itself. Measured at the crossing, the deck still has to arrive about 1.7 m up, so it now keeps that height. The street rises to meet it on an approach at about 7%, which traffic also follows. Andrew Young's stub deck dropped into the floor of the cut where it met another unsurveyed deck. Such joints now carry the other end's height.

Two cases are still open. Whitehall and Ralph David Abernathy climb 30–40% from where they land, because the inferred deck height rises at 15% or steeper. The north-band Connector link stubs stop at the downtown seam.

[Ellis, before and after](log/deck-approach-joints/joint-compare-ellis-14.jpg) · [Whitehall landing](log/deck-approach-joints/joint-compare-whitehall-close-14.jpg)
### 2026-11-24 · Hanover Midtown and a podium with holes

The first render of Hanover Midtown was the generic box, because the mapped podium part carried four rings: an outer ring plus courtyard holes under the tower. The skin's guard expected exactly one. Using the outer ring fixed it. The L-shaped tower is blue-green glass with white fins about every 8.5 m. The amenity deck on the 25 m podium has a pool, lawn and cabanas, which at the review orbit say "apartment tower" more clearly than any facade detail. Night follows the property's pool-deck photograph, with a third of the units lit. [Day, night and pool deck](log/ui/hanover-midtown/README.md)

### 2026-11-24 · Loews and the hotel next door

Loews Atlanta's parts carry a mapped 79.9 m, which is no roof at all. The lidar puts the tower at 405 m NAVD88 over a 295 m street, and the Peachtree half at 411.5 m, about 117 m, which matches the site's mapped 118.3 m. The west wing stops at 369 m. A tall tan block pressed against the hotel's east side looked like a bug until hiding the hotel showed it standing alone: it is 1075 Peachtree's garage, modelled the day before. Room panes on faces buried against the wing or the retail pieces would never be seen, so they are skipped. That saved enough triangles to light about a third of the rooms. [Before and after](log/ui/loews-atlanta/day-before-after.jpg) · [night](log/ui/loews-atlanta/night-before-after.jpg)

### 2026-11-24 · Sora at Spring Quarter, part by part

Sora's five mapped parts happen to line up with its five materials. The main shaft and north block are blue-green glass in a white frame, the dark blade climbs from the base, and the west wing is white with punched windows. The podium is cream. Faces buried in a taller neighbouring part are skipped, and two balcony stacks run up the shaft's east corners. The historic chapel next door stays its own building, so at the review orbit the old gables and the new tower read as two things. [Day, night and podium views](log/ui/sora/README.md)

### 2026-11-24 — Square on 5th's fins and curve

Square on 5th, Georgia Tech's 25-storey student tower on Spring Street, was a
generic box at its mapped 98 m. The 2019 lidar puts the roof at 88 m, 10% lower.
The tower now has brick end bays of punched windows. On the straight north face,
four concrete fins run past the roof to carry an open roof frame. The curved south
face is teal glass with white slab edges. The body is 671 triangles. I found no
night photograph, so the lit share of rooms is an estimate.
[South face, before and after](log/ui/square-on-5th/compare-south.jpg) ·
[north face](log/ui/square-on-5th/compare-north.jpg) · [sources](square-on-5th.md)

### 2026-11-24 · Twelve Midtown gets its spires

Twelve Midtown at Atlantic Station had been a plain 85 m block that also covered its low service wing. The lidar finds the slab along 17th Street with its roof at 87 m. Its maximum, 96.5 m, comes from the two pointed spires over each end, which every SKYDB photograph shows. The skin draws the slab in pale precast and teal glass, adds balcony rows on the high tier and the spires on both tiers, and drops the wing to its measured 8.5 m. On the phone tier it costs 542 triangles and two draws. [Before/after, day and night](log/ui/twelve-midtown/README.md)


**2026-11-24 — 400 Colony Square, read from a height map.** For the second tower I sampled the lidar on a 2 m grid in the street frame and printed the median height of each cell. The roof became readable: an 83.3 m rectangle, 38 by 55.5 m, with an 86–89 m parapet that the lidar catches best on two edges (drawn all round), with a two-step core at 89.9 and 91.2 m in the middle. The "podium" heights that worried the survey were the parapet and the tower's own edge. Both Colony Square towers now come from one module that takes a frame, a plan, floors and a list of cores. 400 adds 685 triangles. [Captures and evidence](log/ui/400-colony-square/README.md)

## 2026-11-24: 1355 Peachtree gets its crown

1355 Peachtree is now a red-brick tower. It steps back three times under cream cornices, rises to a pitched, pedimented crown, and stands over a limestone base and brick podium wings. The surprise was the podium. The mapped heights treated it as one 32 m block, but the lidar shows corner pavilions standing up to 41 m. Measuring each of the ten parts on its own lifted half of them by 3 to 8 m. The pitched crown also shows up in the lidar as a spread: a median of 74.8 m and a maximum of 77.1 m, which sets the eaves and the ridge.
[Before and after](log/ui/1355-peachtree/compare.jpg) · [day and night](log/ui/1355-peachtree/daynight.jpg) · [close](log/ui/1355-peachtree/close.jpg)

### 2026-11-24 — Two Midtown Plaza's ribbon glass

Two Midtown Plaza (1986) now wraps its half-round west end in blue reflective
ribbon glass, with a maroon band at every floor and a dark red granite shaft
where the curve meets the straight slab. The base is red granite. The mapped
parts carry separate lidar roofs: 78 m on the slab and 73 m on the round end,
the step visible in the 2009 dusk photograph. Listings disagree between 17 and
20 storeys. The photographs show 15 glass bands over two granite storeys, so the
model follows them. At night the lobby drum glows and the offices stay mostly
dark. [Before and after](log/ui/two-midtown-plaza/compare-day.jpg) ·
[night](log/ui/two-midtown-plaza/compare-night.jpg) · [sources](two-midtown-plaza.md)


### 2026-11-24 — The longest car, and a curve it can't take

The autorack is the longest car in the kit: Greenbrier's Multi-Max, 28.6 m over couplers and 5.79 m high. It costs 1,094 triangles on desktop and 446 on phones. Before letting it into City, I measured how tightly the drawn track bends. Consecutive car poses from a sped-up run gave a 5th-percentile radius of 268 m downtown, with two kinks as tight as 41 m in the cut. There, a car this long would swing 1.3 m off the rail centreline at its ends and 1.2 m inside at its middle, three times the boxcar's overhang. Brookwood's tightest is near 296 m, where the overhang is under 0.2 m. So autoracks run at Brookwood and stay off the downtown line, the same honest call as the double stacks, until someone smooths or verifies that curvature. [Lab and City](log/freight/autorack/comparison.jpg)

### 2026-11-24 — Coal, and the end of the car list

The last car in the freight plan is an open aluminum coal hopper of the rapid-discharge kind that runs in Southeastern unit trains. Trinity doesn't publish a sheet for its 4,323 cu ft RDL that I could find. A registry entry for a car of that capacity gave 53 ft 1 in by 13 ft 4 in, so the model uses those numbers and says where they came from. The first body read as an open box from the end: rectangular side sheets ran past the sloped end sheets. Real side sheets follow the slope down. A stepped side, full length at the top and shorter below, fixed it at 882 triangles. Coal trains now run loaded one way and empty the other, on both lines. With this car the kit has eight types and nineteen baked loads and paints. The NS-like and CSX-like lines draw a different train every slot, and each train costs two or three draws. [Lab and City](log/freight/coal-hopper/comparison.jpg)

### 2026-11-24 — Taking the corners off the freight line

The downtown freight track was drawn straight from Overture's polyline, so it turned at hard corners wherever the source had a vertex. Measured over 12 m chords, it bent as tightly as 65 m. A 28.6 m autorack spanning one of those corners swung 1.3 m off the rails, which is why autoracks and double stacks were kept off downtown. The pipeline now gives every free vertex on the freight route a 150 m circular fillet. Run ends, switches, junctions, bridge ends and board edges stay exactly where they were. The largest move from the source line is 16 cm, the ground audit's ballast count changed by one sample, and the seam with the King Memorial board stays closed. The first try left a doubled point on the board edge, where an end fillet started exactly on the pinned vertex. The seam test counted seven edge points instead of six and caught it. [Radius along the route, before and after](log/freight/curvature/radius-chart.png)

### 2026-11-24 — Cars that cost nothing when you can't see them

The phone spent about 6 ms of every 33 ms frame updating City, and road traffic was most of it. Every car was posed every frame, wherever the camera was looking. Each pose meant three exact height lookups against the drawn terrain and decks, plus a signal-queue solve that allocated a string key for every car at every light. At 6× CPU throttle on the Studio, traffic alone took 7.7–9 ms.

Each lane now keeps a cached 2 m height profile, and cars outside the camera frustum are skipped. Matrices and colours upload only when they change. Holding the same seed and clock, the Midtown arterial view fell from 9.0 ms to 1.3 ms, and the whole-board view fell from 7.7 to 5.4 ms. The real A16 measured City's update step falling from 6.5 to 3.8 ms on an earlier commit.

The surprise came in review. The profile passed a pose-equivalence test on a sloped plane, yet on the real board it was off by up to 8 m. One road owner can switch between deck and ground inside a 2 m step. Each step now checks itself against the drawn road at its eighths before it is allowed to interpolate. After that, every lane on the 12-area board is within 5 mm of exact sampling. [Same frame, legacy and new](log/perf/traffic-frame-cost-midtown.jpg)
### 2026-11-24 · Atlantic House

The map gave Atlantic House 125 m. The lidar puts its stone crown about 110 m above its low corner, with end bays 10 m lower. That matches CTBUH's 109 m to within the site's 7 m of slope. It is the first skin built entirely to the overnight rules. It uses vertex colour only, so it batches with zero added draws. Its teal-grey glass sits under the rendered saturation cap (S 29, V 54 sunlit), and lit units come from the shared `litHash` rather than a random stream. The look comes from geometry: cream pilasters, balcony stacks, a slab edge per floor and the crown's stone piers. [Day](log/ui/atlantic-house/day.jpg) · [Night](log/ui/atlantic-house/night.jpg)

### 2026-11-24 · The Medical Arts Building, from its nomination

No good public photographs of the 1927 Medical Arts Building turned up, but the 2016 National Register nomination describes every elevation in turn. That was enough to model it. The two-storey limestone base and orange terracotta band run on Peachtree and the north side. A pilastered capital and a cornice turn both corners and stop. On the north side, a tile panel sits between heightened bays. The south wall is plain red brick with a blank strip where the elevator core sits. The nomination's "60 feet of frontage, 140 feet deep" matched the Overture outline. The lidar put the elevator penthouse and stair head at 357 m and 362 m NAVD88, exactly where the nomination says the two-storey penthouse stands. The building has been boarded since at least 2016, so it is the first skin with no lamp mesh at all. It costs about 470 triangles and goes straight into the downtown landmark batch. [Before and after](log/ui/medical-arts/compare-ne.jpg)


### 2026-11-24 · Modera Parkside, height by report

Modera Parkside went up on a lot the 2019 lidar recorded as empty, so the only height available is a reported one: 32 storeys and a rooftop club. City builds that as a white parking podium filling the block, with a blue-grey glass slab over its south end, about 104 m to the roof. The marketing renderings add rainbow stripes up the park side, but no photograph confirmed them, so they're left out and noted in the review README. [Day, night and podium views](log/ui/modera-parkside/README.md)



### 2026-11-24 · The Standard, measured from the point cloud

The Standard's map entry had one inferred 68.4 m part covering everything, so the 2019 lidar was sampled on an 8 m grid instead of as one number. The grid shows a 63 m north bar, a 61 m east bar with a 64 m core, a 44 m step to the west, a 31 m mid-rise over the garage and a courtyard notch. Each became a mass. The precast skin has the amber "cutouts" from the architect's photos, the mid-rise's roof carries the pool and green roofs, and at 23:30 the student rooms are lit more than a typical apartment tower's. [Day, night and amenity deck](log/ui/the-standard/README.md)


### 2026-11-24 · University House is sixteen metres shorter

University House on Spring Street was mapped at 80 m and drawn as a block over the whole lot. The 2019 lidar puts its roof at 63.8 m, or 19 floors at 3.3 m, which matches the floor count reported when it opened. The returns also trace an L around an 8 m garage deck. From a single Midtown Alliance photograph, the skin carries over the grey, charcoal and yellow panel blocks that make the tower easy to pick out near Georgia Tech. This build also showed that on-and-off camera triangle counts carry ±400 of noise and count a mesh several times, so the skin reports its mesh size, 350 triangles on the phone tier, alongside them. [Before/after, day and night](log/ui/university-house/README.md)


### 2026-11-24 · MAA Midtown is 84 m, not 98

The table had MAA Midtown at a mapped 98 m. The 2019 lidar has the slab on 11th Street at 386.5 m NAVD88, about 84 m over the street. The block behind it toward Peachtree Walk stops about 5 m lower, and the rooftop pavilion tops out at 389.7 m. The skin follows the lidar, so the tower now stands 14 m shorter than the box it replaces. In City, z grows to the south, and I placed the glass corner and pavilion at the wrong end twice before checking which way 11th Street runs. A 2024 Commons photo gave the rest: a brick slab with seven white-framed balcony stacks, a blue glass corner with a white fin, and a banded garage. [Before and after](log/ui/maa-midtown/day-before-after.jpg) · [night](log/ui/maa-midtown/night-before-after.jpg)


**2026-11-24 — Winship's floating roofs were a canopy.** OSM lifted two parts of the Winship Cancer Institute to 17.4 m with nothing under them, which looked like a data error. The architects' photographs explain it: they are the timber drop-off canopy, and the leftover "podium" part the pipeline generated between them is exactly its round oculus. The model keeps all three as mapped. The two parts become a 1.8 m slab, and the residual part stays a hole you can see the podium through. The 2019 lidar caught only the excavation, so the tower's 89 m comes from SOM's 292 ft. The podium part also arrived with two holes, the tower and hall footprints, and that is why the first build fell back to a box. [Captures and parts table](log/ui/winship/README.md)

### 2026-11-24 · 271 Seventeenth's Streamline bands

TVS describes Atlantic Station's tallest office tower as "Streamline Moderne" with an "offset geometry" under a 20 ft glass parapet. The aerial shows that phrase as two dark glass masses on one face: vertical mullions on the east, and silver horizontal bands on the west that stop just under the parapet. The 2019 lidar matched the text closely. The roof is at 107 m, and a ring of returns at 113.5 m runs around all four edges, 6.5 m higher, which is the 20 ft parapet, with a penthouse in the middle. The first build drew nothing at all. The heights had been converted to scene units twice, even though `landmarkShell` coordinates are already in NAVD88, so the tower sat about 300 m underground. A unit test then caught the next error: the code that handled OSM's lower 103 m part had removed the parapet from the whole north face, although lidar shows only a 20 m corner notch. The skin costs about 460 triangles in two meshes. [Before and after](log/ui/271-seventeenth/compare-north.jpg)

### 2026-11-24 · Two Peachtree Pointe across a board seam

Two Peachtree Pointe sits on the seam between two Brookwood boards, so each board builds its half from absolute lidar heights and skips the shared wall. Three surfaces carry the photographs: blue ribbon glass on the curved south bay, a cream precast grid of punched windows on the block, and a crown that climbs 5.5 m toward the west. The lidar matches the published heights to within half a metre: the block roof is 66 m and the crown tops out at 77.8 m. [Day](log/ui/two-peachtree-pointe/day.jpg) · [Curve and crown](log/ui/two-peachtree-pointe/curve.jpg)

## 2026-11-24: Regions Plaza, and a false alarm about windows

Regions Plaza is now pink granite. It has notched corners at 84 m, an arched top storey with pinnacles, and a hip roof that the lidar puts at 104 m. At night that roof is floodlit as one even glow, as in the Commons night photo. The near-black windows at noon looked like a geometry bug. I briefly suspected litFacade's winding and warned the lead, then retracted it. The real cause was the tall neighbour's shadow falling across the face. A sunlit strip of the same face measures S 12–16%, V 43–46%. The lesson: measure the pixels where the sun actually falls before blaming the mesh.
[Before and after](log/ui/regions-plaza/compare.jpg) · [day and night](log/ui/regions-plaza/daynight.jpg) · [close](log/ui/regions-plaza/close.jpg)

### 2026-11-24 · One Georgia Center's marble grid

The 113 m tower at 600 West Peachtree had no name in the data. A reverse lookup and the OSM tags (built 1968) identified it as One Georgia Center, the Life of Georgia headquarters, clad in white Georgia marble. Its face is a deep eggcrate: close vertical fins and projecting floor slabs over pale glass. In City it is drawn as full-height marble strips and slabs standing 0.9 m off a glass box, with a colonnade base and a solid ribbed band at the top. The grid shades its own panes. The first glass colour passed the palette table, but the rendered-pixel check measured sunlit glass at V 37, under the floor, so the base went up to V 76 and the panes landed at V 42. A 2020 Commons night photo shows the marble uplit cool white. The first version lit the whole frame flat from pavement to crown, which read as a daytime texture pasted into the night, so the floodlight is now three height bands that fall to a third at the crown. The building is landmark tier: about 1,600 low-tier triangles and five meshes. [Before and after](log/ui/one-georgia-center/compare-west.jpg)

### 2026-11-24 · SkyHouse South in white and teal

SkyHouse South on 6th Street was a generic 90 m block. The 2019 lidar puts its roof at 75.6 m, with a set-back sky deck to 79.5 m. The property photograph supplied the rest: a white precast frame around teal-green glass, balcony stacks at the corners and centre, and a blue glass band under the deck. It is the first skin built under the provisional glass rules. Its photo-matched teal at V 66 rendered too dark in sun, so the base went up to V 75 to land sunlit windows at V 40–42. On the phone tier it costs about 190 triangles and one draw. [Before/after, day and night](log/ui/skyhouse-south/README.md)

### 2026-11-24 · Norfolk Southern from roof slabs to towers

OSM maps Norfolk Southern's 2021 headquarters as roof slabs at levels 20 and 13, floating over thin end masses, and the 2019 lidar predates the site. The sources didn't agree on storey counts: HOK says 17- and 10-storey towers over a five-storey podium, the structural engineer says 12 and 5 over 11, and CoStar says 22. City takes HOK's 22 and 15 floors and keeps OSM's massing by shifting its levels up two, which gives 86 m and 58 m, both inferred. Each tower is two knife-edged glass halves either side of a slot 2 m lower, as in the photos. [Before and after](log/ui/norfolk-southern/day-before-after.jpg) · [night](log/ui/norfolk-southern/night-before-after.jpg)


**2026-11-24 — The Hard Rock building was a third of its height.** Overture gave the corner block at Peachtree and International 69.3 m, which made it a plain grey tower among the Peachtree Center towers. The 2019 lidar measures the roof at 22–26 m. Street View shows a pale stone six-storey block, with paired windows between flat piers and maroon awnings over the restaurant. The model draws that and leaves off the neon guitar and the rooftop sign, which are logos. It is a downtown landmark, so it also joins the batcher's `listed` array. [Captures and references](log/ui/hard-rock-building/README.md)
### 2026-11-24 · Building an area without stopping the frame

Growing City toward I-285 means loading areas while the camera moves. A Midtown row is one
synchronous build: about 1.6 s on a phone-class CPU (the Studio throttled 6×), and a pan stops
dead while it runs. The first profile found a free win. Street-lamp placement scanned every
landmark site for every lamp candidate, which was 38% of the row. Indexing it (#478) made every
Midtown row build about 30% faster with identical lamps.

The rest is slicing. Each build is now a generator that yields between units of work: stages,
landmarks, every 8 houses, every 6 buildings, every 64 to 128 trees, every 64 crowns of the tree
plan, every 16 streets of lamps. One driver runs it straight through (boot, tests). Another runs
4 ms of it per frame (8 ms on high, half that while you drag). The hard part was proving that
"where it yields" never changes the result. Nearly every random draw here is seeded per
building, per tree or per position, never from a shared stream, which is what makes it possible.
A Brookwood row with its 4,000 crowns, the tree plan and a November season fingerprints
identically before and after, and identically when sliced at every step. Two real bugs turned up
on the way: a seam that failed validation leaked both of its new areas, and deferred trees could
have sampled the ground after a rail cut had lowered it.

The gate metric surprised me. At 6× CPU, City's own frames are already 60 to 140 ms long tasks,
so "no long task" can't measure the build. The driver now reports the longest run of build work
inside one frame. It fell from about 1,650 ms to 80 to 100 ms, and the last big step is landmark
batching, which the buildings agent is turning into a generator. A row now mounts over about 200
frames, 10 to 14 s on the throttled Studio. It's behind `?slice=1` until the A16 says it holds.
### 2026-11-24 · Nine15 Midtown from Street View

Nine15 Midtown on 8th Street was mapped at 94 m, but the lidar puts its flat roof at 71.3 m. With no property photograph of the tower itself, this skin uses the rule for dated Street View: three captures from December and March 2025 agree on white and grey panels, tall glass, dark balcony stacks at the corners and a dark base. The Midtown Alliance rendering only confirms the massing. It is the first skin to cost no draws on the phone tier, because landmark batching folds it into its 500 m cell. [Before/after, day and night](log/ui/nine15-midtown/README.md)
## 2026-11-24: The Registry, measured twice

The Registry on the Park is mapped at 98 m and listed at 321 ft, but the 2019 lidar put its roof near 77 m. It was finished in 2017, so the lidar should see it. Two checks settled it. Insets of 2, 6 and 10 m inside the tower part all give a 356.9 m NAVD roof, so the footprint was not catching a podium. The ground falls toward the park, but even from the lowest return the top is 86.5 m. The model now uses absolute NAVD heights and leaves the 321 ft unverified. The other lesson was light: at 11:30 a taller neighbour shades this face, so the glass had to be checked at 14:00 to find any sun on it.
[Before and after](log/ui/registry-on-the-park/compare.jpg) · [day and night](log/ui/registry-on-the-park/daynight.jpg) · [close](log/ui/registry-on-the-park/close.jpg)

**2026-11-24 — The Landmark loses 18 m.** Overture extruded the 1963 slab on Piedmont to 86.2 m. The 2019 lidar puts its roof at 62.5 m, with the penthouse at 68 m. The mapped outline's notches turned out to be useful. Each long face breaks into a brick middle flanked by short returns, and painting the returns and ends in pale concrete reproduces the photographed pattern of concrete fins either side of a brick field, with no extra geometry. [Captures and references](log/ui/the-landmark/README.md)

### 2026-11-24 · The unnamed glass slab on Ivan Allen

One of the largest footprints City still drew as a box was unnamed in the data. A reverse lookup put it at 45 Ivan Allen Jr Boulevard: the W Atlanta – Downtown, reflagged as a JW Marriott in 2026, a 25-storey hotel with condominiums above. The 2019 lidar resolved its mapped parts: a 102 m slab with a roof deck sunk to 98 m inside a glass parapet, a 106 m south block, balcony stacks on the east face up to 89 m, and a podium at 18 to 22 m. The first glass colour passed the sunlit check but sent both long faces deep navy, because the slab runs north–south and both are in shade most of the day. A paler, less saturated base brought the shaded faces' saturation within a point of a generic tower's (S 38 against 37), though they stay darker (V 35 against 44). The building costs about 1,740 low-tier triangles and adds no draws, since it merges into the downtown landmark batch. [Before and after](log/ui/jw-marriott-downtown/compare.jpg)

## 2026-11-24: Park Central, split by tier

Park Central's buff slab on 12th Street is now one of the park-edge buildings people actually see. The lidar trimmed it from a mapped 71 m to a 54.6 m hip ridge. The interesting part was the budget. Punched windows with frames came to 6,500 triangles, and the low tier caps a landmark at 2,400. On the phone tier, each window column is now one glass strip crossed by a stucco band per floor, and only lit windows get their own quads. That gives 1,724 triangles and reads almost the same at the orbit. The high tier keeps punched windows, framed on the lowest storeys only.
[Before and after](log/ui/park-central/compare.jpg) · [day, night and low tier](log/ui/park-central/daynight.jpg) · [close](log/ui/park-central/close.jpg)


### 2026-11-24 · Ten Peachtree Place

The overnight queue ended at a 1991 red granite tower. Its lidar profile is the most legible of the night. The flat roof sits at 374.4 m, the castellated parapet at 376.1 m and the penthouse at 378.0 m, which matches the mapped 96 m from the low south corner. Granite, green corner slots, window rows, a setback ledge and a crown of merlons are all vertex colour. Night uses `litHash` over 3 m window bays. The first try lit whole floors and read as stripes. [Day](log/ui/ten-peachtree-place/day.jpg) · [Crown](log/ui/ten-peachtree-place/close.jpg)


### 2026-11-24 — Transport far form

On the phone tier, transport was 519,000 of the 2.43 million triangles in the default view: roads, decks, rails, lamps and the streetcar. That view puts the camera about 24 km from the board, where a phone pixel covers roughly 10 m. Rails, ties, lane lines, parapet tops and lamp posts are all smaller than a pixel there, and the phone still drew every one.

Each transport mesh now orders its triangles so the parts that still read at that distance come first: road surfaces, deck sides, ballast and track slabs. Past 700 m from the camera on low, or 1,600 m on high, it draws only that prefix. The order is a permutation of whole triangles. Close up, every mesh draws exactly what it drew before, with no new memory or shader programs. Height lookups follow the permutation, and a test compares them on a dense sample with and without it. Lamp heads stay at night, so the lights still read.

On low the default view lost 272,000 triangles (−11%) and 17 draw calls; high lost 279,000. With grain and ambient occlusion off, near frames on both tiers are pixel-identical, even though 28 of the 34 registered meshes had already switched at the 421 m Midtown camera. At the 700 m ring, 0.3% of pixels change, by at most 12 of 255.

[Near, off and on](log/transport-far/near-midtown-421-low.jpg) · [Default view, changed pixels](log/transport-far/far-default-low.jpg) · [The 700 m ring](log/transport-far/far-gulch-700-low.jpg)

### 2026-11-24 — The shadow map was redrawing five times a second on a fly-over

On the A16, `route:north` showed 206 shadow-map redraws in 10 s, each about a million triangles. The camera policy allows one redraw per 250 ms. The extra redraws came from level-of-detail swaps: every house tile, ground board or transport far-form swap set `needsUpdate` on its own, and a fly-over swaps something every few frames. On the phone tier a swap now just marks the map dirty, and the next redraw waits for the same 250 ms gap. The re-centre step also grows with the orbit, to max(80 m, 0.15 × orbit). Over a 20 s route, redraws fell from 209 to 94 on north and from 201 to 91 on the loop, and the worst frame on north fell from 167 to 33 ms. Frames at rest match the old path within film grain. [Fly-over strip](log/perf/shadow-gap/route-north-strip.png)

### 2026-11-24 — Settling the very-far ground

At the default view, a phone pixel covers about 12 m of ground. The low tier still drew its 2 m-error far ground there: 115,000 triangles across the 12 boards. An 8 m-error version of the same quadtree needs only 19,096. The first try failed a simple check: the simplifier allows error in both directions, so its broad triangles rose above the ground they replaced. That buried 49% of the sampled points along road centrelines by more than 12 cm and 27% of building corners by more than half a metre. At 12 km, the frame lost trees and low roofs. Constraining the error to one side cost 175,000 to 637,000 triangles.

The fix keeps the 8 m mesh and settles it. A pass over the emitted triangles checks every elevation-grid point under each one, then lowers the interior corners by just enough to clear the worst point, scaled by that corner's share of the triangle, for up to four rounds. Rim nodes stay exact, so seams and side walls can't crack, and no vertex drops more than 16 m. A cap of 8 m couldn't clear a sharp cut corner downtown. Measured against the heights the near ground is drawn from, nothing in the interior stands above the ground. Within 165 m of a seam, a fixed rim can leave up to 4.0 m. Only 0.05% of road samples and 0.04% of building corners remain covered.

The Codex review caught that my first test recorded only each board's single worst point, so a rim residue could hide an interior failure. Splitting the two showed an 8 m cap left 0.7 m inside downtown. The test also had to compare against the drawn heights, because the board infers Connector pavement under the decks.

The level applies beyond 12 km, where 8 m of error is under a pixel on the A16. It's built one board per idle slice once the camera passes 10 km. At the default view the low tier draws 94,710 fewer triangles, with the same draw count and 0.6 MB more geometry.

[The default view, before and after](log/very-far-ground/strip-orbit-21k.jpg) · [Why settle: 2 m, settled 8 m, plain 8 m at 12 km](log/very-far-ground/crop-12k-2m-settled-raw.png)

### 2026-11-24 — Four shader programs from a number in a key

The phone tier was at 86 of 86 shader programs, with nightly skins and features landing on top. A sweep that pairs every compiled program with its owner and three.js cache key showed four of them differed from shared programs in one field only: `numClippingPlanes`. Brookwood clips to its north and west board edges, two planes, while most of City clips to four, so its corridor materials, its freight and their shadow-depth variant each had a program of their own. Padding Brookwood's plane list with two planes that never clip (10,000 km below the board) merges them into the shared programs. The phone tier drops from 85 at ready and 86 at the sweep's peak to 81 and 82, and the last late shadow-depth compile disappears. High drops by five. The frames don't change. [Brookwood by day](log/perf/clip-pad/brookwood-1400.png) · [at night](log/perf/clip-pad/brookwood-2200.png)

### 2026-11-24 — Autoracks and double-stacks come downtown, and a 1.3 m swing that was really 0.44 m

Downtown freight had two exclusions. Autoracks were held back because a 28.6 m car on a 41 m-radius kink was estimated to swing 1.33 m off the rails. Double-stack wells were held back because no one had checked the overpasses. Once the centreline was smoothed (#512), both questions could be answered by measurement.

**Swing.** City stands each car's trucks on the drawn line and lays the body on the chord between them. Stepping every car kind along every drawn chain, 0.5 m at a time, gave the real numbers. On the old line the worst autorack swing was 0.44 m, not 1.33 m: the source polyline turns at short, shallow vertices, not along 41 m arcs. The smoothed line brings it to 0.31 m, and Brookwood reads 0.25 m. The rule now in code is that no body corner or side midpoint swings more than 0.35 m beyond its straight-track position, on any chain, for any kind a line can draw. A fixture from the old (−558, −1015) corner fails it. Matched before/after frames at the three former kinks differ in 0.11–0.17 % of pixels, the film-grain level. At City scale, nobody would have seen the difference.

**Overhead.** A raycast up from every freight tread point, 2 m apart, found 24 points under decks. The lowest soffit is 6.87 m above the railhead, at the overpasses near (−44, −81) and (−182, −186). A loaded double-stack is 6.16 m, so it clears by 0.71 m. The Node test rebuilds the decks the way City does, reads 6.82 m, and requires at least 0.5 m.

**What surprised me.** The ballast-margin rule we first proposed would have failed Brookwood, which was already approved. Brookwood draws a 3.6 m bed, narrower than a 3.34 m locomotive plus 15 cm each side even on straight track. Measuring the swing itself, not the gap to however wide someone drew the ballast, turned out to be the rule that holds everywhere.

[Former kink (−558, −1015), before | after](log/freight/lift/kink-2344.jpg) · [(757, 519) on the bridge](log/freight/lift/kink-246.jpg) · [(−180, −184) under the overpass](log/freight/lift/kink-1426.jpg) · [Double-stack under the overpass](log/freight/lift/overpass-double-stack.jpg)

### 2026-11-24 — Twenty wells, twenty different loads, one draw

Looking at the well-car Lab sheet, Sam said the containers were "a lot of times the same colour". He was right, and the cause was the draw budget, not the model. Each well load was its own baked geometry, and a train could draw at most two of the three, so a 20-car intermodal train alternated white-over-red and blue-over-grey with a mustard single.

The fix moves the load into data. The seeded consist planner now deals each container a colour and a length:
- 53 ft domestic boxes are mostly white; 40 ft international boxes are maroon, blue, green, grey or teal.
- About one well in eight runs empty and one in eight single.
- No two adjacent cars repeat a colour pair.

City draws every well from one shape. A per-instance attribute tells the one shared freight shader each box's colour, whether to shorten it to 40 ft, or whether to collapse it. An intermodal train went from two instanced draws to one, and the patch replaced the freight program rather than adding one.

The 40 ft box riding on a 53 does more for realism than the colours do: from 400 m at Brookwood the step at each end is what reads as a real double-stack.

[Lab strip, before](log/freight/wells/before-front.jpg) · [after](log/freight/wells/after-front.jpg) · [Brookwood at 400 m](log/freight/wells/brookwood-400m-high.jpg)
**2026-11-24 — The garage that was a lightbox.** At night the Emory Midtown staff deck glowed evenly across every face, brighter than any building near it, because each face was a single lamp plane. The lamps' glow is one emissive colour for the whole batch, so dimming the vertex colour would have done nothing, and a per-skin intensity would have cost a draw. The fix lights less area instead: a 1 m ceiling-fixture strip under each level, with the rest of the deck face dark. It now reads as a lit garage. [Before and after](log/ui/euhm-staff-deck/night-before-after.jpg)
### 2026-11-24 · Making the JW Marriott recognisable

The first JW Marriott skin passed every numeric check and still failed the audit, because from 480 m it could have been any pale glass slab. The rework started from the question of what makes it *this* building in a street photo: crisp white balcony slabs at every floor, wrapping the corners, and a bluer glass than the towers around it. The bands are now bright white, deeper and proud of the glass, and the stepped top gets white caps. The glass moved from S 9 to a rendered S 34 at hue 213, against a generic neighbour at S 20 and hue 199, so the slab now differs from it in hue as well as saturation. That is still under the S 36 cap. It cost two cap rings of geometry and no new material. [Before and after](log/ui/jw-marriott-downtown/rework-compare.jpg)
### 2026-11-24 · Norfolk Southern, second pass: sails and a slot

The audit failed the first Norfolk Southern skin, because from the money shot it was another pair of blue boxes. The 2022 photographs show two identifiers. Each tower is split by a near-black slot, and its two glass halves rake up toward that slot like sails. The rework raises each half's roof 6 m toward its slot, makes the slot dark, and deepens the halves' blue past the generic glass nearby. There is no new material. The slot's base had to be lighter than it looks, because in its own shade a V 25 base rendered at V 5, nearly black. A V 53 base renders at the targeted V 20. [Before and after from the south-west](log/ui/norfolk-southern/rework-before-after.jpg)
### 2026-11-24 · Marquis piers: rhythm over geometry

Marquis One failed its audit: at 490 m it was a beige grid beside a generic beige grid. The fix removed geometry rather than adding it. I dropped the spandrel band at every floor, widened the light precast piers to just over half of each bay, and darkened the recessed windows. The rendered south face now splits into piers at V 93 and slots at V 31. Both towers read as vertical pinstripes, which nothing else in the Peachtree Center frame does. [Before and after](log/ui/marquis-two/piers-cmp-one-day.jpg)

### 2026-11-24 · Crest on Peachtree's mural

From Peachtree Street, Crest on Peachtree is a plain white 1950s-style slab. From its own roof deck it's covered in a big abstract mural. The lidar put the slab at 58 m with a 64 m centre and the wings at 46 m, 10 m lower than the map's guesses. City paints the deck-facing walls in broad slanted colour bands behind the windows, so the mural reads from the board camera but stays off the street side, where Street View shows none. [Day, night and mural views](log/ui/crest-on-peachtree/README.md)
### 2026-11-24 — Downtown's Museum Tower and Midtown's SkyHouse

Museum Tower at Centennial Hill is the first of my skins mounted downtown, so it
goes in the batcher's listed array.
- Its red-brown brick shaft has glass corner bays and a cream crown band whose
  piers carry amber uplights. The source is one 2012 photograph, marked reported.
- The lidar puts its planted roof deck at 84 m and the penthouse at 94 m.

The M by Radius opened in 2013 as SkyHouse Midtown.
- It is mapped at 90 m, but the 2019 lidar reads 77 m at the roof edge.
- It keeps the series' arched crown screen with a teal edge, over pale glass and
  silver piers.

Neither skin adds a draw on the low tier, and each adds about 0.2 MB of geometry.
[Museum Tower](museum-tower.md) · [The M by Radius](m-by-radius.md)



### 2026-11-24 · Vireo's balconies at night

Vireo, the white apartment tower by Piedmont Park, is mapped at 105 m. The 2019 lidar has its roof at about 82 m, with an amenity floor on top reaching 89 m. Its long faces are deep balconies stacked on every floor, and from City's usual high orbit those 1.9 m slabs hide every lit room behind them, so the first night render was darker than the generic box it replaced. A lit room's light also shows through its glass balcony rail, and lighting the rail makes the tower read as lived-in from above. [Before and after](log/ui/vireo/day-before-after.jpg) · [night](log/ui/vireo/night-before-after.jpg)



**2026-11-24 — The Coca-Cola USA Building's two heights.** The mapped height was 78 m and Enclos lists 216 ft (66 m), while the lidar said 85 m. All three were measuring from a different ground. The tower stands on a plaza about 19 m above the low west grade, and its roof deck is a flat 382.1 m NAVD88. The model takes absolute heights from the lidar, so the plaza, the parapet at 383.2 m and the penthouse at 388.8 m all land where the point cloud has them. The facade is slate glass in a red-brown granite grid under a plain frieze. In the City campus view it now sits behind One Coca-Cola Plaza's cream eggcrate as the Enclos aerial shows. [Captures and references](log/ui/coca-cola-usa/README.md)

## 2026-11-24: Luxe, lean

Luxe's white tower and its rounded blue glass corner now stand on 12th Street, at 67 m from a 6 m lidar grid. With the high tier's geometry down to about 2 MB of headroom, this skin was built to a budget: 1,278 triangles, with one glass strip per window run and a ten-facet drum. It reads the same at the orbit as a punched-window version would. A tooling lesson came with it. My screenshot script picked a random DevTools port, attached to another agent's headless perf page, and drove it for a few frames. Scripts now launch with port 0 and read their own DevToolsActivePort.
[Before and after](log/ui/luxe/compare.jpg) · [day and night](log/ui/luxe/daynight.jpg) · [close](log/ui/luxe/close.jpg)

### 2026-11-24 · The Crowne Plaza was 17 m shorter

The second of the two unnamed masses near the North Avenue and Connector sightline is a 1972 slab at 590 West Peachtree. OSM tags it 4 levels and 98 m. A hotel listing names it the Crowne Plaza Atlanta Midtown, and the 2019 lidar puts its roof at 81 m, so City had been drawing it 17 m too tall next to One Georgia Center. Street View shows a white slab with blank ends and a white grid of piers and floor slabs on its long faces. That grid comes to about 620 triangles, roughly routine-skin size. The first window glass sent the shaded faces navy (S 91), so the base went paler, landing sunlit glass at S 8 and V 47. [Before and after](log/ui/crowne-plaza-midtown/compare.jpg)
## 2026-11-24: Hanover House, concrete and bronze

Colony Square's Brutalist slab is now concrete, with bronze glass bays scattered among blank panels across its long faces, a slot up each end wall, and raked aprons at its base. The irregular panel pattern comes from the same shared hash that lights windows, on a different slot, so it is stable and has no lattice. The lidar roof is 53.1 m, against a mapped 62 m. It costs under 1,200 triangles.
[Before and after](log/ui/hanover-house/compare.jpg) · [day and night](log/ui/hanover-house/daynight.jpg) · [close](log/ui/hanover-house/close.jpg)

### 2026-11-24 · Azure on the Park comes apart

Azure on the Park by Piedmont Park was a 98 m block over its whole lot. The lidar separates a 79 m tower on 11th Street, a lower step at its east end, and a 17 m podium that runs to the rounded glass corner on Piedmont. Contractor photographs and two March 2025 Street View frames gave the blue glass, cantilevered balconies and dark-brick lower floors. Two budgets shaped it. The first blue shaded to S 45, the most saturated thing in frame, so the glass went grey-blue and the shadow now supplies the blue. High-tier geometry is within 3 MB of its ceiling, so the bays and balcony stacks were thinned until the skin cost a few hundred kilobytes. [Before/after, day and night](log/ui/azure-on-the-park/README.md)
### 2026-11-24 · Colony House, a raw concrete slab, 14 m shorter

Colony House, a 1972 condominium tower beside Colony Square, was mapped at 62 m and tagged `retail`. The 2019 lidar puts its slab roof at 47.7 m above grade, with stair and lift cores about 3 m higher. In the skin, the long faces of the bent, diagonal slab are a grid of recessed balconies, while the ends stay blank, stepped, board-formed concrete, as they look from 15th Street. The first balcony recess colour went navy-black in shade (S 100, V 13), so it became a neutral grey. A four-side contact sheet, the new standing rule after a skin shipped with balconies floating off one wall, showed nothing loose. The skin costs about 730 triangles, once the faces hidden inside the lift core are skipped. [Before and after](log/ui/colony-house/compare.jpg) · [Four sides](log/ui/colony-house/four-sides.jpg)
## 2026-11-24: Marriott Suites, unbranded

The all-suite hotel on 14th Street is now its rose-beige precast tower, with punched windows and a balcony stack. The lidar trims it from a mapped 68 m to 56 m. The hotel's own photograph shows a brand-red entrance canopy and a name sign. Neither is drawn, so the street front stays generic. At night about 40% of rooms are lit, which reads as a hotel next to the darker offices around it.
[Before and after](log/ui/marriott-suites/compare.jpg) · [day and night](log/ui/marriott-suites/daynight.jpg) · [close](log/ui/marriott-suites/close.jpg)
### 2026-11-24 — SkyView turns up

The Ferris wheel by Centennial Olympic Park was a 2 m-thin box 61 m tall. The
2019 lidar was more useful than expected. Slicing the returns along the wheel's
mapped plane gives a top height per slice, and those heights trace the top of the
rim's circle: an axle about 29 m up, with the rim near 54 m. City now draws a
white wheel with 21 spokes, 42 gondolas hung outside the rim, and two A-frames,
facing the park broadside. That is 1,354 triangles in the downtown batch. At night
the rim and spokes glow the blue-violet of most night photos. It doesn't turn,
because a static batch costs nothing and an animated wheel wouldn't.
[Before and after](log/ui/skyview-atlanta/compare-day.jpg) · [night](log/ui/skyview-atlanta/compare-night.jpg) · [notes](skyview-atlanta.md)

### 2026-11-24 — More brick on ordinary blocks

Giving each generic facade a base and a cap originally cost 15.6 MB on low. Keeping a flush
street frontage and drawing the window rhythm on a straight shaft brought the overhead to
about 6 MB. At the high-tier Peachtree Center camera, a red-brick shop sits beside an open
concrete deck. The glass check found a different issue in the banded offices. One sunlit
ribbon reached just V 34.9 under the final colour grade. The same pane sample now bottoms out
at V 49.8. The [four-view sheet](log/ui/generic-buildings/final-sheet.jpg) follows the city
from late morning through the first lit windows.

### 2026-11-24 · Windsor Over Peachtree in buff brick

The 1964 Peachtree North Apartments at North Avenue had been a generic glass slab. The lidar puts the roof at 57 m above grade. Two photographs gave the look: buff brick, balcony runs between brick piers, and brick end walls. The first version ran the balconies the full length of each face, and from the review orbit they hid every pier, so the building read as a grey striped box. Breaking the runs at the piers brought the brick back. [Before/after, day and night](log/ui/windsor-over-peachtree/README.md)

**2026-11-24 — Midtown's floating lamps.** The new detachment check found two real floaters on the Midtown station plaza. Four coffer lamps hung in mid-air between the ribs, and the bench seats hovered 0.32 m over the paving with no legs. Recessing the lamps and grounding the benches took the plaza from 11 loose clusters to 6. The other six, and North Avenue's three, are legitimate: a free-standing canopy, entrance headers on posts, draped paving, and Tower Square's doors on their own building. [Bench before and after](log/ui/midtown-marta/plaza-bench-before-after.jpg)

### 2026-11-24 — The Fifth Street bridge was a tunnel

Sam spotted the Downtown Connector stopping dead at Georgia Tech, with a street running across where the freeway should be. OpenStreetMap maps the Fifth Street bridge, a 2007 park deck, as a 70 m tunnel for the eight-lane and seven-lane freeway ways beneath it. City doesn't draw tunnels, so the lanes vanished there and Fifth Street was painted straight through the freeway valley at grade. The bare-earth model already had the freeway's grade under the deck, 284.5 m. The 2018 lidar had more than 10,000 bridge-deck returns over the span: the deck's top runs 291.9–292.8 m and spans 51 m north to south, matching the published 17 ft of clearance. Those two freeway ways now draw and drive as ground. Fifth Street gets a measured deck with plazas either side, and cars on both roads follow. A board-wide check turned up one other set of short freeway tunnels, at Capitol Gateway. The lidar there is solid ground over the freeway, a real covered cut, so it stays a tunnel. [Before and after](log/ui/fifth-street-bridge/before-after.jpg)
**2026-11-24 — The streetcar learns to turn.** GTFS draws each downtown street corner as one vertex, so the S70 folded into an L and its tail swung 5 m off the track, grazing Ten Park Place. Filleting the shape at 18 m in one shared function brought the worst swing to 0.94 m without touching the data. The surprise was the kerb: an articulated car cuts every corner, raw or curved, and our square street paint can't hold it. The mapped tram rails settled the argument. At Edgewood and Park Place the raw corner sat 14 m off the real track, and the arc sits 1.3 m from it. [Before and after](log/ui/streetcar-fillets/edgewood-park-place-oblique.jpg)
### 2026-11-24 — Shadows that nobody can see still cost a scene

A draw capture of one shadow redraw on the phone tier, at the default view, counted 1.39 million triangles. That's more than half the main pass, and low redraws the map on every 80 m pan step. At the default view the shadow box covers about 90 pixels of the board, so the redraws pay for a 1 km island of shadow. The far-orbit rule fades shadow strength out where a 12 m building's shadow drops under two drawing-buffer pixels, then stops redrawing. On the Galaxy A16's 692-pixel canvas at 14:00 that happens at 17.1 km. At dusk the sun is low, shadows are long, and the rule never triggers. On a default-view pan at 6x CPU, frame rate goes from 26.4 to 31.3 fps, with no redraws instead of 36.

Two surprises. First, the light sits over the last shadow centre, which starts at Infinity, so a session that opened already far put the sun at Infinity. Every clipped material then got NaN planes, and three.js threw on every uniform upload. Second, a layer on the shadow camera can't empty the shadow pass, because three tests casters against the main camera's layers. So the saving comes from skipped redraws. The look isn't neutral at 14:00, since downtown towers lose their small shadow patch, so this one is Sam's call. [Default view](log/perf/far-shadow/default-side-by-side.png) · [Zoom across the threshold](log/perf/far-shadow/zoom-strip-1400.png)
### 2026-11-24 · Shaded glass stops going black

Light glass on a north face, or in a neighbour's shadow, used to drop to a near-black navy (V 20-27 on the 17th Street towers). It read as a hole in the building, not as glass. Sam compared two prototypes behind dev flags. A floor for glass alone won over a global lift of the grade's shadow tint, which shifted grass and roofs as well. A strength strip settled the amount. At 0.6× of the glass's own colour, the shaded faces came within 10% of the sunlit ones and the towers took on a sheen, because the sun-versus-shade step is what makes a box read as solid. At 0.45×, shaded faces sit at 60-77% of their sunlit value. The surprise was cost. A hook on the landmark material would have pulled every landmark out of the static batches. So the floor is patched into the Lambert shader source once and gated inside the shader: the fragment must have a glass-coloured vertex colour and a near-vertical normal, and the sun must be up. That gives 0 new programs on either tier. The normal test is needed because road decks share glass's blue-grey (17% of their vertices) but lie flat. [Before and after](log/ui/glass-floor/compare-17th.jpg) · [strength strip](log/ui/glass-floor/strength-strip.jpg)

### 2026-11-24 · The glass was the frame rate

On the M5 Air, City ran at 44 fps with its UI and 59 without, and the 3D scene wasn't the difference. Chrome traces showed why. With any CSS `backdrop-filter` over the WebGL canvas, the display compositor ran two full-screen render passes every frame and blurred the canvas behind each panel. Without one, it ran none and handed the canvas straight to macOS as a CALayer overlay. The dock, place card and camera buttons cover 7.5% of the desktop screen, but the cost scales with the whole screen. On a Galaxy A16 the blur put 26.9 ms per frame on Android's compositor GPU thread. Without it, 3.9 ms.

On Low, the panels now drop the blur and use a denser tint, and long-text sheets go denser still so roofs don't show behind running text. The A16 went from 25.8 to about 31.5 fps (p95 89 to 56–67 ms), within 2 fps of no UI at all. The rest of the gap appears only while the camera turns. The compass needle rotated by rewriting an SVG attribute every frame, which repainted and re-rastered it. It now turns on its own compositor layer, with 0 paints per frame where there were 0.5. High keeps the frosted look, which City's final pass will draw itself ("in-canvas glass"). A second surprise was the Android trace: the canvas is never promoted to an overlay on that phone, even with no DOM at all, so no layout change could ever have bought that back. [390 px before and after](log/ui/low-flat-glass/phone-dock-card.jpg)

### 2026-11-24 · Intermodal stacks at Brookwood

The 20-car Lab strip exposed a loading error. Choosing each tier independently put some 53-foot containers on a single 40-foot base, with nearly two metres hanging over each end. The planner now checks the bottom first. A 40 takes a 40, and a double-stack with a 53-foot base gets a matching top three times out of four. Singles and empty wells still break up the train. [20-car strip](log/freight/wells/v9-strip.jpg) · [Front section](log/freight/wells/v9-front.jpg) · [Rear section](log/freight/wells/v9-rear.jpg) · [Brookwood at 400 m](log/freight/wells/v9-brookwood.jpg)
### 2026-11-24 — Radio station controls

A tap three pixels into the track title could switch stations. The station arrows now occupy their own 44 × 44 px buttons above the title. Chrome hit tests at 390, 601, 640 and 684 px kept the title clear and the panel inside the viewport. [Playing Sol Café at 684 px](log/ui/radio-stations/station-controls.png)

### 2026-11-24 · Postcards from the City camera

A shared camera opens the exact angle, but its link preview can last for days in a message thread. We photographed 23 neighbourhoods in daylight and gave the five staged Views their own pictures. The build opens City once and moves the camera between shots. Each share page carries the place name in its HTML, so a messaging app can read it without loading the map or calling the Worker. [Downtown cover](log/share-previews/default.jpg) · [Midtown](log/share-previews/midtown.jpg) · [Sweet Auburn](log/share-previews/sweet-auburn.jpg) · [Old Fourth Ward](log/share-previews/old-fourth-ward.jpg)

### 2026-11-24 · Ordinary buildings on the release 12 board

At the downtown-wide camera, the towers make good reference points for seeing what changed around them. The eight generic facades give street walls a base and window rhythm. High adds the recessed lobbies and projecting caps. Low keeps those bases flush and uses 175.8 MB of geometry across the board. High uses 297.1 MB of its 300 MB budget. The East Portal illustration exporter still produced the same 51,108,052-byte GLB, including its baked panes. [Matched Low and High views against release 12](log/ui/generic-buildings/release-12-comparison.jpg)

### 2026-11-24 · Four station presets in the radio dock

The album cover opens a player with four station presets. At a 320 px viewport, the
longest title in the catalog, “Something Small (Demo)”, needed 279 px at a 24 px text
size. The space beside the artwork was 126 px wide. Letting the title and artist wrap
kept the full names visible while preserving 44 px playback controls. The phone capture
pairs the longest title and artist strings to stress-test the available space.
[Large-text phone preview](log/ui/radio-presets/phone-large-text.png)

### 2026-11-24 · Fitting 20 well cars in the embedded Model Lab

The standalone lab showed its 473 m intermodal train, but the embedded view opened with the camera and target both at the origin, looking under a car. The strip draws all 20 wells as one instanced group, and the embedded camera measured the individual-car list, which was empty. The camera now measures the instanced group with the same panel-aware fit as the other models. The Vehicles picker also lists the strip. At 1440 × 900 the entire consist fits between the open panels, and picking the 50-foot boxcar still gives the same camera and target to numerical precision. [Before](log/intermodal-picker/before-direct.jpg) · [After](log/intermodal-picker/after-direct.jpg) · [Selected through Vehicles](log/intermodal-picker/after-intermodal.jpg)

In the closer composition, the 20-car train has its own Consists entry. The opening camera fits the lead four wells from ahead of the train and leaves enough depth to zoom back to all 473 m. The remaining 16 wells recede along the same track. The full-length Side view remains available. Identical picker selections at 1440 × 900 and 390 × 844 show why the full fit was hard to read on a phone. [Desktop openings](log/intermodal-picker/desktop-opening.jpg) · [Phone openings](log/intermodal-picker/phone-opening.jpg) · [Phone zoom-out](log/intermodal-picker/phone-zoom.jpg)

### 2026-11-24 — A brighter overcast noon at the Midtown arts campus

With the sun behind dry cloud, the north-facing walls around the arts campus looked almost as dim at noon as they did in rain. City now gives those walls and the pavement more light from the sky and ground while keeping the direct sun soft. A separate peach tint follows the low eastern sun through dawn and fades out as it climbs.

From the same 1,200 m orbit, dry-overcast noon raised the central crop’s mean display luma from 83.5 to 125.8 on Low and 78.8 to 119.7 on High (0–255). At 07:23, cool shade remained visible between the warmer façades. The full-night, storm and dusk controls matched to the nearest tenth of a luma unit on both tiers. All 20 frames use Atlanta time on November 20, 2026, a paused clock and camera `565,-3965,-101,55,1200`.

[Low noon, dawn and night](log/city-sky/low-study.jpg) · [High noon, dawn and night](log/city-sky/high-study.jpg) · [Low storm and dusk](log/city-sky/low-controls.jpg) · [High storm and dusk](log/city-sky/high-controls.jpg)

### 2026-11-24 — Choosing the cloud fill at noon

The first overcast pass made the dark tower easier to read, but the arts-center roof, pavement and lawn began to blend together. Sam selected the right-hand frame in the [three-way comparison](https://share.onorca.dev/a/2xr828hqBC6T). Halving the extra dry-cloud hemisphere intensity from +0.8 to +0.4 kept the soft shadows and brought the matched High noon crop to 107.6 mean display luma, between clear noon at 100.6 and the first overcast pass at 119.7. The sunrise palette and eastern-sun blend carry forward as reviewed. [Selected frame with matched arts-center details](log/city-sky/high-noon-selection.jpg)

### 2026-11-24 — Turn the City camera while riding along

A right-drag used to drop a scheduled Atlanta Streetcar from Follow as soon as the mouse went down. With the camera orbiting its moving target, a two-finger turn and tilt held the same trip as it travelled 186 m between samples and changed heading from 139.8° to 204.4°. The released camera bearing changed by less than 0.01° and tilt by less than 0.1°. [Before](log/ui/follow-orbit/before.jpg) · [After](log/ui/follow-orbit/after.jpg) · [Gesture and turn clip](log/ui/follow-orbit/turn.gif).

The surprising case was a straight two-finger tilt. With the contacts 90 px apart, moving the leading finger 10 px one frame before its partner briefly widened the gap to 100 px. Ending Follow on that temporary spread misread a tilt as a pinch. City now compares the span at first lift with the starting span. A net change over 6 px ends Follow; a staggered tilt stays attached. Chrome touch emulation verified the distinction with and without reduced motion. The touch zoom itself remains responsive during the gesture.

## 2026-11-24 · Cars at Fifth Street and the Spring/10th junction

At 5:05 pm the Fifth Street camera made a freeway car and a surface-street car look like the same problem. Their paths told different stories. At eight seconds into the integrated clip, two northbound cars on OSM way 560940891 were centered in the first and fourth of seven modeled freeway lanes. The Fifth Street deck hid both. On Spring Street a southbound car had followed the source-way axis between two of four mapped lanes. [Fifth Street deck](log/ui/traffic-motion/render-fifth.jpg) · [Spring Street overhead](log/ui/traffic-motion/render-spring.jpg)

The pilot uses six OSM ways. Spring changes from four lanes to three at 10th. Across it, 10th has six reported lanes, with three per direction inferred from HPMS. Both traffic steering and paint now read the same inferred lane widths. Four signal-controlled pedestrian crossings are present in the archived source, carried by five marked way fragments. Six nodes record lowered tactile kerbs. The old painter looked for a different crossing subtype and ran both street centerlines through the junction. Now each divider ends before its crossing. The front bumper waits upstream of that crossing at an inferred stop position. The archive supplies no surveyed stop-bar, pavement-arrow or pedestrian-head positions at this junction. [Matched actual renders at Spring and 10th](log/ui/traffic-motion/render-spring10.jpg)

A separate corner test swept the vertices of the 8.2 m box truck every five centimetres. Its original 90° turn left usable pavement by 0.27 m on entry, 0.57 m at the apex and 0.17 m on exit. With the revised curve the same sweep stayed inside throughout. Generated arterial turns exclude the rigid 19.16 m semi. Through routes retain it at high detail. [Seven bodies in City](log/ui/traffic-motion/body-details.jpg)

### 2026-11-24 · Brake lights on the streetcar alignment

On Edgewood Avenue a simulated car could wait through a red light with its brake lamps dark. This street uses the queue solver that can also hold cars behind a scheduled streetcar. It supplied the position but never supplied the lamp state. In a matched 72-frame City replay the car now lights both lamps at red and releases them on green. Its position and heading match the earlier build throughout. [Red signal](log/ui/traffic-motion/edgewood-red.jpg) · [Green signal](log/ui/traffic-motion/edgewood-release.jpg)

### 2026-11-24 — Letting sunset last past the direct light

At 17:00 in the southwest view, the setting sun caught the Midtown towers. By 17:33 the first golden-hour study had already fallen back to the same deep blue as the original scene. Sam selected the right-hand treatment in the [synchronized sunset loop](https://share.onorca.dev/a/hLdwfw5Ebqww). It lets direct honey light fade from the façades first, then keeps an amber horizon and cooler skylight on the shaded streets. At 17:47 the tower bases are still legible. At 18:15 the three versions have the same central mean RGB to one decimal place.

The loop uses 91 one-minute frames per version, from 16:45 to 18:15 EST on November 20, with clear weather, High quality, fixed exposure and camera `565,-3965,62,72,2100`. [Five matched moments from the selected study](log/city-sky/sunset-transition.jpg)

### 2026-11-24 — One time-zone formatter for a rail feed

A train appears once per upcoming stop in MARTA’s arrivals feed. We were creating two Eastern time-zone formatters on every prediction row. On the morning of November 24, rail returned 172 HTTP 503s while Cloudflare recorded 173 resource-limit errors across the Worker. In a local workerd replay of 300 synthetic rows across 30 trains, reusing one formatter cut mean process CPU from 12.89 ms to 0.89 ms over 45 requests. Both versions produced identical response bytes. The failing requests’ original feed sizes are unknown. A comparable morning in production will show whether the change reduces those errors. The 42 overnight rail 502s occurred in a separate window.

### 2026-11-24 · The map controls come back, and Follow in 3D

On 23 November I'd hidden the camera group whenever a detail panel opened, to keep the frame quiet. A day later Sam found a bus in the 2D map and couldn't reach 3D to follow it. Now the group stays and rides the panel's left edge, 12 px from it, sliding with the panel over 300 ms. On phones, the compass and 3D stay at the top right, and every sheet stops 12 px below them. A selected train or bus now carries across the Map/City switch. In 2D the card's button reads "Follow in 3D" and opens City already following the vehicle; switching back keeps the card and centres the map on it. The surprise was how many places dropped the selection: City's open, its close and its graphics rebuild all called `hideCard()`. Auto graphics can step down to Low seconds after a follow starts, so a carry built into the button alone would have lost the vehicle on that rebuild. A test checks that the card shows the same tier chips in both views. [Before and after](log/ui/follow-in-3d/1-desktop-before-after.jpg) · [the follow sequence](log/ui/follow-in-3d/2-follow-in-3d.jpg) · [phones](log/ui/follow-in-3d/4-phone.jpg)

### 2026-11-24 · Search keeps the view, and five staged Views

Sam picked a place in search while in City and got thrown back to the 2D map. Search now moves whichever camera is on screen. There are two exceptions. A place City can't show reads "Map only" in its row and opens the Map. A View opens City. Views are five staged City cameras listed in the empty search field: Five Points, the Gulch, the Capitol dome, Centennial Olympic Park toward the skyline, and the Downtown Connector at dusk. Typed results are grouped as Stations (MARTA, plus Amtrak within 45 km), thirteen curated Landmarks, and Places. The surprise was the glass. City turns the interface dark at `atm.dark > 0.55`, but the 2D map's palette is keyed to sun elevation and is still near daylight at 07:00 and 17:50, about 200 of 255 in luma. For about forty minutes at each end of the day, the glass was dark over a light map. On the Map, the glass now follows the luminance of the ground colour the Map actually paints. [Search states](log/ui/search-views/search.jpg) · [the five Views](log/ui/search-views/views.jpg)
### 2026-11-24 — Camera controls beside Models Details

Selecting the S70 streetcar opens Details from either the catalogue or the model arrows. At 1280 × 800 the camera controls move 324 px, leaving 12 px beside the 312 px panel. Closing it returns the controls to the right edge. At 390 × 844 the camera stays at the top right while Details opens below the model. The desktop Details button needed its own layout rule so it would sit inside the model card. [Desktop open](log/models-follow-desktop-open.png) · [Desktop closed](log/models-follow-desktop-closed.png) · [Phone open](log/models-follow-phone-open.png) · [Phone closed](log/models-follow-phone-closed.png).

### 2026-11-24 — An everyday sedan for moving traffic

The moving sedan takes its silhouette from the July 2017 Camry G Leather Package, with a 2.825 m wheelbase, a crowned roof and a short rear deck. In the first street-height render, a flat taillight spanning the convex bumper broke into two red strokes. Clipping the housing against each bumper facet kept both lenses continuous at five rear bearings from 125° through 235°. The existing instanced brake channel lights the same surface. The static parking-deck cars retain their original dimensions. [Matched 145° rear views](log/road-sedan/rear.jpg) · [Toyota rear reference](https://global.toyota/pages/news/images/2017/07/10/1330/cmrh1707_10_s.jpg)

### November 24 — Ellis Street’s last two metres

The last two metres of the eastbound Ellis deck climbed 15% before dropping 12 cm onto the approach. Both wheel tracks reproduced the step. The old check subtracted the tread lift even though the approach mesh already included it. The deck and its approach now use one structural elevation through the landing. The final two metres are level and the first metre on the street descends about 0.84%. The underlying ramp retains its 6.120 m road-top separation. These grades are inferred. Sam accepted the matched normal and low views and the controlled sedan pass. [Ellis landing](log/deck-approach-joints/ellis-normal-side.jpg) · [Vehicle pass](log/deck-approach-joints/ellis-vehicle-pass.jpg)

### 2026-11-25 — A flat roof under a hill

The first full run of the assembled north expansion failed six web tests. Two counted the boards without the new R16 row. Fixing the count exposed a real defect: the hillside floor script had never read R16, so six roofs sat up to 6 m under the slope, South Parking worst of all. Adding the row took the baked grades from 185 to 192. The footprint audit also flagged the two new hospitals, whose entrance landing, canopy and covered bridge project 5.2 to 48.3 m past their mapped outlines on purpose; each skin now declares that. The sixth failure was memory: one more 2.8 × 0.8 km board takes the High tier's ground textures from 406.4 to 454.2 MB. [Before and after](log/ui/north-expansion-integration/r16-hillside-floors.jpg) · [Ansley tees and flag](log/ui/north-expansion-integration/ansley-tees.jpg) · [Hospital sources](hospital-sources.md)

### 2026-11-25 — The row with no trees

North of Brookwood Station the expansion drew 1.4 crowns per hectare under a canopy map showing 38% cover. R16 had used a fallback bake that skipped every residential parcel. The standard City bake stages 3,829 crowns instead of 317 and still keeps the golf course, parking, rail, highway and trail clear. Phones also get leaf clumps 1.35 times wider, because three of them filled under half of each crown's circle. The row itself now waits: the full-board frame had been loading it from 20 km away, so it loads when the camera comes within 5 km looking north, or on Show full board. [Seam, before and after](log/ui/north-expansion-integration/seam-trees-high.jpg) · [Low](log/ui/north-expansion-integration/low-trees.jpg) · [Default view](log/ui/north-expansion-integration/default-view.jpg) · [Clearances](log/ui/north-expansion-integration/exclusions-high.jpg)

Deploying this needs the data staged again (`pnpm data`, or `pnpm data:midtown` on an up-to-date data folder) and a fresh `web/dist` build. R16's context hash is now `ee43ccf3` before the tee overlay. A build made from data staged earlier still carries the 317 fallback crowns, and City would now feed them to the species rollout.

Review then found two holes in the waiting row. A followed train heading into R16 ended its trip at the edge, because nothing asked for the row. And the default frame still looked 2 km past the loaded board. City now loads a row for a followed vehicle within 600 m of it, and gives the follow up if the row can no longer arrive. A browser test drives a Gold train across that edge while the row is still loading. For the default frame we tried looking due north, which kept R16's ground out of sight, but Sam preferred the tilted diorama and its margins. The far tip of R16 is simply absent at 20 km until the row loads. [Following a train into R16](log/ui/north-expansion-integration/follow-into-r16.jpg)

### 2026-11-25 — Follow the engines

Following the 29-car Norcross freight put boxcars in the middle of the screen and its three locomotives near the top edge: follow aimed at the average of every drawn car. It now frames the front car in the direction of travel. The surprise was that child order says nothing about car order. MARTA pools meshes by colour and role, the streetcar lists its leading cab last, and the downtown freight keeps one set of poses per track section, so each source now stamps a car's place from the front. Aiming at one car also exposed steps that the average had hidden. As each car left the board or went under a roof, the aim jumped back, by up to 14 m in one frame near Georgia State. A cut car now hands the aim to the cars behind it by the share it has lost. Camera steps were logged per frame in headless Chrome on the timetable at speed 1, before and after. A 90 s downtown freight follow went from 32 steps over 1.5 m (largest 24.9 m) to none, and a 75 s Green Line follow from 12 to 3. Those 3, about 55 m each, happen when a whole train goes into or comes out of a tunnel, and were there before. [Freight, before and after](log/ui/follow-lead/1-freight-before-after.jpg) · [MARTA](log/ui/follow-lead/2-marta-before-after.jpg) · [the freight card](log/ui/follow-lead/3-freight-card.jpg)

### 2026-11-25 — A spike from two correct fixes

Sam saw sharp spikes in the Connector's travel lanes beside a parking deck downtown. One grid node at Civic Center, (375, −1425), draws at 307.0 m NAVD88. The lane floor under it is 294.6 m. Two fixes both work on that node, and each is correct on its own. The 1 m USGS "bare-earth" DEM still carries the West Peachtree deck and station roof, so `northConnectorGround` floors the Connector lanes there. Later, `nodeHeights` applies a second patch that infers covered pavement under seven street decks. That patch was baked against the raw DEM, and its edge tapers back into the raw heights. It is applied after the floor and overwrites it, restoring 93% of the roof-to-floor difference at a node 0.2 m from the lane axis. Thirty nodes are lifted this way, all in the north band, the worst by 12.4 m. The unit test stayed green because it sampled the corrected grid, not the drawn surface. A second lesson came from the measuring itself. The first Low export of 17th Street ran at the first camera after page load and captured a coarse ground form, which made 15 of 20 pier feet look like they floated by up to 1.1 m. Exported after a warm-up camera, the three-site calibration passed on both tiers, byte for byte against its fixture. [Before, close](log/ui/connector-repairs/C2-civic-center-spike-high.jpg) · [Register](connector-repairs.md)

### 2026-11-25 — Who owns a grid node

The Civic Center spike came from two correct fixes applied in the wrong order. The repair makes ownership explicit. The Connector floors now live in one JSON file that both the City loader and the patch generator read. The generator blends its covered pavement over the floored grid, not the raw DEM. Rerun from the cached USGS point cloud, the unchanged generator first reproduced the committed patch byte for byte. After the change, only 39 north-band entries move, and node (375, −1425) drops from 307.0 to 294.5 m. Looking closely turned up a second, smaller defect: a node on the outside of the bend between two floor segments that neither segment reached. It had stood 1.9 m above the Spring/Techwood feeder lanes since the floors were written. The new test samples the drawn surface on both tiers and fails by 10.75 m if the old patch comes back. [Before and after](log/ui/connector-repairs/c-floors/C2-civic-center-spike-high-before-after.jpg)

### 2026-11-26 — Loading R16 without stopping the map

Looking north for the first time froze the page: R16 mounted as one task, about 4.3 s on the Studio and 27 s with the CPU throttled 6×. The cause was a highway landing made of some 2,500 thin ground footprints, 472 of them inside a single 10 m block, tested one by one against every clipped vertex, and then the whole board was cut again. A box test before the plane tests, a per-block cache of neighbours and not splitting faces a footprint cannot touch took most of the work away, and R16's ground buffers fell from 14.2 to 9.4 MB on Low. The rest is slicing: every area now builds in steps, pausing between triangles in the crowded blocks. At 6× on Low the longest task while R16 mounts is 327 to 335 ms, and 55 ms at 1×.

The surprise was on a real phone. The coordinator's iPhone 15 Pro, on the previous release, froze for up to 8.7 s at a time while areas mounted, and its frames cost 37 ms. A fixed 4 ms build share would have left it building a tenth of the time, which the fast Studio hid. Each frame now gives building half of what the rest of that frame cost, between 4 and 24 ms. The trade stays: at 6× the default board fills in about 36 s instead of 21 s, while the longest task after ready falls from 3.1 s to about 1 s. Geometry is byte-identical between the sliced and one-pass builds on all 13 boards. Not yet measured on a phone. [R16 landing, main and sliced](log/ui/area-build-slicing/r16-landing-main-vs-sliced.jpg)

Slicing also turned one instant into many frames, and review caught what that exposes: R16's mount carves the neighbouring Station, which is on screen, long before its new buildings appear. No seam building has a yard today, so nothing was cut, but the first one that did would have shown its hole early. The Station is now drawn as it was until the mount commits, and an abandoned mount puts it back.

### 2026-11-26 — One deck for Sweet Auburn

Sam described the Connector over Auburn and Edgewood as a "broken highway": offset slabs, and a ramp that dipped with the ground and then jumped onto the deck. Both came from drawing the source data too literally. Each mapped way had its own lidar centre-line height and was drawn flat across its width, so lanes on one viaduct met in 0.4–0.8 m steps with barriers between them. The real deck slopes 2–3% from side to side. Fusing ways that run side by side at the same level into one measured surface brought every seam under 5 cm. The ramp problem sat in a 1 m difference between two radii. The board is lowered for Leonard Tate Street within 25 m of the street, and the deck survey looked for freeway top within 24 m of its centre line, ignoring road width. Wide ways slid down into the street cut, one by 8.4 m. The survey now asks whether the road's width reaches a lowered node. Re-run from the cached USGS cloud, the original survey first reproduced its file byte for byte, and the fix added two ways. The new decks first let the ground show through, because the freeway sits on fill beside the opening. A ground yield under each straight run of deck fixed that for about 4,000 extra board triangles, after a first version per lane band had cost 31,000. [Edgewood before and after](log/ui/connector-repairs/a-auburn/A3-edgewood-high-before-after.jpg)

### 2026-11-26 — The skyline bridge, in one piece

The Jackson Street bridge over Freedom Parkway is where people stand to photograph downtown. City drew it as three separate strips: a 9 m road and two 2 m walks with open air between them. The federal bridge inventory describes one 18.9 m deck: a 13.4 m roadway with 2.4 m raised sidewalks on both sides behind a curb. The fix reuses the street-deck model already built for Decatur and MLK over the Connector. Its survey script could only read the old corridor map, so it now also reads the pinned north-corner source and re-bakes just this bridge, from lidar rows that fall from 314.7 m to 312.8 m. All 25 samples across each end row meet the approaching street within a tenth of a millimetre. The photographers' view from the west sidewalk is recorded as a fixed eye camera. [Day and night, before and after](log/ui/connector-repairs/b1-jackson/J1-jackson-high-day-before-after.jpg)

### 2026-11-26 — Two flyovers, one seam, seven metres

The Baker flyovers carry the Connector's northbound and southbound traffic over the main lanes into and out of Baker Street. They cross the line where the downtown board meets the north-corner board. Each board had drawn its own half with its own guess: downtown inferred a deck from clearance, while north-corner put most of it on the ground. At x = 1000 the downtown half stood 7.4 m above the north-corner half. Both halves now read one lidar profile per OSM way (`ramp-decks.json`), sliced at whatever seam each board cuts. They meet within 1 mm. The tread follows the measured surface to within 0.12 m at every 0.25 m sample, clears the main lanes by 8.1–9.1 m, and carries the cars.

What surprised me was the tie. Meeting the drawn terrain at a span end looked like a one-line weight, but a weight blended over a 5 m station follows ground that falls away toward the freeway, and the 38974034 tread sagged 0.555 m. Confining the blend to the last 0.25 m fixed it. Closing the height step also uncovered an old 0.6 m plan gap where every oblique deck crosses a board seam, which the step had been hiding. [Flyovers, before and after](log/ui/connector-repairs/b2-baker/K1-high-before-after.jpg) · [The closed joint](log/ui/connector-repairs/b2-baker/K3-high-before-after.jpg)

### 2026-11-26 — The stack that needed its top floor first

The plan built the Freedom Parkway climb (38974058) before the flyover above it (38970413). That order did not survive the first probe. Where the two cross over the mainline, the flyover was drawn 7.6 m below its lidar level. Lifting the climb to its own measured 305 m would have left 1.0 m between its road and the slab overhead. Both now sit on their measured profiles: 8.75 m clear above the climb and 10.23 m below it, with the mainline under both. The flyover's north-corner half also has to meet the Sweet Auburn survey at the board seam. The two surveys disagreed by 1.4 cm, so the surveyed height now pins the ramp span there. [The stack, before and after](log/ui/connector-repairs/b2-stack/S2-high-before-after.jpg) · [Overview](log/ui/connector-repairs/b2-stack/S1-high-before-after.jpg)

### 2026-11-26 — Ramps the ground was pulling down

The MLK southbound ramps climb about 4 m on their own structure to the MLK Jr. Drive bridge. The City drew them on a board the covered-pavement taper had lowered, so they ran 1–6 m low and hit the bridge's west approach as a 6.7 m wall. They now ride their lidar profiles. Two things the profile alone could not settle:
- **The top end.** It is already drawn by the street-bridge survey, so the ramp tucks 2.5 m under that approach instead of ending at its diagonal edge with a wedge of air. The approach falls across its width, so the ramp has to clear its lowest point (313.11 m), not its centreline. A review caught the first version cutting through the low edge by 8 cm.
- **The fork.** Three ramps split from one deck. Their ribbons start at no width, so for the first few metres each car's own piece has no tread. A probe found cars would have vanished there. They now ride the deck they split from. [The ramp tree, before and after](log/ui/connector-repairs/b2-mlk/M1-high-before-after.jpg) · [The fork](log/ui/connector-repairs/b2-mlk/M2-high-before-after.jpg) · [Onto the approach](log/ui/connector-repairs/b2-mlk/M3-high-before-after.jpg)

### 2026-11-26 — The lane that started in the air

38974038, the flyover from the northbound Connector to Freedom Parkway, was surveyed and drawn correctly, but it started 6.6 m in mid-air. The 8.5 m link before it was drawn on the ground. Raising that link onto its lidar profile closed the gap down the middle and left 2.75 m of the flyover's end still hanging over the drop. OSM adds the flyover's second lane exactly at the joint, which on the ground is only paint. The link deck now widens across its 8.5 m from one lane to two, so the two slabs meet edge to edge. [Before and after](log/ui/connector-repairs/b2-edge/E2-high-before-after.jpg) · [The widening](log/ui/connector-repairs/b2-edge/E3-high-before-after.jpg)

### 2026-11-26 — The boards the slicing missed

The entry above says every area builds in steps. It did not. Only the rows beyond downtown did. A profile of the release candidate found Sweet Auburn still building in one task, about 1.1 s at 6× on the Studio, and the coordinator's iPhone showed 4 to 6 s freezes at the same point in the load. About three quarters of that task was one question asked far too slowly: every bridge parapet asked whether it stood on a Connector lane by testing each lane quad filed in its 64 m cell. A box check first, with identical answers, took the board from about 220 ms to 46 ms at 1× before any slicing. King Memorial and Sweet Auburn now build in steps. So do Brookwood's rail and the North Line, Sweet Auburn's streetcar is built before its board shows, and Connector traffic rejoins on the following frame. The longest task after ready fell from about 1.0 s to between 0.19 and 0.21 s at 6×. Downtown still builds in one task before the page is ready.

The other half of the complaint was patience: the coordinator's iPhone took 104 to 131 s to fill the map. A camera nobody is touching now gives building the whole rest of each frame, up to 50 ms, and drops to 2 ms the moment someone does. On the Studio at 6× the board fills in about 30 s instead of 36, at 26 to 28 frames a second. Giving it twice that bought another two seconds for seven frames a second, so we did not. Watching a train counts as moving the camera, so following one stays smooth. The iPhone has not measured it yet. [Rebuilt areas, before and after](log/ui/loading-follow-up/matched-before-after.jpg): matched frames differ in at most 0.005% of pixels.

The phone's own numbers then pointed at the ground. Its longest slice, 407 to 523 ms, always ended in a ground step, and the Studio showed why: a single triangle on R16 can meet hundreds of footprints, and the build paused only between triangles. It now pauses between footprints inside one, and the distant ground builds in steps too. The longest step across every sliced area fell from 25 ms to 15 ms at 1× on the Studio, with the same geometry. Whether the phone agrees is not yet known.

Review found that "the camera is in use" had been wired one input at a time, and three inputs had been missed: a trackpad orbit, the Q and E keys and the tilt slider all moved the view while builds took their idle share. The frame loop now asks the only question that matters, whether the view moved since the last frame, so no new control can be forgotten. It also found a drag that never ends: leaving City with a finger down left builds thinking the camera was held for the rest of the page. A browser test now moves the camera each way with real input events and leaves mid-drag.

### 2026-11-26 — The bridges that were a park

Capitol Gateway looked like the hardest crossing on the Connector: a knot of raised streets and walks with kinked joints and walks hanging off the edges. The plan was one big asymmetric slab. The lidar said otherwise. The classifier labels the whole lid top as ground, and every street on it sits within 0.1 m of the board the City already draws. OSM tags them `bridge=yes` because the freeway runs underneath. The City believed the tag and built about thirty decks 1–6 m above the lid. Drawing those streets on the lid instead removed 7,000 triangles. It also cleared every Capitol failure the crossing checker had been holding as an accepted limit, 95-point grade breaks and a 6.7 m walk gap among them. [Before and after](log/ui/connector-repairs/d-lid/L1-high-before-after.jpg) · [The joint](log/ui/connector-repairs/d-lid/L2-high-before-after.jpg)


### 2026-11-26 — A long-hood semi in the Model Lab

The Connector carries mostly long-haul sleepers. City drew them as a 19.16 m rigid block: a box cab and a box trailer that together cost 900 triangles. The replacement started as a finish study of a Peterbilt 589-proportioned tractor, with the hood, fenders, lamp pods, sleeper door and paired tandem tyres modelled separately. That study ended uncoupled, so it needed a real trailer. Great Dane and Wabash spec sheets supplied the 53 ft van: 102.4 in wide, 13 ft 6 in tall, a 36 in kingpin setback and landing gear 134.5 in back. Coupled at the study's fifth-wheel position, the rig measures 22.9 m from bumper to rear sill, which is 3.7 m longer than the old block. Placed 4 m ahead of a 4.9 m sedan in the Lab, it reads at that scale.

The surprise was in the winding. Built in the study kit's construction order, 838 of the close rig's 3,147 faces, the new van included, come out inside out. In the single-sided traffic material they would have been holes. Instead of carrying flip flags face by face, the port turns every face away from an interior point. A raycast test from both sides, above, front and rear fails on any back face, and it reported 5,229 when the orientation was deliberately broken. The close form costs 7,662 triangles; the traffic form keeps the silhouette for 1,370, still under the old block's vertex count. Neither needs a new shader program. [¾ front, day and night](log/road-semi/lab-day-night.jpg) · [against a sedan](log/road-semi/lab-side-scale.jpg)

### 2026-11-26 — The long-hood semi joins Connector traffic

Sam's review of the Lab semi came back with "looks really good" and five changes. Drop the van's side skirts, which Sam says are rare. Lower the hood to the 1.9 m the dealer photo shows. Give it full wrap-around fenders. Put the grille slats and mirrors into the far form, since City draws that form even at street level. Light the amber markers at night. The far form grew from 1,370 to 1,624 triangles. On the High tier it replaces the 900-triangle rigid semi; Low draws no semis at all.

Two of the changes were nearly free. The amber lamps are a new branch inside the existing vehicle shader. Its program key doesn't change, so it adds no shader program to a High tier that has two to spare. Varying the van colour needed a value per truck. Rather than add an attribute, it rides on the brake-light float the cars already carry: lamp plus twice a colour index, split apart again in the shader. About one van in seven comes out blue, red or green.

The longer body barely moved the traffic. Over a sped-up morning peak on the Connector, the 08:00 sample averaged 107.38 visible cars against 107.40 with the old semi, and 17:00 averaged 95.64 against 95.79. Semis stayed in view 4.89 of 5 against 4.91. Signal queues already space vehicles by their own lengths, and on this board semis only run on the Connector, which has no signals. One surprise came from the camera: the dev close-up option never really worked below 20 m. The per-frame depth range reset the near plane to 20 m, clipping anything closer. [Connector, day and night](log/road-semi/city-day-night.jpg) · [street-eye](log/road-semi/city-eye.jpg)

### 2026-11-26 — One Model Lab entry per physical model

The Model Lab's vehicle list had grown to 39 entries. Many were the same car in another state, like the coal hopper loaded and empty, or another paint, like a boxcar three times over. Sam asked for one entry per physical model, with the state as a control. Ten families now fold into toggles: Load on the coal hopper, centerbeam and gondola; Load and Containers on the well car; Paint on the boxcar, the XN40, the Charger and the Amfleet coach; and Scheme on the two GE locomotive bodies. The list drops to 27. Every old link still opens: `?v=freightCoalEmpty` becomes `?v=freightCoal&load=empty`, inside the app as well. The rewrite runs before the app reads the URL, so no link in a PR or doc breaks. Toggling rebuilds the model in place and keeps the camera. The well car gained a state it never had, running empty, as a Lab-only colour override that City never passes. [Before and after](log/lab-variants/lab-picker-before-after.jpg) · [Controls](log/lab-variants/lab-variant-controls.jpg)

## 2026-11-26 · A fix that uncovered an old step at Ellis

Release 18's comparison camera `ellis-high` showed Andrew Young International Boulevard ending in mid-air beside the Connector, with a car at the break. A bisect at the exact camera put it on B2, the stacked-ramps repair: A's merge matched release 17, and B2's merge matched release 18. But B2 hadn't moved that street at all. Vertical ray picks in the live City gave release 17 and main identical street heights.

The street had always dropped about 6 m at one node over the Connector cut. Releases 16 and 17 drew the 38970413 flyover 7.6 m too low, right over that node, so the drop was hidden and the street seemed to run into the flyover. B2 put the flyover on its lidar profile and exposed the drop. The cause was a deck-joint rule: an unsurveyed deck carries its far end's height to a joint, except when that far end is a board edge. Then the joint fell back to the ground, here the cut floor. Now such a joint, and the slab's end there, take the joining deck's height. On all 13 boards and both tiers it moves exactly two joints: Andrew Young (+5.9 m) and Ellis Street (+9.4 m), the floating stub the road-kit audit had flagged. B2 also left a real bug of its own on the same camera: the unspanned part of ramp 39169033 drew as a run of its own, 2–5 m above the cut. It now stays a board road. [ellis-high, before and after](log/ui/connector-repairs/ellis-fix/ellis-high-before-after.jpg) · [Ellis Street](log/ui/connector-repairs/ellis-fix/ellis-seam-before-after.jpg)

## 2026-11-26 · The checks leave the Studio

Every pull request had been checked by someone cloning `main` fresh on the Mac Studio, which also has to stay quiet for timed runs. GitHub Actions now runs the release tests, the type check and the web build on each pull request and push to `main`. A run takes about five and a half minutes; one that has to download the map data again spends two and a half of them doing it. The data is cached until the pipeline that makes it changes.

A GPU-less four-core runner found what a Mac hides, one failure at a time. The three tests that drive City in Chrome cannot run there: forced into software WebGL they missed their time limits even on the Studio, so CI skips them and says so. Three board-building tests overran Vitest's five-second default. Then 1,513 tests passed and the run still failed, because Vitest's worker gives its own progress messages 60 seconds and a single test had held the thread for 72. The longest tests now pause between boards. Last, one ground-carving step read 20.0 ms against a limit of 18.6, so the shared runner gets twice the step limits and local runs keep the real ones.

## 2026-11-26 · The far view was holding up the front door

Drawing distant buildings as boxes cut Low's draw calls, and it also made the page take about half a second longer to open at 6× CPU on the Studio. The boxes show only beyond 15 km, yet downtown fitted them and meshed them three times over inside its two boot tasks. They now build once, after colour shows, a few milliseconds a frame. Alternating four runs of each build, the terrain task went from 2,753 ms back to 2,312, the live release's figure to the millisecond, and ready from 6,873 to 6,388 ms.

The price is that the opening view draws its real buildings first and swaps to boxes shortly after: 0.3 s later at full speed, about 5 s later throttled. By day the swap changes 0.35% of pixels. At night it is 1.1%, as some lit-window dots land in different places. The test for the change caught one building, the one downtown draws on its own, that the deferred version had left out; a draw-call count that was two higher than before pointed the same way.

![Day and night, right after ready and once the boxes are built, with changed pixels marked](log/ui/far-boxes-after-ready/swap-day-night.jpg)
### 2026-11-26 — Light on the road ahead

At night every vehicle in City had glowing headlamps and nothing in front of it. Sam wanted the light on the road too, for every vehicle with headlights: cars, the semi, buses, the streetcar, MARTA, freight and the Crescent. One rule shaped the build. Each pool is drawn between two points sampled on the vehicle's own lane or track, never on whatever ground lies below. A car on a viaduct lights the viaduct, and the street underneath stays dark. Where the track ahead runs into a tunnel or a cover, the pool is dropped. All seven kinds of producer write into one shared instanced batch: one draw call and one shader program, on High only. The first render was too timid. At 0.28 intensity, with the fade starting at 250 m, the pools vanished at the default orbit. Quadrupling the intensity and pushing the fade out to 450–1,400 m made them read. Freight was the surprise. Its shared material had no night term at all, so the first freight pool came from a dark locomotive. The lamps now glow through that same material, with no new program. [Before and after, four views](log/headlight-pools/before-after.jpg)

## 2026-11-27 · The tap that sent Brookwood back downtown

After release 19, Brookwood links seemed to work only with `&dev` in the URL, and Sam couldn't find the north board at all. The bundle had no such gate. Release 19's HTML was byte-identical with and without the flag, and a fresh headless Chrome reached Brookwood and Midtown from plain links on High and Low, even with the CPU throttled 4×. The `&dev` correlation was a coincidence. The trigger turned out to be a single tap. A link to a row that hasn't loaded yet parks the camera at the nearest loaded edge, and when the row mounts it moves the camera there. But City's gesture handler took any pointerdown on the canvas, even a press with no movement, as the viewer taking the camera, so it dropped the link's target. One tap three seconds in, whether to inspect a train or to focus the page, left the view on a "Downtown" close-up for good. That's the exact symptom. A press now gives the target up only once it travels past the 6 px picking slop. Wheel and pinch zoom still take the camera at once. A browser test holds the station row's data back, taps, then lets it through. With the fix reverted, the camera ends 3,754 m short. Panning was never gated, just slow up close: from Midtown at a 420 m orbit, each drag moves about 91 m, so Brookwood takes about 25 drags and R16 about 38. [Before and after](log/brookwood-link-tap/brookwood-link-tap-before-after.png) · [Midtown link](log/brookwood-link-tap/midtown-link-tap-after.png) · [Panned into R16](log/brookwood-link-tap/pan-north-r16.png)

A second cause came from the coordinator's Air, where links failed with no input at all, `&dev` included. Auto's step-down to Low rebuilds City "where it was". While a far row loads, though, "where it was" is the downtown edge the camera waits at, and the rebuild reopened there for good. At 10× CPU on production, Auto stepped down at about 45 s, every row through the Brookwood station loaded, and the view was still on Downtown at 180 s. The rebuild now keeps the link's pending destination, and the same run reaches Brookwood at 105 s. The second test forces the step-down with dev's `?slowfps` while the station row is held. With the fix reverted, it ends the same 3,754 m short. [Step-down, before and after](log/brookwood-link-tap/stepdown-before-after.png)

### 2026-11-27 · Long Haul on the dial

Long Haul 103.9 adds three Axle & Pine instrumentals to the radio, 6 minutes 15 seconds from a driving shuffle through country soul to a Western swing waltz. That brings the dial to five stations and 17 tracks. Long Haul is a listener preset at every hour. The four scene-clock defaults still cover the full day.

Stacking the frequency under the station name leaves room for all five on the same recessed control as Map and Models. At 320 CSS pixels the narrowest segment still measured 45 pixels wide, with all five names visible in one row. [Phone](log/ui/long-haul/390.jpg) · [Desktop](log/ui/long-haul/1280.jpg).

### 2026-11-27 · Two records on Long Haul

The two-minute “Somebody Owes Me a Dance” joins the station’s three-track shuffle. The electric shuffles share the *Sunday Shoes* sleeve, while the fingerpicked “Porch Light” gets a moth against a lit screen door. We kept the original performances of both returning tracks and changed their MP3 tags. The radio now passes each record’s album title through to the system player. [Listening room](log/ui/long-haul/records.jpg).

The acoustic single now has its own artist, Nell Tiller. Her painted guitar-and-chair sleeve carries the same credit as the radio and the MP3 tags. The 135-second performance is identical frame for frame. The revised *Sunday Shoes* photograph shows the boot resting on a level stacked heel.

### 2026-11-27 · When MARTA's timetable runs out

MARTA's published GTFS ends on Friday 11 December, and nothing newer existed when we checked on 26 November. Until now, a clock set past that date would have shown an empty city with the corner still reading "Timetable". Each day past the end now repeats the same weekday of the last full published week, 5 to 11 December. It uses `calendar.txt` alone, so the three holiday-only services and the Thanksgiving removals don't repeat. Every repeated trip is `inferred`, never `scheduled`. Its card reads "Inferred from MARTA's last published timetable (ended Dec 11)", and the corner reads Inferred with a hollow amber dot.

The boundary took the most care. GTFS service days run past midnight, and Friday's last Red Line trip ends at 26:11, which is 02:11 on Saturday the 12th. Until then the corner still says Timetable and those trips are still scheduled. A sweep over every minute from 20:00 on the 11th to 08:00 on the 12th never finds an inferred trip while the corner could read Timetable. Inside the feed, the new engine matched the old one exactly at 921 instants, 15,978 trains in all. One surprise: three City consumers asked for `'scheduled'` by name, the platform berthing, the streetcar's place in road traffic and the Crescent at Brookwood. With nothing else changed, on 12 December they would have quietly stopped working. [Card and corner, past and inside the feed](log/ui/marta-expiry/card-corner.jpg) · [Streetcar in City, Dec 15](log/ui/marta-expiry/city-streetcar-dec15.jpg)

### 2026-11-27 — Night windows ride the wall draw

At 22:00 City's High tier drew 629 times, one under its ceiling. Most of the jump from day (439)
came from one place, the landmark batcher. By day it merges a cell's skins into one draw, because
lit panes look like the wall then. At night every landmark's light colour becomes its own draw. On
High at 22:00 that took landmark batches from about 54 draws to 193.

The fix puts those lights inside the wall draw. Generic buildings already shared one facade shader
that hashes its own window cells. Landmark batches now draw with that same program, with the
procedural windows switched off and a small table added: which vertex ranges glow and with what
light, found by `gl_VertexID`. That costs nothing per vertex and adds no program.
- High night: 629 → 486 calls.
- Low night: 523 → 380.
- Day, triangles, geometry and programs: unchanged.

What surprised me was how much a pixel diff needs a noise floor. Diffed raw, every High frame
changed 2–5% of its pixels. The animated film grain did all of that. With grain off, night frames
differ from main by at most 0.21% of pixels. Main against itself differs by the same amount on
the six frames I checked. Skins keep choosing their lit panes when they build them. Re-picking them in the
shader would have lit different windows on every approved landmark.
[docs/perf.md views](log/facade-night/sheet-views.jpg) · [12 landmarks](log/facade-night/sheet-landmarks.jpg) · [design note](facade-night.md)

### 2026-11-24 · Drawing through the aquarium signs

Three.js draws a transparent, double-sided mesh twice to put its back faces behind its front faces. On the phone tier, the four Georgia Aquarium sign meshes each lost a draw with identical pixels in two opposite close views, by day and at night. The same comparison supported one pass for the 1180 Peachtree veil, Hilton flood, College Football Hall of Fame sign, Coda gallery and streetcar panes. The World of Coca-Cola bottle enclosure showed why the default exists. One pass changed the tint across the bottle in daylight. Both its frost and the etched sign keep two passes. [Day and night comparisons](log/perf/single-pass/day-night.jpg)

### 2026-11-27 · The one pane that needed both passes

Single-pass drawing saved 11 night draw calls at the default view, and the first checks, all from ordinary orbits, showed nothing but render noise. A second reviewer pointed at one camera we had not tried: the Coda gallery from above, where its glass roof and a side wall cover the same pixels. There one pass drew the glass about 16 levels lighter, against about 3 levels of noise between two identical runs. The gallery keeps its two passes. The 1180 Peachtree veil and the streetcar shelters stayed within noise from overhead. [Coda from above](log/perf/single-pass/coda-overhead.jpg)

**2026-11-23 — Paving the gap behind the kerb.** The green strip at Robinson College's doors wasn't a missing lawn. The board's base fill shows wherever a building line sits more than 2.5 m beyond the kerb, because downtown's landuse polygons had no ground colour. Painting commercial and retail landuse as sidewalk concrete underneath every mapped lawn turns Peachtree Center's verges into pavement with one line of colour and no new texture. The surprise was that Robinson's own frontage sits on Georgia State's university polygon. Campus land therefore became a second switch, held for Sam, because it also paves real campus lawns OpenStreetMap never drew. [Comparisons](log/ui/landuse-paving/README.md)

### 2026-11-27 — The paving that was never painted

The strip meant to end the green ground at the Robinson College doors had passed its tests and never drawn. It checked for the Empire Building in the list of buildings handed to the ground map, and City's own skin for that building had already taken it off the list. The test fixtures never ran a skin, so they could not see it. Gating the strip on the board's bounds paints it, and the new test passes City's state: no building at all. The lesson: after a landmark replaces a footprint, nothing downstream can use that footprint as a flag. [Before and after](log/ui/landuse-paving/frontage-fix.jpg)

### 2026-11-24 — Shade for the café

Sifly Piazza's café sits in a gridded grove, but City had no trees there. A first try put eight 9 m trees among the tables, as the photographs show them. From Sam's usual 260 m orbit, their crowns covered the tables and umbrellas that had just been moved into the open so he could find them. Six smaller trees around the table block keep the café readable and still give it shade. They are generic low-poly crowns like the rest of City, set on the piazza as a landmark planting. [Grove at 260 m](log/ui/arts-campus/grove-orbit.jpg).

### 2026-11-24 — Piedmont Park after dark

City drew Piedmont Park's 1926 bathhouse as a generic two-storey block, with no pool and nothing lit in the park at night. Greystone now has granite walls, pale shingle roofs, a taller centre pavilion with an arched entry, and long one-storey wings. Its pool is a lap pool plus a free-form lagoon, traced from a leaf-off aerial, with butterfly pergolas and twin-globe lamps on the deck. 244 lamps now line the park's promenades and long footways, each with a pool of light about half as strong as a street lamp's, so the park reads as a few dim paths in the dark rather than a lit lot. The surprise was how far the park runs past the board: the Meadow, the Legacy Fountain and the dog parks all sit about 90 m east of its edge. The whole pass costs two or three draws and 8k triangles, with no new shader programs. [From 900 m](log/ui/piedmont-details/ov.jpg).

### 2026-11-24 — The park's oldest building

Dockside, the 1910 rest house by the 12th Street gate, had been a plain generic block. Street View and a 2015 photograph give it back its red brick, seven-arched west loggia, cream cornice and balustrade, and a low slate roof. The lake porch is on the side facing the Dock. The research also moved one item: the Active Oval's picnic shelters stand at the loop's east edge, not the west, which is where OSM has them. The Peace Monument now stands inside the 14th Street gate, as a dark bronze group on a pale stepped pedestal, with its front to the gate. The lakeside benches now show on phones too. [Dockside before and after](log/ui/piedmont-details/pass2-ds.jpg).

**2026-11-24 — T Deck at Five Points.** Georgia State's T Deck had been a flat 18 m block. The lidar puts its top deck at 25.1 m, with a ramp along the east side and an open light well about 12 × 42 m running down to grade. The skin draws the well as a real hole cut through the roof, with the walls lining it, rather than a dark patch, so the deck reads as a parking structure from above. [Captures](log/ui/t-deck/README.md)

### 2026-11-27 — Lamps stop at the park fence

Review found this after the first batch of building skins landed. Piedmont Park's lamp paths were chosen by their middle vertex, so one path was in or out depending on which way it had been drawn, about 95 m of lit path lay outside the park and about 102 m inside it stayed dark. Paths are now split exactly where they cross the edge. Splitting them exposed a quieter coupling: park and street lamps drew random offsets from one generator, so any change to the park paths nudged street lamps across the board. The park lamps now have their own. The same review asked for the 1180 Peachtree crown glass to go back to two drawing passes. Measuring that showed it needs one more shader program than one pass, in a budget already inside its reserve, so it waits for a decision.

### 2026-11-24 · Lilli Midtown on a skin budget

Lilli Midtown is a slender glass tower on a third of an acre. The lidar puts its roof at 78 m with an amenity level rising to 86–89 m, so the map's 86.4 m guess was close but flat. This was the first skin built to the new per-skin triangle budget from the start: the low tier draws the curtain wall in double-width panes, which reads the same at the board camera, and the high tier keeps the photographed 3 m module. [Day, night and close views](log/ui/lilli-midtown/README.md)

**2026-11-24 — The Renaissance Midtown.** Here the map and the lidar agree, with a 64 m roof and plant to 66.5 m, so the work was the facade. Street View shows a tan precast slab with punched windows and a recessed glass slot down the West Peachtree end, sitting on a dark podium. The slot gets its own lit rooms, so at night it reads as a thin vertical line on the narrow end. [Captures and references](log/ui/renaissance-midtown/README.md)

### 2026-11-24 · Piedmont House breaks up the pale cluster

Around Vireo and the park edge, City drew six or seven near-identical pale boxes. Piedmont House now reads differently: Street View shows blue glass on a fine white grid over a cream precast base. The lidar puts its roof at 77 m, against an estimated 72.6 m. Its outline crosses a board seam 5 m from the south face. Drawing each clip separately would have doubled the corner piers at the seam, so the upper row builds the whole tower and the lower row only claims its sliver. [Before and after](log/ui/piedmont-house/day-before-after.jpg) · [night](log/ui/piedmont-house/night-before-after.jpg)

### 2026-11-24 · Ansley Above the Park, an older slab in the pale cluster

Ansley Above the Park is the only mid-century building among the glass towers at the park edge. It is a white slab whose blue-glass elevator strip rises past its roof, above a semicircular porte-cochère with a blue fascia. The lidar puts it at 43 m, not the estimated 52.8 m. A first cut came in at 2,444 triangles with a quad per punched window. A window band per floor behind a white pier per bay looks the same at City distance and brought it to about 2,100. [Before and after](log/ui/ansley-above-the-park/day-before-after.jpg) · [four sides](log/ui/ansley-above-the-park/four-sides.jpg)

### 2026-11-24 · Trace Midtown, the third block on the corridor

Trace is an E-shaped, 11-storey residential block wrapped around two courtyard decks. Its mapped outline was the hardest yet: a single 110-edge ring that threads in and out of both courtyards. The lidar settled the heights at about 39.5 m for the block and 11.5 m for the decks. To stay under the per-skin budget, the low tier groups the windows two floors at a time and leaves the short jogs plain, so the whole skin adds under a thousand triangles at low. It's the first skin checked with the shared four-side sheet. [Views and four-side sheet](log/ui/trace-midtown/README.md)

**2026-11-24 — Centergy One's trellis crown.** The tower's crown is an open white sunshade trellis that the lidar catches as a thin layer 5 m over the roof. The first draft cantilevered it 1.5 m and stood its posts short of the slats. The new footprint check flagged it as 3 m outside the outline, and the detachment check would have flagged it as floating. Pulling the overhang in to 0.9 m and running the posts up into the slats cleared both, and it still reads as a cantilever at 400 m. [Captures and references](log/ui/centergy-one/README.md)

### 2026-11-24 · Circa 730, stripes against the grid

Circa 730 is a 1960s office slab that the generic builder drew as one more pale grid among taller pale grids. Its identity is contrast. City draws dark continuous ribbon windows between bright white precast bands, solid white ends with a single glazed slot, and a recessed glass lobby. The lidar put it at 44 m with a 49 m core. Taller neighbours hide both long faces from due north and south, so its review views look from the west-south-west. [Before/after, views and four-side sheet](log/ui/circa-730/README.md)

### 2026-11-24 · Rambler, from a topping-out photo

Rambler Atlanta opened in August 2025 on a lot that was empty in the 2019 lidar, so its height comes from the 19 reported floors, about 61 m. The identifying features come from a September 2024 topping-out photo and the architect's rendering: a dark warm-grey shaft over a white base, with white balcony ladders up the narrow Peachtree end and the long south face. The first build drew a quad per window and came to 3,080 triangles. Redrawn as a dark window box crossed by piers and floor bands (rows plus columns, not rows times columns), with lit rooms grouped two windows wide, it costs 840 triangles and looks the same at 400 m. [Before and after](log/ui/rambler-atlanta/compare.jpg)

**2026-11-24 — The Hampton Inn's frame.** At City range the hotel's identity is a dark-bronze frame that climbs its glazed corner at West Peachtree and 15th and arches over the 20th-floor terrace. In the first build the frame went on the wrong corner, because 15th Street is on the north side when +z runs south. The facades also floated past the outline's chamfered ends. Building the frame on the chamfer segment itself, and laying the facades on the ring's own segments, fixed both, and the shared footprint and detachment checks now pass. [Captures](log/ui/hampton-inn-midtown/README.md)

## 2026-11-27 · Nothing loaded yet, drawn in white

Sam's rule for streaming is "never an empty square". Open a link to Midtown and, until now, the board around downtown stayed bare table while each area loaded. Now every area that hasn't loaded draws as the white study model City already opens with: white masses with ink, on one plain paper ground. When an area mounts, its white dissolves into colour.

The masses aren't guessed. A bake mounts the whole board in Node, as the page does, and keeps each area's own far form: the far-board boxes of its generic buildings and houses, plus a box stack per landmark part, glass included. So each white mass stands where its coloured building lands. In 5 seconds it writes 7,371 masses for 12 areas and 17.3 km², in a 227 KiB gzipped file (13 KiB per km²). A coverage check found 4,588 of 4,601 sizeable footprints covered. The 13 misses are the few buildings City builds outside the area builders, such as Ebenezer and The Brookwood.

The first version spent a shader program on a flat-shaded white with an alpha marker for the night ink. High is at 94 of 100 programs, so that version didn't survive. Giving the masses real normals let them draw on the plain Lambert program the mosaic's plinth already compiles, for 0 new programs on both tiers and 2.9 MB of Low geometry (1.4 MB without normals). The night ink moved into the ink pass instead. Where a line's nearest surface lies inside an area still drawn white, the line turns cream. That surface comes from the depth buffer and is tested against at most 16 rectangles, only after dark.

The dissolve uses no blending. The index is shuffled, so shrinking one draw range takes the masses away one at a time, then the paper ground, then the skirt. On phones that is a stipple at zero shader cost. It runs for the opening's second with the opening's easing. A small polygon offset keeps the white in front of the arriving colour until each piece leaves, and nothing pops because every mass that remains sits on its building.

Two bugs hid in the bake. The first full-board bake never finished. My ring cap raised its tolerance only when a pass shrank the ring, and one footprint never shrank. The review then built a ring that defeats any tolerance, so the cap now falls back to the hull and then the rectangle. The second was quieter: Midtown's white towers were all podiums. Each tower's upper bands start where the band below ends, so the "drop anything floating" rule, meant for skybridges, threw them away. That came to 305 parts. They now stay when they rest on their own landmark, and the bake fails if any landmark stops short of its top.

![Midtown link at 6× CPU: the white still, downtown in colour, Midtown still white, then loaded](log/white-placeholder/01-midtown-opening.jpg)

### 2026-11-27 — A slice with nothing in it

Two small faults from review, and only one needed code. On Centergy One, one post of the white roof trellis touched neither the parapet nor the frame it was meant to carry; each post now has a foot and an arm. The other was a 5 m slice of Piedmont House that went missing while only the southern of its two board rows had loaded. By the end of the day the white stand-in (#726) was covering it. I built a fix anyway and measured it: it cost a draw call, and while the southern row was still white its mass showed as a thin strip through the tower's corner, so it was dropped. The 1180 Peachtree crown glass stays a single drawing pass: the second pass costs a shader program the budget does not have.

![Centergy One's middle post, before and after](log/ui/group2-fixes/centergy-post.jpg)

![The corner strip the dropped slice fix would have shown](log/ui/group2-fixes/strip-central-white.jpg)

### 2026-11-27 — Release 20, packaged

Twenty building PRs, a streaming look and live-train smoothing in one release. High's night view draws 481 calls against release 19's 629, because lit windows now ride the wall draw. The download got smaller even with 6.1 MB of new radio tracks on the host: the 1.9 MB (phones) and 4.0 MB (desktop) ground bake every visitor fetched is gone, and the white stand-in that replaces blank squares costs 0.23 MB. The bill is memory, about 3.4 MB more geometry, which leaves phones 1.5 MB before their reserve. The surprise in the frame comparison was the north end of the board: the one row that loads only when you look at it now shows as a stand-in, white by day and a flat blue strip at night.

![The default night view, release 19 against release 20, changed pixels in magenta](log/release-20/default-night.jpg)

**2026-11-24 — The other half of Centergy.** Reviewing Centergy One turned up a pale generic block flush against its east wall. It is the complex's glass curtain-wall wing, a separate unnamed footprint. Skinned in green-grey glass with a bright band at every floor, it sits beside the brick tower and its trellis the way Smallwood's aerial shows them. The wing has no crown, so hue and band contrast are what make it read. Rendered, its glass is S21 against S6 for the generic glass in the same frame. Review caught a geometry slip: the floor bands sat on the bounding box, so the south face ran 0.32 m inside the 23 m block next door and missed the true north and east walls by up to 0.56 m. They now follow the mapped edges and start above the neighbour's roof. [Captures](log/ui/centergy-wing/README.md)

### 2026-11-24 · Loews, second pass: a dark band from the photo

The audit rated Loews borderline: a plain framed-glass tower among others. My first instinct was to tint its glass aqua. Sampling the 2019 photograph showed the real glass is the same pale blue-grey as everything around it (hue 208, S 17%), so the tint would have been invented. What the photo does show is a dark band: the hotel residences' balconies cross the top dozen floors at V 25%, over the pale shaft. The rework draws that band as a shaded recess behind white slab edges, plus the sawtooth bay windows on the west face. It keeps the photo's glass colour. [Before and after from 11th and Peachtree](log/ui/loews-atlanta/rework-before-after.jpg)

### 2026-11-24 · A phantom tower behind the Westin

From the default City camera, a 78.7 m block stood behind the Westin. Overture had given that height to a parking deck. The 2019 lidar is flat at 27.7 m across the whole outline, and OSM maps the same footprint as a multi-storey deck. The skin draws the deck at its real height, with ribbed spandrels and louvred screens, in under 400 triangles. It is the cheapest correction of the night, and possibly the most visible. [Before/after from the default camera](log/ui/aym-deck/README.md)

### 2026-11-24 — Courtland Grand's two towers

The Courtland Grand hotel was one 41 m generic block. A 10 m grid of 2019 lidar
returns showed what was really there: a 31 m slab along Ellis Street, a 29 m
tower rising to 34 m on the north side, and an 11 m podium between them that holds
the glass-roofed courtyard pool. City now draws the 1960s slab's cream scalloped
balconies, which are its signature in photos, and the 1998 north tower's blue glass
bands. My first version drew the north tower as a rectangle, which spilled 8 m
past the mapped outline where the north edge steps in. A footprint test caught it
before any screenshot did.
[Before and after](log/ui/courtland-grand/compare-s.jpg) · [notes](courtland-grand.md)

### 2026-11-24 · 715 Peachtree, the white cube that isn't generic

A white 10-storey egg-crate office cube looks, at 500 m, almost exactly like the generic beige grid it replaces, so this skin leans on the differences the photographs show. The frame is a step brighter white, each window is a deep dark reveal rather than a pale pane, there's a penthouse block on the roof (the lidar's 44–45 m), and a warm wood-clad retail base faces Peachtree. [Before/after, views and four-side sheet](log/ui/715-peachtree/README.md)

### 2026-11-24 · The Mitchell at Centennial Yards

The Mitchell opened in September 2025, six years after the lidar flight, so for once the lidar had nothing to say: the lot was empty in 2019. Its 19 storeys are reported, and Overture's 62.7 m fits them. April 2026 Street View from Mitchell Street put the slab on the Elliott Street side over a charcoal brick podium. The block that filled the whole lot is now a slender tower with a garage base. [Before/after](log/ui/the-mitchell/README.md)

### 2026-11-24 · Tower Square stands on its piloti

The audit said Tower Square had strong piers but a generic flat top and no base. The Commons photographs show both features plainly. The shaft's window banks rest on a ring of splayed concrete columns over a recessed glass lobby, and the window rows stop under a blank crown band about three floors deep. Both are cheap in geometry: three quads per column, and one band per face. [Piloti](log/ui/midtown-skyline/tower-square-piloti.jpg) · [Before and after](log/ui/midtown-skyline/tower-square-cmp-north.jpg)

### 2026-11-24 · The Olympia Building: a sign, not a tower

The generic builder drew the Olympia Building at Five Points as a 27.5 m block. The 2019 lidar says the building is about 10.5 m, two stone storeys and a set-back glass floor; the 27 m return is only the famous rooftop sign over the west corner. The skin brings the building down to its real height and keeps the sign as a disc and message board on a mast. Sam's review on 2026-11-27 found the blank sign read as unfinished, so it now carries a generic ad: a cream headline bar and yellow and orange panels on a blue disc, over a yellow board with a blue copy bar. No words, logos or real brand. At night the sign is floodlit in its own colours. The surprise was the budget: the shared lamp material adds one uniform warm white, which would have washed the blocks to a blank glow, and a second night mesh would have pushed High night draws past the 630 cap. So the sign and the office windows share one night-only additive overlay with the same material as City Hall's uplights. The building lost its lamp mesh, so the sign's colour costs no draw beyond what the blank version did. It's the first downtown skin on this list, so it mounts in `city.ts` and joins the batcher's listed array. [Before/after, views and four-side sheet](log/ui/olympia-building/README.md)



### 2026-11-27 — A skylight that looked like a bug

The Courtland Grand's glass courtyard roof was lit as one 38 by 28 m sheet. Next to windows a few metres wide it read as a rendering fault, a blank cream rectangle in the middle of the block. It now lights about half of an 8 by 5 grid of panes with dark ribs between. The first attempt laid the panes on top of the roof, and by day each one left a small shadow mark and the old rim disappeared. The fix was to tile lit and unlit glass in one flat layer in one colour, so by day no more than one pixel in 100,000 differs visibly from before.

![The courtyard roof at night, one sheet against panes](log/ui/courtland-grand/skylight-night.jpg)

## 2026-11-27 · Release 20's day fps and a loop that added zero

Release 20 moved landmark night windows into the wall draw, and nights got 143 calls cheaper on High. On the Galaxy A16, though, days got about 9% slower: 46 fps fell to 42 at 14:00, with the median frame unchanged at 22.2 ms, so more frames were slipping to the next vsync. The suspect was the facade shader, now running on landmark batches in daylight. A per-draw capture put a number on it: at Low's default view, up to 346k of 1.68M triangles drew through the facade program, almost all in the far versions, which share the material. Each of those vertices ran a 16-step glow loop and wrote 11 floats of varyings, and by day all of it added exactly zero.

The fix swaps materials, not shaders. Each lit-wall group keeps a twin cloned before the facade hook goes on: release 19's day material, on a program that already exists. Every frame `sync()` already computes each run's glow. While all of them are exactly zero, it puts the twin on the full draw and the far draw. Calls, programs, triangles and geometry stay the same at every tier and clock.

What surprised me was the first night test: 81 programs instead of 80. Diffing the two programs' cache keys found a single field, `numClippingPlanes`, 4 against 0. City clips whatever material a mesh holds when it mounts, so the twin that wasn't attached then had never been clipped. The swap now carries the clipping across. Desktop can't show the win, even at 6x CPU, because the cost is GPU vertex work. The A16 run decides it, and until it reports, this is the suspected cause, not a proven win.

![Main, fix and diff ×4 on matched frames](log/day-fps-r21/sheet-main-fix-diff.jpg)

### 2026-11-24 — One Midtown Plaza joins its sister

One Midtown Plaza now shares Two Midtown's builder: ribbon glass with maroon
floor bands, a red granite base and joint shafts, at its own lidar roofs (55.5 m
slab, 49.8 m rounded part). The first glass colour, a base at S 29%, rendered
at S 47% on the sunlit face, because the grade and the low winter sun saturate
blue glass. It now sits at a near-neutral `#8c9bab`, which renders at S 28%.
[Before and after](log/ui/one-midtown-plaza/compare-day.jpg) · [notes](one-midtown-plaza.md)

### 2026-11-24 · City Heights, brick and white balconies

City Heights is an 18-storey 1980 condominium tower east of downtown. It is mapped at 78.4 m, but the 2019 lidar puts its roof at 55 m, which matches 18 storeys. The listing photos show a red-brown brick shaft. Its stepped corners carry stacked white balconies, and white end walls and a white crown with a small pediment sit beside them. It is the first brick tower among my skins. A pane per window put it over the triangle ceiling, so each floor became one window band behind brick piers. [Before and after](log/ui/city-heights/day-before-after.jpg) · [four sides](log/ui/city-heights/four-sides.jpg)

### 2026-11-24 · Mira at Midtown Union: a garage you can recognise

Mira is one of the few Midtown towers you know first by its car park. Its eight garage levels on Spring Street are wrapped in a faceted screen of light and mid-grey panels laid in big chevrons, with yellow slots. The rental slab above it wears a white concrete frame of two-storey cells. The 2019 lidar shows only a surface lot here, so the height is an argument between sources. Midtown Alliance says 26 storeys, OSM says 18 levels, and the mapped part says 64.8 m. Reading OSM's 18 as the residential floors above a nine-level garage reconciles them, and the May 2025 Street View agrees, so City now draws the slab at about 82 m (inferred), 17 m taller than before.

The chevrons are sloped quads: one rising stripe per 7 m of face on the lower half and a falling one above it. The whole skin is 1,197 triangles on two tiles. The first render turned the slab into a dark glass box, because the recess colour I picked by eye rendered at V 23. Lifting it to a mid grey helped the shaded faces. The sunny south face still read navy, which looked like a bug. Shadow-map acne from the frame standing proud and inward-facing walls were both possible, and a raycast test ruled out the walls. A throwaway bright-red recess settled it in one render: the colour was arriving, and the face is simply in the shadow of the tower to its south-east at 11:30.

[Before and after](log/ui/mira-midtown-union/compare.jpg)

### 2026-11-24 · Renaissance Lofts, grey-white again

Renaissance Lofts on Ralph McGill is a 1974 office slab that became lofts for the 1996 Olympics. City drew it as a generic glass box. The lidar puts the roof at 57.8 m, with a penthouse to 63.4 m. The photographs supply the rest: grey-white paint, deep piers framing ribbon windows, and a dark base. [Before/after](log/ui/renaissance-lofts/README.md)

### 2026-11-24 · Bethel Towers, plain brick on Auburn

Bethel Towers, the 13-storey apartment slab behind Big Bethel AME Church, was a pale 63 m box. The 2019 lidar puts its roof at 47 m, with a brick mechanical box 5 m higher on the west end. A 2019 Commons photograph shows a slab with no tricks: orange-red brick, a regular grid of punched windows, a thin concrete parapet. So that is what it is now, plain and honest. The garage and shops in front, on Auburn Avenue, are mapped as their own polygon, and a 1979 HABS photograph shows them: a concrete frame with shopfronts, a garage portal and a slotted parapet. They became a second, 190-triangle mass at the lidar's 4.7 m deck and 7 m frontage. Sweet Auburn sits outside the square-board footprint audit, so I ran the audit on its board by hand, and it came back clean. [Before and after](log/ui/bethel-towers/day-before-after.jpg) · [four sides](log/ui/bethel-towers/bethel-towers-four-sides.jpg)

### 2026-11-24 · The Barclay in brick

Next to the newly skinned downtown landmarks, the Barclay Hotel on Luckie Street still stood out as a generic grey box. The lidar splits its rotated rectangle into a 36.4 m tower and a 12.9 m front block. Street View from three sides gives the rust-red brick, buff base and cream balcony bands. The hotel-name blade sign stays out under the no-logos rule. [Before/after](log/ui/barclay-hotel/README.md)

### 2026-11-24 · Capital City Club

This was the first of the downtown generics Sam flagged next to the skinned landmarks. The 1911 club was a 33.6 m grey box. Lidar puts its brick block at 23 m, with a taller rear range and a one-storey terrace. It is now tan brick with stone trim, a balustraded cornice, and its deep porch of paired columns along John Portman Boulevard. Most City views barely see it between its tall neighbours. It mattered anyway: the grey box had read as an unfinished hole beside the Marquis towers. [Before and after](log/ui/capital-city-club/before-after.jpg)

### 2026-11-24 · Elevance Health Technology Center: silver below, blue above

I first planned Elevance as three blues of faceted glass. The award photographs told a different story: the angular folds belong to a pale silver fin screen wrapping the parking floors over a glass lobby, and the tower above is plain blue banded glass stepping back in tiers. That material change is what separates it from its curtain-walled neighbours. The lidar lifted the mapped 54 m "podium" to 70 m wings. The 16th-floor sky bridge to 712 West Peachtree waits: it reaches 12 m past the footprint, and the new skin audit has no way yet to allow one part to do that. [Before/after, views and four-side sheet](log/ui/elevance-tech/README.md)

### 2026-11-24 · Azure on the Park: blue, and balconies where they really are

The recognition audit rated Azure BORDERLINE because its glass matched every tower around it. The first skin had desaturated the glass to keep shaded faces from going navy, and in doing so it erased the building's colour. Two photos, one from 11th Street and one from the Piedmont House roof, both show Azure as plainly bluer than its neighbours, with balconies stacked at the corners rather than mid-face. The rework puts the blue back as far as the glass rule allows (sunlit S 29 at V 65, against a cap of 30) and moves the balcony stacks to the corners, where they wrap the tower. A slab nosing on the low tier keeps the corners legible on phones for about 470 more triangles (405 to 877; high falls from 4,827 to 4,251 with fewer stacks). The shaded faces are now the shader's job: Sam's glass shade floor (#631) keeps shaded glass from dropping below 0.45 of its own colour, so the base colour only has to pass in sun. Requires a web rebuild only.

[Before and after](log/ui/azure-on-the-park/strengthen-compare.jpg)

### 2026-11-24 · International Garage, buff bands and open slots

The parking deck at International Boulevard and Peachtree Center Avenue had been a generic white office box with punched windows. The lidar agreed with its height (top deck p50 19.0 m, plus a 22 m lift core), so the fix was all character. Street View from March 2025 shows buff precast spandrels running round the building over deep open slots, with dark steel columns and ceiling lights inside and shops at the corner. The first render had black teeth along every slot on one face. I suspected the ink pass, but disabling ink, ambient occlusion and shadows each left them in place. The cause was z-fighting: the slot interior sat exactly in the plane of the wall behind it. Moving the layers 4–20 cm apart cleared it. A shop storey and five levels cost about 590 triangles, with no change to geometry memory. [Before and after](log/ui/international-garage/compare.jpg) · [day and night](log/ui/international-garage/daynight.jpg) · [close](log/ui/international-garage/close.jpg) · [four sides](log/ui/international-garage/international-garage-four-sides.jpg)

### 2026-11-24 · 55 Allen Plaza, fifteen metres down

An unnamed 72.6 m "commercial" box on Ivan Allen Jr Boulevard turned out to be 55 Allen Plaza, a 14-storey office tower from 2007. The lidar roof is 57.6 m. Street View supplied the blue curtain wall and the silver sunshade louvre at every floor line. Those louvres are what set it apart from the glass boxes around it. [Before/after](log/ui/allen-plaza-55/README.md)

### 2026-11-24 · The Hub at Peachtree Center: a roof you see from the sky

Downtown's generic boxes now stand out next to the skinned landmarks, so the next pass takes the named ones first. The Hub is the old Peachtree Center mall, a 30 m block wedged between two 115 m towers. From City's usual viewpoints you see almost nothing of its walls, but you look straight down on its roof, and the 2019 renovation painted that roof in sweeping white and pale-blue waves. Those waves, the mural on Peachtree Center Avenue and the glass atrium facing the plaza are the whole skin: 514 triangles. The lidar check matters downtown because parking polygons have twice hidden phantom towers. This one was clean, with a flat roof at 29.9 m against a mapped 32.6 m. Requires a web rebuild only.

[Before and after](log/ui/hub-peachtree-center/compare.jpg)

### 2026-11-24 · A phantom tower beside the Connector

Next to The Landmark on Piedmont Avenue stood a 68 m grey glass tower that doesn't exist. Overture had copied The Landmark's own height onto the parking polygon that wraps the tower's south-east corner. The two outlines share walls but overlap by 0.0 m². The 2019 lidar puts the polygon's top at p50 3.0 m above the surrounding ground, and Street View (March 2025 and December 2024) shows what is there: one covered level of weathered board-formed concrete under an open lot. The lot is level with Piedmont behind a black picket fence. On the Connector side the ground falls away and exposes a wall of mesh-screened bays. The lot had to sit 0.1-0.4 m above the lidar plate, because the rendered terrain at the Piedmont corners runs that much higher and grass showed through the asphalt. The first cars were the shared parked-sedan model, 27 of them at about 50 triangles each, which went far past the 600-triangle routine budget. They became 14-triangle blocks, and back-to-back stall rows now share one stripe. The deck costs about 570 triangles; geometry is +0.1 MB on low and −0.1 MB on high, because the phantom's box went with it. [Before and after](log/ui/landmark-deck/compare.jpg) · [day and night](log/ui/landmark-deck/daynight.jpg) · [close](log/ui/landmark-deck/close.jpg) · [four sides](log/ui/landmark-deck/landmark-deck-four-sides.jpg)

### 2026-11-24 · Park Place, the right way up

Overture had the two Georgia State buildings on Woodruff Park's south edge upside down. It made Ten Park Place, the 1929 brick block, the taller of the pair at 30.6 m and One Park Place 21.2 m. The lidar says 22.9 m and 35.3 m. Each skin now carries its own height: the buff brick block with a stone shop base, and the white marble one with blue punched windows. [Before/after](log/ui/park-place/README.md)

### 2026-11-24 · Fairlie–Poplar's music buildings, and a 40 m theatre that was 9 m

Georgia State's block between Poplar, Fairlie and Luckie Streets was four tan boxes. The Haas-Howell and Standard Buildings turned out to be siblings in Street View. Each is a 1920s office tower with a pale stone base, a red-brown brick shaft of paired white-framed sash windows, and a stone top. The lidar sets them at 30.1 m and 40.1 m. Aderhold (2002) is a 60 × 53 m cast-stone block. The lidar shows a 3 m band at 19–20 m around a 22 m roof, which is the steel trellis over its setback top storey in the photos. The surprise was next door. The Theatrical Outfit's outline was mapped at 40.4 m, a phantom tower standing in front of the Standard Building, and the lidar says 9.2 m, so it is skinned here too. The first brick and glass picks went near-black in shade (brick V 18, glass S 88), so both were lightened toward the scene's other brick and Hard Rock's sash glass. [Before/after, day and night](log/ui/fairlie-poplar/README.md)

### 2026-11-24 · A deck at Peachtree and International, and a strip the lidar couldn't see

The parking deck at the north-west corner of Peachtree Street and Andrew Young International Boulevard was a generic 38.9 m office box. The 2019 lidar puts its flat top at 29.5 m. Street View (November 2025 and April 2026) shows six open levels behind white precast spandrels. They stand on a commercial base: a bank front in a white frame with stone veneer, a curved dark-glass bay at the corner, and a big LED sign, drawn blank. The careful part was a 6 m strip of the outline against 230 Peachtree. At 4 m resolution it seemed to read tower height. At 2 m it returned no points at all, while the open alley beside it returned the ground. That pattern fits a glass roof, which mirrors the laser away, so the strip is now a low dark-glass link at the base's height, not part of a 38.9 m block. The first night render lit the corner bay and the office floor as solid cream sheets. Only the shopfronts stay lit now. About 400 triangles; geometry +0.1 MB on low and unchanged on high, against a base measured in the same session. [Before and after](log/ui/peachtree-international-deck/compare.jpg) · [day and night](log/ui/peachtree-international-deck/daynight.jpg) · [close](log/ui/peachtree-international-deck/close.jpg) · [four sides](log/ui/peachtree-international-deck/peachtree-international-deck-four-sides.jpg)

### 2026-11-24 · The Imperial Hotel, bays on Ralph McGill

The Commons at Imperial Hotel, the 1910 Imperial on Peachtree, was a generic 36.5 m brick box. The lidar puts it at 32 m and shows nothing hidden. Commons photos from 2012 to 2019 gave it its look:
- white canted bay windows stacked up the Ralph McGill side, two on the western block and four on the eastern part;
- iron balconies and a brick arcade of arches on Peachtree;
- the tan-and-red banded east end from the 2014 renovation.

The first render put all six stacks on one face and squeezed them into a white wall. City's z grows to the south, so I had the north side backwards: the face with the 3.5 m step is Ralph McGill's, which is exactly where the photo shows the western block stepping forward with its own two stacks. A shared coplanar check landed the same day: no layer closer than 3 cm to its wall, because at 400–600 m layers 1–1.5 cm off a wall z-fight into black teeth. Sweeping my open skins with a point-to-plane version turned up thousands of pairs on five of them, down to 2 mm, all now at 0. The first version of the check compared plane offsets directly, which made 2 m look like 2 cm about a kilometre from origin. [Before and after](log/ui/imperial-hotel/day-before-after.jpg) · [four sides](log/ui/imperial-hotel/imperial-hotel-four-sides.jpg)

### 2026-11-24 · Muse's on Peachtree

The old George Muse clothing store, now lofts, stands at Peachtree and Walton. City drew it as a generic 41.4 m box. The lidar roof is 36.4 m. In Street View it is cream limestone with paired windows and a projecting cornice, and that is how it is drawn now. The engraved name over the door stays off, like every other piece of lettering. [Before/after](log/ui/george-muse/README.md)

### 2026-11-28 · A blank screen shouldn't glow like a billboard

The corner screen on the Peachtree and International deck was one lit quad, and at night it read as a flat cream rectangle: the same fault the Courtland Grand's courtyard roof had. City adds one glow to every lit face, so a darker colour barely changes it. The lever is how much area is lit. Six of twenty modules now light, about 8 m² of the screen instead of 44 m². The modules and the panel behind them share a colour, so by day the screen is still one flat face. [Before and after](log/ui/peachtree-international-deck/sign-night.jpg)

### 2026-11-28 · Ghost trains under Five Points

Until now a MARTA train that went underground simply vanished, which is most of what happens downtown. Sam approved two looks from the hidden-vehicles sketch. Trains in tunnel now show through the ground as flat blue silhouettes of their real CQ400 cars, with a thin ink line, deeper runs fainter, so the two levels at Five Points read apart: Blue/Green at −9 m above, Red/Gold at −16 m below. Each ghost carries a short window of dashed ghost track that fades out ahead and behind. The selected or followed vehicle gets an x-ray in its own service colour wherever a tower, deck or tunnel hides it. The rules were tight: High had 94 of its 100 programs, and High night stood at 482 calls against a 495 reserve line. The ghosts compile nothing. They borrow the bus's instanced program, already compiled at boot, through a uniform-gated branch that writes a small code into the scene's alpha channel after the transparent pass, and the ink pass, which already reads every pixel, turns the codes into fill and outline. Measured on the same build: +3 calls and +0 programs at Five Points, unchanged calls and programs at every budget view, render CPU +0.1 ms on High, update +0.6 ms on Low at 6× throttle. The surprise was a pop I hadn't seen in stills: the track window appeared all at once when the lead car reached the tunnel mouth. Now every train carries its window, and the dashes only draw where the track is hidden, so a train nearing a portal sends its faint far end into the tunnel first. [Five Points by day](log/ghost-vehicles/five-points-day.jpg) · [by night](log/ghost-vehicles/five-points-night.jpg) · [into the portal](log/ghost-vehicles/portal-sequence.jpg) · [bus behind a tower](log/ghost-vehicles/bus-behind-tower.jpg)

### 2026-11-27 — Regions Plaza stops being One Atlantic Center's twin

Sam's note: from 500 m, Regions Plaza and One Atlantic Center read as a pair of twins. They had the same warm granite, the same fine grid of dark windows and similar crowns. To settle the colour question I needed both towers in the same light. A 2018 photo sphere taken from a Midtown rooftop has them side by side, sunlit, behind the same glass railing. Regions' stone samples nearly neutral (`#abaaa4`); One Atlantic's samples warmer and pinker (`#a49890`). The golden-hour Commons photo agreed once I sampled the shaded face (neutral grey), not the sunlit one (`#ecdac2`, all sun). A midday listing photo looks rose, but it doesn't match the other two, so I discounted it.

The surprise was the window rhythm. I'd assumed the first skin's "band every third storey" was a guess. The 2005 night photo shows three lit office rows per stone-framed tier, so the module was right, but there are only five tiers, over a five-storey base. The shaft is now five tall tiers of window pairs between wide piers, in pale ivory (`#ddd6cc`). The roof is a grey-green slate hip floodlit cream at night, against One Atlantic's pink granite, copper pyramid and gold. The skin went down from 2,726 to 2,084 triangles, with 0 new programs or draws.

![Regions Plaza before and after, with One Atlantic Center](log/ui/regions-plaza/pair.jpg)

### 2026-11-28 — Regions Plaza takes One Atlantic's granite after all

Sam looked at the rework and kept the shape: five tiers, window pairs, the arch and the slate hip. He didn't keep the colour. "In real life the two read the same." That reverses yesterday's photo-sampled ivory: from the ground, at city scale, the pair reads as one pink granite, and that impression is what the map should keep. One Atlantic's granite, trim, glass and frame colours now live in one shared object, and both skins read it. The lesson was about cost, not looks. One Atlantic's ashlar joints are a shader hook, and a hooked mesh can't join the landmark batch. Sharing the program would have been free; sharing the hook would have cost Regions a draw for joints too small to see at City range. Codex also caught that the hook's height test only works in One Atlantic's local frame. So Regions takes the values and skips the hook.

![Regions Plaza in One Atlantic's granite, day and night](log/ui/regions-plaza/match.jpg)

## 2026-11-27 · Where the ghost stations would go

Research for drawing MARTA's buried platforms. 20 of the 38 rail stations are fully or partly below grade: 8 underground, 6 partly and 6 in open cuts. Sam remembered that Five Points has a centre platform and two side platforms on both levels, and Wikipedia, an old rail enthusiast page and MARTA's own documents agree. The surprise was depth. We found a published figure for one station, Peachtree Center at 36.6 m, where City's profile says 16. Open cuts could be estimated from USGS terrain; 14 of the 22 platform levels stay unknown. City's tracks, 4.2 m apart, also leave no room for an island platform. Nothing visual changed, so there is no screenshot. [Table and sources](underground-stations.md)

### 2026-11-27 · Tracks that go nowhere beside the Congress Center

Sam asked why the tracks west of the Gulch seem to end, with no trains on them. Most are busy Norfolk Southern mains: railroads report 20 to 36 trains a day at those crossings, against 12 to 14 on the CSX line, and City routes its one illustrative downtown freight onto CSX only. The abrupt ends are honest data badly drawn. OpenStreetMap tags 225 m of the NS line as tunnel, the bake leaves tunnels out, and nothing marks the mouth, so three tracks stop on a lawn. The surprise was just north of the area: a whole 400 m row draws no track at all, the same missing-rail bug King Memorial had four days earlier, in a row its new test didn't cover. [Findings and marked views](log/gulch-tracks-investigation.md)

![Three NS tracks ending on open lawn](log/gulch-tracks/06-ns-portal-south.jpg)

### 2026-11-24 — NCR’s lower podium garden

At 19.7 m above the site datum, the garage roof had read as a single lawn with a solid pavilion. The revised model breaks it into paving, planted beds, an irregular lawn and a canopy on four posts. The rust-coloured planter appears to the right of the pavilion apron in two built photographs and to the left in the lawn-level City capture. Its compass position is inferred. City accepted the garden at normal viewing scale and retained that alignment for follow-up. [Photographs, lawn-level capture and overhead](log/ui/ncr-hq/README.md#lower-podium-garden-reference-check).

### 2026-11-28 · One surface owner, and parapets that check the level

Road kit part 1 gives every Connector merge and diverge one surface owner. The branch that doesn't own the surface is pushed sideways until its edge meets its neighbour's, the shared edge becomes one dashed line, and the wedge where they part is painted as a gore. Measured over the assembled City against today's main (both tiers agree): paint drawn over other paint at grade fell from 4,498 m² to 89 m², stacked road tread from 3,658 m² to 2,614 m², and merges without a gore from 71 to 20. Two surprises. First, an HOV ramp under North Avenue: OSM counts it among the mainline's seven lanes, so the push moved it into the median and Midtown South lost every bridge pier. A push now stops 6 m from traffic going the other way, and what it can't move stays under the owner. Second, abutting decks at different heights. The parapet probe saw the sibling's lanes beside the edge and dropped the wall, so open elevated edge rose 284 m at first. Now a lane opens a parapet only within 0.3 m of the deck's own surveyed level. Open edge ended 1,807 m lower than main's, with 2,272 m more of it walled. Cost: Low geometry +0.7 MB (164.2 → 164.9), with no new draw calls or programs. [Contact sheet](log/ui/road-kit/part1/contact-sheet-high.jpg) · [A5](log/ui/road-kit/part1/A5-high-before-after.jpg) · [S2](log/ui/road-kit/part1/S2-high-before-after.jpg)

### 2026-11-28 · Ghost platforms at Five Points

After the cutaway was set aside, Sam asked for the stations in the same outline look as the ghost
trains. Five Points is the showpiece: two levels crossing, each with a centre island and a side
platform outside each track (the "Spanish solution", confirmed by MARTA and two other sources). The
research file gives layout, length and, where it's known, depth: Five Points' upper level sits about
11.5 m down, Peachtree Center 36.6 m. City's tunnel profile was schematic (−10 or −16 m), so a ghost's
track now descends gradually from each mouth to the estimated platform level and stays level along
the platform. It's held at the drawn height for a car length inside every mouth, so the real car and
its ghost never part at a portal. At island stations the two ghost tracks part to the mapped
spacing, also only in tunnel. The surprise was Peachtree Center: its GTFS stop lies about 150 m south of
the mapped platform, so a timetable train dwelt past the platform's end. It now berths along it, as
King Memorial's trains do, with an easing long enough that the drawn train never steps backward
(Codex caught a 1.04 m-per-metre reversal). Cost: one instanced draw for every platform, 0 programs,
the default views identical. [Five Points, both levels](log/ghost-platforms/five-points-close.jpg) · [Peachtree Center](log/ghost-platforms/peachtree-center.jpg)

### 2026-11-28 · White as the far form frees 8.5 MB on phones

Low's geometry was at 164.2 MB, inside the 25 MB reserve under its 190 MB ceiling, before more skins, bridges and the east could land. The east plan's question 6 had an answer ready. Every loaded area kept a coloured box per building (8.8 MB in all) for the view from beyond 15 km, while the white study model of the same buildings (#726) was resident anyway for loading. Sam picked option B: past the far switch, generic buildings and houses draw as the white model, and the coloured boxes are never built. Landmarks stay in colour, because Sam knows them by silhouette and colour. The bake now stores each area's landmark masses last, with a count, so one draw range stops before them. Downtown isn't in the file, so it builds its own white after ready from the boxes it already fits (0.35 MB).

The surprise came from measuring first. The phone's default view isn't the ~500 m orbit everyone pictures. City frames the full board on open, 21–25 km out at the A16's portrait aspect, so every area is already past the 15 km switch. This change is the phone's default look, not a zoom-out detail. By day it reads as a study model with coloured landmarks. At night it's the lifted blue, and the far boxes' lit windows are gone.

Same-build `test:perf`: Low geometry 164.2 → 155.7 MB, triangles −72k, heap after GC −10 MB. Calls, programs and High night calls are unchanged (342, 80, 485). The longest task on the north route drops from 320 to 220 ms, because mosaic areas skip the per-building box fit. Codex caught two late-file paths in which an area would have lost its far form altogether, plus a downtown fragment with no white mass. [Default view, day and night](log/white-far/01-default-day-night.jpg) · [zoom-out](log/white-far/02-zoomout.jpg)

### 2026-11-28 · Opening close, on a landmark

White as the far form turned the phone's opening view into the white miniature, because the phone framed the whole board from 21 km. Sam kept the white and changed the opening instead. City now opens on one of three curated landmark shots: Bank of America Plaza, Midtown from Ansley Park, and Downtown from Centennial Olympic Park. It picks one at random per fresh visit and keeps it on reload. "Show full board" is still there, and that's where the miniature now lives.

The shots were framed on a desktop at 1287 m. On a phone held upright that crops Bank of America out of its own shot, so narrow windows back off until they cover the same width: 3711 m on the A16. The surprise was memory. A close opening builds near houses and near ground that the full-board view never held. Ansley at 1287 m measured 227 MB on Low (ceiling 190) and 355 MB on High (ceiling 300). The phone's longer distance fixes Low by itself (168 MB). High needed Ansley held to 2400 m, where it's 277 MB and still reads as Midtown's skyline over the park canopy. Draw calls collapse: 342 → 118–168 on Low and 485 → 167–254 at night on High. Ready at 6× CPU is 7.2–7.4 s against the full board's 7.4.

The first version snapped. The camera is clamped to mounted ground, so a Midtown shot opened at the downtown edge and jumped 2.4 km when its row arrived, after colour had already come up. Now the opening aims at the shot from the first frame over the white placeholder, which dissolves into colour when the row mounts. That's the streaming design from #726, used for the thing it was built for. [Shots, day and night, phone and desktop](log/opening/01-shots-day-night.jpg)

### 2026-11-28 · The North Line under Midtown

Ghost platforms needed one side-platform station for the stills, and every one on the board turned
out to be on the North Line: Civic Center, North Avenue and Midtown, plus Arts Center's island. City
draws that line only where it's open, by its portal near Brookwood, and simply dropped cars past the
mouth, so 3.8 km of tunnel had no geometry at all. PR B gives it a ghost-only alignment: the longest
Red Line GTFS shape, from the first to the last point beside a mapped OSM tunnel way, run 250 m past
the portal so a train clearing the mouth keeps its tunnel-side ghosts. It's never drawn as track. Its
depth is an estimate, 16 m (the schematic layer −2), easing to 6 m at each end. The ground under it
comes from the white placeholder's baked grids, which happen to cover every area whether loaded or not.
Codex found the seam I'd waved away: downtown's padded alignment runs on to z = −1533, so the leading
cars of a northbound Gold train past its end got no ghost for 238 m. A car past its own alignment's
end is now placed on whichever alignment runs where it is. Cost at North Avenue: +4 calls in views
that had no ghosts before (#737's three plus platforms), 0 programs, CPU flat, default views identical.

## 2026-11-28: a ghosted line's whole route, and a 3.6 m step at Brookwood

Sam asked for more than a window: when a train on a line is ghosted, show that line's whole underground route.
The route now comes from the line's GTFS shapes, located against the track every 40 m once per route cell, about
1,300 lookups, so a Red train downtown brings the North Line tunnel under Midtown too, even with no Red train up
there yet. Dashes fade with distance from the camera and are rebuilt only when it crosses a 40 m cell.
At Low with a 6x CPU throttle it cost nothing measurable: Five Points and North Avenue held 87 and 85 calls,
update and render medians moved 0.1 ms or less, and geometry grew 0.3 MB.

The surprise was at the Brookwood portal. Measuring each drawn North Line car against the pose its ghost would
take showed the halves of a car straddling the mouth 2.9 to 3.6 m apart vertically, and every car 3 m to one
side: the GTFS shape and the mapped tracks disagree by a track's width. Feeding the drawer's own mouth (its two
tracks and car height) into the ghost alignment's end took that to under 0.03 m and 0.25 m.

![Five Points routes](log/north-line-ghosts/route-five-points.jpg)

### 2026-11-28 · The Gulch is a platform, not a tunnel

Sam's correction to the "tracks to nowhere": downtown's freight doesn't tunnel. Around the Congress Center and through the Gulch, street level is a deck on columns, and the NS and CSX mains run underneath it. City now draws all 1,214 m of covered track (seven spans, five decks). The track continues under each deck on a bed graded straight between the mouths, beneath a soffit 7 m up, which is AREMA's freight clearance. Columns stand down both sides. The Gulch deck and the 90 Central Ave garage, which stood on the track at grade, are now slabs on a 9 m column grid. All of it goes into a mesh City already draws, so it adds no draw calls and no shader programs. The CSX train now runs under the decks instead of vanishing at each one. The surprise came from the lidar: the bare-earth model had filtered out the Red Deck garage, so City's Georgia International Plaza sits 2 to 7 m *below* the tracks it really covers. The plaza deck is drawn at its real height over the tracks only, and raising the whole plaza is left as a follow-up. The same branch also draws the north band's missing 400 m of track. [Research, estimates and segment table](undercroft.md)


### 2026-11-28 · Covered rail is a tunnel after all

Sam reviewed the undercroft the same evening. He liked the CSX train vanishing into its mouth, but the long deck on stilts over the plaza lawn didn't read like the real place, and real multi-level decks are too varied to model. So we reworked it into one primitive: a solid lid, a portal, and ghosts later.
- **Portals:** all ten mouths now share one headwall and opening. The opening is sized to freight clearance, with an 8 m dark recess behind it.
- **Lids:** a lid is drawn only where nothing on the board already covers the track. That turned out to be just one place, the Norfolk Southern corridor from the GWCC halls to the Red Deck. The CTR, the garages and Five Points already cover theirs.
- **Train:** the CSX train now runs into the recess and stops being drawn, so it no longer costs draw calls under the lid.
- **Columns** are gone.

The surprise was the slot cut for each recess. Any building whose footprint the slot touched lost its foundation and silently disappeared, which is how a whole parking garage went missing. [Research and segments](undercroft.md)

![NS mains into the GWCC trench portal, before and after](log/undercroft/01-gwcc-portal.jpg)

### 2026-11-29 · The plaza goes back on its deck

Sam settled the covered-rail lid at Georgia International Plaza: raise the plaza instead of standing a slab on its lawn. The bare-earth survey had stripped out the parking garage the plaza sits on, so City drew the lawn several metres below the tracks it really covers. Now the plaza is a graded fill at deck height. Its paths, trees, lamps and kiosks ride up with it, because they are placed after the ground is shaped.
- **Edges:** the plaza banks back to the ground just inside its edge, so the edge no longer shows a saw-tooth of grass spikes, and retaining faces stand along it.
- **Andrew Young International Blvd:** it now crosses the rail on the plaza deck and ramps down to the arena.
- **Bridges:** decks over covered track now clear the track's bed instead of the ground drawn above it.

The surprise was how far the missing deck reaches. The road's west end and the stadium apron sit on the same lost structure, which is next on the list. [Notes](undercroft.md)

### 2026-11-29 · The lost deck: a whole precinct back at its real height

The raised plaza fill read as a podium. A plaza standing on its own block over low ground isn't how the place feels on the street. A 30-minute check against the 2018 USGS lidar showed why: the plaza isn't the only thing that's too low. The lidar's classifier calls the decks round the plaza "building", so the bare-earth model drops all of them: the plaza by 15.6 m, Andrew Young International Blvd by 21.7 m and the arena forecourt by 9.6 m. Only the NS rail beds matched (−10.3 and −12.7 m, both within centimetres).

So City now uses the lidar's surface as the ground wherever it stands more than 6 m over the bare earth, outside buildings. The scan found 122 such sites (28.6 ha) on the downtown board. The precinct round the plaza is 10.7 ha of them, and 8,563 ground nodes (5 m) take its surface. The script fills pits, inpaints under footprints, smooths with a 5×5 median and feathers the edge over two nodes. It never lowers the ground. The NS mains keep their measured bed in the real open cuts, with concrete walls only along those cuts, and portals only at the two mapped mouths. The drawn lid block and the plaza fill are both gone. The Gulch deck turned up as the next-biggest site (0.9 ha), but it is a garage roof, so it stays a building.

The surprise was how little the code needed: one 48 KB fixture of node heights, applied before anything samples the ground, and everything placed afterwards, roads, paths, trees and lamps, lands on the deck on its own. Calls +1, programs 0, Low geometry +0.6 MB. [Notes](undercroft.md)

![The precinct at its lidar grade, before and after](log/undercroft/13-lost-deck-overview.jpg)

### 2026-11-29 · I-20 meets the Connector, and a ramp that aimed at a corner

Road kit 3 brought I-20 onto the board as 52 corridor ribbons from the south-band archive. Sam's review found one shape problem the kit had built in on purpose. Where a one-lane ramp joins a three-lane deck (3 + 1 into 3), the corridor squeezed the ramp inside its neighbour, so its outer edge and wall angled in to the corner of the lane. Real merges don't do that. The ramp runs along the shoulder, and the combined carriageway is briefly four lanes wide before the extra lane tapers out. The fix widens the single carriageway at the node to span both, then eases it back over 30 m, and eases the shoulder from the ramp's 0.7 m to the mainline's 1.8 m. Without that last step the wall stepped 1.1 m at the joint.

Three surprises:
- The same rule painted a grey shoulder patch into the grass at grade, because the ground paint draws its edge line on the old section. Decks only, for now.
- Once the ramp sat outside the old lanes, its traffic dead-ended mid-deck: the routes only join lane ends within 5 cm. Those two ramps now drive the added lane and merge. Exactly two of 125 routes changed City-wide.
- The wall-on-a-shared-edge lint jumped from 39 to 101 m with nothing visible. It was reading a long, angled wall triangle's bounding box, which covered the mainline's edge 4 m away. Read by the face's own footprint, it fell to 5 m.

Cost: no new programs, +214 triangles on Low.

Sam's second note, a dip just before the F2 deck, turned out to run across the street, not along it. The centre line climbs cleanly. At the deck's cut-side corner, the end panel drops half a metre to the raw ground and the ground hollows. That's a level pad and bench, the same piece the Sweet Auburn ramp needs, so it goes with the City-wide cut-bank carve in the next PR.

[M3 before and after](log/ui/road-kit/part3/M3-taper-before-after.jpg) · [at the node](log/ui/road-kit/part3/M3n-taper-before-after.jpg) · [lane paint](log/ui/road-kit/part3/dash-M3-before-after.jpg)

## 2026-11-29: South of I-20, measured before building

The next band is 4.76 km² below I-20: Summerhill, most of Mechanicsville and the top of Peoplestown
([plan](south-band-plan.md)). This was preparation only, so the work was all measurement.

The edge moved because of one bridge. A round z 2700 cuts the Pryor Road bridge and two footbridges;
z 2800 cuts nothing.

Downtown's lesson was that a bare-earth elevation model drops decks the lidar files as buildings. So
the survey looked for surfaces more than 6 m above the ground again, and found 80 patches off the
mapped bridges, nearly 4 hectares. They were trees. The same lidar that called a plaza a building
calls oak canopy one too. What told them apart was texture: a deck returns one pulse and is flat to
within 0.3 m inside a 5 m cell, while the "buildings" in the woods returned several and varied by 1
to 14 m. No lost deck turned up outside a building footprint. The stadium needs its own look.

The other surprise was cost. City's own builder, run headless on the three new rows, drew about
30 MB of geometry on a phone and 66 MB on a desktop, before a single bridge or landmark. Desktop
High has no memory or shader headroom on its opening shot, so the new neighbourhoods will have to
arrive as white study models and fill in as the camera approaches.

![South band survey: bridges, banks and canopy false positives](log/south-band/survey.png)

Sam's call the same day: build only the first row, the one that completes the I-20 junction, then
grow east. The longer view came with a question, how big a board would hold the whole BeltLine.
OpenStreetMap's trails and the BeltLine's own corridor line agree to within 30 m: 7.1 by 10.7 km,
or 87 km² with a 300 m margin, four times today's board.

![The BeltLine loop against today's board](log/south-band/beltline-extent.png)

## 2026-11-29: Eight bits of normal moved every window

Release 24 packed ordinary buildings' colours, normals and facade styles into bytes. Its full board
holds 12 MB less geometry on a phone and 16 MB less on a desktop than release 23's. Positions stayed in full precision, so
the pictures were expected to match. They did not: on 17 of 44 comparison cameras between 0.5% and
1.4% of pixels changed, and many of those were windows.

The facade shader does not store a window grid. It computes each pixel's distance along its wall as
the dot product of its position and a tangent taken from the normal, and the position is measured
from the middle of the city. An 8-bit normal is off by up to about a third of a degree. At a
kilometre out, that is several metres, enough to slide a wall's windows by a bay or more, and the
lit windows at night go with them. The windows keep their size and spacing, so nothing looks broken
until the two builds sit side by side. With packing switched off (`?perf&pack=off`) the new build
matched the old one: 0% and 0.008% of pixels changed on two cameras, against 0.77% and 1.09%.

The shift was accepted. The lesson is that a small error in a direction is not small when it is
multiplied by a city-wide coordinate.

![Release 23, release 24, and release 24 with packing off](log/release-24/windows-int8-normals.jpg)

### 2026-11-29 · A sidewalk hiding under its own bridge

Sam pointed at a thin parapeted deck beside the Spring Techwood Connector bridge over the Downtown Connector and asked whether it was a real pedestrian bridge. It isn't. OpenStreetMap maps some bridges' sidewalks as ways of their own (`footway=sidewalk`, `bridge=yes`). City drew each as a 2.5 m deck with its own piers and parapets, and aerial imagery shows a single deck with a pale strip of sidewalk along it.

The first release is deliberately narrow: a sidewalk lying wholly on a road deck, or within 1.5 m of its edge, stops drawing as its own deck. The rule went through five versions before Sam's sidewalk merged cleanly:
- The bridge is split into several OSM ways and is renamed partway across (Spring Techwood Connector becomes Spring Street).
- A parallel ramp kept winning the samples until each sample went to the deck whose edge was nearest, not whose centreline was.
- A downtown sidewalk that ended at a deck end left a step there.

Board-wide, only 3 sidewalks qualify: 1 in north-band and 2 downtown. 15 more are listed for the follow-up. lint:roads lost 14 m² of stacked walkway on both tiers, and nothing else moved.

The surprise came from the composites. The sidewalk this removes lay inside the road deck's width, a second, lower deck hidden under the road from Sam's camera, which changed by 29 pixels. The deck Sam actually saw is the bridge's east sidewalk. It runs beside a one-lane ramp that is a Downtown Connector ribbon, which a different drawer owns, so the sidewalk rule never saw it. That one is next.

![Spring Techwood west sidewalk](log/sidewalk-decks/1-spring-techwood-close-before-after.jpg)

## 2026-11-29: Cutting the bank before the browser does

The Connector runs through cuts, and on a 5 m height grid a cut's slope is a staircase: the bank's toe
and top zig-zag a cell at a time, and Sam saw the saw-tooth from three cameras. The first fix was to
grade the grid itself in the pipeline. It made F2 worse, because a straight breakline can't be drawn
on a 5 m lattice; the grid's own triangles bend it. That work is parked.

What did work was to keep clipping the mesh, as the browser already did, but to do it in advance.
`pnpm data:grade` now clips the three sites' bank yields in Node and saves each 5 m block's
finished triangles: 142 KiB gzipped at Low, 145 KiB at High. The browser checks a fingerprint of
each block's heights and splices the stored faces in. 250 blocks are taken as stored and 8 are
clipped live, because their openings differ in the browser. F2's carve went from about 25 ms to
about 8 ms at 1x.

The first timing gate said the saving had gone missing. North was 2.6% slower than main, and
downtown's terrain stage was 150 ms slower at 6x. The cause was building the yields themselves:
each area walked every Connector ribbon in the City to find benches and banks, and then kept only
the few near its site. Limiting that to ribbons within 120 m of a site took 13, 9 and 22 ms down
to about 5, 3 and 4 ms, with byte-identical yields. City now reaches ready in 6936 ms against
release 23's 6942.

The Connector cut at 800,-1139 shows the gain: its toe is now one straight line. The top edge
still has faint teeth, which a matching top breakline is next to fix.

![Connector cut at 800,-1139: release 23 | patched](log/ui/road-kit/part4/patch-SD-day.jpg)

### 2026-11-30 · Six tracks, one bridge

Sam spotted freight rails "jumping" on the viaduct where six tracks cross the Connector east of downtown. OSM maps every track as its own way, and City drew each way as its own deck, so six coplanar slabs overlapped. They flickered against each other, a dark wedge opened where the tracks split, and near the east switch the per-track clearance rule lifted strips up to 4.7 m off the deck: it was clearing the bridge's own approach tracks as if they were roads beneath it. Now the tracks on one structure share one deck. It is level across at the shelf either side of the cut (−9.70 and −9.83 m; the old end heights came off the cut's slope and differed by 5 m side by side), with one slab tapered through the split, square ends, parapets on the sides, approach fills with wing walls, and a pier bent on the shoulders at the east end. It costs nothing: calls 0, programs 0, geometry −0.1 MB. The surprise was that the jumping wasn't height at all: the tracks already agreed to the centimetre, and the slabs were fighting for the same depth.

![The Connector rail viaduct, before and after](log/rail-viaduct/01-rail-viaduct-sam.jpg)

## 2026-11-30: 150 MB of triangles nobody was reading

The Ansley Park opening shot on a desktop held 575 MB of memory after garbage collection, 5 MB over
its limit. The obvious fix was to open the shot farther away. A heap snapshot said otherwise.

City draws most of its landmarks with a small builder: each triangle is pushed onto two ordinary
JavaScript arrays, positions and colours, and `geometry()` then copies both into the compact typed
arrays the graphics card takes. After that the plain arrays are dead weight. They were never
collected, because each landmark returns a function that turns its windows on at night, and that
function was written in the same scope as the builder, so it kept the builder, and everything in it,
alive for as long as City ran. After boot there were 489 builders holding 157 MB of numbers nobody
would read again.

The fix is a few lines: `geometry()` empties the builder. The work was in proving nothing still
looked. Five places read the arrays after handing them over, including the code that paints brick
and stone onto landmarks, which counted vertices from the very array being released; left alone,
every painted wall would have gone flat. The released array is now frozen, so a late write throws
instead of drawing nothing.

On the Studio the desktop openers fell by 155 to 157 MB (Ansley 575 to 419), and the phone view by
about 124 MB. Geometry, triangles, draw calls and shader programs are identical, and every mesh
except the moving traffic matches the old build byte for byte. The performance check had passed all
along because the Ansley entry had no memory limit. Every desktop opener has one now.

![Ansley opener: before 575 MB | after 419 MB](log/heap-765/ansley-before-after.jpg)

### 2026-11-30 · The first area that leaves

Until today nothing in City ever unloaded. Every area that mounted stayed for the session, so a
trip up to R16 (the northern Brookwood row) cost memory that never came back. Streaming's first
real step, behind `?stream=1`, lets R16 go. Once City is over its geometry budget and R16 is
unwanted (past the fog, or more than 5 km away), it dissolves back to its white study model and
unmounts.

Unmounting turned out to be mostly undoing things. R16's mount cuts its seam buildings' yards into
the Brookwood Station's ground, extends the North Line and Main 2 freight north, and opens the
joins between the two rows. None of that had an undo. The ground was the subtle part: a mount
holds the Station's ground while it carves, then releases the hold, and after that `revert()` did
nothing. The fix keeps the pre-cut arrays (CPU only, the GPU copy is freed) until the unmount,
and refuses to restore them if anything carved the Station since.

Measured in headless dev with R16 mounted, then unmounted:

| | Scene geometry | Heap after GC |
|---|---|---|
| Low | 191.5 → 162.1 MB | 238.5 → 222.8 MB |
| High | 294.0 → 256.9 MB | 277.7 → 262.5 MB |

Two surprises. First, Low at the R16 view was already at 191.5 MB, over its 190 MB ceiling, and
until now it stayed there for the rest of the visit. Second, heap doesn't follow geometry by one
ratio: R16 freed 29 MB of geometry but only 16 MB of heap. So the in-session trigger reads
geometry only, and heap stays with `test:perf`. Three mount and unmount cycles left the geometry
count flat (527, 529, 529 after each unmount). Heap crept up about 0.8 MB a cycle, which a heap
snapshot will settle.

![R16 unmounted: white at the north edge](log/streaming/1b-r16-unmounted-white.jpg)

## 2026-11-30: Why a mostly clear morning looked overcast

Sam opened the map on a bright late-November morning reading "50° Mostly clear" and found it grey.
The report was right: 41% cloud cover, most of it thin high cloud, and the weather model's own
figure put direct sunlight close to a clear day's. City had taken that 41% off the sun linearly,
cutting it by a third and greying the sky to match.

Rendering the same view under each condition turned up something worse. Overcast drew brighter than
mostly clear at noon, and brighter than clear at both golden hours, because full cloud added a
generous sky fill that outshone the dimmed sun. Sunrise and sunset were lit like night. And the
cream backdrop, the studio table the model stands on, was the same colour from 10:00 to 15:00.

The surprise was which colour was on screen. City had been tinting its background amber at sunset
for weeks, and no one had seen it: at City's camera angles the table covers the whole background, so
only the table's colour counts.

The fix is all constants and uniforms, with no new shader program:

- Cloud takes the sun by the square of the cover in daylight, so 41% reads as a sunny day.
- Overcast's extra fill follows the sun's height. At Sam's view, noon brightness now runs clear 124,
  mostly clear 120, overcast 102 (before: 122, 108, 110).
- Low sun is amber, with a cooler fill over the shaded sides.
- The table takes the sky's colour: powder blue at a clear noon, soft peach by the horizon, grey under
  cloud, and a deep blue through blue hour.
- The grade lifts saturation and mid contrast, in daylight only.

The first try at the table was a saturated blue and a solid orange. It looked right as a corner of a
close view and wrong from far out, where the table fills the screen and read as a sky. The shipped
colours sit about halfway back toward the old cream and grey. Because a flat table pixel passes only
through tone mapping and the grade, a few lines that copy both predicted each new colour on screen to
the exact value before anything was rendered.

The city itself at blue hour and night is untouched. One view still disobeys the ladder: from the Centennial Park
opener at noon the camera looks into the sun, sees mostly shaded walls, and overcast stays the
brightest (86 against 83), though by far less than before (98 against 87).

![Sam's view: today, first proposal, toned down](log/ui/weather-light/toned-sam-pair.jpg)

![The full board, where the table is most of the picture](log/ui/weather-light/toned-board-high.jpg)

## 2026-11-30: The cloud that was a shadow box

Sam circled a dark band running through Midtown in a sunrise render and asked whether it was a cloud.
It was not: City draws no cloud shadows. It was the sun's shadow map. City casts shadows only inside
a box 1.4 km wide around the camera's target, and everything outside it is lit as if nothing stood
between it and the sun. At noon nobody could tell. With the sun 5° up, buildings inside the box throw
long shadows, the box stretches almost 4 km along the sun's direction, and a camera looking down that
strip sees its two sides as two lines, with the ground between them 8% darker.

Switching shadows off proved it: the board inside the box brightened from 81 to 93, and outside it
did not change at all.

The fix is a few lines in three.js's shadow lookup: shadow strength now fades toward every edge of
the box. On desktops the shadows also reach farther as the camera backs off, from 700 m to 1,500 m
either side. The reach and the fade move smoothly with zoom while the drawn box changes in 200 m
steps, so nothing pops. Phones keep the small box and get only the fade. The wider box costs about 60
more draws each time the shadow map redraws, and none in between.

![Sunrise from Midtown, before: two edges and a darker middle](log/ui/shadow-edge/seam-before.jpg)
![The same view after](log/ui/shadow-edge/seam-after.jpg)

### 2026-11-30 · The first strip south of I-20, as data

City stops at z 1100, in the middle of the I-20 interchange. The first row south of it,
`summerhill-north` (2.8 km by 400 m), is now staged: 561 by 81 terrain nodes, 448 buildings, 742
road and path runs and 1,022 tree crowns, about 150 KB as the host would send it. Nothing draws it
yet. Its terrain matches today's south band at all 561 seam nodes, all 65 road and walk ends at the
seam meet, and City's headless builder makes it in 6.2 MB of geometry on Low and 10.8 on High.

The surprise was height. OpenStreetMap gives a height or level count for 12 of the 448 buildings.
Overture has an estimate for most of the rest, from two sources that err in opposite directions on
a check against the 2018 lidar: Microsoft's imagery model reads a median 1.7 m under the lidar roof
returns, while the lidar-derived figures run high where trees overhang, putting a 157 m² house at
25 m. So estimates are marked inferred, and 23 that were taller than 14 m on a footprint under
300 m², or shorter than a storey, are dropped. Review caught a second trap: 17 buildings straddle
the seam, where the published half has no height, so an estimate on the new half would have given
one building two roofs. Both halves keep City's default.

Adding a board can also move the old ones: the tree bake measures clearances across every board
it is given. The row is baked on its own, shown just the 14 m strip of south band across the seam.
Today's staged boards came out byte for byte as before, with identical road-lint counts.

![Plan of the staged row: bridge runs in orange, estimated heights in blue](log/row1-data/plan.png)

### 2026-11-30 · Golden hour from far away

At golden hour the full board looked muddy on its own table. The table is a flat peach that ignores
the lights, while the city under it is, from far out, mostly roofs and ground. A sun 5° up reaches a
horizontal surface at about 9% of its strength, so those surfaces live on sky fill alone. Close in,
where facades catch the sun, the same light looks right.

So only wide views change. From 4 km of camera distance, easing in to full strength at 6.5 km, the
low sun's sky fill gets stronger (+0.8) and warmer (30% toward the golden-hour peach), and the table
steps down 8%. Everything within 4 km, which includes every opening shot even on a phone held
upright, draws as before, and so do noon, blue hour, night, steady rain, thick fog and a fully
covered sky. Short of those, the lift scales with the open sky: mostly clear (41% cloud) gets about
60% of it, a 90% overcast 10%, and 80% fog 20% (before its cloud takes its share). Of the matched stills the change should not touch, each of the 24 on Low matches a
run of main pixel for pixel (both vary slightly from run to run), and the 24 on High, with identical
light values, differ only as much as main differs from itself. No new shader programs; it
only changes light and backdrop values.

The measurement was more use than the eye. Masking the table out of each frame, the full board at
sunset -30 went from 102 to 127 in mean brightness against its table's 167 and 159 (High; Low went
from 124 to 149), and its warmth (red minus blue) from 40 against 65 to 71 against 62. Raising the
key light, the obvious lever, did almost nothing: +1.0 bought 3 levels of brightness, where the same
step of fill bought 30.

It is a partial fix by the average. The board's brightest tenth now reaches past the table on the full
board (175 against 159 on High, from 147 against 167), but roads and shade hold the mean below it,
and under a mostly clear sunset the city is still a shade cooler than the table.

![Golden hour on wide views, before and after](log/ui/lowsun-wide/golden-hour-wide.jpg)

### 2026-11-30 · The first strip south of I-20 draws, behind `?stream=1`

City now loads `summerhill-north`, the first row south of I-20, when the camera, a search result or
a followed vehicle comes within reach of it. Without `?stream=1` nothing changes. Drawing the row
showed what staging it as data couldn't: the seam at z 1100 cuts buildings in two, and City treats
each half as a whole building. Each half took a footing from its own lowest corner, so one roof
stepped by 3 m. Houses fared worse. A 9 m² or 4 m-wide offcut is too small for the house planner,
so it stood as a flat 8 m box beside the house's pitched half. Now the row's half sits on the
published half's floor, and offcuts that can't be roofed are left out.

Registering the row also broke two tests that the first, narrower test run never reached: the white
placeholder's manifest and the full board's texture budget both counted every board, which stops
being right once a board is only loaded when someone goes there.

![Before: the row's half of the building stands 3 m higher](log/streaming/4-row1-roof-before.jpg)
![After: one roof](log/streaming/4-row1-roof-after.jpg)
![The roof step and the offcut boxes, before and after](log/streaming/4-row1-seam-buildings-before-after.jpg)

### 2026-12-01 · Where ramps meet a street, and a seam crossed at 26 degrees

The first row south of I-20 had ramps ending on Fulton Street with their walls and lane lines
running across the street, while Fulton's own sidewalk and parapet ran across the ramps. Now each
ramp passes 4 cm under the deck, the parapet opens exactly as wide as the ramp's slab and the
sidewalk drops that wide plus a 1.5 m kerb return either side (the first cut dropped it over the
whole 24 m mapped crossing). The ramps passing 11 m below end inside the same outline, so
the rule matches on height, and a sweep of every board finds exactly three mouths.

The surprise was one ramp deck that crosses the board seam at 26 degrees. Each board draws its own
half, and a deck end slides along the road onto the seam, but only up to 6 m. This one needs 8.5 m,
so both halves kept square ends and left two triangular holes. Raising the limit closed the holes
and stood walls across the lanes. Moving those corners removed the walls and left a 0.46 m lip.
Giving them the end's height left a 0.4 m step beside the seam, which only the road lint noticed.
The last fault was a lane line that sank under its own road. The two halves come from different
lidar profiles, falling 6.3% and 6.9% there, and the answer was to put both on one plane for 10 m
either side of the node.

Lane counts came from OpenStreetMap: Capitol Avenue is three lanes each way. Cherokee Avenue's
missing sidewalk corner turned out to be a landing with an area of 0.015 m², because the mapped
sidewalk continues only as a crossing.

![Before and after at the seam](log/ui/road-kit/i20-row1/b/seam-38964506-before-after.jpg)
![Fulton's east ramp mouth](log/ui/road-kit/i20-row1/b/mouth-east-before-after.jpg)

### 2026-12-01 — The saw teeth were shading, and a clean street climbed a hill

The deck's stadium side drew as a ragged crease. It was five short retaining walls with four gaps
between them (scan holes, a small building, two marginal samples) and a 5 m ground grid
zig-zagging across the line. Making it one wall, with the grid agreeing, took 23 changed ground
nodes.

Small dark teeth stayed along its top and foot, and they were not geometry. Each wall's hidden
vertical step shared vertices with the flat ground beside it, and vertex normals are weighted by
area, so a face 20 m tall won: 59 of 115 flat triangles beside the straightest wall had a corner
normal tilted more than 25 degrees. Giving the step vertices of its own removed every tooth without
moving a height.

![Stadium side, before and after](log/undercroft/27-stadium-final.jpg)

Review found a worse bug that no still would have shown. Streets are cut where they cross a wall,
and the cut inserted the new pieces into the road list in place. The arterial traffic bake names
roads by their position in that list, so 135 of 148 runs quietly found no road and downtown lost
most of its cars. Pieces now go to the end of the list.

Then a fix went too far. Where a wall piece is left out beside a bridge, we stopped cutting the
street, and the stills looked better: continuous roads under every bridge. Sampling the height the
cars ride at showed Mitchell Street climbing 6.5 m in about 4 m onto raised scan ground that fills
the underpass, then dropping back, all hidden by the bridge above. The cut went back in. The fill
is still there to fix.

At the Gulch mouth, the same kind of scan ground stood up to 2.2 m through the service ramps as a
row of green peaks. Keeping the bare-earth ground between the two parking decks took the downtown
ground audit's worst general street site from 1.75 m to 9 cm.

![Gulch mouth, before and after](log/undercroft/28-gulch-mouth.jpg)

### 2026-12-01 — The ground under a bridge was the bridge

Two faults held the release. Mitchell Street's underpass held 6.5 m of ground: the 2018 lidar saw
the deck of the bridge overhead, and we had raised the terrain to it, under the same bridge we
draw ourselves. Keeping the bare-earth ground there (59 nodes) put the street back at grade, with
6.1 m of clearance and its traffic.

![Mitchell Street, before and after](log/undercroft/33-mitchell-underpass.jpg)

On Centennial Olympic Park Drive a green slot in the road turned out not to be ground. A deck
without a survey takes each end from whatever lies under its width, and beside a rail cut the three
decks meeting there started at 1.66, 0.63 and 2.03 m. Holding the junction at one level closed the
slot. The flickering crosswalk beside it was a footway deck lying exactly level with the road it
crosses; 5 cm, clear of the road's paint too, settled it.

![Junction, before and after](log/undercroft/34-cop-junction.jpg)

## 2026-11-28: freight under the Gulch lids, and why the cars merged into a ribbon

Step 3b put CSX freight under the covered spans as rust ghosts. CityFreight already knew where every unit was by
chainage, so the ghosts come from the same number that places the drawn cars. They ride the covered run's track
between the two drawn tread ends, plus a correction blended across the gap, so they meet both ends exactly with no
knowledge of the tread's height offset. A passage puts cars under the Gulch lid at 12:01:30-12:02:15, every 15 minutes
in alternating directions.

The surprise was the look. The first spike was one long rust ribbon. Each proxy box stopped 1.8 m short of the next,
but from City's tilt, with the track running toward the camera, each 4.2 m box's end face covers that gap, and one
code means one silhouette to the ink. Alternating two codes on alternate cars makes the ink draw every break. It
costs one draw call for the whole train.

![Freight into the CTR and Gulch covers, re-shot 2026-12-01](log/ghost-3b/portals-ctr-gulch.jpg)

## 2026-12-01: freight ghosts meet the lost-deck portals

The freight ghosts were built against a raised plaza that no longer exists. After the rebase, a selected freight train
shows all four CSX covers, portal to portal, wherever it is (75 track dashes), as a selected MARTA train shows its
tunnels. It costs two draw calls while selected and none otherwise.

Three surprises, each found by measuring City rather than trusting the unit tests:
- The view first chosen to show it, over Georgia International Plaza, shows nothing. The span under the plaza is
  Norfolk Southern's, and the illustrative freight runs only on the CSX line east of that frame.
- At three of the eight portals City's drawn track stops 1–2 m outside the mouth, though a test that builds the
  track without City's raised ground reaches into all of them. The ghost path fell back to a straight chord there and
  jumped about 1 m.
- A short train wholly under a cover made the follow camera snap from its tail to its lead, about 109 m, in one
  frame. The aim now slides from one to the other.

![Selected and unselected over the CTR and Gulch covers](log/ghost-3b/csx-overview.jpg)

[Five Points and Courtland portals](log/ghost-3b/portals-five-points-courtland.jpg) ·
[Unselected portals](log/ghost-3b/portals-unselected.jpg) ·
[The plaza frame](log/ghost-3b/plaza-overview.jpg)

## 2026-12-01: Release 26, and a gate passed by 4 milliseconds

Release 26 went live carrying two releases' worth of work: release 25 was packaged but its phone
test could not run that night, so it was folded into the next one. Every opening shot now holds 120
to 155 MB less memory than the release before it on the live site (phones 424–426 MB to 302–304,
desktops 547–574 to 392–418), the light and night changes arrived, and the Spring Techwood sidewalk
is part of its bridge.

The build-time gate was the close call. At a 6x-throttled CPU, building the north and south bands
took 4,868 ms against a limit of 4,872 set from the previous accepted figures: three of the six runs
were over it, and the median passed. Re-measuring the old release in the same window gave 4,757 ms,
so the same build also read +2.3% against a 3% limit.

Two surprises came after the numbers. A road check that CI does not run failed on one patch:
22 m² where the new sidewalk band ends on top of another deck, which is what it was designed to do.
And the wider desktop shadows cost twice the shadow-pass draws at sunrise (91 to 179) while CPU time
per frame did not move, which says nothing about the GPU.

![Spring Techwood, release 24 above, release 26 below: the separate sidewalk deck is now a band](log/release-26/spring-techwood-sidewalk-r24-r26.jpg)

### 2026-12-01 — A building's footprint is not a deck

The last bank holding the release stood south of the stadium: a row of 5 m teeth beside Martin
Luther King Jr. Drive and a wedge of grass over the road where its bridge lands. The audit had
reported it as one 1.09 m poke. The cause was our own rule that buildings beside the lost deck take
the deck under them, which ran on 50 m into the stadium's footprint. Keeping the bare ground there,
below one straight wall at the forecourt's end, matches the ground without the lost deck.

![South of the stadium: before, after, without the lost deck](log/undercroft/38-stadium-south.jpg)

### 2026-12-01 — A mountain through the courthouse
A ground spike about 100 m high stood through the Richard B. Russell Federal Building on the main
branch from the day the lost deck merged, and none of my stills or audits had framed it. The surface
the deck is read from includes building returns. Nodes of the tower's roof, just outside its mapped
footprint, were taken as deck, and the rule that slopes the deck's edge down to the street spread
them 30 m: the ground stood 106 m above the bare grid. The same fault raised nodes inside State Farm
Arena by up to 31.6 m, and two of its green cones showed against the arena's wall.

The fix is one bound: no deck in this precinct stands more than 8 m above the scene's datum (the
plaza streets are at 0 to 3, and 99% of the surface is under 6), so anything higher is a roof and is
filled from the deck round it. The largest lift in the fixture went from 106.5 m to 24.7 m, which is
the plaza deck's own depth on its west side. What caught it was not a picture but a number nobody
had printed: the fixture's own maximum. It is now a test.

![The courthouse and the arena, before and after](log/undercroft/42-spike-396.jpg)

### 2026-12-01 — The plaza waits a release

The lost deck went back in its box for one release. Raising the ground to the plaza put the
Georgia World Congress Center's entrance canopies under it: the building was modelled on the bare
grade, and at 396 m its colonnade read as a line in the grass. Release 27 ships with the raise, the
portals that need it and the freight ghosts under them switched off by one constant, so those places
look as they do on the live site, and the work stays in the code with its tests.

Switching it off was not one line. The grid check that already gated the raised ground left the
Norfolk Southern portals standing in the open on bare earth, one wall builder read the deck's data
without asking, and the freight ghosts would have drawn straight lines across any break in the
track. The switch now covers all of them.

![Release 27 with the lost deck off, against the live site](log/undercroft/49-r27-off-plaza-gwcc.jpg)

### 2026-12-01 · The gores were one name away

Row 1's freeway had no gores, and the lint counted twelve missing. The geometry was all there:
every one of the row's fourteen merges and diverges already had a computed wedge. The row was
simply missing from the list of boards that get Connector paint, so I-20 south of z 1100 drew with
the generic road painter: thin two-lane stripes, no shoulders, no median, and a different look from
the board next door, which a seam blend had been smoothing over. Adding `summerhill-north` to the
list painted twelve gores; the other two open east of the row's edge.

Turning it on also ran ramp edge lines across the streets the ramps end on. Junction boxes, built
for one junction on the Connector, cover the three row 1 ramps that cross a street. The first test
passed with no chevrons drawn at all, which review caught.

![Row 1's I-20 at one diverge, before and after](log/ui/road-kit/i20-row1/gores/sheet-gores-150-day-2.jpg)
### 2026-12-01 — A sidewalk that ended in the road

Sam's screenshot from the live site showed the Spring Techwood bridge's sidewalk running down to
where the one-lane ramp meets the street, and stopping there, in what read as the roadway. A long
wall stood between the ramp and the street beside it. We had asked for the first part ourselves two
days earlier, when we ran the sidewalk to the end of the deck so it would not stop over the trench.

The map had the better answer. Where the bridge's sidewalk way ends, the footway carries on, turns
back and runs diagonally off toward the street. The ground under that point is 9.5 m below the deck
and only comes up to it 36 m along, so the walk got its own small bridge to that spot. The same
footway at the other end of the bridge now stays beside the ramp until it lands.

The wall came down by making the two decks one surface: the ramp follows the street deck's height,
0.4 to 0.5 m under its own lidar, and starts at the street deck's edge, with painted lines opening
into a point. They get a wall again 64 m from the joint, where their edges part. The road lint
rejected two drafts. Laying the ramp 15 mm under the street counted as 266 m² of stacked road
against a limit of 249 (it is now 149, from 241 before), and moving the ramp's wall off the street's
lanes left 6 m of bridge edge with nothing on it.

![Spring Techwood from Sam's angle: before, the sidewalk ends where the decks merge; after, it walks off to grade and the ramp opens from the street with painted lines](log/ui/road-kit/spring-techwood-landing/match-day-before-after.jpg)

### 2026-12-02 · Why a ramp's guard wall stopped 5.6 m short of its own corner

Three small faults on today's south-band board, all at row 1's seam. The ramp 38964506 crosses z 1100 at
26 degrees, so its half ends in a 19 m diagonal cut. That cut was open: from outside you saw the inside of
its side faces, the speckled strip. It now has an end face (4 quads, 24 vertices, only on the listed steep
seam). The left parapet stopped 5.6 m before the corner and the slab's side faces ran on bare. The lane probe
that opens a parapet beside another lane steps 0.7 to 1.8 m inward, and near the slid corner that step
crossed z 1100 and landed on the same ramp's own continuation in the next board, so the wall opened itself.
A probe outside the board no longer counts at a steep seam. The other fix is a junction box where the south
band's ramp 949953909 ends on Hill Street at (1134.98, 1088.49); its lines had run across the street.

Geometry hashes of every mesh before and after: the only mesh that changes is "Decks and embedded rails",
by +24 vertices. Road lint passes both tiers; only south-band moves (open edge 156 to 151 m).

![Hill Street](log/ui/road-kit/row1-followups/hill-150-day-before-after.jpg)
![38964506's cut end](log/ui/road-kit/row1-followups/seam-cut-end-before-after.jpg)

### 2026-12-02 · A slab that matched nothing

The Capitol Gateway portals have a ground-coloured slab behind each headwall, closing the gap where the bank still slopes within one 5 m grid cell. Taking it out showed why it is there: through the gaps you look straight into the tube. What was wrong was its colour. The slab is vertex-coloured, the ground a graded texture, so a hex that looked right in the source rendered as a darker, greener shelf. Three tries by eye (pale grey, bright green, then a lit-ground match, `#afb995`) settled it; the edge where slab meets bank is still the bank's own sawtooth, which only grading the terrain would remove. The dark nubs at the apron cut are the board's clay strata faces poking through at the slot's edge. They belong to the terrain's cut-edge skirts, so they stay (see handoff).

![Portal close-up](log/ui/road-kit/capitol-tunnel-nits/portal-close-day-before-after.jpg)
![150 m](log/ui/road-kit/capitol-tunnel-nits/ne150a-day-before-after.jpg)

## 2026-12-02: Release 27, three reboots and a deck that stayed off

Release 27 was ready to gate when the Studio rebooted three times in six minutes and macOS cleared
`/tmp`, taking the working copy and half the measurements with it. The package, built before, was
untouched. The copies were rebuilt from the package's own staged data, and the check that mattered was
that the hashed app files came out byte for byte the same (0 differences), so the gate could be run again
on the same code. It took 45 minutes in one clean window and passed: ready +1.1% to +2.0% against
release 26, north and south build work +1.0%.

What changed on the site is small by design. The raised plaza, the covered spans and the freight ghosts
were built and then switched off, because the raise had buried the Congress Center's entrance canopies;
the pictures of those places match the live site to 0.03% of pixels. The visible gains are the Spring
Techwood sidewalk, which now walks off its bridge to the ground, and a lift of the low-sun light on wide
views. A road check that release 26 had failed passes again.

Two numbers moved the wrong way: startup streets and freight, 50 to 60 ms slower, and the ground audit's
Low tier, which printed nothing and hung on both builds.

### 2026-12-02 · The strip south of I-20 can go back to white

Row 1 came in a week ago as something City loaded and never let go. Giving it a way back needed
three things: white masses for its 442 buildings, white decks for its flyovers, and a rule that
stops the driver unloading a row it would reload from the same view.

The masses went in a file of their own, 12.5 KB, fetched only with `?stream=1`. The board's own
file comes out byte for byte as before, which is the easiest way to know the default board is
untouched. The decks were the surprise. Their heights come from the row's built decks, sampled
every 10 m, and they have to meet the south band's decks at z 1100 within 10 cm or the file goes
without them. They met within 6 cm. The review caught two ways the white could still be wrong
where the real thing was right: a ramp crossing the seam at 26 degrees ends in a square cap that
overlaps the neighbour's deck on one side and leaves a wedge on the other, so white deck ends are
now cut flush with the edge; and the same bends opened gaps between segments, so segments mitre.

The loop was the quiet one. The driver wanted a row only when the camera target stood on it, and
the loader loaded it within 300 m. A target 200 m north of the seam, from 6 km out, would have
loaded the row, unloaded it, and loaded it again for as long as someone looked.

![Row 1 white, loaded, and white again, at one camera](log/streaming/4-row1-white-visit.jpg)

## 2026-12-03: Release 28, a release that measured flat

Release 28 went live overnight with the raised plaza still off. Against release 27, at a 6x-throttled
CPU, ready moved by less than half a percent in every view and the north and south build work by 3 ms
in 4,853, so the interesting part was checking that the changes were there at all. The first cameras at
Hill Street showed no difference, because the junction box sits just out of their view; four cameras
aimed at it showed the ramp's painted lines now stopping at the street. On the phone, every opener
stayed within about 1.5 fps of release 27, and Centennial at night, re-run four times, read 30.2 fps
against 28.4.

One audit row looked new and was not: a downtown mesh read 9, then 652, then 217 points below ground
in three runs, in three different places, which is what moving traffic looks like to a ground audit.

### 2026-12-03 · Streaming learns to look ahead

Until now, every area City asked for built as soon as its files arrived, and several at once shared
the frame budget. Under `?stream=1` there is now an order: the fetches still run together, but one
area builds at a time, needed first, then nearest, then anything fetched only because the camera is
heading there. The camera's own pan says where that is: a second ahead of the target. In a 150 m/s
pan toward row 1, the row mounted with the camera still 270 to 325 m short of the seam.

The surprise was how little the unload side needed. Measured at a 6x CPU slowdown, freeing a row
shows up as one 88 ms task (R16: 88 and 128 ms), so spreading it over frames was not worth the code.
Against main, in the same hour, the default boards' draw calls, programs, geometry and heap are
the same, and the dolly to row 1 costs about the same long task with or without the order.

![The pan across the z 1100 seam, High and Low](log/streaming/2-scheduler-pan.jpg)


### 2026-12-03 · The ink that was never off

A road seam was written up as the ink pass's fault because it "vanished with ink off". It never was off: `nopass=ink` is read only under `?perf`, so both stills were the same render, and the difference was framing. With ink really off the line is still there, and swapping the bridge approach's ground texture for a flat colour removes it. The lesson: before believing an on/off pair, check something the switch must change. Here that is the black outline along the deck's edges.

![Ink on, ink off, planes underneath, approach texture swapped](log/ui/road-kit/ink-seam/hill-st-joint-4up.jpg)

### 2026-12-03 · The line was paint stopping on the dot

The cross-line at two bridge starts was the road paint ending exactly where the deck begins: the canvas edge blended asphalt with the grass behind it, and at about 0.49 m a texel that is a visible olive hairline. Painting 2 m further, under the deck where nobody sees it, removes it on both tiers.

![Hill Street at 150 m, before and after](log/ui/road-kit/approach-handover/hill-150-ink-on.jpg)

### 2026-12-03 · Move the sample, not the paint

The cross-line at the deck starts was on all 18 street-deck ends, not two. The first fix painted 2 m further under the deck; applied everywhere it left patches of pavement on the ground below five bridges, visible beside their abutments, because the ground map is one picture shared by everything under a point. The fix that holds changes only where the approach reads that picture: 1.5 m back from the paint's edge. Nothing new is painted.

![Eighteen deck ends, before and after](log/ui/road-kit/deck-ends/deck-ends-before-after.jpg)

### 2026-12-03 · The freeze after the camera stopped

The phone run of streaming showed a freeze about three seconds after the camera stopped. A CPU profile of the same routes at 6x slowdown put names to every long task, and two guesses were wrong. The three biggest-looking freezes on the way back were near houses being built, which happens with streaming off too; they are now their own item. Streaming's own share was rebuilding the road traffic when an area loads or unloads, in one task: half of it working out the lanes again, and 40% building the same seven car models again.

Each car model is now built once and copied, and the lanes are worked out a share of each frame, in tasks separate from the frame's drawing. At 6x:

- the task where row 1 loads went from 246–260 ms to 141–148 ms, about 100 ms of it that row's own houses;
- no task over 100 ms follows row 1's or R16's unload (R16's was 109 ms, from the Midtown arterials).

The lesson: a profile with the feature switched off is what separates its cost from the app's.

### 2026-12-03 · A stalled frame read as a dive to the ground

On the A16, the dolly test never loaded the row it was flying to, both passes: R16, kilometres the other way, had been requested and held the one build slot. The zoom prefetch predicted where the orbit would be in a second from the last step alone. After a long task, two checks 22 ms apart spanned a whole frame's zoom, 10,545 m to 9,695 m, which extrapolates to an orbit of 0 m. That passed the "looking north from close in" test while the camera was still far out with R16 in view.

The prediction is now never under 60% of the current orbit. On the Studio it reproduced only once the frames were stalled on purpose (350 ms every 1.2 s): 2 of 2 runs requested R16 before the fix, none of 2 after. The lesson: a rate taken from one frame step is only as steady as the frames.

### 2026-12-03 · A deck built over the ground, not out of it

Raising the Gulch's ground to the lidar's heights made slopes, draped footways and raised paths, and half a day of patching each exposed the next fault. The deck is now what it is in life: a structure over ground that does not change. Its top reuses the board's own ground map, so streets and paths come up with it, over 7.7 ha with a 4 KB fixture. Seven lawns come from a vegetation index on 2023 aerial imagery, kept only where the photo shows turf. Behind a dev flag; production draws as before.

Two things surprised us. A 1.4 m step between two deck levels draws as a long black line across the paving, so the deck became one level. And a row of tiny black crosses by the arena was not poles or lamps: two polygons met edge to edge, coordinates rounded to 10 cm left pinholes, and the ink outlined each one.

A second set of dot rows was the released road bridge under the new street: its railing posts drew through the deck above. The slab now leaves the bridge decks it covers, and their piers, undrawn, while their heights stay readable. Rows of dots stayed at the west ramp until the slab view also dropped the part of that offset that grows with the angle; both fixes are needed.

![The released city beside the slab, by day](log/undercroft/slab1-day.jpg)

### 2026-12-03 · Streaming passes the phone, and a stall that was never its own

Streaming is ready to be on by default. On the A16, with one tab open, five alternating runs of the row 1 visit gave a worst return-leg task of 210 to 576 ms with streaming and 230 to 673 ms without it. The runs over 450 ms each held one major garbage collection of 105 to 157 ms, in both arms; what fills the rest is still open.

What surprised us: an earlier comparison had been taken with 554 tabs open in the phone's browser. The lesson: count the tabs before reading a phone number, and alternate the two arms.

![Row 1 seam sites under the flip](log/streaming/3-flip-row1-sites.jpg)

### 2026-12-03 · Putting the city on its new floor

The deck changed where the floor is, and everything that asks "how high is the ground here?" had to hear about it: figures, street lamps, buses, car heights and the camera's aim. One lookup answers for all of them, the deck's top over its footprint and the old ground elsewhere; tunnels and ways already higher keep their height. With the flag on, the ground audit's count of vehicle samples below the surface fell from 5,951 to 57. The one nobody had listed was the camera: it aimed at the old ground 20 m down, so a close orbit over the plaza ended up with its nose against the paving.

![Increment 1 beside increment 2 at night](log/undercroft/slab2-night.jpg)

### 2026-12-03 · A build-work gate that could not fail

The release gate said release 29 built its two Downtown sections in 48% less time than release 28. It did not. Each section's figure was the change in one page-wide counter while that section built, so anything building at the same time was counted again. Release 28 built north and south together and counted them nearly twice (4,880 ms); streaming builds one at a time (2,518 ms).

Each build now counts its own steps. At 6x on the A16 viewport, north plus south reads 1,632 ms with streaming and 1,618 ms with `?stream=0` (six runs each). A 150 ms delay added to the south build raised it by 164 ms, which the +3% rule rejects. The old figure was still 2,557 ms at default, because the Sweet Auburn corridor builds during north.

The lesson: a shared counter measured over a time window measures the window, not the job.

### 2026-12-03 · A building the lidar never saw

The GSU Convocation Center opened in 2022; our elevation survey is from 2018, so the map drew it as a 9 m brick box. No height is published that we could find. Two of the architect's photos have parallel verticals and a known footprint, so we solved for the camera and read the roof off the picture: about 332.5 m above sea level, 22 m over the east door and 27 m over the west. The Olympic cauldron tower next door, which is in one of the shots, pinned the scale.

What surprised us: with the camera solved, the same arithmetic gives the position of every window and slot, so the façade was traced, not eyeballed. The one solve with no spare observations fitted perfectly and was 5 m out.

![Generic massing beside the model](log/convocation-before-after.jpg)

### 2026-12-03 · A softened seam that smeared the paint

Release 29 blends 16 rows of ground paint either side of the z 1100 seam, to soften a colour step. It faded each column toward the mean of that column's two edge rows, so a lane line or dash that happened to sit on the edge was dragged about 8 m as a faint streak across I-20. The blend now shifts each side by the median edge step over 16 columns each way, at the same strength, and leaves alone a column whose two edge pixels are the same paint. Review found both halves of that rule: without it, a road painted alike on both sides picked up the ground's step; my first cap, by each column's own difference, left a stripe under a marking on one edge. A colour difference that runs along the seam is still softened.

The surprise is that in the seam views we shot (High by day and night, and Low), the new blend is hard to tell from no blend at all. The streaks were the most visible thing it did.

![I-20 at the seam, before and after](log/2026-12-03-row1-seam-streaks.jpg)

### 2026-12-04 · Two megabytes of normals nothing lit with

With row 1 held in memory, Low drew 191.5 MB of geometry against a 190 MB target. The planted beds, hedges and walls are flat-shaded: their lighting comes from the triangles on screen, and the stored normals only nudge the shadow lookup. Storing those normals as bytes instead of floats takes 9 bytes a vertex off. The row 1 stay route now reads 189.6 MB (visit: 186.6 → 184.9), and the program count didn't change.

The surprise was the pixel diff. Two identical builds already differ in tens of thousands of pixels by a shade. What looked like a real change from the new build turned out to be mostly the perf overlay printing its smaller memory figure.

![Planted beds before and after](log/streaming/row1-landscape-normals.jpg)

### 2026-12-03 · Closing the deck over the tracks, and taking the road with it

The deck now runs over the railway east of the plaza lawn, with a portal where the tracks leave its south face, and Andrew Young Boulevard climbs onto it by two ramps. The 2023 aerial photo shows that cut open in real life; closing it is a design choice. No train in City runs on that track bed, so there is nothing to watch go under it yet.

Moving a road up leaves its old self behind. The low copy of the south leg sat about 0.4 m over the Gulch floor, and the rule that hides covered decks only looked at ones more than 1.5 m up. Widening that rule cut holes in roads that merely passed underneath, so only the way that runs along a ramp now counts as having moved. Paint needed the same care: blanked slice by slice below each ramp, and a street passing under one is left off its top. A model review found two more faults our stills had missed, including a portal wall that crossed a track.

![The open cut, closed, by day and night](log/undercroft/slab3-closed-well.jpg)

### 2026-12-04 · Houses that wait their turn

Flying back north froze for a moment every few seconds on the phone. Each freeze was one 800 m tile of detailed houses (eaves, porches, windows) being built inside a single frame: 170-220 ms on the Studio at a sixth of its speed, up to half a second on the A16. The build was already written as a series of small steps; it was simply run all at once. It now takes a few milliseconds a frame, and the plain far houses stay on screen until the detailed ones are complete.

On the test route the longest task fell from 738 ms (everything built in one go) to under 65 ms. The price is that detail arrives late: up to 0.9 s on the Studio at 6x, on a camera crossing about 100 m a second.

The plain houses are visibly plainer at 800 m if you look for porches and windows, and a jump straight to a close view now shows them for a moment before the detail lands. Once settled, the picture matches the old build to the same degree two old-build frames match each other.

![Far and near houses; a jump before and after settling](log/streaming/near-house-swap.jpg)

### 2026-12-03 · A tower the map had 8 m too tall

The 1996 Olympic cauldron tower and its rings bridge now stand on Capitol Avenue where two grey boxes were. OpenStreetMap tags the tower 46.6 m; the 2019 lidar puts the cauldron's tip at 38.4 m, and the same points gave the top deck (33.5 m), the bridge floor and top chord (11.5 and 15.8 m) and even the ring spacing (about 6.2 m). The model costs 0.17 MB of geometry on Low and no new shaders.

A move of the cauldron to Centennial Olympic Park was announced in June and is disputed; we found no report that anything has moved, so it stays. We found no night photograph, so at night it is dark: no flame.

![The cauldron tower and rings bridge, day and night](log/ui/olympic-cauldron/south-day-night.jpg)

### 2026-12-04 · Asking the whole city whether it was on the deck

With the Gulch slab on, the Centennial opener took 1.2 s longer to be ready on a CPU slowed six times. I guessed the slab's second ground map. The profile said otherwise: the lookup "what is the deck's height here?" tested every deck polygon for every point it was asked about, and most of those points are nowhere near the Gulch.

Bounding-box rejects, a search of only the nearby segments for the deck's edges and fewer allocations in the pass that hides covered roads brought the cost to +36 ms at full speed on Low (+2.4%) and +168 ms at six times (+2.4%), medians of four undisturbed pairs. The drawn decks, edges and paint hash the same as before. The lesson: a cheap test asked a very large number of times is not cheap, and the profile is faster than the guess.

## 2026-12-04: the lint that could not see the new deck

The road lint reads drawn triangles. With the Gulch slab on, every deck under it is shrunk to a
point and its street is painted onto the slab's top, which is a textured mesh with no road
colour. The lint saw about 5,500 m² of downtown tread vanish and failed its coverage floor
(61,031 m² against 66,532).

The fix gives the lint one new input, the height of the slab at a point, and has it read hidden
triangles from the positions the City already keeps for deck heights. Nothing new is built for
visitors. The floors now pass. Open edge rose from 679 m to 869 m (budget 640), which is the
honest answer: the slab's edges drop straight down with no parapet.


### 2026-12-04 · Nine bytes that made a faraway loop slow

Storing the planting normals as bytes saved 2 MB and, without us noticing, doubled a build step. Three steps that had taken 4-5 ms took 9-11, over the 8 ms a frame can spare. Part of it was honest work: a second pass over every vertex to convert the normals, now done in the same pass that computes them (the yard step is 3.3 ms, less than before).

The rest was odd. A lighting pass over one freeway bank, which never touches those bytes, got slower too. It read the ground through three.js's `getX`, and once that function had seen byte arrays anywhere on the page, the engine stopped specialising it for the ground's floats. Reading the arrays directly took those steps from about 9 ms to 4. We had been calling the failing test a known timing flake. It was a regression, and a bisect found it.

### 2026-12-04 · An arena is not an office

Lighting 55–90% of each glass run at random made the Convocation Center look like offices working
late. Night photographs show an arena's concourse and corner glass glowing without gaps, so each run
is now lit whole or not at all, with no new geometry. The surprise was on the cauldron: the dusk
photograph we already cited for the arena shows the bowl lit orange at its left edge, and we had
missed it. It is one photograph, so only the bowl glows. The white forms hid a second find: the
arena's lamps were boxed again on top of its walls, flickering as thin white lines.

![Night before and after](log/ui/row1-night/night-before-after.jpg)


### 2026-12-04 · Little room to the east

The next piece of the board is a strip east of today's edge, x 1800 to 3500 and 8 km long:
13.6 km² from Morningside to Grant Park, with Ponce City Market and the Krog Street tunnel
([map](log/east-extension/extent.svg)). The surprise is how little room is left. A phone's
opening view reads 163.4 MB of geometry against a 190 MB ceiling and 304 MB of heap against 340.
Drawing the strip only as white costs about 2.3 MB, and one coloured row about 12 MB and 25 MB of
heap. At a street view that doesn't fit, so no row opens on phones until memory is freed from
today's board. The strip also has about twice as many
buildings per km² as the boards beside it: houses.

### 2026-12-05 · The biggest unnamed mesh was a train station

Phones have no room for the next strip of the board until something on today's board gets smaller,
so we went looking for geometry still stored the wasteful way: colour and normals as twelve-byte
floats where three bytes each will do. Nine large meshes had no names. Eight were the ground itself.
The ninth was Brookwood, a small depot and its tracks at the far north end: 157,000 vertices, every
tie a separate box. Storing its bytes properly frees 2.7 MB of geometry and about 3 MB of heap at
every view we measured, which by itself covers the 2.3 MB the white strip needs. Across 40 matched
views, both tiers, day and night, at most 0.005% of pixels changed visibly (by more than 32 of 255).

![Brookwood station before and after](log/packing/brookwood-before-after.jpg)

### 2026-12-05 · Eight megabytes of lawn

Every yard, hedge and flower bed in Midtown and Ansley Park carried its colour as three floating
point numbers per vertex. Changing two lines in the one function that builds them all frees 8.0 MB
of geometry and about 8 MB of heap on the High tier, and 1.7 MB on phones, which draw far less
planting. Dark soil was the worry, since bytes are coarse near black. On phones no pixel in 40
matched frames moved by more than one step in 255, and High differs from main as much as main
differs from itself. Requires a web rebuild only.

![Planted beds before and after](log/packing/planting-before-after.jpg)

### 2026-12-05 · The lawn under the lawn

Packing the yards' colours left their ground cover, the draped patches of turf, meadow and mulch,
still holding a float normal and a float "which cover is this" number for every vertex. As bytes
they free 7.0 MB of geometry and 7 MB of heap on High, and 0.8 MB on phones. The mown stripes on
formal lawns are chosen by that number, so they were the thing to check; they are unchanged.
Requires a web rebuild only.

![Lawns before and after](log/packing/cover-before-after.jpg)

### 2026-12-05 · Two readers that asked for an exact brown

Packing MARTA, North Line and streetcar track to bytes frees 6.5 MB of geometry and 6-7 MB of heap
on both tiers. The surprise was who reads those colours back. The far view drops sleepers and rails
by finding triangles of exactly their paint, to one part in ten thousand, and so does the code that
finds the rail tops under a train and the walls under the North Line flyover. A byte holds colour
only to about one part in 500, so all three would have found nothing and said nothing. The match now
compares against the byte value, with a test that fails without it. Needs `pnpm data:bake` (the
matcher is in a baked folder) and a web rebuild.

![Track before and after](log/packing/rails-before-after.jpg)

### 2026-12-05 · The first block east, and what it weighs

Everything we know about growing City east of Midtown was estimates, so one row got built to find
out: Old Fourth Ward and Poncey-Highland, with Ponce City Market and the BeltLine's Eastside Trail,
behind `?east=1`. It is 890 buildings, 1,082 road and path runs and 1,775 tree crowns on 1.36 km².
The plan guessed a row would cost phones 12 MB of geometry and 25 MB of heap; it measured about 9.5
and 13 at a 600 m view. That still leaves little room (177 of 190 MB, 316 of 340), and those are
fresh loads, not a view reached after travelling. As a white study model the row is 22 KB. The
surprise was a tree bake that crashed: this row sits entirely east of one of the two height tiles
the other rows straddle. Ponce City Market is still the generic building kit, and the ground paint and
one road step visibly where the new row meets the old one. Both are next.

![The first east row, day and night](log/east-s6/row-day-night.jpg)

### 2026-12-05 · The trail that was filed as a railway

The new east row had Ponce City Market and almost none of the BeltLine beside it. The Eastside
Trail runs on an old rail bed, and OpenStreetMap remembers: those paths are tagged both as
cycleways and as abandoned railways, and our extractor reads any railway tag as "not a road". Five
runs and about 850 m of trail came back, with its short bridges over Ponce de Leon and North
Avenue. Two edge problems went with it. The "paint step" where the row meets Midtown wasn't a colour
step at all: each board paints only its own streets, so a road on the line lost half its width.
Painting a 24 m strip twice and copying what differs took the broken rows from 179 of 1,639 to 22.
And one clipping box for the whole board meant that opening it for one row untrimmed the trees
and roofs along every other row's edge. Each row now has its own box. Ponce City Market is still
the generic building kit.

![The Eastside Trail, before and after](log/east-s6/trail-before-after.jpg)

### 2026-12-05 · The decks were the big one

Every bridge, deck, kerb, painted line and freight rail still carried float colour and normals.
Packing them frees 15.4 MB of geometry and 16 MB of heap on phones, and 22 MB of each on High,
more than the four earlier packing changes did for phones put together. That is the room the first
row east of the board was short of. The 17th Street Bridge was the one to watch, since its night
glow is computed from those normals; it matches. Needs `pnpm data:bake` and a web rebuild.

![Decks before and after](log/packing/decks-before-after.jpg)


### 2026-12-06 · Ponce City Market gets its tower

The biggest brick building in the new east row was a cream box. Its footprint turned out to be the
easy part: rotated 4.1° to the Ponce facade, all 26 vertices of the mapped ring sit on plan lines, so
one prism with one window grid per edge, the same roof level (nine floors at 4.6 m, 42 m), and a
17 m tower with its limestone bands and copper pyramid is the whole model. The tower's height came out
of a floor count in the National Register's own photograph: its cap sits about 5.5 window rows above the
parapet, which lands at 66 m, and the pyramid takes it to 69 m, the cited 227 ft. It costs 0.3 MB of
geometry and no new shader programs: street view at z −3300 reads 175.3 MB / 316 MB heap on Low
with the row mounted (175.0 / 316 before) and 263.0 / 409 on High (262.7 / 409). The night view is
still a guess: of 26 Commons files, one is a dusk view, from far above, and none shows the facade lit.

![Ponce City Market, before and after](log/east-s6-pcm/pcm-day-oblique.jpg)

### 2026-12-06 · One east row at a time

An east row now waits for the others to leave. Before it builds, R16, row 1 and any other east
row go back to white, however near, unless the camera wants them. The rule is "evict, then build",
so memory never holds a row too many while a new one allocates; the plan's phone peak assumed
exactly that. At a seam between two rows the one already loaded keeps the choice until the target is
150 m past the edge, so a wobble doesn't swap them. Behind `?east=1`; a web rebuild only.

### 2026-12-06 · Standing on white

With one east row resident, the next row can't load while the camera is still pinned to the one
that is. The orbit target used to be clamped to the loaded boards, so a visitor at S6's edge could
never walk onto the white beyond. It can now: the target may move over an east row's white, at the
height of the white file's own ground, and the row loads under it. Same camera, white then loaded,
below. The white's last grid column sits on the edge, closer than the file's step, which a first
version of the height read got wrong by 25 cm until the test caught it.

![The camera standing on S6 white, then loaded](log/east-white-camera/stand-white-loaded.jpg)

### 2026-12-06 · Show full board and the east row

Show full board keeps R16 mounted for the session, and a phone with R16 and an east row both
resident reads about 342 MB of heap against a 340 ceiling. So an east row now ends that hold: the
moment one is wanted, R16 is no longer needed, goes back to white with the other boards, and stays
out while the row is resident, whether Show full board is pressed again or the camera looks north.
Walking into R16 itself, or following a vehicle there, still loads it. Behind `?east=1`.

### 2026-12-06 · The east strip's other ten rows

Ten more rows now have data behind `?east=1`: S1–S5 and S7–S11, 13.6 km² in all, built through the
same `square_board.py` path as S6. The OSM downloads took about 30 s a row and Overture 18 s;
nothing in the strip had a missing DEM tile. A row is 70–160 KB gzipped for a visitor, and the
white file for all eleven is 207 KB. One bug surfaced from S7, which sits wholly inside one USGS
tile: the north-tile fill read an empty selection and crashed, so it now runs only when the first
tile left holes. The surprise was in the web code, not the data: king and auburn were built with
every join the section table listed, so adding S9 and S10 would have grown a wall on both with the
flag off. They now ask the mosaic, which drops a parent's east join unless the flag is on.

![S9 near Inman Park, High](log/east-rows/s9-high-14.jpg)


### 2026-12-06 · Eleven rows, two draws

The white strip is eleven more areas, and a white area is one mesh and so one draw, two with shadows.
High at night on the full board reads 490 draws against a reserve edge of 495, so eleven meshes
would not fit. The east rows now share a mesh per 4 km of z (an int16 decimetre coordinate can't
reach farther from one origin), each row keeping its own state and dissolve: the shared mesh's index
is rebuilt from whichever rows are drawing and how much of each. The ink pass tests at most sixteen
white rectangles, so rows that abut share one. Built and tested on one real row and synthetic ones;
the other ten wait on their data.

![S6 at night, white then loaded, through the batched white](log/east-white-strip/night-white-loaded.jpg)


### 2026-12-06 · Historic Fourth Ward Park: the walls were in the 1 m DEM all along

The first version of the park drew its walls from the 5 m board ground, a metre either side of the
line, and they came out as thin ribbons on a lawn. The USGS 1 m DEM already holds them: sampled two
metres either side of each of the ten mapped walls, the drop runs from 0.3 m to 5.6 m (the longest wall
at its median 3.8 m, three of them over 2 m), and the pond's water line is -53.4 m scene, about a
metre under the ground round it. The pipeline now bakes each wall's low and high side into
`features.json`, and the web side draws a thick light-granite course from the low ground up to the high.
I also tried digging the basin deeper with ground cuts, to the 2.6 m an eyeball of the photos suggested.
It did not work and it was not true: the ground cut handles only convex shapes, so a kidney-shaped
pond needs convex pieces, and abutting pieces left free-standing slabs at their seams (an old lesson:
abutting polygons need overlap). The DEM said the pond sits about a metre low, not 2.6, so the cut came out.
The pond is still ground paint, now with a curb at the DEM water line; the amphitheatre is a pale stage
and six level grass terraces that follow the ground. The cascade is not modelled. Six east rows'
contexts and four crown packs changed so no tree stands in the water.

![The park, before | after](log/old-fourth-ward-park/close-high-day.jpg)

### 2026-12-06 · A clubhouse that costs nothing but its shell

Two finished clubhouses had sat in an archive bundle since November 26 on a base that had since moved 1,200 commits. Porting the Ansley Golf Club meant keeping the model and re-fitting everything around it. On the current board the grounds were the surprise: a pool, valet drive, bed and flagpole in their own mesh added a draw and a whole shader program, and High already sits at 94 programs of a 100 ceiling. Appending the same triangles to the existing golf-flag mesh added neither. The painted shell and its lamps still cost two draws, so the tee markers (a separate mesh on a second material per golf row) joined the flag mesh: the full-board frames read 439 draws by day and 490 at night, exactly as before.  The Brookwood close view reads 93 against 93. The study's tree-trunk fix touches every tree, so it stayed behind for a separate decision.

![Ansley entrance, before and after](log/ui/ansley-clubhouse/high-entrance-day.jpg)

### 2026-12-06 · A roof made of twelve overlapping hips

The Piedmont Driving Club's mapped footprint is a ring around a courtyard, so a single hip roof can't cover it. The study covered it with twelve convex wing pieces, each with an exact hip on one shared 4.9 m ridge rise, overlapping through the junctions so the highest surface forms the valleys. At 0.5 m resolution about 20 m² stays uncovered outside the rotunda and 44 m² overhangs, at two notches. Porting it to the current board was one dispatch line; the cost showed up in the counters instead. The club is a painted shell, so it draws alone: 439 → 440 draws on the full board by day and 490 → 491 at night, 92 → 94 at its own camera, and no new program. The first port also read dark at 23:30, the same failure as Ansley's. The only night photograph shows lanterns and recessed downlights on the park terrace, so the terrace lamps are drawn from it and the rest of the lit windows are illustrative.

![Piedmont Driving Club courtyard, before and after](log/ui/piedmont-driving-club/high-court-day.jpg)

## 2026-12-04: a parapet for the Gulch slab, third rule

Once the lint could see the slab, it said what the stills had not made me notice: its edges
dropped straight to the ground. The first parapet rule put one wherever a street ran within 8 m.
It drew short, broken stubs, because sidewalks come and go and the road's centre line is often
10 m in from the edge. The rule that works is the plain one a real deck follows: a parapet along
every drop of a metre or more, open only where a way goes through. Open edge downtown with the
slab on fell from 869 m to 712 m (budget 640). The parapet is 0.28 m thick with a cap, the road kit's
own size. Still behind the dev flag.

![Slab edges without and with parapets, day](log/undercroft/slab-parapets-day.jpg)


## 2026-12-06: a 70 m parapet that vanished as one quad

The last open-edge site on the Gulch slab was a footway that had lost both its parapets. Its walk
is drawn in 2 m pieces, but a straight parapet is merged into a single quad, here 70 m long. The
slab hides whatever it covers by each face's middle, and this middle was under the street, so the
whole wall went, 20 m of it in the open. The fix breaks a wall run where cover starts or ends.
The other change was subtraction: every parapet opening I had cut for a crossing way was wrong,
because each of those ways passes 3 m or more under the deck. With the slab on, downtown's step
count and open sites now match slab-off. Still behind the dev flag.

![Four slab edges, before and after](log/undercroft/slab-gaps.jpg)


### 2026-12-06 · Fourth Ward Park, step 2: the small things that make it a park

The second pass is all detail, and all of it merges into the structures mesh that already exists, so
it adds no draw. Black steel railings (1.0 m, a post at every 2.5 m node and two rails) run along the
high edge of every wall that drops 1.2 m or more. A curved concrete overlook, 3.2 m wide with a
fascia and two piers, leaves the west bank and arcs 14 m out over the water. A static spray rises from
a jet in the south bowl. Reeds and rocks (about 110 clumps and 60 stones round the 330 m shore, seeded
per element) replace lawn to the water's edge. The one bug worth telling: the first draft seeded one
random stream for the whole shore, so S6 and S7, each skipping the elements outside its bounds,
drew different reeds than one big board would; a test that sums the two halves against the whole
caught it, and every element now seeds from its own index. The cascade is left out: the photos fix its
look but nothing in them fixes where it stands.

Then Sam asked for "that terraced feel, because it's fairly iconic" over a true depth. The DEM
puts the water about a metre under its surroundings, so the terracing is built up from the water
instead of dug: three granite tiers (a 1.1 m face and a 2.8 m ledge each) rise 3.3 m beside the water
and fade out beside the stage and the mapped walls. Triangles for the whole park detail and tiers: about
two thousand more than step 1.

![Step 2, High at 2 PM](log/old-fourth-ward-park/step2-close-high-day.jpg)

### 2026-12-06 · Trees that hovered over their own trunks

At the Ansley porte-cochere a red maple's crown floated above a 1.4 m stump. The cause was every broadleaf tree on every board: the crown is rotated octahedra around `trunkH + 0.85R`, so the lowest clumps start 0.3–1.8 m above a trunk that stops at `trunkH` (median gap 0.6–0.8 m, worst 3.3 m over 6,595 trees). Running broadleaf trunks 0.65R further into the centre clump closes every gap with at least 0.79 m of overlap, adds no triangles, and leaves calls, programs, triangles and geometry identical on four measured views.

![Ansley maple, before and after](log/ui/tree-trunks/high-ansley-june.jpg)


### 2026-12-06 · The cascade was in the map after all

The park's stone cascade stayed out of two PRs because no photo said where it stands. OpenStreetMap
did, sideways: an intermittent `waterway=drain` from the south plaza that ends in a little coil, which
the aerial shows is a paved spiral, and from there the 1 m DEM falls 7.9 m in 12 m to the water. That
was enough for three falls between granite slabs, about the size of the written accounts. The same
archive had the fountain node, 2 m from where I had put the jet by eye. A trap on the way: I removed
one canopy crown beside the falls, and half the park's trees changed kind and colour. City draws each
tree's look from one seeded stream in list order, so deleting a crown re-rolls every tree after it. The
crown went back.

![The cascade from the water, High at 2 PM](log/old-fourth-ward-park/cascade-high-day.jpg)

### 2026-12-06 · The Eastside Trail's bridges had been sagging

The trail's bridges in Old Fourth Ward drew as 4 m ribbons that dipped and humped over their streets.
The deck ends took their height from the ground at OpenStreetMap's bridge ends, which in the bare-earth
model is 3 to 4 m down the embankment; it reaches the old rail grade 7 to 14 m further on. The USGS 1 m DEM gives the grade itself, about
6 m over Ponce de Leon and North Avenue and 7 m over Ralph McGill. Running each deck on to meet it,
at 5.5 m wide with abutments and girders under it, made them read as the railway bridges they are. A
second surprise: the plan called the third one Freedom Parkway, and the data says it crosses Ralph
McGill. Lamps cost no draw call. The posts join the road mesh, and their light is a pool painted into
the rows' night maps.

![North Avenue bridges, before and after](log/old-fourth-ward-trail/north-day.jpg)

![Trail lamps at night, before and after](log/old-fourth-ward-trail/mid-night.jpg)

### 2026-12-06 · Follow stays on the lead car through tunnels

Sam: following a train into a tunnel, the camera slid back to the last car above ground, then jumped.
Follow framed the front *drawn* car, so each car lost at a portal handed the aim to the one behind,
and when none was left it fell back to the middle of the train. Clipping was only half of it: cars
well inside a tunnel have no mesh at all, so the rail sources now report where the followed train's
cars are, cover or not, and only a board edge cuts them. Drawing, x-ray and the status words are
unchanged. Stepping one second at a time on main: the aim froze at the Midtown portal and then jumped
62 m, jumped 58–59 m as trains came back out, and the downtown freight jumped up to 99 m at its
covers. None of those steps remain.

![Entering the North Line portal, before and after](log/2026-12-06-follow-lead-portal.jpg)

### 2026-12-06 · Ten draws from six-triangle signs

High at night on the full board read 490 draws against a reserve edge of 495, and four of the five spare
belong to the BeltLine rail. A per-draw capture (`__perf.captureDraws`, now with the calls three.js
itself counts) showed where they went: 22 are post passes, 17 zero-triangle rows cost nothing (three skips
an empty instanced draw), and about 50 meshes drew under 60 triangles. The tiny ones were signs, a pair
here, four there, each its own mesh sharing one material.

Those now merge (`city/draw-merge.ts`): Grady's four lettering faces, Altitude's two, Georgia Power's two,
two Sweet Auburn sign pairs, and the underpass lamp housings, which ride in the soffit mesh. Measured against main after
the Driving Club landed: 491 → 481 at High night full board (Low 385 → 375), 197 → 192 at Centennial by day,
programs unchanged. One cut I took back: merging the five Peachtree Center pane meshes saved four more, but the far-board
landmark boxes are fitted per mesh, and one mesh spanning five towers drew boxes across the gaps (Codex's
review caught it). The surprise: matching
material signatures found 26 candidates, and about half were unsafe. The terrain joining edges are toggled
by name, and the 1180 Peachtree veils are separate on purpose so three.js sorts them. `?perf&merge=off`
restores the separate meshes; flag-off pixel diffs match an on-vs-on run's noise, whose 255-valued
outliers turned out to be the animated avatar button in the page UI.

## 2026-12-06 — East S1 and S11 stand free of their parents

S1 stands on R16 and S11 on Summerhill north, and both of those go back to white whenever an east row is wanted, so the two rows could never build. They now wait for the board *under* that parent (Brookwood station, the south band), which keeps the mounted board in one piece, and keep a closed wall on the parent side until it mounts. The surprise was how much else assumed the parent came first: building footings at the seam, the road-ink repair, and the unmount order. Behind `?east=1`. [S1](log/east-free-rows/s1.jpg), [S11](log/east-free-rows/s11.jpg).

### 2026-12-06 · Five finished models, one draw

Five models had been built and left on old branches: the American Hotel, 30 Allen Plaza, the W.D. Grant
building, the Ellis Hotel and a row of parked cars on 260 Peachtree's roof. I ported the model code onto
current main rather than merging the branches. The first night full-board read was 18 draws higher, which
was far too much for five buildings. The cause was one 500 m cell downtown: the landmark batcher draws a
cell's lit walls in one call only while it has 16 or fewer lit ranges, and the new skins pushed that cell
past the cap, so every range fell back to its own draw. Raising the cap to 24 (two more small uniform
arrays' worth of slots, same program count) brought the batch's whole cost to one draw: 481 → 482 at High
night full board, about 0.4 MB of geometry, no new shader program. The other catch was a cornice on the
Ellis that floated 0.34 m off the wall and had been floating on its branch too.

![High, day: before and after](log/ui/top-five-port/high-day.jpg)

## 2026-12-06 — Seven draws that were walls

With `?east=1` the High night full board drew 490 against a 495 ceiling. Only 2 of the 9 extra were the east white. The other 7 were the walls each board stands along x 1800 while its east row is still white, each its own mesh so it could be hidden. They now sit at the end of the board's skirt and are hidden by draw range: 484. The surprise was the trade: close views draw 1-3 more, because one mesh holding both ends of a 2.8 km board can't be culled one end at a time. [Before and after](log/east-wall-draws/before-after.jpg).

### 2026-12-07 · People in Piedmont Park, for no extra draw downtown

Piedmont now has walkers, joggers, dog walkers and cyclists on its mapped paths: 81 routes, 11.16 km, and
at the busiest hour some 560 people on High or 280 on Low. They are `illustrative` and the pattern is invented.
They share one instanced mesh with downtown's distant walkers. A single 176-triangle figure holds every
part, and the vertex shader hides what a kind doesn't wear, so there is no new shader program and downtown
draws one call fewer. Piedmont's own views cost one more.

The surprise is how small a person is. The first crowd read nearly empty, so it was doubled; drawing them
1.4 times life size looked like a scale error up close. On a Galaxy A16 the doubled crowd cost nothing
measurable: 84.1 and 83.6 against 84.1 and 85.2 without it, on the harness's 10 s frame figure.

![Piedmont Park before and after](log/ui/park-people/step1-before-after.jpg)

## 2026-12-07 — A board that came back a second after it left

The first walk down the east strip peaked at 408 MB of live heap on Low, against a 340 gate, though it ended at 324. A peak sampled each second showed why: streaming sent R16 back to white as the camera crossed x 1800, and the loader, which asks for a board from 100 m outside it, built it again at once. The first east row was also being built while R16 was still under the camera. With both fixed the peak is 351 on Low and 434 on High. The surprise was that the last 11 MB over on Low isn't the east at all: the same walk without it peaks at 347.

### 2026-12-07 · Fifteen more parks with people

Centennial Olympic Park and 14 other parks downtown and in Midtown now have the walkers Piedmont got, at the
same density, from the same single mesh: no new draw at the downtown opener or the full board. The surprise
is the phone: from the Centennial opener a person is under 1.5 px on a phone canvas, so nobody is drawn until
you move closer.

![Centennial Olympic Park with and without people](log/ui/park-people/step2-before-after.jpg)

## 2026-12-07 — The sign that cost nothing

Ponce City Market got its rooftop sign: PONCE CITY MARKET, 37.5 m of letters on a steel lattice,
red-orange by day and amber at night. A building's lit panes share one glow colour, so the sign is a
second lit mesh; the landmark batch folds it into the same draw as one more glow range, and the High
night full board stayed at 484 draws. The surprise was the aerial imagery. It leans: a roof appears
about 10 m east and 6 m north of where it stands, enough to put the sign on the wrong part of the
building. Correcting by height made the courtyard lawn land on its mapped building, and the sign
measured 37.1 m against the published 123 ft. [Before and after, at
night](log/old-fourth-ward-pcm/south-night.jpg).

## 2026-12-07 — The slide that wasn't a spiral

The plan was a helter-skelter and a water tower on Ponce City Market's roof. The operator's own
photographs show a straight three-lane steel slide, and the water tank is inside the clock tower, so
the roof got the first and not the second. The drop tower turned out to be white with an eight-sided
striped cap, not the red and white drums it had. At night the south front now lights about half its
upper panes instead of one in five. Still 484 draws on the High night board with the east on.
[Before and after, the roof](log/pcm-night-roof/roof-day.jpg) · [the south front at
night](log/pcm-night-roof/south-night.jpg).

## 2026-12-07 — Three milliseconds of work, a hundred of cost

A pass that saved 10 draw calls by joining a few signs had made City about 100 ms slower to load on a
throttled CPU. Timing each join found almost nothing: about 3 ms in all, the underpass one 0.1 ms.
The time turned up elsewhere, in three.js geometry functions that the rest of the load calls
thousands of times, which ran slower once the merge helpers had been through them. Our guess is V8
giving up on specialised code; we did not prove it. Rewriting the join as plain loops over the float
arrays gave back 103 ms in 20 of 20 rounds, with the same draws. One more surprise: adding timers to
find the slow part made most of the slowness disappear.

![The merged lettering before and after, day and night](log/draw-merge-raw/signs-main-vs-fix.jpg)

## 2026-12-07 — Looking is wanting

Sam on the east strip: "I have to get close for it to appear and the second I step away it disappears." Straight zoom-out kept Old Fourth Ward mounted at every distance I tried, so the first five reproductions failed. The faults were off-axis. A row loaded only once the orbit target came within 300 m, however much of the screen it filled. It was swapped out as soon as the target stood 150 m into a neighbour. And zoom-to-cursor, which feels right everywhere else, walked the target 600 m west between 500 m and 2500 m of zoom.

Now 160 rays dropped from the camera measure how much of the screen each row covers. A row loads at 8%, keeps its place down to 3%, and gives it up only to one covering 1.5 times as much. Zooming out over the strip pulls straight back. The catch is that only one east row fits in memory, so a wide view still shows white on both sides of it. [What is on screen](log/east-view/seen-and-step.jpg) · [zooming out](log/east-view/zoom-out.jpg)

### 2026-12-07 · People on the Eastside Trail

With `?east=1`, the east parks and the BeltLine Eastside Trail now have walkers and cyclists, who cross the
Ponce de Leon, North Avenue and Ralph McGill bridges on their decks. The surprises were both about edges:
the trail was first cut at every street it crosses, and a bridge's run-on at North Avenue passes into the
footprint of 725 Ponce. At the parks' density the trail looks quiet, about one person per 27 m at the peak.

![Historic Fourth Ward Park with and without people](log/ui/park-people/step3-before-after.jpg)

## 2026-12-07 — A pyramid of terraces and a tower in diamonds

Overline Residences and the Forth hotel were a flat apartment block and a low box. Now Overline steps
down seven times toward the north and Forth is a faceted glass tower in a pale diamond frame, for
0.6 MB more geometry on Low and no new draw (still 484 on the High night board with the east on). The
surprise was a window bug no still would have explained: one helper walked the walls the wrong way
round, so every window and floor band sat 7 cm inside the brick. [Before and after, from over the
pond](log/old-fourth-ward-neighbours/pond-day.jpg).

## 2026-12-07 — Flush at both ends

Fifth Street's park deck over the Connector got its park back: lawns, planting tiers, a trellis over the
south walk, lamps and trees on a 68 m wide deck. The hard part was the last metre. Sam's rule was no dip
over 10 cm and no grade break over 2% from 60 m before the deck to 60 m past it, and the board's ground is
a 5 m grid storing heights in 10 cm steps, so one rounding step is already a 2% break. The grid does the
bulk of the fill; the finish is cut as exact graded strips, 2.5 m apart. Two surprises: the deck rode up
12 cm onto the ground raised to meet it, and the bare-earth survey had been humping the freeway's outer
lanes up to 7 m toward the deck's girders all along.

## 2026-12-07 — Moving a seam to keep a park whole

Historic Fourth Ward Park sat across two east rows, and the city only mounts one at a time, so half of
it was always a white model. The fix was to move the seam 230 m north rather than hold two rows: no
new data, no new memory, and the same 1,135 buildings re-dealt between S6 and S7. The surprise was how
much had quietly assumed rows line up with their western neighbours: the road ink at the shared edge
would have been stretched down the wrong board, and a footbridge lost 18 cm and with them its identity.

![The park from the north, before and after](log/east-park-row/park-from-north.jpg)

## 2026-12-07 — A park you can find at night

The finished Fifth Street deck was almost black after dark: two rows of lamp dots on navy. It now has a
warm seat wall, lit tier walls, a pool under every tree and crowns lit from below, with no scene lights
and no new draws. The surprise was the shader budget. Patching the tree leaf material for the crowns
added a program, because one other leaf material had been sharing the plain one; giving it the same
patch with nothing lit brought the count back to 94. The first light pools were also invisible from
170 m until they were lifted 10 cm clear of the deck's depth offset.

![Fifth Street at night, before and after](log/ui/fifth-street-deck/night-wash.jpg)

## 2026-12-07 — Colour for the neighbours

East of downtown the city builds one row at a time, so stepping back showed one coloured strip in a
field of white models. The neighbours now get a cheap stand-in made from what was already there: the
white's blocks, painted, over a ground map at a few metres a texel. It costs 4 draws, no new shader,
and 235 KiB of baked files. The surprise was Ponce City Market coming out brick brown from above: a
block's colour had been averaged over vertices, so hundreds of tiny trim triangles outvoted the two
big grey ones that are the roof. Weighting by area fixed the vote.

![Old Fourth Ward and the S7/S8 edge, before and after](log/east-far/before-after.jpg)

## 2026-12-08 — Finding the brewery inside the factory

The New Realm building on the map covers 418.28 m². Of that, 396.51 m² also belongs to the surrounding factory. Drawing a restaurant on its own outline left its entrance behind a warehouse wall. The S7 renderer now cuts the bay at the two intersections, keeps the factory roof at 8 m, and puts the three glazed doors behind a timber sign. The close view found a second overlap at the threshold. A 2.25 m-deep cut clears the ground from the recessed floor. The night board still takes 486 draws and 94 programs, while Low geometry at the trail rose by 0.1 MB.

![New Realm’s entrance from the Eastside Trail, daylight and full night](log/new-realm-brewing/trail-comparison.jpg)

## 2026-12-08 — Lighting the roof at New Realm

The first night view lost the brewery terrace under its metal roof. Moving the enclosure behind the open deck exposed the table tops and sagging rows of bulbs. Small luminous faces alone still left the timber dark, so the deck, tables and fascia now take a weaker amber wash in the same building draw. Two unmarked grain silos and a 31 m raised garden establish the elevated trail approach. Comparing the first colour pass with the entrance photograph put the ivory name above the terrace bulbs in brightness. The six thousand four hundred triangles stayed in place while charcoal silos, dark parasols and a warm garden replaced the earlier palette. Low geometry there rose from 150.7 MB at base to 151.1 MB. The High night board still draws 486 times with 94 programs.

![Grain yard, terrace and raised garden from the elevated trail at daylight and full night](log/new-realm-brewing/roof-comparison.jpg)

## 2026-12-07: Ponce City Market, rebuilt after the first live look

Sam looked at release 34 and saw a flat-topped, unlit block with a sign you could barely find. The
second pass gives it brick piers, sills and mullions on every window, an arched belfry under a hipped
roof and a flag, the red entrance banner, a lawn of lights, and a tower strung and floodlit at night,
for 1.6 MB more geometry on Low and no new draw. The surprise was the ink outline: it turns any thin
thing standing free into a black line, so the string lights drew as a cage and the neon letters
barely showed. Strings now lie just clear of their surface, and the letters are struck three times
and glow past white. [Before and after at 9 PM](log/pcm-review-r34/1-south-night.jpg).

### 2026-12-08 · The drum above the block

At One Peachtree Pointe the entrance drum reaches 32.2 m, 4 m above the office block. The old skin omitted the drum walls on edges that meet the block. A ray from above still hit the roof, which hid the gap from the original height test. A side ray from over the block roof missed the glass entirely. The repair starts those walls at the block roof and closes the gap on both tiers. The Brookwood landmark batch still produces five draws each by day and night in the bake. [Original daylight comparison](log/ui/one-peachtree-pointe/before-after.jpg)

## 2026-12-09 — One Peachtree Pointe's windows after dark

The first return to the site at night showed a solid strip of white where the lobby glazing should have read as windows. Occupied bays now leave dark mullions and neighbouring panes, so the light stays within the glazing. Against `ebbb6cdf1` the High board drew 20 fewer triangles by day and 706 more at night. Night board draws stayed at 482. Low geometry changed by +0.0 MB at the harness’s 0.1 MB resolution.

![One Peachtree Pointe, before and after at full night](log/ui/one-peachtree-pointe/revival-night.jpg)

## 2026-12-08 — The telephone factory on Ralph McGill

From the Eastside Trail the Western Electric complex looks like a long warehouse. Around the corner, four storeys of steel windows meet a 19 m glass-block stair tower. The two sides even start at different grades. The warehouse footings sit about four metres higher, so the adjoining roofs hide three rows of factory windows. The model leaves those panes out and carries a pale industrial roof up to the brewery terrace. After dark, individual loft windows light up and the loading doors stay dark. On the High night board the two landmarks together use 486 draws and 94 programs, matching the board before either was added.

![The Ralph McGill entrance before and after the factory model](log/telephone-factory/entrance-day-comparison.jpg)

The straight-on 150 m view exposed what the corner view hid: the three glass-block recesses went dark together. The street photograph shows a downlight at the head of each. The model now fades that light down the existing glass faces and lights each occupied loft across a whole sash band. Both quality tiers keep the same 2,708 factory and warehouse triangles.

![The glass-block entrance in daylight and at full night](log/telephone-factory/tower-lighting.jpg)

## 2026-12-08 — A flagpole and eight deck crowns after dark

Ponce City Market’s flag was 17.5 m above the tower cap, but its 35 cm pole disappeared in the ink. The revised 85 cm pole uses the same soft light as the flag’s cream stripes. On Fifth Street, eight raised-bed trees now use a light reference 3 m above their average planting height, so their taller crowns catch the wash. At the north edge near Ansley, the camera stopped at z = −6500 m, then panned back in and orbited with its 800 m distance intact. [Ponce comparison](log/small-fixes/pcm-comparison.jpg) · [Fifth Street comparison](log/small-fixes/deck-comparison.jpg) · [Cameras and Ansley probes](log/small-fixes/README.md)

## 2026-12-07 — Three trees, 1,800 new colours

Release 35 widened the Fifth Street park deck's tree exclusion, which dropped 6 crowns where it had
dropped 3. Pines turned maple and maples turned pine along the whole of that Midtown row, blocks away
from any change: each mapped tree took the next number from one seeded stream, so removing one dealt
every later tree its neighbour's card. An offline replay put it at about 1,860 of 2,440 trees. Now a
tree's number comes from the 1 m cell it stands in. That costs one city-wide reshuffle of the 18,372
mapped trees on the default boards, and then a landmark edit changes only the trees it touches.

![Ansley Park before and after the one-time reshuffle](log/tree-seed/ansley-900-before-after.jpg)

## 2026-12-08 — A phone gate with a queue

The Galaxy A16 and iPhone now share a collector. Each run writes one line with its ready time,
FPS, startup phases, and the three worst animation-frame gaps in each phase. Safari has no
Long Task observer, and its plain HTTP connection also needs a test-only SHA-256 fallback.
The overnight desktop smoke run exercised that fallback and posted 60 FPS, 1,133 ms to ready, and a
183 ms worst gap in the streetcar phase.

The Studio queue gives timed runs exclusive access and lets three untimed runs share it.
The surprise was that a detached subprocess could keep a crashed run’s lock alive by
inheriting one file descriptor. A guardian now owns the lease and keeps it out of the
benchmark process. Fifteen tests cover the tools, including recovery alongside the
earlier wrapper and the original mkdir recipe.

![The Low Bank of America Plaza opener in the desktop collector run](log/device-gate-tool/desktop.jpg)

## 2026-12-08 — A busy Saturday on the Eastside Trail

At 3 PM, the diorama's 584 m of trail in East S6 went from 23 illustrative figures to 60 on High,
about one every 9.7 m.
Low went from 11 to 30, one every 19.5 m. The surprise was how much more that changes the crossing
than the park. The matched High frame at Ponce de Leon went from 8 figures to 22, while the nearby
Fourth Ward Park frame held 60 on both versions. Wide views can still thin the crowd when they hit
the shared figure limit. [Matched High and Low stills](log/ui/park-people/trail-density.md).

![The denser Saturday crowd at Ponce de Leon on High](log/ui/park-people/trail-density-high-head.jpg)

## 2026-12-08 — The small details that survive a park-wide view

At a 150 m orbit, an east-shore bench registers as one dark shape and its slats vanish into the ink. The Oval's gravel loop and two clay diamonds still show up, so the plan gives its open pergola a few broad timber ribs and a circular opening. East of the park, the mapped large dog enclosure crosses about 231.5 m of the reserved trail-side rail strip. The small enclosure's mapped edge is at least 21.1 m from the archived trail centreline. That makes the smaller enclosure the first one to build, after a survey and Sam's go.

At Saturday 3 PM, the shared 960 m frame held 115 Piedmont figures on High before and after the trail density change. The trail went from 15 to 29 in the same frame. The plan budgets up to three additional High night draws and no additional Low geometry.

![The Active Oval in daylight and at full night, before the detail pass](log/piedmont-park-details/oval.jpg)

## 2026-12-08 — Downtown, a second and a half sooner on the phone

On the Galaxy A16, downtown used to build in one 3 s main-thread task, so the page sat frozen for
three seconds before anything showed. Now the first ground comes from a Worker. The streets and
freight tracks come from `pnpm data:bake`: a Node run of the City's own build, 1.3 MB gzipped on
Low. The ~80 landmarks still build on the main thread, but in pieces, and the cars wait until
colour shows. On the phone the first frame went from 10.1 s to 8.3 s (median of three), and the
longest task before ready from about 3 s to 0.6–0.8 s.

The surprise was that the bake was never used. It only checked out if the inputs matched exactly,
and in Chrome they never did: Node and Chrome disagree in the last bit of a few trig results in the
rail alignments, about 1e-12 m. That was enough to tip one near tie in the ground's triangulation
near Garnett, three vertices 4 mm apart. Now the bake checks the inputs to a tenth of a millimetre
and never looks at derived geometry. A second, smaller one: once the build ran in pieces, the boards
could finish in a different order, and two loads of the same view drew coincident bridge piers in a
different order. Downtown's piers now explicitly go first, as they always did.

![Show full board, Low, 2 PM: main, 1b and their difference (none)](log/startup-1b/board-low-day.png)

## 2026-12-08: Keeping the east rows you just looked at

Zoom into Ponce City Market, look at the next block over, and the market used to fall back to a plain
form. Now every loaded east row stays coloured, drawn as two meshes however many there are, and
desktop keeps the last two rows built. The ask was three: walking the strip with three peaked at
483 MB of heap against a 460 ceiling. Two still read 462–471, and a second-by-second trace showed
why: the peak is the new row building beside the one still standing, so it depends on which one that
is. A row holding more than 20 MB of geometry (S2 holds 23, S4 30) now leaves before the next one
builds, and the market's row (15 MB) stays.

![North over the east strip, before and after](log/east-keep-rows/north-view.jpg)

## 2026-12-09 — Separating the phone's memory pressures

A Low sweep now changes one thing at a time on the A16. Geometry and texture get independent
32 MiB steps, and the pixel sweep runs from 1× to 2× pixel ratio while keeping Low. The studio
dry run moved from 410,400 to 1,641,600 backing-store pixels. The same run uploaded 8 MiB per
resource type and read it back before City began sampling.

The surprise was that browser-level tracing did not name the tab's renderer. The runner now
uses its page session and matches the committed frame before attributing memory to a PID.
The A16 still has to establish the actual limit. [Desktop proof and Air setup](handoffs/a16-memory-ceiling.md).

### 2026-12-08 · Room for the garage in the downtown batch

Hurt Plaza Garage returned as one merged mesh on Low and two on High, where the fixtures light up under the concrete spandrels. The downtown CI bake counted 18 landmark draws by day and 22 by night on both base and head. The garage takes the place of the 30.6 m generic mass at its measured 21.9 m deck height, with the stair core rising to about 28 m. [Original day and night comparison](log/ui/hurt-plaza-garage/compare.jpg)

## 2026-12-09 · The market forecourt and the road beneath Hulsey Yard

From the trail, Krog Street Market’s name sits above a steel canopy, with the smaller Market letters hung on its fascia. Two 83 m clerestories run along the old hall. At 22:00 the shop windows, pendants and sign carry the outline of the entrance. The forecourt looked flat in photographs, but the elevation grid rose through the uphill side of the patio. The model gives it a level landing at −24.05 m and steps at the low end.

Farther south, the 117 m tunnel needed two kinds of terrain opening. A full-depth cut at each portal exposes the road and raised sidewalks. A height-limited cut between them leaves the rail yard overhead. The paired 150 m captures added 0.0 MB of Low geometry at the market and 0.1 MB at the tunnel to the nearest tenth. The High board rendered 6,605,207 triangles by day and 7,006,049 at night on both builds. The night board took 482 draws on each.

![Krog Street Market canopy from the trail at 14:00 and 22:00](log/krog-street/market-approach.jpg)

![The north portal beneath Hulsey Yard at 14:00 and 22:00](log/krog-street/tunnel-north.jpg)

## 2026-12-09 — A ground audit that fits in memory

Low’s 0.5 m full-board audit crashed at an observed 4,090 MiB of JavaScript heap.
It was holding on to every penetration just to print the 400 deepest sites. Keeping
only those sites, with exact counts for all 65.6 million hits, brought the observed
peak down to 422 MiB and let the run finish in 17.6 s. High returned the same counts
on all 208 board and layer pairs. The CLI now reports a crashed renderer and gives
that tier one fresh attempt. [Verification](handoffs/ground-audit-bounded.md).

## 2026-12-09: How many east rows can a desktop keep built?

High keeps two east rows built because three reached 483 MB of heap against a 460 ceiling, and 460
turned out to be #765's number, "about 10% over the heaviest opener", not a measured limit. A tour of
the strip (S1 to S10, R16, row 1, back, full board) at cap 2, 4, 6 and all 10 rows found nothing that
breaks: no context loss in any run, a 649 MB heap peak against a 4192 MB V8 limit. What gets worse is
wide-view frame time. On a 16 GB MacBook Air the full board went from 54 fps to 43.6, 41.5 and 37.9,
and its draws from 435 to 578, 610 and 669 against a 475 ceiling. The Studio held 60 fps throughout.

Two surprises. More built rows also cut the hitches: the Air's worst moving gap fell from 167 to
100 ms and row builds in the tour from 36 to 12, because rows stopped being rebuilt. And hiding every
built row at the full board (a stop added for this) put the draws and triangles back to today's
431–435 and 6.6M with the memory untouched, so the cost of a built row is drawing it, not keeping it.
The texture growth is one 29 MB terrain canvas per row. At today's cap R16 mounts and unmounts 15 times
in 45 s whenever the camera is near the strip's north end; that is not fixed. Report:
[desktop-headroom handoff](handoffs/desktop-headroom.md).

## 2026-12-09 — An open roof at the center of the Active Oval

At the 150 m orbit, eight broad timber ribs and a 3.9 m roof opening make the park’s circular hub recognizable. A painted pad and a granite planter seat trace the ring underneath. Four mapped benches turn toward Lake Clara Meer, and the affected lamp posts move 1.5 m out of the wide path inside the Charles Allen Drive gate. The nighttime view keeps the hub dark and leaves its existing path pools visible.

Each full-board frame adds 432 triangles. With `east=1`, the night frame measured 485 draws and 94 programs. Low peaked at 351 MB of heap during the east walk.

![The Active Oval hub before and after in daylight](log/piedmont-entrances-oval/arbor-day.jpg)

### 2026-11-24 · Hurt Plaza Garage: shorter than the map said

The next downtown generic was a parking deck, and the lidar check earned its keep in the other direction. The map had it at 30.6 m. The 2019 returns put the top deck at 21.9 m, with only the stair core reaching about 28. The skin is deliberately plain: seven pale concrete spandrels over dark slots, shopfronts and a red awning on Hurt Plaza, 352 triangles. Lighting a garage at night without making it a lightbox came down to drawing only the ceiling fixtures, as a thin broken line under each deck.

[Before and after](log/ui/hurt-plaza-garage/compare.jpg)

## 2026-12-09 — Hurt Plaza's seven deck bands

The street drops along Hurt Plaza, but the garage decks stay level. At night their thin recessed fixtures mark the open bays, leaving the pale concrete and shadows readable. Against `9acfd0fea` this added -6 High board triangles by day and +226 at night. Night board draws stayed at 482. Low geometry changed by +0.0 MB at the harness’s 0.1 MB resolution.

![Hurt Plaza Garage, before and after at full night](log/ui/hurt-plaza-garage/revival-night.jpg)

## 2026-12-09 — The cars that froze the phone after it loaded

About a second and a half after downtown said it was ready, the Galaxy A16 froze for 0.6–1.6 s. The
cause was the Midtown and downtown arterial cars. Their traffic queues are a deterministic replay:
to know where each car stands at 2 PM, the first lookup replays every car since the earliest trip
began, half a second per step, in one main-thread task. That is 260 ms on the Studio at 6x CPU,
which also lifted the low-north `test:perf` case to 300–322 ms against a 300 ms ceiling. Now the
replay runs in sliced tasks before the layer shows, and its shaders compile on a hidden layer. On
the phone the after-ready worst gap on the east walk fell from 1.3–1.6 s to 0.7–1.0 s, and the
second worst from 0.6–0.8 s to under 0.4 s. On route north the worst fell from 0.6–0.8 s to under 0.4 s.

The surprise was in the new measurements. The ground Worker builds downtown's surface in about
0.3 s on the phone, but it starts 1.0–1.8 s after it is posted, each time within a few milliseconds
of a main-thread task ending. Making the main thread do less before the first frame does not help
if the Worker is waiting on that same main thread.

![Downtown at 2 PM on Low, the opening view after the fix](log/startup-1c/low-day-centennial.jpg)

## 2026-12-08 — A passage between the Fourth Ward Offices

The small office building between the two mapped towers turned out to be their glass bridge. Its two 23.7 m ends land on the tower walls. Raising the underside 21 m above the estimated plaza opened the view through the complex, while three office floors and a planted terrace still span the gap. The slats cast dark lines across individual lit bays at night. At the Low close camera, the change added 664 triangles and 0.1 MB of geometry. High night stayed at 112 draws and 99 programs.

![The opening below the new bridge from the park](https://raw.githubusercontent.com/samsolomon/sim-atlanta/9de85afb1/docs/log/ward-offices/ward-before-after.jpg)

## 2026-12-09 · Four fewer shader programs for City

Centennial Park was using 99 of City's 100 High shader programs in the day and at
night. The foliage ink mask now shares one program between its front-face and
two-sided variants, and stock shadow casters share programs with the casters that
were already clipped. The shadow shaders carry four planes far below the board
and retain their existing face culling. The High frame now uses 95 programs at
both clocks. At 22:00 it still submits 222 draws and 3,813,633 triangles.

A single shared shadow material held on to programs compiled while the white
placeholder was visible. Tying each padded depth material to the lifetime of its
source brought those temporary programs out of the cache when the placeholder
was removed. The paired Georgia State platform and MARTA tie stills have zero
pixel changes. [14:00](log/programs-fold/shadow-pair-14.jpg) · [22:00](log/programs-fold/shadow-pair-22.jpg)

## 2026-12-09 — The occupied rooms at Fourth Ward

The first office model lit scattered windows on every face. In the architect’s blue-hour view, whole suites stay on while neighbouring floors go dark. The revision groups 166 of 702 bays into suites, with the brightest rooms at the top of Tower Two and across the bridge. In daylight the same panes are dark glass. At the plaza, round columns now stand in front of the lobby glazing. On the Low close view the three structures together changed geometry by +0.0 MB against main.

![Revised offices from the park, afternoon and full night](log/ward-offices/ward-head-park.jpg)

### 2026-12-08 — Across the trail from Ponce City Market

The six corners of Ford Factory Lofts and the eleven corners of 725 Ponce give the east side of the trail two different rhythms. Ford has four rows of factory sash and turquoise letters on the entrance canopy. Looking down from above the trail settled the sign question: the owner’s photograph shows a blank panel along the main roofline. At 725 Ponce the concrete frame lifts away from the terraced entrance. The ground survey rises more than 5 m above the lowest tread in places, so two joined cuts and concrete retaining faces hold the plaza open.

At night the factory name reads at a 150 m orbit. Modeling both buildings added 6,942 triangles and 0.5 MB in the High night close view. It still took 59 draws and 95 programs. Low stayed at 165.4 MB with 37 draws and 83 programs.

![Ponce City Market across the Eastside Trail from Ford Factory Lofts and 725 Ponce, at 14:00 and 22:00](log/ford-factory/ponce-crossing.jpg)

## 2026-12-09: The skatepark was already in the elevation grid

City had the right 1,551 m² outline, but it painted the skatepark as a green playing field. The 5 m elevation grid already dipped into the bowls. Painting the concrete made the site recognizable, and replacing two of the coarse dips with local grades made the transitions read at a 150 m orbit. High adds 1,902 terrain triangles and 438 structure triangles across both rows, including the floodlights and the North Avenue entrance fixtures. Low uses the same painted footprint and adds zero geometry bytes. A 0.5 m contact comparison found zero new penetrations across 799 new High samples.

![Skatepark from the field, daylight and full night](log/skatepark/skate-field.jpg)

## 2026-12-09 — Greystone’s walk from the Oval

The Conservancy’s doorway photos and the aerial put a shallow concrete forecourt where the walk meets Greystone. The broad granite stairs farther toward the Oval are a different structure. City now drapes about 13 × 23 m of paving onto the drawn terrain on High and reuses the existing stone batch. A close ground audit found no penetrations in 17,799 forecourt samples. The existing stone draw carries 119 more triangles in the matched night frames. High night with the east strip stays at 486 draws and 94 programs. Low’s most frequent east-walk heap peak remains 348 MB and peak geometry remains 173 MB.

![Greystone’s Oval-side forecourt before and after at a 150 m orbit](log/piedmont-greystone-approach/approach-day.jpg)

## 2026-12-09 — The store under 725 Ponce

From the Ponce lot, the grocery sign hangs on two-storey glazing beside the sliding doors and parking ramp. From the trail, the second sign sits on the end wall beside the North Avenue steps. The grocery and the offices share a wall in the S6 data, but the grocery polygon’s 51.5 m height estimate put its roof above the office windows. Lowering the roof to an estimated 10.8 m restored the relationship visible in the aerial. A cut follows two lanes for 20 m and descends 3.2 m. The first still showed a grass strip across the garage entrance, so the finished forecourt follows the mapped surface lot and Ford Place right to the doors.

Both signs use one blue oval and a broad white stroke. At a 150 m orbit the white stroke survives the ink pass and stays distinct at full night. High night S6 close added 536 triangles and held at 87 draws. Low close geometry held at 156.2 MB. [Ponce lot, day and night](log/kroger-725/ponce-lot.jpg) · [Trail porch and end wall](log/kroger-725/trail-porch.jpg) · [Photos and dimensions](landmarks/kroger-725.md)

## 2026-12-09 — The lawn on Stove Works

The roof beside Krog Street Market looked like planted grass because the generic renderer gave every eligible building a six-percent chance of getting the lawn color. Stove Works had no roof tag. The archived map did record grass on one building, the shipping room at Ponce City Market, where the landmark model already draws the courtyard lawn over the old room.

The High board audit found 356 flat roofs with the lawn color and 2,423 pitched roofs with one of two green asphalt colors. Stove Works now gets a grey gravel tone from its building ID. The same palette rule gives industrial sheds weathered metal and other flat roofs a mix of pale membrane, gravel and bitumen. After the bake, the only changed bytes in all eleven colored east far packets were roof colors. [Krog district before and after, in daylight and at 10 p.m.](log/green-roofs/krog.jpg)

## 2026-12-09 — The physical tracks at Armour Yard

Two northern row packets now carry 46 OpenStreetMap rail ways. Six cross the Brookwood seam at six distinct coordinates. R16 already had two Norfolk Southern mains and a siding, but the yard beside them was green. With the rest of the mapped tracks painted on the terrain, their turnouts and the MARTA yard lead read as part of the same railway.

At the west edge, the CSX deck crosses the cut between two mapped abutments. The ground audit showed the bank cutting across one landing, so the ballast profile now grades the bank underneath it. The deck and the cut add 851 triangles on High while the Armour Yard view stays at 106 draws by day and 119 at full night. [Matched cameras, results and source notes](handoffs/rail-every-row-a.md)

![Armour Yard before and after the archived tracks are drawn](log/rail-every-row-a/r16-day.jpg)

## 2026-12-09 — Putting the parked cars on the rails

The paved yard contains two ways that were easy to confuse in a wide view. The parked string follows spur `9260640`, beside the separate `9260538` siding. All 37 cars now sit on the height of the rendered rail at both truck centres. The container stacks and concrete stay where the yard kit put them.

Low keeps two rails and every third sleeper, and joins the straight grades between mapped bends. In a synthetic yard of twenty 1.2 km tracks, the model fell from 108,000 triangles to 29,600. Joining neighbouring planes in the ballast cuts reduced the terrain work without moving the rails. The last three Low east walks peaked at 350, 351 and 350 MiB, against 350 MiB on all three main runs. [Matched views and counters](handoffs/rail-every-row-b.md#rebased-over-the-hulsey-yard-kit)

![The parked string follows the physical track beside the Hulsey apron](log/rail-b-rebase/close.jpg)

## 2026-12-09 — The ballast gets a shoulder

At Armour Yard, the fitted mains stood above the ground while the sidings read as stripes. The row renderer now builds two steel rails, sleepers and a raised grey-brown ballast bed on each mapped way. The switch legs use their original track alignments. The 12 row packs carry 140 clips from 104 OpenStreetMap ways, including the tunnels that stay below the street.

Adding the western tracks to the road deck mesh stretched its bounds far enough to draw roads outside the camera. Putting those tracks in the existing board skirt restores the original culling. Armour Yard adds 66,401 triangles on High and 47,335 on Low in the matched view. Draws stay at 106 by day, 119 at full night and 77 on Low. [All row cameras and measurements](handoffs/rail-every-row-b.md)

![Armour Yard before and after the ground tracks get raised ballast, steel rails and sleepers](log/rail-every-row-b/r16-day.jpg)

## 2026-12-09 — Rail through Hulsey Yard

The dark parallel lines in Cabbagetown's yard came from four mapped asphalt access ways. The two CSX main tracks were present in the regional network as a single centreline tagged for two tracks, and S9's context carried an empty rail array. The archived OpenStreetMap ways gave us the physical pair, sidings and both MARTA tracks. Across the two rows, 20 ways clipped to 27 runs. The old loading ground now reads as worn gravel and patchy scrub between the tracks.

The 117 m Krog tunnel kept its open portals and original lid. At the eastern end of the MARTA viaduct the drawn ground crossed the deck by 23 cm, so the same ballast-cut code that seats the downtown track now grades that landing. Across the two rows the rail adds 13,621 High triangles and 0.39 MiB of Low geometry, most of it in the existing deck batch. [Matched Hulsey Yard stills and cameras](handoffs/hulsey-rail.md#matched-city-views)

## 2026-12-09 — Where the flyovers meet the bank

Two flyovers in Summerhill stopped with daylight under their end faces. One lost its measured deck where the board changed at z = 1100. The other held its height across that seam and dropped at the next OSM way. The same check around the Connector and I-20 found 18 unfinished ends on 16 ways.

The largest open edge was 7.01 m above the shoulder, but its receiving bank rose fast enough for the road to meet it in 16 m at a 3.01% grade. A half-metre drop farther west took 104 m because the ground kept falling. The road kit now follows the mapped continuation, seats the lower edge in the bank and fits the deck into the existing pier and pavement batches. The steepest grade measured on either tier was 5.91%.

![The I-20 and Connector flyovers before and after, from Sam’s camera](log/ui/road-kit/ramp-landings/sam-high.jpg)

## 2026-12-09 — The small dog enclosure at Piedmont

The archived fence has 19 distinct vertices. Placing the ring against the February aerial and the Beltline’s published alignment showed that its closest corner leaves 4.78 m beyond the reserved rail strip, including fence thickness. The small enclosure gets a warm chip surface and open rails on High. The entrance remains clear where the concrete approach reaches the ring. The fence adds 1,398 triangles at the 150 m High camera. Both board triangle counts stayed flat, High night stayed at 486 draws with east enabled, and Low east-walk heap stayed at a 348 MB modal peak.

![The small enclosure from the Beltline before and after](log/piedmont-dog-park/trail-day.jpg)

## 2026-12-09 — When a retaining wall becomes a roof

The green roof sweep found a hillside planter hiding in the optional far-detail boxes. The box fitter took the top of the planting bed as its flat lid. Taking the retaining wall’s stone cap for that lid removed 564 green square metres from the High orthographic scan and 576 from Low. The difference is a few edge pixels at the different mesh resolutions. Every other roof sample matched, including the old shipping-room lawn at Ponce City Market. The phone captures kept their draw, triangle and geometry counts.

![Downtown retaining-terrace proxy before and after](log/green-roofs-everywhere/terrace-before-after.png)

## 2026-12-09 — What the parked autoracks look like up close

From a 78 m orbit, you can pick out the gabled end doors and two bands of screened panels on Hulsey’s High freight cars. They have used the Model Lab autorack since the yard kit shipped. Low had just four boxes for each car. The lab’s reduced autorack gives Low the same arched roofline and eight wheels, with 408 triangles in place of 48. Its end doors now share the roof’s end profile. The previous 3 cm gap left a dotted line along the gable at this distance. The string still fits in one instanced draw.

![Parked autoracks from 78 m on High and Low, before and after](log/hulsey-autoracks/close-day.jpg)

## 2026-12-09 — A kilometre of parked cars at Hulsey

From the Krog tunnel, the pale roofline on Hulsey’s curved siding looks almost continuous. Its breaks in the February aerial suggest 37 long freight cars across 1,052 metres. The six rows of containers are harder to count. Neighbouring roofs merge, and the camera sees only the upper layer. The revised apron leaves nine open positions among 179 occupied stacks. Recessed lower rails separate the tiers, and 55 single stacks break up the roofline. The 329 illustrative boxes include the one loose crosswise box visible in the aerial. On the east apron, the whole string and all the stacks take two draws. From the west, you can see daylight beneath the inspection roof where five truck lanes enter the yard.

![Weathered boxes and varying stack heights on the east apron before and after](log/yard-kit/close.jpg)

## 2026-12-09 · Krog Street Market from the parking court

The muted grey roof in the district view used to hide the height of the market’s two clerestories. In the architect’s photographs the pale metal has a dark glazed band underneath, and broad steel sashes divide the long brick wall. Those changes and the west awning add 972 triangles in the High market view. A few of the new bays light up at night, with the original market sign and pendant lamps still marking the entrance.

On Low the lighter roof and darker brick use the existing vertices. The forecourt, kerbs, planted islands and rows of parking stalls share the ground canvas at both tiers. On the matched Hulsey integration the Low close view held at 153.8 MB of geometry and a 300 MB median after collection. The night board held at 482 calls and 93 programs on both builds. [Measurements and review cameras](handoffs/krog-district-market.md)

![The market from across the parking court before and after, in daylight and at night](log/krog-district-market/hall.jpg)

### 2026-12-09 · The covered passage through Stove Works

The mapped warehouse looks solid from above, but a roof alone does not tell you where the walls end. The construction photographs show an open route from the BeltLine to Krog Street. Two openings and a line of exposed roof members now carry it through the factory to the motor court. Up the street, Gravel has a three-storey folded brick frontage. Across the street, Butler’s shop windows turn the corner to the garage bays. At the market itself, projecting piers and a warmer row of lower windows pick out the long brown brick wall at 10 pm.

The 190 m district view gained 3,578 High triangles at 10 pm, with the same 124 draws. Low held at 155 MB geometry. Both full-board counts matched main, including 482 night draws and 93 programs. [Full measurements](handoffs/krog-district-stove-works.md) · [Day and night across the district](log/krog-district-stove-works/district.jpg)


### 2026-12-09 · The Krog storefronts at closing time

At 22:00, groups of warm windows now follow the Stove Works dining bays, the Gravel gateway, the Butler shops and the lower panes of the market hall. The upper offices stay dark. At the 190 m district orbit the whole PR measured 125 → 125 High night draws and 95 → 95 programs against main. Low district geometry measured 154 → 154 MB at the same hour. [Sam’s 596 m view](log/krog-district-stove-works/district-night.jpg) · [Stove Works frontage](log/krog-district-stove-works/stove-night.jpg)

## 2026-12-09 — 725 Ponce office glazing and north terrace

The charcoal panes brighten toward the upper edge of each window and sit 0.32 m behind a pale concrete frame. At the requested 220 m daylight orbit the wider piers and spandrels outline the bays on the shaded north side. The 150 m view shows the projecting glass room beside the open terrace. At night the same pairs of office rooms use the board’s warm interior light.

Low close geometry held at 157.3 MB. Across seven east-walk captures per build the Low median was 351 MB on both. [Matched day and night](log/725-ponce-windows/office.jpg) · [Measurements and handoff](handoffs/725-ponce-windows.md)

## 2026-12-09 — 725 Ponce trail-level patio

The review camera previously showed treads around a fixed plinth. A jointed paved route now connects the eastern trail edge to the colonnade between six seat-wall beds. Three planted trees and three benches share the existing scenery batches. The lobby lighting and trail lamps remain visible after dark. At the parking-side corner the graded floor follows the glazing for 18 m and meets the existing ground. In the first stills, three tiny black crosses on the parking slope were holes through to the bottom of the board. Splitting long edges at their neighbours’ existing vertices sealed the bank. The same repair closed one pinhole in each 220 m view.

Low S6 close added +0.0 MB of geometry. Low east-walk peak heap was [351, 351, 351] MB on base and [353, 350, 350] MB on head. The medians were 351 → 350 MB (-1 MB). [Matched day and night](log/725-ponce-patio/trail-close.jpg) · [Measurements and handoff](handoffs/725-ponce-patio.md)

### 2026-12-09 · From the Junction porch to the lofts

The glazed offices at Junction stand above a recessed restaurant porch. Across the parking aisle, eleven real roof openings reveal the concrete court at Studioplex. The three SPX Alley townhouse blocks share a restaurant terrace beneath their projecting bays. The aerial showed the parking aisle and the private rooftop terraces on opposite sides of the homes. At Sam’s 596 m orbit the full change adds 4,970 High night triangles, with 115 → 115 draws and 94 → 94 programs. Low district median post-GC heap was 299 → 299 MB. [District day and night](log/krog-district-studioplex/district.jpg) · [Trail frontage](log/krog-district-studioplex/shopfronts.jpg)

### 2026-12-09 · The Krog storefronts at ten at night

At the 596 m orbit, long glowing strips on the old generic office walls gave a misleading impression of how late the district stayed open. Junction’s restaurant, lobby and street-level bays and Studioplex’s studios now carry the light at that hour. Separate residential windows read cleanly above the SPX Alley shops. The district camera renders 115 draws, 94 programs and 2,493,154 High triangles. [District comparison](log/krog-district-studioplex/district.jpg) · [Townhouse bays](log/krog-district-studioplex/shopfronts.jpg)

## 2026-12-09 · What happens when the last timetable runs out

At eight on the first Saturday after MARTA’s published timetable ends, the map still has 20 MARTA trains. They occupy the same positions as the previous Saturday’s regular service, and the scene and each selected position say Inferred. A separate nine-pattern timetable for the Crescent went from 29 trip entries to 28. The missing entry was the 10:10 northbound train 20 departure on December 6. All three published Crescent train numbers still appear.

![The projected Green Line train in City at 08:00 on December 12](log/feeds43/city.jpg)

### 2026-12-09 · The Armour Yard turnout

The right-hand branch beside Armour Yard belongs to MARTA. Its two rails leave the eastern North Line main at the mapped switch. The terrain had hidden parts of that main, and the branch wore the same ballast and tight sleeper spacing as the freight yard. Both now use the fitted North Line model, with shared ballast through the turnout and a local ground cut to reveal the main. The close daylight view adds 7,818 High triangles and 7,629 Low triangles. It still draws 57 times on High and 43 on Low. [Before and after](log/armour-marta-turnout/high-day.jpg) · [Measurements](handoffs/armour-marta-turnout.md)

The next wide view caught the same grass clipping farther south on both mains. The new cuts follow the fitted tread at each contact. At the Brookwood join they follow the existing ground grid so the two boards still share the same rim vertices. The first full-length cut took the Low walk to 354 MiB. Longer cuts on straight reaches and a narrower Low footprint brought the three final runs to 350, 349 and 350 MiB. Sam’s linked view now adds 15,964 High triangles and sheds 12,647 Low triangles compared with the original turnout pass. Draw and program counts are unchanged. [Matched views and budgets](handoffs/armour-marta-turnout.md)

### 2026-12-09 · A painted wall along Wylie Street

The Wylie trail had a short grey panel fence beside the yard. Daylight photographs showed an almost continuous painted face, but the near-vertical wall was hard to separate from its aerial shadow. A thin line of USGS returns north of the path put the cap between 3.13 and 3.17 m above the pavement over the measured stretch. The City wall runs 535 m and carries original painted shapes across its bends. The four-metre trail reads as concrete beside the wall. Low keeps the same paint in 2,299 triangles, and High adds the cap lip and ribs for 2,595 triangles. At the matched overview, the wall added no draws or programs. [Day comparison](log/hulsey-wall/apron-day.jpg) · [Trail comparison](log/hulsey-wall/trail-day.jpg)

The first Wylie pass looked like a sequence of framed posters at 48 m. The second paints to the coping and ground, with broad sweeps crossing irregular colour boundaries, outlined shapes at an independent spacing, and clusters of smaller marks lower down. The pattern does not use the structural bays as its layout. The full wall now uses 3,164 triangles on Low and 3,460 on High. [48 m bend crop](log/hulsey-wall/bend-close.jpg) · [158 m bend crop](log/hulsey-wall/bend-wide.jpg)

## 2026-12-09 · Small pieces on the Wylie wall

At 550 m the lettering shrinks to a few pixels, but a turquoise piece still separates cleanly from a pink one. The 48 m view shows what makes up those flashes of colour. Dark inward folds divide the lobes, silver throw-ups fill shorter gaps, and fragments of older paint show above the shoulders. Cutting a concave fold at a wall joint could turn a triangle away from the trail. Triangulating the clipped outline solved that on both tiers. The 535 m run takes 4,860 High or 3,117 Low triangles. [Trail](log/hulsey-wall/trail-day.jpg) · [Apron](log/hulsey-wall/apron-day.jpg)

## 2026-12-09 · The trail under EDGE's bridge

A single mapped building part made the 35 m yellow footbridge look like a brick wall across the BeltLine. The two ends actually meet the apartment wings above the trail. Raising the geometry restored the path from both directions, and inset landings gave the truss somewhere to lead. I expected the bridge to dominate the closest view, but at 22:00 the shop windows form the stronger line. The yellow deck reads in silhouette against the path, and the upper floors carry only scattered light. The 248 m night view held at 166 draws and 95 programs. [Day comparison](log/edge-beltline/wide-day.jpg) · [Night comparison](log/edge-beltline/wide-night.jpg)

## 2026-12-09 · Restaurant level on the Eastside Trail

At Citizen O4W and SPX Alley, the BeltLine takes you past shop windows tucked below several floors of housing. Warm bays with dark breaks make that sequence legible at 328 m, where a tiny sign could never do the work. A low window pattern was also lighting the rim of the SPX roofs. Individual window quads now stop below the roof, leaving the lit storefronts to mark the trail. The narrowest opening was under a metre from the centre of a mapped access path, so the tables moved to the wider southern blocks. [Day comparison](log/citizen-spx-frontage/wide-day.jpg) · [Night comparison](log/citizen-spx-frontage/wide-night.jpg)

### 2026-12-09 · Where the Hulsey tracks cross the board edge

The warehouse in the seam view had two roof meshes. Each row built its clipped footprint and gave the cut edge a wall, just like the exterior edges of a real building. Joining the original outlines and giving each building one owner removed those cuts from three footprints across pinned rows, including the WSB-TV roof at Brookwood.

The five ground tracks at King Memorial already agreed on where their centre lines crossed x = 1800. Their ballast edges and railheads were what disagreed. Sharing one angled section made the ends meet, and a lidar section at 322.373 m NAVD88 replaced the two independent ends of the MARTA deck. [Cameras and checks](handoffs/armour-seams.md)

![The King Memorial rail join before and after, in daylight and at night](log/armour-seams/west.jpg)

### 2026-12-10 · Carrying the Hulsey deck across the edge

Moving the end of the King Memorial deck to the row line made a pale slab project about 15 metres farther into the yard whenever S10 was still unloaded. The two rows now meet at the original King Memorial endpoint, where the deck top is 322.204 m NAVD88. S10 carries the extension, and the ballast, sleepers and four rails carry the same finish through the join. [S10 unloaded](log/armour-seams/marked.jpg) · [Both rows loaded](log/armour-seams/resident.jpg)

## 2026-12-09 · Boulevard goes under Hulsey Yard

The bare-earth grid drops about six metres from the freight yard to Boulevard Southeast. City had laid each track directly over that drop and omitted the asphalt for the mapped tunnel. The orange wedge had a different cause. Hiding six triangles on the neighbouring far board exposed the same wedge-shaped gap, because the coarse 40 m cell crossed the road mouth in one step. The reconstructed freight deck uses the 313.56 m LiDAR grade, and both far rows meet the detailed road at the same 5 m samples. [Terrain mesh isolation](log/hulsey-underpass/site-day-isolated.jpg) · [Source notes and clearance](handoffs/hulsey-underpass.md)

### 2026-12-10 · Light through the Boulevard SE underpass

Three warm fixtures above the west footway share the King Memorial night mesh. At 250 m, the freight deck hides most of the lenses, but the wash on the west wall makes the south opening readable. From street level, three spots recede past the piers. The housing and wall spill use the same geometry at both tiers. [Crossing at 22:00](log/underpass-lights/high-crossing-after.jpg) · [Street at 22:00](log/underpass-lights/high-street-after.jpg) · [Sources and matched stills](handoffs/underpass-lights.md)

### 2026-12-10 · Make the Boulevard tunnel light visible above the road

From 250 m, the bridge hid the lens and most of the wall light. Two pools about 14 m wide now follow the pavement and footway just outside the mouths, while the abutments pick up the same amber light. Three fixture lenses remain visible from street level. The pools sample the roof opening’s drawn ground triangles at each tier, and the deck stays dark. [Crossing comparison](handoffs/underpass-lights.md)

## 2026-12-10 · Hulsey’s autoracks in daylight

The pink lower half of each parked autorack came from tinting the bottom corners of a five-metre side panel. At 78 m the renderer blended that tint all the way up the side. Brown, grey and silver panels now follow each car through its passage. A 35 cm centre sill exposes the wheels at the trucks and leaves a gap between them. The same 37 cars still fit in one draw. Low paints the repeated ribs in the existing freight shader and spends its extra triangles on the two door leaves and coupler heads. [High and Low daylight comparison](log/yard-cars-2/day.jpg)

### 2026-12-10 · One roof over Extra Space Storage

Two clips of the same storage building put a diagonal roof edge through an otherwise continuous cream façade. Sweet Auburn now draws the whole 2,455 m² footprint across the join with East S9. The windows and lit panes still run along both sides of the former cut. [S10 unloaded](log/extra-space-roof/storage-marked.jpg) · [S10 loaded](log/extra-space-roof/storage-resident.jpg)
### 2026-12-10 · The tracks when East S10 is far

At the Hulsey view, the five continuing ground tracks stopped at the boundary where East S10 gave way to its coloured far form. The far form now paints the loaded track's grey-brown tread and two thin dark rails into the ground atlas. The two MARTA decks carry their sides through the shared end sections, and the Boulevard roof keeps its rail above the road. The new ground marks cost zero triangles. All 124 S10 deck and roof triangles fit into the existing batch, and the night view still draws 92 times. When the full row mounts, its painted land and coarse decks disappear together before the next draw. [Daylight](log/east-far-rail/boulevard-day.jpg) · [22:00](log/east-far-rail/boulevard-night.jpg) · [Measurements](handoffs/far-rail-cost.md)

### 2026-12-10 · A grade under the Freedom Parkway split

Two bridge ways share an end where the North Highland exit leaves Freedom Parkway. Because both ways were tagged as bridges, the renderer held both ends at the height of the far bank. That left a 7–8 m drop at the point where the pavement should have met its approach. The branches now climb from a common ground row at an estimated 10% grade, then separate over the BeltLine on the road kit's piers. Draping the far end of the ramp also removed a 94 cm terrain intrusion that was easy to miss from the original camera. [Before and after at the landing](log/freedom-parkway/close-high-day.jpg) · [Interchange overview](log/freedom-parkway/interchange.jpg)

The first landing repair still left parapets crossing the split. We clipped the ramp, westbound and Stone Mountain Trail edges against the two rendered pavements, then kept the same bands through the landing to close the dotted seam. [Matched close view](log/freedom-parkway/close-high-day.jpg)

### 2026-12-10 · A control list that only lists what works

The old pill said "two-finger scroll to tilt" and "scroll to zoom" depending on the view, and it showed once per browser. It is now a short card on every load that fades after four seconds. Driving each gesture with real input events trimmed the list: Q and E do nothing on the 2D map, and a two-finger scroll there zooms where City tilts. [Measurements](handoffs/controls-overlay.md)

![The controls on load and from the menu](log/controls-overlay/desktop.jpg)

### 2026-12-10 · Square ends at the Boulevard row line

Far track alone didn't remove the points. The tracks cross the line between East S9 and East S10 at about 20°, and both rows cut them along that line so that two built rows meet exactly. A 4.2 m ballast bed cut at that angle has about 11 m of slant, and beside it the far row's painted track, at 2 m a texel on High and 4 m on Low, was too soft to read as the rest of the point. The far row now carries each of the five ground tracks on from the shared section to a line 24 m on, square across the corridor, and puts rails and sleepers on both far MARTA decks to a line of their own. It all joins the existing far mesh. It costs about 80 KiB on High and 17 KiB on Low per row, with the same draws, programs and textures, and disappears when both rows are built. The first version followed the far ground and sank into Boulevard's cut, where the ground drawn near the bridge is up to 4 m below its own 40 m samples, so the pieces now hold the formation's level. A piece only 6 m long also folded into a dark wedge: the angled end section needs 11.6 m to turn square. [Before and after, day](log/boulevard-seam/sam-view-day.jpg) · [MARTA deck](log/boulevard-seam/marta-deck.jpg) · [22:00](log/boulevard-seam/sam-view-night.jpg) · [The other states](log/boulevard-seam/next-row.jpg)

### 2026-12-10 · One pixel that blacked out Armour Yard

At 22:00 on High, the 250 m view of Armour Yard was a black rectangle with ruler-straight edges: 793,709 of 1,024,000 pixels. Releases 43 and 44 both shipped it. The cause was a single pixel. Where a rail cutting steps the ground down by a few centimetres, the step's face is drawn in both windings so it shows from either side. When that face is a triangle, both copies use the same three vertices, their face normals cancel exactly, and the vertex is left with a normal of (0, 0, 0). The vertex shader normalises it, gets NaN, and every pixel of the sliver is NaN. By day that is a black speck nobody notices. At night, High's bloom blurs the frame at several sizes, and one NaN swells into a block.

The ground code now points such a vertex straight up. No vertices, draws or programs were added. Across 92 matched frames, the only large change is the broken one, which drops to 1,199 black pixels. The rest differ by at most 107 pixels, and at the turnout on Low those are the old specks turning back into ground. The surprise was the count: one board's triangles referenced 48,630 vertices with zero normals, yet only 80 of those triangles had any area; the rest could never reach the screen. [As visitors see it](log/armour-black/graded.jpg) · [Night, both tiers](log/armour-black/night.jpg) · [Day](log/armour-black/day.jpg) (the last two with the grade pass off)

### 2026-12-10 · Window light on the wrong side of a parapet

On Low at night, some roofs wore a bright dashed line. Walls run 1.1 m above the roof, and High covers most of that parapet with a plain cap band. Low drops the band to save triangles, so the window pattern ran to the top of the wall. Walls are two-sided, so looking down across a roof showed lit window cells on the inside of the far parapet. The fix is one line in the facade shader: on Low, a procedural wall's back face emits nothing. It adds no geometry, draws, programs or textures. At the Old Fourth Ward camera it changes 2,735 pixels by more than 32 levels, all along roof edges, and none get brighter. At 14:00 the two Low frames are pixel-identical. The surprise was that High has the same fault on buildings 6–12 m tall, which get a parapet but no cap; it is fainter at the cameras we checked and is left for a separate decision. [Sam's view](log/low-roof-dashes/sam-view-night.jpg) · [East S9](log/low-roof-dashes/s9-low-night.jpg)

### 2026-12-10 · A bad pixel should stay one pixel

Fixing the Armour normals left the real hazard in place: any other NaN would black out the frame again. Bloom's first shader now treats a NaN or Inf texel as black before the blurs see it. It adds no program or draw. GPU compilers are allowed to assume NaN never happens and drop an `isnan` check, so we put the zero normals back in a test build: 814,917 black pixels without the guard, 1,197 with it, the same count as the fixed ground, and the bad pixel itself still there. [With and without](log/bloom-guard/proof.jpg)

### 2026-12-10 · Three long steps, cut into frames

On the Galaxy A16 the same single steps kept turning up inside frame gaps: regrading the ground under Brookwood's rails (70–199 ms), the North Line's design and guideway (about 100–160 ms) and the ghost tunnel (57–98 ms). The regrade was the surprise. It asked every track segment about every ground node and looked up the track bed afresh each time; working those out once per row and column cut it from 160 to 25 ms on a 6× throttled Studio before any slicing. It now runs a grid row at a time, so the most it takes from one frame there is 11 ms. The North Line yields as it goes (110 → 33 ms in one frame) and the tunnel test checks a bounding box first (84 → 37 ms). Every output is byte-identical. The possible price: the Brookwood station row landed 0.6–1.4 s later in the same runs, only part of which looks like sliced work waiting for its turn. Phone numbers are still to come. [Matched stills](log/mount-brookwood/matched.jpg)

### 2026-12-10 · The frame wait that never painted

On the A16, every load stalled for 333–422 ms about 3 s after ready, as the MARTA track east of downtown attached. The attach already waited a frame between its two halves, with `await new Promise(requestAnimationFrame)`. That resumes inside the animation callback, before the browser paints, so both halves landed in the same gap. The profile marks hid it: work done before a frame's first callback is filed under the frame before, so 58–114 ms of track alignment looked like it belonged elsewhere, and the gap seemed to have 80–213 ms with no cause.

Both halves are now generators that City spreads over frames, and the finished track, trains and berths attach together after a real paint. The track builder also found each point on the line by walking the path from its start; a binary search returns the same segment. The geometry is byte-identical. In the Studio at 6× throttle (not phone numbers), three cold loads each: the worst gap in the first 6 s after ready fell from 283–300 ms to 167–183 ms, and the longest single piece of the track build from 86–90 ms to 5–6 ms. The track now takes about 1.1 s to appear once started, against 0.3 s. The phone run is still to come. [Before and after](log/mount-east-rail/before-after.jpg)

### 2026-12-10 · A viaduct with nothing under it

East of the Boulevard bridge the MARTA deck floated. We expected the far form, which draws decks without supports, and found the built row was no better: East S10 had no columns at all. Every one was placed on a track's own centreline and then dropped by the clearance test, for a freight track 3.7 m away where 3.8 m was required, or for a sidewalk. The surprise was that the gap between the two track decks was clear almost the whole way. One column there, continuing King Memorial's 26 m rhythm, needed moving only at Boulevard and Krog. 46 wider columns replace about 58 thin ones, built and far rows share the list, and draws, programs and textures are unchanged. Nudging six of them off the DeKalb sidewalk left the north deck standing on air again, which review caught. [Sam's view](log/marta-piers/sam-view.jpg) · [Where they meet the ground](log/marta-piers/ground.jpg) · [22:00](log/marta-piers/sam-night.jpg) · [Low](log/marta-piers/sam-low.jpg) · [Further east](log/marta-piers/east.jpg)

### 2026-12-10 · The controls card and a tall gesture bar

The phone controls card sat 8 px above the map credit, until the bottom safe-area inset passed
34 px. The credit rose with the inset and the card stayed at `bottom: 110px`, so at 48 px it
covered 6 px of "OpenStreetMap contributors". Ordinary phone emulation has no inset and showed
nothing wrong; Chrome's `Emulation.setSafeAreaInsetsOverride` reproduced it.

![Before and after](log/card-attribution/phone.jpg)

### 2026-12-10 · The shader that wasn't prewarmed

City has had a prewarmer for weeks, and we assumed rows went through it before they showed. Only the arterial cars did. A built row went straight into the scene, so one that mounted in view compiled its new shaders in the same frame that uploaded 8–14 MB and first drew it. On the Galaxy A16 that compile read 60–200 ms.

The obvious cure was to link in the background with `KHR_parallel_shader_compile`. The A16's Chrome doesn't have it. So a built row now waits, off screen, while the prewarmer draws one object per new material into a 4×4 target, at most one new program a frame. The program set is identical, to the cache key. On the Studio at 6× throttle the Midtown upper mount gap went from 117–150 ms to under 100 ms, and rows land 1–3.5 s later. The phone hasn't run it yet, and a single program can't be split, so the phone decides whether this was worth it. [R16, base against head](log/mount-prewarm/r16.jpg)

### 2026-12-10 · A road that was level all along

Freedom Parkway still humped after its first repair. The cause was the ground, not the bridges. Where the Parkway crosses the BeltLine, the 5 m terrain reads the park 7 m below a road the lidar shows level at 304–305 m. At the next bridge north it does the reverse: the lidar classed the deck as ground, so the terrain held the bridge as a dam across the ramp it crosses, and the deck solver then built a second bridge on top of it. We took the road's height straight from the point cloud as one surface (1–9 cm RMS), shared by every deck. The worst grade went from over 100% (a step) to 4.5%.

Two things surprised us. The seam Sam circled had a second cause that no test could see with both rows built: a row in its far form samples the ground every 40 m, and stood 3–4 m over the ramp beside its built neighbour. And the first close renders showed notches and loose bits of parapet where one carriageway stopped 13–19 m short of its twin at the end of its bridge tag. Between the two bridges the terrain turned out to be right within 4 cm, so each carriageway now runs through as one deck. [Details](freedom-parkway.md)

The stills caught what the tests had not. Every check sampled the centre line, and off it there were grass patches through the bridge and a wedge of exit ramp standing through the trail. The test now walks every deck edge to edge. A later pass at full size found a row of tiny crosses along the foot of the trail's parapet: the wall stood 3 mm outside the pavement, and the ink outline drew the slit. Dropping the wall's face 5 cm below the tread closed it. The same pass turned up a short black line on the northern bridge. It was a real step: where the two carriageways share pavement, each had lifted itself to meet the ground by a different amount, up to 15 cm apart. Every test had measured one deck at a time. [Sam's view](log/freedom-parkway-profile/sam-view-2.jpg) · [Along the decks](log/freedom-parkway-profile/close-up.jpg) · [West of the fork](log/freedom-parkway-profile/west-of-fork.jpg)

A second pair of eyes found two deck ends hanging in mid-air, 2.0 m and 4.2 m up, with the test that "lands every deck end" passing. It sampled one point on the centre line. Off it, the 14 m we draw for any trunk road reached past the real pavement's edge into air. The exit took a bank under it. The northern bridge could not: the loop ramp runs 2 m from that edge and 6 m below, closer than a 5 m ground grid can step, so the road now runs 18 m further on a retaining wall. Walking all seven ends afterwards turned up two things no height test would: a half-metre strip of grass across each join, where the ground map stops painting at a bridge, and a bare triangle at the row seam, where each row painted its half of the road with a square end. The same walk showed the bridge's edges folding 15–30 cm inwards where they cross that seam askew, as they had since the first version. [Before and after](log/freedom-parkway-profile/deck-ends.jpg)

### 2026-12-11 · Half a bridge

Release 46 fixed Freedom Parkway, and a fresh load at the same two cameras still showed the westbound bridge stopping in mid-air. Only a few east rows are built at a time. The row seam cuts the northern bridge, and the row north of it was in its far form, which draws ground and building boxes but no decks.

The first idea was the far form's existing flyover decks: one flat width, heights in whole decimetres. The road is 13 cm higher on one side than the other at the seam, so that would have traded a gap for a step. Instead the far row now runs the built rows' own deck builder on just the Parkway's roads, standing on the far ground. Treads match across the seam to within 3 cm, with the same parapets and lane lines, in the same draw call as the far buildings. It costs 10 KB of geometry in S7 and about 150 KB in S8.

The surprise: asked for a bridge in East S7, the builder also drew Fourth Ward Park. It adds whatever its city's bounds contain, 14,000 triangles of it, so it now gets only the interchange's stretch of the row. Looking at the far ends then turned up the exit ramp hanging 5 m over the coarse ground, so the exit stays painted. [Sam's views](log/far-parkway-bridge/sam-views-high.jpg) · [North end](log/far-parkway-bridge/north-end.jpg)

### 2026-12-12 · The train feed had moved

Live trains had been down for several releases. The page said "Live feed unavailable", the bus feed was fine, and our worker answered 502 after 20 seconds. MARTA's rail API had moved from port 18096 to a new path on the ordinary HTTPS port; the old port no longer accepts a connection at all. The key still works.

The surprise was that nothing told us. The release check did ask for the rail feed, but only after the files matched, and a 502 ended it in a traceback that did not say the trains were down. The release check now says `FAIL LIVE TRAINS ARE DOWN` first and last, and exits nonzero.

### 2026-12-12 · Every track got a new number

MARTA's new timetable arrived: 60,372 trips where there were 45,367, new numbers for all 86 routes, and service from today to April 16. Route and stop ids held, because we name routes ourselves. Track shapes did not. Their ids came straight from the feed, all of them changed, and City names a few of them in code. The East Line station builder would have asked for track 155177 and got nothing.

The surprise was how little had moved. All 25 old shapes came back point for point under new numbers. So the pipeline now keeps a small table of geometry fingerprints and hands each shape its old name, and it stops the build if a named track ever goes missing. Release 47's 29 paths come out with identical ids and coordinates. The two extra ones are twins of existing Red shapes, and one is used only on New Year's Eve. [A New Year's Eve train leaving the Garnett portal](log/release48/new-red-shape-garnett.jpg)

The other catch: the new feed says nothing about yesterday. Tests pinned to November 20 found no trains at all, so the ones that need trains moved to Friday December 18, where the Five Points and King Memorial calls fall on the same seconds.

### 2026-12-12 · The picture that depended on how fast the laptop was

A fresh set of share previews sometimes lost a few trees and a house in one corner of Piedmont Heights, from identical code. The cause was not the winter clock. The pictures open the full board with `open=board`, which leaves out R16, the northernmost row. R16 then mounted only if an earlier camera happened to look north, and showed up only if its build finished before Piedmont Heights was taken. The live pictures had caught it half-dissolved: a ragged white patch with trees poking through, on Piedmont Heights and worse on Collier Hills. The script now asks for the full board, as the button does, and waits for all 13 areas; three renders in a row differ by 0.17% of pixels at most. The pictures also moved to the 14 December clock, so the trees are bare.

The same day, three music files had "hash mismatches" after a deploy and matched on refetch. `curl --retry` writing to stdout cannot take back what it already wrote: in a local test, a stalled first try plus its retry exited 0 with 273,066 bytes of a 204,800-byte file. The release check now downloads to a file and refetches short transfers itself. [Before and after](log/release49-previews/previews-3.jpg)

### 2026-12-12 · A million triangles of fallen leaves

Moving the performance checks to December put the High full board over its triangle ceiling: 7.32 million against 6.85 million, from 6.62 million in November. The bare-branch crowns are meant to appear in winter, 112 triangles a tree. The leaves they replace were meant to go, and had only shrunk: a dropped leaf clump was scaled to zero and left in the draw. At 14 December that was 1.17 million triangles nobody could see. The canopy now submits only the clumps still on the tree. Frames are identical to the old ones on both tiers and in the vignette, at three dates and across jumps between them in one session. The surprise on the way: two renders of the same build never matched until the ambient occlusion pass was off. [Matched frames](log/bare-canopy/matched.jpg)

### 2026-12-12 · Two rows where they meet

The phone kept one east row built. Stand near the line between two rows and half the view was houses, the other half blocks with painted dots for trees. Letting it keep two rows was not enough. The rule kept the two most recently viewed, so walking S6 into S7 you reached the S7/S8 line still holding S6, and S8 built only after you crossed. The rule now holds the two rows either side of the nearest edge, within the 300 m at which the map already asks for a row.

It costs about 14 MB of geometry and 16 MB of heap over one row. The new two-seam walk peaks at 200 MB of geometry, against a ceiling raised to 210 for the strip only. The openers did not move.

The surprise in testing: the first version dropped a third row as soon as the camera came near an edge, before anything had asked for the space. It now keeps that row until a build needs its place. [Freedom Parkway](log/row-seams/parkway-b.jpg) · [S4/S5](log/row-seams/s4-s5.jpg) · [S9/S10](log/row-seams/s9-s10.jpg)

### 2026-12-13 · One note fewer

The only note under a segmented control was the one under Weather, explaining when the sky is observed. It is gone. The same fact was already on the card: "illustrative sky" or "weather reported" on the confidence line, and "Chosen: Rain" after a manual pick. [Desktop](log/winter-art-notes/desktop.jpg) · [Phone](log/winter-art-notes/phone.jpg)

### 2026-12-13 · Winter gets straw lawns and soft bare trees

The December board had summer lawns and black, hand-shaped trees. Now lawns go straw between 10 November and 11 December, bare trees get a see-through crown over lighter limbs, fewer magnolias stay green, and the light cools a little.

What surprised us: the ink pass was what made the old limbs black. Anything a few pixels thin gets outlined on both sides until no colour is left. Registering the limbs with the foliage mask fixed it. The other surprise was cost. Dropping the hidden end caps from the limb cylinders freed about 620,000 triangles on the High full board, more than the new crowns use. The tight number was shader programs: one more, on a view already inside its reserve. Sam released it on 14 December: a normal High visit may hold 98 of 100.

[Close-ups](log/winter/close.jpg) · [Into winter](log/winter/dates-in.jpg) · [Out of winter](log/winter/dates-out.jpg)

### 2026-12-14 · Spring blooms white

April looked like a paler summer. Now about one broadleaf in six flowers white, with an occasional pale blush, between mid-March and late April. Other greens come out fresh and deepen by early June, and low azalea clumps sit beside some trunks. Nothing in the canopy data says which tree is a dogwood, so Key and About call the bloom illustrative.

The surprise was how little an azalea shows. There are about 2,800 of them, and from the usual distance the crowns hide nearly all. Up close, each was placed at its trunk's height, though it stands 1.8 m away, so some hovered on slopes. They now sit on their own ground.

[Close-ups](log/spring/close.jpg) · [Into spring](log/spring/dates-1.jpg) · [Out of spring](log/spring/dates-2.jpg)

### 2026-12-14 · A heavier July

July looked like May with more leaves. Summer now takes the broadleaves to deeper greens and adds a light warm haze from June into September. The haze is a warm grade on the sun and the city's distance. The weather state does not change, so no card ever says it is hazy.

The first version stayed on in any weather, and a rainy July sky read tan. It now comes only with a clear or overcast sky, picked or reported, and fades out as rain, snow or fog ease in. It also turned wide views cream, so it now stops at the board: the sky and the studio table keep their blue. [Clear and Rain](log/summer/summer-rain.jpg) · [Wide views](log/summer/wide.jpg)

The haze starts nearer than weather fog. Started at the fog's distance, it did not show in a close view at all.

[Close-ups](log/summer/close.jpg) · [Into summer](log/summer/dates-1.jpg) · [Out of summer](log/summer/dates-2.jpg)

### 2026-12-14 · Pick a season

The city dressed only for the clock's date, so seeing April in December meant faking the date, which also moved the sun and the trains. Time & weather now has a Season row (Auto, Spring, Summer, Autumn, Winter) that changes the scenery and nothing else, and a City link carries the pick as `?season=`. Share previews stay on Auto. No note sits under the row; Key and About say what follows the season.

[Desktop](log/season-row/desktop.jpg) · [Phone](log/season-row/phone.jpg) · [One camera, each season](log/season-row/strip.jpg)

### 2026-12-14 · The camera carried a shadow across Piedmont Park

The giveaway was that the ballfields still had horizontal stripes with the sun's shadow map switched off. High estimates contact shading from nearby depths. At a 1,500 m orbit in a 500 px tall window, its 6 m search radius covers only 5.1 pixels at the target. The first of six samples can land back on the same surface, and whole rows of flat ground darken together. We now fade contact shading between 14 and 7 projected pixels. Across two strips of the ballfields the difference in shading fell from 7 levels out of 255 to less than 0.1. [Matched Midtown views and isolated shading](handoffs/shadow-bands.md)

### 2026-12-14 · The budget measured the wrong visit

High's shader programs have a ceiling of 100 and a reserve of 10. The entry that carried the reserve opens straight on the full board and read 93. A visitor starts on the default view and then loads the board, and reads 96, already inside the reserve.

The surprise was that opening farther out is the cheaper visit. The default view compiles outline masks for foliage that the board view never draws, and they stay loaded. A new `high-visit` entry presses Show full board after opening and judges that figure.

### 2026-12-14 · A crooked stripe on a straight road

The white paint at Spring Street was straight on the map. Seen from the side it climbed the wall of the cut every few metres. The surprise was which road did it. The northbound through lanes held their grade while the narrow branch beside them rose and fell with the 5 m elevation grid. Sampled every 2 m, the stripe strayed as much as 1.66 m from a straight line between points 4 m either side. Giving the shoulder room at the foot of the bank brought that down to 10 cm. The first pass took the sidewalk above it along for the ride, so we now test that the upper bank stays put.

A pair of black ticks under the rail bridge came from a second ridge already in the elevation data. Lowering its crest by 2.55 m removed both marks. The two repairs change 60 grid nodes. High keeps the same triangle count and Low saves four.

Straightening the stripe exposed a [row of folds](log/connector-ground-edges/folded-edge.jpg) above it. We had squeezed the rise into 2 m on a 5 m grid, and a single triangle edge could stretch from the foot of the bank to its crest. We gave the bank room to climb and turned the diagonals in 72 cells to follow the road. Halfway up the slope, the worst ripple over a 6 m span shrank from 5.30 m to 46 cm.

[Spring before](log/connector-ground-edges/before-edge.jpg) · [Spring after](log/connector-ground-edges/after-edge.jpg) · [Civic Center before](log/connector-ground-edges/before-ticks.jpg) · [Civic Center after](log/connector-ground-edges/after-ticks.jpg)

### 2026-12-14 · Three levels at Civic Center

From above the Connector, West Peachtree seemed to turn into a pair of railway tracks.
The surprise was a third alignment. The trains were passing *under* the freeway while
an empty rail deck ran through the asphalt. The street now follows the lidar profile
from the downtown approach across the bridge, dropping from 308.17 to 307.13 m NAVD88
between the portals. The train wheels meet the same rails you can see from the road.

Lidar couldn't see through the street. We estimated a 301 m bed (roughly ±1.5 m)
from the room on either side of it. The estimated 3.5% tunnel ramps and one car length
of level track beyond each portal are design choices. Even the street supports needed
another look. Two 3.2 m cars on 4.2 m centres leave only a metre between them, too
little for our usual 1.2 m column.

At 14:01 a northbound Red train reaches the platform. The southbound Red follows a
minute later, then Gold at 14:07 and 14:08. Each slows to a stop and leaves immediately.
MARTA gives arrival and departure the same second here. [Both portals and the original view](handoffs/civic-center-heights.md)

One minute made a bigger difference to the picture than we expected. From the
west, the street hides most of the 14:01 train on the far track. At 14:02 the
[southbound train](log/civic-center/near.jpg) fills the opening. In the first
comparison the trees also vanished. Copying the raw board file had bypassed the
step that adds 1,169 crowns. Restaging them brought back the conifers on the banks
and raised the High opening view from 2,655,428 triangles to 2,808,980.

### 2026-12-14 · The train behind the windows

We finally got the Civic Center trains above the freeway. Then we had to hide
most of them. The [view from the Connector](https://commons.wikimedia.org/wiki/File:MARTACivicCenterStation.JPG)
shows how little of the railway the street leaves in sight. Two narrow window
bands run between concrete beams. Look down from [Sam’s angle](log/civic-center-station/afterhigh14.jpg)
and the upper floor gets in the way. Come down to the [lower band](log/civic-center-station/bands14.jpg)
and the Red train fills it.

The 2018 USGS laser returns put the roofs near 312 m NAVD88. We estimated the
two halls at 100 and 92 m, with nine square shafts straddling the lanes and
the same estimated 301 m rail bed as before. One surprise came at the curb.
A slab centred on the tracks covered 1.46 m of the road on the west. We
followed the bend of West Peachtree instead and checked the last 5 cm of
pavement on each side. The [entrance at night](https://s3-media0.fl.yelpcdn.com/bphoto/G5n72xqITKWFKS7yUjMYWg/l.jpg)
shows cool white light under the canopy. We estimated the [platform lights](log/civic-center-station/bands22.jpg)
and their spacing. [Sources and matched views](handoffs/civic-center-station.md).

### 2026-12-15 · Two rows of light over the Connector

At 22:04 you could pick out every floor of the garages and barely see the
station between them. From up here the view through the windows ends on
the floor. Giving those floor surfaces an estimated warm glow brought both
levels back into view. At train height you can still look straight through
the lower openings. The cool lamps come from a street photo. We had no
freeway-side night photo to set the light level, so we used the garages.

The little ink dashes on the concrete came from a sloping floor behind it
sharing the road’s depth bias. Moving the floor into the existing lamp draw
left a clear face with 23 vertical joints. Sharing the buildings’ four
clipping planes also saved a shader variant in the first preview.

[Before](log/civic-center-glow/beforehigh22.jpg) · [After](log/civic-center-glow/afterhigh22.jpg) · [Garages](log/civic-center-glow/afterhigh22-garage.jpg) · [West windows](log/civic-center-glow/afterhigh14-bands.jpg)

## 2026-12-14 · Three street levels at the arena

[Before](log/gulch-slab/off.jpg) and [with the deck](log/gulch-slab/sam.jpg),
looking across the lawn at 2 pm. Six short service bridges end at least 6 m
below the street outside the arena. Painting every bridge onto the new slab
had given the plaza six phantom driveways. We kept their decks down below,
along with the asphalt on Elliott Street where Andrew Young passes overhead.

[State Farm Drive](log/gulch-slab/state.jpg) needs the opposite treatment.
It comes down through a slot in the plaza and meets a ramp that is itself
descending. The two corners of the junction need different heights. We
checked the turn along three lines every half metre through to the 4 m
service bridge. The new slab is still behind the development switch.

### 2026-12-14 · Where the ramps meet

From one angle the road across [the first ramp](log/gulch-slab/state.jpg)
looked like a stripe of paint. The two mapped streets actually meet at
(-530.55, -232.83). Keeping a concrete margin outside the 4 m carriageway
makes the [junction and its separate approaches](log/gulch-slab/drive.jpg)
read clearly. A small dark tail at the end of the wall was a 3 m slit.
The rule that stops a wall when it gets within 15 cm of the ground had
also stopped it where two deck surfaces meet.

We also found a second copy of every vertex of the downtown bridge mesh
in the street download. Drawn geometry hides faces under the plaza, while
vehicles still need all of them. Sending the full deck once and a list of
the triangles to hide cut the Low download increase from about 800 KB to
26,792 bytes over release 50.

### 2026-12-14 · Abutments for the Connector

Sam's screenshot of the Ted Turner Drive overpass showed flat brown wedges under both ends. They were the side walls of the fill that carries the street up to the deck. The surveyed deck ends where the ground is still at freeway level, up to 14 m down, so the fill was two triangles with nothing between them.

17 deck ends now close with a concrete face, pilasters and pale coped walls, after Street View under the bridge. The surprise was that two of those ends have a Connector lane running under the approach: a face across the full width would have walled it off, one of them 12 m back from the deck. The face leaves those lanes open, and a test builds each end and checks no wall triangle lands in a lane or on a track.

[Ted Turner Drive](log/connector-bridges/turner.jpg) · [The reported camera](log/connector-bridges/camera-high.jpg)

### 2026-12-14 · The landmark that turned back into a box

Ponce City Market showed up as a flat brown box with a tower block stuck on it. The detailed model
was fine. It just wasn't the thing on screen: City keeps only two rows of the east side built, and
draws the rest from a small baked file where each landmark part is an outline with one average
colour. The building's body is a single mesh, so its outline was a 183 by 177 m box that filled the
courtyard.

It now has a far form of its own: 6,633 triangles from the real footprint, with the near model's
window grid as flat coloured cells. The surprise was how cheap the night match was. The same hash
that decides which windows are lit up close decides it here, so the building keeps its pattern when
the row loads. No new shader program and no texture: High stays at 97 programs, and geometry grows
by 0.3 MB.

![Before and after from a target in Poncey-Highland](log/pcm-far-form/1-sam-day.jpg)

### 2026-12-14 · A white city that was only waiting

Walking east from R16 on the phone tier, the whole east side stood [white](log/seams-farform/before.jpg)
until the first row built. The coloured stand-in forms existed; Low just refused to make them while
R16 was up, to save memory. Measured, all eleven rows of them cost a few megabytes, and the walk's
heap peak did not move (370 MB of a 400 MB ceiling). Now [they show](log/seams-farform/after.jpg).

The surprise was the one-second freeze found on the way. It was not the upload or the shaders: East
S8's freeway forks test 2,193 wall faces against 1,624 road triangles in one unbroken loop. Yielding
every 64 faces took the longest step from 62 ms to 7 ms in Node with byte-identical geometry.
[Handoff](handoffs/row-seams-farform.md)

## 2026-12-14 · The BeltLine was 1.2 m too wide

We had drawn the Eastside Trail as 5.5 m of concrete with a 0.7 m shoulder on
each side. Before paving the next row we measured it. Cross-sections every 1.5 m
along the OSM centreline, on Esri World Imagery (Vantor, 2026-02-02, 0.5 m
source), gave median concrete widths of 4.4 m on S6 (250 sections), 4.2 m on S7
(336) and 4.2 m on S8 (65). The middle half of the readings ran from 3.9 to
5.3 m, so call it 4.3 m, give or take 0.4. The mistake was ours. The published figures are 14 ft (4.3 m) of concrete and
18 ft (5.5 m) with its two shoulders, and we had drawn the 18 ft as concrete.
The concrete is now 4.3 m with 0.6 m shoulders, and the lamps moved in from
3.7 m to 3 m off the centreline. Bridge decks stay 5.5 m.

[Close at 70 m](log/trail-width/width-close.jpg), [day](log/trail-width/width-day.jpg)
and [night](log/trail-width/width-night.jpg). At overview distance the change is
almost invisible, which is probably why nobody caught it: we only believed it
after counting pixels on a full-size crop (187 to 137 across one cross-section).
Low geometry is unchanged.

## 2026-12-14 · The trail reaches Inman Park

East S8 had the Eastside Trail as a plain path. It now has the same paving,
control joints and lamps as the two rows north of it: 28 lamps, with their warm
pools at night. Lamps skip any spot under a road bridge deck.
[Day](log/s8-trail/s8-day.jpg), [night](log/s8-trail/s8-night.jpg),
[close](log/s8-trail/s8-close.jpg).

The night sheet is the one to look at. Before, Inman Park's trail disappeared
after dark; after, it is a line of lights through the neighbourhood. It cost no
new shader program. Low geometry read the same before and after in the four east
walks; the seam walk drew 392 more triangles.

## 2026-12-14 · Colour under Highland Avenue

The City already drew the Highland Avenue decks over the Eastside Trail, on bare
grey columns. The real ones are painted, and there is a stone abutment beside the
trail. Seven columns now carry generic colour bands (no mural is copied) and a
coursed stone wall stands southeast of the trail.
[Day](log/highland-underpass/under-day.jpg), [night](log/highland-underpass/under-night.jpg).

It is a small change: no new shader program, and Low geometry in the four
east walks did not move at the 0.1 MB resolution of the report. Finding a camera
that sees under a bridge in a city of roofs was harder than painting it.

### 2026-12-15 · Walkers nobody can see

The street walkers and riders downtown had no distance rule at all: every one in the vignette was posed and had the ground sampled under it, even when the whole board was a few hundred pixels tall. The park people already hide under 1.5 px, so the street figures now use the same reach (about 2.6 km on a 900 px window, exported from `park-people.ts` as `figureReach`). The hour-of-day traffic share, which each lane recomputed every frame, is now worked out once per clock second.

At 6x CPU the figures' cost at the full board fell from 0.56 to 0.18 ms on High and 0.20 to 0.09 ms on Low; the downtown 3 km orbit went from 0.57 to 0.42 ms. The hour share is worth about a tenth to a fifth of a millisecond. The surprise was where the walkers are: they exist only downtown, so my first Midtown stills showed no difference at all and had to be retaken. At 3 km, 36 pixels differ by more than 40 levels in a 2880 by 1800 frame.

[Downtown, 3 km orbit, before and after](log/walkers-and-hour-share/downtown-3km-before-after.jpg)

### 2026-12-15 · Cars you cannot see

At the full board a car is a fifth of a pixel long, and the road layers were still placing 207 of them every frame on High (83 on Low) and sampling the ground under each one. An audit across five views said so, and Sam approved the first fix: stop posing a car once it is under 1 CSS pixel from end to end, and keep trucks, whose box and semi are long enough to read as a dot.

The rule is distance, not zoom: a sedan stops drawing about 10.4 km from the camera on a 900 px window, a hatchback or SUV a little later. A lane with no truck and nothing in reach is skipped outright. Moving-queue lanes (the streetcar's) still replay every frame, because replaying a skipped stretch later is the 0.5 to 0.65 s task the A16 would feel; the cars on them are only hidden after the queue has stepped. A test runs 900 frames with the cars hidden and checks they come back exactly where a run that never hid them has them.

At 6x CPU the full board's traffic dropped from 6.07 to 1.12 ms on High and from 2.48 to 0.71 ms on Low, and the frame's update time from 8.6 to 3.3 ms on High. Every nearer view stayed within noise. The surprise was how little the picture changed: two matched 2 PM and 10 PM full-board stills and a 12 km orbit differ by a few dozen pixels, and the night streets still glow because the amber is street lamps, not headlights. Headlight pools already fade out at 1.4 km.

[Full board, 2 PM](log/traffic-under-a-pixel/board-day.jpg) · [12 km orbit, 10 PM](log/traffic-under-a-pixel/orbit-12km-night.jpg) · [Following a Red Line train](log/traffic-under-a-pixel/follow-red.jpg)

### 2026-12-14 · A bridge with a tooth for every track

Two viaducts over the rail cut had wavy decks and parapets. No survey covers them, so each
station of the deck took the highest ground beneath it plus clearance over rail. Every track
pushed the deck up, and it sagged back between them, by as much as 5 m. Stretching a taut line
over those points (the same upper hull the freeway bridges use) flattened it.

The surprise was Mitchell Street, where the waves hid a second fault: three decks met at one
point at three heights, 3 m apart. Levelling them then laid the square end of one road on top of
another, so that arm now ends on a slant. Rounding the grade breaks, which reads better on a
freeway, made the road checker count more steps here, so these grades stay straight.

![Main against the branch: both viaducts, High and Low](log/wavy-viaducts/viaducts.jpg)

### 2026-12-14 · The line between two east rows

Where two east rows meet, a [thin line](log/seams-edge/walk.jpg) crossed roads and grass. It looked
like a gap in the ground, but the heights at the edge matched exactly. Two smaller things added up:
each row painted only its own half of a road, and each lit its own half of the ground, because a
mesh computes normals from its own triangles. Both rows now share the road ink and the edge normals
while both are built. [Handoff](handoffs/row-seams-edge.md)
## 2026-12-15 · North Highland Steel, and the photo that was a different building

The proposal named a 2012 photo of grey corrugated upper floors over an old brick base as North Highland Steel. Street View showed it is 200 N Highland, the little block by the bridge, and that 240 N Highland is something else: red brick over a white ground floor, grey corrugated balcony bays, an orange entry tower, and mustard walls on the trail side. We built what Street View shows and left the other block alone.

[Day](log/inman-buildings/nhs-day.jpg) · [Full night](log/inman-buildings/nhs-night.jpg) · [Close, full size](log/inman-buildings/nhs-close.jpg)

The new bays, shops, balconies, lettering and lit panes all go into the row's existing building mesh, so the High program count stays at 97 and the Low timed runs moved by 0.1 MB (seams 170.5 to 170.6); the vertex count says about 0.23 MB Low. The only night photo is a dusk listing shot, so the night lighting is a guess from it: warm sign and shopfronts, dark brick, a third of the windows lit. A reviewer's worry that the blade-sign letters read backwards was wrong. A render check settled it, but a different render check caught a real problem: the orange entry tower had no back above the roof, and from the north it looked like an open bracket.

## 2026-12-15 · IPV Lofts, a pond kerb and a hidden V

IPV Lofts was a box of red brick. It now has the pale stucco frames with stacked balconies from the photos, a stone plinth, a mustard parking base on the pond side, and a bridge terrace across the corner recess with a tall white pylon reading IPV LOFTS. The pond gets a low stone kerb, and a black rail on the west walk where people stand.

[Day](log/inman-buildings/ipv-day.jpg) · [Full night](log/inman-buildings/ipv-night.jpg)

A software render of the pylon showed the lettering the right way round, but the first real still showed the corner bridge cutting straight across the V. The pylon stood about two metres behind the bridge; moving it out front fixed that and put the full name in the picture. No night or dusk photo of IPV exists, so the night is a guess (about half the windows on the entry face lit, the letters unlit), and the Low seams run moved 0.1 MB. Vertex counts put IPV at about 0.25 MB Low.



### 2026-12-15 — Looking back at R16

Crossing east into S1 left a strip of white at the bottom of the phone screen.
The building colours were already in the bake. Saving them with R16's coarse
ground and footprints cost 24,064 bytes compressed. We gave the row its own
map so the eleven rows to the east could keep sharing theirs. Now the switch
takes two visibility changes. The highway is paint on the ground at this scale.

The [first glimpse of white](log/r16-far/before-028.jpg) and
[the same part of the walk in colour](log/r16-far/after-028.jpg) are only
one capture away from the [last white edge](log/r16-far/before-029.jpg).
[Here it is after the change](log/r16-far/after-029.jpg). The captures are
1.5 seconds apart, so even a short pause can hide the problem during review.

### 2026-12-14 · The ramp that wasn't going under anything

The dark slab in the MLK lane opening was 4.5 m of southbound ramp that OpenStreetMap tags as a bridge, because it sits on the MLK deck. We had inferred a deck for it that started on the trench floor and climbed 8.5 m to the street. Lidar says the ramp is at street level there all along.

The surprise was the opening itself. "Abutments for the Connector" above says two ends have a lane running under the approach; neither does. Both ramps arrive on top, at MLK and at Piedmont, and cars were diving 8 to 9 m to the floor to follow them "through". The faces are closed now, the stub is paved by the street above it, and the cars stay at street level.

[The southbound ride](log/mlk-link-ramp/1-mlk-southbound-ride.jpg), [a low orbit](log/mlk-link-ramp/3-low-orbit.jpg), and the abutments from the trench floor at [MLK](log/mlk-link-ramp/6-under-mlk.jpg) and [Piedmont](log/mlk-link-ramp/7-under-piedmont.jpg). The road lint then said no: 4 m more open edge on the MLK deck. Three cells of a flush deck-to-fill edge that the lint could not see the fill beside (it reads bare terrain) had been hidden by the slab we removed, and the same edge was open in main already. We exempted exactly those three cells with a test that pins them, rather than raise a ceiling.

### 2026-12-15 — A hitch 33 seconds before the map

The A16 paused longer just after opening the city on both runs with R16 in
colour. We timed the new map on the [east walk](handoffs/r16-far.md#first-hitch-after-ready--2026-12-15).
On the Studio at 4× CPU slowdown, the hitch was over by 415 ms after ready
in the extended run. The map began at 33,135 ms. Five starts per build gave
the same 300 ms median gap, with most samples in Three.js program setup.
We kept the timing of the [handover at S1](log/r16-far/ready-profile-s1.jpg).

### 2026-12-15 · Two season ceilings, set by the numbers

The April and July Low east-walk rows (#995) were new, so they started with the December ceiling of 355 MiB for the heap peak and failed on main from the first run, at 366 to 376 MiB. Every other entry stayed inside its limits, so the rows said something the December-only entries could not: the A16-sized east walk holds more in spring and summer than in winter. We have not attributed that to a cause yet. Sam set the ceilings from the readings: 370 MiB for April and 400 MiB for July. The after-GC and geometry ceilings did not move, and neither did December's.

### 2026-12-15 · IPV Lofts after dark: a pylon that glows and a fairer share of lit windows

At night IPV Lofts read dimmer than the generic block it replaced, and its name pylon was a blue strip. Two causes. The pylon's letters were dark grey on the sign layer, and that layer glows in its own colour, so dark letters on a pale post lit nothing. And the building's panes are a subset of its wall cells, so a 30% share lit fewer windows than the shader's one-room-in-three on its neighbours. The fix is a pale panel behind the letters on the same sign layer (it glows, the dark letters stand out, and by day it is the pylon's own colour) and a pane share of 50%, an estimate because no night photo of IPV exists. One trap on the way: the lit-pane colour is also what you see by day, so raising the share would have turned more panes beige in daylight. Night emission ignores that colour, so panes lit by the raise keep their glass colour. No new mesh or program; programs read 96 High and 81 Low before and after. [150 m night, before and after](log/ipv-night/ipv-night.jpg), [Low](log/ipv-night/ipv-night-low.jpg), [day unchanged](log/ipv-night/ipv-day.jpg).


### 2026-12-15 · The temperature on the card was never "reported"

The place card already showed a number (`38° Overcast`), and its tier line called it "weather reported". Both words came from Open-Meteo's `current` block, which is a weather model's analysis for a latitude and longitude, not a station reading. We checked NWS's KATL feed as a replacement: it works with no key, but it reports hourly and sits at the airport, so Sam kept Open-Meteo. The fix is in the words instead. The temperature and sky are now tagged `inferred` in the data, the card says just `Live trains`, and Key and About name the source. The surprise was how little code the honesty took: one tier field, one string, and a test that no card state contains "reported". The same change makes the whole closed card a button by [stretching the existing one](handoffs/place-card-handoff.md) over it, so Now stays its own target. [Stills](log/place-card/place-card-real-app.png).

### 2026-12-15 · The seasonal ceilings, final

After release 51 the April and July Low east-walk rows read inside a few MiB of their lines and moved up to 9 MiB from run to run (April peak 366 to 375, after-GC 340 to 341). Sam set the final ceilings: April peak 380 MiB, and 345 MiB after GC for both April and July. July's peak stays at 400. The geometry ceilings did not move, and neither did December's.

## 2026-12-15 · The abutment was brick

We had called the stone wall under Highland Avenue stone, then drew it in brown
with a regular running bond, which reads as brick. The 2017 photo shows rough
tan sandstone in large, uneven blocks, with courses of different heights, on a
sloped concrete apron. The first redraw (grey-brown, 0.6 to 0.75 m courses)
still read as brick in review: thick black joints and a wall that went dark in
the deck's shadow.

The black joints were the ink pass, not the joint colour. It draws a line
wherever depth steps by more than about 0.15% of the distance, and the stones
stood 6 cm proud of the joint plane, so every block got an outline. At 1.2 cm
the step is below that threshold and the joints are plain darker tan. The blocks
are now bigger (courses 0.5 to 1.0 m, blocks 1.0 to 2.8 m), the stone is a
lighter sandy tan, and each block's lower part is a shade darker. At 2 PM the
wall reads as tan stone. At 10 PM nothing lights it and it stays dark.
[Close, full size](log/abutment-stone/stone-crop.jpg), [High](log/abutment-stone/stone-high.jpg),
[Low](log/abutment-stone/stone-low.jpg).

It is vertex colour on a mesh that already had its program, so it costs no
program and no texture. Quads at the surveyed ground: 824 for the first regular
wall, 816 for the first redraw, 756 now. At 160 m the wall is hidden under the
deck and the change is invisible. A 4 cm block at the wall's end once turned its
stone quad inside out; the test now fails without the guard.

### 2026-12-15 · Eight more bridges with a tooth for every track

The fix for the MLK and Mitchell viaducts (#986) was a list, because the same fault was on other decks over the railway and one of them held up the Gulch slab's ramps. This follow-up adds eight of the thirteen decks we had noted (the street at (12, -149) with both its footways), with straight grades, [one sheet per deck](log/wavy-decks-followup/deck-658_447.jpg) at High and Low. The two we left are the ones the slab's ramps meet, with their three footways: smoothing either street fails the slab's ramp test by 2.6 m. Review caught that smoothing those footways alone would lift them off streets that keep their teeth. A second try, taking the parapets off a footway that crosses Mitchell's roadway, looked right ([picture](log/wavy-decks-followup/parapet-crossing-tried.jpg)) and pushed the lint's downtown step count one site over its ceiling, so it stayed out.

### 2026-12-15 · A board that left the screen and stayed in memory

The High east walk reported that it had unloaded S2. Chrome still had
the whole row. A heap snapshot led from the neighbouring S1 board's
cleanup function through two enclosing scopes to the map of rows added
that turn. S2 was the map's only entry. Reading that map in a nested
`forEach` had extended its lifetime to match S1's.

A direct loop let Chrome collect S2. Across four alternating pairs,
median heap after collection dropped from 453 to 426 MiB, and peak heap
from 456 to 448 MiB. Peak geometry stayed at 278.4 MiB. All 512 geometry
buffers we hashed at mount matched, down to the last byte.
[Snapshot path and measurements](handoffs/east-seam-retention.md)

# The dark notch beside the MLK link ramp was lane paint on the wrong layer · 2026-12-16

A dark navy patch with white dashes sat in the approach fill along the north edge of the MLK deck near
(553, 595). The first guess was the zebra crossing on footway 3975; it was not. `paintStreetBridgeApproaches`,
`paintJunctionApproaches`, `paintJunctionBoxes` and `paintI85Corridor` each left it untouched, and
`paintConnector` alone removed it. The link ramp's ground strip runs under the deck at the cut floor, and the
approach fill above samples the same ground texture straight down, so the ramp's asphalt and lane dashes
showed on fill that has no deck tread.

`connector-paint.ts` now cuts ground strips where a strip row's centre lies within a street deck's half width
plus 3 m (`offStreetDecks`; motorway and footway decks are skipped). The notch is gone at High and Low
([High](log/mlk-notch-paint/notch-high.png), [Low](log/mlk-notch-paint/notch-low.png),
[close](log/mlk-notch-paint/close-high.png)); the cut floor under the deck is unchanged
([floor](log/mlk-notch-paint/floor-high.png)). Lint numbers did not move (High step 395 m / 21 sites).
The ground map is baked, so this needs `pnpm data:bake`: `ground-bake.test.ts` goes stale until it runs.

### 2026-12-16 · Six east neighbourhoods get their own share pictures

Cabbagetown, Inman Park, Morningside/Lenox Park, Poncey-Highland, Reynoldstown and Virginia Highland
used to share one downtown picture. Their [six new views](log/2026-12-16-east-share-previews.jpg)
now double as the cameras for bare links such as `/s/inman-park/`. A link with a camera keeps its own framing.

Two frames after a camera move, the east row could still be white. The preview renderer makes a second
City load with streaming on, waits for the row under each camera, then waits another five seconds
with stable scene counts. Neither that load nor the shared links need an east flag.

### 2026-12-16 · The eastern strip opens by default

The eleven rows east of Midtown now load without a special link. At full board they look
like a [white study model](log/east-on/high-board.jpg). Move closer and the
[streets fill in](log/east-on/high-strip.jpg). The normal High visit kept the same 98
shader programs as release 52, with 2.9 MB more geometry and 5 MB more heap.

The first two Bank of America Plaza comparisons put opening time 3.47% above release 52.
We kept them and added three more alternating pairs. Across all five the difference was
20.2 ms, or 1.78%. These are [Studio measurements](handoffs/east-default.md).
The Galaxy A16 was unplugged.

### 2026-12-16 · Half the white strip could wait

From Centennial Olympic Park, the phone-sized view needed only 53,987 of the east
strip's 125,383 white triangles to open. Both halves come in the same file.
We kept the download and moved the northern mesh to the first frame after ready.
An [immediate pan](log/east-defer/early-low-pan.jpg) still lands on white streets
and buildings while [colour catches up](log/east-defer/low-after.jpg).

The surprise was how long colour could wait. The far view of S10 now queues behind
the rest of the board. It finished 4.1 seconds after ready on the Studio and 26.2 seconds
after ready with 6× CPU slowdown. The [opening checks](handoffs/east-default.md)
measure that tradeoff. The Galaxy A16 was unplugged, so the phone result is still open.

# The white tower was two nodes of paper ground · 2026-12-16

At load, a north view over downtown showed a thin tapered tower at the far west edge that was gone once
colour arrived. It was not a building. Two nodes of the midtown-south placeholder ground, at (−920, −1820)
and (−880, −1820), stood at +302 and +304 m among neighbours at −19 m. North Avenue's tunnel cuts a hole in
the drawn ground there, so the bake fell back to `grid.sample`, which reads metres above sea level, not scene
height. The difference is the scene zero, 323.8 m. R51 and R52 both ship it. The fix takes the scene zero off
in `paperGroundY` (city/placeholder.node.ts), and a rebake changes exactly those two values
([High](log/white-tower/high.jpg), [Low](log/white-tower/low.jpg)). The lesson: a fallback that only runs in
a hole needs its own test, because no ordinary node ever reaches it.

### 2026-12-16 · Opening State Farm Drive

The last two bumpy streets and their three footways meet the Gulch deck.
Straightening the whole arena street would have lifted it almost two metres
at a garage entrance. We kept the six garage connections at their original
heights and started the straight grade at the last one. State Farm Drive
now runs 16 m farther south to keep its descent below 8%.

The first [junction](log/gulch-slab/fitted.jpg) check looked like a stripe
across the road. It was the old bridge parapet poking through by 45 cm.
The new shoulders now take over at the crossing, and a test casts rays
onto both approaches on Low and High. The deck remains off by default.

### 2026-12-16 · The last line across Andrew Young Boulevard

At 150 m a thin line crossed the [east ramp](log/gulch-slab/east-join.jpg).
The pavement already overlapped the apron by 20 cm. We had bevelled that
edge as if it were an exposed kerb. Leaving the bevel off the overlapping
road ends keeps the asphalt continuous, including at night.

The slab now comes on with the city. Hiding the old street triangles
while keeping them for the buses first cost an extra 0.8 MB per visit.
The street file now lists which triangles to hide alongside one copy of
the positions. The extra download fell to 15,954 bytes on Low and 15,168
on High against the same data baked without the deck on e77a2923d.

That saved the download, but we still held the uncut deck in memory.
Both spring and summer walks on Low ended at 346 MiB after collection,
one over budget. Vehicle heights only need the tops of the roads. We
now keep those triangles in order and release the rest after computing
the normals. On Low that takes about 0.9 MiB instead of 3.1 MiB.

The first attempt to free the deck actually made things worse. A
callback for placing bridge columns needed one flag from the street
file. Keeping the file to read that flag held all 3,260,628 bytes of
the uncut mesh. A heap snapshot at the end of the April walk showed
the path through the callback’s shared scope. With the flag copied
out, the mesh was gone and the reading fell from 347 to 343 MiB.

## 2026-12-17: the people walking above the Gulch

The first phone build took 680 ms longer to open the board. One surprise
in the desktop profile was the cost of deciding where people could walk.
With the CPU slowed six times, those checks and the walkers took 206 ms.
The street bake now records the clear stretches. The browser still chooses
the walkers from the same seed. Across six alternating pairs the revised
board opened in a median 5,743 ms against release 54's 5,810 ms on the
Studio. Only another run on the phone can settle its result.

The top of the deck took 121 triangles. Its edges took 16,217. Joining
straight runs between corners and [stopping the horizontal stripes at
the piers](log/gulch-slab/pier.jpg) brought the edges down to 5,283.
A stripe carried straight through a pier flickered when seen close up.

## 2026-12-16: the Krog Street sign reaches phones

Low returned early in both Krog finishes, so a phone saw no market sign and a grey tunnel. Drawing just the
sign and the paint costs 1,252 triangles: no new draw call, program or texture, because the night-glow faces
already merge into the building mesh. The surprise: it still needs a data bake. S9's far form is fitted from
Low's vertices, so new paint changes the far colour.

![Market on Low, before and after](log/2026-12-16-krog-low/market.jpg)

## 2026-12-16: Park Tavern has a bell tower

City drew the building at the 10th Street and Monroe corner of Piedmont Park as a 13 m brick box with
a flat roof. The photos show a granite cottage with a tile roof and a stone bell tower, a long red-roofed
hall, a white tent over the patio, a screened pavilion facing the park, and a lawn. The mapped OSM
outline covers little more than half of that: the pavilion and lawn sit west of it, and the aerial was
what found them. Splitting the outline into one mass per building let all of it draw into the row's
existing building mesh, with no new draw call or shader program, and gave the far form a tower-sized box
only under the tower. The surprise was the ground: it drops about 4 m from 10th Street to the park side,
so the pavilion stands on a stone base that a flat-ground model would have buried.

![Park Tavern before and after, day and night, on High](log/park-tavern/high-drive.jpg)

### 2026-12-16 — Snow settles in Ansley Park

The best time to find a lawn in December turned out to be just before we turn it brown.
The ground shader already spots the greens of summer to give Bermuda grass its winter
colour. That same mask now catches a dusting of snow, leaving the roads and lake alone.
On buildings, the roof faces share a shader with the windows. We tint the upward faces
before lighting, so a white roof goes blue at night and a warm window stays warm.
At the usual snowfall of 0.7 the mix is 47.6%. The opening shot still uses 81 programs
on Low and 97 on High.

![Ansley Park at 420 m on High before and after the dusting](log/2026-12-16-snow/high-420.jpg)

A closer look at the Hackney deck caught a detail from the street. Every parking level
had a white stripe on its recessed 1.2 m window sill. The shader could tell which way a
surface faced, but the garage builder knew which ones were under cover. It now marks
those ledges in the same vertex data, so only the open deck catches snow.

![Hackney parking deck before and after sheltering the sills](log/2026-12-16-snow/deck-0.jpg)

## 2026-12-16: Storm gets lightning

A flash every 8-20 s with a distant bolt, on the lights already in the scene, so it cost no shader
program: the bolt borrows the rain's material, held still. Two surprises. The first bolt was aimed too high
and tall, and only its foot showed, smeared by the tilt-shift into a searchlight beam. And lightning needs
its own flag: live heavy rain has the same rain number as a storm.

![Storm at night, mid-flash](log/ui/lightning/storm-night-flash.jpg)

[Night clip](log/ui/lightning/storm-night.mp4) · [day clip](log/ui/lightning/storm-day.mp4)

### 2026-12-17 — When an east row goes out of memory

From Poncey-Highland at ten at night, the lights around Ponce City Market
used to go out a block at a time. The mill kept shining because it has
its own lamps. The surrounding buildings kept only their wall and roof
colours. A second switch hid the same problem in Ansley Park, where houses
shed their modelled panes about a kilometre from the camera.

The [two views](log/east-night/summary.jpg) now use the same window shader
at both distances. A hash of each bay and storey picks about 24% of distant
rooms for warm light, against 34% upstairs in offices. That leaves dark
stretches between [lit rooms in Ansley](log/east-night/ansley-detail.jpg).
On the way back from R16 we could see all seven loaded rows on the board.
The High renderer stayed at 97 programs through the trip.

### 2026-12-17 — A fanlight across the Great Lawn

The glasshouses at Atlanta Botanical Garden came through as one 72-corner building.
The surprise was in the grass. The larger garden polygon painted right over the
mapped Great Lawn, erasing the opening that frames the conservatory. Repainting
four named areas before the paths brought back that view. At 150 m the curved
window bars are flat strips on the glass. The night view picks out just the
doors and a few windows. The holiday show can wait for its own season.

[Matched views and photo notes](landmarks/atlanta-botanical-garden.md)

### 2026-12-17 — Snow on the roses

The ground shader knew grass by its green hue. That left bright orange and
pink flowers showing through a December snowfall. Two beds now carry a mark
in the same ground map that tells the shader which lawns stay green. At
half opacity in the map they still draw fully opaque, but follow the seasonal
fade and catch snow. Compare [December](log/ui/botanical-garden/r56-snow.jpg)
and [June](log/ui/botanical-garden/r56-june.jpg).

The place card now follows the mapped garden and park boundaries. The two
outlines arrived in ten pieces across six boards. Checking both sides of
the seams keeps the name steady on the walk across the garden.

## 2026-12-17: The MIDTOWN letters come to Midtown Green

A viewer asked for the seven giant letters that went up on 14th Street in late summer. The new set is
8 ft tall, like the 2016 set outside Colony Square. It costs 800 triangles, no draw call and no shader
program: the letters are flat vertex colour appended to the park furniture's mesh. Each outline is cut into
level slabs, so the white band is real geometry and not a texture.

The surprise was the ground. The first spot put the pad on a wedge a metre high: the bare-earth grid
was surveyed in 2018-19 and drops 4 m across the east half of the Green (we have not checked whether
today's lawn does). Sliding the row a few metres west put it on level ground. The photos also show a
grass bank right behind the letters that our ground lacks, so treat the spot as good to about 10 m. At night the letters go dark. The park closes at sunset and we
found no night photo, so we gave them no light.

![The letters, close](log/midtown-letters/close-day.jpg)

![Before and after at 150 m and 90 m, High](log/midtown-letters/before-after-high.jpg)

### 2026-12-17 — The train that ran out of board

Just east of King Memorial, a six-car Blue train could disappear one car at a
time. Its own clipping plane still marked the edge of an earlier board at
x 1800. The rails went another 1,700 metres. Lifting the clip alone would have
left a second problem. Some Green Line shapes take a shortcut across the yard
between widely spaced timetable points. We now use the train's eastward position
to find its place on the drawn track, then space each car along the curves.
The two ways descend to ground at slightly different places, 1.12 metres apart
along the east axis.

[Eastbound across the old edge](log/train-edge/king-eastbound.png)

## 2026-12-17: Houses stop sinking into the hills

On City's slopes, most houses stood partly inside the ground. A house took the lowest corner
of its footprint as its floor, rounded down, so 9,001 of 11,361 had more than a metre of wall
underground and the worst had 7 m. In places a one-storey house showed only its roof.

The fix is one line of intent: a floor is never more than 1 m below the highest ground on the
house's walls. The walls already ran down to the low corner, so a lifted house shows a taller
downhill side instead of floating. The code aims for 0.9 m at its 1 m wall samples, and no
house is now buried deeper than 0.99 m measured every 0.1 m.

The surprise was porches. City drops a porch whose deck stands more than 1.5 m above the ground
in front, so lifting floors would quietly have removed many of them. The porch decision now uses
the floor from before the lift, and 883 porches simply stand taller. The extra stoop steps cost
triangles, so the hidden back faces of decks and steps are no longer drawn. Net, house detail is
39,000 triangles (1.5%) up on High and level on Low.

![Today, the 1 m limit and a mid-grade floor, at three places](log/house-floor/money.jpg)

More views: [six worst spots](log/house-floor/spots.jpg), [hillsides and uphill
views](log/house-floor/hillside.jpg), [close-ups](log/house-floor/close.jpg).

## 2026-12-17: Christmas lights on the houses

Amber C9s and icicles on 35% of houses, deer, snowmen and yard trees, spirals on yard firs, and one
invented tree in Woodruff Park, from 27 November to 6 January. Bulbs went from 0.6 m apart in the
study to 1.2 m. Everything but the plaza tree rides the near house tile's own draw, so it costs no
draw call or shader program and is freed with the tile. At the High Ansley Park opener that is
+7.7 MB of geometry and +11 MB of heap; the Low Centennial opener reads 144 MB either way.
The eastern strip was the exception: with full lights the High walk through it went 11 MB over its
heap ceiling, so on High its rows carry only thinner roof strings. That still peaked at up to
466 MB, so Sam raised the one ceiling from 460 to 470 until a memory fix (#1110) lands. Peak heap
on that walk swings by several MB between identical runs. Low had the same problem with its
seams walk: 216.7 MB of geometry against a 210 ceiling, from 202.1 without lights. Thinning the
eastern rows alone only reached 211.3, and no lights at all on them 208.8, because the boards beside
the strip are on the walk too; thinning every Low board reads 206.9 on two runs.
The surprise was timing: a near tile is built over several frames, so a season picked mid-build
could leave half a street decorated. Each build now notes the season it began in.

![Holiday lights at 150 m](log/xmas-build/street150.jpg)
![The plaza tree](log/xmas-build/plaza.jpg)

## 2026-12-17: Release 56 goes live

Release 56 carries seven changes over release 55: Rain beside Storm in the weather menu, play and
pause in the radio dock, east rows and distant houses lit at night, the Botanical Garden with its
Fuqua Conservatory, the MIDTOWN letters, houses that no longer sink into hills, and winter flower
beds with the Garden and Piedmont Park named on the place card. No Christmas lights and no train
changes. Against release 55, 17 data files differ, all bake outputs of the same size.

The packaged build passed all 33 `test:perf` entries with no retries and no ceiling moved. Opening
times against release 55 sat between -0.23% and +1.65% (limit +3%). The phone gate ran release 55
against release 56 in both orders on 36 views: ready times and frame rates level, geometry up 0.1
to 0.5 MB, and the east walk about 1.5 frames per second lower. One night east walk paused for 298
ms; the other run of the same walk read 91.

Two readings were tight. The Low April east walk peaked at 376 MiB against its 380 line (release 55:
369), but heap after collection rose only 1 MiB and the next tree, with Christmas on top of the same
code, read 369 again, so it looks like one high sample. The High east walk peaked at 455 of 460.

One browser test, `follow-north`, passed in the full release suite and failed in an extra run on
its own. It is a known race between the test and the far-form preload of a neighbouring row, not
the follow, and it fails in release 55's code too. The studio lead accepted it for this release;
the test fix is tracked in #1084.

The sunk-house change shipped with leftovers: some porches on steep lots still lack a deck or step,
and a roof crosses a few front doors (#1113, #1086). Share pictures of residential areas differ from
release 55's by up to 13.9% of pixels, which matches the higher house floors.

## 2026-12-17: Snow and rain stop following the camera

Flakes were offsets from the orbit target, so a pan carried them along. Now each has a fixed place in
the world and repeats every box width; the box around the view only picks which repeat is drawn. In a
top-down pan with time frozen, 99% of yesterday's flakes stayed on the same screen spot. After the
change 70% move with the ground and 3% stay.

The surprise was zoom. A 2,400 m box left 18 flakes on a desktop screen at 500 m and drew a square
patch from 11 km. Scaling the box smoothly would slide every flake as you zoom, so each takes
power-of-two widths instead and switches at its own zoom, faded out. The second surprise: a box sized
only by width was 33 m tall at 150 m, shorter than the roofs, so it now has a 60 m floor.

The cost is density far out. The same flakes now cover the whole view, not a patch: on a desktop at
3.8 km about 2,500 are on screen against 3,500 (modelled, not counted). Low phones at 3.8 km have about
as many as before. No new shader program, and no per-frame uploads. The distant lightning bolt shares
rain's shader, so it keeps one box far wider than the board.

![Snow before and after at 500 m, 1.5 km, 11 km and 150 m](log/ui/snow-anchor/snow.jpg)

[Snow pan](log/ui/snow-anchor/pan-snow.mp4) · [rain pan](log/ui/snow-anchor/pan-rain.mp4) (before left, after right)

## 2026-12-17: Seasons dissolve instead of snapping

Picking a season used to swap thousands of trees in one frame. Now City copies its last old frame into a
2D canvas laid over the WebGL one, runs the season pass underneath, and fades the copy on the same
ease the weather uses (gone in about 1.5 s). No shader, no extra draws. The renderer keeps no drawing
buffer, so the copy has to be taken inside City's frame, right after the render, and the pass waits for
it. Any camera move, resize or followed vehicle drops the copy rather than show a double image.

The surprise was a shader that only a season switch could compile. A board booted in summer draws no
bare limbs, so the ink pass's mask program for instanced foliage (one program, 96 to 97 on High)
linked in the middle of the first switch to winter. It now compiles one frame after the boot prewarm,
about 1 s after ready, and the program sweep boots in summer and switches seasons, so it can't come back
unnoticed. Rain streaks and snow frozen in the copy just fade out; they needed no special handling.

![Piedmont Park on main and during and after the rebased summer-to-winter fade, by day and night](log/2026-12-17-season-fade/park.jpg)

[Clear](log/2026-12-17-season-fade/park.mp4) · [rain](log/2026-12-17-season-fade/park-rain.mp4) · [snow](log/2026-12-17-season-fade/park-snow.mp4)

### 2026-12-18 · One street level at MLK and Centennial

At MLK and Centennial a driver and a pedestrian could reach the same corner nearly five metres apart vertically. We fitted the four approaches to one junction at 325.9 m and gave the sidewalks the same cross sections as the road. Mitchell Street still passes underneath to the south. Replacing the independent decks saved 13,164 triangles on Low.

The road audit caught a curious extra sidewalk. We had used the sidewalk colour for the 22 cm cap on each concrete parapet, so the audit saw a walkable ledge 85 cm above the road. Giving the cap the concrete finish of its sides cleared the false steps. Across downtown the new streets measured 140 m of steps against the old 273 m limit, and 500 m of open edges against 640 m.

[MLK and Centennial in daylight](log/gulch-mlk-centennial.jpg) · City camera `-643,-72,32,54,265`, High at 13:00 on 17 December.

## 2026-12-17: The tavern turns its lights on

Park Tavern went in with a good day model and read as a black block at night. It now has lit hall gables,
round tower windows, a brighter belfry, a light band along the pavilion eaves and a warm spill on the lawn,
for no new draw or shader program (still 97 on High and 82 on Low).

The surprise was the lawn. Ground spill comes from a row's night light map, and this row has none: the
first attempt handed pools to a function that quietly returned nothing, and only a test noticed. Turning on
the row's full map would have lit every storefront and added park lamps, so the tavern bakes a map of its
own, 55 by 36 texels, with the shader the other rows already compile.

![Park Tavern at 10 PM before and after](log/park-tavern-night/high-night.jpg)

## 2026-12-18 — Finding room for the Christmas lights

On the walk south through Virginia Highland, the live heap went from 473 MiB to 440 in just over a second. A snapshot at the finish would have missed the problem. During the transition, nearby houses held 46.2 MiB of vertex arrays. Only 33.8 MiB had reached the graphics card. Of those, we could let go of 11.8 MiB of colours and facade data while keeping the precise triangles and normals that tell a tap whether a bus is behind a wall.

The other saving came from the corners. Two triangles that make a wall can share their common corners if every attribute matches. We kept the order of the triangles and compared the bits of the packed vertices. Indexing alone took the worse of two High walks from 473 to 457 MiB, including the temporary work to make the index. Letting go of the shading arrays after upload cut another 10 MiB from the settled heap. If the graphics context goes away, the far houses stand in while City rebuilds nearby ones from their plans.

All eleven eastern rows have full lights on High again. Low keeps its simpler roof strings and gets the deer, snowmen, yard trees and spirals back. Low's seams walk peaked at 203.7 MiB of geometry against 210 twice. High's full-light walks reached 442 and 457 MiB, then 446 twice with the trail clearance check in place. The temporary 470 MiB limit is back to 460.

![Virginia Highland at 10 PM, High before and after](log/house-cpu-free/seamA-high-22.jpg)
![Ansley Park at 10 PM, Low before and after](log/house-cpu-free/dense-low-22.jpg)

## 2026-12-18 · The street lands before the sidewalks

At Centennial over Mitchell the asphalt meets the ground about a hundred metres before the west sidewalk can. At the edge of the bank the road is still around 324 m above sea level and the ground beneath the path is closer to 320. We let the paths land separately. A narrow light strip follows the retained west shoulder toward Chapel and the parapet slopes down at the far end.

On Mitchell itself the north walk extends 54.6 m past the overlap with the tagged bridge. Sharing the approach with the road keeps that stretch walkable. Cars turning in from Elliott sample the same pavement. The ground audit caught a 30 cm hump near the tower. Cutting to the low corner of the sidewalk would have pulled the street tie down by over a metre. Using the lane edges keeps the tie within a centimetre.

Replacing the separate spans saved 3,026 triangles on each tier. Open edges downtown went from 500 m at 23 sites to 496 m at 22.

![Mitchell crossing the railway from Elliott toward Russell](log/gulch-mitchell/mitchell.jpg)

## 2026-12-18 · What the yard lights cost on Low

The Galaxy A16 gate slowed down after we brought back the Christmas yard decorations. The surprising part was that the draw count stayed put. The deer, snowmen and fir lights were already part of the house meshes. At the end of the east walk they added 19,318 triangles, and at the seams they added 9,154. At the default opening camera, where the far house meshes were in view, they added zero. The November scene counts matched across both releases.

The candidate keeps the roof strings on Low and skips the yard decorations and fir lights. In all five December views, the house draws submit exactly as many triangles as they did in R59. A clean count tells us what geometry came back out. The A16 gate will tell us how much frame time it buys.

Ansley Park at `cam=700,-4800,0,52,150` on 14 December. [Low daylight](log/low-no-yards/low-day.jpg) · [Low night](log/low-no-yards/low-night.jpg) · [High daylight](log/low-no-yards/high-day.jpg) · [High night](log/low-no-yards/high-night.jpg)

## 2026-12-18 · Two streets at one point, eleven metres apart

The service road below Martin Luther King Jr Drive ends at the same map coordinate as Russell. On the old deck the MLK approach sat 11.47 m below the surveyed upper junction. The upper streets now share a row of pavement, while the service entrance keeps its own height. Ted Turner’s rebuilt crossing uses 322.4 m NAVD88 (inferred) from the surrounding approaches. The scan predates the new bridge.

Tracing only the middle of Ted Turner missed a step at Mitchell. Two metres to the side, the wheels still climbed 37 cm in half a metre. Giving both roads the same last piece of pavement carried the two sidewalks through the corner too. Downtown steps fell from 140 m at ten sites to 97 m at seven. Replacing separate decks saved 6,048 Low and 5,994 High triangles.

![MLK at Ted Turner, 322.4 m NAVD88 (inferred)](log/gulch-mlk/turner.jpg)

## 2026-12-18 · The garage wall in the crosswalk

At the two parking entrances on Ted Turner Drive NW the old driveway ends were 7.81 and 8.02 metres below the street. Fitting both sidewalks and the entrances to the same road brought the wheels and pedestrians together. The first close-up still showed a wall right across both drives. The garage had generated its own roof parapet.

The parapet now stops at the outside of the walk. Short guards turn onto the parking deck on either side of each entrance. The inferred street grade puts both crossings 32 mm above the modeled roof. Replacing the separate decks saved 6,058 structural triangles per tier.

![Ted Turner behind the garage, inferred profile](log/gulch-garage/turner.jpg)
![Both entrances and the continuous west walk](log/gulch-garage/entrances.jpg)

## 2026-12-18 · A quiet frame can still be loading

The Midtown Christmas check once counted 1,532,755 triangles against a ceiling of 1,528,000. Its repeat runs counted 1,527,145. The camera and clock were fixed. The old log had no draw breakdown, so we could see the 5,610-triangle difference but couldn't trace it to the scene.

The sampler now checks for unchanged mounted areas and GL geometry before it starts counting. Six fresh runs all measured 1,527,145 triangles in 77 draws, with 12 areas. What surprised us was that the renderer held 537 to 539 uploaded geometries across those runs even as the draw count and triangle count agreed. Putting back the yard decorations pushed this view to 1,528,841. The budget flagged it and recorded the draws by scene group.

![The frozen Low Midtown view after the sample](log/midtown-perf-settle/midtown.jpg)

## 2026-12-19 · The last five seconds of Christmas lights

At 00:00:05 Atlanta time on January 7, a Brookwood row finished mounting and
switched off the shared holiday flag. Woodruff Park's tree was still lit. Houses
follow the flag's revision, while the tree updates when its board applies the
season. Now a mount that changes the flag refreshes the already loaded boards
in the same turn. The browser regression checks the tree before the next
atmosphere update. The [midnight still](log/xmas-midnight/night.jpg) and the
[daylight comparison](log/xmas-midnight/day.jpg) use the same Woodruff Park camera
(`cam=283,-152,0,58,150`).

## 2026-12-19 · The ridge under Bill Kennedy Way

Two views of the same crossing made the street look too high and the interstate look too low. The elevation grid had picked up the bridge in the middle of the cut, adding about eight metres to the freeway. The street solver then added its clearance above that ridge. One short section of the street dropped 3.82 m in less than two metres.

The freeway bed now interpolates between clean stations 25 m apart. Two pieces of Bill Kennedy Way share a single inferred grade between the banks. The separate BeltLine trail lands on its own path at each end. High and Low both keep at least 4.9 m of clearance at the checked stations.

[Street by day](log/2026-12-19-kennedy-deck-day.jpg) · [Cut by day](log/2026-12-19-kennedy-cut-day.jpg) · [Street at night](log/2026-12-19-kennedy-deck-night.jpg) · [Cut at night](log/2026-12-19-kennedy-cut-night.jpg). City cameras `3086,1155,-90,57,435` and `3086,1155,-43,61,245`.

## 2026-12-19 · The walk through Storza Woods

The timber deck in the Botanical Garden used to disappear into tree crowns in summer.
In January the same problem showed up in bare branches. A 4.46 m clear strip gives the
rails room on both sides. The trees just beyond it grow to about 25–29 m, tall enough
to shade the approach and frame the bridge in bare wood through the winter. The surprise
was how much of the collision came from the widest clumps: the Low tier fattens each
clump to keep the silhouette with fewer pieces, so its canopy sets the required clearance.
Across the two rows the summer triangle count for trees and lamps fell by 524 on High
and 260 on Low.

![The walk in leaf before and after the corridor was cleared](log/kendeda-canopy/leaf-day.jpg)

## 2026-12-19 · Five lanes across the row boundary

Just east of Cherokee Avenue, both halves of I-20 lost three lanes at the same invisible line. The five lanes in the source data continued right through x=1800. One row painted the freeway from lane sections and the next drew a generic 14 m road.

Both rows now use the same 17.75 m of travel lanes plus 5 m of shoulders. The adjoining ramps still gain and lose lanes. Six isolated changes have measured tapers, including two short approaches where the full taper would cross the next junction. The High view added 30 triangles and one draw.

[Daylight comparison](log/2026-12-19-i20-row-clip-day.jpg) · [Night comparison](log/2026-12-19-i20-row-clip-night.jpg) · City camera `1795,1170,-90,53,430`

## 2026-12-19 — A freight train longer than its map

[North Band tank cars](log/train-route-intervals/gulch.jpg) · [King](log/train-route-intervals/king.jpg) · [Crescent by day](log/train-route-intervals/crescent.jpg) · [Crescent at night](log/train-route-intervals/night.jpg)

At 12:52:40.600 on the afternoon of December 18, the downtown renderer had four pieces of a
16-unit train left to draw. Its north plane sliced through one of them. The rails already
continued across North Band. The train still measured its journey on just 2,634 metres of
downtown track.

We traced one main from Hulsey through King and downtown to the west rim in Midtown South.
The illustrative slots now run every half hour, enough time for the longest freight to clear
all 6,148 metres. The clock places every car once along this route. Each stretch of connected
track gets an interval, so a row returning to view uncovers the cars already there. The same
check lets the scheduled Crescent cross the old Brookwood edge on Main 1. Only its rolling
stock borrows the new edge. The station stays where it was.

## 2026-12-19 · Christmas lights on a triangle budget

We put the original Low yard decorations back in a diagnostic build and counted their pixels. At the night close-up, 1,682 projected samples hit 719 pixels. Over half hit a pixel the decorations had already covered. Midtown still sent 1,696 decoration triangles to the renderer, yet all of them missed the viewport. The other three daylight views also registered zero yard samples, which leaves the phone slowdown there open.

The new Low version draws flat yard figures and a few single-triangle fir bulbs. A house with yard lights gives up some repeated bulbs or icicle drops to pay for the yard. Midtown measured 1,526,685 triangles, 232 below MAIN, with the same draw and program counts. The phone comparison will show how that trade plays out on the A16.

![Ansley Park after dark, roof-only and compact yard lighting](log/low-yard-lights-cheap/night.jpg)
![The same Ansley Park camera by day](log/low-yard-lights-cheap/day.jpg)

## 2026-12-19 · Finding the middle of Boulevard SE

The missing 18.5 m of Boulevard over I-20 was hiding six metres below its neighbours. OpenStreetMap splits the road at two changes in lane count. Solving each way separately left the middle piece with neither bank to set its height.

One structure now carries all three pieces and the two sidewalks. Its width allows for the seven-lane approaches, including turn pockets. Only the outside edges get parapets. The narrower bridge next to it really does carry a U-turn. Keeping that separate and removing the duplicate sidewalk structures saved 28 triangles in the High view and 134 in Low.

[Daylight comparison](log/2026-12-19-boulevard-deck-day.jpg) · [Night comparison](log/2026-12-19-boulevard-deck-night.jpg) · City camera `2169,1169,-90,57,440`

## 2026-12-19 — One bridge on Park Drive

The 85 m Park Drive span near the Botanical Garden came out as three little bridges. OpenStreetMap maps the pedestrian centerline and both sidewalks separately, about 4.7 m and 5.7 m from the centerline. The road kit gave each way its own deck and supports. The clue was at the banks. Both sidewalks reach the same ends on opposite sides, so they can share the centerline's tread and leave just the two outer parapets. The resulting render deck is about 14 m wide from the mapped lines and the kit's sidewalk width. Two shared bents take the place of eight isolated columns.

The same plan-distance screen flagged ramps with separate grades and sidewalks that end at different stations. The matching rule needed the banks as well as the parallel lines. In the two-tier offline comparison, downtown kept all 195 wall runs and every road-lint count.

[Daylight before and after](log/2026-12-19-park-drive-deck-day.jpg) · [Night before and after](log/2026-12-19-park-drive-deck-night.jpg). Both use the City camera `1903,-3600,145,51,150` at 14:00 and 22:00 on December 14.

## 2026-12-19 · A guardhouse beside the Russell driveway

[Driveway](log/russell-guardhouse/driveway-high-13.jpg) · [Lane edges](log/russell-guardhouse/lane-high-13.jpg) · [Night](log/russell-guardhouse/driveway-high-22.jpg)

The booth looked over the wall because its generic floor was 6.7 m below
the driveway. Moving it onto the end pad got the height right and put the
booth squarely in the lane. A 6.4 m pad with a 4 m service lane leaves
just under a metre on each side once the guards are in.

We returned the right guard around a small concrete bay. The kiosk now
stands 0.6 m clear of the lane. The driveway still ends at 321.5 m NAVD88
and keeps its full 54.4 m profile. The kiosk dimensions and placement are
estimates. The [8 × 10 ft example](https://sheltersdirect.com/portfolio/vibrant-steel-guard-booth-in-florence-kentucky/)
and [parking booth photos](https://www.nationalpartitions.com/store/guard-buildings-assembled/guard_booth_8x10)
gave us a scale of 2.5 × 3 m and about 3 m above the pad. No site-specific
night photo was available. The glazing uses City’s existing illustrative lighting.

## 2026-12-19 · The seam beside the Corey tower

At Capitol Gateway, Martin Street and the sidewalk stopped midway through the meadow. The seam looked north–south from the camera, but it was the east–west edge between downtown and the south band. All 401 elevation nodes matched, down to the decimetre stored in the grid. Downtown's point crop had discarded nine source segments whose next vertex lay beyond the buffer, and the south band's square paint caps took wedges out of oblique crossings. The path through Martin Street's crosswalk came back when the crop kept the segment itself. Carrying the incoming paint tangent across the seam closed the curb wedges on Martin Luther King Jr. Drive and Ted Turner Drive.

The colour stripe survived the normal repair. Downtown had the entire eastern Memorial Drive Greenway meadow polygon and the south band had only the separate lawn west of Martin Street. The texture now carries the same meadow across both boards. The trees kept their roots, and downtown's crowns can grow through what used to be a clipping plane. [Daylight before and after](log/quarry-seam/day.jpg) · [Full night](log/quarry-seam/night.jpg) · [Crossing audit and cameras](handoffs/quarry-seam.md)

## 2026-12-19 · The two trail decks beside 725 Ponce

The two decks near the Kroger really cross North Avenue. The BeltLine uses the west deck and a parallel path runs over the east one. The north end of each bridge sits almost exactly on the seam between two City boards. Each board built with its own data, so the deck code ran out of mapped path while the trail was still about four metres above the ground in the road cut. The fix gives both rows the same deck section at the seam and carries each deck to a landing on its own path. [Aerial](https://www.google.com/maps/@33.77113,-84.36388,95m/data=!3m1!1e3) · [Street View](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=33.771135,-84.36422&heading=88&pitch=7)

The landings looked connected from above before they passed the ground audit. At the edges the terrain poked up as much as 16 cm through the concrete. The last few metres now follow the terrain triangles. The repeat audit found zero penetrations near the bridges at either tier. Across the two rows the offline structural mesh grew by 632 triangles on High and 625 on Low. [Daylight](log/2026-12-19-north-avenue-bridges-day.jpg) · [Night](log/2026-12-19-north-avenue-bridges-night.jpg)

### 2026-12-22 · The east bridge lands outdoors

The two North Avenue bridges carried the trail across the road, but the east
approach appeared to run into the wall under the blue sign. Two nodes on the
mapped branch also belonged to the office outline. The trail-level panorama
showed pavement curving around a planter, with room to turn toward the main
trail. Moving the estimated toe 7.16 m west puts the branch on that outdoor
route. Local sampling found all four toes within 17 mm of the drawn terrain.
The nearest bridge geometry still gives the future rail strip 1.243 m of clearance.
[See the daylight comparison](log/north-avenue-east-landing/high-day.jpg).


## 2026-12-20 · One opening for four tracks at Five Points

The short connector disappears under cover at station 95.8 m. Its neighbours
continue as far as 109.5 m. Cutting terrain separately for each track left a
square of soil hanging in daylight between the rails. A single 21.2 m opening
now carries all four under each street, with the staggered ends hidden in shadow.
The floor and walls went from 4,198 triangles to 3,152.

At street level the driveway starts in the middle of Central. Giving it a full
second surface put two roads through one another. We carried the driveway over
the shared pavement to the outside of the walk and picked up the existing grade
there. The parking stripes now stop behind a narrow verge. The [two street
views and camera settings](handoffs/five-points-cut.md) show both ends of the
cut. The heights and bridge faces are estimates.

## 2026-12-19 — The grandstand hiding in a building

[Daylight before and after](log/2026-12-19-henderson-day.jpg) · [Night before and after](log/2026-12-19-henderson-night.jpg). City camera `1995,-2986,-45,55,285` at 13:25 and 22:00 EST on November 20.

The green rectangle at Midtown High already had a grandstand. City had given it windows, a flat roof and air conditioners. [The mapped stadium](https://www.openstreetmap.org/relation/17610695) covers just the west bank of Eddie S. Henderson Stadium, formerly Grady. The [overhead photograph](https://stadiumconnection.com/ga/stadium.php?id=4392) shows another bank across the field, a rust-red track and three floodlight towers on each side. The [view from the field](https://www.ajc.com/news/atlanta-news/atlantas-grady-stadium-gets-a-new-name/M3TNC33CWJFLJJGLX6X3RNHMI4/) shows pale concrete steps and dark aisle entrances. At [a night game](https://maps.apple.com/place?place-id=IED5CA979D0C4B864), the banks of white lamps light the turf. We have no game feed, so the model shows an ordinary evening with the lights off.

We folded the west building into 78 metres of bleachers. The stands rise an estimated 10 and 7.5 metres, with a 16 by 4.6 metre press box on the west side. Six towers stand about 25 metres tall. Putting those towers in the building would have raised its distant silhouette to their full height. They share the street structures instead. The field markings and lanes use the board’s existing ground map. Low keeps six broad steps on each bank. High doubles that count and picks out the individual lamps.

## 2026-12-20 · Woody’s at the fork

[Porch by day](log/2026-12-20-woodys-day.jpg) · [After dark](log/2026-12-20-woodys-night.jpg). Matched City views on November 20 at 13:25 and 22:00 EST, with `&dev&mindist=5&cam=2114,-3008,42,74,36`.

The [mapped outline](https://www.openstreetmap.org/way/231289742) at 981 Monroe Drive is only 113 square metres. The surprise was how much of the street side is open. [Monroe in March 2025](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=33.780954,-84.368981&heading=85&pitch=2&fov=62) shows tables and a long timber rail. [Virginia Avenue in July 2024](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=33.780883,-84.368645&heading=303&pitch=-3&fov=60) shows the kitchen against the uphill bank. The nearest five-metre ground samples rise from 269.4 to 270.8 metres across the lot.

We pulled the red dining room back about two metres to make the porch. The canopy drops from 3 to 2.5 metres, below a cream cap about 4 metres high. The kitchen roof is about 3.5 metres above the porch floor. Those heights, the picnic table, exhaust and parking layout are estimates. The [sign and porch detail](https://www.atlantaeats.com/hidden-gem/hidden-gem-woodys-famous-cheesesteaks/) shows the red siding and the painted board. We used plain block letters for the name. The first W looked like an H, so it got four diagonal strokes.

The [booth photo](https://www.postcard.inc/places/woodys-cheesesteaks-atlanta-iqOPxBkz2hq) shows bright globes and warm reflections against dark windows. We couldn’t verify a full-night exterior of this location. The five warm panes are illustrative and the sign stays unlit.

## 2026-12-19 · Two pickup trims in one traffic mesh

City High now draws a 5.893 m crew-cab pickup in the 13% of passenger slots reserved for pickups. The traffic form goes from 432 to 1,178 triangles. About one in four uses work trim. Its dark grille reads clearly against the silver body in Midtown, even with the same silhouette as the chrome-trim pickup downtown. Both trims share a mesh because the difference fits in vertex colours and the variant bits already used by the semi.

[Work trim by day](log/road-pickup/city-work-day.jpg) · [Chrome trim by day](log/road-pickup/city-xlt-day.jpg) · [Chrome trim at night](log/road-pickup/city-xlt-night.jpg)

## 2026-12-20 · Looking through the Red Deck

From above, 40 metres of track looked like enough to carry three freight
lines into shadow between the Congress Center halls. At rail height the view
reaches straight through the parking structure. All three lines ended in
midair. The full 225 m alignments now run to the switches, with long triangles
on the straight grade under the plaza. The south face stands about 85 m past
the mapped tunnel endpoint.

A separate walking bridge also appeared when the rail clearance check found
a path crossing those lines. The 322.2 m plaza already carries that path.
We used its surface and kept the crossing clear underneath. [Views and camera
positions](handoffs/gulch-gwcc.md) include both ends of the garage.

## 2026-12-20 · A crossover in the Model Lab

The 4.79 m electric crossover uses 3,088 triangles. Its long glass roof and short tail carried over from the side photo, but the two ends needed separate lighting treatments. The front has a thin white position bar with lower beam housings. The rear reads as a wider red surface inside a smoked recess. Both fit the same vehicle material, which held the Lab at six shader programs. [Day and night comparison](road-electric-crossover.md)

The review pass kept the published 1.624 m overall height and reshaped the volume beneath it. The roof now stays above 1.55 m into the rear seat area before dropping to the short hatch, and the cowl moves forward above a higher nose. The side view uses the 167 mm unloaded clearance and a photo scaled to about the same vehicle length as the render. [Revised side profile](log/model-y-like/side-day.jpg)

The next pass moved the roof peak forward by 0.29 m and raked the glass down toward the ducktail. The vertical marks at the wheel arches came from lifting the bottom of each panel independently. Clipping the same door plane around the openings removed the streaks and brought the mesh to 3,080 triangles. [Side silhouette overlay](log/model-y-like/side-outline.svg)

## 2026-12-20 · A squared-off electric SUV

The R2-like Lab study keeps the 1.70 m roof almost level back to the liftgate. At 4.722 m long it is shorter than the fastback crossover, but the 245 mm clearance and square wheel openings give it a different stance. Looking through those openings revealed an unfinished inner wheel housing, so I closed the sightline before taking the stills. The finished mesh has 3,020 triangles and uses the existing six Lab shader programs. [Side profile with the traced outline](log/r2-like/side-day.jpg) · [The rebuilt body, with dimensions](road-electric-suv.md)

## 2026-12-20 · Virginia Hill’s two ground floors

[Day](log/2026-12-20-virginia-hill-day.jpg) · [Night](log/2026-12-20-virginia-hill-night.jpg). Matched views on November 20 at 13:25 and 22:00 EST, camera `2165,-2974,-45,61,225`.

The tower across from the stadium looks curved from a distance. [The entrance and side walls](https://www.allatlantacondos.com/virginia-hill-midtown-atlanta-condos/) show how straight wings, a short angled lobby and deep window bays make that turn. City’s ground drops roughly five metres between the lobby and the low end. We set the entrance from both sides of the doorway and ran the parking level down to the lower street.

[Georgia Tech’s district study](https://repository.gatech.edu/bitstreams/aeded72f-fd8e-4e3d-aca9-63a18abe1fcc/download#page=8) dates Virginia Hill Condominiums at 587 Virginia Avenue NE to 1988 and counts eleven stories. Listings say seven, while [the mapped building](https://www.openstreetmap.org/way/182313896) has ten levels and a height of 35 m. A perspective fit to four outer corners in the [aerial views](https://www.homes.com/building/virginia-hill-condominiums-atlanta-ga/b-grw808qlf773q/) gave about 32–34 m and the partly hidden courtyard side about 29 m. The fit assumes a camera 13 m above the roof. We kept the mapped height. The architect remains unverified.

Eight rows of paired panes sit above the sheltered base. The rail spacing, roof screen and depth of the bays are estimates. [The dusk view of unit 609](https://www.homesbymarco.com/subdivisions/virginia-hill-condominiums-in-atlanta-ga) shows bright windows up the central face and mostly dark wings. We couldn’t verify a full-night exterior. The scattered apartment lights are illustrative. [The first night pass](log/2026-12-20-virginia-hill-lighting.jpg) used office glass, whose white bloom washed across the stucco. The shared warm window colour keeps the balcony rails visible. City’s 34% occupancy rule lights 59 of the 160 apartment bays here. With the roof, the model uses 418 triangles on Low and 1,642 on High.

## 2026-12-20 · A pod on the minivan roof

The robotaxi uses a 4.688 m minivan body and a simple pod that brings its height to 1.902 m. The 27 mm gap above each tyre gives the wheel openings room without leaving a large dark ring. I kept the cover pale so the pod still reads in the night render when the sensor apertures are dark. The complete mesh uses 2,854 triangles in the shared vehicle material. [Day and night stills and side outline](road-robotaxi.md)

## 2026-12-20 · Curving the crossover’s bodywork

Eight cross-sections now carry the body from the short tail through full wheel haunches to the rounded nose. The first pass had enough sections along the length, but every panel lit separately. Sharing the normals through the shoulders and rockers made a larger visual difference than adding triangles. The Lab went from 3,080 to 3,448 triangles and held at six calls and six shader programs. [Matched front view](log/model-y-pass2/front-day.jpg) · [Rear view at night](log/model-y-pass2/rear-night.jpg)

The roof check found that the first loft already reached 1.624 m. The photo trace implied a taller car when scaled by length alone, and the roof still fell away too quickly toward the hatch after correcting for that. Moving the roof peak 200 mm aft and lifting the hatch crown by 52 mm filled out the glasshouse without moving the side belt. The Lab and compact meshes kept their triangle counts. [Side profile with calibrated trace](log/model-y-pass2/side-day.jpg)

## 2026-12-20 · Atlanta’s robotaxi has a fastback

The Model Lab's electric minivan became an unmarked 2021 I-PACE fleet crossover. The two bodies are within 6 mm of the same length, but the new roof is 190 mm lower. The roof lidar still stands taller, reaching an estimated 2.02 m. The traced fleet photo made that contrast clear: the roof and cut-off tail account for more of the silhouette than the similar wheelbase suggests. The close mesh dropped from 2,854 to 2,626 triangles and the traffic-ready proxy fits in 376.

![Matched daylight views of the minivan and I-PACE robotaxi](log/robotaxi-ipace/front-day.jpg)

## 2026-12-20 · Cleaner glass and fenders on the I-PACE

The fender behind the front wheel had a dark patch where the upper flank changed shape at the arch. The arch now trims a continuous painted surface, with shared normals along the sides. The door handles stay, and the window surround meets the recessed glass at shared edges. A single B-pillar sits within the surround. The close mesh uses 2,374 triangles, down from 2,626, and still renders with six Lab calls and six shader programs.

![Matched daylight front three-quarter views of the I-PACE cleanup](log/robotaxi-lab-cleanup/front-day.jpg)

## 2026-12-20 · What the side of a pickup hides

The short-bed F-150 is 99 mm longer than the long-bed truck. Giving the XL its own cab fixed the door count, but the side trace still missed the biggest difference in shape. From above, the bumper corners stuck out beyond the drawing. Sweeping the lamp pockets back around the grille made the hood read as a raised centre between two fenders. Eight sections shape the hood and another eight crown the roof. The XLT takes 3,698 triangles up close and 958 at road scale. At 150 m the two trucks are about 71 pixels long, and the dark break between roof and bed still gives away which one has four doors.

[Before and after](log/f150-loft/xlt-orbit-day.jpg) · [XL from three axes](log/f150-loft/xl-fit-day.jpg) · [Reference studies](road-f150.md)

## 2026-12-20 · A shadow on the F-150

The dark patch behind the front wheel looked like a dent in the door. Turning off shadows made it disappear. The culprit was the mirror. Drawing the truck up to the last 72 triangles in the shadow pass keeps the mirror visible without laying that smudge across the paint. The new side panes sit 5 mm inside one continuous seal, and the handles alone mark the doors. [Both cabs at 2×](log/f150-loft/glass.jpg)

## 2026-12-20 · Measuring the strip above the windshield

The roof outline matched the drawing, yet the truck still looked tall above the glass. The front photograph showed why. We had left 152 mm of painted header at the centre. Moving the glass up and back cut that to 62 mm while keeping the crown. A slimmer 329 mm lamp frame and two continuous grille bars bring the corners together. [Compare both trucks by day](log/f150-loft/face-day.jpg) and [at night](log/f150-loft/face-night.jpg).

## 2026-12-20 · The Coca-Cola disc at Five Points

The round sign at Peachtree and Edgewood belongs to the Olympia Building. Its 33 ft disc sits above a separate message board at the west corner. City keeps the 10 m disc and the estimated 6.4 × 2.6 m board from the original model. The disc centre is about 22 m over the sidewalk, with a roughly 8 × 2.7 m span of hand-drawn lettering. The stroke shapes, trim widths, small display and colours are estimates. [Current daylight from Five Points](https://azaleamarket.com/pages/locations) · [Opposite approach from Woodruff Park](https://commons.wikimedia.org/wiki/File:%22Atlanta_from_the_Ashes%22_rises_from_Woodruff_Park_with_Five_Points%27_landmark_Coca-Cola_sign_behind_it.jpg) · [Diameter and LED replacement](https://roughdraftatlanta.com/2019/11/04/iconic-neon-coca-cola-sign-in-downtown-getting-led-upgrade/)

The old neon was brightest at the rim and along its curved red spokes. The cream script glowed over those lines while the messages below showed in amber against black. Recent daylight photography shows the LED replacement retains the red disc and cream script. The full-night reference predates that replacement, so City uses an estimated static phase with 14 stylised sweeps and a few amber marks in place of literal message text. The disc and the office panes fit in the existing night overlay. The same overlay can show a bright rim and dark intervals without another shader or draw. [Full night, Paul Bauke](https://www.roadsidepeek.com/roadusa/southeast/sesign/seneonsign/index7.htm) · [Sunset from near Five Points station](https://commons.wikimedia.org/wiki/File:Coca-Cola_neon_sign_at_the_center_of_downtown_Atlanta_at_Sunset.jpg)

The first full-night render turned the entire message board red. Giving the four illuminated edges their own faces kept the centre black and the amber pixels legible. Across both sides, the sign adds 652 triangles to the existing shell and 720 to the existing night overlay.

[Street at night](log/olympia-coca-cola/street-night.jpg) · [Street in daylight](log/olympia-coca-cola/street-day.jpg) · [150 m orbit in daylight](log/olympia-coca-cola/orbit-day.jpg) · [150 m orbit at night](log/olympia-coca-cola/orbit-night.jpg)

## 2026-12-20 · Straightening the handoff east of King Memorial

At King Memorial, the East Line and the street beside it looked as though
they both changed lanes. The centre stripe on Decatur Street ran right
through the mark. It was the edge of the viaduct over that sightline that
moved. City had joined two track axes about 1.7 m apart across a gap of
roughly 15 m, where the King deck met the clipped ways for Hulsey Yard.
The new join makes the same transition over about 95 m and tapers the
outside deck shoulder over 30 m. At a distance of 150 m, the westbound
08:19 timetable train now approaches on a smooth pair of tracks.

![The King Memorial approach at 150 m with a scheduled train, before and after](log/king-memorial-kink/approach-day.jpg)

## December 20, 2026 · A concrete median that crosses the board edge

East of Boulevard, I-20's opposing ways can drift north or south over the course of an otherwise east–west drive. The former divider used each way's compass label to find the other carriageway. When two labels agreed, the concrete stopped even though the road carried on.

The divider now pairs facing lane edges within 12 m and uses their actual travel directions. The 84 cm concrete section stays in the road deck draw and crosses area edges on the same world-space alignment. The same geometry test finds a break when a neighboring area starts with a missing face. Two Sweet Auburn approaches turned out to need a ground seat between their staggered deck toes. That brought the two-tier audit to zero missing metres. At Grant Park we checked the concrete beside the pier in daylight and at full night from 150 m. [Grant Park day](log/2026-12-20-freeway-median/grant-park-440-day.jpg) · [Grant Park night](log/2026-12-20-freeway-median/grant-park-440-night.jpg)

## 2026-12-20 · Electric cars in the City fleet

City High now draws a 288-triangle R2-like SUV and the 376-triangle I-PACE robotaxi from the Model Lab. Even one visible car can take an entire draw, so the renderer first checks which generic batches it can retire in the same view. Two savings can pay for both variants. A fully replaced batch can free a draw on its own, which lets the robotaxi show up in close views where folding a distant hatch or van is unavailable. [Downtown daylight comparison](log/electric-traffic/downtown-day.jpg) · [Midtown night comparison](log/electric-traffic/midtown-night.jpg)

### 2026-12-20 · A crossover from three directions

At 150 metres up, the whole car spans about 58 pixels in a 697-pixel-high frame. The most useful line turned out to be the strip of paint between the dark roof and the rear wheels. Narrowing the roof toward the hatch made the shoulders read even at that scale. The side drawing had another surprise. Scaled to a 4.790 m body, it implied a 3.01 m wheelbase. The wheels follow the published 2.890 m instead. The new Lab study uses 3,826 triangles and the same six draw calls as its predecessor.

[Front comparison](log/model-y-premium/front-day.jpg) · [Plan trace](log/model-y-premium/plan-day.jpg) · [At 150 m](log/model-y-premium/city-day.jpg)

At street level the lamps wrap around the nose and tail. Seen straight down, those faces almost disappear. Turning just the corners upward brought back a few pixels of white and red. At the same scale, two pixels of silver along each roof rail separate the glass from the side windows. The candidate still costs 400 triangles. The [side overlay](log/model-y-premium/fit-side-day.jpg) now registers both arches to the published axles.

[150 m by day](log/model-y-premium/fit-city-day.png) · [150 m at night beside the sedan](log/model-y-premium/fit-city-night.png)

### 2026-12-20 · Where the hood ends

The front light strip used to sit on a rounded bumper. Ending the hood at the strip let the two surfaces catch light at different angles. The tips now sweep 340 mm back toward the wheels. The dark smudge under the mirror had a different cause. At 2×, switching off shadow reception made it disappear without moving a single vertex. The car still casts a shadow on the ground. The revised Lab mesh landed at 3,998 triangles, two under budget.

[Front and nose trace](log/model-y-premium/nose-front-day.jpg) · [Door and glass at 2×](log/model-y-premium/nose-detail-day.jpg)

### 2026-12-20 · The crease keeps going

The lamp ends about 39 cm before the edge it sits on meets the wheel opening. Ending both at the same point left a small hump in the highlight. Two diagonal cuts through the existing fender panels carried the crease down to the arch without adding triangles. The Lab car stayed at 3,998.

[Front comparison](log/model-y-premium/fender-front-day.jpg) · [Lamp to arch at 2×](log/model-y-premium/fender-arch-day.jpg)

### 2026-12-20 · Two lines above the front wheel

A close view separated two curves I had mistaken for one. The short one marks where the bumper attaches. The shoulder passes above it and continues under the mirror. Raising each fender crown 52 mm above the hood centre made the long curve visible in the light without drawing a seam. The side photograph also suggested moving both wheels forward 142 mm while holding the 2.890 m wheelbase. That estimate applies only to the Lab study.

[Hand trace and matched day and night views](log/model-y-premium/shoulder.jpg)

### 2026-12-20 · Closing the gap at the bumper corner

Once the wheel centres matched the side photo, the front still looked long from an angle. Moving each lamp tip 33 mm outboard and 62 mm back reduced the fore-and-aft gap to the wheel opening from 107 to 45 mm. The intake and lower lip had merged into one black shape. Two unlit slats catch enough daylight to separate them. Sharing the last fender section with the arch lip brought the whole car down to 3,966 triangles.

[Full car by day and night](log/model-y-premium/corner-front.jpg) · [Close view and hand trace](log/model-y-premium/shoulder.jpg)

### 2026-12-20 · The space above the tyre

The wheels looked small, yet the first tyres were 738 mm tall. The factory 255/45R19 size works out to 712.1 mm. Reducing the gap above the tread from 50 to 20 mm let the smaller tyres fill the arches. The lower lip also moved up 53 mm and back 109 mm. From 150 m overhead, turning the corner lenses upward brought out both pairs of lights without spending another triangle.

[Side by day and night](log/model-y-premium/chin-side.jpg) · [400-triangle candidate beside a sedan](log/model-y-premium/chin-city.png)

## 2026-12-20 · The test passed before its worker could read the reply

The landmark footprint audit checked every board at both quality tiers. In 13 CI runs with a worker RPC error, it spent 60.44 to 74.78 seconds in one synchronous test. A local trace showed the main process reply in the same logged millisecond and the fork handle it 16.30 seconds later, after the expired timer. Yielding before each board build brought the longest sampled gap down from 16.75 seconds to 3.52 seconds while preserving the full audit. [Investigation and CI runs](handoffs/ci-flake-2.md)

## 2026-12-20 · A short cab for the work truck

The fleet's work pickup used to share its cab with the crew truck. The real short cab and long bed now show up on the road using the compact 2027 bodies from the Lab. The XLT has 994 triangles and the XL has 986. About one in four seeded pickups can use the work body. The surprise was what paid for it. When the only visible pickup in a layer is a work truck, the old pickup batch can make way for it. If both trims are visible, a distant whole batch can fold into the SUV batch to make room. [Compare both trims in Downtown daylight](log/f150-city-swap/downtown-day.jpg).

## 2026-12-20 · One SUV batch, two bodies

The crossover from the Lab now takes five in every hundred City High SUV slots. The 2026 Model Y Premium reuses the R2's instanced mesh and the same paint, placement and lamp buffers. Either silhouette can take the batch. A view that already draws an R2 keeps it. The render planner can swap in the new body only when the existing draw count covers it. At the Midtown daylight camera it adds no calls and draws 32 more triangles. [See the Midtown daylight comparison](log/model-y-city/midtown-day.jpg).

**2026-12-20 — Christmas lights across Midtown.** At a 1,580 m orbit, individual eave bulbs are too
small to read, but one warm point on each decorated house still holds up. The 3 existing vertices
of one roof triangle locate the point for the facade shader, so it comes and goes with the season
without extra geometry in the house draw. The Colony Square tree uses the same four tiers and warm
coil as Woodruff Park, at an estimated 12 m cone scale in the courtyard. The view at 220 m revealed
how thoroughly the towers conceal the plaza from some angles, so the matched stills use a steeper
view through the gap. [Wide night](log/xmas-2/wide.jpg) · [Plaza daylight](log/xmas-2/day.jpg) ·
[Plaza night](log/xmas-2/night.jpg)

## 2026-12-20 · A curtain between the hardwoods

In Storza Woods, three bands of coloured bulbs hang from four of the Canopy Walk's winter hardwoods.
The thin cable is clearest in daylight. At night, the overlapping drops make the shape legible with
372 triangles on High and 156 on Low. They share the row's building material, and the High east walk
ended at 426 MiB after garbage collection in all six paired runs. [Night still](log/garden-lights/night.jpg) ·
[Daylight still](log/garden-lights/day.jpg)

The daylight finish uses dark glass on the same bulbs. Their original colours return as City crosses
into night.

## 2026-12-20 · Following the lights out of the woods

The Garden's winter curtains now follow several paths and reach the Great Lawn's margins. High draws 25 spans across the woods and formal garden, with 23 on Low. At the lawn the supports are shorter, so the drops follow the ground clearance while the lawn interior stays open. The added packed vertices and daytime glass copy total 0.179 MiB on High. The High east walk median ended at 426 MiB after GC on both builds. [Storza Woods at night](log/garden-lights-paths/woods-night.jpg) · [Daylight](log/garden-lights-paths/woods-day.jpg)

## 2026-12-21 · Light that holds up from the lawn

At the 350 m orbit over the Great Lawn, brighter bulbs did most of the work. Even at the original strand count, doubling the bulb width let the existing City bloom pick up the coloured bands. Bringing the strands closer together then made the long runs read as curtains. The nighttime draw grew by 588 triangles on High and 156 on Low. In daylight the original dark glass gives the same frame. [Formal Garden night](log/garden-lights-formal/formal-night.jpg) · [Formal Garden day](log/garden-lights-formal/formal-day.jpg)

## 2026-12-21 · Christmas roofs from 1.58 km

The wide Midtown camera frames 137 modeled houses, all using their far roofs. The first pass gave
that camera 35 front-facing points. A roof could have a marker and still lose the light to a tree
or to a patch smaller than a pixel. The new treatment targets 65% of far houses and puts a warm
point on opposing slopes using the roof vertices already in the draw and the existing shader.
Midtown now frames 153 front-facing points, and the pattern holds up
on a 384 × 692 Low phone canvas without bloom. The three paired High east walks measured 446 MiB
median peak on main and 452 MiB with the denser roofs, with both medians at 426 MiB after garbage
collection. [Wide Midtown night](log/xmas-far/01-wide-night.jpg) ·
[Ansley Park on a phone](log/xmas-far/02-phone-night.jpg)

## 2026-12-21: A tap for the Holiday lights card

At the 1,580 m Christmas Eve camera over Colony Square, the Holiday lights
sheet covered the bottom of a 390 × 844 phone view as soon as City loaded.
The half-second card refresh was using the camera target to look for a tree
within 250 m. A shared link could open the sheet even with the clock paused.

City's tap handler now checks vehicles first and projects the remaining tap
onto the terrain height it uses for the orbit. The existing 250 m Colony
Square and 180 m Woodruff Park note radii make the trees easy to tap even
when their lights span only a few pixels. On High and Low, the Christmas
Eve link now opens with the whole scene visible. Touching the roof tree
opens the sheet, and closing it leaves the scene clear until the next tap.
[High night](log/holiday-card-tap/01-high-night.jpg) ·
[Low night](log/holiday-card-tap/02-low-night.jpg) ·
[High daylight](log/holiday-card-tap/03-high-day.jpg)

## 2026-12-21 · The tree above the shopfronts

The light that looked planted in the middle of Colony Square belongs one storey up. The event organizer named the West Retail Roof, and a night photo shows the tree sharing a roofline with the shops below. City now uses the lower roof step, 3.6 m above its model floor, and takes the tree to 15.9 m at the star. From the 1,580 m camera the move is a small shift in the lights. At 170 m, the shape of the narrow roof and the equipment beside it make the placement much clearer. [Wide night](log/colony-tree-roof/01-high-night.jpg) · [Roof close-up](log/colony-tree-roof/03-close-night.jpg)

## 2026-12-21 · The lights beyond the Canopy Walk

The live Christmas Eve camera still showed the three original curtains when
a fresh browser opened it cold. Zoom farther out and the same woods went dark
as the 380 m curtain range gave way. The new night layout links 34 spans on
High and 19 on Low to the mapped hardwoods around the walk. At 600 m and
1.5 km the High view draws 123 coloured points using the facade material the
row already has. The first wide shot made their triangles too easy to see,
so the final points face upward and occupy less screen space. The raw woods
daylight and Formal Garden night comparisons changed zero pixels.
[See the close camera](log/garden-lights-reach/sam.jpg) ·
[See the Garden at 1.5 km](log/garden-lights-reach/far.jpg)

## 2026-12-21: The curtains follow the bridge

The daylight photo of the Canopy Walk shows that the piers lean in from outside
the deck, and the night photos show the hanging lights in layers across the
valley. We used the surveyed deck line to choose the trees and kept 15 of 34
nighttime spans within 25 metres. The rest of the Garden once again has open
views between its trees.

The Formal Garden’s Christmas bulbs were a good starting point, but at 150 metres
their bloom started to join adjacent strands. A smaller bulb kept the brighter
colour and made the spacing visible. High now draws 2,604 triangles along the
walk, down from 3,760, even though the strands are closer together. At 1.5 km the
walk still has 61 coloured points. In the daytime frame from the same close
camera, the dark glass matches pixel for pixel.

[Canopy Walk on Christmas Eve, before and after](log/garden-lights-canopy/sam.jpg)

## 2026-12-21 · The Great Lawn's orbs and cones

A daylight photograph caught the holiday molds before they switched on. The
cones swell just above the grass before tapering, and the spheres range from
small globes to knee-high ones. We put 30 fixtures on the mapped lawn in
front of the Conservatory. From 350 metres they read together as a patch of
holiday colour. At 150 metres the taller forms still separate from the orbs,
even on Low without bloom.

The display adds 1,520 triangles on High and 550 on Low, all in one local draw.
The daylight fixtures use dark glass. With film grain and bloom disabled for the
pixel check, the matched Canopy Walk frames differed by zero pixels.
[Close night](log/garden-lights-decor/close.jpg) ·
[350 metres at night](log/garden-lights-decor/formal.jpg) ·
[350 metres by day](log/garden-lights-decor/day.jpg)

## 2026-12-22 · The road that waited for Brookwood

[Returning to Cherokee Avenue](log/cherokee-s11-return.png) · [Daylight](log/cherokee-s11-day.png) · [Night](log/cherokee-s11-night.png)

At Cherokee Avenue the next stretch of I-20 stayed white while City built neighbourhoods all the way north to Brookwood. On the A16, letting that visible strip ask for colour as soon as the opening appeared moved its request from 33.9 seconds to 6.7. We thought the earlier build had added a hitch. Our stopwatch started when the strip drew, so the old run skipped most of startup. Measured from first colour, all three versions caught the same slow frames. Waiting for a turn between neighbourhoods delayed the first draw from 7.8 seconds to 12.6 without smoothing the opening.

There was still grass across the median on the way back. The painter looked ten metres for the opposite shoulder and the two sides here are farther apart. Matching the concrete divider’s twelve metres just at Cherokee and carrying the divider into the distant strip added 168 triangles to an existing draw. The lane paint still softens in the distance, but the divider now runs through the join.

## 2026-12-22 · The firs on the phone

At 10 p.m. on Christmas Eve the standing fir at the Ansley Park camera had two visible bulbs on the phone. Low had placed twelve bulbs at most over 1.6 turns, so most of the tree disappeared into its silhouette. It now winds the string around the full crown using one triangle per bulb. Within 350 metres of the Ansley Park survey camera the near-house meshes carry 1,901 fir bulbs, up from 90.

The east seams walk added 1.4 MiB of peak geometry and kept the same 35 draws. We expected the fuller trees to show up in Midtown's triangle count, too. They added 332 there, leaving 1,687 below the ceiling. At the close Virginia Highland camera, the roof strings behind the fir line up pixel for pixel while the crown comes into view.

[Ansley Park on the phone](log/low-yard-firs/01-night-phone.jpg) · [Ansley Park on desktop](log/low-yard-firs/02-night-desktop.jpg) · [Virginia Highland on desktop](log/low-yard-firs/03-second-angle.jpg)

## 2026-12-23 · When agreeing heights still leave a seam

At the south end of downtown all 401 survey samples matched. Even 68 bridge
centreline joins passed. Then we checked the corners of the pavement. A footway
at z = −2500 and a service road at z = 700 each had two unmatched corners. The
archive had split the ways, giving the two ends slightly different directions.
Sharing the direction at each meeting point before cutting the deck triangles
closed both gaps. The first offline bake puts today’s board in 60 leaves. It
keeps 1,545 tree crowns whole across their edges.

[The Greenway across two decoded leaves](log/i285-tile-pr1/greenway.png)

## 2026-12-23 · Two ways to send a roof

At Cherokee Avenue the house roofs, walls and crowns in the two eastern rows
took 683,122 bytes as ready triangles. Sending outlines and tree dimensions
instead took 96,408 bytes. The Worker drew the same geometry. In daylight on
High, 0.0242% of the central crop changed between the two encodings.

Moving the camera 195 metres east and coming back made a much bigger difference.
City kept the close row mounted on the return. With the new roofs and sharper
paint, 22.54% of the picture still changed, down from 33.32%. The compact version
also cost one more draw at the first stop. The [three-way comparison](log/i285-tile-pr2/01-cherokee.jpg)
and [return](log/i285-tile-pr2/03-back.jpg) are for visual review. The public map
still uses its original renderer.

### 2026-12-23 · A night shift for the east trees

The pale stretches in the [full-board comparison](log/i285-tile-pr2/12-board.jpg)
followed the route we took to get there. Past 5 km City keeps the east rows it
has seen. Five of eleven had colour after this walk, even in the control.
At [Cherokee after dark](log/i285-tile-pr2/14-night.jpg), the undersides of the
crowns caught light from above. Turning those faces down and shading the existing
vertices kept all 241,352 pack triangles and the same draws. The sharper ground
maps still cost 23.7 MiB on each tier.

## 2026-12-23 · The jobs hiding in a slow frame

On the Studio, a search for bridge columns filled 237 milliseconds of one startup task. Giving the browser a break every few columns improved that profile. On the Galaxy A16 the result disappeared into the variation between loads. We kept that experiment off the release branch.

Four phone traces gave us 174 frame gaps longer than 100 milliseconds. We aligned each one with CPU samples from the moment the city came into colour. The bridge search accounted for only 2.9% of the time in those gaps. Warming up shaders accounted for 15.3%, with much of it spent waiting for uniforms on a program’s first use. Painting the board, finding its edges and laying road and rail strips accounted for another 12.5%. The traces ran warm and recording slowed the phone, so we used them to decide where to look.

The next experiment gave each new material its own turn on Low and let the board builders pause between paint passes, edge scans and groups of 64 stations along a strip. In four cold Studio loads at sixfold CPU slowdown, gaps over 100 milliseconds fell from 16 to seven. The last row took another half second to a second to arrive. Sampling allocations showed about seven GiB passing through the heap during each load on either build, even though only a fraction stayed there.

Cherokee brought the bridge search back into the picture. One new phone trace caught a 333 ms task with 332 ms in a single idle callback. Of its 985 samples, 845 were in bridge placement. We added the search pauses to the other changes. A separate 411 ms gap crossed two tasks and spent about 250 ms in garbage collection. The two pauses looked similar on the phone, but only one had a loop we could break up.

The unexplained 5,610 triangles in the Midtown Christmas check came back. This time we had a draw breakdown. One deck had 8,142 triangles at a distance and 13,752 up close. While Midtown loaded, the camera was clamped 1,827 m from that deck. It jumped to 671 m when the requested row arrived. Between 630 and 770 m the renderer remembers the previous level of detail to prevent flicker. A single frame before the jump was enough to give it a different memory. Delaying just that deck’s first distance check on the stock build reproduced the entire difference. We now check the distance before moving the camera even when the row finishes between frames.

### 2026-12-23 · How dark is a tree at 10:20 pm?

Six crowns at Cherokee averaged just 0.05 out of 255 after the first night
adjustment. City was already darkening the scene. We measured the same six
spots again after crossing the join and coming back, when City kept the near
trees. [The adjusted far trees](log/i285-tile-pr2/14-night.jpg) now average
7.36 beside 7.64 on High and 7.37 beside 7.22 on Low. The 26 daylight rows
kept every pixel.

### 2026-12-23 · The expensive moment is the swap

One old strip can still be drawing while a Worker decodes a replacement.
In the tile experiment, both count until the Worker drains. The Low selection
has 100 MiB and 220 draws to spend. Keeping the same wall vertices and editing
only the index stream lets the camera leave a cell and come back without adding
a draw for every fragment. A test reverses that move across a shared join.

At [3 and 10 km](log/i285-tile-pr3/cuts.jpg) the two Worker counts matched.
The first measurement blamed the east row for a shader compiled while the
row was downloading. Counting only the draws involved cleared that alarm.
A 9.75 MB stale reservation during a camera move recovered on the next cut.

### 2026-12-23 · Sharing the join without waiting for the whole row

Four cuts across the existing board agreed at 1,444 five-metre samples.
Checking height alone misses 53 shared building IDs. The experimental bake
now carries the neighbouring halves and their estimated floors with the edge.
The 24 coarse sections keep their existing footprints and decks and take
ground colours from the same pinned surface.

The first return trip exposed two more joins. S11 and Summerhill North
shared three footprints, S1 and R16 another twelve. Which side loaded
first could change the roofs. Both sides now read one fitted height.
A second surprise was the cost of keeping a decoded JSON estimate on
the books. The two upper levels fit in 1,006,608 bytes of typed arrays.

The [return walk](log/i285-tile-pr4/04-return.jpg) filled both sides of
the closest joins. Across 22 row crops at two qualities, at most 0.11% of
pixels crossed the comparison threshold. The [two High seams](log/i285-tile-pr4/01-joins.jpg)
changed much more, 28.27% and 23.04%. The old view still spent its second
row on a distant section. Keeping the nearer pair cost 18 and 16 draws.

## 2026-12-24 · What fits beside R16

The first four Buckhead samples appeared to cost more than the sum of the
old map and its busiest selection. We replayed the same 22 stops with just
the old map. It reached 344.657 MiB. The samples reached 346.365. The
difference was exactly the four pieces of coloured ground kept beneath
the detail while it loaded.

Keeping separate 16-bit indices and spacing the interior of the backup
ground at 50 m let all 36 pieces fit with 2.171 MiB spare on Low. The rim
still samples every 5 m. High came closest to its ceiling when the camera
crossed diagonally and R16 had yet to leave. Just 0.394 MiB remained.
[The four-way corner](log/i285-tile-pr5a/04-corner-high.jpg) shows what
two sharp slots can cover. [The refusal test](log/i285-tile-pr5a/08-refusal-low.jpg)
shows how little of a neighbourhood the backup can convey at street scale.
The study stays off for visitors.

The neighbours agreed on every height and still drew a line across
GA 400. Both had sampled the paint at the same 5 m interval, skipping
the same lane markings. Keeping the original metre of paint at each
edge [put the stripes back](log/i285-tile-pr5a/09-stripes.jpg). The
older board still uses a darker asphalt at the join.

### 2026-12-24 · Why an empty car park looked like a lawn

The mapped aisles at Lenox were there. The surface between them was
missing. We used each at-grade aisle and a stall depth to infer 61,782 m²
of paving around the mall, leaving the parking decks out of that count.
A separate mask grades the asphalt, so smoothing a diagonal line cannot
change which parts of the ground get lowered. The [matched Lenox
views](log/i285-tile-pr5a/01-lenox-high.jpg) show the change in the private
study. At the old board edge, all six numerical joins passed and one
pale texel still traced the boundary. The archived edge carried an earlier
street colour. That took a rendered comparison to catch.

### 2026-12-24 · Where the lights went

From above [Lenox Square](log/i285-tile-pr5a/01-lenox-high.jpg), the
brightest marks after dark are the windows. The parking lamps are just
pinpricks. Choosing the first dozen lamps in map order put most of them
on a handful of streets. Spreading that same dozen across each 800 m
leaf gave the Low view a better mix. The lamp heads share a warm face
colour with the existing mesh. The bays are quarter-metre marks in the
road paint. We had to paint the crossing lanes last or the stripes ran
straight through them. All of this is inferred scenery in the study.

### 2026-12-24 · Thirty-six waits at the board camera

The phone took almost fourteen seconds to finish painting the wide Buckhead view. Hiding those 36 pieces made the highway disappear. The [comparison](log/i285-tile-pr5a/board-pair.jpg) shows why we kept them. The loader waited three times per piece just to read terrain, buildings and paint. We packed the same bytes together and reserved overlapping work before launch, retaining the one-child limit beside R16.

### 2026-12-24 · A mall the colour of asphalt

The estimate put [Lenox](log/i285-tile-pr5a/01-lenox-high.jpg) just
6.4 m tall. Colouring short buildings like houses gave 70,364 m² of
flat roof the shade of a pitched roof. The study now uses membrane
and gravel greys on flat roofs of at least a hectare. Of 8,267 buildings,
26 qualified and 17 changed colour. Two of those reach past the painted
boundary, so the check follows their whole footprint.

### 2026-12-24 · What stayed after the loading model disappeared

Eleven parts of the opening model stayed in memory after their permanent replacements arrived. Low still draws the little white buildings in the distance, so we kept those triangles and retired the ground and decks beneath them. Two skyline levels also turned out to have exactly the same terrain. Together the changes freed 1,414,482 bytes at the tight Low handover. On High the extra room let another row stay loaded, spending 4,457,760 bytes of the gross saving. The [frame ledger](log/i285-tile-savings/README.md) shows why subtracting asset sizes alone would have overstated the gain.

## 2026-12-24 · Checking the east rows in Safari

The first Safari automation run gave us black screenshots even on a solid red
test page. With the display unlocked and the test page visible, all 56 stops
painted, from Cherokee through eleven east rows to the full board and back.
Safari also embedded a display profile in its screenshots. Comparing the
stored colours gave a peak difference of 3.11% of the central crop. Converting
to sRGB brought the peak to 0.60%. The [paired views](log/i285-tile-pr4/safari.md)
show the same streets and roofs in both browsers at both clocks and tiers.

### 2026-12-24 · A round knob for the camera slider

Safari's white pill was the native tilt slider beside the zoom buttons. Chrome
drew a small circle from the same CSS. The range now gives both engines a 15 px
circle to draw and keeps the full 44 × 48 px target. In the
[day and night Chrome stills](log/safari-zoom-knob/README.md), the knob keeps its
size in both themes. The Studio display was locked, so Sam checked the Safari
render himself: the round knob showed on an iPhone held sideways on 26 December,
running release 77 plus this CSS. Desktop Safari and the exact drag feel were not
checked.

## 2026-12-25 · A camera that stopped too soon

Crossing the north edge quickly hid a failure. When we stopped 300 metres
past it and looked back, a whole neighbourhood stayed green. The detailed
row behind us still occupied 54,958,036 bytes. Its simpler map was already
in memory, hidden under the buildings. Showing that map before unloading
the row let the houses and streets ahead come in. A slow return exposed
another jump. The camera had skipped 800 metres to the next loaded board,
so the study now lets the orbit rest on the visible map during the return.

## 2026-12-24 · Checking the east rows in Safari

The first Safari automation run gave us black screenshots even on a solid red
test page. With the display unlocked and the test page visible, all 56 stops
painted, from Cherokee through eleven east rows to the full board and back.
Safari also embedded a display profile in its screenshots. Comparing the
stored colours gave a peak difference of 3.11% of the central crop. Converting
to sRGB brought the peak to 0.60%. The [paired views](log/i285-tile-pr4/safari.md)
show the same streets and roofs in both browsers at both clocks and tiers.

## 2026-12-26 · The map beyond the last tree

Looking north from the last row, as much as 50.73% of the frame showed bare
parent ground. The [comparison](log/i285-tile-e/README.md) uses the little
maps we already draw at board scale. A two-leaf limit left visible gaps
in 84 of 2048 Low views. Using the measured cost once the row mounted
cleared all 84. An early experiment painted the view correctly, then went
blank again 200 ms later. Another row threw away both maps while trying
to make room for itself, then failed to fit anyway. We kept the original
all-or-nothing check when adding the new eviction order. The study stays off.

### 2026-12-26 · Between the stills

A sweep of 6400 settled views missed a motion problem. A 10 m step could
throw away exactly the same maps the next frame needed. The scripted study
now keeps visible painted ground and reuses a complete matching sharp set.
Each pan records when a patch appears, disappears or changes detail, so
the final still cannot hide the cost of getting there.

### 2026-12-26 · The wrong side of the seam

The tile study could stop a camera 800 m east of its destination. The target had been clamped to the last mounted row, so the loader treated that very row as home. Holding it left too little room to build the requested ground. Remembering the destination until the requested row mounts lets the eastern houses hand over to their painted backing. In the two-tier browser check, 1,537 sampled frames across the east starts kept at least one form of the eastern row. A fresh camera link already worked in the earlier Low check. The revealing test was to load the eastern view first and then jump.

## 2026-12-24 · Christmas sails on 1180 Peachtree

The two glass sails on top of 1180 Peachtree now glow for Christmas, one red
and one green. They follow the holiday lights: 27 November to 6 January, at
night only, and the glass is plain by day. The colours are invented, like the
rest of the decorations.

The first red came out pink. The sail's own light was red, but the glass was
still picking up the blue of the night sky, so the glass is tinted as well. The
white steel behind it drops to 30% so it stops washing out the colour. Each
sail was already its own mesh, so there is no extra draw and no new shader.

![1180 Peachtree's red and green sails at 9 pm on Christmas Eve](log/1180-christmas/night.jpg)

## 2026-12-24 · The first frame of Christmas

Of the 720 frames in [Christmas Eve in Atlanta](videos/README.md), the one we had to fix after the film was finished was the very first. The opening fade gave us a black thumbnail when we shared it. Now the tree in Ansley Park is lit from frame one. The two-second fade at the end stays.

The longest shot lasts eight seconds. In the snow beneath the passenger train, a freight headlight moves the other way. [The crossing](log/christmas-eve/crossing.jpg) is staged for the film.

### 2026-12-24 · A fork with two rulers

In the [rail kit study](log/rail-kit-k1/paths.jpg), the first 200 timetable metres cover 205 metres of track. The branch determines which timetable marks we see on that same trunk. A reverse short turn caught an assumption in the test itself. Its second span is 95 metres long, while a train arriving from either branch has 110 metres there. The study now measures car positions along the track and keeps only the outer cut planes when rows connect. City still uses its existing routes.

The [day](log/rail-kit-k1/armour.jpg) and [night](log/rail-kit-k1/night.jpg) trains pass Armour at the same second of the minute, at 14:07:48 and 22:17:48. Pausing the timetable still let the film grain move. We pinned the animation timestamp too, refreshed shadows and repeated noisy views in a fixed build order. The [controls](log/rail-kit-k1/controls.json) compare all 576,000 pixels per frame. Even the winter close-up's extra shader program was already there before the kit.

### 2026-12-24 · A road through the railway embankment

The train crossed the first [median study](log/rail-kit-k2/approach-day.jpg) perfectly. A pickup driving underneath it would have hit a wall of ballast. The bridge detector looked for a span within 60 cm of a rail, and the new span ran down the middle, 2.4 m from either track. Giving the two tracks the same abutments opened the [road under the deck](log/rail-kit-k2/below-day.jpg). The test now looks through the mesh at car height and again a centimetre below the required clearance.

The 12 m ramp also sits 80 cm above the surrounding ground. Measuring from the pavement raises the rails by exactly those 80 cm. Across the [600 m study](log/rail-kit-k2/plan-day.jpg), keeping just the outside face of each parapet saves 648 triangles on Low. Both tiers share one draw for parapets and supports. [At night](log/rail-kit-k2/approach-night.jpg), a single lamp and the train windows mark the crossing. The site and lighting are illustrative. Nothing has moved on the map.

## 2026-12-24 · Christmas ends with the year

Christmas in the city had two end dates. House lights, yard trees, the Woodruff Park tree and 1180 Peachtree's sails ran to January 6, and the Botanical Garden's light curtains to January 10. Now everything shares one window: up on November 27, dark at midnight as January 1 begins. New Year's Eve is the last lit night, and 1180 goes back to its white sails without anyone touching it.

### 2026-12-24 · From 33 triangles per metre to three

On the [600 m crossing](log/rail-kit-k2b/150-day.jpg), the Low track had 19,808 triangles. The sleepers were still separate faces even where a whole metre spans only a few pixels. Blending them into the ballast colour let the rails and deck run in longer strips. The new mesh stops each strip at a grade change, a girder break or a tight bend. Even with the ends of the girders closed, the crossing now takes 1,744 triangles.

[At 900 m](log/rail-kit-k2b/900-night.jpg) the same buffers draw 808 triangles including the parapets and a lit lamp. Drawing less saves no storage by itself. When the old north edge loads, just 179,368 bytes remain above the two-megabyte reserve. The [strip estimate](../web/scripts/rail-kit/low-budget.md) only works if the new and old areas hand over their detailed track in stages.

### 2026-12-24 · Two switches at Canterbury

The Red and Gold lines share track beyond Lindbergh. The [fork in plan](log/rail-kit-k3/plan-day.jpg) shows two switch points staggered by about 22.5 m. Where a wheel can take either route, drawing two complete tracks would put one sleeper on top of another. Cutting the strips wherever their edges change order gives the [crossing](log/rail-kit-k3/frog-day.jpg) a single running surface. In the Models lab, both switches together cost 972 triangles on High. Low keeps all 120 triangles of steel and uses another 16 for ballast. The two mapped 400 Line branches have bridge tags. The height of the North Line here is still open.

### 2026-12-24 · A station in section

A platform can look right from above while a train door opens over a gap. The new [boarding view](log/rail-kit-k5/doors-day.jpg) starts with the CQ400 floor, 1.12 m above the rail, and the 13 cm side gap used at Georgia State. The tests check all 24 doors on an eight-car train in both directions. At the [covered station](log/rail-kit-k5/covered-day.jpg), a flight of 27 steps climbs from the island through an opening in the deck to the small entrance above. The whole Low section, tracks included, takes 1,182 triangles in one draw. The [open cut](log/rail-kit-k5/cut-day.jpg) costs nearly as much because it has two canopies.

### 2026-12-24 · Two lidar blocks under Peachtree

The cloud that measured I-20 returned zero points in a 50 m box on Peachtree. The adjoining block returned 2,802 bridge points with a median of 303.05 m. Following the pavement between portals puts GA 400 roughly ten metres below. We tracked 160 crossing pairs and kept a reason for each inferred height.

A second surprise came from the underside of a bridge. Removing it could change the silhouette even from above. Keeping nearby faces through a replay of the R16 handover brought twelve paired views to zero changed pixels. The [road study](log/ga400-register/README.md) still holds both index choices in memory.

### 2026-12-24 · Two walks into Buckhead

From above, the [north entrance](log/rail-kit-buckhead/north-day.jpg) looks like one bridge across GA 400. In the model each arm meets its own landing. Dropping one landing by 70 cm exposed a 6 cm lip where the flat hall deck overlapped the sloping walk. The deck now ends at the hall wall, and the window posts stay vertical on both approaches. The [platform view](log/rail-kit-buckhead/platform-night.jpg) shows the paired lamps after dark. Low uses 1,266 triangles by day and 1,780 with the night fittings. The station stays in the Models lab while the highway section takes shape.

### 2026-12-24 · The extra track at Lindbergh

The [third track](log/rail-kit-lindbergh/pocket-day.jpg) bends between two running lines south of [Lindbergh Center](log/rail-kit-lindbergh/hall-day.jpg). All four connectors are shorter than the kit’s 112 m turnout exit, so the rails follow the mapped bends and share a single top surface through the crossings. The addition costs 1,048 Low triangles. The bigger surprise was in the timetable. Fourteen weekday Red arrivals pair with departures nine minutes later. The first arrival, at 21:07, has no matching departure. On December 24 every Red call runs through. The track is in the Models lab. Any future animation of the reversing move will be inferred.

### 2026-12-24 · Looking for Lenox

The profile describes an at-grade station, but the [cutaway](log/rail-kit-lenox/cut-day.jpg) follows the mapped tracks into a tunnel beneath the development. Most of the detail went into the [entrance](log/rail-kit-lenox/hall-day.jpg). At street level the short concrete canopy frames a much taller ribbed vault. Each entrance drops from 1,704 triangles to 636 on Low. The second vault repeats the first as an estimate. The completed station’s night lighting remains uncertain.

### 2026-12-24 · Four rails become eight

At [Canterbury Junction](log/rail-kit-canterbury/bend-day.jpg) the switches are staggered by about 22.5 metres. Follow both pairs through the bend and the two outer tracks run on [separate spans](log/rail-kit-canterbury/span-day.jpg). The records leave the center tracks’ height unresolved. A removable block supports those rails in the Models lab until we can place them. The switches and their approaches cost 1,186 triangles on Low, including 540 for the piers.

### 2026-12-24 · A lane across a gap

At the [I-20 lane gain](log/road-kit-rules/README.md), a probe could see the next lane three metres before the slabs met. That was enough to stop the parapet. Checking both ends of each section brought those three metres back. Sweet Auburn showed us where to stop applying that rule. Several roads there share one fitted viaduct, and putting a barrier between them would block the road.

## 2026-12-25 · When the east side went white

A single failed download left the eastern third of a phone view in white relief. The camera had arrived and the buildings were there, but the loader remembered the error as long as the row stayed in sight. We reproduced it by returning HTTP 503 once for the first eastern strip. The [old view](log/east-far-retry/failed.jpg) was still missing its roads after 30 seconds. In the [same view with a retry](log/east-far-retry/recovered.jpg), the roads and colour returned without another camera move. The row gets up to three retry rounds (six extra requests if both files fail), and a successful half of the download no longer needs to be fetched again.

## 2026-12-26 · Waiting for colour at the board edge

The strip study could leave a camera bound for x 1000 at x 1800 for more than 95 seconds after one lost file. At the requested target the failed eastern row was outside the phone view. We now let the camera cross on plain backing after the first failed retry. Looking closer to the edge at x 1700 showed why the next retry still matters. The road colour returned four seconds later without another move.

## 2026-12-25 · Letting the camera cross the join

The strip study used to send a new destination only from the test camera. Following a train turned up a different problem. A minute of movement can supply 3,000 positions while the same ground stays in view. Restarting the download at every position could leave that ground waiting for the train to stop. In the simulated trip through one selection, City now asks once and keeps checking what else has come into view. At the old edge a drag waits for ground and discards its excess travel. A [direct link to Lenox](log/i285-live-camera/lenox.jpg) does remember where to land. The strip remains off in ordinary builds.

## 2026-12-25 · The train that held the previous row

A train travelling 1,100 m in one minute spent 16 seconds waiting for sharp ground. It had crossed the board edge, but the 600 m margin that anticipates a train approaching a row also kept that row behind the train. The study now hands the row to its distant version when the target has crossed and the backing is ready. The first replay published the nearest child in 148 ms. A pinch revealed a second problem. Two frames showed only plain ground as the overview gave way to detail. The study now brings in the same temporary ground used during a drag before removing the old meshes.

### 2026-12-25 · Counting the ground under a moving camera

One check of the visible ground near the Buckhead join allocated about 4.11 MB. It projected every ground grid, even if the camera could see only one corner of one leaf. The strip study now rejects whole grids outside the view and stops at the first visible triangle when checking which leaves are present. A warmed refresh with a small camera shift and the same leaves measured 420–456 bytes including 80 bytes of measurement overhead. A separate timing pass lets us check the camera without measuring the cost of proving its coverage on every frame.

### 2026-12-25 · The tracks that never went down

Sam remembered the two middle tracks at Canterbury Junction dipping under the outer pair. The lidar shows the outer Red tracks climbing about 10 metres while the Gold pair keeps rising gently between them. By the [crossing](log/canterbury-split/1-crossing.jpg) the gap from one bed to the other is about 7 metres, so it does look like Gold goes under. A test runs a train along all four tracks and measures the space over its roof. With our deepest City girder, a Gold train touches the bridge. The shallower lab girder leaves 1.1 metres. The survey also caught the tops of the beams that tie the two bridges together. The model grew from 1,186 to 1,982 triangles on Low and now shows the whole crossing.

## 2026-12-26 · Nine red builds, one busy server

One pull request failed CI nine times in a row, and none of the failures came from its code. Seven runs stopped at the federal crossing inventory, with six 503s and one 500. The other two got past it and hit a 503 on the hourly traffic counts from the same server. Each download had a single attempt, so one bad answer ended a build that makes dozens of requests. They now get six, spread over about two minutes, and a build that still fails names the URL and the last error.

## 2026-12-26 · The download that never failed

City already knew what to do when a neighborhood failed to load: say so and offer Retry. But a file that stops halfway doesn't fail. It just never finishes, so the neighborhood stayed white with no notice. Now 30 seconds without a byte counts as a failure, and a slow file that keeps arriving has no limit. In Chrome, with one file cut off at the halfway mark, the notice appeared at 29.9 seconds and Retry loaded the section. The surprise was a second file. Every section shares one read of the neighborhood outlines, so a single stall there could have held up all of them.

![A stalled file before, after, and after Retry](log/section-deadline/01-stall-before-after.jpg)

## 2026-12-26 · Eight seconds of train for a text message

A train takes about 30 seconds to pass the ATL sign, and a preview clip has to stay near 8. So the clip starts with the train halfway round the bend, plays on, fades out, comes back a few seconds earlier and ends where it began. The first cut dissolved between the two moments and showed a second, see-through train, which is why the whole picture now fades. The file is 2.70 MB and only the main link points to it. Serving it brought a surprise: Cloudflare's static files ignore byte-range requests and send the whole file with a 200, and video players on Apple devices are known for asking in ranges.

## 2026-12-26 · Trees that lose their leaves slowly

City's bare trees looked like shrubs on stilts, and spring arrived overnight. A tree went from bare to a third of its leaves in one day, and the widest step was 13 metres. Bare trees now stand on a clear trunk with limbs that taper to a point, and no tree changes its height or width by more than 15% in a day. The tallest tenth become large old trees in winter. Their heights are our estimate, because the canopy map reads tall crowns short. Summer didn't move: on five days from April to November, all 14,567 broadleaves on the 12 boards compared match the old ones bit for bit.

The first check of that 15% missed half the city. It measured 12 boards, called them all the trees, and reported 14.3%. A reviewer found a crown in Summerhill that widened 15.3% in one day, because its leaves and its blossom opened together. A test now builds all 25 boards and measures 35,009 trees. The most any of them changes is 14.7%.

The other surprise was memory. The heaviest view on High already peaked at exactly its 460 MB limit, so the study's extra 2 to 3 MB would have failed. City was storing a limb matrix for every tree all year. Working them out when the season changes took the peak to 459 MB.

![Ansley Park and Sherwood Forest on 4 January, before and after](log/trees-winter/january.jpg)

## 2026-12-26 · The camera arrived without its streets

From Midtown, the [empty field](log/strip-camera/low-control-2200.jpg) in our Buckhead study takes just two [painted patches](log/strip-camera/low-main-2200.jpg) to fill. Four would put us 446,189 bytes over budget while the last row of Midtown is being built. On the way back from Buckhead we found a surprise. The camera landed exactly where we asked, and a minute later we were still looking at the distant version of Midtown. The loader had checked where the camera was a frame ago and skipped the request. It now checks the destination before deciding to skip. The study stays off on the public site.

## 2026-12-27 · The pauses that slowed it down

When you drag back to Peachtree Hills on a phone, the city could freeze for a sixth of a second. The browser clears old memory in small steps while we build, and a frame can only end where our code pauses. One long stretch without a pause had collected 27 of those steps. So we added pauses. On the Studio, stretches that use over 1 MB fell from 140 to 18, and all 1,523 meshes we could compare across both quality settings came out identical.

The surprise was that the first version made the neighborhood come back 0.6 seconds later. The work hadn't grown much. Frames used to run a little past their time limit, and that overrun had been free speed. We got it back by asking each ground vertex for its height once instead of every time a triangle touched it. The wait is now 8.1 seconds, against 8.3 before. The phone still has to confirm the freeze is gone.

## 2026-12-27 · Where the bridge meets the street

[Buckhead's bridge](log/station-fixtures/buckhead-bridge.jpg) used to end on two small slabs above the highway. In the rail lab, you can now trace both landings out to a sidewalk. At [Lenox](log/station-fixtures/lenox-west.jpg) the cover carries on around the corner, and at [Lindbergh](log/station-fixtures/lindbergh-nx.jpg) the sides of the cut step down past the switches.

The expensive part of [Armour Yard](log/station-fixtures/armour-fleet.jpg) turned out to be standing still. Two switches, three sidings, stops and lights take 928 triangles at night on Low. Two parked six-car trains take 28,048. Each car shares its shape with its neighbours, but the renderer still has to draw all twelve. That is more calls than we have left at the busiest view. These are isolated studies. The [cost sheet](handoffs/station-fixtures.md) keeps the trains separate from the track.

## 2026-12-27 · The shoulder that disappeared at Atlanta Financial Center

[GA 400 at 150 m, before and after](log/ga400-first/high-day.webp) · [Full night](log/ga400-first/high-night.webp) · [Cameras and costs](log/ga400-first/README.md)

On the first pass, grass ate a wedge of pavement at the south portal even though the centre of the road was clear. The bank rose 8.9 cm above a sampled shoulder. Grading the formation before the road kit sampled its ends kept both three-lane roads continuous under Peachtree and through the four staggered road and rail openings. Counting the full 1.8 m shoulders cut the estimated wall margins to 66 and 74 cm.

At I-85 the upper ramp has 17.09 m over the motorway and just 7.67 m over the ramp beside it. Indexing identical vertices saved 656,136 bytes across the two Low road meshes and changed no pixels in 16 comparisons. Keeping both complete windows still put the archived Low R16 construction peak 2,500,355 bytes over the usable allowance. The experiment stops here, offline.

### 2026-12-27 · One frame before the GA 400 turn

The first camera cut showed bare parent ground across 40% of the strip even though the coloured cover was ready. Publishing it before asking the camera to move took that to zero. Across the [round trip](log/ga400-overlap/jump-high.webp) the smallest Low margin was only 507,002 bytes. [Batching both windows](log/ga400-overlap/junction-high.webp) cut 15 draws to two, but the byte budget depended on releasing detail before R16 construction. Even with the road gone the ledger refused near S1 beside R16. Its distant view carried the crossing. [Offline measurements and limits](handoffs/ga400-overlap.md).

## 2026-12-27 · Sovereign’s two rooflines

The street at 3344 Peachtree sits around 305 metres above sea level. The highest point-cloud returns sit at 499 metres, leaving about 194 metres of tower. We had started with 203 metres from a skyline list. The lower roof returns, about 104 metres up, trace the curve of the office shoulder. They leave a terrace outside the smaller residential tower.

From Peachtree, the skirt lifts enough to expose the lobby and the columns under it. From above, the open terrace and the rounded bands of balconies explain why the building looks like two towers pushed together. The highest bands stay dark in the night references, even when rooms below are lit. Matching the Buckhead Grand photograph showed another balcony stack in a recess on the northwest side. Nineteen dark slab noses now run across that slot, with a few lit rooms behind them. The next comparison showed that the main glass front continues through the office floors. Only the smaller wing ends at the roof garden. The study uses 4,628 triangles on Low and 7,062 on High, with two draws per tier before shadows.

[3344 Peachtree, massing and model by daylight and at night](log/sovereign/01.webp)

## 2026-12-27 · Light inside the diagonal

At Peachtree and Piedmont, the point cloud rises almost 148 metres to the top of Terminus 100. The mapped height is 110 metres, close to the body of the building before the lantern starts. In the lighting designer's dusk photographs, the warm line runs from the crown down the glass. Different fixtures keep the line as even as the mechanical screen at the top.

The three-tower study fits in two draw calls. It takes 5,842 triangles on Low and 9,182 on High. Matching the street photograph revealed which of the two glass faces leans into the lantern. The upright side stays dark between lit offices, and its triangular edge follows a pale frame that starts about 68 metres up the tower. An inset flat-roofed box interrupts the light below the crown. At 10 Terminus Place, the point cloud put most of the mapped outline at 41 metres above the sidewalk. The actual condominium tower takes up the west half of that footprint, leaving a broad garage roof with a much smaller pool and pavilion.

[Terminus, massing and model by daylight and at night](log/terminus/01.webp)

## 2026-12-27 · A late tile can still cost memory

A request can time out while a sibling is still decoding. Returning its budget immediately would let the next view spend the same bytes twice. The private strip reader now stops publication at the deadline and holds the reservation until the last sibling drains. In a standalone Chrome check, 36 parent meshes and 71 overview meshes came back down to zero geometries on disposal at both tiers. The public build stays off.

The first instrumented Studio return asked for R16 immediately. It got a refusal, reserved space 213 ms later and spent 2.45 of its 3.05 seconds building the row. An early jump from the east waited 2.58 seconds just to ask for R16, until Brookwood Station had mounted. The phone still needs its own phase recording.

### 27 December 2026 · The first frame after Back

A jump back from Buckhead used to expose nearly 40% bare ground for three frames. A camera observer running on the next frame was already late. The private City build now puts down all 36 painted leaves before handing over the camera. The southern six keep 5 m seams and sample ground every 10 m inside. That extra resolution cost 1,925,208 bytes and 71,304 triangles in the selection ledger. Seven touch drags, Face north and two browser Back actions returned to the same spot with zero bare ground in 3,002 Studio samples. The public switch stays off. [North from the join](log/port-camera/low-2200.webp) · [Closer](log/port-camera/low-800.webp)

### 27 December 2026 · The shadow had lane markings

[![The old dashed line under GA 400 and the same crossing with the ink removed](log/ga400-proof/span.webp)](log/ga400-proof/README.md)

The dark stripe beneath the bridge looked like a shadow until we spotted the dashes. Our ground painter skipped raised roads when smoothing the terrain, then painted them anyway. Folding one northbound approach into the two existing terrain tiles let us repaint the crossing without losing the roads underneath.

The first landing ran 60 metres and ended beside a painted ramp. Moving it back to 42 metres gave us a clear stretch where the two shoulders and both lanes meet the paint on one grid row. All five height checks there matched to the millimetre. Zooming out posed a different problem. The coarsest ground has no road texture, so we split its triangles along the road edges. The new strip of colour cost 440 extra triangles across the two tiles and no extra draw calls.

## 2026-12-27 · Roads between the vertices

[Inside Buckhead](log/strip-paint/low-day-inside.webp) · [While the detailed ground loads](log/strip-paint/low-day-landing.webp) · [At the join](log/strip-paint/low-day-edge.webp)

Painting the road colour onto terrain vertices made close lanes turn into a honeycomb. In the private strip build we put the street map back on the ground as a texture. The surprise was that we could remove 71,304 triangles at the same time. The coarse ground already had every one of the 3,720 boundary samples on the six southern cells. A shared sheet now covers all 36 cells while the nearest maps load. A trip through Models, Map and browser Back kept ground under every projected cell across 3,026 sampled frames. The first landing is still softer than the street view. The public switch stays off.

### 27 December 2026 · A view that stopped asking

At rest in Buckhead, an interrupted return could leave only the coarse ground. The attempt to make room for R16 had cancelled the detail reader. The observer saw the same camera and correctly stayed silent. Repeating its latest eligible move after a failed build or refusal brings back detail without another drag. [The join at night](log/strip-guard/low-night-join.webp) also settled a lighting question. The zero in the ground shader controls 2 m contour lines. Scene lights already darken both sides. The separate High walk still exceeded 460 MiB in four runs, even though R16 had left at least 13 seconds before the peak.

### 27 December 2026 · When to let the next row in

[From Buckhead into the east rows](log/strip-parity/high-day-out.webp), the same road could be sharp a full nine seconds earlier than on the ordinary High walk. The strip used a two-row seam rule meant for Low. High now consults the existing east policy on those rows, including the permission check when the backing takes over. Across 1,694 sampled frames out and back, every projected strip leaf had ground. The separate heap test measures whether the timing matters.

## 2026-12-27 · Fifteen uprights at Terminus

The daylight photograph shows fifteen broad pale fins across Terminus 100. Our first glass wall drew attention to every floor joint, turning the tower into a grid. We carried all fifteen fins from the lobby to the diagonal and let the glass between them span several floors. Each warm office light still fits in one storey.

The surprise was how much the fin width mattered from 1,600 metres away. At 90 centimetres the pale strips caught and lost pixels together as the camera moved. At 1.15 metres the stripes held steadier. The three-tower study now uses 5,794 triangles on Low and 8,750 on High, saving 48 and 432 respectively, with two draws on both tiers.

[Terminus 100 before and after at 540 m, daylight and full night](log/terminus-fins/01-540m.webp)

## 2026-12-27 · A road that appeared only on the way home

Two hundred metres into Buckhead the [winter view](log/strip-band/1000-day.webp) showed blurry dots instead of houses. Waiting did nothing. Go another 201 metres and come back, and the same spot had a road, houses and trees. An old 300 m exclusion still blocked detail on entry. Crossing its boundary did not always change which tile the camera wanted, so the next request could come another 100 m later. We removed that second check. The camera already waits for the heavy Midtown row to leave. On both tiers, crossing 20 m into the strip brought in detail and wobbling around that line kept it there until we reached the join again.

### 27 December 2026 · Rain at the edge of Brookwood Hills

At the north edge of R16, rain fell on both sides but only the southern grass got darker. [Looking down through a gap in the trees](log/wet-far/ground.webp), the northern grass was 52% brighter on Low at 540 metres. Giving the distant ground, buildings and incoming tiles the same rain response brought that difference down to 1%. In clear weather the ratio stayed at 0.956. [Seen from lower down](log/wet-far/detail-rain.webp), the bigger difference is how many trees stand up when the detailed row arrives.
## 2026-12-27 · Seven ways into the Armour repair shop

From the east, the shop looks like six doors in a single wall. The seventh track goes into a shorter bay set back beside the control tower. OpenStreetMap traces that passage for 73 metres, roughly half the length of the main six. The 2018 lidar puts the top of the roof about 20 metres above the apron, and an old night photograph shows how much of the roofline is glass. The lab keeps all fourteen door thresholds clear. Its Low shell and lights take 1,246 triangles and two draws. The visible approaches account for another 3,922 triangles on Low and 19,948 on High. [Day and night views, photograph links and prices](handoffs/armour-shop.md)

![Armour Yard repair shop from its east approach, in daylight and full night](log/armour-shop/01-east-doors-150m.webp)

## 2026-12-27 · A full-looking yard on two detailed trains

From the buffer ends, the photo is a line of orange stops, silver trains and white floodlights, with the shop behind them. Nine mapped roads now set that view in the lab. Seven trains use 24 triangles per car, enough to preserve the window band and roof line next to two detailed CQ400 sets. They add 1,008 triangles and 54,432 bytes in the track batch. The complete model takes 1.31 MB on Low and 2.37 MB on High, with 15 draws on either tier. The separate Low far form takes 424 kB and assigns 1,296 triangles and 69,984 bytes to all nine sets. The surprise was at the other end of the yard. The old board’s lead reaches the seam about 10 m above the shop apron, so the continuation begins at the fitted railhead and keeps its grade before descending into the fan. [Matched day and night, measurements and source links](handoffs/armour-shop.md)

![The Armour Yard storage fan from the buffer ends, in daylight and full night](log/armour-shop/00-level-b-fan-540m.webp)

On review, four roads could reach the shops from the east but stopped on the west side. Two short surveyed chords, 80 metres together, connect those west approaches to the outer spine. The same yard also stretched beyond the lab's 900 m camera depth. Fitting the depth and shadow volume to the yard brings the lead and the shadows of the outer masts and parked cars into the standalone views. [Front and Top, day and night](log/armour-shop/07-standalone-front-top.webp)
### 2026-12-27 · A downtown opening can wait to ask for Buckhead

The first version of the switch waited for the whole northern cover before showing City. With the new trigger, all 28 [downtown openings](log/strip-opening/open.webp) made zero strip requests. The median paired ready-time difference fell to 8 ms on Low and 4 ms on High. There is a visible trade in the switch-on study. Until the first northern approach, the distant ground uses its olive fallback. On a 10 Mbit/s [drag from Midtown](log/strip-opening/midtown.webp) the camera stayed put even after the cover arrived at 4.31 seconds. Only a fresh drag crossed. The normal build still has the switch off.

## 2026-12-27 · Fewer pauses on the way back

Breaking the work into smaller pieces took the number of steps to rebuild Peachtree Hills from 18,038 to 25,925. The Studio handled that well. On the phone, the neighborhood still took too long to come back. We backed out [the step changes](https://github.com/samsolomon/sim-atlanta/pull/1289) so we can try them one at a time on the phone and see which ones earn their keep. [The pause investigation continues in #1276](https://github.com/samsolomon/sim-atlanta/issues/1276).

[Brookwood Hills after the rebuild](log/revert-1289-brookwood-hills.jpg)

## 2026-12-27 · Why the distant trees looked sparse

The first winter view left us with a puzzle. The streets looked empty even though all 9,829 distant trees were still in the data. We had narrowed the bare crowns to 35% of their summer radius. That left just 12% of the area.

In [Ansley Park in January](log/seasons-far/01-winter.webp), we kept every circle at its mapped width and let the pavement show through a half-transparent wash of warm grey-brown. Two overlapping trees get the same wash as one. The first colour looked olive once the grass showed through. A little more red brought it closer to the branches that appear [as you zoom in](log/seasons-far/03-swap.webp). [Autumn](log/seasons-far/02-seasons.webp) kept the original four colours, right down to which tree paints over its neighbour.
### 2026-12-27 · Where the black thread came from

[Looking north, with ink](log/port-rim/ink.webp) · [Without ink](log/port-rim/plain.webp)

A black line ran through the trees at the edge of Buckhead. Turning off the ink left a sliver of brown. From the side it was the wall of the old board. At one point its coarse ground stood 3.375 metres above the strip. Farther east the strip stood 3.575 metres above the board.

The strip already carried all 901 heights along the 4.5 km edge, even in the view from far away. In the candidate we split one triangle per boundary cell to follow those heights and took out the inside wall. The black line disappeared in rain and clear weather on Low and High. The tree paint still changes abruptly at the edge.

The old wall still has a job while Buckhead loads. On a failed opening we counted 70 and 43 coarse intervals along the two exposed rows. At first, even a successful Retry left those rows unchanged. Now the same two rows switch to 560 and 340 intervals when the cover arrives, without downloading either row again.

## 2026-12-27 · Half a pixel between two seasons

On desktop Safari, changing the season punched a hairline through the ground between two east rows. At four metres per pixel their shared edge fell at 1142½. When we copied the roads back under the trees, Safari left 405 of the 425 pixels on that line transparent.

Now each pair of neighbours shares one integer edge, and the road painter makes each row exactly the size of its slot. [The winter view over the join](log/seasons-far/09-safari-seam.webp) came after switching from summer to winter twice. The gap is gone.

## 2026-12-27 · What survives at six pixels

A train crossing the north edge of Midtown is only six pixels wide at our Low distance switch. The wheels and suspension alone cost 456 triangles per car up close. A pair of dark blocks carries the silhouette at this distance. We kept the curved roof section, the three pairs of doors, lit windows and cab markers. That brings a distant six-car train to 1,308 triangles, down from 14,024. The shared model is ready for a moving trial. These are still comparisons in the through-track study, full above distant.

[Daylight at 920 m](log/p0-distant/day.png) · [Night at 920 m](log/p0-distant/night.png)
## 2026-12-27 · The last orange trees in January

On the experimental Buckhead strip, you could find the old edge of Atlanta by looking for autumn. A road ran north through grey-brown winter trees and came out between orange ones. We had baked the northern trees into the picture of the road.

Keeping 14,196 trees separate made the picture smaller. Even with six bytes for each crown, the overview shrank by 584,917 bytes. We save just the pixels under the circles so the road and roofs can show through when the leaves fall. In a [wooded patch across the join](log/seasons-strip/low-join.webp), the winter brightness difference fell from 18 to 4 levels out of 255 on Low.

[Changing the season while the detailed map loads](log/seasons-strip/swap.webp) shows where the work stops. The far circles turn wintry together. Zoom in and the strip’s three-dimensional trees still come up in autumn colours.

## 2026-12-27 · One train, two owners of the ground

[![A six-car train across the join, before and after](log/p0-track/high-day-west.jpg)](handoffs/p0-track.md)

Half a train can be north of Midtown when the detailed ground under its tail leaves memory. The north line now keeps one continuous path. Only the southern 600 metres of track switch owners. Watch the train from the west and the same six cars stay in order across the line, even when the detailed row returns.

The surprise was one draw. We could fit the track and every car but needed 221 draws on Low, one too many to bring Midtown back. Drawing the bogies and axles together kept their separate poses and got us to 220. The [night view](log/p0-track/low-night-west.jpg) shows the lit windows across all five couplings. This is still a study behind the strip switch.

### 2026-12-27 · A train can disappear one car at a time

[Entering Lindbergh’s eastern tunnel](log/p0-portals/after-high-day-mouth.webp) · [Coming out on the west](log/p0-portals/after-high-south-mouth.webp) · [Garson Drive over three tracks](log/p0-portals/after-low-day-garson.webp)

At 2:04 the front of the six-car train was already underground while the rear was still 40 metres short of the opening. The flat station reservation hid none of it. In the Buckhead study the roofs now start 30 metres apart. A common cut inside both tunnels hides the buried cars and keeps taps and headlight pools off the ground beyond them. Two apparent level crossings turned out to be road decks about six metres above the tracks. Reusing the street bridge kit and ending the visible rails inside the tunnels put all four structures into the same draw for 324 extra triangles. The clock still runs down the full track.
## 2026-12-27 · Six empty squares stopped the camera

The camera stopped 800 metres early on the [approach to Buckhead](log/seasons-strip/low-join.webp). The new trains and the first spring leaves fit in the triangle budget together. The incoming row was short of memory by 774,996 bytes.

We found six empty 96-pixel squares in the sheet under the trees. Packing them out saved 516,096 bytes without taking a pixel from the map. We could recover another 524,288 bytes by letting go of the ground colours under the tree circles. Low now reads the little ground tiles one at a time when the season changes. The old picture stays on screen until the new one is ready. That let the camera travel the last 800 metres with 265,388 bytes to spare.

## 2026-12-27 · The rails stayed exactly where they were

The two sets of tracks [north of Brookwood](log/seasons-railpack/join.webp) held almost as much information about the direction of their surfaces as they did about where the rails went. We tried the same compact colours and normals we use on buildings. On Low those two meshes gave back 4,354,992 bytes across the CPU and GPU. The position arrays stayed identical, down to the last byte.

At [20 metres](log/seasons-railpack/close.webp) we could still follow the steel over each sleeper. The hardest case was a missing file. When the white study model is unavailable, the scene keeps a second set of coloured buildings. Even with those boxes and the first spring leaves, the whole northern row now fits in 50 MiB.

[Garson Drive through a season change](log/seasons-railpack/garson.webp) needed a longer view than we expected. At 1,600 m the sharp ground still covered the map underneath. At 2,400 m we could watch the map itself change from winter to summer and back. The pixel under the centre of the bridge kept the same earth colour in all twelve frames. The road stayed on its deck.

## 2026-12-27 · Lenox Square in the model lab

Lenox Square is now a lab model: 2,935 triangles and 181 KB on Low, 3 draws, plus a 60-triangle far form. The surprise was the lidar. The 2018 block the repo usually reads (B2) has nothing over this site, while the neighbouring B3 block gave 1.6 million returns and every roof height. Rotating the height map 29° into the mall's own frame turned the whole mall into axis-aligned boxes. Stills: [day](log/sonnet-malls/00-lenox-day.webp), [night](log/sonnet-malls/01-lenox-night.webp). Refs #1228.

## 2026-12-27 · Phipps Plaza group in the model lab

The mall, its glass atrium dome, One Phipps Plaza, the Nobu Hotel and the block between are a lab group: 1,978 triangles and 123 KB on Low, 3 draws. The lidar is from 2018, so the mall's roofs are measured and the three newer buildings are estimated from floor counts and an as-built photo. Stills: [day](log/sonnet-malls/10-phipps-day.webp), [night](log/sonnet-malls/11-phipps-night.webp). Refs #1228.
### 2026-12-27 · Three tracks disappeared when we zoomed out

[Low before and after](log/p0-bed/low-pair.png) · [High before and after](log/p0-bed/high-pair.png) · [The gap at street scale](log/p0-bed/low-after-150.webp)

South of Garson Drive, all three beds vanished together at 2,400 metres. Up close they were intact. The distant ground stretched a straight face across a dip in the tracks. Clearing both ends still left the middle above the ballast. The strip now cuts the ground at the deepest point of each dip. Checking every intersection with the 500 bed triangles also caught a second crossing near a tile edge. The closest ground now stays 13 centimetres below the bed.

## 2026-12-27 · Three electric cars reach phones

City Low now draws the robotaxi, the R2-like SUV and the Model Y that High has carried since 20 December. High hides their cost by folding distant batches, but Low draws only sedans, SUVs and box trucks and has nothing to fold. It pays in draws: one more at a matched Downtown camera with a taxi in view, with 16 fewer triangles and the same 81 programs. The first frame counts were useless, swinging from 64 to 171 calls, until the harness waited for streaming to finish and took a median of 30 frames. [Before and after](log/lab-cars/low-electric-street.webp)
## 2026-12-27 · A single branch across the whole neighbourhood

A [winter tree in Ansley Park](log/winter-leader/switch.webp) looked as though its crown floated above its trunk when the camera pulled back past 800 m. Keeping just the upright branch seemed inexpensive at eight triangles. The same branch ran through both the colour pass and the foliage mask on 5,112 trees. That added 81,792 triangles at 850 m, and the other six branches still disappeared in one step. We kept the existing trees. Refs #1332.

## 2026-12-27 · Where a winter crown meets its trunk

[The right column](log/winter-point/00-join.webp) takes the lowest point of the see-through crown down into the top of the trunk. At 850 metres in Ansley Park that covered about 5,900 more pixels in a 1.3 million pixel frame. The triangle count stayed exactly the same. We kept the darker 40% wash at every distance so the crown stays the same when the branches disappear. Refs #1332.

## 2026-12-27 · January lasts until the trees load

At Peachtree Hills the first trees to appear in January were soft brown circles. A moment later the same hillside turned orange as the detailed buildings arrived. [Hold the camera still and watch the three versions side by side](log/seasons-near/00-winter-arrival.webp).

For the study we gave 200 trees on Low and 800 on High the same branches and leaf clumps as the trees south of the join. The surprise was which season cost the most. In January we could see every fork through the faint brown crowns. At leaf-out we were still drawing many of those branches under the first green clumps. On Low the extra triangles rose from 29,604 to 34,532, then fell to 17,368 in summer. The pale solid crowns in the background show where the detailed trees run out.

## 2026-12-27 · Where the branches run out

We tried leaving a [brown circle under each bare trunk](log/seasons-near/01-winter.webp). From 540 metres the circles looked like puddles. Raising a thin wash into the air put the treetops back at the height of their neighbours. A five-sided veil took exactly the ten triangles we got back from the old solid crown.

The biggest trees keep their branches and leaf clumps first. [Looking along the edge in summer and autumn](log/seasons-near/02-edge.webp), the last few are scattered among the smaller trees. On Low we counted 49 detailed trees in one 50-metre band, then 42, then 11. At the crossing the trains and the incoming part of the city used all 220 draws. For a moment the distant treetops had to carry the whole view.

## 2026-12-27 · Giving the biggest trees the last few branches

[The same January stand before and after](log/seasons-near/06-main.webp) made a useful test for a future landmark. We asked for enough triangles to draw one large building and a car, 4,700 in all. The smallest crowns gave up their branches first. On Low that took 23 of the 200 detailed trees. On High it took 16 of 800. Every trunk stayed put.

A model can leave the view and come straight back. We gave each returning tree half a second before it has to surrender its branches again. At [the crossing into R16](log/seasons-near/05-handover.webp) the whole stand changes hands. On the northbound trip the painted trees carried the view alone for 148 milliseconds.

## 2026-12-27 · A short trunk under a wide crown

[Look above the little dark trunk beside the red house](log/seasons-near/07-contact.webp). The winter crown already came down to a point. The trouble was where that point landed. City gives a broad tree extra height in winter and grows the trunk to match. Buckhead’s smaller trees keep their baked trunks. One five-metre tree had more than three metres of daylight above its trunk.

We kept the treetop still and stretched the veil down to meet the wood. In a second view, 32 of 448 bare crowns on Low and 185 of 2,069 on High had gaps. All met their trunks on the next pass, still at ten triangles each.
### 2026-12-27 · Nine cars you can tell apart from the sky

[Today's boxes, the Lab cars and the City-size forms](log/opus-cars/city-forms.webp) · [The off-roader up close](log/opus-cars/offroad-suv-views.webp) · [The first pair](log/opus-cars/pair1-city-low.webp)

Traffic in the City is made of a few boxy shapes. In the Model Lab there are now nine cars traced from side photos: two family SUVs, a full-size one, a hatchback, a sedan, a minivan, a four-door off-roader and two electric hatches. A size made for City traffic takes 356 to 389 triangles, about what today's boxy SUV takes, and roughly a third of its memory. None of them drive in the City yet.

The surprise was how little it takes. From 150 metres the shape of the side windows, a spare wheel on the tailgate or a dark roof lip does most of the work. Grilles and door lines disappear.

The hard part was flat panels. Glass and lamps were laid on the smooth curve of the body, but the body is drawn as flat facets, so in places a pillar dipped a centimetre below the paint. A lamp test we wrote passed on a car whose headlight was half covered, because it counted the black housing in front of the lens as lens. Checking every strip against whatever lies under it found more of these than we had seen by eye.

### 2026-12-28 · The ground under a truck

A truck can have one axle on either side of the cut at Brookwood. When the northern board leaves the map, the old traffic still needs to know the height under each wheel until the replacement routes are ready. Asking that small question kept 53.94 MiB alive on High.

The surprise was in the ground. After the roads, houses and bridges had carved their shapes into the hillside, the finished triangles still carried the instructions for carving them. Those instructions alone held on to 30.08 MiB in a heap snapshot. We let them go when the board leaves and kept the triangles for the wheels. The old height sampler now holds 14.03 MiB at the first east row. The truck sits in the same place.

![Traffic beside the I-85 ramp, before and after on High and Low](log/retired-r16.webp)

### 2026-12-28 · The commonest car was the worst one

[Today's sedan and the new one](log/opus-cars/high-sedan-city.webp) · [Up close](log/opus-cars/midsize-sedan-views.webp)

Four in ten cars on a High street are the same sedan, and it was the plainest model we had: flat sides, a square tail and no doors. The Model Lab has a new one with haunches, door cuts and a boot that kicks up at the edge. It has 2,236 triangles against 1,176, and takes 85.5 KB against 125.2 KB because its numbers are packed smaller.

We had already built its Low form from three-quarter photos. Then a full walk-around of the same car turned up, with a clean side view, and it showed the side glass ending 18 centimetres further forward than we had guessed. High uses the measured line, and Low and its City form were moved to match.

One headlamp cost 156 triangles. The band crossed the corner of the bumper with no point where the corner bends, so it was cut finer and finer to follow it. Moving one point brought the lamp down to 12.

## 28 December 2026 · A stop point beyond the platform

[The Lindbergh cut before and after](log/p0-station/day-cut.webp) · [Night entrance](log/p0-station/night-hall.webp)

As the timetable called Lindbergh Center, a northbound train already had its nose in the tunnel. The four stop points were 116–129 metres north of the platform midpoint. We mapped the platform back onto each route and eased the drawn train into the berth. All six cars now fit when the clock reaches the stop. The timetable gives every Red and Gold train zero seconds of dwell here.

Two folded entrance roofs, the island, the side platform and earth beside both tunnel mouths added 3,028 triangles to the existing track draw. The platform photographs changed the model. Both exposed ends have paired lamps and open sky. At night the lights pick out the track for [a few metres inside the tunnel mouths](log/p0-station/night-portal2.webp). The dark still exposed something the daylight one missed. At 21:47 a southbound shuttle trip ends with the lit cab still in view. The source block departs again nine minutes later. Keeping one train through that gap is [separate work](handoffs/p0-station.md) before the strip opens.

### 2026-12-28 · Nine new cars join the traffic

[Ten cars in one view, before and after](log/opus-cars/city-cars-wide-high-day.webp) · [Before and after by day](log/opus-cars/city-cars-day.webp) · [At night](log/opus-cars/city-cars-night.webp)

The nine shaped cars now drive in the City. On a phone each part of town gets two kinds of sedan and two of SUV, and the picture has slightly fewer triangles than before, because the old sedan was 1,176 triangles and the new one is 356. On High every car is the detailed one, for about 11,000 to 37,000 more triangles in a wide view.

Real American traffic is mostly white, black, grey and silver. We tried that first, and black cars disappeared on our navy roads. So the colours still come from each maker's catalogue, but about four in ten cars are now clearly coloured and about one in twenty is black.

The surprise was silver. The City's afternoon sun lifts it almost to white, so a view with a white, a pearl and two silver sedans looked like four copies of one car. Giving mid grey more of the share fixed that.

## 2026-12-28: vans and trucks from one kit

Three plain vehicles joined the Model Lab: a work van, a 16 ft box truck and a parcel step van. A minivan on the same builder was not approved: its wedge nose and slab sides did not read as the car. The Low forms run 316 to 454 triangles, against 1,176 for the generic City sedan. The surprise: the SUV station builder drew a convincing cargo van from a few side-view rows, but its hatch left the back of the van open until the cabin's rear got its own cap.

![Work van](log/lab-cars/work-van.webp)

### 2026-12-28 · A crossover and a small pickup for the Lab

[Both beside City's older boxy SUV and full-size pickup](log/opus-cars/pair5-city-low.webp) · [Crossover](log/opus-cars/compact-crossover-views.webp) · [Pickup](log/opus-cars/midsize-pickup-views.webp)

Two of the most common shapes on an American road were still missing: a RAV4-size crossover and a Tacoma-size pickup. Both are now in the Model Lab, at 682 and 640 triangles in their Low form. City doesn't draw them yet.

The pickup needed something no other car had, an open bed. The body builder now cuts one where a sedan would have its trunk lid. Our first bed had a gap one centimetre wide, because the floor ran straight while the walls followed the curved sides. A test that slices the truck every two centimetres found it. No picture had shown it.
### 2026-12-28 · The street that disappeared into Lindbergh

[Street view](log/strip-mask/day-side.webp) · [Station after dark](log/strip-mask/night-whole.webp)

Two square metres of contact with the station reservation had erased all 4,154 square metres of Garson City Garage. Across the strip, 37 buildings touched land held for construction. Cutting back the ones mostly outside it brought back 13 buildings and 77,420 square metres of footprint, including both Uptown towers. The laser survey puts their main roofs at the same elevation, 328 metres above sea level.

At the station the street sat five metres too low. Raising it brought the sidewalk back and put a row of triangular teeth through the platform. A five-metre grid triangle reaches almost six metres across this angled wall. We tucked the sloping triangles under the retaining aprons and checked the height under each one. The sidewalks now meet a straight edge and the Low skyline and two largest detail changes together cost 1,471 triangles.

Moving the grid pulled the road paint as much as 3.15 metres toward or away from the plaza. In the [daylight comparison](log/strip-mask/paint-review.webp), watch the width of the blue road where it meets the side street. Moving the paint coordinates with the 356 displaced vertices brought the largest error down to half a metre, the rounding limit of the map stored in whole metres.

## 28 December 2026 · Nine minutes between two trips

[The train waits in the pocket at 21:50](log/p0-turnback/night-hold.webp)

At 21:47 on 8 January, the Red shuttle reaches Lindbergh Center. A train on the same block leaves northbound at 21:56. Fourteen pairs in the staged feed follow that nine-minute pattern. City joins the terminal calls using direction and time and labels the movement inferred. The six cars fit in the 293 m pocket south of the platforms, with about 75 m to spare at each end while the active cab changes. The unmatched 21:07 arrival heads into the mapped bore.

The first replay measured a 32 cm shift even though both poses put the middle of the train at the same berth. The timetable positions each car in metres along its route shape. The pocket measures metres along the drawn rail. Carrying each car's berth position into the movement and easing the spacing onto the rail removed the shift. Refs #1347.

### 2026-12-28 • The buildings behind the camera

Looking north from the Buckhead join, eight distant rows held 72,696 building triangles in the budget. Turning around was only half the test. A building behind us can still cast a shadow ahead. Across 85 camera poses on High we found seven rows with points inside the sun box and none inside the main view. We now test both boxes before skipping a row, keeping its place in a dissolve so it can return in one frame. The spring Low return had 1,398,947 triangles in its frame budget. We still reserve 1,471,643 for work that cannot yield on a turn.

[Looking south at 8 km on Low and High, with and without the extra visibility test](log/strip-masses.webp)
## 28 December 2026 · A streetcar waits between trips

The Saturday streetcar reaches Centennial Olympic Park at 14:14 and the next trip starts at 14:18. For those four minutes the model now keeps all three sections at the platform. At Dobbs Plaza the two trips meet in the same second. At King Memorial the six-car Green train uses the mapped crossover, clears it, changes ends and returns west. The surprising case was King Historic District. Its last two arrivals had no published return from the stop. City now shows an estimated roll beyond the terminus on the yard lead under the Connector.

[Centennial hold with its position marked Inferred](log/endpoints-1354/centennial-hold.webp) · [All four matched clips](handoffs/public-terminals.md)
### 2026-12-28 · Parcel trucks on Peachtree

[High before and after](log/opus-cars/city-vans-wide-high-all.webp) · [Close up by day](log/opus-cars/city-vans-day.webp) · [Close up at night](log/opus-cars/city-vans-night.webp)

City traffic gained a RAV4-size crossover, a cargo van, a parcel step van and a 16 ft box truck. The crossover is now one in six of High's 433 slots. The working vehicles are mostly white, because real ones are.

The longest newcomer caused the oddest problem. A layer decides when to stop drawing distant cars by the length of its longest one. At 8.3 metres, the step van kept far traffic in view for longer and used up draws the electric cars needed. In one test sweep, 19 of 242 electric cars turned into ordinary SUVs. Letting distant SUVs share one body brought that down to 7.

We also learned that a sedan and a hatchback in the same blue look like one car copied twice from above. The paint dealer now treats the two as the same shape when it checks a car's neighbours.
## 28 December 2026 · Four trains in the Armour storage fan

[Storage fan by day](log/strip-armour/high-day-close.webp) · [The same camera at night](log/strip-armour/high-night-close.webp) · [Whole yard and shop at night](log/strip-armour/high-night-wide.webp)

The old board ended halfway through the lead into Armour Yard. The new track takes it through the storage ladder beside the repair shop. Four pairs of CQ400 cars are parked by the buffers and another pair occasionally shunts along the lead. The position, timing and consist on the yard card are illustrative. The Red and Gold timetable trains use their own running tracks.

The first test showed all six seam vertices in the right places. A pass along both rails found that the strips crossed while connecting those vertices. Joining each rail to its own end let the wheelsets cross. The fine ground already cleared the fan, but a 50-metre coarse triangle rose a full metre through its east end. Lowering a few interior coarse support points left 110 mm of clearance and preserved the tile edges. On Low the yard adds 6,142 triangles and 593,442 bytes of resident geometry and shape data. The shop, rail and cars all share the North Line draw.

## 2026-12-28 · The building above the tunnel

![Resurgens Plaza seen from Lenox, before and after](log/resurgens/lenox-high-day.webp)

About two thirds of Resurgens Plaza stands inside the rail reservation on our map. Clearing it for trains erased a 97 m tower. The roof returns from a 2018 laser survey let us put it back above the covered tunnel in the experimental strip. Two lower wings step down to the street. At the platform we kept 926 m² of a neighbouring footprint where the survey showed two distinct roofs. The whole group costs 136 triangles in the skyline and detail batches combined.

At [Lindbergh](log/resurgens/west-95-high-day.webp) we had the opposite problem. The street should run level over the north tunnels. Our excavation carried on for another 110 m, leaving a green mound where the street met the concrete. We stopped the cut behind the wall. A [dark patch between the platforms](log/resurgens/west115-high-day.webp) survived turning off the sun shadow. The ground had been lowered but the lighting still followed the old slope. Matching the surface normals to the track bed took out the patch.

[Survey, cameras and costs](handoffs/resurgens.md) · Refs #1357

## 2026-12-28 · Drawing two pieces of skyline together

![The same Buckhead skyline at 8 km with 35 meshes and 19](log/skyline-wide.webp)

In the experimental strip, the buildings in two neighbouring 800 m squares usually fit into one draw. The awkward part was the buildings that straddle a boundary. One pair stretched to 1,640.7 m. At 25 mm per step our coordinates ran out 2.325 m short, so those neighbours stayed separate.

We could still pair 32 of the 35 occupied squares. Each half keeps its own visibility check. At 8 km the whole strip took 16 fewer calls per frame on both tiers. [At 540 m](log/skyline-pairs.webp), one neighbour was usually out of view already. We saved the same 16 slots in the draw budget there, with no change in frame calls.

[Measurements and orbit checks](handoffs/skyline-pairs.md) · Refs #1309

## 28 December 2026 · The last boxy cars leave East Portal

[East Portal before and after](log/retire-plain/00-east-portal-day.webp) · [After dark](log/retire-plain/01-east-portal-night.webp)

The City already had shaped cars. East Portal still drew the old boxes, including the ones in the parking decks. The sedan, hatchback, SUV, pickup and two halves of the semi now come from the same models we built for the streets and the Model Lab. The art map takes its sprites from those models too.

The old scene submitted every reserved instance, even the empty parking stalls. At the daylight camera there were 611 parked cars in 714 stalls, and at night there were just 97. Packing the occupied slots cut Low's daylight frame from 7.75 million submitted triangles to 2.34 million. High uses the details that hold up close, and its daylight figure went from 7.75 million to 8.67 million. The lamps and silhouettes kept the same draw and shader counts, and both held 16.7 ms median frames on the Studio.
## 2026-12-28 · A name over the cinema door

![REGAL lit on the Atlantic Station front](log/regal-sign/across-night.jpg)

The Atlantic Station cinema now carries its own name: the orange badge and word over the entrance, and a slim upright blade at the west end. It is hand-drawn from polygons, 160 triangles on phones and 319 on desktop, with no texture. It lights at dusk and goes dark at midnight, which is our estimate of the cinema's evening and not a live schedule.

The surprise was the back of the blade. The photo we planned from shows one side only. A December 2025 Street View from the other direction shows the same letters, so both sides have them. The other catch was a parapet. The sign cleared the mapped 10 m roof of the entrance bay, but the drawn roof has a 1.1 m rim on top, which cut off the bottom of the letters until we raised it.

[Photos, estimates and counts](handoffs/regal-sign.md) · Refs #1370

## 2026-12-28 · A front for the cinema

The Regal sign floated across rows of small apartment windows, because the whole 18-part retail
shell drew with one generic wall. The theatre's five parts now have their own front: blank cream
stucco, a half-round window under a thick arch, a glass vault and a curved marquee. The other
parts are untouched. The catch was the rooftop equipment: it comes from one random sequence per
building, so a replaced part still makes its draws and then emits nothing.

![The theatre front from the angle of the 2023 photo](log/regal-sign/match-day.jpg)

### 2026-12-28 · The white blocks on the Connector

Sam saw that City's box truck was a blank white block while the vans had door lines. Its detail was too fine to read in the close form, and the Low form had none. The box now has aluminium posts and rails, roof edge rails and a roll-up door in both forms, and the semi's trailer has posts, seams, swing doors and lamps. All of it is flat colour: 42 more triangles on a Low box truck, 64 on High and 114 on a semi, with no new draw or program.

[City at 150 m](log/truck-boxes/city-150m.webp) · [Box truck by day](log/truck-boxes/box-day.webp) · [At night](log/truck-boxes/box-night.webp) · [Semi trailer](log/truck-boxes/semi.webp)

### 2026-12-28 · A better R2, for one car

[Before and after](log/opus-cars/electric-suv-before-after.webp) · [In City](log/opus-cars/electric-suv-city.webp) · [Study](road-electric-suv.md)

The boxy electric SUV was rebuilt on the kit the other shaped cars use, and the old body is gone. The new one is 2,498 triangles up close and 388 in City's lightest form, against 3,020 and 288 before.

It is the rarest thing we have polished. Low has one R2 among 173 traffic slots and High has none among 433, so the High picture needed one put there by hand. Taking that picture found a bug before it shipped: a slot just before the start of its road has a negative position, and our new paint picker answered with no colour at all, which draws as plain white.

## 28 December 2026 · Lenox Square stands in the Buckhead strip

Lenox Square replaced its flat generic shells on the switch-off Buckhead strip: 3,267 triangles and one draw up close on Low, 60 triangles past 2.1 km. The surprise was night. A glow colour that looked sensible on paper, [4.2, 2.9, 1.5], rendered as grey under City's blue night light; warm windows needed [20, 9, 2.2]. The strip-off scan also caught a single top-level `lonLatToScene` call that would have shipped 100 characters to visitors. Refs #1228.

![Lenox Square entrance by day and night](log/lenox-square-city/01-entrance.jpg)

### 2026-12-28 · One more shader at Centennial

At 2 p.m. on April 5, R82 keeps a Streetcar at Centennial between trips. The three sections add 2,112 faces and bring one passenger shader into the first colour frame, raising its cold program count from 41 to 42. The Studio saw an 11.5 ms median increase at reveal where the A16 saw 215 ms, so there is still a device measurement to make.

The Streetcar keeps its material and the same place on the track. One of its sections warms the program on the scratch layer while the white model settles, before City draws the colour frame.

[Held Streetcar at 2 p.m.](log/april-freeze/held-streetcar.png) · [April measurements and R83 gate](handoffs/april-freeze.md)

### 2026-12-28 · An R2 you can find

[Before and after, Low and High](log/opus-cars/r2-share-city.webp) · [Counts](city-traffic-cars.md#the-r2-and-r3-at-midday)

The rebuilt R2 was on the road once on Low and never on High. It now takes 11% of SUV slots instead of 1%, from the Model Y and the compact SUV. At midday, as the page opens, seven to nine are on High's roads at once and two to five on Low's, in downtown, Midtown and the Connector. No view we measured on High gained a draw.

Percentages were a poor guide with this few cars. Our first try put a paint meant for 1 car in 20 on 3 of Low's 10 R2s. Then we checked the page as it opens, with 12 of its 13 areas loaded, and found a different set of cars with no red one at all: loading an area rebuilds the routes. The test now runs on slots recorded from the running map in both states, and checks how many slots are R2s and what colour they are.

Review asked whether each slot we count is a car you can see. On High, not always: it swaps some R2s for a plain SUV to save a draw. Pointing the camera at each one from 150 m to 1 km showed an R2 in 85% to 90% of views, and at 2.5 km in all of them. Our first check said about half were missing. Moving the camera had loaded the last area and rebuilt the traffic, and the check was still watching the old cars.

### 2026-12-28 · 171 Seventeenth was 14 metres short

171 Seventeenth straddles a drop: its west side meets the 17th Street bridge at 276 m, and its east side reaches Fowler Street about 14 m lower. City measured its roofs from the lowest corner, so the whole tower sank by that drop. The lidar had it right all along: the west wing roof is at 365.4 m and the crown at 382.4 m. The roofs are now set as heights above sea level, so the ground under one corner can't move them. The taller tower left a blank slab below the bridge on the Fowler side, so its windows now carry on down to the street.

[Before and after](log/fix-171/1-height-day.jpg) · [At night](log/fix-171/2-height-night.jpg) · [Fowler Street](log/fix-171/3-fowler-day.jpg)

### 2026-12-28 · Where the second north row spent its memory (#1378)

The phone paused in the house builder, but the biggest allocation site on Studio was
cutting the ground. One South remount allocated an estimated 2,707 MB across the
page, including 283 MB in the convex clipper alone. Evicting the row took just
11 MB. The clipper now borrows rings until each triangle is drawn, and the house
builder writes packed attributes directly and pauses inside a tile's index pass.

Two Studio remounts averaged 1,278 MB of sampled allocations, down 53.5%.
After a forced collection both versions held about 119 MB. All 233 geometry
buffers on the rebuilt row matched byte for byte. The [High view](log/gc-r16/high.jpg)
still drew 2,798,745 triangles in 75 calls. The phone has the final say on the pause.

## 2026-12-28 · A street above 20th Street

[The corner in daylight](log/atlantic-deck/high-14-corner.webp) · [After dark](log/atlantic-deck/high-22-corner.webp) · [All four views](handoffs/atlantic-deck.md#city-review)

Atlantic Station's shops stand about nine metres above 20th Street. Our cinema had two different ideas of where the ground was. Its doors followed a fitted floor near the shops, while the walls ran down to the lowest point around the building. Raising the floor alone left those walls in the parking bays.

The first section now ends the walls at 276.25 m and puts the shops and upper street on one slab. The lidar puts the cinema's main roof at 293.9 m and the top of its entrance arch around 302.4 m. Six little cars sit under the slab on High. The first daylight picture caught a piece of lawn showing through the lower parking row, and the first night picture showed that we'd tucked the lamps so far behind the beams that we couldn't see them. The lower row now has its own paving, and the lights sit closer to the edge.

The unchanged ground file still describes the bank. Cutting the drawn terrain back to the parking floor added 539 triangles on Low and 683 on High. The new surface cleared all 255,077 samples on each tier. This is the north prototype, still switched off for visitors.

## 2026-12-28 · Two invisible blocks of Midtown

[Before](log/atlantic-deck/christmas-before.webp) · [After](log/atlantic-deck/christmas-after.webp) · [Camera and comparison](handoffs/atlantic-deck.md#low-midtown-comparison)

The Atlantic Station garage reached the other side of 17th Street. To make room for it we looked back from a Christmas camera in Midtown, almost a kilometre away. Two rows of buildings completely outside that narrow phone view still reached the GPU. Each row is 2.8 km wide. The sphere around it can reach right past the camera.

Keeping a second, tighter box around those buildings let Low skip 19,164 triangles in Midtown Upper and 13,303 in Brookwood South. In the two City frames the triangle counter drops from 1,524,992 to 1,492,525. Every pixel below the counter matches. The buildings still cast shadows, and turning toward them brings them back into the draw.

## 2026-12-28 · The climb from 16th Street

[Market by day](log/atlantic-deck/high-14-market.webp) · [Market at night](log/atlantic-deck/high-22-market.webp) · [Office base and bridge](handoffs/atlantic-deck.md#south-draft-checks)

From the houses on 16th Street, Market climbs almost seven metres to the shops on 17th. The laser survey counted the pavement as part of the building. Following the ground points alone put the street under its own entrance. The two halves of the model now meet at 274.37 m, and the lane beside the arena slopes into Market.

The overhead check cleared more than three million samples of the deck top on each setting. Moving the camera in to 150 m brought the ramp into the check too. A strip of hillside poked through at the kerb. Carrying the cut under the ramp cleared the last ten contacts on Fowler, with both original terrain files intact.

## 2026-12-28 · Two ramps at different heights

[Store platform by day](log/atlantic-deck/high-14-platform.webp) · [The north apron](log/atlantic-deck/high-14-fowler.webp) · [Cinema at night](log/atlantic-deck/high-22-regal.webp)

From the Connector, the concrete in front of the department store looks continuous. The round apron is at 274.50 m. The service lane behind the store leads to a second platform at 271.85 m. Its north end falls another 4.40 m to meet the lower road. Five samples on the underside of the ramp still caught the hillside on Low. Moving the cut two metres to the next grid line cleared all five without adding a triangle.

The apartment and the store, including the curved platform, cost 2,701 triangles on Low and 13,027 on High. From 1,150 m away their two simpler shapes use 134 between them. The cinema marquee goes from navy to dim teal after sunset. Its lights have to remember their separate colours even if the city first opens at half past midnight, when every lamp in the cinema is off.

## 2026-12-28 · A hillside behind the camera

[Before](log/atlantic-deck/ne-before.webp) · [After](log/atlantic-deck/ne-after.webp) · [Measurements and camera](handoffs/atlantic-deck.md#northeast-camera)

At 150 m from the garage the phone frame cost 1,798,598 triangles. The visitor build without the deck already used 1,793,440. One reason was a 2.8 km wide stretch of Brookwood Station behind the viewer. A sphere large enough to contain that much ground reached all the way into the picture.

Testing the actual boxes of the ground and tree batches saved 362,508 triangles in eight draws. The same shot now takes 1,436,090. Comparing the two frames pixel by pixel, only the counter in the corner changed. We kept the shadows because a tree behind the camera can still throw its shadow into view.
### 2026-12-28 · The malls stood on a lawn

![The paving outlines before and after the correction](log/mall-paving/outlines.jpg)

Both Buckhead malls rose straight out of grass. The bake inferred parking from mapped aisles, inside a box that ended just south of Phipps Plaza, so Phipps had about 800 m² of lot paint and 67,000 m² of lawn, some of it under the buildings. We traced the two sites on a public aerial and let its near infrared band find the planting. The first try followed every tree crown and left the paving with a moth-eaten edge, so rows of street trees are now one bed that runs to the kerb.

The outlines were also wrong, and looked fine. Asked for 700 m of ground in a square picture, the image server sent 842 m, because it keeps square pixels in degrees, and said nothing. Everything was right at the middle of the mall and up to 66 m out at its ends. We noticed only when motorway ramps drifted off the same kind of picture. The script now compares the edges it gets with the edges it asked for.

The paint goes on after the ground is shaped, so no height moves and no triangle is added. The images even shrank by 32 KB.

### 2026-12-28 · Behind the viewer at 20th Street

[Before and after the turn](handoffs/brookwood-row-cull.md) · [Low corner](log/brookwood-cull/low-after.jpg)

Looking south from 20th Street, the camera still drew the ground north of Brookwood and more than a thousand winter trees behind it. The sphere around the whole row reached the picture. Testing a tighter box saved 362,508 triangles and eight draws on Low. Turn back through the corner and the ground returns between bearings −97° and −93°. At 23 stops on each setting, all 46 pairs of forced shadow passes matched.
## 2026-12-29 · The Pinnacle Lot is a lot again (Refs #1403)

The ground north of the Atlantic Station deck had no mapped land cover, so City drew it as an olive field. It is asphalt with three tennis courts. A small painter on the Brookwood south ground map now draws it, about 21,000 m², traced from the 2023 NAIP flight and checked against the 2025 one. The surprise: the mapped service drive already ran round the lot's west, north and east kerbs, which made a check on the outline that does not come from any aerial.

![The outline on two flights](log/pinnacle-lot/outlines.jpg)
### 2026-12-28 · GA 400 gets real lanes without a single extra draw

[Before and after](log/ga400-road/mainline-before-after.jpg) · [Night and wide](log/ga400-road/mainline-night-wide.jpg) · [Handoff](handoffs/ga400-main-road.md)

Buckhead's GA 400 was a blurred stripe painted on the ground. It is now the same road kit as I-20, with lane lines, a gradual drop from three lanes to two, and a barrier on each side of the MARTA tracks. The kit wanted 39,260 triangles. That was after we stopped feeding it a survey point every 10 m, which alone had cost 6,758 more. Leaving the bridges for later, skipping undersides nobody can see and joining straight rows brought it to 9,127, and each square carries its share inside the mesh it already draws.

Looking at it in City caught what the tests had not. The strip refused to open because four lowered ground points changed the shading, not the height, of a square that is locked by its hash. Then seven new files were missing from the release package. Then the road went in after the trees, and City finds its trees by looking at the end of the mesh. All three had passed every check we had. The first two now have their own.

## 2026-12-29: GA 400 loses its kinks

The first City stills of GA 400 showed two sharp steps at Pine Hills, where the road gains and loses a lane. The road kit widens over 25 m, which is fine on a bridge approach and reads as a kink from the air. Both now taper over 90 m. The surprise was southbound: tapering after the mapped point put the wider road up to 14 cm under the ground, because the ground is only shaped for three lanes down to that point. So the lane now ends before it. Mapped bends over 3 degrees are rounded too, for 1,212 more triangles in all.

The olive rectangle in the median turned out to be missing paint: the bake skips the ground where the Gold Line crosses, and that cut the Red Line's grey bed in two.

![Before and after](log/ga400-road/tapers-before-after.jpg)
### 2026-12-29 · Lenox gets its west block

![The block west of the entrance, day and night](log/lenox-square-city/08-west-block.jpg)

A bare red box sat beside the finished entrance: a restaurant block the map gives no height, so the bake drew it at the default 6.4 m. Dated street panoramas gave it a glazed front, timber walls, a canopy and an open patio, all in the Lenox mesh with no new draw. Near Lenox is now 3,435 triangles on Low and 7,283 on High. The patio's lit back wall turned out to be hidden under its own 10 m roof from every camera we tried. These stills are over the old bake, so a little of the old red box still shows through.
### 2026-12-28 · Phipps Plaza stands in the Buckhead strip

The Lab's mall and three new towers now replace seven generic shells, as one mesh: 96 triangles from far off, 2,104 (Low) inside 1.8 km, one draw, switch still off. The surprise was the strip-off scan: a new module that only computed a ground grid and a map position at load time was enough to survive into the visitor build. Lit windows first came out flat grey against City's blue night; a much warmer glow value from the Lenox work, not yet on this branch, fixed the look in the stills. [Day and night stills](log/phipps-city/match.webp).

## 2026-12-28 · A highway that stopped in the air (#1394)

Midtown's I-85 deck ended at x 1800, the edge of one map square. The next 300 m
had bridge ways with no heights, so the road kit skipped them and their traffic
was never drawn. The new stretch is drawn whole by the kit at the levels both
neighbours share, then cut at the strip edge: 3,349 triangles and no new draws
for the deck itself. A bent cap first hung 20 m wide past the board edge.

What surprised me was the far form. Its first version dropped the painted lines
to save triangles, and from the square next door the markings stopped dead at
x 1800, which read like a second break in the road. The lines went back in.

![High day, before and after](log/i85-gap/high-day-before-after.jpg)
### 2026-12-28 · Parked cars with their lights off (#1393)

[A Lenox garage roof](log/parked-cars/lenox-roof.jpg) · [The surface lot](log/parked-cars/lenox-lot.jpg) · [Beside the road cars](log/parked-cars/sheet-low.jpg) · [Price and handoff](handoffs/parked-cars.md)

The parked cars on our garage roofs are one old sedan, repeated 266 times, and 34 plain
boxes. The new kit cuts seven of the road cars down to 114 to 144 triangles each, between a
seventh and just over a third of the phone version, and at 150 m they still read as a Tahoe
or an F-150. In the mock-up, Lenox holds 343 on a phone for 42,948
triangles in three draws.

Turning the lamps off took no shader work: each lamp face is relabelled as plain paint. We
expected that to cost no new shader program, and the first run said otherwise, with one extra
on each tier. Road cars fade out at the edge of the board, and that fade makes theirs a
different program. Parked cars now join it with their fade fixed at fully visible, and the
list of programs is identical before and after.

The first mock-up had too many reds, cars parked on lamp bases and cars standing level on a
hill. Once they followed the ground, one of them tilted at 41 degrees, because some painted
stalls cross a bank or a step in the ground. A stall steeper than 10% now stays empty.

### 2026-12-29 · Lenox gets its parked cars, switch still off (#1393)

[Off and on](log/parked-cars/strip-on-off.jpg) · [Handoff](handoffs/parked-cars.md)

The mall in the Buckhead strip now has 323 parked cars on a phone and 809 on High, on its
garage roofs and in its lots. They cost 40,390 triangles and three draws on Low, 102,864 and
seven on High. Over 40 timed page loads, with a few more cars than that, they added no shader program and nothing we could measure in
load time. Heap grew by 0.3 and 0.6 MB. They leave with the mall's detailed form, so the
crowded Atlantic Station view draws none.

Three surprises. The far version of the ground is up to 8.8 m off the detailed one under the
stalls, so lot cars now wait for the detail. And the first wired layout was not the approved
one: the parking rule clumps cars by position, and the script used the mall's own axes where
the mock-up had used the map's. The same rule gave a different lot. Last, a review found 17 cars parked inside the mall: one
garage deck runs on under a building, and the script only knew about its ramps.

### 2026-12-28 · Two stations we had modelled wrong

[Buckhead by day and night](log/buckhead-stations/buckhead-final.jpg) · [Lenox](log/buckhead-stations/lenox-final.jpg) · [What we had before](log/buckhead-stations/buckhead-sheet.jpg)

Our approved Buckhead model had one long shelter and two equal footbridges. The aerial and lidar show something odder: a short white vault, 50 m open to the sky, then four little pyramids, with one bridge skewed off to a parking garage. Lenox was further out. We had two matching glass halls on a plain lid. It is really a street plaza standing over a bus level, with one vault across the tracks and another along them.

I also misread a photo and put Buckhead's rails 3.6 m too low. The survey put them at 291.07 m, barely a metre below the highway.

Both are rebuilt, at 1,538 triangles for Buckhead and 766 for Lenox in the lighter form. The model viewer now draws the map's own code, so the two can no longer drift apart. The night light took three goes. The first platform had none, the second was one glowing strip, and the third finally pools under the lamps. Neither station is on the map yet. They are waiting for their track.
### 2026-12-29 · Keeping GA 400 whole at a four-way corner

At Buckhead, a one-metre camera step could move half the picture. The road belonged to squares that Low could evict, and the orbit target took a different height on either side of the line. Keeping the road in one draw fixed the first problem. Blending the four neighbouring heights fixed the second. The distant road takes 4,844 triangles. In the strip test build the largest average brightness change over 96 Low step pairs fell from 49.5 to 14.7 levels out of 255.

![GA 400 with both detailed squares released, 400 m](log/strip-road/low-day-400-base.jpg)

### 2026-12-30 · Where GA 400 lands on I-85

A square end hung over the trees at the southbound merge. High had a receiving deck. Low had the same road painted on the ground several metres below it. Adding a 472-triangle I-85 deck to the distant road packet put the two surfaces together. At the other end we measured the shoulders on the exact Midtown cut. A sample just 75 mm north of that diagonal can put the west shoulder 15 cm too far east.

One surprise came from hiding the old paint. The ground builder used those same road lines to decide which slopes to smooth. Erasing the lines changed the ground under the North Line. Keeping the original lines for grading and filtering only the paint restored all four surveyed terrain hashes.

![Southbound GA 400 meeting I-85 on Low in the opening preview](log/opening-road-core/merge.png)

### 2026-12-31 — Four platforms, one station

Picking Five Points in City search used to move the camera without saying which lines
stop there. Search returns one result, but the timetable stores four platform stops.
Reading just the first one would miss connections. The new card gathers the lines
across nearby platforms with the same name and shows each once. All four fit on
one line at 384 pixels wide.

[Phone width](log/station-card/phone.jpg) · [Desktop](log/station-card/desktop.jpg)

### 2026-12-31 · Why the houses stayed blurry

We dragged 201 metres into Virginia Highland and waited 105 seconds for the houses to sharpen. The phone never asked for the ground. The surprise was which number stopped it. Memory and draw calls both fit, but the next block needed room for 470,000 triangles on top of 1,145,031 already on the books. That put it 115,031 over the Low limit. The block behind us still had a claim on the space because it was close enough to see.

Once its coloured model was ready, we let that block give up its detail. On the same phone the roofs, trees and streets appeared 2.62 seconds after we released the delayed response. The camera stayed put.

![Virginia Highland on Low after S5 loaded, looking north from x 2450 and z −3099 at 490 m](log/east-residency/s5.jpg)
