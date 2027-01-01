# Atlanta Terminal beneath Armour Yard · R91 study

Refs #1614. Track owner, 1 January 2027. **Start with a static crossing.** Paint the creek and Low ballast in the existing charts, model the short western span, and try thin continuous rails on High. Leave train and road simulation unchanged. This is a proposal based on release files and existing measurements. No new render or device run.

## Why the line disappears

I used R91 source `321d3b964`, release manifest `10da3b56…e945`, marked road overlay `8b9ecacd…a074` and the matching reserve archive (SHA256SUMS `80895725…b521`). To reproduce, read `raw/overture_downtown_rail.geojson` from that archive, project the 2026-11-18.0 Overture rail feature `828409e4-0d31-46ca-bb87-33cea6beb252` as in `pipeline/scripts/tile_strip.py:37–46` and intersect with the strip before rounding (line intersection with the box from (−1000, −11300) to (3500, −6500), retaining both cut points). The 49 points span 2,334.01 m. The release square-board `context.json` files confirm the two end vertices on z −6500 at x 717.68 (R16) and 2905.60 (East S1). OSM 601780185 in `pipeline/prototypes/ga400/axes.json` is a shorter source for the middle crossing, beginning at x 882.10. Using it alone would lose the western end.

This is a coverage gap in an intentionally selective build. There is no per-way rejection.

- `pipeline/scripts/tile_strip.py:143–173` requires the rail file but gives it to civil reservations. `tile_reserves.py:60–62` skips every class except subway, including this **standard_gauge** feature. That filter controls exclusions. Relaxing it alone would draw nothing.
- The separate freight pass (`tile_strip.py:201–208`, `tile_ns_paint.py:8–23`) reads only the two Norcross paths in `buckhead-ns-route.json`. The packed Low and High draws use that same selection (`web/src/city/tiles/bridge.ts:180–204`, `north-way.ts:218–241`, `buckhead-ns-line.ts:35–39`). `pipeline/prototypes/ga400/ga13.py:104–112` explicitly uses 601780185 for support avoidance only. Keep that mask. Add a separate Terminal profile so the NS-specific seam heights, mask and route assumptions stay intact.

## What crosses what

Neither end has freight chainage. The downtown CSX passage uses four other feature IDs (`terrain_transport.py:135–143`) and its north extension ends in Midtown South (`web/src/city/terminal-route.ts:8,48–54`). **No cars stop, vanish or jump here today.** Norcross freight and the Crescent stay on NS above. The Armour shunt stays in the yard. A later through movement would need its own continuous route out to both map boundaries, stable selection, Follow, occupancy and clearance checks. Reuse the CSX manifest, intermodal and unit recipes only after checking long-car swing and double-stack height. Its card would say **Illustrative**, including time and consist (`freight.ts:20–38`, `web/src/map/card.ts:174`). No new vehicle allocation in this estimate.

I intersected the projected line with archive ways and checked each flag at the normalized crossing distance. All eight street/path crossings are tagged bridges. Keep traffic above, with no gates or stopping rule. Check two Piedmont Road carriageways (x 2307 and 2316), two footways (2300 and 2322), two Northeast Expressway carriageways (2408 and 2437) and two Buford–Spring Connector carriageways (2466 and 2477) against the **drawn** decks and piers before accepting. Also check the disused span at 1596, both NS mains at 1609/1614, MARTA at 1645/1650 and the Armour leads at 1659/1738. The [yard checks](armour-fan.md) measured 7.51/7.31 m minimum above detailed/coarse terrain under the leads. Subtract bed and rail height before testing any stock. The Terminal line itself has one flagged bridge inside the strip, about 44 m at x 840–880. Verify its banks and what passes below before placing abutments.

## Creek

