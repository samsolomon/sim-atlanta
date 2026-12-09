# Physical rail in streamed rows, PR A

Owner is the rail rollout worker. The branch starts at `8fc7bfe39`, the main commit that merged Hulsey #921. The coordinator owns the A16 check and merge decision. PR B waits for a new go.

## Pilot

| Row | Pack ways | Mounted track |
| --- | ---: | --- |
| R16 | 26 | The fitted MARTA North Line and the three Norcross fixture tracks keep their surveyed or previously inferred heights. Packed ground ways add mapped Armour Yard tracks and the western CSX alignment. The CSX span across the cut joins the existing deck batch. |
| Brookwood Station | 20 | The fitted North Line, Brookwood model and legacy CSX continuation still own the visible track. Both tunnel ways are retained for data and seam checks. |

Both rows share six distinctly mapped tracks at the seam at `z = −5700`. The centreline clips carry the same OSM IDs and crossing coordinates. Ballast and twin rails for new ground ways use the Hulsey tread renderer at both tiers, with sleepers on High where map density resolves them. The new CSX deck follows an inferred linear grade between its terrain abutments. The fitted rail heights and the routes used by scheduled and illustrative trains remain in their existing code.

The Hulsey stripes west of Krog were the surface approaches to the former intermodal entrance booths. The S9 OSM archive marks `871673947` through `871673952` and `871676361` through `871676365` as asphalt service ways. The ground map used the same dark asphalt as City streets. The worn entrance apron now uses the same muted finish as the rest of the yard, with the service approach outside the apron retaining its road paint. The five `871676366` through `871676370` ways under the entrance canopy already carry tunnel tags and stay out of the ground map.

## Matched renders

The six primary panels use 14:00 and 22:00 EST on November 20, 2026. The cameras use normal orbit.

| Frame | Before and after | Camera |
| --- | --- | --- |
| R16 Armour Yard | [Day](../log/rail-every-row-a/r16-day.jpg) · [Full night](../log/rail-every-row-a/r16-night.jpg) | `/?view=city&q=high&cam=1190,-6160,13,58,650` |
| West Hulsey entrance | [Day](../log/rail-every-row-a/hulsey-west-day.jpg) · [Full night](../log/rail-every-row-a/hulsey-west-night.jpg) | `/?view=city&east=1&q=high&cam=2554,116,-71,67,928` |
| R16 CSX crossing | [Day](../log/rail-every-row-a/r16-csx-day.jpg) · [Full night](../log/rail-every-row-a/r16-csx-night.jpg) | `/?view=city&q=high&cam=-841,-5825,22,60,260` |
| Brookwood Station | [Day](../log/rail-every-row-a/brookwood-station-day.jpg) · [Full night](../log/rail-every-row-a/brookwood-station-night.jpg) | `/?view=city&q=high&cam=155,-5230,40,58,460` |

## Measurements

Paired production builds start from the Hulsey merge `8fc7bfe39`. The R16 cameras and east walk include the final landing grade from `7850587e4`. Figures are from the settled City frame at each camera, with identical mounted areas in each pair. Low uses a 384 × 692 viewport at DPR 1. These are Studio counts for the coordinator’s A16 check.

