# Lane table for GA 400, I-85, their ramps and the two street decks

For traffic PR 4. `pipeline/prototypes/ga400/lane-table.json`, 349 lanes, 112 KB. It is no part of any page, and nothing was added to the road packets. Tier: inferred.

Each lane has:

- `id` (`<OSM way>/<lane>`), `way`, `lane` (0 is the driver's left), `lanes` in that piece, `road`, `kind` (`main`, `ramp` or `street`).
- `points`: `[x, z, y]` in driving order. x and z are metres from Five Points, z south. y is the drawn tread in NAVD88 metres; take 323.8 off for City's y. A straight line between two points stays within 3 cm of the lane.
- `next`: lanes that carry straight on. Up to half a lane (2.2 m; 3 m at a street corner) may lie between the end of one and the start of the next, where the number of lanes changes. Ease across it.
- `into` / `from`: a lane that ends, or opens, beside another: that lane's id and `atM`, metres along it.
- `starts` / `stops`: why there is nothing before or after. `edge` is the end of the drawn area. `paint` means the road goes on only as ground paint: fade cars there. `junction` is a slip lane at Peachtree Road that meets traffic going the other way.

Lane width is `laneWidthM`, 3.55 m. Where a ramp narrows, its two lanes keep that spacing until they join, so for the last 20 m or so cars run closer to the painted edge.

## Checked

`pipeline/scripts/test_ga400_lanes.py`, against the packed road: every lane lies on the drawn surface within 15 cm (most within 5), over 90 % of the lane dashes stand half a lane from a lane's middle, joined lanes meet within 30 cm in height, and no end is unexplained.

## Not checked

No car has driven it. Signals, stop lines and who gives way are not in it. Turns across the two street junctions are not in it either: only lanes that carry on or merge.

## To rebuild

After a change to the road: run the road study with `GA400_OUT` set, which now writes `<GA400_OUT>-lanes.json` too, then `python3 pipeline/prototypes/ga400/lane_table.py <that file>`.