The valley has DEM relief. The strip paints land use (`tile_strip.py:162,173`, `tile_surface.py:88–103`), and the release archive has no water polygon for this channel. The water palette entry and GA 400 fork axes do not supply a continuous creek under the leads. The yard test uses z −6865 as a local check only. Trace the main channel from the fork confluence near (2507, −7108) through the [north aerial](armour-fan.md#where-the-tracks-go), continue to the board exit and verify against adjoining imagery. Pin a licensed bank outline or survey, mark aerial corrections, widths and uncertain heights inferred, and reserve the channel against trees and paving. Paint water and banks across shared chart borders before track and bridge work. Check that the coarse grid does not carry water uphill or over the western deck. Defer any required terrain cuts to a separately checked terrain bake.

## Cost and decision

The [final marked Armour replay](armour-fan.md#high-boot-check) left 5,147 Low triangles spare at West. Limits come from `selection.ts:6–7`. Boot counts are from the marked yard views, before detailed approach replacement. The Low whole-yard daylight capture at `cam=2060,-6600,290,70,780` recorded 32,604 vertices in the resident north-way position buffer.

| Tier | Strip bytes used / cap | Spare B | Triangles used / spare | Draws used / spare | Programs | Boot vertices / spare to 65,535 |
|---|---:|---:|---:|---:|---:|---:|
| Low | 102,520,165 / 102,760,448 | 240,283 | 1,494,853 / 5,147 | 214 / 6 | 83/83 | 32,604 / 32,931 |
| High | 201,050,468 / 218,103,808 | 17,053,340 | 2,533,973 / 2,966,027 | 218 / 2 | 98/98 | 60,196 / 5,339 |

Planning allowances on either tier, additive only where indicated. The 48 source chords divided at 12 m maximum give 221 segments by summing `ceil(hypot(x1-x0, z1-z0)/12)` over consecutive unrounded clipped points from that rail file. Allow 240 for seams and grade breaks. Each quad uses four vertices and two triangles. The existing shared ticket reserves 96 B/triangle (`bridge.ts:184–190`). The table assumes the existing indexed draw, **zero extra draws and programs**.

| Piece | Triangles | Boot vertices | Shared B |
|---|---:|---:|---:|
| Creek paint alone | 0 | 0 | 0 |
| Track paint on ground alone | 0 | 0 | 0 |
| Western span including top, edges, ends and short rail strips, 32 quads | 64 | 128 | 6,144 |
| One ballast ribbon instead of paint | 480 | 960 | 46,080 |
| Two rail strips over paint | 960 | 1,920 | 92,160 |
| Full surface alternative, ballast and two rails plus 973 sleeper quads at 2.4 m | 3,386 | 6,772 | 325,056 |

- Low paint plus span leaves 234,139 B and 5,083 triangles before detail. If paint breaks up, one ribbon plus span leaves 188,059 B and 4,603 triangles. High painted bed plus rails and span leaves 16,955,036 B and 3,291 boot vertices. These estimates conservatively retain the ground segment allowance through the span.
- `north-way.ts:436–452` copies the static geometry on detail swaps. Budget another 96 B/triangle at 16-bit or 108 B at 32-bit while detail is resident. With unchanged index widths, even charging 108 B again leaves 227,227 B Low painted, 129,307 B Low ribbon or 16,844,444 B High. If a swap first crosses 65,535, also charge four bytes per existing index for widening both copies. Reject a detail regression. Full surface plus span already exceeds Low shared spare by 90,917 B and High boot by 1,561 vertices. Keep sleepers local or defer them.
- Paint reuses fixed-size textures. Compressed transfer, route payload, mask effects on trees and any extra drape splits need measurement. A separate mesh could avoid the detail copy at one draw per tier with the same material, leaving five Low draws and one High. No ceiling increases.

## Next steps after approval

1. Survey the missing west chord, banks and crossing clearances. Pin the evidence and generate a continuous profile using the row rail and track-join kit. Test exact endpoints, tangents, gauge, height, and absence of overlapping surfaces through row swaps.
2. Bake both paint levels and the far chart together, re-pin the marked strip and rebuild a candidate. Check delivered bytes, boot and detail tickets, West and East transitions, and unchanged traffic and freight cards. Refuse the change if the ledger evicts existing detail.
3. Compare both tiers in day, night, rain and snow from the two ends and under the leads. Audit ground contact and support clearance. Keep movement separate until a complete route passes in both directions.

## R93 implementation plan · 1 January 2027

**Architect review.** The marked trial leaves 723 High boot vertices. Keep the western span and the High strips in the resident prefix, guard the boot margin in a test, and refresh their heights on terrain swaps. Charge the indexed buffers and paths at admission. Defer a mesh split and moving stock.

**Product design review.** Keep the approved Low paint and High end ties. Use lighter muddy water to separate the creek from tree shadows, round the South Fork through I-85, and use the same curve for tree exclusion. Check winter, summer, rain and snow. Keep freight cards and traffic unchanged.

## R93 sources and scope

The static line uses the Overture feature above. The water centre lines are derived from [© OpenStreetMap contributors](https://www.openstreetmap.org/copyright) under ODbL 1.0. The projected ways are Peachtree 484063132, North Fork 719041228, South Fork 484063135 and Clear Creek 1257642777. Clip to x 490–3110 and z −7210 to −6500, orient towards each confluence and fade at the survey limits. On the South Fork around I-85, round the turns between x 2510 and 2850 with quadratic bends cut back at most 14 m or 40% of the adjacent segment. The paint and tree exclusion use the same points.

The [Esri World Imagery](https://www.arcgis.com/home/item.html?id=10df2279f9684e4a9f6a7f08febac2a9) comparison near x 1770 and 2450 suggests roughly 12 m between shadows. Water widths are inferred at 10 m for Peachtree, 6 m for each fork and 5 m for Clear Creek. Only Clear Creek passes under the modelled Terminal span. Ground lighting and snow apply to both charts. The creeks fade out at the study boundaries. No train service, vehicle movement, timetable or card changes.

## R93 desktop check · 1 January 2027

[Winter, summer, rain and snow](../log/atlanta-terminal/creek-weather.jpg) at `1700,-6860,68,60,350`. [I-85 bend, High above Low](../log/atlanta-terminal/interstate-compare.jpg) at `2600,-6788,15,42,420`. Left shows the accepted trial geometry, right the lighter green-brown water and rounded bends. Water remains distinct from the navy roads. Winter reveals the fades more than summer does. At night the unlit channel is faint. Low shows the coarse chart at the ends, especially East S1.

The marked desktop camera build at `ab2ccc9b8` used overlay `8b9ecacd`. Both Low West passes (day and night, x 1000 from z −6900 to −6400) mounted R16 and passed the Red and Gold return assertions. Peak charge was **102,542,693 B, 1,494,897 triangles, 214 draws, 83 programs**. That leaves 217,755 B and 103 triangles after the 5,000-triangle hold-back. The street allocation already used 6,000 triangles. Low boots with 32,692 vertices.

High boots with **64,812 vertices**, leaving 723. The boot writer rejects an append above 65,535 before writing the indices. The marked unit fixture requires at least 700 free vertices. Only separately charged detail swaps can widen the index. Split the mesh before extending it. No additional draw, shader, texture allocation or strip pack. Refresh the data bake and web build for deployment. The coordinator owns the phone checks and release decision.

## Deployment check for #1620

Run `pnpm data:bake` on the exact release source and inputs **before** rebuilding the marked web app. Rebuild and redeploy the web app with the existing strip overlay. A High-only track change still changes `transportBakeCode()`, which includes non-test TypeScript and JSON under `web/src`. The overlay marker alone cannot verify the local R16 measurement.

Check the Low R16 proof in `web/scripts/tiles/r16-proof.ts` before shipping. The measured peak must match 51,914,768 bytes, 816,169 triangles and 102 draws. The packed driver reserves 110 draws. A stale proof instead requests 53 MiB (55,574,528 bytes), enough to block R16 on Low. Check `near/r16` admission and the `area:r16` mount on a cold Low link at `718,-6500,0,60,80`. A pending camera over the placeholder does not count as mounted.

Cold production Low launches with overlay `8b9ecacd` at the join gave these results. Each run used a new browser, 1 January at 13:00 Eastern, and the production distance floor. The pre-taper build came from an intermediate working tree.

| Source | Pending at 20 s | Pending at 60 s | R16 mount times (s) |
| --- | --- | --- | --- |
| `ab0ad2645`, fresh bake | 0/3 | 0/3 | 6.340, 6.408, 6.342 |
| Before the High sleeper taper, fresh bake | 0/3 | 0/3 | 6.759, 6.689, 6.371 |
| `80f0da30c`, preceding bake | 3/3 | 3/3 | Refused on bytes |
| `80f0da30c`, fresh bake | 0/3 | 0/3 | 6.140, 6.095, 7.995 |

The `near/r16` charge started at 50,627,925 bytes. With fresh proof it reached 102,542,693, leaving 217,755 under 98 MiB. Without proof it would reach 106,202,453, so the driver declined the row before building it. The mounted views used 83 programs. With the ground audit clock and Show full board action the stale build still had 12 areas at 60 s. The same source freshly baked mounted all 13 in 8.492 s.

### Matched High track · 1 January 2027

The High approaches and Clear Creek span use the North Line colours and about 0.8 m between sleepers. Each straight rail shares its last vertex pair with the next face until the next bend. This takes the Terminal from 141 to 484 sleepers and from 2,296 to 2,982 triangles, while cutting 184 vertices. The marked span view boots at 64,612 vertices with 923 free. Low keeps painted approaches and the 44-triangle span.

High West on the marked desktop replay, from (1000, −6900) to (1000, −6400), passed the Red and Gold return checks in daylight and at night. The shared reservation rose from 2,514 to 3,100 triangles within the same limits.

| Peak charge | Before | Matched | Free after |
|---|---:|---:|---:|
| Bytes | 201,308,196 | 201,364,452 | 16,739,356 |
| Day triangles | 2,536,487 | 2,537,073 | 2,962,927 |
| Night triangles | 2,390,215 | 2,390,801 | 3,109,199 |
| Draws | 218 | 218 | 2 |
| Programs | 98 | 98 | 0 |

At 150 m looking across the R16 bank at 72° tilt, the terrain silhouette draws a black line alongside the track. Both sides hit the same terrain mesh. The outline stays under the normal hilltop rule.

### Creek finish · 1 January 2027

Both tiers use option D on the existing ground charts. The same grey-green water (`#5f6b68`) runs between a shaded bank and a sand edge. Each chart samples the outline in world metres, including the narrower eastern column. The widths and their variation are inferred from the centre lines and aerial comparison. No surveyed bank polygon is available. The earlier weather and interstate pictures above predate this finish.

At `1700,-6860,68,60,350`, an 11 × 11 pixel median at (810, 280) in the 1440 × 900 daylight captures gave January water RGB 56/86/97 on High and 57/86/97 on Low, against grass 158/156/123 at (895, 280). July gave 107/121/112 on both tiers. At 22:00 the channel is faint, unlit and darker than the adjoining ground. The ordinary seasonal grade handles all three with no additional material.

The seam test compares the six bank and water edge intersections at x 600, 1400, 2200 and 3000. The tile suite passed 533 tests with 13 skipped. TypeScript passed. The refreshed marked build mounted Low R16 in 6.486 s on the desktop cold link. Phone verification remains separate.
