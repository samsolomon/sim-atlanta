# Lab: Atlanta Tech Village (Refs #1228)

Model Lab only: `/?view=models&v=tech-village`. No City placement.
Code: `web/src/models/landmarks/tech-village.ts`.

## Cost
| Form | Triangles | Draws | Geometry bytes (packed) |
|---|---|---|---|
| Low | 440 | 2 | 23,760 |
| High | 1,731 | 2 | 127,866 |
| Far (`createTechVillageFar`) | 52 | 1 | 2,808 |

No textures, no new programs. Library surfaces on High only.
Running total against the 21,932 Low join budget (worker B): 440 full form, 52 far form;
cumulative 1,540 with the Theatre (882) and the Big Fish (218).

## Sources (links only, nothing copied)
Day: [Browder + LeGuizamon, aerials](https://blaengineers.com/project-items/atlanta-tech-village/),
[Atlanta Business Chronicle](https://www.bizjournals.com/atlanta/inno/stories/inno-on-fire/2021/06/04/atlanta-innos-2021-fire-awards.html),
[Yelp, street](https://www.yelp.com/biz/atlanta-tech-village-atlanta-3).
Dusk: [Metro Atlanta Chamber](https://metroatlantachamber.com/built-for-business/),
[Buckhead.com, forecourt](https://www.buckhead.com/buckheads-david-cummings-atlanta-tech-village/).

## Lighting seen
Dusk: warm interiors in the ribbon glass and the two lower floors, lit soffit and columns, dark name sign.
The model matches those. The silver bands still catch sky light in the photos; here they go dark with the night.

## Dimensions
- From OSM: way 244094458 (footprint, five levels). The front curve is smoothed from that outline and photos.
- Estimated: floors 4 m, roof 21.6 m, roof houses to 27.4 m, 4 m recess behind the columns,
  column, umbrella and patio positions, name sign 16 m long.
- The roof deck, plant and forecourt are simplified; the corner logo and tenant signs are left off.

## Left for placement
`VILLAGE_FRAME` gives origin and axis. The forecourt is flat and will need draping; the drive under the
southeast end is not modelled.

Low has only been seen in close Lab views, and the far form has not been drawn on screen.

## Stills
`docs/log/lab-village/village-*.jpg`. Builder hours: about 0.3.
