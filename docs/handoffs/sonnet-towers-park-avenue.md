# Park Avenue Condominiums (Model Lab)

Refs #1228. `?view=models&v=park-avenue` (or `/models.html?v=park-avenue`). Lab only: no City placement.
Cherry-pick after the Waldorf commit, which holds the shared tower kit, and in the order
Ritz, Park Avenue, Paramount, Buckhead Grand (each adds a line to `landmark-scene.ts`).

![High day and night, Low day and night](../log/sonnet-towers/park-avenue.webp)

## Sources (linked, not copied)

- Day, the crown and rounded balconies: <https://structurae.net/en/structures/park-avenue-condominiums>
- Day, from the street: <https://jennifersherrouse.com/park-avenue/>
- Day, the arched entrance: <https://blog.atlantafinehomes.com/2024/05/extraordinary-high-rise-home-at-buckheads-park-avenue/>
- Outline: OpenStreetMap way 268512262.

**Night light seen.** I found **no reliable night photo** of the tower. The night look (about one window in seven lit, warm) is an estimate.

## Dimensions

- **Height 148 m** to the crown (486 ft): published. **132 m** main roof and 44 floors: OpenStreetMap. The two agree if 132 m is the roof (44 × 3.0 m) and the crown adds 16 m. Not surveyed and no lidar used.
- **Estimated** from the photographs: the pier and balcony layout, crown stages (137 to 143 m),
  round-headed pylon and medallion (6.8 m), spires, arch and colours. Floor pitch about 3 m.
- The balconies are straight slabs; the real ones have rounded ends.

## Cost

| Form | Triangles | Draws | Geometry bytes |
|---|---:|---:|---:|
| Low | 976 | 2 | 52,704 |
| High | 2,744 | 2 | 148,176 |
| Far (shared box) | 12 | 1 | 648, one buffer shared by all towers |

No textures, no library paint and no new programs in the Lab. Colours and normals are bytes
(`compactAttributes`). City batching and the far form are not yet tried in City.

**Running total against 21,932 Low triangles** (towers so far, full form): 2,707 (+976). Far forms: 36.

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

Review round 2: the back of the round crown head is now capped. `towers.test.ts` casts a ray to check it, and
[the still](../log/sonnet-towers/round2-fixes.webp) shows it.
