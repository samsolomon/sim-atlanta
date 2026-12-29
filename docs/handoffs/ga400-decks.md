# Street decks over GA 400 · 29 December 2026 · Refs #1244, #1309

Branch `samsolomon/ga400-decks`, on top of `samsolomon/ga400-bridges`. Strip only, so visitors see no change.

**What it is.** Lenox Road, Peachtree Road and the Bynum bridge with PATH400. Lidar shows each one as a single sloping slab, so each is drawn as one, with its slope and the two street outlines from the bridge returns (`pipeline/prototypes/ga400/decks.json`). `decks.py` builds them with the main road's guard, slab depth and columns, and `mainline_pack.py` puts them in the same square meshes, so they add no draws. The planted beds join the wall tops' ground piece in square 0/41/27.

| Deck | Triangles, both tiers | Columns | Least room above the road | Least room above a train |
|---|---:|---:|---:|---:|
| Lenox Road | 306 | 8 | 7.3 m | 2.0 m |
| Peachtree Road | 265 | 9 | 9.0 m | 5.6 m |
| Bynum | 128 | 0 | 7.1 m | 2.0 m |

The whole GA 400 road is now 17,454 triangles, 785 more than the bridges branch. The heaviest touching pair of squares stays at 6,469.

**Lane lines.** They follow the mapped streets and their lane counts: yellow on the driver's left, white on the right, dashes between. They stop where another street's lanes cross, so the middle of the Lenox Road junction is plain.

**Bynum is a garden bridge.** [Photos from 2013](https://roughdraftatlanta.com/2013/09/14/hidden-gems-buckheads-bynum-bridge/) show raised planted beds with a path winding between them. The survey shows a straight deck about 8.3 m wide. The first version drew only the path, 3.6 m wide, as a zigzag. The beds wear the paint of a lawn beside the bridge, so they turn with the season like it. The bridge's small trees, arched mesh fences and lamps are not drawn.

**Room.** Measured from the slab's underside, with a train 4.25 m above its bed. The inventory lists 5.28 m over the road at Lenox and 7.31 m at Peachtree, so the real girders are deeper than the drawn 0.85 m. With 1.5 m of structure Lenox would leave about 1.3 m over a train.

**Joins.** Each landing reaches 4 m onto the retaining walls' tops. Those tops wear the ground's own paint, so the street runs on over them. They stay below the tread under a deck and rise up to 25 cm over the bank beside it. Without that, dark notches of the bank showed through at Lenox Road. At two corners of Peachtree Road, 4 to 9 m from the deck, bank still stands above the top by up to 1.5 m.

**Pictures.** [Day](../log/ga400-decks/day.jpg) and [night](../log/ga400-decks/night.jpg), Low and High, on a scratch bake with the Financial Center branch.

**Estimated:** slab depth, column places, the beds' height, sidewalks on Peachtree and the flat station plaza beside it, which really rises about 2 m.

**Not done**
- Cars and walkers do not use the decks yet. The levels are in `decks.json` for that. `tile_gate.json` lists the three as drawn, which says nothing about traffic.
- Lenox Road and Peachtree Road have not been compared with photos, day or night. I found no night photo of any of the three.
- The painted street still shows on the track bed under Peachtree Road.
- A phone, a moving approach and draw counts in City.

**Deploy:** needs the strip bake, pack, pin and a `web/dist` rebuild.

**For the opening list:** Lenox Road deck: guards, edges and detail. It reads as a flat star with painted lanes.
