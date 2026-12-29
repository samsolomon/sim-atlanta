# Buckhead through rail · 28 December 2026

Refs #1309. Integration owner Buckhead track on `samsolomon/buckhead-alignment` from `7aa98a5b1`. Strip stays off. Both owners signed the [joint alignment](../plans/ga400-centreline.md) at 72abe7b34. Stations priced separately.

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

The Gold owner takes both the Gold crossing and the adjacent [Norfolk Southern bridge](https://github.com/samsolomon/sim-atlanta/issues/1309#issuecomment-8169861526) at stations 1260–1290, z −9829. The two NS Greenville District axes in [axes.json](../../pipeline/prototypes/ga400/axes.json), ways 38985794 and 197137408, span 112.45 and 113.23 m. The near metres column counts passenger corridors only. The triangle and memory totals include this freight crossing separately.

Allow 720/1,120 Low/High triangles near, including 420/620 for paired rails, sleepers and ballast and 300/500 for the deck, girders, abutments and supports. Count 36 far on both tiers, about 0.32 per paired metre. Reuse rail batches, adding zero draws, programs or textures. Two copies cost about 85/132 KiB near and 4.3 KiB far. Count near in Buckhead, Lenox, Phipps and median views.

Before modelling, check exterior photographs for the plain girder form. Verify both freight approach connections beyond the four mapped deck endpoints, keeping rails and ballast continuous. The estimated 3.9 m from Red train roof to deck top allows at most 3.0 m of structure with 0.90 m of air. Sweep the placed trains and check road clearance before acceptance. Freight movements come later.

## Architect review · 28 December

A single z clip would cut Gold incorrectly at the east edge. Keep separate north and east edge planes and the existing south portal. Use the same clipped centreline for mesh, car poses and Follow. Keep the Lindbergh short-turn and NX reservation on the common trunk. Test both directions through the split and board exits. Preserve admission during leaf eviction with far cover.

## Product design review · 28 December

The existing underground test treats everything north of the hood as underground. Bound that state by both mouths. Keep the selected car and timetable card across coverage changes, use rail elevation even under cover, and check reverse travel, pause, night, and returns. No new controls or confidence claims.

## First PR · alignment, clipping and grades

The alignment PR brings the seven track files from the signed stack through `4a652447a` onto current main, preserving the GA 400 owner's later document changes. The lead owns Claude review and publication. The station owner has the `railSection` API. No City renderer import, ground-table edit or strip enablement.

The revised bore tie at −8040 is 262.59 m. The two tracks peak over a rolling 100 m at +3.106% west and +3.101% east on the common climb. The Red median alone peaks at −3.050% and +3.035%. Check grade vertices and the points 100 m before each vertex. Maximum individual chord is 3.20%. Buckhead head is 291.07 m at the island centre and Lenox is estimated at 277.20 m under the bus level. Southbound Red had repeated GTFS projections at two grade cuts. Retaining only plan bends on the clock keeps all ten staged paths, including both Lindbergh shuttles.

## Bake 2 input and owner order

The fixture contains both shared approaches, Canterbury, Red through Buckhead and Gold through Lenox to the east edge. It includes the rounded southwest Lenox chords and revised grade controls. From the repository root, `python3 pipeline/prototypes/ga400/track.py` regenerates `web/src/city/tiles/buckhead-track.json` in 0.03 s. It matched the file at `4a652447a` byte for byte. SHA-256 is `bbcd4f4b2d9f5d8ecccef08aa0745fa20ff0284f8b03e2f1a53661e0f2c177fe`.

The GA 400 ground-table owner should run the following **once with the final road inputs**, before the strip bake. Use the pipeline Python environment with NumPy and Shapely. Use the merged fixture directly. The last argument records the original fixture revision.

```sh
python pipeline/prototypes/ga400/ground.py web/src/city/tiles/buckhead-track.json 4a652447a
(cd pipeline/scripts && python -m unittest test_tile_ground)
```

Commit the resulting `pipeline/scripts/tile_ground.json` in the ground owner's step. This replaces the old `fb24db5a7` input and includes all runs, so keep the [Lenox caps, hill and coarse clearance](lenox-bake2-inputs.md), road and ramp inputs together. Do not apply a second Gold table after that step. The bake reads this table through `tile_reserves.py`.

On `7aa98a5b1` the isolated ground run took 0.564 s for 245 runs and 4,401 points. Only four detailed runs (Gold west −9922 and −10054, east −9920 and −10048), the two Gold far spans from −8659 and track provenance changed. The regenerated table passed all 22 ground tests. Timings exclude the actual bake, pack and audit.

## File boundaries after merge

- New Gold owner on `samsolomon/buckhead-gold` from merged main owns `web/src/city/tiles/buckhead-gold*` and `web/src/city/tiles/buckhead-ns*`, including their tests, the Gold crossing, Lenox approach and east exit, both Norfolk Southern spans and freight approach ties. Keep the existing station kit separate. Use `branches.GOLD` and `railSection` without editing the fixture.
- Track integration on `samsolomon/buckhead-bores` owns both bores, the common line and Canterbury up to the Gold bridge start. The join is the shared section at z −9372, x 2875.15896 west and 2880.26540 east, bed 284.99 m NAVD88 on both. Gold draws north of it and the track owner draws south of it. Share the same end vertices without an end cap.
- Track integration retains `buckhead-track.*`, `track.py`, Red on `samsolomon/buckhead-red`, the shared rail kit, `north-way.ts`, `north-track.ts`, `midtown-marta-rail.ts`, `bridge.ts`, City, Follow, clipping and shared tests. Integration wires both branch modules and coordinates shared gate edits with the road owner. Neither rail branch writes the ground table.

## Checks

29 December, locked. The three focused suites (buckhead-track, north-way and route-interval) passed 35 tests. TypeScript and `CHECK_STRIP_OFF=1 pnpm --filter web build:app` passed, 37 outputs with zero leaks. The local off build lacks the art map and downtown transport bakes. Do not deploy it. A release needs a fresh downtown transport bake because the source fingerprint includes these files. No rendered change in this PR. The second bake, repeat bake, both-tier City ground audit, live station transitions, day and night, weather, combined performance and phone checks remain pending.
