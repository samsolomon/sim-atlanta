# Georgia State Convocation Center

OSM `way/989760078`, row 1 (`summerhill-north`). Opened September 2022; designed by Perkins&Will
with SLAM, built by Brasfield & Gorrie. Model: `web/src/city/convocation-center.ts`. Studied
2026-12-03. No third-party photo is committed.

## Sources

| Source | View | Light |
|---|---|---|
| [Perkins&Will project page](https://perkinswill.com/project/georgia-state-university-convocation-center/), hero | north-east, with the cauldron tower | dusk (blue hour) |
| Same page, exterior carousel | south-west | day, sun |
| [Commons: Georgia State Convocation Center](https://commons.wikimedia.org/wiki/File:Georgia_State_Convocation_Center.jpg), 2022-10-29 | east face | day, overcast |
| [Commons: arena interior](https://commons.wikimedia.org/wiki/File:Georgia_State_Panthers_Convocation_Center.jpg), 2023-08-15 | inside, facing the north glazing | day |
| [Brasfield & Gorrie project page](https://www.brasfieldgorrie.com/projects/georgia-state-university-convocation-center) | the same dusk shot | dusk |
| USGS NAIP, 2023-10-08; Esri World Imagery, 2026-02-02 | roof and grounds, from above | day |

## Night

Looked at again 2026-12-04. Linked only; none is committed.

| Source | View | Light |
|---|---|---|
| [University, "on a moody, cloudy night"](https://convocationcenter.gsu.edu/files/2023/10/8854-331_DSC5314-2000pixels2.jpg) ([page](https://convocationcenter.gsu.edu/plan-your-visit/)) | south-east | late dusk |
| [University, "at night"](https://convocationcenter.gsu.edu/files/2023/10/20230224MLB_GSU_Womens_Basketball_1371.jpg) ([page](https://convocationcenter.gsu.edu/about/)), file name dated 2023-02-24 | along the east glazing, looking north | night, game day |
| [Perkins&Will hero](https://perkinswill.com/wp-content/uploads/2024/12/GSU-Convocation_Hero-Horizontal-rd.jpg) | north-east | blue hour |

What they show, and what the model does:

- The concourse glazing glows in unbroken runs, and so does the tall corner glass with its ceiling.
  Modelled: every photographed run is lit whole. Until 2026-12-04 panes were lit at random, which
  read as an office block.
- Small lamps wash the foot of the brick. Modelled.
- The metal walls are dark apart from a soft wash: pale violet in the cloudy shot, strong purple and
  blue on game day, probably event colour. Not modelled: the walls stay dark.
- Interior light looks cool white at blue hour and warm white in the cloudy shot. The model keeps
  the cool white.
- A lit logo and lettering. Not drawn.

**Gap.** No night photograph shows the west side, so its window band stays dark. The two university
shots and the blue-hour shot are dusk or night close-ups; none is a full-night view of the whole
building.

## Dimensions

No published height was found. **Every height here is an estimate.**

- **Footprint** (OSM): about 75.7 × 84 m, x 231.5–307.5, z 1221.4–1305.8.
- **Roof, 332.5 m NAVD88.** Camera position, bearing, focal length and horizon were solved from
  the two Perkins&Will photos against the footprint corners; the dusk shot was also pinned to the
  cauldron tower (OSM `way/260646639`). Solves with enough constraints span 329–335 m. Putting the
  tower's lidar top (38.6 m, `south-band-plan.md` §5) at the flame gives 331.7, at its platform
  332.9–334.8. One exact-fit solve (337.5) had no redundancy and was discarded.
- **Above grade:** about 22 m on the east (grade 310.6) and 27 m on the west (305.7).
- **Estimated from unprojected photo features** (±2 m): box underside 317.5; north concourse
  window x 247–288.6, y 311.2–321.5; north-east glass notch x 296.5–306.3 up to 331.6; slot, fin
  and louvre positions; the base setbacks (1.8 m east, 1.2 m south) and notch depths (2.2 and 1.8 m).
- **Roof plant:** positions read from the aerials; sizes estimated.

## Ground

The 2018 DEM predates the building: the site was a parking lot. It is still used as is. It falls
from 310.6 on the east to 305.7 on the west, and the 2022 photo of the south face shows the same
rise toward the east. Walls run 1.2 m below the lowest grade. The entry plaza, steps and planting
are not modelled.

## Left out

Logos, lettering, the monument sign, the coloured wash on the metal, gate numbers, entry stairs, site lamps and the interior.
