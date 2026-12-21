# Far house Christmas lights

Refs #1057. The Christmas lights worker owns the feature branch `samsolomon/xmas-far`. The Studio lead owns integration. The measured code is `fca4e070e`, based on `cf302cd9e`.

The far-house share targets 65%, with the existing lower rate for apartment-style homes and the Oakland Cemetery exclusion. Roofs can light without a mapped street frontage. The existing facade shader places warm points on marked roof triangles. The mesh builder now marks opposing slopes. The near-house decoration share stays at 35%.

The facade shader is byte-identical to main. Its existing `vec2 vFarHoliday` accounts for two of the 13 custom scalar varying components before three.js varyings and driver packing. The density policy runs in the mesh builder. A future shader could use a different point placement representation. The current point needs two barycentric components, and the existing scalar `vStyle` is set to the common roof style on marked triangles.

[Midtown at 1.58 km](../log/xmas-far/01-wide-night.jpg) · [Ansley Park phone](../log/xmas-far/02-phone-night.jpg) · [Daylight](../log/xmas-far/03-wide-day.jpg) · [January and July](../log/xmas-far/04-season-off.jpg)

The wide still at `cam=844,-3733,65,12,1580` frames 137 residential houses on the far model. The camera frames 35 facing roof marks on main and 153 on head before depth occlusion. Across all active far house meshes, the roof marks go from 1,077 to 4,492. The points share existing packed triangle attributes. The Ansley Park Low still uses `cam=1128,-4347,65,12,1580` at 384 × 692 and shows the glow on roofs without bloom. Both night comparisons use December 22 at 8 p.m. ET.

The house-roof light uniform was off at `2027-01-07T00:00:05-05:00` and `2027-07-14T23:00:00-04:00` in City. The daylight comparison uses the same Midtown camera at 2 p.m. ET on December 22.

## High east walk

| Interleaved pair | Main peak MiB | Head peak MiB | Main after GC MiB | Head after GC MiB |
| --- | ---: | ---: | ---: | ---: |
| 1 | 446 | 449 | 426 | 426 |
| 2 | 456 | 452 | 426 | 426 |
| 3 | 445 | 460 | 426 | 426 |
| Median | 446 | 452 | 426 | 426 |

All six runs drew 85 calls and 97 programs and peaked at 281.9 MiB of geometry. Main and head adopted their own downtown street bakes from the same inputs. Low Christmas Midtown matched main at 1,525,981 triangles, 77 calls, 82 programs and 296 MiB after GC.

| Other Low views | Triangles | Calls | Programs | Geometry MiB | End heap after GC MiB |
| --- | ---: | ---: | ---: | ---: | ---: |
| Default Centennial | 1,250,431 | 161 | 81 | 141.9 | 287 |
| July east walk | 1,331,669 | 63 | 80 | 178.4 | 330 |

Triangles, calls, programs and geometry matched main. The July east walk peaked at 359 MiB on both builds and ended at 329 MiB after GC on main and 330 MiB on head.

Full December 22 clock and weather sweeps compiled zero programs after ready on either build. Both sweeps stayed at 97 programs on High and 81 on the Low opener. Low Christmas Midtown held at 82.

Release packaging needs `pnpm data:bake` and a rebuild of `web/dist`. The downtown transport bake fingerprint includes site code.
