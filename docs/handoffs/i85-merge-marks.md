# I-85's marks where GA 400 joins (#1586)

High only. Two rows of I-85's lane dashes were missing at City (2712, −7178), and a crack between the two road packs drew as a short black line.

- `mainline_pack.py build()` keeps a line that runs with I-85 inside I-85's lanes (`SHIFT`). It used to compare each line with the nearest centreline, which is GA 400's for some of them.
- `seam()` lays a strip of asphalt under each crack that is wider than 12 mm for a metre or more, 5 cm below the lowest road beside it. There are four. The strip also runs along the crack's narrowing ends: in a still, an uncovered 8 to 11 mm end still drew a 2 m line. Its colour is one step off the asphalt's, so the lane table does not read levels from it.

**To ship:** rebake the strip (`strip-bake.mjs`), rerun `strip_road.py`, take the new road pin, and rebuild the app with `CITY_STRIP_ROAD=1`. An existing pin keeps the old marks. #1542 needs the same rebuild, so do both at once.

To repack: `mainline_pack.py KIT-LOW PIERS INPUT i85`, then `i85_feet.py … --seat`, then `lane_table.py`. Use the kit outputs of the bake 3 road stage. GA 400's pack must come out unchanged.

Not covered: thinner cracks, and about ten wide spots under a metre long. High's two heaviest squares stand at 10,295 of 10,300 triangles, so there is no room for them.