| View | Tier | Triangles, before → after | Draws | Geometry MiB | Programs | Heap after GC / peak MiB |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| R16 day | High | 2,833,195 → 2,834,046 | 106 → 106 | 267 → 267 | 96 → 96 | 419 / — → 419 / — |
| R16 night | High | 2,832,872 → 2,833,723 | 119 → 119 | 267.1 → 267.2 | 96 → 96 | 419 / — → 419 / — |
| Brookwood Station day | High | 2,679,808 → 2,679,808 | 88 → 88 | 221.7 → 221.7 | 95 → 95 | 355 / — → 355 / — |
| Brookwood Station night | High | 2,680,465 → 2,680,465 | 102 → 102 | 221.7 → 221.7 | 95 → 95 | 355 / — → 355 / — |
| Hulsey S9 day | High | 4,422,937 → 4,422,937 | 159 → 159 | 231.6 → 231.6 | 95 → 95 | 371 / — → 372 / — |
| Hulsey S9 night | High | 4,460,794 → 4,460,794 | 176 → 176 | 231.6 → 231.6 | 95 → 95 | 371 / — → 371 / — |
| R16 CSX day | High | 2,121,901 → 2,122,752 | 56 → 56 | 249.7 → 249.8 | 96 → 96 | 401 / — → 401 / — |
| R16 CSX night | High | 2,121,386 → 2,122,237 | 68 → 68 | 249.9 → 249.9 | 96 → 96 | 401 / — → 401 / — |
| Centennial day | High | 3,783,502 → 3,783,502 | 194 → 194 | 208.9 → 208.9 | 95 → 95 | 342 / — → 342 / — |
| Centennial night | High | 3,813,859 → 3,813,859 | 222 → 222 | 208.9 → 208.9 | 95 → 95 | 342 / — → 342 / — |
| R16 day | Low | 1,300,365 → 1,301,044 | 77 → 77 | 175.3 → 175.4 | 81 → 81 | 337 / — → 337 / — |
| Brookwood Station day | Low | 1,215,010 → 1,215,010 | 63 → 63 | 145.3 → 145.3 | 80 → 80 | 286 / — → 285 / — |
| Hulsey S9 day | Low | 1,449,390 → 1,449,390 | 103 → 103 | 143.1 → 143.1 | 80 → 80 | 297 / — → 297 / — |
| Low east walk | Low | 1,198,981 → 1,198,981 | 58 → 58 | 173.1 → 173.1 | 80 → 80 | 325 / 350 → 325 / 349 |

The R16 deck and its landing grade add 851 High triangles and 679 Low triangles. Low R16 geometry measures 175.3 → 175.4 MiB. East-walk peak geometry is 173.5 → 173.6 MiB and peak heap is 350 → 349 MiB, with S3 resident at the end of both walks. The default High opener holds at 95 programs at both clocks after the earlier shader fold. The pilot R16 camera holds at 96.

## Data and deployment

Run `pnpm data`, then `pnpm data:bake`, rebuild `web/dist`, and redeploy. After canopy staging and the Ansley tee overlay, `brookwood-station/context.json` changes from `33968fcc` to `166a33f3`, and `r16/context.json` changes from `e8104621` to `1408036e`. Both rows keep the terrain manifests and height buffers. Hulsey’s correction is code-side ground paint and keeps the S9 context hash.

The raw clips come from the archived OSM extracts in `pipeline/prototypes/square-board/source/brookwood-station.json.gz` and `pipeline/prototypes/r16-offline/r16.json.gz`. The packet schema test checks both approved archives and the staged result. The mount test checks the new R16 ways and the Station’s North Line override at both tiers. The bridge test casts a ray onto the CSX deck above the terrain cut.

Full local `pnpm test`, `pnpm build`, `pnpm data:midtown`, `pnpm data:grade` and `pnpm data:bake` passed. R16 reproduced byte-for-byte with the pinned 3DEP tiles and OSM archive. Re-baking Brookwood Station gave the same rail array and terrain bytes. The approved context retains its existing extra parking polygon. The final full-board ground audit reports zero R16 deck penetrations on both tiers after the CSX landing grade.

Claude Sonnet on `3e728ee4d` found no blockers or significant issues. It flagged two plausible issues for future bridge ways that cross row boundaries or have missing terrain at a clipped end. The pilot span has both abutments inside R16, and its rendered approach and clearance are covered by the two-tier regression. The final landing grade followed the audit and passed the local suite, build and repeat captures. The review did not read the archived payloads. The staging hashes and pinned source replay cover them.

## Rollout

East S1 and Summerhill North remain in PR B with the other rows. Midtown Central and Midtown Upper have tunnel ways in their archives and only need them in the inventory. Keep the North Line and Brookwood fixtures while the mounted profiles and train alignment read them. The Station’s standalone CSX continuation and the South Band’s five-run fallback can be retired once the packed equivalents render identically. Hulsey’s fixture can supply the same ground drawing path from its pack after checking its yard-service inclusion policy and retaining its fitted guideway.
