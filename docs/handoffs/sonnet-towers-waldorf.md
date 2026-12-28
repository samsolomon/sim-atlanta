# Waldorf Astoria Atlanta Buckhead (Model Lab)

Refs #1228. `?view=models&v=waldorf` (or `/models.html?v=waldorf`). Lab only: no City placement.
It comes with the shared tower kit, `web/src/models/landmarks/tower-kit.ts`, which the other four
towers build on. Cherry-pick this commit first.

![High day and night, Low day and night](../log/sonnet-towers/waldorf.webp)

## Sources (linked, not copied)

- Day, from the street: <https://commons.wikimedia.org/wiki/File:The_Mansion_on_Peachtree,_Buckhead_GA.jpg>
- Day, aerial and garden side, and the entrance canopy: <https://www.ramsa.com/projects/project/waldorf-astoria-atlanta-buckhead>
- Dusk skyline with the windows lit: <https://theluxuryrealtorgroup.com/condos/waldorf-astoria-residences-buckhead>.
  That page also shows a "Waldorf Astoria Residences" picture that looks like a rendering of a
  different building. I did not use it.
- Closer crown and bays: <https://www.atlantaskyrise.com/condo/Waldorf-Astoria-Buckhead-Atlanta>
- Dusk, the tower in the skyline: <https://www.buckhead.com/properties/sleek-modern-condo-at-the-waldorf-astoria-residences/>
- Outline: OpenStreetMap way 268014809.

**Night light seen.** At dusk, warm light shows in a scattered share of windows, the lower floors are
brighter, and the crown reads pale against the sky. I found no full-night close-up of the tower, so
the lit share and the crown's glow are estimates.

## Dimensions

- **Height 176.8 m** (580 ft, 42 floors): CTBUH's figure, as listed in #1228. Cross-check: 42 published floors × about 4.2 m = 176 m (hotel and residence floors plus crown). Not surveyed and no lidar used.
- **Estimated** by eye from the photographs: the tier tops (21, 58, 124, 152 and 170 m), tier
  widths (34 down to 24 m), corner cuts, lower wings (13 m), crown (170 to 176.8 m), bay, balcony
  and canopy sizes, and colours. The floor pitch is about 4.05 m (tier height divided by rows).
- The wing outline is a six-point simplification of the OSM polygon. The roofs are flat: the
  wings' pitched roofs and the garden are not modelled.

## Cost

| Form | Triangles | Draws | Geometry bytes |
|---|---:|---:|---:|
| Low | 1,037 | 2 | 55,998 |
| High | 2,191 | 2 | 151,074 |
| Far (shared box) | 12 | 1 | 648, one buffer shared by all towers |

No textures and no new programs in the Lab. Low is plain vertex colour, so it can join City's
lit-wall batches (docs/facade-night.md). High paints the stone with `surfaces.limestone`, which
keeps that shell out of the batches and costs 8 bytes a vertex. Colours and normals are bytes
(`compactAttributes`). City batching and the far form are not yet tried in City.

**Running total against 21,932 Low triangles** (towers, full form): 1,037. Far form: 12.

## Checks

`cd web && npx vitest run src/models/landmarks/towers.test.ts` and `npx tsc --noEmit -p web`.
Builder time: about 0.4 hours.

## Matched view and open points

The Lab's opening view (`¾ front`) is set by eye to the angle of the day photograph. Which real
compass direction each feature faces is **not** checked against a map or imagery: check it before
City placement. Low was rendered by day and night (bottom of the sheet above). The far form is one
box in `StaticLandmarkMaterial` with the tower's colour; it has no Lab view and is untried in City.
No `docs/build-log.md` entry was added. Some listing sites refuse scripted requests (403), so open
those links in a browser.

Review round 4: the fan canopy now springs from the west wall over the doors (it had stood about
1.5 m clear of it), and `towers.test.ts` checks that. The day comparison photo is
<https://commons.wikimedia.org/wiki/File:The_Mansion_on_Peachtree,_Buckhead_GA.jpg>.
