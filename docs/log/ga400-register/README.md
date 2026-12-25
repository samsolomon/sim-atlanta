# GA 400 and Atlanta Financial Center · Refs #1244 and #1228

[Combined proof, 2960 × 5163](combined.jpg) · [Shared openings](../../../pipeline/prototypes/ga400/afc.json) · [Reproduction](../../../pipeline/prototypes/ga400/README.md)

Compare the 150 m views in both tiers and light states with the same cameras in #1246 below. The day overview at 400 m marks Buckhead's location, without placing a station. The isolated lab uses a fixed I-20 control. The held and released versions of all twelve road frames still match pixel for pixel at 1280 × 720. This tests screen continuity only. Both index choices are resident.

1. The far side of I-85 carries 484018488 into the continuation at 369529909 on one profile. The parapet meets 38985096 at the same endpoint and continues onto fill.
2. Both forks share the shoulder until there is room for the gore. Their grades blend over 40 m and the facing walls start near x 3158 and 3139.
3. At (3164,−7638) the tall pier's oriented corners sample 3.6 m to the I-85 slab and about 5.32 m to the stripe. At (3080,−7672) the second foot samples 10.7 m to 38985094. These are horizontal study distances sampled at 0.1 m. Road lint over the closer ramp finds 7.67 m vertically at (3095,−7665), against 17.09 m over I-85. Both tiers agree.
4. Peachtree carries the same seven-lane section through both approaches, with two inferred walks and continuous parapets. Lint finds 10.12 m at both tiers and catches a mock girder leaving 4.8 m.
5. Grade the GA 400 cut near 292.2 m with retained banks at both ends of Peachtree. The approach profiles and abutment limits are inferred.
6. At the south edge, opposite traffic no longer opens the barrier on a separated slab. End the separate guards at shoulder contact.

## Atlanta Financial Center · first massing review

