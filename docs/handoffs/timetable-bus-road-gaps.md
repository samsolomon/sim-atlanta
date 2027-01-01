# Buckhead timetable road gaps

Refs #1630. Analysis from `11aa7ec92`. Implementation awaits the release coordinator.

One-second snapshots of the frozen R94 timetable and exact road matcher at `bd22285bd`, January 8–10, 2027 ET. The merged `11aa7ec92` changes the selected and followed hold policy while preserving road matching and the road index. A counted gap follows a valid in-coverage snap, lacks a valid snap for at least two seconds, and has more than 0.3 m of raw timetable motion within it.

## Lost bus-seconds by street

The two largest streets account for **115,657 of 156,892 lost bus-seconds (73.7%)**, with a similar share on each day. Street labels use the closest heading-compatible named ground road within 35 m in the pinned Overture archive when available. Otherwise they use the indexed candidate for angle, distance or edge rejection, or remain unattributed. Each second contributes to one row. These are diagnostic assignments, especially near junctions.

| Street | Fri / Sat / Sun bus-seconds | Three-day seconds | Three-day cause split |
| --- | ---: | ---: | --- |
| Sidney Marcus Boulevard Northeast | 23,543 / 21,307 / 21,249 | 66,099 | wrong direction 47,657, missing indexed link 13,375, too far 4,482, corner angle 585 |
| East Paces Ferry Road Northeast | 17,790 / 16,188 / 15,580 | 49,558 | too far 30,231, missing indexed link 18,558, corner angle 769 |
| Unattributed | 4,980 / 4,175 / 4,220 | 13,375 | missing indexed link 13,375 |
| Peachtree Road Northeast | 3,217 / 2,903 / 2,776 | 8,896 | wrong direction 5,384, too far 2,908, missing indexed link 604 |
| T Harvey Mathis Parkway | 2,734 / 2,448 / 2,383 | 7,565 | corner angle 4,804, coverage edge 1,192, wrong direction 1,066, too far 503 |
| Unnamed | 2,044 / 1,862 / 1,787 | 5,693 | coverage edge 4,286, too far 754, wrong direction 653 |
| Lindbergh Way Northeast | 1,108 / 943 / 946 | 2,997 | missing indexed link 1,276, too far 1,059, corner angle 662 |
| Oak Valley Road Northeast | 597 / 536 / 538 | 1,671 | missing indexed link 1,671 |
| Piedmont Road Northeast | 274 / 238 / 221 | 733 | too far 713, wrong direction 20 |
| Buford Highway | 102 / 101 / 102 | 305 | too far 305 |

## Lost bus-seconds by cause

| Cause | Fri / Sat / Sun bus-seconds | Three-day seconds |
| --- | ---: | ---: |
| wrong direction | 19,630 / 17,660 / 17,490 | 54,780 |
| missing indexed link | 17,641 / 15,630 / 15,588 | 48,859 |
| too far | 14,696 / 13,407 / 12,852 | 40,955 |
| corner angle | 2,459 / 2,232 / 2,129 | 6,820 |
| coverage edge | 1,963 / 1,772 / 1,743 | 5,478 |

An in-range directed carriageway pointing against travel with a parallel or near-parallel heading is **wrong direction**. An in-range candidate more than 60° from either usable tangent is a **corner angle** rejection. With neither of those, a legal heading within 25–60 m is **too far**. Without one the sample is **missing an indexed link** by this diagnostic, which can include larger offsets. The 60 m search is for attribution only. A nearby candidate that passes distance and heading but still fails the actual matcher is an **edge** diagnostic, consistent with the raw coverage allowance and stricter drawn-pose boundary. A gap crossing several rows contributes its time once.

## Selected, followed and unselected

| ET service date | Unselected gaps / hidden seconds | Unselected rejoin gaps / hidden seconds | Same named street at both snaps, gaps / hidden seconds | Selected held seconds / hidden seconds | Follow held seconds / unavailable seconds |
| --- | ---: | ---: | ---: | ---: | ---: |
| Fri Jan 8 | 1,205 / 56,389 | 1,105 / 50,379 | 555 / 18,262 | 52,571 / 3,818 | 1,451 / 54,938 |
| Sat Jan 9 | 1,169 / 50,701 | 1,071 / 45,719 | 538 / 16,745 | 48,577 / 2,124 | 1,388 / 49,313 |
| Sun Jan 10 | 1,165 / 49,802 | 1,067 / 44,707 | 535 / 15,877 | 47,678 / 2,124 | 1,389 / 48,413 |

Selected and Follow figures are independent counterfactuals assuming the bus was selected or followed at each gap onset, roads were mounted, and the clock ran at 1×. Selected seconds use the existing 180-second hold. Follow applies the two-second and 30 m limits from `11aa7ec92`, then ends without automatically resuming. The unavailable column counts gap time after hold expiry. It excludes later time after the road match returns. Unselected rejoin figures measure a bus disappearing and returning while still in coverage. **315 / 305 / 302** cases also have every missing second attributed to the same named street as both bracketing snaps. They are candidates for an on-screen mid-street disappearance when the area is resident and the bus lies in the camera frustum. This is a road census without a fixed camera or streaming simulation.

