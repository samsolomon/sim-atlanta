# Buckhead through rail · 28 December 2026

Refs #1309. Integration owner Buckhead track on samsolomon/buckhead-track from 94eece258. Strip stays off. Both owners signed the [joint alignment](../plans/ga400-centreline.md) at 72abe7b34. Stations priced separately.

## Incremental design allowances, before implementation

Estimated with 1 m midpoint samples of northbound OSM ways in [axes](../../pipeline/prototypes/ga400/axes.json), from the north mouths to the board. Count each paired corridor once, 6,079 m total. Split by 1,200 m horizontal target radius for these close views. At altitude use all far. Both tiers share far ballast at 0.3 triangles/m. Near allowances include bed, rails, ties, structures and switches at 3.7/5.5 triangles/m averaged, rounded up with a portal and junction contingency. Budget one replacement detail batch per view in addition to the shared far draw in North Line. Release geometry on leaf departure. No credit for existing shell removal.

| Target x,z | Near m | Far triangles both | Near triangles L/H | Total L/H | Two copies MiB L/H |
|---|---:|---:|---:|---:|---:|
| Join 1428,−6505 | 0 | 1860 | 0/0 | 1860/1860 | 0.22/0.22 |
| Lindbergh 2020,−7615 | 737 | 1639 | 3200/4600 | 4839/6239 | 0.56/0.72 |
| Buckhead 2208,−10457 | 3354 | 818 | 14280/21280 | 15098/22098 | 1.73/2.53 |
| Lenox 3085,−10172 | 3956 | 637 | 16580/24680 | 17217/25317 | 1.98/2.90 |
| Phipps 2600,−10900 | 2955 | 937 | 12880/19180 | 13817/20117 | 1.59/2.31 |
| Median 2840,−9450 | 4883 | 359 | 20080/29980 | 20439/30339 | 2.34/3.48 |
| Strip-wide | 0 | 1860 | 0/0 | 1860/1860 | 0.22/0.22 |

The 300 m bank at median stations 890–1190 stays on road-level ground. Track owns the 13–15.5 m top, both walls (5.7 m down to about 2.1 m) and shared barrier. Count the whole near bank at Buckhead, Lenox, Phipps and the median. The totals above include 560 additional triangles per tier (30 ten-metre sections × 18 plus 20 for ends). The original near rate includes exposed ballast returns up to 1.5 m and 1.8 m at the short bridge. For far views use the existing 90 triangles over these 300 m (15 twenty-metre sections × six for top and sides).

Both tiers add 0 draws at join and wide, 1 elsewhere, 0 programs and 0 textures. Geometry estimate 60 B/triangle per copy, heap proxy 120 B/triangle. Charge retained far buffers even under detail, up to another 1,501 triangles of capacity (0.18 MiB at median). Measure JS route tables, actual leaf overlap, train batches and peak swap separately before acceptance. No timing or admission result yet.

## Gold Line work · Norfolk Southern crossing

Track owns both the Gold crossing and the adjacent [Norfolk Southern bridge](https://github.com/samsolomon/sim-atlanta/issues/1309#issuecomment-8169861526) at stations 1260–1290, z −9829. The two NS Greenville District axes in [axes.json](../../pipeline/prototypes/ga400/axes.json), ways 38985794 and 197137408, span 112.45 and 113.23 m. The near metres column counts passenger corridors only. The triangle and memory totals include this freight crossing separately.

Allow 720/1,120 Low/High triangles near, including 420/620 for paired rails, sleepers and ballast and 300/500 for the deck, girders, abutments and supports. Count 36 far on both tiers, about 0.32 per paired metre. Reuse rail batches, adding zero draws, programs or textures. Two copies cost about 85/132 KiB near and 4.3 KiB far. Count near in Buckhead, Lenox, Phipps and median views.

Before modelling, check exterior photographs for the plain girder form. Verify both freight approach connections beyond the four mapped deck endpoints, keeping rails and ballast continuous. The estimated 3.9 m from Red train roof to deck top allows at most 3.0 m of structure with 0.90 m of air. Sweep the placed trains and check road clearance before acceptance. Freight movements come later.

## Architect review · 28 December

A single z clip would cut Gold incorrectly at the east edge. Keep separate north and east edge planes and the existing south portal. Use the same clipped centreline for mesh, car poses and Follow. Keep the Lindbergh short-turn and NX reservation on the common trunk. Test both directions through the split and board exits. Preserve admission during leaf eviction with far cover.

## Product design review · 28 December

The existing underground test treats everything north of the hood as underground. Bound that state by both mouths. Keep the selected car and timetable card across coverage changes, use rail elevation even under cover, and check reverse travel, pause, night, and returns. No new controls or confidence claims.

## First PR · alignment, clipping and grades

Code head `fb24db5a7` on signed GA 400 base `72abe7b34`. Lead owns review and publication. Stack only the track commits above that base when integrating the later GA 400 document. This slice has no City renderer import, terrain change or deployment. The station owner has the `railSection` API. Regenerate with `python3 pipeline/prototypes/ga400/track.py` after changing any grade controls.

The revised bore tie at −8040 is 262.59 m. The two tracks peak over a rolling 100 m at +3.106% west and +3.101% east on the common climb. The Red median alone peaks at −3.050% and +3.035%. Check grade vertices and the points 100 m before each vertex. Maximum individual chord is 3.20%. Buckhead head is 291.07 m at the island centre and Lenox is estimated at 277.20 m under the bus level. Southbound Red had repeated GTFS projections at two grade cuts. Retaining only plan bends on the clock keeps all ten staged paths, including both Lindbergh shuttles.

Locked on 28 December EST. The 18:24:31–18:24:49 `CHECK_STRIP_OFF=1 pnpm --filter web build:app` passed TypeScript and scanned 37 outputs with zero leaks. At start mediaanalysisd used 34.9% CPU, textunderstandingd 18.5%, Virtualization 7.3%, opencode 0%. Spotlight was absent. The local staging subset lacked both downtown transport bakes and art map assets. Do not deploy that build. The 18:25:14–18:25:17 focused Vitest run passed 11 selected tests across buckhead-track, north-way and route-interval, with 23 filtered out. An earlier queue ticket expired before testing. No timing claim.

Next PRs carry the north mouths and Canterbury, then Red including the bank and Buckhead, then Gold and Lenox. Connect the production train poses, shared batches, portal and board clipping, ghost and rail-height Follow with those meshes. One coordinated ground bake, pack, pin and rebuild still required. No new rendering in this slice, so no stills. Day and night stills, swept car and pier clearances, the ground audit, actual residency, train slot counts, full routes, browser Follow and phone remain unchecked.
