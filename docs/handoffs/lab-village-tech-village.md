# Lab: Atlanta Tech Village (Refs #1228)

Model Lab only: `/?view=models&v=tech-village`. No City placement.
Code: `web/src/models/landmarks/tech-village.ts`.

## The silver: no library metal exists
The request was a library metal with a soft broad highlight. The material library has none, and adding one
changes shared shaders, which Lab work does not. So the silver is a Lab-local `MeshPhongMaterial` (specular
`#a5a39b`, shininess 4), the recipe City already uses for the Capitol's gold leaf. It is High only: Low keeps the
silver colour in its two ordinary draws, with no highlight. Switching the highlight off lifts 4,600 to 12,000
pixels of a half-size still by up to 18 to 34 levels of 255. What placing it in City costs in shader programs is
not measured.

## Cost
| Form | Triangles | Draws | Geometry bytes (packed) |
|---|---|---|---|
| Low | 541 | 2 | 29,214 |
| High | 2,288 | 3 (one is the silver) | 154,128 |
| Far (`createTechVillageFar`) | 52 | 1 | 2,808 |

No textures. Library surfaces (brick) on High only.
Running total against the 21,932 Low join budget (worker B): 541 full form, 52 far form;
cumulative 1,641 with the Theatre (882) and the Big Fish (218).

## What is in it
- Silver bands and dark bronze ribbon glass along the whole Lenox Road side, round the curved corner and along
  the wavy front, with the building's name on the top band at both ends. No logo.
- Two recessed lower floors behind round silver columns. At the southeast end the ground floor is open: a drive
  runs under the floor above, past a corner column.
- Brown brick bands between dark ribbon windows on the southeast side and the back only.

## Sources (links only, nothing copied)
- [Browder + LeGuizamon project page](https://blaengineers.com/project-items/atlanta-tech-village/), with
  [aerial 1](https://blaengineers.com/wp-content/uploads/2024/05/Atlantatechvillage.jpg) (Lenox side and front) and
  [aerial 2](https://blaengineers.com/wp-content/uploads/2024/05/Atlantatechvillage2-new.jpg) (front and brick side).
- [Metro Atlanta Chamber dusk photo](https://metroatlantachamber.com/wp-content/uploads/2022/11/Atlanta-Tech-Village-Buckhead10-edited-2.jpg),
  from [this page](https://metroatlantachamber.com/built-for-business/).

## Lighting
Dusk photo: warm interiors in the ribbon glass and lower floors, lit soffit and columns, pale silver bands still
catching the sky, dark name sign. The Lab has no dusk, so the stills use its Night. At High the silver keeps a
faint cool glow that stands in for the sky; at Low the bands go dark and the columns glow warm with the lamps.

## Dimensions
- From OSM: way 244094458 (footprint, five levels). The front curve is smoothed from that outline and photos.
- Estimated: floors 4 m, roof 21.6 m, roof houses to 27.4 m, 4 m recess, the drive (16 m deep from x = 11.5,
  4.2 m high), column, umbrella and patio positions, name signs 16 m long.
- The roof deck, plant and forecourt are simplified; tenant signs are left off.

## Left for placement
`VILLAGE_FRAME` gives origin and axis. The forecourt and drive are flat and will need draping. The ramp beside
the forecourt, the raised terrace and the hedges are not modelled. The far form has not been drawn on screen.

## Stills
`docs/log/lab-village/village-*.jpg`: `village-day-quarter` and `village-night` match aerial 1,
`village-day-front` and `village-night-front` match aerial 2.
