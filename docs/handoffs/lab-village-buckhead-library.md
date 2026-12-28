# Lab: Buckhead Library (Refs #1228)

Model Lab only: `/?view=models&v=buckhead-library`. No City placement.
Code: `web/src/models/landmarks/buckhead-library.ts`.

## Cost
| Form | Triangles | Draws | Geometry bytes (packed) |
|---|---|---|---|
| Low (ceiling 600 / 2 / 30 KB) | 549 | 2 | 30,174 |
| High | 3,011 | 2 | 164,166 |
| Far (`createBuckheadLibraryFar`) | 40 | 1 | 2,160 |

No textures. The night light is a Lab-only copy of the City hook (`web/src/models/lab-night-wash.ts`) with a
second tint: negative weights glow in the surface's own colour. City code and shared shaders are unchanged.
**Placement in City must either reuse the shared hook (folding the second tint into it, as its own reviewed
change) or price one extra program: High would be 98 of 100.** The washed mesh is double-sided and outside the static batch.

Running total against the 21,932 Low join budget: this model 549 and the St. Regis 777 make 1,326; on the
coordinator's base of about 10,800 for all buildings that is about 12,100. The far forms (40 and 60) have
been tested for size only and never drawn on screen.

City program count on this branch (`__perf.programs()`, clock pinned 14:00): Low 81 at the default open and 80
on the full board; High 96 and 94. No City module imports these models, so this is unchanged by them; what
placement would add is still unmeasured.

## What is in it
The 1989 Scogin Elam and Bray branch: the slate-shingled block and long reading wing, skylight drum,
metal wing roof with solar panels, two open steel frames at the street, two fan-shaped sails past the east end (flat panels,
arched far edges, seams and mast ends at High) on leaning portals, the glazed V entrance canopy, path lights, and **The Storyteller** (stag-headed figure on a log,
two-lantern staff, three dogs), which moved here from the theatre's park in 2017
([Rough Draft](https://roughdraftatlanta.com/2017/05/09/bcid-unveils-sculpture-loudermilk-park/)).

Left out: the round window in the walkway wall, interiors, trees and parking. No name sign or logo.

## Sources (links only, nothing copied)
- Sail shape and dusk colour: [ArtsATL dusk photo](https://www.artsatl.org/wp-content/uploads/BuckheadBranch2.jpg).
- Street front, and the sails from the end at dusk:
  [ArtsATL](https://www.artsatl.org/rediscovering-atlantas-architecture-buckhead-branch-library/)
  (the dusk picture is also on [MSME](https://msmearch.com/?p=173)).
- Walkway under the sails, slate wall:
  [SAH Archipedia](https://sah-archipedia.org/buildings/GA-01-121-0093) and
  [Bluffton University](https://homepages.bluffton.edu/~SULLIVANM/atlanta/scogin/buckhead.html).
- Roof layout: top-down satellite imagery, looked at only.
- Storyteller: [Livable Buckhead](https://livablebuckhead.com/developments/the-storyteller-3/).

Stills beside photos: `library-day-sails.jpg` and `library-night-sails.jpg` against the ArtsATL dusk end view,
`library-day-front.jpg` against its street front.

## Dimensions
- Position and facing: OSM way 267772928 (`LIBRARY_FRAME`).
- Estimated from photos and the roof view: block and wing plans, walls 7.5 m and 6.2 m, drum 10.8 m,
  sail tops about 13 m, sail reach, spread, arch and tilt, frames, portals and canopy.
- The Storyteller's exact spot is estimated; no OSM node was found.

## Lighting
The photos found are dusk views from around the building's opening: a pale, cool glow on the sail
undersides, small ground lights along the walk, little light from the glass and a lit canopy. No current night
photo was found, so present-day lighting is unverified. The model follows the old photo: sails, canopy and path
lights glow pale and cool; the drum, glass and the sculpture's lanterns stay warm.

## Wash colour and strength (for the move to the shared hook)
All in `web/src/models/landmarks/buckhead-library.ts`. Each lit vertex carries one `aWash` weight; the size is the strength,
the sign picks the colour. Positive is the City's warm amber `(.76, .32, .08)`; negative is the surface's own
vertex colour. To move: give each negative weight that surface's colour as the per-vertex wash colour, use its
size as the strength, then swap `labNightWash` for the shared hook (one call, at the end of the create function)
and delete the Lab copy once nothing imports it.

| Surface | `WASH` key | Weight | Night colour | Vertex colour |
|---|---|---|---|---|
| Sail undersides | `sail` | -.45 | own | `#a7b7c6`, alternate panels `#96a6b6` |
| Canopy underside | `canopy` | -.4 | own | `#cdd9e6` |
| Path lights | `path` | -6 | own | `#cfe0f0` |
| Drum and wall glass | `glass` | 7 | warm | `GLASS` |
| Storyteller lanterns | `lantern` | 8 | warm | lantern colour in the file |

## Sail position and canopy
- Source: [Esri World Imagery](https://www.arcgis.com/home/item.html?id=10df2279f9684e4a9f6a7f08febac2a9) at zoom 20
  (0.124 m a pixel). The USGS NAIP export timed out (504) and the USDA server reset the connection. OSM has no
  canopy outline.
- From the aerial: a straight frame roof runs about 16 m east of the entrance canopy, then the outline flares,
  reaching some 28 m east. The model's wide end follows that.
- Inferred, not read from the aerial: the low tip at the east frame's end, from `ArtsATL BuckheadBranch1`, where
  both frames and the canopy are clear of the sail.
- **Conflict, width.** The aerial flare reads about 5.7 m wide. The dusk photo's far edge is about as wide as it
  is high above eye level, and a 5.7 m fan reads half that. The model follows the photo (about 10.5 m). The
  aerial is in shadow there and shows building lean. To side with the aerial, set the two `spread` values in
  `SAILS` to about .44 and .40.
- Canopy: line and 15 m length from the aerial; width, V angle and heights fitted to the street photo.

## Also changed in this round
Steel frames moved from z = 28.5 to 26.4 m and narrowed (east 12 m, now x -13 to -1; west 10 m, x 8 to 18).
The Front preset moved 4 m east. The two mast ends are now High only. Path lamps follow the sail line. A pin
that met a panel seam now reaches the upper sail.

## Footprint
The walls follow OSM way 267772928 to within 1.5 m, and a test holds that at both tiers. An earlier handoff called
the north face mirrored. That was wrong: it compared north-up directions with the model's street-aligned frame,
which is turned about 16.5 degrees. The wing, south end, east wall and north-west notch were up to 3.8 m out and
now follow the outline. The street face, frames, canopy and sail did not move; the Storyteller moved 1 m west with
the east wall.

## Open
The sails run along the model's x axis, parallel to the street face. A first aerial reading had them turned with
the building frame's 16.5 degrees; not settled.

## Stills
`docs/log/lab-village/library-*.jpg`. Builder hours: about 0.6 (estimate).
