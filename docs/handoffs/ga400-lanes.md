# Lane table for GA 400, I-85, their ramps and the two street decks

For traffic PR 4. `pipeline/prototypes/ga400/lane-table.json`, 349 lanes, 119 KB, of the road on main at 2de7f0bfd. It is no part of any page, and nothing was added to the road packets. Tier: inferred.

Each lane has:

- `id` (`<OSM way>/<lane>`), `way`, `lane` (0 is the driver's left), `lanes` in that piece, `road`, `kind` (`main`, `ramp` or `street`).
- `points`: `[x, z, y]` in driving order. x and z are metres from Five Points, z south. y is the drawn tread in NAVD88 metres; take 323.8 off for City's y. A straight line between two points stays within 3 cm of the lane.
- `next`: lanes that carry straight on. Up to half a lane (2.2 m; 3 m at a street corner) may lie between the end of one and the start of the next, where the number of lanes changes. Ease across it.
- `into` / `from`: a lane that ends, or opens, beside another: that lane's id and `atM`, metres along it.
- `starts` / `stops`: why there is nothing before or after. `edge` is the end of the drawn area. `paint` means the road goes on only as ground paint: fade cars there. `junction` is a slip lane at Peachtree Road that meets traffic going the other way.

- `startsHeading` / `stopsHeading`, at an `edge`: the lane's direction there in driving order as `[dx, dz, climb]`, a unit vector across and metres up per metre.

For the whole table: `since` names the table before this one by SHA-256 and lists the lanes that are new, changed or gone. `packs` holds the SHA-256 of the two road packs it was made from (a test compares them), `cityZeroM` the 323.8 to take off a height, `i85Squares` the squares that hold I-85's raised road, and `through` every chain of main lanes from one edge to another. High draws sharp I-85 in the four nearest squares. Elsewhere on High and everywhere on Low, the plain deck carries I-85 north of z −6500. The strip bake removes the underlying I-85 paint. Place cars on the active deck.

**Historical paint-only mask (do not use for deck heights),** `low-i85-mask.json`, made by `low_paint_lanes.py`. For each main lane of I-85: `groundY`, `[x, z, y]` every 4 m on the near ground where Low has its paint (the far ground is coarser and may differ), and `cuts`, stretches in metres along the lane:

- `crosses`: another road's paint lies across it at the same level (Piedmont Road, Lindbergh Drive, the Buford-Spring Connector, one unnamed ramp). Cars would drive through each other: hide them there.
- `under`: GA 400 or a ramp passes over. `leastM` is the least clear height; all clear a truck.
- `joins`: GA 400 runs onto I-85 at the same level.

Lane width is `laneWidthM`, 3.55 m. Where a ramp narrows, its two lanes keep that spacing until they join, so for the last 20 m or so cars run closer to the painted edge.

## Changed since 98d03d4b7

Five lanes, no new or lost ids. The two lanes of the ramp beside Lenox Road, 187141950, now start at the deck, 23 m earlier, so 265005028 leads into them: cars no longer stop on the ramp. Ramp 215904111, which led into the old start, now merges into 187141950/1 at 22.9 m.

Then, with the road ends (ga400-road-ends.md): the 32 lanes of Lenox Road and Peachtree Road that start or stop at an `edge` come down by up to 0.42 m over their last 20 m. Heights and edge headings only; no lane moved sideways.

## Checked

`pipeline/scripts/test_ga400_lanes.py`, against the packed road: every lane lies on the drawn surface within 15 cm (most within 5), over 90 % of the lane dashes stand half a lane from a lane's middle, joined lanes meet within 30 cm in height, and no end is unexplained.

## Not checked

No car has driven it. Signals, stop lines and who gives way are not in it. Turns across the two street junctions are not in it either: only lanes that carry on or merge.

## To rebuild

After a change to the road: run the road study with `GA400_OUT` set, which now writes `<GA400_OUT>-lanes.json` too, then `python3 pipeline/prototypes/ga400/lane_table.py <that file> <the table before>`.
