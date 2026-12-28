# Lab: The Big Fish (Refs #1228)

Model Lab only: `/?view=models&v=big-fish`. No City placement.
Code: `web/src/models/landmarks/big-fish.ts`.

## Cost
| Form | Triangles | Draws | Geometry bytes (packed) |
|---|---|---|---|
| Low | 218 | 1 | 11,772 |
| High | 2,002 | 1 | 156,156 |
| Far (`createBigFishFar`) | 35 | 1 | 1,890 |

No textures, no new programs. High is painted with the library's aged copper (no seams).
Running total against the 21,932 Low join budget (worker B): 218 full form, 35 far form;
cumulative 1,132 with the Theatre (914).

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
One draw, so nothing glows: at night the model is only as bright as the scene's night light,
and reads very dark in the Lab. If the City should floodlight it, that needs a second draw.
The restaurant and its name sign are not part of this model.

## Stills
`docs/log/lab-village/fish-*.jpg`. Builder hours: about 0.2.
