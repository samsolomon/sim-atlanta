# Physical rail in streamed rows, PR B

## Rebased over the Hulsey yard kit

PR B is rebased over the yard kit at `ee5f142dd`. The rebase keeps the merged concrete apron, container stacks, furniture and roadway paint with the PR’s existing rail batches.

The parked string sits on OSM spur `9260640`. OSM way `9260538` is a separate siding. Both tiers retain 37 cars and place both truck centres on the mounted track’s `railheadAt(s)` profile. The retargeted fixture test checks all 74 truck centres in each tier within 1 mm. Low truck boxes now reach the railhead, and the High model keeps its existing wheels.

Low uses a raised ballast tread, two steel strips and every third sleeper. The tread omits separate side faces. Straight spans join up to 15 m where the profile agrees within 2 cm, and the railhead sampler follows the drawn profile. Mapped vertices are preserved through turnouts. The High track keeps its rails, full sleepers and shaped shoulders.

The synthetic 20-track, 1.2 km yard uses 29,600 triangles. The rebased Low ground model uses 10,392 triangles in R16, 17,784 in Hulsey S9, 1,382 in Hulsey S10 and 246 in Brookwood Station. R16’s separately modelled bridge adds 144 triangles. These counts describe the staged row ground models, with fitted tracks and viaducts measured in the scene totals below.

The matched views compare main `ee5f142dd` with this rebased PR. They include the 38 rollout views and four additional Hulsey views. The full-board Low walks follow the same S1, S2 and S3 sequence. Geometry values describe the resident scene.

| Low form | Synthetic yard triangles | East-walk heap peaks MiB | Geometry peak MiB |
| --- | ---: | --- | ---: |
| Separate shoulders and every sleeper, pre-rebase | 108,000 | 354 measured before the rebase | 177.9 |
| Thin tread and every third sleeper | 48,800 | 353, 352, 352 | 176.0 |
| Joined nearly straight spans | 29,600 | 351, 352, 352 | 175.5 |
| Joined spans and coplanar cuts | 29,600 | 350, 350, 350 | 175.2, 175.2, 175.2 |
| Final head after the review correction | 29,600 | 350, 351, 350 | 175.2, 175.2, 175.2 |

The separate coplanar-cut commit keeps the rails, cars and High geometry unchanged. The adjoining track beds share a single cutting pass so overlapping slopes cannot enter a neighbouring formation.

[Day](../log/rail-b-rebase/day.jpg) · [Full night](../log/rail-b-rebase/night.jpg) · [Apron close-up](../log/rail-b-rebase/close.jpg) · [Close at night](../log/rail-b-rebase/close-night.jpg) · [Low orbit at 150 m and 22°](../log/rail-b-rebase/low-limit.jpg)

| Run | Main peak heap MiB | Head peak heap MiB | Main post-GC MiB | Head post-GC MiB | Main geometry peak MiB | Head geometry peak MiB |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | 350 | 350 | 325 | 324 | 174 | 175.2 |
| 2 | 350 | 351 | 325 | 324 | 174 | 175.2 |
| 3 | 350 | 350 | 324 | 324 | 174 | 175.2 |

