# Buckhead Grand (Model Lab)

Refs #1228. `?view=models&v=buckhead-grand` (or `/models.html?v=buckhead-grand`). Lab only: no City placement.
Cherry-pick after the Waldorf commit, which holds the shared tower kit, and in the order
Ritz, Park Avenue, Paramount, Buckhead Grand (each adds a line to `landmark-scene.ts`).

![High day and night, Low day and night](../log/sonnet-towers/buckhead-grand.webp)

**Photo sources:** [night, the lit frame and roof edge](https://universalsteelinc.com/portfolio/buckhead-grand/buckhead-grand-at-night/); [day aerials of the crown](https://www.apartments.com/buckhead-grand-condominium-atlanta-ga/yhjm56v/) (opens in a browser; refuses scripted requests).

## Sources (linked, not copied)

- Day, aerial views of the sloped crown and frame: <https://www.apartments.com/buckhead-grand-condominium-atlanta-ga/yhjm56v/>
- Day, the crown close up: <https://www.loopnet.com/Listing/3338-Peachtree-Rd-NE-Atlanta-GA/31940267/>
- Night, the lit frame and roof edge: <https://universalsteelinc.com/portfolio/buckhead-grand/buckhead-grand-at-night/>
- Outline: OpenStreetMap way 536715884.

**Night light seen.** A row of white lamps runs along the sloped roof edge, the steel frame is lit, and only a few windows are lit, warm. The model lights the rim and frame and about one window in nine.

## Dimensions

- **Height 138 m** (451 ft) to the frame tip: published. Sources give 36 or 38 floors (38 × 3.3 m = 125 m, plus about 13 m of pointed cap and frame). Not surveyed and no lidar used.
- **Estimated** from the photographs: the bowed plan, glass eave (110 m), pointed roof (to 127 m), frame,
  balcony stacks and colours. Floor pitch about 3.4 m.
- The frame reads thinner and less intricate than the real one.

## Cost

| Form | Triangles | Draws | Geometry bytes |
|---|---:|---:|---:|
| Low | 525 | 2 | 28,350 |
| High | 1,407 | 2 | 75,978 |
| Far (shared box) | 12 | 1 | 648, one buffer shared by all towers |

No textures, no library paint and no new programs in the Lab. Colours and normals are bytes
(`compactAttributes`). City batching and the far form are not yet tried in City.

**Running total against 21,932 Low triangles** (towers so far, full form): 3,953 (+525; all five towers, 213,462 bytes of the 250 KB cap). Far forms: 60.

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
