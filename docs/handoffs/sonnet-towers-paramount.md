# The Paramount at Buckhead (Model Lab)

Refs #1228. `?view=models&v=paramount` (or `/models.html?v=paramount`). Lab only: no City placement.
Cherry-pick after the Waldorf commit, which holds the shared tower kit, and in the order
Ritz, Park Avenue, Paramount, Buckhead Grand (each adds a line to `landmark-scene.ts`).

![High day and night, Low day and night](../log/sonnet-towers/paramount.webp)

## Sources (linked, not copied)

- Day, the whole tower and stepped top: <https://jennifersherrouse.com/paramount-at-buckhead/>
- Dusk, looking up from the lit entrance: <https://www.hanoverlandarch.com/southeast/paramount-at-buckhead>
- Day, the entrance and curved balconies: <https://spaceintown.com/developments/paramount-at-buckhead>
- Outline: OpenStreetMap way 536708608.

**Night light seen.** At dusk the entrance, lobby and low uplights are warm and bright; the upper windows mostly reflect the sky. The share of lit windows upstairs is an estimate, and the setback uplights are not modelled.

## Dimensions

- **Height 146 m** (478 ft): published. OpenStreetMap: 144 m, 40 floors (40 × 3.6 m = 144 m, plus the penthouse roof). Not surveyed and no lidar used.
- **Estimated** from the photographs: shaft and centre-bay plan, setbacks (124, 131, 139, 143 m),
  balcony bow (1.5 m), podium (11 m) and colours. Floor pitch 3.5 m.

## Cost

| Form | Triangles | Draws | Geometry bytes |
|---|---:|---:|---:|
| Low | 1,066 | 2 | 57,564 |
| High | 2,910 | 2 | 157,140 |
| Far (shared box) | 12 | 1 | 648, one buffer shared by all towers |

No textures, no library paint and no new programs in the Lab. Colours and normals are bytes
(`compactAttributes`). City batching and the far form are not yet tried in City.

**Running total against 21,932 Low triangles** (towers so far, full form): 3,773 (+1,066). Far forms: 48.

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

Review round 2: the lit doors and canopy now sit on the podium wall, not behind it. `towers.test.ts` casts a ray to check it, and
[the still](../log/sonnet-towers/round2-fixes.webp) shows it.
