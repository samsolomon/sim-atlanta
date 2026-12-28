# Lab: The Big Fish (Refs #1228)

Model Lab only: `/?view=models&v=big-fish`. No City placement.
Code: `web/src/models/landmarks/big-fish.ts`.

## Cost
| Form | Triangles | Draws | Geometry bytes (packed) |
|---|---|---|---|
| Low | 218 | 1 | 13,080 |
| High | 2,002 | 1 | 120,120 |
| Far (`createBigFishFar`) | 35 | 1 | 1,890 |

No textures. The one mesh reuses the existing `nightWash` hook, so no new program is expected; confirm at
placement by diffing `__perf.programs()`. The mesh is outside the static batch, and High no longer uses the
library's aged copper.
Running total against the 21,932 Low join budget (worker B): 218 full form, 35 far form;
cumulative 1,100 with the Theatre (882).

## Sources (links only, nothing copied)
Current verdigris finish: [Livable Buckhead](https://livablebuckhead.com/developments/the-great-fish-2/),
[Alamy, from below](https://www.alamy.com/fish-market-on-pharr-road-in-buckhead-at-peachtree-in-atlanta-georgia-image5197666.html),
[Pinterest, with the tail](https://www.pinterest.com/pin/375698793930812313/).
Shape from older photos taken before it weathered green:
[restaurant](https://atlantafishmarket.com/about/), [Modern Luxury](https://www.modernluxury.com/best-seafood-atlanta/).
No reliable night photo of the fish was found. The older photos are in low sun.

## Dimensions
- Height 19.8 m from the published 65 ft, checked roughly against the restaurant eave in photos.
  Other claims run from 60 to 90 ft; "nine storeys" in the issue reads high.
- Estimated by photo scale: spine curve, girth about 5 m, thickness 0.58 of side width, fins,
  tail piece 9 m toward the door, rockery.
- Position: OSM artwork node 3021546493 (`FISH_FRAME`). Which way it faces in world terms is
  not set; placement must orient the side view toward Pharr Road.

## Lighting
No night photograph of the fish was found, so what real nights look like is not known here. The model
shows a warm uplight from the rockery fading up the body, and glinting eyes. Both are invented.
The restaurant and its name sign are not part of this model.

Low has only been seen in close Lab views, and the far form has not been drawn on screen.

## Stills
`docs/log/lab-village/fish-*.jpg`. Builder hours: about 0.2.