| Row | View | Triangles | Draws | Resident geometry MiB | Programs |
| --- | --- | ---: | ---: | ---: | ---: |
| east-s1 | High day | 540,252 → 550,215 | 27 → 27 | 224.0 → 223.8 | 94 → 94 |
| east-s1 | High night | 540,265 → 550,228 | 40 → 40 | 224.0 → 223.8 | 94 → 94 |
| east-s1 | Low day | 285,895 → 291,673 | 21 → 21 | 140.8 → 141.1 | 80 → 80 |
| south-band | High day | 2,420,079 → 2,425,303 | 83 → 82 | 219.5 → 219.0 | 95 → 95 |
| south-band | High night | 2,423,272 → 2,428,496 | 97 → 96 | 219.5 → 219.0 | 95 → 95 |
| south-band | Low day | 945,562 → 946,413 | 54 → 53 | 134.2 → 134.2 | 80 → 80 |
| summerhill-north | High day | 2,528,618 → 2,533,842 | 71 → 70 | 219.2 → 218.7 | 95 → 95 |
| summerhill-north | High night | 2,527,457 → 2,532,681 | 84 → 83 | 219.2 → 218.7 | 95 → 95 |
| summerhill-north | Low day | 849,736 → 850,587 | 45 → 44 | 133.0 → 133.0 | 80 → 80 |
| north-band | High day | 5,308,668 → 5,348,202 | 149 → 149 | 209.5 → 208.8 | 95 → 95 |
| north-band | High night | 5,328,247 → 5,367,781 | 165 → 165 | 209.5 → 208.8 | 95 → 95 |
| north-band | Low day | 2,151,901 → 2,159,443 | 104 → 104 | 139.4 → 139.3 | 80 → 80 |
| r16 | High day | 2,834,046 → 2,900,447 | 106 → 106 | 269.0 → 271.8 | 96 → 96 |
| r16 | High night | 2,833,723 → 2,900,124 | 119 → 119 | 269.1 → 272.0 | 96 → 96 |
| r16 | Low day | 1,301,044 → 1,320,551 | 77 → 77 | 176.7 → 177.8 | 81 → 81 |
| east-s9 | High day | 4,476,760 → 4,610,774 | 160 → 160 | 232.6 → 236.7 | 95 → 95 |
| east-s9 | High night | 4,514,617 → 4,648,631 | 177 → 177 | 232.6 → 236.7 | 95 → 95 |
| east-s9 | Low day | 1,459,295 → 1,487,408 | 104 → 104 | 143.7 → 144.6 | 80 → 80 |
| east-s10 | High day | 3,829,955 → 3,886,632 | 127 → 127 | 239.5 → 239.3 | 95 → 95 |
| east-s10 | High night | 3,848,414 → 3,905,091 | 144 → 144 | 239.5 → 239.3 | 95 → 95 |
| east-s10 | Low day | 1,424,169 → 1,427,797 | 94 → 94 | 151.8 → 151.9 | 80 → 80 |
| brookwood-south | High day | 3,145,961 → 3,144,476 | 89 → 89 | 229.0 → 228.3 | 95 → 95 |
| brookwood-south | High night | 3,144,016 → 3,142,531 | 103 → 103 | 229.0 → 228.3 | 95 → 95 |
| brookwood-south | Low day | 1,448,853 → 1,446,750 | 64 → 64 | 150.3 → 150.4 | 80 → 80 |
| brookwood-station | High day | 2,122,043 → 2,187,793 | 54 → 53 | 249.8 → 252.7 | 96 → 96 |
| brookwood-station | High night | 2,122,056 → 2,187,806 | 67 → 66 | 249.9 → 252.8 | 96 → 96 |
| brookwood-station | Low day | 926,746 → 946,121 | 39 → 38 | 164.5 → 165.6 | 81 → 81 |
| midtown-south | High day | 4,150,732 → 4,156,772 | 109 → 107 | 209.6 → 208.8 | 95 → 95 |
| midtown-south | High night | 4,160,717 → 4,166,757 | 124 → 122 | 209.6 → 208.8 | 95 → 95 |
| midtown-south | Low day | 1,583,167 → 1,589,895 | 82 → 81 | 138.7 → 138.6 | 80 → 80 |
| midtown-central | High day | 4,405,530 → 4,443,858 | 129 → 129 | 220.7 → 220.0 | 95 → 95 |
| midtown-central | High night | 4,406,051 → 4,444,379 | 143 → 143 | 220.7 → 220.0 | 95 → 95 |
| midtown-central | Low day | 1,933,644 → 1,941,063 | 89 → 89 | 153.4 → 153.4 | 80 → 80 |
| midtown-upper | High day | 4,001,143 → 4,019,814 | 117 → 117 | 230.2 → 229.5 | 95 → 95 |
| midtown-upper | High night | 3,994,088 → 4,012,759 | 123 → 123 | 230.2 → 229.5 | 95 → 95 |
| midtown-upper | Low day | 1,843,489 → 1,846,148 | 86 → 86 | 159.0 → 159.1 | 80 → 80 |
| centennial | High day | 3,795,933 → 3,847,436 | 194 → 194 | 209.6 → 208.8 | 95 → 95 |
| centennial | High night | 3,826,290 → 3,877,793 | 222 → 222 | 209.6 → 208.8 | 95 → 95 |
| hulsey-close | High day | 3,377,423 → 3,499,747 | 83 → 83 | 232.6 → 236.7 | 95 → 95 |
| hulsey-close | High night | 3,412,044 → 3,534,368 | 99 → 99 | 232.6 → 236.7 | 95 → 95 |
| hulsey-close | Low day | 703,266 → 733,911 | 51 → 51 | 144.2 → 145.1 | 79 → 79 |
| hulsey-lowlimit | Low day | 270,148 → 291,271 | 27 → 27 | 149.7 → 150.7 | 80 → 80 |

