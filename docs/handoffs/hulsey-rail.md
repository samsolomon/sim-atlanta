# Hulsey Yard rail

The Hulsey worker owns the follow-through on `hulsey-rail`, with code head `090da40f`. The City coordinator owns the merge decision. The current production comparison and CI are linked from [PR #921](https://github.com/samsolomon/sim-atlanta/pull/921).

The rail was absent from the east rows. Archived OSM geometry supplies a separate centreline for each physical track. The NARN main arcs report two tracks on a generalized line, so the display uses OSM for their positions. The same S9 archive supplies four asphalt access lanes that the board used to paint as full streets. The yard finish now treats those lanes as worn gravel and gives the visible railways their own ballast shoulders. S9 and S10 still load under `?east=1`. [S9 track fixture](../../web/src/city/fixtures/hulsey-rail.json) · [S9 OSM archive](../../pipeline/prototypes/square-board/source-east/east-s9.json.gz)

The Vantor WorldView-2 image dated 2026-02-02 (0.5 m) shows the CSX pair beside the elevated MARTA tracks, separate yard tracks, a worn open hardstand, patchy growth at the edges and temporary freight equipment in the eastern yard. The former intermodal operation closed in 2019. Regional planning records document its quieter transload reopening in 2020. The model depicts the remaining physical tracks and estimates the ground finish without inferring permanent stock or a current operating schedule from one image. The deck and pier dimensions, individual pier sites, and grades east of the lidar control near King Memorial are schematic. The route aligns with mapped ways, including both tracks above the north approach to Krog. The timetable and illustrative freight paths retain their previous extent. [Aerial imagery](https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/export?bbox=-84.3708%2C33.7508%2C-84.3535%2C33.7570&bboxSR=4326&imageSR=3857&size=1800%2C775&format=jpg&f=image) · [ARC Atlanta Regional Freight Mobility Plan needs assessment](https://cdn.atlantaregional.org/wp-content/uploads/needs-assessment-report.pdf#page=209)

Ground track, sleepers and irregular shoulders share each row's canvas. Raised track joins its existing structure mesh. The fixture uses the same projected points, class and ground/bridge distinction as `terrainTransport.rail`. The next rollout can populate that contract during the existing stage and reuse the tread paint independent of this yard's surface finish.

The FRA/BTS network in staged `data/ga/freight.geojson` supplies CSXT main arcs `narn:arc:454402`, `464140`, `464144`, `463493` and `454399`, siding arcs `463496` and `464142`, and yard arcs `455784` and `464143` around King Memorial and Hulsey. OSM ways `144595771` and `539939093` give the physical freight mains. The four paved service ways are `871673946`, `871673953`, `871673964` and `871673965`.

Staged `data/ga/routes.json` contains MARTA Blue through paths `marta:path:155177`, `155181`, `155185` and `155188` between King Memorial (stops `908436` and `908693`) and Inman Park/Reynoldstown (stops `908437` and `908692`). The geometry uses the two separately mapped OSM track alignments through Krog (`46226105` with `905879530`, and `905879533`). The Green GTFS turnback chord is a shape artefact.

## Base row coverage

The row audit compared 22 staged `data/scene/square-board/<row>/context.json` packs against the archived `source` and `source-east` OSM ways and `data/ga/freight.geojson`. All top-level `.rail` arrays were empty. The South Band alone supplied a nonempty `.terrainTransport.rail`. Counts use distinct way IDs and positive-length clip intersections in scene coordinates. Dormant and abandoned tags are excluded. R16 uses `pipeline/prototypes/r16-offline/r16.json.gz`, and S7 combines the pre-seam S6 and S7 archives.

| Row | Track drawn at the base, verified in code |
|---|---|
| East S1 | None. The package and the row fallback have no tracks for the two archived CSX ways. |
| East S9 | None. The square-board pack omits rail and neither `sections.ts` nor the King Memorial renderer reaches this row on the base. |
| East S10 | None. The pack omits rail. `east-rail.ts` and `king-memorial-board.ts` end at the King Memorial board edge. |
| Brookwood South | NS freight. `sections.ts` takes `fixtures/midtown-rail.json` through `brookwood-corridor.ts`. The fitted Brookwood station model replaces the generic ribbons on its registered ground. |
| Brookwood Station | NS freight and MARTA North Line. `sections.ts` takes the same freight fixture and `city.ts` mounts the North Line via `midtown-marta-rail.ts` and `midtown-marta-guideway.ts`. |
| Midtown Central | None. The runtime fixture in `midtown-rail.json` is empty. Both archived MARTA ways are tunnel-tagged. |
| Midtown South | Freight. The `midtown-rail.json` runtime fixture contributes eight runs through `sections.ts`. |
| Midtown Upper | None. The runtime fixture is empty. All seven archived subway ways are tunnel-tagged. |
| North Band | Freight. The `midtown-rail.json` runtime fixture contributes 12 runs through `sections.ts`. |
| R16 | MARTA North Line and NS freight. `north-row-mount.ts` calls `north-profile-study.ts` and `norcross-north-study.ts`, then `city.ts` extends the station-mounted models. The generic runtime fixture is empty. |
| South Band | Freight. Five runs from `south-band/context.json`'s `terrainTransport.rail` reach `terrain/transport.ts`. |
| Summerhill North (row 1) | None. Its south-row freight extractor emits an empty array here. All four archived ways are MARTA South Line, beyond City's downtown alignment limits. |

## Ground and geometry verification

The terrain audit surfaced a 23 cm clash under the east end of the MARTA guideway. Twenty-four ballast-cut yields seat those deck panels in the formation. A raycast at scene (3017.029, −44.129) tests the original clash and verifies that the rebuilt ground clears the deck in both tiers. The existing Krog mount test keeps both tunnel lanes open on Low and High. The separate full-board audit did not settle in Chrome during the dev-server session.

A headless inventory of the actual S9/S10 builders and carved terrain recorded the additions below. The S10 guideway shares the board skirt, which already draws at the King Memorial seam. The S9 guideway shares the structural batch above Krog Street.

| Row | Low triangles | Low geometry bytes | High triangles | High geometry bytes |
|---|---:|---:|---:|---:|
| East S9 | +6,615 | +347,690 | +12,445 | +662,638 |
| East S10 | +564 | +60,912 | +1,176 | +127,008 |
| Both | +7,179 | +408,602 | +13,621 | +789,646 |

Deploy with `pnpm data:bake`, a rebuild of `web/dist`, and a Worker asset redeploy. The checked-in row input packs retain their hashes. The terrain and downtown transport bake fingerprints change.

## Matched City views

The reconstructed camera uses the apparent positions of the Krog tunnel mouths, Wylie Street and the edges of the old apron. Frames pin the City clock at 14:00 and 22:00 EST on November 20. The annotated control is a fresh base render. [Day before and after](../log/hulsey-rail/yard-day.jpg) · [Full night before and after](../log/hulsey-rail/yard-night.jpg) · [Closer before and after](../log/hulsey-rail/yard-close.jpg) · [Annotated control](../log/hulsey-rail/yard-diagnosis.jpg)

| Camera | Day | Full night |
|---|---|---|
| Reconstructed yard, 928 m | [14:00](http://127.0.0.1:5316/?view=city&east=1&q=high&cam=2554,116,-71,67,928&t=2026-11-20T14:00:00-05:00&speed=0) | [22:00](http://127.0.0.1:5316/?view=city&east=1&q=high&cam=2554,116,-71,67,928&t=2026-11-20T22:00:00-05:00&speed=0) |
| Krog tunnel, 420 m | [14:00](http://127.0.0.1:5316/?view=city&east=1&q=high&cam=2580,110,-71,58,420&t=2026-11-20T14:00:00-05:00&speed=0) | [22:00](http://127.0.0.1:5316/?view=city&east=1&q=high&cam=2580,110,-71,58,420&t=2026-11-20T22:00:00-05:00&speed=0) |
| S9 landing, 150 m | [14:00](http://127.0.0.1:5316/?view=city&east=1&q=high&cam=3017,-44,-71,60,150&t=2026-11-20T14:00:00-05:00&speed=0) | [22:00](http://127.0.0.1:5316/?view=city&east=1&q=high&cam=3017,-44,-71,60,150&t=2026-11-20T22:00:00-05:00&speed=0) |
| S10 King Memorial seam, 150 m | [14:00](http://127.0.0.1:5316/?view=city&east=1&q=high&cam=1807,325,-71,65,150&t=2026-11-20T14:00:00-05:00&speed=0) | [22:00](http://127.0.0.1:5316/?view=city&east=1&q=high&cam=1807,325,-71,65,150&t=2026-11-20T22:00:00-05:00&speed=0) |

## Verification and release state

The matched stills and first production comparison used `c617bd7e` and `cdf53179`. On November 20 at the pinned 14:00 and 22:00 clocks, the default High opener had 99 programs on both builds. At the S9 camera, the addition had 12,445 rendered triangles and zero extra draws at each clock. The S10 seam added 1,176 triangles and zero draws. The Low east walk peaked at 348 MiB on both builds, and the mounted S9 close view moved from 148.8 to 149.1 MiB of geometry and 298 to 299 MiB of post-GC heap.

The code rebased onto `591b012e`, which includes the upstream shader-program fold and the S6 grocery model. The rebase preserved both imports in `sections.ts`. The checkout passed `pnpm data:bake`, all of `pnpm test` (2,321 web tests and 10 Worker tests), and `pnpm build` (253 share entries). Claude's two reviews raised the deployment note and row views. I checked the yard, the eastern landing and the King Memorial seam in matched daylight and full-night captures. The subsequent roof-palette rebase preserved the Hulsey code and both build-log entries. The production comparisons are recorded in the PR.
