# Old Fourth Ward showcase: plan

Planned 2026-12-06, from Sam's brief (relayed by the Air coordinator). Everything is behind
`?east=1`. No code is written by this PR. No third-party photo is committed; every source is linked.
Item 1 follows this plan.

## The section

The Eastside Trail and its edges, from just north of Ponce City Market (PCM) to just south of New
Realm Brewing and Two Urban Licks. Scene coordinates are metres from Five Points (x east, z = −north),
projected from the OSM positions in `east-s6` and `east-s7`.

| Landmark | Position (x, z) | Row |
|---|---|---|
| Trail's north end in the packs (Tiny Door 6 node) | 2496, −2202 | S6 |
| Ponce de Leon Ave bridge (trail bridge run) | 2493, −2180 to 2500, −2148 | S6 |
| Ponce City Market tower | 2409, −2142 | S6 |
| North Avenue bridge (trail bridge run) | 2563, −1902 to 2571, −1929 | S6 |
| Historic Fourth Ward Park (OSM park centroid) | 2458, −1580 | S7 |
| Overline Residences (OSM) | 2521, −1583 | S7 |
| Fourth Ward Offices towers One and Two (OSM) | 2646, −1649 and 2686, −1592 | S7 |
| New Realm Brewing (OSM) | 2737, −1681 | S7 |
| Two Urban Licks (OSM node) | 2801, −1623 | S7 |
| Ralph McGill Boulevard bridge (trail bridge run) | 2836, −1521 to 2856, −1497 | S7 |

**The section runs z −2260 … −1450, so it spans S6 (z −2500 … −1700) and S7 (−1700 … −1300).** S8
isn't needed. The trail crosses the S6/S7 seam at about x 2686, z −1700, and the x 1800 seam is 700 m
west of everything here. The Forth hotel is not named in the packs; item 4 matches its footprint by
position (it stands beside Overline) and says how.

## The rail strip (decision needed before item 2)

