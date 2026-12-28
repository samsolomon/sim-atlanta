# Resurgens Plaza above the Lenox tunnel

The main roof sits about 97 m above the surrounding street, with a mechanical room another 6 m higher. A blanket exclusion removed the entire office because much of it stands directly above the tunnel. The strip now admits only the measured footprints above covered track. The east wing loses its corner at the portal and the low annex stops before the platform.

## Evidence and estimates

The source is [USGS Georgia Statewide B3 2018](https://s3-us-west-2.amazonaws.com/usgs-lidar-public/GA_Statewide_B3_2018/ept.json), sampled in Five Points coordinates with the corridor EPT reader. B2 yielded no points here. The B3 rectangle from (2960, −10440) to (3410, −10060) contained 944,163 points. Elevations are in metres NAVD88. Ground-class returns within eight metres outside the mapped parent have a median of 281.8 m. The two ends differ in street grade by about two metres.

| Part | Evidence | Adopted elevation |
|---|---|---:|
| Centre of 1afb2077 | 7,547 returns two metres inside the slab between the wing joints, median 379.18 | 379.2 |
| Mechanical room | 1,875 points between 384 and 387 m across the parent, median 385.01 | 385 |
| West and east bd4d183d | 1,394 and 1,731 inset returns, medians 324.16 and 323.79 | 324.2 and 323.8 |
| Adjoining 43f85062 | 1,404 returns at 295.4–295.8 m and 517 at 290.7–291.3 m, medians 295.57 and 290.95 | 295.6 and 291 |

The [daylight view from Zeller](https://zeller.us/portfolios/resurgensplaza/) shows an estimated 63 × 38 m central slab on a 101 × 38 m base, stone piers around dark bays and a setback rooftop room estimated at 30 × 22 m. [The terrace at dusk, page 2](https://platform.reverecre.com/api/project-file/26a12c2d-f4ac-47ec-b8ed-383c06dc8351/Investment%20Summary_Resurgens%20Plaza.pdf#page=2) shows warm light at the foot of the piers and scattered lit offices. Full-night coverage remains uncertain. The existing stone palette and procedural windows give illustrative lighting. The solid base simplifies the open parking levels. No photo or new texture ships.

The annex has two distinct roofs over 926 m². Extending solid walls along the narrow link would fill the platform. Keep generic extrusions off Lenox 276210dc and Buckhead 0290f672 and 4fb86057 to preserve platforms, the concourse and median openings. Lindbergh d7741291 and 30c315dd would duplicate the hall or fill the cut. The small e805d949 and cbb37a6b remain clear of track. Armour belongs to the yard build.

## Reproduction

This is opt-in strip pipeline work. Regenerate the strip from the pinned 18 November 2026 archive, audit the paired release and run the staged tests in `pipeline/scripts/test_tile_strip.py` with `STRIP_WORLD`, `I285_STRIP` and `TILE_INDEX`. Repack the candidate against the application proofs and rebuild with the new pin. Normal builds keep the strip off.

## Lindbergh north cover

[Georgia Statewide B2 2018](https://s3-us-west-2.amazonaws.com/usgs-lidar-public/GA_Statewide_B2_2018/ept.json) class 2 returns show a street on either side of the cut and a level crossing above the closed bores. These medians use 6 m across by 10 m along the tracks. Offsets are relative to the plaza centre, positive east and south. A dash means no ground sample.

| Along | 24 m west | 12 m west | 6 m west | Centre | 6 m east | 12 m east | 24 m east |
|---|---:|---:|---:|---:|---:|---:|---:|
| −150 m | 265.9 | 266.1 | 266.2 | 266.2 | 266.3 | 266.3 | 266.5 |
| −140 m | 266.0 | 266.1 | 266.3 | 266.3 | 266.3 | 266.3 | 266.6 |
| −130 m | 266.0 | 266.3 | 259.7 | 259.8 | — | 266.2 | 266.3 |
| −120 m | 265.6 | — | 259.7 | 259.7 | — | 265.8 | 266.3 |

The old excavation continued roughly 110 m beyond the back wall. The new excavation ends one sample behind it. The rest stays reserved as covered ground. The two mouths remain 30 m apart along z. The cover continues the station street 6.4 m above the bed with vertical returns. Both soffits keep 4.7 m clearance.

The apparent paint smudge south of the platforms survived switching off the sun shadow. Resetting the surface normals removed it. The terrain was lowered at runtime but still shaded like the former step from 259.7 to 264 m. Lowered vertices at the station now use the rail grade for their normals. This leaves surrounding street slopes alone.

At the west lip the old steep triangle produced a detached ink line. The retaining apron now reaches the mouth. The cover and apron share vertices at each change of grade so the ink pass cannot see through a seam. The bed colour runs under the apron and stops beneath the road deck, preventing surface path paint from crossing the exposed floor.
