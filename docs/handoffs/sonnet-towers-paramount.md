# The Paramount at Buckhead (Model Lab)

Refs #1228. `?view=models&v=paramount` (or `/models.html?v=paramount`). Lab only: no City placement.
Cherry-pick after the Waldorf commit, which holds the shared tower kit, and in the order
Ritz, Park Avenue, Paramount, Buckhead Grand (each adds a line to `landmark-scene.ts`).

![High day and night, Low day and night](../log/sonnet-towers/paramount.webp)

## Sources (linked, not copied)

The shape follows the two Wikimedia Commons photographs (both CC BY-SA 4.0):

- Street, from the south-southeast (blank south end wall, one window column, the rounded corner stack, flat top): <https://commons.wikimedia.org/wiki/File:The_Paramount_at_Buckhead.jpg>
- Aerial, the west face (stone piers, two bowed balcony stacks, the small stepped top): <https://commons.wikimedia.org/wiki/File:ATheParamountAtBH2510-0364.jpg>
- Day, the whole tower: <https://jennifersherrouse.com/paramount-at-buckhead/>
- Dusk, the lit entrance: <https://www.hanoverlandarch.com/southeast/paramount-at-buckhead>
- Day, the entrance: <https://spaceintown.com/developments/paramount-at-buckhead>
- Outline: OpenStreetMap way 536708608.

**Night light seen.** At dusk the entrance, lobby and low uplights are warm and bright; the upper windows mostly reflect the sky. The share of lit windows upstairs is an estimate, and the setback uplights are not modelled.

## Dimensions

- **Height 146 m** (478 ft): published. OpenStreetMap: 144 m, 40 floors (40 × 3.6 m = 144 m, plus the penthouse roof). Not surveyed and no lidar used.
- **Estimated** from the photographs: the shaft plan, main roof (134 m), three top steps (138, 142,
  146 m), pier and balcony positions and bow, podium (11 m) and colours. Floor pitch 3.5 m.
- **Not seen in either Commons photo:** the east face and north end wall. They repeat the west face
  and the south end wall.

## Cost

| Form | Triangles | Draws | Geometry bytes |
|---|---:|---:|---:|
| Low | 739 | 2 | 39,906 |
| High | 2,672 | 2 | 144,288 |
| Far (shared box) | 12 | 1 | 648, one buffer shared by all towers |

No textures, no library paint and no new programs in the Lab. Colours and normals are bytes
(`compactAttributes`). City batching and the far form are not yet tried in City.

**Running total against 21,932 Low triangles** (towers so far, full form): 3,428 (+739). Far forms: 48.

## Checks

`cd web && npx vitest run src/models/landmarks/towers.test.ts` and `npx tsc --noEmit -p web`.
Builder time: about 0.15 hours.

## Matched view and open points

The Lab's opening view (`¾ front`) looks from the south-southwest, showing the end wall and the
west face together. The blank wall is placed to the south from the street photograph's camera
position (on its Commons page) and the OpenStreetMap outline. Low was rendered by day and night (bottom of the sheet above). The far form is one
box in `StaticLandmarkMaterial` with the tower's colour; it has no Lab view and is untried in City.
No `docs/build-log.md` entry was added. Some listing sites refuse scripted requests (403), so open
those links in a browser.

Review round 2: the lit doors and canopy sit on the podium wall; `towers.test.ts` casts a ray to
check it. Round 3 rebuilt the tower from the two Commons photographs, so the Paramount panels in
`round2-fixes.webp` show the earlier shape.

Still weaker than the photographs: the corner balconies read darker, the second west stack is faint,
and the top floors' tall arched windows are not modelled.
