# Buckhead through rail · 28 December 2026

Refs #1309. Integration owner Buckhead track on samsolomon/buckhead-track from 94eece258. Strip stays off. First gate is joint signature with GA 400 before drawing. Stations priced separately.

## Incremental design allowances, before implementation

Estimated with 1 m midpoint samples of northbound OSM ways in [axes](../../pipeline/prototypes/ga400/axes.json), from the north mouths to the board. Count each paired corridor once, 6,079 m total. Split by 1,200 m horizontal target radius for these close views. At altitude use all far. Both tiers share far ballast at 0.3 triangles/m. Near allowances include bed, rails, ties, structures and switches at 3.7/5.5 triangles/m averaged, rounded up with a portal and junction contingency. Budget one replacement detail batch per view in addition to the shared far draw in North Line. Release geometry on leaf departure. No credit for existing shell removal.

| Target x,z | Near m | Far triangles both | Near triangles L/H | Total L/H | Two copies MiB L/H |
|---|---:|---:|---:|---:|---:|
| Join 1428,−6505 | 0 | 1824 | 0/0 | 1824/1824 | 0.21/0.21 |
| Lindbergh 2020,−7615 | 737 | 1603 | 3200/4600 | 4803/6203 | 0.55/0.71 |
| Buckhead 2208,−10457 | 3354 | 818 | 13000/19600 | 13818/20418 | 1.59/2.34 |
| Lenox 3085,−10172 | 3956 | 637 | 15300/23000 | 15937/23637 | 1.83/2.71 |
| Phipps 2600,−10900 | 2955 | 937 | 11600/17500 | 12537/18437 | 1.44/2.11 |
| Median 2840,−9450 | 4883 | 359 | 18800/28300 | 19159/28659 | 2.20/3.28 |
| Strip-wide | 0 | 1824 | 0/0 | 1824/1824 | 0.21/0.21 |

Both tiers add 0 draws at join and wide, 1 elsewhere, 0 programs and 0 textures. Geometry estimate 60 B/triangle per copy, heap proxy 120 B/triangle. Charge retained far buffers even under detail, up to another 1,465 triangles of capacity (0.17 MiB at median). Measure JS route tables, actual leaf overlap, train batches and peak swap separately before acceptance. No timing or admission result yet.

## Architect review · 28 December

A single z clip would cut Gold incorrectly at the east edge. Keep separate north and east edge planes and the existing south portal. Use the same clipped centreline for mesh, car poses and Follow. Keep the Lindbergh short-turn and NX reservation on the common trunk. Test both directions through the split and board exits. Preserve admission during leaf eviction with far cover.

## Product design review · 28 December

The existing underground test treats everything north of the hood as underground. Bound that state by both mouths. Keep the selected car and timetable card across coverage changes, use rail elevation even under cover, and check reverse travel, pause, night, and returns. No new controls or confidence claims.
