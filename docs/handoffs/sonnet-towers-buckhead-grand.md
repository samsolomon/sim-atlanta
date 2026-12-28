# Buckhead Grand (Model Lab)

Refs #1228. `?view=models&v=buckhead-grand` (or `/models.html?v=buckhead-grand`). Lab only: no City placement.
Cherry-pick after the Waldorf commit, which holds the shared tower kit, and in the order
Ritz, Park Avenue, Paramount, Buckhead Grand (each adds a line to `landmark-scene.ts`).

![High day and night, Low day and night](../log/sonnet-towers/buckhead-grand.webp)

## Sources (linked, not copied)

The shape follows two Wikimedia Commons photographs (both CC BY-SA 4.0):

- Aerial (slab, bowed end, one-sided roof, frame and mast, two balcony columns): <https://commons.wikimedia.org/wiki/File:ABuckheadGrandBH2510-0397.jpg>
- Street, from the east (the other flat face, round balconies under the mast): <https://commons.wikimedia.org/wiki/File:Buckhead_Grand.jpg>
- Night, the lit frame and roof edge: <https://universalsteelinc.com/portfolio/buckhead-grand/buckhead-grand-at-night/>
- Outline: OpenStreetMap way 536715884.

**Night light seen.** A row of white lamps runs along the sloped roof edge, the steel frame is lit, and only a few windows are lit, warm. The model lights the rim and frame and about one window in nine.

## Dimensions

- **Height 138 m** (451 ft) to the frame tip: published. Sources give 36 or 38 floors (38 × 3.3 m = 125 m, plus about 13 m of pointed cap and frame). Not surveyed and no lidar used.
- **Estimated** from the photographs: the plan (about 45 m long and 19 m deep, turned 27 degrees
  like the outline's straight south-south-east edge; the outline is deeper than the tower looks),
  the high roof (124 m), low roof (108 m), frame, balconies and colours. Floor pitch about 3.4 m.
- The mast end is drawn as a narrow prow so the round balconies show from both sides, as they do
  in the two photographs. The roof lamps are drawn as a line; the night photograph shows separate lamps.

## Cost

| Form | Triangles | Draws | Geometry bytes |
|---|---:|---:|---:|
| Low | 1,066 | 2 | 57,564 |
| High | 2,744 | 2 | 148,176 |
| Far (shared box) | 12 | 1 | 648, one buffer shared by all towers |

No textures and no library paint. **One new shader program**: a hook on the lit mesh makes the frame
and roof lamps glow white while the windows stay warm, in the same draw. City's landmark batcher
leaves a hooked material out, so placement must either accept that or teach the batcher this glow. Colours and normals are bytes
(`compactAttributes`). City batching and the far form are not yet tried in City.

**Running total against 21,932 Low triangles** (towers so far, full form): 4,551 (+1,066; all five towers, 245,754 bytes of the 250 KB cap). Far forms: 60.

## Checks

`cd web && npx vitest run src/models/landmarks/towers.test.ts` and `npx tsc --noEmit -p web`.
Builder time: about 0.15 hours.

## Matched view and open points

The Lab's opening view (`¾ front`) is set by eye to the angle of the day photograph. Which real
compass direction each feature faces is **not** checked against a map or imagery: check it before
City placement. Low was rendered by day and night (bottom of the sheet above). The far form is one
box in `StaticLandmarkMaterial` with the tower's colour; it has no Lab view and is untried in City.
No `docs/build-log.md` entry was added. Some listing sites refuse scripted requests (403), so open
those links in a browser.