## Original rollout before the yard kit



Owner is the rail rollout worker. PR B branches from `608f707d3`, the merge of PR A #924. The coordinator owns the release 42 A16 gate and merge decision.

## Rendering and ownership

| Row | Physical ways | Mounted rail |
| --- | ---: | --- |
| East S1 | 2 | One CSX surface track and its bridge, carried to the east board edge |
| East S9 | 18 | Modelled Hulsey yard track and the original fitted MARTA guideway |
| East S10 | 9 | Modelled Hulsey ground track and the King Memorial deck continuation |
| Brookwood South | 9 | Fitted Norcross track and its two legacy continuations |
| Brookwood Station | 20 | Fitted station, North Line and modelled CSX continuation |
| Midtown Central | 2 | Both mapped ways are tunnels |
| Midtown South | 14 | Eight modelled freight ways with six MARTA tunnel ways kept in data |
| Midtown Upper | 7 | All seven mapped ways are tunnels |
| North Band | 20 | Twelve modelled freight ways and the two mapped MARTA decks at Civic Center |
| R16 | 26 | Fitted mains, Armour Yard and western CSX track from PR A |
| South Band | 9 | Five modelled freight beds and both tracks of the South Line viaduct |
| Summerhill North | 4 | Both South Line decks and both ground approaches toward West End |

The 12 packs carry 140 clips of 104 OSM ways, with a shared OSM ID at each continued seam. The ten newly staged contexts carry 94 clips. Hulsey's ground models take the exact alignments from the packs, with the previous fixture as a fallback for older packets. Its fitted MARTA guideway still reads the fixture. Midtown Central and Midtown Upper have empty fixture arrays that are safe to retire. Midtown South and North Band's freight ways match their fixtures point for point. Their model now draws from the pack, while the overrides still supply legacy crossing and placement data. Brookwood's fitted rail and train code still consume their fixtures. South Band retains `railFallback` for the freight crossing and placement logic. These nonempty fallbacks stay through the release 42 check.

Armour Yard and Hulsey used terrain paint for the ground tracks in #924 and #921. They now share the row renderer's modelled grey-brown ballast shoulders, separate steel rails and sleepers at both tiers. Both rails follow the mapped ways through their turnouts. The model uses the existing deck and board skirt batches. The long western freight runs in North Band, Midtown South and South Band go into their board skirts, so they do not expand the road-deck bounds and bring off-screen roads into view. Freight cars retain the service palette. No timetable or freight-motion paths change.

The parked string now reads `area.railTracks?.get('osm:way:9260640')` for its mapped Hulsey spur. Way `9260538` is a separate siding. Each piece has `line.at(s)` for its plan position and heading and `railheadAt(s)` for its drawn railhead in scene metres. Distances follow the source way direction.