Promote East, North and South together with Buckhead. Hold façade and site detail until Sam reviews these shapes. The [day approach by Jim Duckworth](https://atlantaphotos.com/pub/media/catalog/product/cache/64d562ec91fada5fdc7268d2d12ac1d2/j/d/jd_buckheadskylinenorthmartastation.jpg) shows dark enclosed highway mouths beside the rail approach. The [Transwestern dusk exterior](https://media.bizj.us/view/img/10301026/atlanta-financial-center-transwestern%2A1200xx3844-2170-0-280.jpg) shows the central faceted glass tower and angled lower wings, warm broken office bands and stronger amber light near grade. I found no reliable full-night close-up of either portal. Warm markers, garage bands and illumination are estimates. Tower windows, plaza, signs, retaining transitions and station are deferred. The three masses use simplified [OSM](https://www.openstreetmap.org/copyright) footprints and tagged heights 82.5, 51 and 51 m above an assumed common floor.

The north and south views freeze different moments of the same southbound pass. In the Studio video the views run simultaneously. Use the survey reproduction steps, then open the road study with `?site=afc&tier=high` or `low`. At 150 m use `roadRender(false,false,210,69,30,'north')` and `roadRender(false,false,48,78,241,'south')`. Change the first argument to true for night. The fifth argument advances the leading cab in metres along 197122553, starting at the north portal. For the 400 m overview use `roadRender(false,false,-57,46,112,'overview')`. For the three masses use `roadRender(false,false,216,63,112,'context')` at 62° vertical field. Portal views use 32°. One existing four-car CQ400 passes the mapped 187.1 m. Its motion is illustrative. A dark recess clips visible cars 4 m inside each end. The lab uses clipped blue line boxes with City tunnel depth codes as a proxy for the production ghost pass. Production must reuse CityGhosts and its ink pass.

| Way from north to south | North x, z | North ground (n) | South x, z | South ground (n) | Width | North / south opening top |
|---|---|---:|---|---:|---:|---:|
| GA 400 197122533 |2254.10, −10323.63|291.73 (5)|2370.42, −10173.07|286.15 (39)|16.2|298.33 / 292.75|
| MARTA 197122553 |2260.60, −10335.56|291.75 (6)|2374.89, −10187.97|286.39 (13)|5.2|298.35 / 292.99|
| MARTA 197122546 |2264.54, −10342.52|291.80 (10)|2371.69, −10199.08|286.78 (10)|5.2|298.40 / 293.38|
| GA 400 38987108 |2272.17, −10354.55|291.41 (15)|2367.05, −10223.02|286.62 (40)|16.2|298.01 / 293.22|

Metres, NAVD88. Ground is the B3 class 2 median within 2.4 m of each centreline end, sorted geographically regardless of traffic direction. On asphalt these returns measure the road surface itself. There is no independent subgrade reading. All interior levels interpolate between ends by distance. All widths and opening tops are inferred. The proof allows 6.6 m above ground and uses ground +0.58 m as a rail preview only. The continuous floor at 303.60 m and raised garage roof at 315.20 m are estimates guided by north and south class 6 returns. Keep 38987117 and 1030568106 under Peachtree separate. Leave North Line and boarding decisions open.

One building owner supplies the closed lid, walls and portal exclusion volumes. The road kit owns approaches and barriers. The rail kit owns the two paths, clearances, visible beds and clipped train intervals. Each consumer must read the same geometry before placement. The test casts through three offsets per channel roughly every metre, excluding visual recess backs. Minimum opening above sampled terrain across both tiers was 6.48 m on 197122533 and 6.51 m on 38987108. Minimum above the interpolated ground on the rail axes was 6.60 m. These checks cover the rough sections. Final swept cars, shoulders, supports and live streaming still require integration checks.

The bogie pose left only 0.317 and 0.482 m before moving the inferred walls. We kept both axes fixed and narrowed the two assumed highway openings from 17 to 16.2 m. Sweep a conservative 23.9 × 3.28 m rectangle every 0.1 m in both orientations using the CQ400 pivots at −7.75 and +7 m. On 197122553 the north and south mouths retain 0.908 and 0.710 m, with 0.544 m minimum under cover. On 197122546 they retain 0.816 and 0.644 m, with 0.556 m minimum. The 13 m highway envelopes retain 1.287 and 1.365 m. These are model checks against estimated walls.

## Historical baseline from #1246

[High day](high-day.jpg) · [High night](high-night.jpg) · [Low day](low-day.jpg) · [Low night](low-night.jpg)

Each sheet pairs the southern stack with the I-20 control, Peachtree and the I-85 edge. All cameras use 150 m distance, 54° tilt, 35° camera azimuth from +z toward +x and 32° vertical field. The night study changes the key and sky lights. These are isolated terrain and road renders. The station, moving vehicles, urban lighting and adjacent buildings are outside this proof.

The adapter borrows the same initial ribbon solver, paint, terrain, deck and bent passes as the control. The control uses the original south-band source with the same lab renderer. The [survey](../../../pipeline/prototypes/ga400/README.md) explains the measured and inferred surfaces.

| Site | Target x, z | Low full → held triangles | High full → held triangles | Lint clearance Low / High |
|---|---|---:|---:|---:|
| Peachtree | 2216, −10386 | 16,739 → 16,739 | 22,434 → 22,434 | 9.61 / 9.62 m |
| Stack | 3130, −7665 | 36,952 → 31,945 | 38,870 → 33,863 | 17.09 / 17.09 m |
| South edge | 2065, −6500 | 26,556 → 22,208 | 33,788 → 29,440 | 9.32 / 9.24 m |
| I-20 control | −138, 1018 | fixed | fixed | separate control |

Each candidate patch draws in three calls including its ground and supports. These are isolated render counts. The stack lint probe is at (3144,−7644) over I-85. The closer layer-2 ramp crossing farther west needs its own clearance check before integration. A 6 m mock girder fails the Peachtree clearance rule at both tiers.

**R16 handover.** Replay the recorded 5A near/r16 reservation at stops 16–19, twelve frames per stop. Held, held, released, held. The camera orbits the three windows and a fixed-detail control together. R16 ends at x 1800. The I-85 south exit is on east S1, so the held state affects admission even though the bridge is east of R16. The lab retains the shared structural prefix and all triangles touching the near 160 m area. Dropping the entire tail at 150 m lost lane paint. Even hidden soffits changed some edge pixels. With the near area retained, all twelve matched full/held views have zero differing pixels at 1280×720.

The replay exercises geometry selection only. It keeps both index choices resident. No savings, timing, full-board joins or streaming admission are claimed. The stack still has squared toes, shoulder discontinuities and unfinished ground joins. Peachtree has provisional approach widths and no station openings. Keep the candidate closed pending separately funded fallback and actual paired handover tests. No default change.