| Street at both snaps | Fri / Sat / Sun gaps | Fri / Sat / Sun seconds | Three-day seconds |
| --- | ---: | ---: | ---: |
| East Paces Ferry Road Northeast | 239 / 232 / 234 | 9,765 / 9,095 / 8,516 | 27,376 |
| Peachtree Road Northeast | 150 / 149 / 154 | 8,001 / 7,248 / 6,978 | 22,227 |
| Piedmont Road Northeast | 88 / 83 / 74 | 274 / 238 / 221 | 733 |
| Sidney Marcus Boulevard Northeast | 78 / 74 / 73 | 222 / 164 / 162 | 548 |

For example, Saturday Route 23 trip `897-55200-20270109` goes missing on East Paces Ferry at 15:34:27 ET for 94 seconds before drawing again on East Paces Ferry. Each missing second is attributed to distance, with a road that passes the heading rule outside the 25 m match radius. A desktop replay on frozen R94 Low with camera `2995,-10151,0,42,400` confirmed that this unselected bus draws at 15:34:26, disappears at 15:35:00, and draws again at 15:36:02. The strip road stays in view throughout.

## Sidney Marcus source verification

The pinned Overture 2026-11-18.0 road input has SHA-256 `3869041d54de612f4994713dd59f88267f8efc5de06e7a2a72274e7c42a57310`, matching the traffic producer. It contains four connected eastbound ground records, about **1,033 m / 30 vertices**. All four are excluded from the HPMS traffic archive for lack of compatible volume coverage. The bus index inherits that exclusion and has only the short east-end eastbound stub in the relevant corridor.

| Overture ID | Eastbound ground length |
| --- | ---: |
| `23a7dbc4-aa0d-46f3-9015-88a41a4eedc7` | 617.64 m |
| `bfaf5f85-7fcf-4c22-9909-b4c821841823` | 90.41 m |
| `7c14fa37-19e9-484d-9592-6922e6d06c3f` | 280.63 m |
| `67ef5ba9-0c6d-4a54-9018-ebf6c35b9031` | 44.45 m |

For the Friday Route 39 17:00 fixture, the correct eastbound road is **1.152 m** from the GTFS line and **2.04°** off heading at stop 900601. The indexed westbound line is **15.294 m** away and about **178°** off. The closest heading-eligible indexed road is **261.26 m** away. All **298 of 298** failed seconds (+134 through +431) fit one of the four eastbound features under the existing 25 m and 60° rules, with maximum distance **7.437 m**. That is a centreline and direction check. Lane footprint, surface height and joins still need rendering verification. The same Route 39 corridor accounts for 78 / 77 / 77 intervals and 17,819 / 15,984 / 15,984 bus-seconds on the three days, an opportunity ceiling before verifying every trip's lane and joins.

## Ranked fixes for after R94

| Change | Scope and expected reach | Files, rebuild and release cost |
| --- | --- | --- |
| 1. Add the four verified eastbound Sidney Marcus links to the bus-only road index | Use source order and eastbound direction. Check the Piedmont turn, the connector and the join to the east-end stub against the rendered asphalt and validate the full bus footprint on the correct carriageway. Start with the Route 39 fixture and replay all three days. The confirmed geometry recovery is 298 sampled seconds for that trip. The corridor ceiling is 49,787 bus-seconds over three days. | Small, one existing strip bus-road module plus a focused route regression. About 30 source vertices. No GTFS, HPMS, road-pack or data fetch rebuild if the current tread passes. Normal web and fingerprinted bakes for the release. No new draw or server work. |
| 2. Normalize Route 23 along the existing directed East Paces path at the verified offset | In the 94 s example, the existing indexed line is 25.008–27.635 m from GTFS and the pinned source for the very same line is 25.007–27.633 m away. The correct match lies just outside the global 25 m threshold. Price a narrowly scoped allowance around 28–30 m or a pattern-local projection onto the audited connected road. Keep the signed direction test and require the prior and next legal poses on the same road link. Keep the 18,558 s of missing-link exposure separate until that geometry is traced. The 30,231 s distance tally is an opportunity ceiling, not a measured recovery. | Small to moderate, bus-road metadata or a route-local projection rule, the matcher and focused tests. No feed or pack regeneration for this approach. Normal web build and fingerprinted bakes. Test competing roads, lane side, stop progress and sample time before enabling. |
| 3. Recover verified short corners and remaining missing links | Inventory Peachtree and the interchange after the first two changes. Where legal matched endpoints straddle a turn, traverse the connected directed road arc with distance increasing along the trip. Use the GTFS tangent as a score within that verified turn. For a missing tread, add mapped ground only after checking level and lane direction. Leave coverage edges separate. The corner diagnostic total is 6,820 s before the first two changes; some are symptoms of links already proposed above. | Moderate for the matcher and regression fixtures, larger if the existing road pack lacks drawn surface or elevation. No data rebuild for a verified existing tread. If a new tread is needed, rebuild the strip road pack and pin and recheck tier budgets. Check matcher time under the lock before merging. |

The first acceptance run should check both selected and unselected instances of the same fixtures. During each recovered moving interval the selected bus should progress along the legal lane, and an unselected bus in a fixed resident view should stay drawn. Respect published dwells. Check no new wrong-side snaps, footprint excursions, stalls, jumps or BayWindows conflicts in the three-day sweep. The existing Follow ending remains the fallback for unresolved gaps. No implementation is included in this analysis.
