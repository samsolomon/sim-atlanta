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
| [Portal lamps](../log/p0-station/night-mouth.webp) · [West](../log/p0-station/night-west.webp) · [East](../log/p0-station/night-east.webp) | No verified ground-level night photograph of the two portals. The dim amber lintel and wall lights are illustrative. |

Both sets use a 1440 × 900 clear camera at 0.001 speed, 8 January 2027 at 14:04 and 21:11 EST. The station approach is `2020,-7550,12,65,150`, the halls `2029,-7625,12,70,150`, the side views `2056,-7744,67,67,150` and `2061,-7730,-47,67,150`. [Garson at 2,400 m](../log/p0-station/day-gap.webp) checks the earlier grade repair.

## Berths, lights and selection

The [rail-kit survey](../../web/scripts/rail-kit/references.md) puts four stop points 116–129 m north of the platform midpoint. The island and 6 m side platform follow the actual running chords for about 189 m, with a 130 mm gap and 1.12 m floor above rail. All three boarding faces remain unassigned. The two 28 × 24 m halls, 5.55 m eaves, 1.75 m folds, 140 m deck 6.4 m over the bed and 52 m canopies are estimated from the study. The street edges and surrounding land are provisional.

The path mapping eases scheduled and projected trains into the berth and preserves the source time and ID. It leaves live positions alone. In this feed all 2,899 Red and Gold Lindbergh calls have identical arrival and departure times. The six cars fit at the call. Both through services continue. A short turn can extend pose support beyond a GTFS endpoint without extending the clock. NX remains clear. Follow uses Underground only after the last clipped car disappears inside the North Line bore. A visible tail, another train and stale pool entries do not qualify. Picks stop at the roofs.

The kit colours share the existing indexed Lambert draw. Half-float vertex colours let the lamps brighten without another program, texture or draw. The full way rises from 5,784 to 8,752 triangles, **+2,968** on both tiers. With R16 mounted it draws 6,532. Capacity rises from 6,144 to 9,216. At full capacity the two buffer copies cost 884,736 bytes instead of 516,096. The permanent ledger adds 512 KiB and 3,072 triangles before tree admission, covering the 360 KiB buffer increase plus staging, lamp records and berth anchors.

| Spring and December admission maxima | Bytes | Triangles | Draws | Programs |
| --- | ---: | ---: | ---: | ---: |
| Low R16 | 99,373,580 | 1,465,367 | 220 | 83 |
| Low S1/S2 | 92,619,709 | 1,471,000 | 199 | 82 |
| High R16 | 193,066,764 | 2,394,118 | 220 | 98 |
| High S1/S2 | 178,354,105 | 1,805,787 | 162 | 97 |

All eight untimed `join-budget.mjs` rows passed. The occupied station captures peak at 62,632,840 bytes, 768,121 triangles and 115 draws Low and 111,862,876 bytes, 1,128,011 triangles and 129 draws High. The 18 cameras per tier peak at 82 and 97 programs before and after. These are admission and rendering checks. The exclusive performance run is separate.

The 87 focused checks cover staged through and shuttle patterns, live positions, overnight service dates, restarts, clipping, picks, gauge, lamps and ledger ownership. The `north-clearance.mjs` audit checks 500 ballast faces against 18,758 sharp and 3,308 coarse intersection vertices. Minimum gaps are 130 and 137 mm respectively. The handoff includes local footage of both through directions and the unhidden shuttle ending. No source photographs are in git.

Builder time to the candidate head was about 0.33 h against 1.45 / 2.70 / 5.00 h estimated. The earlier rail geometry, fixture and replay tools were reusable. Track exclusive measurements and any retry of the intermittent early R16 browser request separately.
