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
| Freedom Parkway bridge (trail bridge run) | 2836, −1521 to 2856, −1497 | S7 |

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

**Decision I'd record: rail runs beside the trail, on its west side; the trail stays where it is.**
Reasons: PCM is west of the trail and the draft takes a portion of PCM, and the plan fences trains off
a trail that stays in use. It's an inference, so the strip is one constant (`RAIL_SIDE`, `RAIL_OFFSET_M`) in
the code that builds the reserve, and the other choice (the trail shifts east and rail takes the
old bed) changes that constant, not the scenery. The strip:

- Width 10 m, from 4.5 m to 14.5 m west of the trail's centreline (the trail is 18 ft, about 5.5 m,
  with soft shoulders; two S70 cars are 2.65 m wide each on about 4 m centres, per
  [atlanta-streetcar.md](../atlanta-streetcar.md)), running from the Ponce de Leon bridge to the Freedom Parkway bridge.
- Kept clear in every item: no trees, benches, plazas, lights, signs, murals or landmark geometry.
  The strip is cut from the crown list, and items 1 to 4 test against it.
- Where H4W Park's paths cross it, the paths are drawn flush with the ground (they are in any case).
- Reserve for the mod itself: 3 MB Low geometry and 4 draw calls, off by default, shown as proposed.

## Budgets

The brief: Low geometry under 190 MB at the S6 street view and at each item's close view, minus the
3 MB rail reserve; High night full-board draw count at or under 495 (490 today); everything behind
`?east=1`, so new work merges into existing meshes and materials.

Two numbers to settle first. On 2026-12-05 the S6 street view at z −3300 read 190.5 / 332 MB on Low
([east-extension-plan.md](../east-extension-plan.md) §4): already 0.5 MB over, and 3.5 MB over once
the rail reserve is counted. The white strip adds about 2 MB. Item 1's first step is to re-measure
that view on current main, and to say what the deck packing and streaming changes freed. If the
baseline has no 3 MB of room, the items fund themselves by trimming something, and I'll name what
before building. Draw calls give +5 in all, one more than the rail's 4 would leave for the items,
so every item below plans for **0 new draws**.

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

**Proposal, not built: rain-driven water level.** Water would sit higher after rain and lower in dry
spells. The only free source I'd consider is the National Weather Service's observations, fetched by the
worker with the same 10-minute cache MARTA gets (a bounded cost, no key). It must follow the weather
rule: a level from a real observation is `reported`, anything else is the fixed normal level, and it is
never shown at a shifted clock (the pinned-time rule for live MARTA). Ambient scenery, no label. A fixed
normal level ships first; the rain level is a follow-up if you want it.

### 2. The Eastside Trail

Correct width and paving: concrete with a sandblasted finish, 14 ft originally, now 18 ft with soft
shoulders (the shoulder is 2 or 3 ft by source), per
[Urbanize](https://atlanta.urbanize.city/post/wildly-popular-atlanta-beltline-segment-about-get-wider)
and [BeltLine](https://beltline.org/blog/atlanta-beltline-design-and-construction-updates-may-2021/).
Bridges: Ponce de Leon, North Avenue and Freedom Parkway. I found no published bridge width or deck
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
