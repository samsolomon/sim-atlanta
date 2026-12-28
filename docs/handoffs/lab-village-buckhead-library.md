# Lab: Buckhead Library (Refs #1228)

Model Lab only: `/?view=models&v=buckhead-library`. No City placement.
Code: `web/src/models/landmarks/buckhead-library.ts`.

## Cost
| Form | Triangles | Draws | Geometry bytes (packed) |
|---|---|---|---|
| Low (ceiling 600 / 2 / 30 KB) | 556 | 2 | 30,540 |
| High | 2,772 | 2 | 151,248 |
| Far (`createBuckheadLibraryFar`) | 40 | 1 | 2,160 |

No textures. The night light is a Lab-only copy of the City hook (`web/src/models/lab-night-wash.ts`) with a
second tint: negative weights glow in the surface's own colour. City code and shared shaders are unchanged.
**Placement in City must either reuse the shared hook (folding the second tint into it, as its own reviewed
change) or price one extra program: High would be 98 of 100.** The washed mesh is double-sided and outside the static batch.

Running total against the 21,932 Low join budget: this model 556 and the St. Regis 777 make 1,333; on the
coordinator's base of about 10,800 for all buildings that is about 12,100. The far forms (40 and 60) have
been tested for size only and never drawn on screen.

City program count on this branch (`__perf.programs()`, clock pinned 14:00): Low 81 at the default open and 80
on the full board; High 96 and 94. No City module imports these models, so this is unchanged by them; what
placement would add is still unmeasured.

## What is in it
The 1989 Scogin Elam and Bray branch: the slate-shingled block and long reading wing, skylight drum,
metal wing roof with solar panels, two open steel frames at the street, the two fan-shaped sails (flat panels,
arched far edges, seams and mast ends at High) on leaning portals, the slatted entrance canopy, path lights, and **The Storyteller** (stag-headed figure on a log,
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

Stills beside photos: `library-day-sails.jpg` against the ArtsATL dusk end view,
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

## Open
The street-front photo (ArtsATL `BuckheadBranch1`) shows no sails and a V-shaped canopy over the entrance. The
model runs the sails along the street face and has no V canopy. That layout is an estimate and may be wrong; a
site plan or a current photo from the street would settle it.

## Stills
`docs/log/lab-village/library-*.jpg`. Builder hours: about 0.6 (estimate).
