# Lindbergh Center · 28 December 2026

[Six cars in the cut](../log/p0-station/day-cut.webp) · [At night](../log/p0-station/night-cut.webp) · [Station and pocket](../log/p0-station/day-whole.webp)

Codex owns the integration on `samsolomon/p0-station` from 8a6ba6596. The lead reviews and publishes. Refs #1309. Shipping keeps the switch off. The candidate uses strip 48d55bd2 and look ac1b43dd. Rebuild the ground and both apps after source edits. The packet and service contracts are unchanged.

**Launch blocker · Refs #1347.** At 21:47 EST on 8 January, the scheduled southbound Red shuttle leaves the timetable. Its lit front and roughly one and a half cars vanish in the open. The same block next departs north at 21:56. The staged ZIP contains 14 such pairs, all nine minutes apart. The runtime has no block ID. This study keeps both scheduled trips separate and leaves the gap visible. No extra canopy, berth shift to hide a train, invented dwell or pocket movement.

## What the photographs support

| City comparison at both tiers | Reference and interpretation |
| --- | --- |
| [South hall, daylight](../log/p0-station/day-hall.webp) | [Street entrance](https://commons.wikimedia.org/wiki/File:Lindbergh_Station.jpg) shows folded metal eaves, pale round columns with caps, dark framing and recessed lights. [Across the street](https://commons.wikimedia.org/wiki/File:Lindbergh_Center_MARTA_Station.jpg) shows the surrounding development, outside this station slice. |
| [Same camera after dark](../log/p0-station/night-hall.webp) | [Night entrance](https://commons.wikimedia.org/wiki/File:Lindbergh_Center_at_night.jpg) shows blue and violet upper lights, green below and bright spots under the eaves. The colours and intensities are estimates. |
| [West bank](../log/p0-station/day-west.webp) · [East bank](../log/p0-station/day-east.webp) · [Reverse](../log/p0-station/day-back.webp) | [Overhead imagery](https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/19/209746/139272) and the [west](https://www.openstreetmap.org/way/429222954) and [east](https://www.openstreetmap.org/way/429222953) ways support the staggered openings. The earth returns, coping and bank profiles are estimates. |
| [Southern platforms](../log/p0-station/night-cut.webp) | [Day from the island](https://commons.wikimedia.org/wiki/File:Lindbergh_Center_MARTA.jpg) and [a northbound arrival](https://commons.wikimedia.org/wiki/File:Northbound_MARTA_Gold_Rail_Line_Train_Arrives_at_Lindbergh_Center_Transit_Station.jpg) show open platform ends, concrete paving and slender paired lights. The night view supports white pools of light below the violet, blue and green hall glazing. The spacing, intensity and falloff are estimated. |
| [Portal lamps](../log/p0-station/night-mouth.webp) · [West](../log/p0-station/night-west.webp) · [East](../log/p0-station/night-east.webp) | No verified ground-level night photograph of the two portals. The warm lintel and wall lights are illustrative. [Both hoods at 300 m](../log/p0-station/night-portal2.webp) compare the earlier dim version with the final lamps at 2053,−7740,−12,55,300. The first five metres inside each opening and seven outside share the light. |

Both sets use a 1440 × 900 clear camera at 0.001 speed, 8 January 2027 at 14:04 and 21:11 EST. The station approach is `2020,-7550,12,65,150`, the halls `2029,-7625,12,70,150`, the side views `2056,-7744,67,67,150` and `2061,-7730,-47,67,150`. [Garson at 2,400 m](../log/p0-station/day-gap.webp) checks the earlier grade repair.

The bloom review compares 20 November 2026 at 14:00 and 22:00 EST with the same camera in both builds and both tiers. Check [day](../log/p0-station/review-day-platform.webp) and [night](../log/p0-station/review-night-platform.webp) at `2020,-7550,0,55,175`, then the [day](../log/p0-station/review-day-portals.webp) and [night](../log/p0-station/review-night-portals.webp) approach at `2050,-7700,0,61,150`. Each pavement strip now peaks at its own rotated mast positions. The plaza has a lower gain than the platforms. On both tiers the paving retains separate pools, the rails remain visible inside the portals and the lamps show no visible spill across the cut or washout of the glass.

## Berths, lights and selection

The [rail-kit survey](../../web/scripts/rail-kit/references.md) puts four stop points 116–129 m north of the platform midpoint. The island and 6 m side platform follow the actual running chords for about 189 m, with a 130 mm gap and 1.12 m floor above rail. All three boarding faces remain unassigned. The two 28 × 24 m halls, 5.55 m eaves, 1.75 m folds, 140 m deck 6.4 m over the bed and six paired lamps on 5 m posts are estimated from the study. The street edges and surrounding land are provisional. The civil reservation also lowered both sidewalks to the 259.7 m cut floor and removed whole buildings even where only one corner touched it. These require a separate strip bake before launch.

The path mapping eases scheduled and projected trains into the berth and preserves the source time and ID. It leaves live positions alone. In this feed all 2,899 Red and Gold Lindbergh calls have identical arrival and departure times. The six cars fit at the call. Both through services continue. A short turn can extend pose support beyond a GTFS endpoint without extending the clock. NX remains clear. Follow uses Underground only after the last clipped car disappears inside the North Line bore. A visible tail, another train and stale pool entries do not qualify. Picks stop at the roofs.

The kit colours share the existing indexed Lambert draw. Half-float vertex colours let the lamps brighten without another program, texture or draw. The full way rises from 5,784 to 8,812 triangles, **+3,028** on both tiers. With R16 mounted it draws 6,592. Capacity rises from 6,144 to 9,216. At full capacity the two buffer copies cost 884,736 bytes instead of 516,096. The permanent ledger adds 512 KiB and 3,072 triangles before tree admission, covering the 360 KiB buffer increase plus staging, lamp records and berth anchors.

| Spring and December admission maxima | Bytes | Triangles | Draws | Programs |
| --- | ---: | ---: | ---: | ---: |
| Low R16 | 99,373,580 | 1,465,367 | 220 | 83 |
| Low S1/S2 | 92,619,709 | 1,471,000 | 199 | 82 |
| High R16 | 193,066,764 | 2,394,118 | 220 | 98 |
| High S1/S2 | 178,354,105 | 1,805,787 | 162 | 97 |

All eight untimed `join-budget.mjs` rows passed. The occupied station captures peak at 62,632,840 bytes, 768,121 triangles and 115 draws Low and 111,862,876 bytes, 1,128,011 triangles and 129 draws High. The 24 January captures per tier peak at 82 and 97 programs before and after. These are admission and rendering checks. The exclusive performance run is separate.

The 89 focused checks cover staged through and shuttle patterns, live positions, overnight service dates, restarts, clipping, picks, gauge, lamps and ledger ownership. The `north-clearance.mjs` audit checks 516 ballast faces against 18,838 sharp and 3,364 coarse intersection vertices. Minimum gaps are 130 and 137 mm respectively. The handoff includes local footage of both through directions and the unhidden shuttle ending. No source photographs are in git.

## Why Follow North sometimes saw a request too soon

The detailed patch and the far view both request `context.json`. With the train still 730 m short of R16, the quarter-second far-view tick can already see the row. In six traced pairs the far reader beat the clock jump twice on main and three times here. All twelve detailed reads followed the jump by 9.6–20.2 ms. The browser test now holds only `ground.i16`, which the detailed row requires. It still checks for no early request, a pending request short of the edge, Follow continuing inside the loading row, and the final mounted state.

The corrected browser check passed on three fresh loads. Removing the Follow seek in an isolated copy ended Follow as soon as the vehicle crossed the edge, even though the ground was requested. The test caught that failure.
