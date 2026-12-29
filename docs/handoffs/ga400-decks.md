# Street decks over GA 400 · 29 December 2026 · Refs #1244, #1309

Branch `samsolomon/ga400-decks`, on top of `samsolomon/ga400-bridges`. Strip only, so visitors see no change.

**What it is.** Lenox Road, Peachtree Road and the Bynum bridge with PATH400. Lidar shows each one as a single sloping slab, so each is drawn as one, with its slope and the two street outlines from the bridge returns (`pipeline/prototypes/ga400/decks.json`). `decks.py` builds them with the main road's guard, slab depth and columns, and `mainline_pack.py` puts them in the same square meshes, so they add no draws. The planted beds join the wall tops' ground piece in square 0/41/27.

| Deck | Triangles, both tiers | Columns | Least room above the road | Least room above a train |
|---|---:|---:|---:|---:|
| Lenox Road | 378 | 8 | 7.3 m | 2.0 m |
| Peachtree Road | 265 | 9 | 9.0 m | 5.6 m |
| Bynum | 128 | 0 | 7.1 m | 2.0 m |

The streets beyond the two decks and the open beams (below) add 2,537 more, the same on Low and High, with no draws. With the 72 for the rounded openings that is **2,609 of the agreed 2,900**. GA 400 is now 20,063 triangles in all, and the heaviest touching pair of squares goes from 6,469 to 8,378.

**The streets run on past the decks** (`arms.py`, with its inputs in `arms.json`). Lenox Road is drawn 80 to 100 m each way, with its turn lanes, corner islands, thin medians and stop lines. Peachtree Road is drawn for 50 to 80 m each way with its sidewalks. Lines and lane counts come from OpenStreetMap. Levels come from the USGS bare ground. The surface follows it to within about 10 cm for nine tenths of its area. The last 4 m of every street slope to the deck, so the two meet within 1.3 cm all round, measured in the finished pack after its rounding. Without that the street was up to 25 cm off at Lenox Road's two northern tips, where the real deck dips and ours is one flat piece, and the ink drew the step as dots that came and went as the camera turned. [The two tips](../log/ga400-decks/tips.jpg) in a 12° sweep from 150 m to the north, Low above High for each. Over its last 30 m each Lenox Road street narrows to the width of the blurred street paint that carries on from it. `ground.py` now writes 151 extra runs that only cut, so the bank stays below the streets. On a scratch bake no ground showed above a street, island or deck at any of 26,000 points a metre apart. The retaining walls' tops now drop below the streets too: they stood up to 23 cm above them and showed as blurred patches at the deck's edge.

**Open beams.** Seventy-five concrete beams cross GA 400 beside the Lenox Road deck: 22 and 11 south of it, 27 and 15 north. The number and the spacing (2.2 to 2.4 m) are **estimated** from the USGS NAIP aerial. Their tops, 291.2 to 293.5 m, and their depth of about 0.95 m come from lidar returns. The number and height are also counted in the finished pack. A test holds them 5.28 m above the road, and either clear to the side of the trains or above them. The girder under their inner ends and its thin posts are guesses. 570 triangles.

**Paint on the track bed, for bake 2.** Old road and footpath paint still lies across the grey bed: 787 m² under Peachtree Road (x 2202 to 2239, z −10454 to −10383), 49 m² under Bynum and 299 m² under Lenox Road. The rule in `tile_drawn.py` on the I-85 branch clears Bynum and Lenox Road and leaves 222 m² at Peachtree Road. That rest is station footpaths and steps and needs one more rule: no path paint on the track bed.

**Lane lines.** They follow the mapped streets and their lane counts: yellow on the driver's left, white on the right, dashes between. They stop where another street's lanes cross, so the middle of the Lenox Road junction is plain.

**Lamps and signals, for bake 2.** At night the crossing is almost black: the decks, streets and GA 400 are meshes, and lamp pools fall only on the ground sheet. Whatever lights the highway surface has to light these decks too. Places for new lamps and signals, all **estimated and illustrative**:

| What | Where (x, z) |
|---|---|
| A lamp on each corner island at Lenox Road | 2050, −10936 · 2059, −10885 · 1980, −10855 · 1973, −10911 |
| A signal at each of the four stop lines | 2054, −10918 · 1979, −10875 · 1979, −10925 · 2059, −10855 |

**The Low far road (#1419).** That mesh keeps GA 400 always loaded on Low. It was measured on an older pack at 4,844 far triangles, with 1,785 to spare in its worst case. This pack makes it **5,795**, 951 more: 727 street asphalt, 195 islands and sidewalks, 33 deck tops, and a few less elsewhere. The 75 open beams are left out of it. The street decks are now pale, and that code knew road surface only as asphalt, so it would have thinned the decks and left them out of the ground check. It now treats both as road, with a test.

**Bynum is a garden bridge.** [Photos from 2013](https://roughdraftatlanta.com/2013/09/14/hidden-gems-buckheads-bynum-bridge/) show raised planted beds with a path winding between them. The survey shows a straight deck about 8.3 m wide. The first version drew only the path, 3.6 m wide, as a zigzag. The beds wear the paint of a lawn beside the bridge, so they turn with the season like it. The bridge's small trees, arched mesh fences and lamps are not drawn.

**Room.** Measured from the slab's underside, with a train 4.25 m above its bed. The inventory lists 5.28 m over the road at Lenox and 7.31 m at Peachtree, so the real girders are deeper than the drawn 0.85 m. With 1.5 m of structure Lenox would leave about 1.3 m over a train.

**Joins.** Each landing reaches 4 m onto the retaining walls' tops. Those tops wear the ground's own paint, so the street runs on over them. They stay below the tread under a deck and rise up to 25 cm over the bank beside it. Without that, dark notches of the bank showed through at Lenox Road. At two corners of Peachtree Road, 4 to 9 m from the deck, bank still stands above the top by up to 1.5 m.

**Pictures.** [Day](../log/ga400-decks/day.jpg) and [night](../log/ga400-decks/night.jpg), Low and High, on a scratch bake with the Financial Center branch.

**Estimated:** the decks' pale concrete colour (from NAIP), the five small trees in Lenox Road's west median (5.5 m high; that square had 341 of 2,048 Low trees), sidewalk width, slab depth, column places, the beds' height, sidewalks on Peachtree and the flat station plaza beside it, which really rises about 2 m.

**Not done**
- Cars and walkers do not use the decks yet. The levels are in `decks.json` for that. `tile_gate.json` lists the three as drawn, which says nothing about traffic.
- Lenox Road and Peachtree Road have not been compared with photos, day or night. I found no night photo of any of the three.
- The painted street still shows on the track bed under Peachtree Road.
- A phone, a moving approach and draw counts in City.

**Deploy:** the streets need a new strip bake for the lower ground and the trees, then the pack, pin and a `web/dist` rebuild.
