# I-85's marks where GA 400 joins (#1586)

High only. Two rows of I-85's lane dashes were missing at City (2712, −7178), and a crack between the two road packs drew as a short black line.

- `mainline_pack.py build()` keeps a line that runs with I-85 inside I-85's lanes (`SHIFT`). It used to compare each line with the nearest centreline, which is GA 400's for some of them.
- `seam()` lays a strip of asphalt under each crack that is wider than 12 mm for a metre or more, 5 cm below the lowest road beside it. There are four. The strip also runs along the crack's narrowing ends: in a still, an uncovered 8 to 11 mm end still drew a 2 m line. Its colour is one step off the asphalt's, so the lane table does not read levels from it.

**The solid line (both tiers).** GA 400's two joining lanes are divided from I-85 southbound by a solid white line, which ends near City (2714.7, −7179.1) and goes on as dashes. Read by eye from Esri World Imagery (source given as Nearmap, 2025-10-23) at 33.81846, −84.36224; not copied.

- High: the kit broke the line into half-width dashes over its last 120 m. `merge_line()` lays the solid line over them, on the higher of the two roads. Its points are `MERGE`.
- Low: plain I-85's edge line ran 12 m too far, to where the lane count changes. `i85_plain.py` covers that stretch with asphalt, all but the one dash that High draws (`PAINT_END`). `stations()` also drops two rows that its own limits do not need, which pays for it: 468 triangles, was 472.
- The plain road's pier feet are the committed ones. `i85_feet.py … --seat` has already set them on the ground drawn near by, so run it again after `i85_plain.py`, or carry the feet over as here. The far ground is #1542's job and its follow-up's.

**To ship:** rebake the strip (`strip-bake.mjs`), rerun `strip_road.py`, take the new road pin, and rebuild the app with `CITY_STRIP_ROAD=1`. An existing pin keeps the old marks. #1542 needs the same rebuild, so do both at once.

To repack: `mainline_pack.py KIT-LOW PIERS INPUT i85`, then `i85_feet.py … --seat`, then `lane_table.py`. Use the kit outputs of the bake 3 road stage. GA 400's pack must come out unchanged.

Not covered: thinner cracks, and about ten wide spots under a metre long. High's two heaviest squares stand at 10,299 of 10,300 triangles, so there is no room for them. `i85-road.md` lists where savings could come from.
