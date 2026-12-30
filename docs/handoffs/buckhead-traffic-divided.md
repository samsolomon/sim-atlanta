# Divided junctions on High

Traffic owns `samsolomon/traffic-through-opening`, from `9d474425a`. High Buckhead uses through traffic by default. Low stays off. Rebuild the app with the release data. No new strip bake or pin. The freeway and PR 6 are separate. Locations are mapped, signal timing and cars illustrative.

On the base, the new regression found Lenox 134° on 2716,−10749 instead of 2737,−10723. The 330° approach was green while 134° was red. Keep the original 25 m clustering and the first physical stop on each approach. Give the divided crossings below one clock each after assigning through stops. Retain the redundant stop's time offstage to preserve through trip periods.

## All candidate pairs

I checked 120 distinct approach records at 58 controllers against the pinned November 18 Overture centre lines. Include different clocks if either their centres or their rounded stop positions are within 46 m and bearings are within 30° of opposite or perpendicular. Numbers below are bearings clockwise from north. Repeated turning trips at the same stop count once.

| First key | Second key | Bearing pairs | Decision |
| --- | --- | --- | --- |
| 1720,−10659 | 1728,−10698 | 221/41, 41/221 | Separate Lenox stops at the Tower Place access and next secondary access. Both directions have consecutive stops. |
| 2069,−9518 | 2077,−9456 | 337/157 | Separate staggered East Paces Ferry legs on Piedmont, 63 m between centres. |
| 2077,−9456 | 2101,−9442 | 157/337 | Same East Paces Ferry crossing of divided Piedmont. Keep first key. |
| 2143,−9315 | 2168,−9298 | 158/341 | Same Peachtree Drive crossing of divided Piedmont. Keep first key. |
| 2168,−9298 | 2174,−9240 | 341/167 | Peachtree Drive and Pharr Road, separate. |
| 2179,−8600 | 2180,−8635 | 182/2, 0/180 | East Wesley and Darlington, separate 35 m apart. |
| 2424,−10978 | 2440,−10991 | 102/286 | Same Phipps Boulevard crossing of divided Lenox. Keep first key. |
| 2716,−10749 | 2737,−10723 | 134/330, 134/36 | Lenox at Peachtree. Keep second key. |
| 2716,−10749 | 2748,−10767 | 134/218, 134/38 | Same junction. Use 2737,−10723. |
| 2737,−10723 | 2748,−10767 | 330/218, 330/38, 36/218 | Same junction. Keep first key. |

The five reassigned keys leave 53 controllers. Lenox uses axis 0 and Peachtree axis 1. The two Peachtree heads looking northeast were successive stops on one course. The second is redundant.

## Roswell and West Paces

At 07:06:16.388 Atlanta time on December 29, the Roswell SUV and a Peachtree sedan were 0.298 m apart. Both were moving at 9 m/s. A millisecond later the collision guard dropped the SUV. The regression failed at that exact millisecond on `038ccf637`. The Roswell stop now sits 14 m farther upstream. The SUV stays visible through the pass. West Paces also has four protected releases on an illustrative 84 s clock. Each has 12 s green, 4 s amber and 5 s all-red. No new entrant starts on amber. The longest straight traverse in the 12 m conflict radius is 23.92 m. At 9 m/s even a 22.97 m semi needs 5.21 s of the 9 s between releases. This solves that queued pair. Other conflicts remain below.

## Lane spacing

The Piedmont sedans were on opposite through paths, travelling at 9 m/s on bearings 341.385° and 154.743°. The 11 m secondary road has no measured lane count in the fixture. The route builder blends 2 m offsets to 0 m on separate carriageways. At the common vertex it averaged those values, pulling both directions toward the centre. High now holds the two-way offset at the split and tapers on the one-way arms. Three sharp forks need 0.40 m more per side to clear the rear corners of two box trucks. The change keeps the original through trip period.

Piedmont north to south, from 40 m before to 40 m after the closest point on the southbound lane to (1869, −9988). Each entry is the nearest distance to the opposing path in metres.

| Along | Before | After |
| ---: | ---: | ---: |
| −40 | 4.000 | 4.000 |
| −35 | 4.000 | 4.000 |
| −30 | 4.000 | 4.000 |
| −25 | 4.000 | 4.000 |
| −20 | 4.000 | 4.000 |
| −15 | 3.999 | 3.999 |
| −10 | 3.999 | 3.999 |
| −5 | 3.527 | 4.138 |
| 0 | 2.949 | 4.319 |
| 5 | 2.371 | 4.499 |
| 10 | 2.653 | 5.281 |
| 15 | 6.575 | 8.355 |
| 20 | 10.499 | 11.437 |
| 25 | 12.435 | 12.436 |
| 30 | 12.443 | 12.443 |
| 35 | 12.450 | 12.451 |
| 40 | 12.457 | 12.458 |

## Signal posts