The East S1 bridge uses inferred abutments from the pinned 3DEP tiles at x 3401.59 and x 3501.46. The second is just outside the board. The two Civic Center ways share an estimated grade in the freeway cut. The South Line pair uses one continuous estimated grade across the South Band and Summerhill North seam at z 1100. Pier spacing and dimensions are estimated, with positions kept clear of mapped roads, Connector lanes and the existing freight ways. Bridge deck grades are `inferred`. Surface runs sample the existing terrain. Tunnel ways stay in the pack without surface rails. [Civic Center station profile](https://itsmarta.com/pdfs/Civic%20Center%20Station%20Profile.pdf#page=3) · [MARTA South Line alignment](https://itsmarta.com/uploadedFiles/More/About_MARTA/RTC-AA%282%29.pdf#page=113)

The bridge renderer rejects unsupported short clips and missing heights in dev and tests and logs a source-specific error in production. The regression exercises a missing ground sample, a zero-length clip, and the same deck elevation on neighbouring clips. The archive contract checks all 12 staged packs, draws four new profiled crossings against their real terrain and pins the South Line seam grades. R16’s CSX deck now takes its end grades from the modelled tracks that meet its abutments. Both tiers test the ground shoulder beside the R16 CSX bridge abutment, under Peachtree Road and at the north board edge. The final board audit cleared the Peachtree Road contacts. It still reports isolated R16 shoulder intersections up to 3.4 cm on High and 6.1 cm on Low, and up to 9.1 cm on the inherited Brookwood South model.

## Matched renders

| Row and camera | Day before / after | Full-night before / after |
| --- | --- | --- |
| R16 at Armour Yard · [Day](https://atlanta.solomon.io/?view=city&q=high&speed=0&cam=1190,-6160,13,58,650&t=2026-11-20T14%3A00%3A00-05%3A00) · [Night](https://atlanta.solomon.io/?view=city&q=high&speed=0&cam=1190,-6160,13,58,650&t=2026-11-20T22%3A00%3A00-05%3A00) | [Day](../log/rail-every-row-b/r16-day.jpg) | [Full night](../log/rail-every-row-b/r16-night.jpg) |
| Hulsey Yard · [Day](https://atlanta.solomon.io/?view=city&q=high&speed=0&east=1&cam=2554,116,-71,67,928&t=2026-11-20T14%3A00%3A00-05%3A00) · [Night](https://atlanta.solomon.io/?view=city&q=high&speed=0&east=1&cam=2554,116,-71,67,928&t=2026-11-20T22%3A00%3A00-05%3A00) | [Day](../log/rail-every-row-b/east-s9-day.jpg) | [Full night](../log/rail-every-row-b/east-s9-night.jpg) |
| South Band below Garnett · [Day](https://atlanta.solomon.io/?view=city&q=high&speed=0&cam=-565,925,-45,57,680&t=2026-11-20T14%3A00%3A00-05%3A00) · [Night](https://atlanta.solomon.io/?view=city&q=high&speed=0&cam=-565,925,-45,57,680&t=2026-11-20T22%3A00%3A00-05%3A00) | [Day](../log/rail-every-row-b/south-band-day.jpg) | [Full night](../log/rail-every-row-b/south-band-night.jpg) |
| East S1 at the CSX crossing · [Day](https://atlanta.solomon.io/?view=city&q=high&speed=0&east=1&cam=3320,-6320,28,60,430&t=2026-11-20T14%3A00%3A00-05%3A00) · [Night](https://atlanta.solomon.io/?view=city&q=high&speed=0&east=1&cam=3320,-6320,28,60,430&t=2026-11-20T22%3A00%3A00-05%3A00) | [Day](../log/rail-every-row-b/east-s1-day.jpg) | [Full night](../log/rail-every-row-b/east-s1-night.jpg) |
| MARTA at Civic Center · [Day](https://atlanta.solomon.io/?view=city&q=high&speed=0&cam=383,-1396,32,62,470&t=2026-11-20T14%3A00%3A00-05%3A00) · [Night](https://atlanta.solomon.io/?view=city&q=high&speed=0&cam=383,-1396,32,62,470&t=2026-11-20T22%3A00%3A00-05%3A00) | [Day](../log/rail-every-row-b/north-band-day.jpg) | [Full night](../log/rail-every-row-b/north-band-night.jpg) |
| MARTA toward West End · [Day](https://atlanta.solomon.io/?view=city&q=high&speed=0&cam=-826,1140,-31,61,460&t=2026-11-20T14%3A00%3A00-05%3A00) · [Night](https://atlanta.solomon.io/?view=city&q=high&speed=0&cam=-826,1140,-31,61,460&t=2026-11-20T22%3A00%3A00-05%3A00) | [Day](../log/rail-every-row-b/summerhill-north-day.jpg) | [Full night](../log/rail-every-row-b/summerhill-north-night.jpg) |
| Hulsey at the King Memorial seam · [Day](https://atlanta.solomon.io/?view=city&q=high&speed=0&east=1&cam=1807,325,-71,65,150&t=2026-11-20T14%3A00%3A00-05%3A00) · [Night](https://atlanta.solomon.io/?view=city&q=high&speed=0&east=1&cam=1807,325,-71,65,150&t=2026-11-20T22%3A00%3A00-05%3A00) | [Day](../log/rail-every-row-b/east-s10-day.jpg) | [Full night](../log/rail-every-row-b/east-s10-night.jpg) |
| CSX at the Brookwood Station seam · [Day](https://atlanta.solomon.io/?view=city&q=high&speed=0&cam=-957,-5650,14,59,285&t=2026-11-20T14%3A00%3A00-05%3A00) · [Night](https://atlanta.solomon.io/?view=city&q=high&speed=0&cam=-957,-5650,14,59,285&t=2026-11-20T22%3A00%3A00-05%3A00) | [Day](../log/rail-every-row-b/brookwood-station-day.jpg) | [Full night](../log/rail-every-row-b/brookwood-station-night.jpg) |
| Freight corridor in Midtown South · [Day](https://atlanta.solomon.io/?view=city&q=high&speed=0&cam=-740,-1830,38,58,450&t=2026-11-20T14%3A00%3A00-05%3A00) · [Night](https://atlanta.solomon.io/?view=city&q=high&speed=0&cam=-740,-1830,38,58,450&t=2026-11-20T22%3A00%3A00-05%3A00) | [Day](../log/rail-every-row-b/midtown-south-day.jpg) | [Full night](../log/rail-every-row-b/midtown-south-night.jpg) |
| Norcross mains in Brookwood South · [Day](https://atlanta.solomon.io/?view=city&q=high&speed=0&cam=-450,-4670,-51,58,550&t=2026-11-20T14%3A00%3A00-05%3A00) · [Night](https://atlanta.solomon.io/?view=city&q=high&speed=0&cam=-450,-4670,-51,58,550&t=2026-11-20T22%3A00%3A00-05%3A00) | [Day](../log/rail-every-row-b/brookwood-south-day.jpg) | [Full night](../log/rail-every-row-b/brookwood-south-night.jpg) |
| MARTA tunnel corridor in Midtown Central · [Day](https://atlanta.solomon.io/?view=city&q=high&speed=0&cam=485,-2880,33,59,490&t=2026-11-20T14%3A00%3A00-05%3A00) · [Night](https://atlanta.solomon.io/?view=city&q=high&speed=0&cam=485,-2880,33,59,490&t=2026-11-20T22%3A00%3A00-05%3A00) | [Day](../log/rail-every-row-b/midtown-central-day.jpg) | [Full night](../log/rail-every-row-b/midtown-central-night.jpg) |
| MARTA tunnel corridor in Midtown Upper · [Day](https://atlanta.solomon.io/?view=city&q=high&speed=0&cam=430,-3800,40,59,490&t=2026-11-20T14%3A00%3A00-05%3A00) · [Night](https://atlanta.solomon.io/?view=city&q=high&speed=0&cam=430,-3800,40,59,490&t=2026-11-20T22%3A00%3A00-05%3A00) | [Day](../log/rail-every-row-b/midtown-upper-day.jpg) | [Full night](../log/rail-every-row-b/midtown-upper-night.jpg) |

## Measurements

Whole-scene counters from matched cameras, after the same rows settled at the PR A merge and PR B. The Low viewport is 384 × 692 at DPR 1 and the High viewport is 1440 × 900 at DPR 2. Triangles and draws describe the rendered frame. Geometry reports the total resident amount. Each value reads base → PR head. Across 38 matched views, draw counts stayed flat or fell and program counts stayed unchanged.

The full-board Low east walk measured 350 → 354 MiB peak heap and 325 → 325 MiB after GC, with 174.0 → 177.9 MiB peak geometry. Both walks mounted the same East S1, S2 and S3 sequence. A synthetic yard of twenty 1.2 km tracks gives about 108,000 Low track triangles and 5.56 MiB of packed geometry attributes before the terrain carve. The actual R16 model is about 29,700 Low track triangles. A physical A16 still needs to clear the release 42 gate.

| Row | View | Triangles | Draws | Geometry MiB | Programs |
| --- | --- | ---: | ---: | ---: | ---: |
| east-s1 | High day | 540,252 → 550,215 | 27 → 27 | 224 → 223.8 | 94 → 94 |
| east-s1 | High night | 540,265 → 550,228 | 40 → 40 | 224 → 223.8 | 94 → 94 |
| east-s1 | Low day | 285,895 → 295,750 | 21 → 21 | 140.8 → 142.6 | 80 → 80 |
| south-band | High day | 2,420,079 → 2,425,303 | 83 → 82 | 219.5 → 219 | 95 → 95 |
| south-band | High night | 2,423,272 → 2,428,496 | 97 → 96 | 219.5 → 219 | 95 → 95 |
| south-band | Low day | 945,562 → 952,483 | 54 → 53 | 134.2 → 135.5 | 80 → 80 |
| summerhill-north | High day | 2,528,618 → 2,533,842 | 71 → 70 | 219.2 → 218.7 | 95 → 95 |
| summerhill-north | High night | 2,527,457 → 2,532,681 | 84 → 83 | 219.2 → 218.7 | 95 → 95 |
| summerhill-north | Low day | 849,736 → 856,657 | 45 → 44 | 133 → 134.3 | 80 → 80 |
| north-band | High day | 5,308,668 → 5,348,202 | 149 → 149 | 209.5 → 208.8 | 95 → 95 |
| north-band | High night | 5,328,247 → 5,367,781 | 165 → 165 | 209.5 → 208.8 | 95 → 95 |
| north-band | Low day | 2,151,901 → 2,183,762 | 104 → 104 | 139.4 → 140.6 | 80 → 80 |
| r16 | High day | 2,834,046 → 2,900,447 | 106 → 106 | 269 → 271.8 | 96 → 96 |
| r16 | High night | 2,833,723 → 2,900,124 | 119 → 119 | 269.1 → 272 | 96 → 96 |
| r16 | Low day | 1,301,044 → 1,348,379 | 77 → 77 | 176.7 → 180.5 | 81 → 81 |
| east-s9 | High day | 4,433,378 → 4,569,151 | 159 → 159 | 232.2 → 236.5 | 95 → 95 |
| east-s9 | High night | 4,471,235 → 4,607,008 | 176 → 176 | 232.2 → 236.5 | 95 → 95 |
| east-s9 | Low day | 1,457,363 → 1,546,697 | 103 → 103 | 143.7 → 147.8 | 80 → 80 |
| east-s10 | High day | 3,829,955 → 3,886,632 | 127 → 127 | 239.5 → 239.3 | 95 → 95 |
| east-s10 | High night | 3,848,414 → 3,905,091 | 144 → 144 | 239.5 → 239.3 | 95 → 95 |
| east-s10 | Low day | 1,424,169 → 1,444,806 | 94 → 94 | 151.8 → 153.4 | 80 → 80 |
| brookwood-south | High day | 3,145,961 → 3,144,476 | 89 → 89 | 229 → 228.3 | 95 → 95 |
| brookwood-south | High night | 3,144,016 → 3,142,531 | 103 → 103 | 229 → 228.3 | 95 → 95 |
| brookwood-south | Low day | 1,448,853 → 1,447,106 | 64 → 64 | 150.3 → 151.6 | 80 → 80 |
| brookwood-station | High day | 2,122,043 → 2,187,793 | 54 → 53 | 249.8 → 252.7 | 96 → 96 |
| brookwood-station | High night | 2,122,056 → 2,187,806 | 67 → 66 | 249.9 → 252.8 | 96 → 96 |
| brookwood-station | Low day | 926,746 → 973,949 | 39 → 38 | 164.5 → 168.3 | 81 → 81 |
| midtown-south | High day | 4,150,732 → 4,156,772 | 109 → 107 | 209.6 → 208.8 | 95 → 95 |
| midtown-south | High night | 4,160,717 → 4,166,757 | 124 → 122 | 209.6 → 208.8 | 95 → 95 |
| midtown-south | Low day | 1,583,167 → 1,608,984 | 82 → 81 | 138.7 → 139.9 | 80 → 80 |
| midtown-central | High day | 4,405,530 → 4,443,858 | 129 → 129 | 220.7 → 220 | 95 → 95 |
| midtown-central | High night | 4,406,051 → 4,444,379 | 143 → 143 | 220.7 → 220 | 95 → 95 |
| midtown-central | Low day | 1,933,644 → 1,960,152 | 89 → 89 | 153.4 → 154.7 | 80 → 80 |
| midtown-upper | High day | 4,001,143 → 4,019,814 | 117 → 117 | 230.2 → 229.5 | 95 → 95 |
| midtown-upper | High night | 3,994,088 → 4,012,759 | 123 → 123 | 230.2 → 229.5 | 95 → 95 |
| midtown-upper | Low day | 1,843,489 → 1,856,058 | 86 → 86 | 159 → 160.3 | 80 → 80 |
| centennial | High day | 3,795,933 → 3,847,436 | 194 → 194 | 209.6 → 208.8 | 95 → 95 |
| centennial | High night | 3,826,290 → 3,877,793 | 222 → 222 | 209.6 → 208.8 | 95 → 95 |

## Verification and deployment

- Full local `pnpm test` and `pnpm build` passed.
- Local `pnpm data:midtown`, `pnpm data:grade` and `pnpm data:bake` succeeded using the pinned row inputs.
- Matched browser captures used the fair Studio queue in untimed mode. The PR records the cross-model review and CI results.

Run `pnpm data`, then `pnpm data:bake`, rebuild `web/dist`, and redeploy. The hashes below are the staged context payloads after canopy and tee overlays. The existing terrain manifests and height buffers remain the same.

| Staged row | Context SHA-256 before | Context SHA-256 after |
| --- | --- | --- |
| `brookwood-south` | `bedd4c840c4ce69fb9c3bae0f2e826ba43fb50beabff6214b467f07a855ffdcc` | `a723d2b03ad2dd517136cac81ab19dc4358cd180973d048c60f03d60fc8062da` |
| `east-s1` | `b0a5f7f32e9756c59399b19fa72fc5a5be57dc34a68b9b2a7bf54511cd0d03bf` | `977483b428f26059a0a514c40813c43d877a633b94b20ce5d3eb23fb803ce1fc` |
| `east-s10` | `cb20c74cddda5ff64c5373e05f69955661e9daecec4ab1ae298882f2f5ff211a` | `6eba6faca69947de3486b659f26589c711d9f9a7e6edccf7a61882c32be5cfa0` |
| `east-s9` | `1cf3b05efaa5885dac4107f144fa3657cf24549b1ae796e898cda1e2aede2a57` | `81c82608cd14a0cfc79cb44ffb2fabac558b0b8d8520e7c988e768e10bec0981` |
| `midtown-central` | `ee654178673a360d0493fbb7870ce9f681689ea7c888cf15fa28e0c6464c3f0e` | `b1f3c7e77abde7adfd3df2ee9ab84e431ed2bd101a225a7aed0cec9b11e59081` |
| `midtown-south` | `83360d04e0a022766a519646bc7964287a865981403aab9f12d0ae11113c5f2e` | `98822cf55e7ce248bb08f1da8c4f39e0f2b41d09ce27132f40f5caa92c68e322` |
| `midtown-upper` | `2a233bf978fef3e89ac7de1e546181090151632ad4f30a90cd51bd9b29092b1f` | `02b46b3f45876650058aa7518f2a101b5d95ce6bcb646a311afd22e42155cd22` |
| `north-band` | `da8e118081d617228fc248efeba603bb3d265e250d63da8eb332123e865a24d5` | `99d69ac9447dedb502ce9e307f42843a28065e4c5fb402b7c769d6c798ca2b37` |
| `south-band` | `2ecf97c32b69b808fded8df2d74cb8dda6f3b5b75c287399d4ff25f12c2c9d9d` | `1e9aa3b2956d8d05a9a3ef5ac655b4ea3a6741ce6385440ef5503b3627758099` |
| `summerhill-north` | `71802be80615992d05cd03f47d9c5b0f215f1ffd2d8049beed1a328da276f1c0` | `85fa6db7f5cc99700c311bf56db6cc289b126871ec07b02ddceff002c8b5318a` |
