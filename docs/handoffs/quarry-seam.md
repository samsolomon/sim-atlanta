# #1142 · Downtown meets the south band west of Corey Tower

Owner: quarry-seam worker. Base: `f2221b8e8`. Keep this draft out of R64.

The join runs east–west at City z = 700 m. The reference camera is almost parallel to the join, so it appears vertical. The downtown and south-band `ground.i16` files match at all 401 shared nodes from x = −1000 to +1000 m. The two area meshes now share the normals of their paired edge vertices on the rendered LOD. The visible grass step at Capitol Gateway came from texture paint. Downtown has the full eastern Memorial Drive Greenway meadow, with RGB (165, 180, 110) in the ground map. The south-band packet has the separate western lawn and showed base fill (181, 189, 151) east of Martin Street. The eastern polygon now supplies both maps at the join. The downtown tree batches retain their placements and can overhang the southern edge after the south band mounts.

## Full seam audit

The point crop lost nine at-grade source crossings on the downtown side. The counts below come from projecting the pinned Overture source ways and intersecting each centerline with z = 700, then comparing against the staged road and at-grade transport runs.

| City x at the join (m) | Source crossing restored |
| ---: | --- |
| −731.81 | Service aisle |
| −610.25, −604.01, −593.76 | Ted Turner Drive southbound and two adjacent walks |
| −229.02 | Sidewalk near Pryor Street |
| 122.07, 125.55 | Washington Street cycle track and sidewalk |
| 717.55, 725.39 | Martin Street and its east sidewalk |

The south-band packet contributed 63 centerline hits over the same span, including separately mapped paths and freeway ways. For matched at-grade crossings, paint uses the approach tangent beyond the boundary and retains the original south-band road positions. This closes the oblique cap in Martin Luther King Jr. Drive and the small road-edge notches beside the Ted Turner Drive crossing. Washington Street's close camera is partially occluded by buildings. Its centerlines were checked offline. The remaining clipped motorway ramp at x = 403.55 m belongs to the Connector corridor render, which supplies its own pavement. The Ted Turner Drive inspection also showed a separate base-fill/paved parcel boundary where the land-cover inventories differ. This patch carries over the mapped eastern Greenway parcel.

## Reproduction

Regenerate downtown City data, then run `pnpm data:grade`, `pnpm data:bake`, and rebuild the web app. With the existing raw inputs, the narrow data regeneration is `.venv/bin/python pipeline/scripts/vignette.py downtown` followed by `.venv/bin/python pipeline/scripts/downtown_parts.py`. Both ground grids keep their original bytes.

- [Corey Tower daylight](../log/quarry-seam/day.jpg) and [full night](../log/quarry-seam/night.jpg) use `cam=765,666,259,62,150` with camera zoom 0.58 in dev.
- [Close High](../log/quarry-seam/close-day.jpg) and [close Low](../log/quarry-seam/close-low.jpg) use `cam=751,692,259,62,150`.
- [Ted Turner Drive](../log/quarry-seam/ted-turner-day.jpg) uses `cam=-600,700,270,65,150`.
- Captures use December 18, 2026, at 14:00 and 22:00 Eastern, with clear weather and a paused clock.
