# Lab: Buckhead Library (Refs #1228)

Model Lab only: `/?view=models&v=buckhead-library`. No City placement.
Code: `web/src/models/landmarks/buckhead-library.ts`.

## Cost
| Form | Triangles | Draws | Geometry bytes (packed) |
|---|---|---|---|
| Low (ceiling 600 / 2 / 30 KB) | 524 | 2 | 28,812 |
| High | 2,360 | 2 | 129,000 |
| Far (`createBuckheadLibraryFar`) | 40 | 1 | 2,160 |

No textures. The night wash reuses the existing `nightWash` hook, so no new program is expected; confirm
at placement by diffing `__perf.programs()`. The washed mesh is double-sided and outside the static batch.

Running total against the 21,932 Low join budget: this model 524 and the St. Regis 771 make 1,295; on the
coordinator's base of about 10,800 for all buildings that is about 12,100. The far forms (40 and 60) have
been tested for size only and never drawn on screen.

City program count on this branch (`__perf.programs()`, clock pinned 14:00): Low 81 at the default open and 80
on the full board; High 96 and 94. No City module imports these models, so this is unchanged by them; what
placement would add is still unmeasured.

## What is in it
The 1989 Scogin Elam and Bray branch: the slate-shingled block and long reading wing, skylight drum,
metal wing roof with solar panels, two open steel frames at the street, the two curved sails on leaning
portals, the slatted entrance canopy, path lights, and **The Storyteller** (stag-headed figure on a log,
two-lantern staff, three dogs), which moved here from the theatre's park in 2017
([Rough Draft](https://roughdraftatlanta.com/2017/05/09/bcid-unveils-sculpture-loudermilk-park/)).

Left out: the round window in the walkway wall, interiors, trees and parking. No name sign or logo.

## Sources (links only, nothing copied)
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
  sail tops 13 m, sail widths and curve, frames, portals and canopy.
- The Storyteller's exact spot is estimated; no OSM node was found.

## Lighting
The photos found are dusk views from around the building's opening: a pale, cool glow on the sail
undersides, small ground lights along the walk, lit glass and a lit canopy. No current night photo was
found, so present-day lighting is unverified. The model keeps the sails faint and lets the ground lamps,
drum, glass and entrance canopy carry the night. The shared night wash is warm only, so its light is
amber where the old photos show a cooler one.

## Stills
`docs/log/lab-village/library-*.jpg`. Builder hours: about 0.6 (estimate).
