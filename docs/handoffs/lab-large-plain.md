# Lab: the large plain boxes of Buckhead (Refs #1228)

Model Lab only, 30 December 2026. Nothing is placed in City, the strip or any bake. Branch
`samsolomon/lab-large-plain`. No PR opened. All five buildings are built.

**Duplicate settled: keep `salesforce-tower`** (coordinator, 30 December). `samsolomon/lab-towers-office` has
modelled the same building as Atlanta Plaza; do not place both. The other four were not found on the other lab
branches searched (`lab-towers-more`, `-office`, `-resi`, `lab-atlantic-rest` and the local `lab-*` worktrees).
`lab-towers-more` has One Alliance Center, named below as next in line.

**Since the comparison below:** the roof is lowered to the surveyed 126 m (plant still 130 m), and the south end
now steps down in terraces: caps at 122, 118, 114, 110 and 106 m below the main roof. The aerial shows them
([drone photo 04](https://salesforce-tower-atl-glide.floorplate.io/containers/assets/photos/exteriors/hero/salesforcetwr_drone_04_300ppi.jpg/d4a2d290fa8becfb25625426617024c0/salesforcetwr_drone_04_300ppi.jpg), leasing site, date not given): six
sloped glass caps behind a west wall whose top stays one straight diagonal. Cap depth (1.2 m) is estimated, and
the photo's projecting glass bays are not modelled.

![The terraced south end](../log/lab-large-plain/salesforce-terraces.webp)

## Salesforce Tower or Atlanta Plaza

Made before the roof and terrace change above; the table and picture show the earlier `salesforce-tower`.

950 East Paces Ferry Road (OSM tags it 960), OSM way
[536676279](https://www.openstreetmap.org/way/536676279). Compared with `samsolomon/lab-towers-office` at
`0610af08e`, rendered at High with one camera for both, matched by eye to two photographs viewed beside the
renders (not committed): [Wikimedia, July 2018](https://commons.wikimedia.org/wiki/File:Atlanta_Plaza,_July_2018.jpg)
from street level, and the aerial on the [leasing site](https://salesforcetoweratl.com/).

![Salesforce Tower (left) and Atlanta Plaza (right), street and aerial cameras](../log/lab-large-plain/salesforce-compare.webp)

Cameras, `position -> target, fov` in metres in the Lab: street `-169,4,62 -> 0,62,0, 48`; aerial
`-38,66,217 -> 0,66,0, 38`. Set through `window.__lab.camera` and `controls.target`.

| | `salesforce-tower` (this branch) | `atlanta-plaza` (office branch) | Photos |
| --- | --- | --- | --- |
| Height | roof 127, plant 130 (estimated roof) | roof 126, plant 129.9 (2018 USGS 3DEP survey) | Cannot tell them apart; trust the survey |
| Crown | One straight slope to 105 m, skylight strips | Five 4 m steps, 122 to 106 m | Street: a straight edge, as here. Aerial: the slope is terraced behind that edge, as there |
| Base | Plain dark wall to about 20 m, white entrance at the south end | Glass down to a pale band at 6-7 m | Dark, unbanded lower floors, as here |
| Facade | Dark bronze with blue bands, bright south-east end | Mid-blue glass grid | Dark with bands, as here |
| Plan | Overture outline, long side 147 degrees | OSM outline, long side 147.5 degrees | Same |
| Low / High triangles | 307 / 609 | 1,078 / 2,636 | |

**Why keep this one:** the things read from City distance (dark banded colour, the straight sloped crown from
the street, the dark base, the current name) match the photographs, at under a third of the Low triangles.
**What it gets wrong that the other gets right:** the terraces on the slope, seen from above and from the south,
and a roof height taken from survey rather than estimated. Before placement, lower `ROOF` to 126 and consider
the terraces.

## Is Salesforce Tower the same building as Atlanta Plaza? Yes

| | `salesforce-tower` (this branch) |
| --- | --- |
| Street address | 950 East Paces Ferry Road NE, per the [leasing site](https://salesforcetoweratl.com/). OpenStreetMap tags the way 960 |
| OSM way | [536676279](https://www.openstreetmap.org/way/536676279), named Salesforce Tower |
| Footprint | 76.8 x 39.0 m, 2,608 m2, long side on 147.5 degrees |
| Height | 130 m, OpenStreetMap (Overture agrees). The office branch's 2018 USGS 3DEP reading is roof 126.2, plant 129.9 |
| Photo, street level | [Wikimedia "Atlanta Plaza, July 2018"](https://commons.wikimedia.org/wiki/File:Atlanta_Plaza,_July_2018.jpg), taken 15 July 2018 |
| Photo, aerial | [Leasing site drone photo 07](https://salesforce-tower-atl-glide.floorplate.io/containers/assets/photos/exteriors/hero/salesforcetwr_drone_07_300ppi.jpg/98ec13b2dedc69726cf7c13d1ec12f0b/salesforcetwr_drone_07_300ppi.jpg), date not given |

It is the same building as OSM way 536676279: the outline this model is drawn from (Overture 37815827) coincides
with that way, with the same size, area and bearing, and the office branch draws its Atlanta Plaza from the same
way. [Wikipedia](https://en.wikipedia.org/wiki/Salesforce_Tower_(Atlanta)) records Salesforce Tower as formerly
Atlanta Plaza, so the two names are one tower. The two models differ because they were drawn differently (dark
bands and a straight slope here, mid-blue glass and steps there).

Do not match by name: OSM way [268515314](https://www.openstreetmap.org/way/268515314), the one named "Atlanta
Plaza", is a different, small building (27.8 x 21.4 m) about 140 m away.

## Survey

Ranked from the Buckhead building archive the strip bakes from (Overture) by footprint × height, a stand-in
for the brief's "footprint and visibility", and named from OpenStreetMap. Lenox Square, Phipps Plaza, the Financial Center, Terminus and the condo towers are
already modelled. Visibility was judged from mapped positions and aerials, then checked in City.

![City today: the Alliance towers, the InterContinental and Salesforce Tower as plain boxes](../log/lab-large-plain/city-before.webp)

City, High, from a local copy of the existing strip build `strip-next/bake1` (not rebuilt from this branch,
and not necessarily the newest strip; it shows "Some ground colours couldn't load"). Top to bottom, as `cam=x,z,bearing,tilt,dist`:
`2400,-10800,300,55,800` (Alliance), `2250,-10200,60,55,700` (InterContinental), `3100,-10340,300,58,700`
(Salesforce Tower, the middle tower). The Whitley was not framed on its own, and the MARTA-line and GA 400
corridors were not driven.

| Overture id | Building | Footprint m² | Height m | Why |
| --- | --- | ---: | ---: | --- |
| 57fb2d5a | Two Alliance Center, 3560 Lenox Road | 2,555 | 117.6 | Named in the brief |
| c6794f10 | Three Alliance Center, 3550 Lenox Road (OSM says 3555) | 2,513 | 122 | Named in the brief |
| 84fbc1e8 | InterContinental Buckhead, 3315 Peachtree | 10,072 | 81.5 | Largest remaining box by volume, on Peachtree |
| d901cfba | The Whitley, 3434 Peachtree | 5,627 | 85 | Second largest, on Peachtree at Lenox Road |
| 37815827 | Salesforce Tower, 950 East Paces Ferry | 2,608 | 130 | Tallest remaining, by GA 400 and the MARTA line |

Passed over, although their footprints are larger than some chosen above, because they are low: b390e763
(30,198 m², 13 m, east of Phipps), bec4ab76 (23,648 m², 7 m, parking), 07a59737 (18,404 m², 13 m, parking),
689ef54c (13,136 m², 11 m), 88168254 (12,737 m², 16 m, retail), 89ad9ba9 (11,092 m², 13 m, flats) and
b95efc49 (11,038 m², 15 m, parking). The two malls in the ranking are already modelled. One Alliance Center
(010e6a28, 2,853 m², 116 m) is the next tower in line.

**Probable data error to check.** Overture 522d096e is classed `parking` with a height of 108.6 m and adjoins
Three Alliance on the south. The aerial shows a low parking deck there. It may also be where the brief's
"107 m" came from. It is not modelled.

**Heights differ from the brief.** The brief gave 125 m and 107 m for Two and Three Alliance. OpenStreetMap
gives 117.6 m and 122 m, which are used. Two's curved blade tops out at 125 m.

## Cost (lab counter)

Low and High are 2 draws each; a far form is 12 triangles and 1 draw.

| Model (`/models.html?v=`) | OSM | Footprint source | Height m and source | Low | High | Far | Draws L/H/far |
| --- | --- | --- | --- | ---: | ---: | ---: | --- |
| `two-alliance` | [way 536826193](https://www.openstreetmap.org/way/536826193) | Sized from Overture 57fb2d5a; slab split from aerial | 117.6, OSM; blade tip 125 estimated | 258 | 798 | 12 | 2/2/1 |
| `three-alliance` | [way 536711659](https://www.openstreetmap.org/way/536711659) | 68 x 38 m from Overture c6794f10 | 122, OSM | 482 | 1,768 | 12 | 2/2/1 |
| `intercontinental` | [way 268403538](https://www.openstreetmap.org/way/268403538) | Esri aerial, by eye (Overture 84fbc1e8 for the survey) | 81.5, Overture | 760 | 2,480 | 12 | 2/2/1 |
| `whitley` | [relation 7691476](https://www.openstreetmap.org/relation/7691476) | Podium is the Overture d901cfba outline; slab and wings from aerial | 85, Overture (OSM agrees) | 925 | 2,665 | 12 | 2/2/1 |
| `salesforce-tower` | [way 536676279](https://www.openstreetmap.org/way/536676279) | Overture 37815827 outline | 130, OSM; roof 126, USGS 3DEP 2018 | 372 | 762 | 12 | 2/2/1 |

Bytes, Low / High: two-alliance 17,292 / 51,300; three-alliance 35,244 / 128,544; intercontinental 54,720 /
179,280; whitley 68,502 / 196,542; salesforce-tower 25,800 / 50,220. Low totals 2,797 triangles. The Whitley's Low is over the 60 KB ceiling the condo towers use. High is 2 to 3.7 times Low.
Walls use `curtainGlass` or `precast` from the material library. No textures. City program counts were not
measured.

## Far forms

Each far form is the shared box, turned and sized to the tower, shown in the Lab as `?v=<id>-far` with the same
cameras as the model. It has no night state. Below, High models above and far forms below, from `¾ front`:

![Five models and their far forms](../log/lab-large-plain/far-forms.webp)

They lose every crown and blade, and the InterContinental and Whitley lose their wings and podiums. The Two and
Three Alliance boxes render darker than their models; lighten those two colours before placement.

## What The Whitley rests on

**No daytime photograph of it was found.** The model rests on:

- One [Marriott](https://www.marriott.com/en-us/hotels/atllu-the-whitley-a-luxury-collection-hotel-atlanta-buckhead/photos)
  exterior at dusk, from about the west: the saw-tooth bays, the two piers with a column of windows each, the
  curved glass wing and the amber light.
- Esri World Imagery, a top view: the slab's turn and length, the north wing and the porte-cochère.
- Overture d901cfba: the podium outline, 85 m and 22 floors.

So its brown, its glass colour and anything on the faces the dusk photo does not show are guesses. Get a
daytime photograph before placing it.

## Stills

Each sheet is High day, High night, Low day and Low night from the opening view (`¾ front`). Add `&q=low` or
`&night=1` to the URL.

- ![Two Alliance](../log/lab-large-plain/two-alliance.webp) `/models.html?v=two-alliance`
- ![Three Alliance](../log/lab-large-plain/three-alliance.webp) `/models.html?v=three-alliance`
- ![InterContinental](../log/lab-large-plain/intercontinental.webp) `/models.html?v=intercontinental`
- ![The Whitley](../log/lab-large-plain/whitley.webp) `/models.html?v=whitley`
- ![Salesforce Tower](../log/lab-large-plain/salesforce-tower.webp) `/models.html?v=salesforce-tower`

## Sources (links only, nothing copied; all viewed 30 December 2026)

Plans: Overture footprints above, OpenStreetMap
[536826193](https://www.openstreetmap.org/way/536826193),
[536711659](https://www.openstreetmap.org/way/536711659),
[268403538](https://www.openstreetmap.org/way/268403538) and
[536676279](https://www.openstreetmap.org/way/536676279), and Esri World Imagery for roof plans.

Publication dates were not recorded unless one is given.

| Building | Day | Night or dusk | Lighting seen |
| --- | --- | --- | --- |
| Two Alliance | [Smallwood](https://smallwood-us.com/projects/two-alliance-center/): street, crown from below, lobby | The dusk image on the same page, **which looks like a rendering**. Photo thumbnails seen in an image search, source pages not opened: [LoopNet](https://www.loopnet.com/Listing/3560-Lenox-Rd-NE-Atlanta-GA/26534798/), [Beck](https://www.beckgroup.com/projects/two-alliance-center/) | White line up the blade, scattered office windows, bright lobby |
| Three Alliance | [Turner](https://www.turnerconstruction.com/projects/three-alliance-center) gallery: two facade angles, entrance and lobby | **No night view of the tower found**; the same gallery shows the lobby lit at dusk | Warm white lobby. The tower's lit windows are illustrative |
| InterContinental | [Kintetsu](https://kintetsu.com/hotel/intercontinental-buckhead-atlanta/) (arrival court, 2023) | [IHG](https://www.ihg.com/intercontinental/hotels/us/en/atlanta/atlbh/hoteldetail/directions), [Fairflight](https://www.fairflight.de/hotels/intercontinental-buckhead-atlanta-hotel) | Lit copings, upright lamps on the middle crown, lit ledges up the end bays, warm shop fronts |
| The Whitley | No day photo found; shape from the dusk photo and the aerial | [Marriott](https://www.marriott.com/en-us/hotels/atllu-the-whitley-a-luxury-collection-hotel-atlanta-buckhead/photos) (dusk, from about the west) | Amber rooms, a full column of lit windows in each pier, curved glass wing |
| Salesforce | [Wikimedia, July 2018](https://commons.wikimedia.org/wiki/File:Atlanta_Plaza,_July_2018.jpg), [leasing site](https://salesforcetoweratl.com/) | [Salesforce media](https://www.salesforce.com/news/media-collection/real-estate/) (dusk) | Short runs of lit floors, a row of lamps under the crown |

Gaps: night photographs from two angles were not found for any of the five. **The Whitley has no day
photograph**, against the landmark rule: Bing image searches returned unrelated pictures, the Marriott page
offered one exterior, hotelmanagement.net and LoopNet refused scripted requests, the Marriott newsroom page
had no usable image and the Whatnow articles showed interiors or unrelated pictures. Its day colours are
judged from a dusk photograph, so check them first. Street View was not used.

## Estimated, and left out

Every plan division, floor count used for window rows, colour and lamp position is estimated from the photos.

- **Two Alliance:** slab split, lower roof 107 m, blade curve and width, canopy. No tenant sign.
- **Three Alliance:** 68 × 38 m, panel positions (random), lobby height, roof screen and plant.
- **InterContinental:** tower 66 × 21 m, end bays 77 m, and every low wing, ballroom and pool position
  (read from the aerial to a few metres). No hotel sign.
- **The Whitley:** slab length, the 72 m north wing, tooth size, podium height 11 m (one height for the whole
  outline), curved wing and porte-cochère.
- **Salesforce:** where each terrace ends along the long side (5.4 m apart, as the office branch drew them),
  cap depth, the 105 m south tip, plant outline. No company sign.

The Whitley's and InterContinental's low wings are the least certain parts. Check all five compass facings
and footprints again before any City placement.

## Not done

- **City survey:** three framed views only (above), not a walk of the four corridors.
- No matched City render, `test:perf` or `pnpm review`.

## Build log

Five plain boxes in Buckhead now have shapes of their own in the Model Lab: Two Alliance Center's curved
glass blade, Three Alliance's scattered tilted panels, the InterContinental's lit crown, the Whitley's
saw-toothed brown slab and Salesforce Tower's sloped dark wedge with its stepped glass end. Together they cost 2,797 triangles on Low
and two draws each. The surprise was the names: the tallest "box" was Atlanta Plaza of 1986, and one of the
largest was the old Buckhead Ritz-Carlton. A second-angle check caught the InterContinental's low wings
placed about 19 m off, because they had been read from the aerial without moving them to the tower's centre.

## Checks

`cd web && npx vitest run src/models` (235 passed) and `npx tsc --noEmit` (exit 0), on the final code through
the Studio lock. Earlier stills and test runs today were short runs not registered with the lock.