The path-only search could put a mast in another street or inside the lane paint. Check every position against the pinned Overture road lines using the painted widths, including side roads. The two Lenox-light posts were 1 m inside. Their new positions clear the edge by 1.01 m and 0.88 m. The tightest of all post candidates clears the nominal tread by 0.81 m. The check uses continuous road geometry and excludes footpaths. Run the archive test with the PR 1 input at `data/raw/traffic/roads.geojson`.

The camera build drew decorative heads as well as the traffic heads. Dark surfaces on the former were their housings. Only the approach face lights. With High ground traffic active, replace only scenery heads facing the same approach as a seated traffic head, including six differently clustered keys. The lamp list stays unchanged. The ground module loads only on High with the strip enabled.

## Opposing approaches

The table covers every pair of through courses on the four requested roads within 6 m and within 30° of opposite. The reference coordinate identifies the original tightest point. No centre lines crossed. For the body checks, step both directions independently every 0.25 m, orient each box by its axles, and take the smallest separating-axis margin. Positive values are conservative clearances at the sampled positions. Dimensions include mirrors. The box is 2.70 × 7.512 m and the pickup 2.03 × 5.894 m. Test mixed pairs both ways.

| Road near x,z | Centre before | Centre after | Two boxes after | Box and pickup after |
| --- | ---: | ---: | ---: | ---: |
| Peachtree 117,−6928 | 3.978 | 3.978 | 0.899 | 1.234 |
| Peachtree 1146,−9565 | 1.000 | 3.886 | 0.230 | 0.570 |
| Peachtree 1613,−9784 | 2.915 | 3.830 | 0.288 | 0.620 |
| Lenox 3092,−9224 | 3.990 | 3.990 | 1.002 | 1.363 |
| Piedmont 1871,−9979 | 1.929 | 3.986 | 0.690 | 1.202 |
| Roswell 823,−11184 | 2.993 | 3.986 | 0.936 | 1.303 |
| Lenox 3056,−10184 | 3.847 | 3.847 | 0.668 | 0.952 |
| Peachtree 3103,−11134 | 2.965 | 3.930 | 0.620 | 0.955 |
| Roswell 823,−11252 | 1.887 | 4.000 | 0.638 | 1.105 |

The second row also pinched at (1081, −9510), (990, −9375) and (940, −9250). The third also pinched at (1148, −9562).

## Opening traffic and #1454

High builds 37 through courses and assigns signals directly. The twelve directed approaches that previously supplied turning trips still devote 85% of their reported directional volume to through demand. This split is illustrative. The other 15% stays out of the simulation. The 257 through slots remain in their original order. No turning courses, turn queues or turn batches are built. The five-turn experiment is withdrawn. The camera build accepts `groundTraffic=0` for a control.

I replayed Tuesday December 29 from 07:00 to 08:00 Atlanta time at 250 ms intervals using the normal hourly profile and deterministic vehicle deal. On flat ground I counted seated cars immediately before the overlap guard and recorded which the guard withheld. Each sample belongs to its nearest controller. The range columns cover the union of circles around controllers, without a camera frustum, visual occlusion, buses or terrain holes. This measures opportunities to see a disappearance, not what one visitor would see. Count a slot once if it was ever suppressed and count consecutive misses once across controller boundaries. The denominator for time includes all eligible car-seconds. Midtown uses the R83 arterial code at `172d14837` with all Midtown rows and R16.

| High fleet | Within 150 m, affected / drawn | Time lost | Within 400 m, affected / drawn | Time lost | Network time lost | Network runs |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| All turns with West Paces clearance | 87 / 294 | 11.448% | 87 / 295 | 10.932% | 9.732% | 328 |
| Five turns removed | 74 / 281 | 8.121% | 74 / 282 | 7.802% | 6.891% | 272 |
| Through only | 42 / 249 | 0.031% | 42 / 250 | 0.025% | 0.021% | 94 |
| R83 Midtown | 19 / 148 | 5.337% | 19 / 148 | 4.904% | 4.388% | 58 |

The through fleet loses 83.5 of 398,273.75 eligible car-seconds. Piedmont at Peachtree accounts for 64 runs and 50.25 s, West Paces for 21 and 30.5 s. Five other locations account for nine and 2.75 s. A small time share can still affect many distinct cars. This is an accepted opening limitation.

For #1454, change Midtown first. Give each physical lane one ordered queue. A driver chooses an exit while retaining its through-lane place and headway until the paths diverge. Reserve downstream space before releasing a turn, then hand the same car to the receiving queue without duplicating the incoming or outgoing trip. Respect through priority and signal clearance. Retest scrubbing and the rush replay before restoring Buckhead turns.

## Strip-off and stills

Against `9d474425a`, TypeScript passed and 109 focused tests passed, including the pinned road paint check. The 16 ground tests also passed after adding the through deal hash. The rush replay of the final no-turn implementation matched every controller and total of the earlier through-only trial.