**What the public record says.** MARTA's Streetcar East Extension would run about two miles from
downtown along Edgewood, Randolph and Auburn to Irwin Street, join the Eastside Trail there, and
continue north to Ponce City Market, with five stops. The BeltLine's own page says the project is
about 30% designed and paused ([beltline.org](https://beltline.org/learn/progress-planning/transit/streetcar-east-extension/));
the mayor and the BeltLine CEO moved Eastside rail down the list in 2025
([Urbanize, March 2025](https://atlanta.urbanize.city/post/beltline-downtown-streetcar-extend-eastside-trail-georgia-tech-auc),
[Urbanize, August 2025](https://atlanta.urbanize.city/post/beltline-ceo-eastside-trail-light-rail-no-longer-makes-sense)).
The March 2024 design draft needed portions of 23 properties, including a portion of Ponce City
Market ([Atlanta News First](https://www.atlantanewsfirst.com/2024/03/09/beltline-transit-battle-inside-design-draft-martas-streetcar-east-extension-line/)),
and the plan used fences "to separate trains from pedestrians on the Beltline trail"
([AJC, 2022](https://www.ajc.com/neighborhoods/atlanta-intown/marta-unveils-details-of-atlanta-streetcar-extension-to-beltline/OQX5PREBRVB3ZB2QLO3UECSHS4/)).
A 2022 rendering is captioned as the Highland Avenue station "along the BeltLine Eastside Trail"
([Rough Draft](https://roughdraftatlanta.com/2022/09/14/marta-reveals-plans-to-extend-atlanta-streetcar-to-beltline/)).

**What it doesn't say.** None of these pages states which side of the trail the track takes, a strip
width, whether the trail narrows or moves, a track count, or the stops north of Irwin. (I read them
through a fetch tool that returns summaries, so quotes should be checked against the originals
before anything is published. The MARTA design drawings and the 2012 Tier I FEIS
([MARTA](https://www.itsmarta.com/uploadedfiles/More/Future_and_Current_Projects/Current_Projects/Atlanta_Beltline/Atlanta_BeltLine_DEIS_FTA.pdf))
are the primary sources that would settle it; I haven't read them.)

**Decision: rail beside the trail, on its west side, the trail stays.** The public record doesn't
say; the clearance measurement below does (the PCM property take is consistent with it). It's still
one constant (`RAIL_SIDE`, `RAIL_OFFSET_M`) in the code that builds the reserve, and the other choice (the
trail shifts east and rail takes the old bed) changes that constant, not the scenery. The strip:

- Width 10 m, from 4.5 m to 14.5 m west of the trail's centreline (the trail is 14 ft, about 4.3 m,
  of concrete and 18 ft, 5.5 m, with its soft shoulders; two S70 cars are 2.65 m wide each on about 4 m centres, per
  [atlanta-streetcar.md](../atlanta-streetcar.md)), running from the Ponce de Leon bridge to the Ralph McGill Boulevard bridge.
- Kept clear in every item: no trees, benches, plazas, lights, signs, murals or landmark geometry.
  The strip is cut from the crown list, and items 1 to 4 test against it.
- Where H4W Park's paths cross it, the paths are drawn flush with the ground (they are in any case).
- Reserve for the mod itself: 3 MB Low geometry and 4 draw calls, off by default, shown as proposed.

### Clearance, measured (2026-12-06)

`pipeline/scripts/rail_strip_clearance.py` walks the trail's OSM centreline from the Ponce de Leon
bridge to the Ralph McGill Boulevard bridge (z −2259 … −1452, 930 m, 187 stations at 5 m) and tests the strip 4.5 to
14.5 m each side against the S6/S7 packs: building footprints, ground more than 1.5 m off the trail's
level (the 5 m DEM, bilinear), trail bridges, other roads and steps. Limits: the centreline is OSM's, not the
paved edge; the DEM can't see a wall under about 1.5 m; the strip counts as blocked where any test fires.

| Side | Clear stations | Longest clear run |
|---|---:|---|
| **West** | 126 of 187 (67%) | 420 m, z −1859 … −1522 (x 2580 … 2832) |
| East | 45 of 187 (24%) | 40 m, z −1568 … −1537 |

**West is blocked in four places, none by a building:**
- z −2259 … −2097 (x 2480 … 2510): the Ponce de Leon bridge, and the strip's outer edge falls 1.8 to 2.4 m
  (the old bed is an embankment on the PCM side; the ground 20 to 30 m west is 8 to 13 m lower).
  Rail needs fill or a retaining wall here, or a bridge.
- z −2029 (one station): a 1.7 m fall. Same embankment.
- z −1946 … −1864 (x 2558 … 2585): the North Avenue bridge, and a 1.9 to 2.4 m fall.
- z −1518 … −1495 (x 2839 … 2858): the Ralph McGill Boulevard bridge.

**East is blocked almost everywhere:** buildings at z −2259 … −2039 (Ford Factory Lofts and the building
beside it) and z −1963 … −1902 (725 Ponce) and z −1480 … −1452; North Avenue and Ralph McGill Boulevard; the
BeltLine access steps at z −1655 … −1591; and the ground rises 1.5 to 3 m on the east side from z −1873 to −1571.

**The park.** Historic Fourth Ward Park's mapped polygon covers the west strip from about z −1905 to −1300,
but the ground inside the strip stays within 1.5 m of the trail from z −1859 to −1522. The pond and its
walls start further west: the nearest wall (about x 2504) is roughly 185 m from the trail (x 2686 and east),
and the pond is further still. (An earlier reading, "3 m down at 60 m", was taken at z −1777, north of the pond.) So the strip is clear of the basin on the DEM, **but item 1 must keep its walls,
steps and plantings at least 14.5 m west of the centreline** and re-check against photos before building,
since low walls don't show on a 5 m grid.

**Neither side is clear** only where the three bridges cross (rail needs its own deck there on either
side) and on the PCM embankment north of about z −1991 on the west, where the east is built up. Those spots
are the ones to take to Sam; everything between the North Avenue and Ralph McGill bridges is clear on
the west. The decision stands: west.

**Decided (Sam, 2026-12-06):** at the Ponce de Leon, North Avenue and Ralph McGill bridges and over the
PCM embankment drop, the future rail mod adds its own structures. The base only keeps that air space clear:
no lamp posts, signs, trees or railings in the west strip (4.5 to 14.5 m west of the centreline) at those spots.

## Budgets

The brief: Low geometry under 190 MB at the S6 street view and at each item's close view, minus the
3 MB rail reserve; High night full-board draw count at or under 495 (490 today); everything behind
`?east=1`, so new work merges into existing meshes and materials.

**Baseline, re-measured 2026-12-06** on main `8604bcf48`, Low, A16 viewport, `?east=1` against
without, the 14:00 clock, Chrome on Metal, under the perf lock (geometry / heap after GC, MB):

| View | without `?east=1` | with it |
|---|---:|---:|
| Default | 127.2 / 278 | 130.6 / 285 |
| 600 m over S6 | not read | 155.8 / 304 |
| Street view, z −3300 (tour) | 166.6 / 305 | **177.6 / 323** |
| z −900 (tour) | 152.3 / 298 | 163.0 / 317 |

The 190.5 MB in §4 of the east plan was read on `cc76242b`, before the deck packing, and its
"without" column read 182.0 on the same view; the same view without the flag now reads 166.6. So the
15 MB drop is main's, not the camera or the white strip: the flag still costs 11.0 MB here (it was 8.5), and the
eleven-row white is about 2.5 of that. The #845 reading, 175.3, was on `950a7c508`, whose "without" was
175.0; main has since dropped another 8 MB without the flag. Headroom at the street view is therefore
**190 − 177.6 − 3 (rail) = 9.4 MB** for items 1 to 4, against the estimates below (about 2 to 3 MB in all).
Draw calls: still +5 available, so every item plans for 0 new draws.

## Items

Estimates below are guesses from similar builds (PCM's day model, the Eastside Trail), to be replaced by
measurements in each PR. "Geometry" is Low, in MB.

### 1. Historic Fourth Ward Park

What it is: a roughly 5-acre stormwater park around a retention pond. Granite walls curve round the pond,
with horizontal lines marking the 100- and 500-year storm levels; a stone cascade drops into it in
three falls between high walls; an amphitheatre steps down to the water; paths run down to it
([Landscape Performance](https://landscapeperformance.org/case-study-briefs/fourth-ward-park),
[BeltLine](https://beltline.org/parks-trails/historic-fourth-ward-park/),
[Wikipedia](https://en.wikipedia.org/wiki/Historic_Fourth_Ward_Park),
[Saporta Report](https://saportareport.com/?p=4769),
[GSU student write-up of the cascade](https://sites.gsu.edu/jchica2/2016/09/16/fbed-historic-fourth-ward-park)).
Terrain: the basin is a hole in the USGS 1 m ground, which the board's ground already follows; walls
and paths drape on it (`terrain/drape.ts`), with a `GroundYield` where hard surfaces meet the terrain.

Photos: the Wikimedia Commons category for the park and Street View (cited, never copied) for the
walls, steps and cascade, plus PCM from the park (the Commons file already in
[ponce-city-market.md](ponce-city-market.md)). Night imagery of the park is probably thin; if so I'll
say so and check the night render against what is lit (path lights, PCM, the Skyline sign). Estimated
dimensions: pond rim, wall height and cascade drop from the 1 m DEM and photo scale.

Cost (estimate): +0.4 to 0.7 MB geometry, 0 new draws (walls and water join the terrain and
building meshes), no new texture (stone from the material library, `surfaces.limestone`/`concrete`).

**Built (#858 and step 2).** Pond: ground paint with the DEM's own water line (-53.4 m scene). Walls: the ten
mapped granite walls at heights measured from the 1 m DEM two metres either side of each node (drop 0.3 to
5.6 m), thick light stone with a coping. Amphitheatre: a pale stage and six level grass terraces. Step 2:
black steel railings (1.0 m, estimated) on wall tops and tier edges; a curved concrete overlook off the west
bank and a static fountain jet, both placed from aerial imagery (about 5 m); reeds and rocks along the shore.
Sources, linked only: the Commons category Historic_Fourth_Ward_Park ("Clear Creek Basin", July 2015; "View of
Ponce City Market across the stormwater detention pond", December 2015; "Stone water cascade", March 2016), and
Google aerial imagery.

**The cascade (follow-up).** Placed from two sources: the OSM intermittent drain (way 496236655) runs from the
south plaza and coils to an end at about (2468, -1548), which the aerial shows as a paved spiral, and the 1 m
DEM falls from -44.5 to -52.4 m over the next 12 m toward the water. Drawn: the spiral and three falls between
standing granite slabs (the "three falls between high walls" of the written accounts, and the Commons photo
"Stone water cascade", March 2016). The drain itself is not drawn: the aerial shows no open channel on it.
Estimated: the falls' width, slab sizes, the white water, and that the falls run straight from the spiral to the
foot. The mapped wall and its railing break where the falls pass through. The amphitheatre's east end now stops
44 degrees off south to clear it. The jet is now the mapped fountain node (OSM).

**Artistic exaggeration (Sam, 2026-12-06): the terraced rim.** The DEM puts the water only about 1 m under the
ground right round it, but the park's look is tiers of granite stepping down to the water. Three tiers (a wall
face 1.1 m high and a level ledge 2.8 m wide each, the first a pale promenade, the others lawn) rise 3.3 m from
the water line round the pond, with railings at the water's edge and along the top tier. The ground is not dug
(the ground cut handles only convex shapes), so the water sits on the measured ground and the rim climbs beside
it; the tiers fade to nothing within 12 to 16 m of the stage and within 4 to 7 m of the mapped walls, and the
top tier's outer face goes down to the real ground, so streets, the trail and buildings are untouched. It is an
exaggeration of the measured depth, ambient scenery with no on-screen label. The rail strip (4.5 to 14.5 m west of the
trail centreline) is about 185 m away and stays clear.

**Proposal, not built: rain-driven water level.** Water would sit higher after rain and lower in dry
spells. The only free source I'd consider is the National Weather Service's observations, fetched by the
worker with the same 10-minute cache MARTA gets (a bounded cost, no key). It must follow the weather
rule: a level from a real observation is `reported`, anything else is the fixed normal level, and it is
never shown at a shifted clock (the pinned-time rule for live MARTA). Ambient scenery, no label. A fixed
normal level ships first; the rain level is a follow-up if you want it.

### 2. The Eastside Trail

Correct width and paving: sandblasted concrete 14 ft (4.3 m) wide, 18 ft (5.5 m) with its two soft
shoulders (2 ft each; one source says 3 ft). The City drew the 18 ft as concrete until 2026-12-14 (see
"Width, measured" below). Sources:
[Urbanize](https://atlanta.urbanize.city/post/wildly-popular-atlanta-beltline-segment-about-get-wider)
and [BeltLine](https://beltline.org/blog/atlanta-beltline-design-and-construction-updates-may-2021/).
Bridges: Ponce de Leon, North Avenue and Ralph McGill Boulevard. I found no published bridge width or deck
spec, so they are measured from photos and the OSM/DEM geometry and labelled estimates. The bridge
runs already exist as `bridge` cycleway runs in the packs, so the work is deck, parapets and abutments in
the road kit, which is road-kit's territory: I will ask the coordinator before touching those files.
Night lighting: lamp spacing and colour from photos (to check). Generic murals only (flat colour
panels on the underpass walls, no copies of specific artworks).

Photos: the Commons Eastside Trail category, the BeltLine's own
[Eastside Trail page](https://beltline.org/places-to-go/eastside-trail/), Street View.

People and bikes by time of day and weather: **propose before building.** The proposal compares
the existing sidewalk and trail walkers (`future-features.md`, "People on a route") at a few counts
(for example 20, 40, 80 figures over the span), with their draw calls (one instanced mesh each) and
triangle/heap cost on Low at 6× CPU, and asks which count to ship. Illustrative tier, no label.

Cost (estimate): paving and width +0.1 MB (they re-skin the existing trail ink), three bridges
+0.3 to 0.5 MB, lighting 0 to 1 draw (emissive texels in the building night map), people 1 draw
(instanced) and about +0.3 MB at 40 figures. Keeps the rail strip clear.

**Built (2026-12-06), `web/src/terrain/eastside-trail.ts`, on east-s6 and east-s7, and on east-s8 since 2026-12-14.** It replaces
the estimates above where they differ.

- **Paving:** 4.3 m of pale concrete with control joints and 0.6 m soft shoulders, painted into the
  ground map. Only the ways named Eastside Trail; access lines and other cycleways keep their width.
- **Width, measured (2026-12-14):** cross-sections every 1.5 m along the OSM centreline on Esri World
  Imagery (Vantor, dated 2026-02-02, 0.5 m source), taking the steepest luminance edges. Medians: S6
  4.4 m (250 sections), S7 4.2 m (336), S8 4.2 m (65); the middle half spans about 3.9 to 5.3 m, so read
  it as 4.3 m ± 0.4. The same width on all three rows.
- **Inman Park (S8, 2026-12-14):** the same paving, lamps and night pools run on to the row's south edge.
  No lamp stands under the Highland Avenue decks or the Freedom Parkway interchange. S8's High night map
  keeps the skatepark pools beside the trail's; S8 Low gets a night map for the first time (lamps are
  estimated; no night photo of this stretch was found).
- **Highland Avenue underpass (2026-12-14), `web/src/terrain/highland-underpass.ts`:** paint on the
  seven columns the City already stands under the road and footway decks, and a coursed stone abutment
  southeast of the trail. Sources, viewed and not copied: a Street View panorama of August 2019 near
  33.76118, -84.36177, and Commons photos of the
  [abutment](https://commons.wikimedia.org/wiki/File:Street_sculpture_on_the_Beltline.jpg) and
  [piers](https://commons.wikimedia.org/wiki/File:Unique_street_art_found_on_the_beltline.jpg) (2017).
  The colours are generic bands, not the murals. **Abutment stone (2026-12-15):** the Commons photo
  (daylight, 2017) shows rough tan to grey-brown sandstone ashlar in large irregular blocks and
  courses of uneven height, with tight dark joints, standing on a sloped concrete apron: stone, not
  brick. The City draws it in six close sandy-tan tones (the lower part of each block a shade darker) with
  joints of a darker tan, courses 0.5 to 1.0 m high and blocks 1.0 to 2.8 m long, from a fixed hash. It
  is vertex colour on the structures mesh: a library surface (`graniteAshlar`, `limestone`) would add a
  shader program to that mesh. The ink pass draws a line wherever depth steps by more than about 0.15%
  of the distance, so the stones stand only 1.2 cm proud of the joint plane; at 6 cm each block was
  outlined in black and read as brick. The wall is in the deck's shadow, so it was lightened to read
  there. Estimated: the band heights, the block and course sizes, the stone's colours and shading and the wall's line.
  The concrete apron below the stone is not drawn. Differences left in place: the real supports are two-column bents with
  cap beams, the City draws single columns; the face sculpture is not modelled. Two painted columns
  stand in the rail strip, because the real ones do. **Gap:** I found no night photograph (only the
  daylight ones above); nothing here lights up, and the abutment is nearly black at night.
- **Bridges:** drawn by the road kit at 5.5 m (unchanged; a deck carries the trail and its shoulders), with a profile at the old rail grade (USGS 1 m DEM on
  the trail beyond each end, seated to the drawn ground). The bare-earth ground reaches that grade only
  7 to 14 m past each mapped bridge end, so each deck runs on to meet it over a solid abutment. Clearance over the street comes out at
  about 6 m (Ponce, North Avenue) and 7 m (Ralph McGill). North Avenue really has two trail decks.
- **Structure, estimated from photographs:** Ponce and Ralph McGill are deep dark steel girders with a
  painted face; North Avenue has a pale concrete fascia and a median pier, with painted abutments
  behind. The painted panels are plain colour shapes, not copies of any artwork.
- **Lamps:** reported on the west side
  ([Rough Draft](https://roughdraftatlanta.com/2019/10/04/lighting-security-cameras-to-be-installed-along-two-mile-stretch-of-atlanta-beltlines-eastside-trail/))
  about every 90 ft (a search summary of AJC coverage; I did not read the article). Drawn every 25 m of
  northing, 3 m west of the centreline, inside the rail strip's 4.5 m line. Pole style (dark, single
  arm) from October 2026 photos
  ([04](https://commons.wikimedia.org/wiki/File:Eastside_Trail_of_the_Atlanta_BeltLine_in_October_2026_04.jpg),
  [02](https://commons.wikimedia.org/wiki/File:Eastside_Trail_of_the_Atlanta_BeltLine_in_October_2026_02.jpg),
  both in the Krog area, south of this span). Height 4.6 m is estimated.
- **Night:** a warm pool under each lamp in a night light map for the two rows, which also brings the
  usual shopfront spill. The lamp heads don't glow: the structures mesh's material (a plain
  Lambert) has no night term, and the building batch's glow runs are capped and being changed.
  **Gap:** I found no night photograph of the trail's lighting, so its colour and brightness are the
  City's usual lamp pool.
- **Other sources:** bridge faces from Google Street View on Ponce, North Avenue and Ralph McGill, and
  deck widths and the parallel North Avenue decks from Google aerial imagery (viewed, not copied).
- **Ponce ramp:** the mapped ramp off the north-west corner (opened 2025) is held level at the trail's
  grade so it still meets the deck. The DEM was flown in 2018, so the ramp's real slope isn't in the data.
  It lies west of the trail, inside the rail strip, as it did before this change: it is a real structure the
  rail mod would have to deal with.
- **Not drawn:** the disused rail decks beside the North Avenue and Ralph McGill bridges (they sit in the
  rail strip), the stair at Ponce, and people and bikes.

**Correction (2026-12-06).** Earlier versions of this plan called the third bridge Freedom Parkway.
The S7 pack shows that trail bridge (2836, −1521 to 2856, −1497) crosses Ralph McGill Boulevard.
**Next trail item south, not in this span:** the John Lewis Freedom Parkway overpass in S8, which the
trail passes beneath, with its gathering space
([Commons photo](https://commons.wikimedia.org/wiki/File:Gathering_space_beneath_Freedom_Parkway_along_the_Atlanta_BeltLine_Eastside_Trail.jpg)).

### 3. Ponce City Market, step 2

The day model is built ([ponce-city-market.md](ponce-city-market.md)); this adds the rooftop (Skyline
Park: its rides, mini golf and decks are generic massing), the BeltLine connection, the courtyard,
the parapets, and the big rooftop sign. Sam wants the sign: it is what makes PCM read at night. Its
lettering is the building's own name, so it is allowed under the no-operator-logo rule. Model it from
the photographs: the Commons file "Ponce City Market large neon sign Midtown, Atlanta, GA"
(night, by Williamcasey), the AJC's [report on the sign](https://www.ajc.com/news/opinion/sign-the-times/sxikNT3Ji03To7VFxpBJ0J/),
the fabricator's page ([Henry Inc.](https://henryinc.com/portfolio/ponce-city-market/)) and
[Signs of the Times](https://signsofthetimes.com/henry-inc-airspace-collaborate-deliver-powerful-signs-atlantas-ponce-city-market/amp/),
and the roof from the AJC's [what's on top](https://www.ajc.com/news/local/come-see-what-the-roof-ponce-city-market/o29Hd5gEG3Kvj9uvLeL1QJ).
The night search is redone with the sign in mind (photos where the sign and the tower are both lit,
and a daytime shot to settle which wall and what size). Dimensions: letter height from photo scale
against floor-to-floor 4.6 m, flagged as an estimate.

Cost (estimate): +0.2 to 0.4 MB, 0 new draws if the sign letters join the landmark's existing
meshes; the glow is a night-map term, not a mesh. The rooftop park is the biggest unknown and may
need a simplification pass.

### 4. The buildings beside it

Forth (16 storeys, 196 rooms, opened June 2024) and Overline Residences (about 18 storeys, 359 units),
both by Morris Adjmi Architects for New City Properties, with a diamond-pattern facade on Forth and red
brick stepped massing on Overline, per
[Morris Adjmi](https://ma.com/overline-hotel-and-residences.html),
[Urbanize tag](https://atlanta.urbanize.city/tags/overline-residences),
[Metropolis](https://metropolismag.com/projects/behind-the-latest-megaproject-to-rise-along-atlantas-beltline/),
[Brasfield & Gorrie](https://brasfieldgorrie.com/projects/forth-atlanta),
[Rough Draft](https://roughdraftatlanta.com/2024/07/08/forth-hotel-and-social-club-opens-along-beltline-in-old-fourth-ward/).
New Realm Brewing and Two Urban Licks: I found no public pages with dimensions; they are modelled from
photos and the OSM footprints, as low masses with their distinctive roofs. Each gets the usual landmark
rules: a fresh Orca tab, daytime and nighttime exterior photos, sources linked, the lighting visible
in them recorded, and estimates named. Height for the post-2018 buildings: the photo-solve against
OSM corners with the caution in memory (exact-fit solves mislead).

Cost (estimate): four buildings at +0.15 to 0.3 MB each, 0 new draws (landmark shells merge into the
building mesh, as PCM's does).

## Removing a tree re-rolls the row

City draws each tree's kind and colour from one seeded stream per board, in list order
(`World.buildTrees` in `web/src/vignette/world.ts`, seed 20261120). Taking one crown out of a row's
list changes the look of every tree after it, so a landmark that clears a few trees repaints the
whole neighbourhood. Prefer building around the crowns. If one has to go, compare the row before and
after. (Found on the park cascade, 2026-12-06.)

## Order and gates

1. This plan.
2. Item 1, with the baseline re-measure.
3. Item 2, after the rail-strip decision is confirmed and the people-and-bikes proposal is answered.
4. Item 3, then item 4.

Each PR needs the coordinator's go, a day and a night still pair at a matched camera, Low and High,
the geometry and draw-count reading, and the cameras saved with the screenshots.

## BeltLine rail mod (later)

Listed in [future-features.md](../future-features.md). Not built here. This plan keeps the strip clear
and the budget reserved.
