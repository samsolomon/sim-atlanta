# Buckhead through rail · 28 December 2026

Refs #1309. Integration owner Buckhead track on samsolomon/buckhead-track from 94eece258. Strip stays off. Both owners signed the [joint alignment](../plans/ga400-centreline.md) at 72abe7b34. Stations priced separately.

## Incremental design allowances, before implementation

Estimated with 1 m midpoint samples of northbound OSM ways in [axes](../../pipeline/prototypes/ga400/axes.json), from the north mouths to the board. Count each paired corridor once, 6,079 m total. Split by 1,200 m horizontal target radius for these close views. At altitude use all far. Both tiers share far ballast at 0.3 triangles/m. Near allowances include bed, rails, ties, structures and switches at 3.7/5.5 triangles/m averaged, rounded up with a portal and junction contingency. Budget one replacement detail batch per view in addition to the shared far draw in North Line. Release geometry on leaf departure. No credit for existing shell removal.

| Target x,z | Near m | Far triangles both | Near triangles L/H | Total L/H | Two copies MiB L/H |
|---|---:|---:|---:|---:|---:|
| Join 1428,−6505 | 0 | 1824 | 0/0 | 1824/1824 | 0.21/0.21 |
| Lindbergh 2020,−7615 | 737 | 1603 | 3200/4600 | 4803/6203 | 0.55/0.71 |
| Buckhead 2208,−10457 | 3354 | 818 | 13560/20160 | 14378/20978 | 1.65/2.41 |
| Lenox 3085,−10172 | 3956 | 637 | 15860/23560 | 16497/24197 | 1.89/2.77 |
| Phipps 2600,−10900 | 2955 | 937 | 12160/18060 | 13097/18997 | 1.50/2.18 |
| Median 2840,−9450 | 4883 | 359 | 19360/28860 | 19719/29219 | 2.26/3.35 |
| Strip-wide | 0 | 1824 | 0/0 | 1824/1824 | 0.21/0.21 |

The 300 m bank at median stations 890–1190 stays on road-level ground. Track owns the 13–15.5 m top, both walls (5.7 m down to about 2.1 m) and shared barrier. Count the whole near bank at Buckhead, Lenox, Phipps and the median. The totals above include 560 additional triangles per tier (30 ten-metre sections × 18 plus 20 for ends). The original near rate includes exposed ballast returns up to 1.5 m and 1.8 m at the short bridge. For far views use the existing 90 triangles over these 300 m (15 twenty-metre sections × six for top and sides).

Both tiers add 0 draws at join and wide, 1 elsewhere, 0 programs and 0 textures. Geometry estimate 60 B/triangle per copy, heap proxy 120 B/triangle. Charge retained far buffers even under detail, up to another 1,465 triangles of capacity (0.17 MiB at median). Measure JS route tables, actual leaf overlap, train batches and peak swap separately before acceptance. No timing or admission result yet.

## Architect review · 28 December

A single z clip would cut Gold incorrectly at the east edge. Keep separate north and east edge planes and the existing south portal. Use the same clipped centreline for mesh, car poses and Follow. Keep the Lindbergh short-turn and NX reservation on the common trunk. Test both directions through the split and board exits. Preserve admission during leaf eviction with far cover.

## Product design review · 28 December

The existing underground test treats everything north of the hood as underground. Bound that state by both mouths. Keep the selected car and timetable card across coverage changes, use rail elevation even under cover, and check reverse travel, pause, night, and returns. No new controls or confidence claims.

## First PR · alignment, clipping and grades

Code head `fb24db5a7` on signed GA 400 base `72abe7b34`. Lead owns review and publication. Stack only the track commits above that base when integrating the later GA 400 document. This slice has no City renderer import, terrain change or deployment. The station owner has the `railSection` API. Regenerate with `python3 pipeline/prototypes/ga400/track.py` after changing any grade controls.

The revised bore tie at −8040 is 262.59 m. The two tracks peak over a rolling 100 m at +3.106% west and +3.101% east on the common climb. The Red median alone peaks at −3.050% and +3.035%. Check grade vertices and the points 100 m before each vertex. Maximum individual chord is 3.20%. Buckhead head is 291.07 m at the island centre and Lenox is estimated at 277.20 m under the bus level. Southbound Red had repeated GTFS projections at two grade cuts. Retaining only plan bends on the clock keeps all ten staged paths, including both Lindbergh shuttles.

Locked on 28 December EST. The 18:24:31–18:24:49 `CHECK_STRIP_OFF=1 pnpm --filter web build:app` passed TypeScript and scanned 37 outputs with zero leaks. At start mediaanalysisd used 34.9% CPU, textunderstandingd 18.5%, Virtualization 7.3%, opencode 0%. Spotlight was absent. The local staging subset lacked both downtown transport bakes and art map assets. Do not deploy that build. The 18:25:14–18:25:17 focused Vitest run passed 11 selected tests across buckhead-track, north-way and route-interval, with 23 filtered out. An earlier queue ticket expired before testing. No timing claim.

Next PRs carry the north mouths and Canterbury, then Red including the bank and Buckhead, then Gold and Lenox. Connect the production train poses, shared batches, portal and board clipping, ghost and rail-height Follow with those meshes. One coordinated ground bake, pack, pin and rebuild still required. No new rendering in this slice, so no stills. Day and night stills, swept car and pier clearances, the ground audit, actual residency, train slot counts, full routes, browser Follow and phone remain unchecked.