`CHECK_STRIP_OFF=1` reported 44 outputs and zero leaks. I bundled the production signal code twice with the strip off, once from main and once from this stack. For each cluster I wrote both axes at 250 ms steps over 84 s, including the phase, next green and three queued car positions. The full tables and outputs matched byte for byte for Midtown including R16 (152 points, 139 clusters, 3,853,531 bytes) and downtown (148 points, 133 clusters, 3,640,244 bytes). All 33 JavaScript chunks matched after normalizing the downtown transport bake fingerprint and dependent chunk filenames. The full build differs at those hashes because the transport fingerprint includes all site sources. Refresh the transport bake for release to avoid client rebuilding.

The camera build used Bake 2, High at 1920 × 1080, clear weather, East on and the default ground fleet. On December 29 in Atlanta the day clock was 12:09:05 and night was 21:00:00. Rush was 07:06:16 except at Piedmont where the first frame was empty and 07:06:56 shows six cars. The Roswell camera faces the same intersection as West Paces from the northern approach.

| Camera | Day | Night | Rush |
| --- | --- | --- | --- |
| Lenox `2737,-10723,32,52,205` | [Day](../log/buckhead-through/lenox-day.webp) | [Night](../log/buckhead-through/lenox-night.webp) | [Rush](../log/buckhead-through/lenox-rush.webp) |
| Piedmont at Peachtree `1869,-9988,32,52,215` | [Day](../log/buckhead-through/piedmont-day.webp) | [Night](../log/buckhead-through/piedmont-night.webp) | [Rush](../log/buckhead-through/piedmont-rush.webp) |
| West Paces `1082,-9509,30,50,220` | [Day](../log/buckhead-through/west-paces-day.webp) | [Night](../log/buckhead-through/west-paces-night.webp) | [Rush](../log/buckhead-through/west-paces-rush.webp) |
| Roswell `1100,-9547,205,60,210` | [Day](../log/buckhead-through/roswell-day.webp) | [Night](../log/buckhead-through/roswell-night.webp) | [Rush](../log/buckhead-through/roswell-rush.webp) |

## Round 1 review, East Paces Ferry

The original exclusion dropped whole signal clusters. On High at `2085,-9451,32,52,205`, Piedmont had two green heads and East Paces Ferry had none. A failed traffic feed also left every head at this junction hidden. The fleet now requires usable traffic options. Each time the floor changes, the fleet reports only approaches with a seated stop and mast. An approach within 45° of a replacement yields its scenery head. Other approaches keep their heads in the same lamp batch and share the controller phase reference.

I opened these matched 1920 × 1080 captures at full size. The new red head is just left of the lamp near the lower centre, facing East Paces Ferry. The fixed camera retained 88 programs, 33 day draws and 44 night draws. Blocking `traffic.json` restored three scenery heads with no fleet or street charge. The previous build showed zero heads and still charged the ledger. Run `node web/scripts/tiles/traffic-heads.mjs PATH_TO_CAMERA_BUILD` against a staged camera build to repeat all three checks.

| High, December 29 Atlanta time | Before | After |
| --- | --- | --- |
| 12:09:05 | [Day](../log/buckhead-through/east-paces-before-day.webp) | [Day](../log/buckhead-through/east-paces-after-day.webp) |
| 21:00:00 | [Night](../log/buckhead-through/east-paces-before-night.webp) | [Night](../log/buckhead-through/east-paces-after-night.webp) |

TypeScript and 112 focused tests passed. Both production signal tables and the sampled outputs still matched main byte for byte. The strip-off scan found zero leaks in 44 outputs.

## Round 2 review, West Paces

The spare 74° scenery head at (1109.5, −9511.4) ran a two-axis cycle alongside the four protected arms. While a protected controller has seated heads, it now owns the whole junction. Removing the traffic layer restores the scenery. Ordinary two-axis junctions still keep uncovered side streets.

At High camera `1082,-9509,30,50,220`, I stepped both mounted signal layers once per second from 12:09:00 through 12:10:23 Atlanta time on December 29. The spare head and a traffic head were green together at seconds 22–33 and 43–54 before the fix, zero times after. The four traffic heads matched at all 84 samples, including 20 seconds of all-red.

The [before](../log/buckhead-through/west-paces-cycle-before.webp) and [after](../log/buckhead-through/west-paces-cycle-after.webp) frames at 12:09:24 both settled at 36 draws and 96 programs. The camera sees the back of the removed mast against the red wall at upper right. The overlap reading comes from the browser lamp states. During loading the counts varied, so I compared settled frames.

The new test drew 24 unwanted triangles on the previous code. TypeScript and 113 focused tests passed after the fix. The strip-off scan found zero leaks in 44 outputs. All 33 JavaScript chunks matched the baseline after normalizing file hashes and the bake fingerprint. The sampled Midtown and Downtown signal outputs matched byte for byte.
