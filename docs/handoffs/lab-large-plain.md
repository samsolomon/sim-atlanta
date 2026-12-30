# Lab: the large plain boxes of Buckhead (Refs #1228)

Model Lab only, 30 December 2026. Nothing is placed in City, the strip or any bake. Branch
`samsolomon/lab-large-plain`. No PR opened. All five buildings are built.

## Survey

Ranked from the Buckhead building archive the strip bakes from (Overture), by footprint × height, and named
from OpenStreetMap. Lenox Square, Phipps Plaza, the Financial Center, Terminus and the condo towers are
already modelled. Visibility was judged from mapped positions and aerials, then checked in City.

![City today: the Alliance towers, the InterContinental and Salesforce Tower as plain boxes](../log/lab-large-plain/city-before.webp)

City as it is today, High, from a local copy of the 28 December strip build (`strip-next/bake1`, not rebuilt
from this branch; it shows "Some ground colours couldn't load"). Top to bottom, as `cam=x,z,bearing,tilt,dist`:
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

Passed over: a 30,198 m² block east of Phipps (b390e763, 13 m, low) and One Alliance Center (010e6a28,
2,853 m², 116 m), which is next in line.

**Heights differ from the brief.** The brief gave 125 m and 107 m for Two and Three Alliance. OpenStreetMap
gives 117.6 m and 122 m, which are used. Two's curved blade tops out at 125 m.

## Cost (lab counter; 2 draws each at both tiers)

| Model (`/models.html?v=`) | Low triangles / bytes | High triangles / bytes |
| --- | --- | --- |
| `two-alliance` | 258 / 17,292 | 798 / 51,300 |
| `three-alliance` | 274 / 20,076 | 2,424 / 179,712 |
| `intercontinental` | 760 / 54,720 | 2,480 / 179,280 |
| `whitley` | 925 / 68,502 | 2,665 / 196,542 |
| `salesforce-tower` | 307 / 21,258 | 609 / 41,166 |

Low totals 2,524 triangles. The Whitley's Low is 68.5 KB, over the 60 KB ceiling the condo towers use. Each
has a far form (`…Far()`, the shared 12-triangle box, one draw) with no Lab view. Walls use `curtainGlass`
or `precast` from the material library. No textures. City program counts were not measured.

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
| Three Alliance | [Turner](https://www.turnerconstruction.com/projects/three-alliance-center) (one angle, plus the aerial) | **None found** | Night look is illustrative |
| InterContinental | [Kintetsu](https://kintetsu.com/hotel/intercontinental-buckhead-atlanta/) (arrival court, 2023) | [IHG](https://www.ihg.com/intercontinental/hotels/us/en/atlanta/atlbh/hoteldetail/directions), [Fairflight](https://www.fairflight.de/hotels/intercontinental-buckhead-atlanta-hotel) | Lit copings, upright lamps on the middle crown, lit ledges up the end bays, warm shop fronts |
| The Whitley | No day photo found; shape from the dusk photo and the aerial | [Marriott](https://www.marriott.com/en-us/hotels/atllu-the-whitley-a-luxury-collection-hotel-atlanta-buckhead/photos) (dusk, from about the west) | Amber rooms, a full column of lit windows in each pier, curved glass wing |
| Salesforce | [Wikimedia, July 2018](https://commons.wikimedia.org/wiki/File:Atlanta_Plaza,_July_2018.jpg), [leasing site](https://salesforcetoweratl.com/) | [Salesforce media](https://www.salesforce.com/news/media-collection/real-estate/) (dusk) | Short runs of lit floors, a row of lamps under the crown |

Fresh night photographs from two angles were not available for any of the five. Street View was not used.

## Estimated, and left out

Every plan division, floor count used for window rows, colour and lamp position is estimated from the photos.

- **Two Alliance:** slab split, lower roof 107 m, blade curve and width, canopy. No tenant sign.
- **Three Alliance:** 68 × 38 m, panel positions (random), lobby height, roof screen and plant.
- **InterContinental:** tower 66 × 21 m, end bays 77 m, and every low wing, ballroom and pool position
  (read from the aerial to a few metres). No hotel sign.
- **The Whitley:** slab length, the 72 m north wing, tooth size, podium height 11 m (one height for the whole
  outline), curved wing and porte-cochère.
- **Salesforce:** roof 127 m with plant to 130 m, south tip 105 m, skylight strips. No company sign.

The Whitley's and InterContinental's low wings are the least certain parts. Check all five compass facings
and footprints again before any City placement.

## Not done

- **City survey:** three framed views only (above), not a walk of the four corridors.
- No matched City render, far-form view, `test:perf` or `pnpm review`.

## Build log

Five plain boxes in Buckhead now have shapes of their own in the Model Lab: Two Alliance Center's curved
glass blade, Three Alliance's scattered tilted panels, the InterContinental's lit crown, the Whitley's
saw-toothed brown slab and Salesforce Tower's sloped dark wedge. Together they cost 2,524 triangles on Low
and two draws each. The surprise was the names: the tallest "box" was Atlanta Plaza of 1986, and one of the
largest was the old Buckhead Ritz-Carlton. A second-angle check caught the InterContinental's low wings
placed about 19 m off, because they had been read from the aerial without moving them to the tower's centre.

## Checks

`cd web && npx vitest run src/models` (225 passed) and `npx tsc --noEmit`.
