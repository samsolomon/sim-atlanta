# I-85's marks where GA 400 joins (#1586)

High only. Two rows of I-85's lane dashes were missing at City (2712, −7178), and a crack between the two road packs drew as a short black line.

- `mainline_pack.py build()` keeps a line that runs with I-85 inside I-85's lanes (`SHIFT`). It used to compare each line with the nearest centreline, which is GA 400's for some of them.
- `seam()` lays a strip of asphalt 5 cm under each crack wider than 12 mm, below the lower of the two roads. Its colour is one step off the asphalt's, so the lane table does not read levels from it.

**To ship:** rebake the strip (`strip-bake.mjs`), rerun `strip_road.py`, take the new road pin, and rebuild the app with `CITY_STRIP_ROAD=1`. An existing pin keeps the old marks. #1542 needs the same rebuild, so do both at once.

To repack: `mainline_pack.py KIT-LOW PIERS INPUT i85`, then `i85_feet.py … --seat`, then `lane_table.py`. Use the kit outputs of the bake 3 road stage. GA 400's pack must come out unchanged.

Not covered: cracks of 12 mm or less stay. None showed in the stills.
